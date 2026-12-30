"""Relight the K02 master without overwriting it.
From kalimalang/, with the local Blender 5.1 executable on PATH:
Blender -b --factory-startup art/Jingga.blend --python-exit-code 1 -P tools/hujan.py -- --walk
Blender -b --factory-startup art/Hujan.blend --python-exit-code 1 -P tools/hujan.py -- --check --still
Use --draft 24 for an unsaved lighting preview. --check reloads the finished
master and never overwrites it. Postage-stamp previews and the full-resolution
scene share the same locked exposure and geometric movement.
"""
import argparse
import math
import random
import sys
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector
import numpy as np

root = Path(__file__).resolve().parents[1]
art = root / 'art'
sys.path.insert(0, str(root / 'tools'))
cli = argparse.ArgumentParser()
cli.add_argument('--draft', type=int, default=0, help='Render a draft frame without saving a .blend')
cli.add_argument('--check', action='store_true', help='Verify a reloaded Hujan.blend instead of rebuilding')
cli.add_argument('--still', action='store_true')
cli.add_argument('--walk', action='store_true', help='Render 48 PNGs at preview size from the saved scene')
cli.add_argument('--bare', action='store_true', help='Skip the optional roadside set for a lighting check')
cli.add_argument('--metal', action='store_true', help='Use compiled Cycles Metal kernels when available')
cli.add_argument('--samples', type=int)
cli.add_argument('--width', type=int)
args = cli.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
D = bpy.data
S = bpy.context.scene
C = S.cycles
prefs = bpy.context.preferences.addons['cycles'].preferences
C.device = 'CPU'
if args.metal and 'METAL' in {i[0] for i in prefs.get_device_types(bpy.context)}:
    prefs.compute_device_type = 'METAL'
    prefs.get_devices()
    for device in prefs.devices:
        device.use = device.type == 'METAL'
    if any(device.use for device in prefs.devices):
        C.device = 'GPU'
def render():
    if args.walk:
        C.samples = args.samples or 6
        S.render.resolution_x = args.width or 640
        S.render.resolution_y = round(S.render.resolution_x * 9/16)
        S.render.filepath = str(art/'hujan/frames/walk-')
        bpy.ops.render.render(animation=True)
    if args.still or args.draft:
        S.frame_set(args.draft or 24)
        C.samples = args.samples or (8 if args.draft else 96)
        S.render.resolution_x = args.width or (800 if args.draft else 1920)
        S.render.resolution_y = round(S.render.resolution_x * 9/16)
        S.render.filepath = str(art/('hujan/draft-%02d.png'%args.draft if args.draft else 'Hujan.png'))
        bpy.ops.render.render(write_still=True)

