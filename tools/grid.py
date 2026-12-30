"""Assemble an editable Blender study of the first 240 metres of the game.
Run node tools/mesh-check.mjs /private/tmp/bekasi-grid.json first.
"""
import bpy,sys,json,base64,math
import numpy as np
from pathlib import Path
from mathutils import Vector,Matrix
root=Path(__file__).resolve().parents[1]
args=sys.argv[sys.argv.index('--')+1:]
data=json.loads(Path(args[0]).read_bytes())
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.render.engine='CYCLES'
jingga=data.get('jingga',False)
fit_only='--fit-only' in args
scene.cycles.samples=48 if jingga else 24
scene.cycles.use_adaptive_sampling=True
scene.cycles.adaptive_threshold=.055
scene.cycles.max_bounces=3
scene.cycles.transparent_max_bounces=12
scene.cycles.use_denoising=True
scene.render.resolution_x=1440
scene.render.resolution_y=810
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='JPEG'
scene.render.image_settings.quality=94
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.view_settings.exposure=-.19 if jingga else -.42
scene.render.filepath=str(root/'art'/('JinggaRear.jpg' if jingga else 'StartingGrid.jpg'))
scene.world=bpy.data.worlds.new('Cahaya sore')
scene.world.use_nodes=True
tree=scene.world.node_tree
sky=tree.nodes.new('ShaderNodeTexSky')
sky.sun_elevation=.35
sky.sun_rotation=1.06
sky.sun_disc=False
sky.altitude=42
sky.air_density=1.22
tree.links.new(sky.outputs[0],tree.nodes.get('Background').inputs[0])
tree.nodes.get('Background').inputs[1].default_value=.31 if jingga else .3
if jingga:
    # The atlas contains reflected sky. Attenuate only the additional sky
    # reflected in gloss rays, keeping daylight in the shadows and the view.
    bounce=tree.nodes.new('ShaderNodeLightPath')
    factor=tree.nodes.new('ShaderNodeMath')
    factor.operation='MULTIPLY_ADD'
    factor.inputs[1].default_value=-.77
    factor.inputs[2].default_value=1.
    tree.links.new(bounce.outputs['Is Glossy Ray'],factor.inputs[0])
    sky_tone=tree.nodes.new('ShaderNodeVectorMath')
    sky_tone.operation='SCALE'
    tree.links.new(sky.outputs[0],sky_tone.inputs[0])
    tree.links.new(factor.outputs[0],sky_tone.inputs['Scale'])
    tree.links.new(sky_tone.outputs[0],tree.nodes.get('Background').inputs[0])
def collection(name):
    c=bpy.data.collections.get(name)
    if not c:
        c=bpy.data.collections.new(name)
        scene.collection.children.link(c)
    return c
def attach(name,data,cat):
    o=bpy.data.objects.new(name,data)
    collection(cat).objects.link(o)
    return o
lamp=bpy.data.lights.new('Low sun','SUN')
lamp.energy=5.6
lamp.angle=.049
lamp.color=(1,.808,.589)
sun=attach('Sunlight',lamp,'Lighting')
sun.rotation_euler=Vector((.28,-.44,-.89) if jingga else (.61,-.52,-.63)).to_track_quat('-Z','Y').to_euler()
if jingga:
    # Broad bounce from the sunlit west side of the roadway.
    fill=bpy.data.lights.new('Reflected skylight','AREA')
    fill.shape='RECTANGLE';fill.size=7;fill.size_y=2.15;fill.energy=455
    panel=attach('Verge bounce',fill,'Lighting')
    panel.location=(-3.5,23,4.2)
    panel.rotation_euler=Vector((6.1,-.6,-3.)).to_track_quat('-Z','Y').to_euler()
def eye(name,pos,target,focal):
    cam=attach(name,bpy.data.cameras.new(name),'Cameras')
    cam.data.lens=focal
    cam.location=pos
    cam.rotation_euler=(Vector(target)-Vector(pos)).to_track_quat('-Z','Y').to_euler()
    return cam
