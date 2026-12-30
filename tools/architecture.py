"""Original metric Blender kit for Kalimalang. Run with --background --factory-startup --python tools/architecture.py.
Game coordinates are X lateral, Y up, Z towards approaching traffic.
"""
import bpy, base64, json, struct, math
from pathlib import Path
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
origins = {}

def start(name, x, y):
    global group, origin
    group = bpy.data.collections.new(name)
    scene.collection.children.link(group)
    origin = origins[name] = Vector((x, y, 0))

def panel(label, coords, faces, tone):
    mesh = bpy.data.meshes.new(label)
    mesh.from_pydata([(x,-z,y) for x,y,z in coords], [], faces)
    mesh.update()
    obj = bpy.data.objects.new(label,mesh)
    group.objects.link(obj)
    obj.location = origin
    mat = bpy.data.materials.get(tone)
    if mat is None:
        mat = bpy.data.materials.new(tone)
        mat.diffuse_color = [((v/255+.055)/1.055)**2.4 for v in bytes.fromhex(tone)]+[1]
    mesh.materials.append(mat)

def block(label, x,y,z, w,h,d, tone, flare=0):
    verts = [(x+a*(w/2+flare*b),y+b*h/2,z+c*(d/2+flare*b)) for b in [-1,1]
             for a,c in [(-1,-1),(-1,1),(1,1),(1,-1)]]
    faces = [(3,2,1,0),(4,5,6,7)]+[(i,(i+1)%4,(i+1)%4+4,i+4) for i in range(4)]
    panel(label, verts, faces, tone)

# Infill masonry. The matching Ruko kit supplies the front elevation and clay roof.
start('Pasangan', -20, -10)
block('Plastered masonry', -4.1,3,0, 8,6,8.08,'b7ae9d')
block('Water stain at base', -4.1,.45,0, 8.04,.90,8.10,'837f72')
block('Soffit shadow', -4.11,5.79,0, 8.12,.35,8.09,'88796b')
block('Roof slab', -4.00,6.02,0, 8.38,.13,8.14,'685749')
for s in (-1,1):
    block('Downpipe', -1.13,3,s*4.067, .105,5.95,.104,'736758')
    block('Ring beam', -4.1,3.08,s*4.047, 8.04,.21,.098,'a39683')
    block('Vent recess', -4.2,4.93,s*4.048, 3.45,.54,.045,'574d42')
    block('Louvre', -4.2,4.97,s*4.086, 3.53,.087,.091,'9b8f80')

# A four-storey repeat with inset glazing, spandrels and sun fins.
start('Menara', 0, 0)
block('Curtain wall',0,6,0, 14.59,12,21.52,'49616d')
for i in range(4):
    y = 3*i
    block('Balcony reveal',0,y+.75,0, 15,.4,21.81,'7f7971')
    block('Balcony slab',0,y+.36,0, 15.7,.72,22.51,'ddd4c4')
    block('Drip edge',0,y+.68,0, 15.83,.096,22.64,'ede7dc')
for s in (-1,1):
    block('Lift shaft',s*7.35,6,4.02, 1.52,12,4.17,'b6a792')
    for z in [-9.8,-6.7,-3.6,-.5,7.98]:
        block('Solar fin',s*7.55,6,z, .86,12,.214,'dbd4cb')
    for x in [-6.6,-4.4,-2.2,0,2.2,4.4,6.6]:
        block('Glazing mullion',x,6,s*10.96, .22,12,.67,'bdb9ab')

start('Mahkota', 23, 0)
block('Parapet',0,.36,0, 15.85,.72,22.6,'e4ded3')
block('Maintenance deck',0,.76,0, 15.13,.1,21.97,'7c7971')
block('Lift motor room',-1,2.14,2, 9,2.75,8.83,'bdb8a9')
block('Roof edge',-1,3.51,2, 9.68,.26,9.53,'dfdac9')
for i in (-4,-1,2):
    block('Cooling plant',i,1.58,-6.65, 2.21,1.66,2.85,'887f72')
    block('Plant cap',i,2.4,-6.65, 2.39,.22,2.94,'cfcec3')
