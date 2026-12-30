"""Align an inferred mesh to the game, simplify it and bake the stock PBR materials.

This is a comparison pipeline. Its outputs remain outside the game's asset tree.
The shape is Hunyuan's. Metric scale, coloured panels and optical response come
from the corresponding authored vehicle in Angkot Balap.
"""
import argparse
import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation
import trimesh
import xatlas

from generate import LAB, ROOT, FAMILIES, VARIANTS, digest, SHA

F = np.float32
def smooth(a, b, x):
    u = np.clip((x-a)/(b-a),0.,1.)
    return u*u*(3.-2.*u)


def unit(v):
    return v / np.maximum(1e-8, np.linalg.norm(v, axis=-1, keepdims=True))


class Views:
    def __init__(self, folder, masks_only=False):
        self.folder = folder
        self.meta = json.loads((folder/'camera.json').read_text())
        self.size = np.array(self.meta['size'], F)
        self.ppm = self.meta['ppm']
        self.directions = np.array([p['normal'] for p in self.meta['panels']], F)
        self.planes = np.array([[p['right'], p['up']] for p in self.meta['panels']], F)
        self.planes[:, 1] *= -1
        self.buffers = []
        self.masks = []
        for i in range(6):
            albedo = np.array(Image.open(folder/f'{i}-color.png').convert('RGBA'))
            mask = albedo[..., 3] > 110
            self.masks.append(mask)
            if masks_only:
                continue
            orm = np.array(Image.open(folder/f'{i}-orm.png').convert('RGB'))
            # Extend every boundary to avoid background colour bleeding into
            # undersampled roof rails, mirrors and wheel edges.
            nearest = ndimage.distance_transform_edt(~mask, return_distances=False, return_indices=True)
            channel = np.dstack([albedo[..., :3], orm[..., 1:]])
            self.buffers.append(channel[tuple(nearest)])

    def align(self, mesh):
        """Mini Turbo exports upright axis-aligned cars but can reverse the nose.

        Preserve the actual wheel plane. Free rotation and scaling of sparse
        samples can favour a tilted fit, particularly on open-door vans.
        """
        pts = mesh.vertices.view(np.ndarray)
        samples = pts[::max(1,len(pts)//60000)]
        centre = mesh.bounds.mean(axis=0)
        extent = mesh.extents
        masks = []
        for i in (0, 2, 4):
            mask = ndimage.zoom(self.masks[i], .12, order=0)
            masks.append((mask, np.array(mask.shape[::-1])*.5, self.planes[i]*self.ppm*.12))
        def score(rot):
            stretch = self.size / (extent @ abs(rot))
            p = ((samples-centre) @ rot)*stretch
            err = np.var(np.log(stretch))
            for target,mid,plane in masks:
                u,v = np.floor(p@plane.T+mid).astype(np.int32).T
                seen = np.zeros_like(target)
                seen[v.clip(0,len(target)-1),u.clip(0,target.shape[1]-1)] = True
                seen = ndimage.binary_closing(seen,border_value=0)
                err += 1.-np.count_nonzero(seen & target)/np.count_nonzero(seen | target)
            return err
        rotations = np.rint(Rotation.create_group('O').as_matrix())
        # The encoder keeps vertical as Y even on nearly square end profiles.
        rot = min([r for r in rotations if r[1,1] == 1],key=score)
        fitted = ((pts-centre) @ rot) * (self.size/(extent @ abs(rot)))
        self.axles = []
        # The AI can shift an axle while the overall length remains right.
        # Fit the lower tyre arcs to the authored side silhouette. Apply a
        # continuous displacement, pinned at the bumpers and above the arch.
        mask = self.masks[0]
        row, col = np.where(mask)
        depth = (col+.5-mask.shape[1]*.5)/self.ppm
        x,y,z = fitted.T.copy()
        height = y+self.size[1]*.5
        for sign in (-1,1):
            target = depth[(depth*sign>0)&(row>row.max()-.075*self.ppm)]
            source = z[(sign*z>0)&(height<.087)]
            if len(source)<8 or len(target)<8:
                continue
            start,end = np.percentile(source,[1,99])
            if end-start>.76 or np.ptp(target)>.84:
                continue
            hub = (start+end)*.5
            anchor = np.mean(np.percentile(target,[1,99]))
            shift = np.clip(anchor-hub,-.23,.23)
            self.axles.append(dict(generated_m=float(hub), target_m=float(anchor), shift_m=float(shift)))
            weight = (1-smooth(.29,.83,abs(z-hub)))*(1-smooth(.47,.94,height))
            weight *= smooth(0,.26,self.size[2]*.5-abs(z))
            fitted[:,2] += shift*weight
            # Bring each observed tread down to its common contact plane.
            for wheel in (-1,1):
                sample = (abs(z-hub)<.29)&(wheel*x>.25)
                if sample.any():
                    gap = height[sample].min()
                    if 0<gap<.126:
                        fitted[:,1] -= gap*weight*smooth(.0,.24,x*wheel)
        mesh.vertices = fitted
        return rot

    def comparison(self, mesh, plot=None):
        """Compare the simplified shape against the game at a common scale.

        The body includes mirrors, wheels and signs. These are silhouette
        checks against an authored mesh, not measurements of a real vehicle.
        """
        metrics = {}
        for i, name in ((0,'side'),(2,'front'),(4,'top')):
            target = self.masks[i]
            h,w = target.shape
            canvas = Image.new('1',(w*2,h*2))
            render = ImageDraw.Draw(canvas)
            uv = mesh.vertices@self.planes[i].T*(2*self.ppm)+[w,h]
            for triangle in uv[mesh.faces].reshape(-1,6).astype(int).tolist():
                render.polygon(triangle,fill=1)
            shape = np.asarray(canvas.convert('L').resize((w,h),Image.Resampling.BOX))>=128
            overlap = np.sum(shape&target)/np.sum(shape|target)
            if plot is not None:
                plot(name, target, shape)
            def contour(mask):
                return mask & ~ndimage.binary_erosion(mask)
            a,b = contour(shape),contour(target)
            distance = np.r_[ndimage.distance_transform_edt(~a)[b],
                             ndimage.distance_transform_edt(~b)[a]] / self.ppm
            metrics[name] = dict(silhouette_iou=round(float(overlap),4),
                                 edge_p95_mm=round(float(np.percentile(distance,95)*1000),1))
        return metrics

    def sample(self, p, n):
        # Smoothly blend only near plane boundaries. On large flat panels use
        # the actual side livery, without sampling through to the opposite door.
        # Door recesses, mirrors and wheels have steeply changing normals.
        # A normal-only projector paints roof signs and the opposite flank
        # down inside them. Gate each projector by position in the body.
        near = (p*2/self.size) @ self.directions.T
        facing = np.maximum(n @ self.directions.T,0.)
        # Above the beltline retain the original, directional projection.
        # This keeps the thin upright number board distinct from the roof.
        x,y,z = (p*2/self.size).T
        lower = 1.-smooth(.12,.52,y)
        weights = facing**7 * (1.-lower[:,None]*.985*(1.-smooth(.03,.65,near)))
        side = smooth(.40,.74,near[:,:2])
        band = (1.-smooth(.69,.94,abs(z)))*lower
        weights[:,:2] += side*band[:,None]*.81
        weights[:,2:4] += smooth(.84,1.,near[:,2:4])*.27*lower[:,None]
        weights[:,5] *= 1.-smooth(.48,.71,abs(x))
        weights[:,4] *= 1.-smooth(.48,.78,abs(x))*lower
        weights += .00003*smooth(.03,.82,near)
        weights /= np.maximum(1.e-8,weights.sum(1, keepdims=True))
        values = np.zeros((len(p), 5), F)
        for plane, source, w in zip(self.planes, self.buffers, weights.T):
            take = w>.0005
            if not take.any():
                continue
            xy = (p[take] @ plane.T)*self.ppm + np.array(source.shape[1::-1], F)*.5-.5
            uv = xy[:,::-1].T
            for j in range(5):
                values[take,j] += ndimage.map_coordinates(
                    source[...,j], uv, order=1, mode='nearest', output=F)*w[take]
        return values


def unwrap(mesh, resolution):
    atlas = xatlas.Atlas()
    atlas.add_mesh(np.array(mesh.vertices,F),np.array(mesh.faces,np.uint32))
    pack = xatlas.PackOptions()
    pack.resolution = resolution
    pack.padding = 5
    pack.rotate_charts = True
    atlas.generate(pack_options=pack)
    src, triangles, uv = atlas[0]
    return src, triangles.astype(np.int32), uv


def texels(uv, faces, size):
    # Sample pixel centres with barycentric weights, bounding temporary
    # arrays by allocating small chunks even for fragmented UV atlases.
    grid = uv[faces]*size-.5
    lower = np.clip(np.ceil(grid.min(1)).astype(int), 0, size-1)
    upper = np.clip(np.floor(grid.max(1)).astype(int), 0, size-1)
    counts = np.maximum(0, upper-lower+1)
    offsets = np.r_[0, np.cumsum(counts.prod(1))]
    for a in range(0, offsets[-1], 160000):
        seq = np.arange(a, min(offsets[-1], a+160000))
        idx = np.searchsorted(offsets[1:], seq, side='right')
        y,x = np.divmod(seq-offsets[idx],counts[idx,0])
        x += lower[idx,0]
        y += lower[idx,1]
        start,b,c = np.moveaxis(grid[idx], 1, 0)
        u,v,p = b-start,c-start,np.stack([x,y],1)-start
        det = u[:,0]*v[:,1]-v[:,0]*u[:,1]
        with np.errstate(invalid='ignore',divide='ignore'):
            y1 = (p[:,0]*v[:,1]-v[:,0]*p[:,1])/det
            y2 = (u[:,0]*p[:,1]-p[:,0]*u[:,1])/det
        valid = (y1>=0)&(y2>=0)&(y1+y2<=1)
        bary = np.stack([1-y1-y2,y1,y2],axis=1).astype(F)
        yield idx[valid], x[valid], size-1-y[valid], bary[valid]


def bake(mesh, dense, views, size, name):
    src, faces, uv = unwrap(mesh, size)
    positions = np.asarray(mesh.vertices[src], F)
    normals = np.asarray(mesh.vertex_normals[src], F)
    # xatlas UV chart splits cannot create new geometric seams.
    full = np.asarray(dense.vertex_normals,F)
    tree = cKDTree(dense.vertices)
    packed = np.zeros((size,size,9),np.uint8)
    covered = np.zeros((size,size),bool)
    tile = np.fromfile(LAB/'input/finish.rgba',np.uint8).reshape(256,256,4)
    unit_uv = np.array([[.93,0.,.86],[-.36,1.,.41]],F)
    a,b,c = positions[faces].transpose(1,0,2)
    tex_a,tex_b,tex_c = uv[faces].transpose(1,0,2)
    s,t = tex_b-tex_a,tex_c-tex_a
    handed = np.where(s[:,0]*t[:,1] >= t[:,0]*s[:,1],1.,-1.).astype(F)
    tangents = unit(((b-a)*t[:,1,None]-(c-a)*s[:,1,None])*handed[:,None])
    for idx,x,y,bary in texels(uv,faces,size):
        f = faces[idx]
        p = np.einsum('bij,bi->bj',positions[f],bary)
        n = unit(np.einsum('bij,bi->bj',normals[f],bary))
        # Recover high-frequency shape relief lost when simplifying the mesh.
        _,near = tree.query(p,k=3)
        detail = unit(full[near].mean(1))
        face_on = np.sum(n*detail,1,keepdims=True)
        detail = unit(n + .63*np.clip((face_on-.4)*2,0,1)*(detail-n))
        values = views.sample(p,n)
        u,v = ((p @ unit_uv.T)*500).astype(int).T % 256
        grain = tile[v,u,:3].astype(F)/255.-.5
        tangent = tangents[idx]
        tangent = unit(tangent-(n*tangent).sum(1,keepdims=True)*n)
        # Trimesh flips V on glTF export, so the +Y normal-map tangent
        # points toward the bottom of the packed image.
        bitangent = -np.cross(n,tangent)*handed[idx,None]
        detail = unit(detail + .04*(grain[:,:2]@unit_uv))
        normals_map = np.stack([(detail*tangent).sum(1),(detail*bitangent).sum(1),
                                 (detail*n).sum(1)],1)
        # Occlusion in convexity-tested contact recesses, high around the
        # wheel wells and underbody. All texture data except colour is linear.
        dist = np.sum((dense.vertices[near[:,0]]-p)*n,axis=1)
        occlusion = np.clip(1.-np.maximum(0,dist)*6.-.16*np.maximum(0,-n[:,1]),.5,1.)
        roughness = np.clip(values[:,3]+grain[:,2]*30,28,249)
        orm = np.column_stack((255*occlusion,roughness,values[:,4]))
        pixels = np.hstack((values[:,:3],orm,127.5+normals_map*127.5))
        packed[y,x] = np.clip(np.round(pixels),0,255).astype(np.uint8)
        covered[y,x] = True
    if covered.mean()<.12:
        raise ValueError('Invalid UV coverage')
    # Fill the gutters before GL mipmap generation.
    q = ndimage.distance_transform_edt(~covered,return_distances=False,return_indices=True)
    packed = packed[tuple(q)]
    albedo,orm,relief = (Image.fromarray(np.ascontiguousarray(packed[...,i:i+3])) for i in (0,3,6))
    mat = trimesh.visual.material.PBRMaterial(name=name+' • fleet enamel',baseColorTexture=albedo,
        metallicFactor=1.,roughnessFactor=1.,metallicRoughnessTexture=orm,normalTexture=relief)
    visual = trimesh.visual.TextureVisuals(uv=uv,material=mat)
    positions[:,1] -= positions[:,1].min()
    return trimesh.Trimesh(positions,faces,vertex_normals=normals,visual=visual,process=False)


def shared_orm(document):
    # Keep one texture index as well as one embedded PNG so Three.js
    # decodes the packed occlusion / roughness / metal channels only once.
    material, = document['materials']
    material['occlusionTexture'] = material['pbrMetallicRoughness']['metallicRoughnessTexture']


def run(key, face_limit, size, variants, output):
    raw = LAB/'raw'/(key+'.glb')
    meta = json.loads(raw.with_suffix('.json').read_text())
    if (meta['params']['sha256'] != SHA or digest(raw)!=meta['output_sha256']
            or meta['params']['input_sha256'] != digest(LAB/'input'/key/'input.png')):
        raise ValueError('Re-run generate.py before baking')
    dense = trimesh.load(raw,force='mesh')
    # Remove floating reconstruction specks but retain mirrors and bumpers.
    groups = trimesh.graph.connected_components(dense.edges_unique, min_len=1)
    keep = np.zeros(len(dense.vertices),bool)
    for part in groups:
        if len(part)>=60:
            keep[part] = True
    dense.update_faces(keep[dense.faces].all(1))
    dense.remove_unreferenced_vertices()
    views = Views(LAB/'input'/key)
    rotation = views.align(dense)
    if dense.volume<0:
        dense.invert()
    low = dense.simplify_quadric_decimation(face_count=face_limit) if len(dense.faces)>face_limit else dense.copy()
    low.update_faces(low.nondegenerate_faces())
    low.remove_unreferenced_vertices()
    if len(low.faces) < 200 or not np.isfinite(low.vertices).all():
        raise ValueError('Bad decimation')
    # Quadric decimation on tall trucks can drop the last tread vertex or
    # overshoot below the ground. Restore the contact after simplification,
    # keeping the sill, wheel centres and both bumper positions fixed.
    pts = low.vertices.copy()
    floor = -views.size[1]*.5
    h = pts[:,1]-floor
    for axle in views.axles:
        offset = abs(pts[:,2]-axle['target_m'])
        for side in (-1,1):
            tread = (pts[:,0]*side>.25)&(offset<.29)
            if not tread.any():
                continue
            gap = h[tread].min()
            if .009 < abs(gap) < .08:
                weight = (1.-smooth(.03,.26,h))*(1.-smooth(.29,.44,offset))
                pts[:,1] -= gap*weight*smooth(.0,.24,pts[:,0]*side)
    low.vertices = pts
    metrics = views.comparison(low)
    print('Silhouette IoU', {k:v['silhouette_iou'] for k,v in metrics.items()}, flush=True)
    for identifier in [key]+(VARIANTS.get(key,[]) if variants else []):
        material = views if identifier==key else Views(LAB/'input'/identifier)
        mesh = bake(low,dense,material,size,identifier)
        result = output/(identifier+'.glb')
        if not np.isfinite(mesh.vertices).all() or not np.isfinite(mesh.visual.uv).all():
            raise ValueError('Non-finite geometry')
        mesh.export(result,include_normals=True,tree_postprocessor=shared_orm)
        print(identifier,len(dense.faces),'->',len(mesh.faces),'triangles',
              result.stat().st_size,'bytes',flush=True)
        info = {**meta,'source_body':key,'livery':identifier,'rotation':rotation.tolist(),
                'comparison_to_source_body':metrics,'baked_sha256':digest(result),
                'source_floor_m':float(low.bounds[0,1]),'axle_fit':views.axles,
                'triangles':len(mesh.faces),'texture_size':size,'size_m':mesh.extents.tolist()}
        (output/(identifier+'.json')).write_text(json.dumps(info,indent=2)+'\n')


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('vehicles',nargs='*')
    parser.add_argument('--faces',type=int,default=18000)
    parser.add_argument('--size',type=int,default=1024)
    parser.add_argument('--variants',action='store_true')
    args = parser.parse_args()
    output = ROOT/'play/Hunyuan'
    output.mkdir(parents=True,exist_ok=True)
    for key in args.vehicles or FAMILIES:
        if key not in FAMILIES:
            parser.error('Unknown body family '+key)
        run(key,args.faces,args.size,args.variants,output)
