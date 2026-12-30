"""Build the mapped blocks in Blender and bake short facade/slab lists for the WebGL batches."""
import bpy, math, json
from pathlib import Path
from mathutils import Vector
from mathutils.geometry import tessellate_polygon
root=Path(__file__).resolve().parents[1]
blocks=json.loads((root/'src'/'blocks.json').read_text())
raw=(root/'src'/'kalimalang.js').read_text().split('export default ')[1]
line=json.loads(raw)
line=[Vector(((x-line[0][0])*.5936,-(y-line[0][1])*.5936)) for x,y in line]
def frame(d):
    for p,q in zip(line,line[1:]):
        tangent=q-p
        if d<tangent.length:
            u=tangent.normalized()
            return p+u*d,u,Vector((u.y,-u.x))
        d-=tangent.length
    raise ValueError(d)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
colors=['38515f','c6bcac','837864','90a1aa','738481','d2d6d1','66686e']
mats=[]
for c in colors:
    m=bpy.data.materials.new(c)
    m.diffuse_color=[(v/255)**2.2 for v in bytes.fromhex(c)]+[1]
    mats.append(m)
baked={}
for key,items in blocks.items():
    collection=bpy.data.collections.new('Segment '+key)
    scene.collection.children.link(collection)
    for d,l,h,*coords in items:
        origin,along,lateral=frame(d)
        base=origin+l*lateral
        ring=[Vector((x,z)) for x,z in zip(coords[::2],coords[1::2])]
        packed=[];verts=[];faces=[];paint=[]
        def face(points,color):
            start=len(verts)
            faces.append(list(range(start,start+len(points))))
            paint.append(color)
            for p,y in points:verts.append((p.x,p.y,y))
        def extrusion(lo,hi,k,colour,band=False):
            for i,p in enumerate(ring):
                q=ring[(i+1)%len(ring)]
                if (q-p).length<.25:continue
                face([(p*k,lo),(q*k,lo),(q*k,hi),(p*k,hi)],colour)
            if band:
                for i,p in enumerate(ring):
                    q=ring[(i+1)%len(ring)]
                    face([(p,hi),(p*k,hi),(q*k,hi),(q,hi)],colour)
        extrusion(-.2,h,1,0)
        extrusion(0,min(3,h*.43),1.012,2)
        extrusion(h-.45,h+.21,1.042,1,True)
        if h>16:
            for floor in range(4,h-2,7 if h<65 else 10):
                extrusion(floor-.32,floor,1.039,1 if floor%3 else 5,True)
            extrusion(h,h+1.9,.62,6)
        face([(p,h) for p in ring],2)
        data=bpy.data.meshes.new('Building')
        data.from_pydata(verts,[],faces)
        data.update()
        for mat in mats:data.materials.append(mat)
        for poly,col in zip(data.polygons,paint):poly.material_index=col
        obj=bpy.data.objects.new(f'KM{d:04d} {h}m',data)
        collection.objects.link(obj)
        obj.location=(base.x,base.y,0)
        obj.rotation_euler.z=math.atan2(lateral.y,lateral.x)
        obj['osm_render_height']=h
        data.calc_loop_triangles()
        # Quantized vertices keep the full baked mesh smaller than texture maps.
        for poly in data.polygons:
            if len(poly.vertices)!=4:continue
            a,b,c,f=[data.vertices[v].co for v in poly.vertices]
            packed+= [poly.material_index,*[round(v*100) for p in (a,b,c,f) for v in p]]
        baked.setdefault(key,[]).append([d,l,packed])
# In the editable overview the street and water follow the open centreline.
for label,l,r,z,material in [('Kalimalang',-7.38,7.38,-.008,6),('Canal',10,41,-.42,0)]:
    v=[];f=[]
    for i,p in enumerate(line):
        a=(line[min(len(line)-1,i+1)]-line[max(i-1,0)]).normalized()
        t=Vector((a.y,-a.x))
        for offset in (l,r):
            xy=p+offset*t;v.append((*xy,z))
        if i:f.append((2*i-2,2*i-1,2*i+1,2*i))
    m=bpy.data.meshes.new(label);m.from_pydata(v,[],f);m.materials.append(mats[material])
    scene.collection.objects.link(bpy.data.objects.new(label,m))
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.clip_end=30000
            space.region_3d.view_location=Vector((3780,165,40))
            space.region_3d.view_distance=470
            space.shading.color_type='MATERIAL'
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art'/'City.blend'),compress=True)
(root/'src'/'skyline.json').write_text(json.dumps(baked,separators=(',',':')))
print('Exported',sum(len(x) for x in baked.values()),'buildings')
