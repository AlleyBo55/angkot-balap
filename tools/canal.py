"""Kalimalang roadside crossing and petrol forecourt.
Rebuild in Blender with --background --factory-startup --python tools/canal.py.
The bridge follows X. The fuel station's kerb is at X=0, pumps face Z.
"""
import bpy, math, struct, json, base64
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
bpy.context.scene.unit_settings.system='METRIC'
def begin(key,shift):
    global coll,offset
    coll=bpy.data.collections.new(key)
    bpy.context.scene.collection.children.link(coll)
    offset=shift
def make(name,pts,faces,c):
    geo=bpy.data.meshes.new(name)
    geo.from_pydata([(x,-z,y) for x,y,z in pts],[],faces)
    geo.update()
    obj=bpy.data.objects.new(name,geo)
    obj.location.y=offset
    coll.objects.link(obj)
    mat=bpy.data.materials.get(c) or bpy.data.materials.new(c)
    mat.diffuse_color=tuple((v/255)**2.2 for v in bytes.fromhex(c))+(1.,)
    geo.materials.append(mat)
    return obj
def box(name,x,y,z,w,h,d,c):
    pts=[(x+i*w/2,y+j*h/2,z+k*d/2) for i in (-1,1) for j in (-1,1) for k in (-1,1)]
    return make(name,pts,[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],c)
def pipe(name,p,q,r,c,n=6):
    a,b=Vector(p),Vector(q)
    u=(b-a).normalized()
    v=u.orthogonal().normalized()
    w=u.cross(v)
    pts=[j+r*(v*math.cos(i*math.tau/n)+w*math.sin(i*math.tau/n)) for j in (a,b) for i in range(n)]
    return make(name,pts,[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]+[tuple(reversed(range(n))),tuple(range(n,2*n))],c)
def chain(name,points,r,c,n=6):
    for a,b in zip(points,points[1:]):
        pipe(name,a,b,r,c,n)
amber='edb327';coal='272c30';white='ecebe0';cement='a69f8e';iron='6e797b'
red='cd2725';navy='1c4060';green='548b46';blue='217eb2'

begin('Jembatan',0)
# Recessed concrete beams, paired piers and black asphalt flush with the bank.
box('Bridge deck',0,-.096,0,36,.406,8.24,'b4ab99')
box('Bitumen',0,.142,0,36,.076,7.79,'45494a')
for x in (-13.85,-4.6,4.6,13.85):
    box('Pier head',x,-.74,0,.92,.54,7.92,cement)
    for z in (-2.54,2.54):
        pipe('Concrete pier',(x,-2.3,z),(x,-.78,z),.472,'867d70',10)
for z in (-3.25,-1.625,0,1.625,3.25):
    box('Precast beam',0,-.428,z,35.94,.271,.33,'857e74')
for x in (-14,-10,-6,-2,2,6,10,14):
    box('Center stripe',x,.185,0,2.19,.009,.127,'e1d7b9')
for x in (-16.55,16.55):
    box('Expansion gasket',x,.187,0,.078,.011,7.68,coal)
for side in (-1,1):
    z=3.971*side
    box('Shoulder line',0,.187,3.44*side,35.93,.011,.112,'d4cfc2')
    box('Conduit',0,-.131,4.132*side,35.77,.092,.092,iron)
    for i in range(32):
        box('Painted kerb',(i-15.5)*1.125,.252,3.887*side,1.124,.29,.459,coal if i%2 else white)
    for i in range(17):
        x=(i-8)*2.18
        box('Parapet support',x,.879,z,.163,1.008,.163,cement)
        box('Reflector',x,1.11,z+.089*side,.108,.099,.026,'e79022')
    for y in (.665,.967,1.304):
        pipe('Safety rail',(-17.58,y,z),(17.58,y,z),.059 if y<1 else .074,amber,8)
    for x in (-17.61,17.61):
        box('Rail return',x,.863,z,.499,1.045,.288,'444849')
        for y in (.656,1.081):
            box('Yellow warning band',x,y,z,.506,.217,.301,amber)
    # Curved green lamp arms and gold details echo Kalimalang street lights.
    for x in (-14.96,14.96):
        post='296053'
        pipe('Lamp socket',(x,.336,z),(x,1.29,z),.138,'375147',8)
        pipe('Lamp pole',(x,1.237,z),(x,5.911,z),.079,post,8)
        for y in (1.27,4.77,5.69):
            pipe('Ferrule',(x,y,z),(x,y+.094,z),.098,amber,8)
        chain('Swan neck',[(x,5.21,z),(x,5.598,z-.38*side),(x,5.762,z-.851*side),(x,5.762,z-1.25*side)],.043,post)
        chain('Curled stay',[(x,4.78,z),(x,5.08,z-.454*side),(x,5.34,z-.46*side),(x,5.565,z-.348*side)],.024,amber)
        box('Lamp hood',x,5.735,2.49*side,.334,.144,.664,'cc8728')
        box('Diffuser',x,5.651,2.49*side,.277,.057,.552,'f8e6bb')

begin('Spbu',24)
box('Paved court',-9,.053,0,18,.106,26,'9a9890')
for z in range(-12,13,4):
    box('Expansion joint',-9,.107,z,17.998,.005,.027,'6a6761')
for x in (-6,-10):
    box('Guide line',x,.11,0,.103,.008,21.91,'d0b54e')