scene.camera=eye('Launch',data['eye'],data['aim'],28)
front=eye('On the grid',(-1.61,27.12,2.04) if jingga else (-1.89,25.61,1.44),(2.58,21.69,1.05),40 if jingga else 34)
eye('Chase',(2.35,14.92,2.81),(3.03,31,1.27),25)
eye('Canal side',(10,35,3.55),(0,24,2.14),30)
canal=eye('Kalimalang',(9,-27,40),(25,35,0),27)
def usemat(label,c,metal=0,rough=.64):
    m=bpy.data.materials.new(label)
    m.use_nodes=True
    m.diffuse_color=(*c,1)
    bs=m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(*c,1)
    bs.inputs['Roughness'].default_value=rough
    bs.inputs['Metallic'].default_value=metal
    return m
solid=usemat('Polished concrete and enamel',(.47,.47,.47),0,.58)
water=usemat('Kalimalang water',(.034,.073,.053),.21,.17)
yellow=usemat('Route sign',(.008,.124,.066))
cream=usemat('Reflective type',(.92,.91,.75))
white=usemat('Worn paint',(.58,.51,.39))
black=usemat('Letters',(.009,.009,.013))
amber=usemat('Fluorescent',(.95,.6,.07))
def read(b,dtype='<f4'):return np.frombuffer(base64.b64decode(b),dtype=dtype)
def vertex(m):
    nodes=m.node_tree.nodes
    attr=nodes.new('ShaderNodeVertexColor')
    attr.layer_name='Albedo'
    m.node_tree.links.new(attr.outputs[0],nodes.get('Principled BSDF').inputs['Base Color'])
