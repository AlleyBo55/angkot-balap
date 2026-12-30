"""Recreate the Bekasi roadworks props and packed Three.js meshes.
Run Blender in background mode with --factory-startup --python tools/roadworks.py.
World units are metres. The game uses +Y up and +Z toward approaching drivers.
"""
import bpy, bmesh, math, struct, base64, json
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
rubber='21232a'
tread='131519'
steel='5b6469'
silver='b1bfc1'
orange='ff5514'
lip='ff7126'
rust='b83312'
white='f4f4e9'
red='ee2521'
black='161919'
amber='ffcc21'
gold='e6a420'

def group(name,offset):
    global collection,shift
    collection=bpy.data.collections.new(name)
    scene.collection.children.link(collection)
    shift=offset

def point(p):return (p[0],-p[2],p[1])

def mesh(name,vertices,faces,color,smooth=()):
    data=bpy.data.meshes.new(name)
    data.from_pydata([point(p) for p in vertices],[],faces)
    data.update()
    bm=bmesh.new();bm.from_mesh(data)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(data);bm.free()
    obj=bpy.data.objects.new('GEO-'+name,data)
    collection.objects.link(obj)
    obj.location.x=shift
    mat=bpy.data.materials.get('MAT-'+color)
    if not mat:
        mat=bpy.data.materials.new('MAT-'+color)
        mat.diffuse_color=tuple((n/255.)**2.2 for n in bytes.fromhex(color))+(1.,)
        mat.metallic=1 if color in (silver,steel) else 0
        mat.roughness=.28 if color in (white,silver,amber,red) else .44 if color in (lip,orange) else .61
        mat.use_nodes=True
        bsdf=mat.node_tree.nodes.get('Principled BSDF')
        bsdf.inputs['Base Color'].default_value=mat.diffuse_color
        bsdf.inputs['Metallic'].default_value=mat.metallic
        bsdf.inputs['Roughness'].default_value=mat.roughness
        if color in (white,amber,red):
            bsdf.inputs['Coat Weight'].default_value=.58
            bsdf.inputs['Coat Roughness'].default_value=.17
    data.materials.append(mat)
    for i in smooth:data.polygons[i].use_smooth=True
    return obj

def loft(name,levels,color):
    """Chamfered horizontal sections specified as y,x,z,half widths and chamfer."""
    pts=[];faces=[]
    for k,(y,x,z,w,d,r) in enumerate(levels):
        pts.extend((x+u,y,z+v) for u,v in
              [(-w+r,-d),(w-r,-d),(w,-d+r),(w,d-r),(w-r,d),(-w+r,d),(-w,d-r),(-w,-d+r)])
        if k:
            for j in range(8):
                a=k*8+j;b=k*8+(j+1)%8
                faces.append((a,b,b-8,a-8))
    faces.extend((tuple(range(8)),tuple(range(len(pts)-8,len(pts)))))
    return mesh(name,pts,faces,color)

def box(name,x,y,z,w,h,d,c):
    verts=[(x+w*i/2,y+h*j/2,z+d*k/2) for i in (-1,1) for j in (-1,1) for k in (-1,1)]
    return mesh(name,verts,[(0,1,3,2),(4,5,7,6),(0,4,5,1),(2,6,7,3),(0,2,6,4),(1,3,7,5)],c)

