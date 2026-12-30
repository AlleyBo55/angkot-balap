"""Run with Blender --background --factory-startup --python tools/bekasi.py.
The Blender file keeps separate named objects and editable modifiers. The game
uses a packed, triangulated copy with millimetre precision and smooth normals.
"""
import bpy, math, base64, struct, json
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
def begin(name):
    global group
    group=bpy.data.collections.new(name)
    scene.collection.children.link(group)
def finish(o,name,c,r=0):
    group.objects.link(o)
    for other in list(o.users_collection):
        if other!=group: other.objects.unlink(o)
    o.name=name
    mat=bpy.data.materials.get(c) or bpy.data.materials.new(c)
    mat.diffuse_color=[(v/255.)**2.2 for v in bytes.fromhex(c)]+[1.]
    o.data.materials.append(mat)
    if r:
        mod=o.modifiers.new("Moulded edges",'BEVEL')
        mod.width=r
        mod.segments=3
        mod.harden_normals=True
        o.modifiers.new("Face normals",'WEIGHTED_NORMAL')
    return o
# Author with the same Y-up coordinates as the race, converted to Z-up for editing.
def pt(v):return Vector((v[0],-v[2],v[1]))
def block(n,p,d,c,r=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=pt(p))
    o=bpy.context.object
    o.dimensions=(d[0],d[2],d[1])
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    return finish(o,n,c,r)
def rod(n,a,b,r,c,k=10):
    u,v=pt(a),pt(b)
    bpy.ops.mesh.primitive_cylinder_add(vertices=k,radius=r,depth=(v-u).length,location=(u+v)*.5)
    o=bpy.context.object
    o.rotation_euler=(v-u).to_track_quat('Z','Y').to_euler()
    for f in o.data.polygons:f.use_smooth=len(f.vertices)==4
    return finish(o,n,c)
dark='212128'
rubber='151619'
chrome='afb7bb'
steel='49505a'
begin('Bumper')
block('Rear bumper', (0,.400,2.096),(1.947,.198,.205),'313339',.065)
block('Upper lip', (0,.478,2.163),(1.798,.017,.046),'676970',.008)
block('Rubber inlay',(0,.399,2.198),(1.63,.034,.005),rubber)
for s in (-1,1):
    block('Reflector bezel',(.722*s,.391,2.197),(.206,.059,.013),rubber,.005)
    block('Reflector',(.722*s,.391,2.206),(.184,.037,.011),'922323',.004)
    for x in (.31,.57):rod('Bolt',(s*x,.405,2.192),(s*x,.405,2.206),.009,chrome,8)
    block('Corner guard',(.918*s,.405,1.979),(.121,.182,.278),dark,.048)
begin('Chassis')
rod('Exhaust neck',(.56,.224,1.4),(.62,.224,2.014),.052,steel,16)
rod('Rolled exhaust',(.62,.224,2),(.62,.224,2.181),.058,chrome,20)
rod('Inner sleeve',(.62,.224,2.18),(.62,.224,2.186),.047,'090806',20)
for s in (-1,1):
    block('Mudflap',(.82*s,.243,1.596),(.270,.336,.038),'1b1919',.016)
    for x in (.74,.9):rod('Rivet',(s*x,.29,1.6),(s*x,.29,1.619),.007,chrome,6)
    block('Step plate',(.953*s,.312,0),(.091,.042,1.82),'45434a',.02)
begin('Hatch')
block('Handle',(0,.948,2.096),(.83,.073,.074),'272931',.027)
block('Latch',(0,.925,2.132),(.29,.014,.015),rubber,.005)
rod('Barrel lock',(.54,.703,2.112),(.54,.703,2.136),.018,chrome,14)
rod('Keyhole',(.54,.703,2.136),(.54,.703,2.138),.010,rubber)
rod('Wiper shaft',(.222,1.209,2.064),(.222,1.209,2.116),.025,dark,16)
rod('Wiper arm',(.222,1.209,2.113),(-.03,1.345,2.081),.013,dark)
rod('Wiper arm',(-.03,1.345,2.081),(-.193,1.351,2.079),.011,dark)
block('Wiper blade',(-.183,1.348,2.073),(.505,.021,.022),'171821',.007)
for s in (-1,1):
    block('Lens trim',(.871*s,.881,2.048),(.15,.447,.064),'211f24',.03)
    for y,c,h in [(.785,'a91319',.212),(.945,'dad7c8',.082),(1.032,'b34c19',.081)]:
        block('Fresnel lens',(.871*s,y,2.079),(.126,h,.047),c,.017)
        for j in range(4):
            block('Lens fluting',(.871*s,y+(j-1.5)*h/5,2.103),(.095,.003,.002),'ffffff' if y>.9 else 'ee3545')
begin('Scooter')
for z in [-.62,.63]:
    for r,c,d in [(.256,'17161b',.17),(.179,steel,.179),(.147,'292831',.188),(.077,chrome,.193)]:
        rod('Wheel',(-d/2,.261,z),(d/2,.261,z),r,c,16)
    for s in (-1,1):
        rod('Fork',(s*.103,.26,z),(s*.1,.71,z+.096),.025,chrome)