vertex(solid)
steel=usemat('Wheel steel',(.68,.66,.64),.64,.51)
vertex(steel)
moulding=usemat('Injection moulded plastic',(.031,.03,.034),0,.42)
vertex(moulding)
lamps=usemat('Prismatic lamp & plated trim',(.8,.65,.38),0,.164)
lamps.node_tree.nodes.get('Principled BSDF').inputs['Coat Weight'].default_value=.91
vertex(lamps)
def textile(key):
    if not key.startswith('/art/'):return water if key=='river' else solid
    if (m:=bpy.data.materials.get(key)):return m
    auto=key not in ('/art/shops.webp','/art/asphalt.webp','/art/trees.webp','/art/permukiman.webp','/art/perkantoran.webp')
    m=usemat(key,(.36,.41,.43),0,.27 if auto else .79)
    nodes=m.node_tree.nodes
    link=m.node_tree.links.new
    img=nodes.new('ShaderNodeTexImage')
    img.image=bpy.data.images.load(str(root/'public'/key[1:]))
    img.image.pack()
    bs=nodes.get('Principled BSDF')
    link(img.outputs[0],bs.inputs['Base Color'])
    if jingga and key=='/art/kijang.webp':
        # A red-orange enamel base. Isolate worn red paint so the chromed
        # fittings and window seals retain their neutral albedo.
        split=nodes.new('ShaderNodeSeparateColor')
        link(img.outputs[0],split.inputs[0])
        chroma=nodes.new('ShaderNodeMath');chroma.operation='SUBTRACT'
        link(split.outputs[0],chroma.inputs[0]);link(split.outputs[1],chroma.inputs[1])
        pigment=nodes.new('ShaderNodeVectorMath');pigment.operation='SCALE'
        pigment.inputs[0].default_value=(-.29,.020,.013)
        link(chroma.outputs[0],pigment.inputs['Scale'])
        enamel=nodes.new('ShaderNodeVectorMath');enamel.operation='ADD'
        link(img.outputs[0],enamel.inputs[0]);link(pigment.outputs[0],enamel.inputs[1])
        link(enamel.outputs[0],bs.inputs['Base Color'])
    if auto:
        bs.inputs['Coat Weight'].default_value=.59
        bs.inputs['IOR'].default_value=1.47
        bs.inputs['Coat Roughness'].default_value=.115
        bs.inputs['Specular IOR Level'].default_value=.26
        # Orange peel breaks up highlights on old clearcoat without
        # bending window frames or adding more triangles to the panel.
        micro=nodes.new('ShaderNodeTexNoise')
        texcoord=nodes.new('ShaderNodeTexCoord')
        micro.inputs['Scale'].default_value=215
        micro.inputs['Detail'].default_value=2
        link(texcoord.outputs['Object'],micro.inputs['Vector'])
        bump=nodes.new('ShaderNodeBump')
        bump.inputs['Distance'].default_value=.00018
        bump.inputs['Strength'].default_value=.16
        link(micro.outputs['Fac'],bump.inputs['Height'])
        link(bump.outputs['Normal'],bs.inputs['Coat Normal'])
    if Path(key).stem in roof and 'mpv' not in key:
        # Assign transparency by atlas UV in the same window reveals as the game.
        y,x=np.mgrid[0:1254,0:1254]
        y=1253-y
        factor=np.ones(x.shape,dtype=np.float32)
        t=(y-82)/159
        factor[(t>=0)&(t<1)&(x>132-33*t)&(x<505+31*t)]=.66
        factor[(t>=0)&(t<1)&(x>749-39*t)&(x<1126+38*t)]=.30
        k='kijang' in key
        t=(y-765)/136 if k else (y-732)/(139 if 'carry' in key else 129)
        lo,hi=(450-85*t,589-6*t) if k else (285-85*t,453-5*t) if 'carry' in key else (320-75*t,478-11*t)
        factor[(t>0)&(t<1)&(x>lo)&(x<hi)]=.32
        factor[((y>762)&(y<905)&(((x>637)&(x<853))|((x>903)&(x<1163)))) if k else ((y>726)&(y<867)&(((x>549)&(x<741))|((x>798)&(x<1123))))]=.73
        mask=nodes.new('ShaderNodeTexImage')
        pic=mask.image=bpy.data.images.new('Glass '+key,1254,1254,alpha=False)
        pic.colorspace_settings.name='Non-Color'
        pic.pixels.foreach_set(np.repeat(factor.ravel(),4))
        pic.pack()
        decal=nodes.new('ShaderNodeMath')
        decal.operation='GREATER_THAN'
        decal.inputs[1].default_value=.32
        link(img.outputs[0],decal.inputs[0])
        keep=nodes.new('ShaderNodeMath')
        keep.operation='MAXIMUM'
        link(decal.outputs[0],keep.inputs[0])
        link(mask.outputs[0],keep.inputs[1])
        link(keep.outputs[0],bs.inputs['Alpha'])
        body_color=bs.inputs['Base Color'].links[0].from_socket
        tint=nodes.new('ShaderNodeMixRGB')
        tint.inputs[1].default_value=(.002,.007,.009,1.)
        alpha=nodes.new('ShaderNodeMath')
        alpha.operation='GREATER_THAN'
        alpha.inputs[1].default_value=.96
        link(keep.outputs[0],alpha.inputs[0])
        link(alpha.outputs[0],tint.inputs[0])
        link(body_color,tint.inputs[2])
        link(tint.outputs[0],bs.inputs['Base Color'])
    if 'trees' in key:
        link(img.outputs['Alpha'],bs.inputs['Alpha'])
        link(img.outputs[0],bs.inputs['Emission Color'])
        bs.inputs['Emission Strength'].default_value=.18
    elif 'asphalt' in key:
        tint=nodes.new('ShaderNodeVertexColor')
        tint.layer_name='Albedo'
        mult=nodes.new('ShaderNodeVectorMath')
        mult.operation='MULTIPLY'
        link(img.outputs[0],mult.inputs[0])
        link(tint.outputs[0],mult.inputs[1])
        link(mult.outputs[0],bs.inputs['Base Color'])
        bump=nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value=.34
        bump.inputs['Distance'].default_value=.016
        link(img.outputs[0],bump.inputs['Height'])
        link(bump.outputs[0],bs.inputs['Normal'])
    return m