for i in range(5):
    block('Radio mast',-3,4.2+1.28*i,4, .26-i*.027,1.28,.26-i*.027,'b2513c' if i%2==0 else 'd7d4ce')

def bridge(high):
    width, depth, clear = (98,18,13.25) if high else (80,10,7.5)
    y=clear+1.65
    for x in ([-12,30] if high else [-9,9]):
        w,d=(2.7,8) if high else (1.6,4)
        block('Plinth',x,.45,0, w+.36,.9,d+.4,'837f73')
        block('Pier',x,(clear-.6)/2,0, w,clear-.6,d,'bab6a8')
        block('Hammerhead',x,clear-.83,0,w+1.02,1.08,d+1.8,'a4a096',.49)
        block('Bearing cap',x,clear-.31,0,w+2.32,.37,depth-.57,'b9b4a8')
        block('Elastomeric bearing',x,clear-.11,0,w+1,.24,depth-1.5,'56534f')
        for s in [-1,1]:
            block('Cast rebate',x,clear*.5,s*(d/2+.01),w*.44,clear-2.4,.04,'918f86')
            block('Black hazard panel',x,1.64,s*(d/2+.05),w*.85,1.42,.10,'383734')
            for j in range(3):
                block('Amber marking',x,1.16+.47*j,s*(d/2+.11),w*.86,.21,.025,'da9a3e')
    n = 9 if high else 5
    for i in range(n):
        z = (i-(n-1)/2)*2
        block('Precast beam',0,clear+.71,z,width,1.41,.48,'797870')
        block('Bottom flange',0,clear+.15,z,width,.3,1.097,'a4a196')
    block('Deck',0,y-.16,0,width,.58,depth,'afa99c')
    block('Asphalt',0,y+.16,0,width,.15,depth-.47,'494a47')
    for s in (-1,1):
        z=s*(depth/2-.05)
        block('Box parapet',0,y+.58,z,width,1.04,.51,'c5c0b1')
        block('Recess',0,y+.74,z+s*.26,width,.16,.056,'837c70')
        block('Coping',0,y+1.14,z,width,.18,.63,'dddacd')
        block('Conduit',0,y-.35,z+s*.13,width,.13,.21,'645b4d')
        for x in range(-32,33,8):
            block('Expansion joint',x,y+.52,z+s*.27,.112,1.13,.04,'6e695e')
            block('Reflector',x+.44,y+.78,z+s*.31,.29,.17,.05,'ecaf48')

start('LintasKota',0,29)
bridge(False)
start('LintasTinggi',0,56)
bridge(True)

bpy.context.view_layer.update()
(root/'art').mkdir(exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art'/'Architecture.blend'),compress=True)
assets = {}
for coll in bpy.data.collections:
    vertices, indices = {}, []
    # Pack long spans at half X to stay within signed 16-bit millimetres.
    sx=2 if coll.name.startswith('Lintas') else 1
    for obj in coll.objects:
        mesh=obj.data
        mesh.calc_loop_triangles()
        rgb=bytes.fromhex(mesh.materials[0].name)
        for tri in mesh.loop_triangles:
            for i in tri.loops:
                p=obj.matrix_world @ mesh.vertices[mesh.loops[i].vertex_index].co - origins[coll.name]
                n=mesh.corner_normals[i].vector.copy()
                n.x*=sx
                n.normalize()
                packed=struct.pack('<3h3b3s',*[round(v*1000) for v in (p.x/sx,p.z,-p.y)],
                                   *[round(v*127) for v in (n.x,n.z,-n.y)],rgb)
                indices.append(vertices.setdefault(packed,len(vertices)))
    data=struct.pack('<H',len(vertices))+b''.join(vertices)+struct.pack('<%dH'%len(indices),*indices)
    print(coll.name,len(indices)//3,'tris',len(data),'bytes')
    assets[coll.name]=base64.b64encode(data).decode()
(root/'src'/'architecture-meshes.json').write_text(json.dumps(assets,separators=(',',':')))