block('Footboard',(0,.314,0),(.456,.11,.936),dark,.048)
block('Rear fairing',(0,.565,.4),(.49,.413,.91),'9f2727',.146)
block('Seat',(0,.791,.408),(.476,.152,1.01),rubber,.065)
block('Tail lamp',(0,.688,.853),(.251,.082,.059),'ed393c',.025)
block('Plate',(0,.528,.89),(.231,.103,.012),dark)
rod('Exhaust',(.191,.23,.06),(.196,.33,.892),.072,steel)
rod('Steering column',(0,.32,-.552),(0,1.098,-.417),.081,steel)
block('Front fairing',(0,.702,-.548),(.428,.685,.218),'b73528',.086)
block('Lamp',(0,1.05,-.573),(.262,.122,.107),'ece6c9',.045)
rod('Handlebars',(-.378,1.05,-.424),(.378,1.05,-.424),.03,dark)
for s in (-1,1):
    rod('Stalk',(.254*s,1.066,-.404),(.396*s,1.307,-.484),.012,dark)
    block('Mirror',(.396*s,1.301,-.484),(.15,.091,.05),steel,.024)
begin('Gerobak')
block('Timber body',(0,.797,0),(.87,.75,1.65),'ac5525',.025)
for s in (-1,1):
    block('Painted fascia',(.436*s,.811,0),(.021,.48,1.55),'ffca45')
    for z in (-.76,.76):
        block('Window post',(.4*s,1.49,z),(.054,.707,.054),'814721')
    x=.524*s
    for r,c in [(.369,dark),(.334,chrome),(.294,'554336')]:
        rod('Wheel',(x-.047,.37,.23),(x+.047,.37,.23),r,c,20)
    for j in range(12):
        z=.23+.29*math.cos(j*math.pi/6)
        y=.37+.29*math.sin(j*math.pi/6)
        rod('Spokes',(x+s*.054,.37,.23),(x+s*.054,y,z),.008,chrome,5)
block('Canopy',(0,1.907,0),(1.29,.122,2.01),'ba3121',.044)
for i in range(6):block('Stripe',(0,1.911,i*.32-.81),(1.302,.121,.131),'f7ddb6')
rod('Stock pot',(0,1.18,.286),(0,1.568,.286),.269,chrome,16)
rod('Lid',(0,1.568,.286),(0,1.606,.286),.284,steel,16)
for i in range(5):rod('Bowls',(0,1.18+i*.06,-.417),(0,1.231+i*.06,-.417),.163,'f4e1c3')
begin('Bridge')
# Steel arch footbridge with centre ties and grated parapet.
block('Deck',(0,5.97,0),(26,.42,3.2),'bcb7a9')
for s in (-1,1):
    z=1.62*s
    for y in (6.27,6.71,7.16):block('Rail',(0,y,z),(26,.096,.084),'226059')
    for i in range(-12,13):block('Upright',(i,6.72,z),(.052,1.07,.052),'244b49')
    for i in range(-12,12):
        h=lambda x:6.145+5.67*(1-(x/12)**2)
        rod('Arch rib',(i,h(i),z),(i+1,h(i+1),z),.25,'168d81',8)
        if abs(i)<10:rod('Hanger',(i,6.233,z),(i,h(i),z),.049,'ffcd64',6)
        if s==1 and i%2==0:rod('Tie',(i,h(i),-1.62),(i,h(i),1.62),.112,'2d6860')
    block('Pylon',(s*9.65,2.43,0),(1.12,6.724,2.88),'938e80',.09)
    block('Landing',(s*10,5.472,0),(5.31,.684,3.32),'aaa292',.077)
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art'/'Bekasi.blend'),compress=True)
deps=bpy.context.evaluated_depsgraph_get()
data={}
for group in bpy.data.collections:
    vertices={}
    faces=[]
    for obj in group.objects:
        evaluated=obj.evaluated_get(deps)
        mesh=evaluated.to_mesh()
        mesh.calc_loop_triangles()
        mat=bytes.fromhex(obj.data.materials[0].name)
        for tri in mesh.loop_triangles:
            for i in tri.loops:
                p=evaluated.matrix_world @ mesh.vertices[mesh.loops[i].vertex_index].co
                n=evaluated.matrix_world.to_3x3() @ mesh.corner_normals[i].vector
                buf=struct.pack('<3h3b3s',*[round(1000*v) for v in (p.x,p.z,-p.y)],*[round(127*v) for v in (n.x,n.z,-n.y)],mat)
                faces.append(vertices.setdefault(buf,len(vertices)))
        evaluated.to_mesh_clear()
    packed=struct.pack('<H',len(vertices))+b''.join(vertices)+struct.pack('<%dH'%len(faces),*faces)
    data[group.name]=base64.b64encode(packed).decode()
    print(group.name,len(faces)//3,'triangles',len(packed),'bytes')
(root/'src'/'bekasi-meshes.json').write_text(json.dumps(data,separators=(',',':')))