roof={'angkot':(.217,.482,.592),'carry':(.35,.025,.014),'kijang':(.49,.021,.009),'mikro':(.74,.78,.84),'mpv':(.44,.45,.48)}
geos=[]
for o in data['library']:
    label,key=o['name'],o['key']
    xyz=read(o['pos']).reshape(-1,3)[:,[2,0,1]]
    idx=read(o['idx'],'<u4').reshape(-1,3)
    mesh=bpy.data.meshes.new(Path(label).stem)
    mesh.from_pydata(xyz.tolist(),[],idx.tolist())
    mesh.update()
    if o['color']:
        rgb=read(o['color']).reshape(-1,3)
        rgba=np.ones((len(xyz),4),dtype=np.float32);rgba[:,:3]=rgb
        color=mesh.color_attributes.new(name='Albedo',type='FLOAT_COLOR',domain='POINT')
        color.data.foreach_set('color',rgba.ravel())
    mesh.materials.append(lamps if label.startswith(('Fascia','Hatch')) else moulding if label.startswith(('Bumper','WingMirror')) else textile(key))
    # Canvas text and glazing run in WebGL. For the studio study use
    # a smoked pane in the untextured cutouts so sky reflects on glass.
    if label in ('Glazing','Nameplate'):
        pane=usemat('Civic glass',(.022,.105,.15) if label=='Nameplate' else (.078,.148,.174),.37,.168)
        pane.node_tree.nodes.get('Principled BSDF').inputs['Coat Weight'].default_value=.68
        mesh.materials[0]=pane
    if label.startswith(('Cabin','Bumper','Fascia','Hatch','WingMirror')):
        for f in mesh.polygons:f.use_smooth=True
    if label=='RollingWheel':
        for f in mesh.polygons:f.use_smooth=True
        mesh.materials.append(steel)
        polished=(rgb[idx].mean(axis=(1,2))>.165)
        mesh.polygons.foreach_set('material_index',polished.astype(np.int32))
    if o['uv']:
        uv=read(o['uv'],'<u2').astype(np.float32)/65535 if o['uv16'] else read(o['uv'])
        uv=uv.reshape(-1,2).copy()
        if Path(key).stem in roof:
            m=usemat('Pressed roof '+key,roof[Path(key).stem],0,.24)
            m.node_tree.nodes.get('Principled BSDF').inputs['Coat Weight'].default_value=.77
            mesh.materials.append(m)
            for f in mesh.polygons:
                if uv[f.vertices[0],0]<0:f.material_index=1
                f.use_smooth=True
            wheel=uv[:,0]>1.5
            uv[wheel]%=2
        coords=uv[idx.ravel()].ravel()
        mesh.uv_layers.new(name='Atlas').data.foreach_set('uv',coords)
    geos.append(mesh)
conv=Matrix(((0,0,1,0),(1,0,0,0),(0,1,0,0),(0,0,0,1)))
for category,i,elements,*_ in data['instances']:
    g=geos[i]
    if g.name.startswith('letters') or g.name.startswith('advert'):continue
    obj=attach(g.name,g,category)
    obj.matrix_world=conv@Matrix(np.array(elements).reshape(4,4)).transposed()@conv.inverted()
def board(label,center,w,h,material):
    x,y,z=center
    mesh=bpy.data.meshes.new(label)
    mesh.from_pydata([(x+dx*w/2*.9979,y-dx*w/2*.0648,z+dz*h/2) for dx,dz in [(-1,-1),(1,-1),(1,1),(-1,1)]],[],[(0,1,2,3)])
    mesh.materials.append(material)
    return attach(label,mesh,'Lettering')
def typeface(s,center,h,material):
    text=bpy.data.curves.new('Paint','FONT');text.body=s
    text.align_x='CENTER';text.align_y='CENTER'
    text.size=h;text.extrude=.002;text.materials.append(material)
    ob=attach(s,text,'Lettering')
    ob.location=center;ob.rotation_euler.x=math.pi/2;ob.rotation_euler.z=-.0648