def plaque(name,polygon,z,depth,c):
    n=len(polygon)
    verts=[(x,y,f) for f in (z-depth/2,z+depth/2) for x,y in polygon]
    faces=[tuple(range(n)),tuple(range(n,2*n))]
    faces+=[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    return mesh(name,verts,faces,c)

def roller(name,a,b,r,color,n=12):
    u=Vector(a);v=Vector(b)
    d=(v-u).normalized();p=d.orthogonal().normalized();q=d.cross(p)
    pts=[origin+r*(p*math.cos(math.tau*i/n)+q*math.sin(math.tau*i/n)) for origin in [u,v] for i in range(n)]
    faces=[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]+[tuple(range(n)),tuple(range(n,n*2))]
    return mesh(name,pts,faces,color,range(n))

def roundbody(name,levels,color,n=32):
    pts=[];faces=[]
    for k,(y,r) in enumerate(levels):
        pts.extend((r*math.cos(math.tau*j/n),y,r*math.sin(math.tau*j/n)) for j in range(n))
        if k:
            for j in range(n):
                a=k*n+j;b=k*n+(j+1)%n
                faces.append((a,b,b-n,a-n))
    smooth=range(len(faces))
    faces.extend((tuple(range(n)),tuple(range(len(pts)-n,len(pts)))))
    return mesh(name,pts,faces,color,smooth)

group('Cone',-2.95)
loft('Weighted rubber foot',[(0,0,0,.219,.219,.045),(.011,0,0,.225,.225,.045),
    (.041,0,0,.225,.225,.045),(.054,0,0,.211,.211,.046)],rubber)
loft('Reflective base edge',[(.033,0,0,.225,.225,.048),(.039,0,0,.225,.225,.048)],'434347')
roundbody('Moulded seat',[(.052,.193),(.064,.191),(.073,.173),(.085,.165)],rust)
roundbody('Safety cone',[(.08,.166),(.111,.159),(.679,.044),(.707,.044)],orange)
for y,h in [(.259,.107),(.473,.098)]:
    radius=lambda v:.16-(v-.111)*(.115/.568)
    roundbody('Glass bead reflector',[(y,radius(y)+.001),(y+h,radius(y+h)+.001)],white)
    roundbody('Reflective hem',[(y-.008,radius(y-.008)),(y,radius(y))],rust)
roundbody('Rolled rim',[(.69,.044),(.696,.049),(.714,.049),(.719,.044)],lip)
roundbody('Recessed opening',[(.718,.032),(.72,.032)],black)
for s in [-1,1]:
    for t in [-1,1]:
        roller('Stacking lug',(s*.17,.053,t*.17),(s*.17,.065,t*.17),.013,tread,6)

roundbody('Neck gasket',[(.673,.048),(.681,.049),(.684,.046)],rust)
for s in (-1,1):
    for i in range(-2,3):
        box('Grip tread',s*.208,.055,i*.051,.013,.005,.038,tread)
        box('Grip tread',i*.051,.055,s*.208,.038,.005,.013,tread)
    for x in (-.17,.17):
        roller('Stacking recess',(x,.064,s*.17),(x,.066,s*.17),.007,steel,8)
group('Drum',-2.05)
roundbody('Granulated rubber base',[(0,.253),(.014,.275),(.077,.275),(.092,.257),(.098,.241)],rubber,20)
roundbody('Toughened lower shoulder',[(.092,.25),(.132,.25),(.152,.237),(.18,.227)],rust)
roundbody('Hollow drum',[(.157,.232),(.748,.209),(.788,.206),(.812,.179)],orange,20)
for band in [.228,.509]:
    rad=lambda v:.235-(v-.157)*(.023/.591)
    roundbody('Wide retroreflective band',[(band,rad(band)),(band+.14,rad(band+.14))],white,20)
for y in (.176,.39,.482,.688,.757):
    r=.23-(y-.157)*(.023/.591)
    roundbody('Moulded rib',[(y-.013,r),(y-.007,r+.01),(y+.009,r+.01),(y+.016,r)],lip)
roundbody('Lid',[(.807,.183),(.821,.177)],rust)
for s in [-1,1]:box('Handle supports',s*.092,.851,0,.031,.08,.058,lip)
loft('Carrying handle',[(.871,0,0,.108,.032,.011),(.895,0,0,.108,.032,.011),(.9,0,0,.102,.026,.011)],lip)

for j in range(16):
    a=math.tau*j/16
    x,z=.259*math.cos(a),.259*math.sin(a)
    roller('Base tread',(x,.014,z),(x,.081,z),.017,tread,8)
roundbody('Lid seal',[(.82,.152),(.829,.148)],rubber)
roundbody('Spin lid',[(.826,.14),(.838,.145),(.842,.136)],lip)
for s in (-1,1):
    for i in range(-2,3):
        box('Handle knurl',i*.029,.891,s*.033,.012,.013,.006,rust)
group('Barricade',-.54)
# Two forklift clearances divide the low, wide ballast chamber into three feet.
for x,w in [(-.615,.18),(0,.215),(.615,.18)]:
    loft('Reinforced foot',[(0,x,0,w-.01,.265,.037),(.012,x,0,w,.28,.037),(.108,x,0,w,.28,.037)],rust)
loft('Water-filled moulding',[(.072,0,0,.776,.255,.046),(.106,0,0,.797,.28,.047),
    (.218,0,0,.797,.28,.047),(.424,0,0,.797,.151,.038),
    (.814,0,0,.797,.137,.038),(.85,0,0,.781,.118,.035)],orange)
for i in range(-3,4):
    x=i*.215
    loft('Moulded reinforcing flute',[(.229,x,0,.044,.268,.014),
          (.411,x,0,.064,.189,.026),(.583,x,0,.063,.179,.021),(.608,x,0,.049,.15,.016)],lip)
loft('Top rail',[(.633,0,0,.791,.142,.042),(.646,0,0,.8,.158,.042),(.778,0,0,.8,.158,.042),(.793,0,0,.795,.134,.042)],lip)
for s in (-1,1):
    box('Hazard plate',0,.714,s*.161,1.328,.126,.012,black)
    for j in range(-4,5):
        x=j*.143
        plaque('Safety stripe',[(x-.071,.659),(x-.002,.659),(x+.07,.769),(x+.001,.769)],s*.17,.009,amber)
    box('Warning strip',0,.161,s*.281,1.417,.061,.008,white)
    for i in range(-2,3):box('Ruby reflector',i*.28,.161,s*.288,.14,.06,.008,red)
    for x in (-.719,.719):
        box('Lens frame',x,.715,s*.163,.075,.104,.013,rust)
        box('Reflector',x,.715,s*.175,.06,.082,.014,white)
    roller('Drain plug',(s*.794,.161,0),(s*.812,.161,0),.047,rubber,12)
    roller('Connector lug',(s*.79,.522,0),(s*.808,.522,0),.064,lip,12)
    roller('Connector socket',(s*.805,.522,0),(s*.813,.522,0),.039,rust,12)
roller('Fill cap',(.507,.844,0),(.507,.883,0),.083,black,14)
box('Cap grip',.507,.883,0,.121,.014,.021,steel)

# Replaceable pad assemblies, water line and tamper-resistant cap.
for j in range(14):
    a=j*math.tau/14
    x,z=.507+.081*math.cos(a),.081*math.sin(a)
    roller('Cap finger grips',(x,.853,z),(x,.879,z),.007,steel,6)
for s in (-1,1):
    for x in (-.753,.753):
        for y in (.676,.753):
            roller('Face rivet',(x,y,s*.178),(x,y,s*.185),.008,silver,8)
    for j in range(6):
        box('Fill gauge',-.73,.42+.028*j,s*(.158-.001*j),.079 if j%2 else .039,.01,.012,rust)
    for x in (-.529,.529):
        for y in (.227,.61):
            box('Reflector recess',x,y,s*(.278 if y<.3 else .154),.112,.031,.013,rust)
            box('Amber stud',x,y,s*(.289 if y<.3 else .164),.093,.022,.012,amber)
group('RoadArrow',1.78)
box('Tow frame',0,.354,0,1.266,.087,.602,steel)
box('Axle beam',0,.183,0,1.387,.075,.088,black)
box('Ballast case',0,.516,0,.802,.286,.49,'364349')
box('Hinged lid',0,.666,0,.83,.038,.53,steel)
box('Warning panel',0,.513,.247,.439,.106,.013,amber)
for j in range(-2,3):
    x=j*.079
    plaque('Striped warning panel',[(x-.037,.464),(x,.464),(x+.034,.562),(x-.003,.562)],.257,.009,black)
for s in (-1,1):
    roller('Tyre',(s*.584,.183,0),(s*.725,.183,0),.183,rubber,16)
    roller('Wheel disc',(s*.723,.183,0),(s*.738,.183,0),.108,silver)
    roller('Hubcap',(s*.735,.183,0),(s*.749,.183,0),.049,black,10)
    box('Upright',s*.445,.941,0,.067,1.103,.079,steel)
    box('Clamp',s*.445,.881,0,.101,.087,.103,silver)
    for t in (-1,1):
        x=s*.548;z=t*.355
        box('Stabiliser outrigger',x,.322,t*.303,.052,.054,.22,black)
        roller('Screw jack',(x,.012,z),(x,.419,z),.023,silver,8)
        roller('Jack foot',(x,0,z),(x,.027,z),.063,black,8)
    box('Beacon base',s*.584,2.509,0,.178,.049,.147,black)
    roller('Beacon',(s*.584,2.529,0),(s*.584,2.6,0),.066,'ff9215')
    for j in range(6):
        a=math.tau*j/6
        y,z=.183+.079*math.cos(a),.079*math.sin(a)
        roller('Wheel bolts',(s*.736,y,z),(s*.748,y,z),.014,steel,6)
    for y in (2.539,2.563,2.587):
        roller('Fluted lens',(s*.584,y,0),(s*.584,y+.008,0),.068,amber,20)
    roller('Beacon cap',(s*.584,2.599,0),(s*.584,2.608,0),.063,rust,20)
    for z in (-.265,.265):
        box('Latch',s*.28,.613,z,.052,.115,.014,silver)
        box('Catch',s*.28,.631,z*1.045,.038,.048,.013,black)
box('Crossbar',0,1.177,0,.948,.053,.054,steel)
for s in (-1,1):
    roller('Diagonal brace',(s*.452,.646,0),(0,1.183,0),.022,steel,8)
def panel(w,h,r):
    lo=1.91-h;hi=1.91+h
    return [(-w+r,lo),(w-r,lo),(w,lo+r),(w,hi-r),(w-r,hi),(-w+r,hi),(-w,hi-r),(-w,lo+r)]
plaque('Enclosure',panel(.75,.58,.066),0,.144,rubber)
# Both faces show the same arrow in local coordinates. Rotate by pi around
# the upright axis to switch between left and right merge directions.
for s in (-1,1):
    plaque('Gold rim',panel(.733,.563,.059),s*.074,.008,gold)
    plaque('Driver-facing board',panel(.701,.532,.05),s*.08,.009,black)
    arrow=[(-.634,1.91),(-.191,1.462),(-.081,1.574),(-.334,1.83),
           (.609,1.83),(.609,1.99),(-.334,1.99),(-.081,2.246),(-.191,2.358)]
    plaque('Merge arrow',arrow,s*.093,.016,gold)
    bulbs=[(-.511+i*.137,1.91) for i in range(9)]
    bulbs += [(-.511+i*.092,1.91+v*i*.092) for i in range(1,5) for v in (-1,1)]
    for x,y in bulbs:
        roller('Gasket',(x,y,s*.098),(x,y,s*.111),.064,rubber,14)
        roller('Amber Fresnel lens',(x,y,s*.11),(x,y,s*.126),.052,amber,16)
        roller('Diode',(x,y,s*.125),(x,y,s*.128),.022,'fff1a0',10)
    for x in (-.643,.643):
        for y in (1.455,2.365):roller('Screw',(x,y,s*.081),(x,y,s*.091),.015,silver,6)
# Short round-overs on load-bearing steel and plastic details catch daylight.
for obj in scene.objects:
    if obj.name.startswith(('GEO-Ballast','GEO-Hinged','GEO-Enclosure','GEO-Tow','GEO-Upright','GEO-Clamp','GEO-Handle support','GEO-Hazard plate','GEO-Crossbar','GEO-Wheel disc')):
        bevel=obj.modifiers.new('Rolled edge','BEVEL')
        bevel.width=.004 if 'Hazard' in obj.name else .009
        bevel.segments=3
        bevel.limit_method='ANGLE'
        obj.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art'/'Roadworks.blend'),compress=True)
deps=bpy.context.evaluated_depsgraph_get()
data={}
for group in bpy.data.collections:
    vertices={};faces=[]
    for obj in group.objects:
        evaluated=obj.evaluated_get(deps)
        mesh=evaluated.to_mesh()
        mesh.calc_loop_triangles()
        mat=bytes.fromhex(obj.data.materials[0].name[4:])
        for tri in mesh.loop_triangles:
            for i in tri.loops:
                p=mesh.vertices[mesh.loops[i].vertex_index].co
                n=evaluated.matrix_world.to_3x3() @ mesh.corner_normals[i].vector
                # Keep fittings and the outer faces within the physics envelope.
                if group.name=='Barricade':
                    p=Vector((p.x*.800/.813,p.y*.28/.292,p.z))
                buf=struct.pack('<3h3b3s',*[round(1000*v) for v in (p.x,p.z,-p.y)],*[round(127*v) for v in (n.x,n.z,-n.y)],mat)
                faces.append(vertices.setdefault(buf,len(vertices)))
        evaluated.to_mesh_clear()
    packed=struct.pack('<H',len(vertices))+b''.join(vertices)+struct.pack('<%dH'%len(faces),*faces)
    data[group.name]=base64.b64encode(packed).decode()
    print(group.name,len(faces)//3,'triangles',len(packed),'bytes')
(root/'src'/'roadworks-meshes.json').write_text(json.dumps(data,separators=(',',':')))