def verify_master():
    from bpy_extras.object_utils import world_to_camera_view
    assert S.render.engine == 'CYCLES' and S.render.fps == 24 and S.frame_end == 48
    assert all(image.packed_file for image in D.images if image.source == 'FILE')
    for name in ('diffuse', 'disp', 'rough', 'normal'):
        image = D.images[name+'.jpg']
        assert image.size[0] >= 2048 and image.packed_file
        if name != 'diffuse':
            assert image.colorspace_settings.name == 'Non-Color'
    asphalt = D.materials['/art/asphalt.webp']
    assert asphalt.displacement_method == 'BOTH'
    assert asphalt.node_tree.nodes['Material Output'].inputs['Displacement'].is_linked
    assert S.camera.data.lens == 28 and S.camera.data.dof.use_dof
    assert not D.objects['kijang'].hide_render
    assert D.objects['GEO · Rain 0'].visible_camera
    # Check the actual loaded transforms between source keys. The rear lamps
    # and kiosk are the first things clipped if this shot is inadvertently reframed.
    car = D.objects['kijang'].matrix_world.copy()
    points = [car @ Vector((2.11,side*.9,.75)) for side in (-1,1)]
    points += [Vector((-7.15,22.55,1.24))]
    samples, focus, rainfall = [], [], []
    for half in range(2,97):
        S.frame_set(half//2, subframe=.5*(half%2))
        view = S.camera
        samples.append(tuple(view.location))
        focus.append(view.data.dof.focus_distance)
        rainfall.append(D.objects['GEO · Rain 0'].location.z)
        for point in points:
            x, y, z = world_to_camera_view(S, view, point)
            assert 0<x<1 and 0<y<1 and z>0, (half/2, point, x, y, z)
    delta = np.diff(samples,axis=0)
    assert np.all(delta[:,1] > 0) and np.max(np.linalg.norm(delta,axis=1))<.05
    assert np.all(np.diff(rainfall)<0) and np.all(np.diff(focus)<0)
    assert abs(S.view_settings.exposure+.15)<.00001
    S.frame_set(24)
    print('Validated', len(samples),'poses with focus from %.2f to %.2f m'%(focus[0],focus[-1]),
          'and',sum(1 for i in D.images if i.packed_file),'packed textures', flush=True)

if args.check:
    assert Path(D.filepath).name == 'Hujan.blend', '--check expects the saved Hujan.blend'
    verify_master()
    render()
    sys.exit(0)
assert Path(D.filepath).name == 'Jingga.blend', 'Start with the unmodified Jingga scene'
S.render.engine = 'CYCLES'
C.samples = 64
C.use_adaptive_sampling = True
C.adaptive_threshold = .035
C.use_animated_seed = False
C.max_bounces = 4
C.glossy_bounces = 3
C.diffuse_bounces = 2
C.transparent_max_bounces = 12
C.volume_bounces = 0
C.caustics_reflective = C.caustics_refractive = False
C.sample_clamp_indirect = 5
C.use_denoising = True
C.denoising_use_gpu = False
C.denoiser = 'OPENIMAGEDENOISE'
S.render.resolution_x = 1920
S.render.resolution_y = 1080
S.render.resolution_percentage = 100
S.render.image_settings.file_format = 'PNG'
S.render.image_settings.color_mode = 'RGB'
S.render.image_settings.compression = 20
S.render.fps = 24
S.frame_start, S.frame_end = 1, 48
S.render.use_persistent_data = True
S.render.use_motion_blur = True
S.render.motion_blur_shutter = .37
S.view_settings.view_transform = 'AgX'
S.view_settings.look = 'AgX - Medium High Contrast'
S.view_settings.exposure = -.15
S.render.filepath = '//hujan/frames/walk-'
rng = random.Random(289)
fixtures = D.collections.new('Hujan · Practical lights')
S.collection.children.link(fixtures)
weather = D.collections.new('Hujan · Storm')
S.collection.children.link(weather)

def obj(name, data, group, pos=(0,0,0)):
    o = D.objects.new(name, data)
    group.objects.link(o)
    o.location = pos
    return o

def beam(name, pos, watts, color, direction=(0,0,-1), size=1.0, width=None, cone=None):
    data = D.lights.new(name, 'SPOT' if cone else 'AREA')
    o = obj(name, data, fixtures, pos)
    o.rotation_euler = Vector(direction).to_track_quat('-Z','Y').to_euler()
    data.energy = watts
    data.color = color
    if cone:
        data.shadow_soft_size = size
        data.spot_size = math.radians(cone)
        data.spot_blend = .75
    else:
        data.shape = 'RECTANGLE'
        data.size = size
        data.size_y = width if width else size
    return o

def mat(name):
    m = D.materials.new(name)
    m.use_nodes = True
    return m

def bsdf(m):
    return m.node_tree.nodes['Principled BSDF']

def setval(tree, slot, val):
    if isinstance(val, bpy.types.NodeSocket):
        tree.links.new(val, slot)
    else:
        slot.default_value = val

def node(tree, kind, name, x, y, inputs=None):
    n = tree.nodes.new(kind)
    n.label = n.name = name
    n.location = (x,y)
    for i, v in (inputs or {}).items():
        setval(tree,n.inputs[i],v)
    return n

def op(tree, what, a, b, x, y, label, clamp=False):
    n = node(tree,'ShaderNodeMath',label,x,y,{0:a,1:b})
    n.operation = what
    n.use_clamp = clamp
    return n.outputs[0]

def tint(tree, a, b, mix, x, y, label, how='MIX'):
    n = node(tree,'ShaderNodeMixRGB',label,x,y,{0:mix,1:a,2:b})
    n.blend_type = how
    return n.outputs[0]

def glow(name,color,strength):
    m = mat(name)
    bs = bsdf(m)
    bs.inputs['Base Color'].default_value = (*color,1)
    bs.inputs['Roughness'].default_value = .2
    bs.inputs['Emission Color'].default_value = (*color,1)
    bs.inputs['Emission Strength'].default_value = strength
    return m

def assign(o,m,test):
    mesh = o.data
    if m.name in mesh.materials:
        return
    mesh.materials.append(m)
    colors = mesh.color_attributes.get('Albedo')
    for face in mesh.polygons:
        x,y,z = face.center
        c = colors.data[face.vertices[0]].color if colors else (0,0,0,1)
        if test(x,abs(y),z,*c[:3]):
            face.material_index = len(mesh.materials)-1

# Pull the K02 and its independent enamel lettering across to the stopping lane.
for o in [*D.collections['Jingga'].objects, *[D.objects[k] for k in (
        '02', '02.001', '02.002', 'K O A S I', 'GEO-Koasi sign', 'GEO-Door enamel')]]:
    o.location.x -= 4.10
for name in ('Guard.030','Guard.031','Pucuk.008','Lili.022','Lili.023','Sunlight','Verge bounce'):
    D.objects[name].hide_render = True
    D.objects[name].hide_viewport = True
# Keep all vegetation beyond the former clump at the kiosk footprint.
trees = D.objects['trees.001'].data
bm = bmesh.new()
bm.from_mesh(trees)
overlap = [f for f in bm.faces if 18<f.calc_center_median().y<24.5 and -8.5<f.calc_center_median().x<-5]
assert len(overlap)==4, 'check kiosk foliage footprint before pruning'
bmesh.ops.delete(bm, geom=overlap, context='FACES')
bm.to_mesh(trees)
bm.free()
trees.update()
# Districts behind the shot and beyond the fog cutoff stay editable.
for sector in ('Kalimalang 0', 'Kalimalang 3', 'Kalimalang 4'):
    D.collections[sector].hide_render = True
bpy.context.view_layer.update()
hero = D.objects['kijang'].matrix_world
S.world = D.worlds.new('Jakarta · Overcast midnight')
S.world.use_nodes = True
S.world.node_tree.nodes['Background'].inputs['Color'].default_value = (.009,.025,.064,1)
D.materials['/art/trees.webp'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = .012
cool = (.55, .85, 1)
warm = (1,.47,.15)
crimson = (1,.009,.003)
tube = glow('MAT · Mercury street lens',cool,32)
tail = glow('MAT · Ruby reflector',crimson,4.4)
head = glow('MAT · Halogen optics',(1,.78,.48),18)
for o in list(S.objects):
    if o.name.split('.')[0]=='Lamp' and -2<o.location.y<150 and o.location.x<20:
        assign(o,tube,lambda x,y,z,r,g,b:z>7.9 and r+g+b>1.45)
        beam('PJU · Jalan Kalimalang',o.matrix_world @ Vector((0,2.19,7.92)),840,cool,size=.78,width=.28)
    if o.name.startswith('Hatch'):
        assign(o,tail,lambda x,y,z,r,g,b:r>.29 and g<.17*r and y>.64)
    if o.name.startswith('Fascia'):
        assign(o,head,lambda x,y,z,r,g,b:r+g+b>1.1 and y>.50 and .64<z<.89 and x< -2)
for side in (-1,1):
    beam('K02 · stop',hero @ Vector((2.155,side*.89,.75)),7,crimson,hero.to_3x3() @ Vector((1,0,-.62)),.13,.14)
    beam('K02 · dipped beam',hero @ Vector((-2.28,side*.68,.77)),195,(1,.8,.57),hero.to_3x3() @ Vector((-1,0,-.14)),.11,cone=56)
beam('K02 · fare light',hero @ Vector((.84,0,1.66)),35,warm,size=.55,width=.23)
beam('K02 · dashboard',hero @ Vector((-.72,0,1.61)),15,(1,.62,.26),size=.34,width=.13)
beam('K02 · number plate',hero @ Vector((2.18,0,.843)),.52,(1,.62,.36),hero.to_3x3() @ Vector((-.37,0,-1)),.23,.032)
beam('Canopy · bounced cool strip',(-4,16.6,4.8),240,(.63,.84,1),(1.6,3.4,-3.2),6,.8)
beam('Flyover · amber vapour',(4.4,24.3,5.9),540,(1,.39,.11),(-4,-1.7,-5.2),3,.44)
beam('Flyover · distant vapour',(5,47,6.4),900,(1,.32,.09),(-2,0,-6),2,.48)
beam('Kalimalang · sign wash',(-1.8,44,3.7),156,cool,(.3,3.8,3),4,.22)
beam('Street restaurant · amber window',(-8,33.1,2.5),165,(1,.32,.08),(5,-1,-2),2,1.1)

def lamp_cover(label, base, local, dimensions, material):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object
    o.name = 'GEO · '+label
    for v in o.data.vertices:
        for i in range(3):
            v.co[i] *= dimensions[i]
    o.location = base @ Vector(local)
    o.rotation_euler = base.to_euler()
    o.data.materials.append(material)
    bevel = o.modifiers.new('Moulded lens edge', 'BEVEL')
    bevel.width = min(dimensions)*.3
    bevel.segments = 3
    return o
carry = D.objects['carry'].matrix_world
dome = glow('MAT · Cabin diffuser', (1,.43,.085), 7.2)
lamp_cover('K02 · plafon', hero, (.84,0,1.792), (.115,.51,.028), dome)
beam('K02 · dome bounce',hero @ Vector((1.45,0,1.48)),6,(1,.35,.09),hero.to_3x3() @ Vector((-1,.2,-.38)),.34,.1)
for side in (-1,1):
    lamp_cover('KWK · brake lens', carry, (2.13,side*.877,.796), (.058,.096,.163), tail)
    beam('KWK · stop',carry @ Vector((2.24,side*.877,.796)),6.5,crimson,carry.to_3x3() @ Vector((1,0,-.55)),.12,.13)
beam('KWK · cabin',carry @ Vector((.72,0,1.74)),14,warm,size=.52,width=.23)
# Residual rain collects on the K02 clearcoat. Sample the body in object
# space so droplets remain fixed as the viewpoint moves.
def droplets():
    m = D.materials['/art/kijang.webp']
    t = m.node_tree
    p = bsdf(m)
    coord = node(t,'ShaderNodeTexCoord','Enamel position',-1340,-970)
    water = node(t,'ShaderNodeTexVoronoi','Beading',-1040,-970,{'Vector':coord.outputs['Object'],'Scale':69})
    beads = node(t,'ShaderNodeMapRange','Drops',-740,-920,{0:water.outputs[0],1:.04,2:.235,3:1.,4:0.})
    beads.interpolation_type = 'SMOOTHERSTEP'
    original = p.inputs['Coat Normal'].links[0].from_socket
    bump = node(t,'ShaderNodeBump','Beaded clearcoat',-440,-905,{'Height':beads.outputs[0],'Distance':.001,'Strength':.43,'Normal':original})
    setval(t,p.inputs['Coat Normal'],bump.outputs['Normal'])
    p.inputs['Coat Weight'].default_value = .88
    p.inputs['Coat Roughness'].default_value = .084
droplets()

def pave():
    m = D.materials['/art/asphalt.webp']
    tree = m.node_tree
    p = bsdf(m)
    original = p.inputs['Base Color'].links[0].from_socket
    for n in tree.nodes:
        n.location += Vector((-1730,1250))
    p.location = (670,550)
    tree.nodes['Material Output'].location = (1020,520)
    # The local district buffers are already in world metres. All channels share
    # a planar, top-down UV, and wetness uses a larger, continuous world field.
    for o in list(S.objects):
        if o.type != 'MESH' or m.name not in o.data.materials:
            continue
        a = o.data
        uv = a.uv_layers.new(name='Metres · 3m')
        for loop in a.loops:
            v = a.vertices[loop.vertex_index].co
            uv.data[loop.index].uv = (v.x / 3, v.y / 3)
        a.uv_layers.active_index = 0
    uv = node(tree,'ShaderNodeUVMap','Scan mapping',-2120,120)
    uv.uv_map = 'Metres · 3m'
    def texture(name,y):
        img = D.images.load(str(art/'hujan'/(name+'.jpg')))
        if name!='diffuse':
            img.colorspace_settings.name = 'Non-Color'
        img.pack()
        n = node(tree,'ShaderNodeTexImage','Asphalt 02 · '+name,-1840,y,{0:uv.outputs[0]})
        n.image = img
        return n.outputs[0]
    albedo = texture('diffuse',720)
    rough = texture('rough',340)
    normal = texture('normal',-40)
    height = texture('disp',-410)
    pos = node(tree,'ShaderNodeNewGeometry','Shared position',-1900,-820).outputs['Position']
    noise = node(tree,'ShaderNodeTexNoise','Runoff depressions',-1630,-830,{'Vector':pos,'Scale':.76,'Detail':5,'Roughness':.64,'Distortion':.32})
    fract = op(tree,'MULTIPLY',height,.22,-1330,-620,'Aggregate relief')
    puddle = op(tree,'SUBTRACT',noise.outputs[0],fract,-1110,-750,'Flooded basins')
    mask = node(tree,'ShaderNodeMapRange','Meniscus',-870,-730,{0:puddle,1:.33,2:.412}).outputs[0]
    color = tint(tree,albedo,original,.24,-1100,790,'Baked vertex wear')
    color = tint(tree,color,(.46,.49,.53,1),1,-730,800,'Darkened tar','MULTIPLY')
    setval(tree,p.inputs['Base Color'],tint(tree,color,(.014,.018,.021,1),mask,-380,810,'Standing water'))
    r = op(tree,'MULTIPLY',rough,.49,-1000,315,'Wet roughness')
    setval(tree,p.inputs['Roughness'],tint(tree,r,(.057,.057,.057,1),mask,-260,390,'Pool gloss'))
    p.inputs['IOR'].default_value = 1.395
    relief = op(tree,'SUBTRACT',1,mask,-545,-640,'Exposed aggregate')
    amp = op(tree,'MULTIPLY',relief,.61,-240,-530,'Wet relief')
    normal_node = node(tree,'ShaderNodeNormalMap','Tangent aggregate',-35,0,{'Color':normal,'Strength':amp})
    normal_node.uv_map = 'Metres · 3m'
    # Fresnel ripples decay between impacts. Phase is keyed in scene time.
    vor = node(tree,'ShaderNodeTexVoronoi','Rain impact sites',-1270,-1180,{'Vector':pos,'Scale':3.3})
    phase = op(tree,'ADD',vor.outputs['Distance'],vor.outputs['Color'],-985,-1200,'Stagger')
    waves = op(tree,'MULTIPLY',phase,48,-730,-1240,'Wavelength')
    time = node(tree,'ShaderNodeValue','Phase · 24fps',-699,-1480).outputs[0]
    for frame in (0,61):
        time.default_value = frame*1.05
        time.keyframe_insert('default_value',frame=frame)
    drift = op(tree,'SUBTRACT',waves,time,-517,-1200,'Travel')
    wave = op(tree,'SINE',drift,0,-314,-1160,'Wavefront')
    fade = node(tree,'ShaderNodeMapRange','Ring falloff',-565,-920,{0:vor.outputs['Distance'],1:.04,2:.37,3:1.,4:0.}).outputs[0]
    ripple = op(tree,'MULTIPLY',wave,fade,-54,-1040,'Decay')
    ripple = op(tree,'MULTIPLY',ripple,mask,150,-980,'Puddles only')
    bump = node(tree,'ShaderNodeBump','Capillary waves',350,-270,{'Height':ripple,'Distance':.00016,'Strength':.8,'Normal':normal_node.outputs[0]})
    setval(tree,p.inputs['Normal'],bump.outputs['Normal'])
    # Use genuine displacement on a locally tessellated road patch.
    m.displacement_method = 'BOTH'
    scale = op(tree,'MULTIPLY',relief,.0036,75,-635,'Displacement depth')
    dis = node(tree,'ShaderNodeDisplacement','Tar relief',700,-585,{'Height':height,'Midlevel':.62,'Scale':scale})
    setval(tree,tree.nodes['Material Output'].inputs['Displacement'],dis.outputs[0])
    mesh = D.objects['asphalt.001'].data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    edges = {e for f in bm.faces for v in [f.calc_center_median()] if -7<v.x<3 and 12<v.y<27 and -.05<v.z<.02 for e in f.edges}
    bmesh.ops.subdivide_edges(bm,edges=list(edges),cuts=24,use_grid_fill=True)
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()

pave()
# A bounded volume avoids unnecessary sampling in the rest of the city.
fog = mat('MAT · Rain mist')
nt = fog.node_tree
nt.nodes.remove(bsdf(fog))
scatter = node(nt,'ShaderNodeVolumeScatter','Night haze',-250,0,{'Density':.010,'Color':(.66,.8,.91,1),'Anisotropy':.25})
setval(nt,nt.nodes['Material Output'].inputs['Volume'],scatter.outputs[0])
bpy.ops.mesh.primitive_cube_add(size=1,location=(0,84,12))
air = bpy.context.object
air.name = 'GEO · Rain haze volume'
air.dimensions = (74,144,28)
air.display_type = 'WIRE'
air.data.materials.append(fog)
# Slanted, subpixel streaks fall at 7–8 m/s. Each exposure integrates
# displacement in 3D. No view-aligned cards, frame-by-frame seeding or loops.
def rain():
    glints = [glow('MAT · Rain catch %d'%i, (.26,.40,.54),v) for i,v in enumerate((.43,.75,1.6,2.7))]
    for layer in range(3):
        vel = Vector((.63,-.24,-6.8-layer*.67))
        vertices, faces, indices = [], [], []
        for i in range(3800):
            x,y,z = rng.uniform(-9,6),rng.uniform(15.9,34),rng.uniform(.01,28)
            w = rng.uniform(.0012,.0039)
            top = Vector((x,y,z))
            bottom = top+vel*rng.uniform(.004,.011)
            width = Vector((w, .0004, 0))
            k = len(vertices)
            vertices.extend([top-width*.24,top+width*.24,bottom+width,bottom-width])
            faces.append((k,k+1,k+2,k+3))
            indices.append(int((rng.random()**2.5)*len(glints)))
        mesh = D.meshes.new('Fine rain')
        mesh.from_pydata(vertices,[],faces)
        for m in glints:
            m.cycles.emission_sampling = 'NONE'
            mesh.materials.append(m)
        mesh.polygons.foreach_set('material_index',np.asarray(indices,dtype=np.int32))
        o = obj('GEO · Rain %d'%layer,mesh,weather)
        o.visible_shadow = o.visible_diffuse = o.visible_glossy = False
        for axis in range(3):
            fc = o.driver_add('location',axis)
            fc.driver.expression = '(frame-1)*%.8f'%(vel[axis]/24)
rain()
if not args.bare:
    import hujan_details
    hujan_details.build()

cam = obj('Hujan · K02 at the curb',D.cameras.new('28mm · f/2.2'),D.collections['Cameras'])
S.camera = cam
cam.data.lens = 28
cam.data.sensor_width = 36
cam.data.dof.use_dof = True
cam.data.dof.aperture_fstop = 2.2
cam.data.dof.aperture_blades = 9
for f in range(-1,53,2):
    t = (f-1)/47
    angle = 2*math.pi*1.65*(f-1)/24
    forward = t-.28*math.sin(2*math.pi*t)/(2*math.pi)
    cam.location = (-4.28+.34*forward+.026*math.sin(angle*.5),12.9+2.02*forward,1.43+.018*math.sin(angle))
    aim = Vector((-3.60+.065*forward+.019*math.sin(angle*.5-.61),22.35,.99+.01*math.sin(angle-.9)))
    cam.rotation_euler = (aim-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.rotation_euler.y += .003*math.sin(angle*.5-.4)
    cam.data.dof.focus_distance = (Vector((-2,20.14,1.21))-cam.location).length
    cam.data.dof.keyframe_insert('focus_distance',frame=f)
    for prop in ('location','rotation_euler'):
        cam.keyframe_insert(prop,frame=f)
compo = D.node_groups.new('Hujan · halation','CompositorNodeTree')
S.compositing_node_group = compo
compo.interface.new_socket(name='Image',in_out='OUTPUT',socket_type='NodeSocketColor')
src = node(compo,'CompositorNodeRLayers','Cycles',-300,0)
bloom = node(compo,'CompositorNodeGlare','Wet optics',20,0,{'Image':src.outputs['Image'],'Type':'Fog Glow','Strength':.23,'Threshold':1.55,'Size':.51})
out = node(compo,'NodeGroupOutput','Result',340,0,{0:bloom.outputs[0]})
S.frame_set(args.draft or 24)
print('HUJAN',C.device,len(S.objects),'objects',flush=True)
if not args.draft:
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(art/'Hujan.blend'),compress=True)
render()