bpy.context.view_layer.update()
if data.get('views'):
    # Independent camera and light positions for repeatable checks of all
    # seven in-game coach bodies from their actual exported triangle data.
    out=Path(args[1]) if len(args)>1 else root/'art'/'validation'
    out.mkdir(parents=True,exist_ok=True)
    bpy.ops.mesh.primitive_plane_add(size=1500,location=(0,20,-.006))
    bpy.context.object.data.materials.append(usemat('Studio floor',(.085,.09,.096),0,.75))
    sun.rotation_euler=Vector((.52,.31,-.75)).to_track_quat('-Z','Y').to_euler()
    fill=bpy.data.lights.new('Rim','AREA')
    fill.shape='RECTANGLE';fill.size=6;fill.size_y=1.65;fill.energy=240
    panel=attach('Broad reflection',fill,'Lighting')
    scene.render.resolution_x=1360
    scene.render.resolution_y=824
    scene.cycles.samples=29
    for i,v in enumerate(data['views']):
        label=v['name']
        if args[2:] and label not in args[2:]:continue
        for car in data['views']:
            c=bpy.data.collections.get(car['name'])
            if c:c.hide_render=car['name']!=label
        panel.location=(1.8,13*i-2.5,4.3)
        panel.rotation_euler=Vector((-1,2.5,-3.)).to_track_quat('-Z','Y').to_euler()
        pos=[5.1,13*i-5.08,1.56] if label=='apv' else [-5.34,13*i-5.17,1.68]
        scene.camera=eye(label,pos,[-.065,13*i,1.018],49 if label in ('long','kapsul') else 51)
        scene.render.filepath=str(out/(label+'-studio.jpg'))
        bpy.ops.render.render(write_still=True)
    sys.exit(0)