box('Shop',-16.37,1.928,0,3.26,3.65,19.93,'bbb9ae')
box('Minimarket fascia',-14.57,3.29,0,.51,.682,20.03,red)
box('Blue stripe',-14.58,2.864,0,.512,.117,20.04,blue)
box('Shop canopy',-15.86,3.83,0,4.25,.174,20.24,white)
for i in range(-4,5):
    z=i*2.144
    box('Storefront',-14.71,1.57,z,.114,2.24,2.093,['36566a','2e434c','4a6266'][i%3])
    box('Doorframe',-14.62,1.57,z-1.054,.097,2.32,.081,iron)
    box('Push bar',-14.58,1.27,z,.076,.061,2.07,'c7cbc5')
# Broad red-and-white floating canopy with a recessed fascia name panel.
box('Canopy',-8.72,5.628,0,11.39,1.026,17.429,red)
box('Reflective white band',-8.72,6.092,0,11.46,.163,17.501,white)
box('Soffit',-8.72,5.105,0,11.249,.141,17.29,'d9d7cc')
box('Front nameplate',-3.005,5.65,0,.067,.802,10.21,white)
for s in (-1,1):
    box('Side white panel',-6.49,5.655,s*8.729,5.04,.711,.059,white)
    for i,c in enumerate([red,blue,green]):
        x=-4.78-i*.362
        pts=[(x-.275,5.412,s*8.767),(x+.012,5.412,s*8.767),(x+.245,5.879,s*8.767),(x-.042,5.879,s*8.767)]
        make('Tricolour',pts,[(0,1,2,3) if s>0 else (3,2,1,0)],c)
for z in (-5.49,0,5.49):
    box('Ceiling joist',-8.74,4.967,z,10.996,.151,.225,'b8b5ac')
    for x in (-5.51,-11.82):
        box('LED strip',x,4.98,z+.48,1.912,.14,.316,'fff8d7')
# Twin dispenser islands and curved hose runs.
for z in (-4.17,4.17):
    box('Concrete island',-8.34,.253,z,2.124,.295,5.861,'c3beb4')
    box('Pylon',-8.34,2.624,z,.742,4.94,.822,white)
    box('Pylon shoe',-8.34,.803,z,.803,.826,.887,red)
    box('Product sign',-8.34,4.188,z,1.059,.669,1.121,navy)
    for s in (-1,1):
        z0=z+s*1.602
        color=green if s<0 else blue
        box('Pump base',-8.34,.91,z0,.768,1.032,.887,red)
        box('Dispenser',-8.34,1.746,z0,.864,.786,.941,white)
        box('Fuel band',-8.34,2.158,z0,.913,.157,.992,color)
        for sign in (-1,1):
            x=-8.34+sign*.446
            box('Meter',x,1.802,z0,.035,.379,.632,coal)
            box('LCD',x+sign*.023,1.873,z0,.026,.151,.396,'94ac94')
            box('Price strip',x+sign*.023,1.713,z0,.027,.055,.382,'bdc4b9')
            x+=sign*.109
            chain('Rubber hose',[(x,2.18,z0-.21),(x,1.19,z0-.39),(x,.778,z0-.27),(x,.716,z0+.126),(x,1.284,z0+.29)],.026,coal,5)
            box('Nozzle',x,1.303,z0+.272,.111,.311,.126,color)
            pipe('Bollard',(-8.34+.64*sign,.333,z+2.584*s),(-8.34+.64*sign,1.014,z+2.584*s),.086,amber)
            pipe('Bollard stripe',(-8.34+.64*sign,.795,z+2.584*s),(-8.34+.64*sign,.908,z+2.584*s),.089,coal)
# Pylon nameplate faces both approaches. Nearest point of lot remains X=0.
box('Service pylon',-2,3.763,10.55,2.88,7.312,.411,'bb2325')
box('Pylon cap',-2,6.78,10.55,2.91,1.066,.459,white)
box('Pylon foot',-2,.421,10.55,3.168,.635,.969,'726e65')
for i,c in enumerate([blue,green,amber,navy]):
    y=5.642-1.015*i
    box('Grade stripe',-2,y,10.55,2.514,.798,.456,c)
    box('Display',-1.607,y,10.55,1.516,.492,.474,'252927')
    for j in range(5):
        box('Display value',-2.09+.244*j,y,10.55,.122,.261,.49,'e9e9cd')
box('Plant bed',-2.237,.258,-10.72,3.19,.31,2.11,cement)
box('Hedge',-2.237,.612,-10.72,3.09,.57,1.97,'526e39')

bpy.ops.wm.save_as_mainfile(filepath=str(root/'art'/'Canal.blend'),compress=True)
assets={}
for coll in bpy.data.collections:
    verts={};idx=[]
    for part in coll.objects:
        geo=part.data
        geo.calc_loop_triangles()
        c=bytes.fromhex(geo.materials[0].name)
        for tri in geo.loop_triangles:
            for i in tri.loops:
                p=geo.vertices[geo.loops[i].vertex_index].co
                n=geo.corner_normals[i].vector
                buf=struct.pack('<3h3b3s',*[round(1000*t) for t in (p.x,p.z,-p.y)],*[round(127*t) for t in (n.x,n.z,-n.y)],c)
                idx.append(verts.setdefault(buf,len(verts)))
    packed=struct.pack('<H',len(verts))+b''.join(verts)+struct.pack('<%dH'%len(idx),*idx)
    assets[coll.name]=base64.b64encode(packed).decode()
    print(coll.name,len(idx)//3,'triangles',len(packed),'bytes')
(root/'src'/'canal-meshes.json').write_text(json.dumps(assets,separators=(',',':')))