if data.get('tour'):
    tour=data['tour']
    # Render the same vertical FOV as the real-time camera.
    scene.camera=eye('Tour',tour['eye'],tour['aim'],18*9/16/math.tan(math.radians(tour['fov']*.5)))
    if 'street' in tour:
        scene.render.filepath=str(Path(args[0]).with_suffix('.jpg'))
    else:
        scene.render.filepath=str(root/'art'/('Tour-%02d.jpg'%(tour['id']+1)))
    scene.cycles.samples=20
    if '--review' in args:
        scene.render.resolution_percentage=67
        scene.cycles.samples=10
    # Render the canal's moving surface as a still for this camera check.
    nt=water.node_tree
    tex=nt.nodes.new('ShaderNodeTexNoise')
    tex.inputs['Scale'].default_value=5.5
    coords=nt.nodes.new('ShaderNodeTexCoord')
    nt.links.new(coords.outputs['Object'],tex.inputs['Vector'])
    bump=nt.nodes.new('ShaderNodeBump')
    bump.inputs['Distance'].default_value=.035
    nt.links.new(tex.outputs[0],bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'],nt.nodes.get('Principled BSDF').inputs['Normal'])
    scene.world.node_tree.nodes.get('Background').inputs[1].default_value=.49
    scene.view_settings.exposure=-.12
    bpy.ops.render.render(write_still=True)
    sys.exit(0)
base=bpy.data.objects['BecakayuSign'].matrix_world
board('Kalimalang',base@Vector((.315,-4.27,6.65)),6.58,1.68,yellow)
typeface('KALIMALANG',base@Vector((.339,-4.6,6.65)),.733,cream)
typeface('^',base@Vector((.339,-1.66,6.74)),.847,cream)
typeface('I',base@Vector((.339,-1.66,6.52)),.728,cream)
if jingga:
    base=bpy.data.objects['kijang'].matrix_world
    teal=usemat('Blue door enamel',(.023,.275,.428),0,.29)
    def plaquette(label,xyz,dims,mat):
        bpy.ops.mesh.primitive_cube_add(size=1)
        plate=bpy.context.object
        plate.name='GEO-'+label
        plate.dimensions=dims
        bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
        plate.matrix_world=base@Matrix.Translation(xyz)
        plate.data.materials.append(mat)
        edge=plate.modifiers.new('Stamped return','BEVEL')
        edge.width=.002;edge.segments=3
    def sign(label,xyz,height,mat,angle=0):
        txt=bpy.data.curves.new('Route lettering','FONT')
        txt.body=label;txt.align_x='CENTER';txt.align_y='CENTER'
        txt.size=height;txt.extrude=.0005;txt.materials.append(mat)
        item=attach(label,txt,'Lettering')
        item.matrix_world=base@Matrix.Translation(xyz)@Matrix.Rotation(angle,4,'Z')@Matrix.Rotation(math.pi/2,4,'X')
    plaquette('Koasi sign',(-.425,-.955,.874),(.25,.009,.34),cream)
    plaquette('Door enamel',(-.425,-.961,.874),(.242,.007,.331),teal)
    sign('02',(-.425,-.968,.891),.255,cream)
    sign('K O A S I',(-.425,-.968,.742),.043,cream)
    sign('02',(-.112,0,2.112),.13,black,-math.pi/2)
    sign('02',(.14,0,2.112),.13,black,math.pi/2)
else:
    base=bpy.data.objects['angkot'].matrix_world
    typeface('01',base@Vector((-.52,0,2.143)),.19,black)
# In-game paint is shaded in GLSL. Recreate the same intervals as geometry.
verts=[];faces=[]
for x in [-6.996,-2.46,2.46,6.996]:
    for d in range(-120,180,12):
        idx=len(verts)
        for t,v in [(0,-.061),(0,.061),(12 if abs(x)>6 else 4,.061),(12 if abs(x)>6 else 4,-.061)]:
            verts.append(((d+t)*.0648+(x+v)*.9979,(d+t)*.9979-(x+v)*.0648,.009))
        faces.append([idx+i for i in range(4)])
paint=bpy.data.meshes.new('Lane stripes')
paint.from_pydata(verts,[],faces);paint.materials.append(white)
attach('Lane stripes',paint,'Road surface')
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.region_3d.view_perspective='CAMERA'
        area.spaces.active.shading.color_type='TEXTURE'
        area.spaces.active.overlay.show_overlays=False
if jingga and len(args)>1:
    # Match the supplied 739 x 415 street photo using a perspective solve.
    solve=json.loads(Path(args[1]).read_text())
    _,_,_,distance,focal,cx,cy=solve['v']
    orient=base.to_3x3().normalized()
    def axis(a):
        x,y,z=a
        return orient@Vector((z,x,y))
    right,down,forward=map(axis,solve['basis'])
    fitcam=attach('KOASI reference',bpy.data.cameras.new('KOASI 739 x 415'),'Cameras')
    fitcam.location=base.translation+axis((0,1,0))-forward*distance
    fitcam.rotation_euler=Matrix((right,-down,-forward)).transposed().to_euler()
    fitcam.data.sensor_fit='HORIZONTAL'
    fitcam.data.sensor_width=36
    fitcam.data.lens=focal*36/739
    fitcam.data.shift_x=(369.5-cx)/739
    fitcam.data.shift_y=(cy-207.5)/739
    scene.camera=fitcam
    scene.render.resolution_x=739 if fit_only else 1478
    scene.render.resolution_y=415 if fit_only else 830
    scene.render.filepath=str(Path(args[0]).with_name('jingga-proof.jpg') if fit_only else root/'art'/'JinggaFit.jpg')
    scene.cycles.samples=28 if fit_only else 56
    bpy.ops.render.render(write_still=True)
    if fit_only:sys.exit(0)
    scene.camera=bpy.data.objects['Launch']
    scene.render.resolution_x=1440
    scene.render.resolution_y=810
    scene.render.filepath=str(root/'art'/'JinggaRear.jpg')
    scene.cycles.samples=42
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art'/('Jingga.blend' if jingga else 'StartingGrid.blend')),compress=True)
bpy.ops.render.render(write_still=True)
scene.camera=front
scene.render.filepath=str(root/'art'/('Jingga.jpg' if jingga else 'BiruLangit.jpg'))
bpy.ops.render.render(write_still=True)
if not jingga:
    scene.camera=canal
    scene.render.filepath=str(root/'art'/'Kalimalang.jpg')
    bpy.ops.render.render(write_still=True)
