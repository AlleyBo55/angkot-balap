"""Bake the Bekasi sidewalk cast. Run with Blender --background --factory-startup --python tools/people.py.
Each group has its own standing baseline for instancing. The rider is fitted to
the scooter from Bekasi.blend, added here for pose inspection only.
"""
import bpy, math, base64, json, struct
from pathlib import Path
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
offsets = {}
zinc='b0afab'
coal='282933'

def begin(name, offset):
    global group, origin
    group = bpy.data.collections.new(name)
    scene.collection.children.link(group)
    origin = Vector((0, offset, 0))
    offsets[name] = origin

def pt(p):
    if group.name == "Ojek":return Vector((p[2],p[0],p[1]))
    return Vector((p[0], -p[2], p[1]))

def mesh(name, points, faces, tone):
    geo = bpy.data.meshes.new(name)
    geo.from_pydata([pt(p) for p in points], [], faces)
    geo.update()
    obj = bpy.data.objects.new(name, geo)
    group.objects.link(obj)
    obj.location = origin
    if tone:
        mat = bpy.data.materials.get(tone) or bpy.data.materials.new(tone)
        mat.diffuse_color = [(v/255.)**2.2 for v in bytes.fromhex(tone)]+[1]
        geo.materials.append(mat)
    return geo

def box(name, at, size, tone, rise=0):
    x, y, z = at
    w, h, d = size
    pts = [(x+a*w/2,y+b*h/2+a*rise/2,z+c*d/2)
           for a,b,c in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),
                         (-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
    faces = [(0,3,2,1),(4,5,6,7),(0,1,5,4),(2,3,7,6),(1,2,6,5),(0,4,7,3)]
    return mesh(name, pts, faces, tone)

def tube(name, a, b, radius, shade, count=8):
    a, b = Vector(a), Vector(b)
    axis = (b-a).normalized()
    u = axis.orthogonal().normalized()
    v = axis.cross(u)
    ring = [radius*(u*math.cos(math.tau*i/count)+v*math.sin(math.tau*i/count)) for i in range(count)]
    sides = [(i,(i+1)%count,(i+1)%count+count,i+count) for i in range(count)]
    sides += [tuple(reversed(range(count))),tuple(range(count,count*2))]
    geo = mesh(name, [p+n for p in (a,b) for n in ring], sides, shade)
    for face in geo.polygons:
        face.use_smooth = len(face.vertices)==4


# Ring sections are height, depth radius, width radius and fore/aft offset.
def form(name, levels, shade, lateral=0, count=8):
    verts, faces = [], []
    for h,rx,rz,cx in levels:
        for j in range(count):
            a=math.tau*j/count
            verts.append((cx+rx*math.cos(a),h,lateral+rz*math.sin(a)))
    for r in range(len(levels)-1):
        first=r*count
        for j in range(count):
            a=first+j
            b=first+(j+1)%count
            faces.append((a,a+count,b+count,b))
    faces.append(tuple(range(count)))
    faces.append(tuple(reversed(range(len(verts)-count,len(verts)))))
    geo=mesh(name,verts,faces,shade)
    for face in geo.polygons:
        face.use_smooth=len(face.vertices)==4

def oval(name,x,y,z,w,h,d,color,count=7):
    form(name,[(y+h*dy,w*k,d*k,x) for dy,k in [(-1,.37),(-.36,1),(.45,.98),(1,.37)]],color,z,count)

def limb(name,a,b,width,end,color):
    a,b=Vector(a),Vector(b)
    direction=(b-a).normalized()
    u=direction.orthogonal().normalized()
    v=direction.cross(u)
    seg=7
    pts=[]
    for p,r in [(a-direction*.015,width*.74),(a+direction*.024,width),(b-direction*.013,end),(b+direction*.025,end*.66)]:
        for j in range(seg):
            t=math.tau*j/seg
            pts.append(p+r*(math.cos(t)*u+math.sin(t)*v))
    faces=[(i,i//seg*seg+(i+1)%seg,i//seg*seg+(i+1)%seg+seg,i+seg) for i in range(seg*3)]
    faces.extend((tuple(reversed(range(seg))),tuple(range(seg*3,seg*4))))
    geo=mesh(name,pts,faces,color)
    for face in geo.polygons:
        face.use_smooth=len(face.vertices)==4

ink='1b1921'
denim='313848'
cream='f3eada'
skin='b9744c'
green='32b35f'

def head(y,x,face=skin,scarf=False):
    tube('Neck',(x-.03,y-.23,0),(x,y-.05,0),.061,face,7)
    form('Head',[(y-.119,.06,.055,x+.038),(y-.069,.091,.082,x+.011),
                 (y+.021,.105,.091,x),(y+.083,.088,.08,x),(y+.12,.05,.054,x)],face)
    for s in (-1,1):
        box('Brow',(x+.102,y+.017,s*.037),(.012,.013,.034),'492c26')
        box('Eye',(x+.105,y+.002,s*.039),(.01,.009,.021),ink)
        if not scarf:oval('Ear',x-.02,y-.018,s*.089,.024,.035,.014,face,5)
    oval('Nose',x+.11,y-.022,0,.017,.021,.018,face,5)
    box('Mouth',(x+.108,y-.061,0),(.008,.008,.047),'7e4238')
    if not scarf:
        form('Hair',[(y-.056,.055,.088,x-.06),(y+.05,.121,.099,x-.012),
                     (y+.108,.102,.092,x-.004),(y+.153,.061,.057,x-.003)],ink)

def shoe(x,y,z,color):
    form('Trainer',[(y+.003,.139,.058,x+.047),(y+.034,.143,.061,x+.05),
                    (y+.071,.116,.056,x+.03),(y+.116,.062,.05,x-.01)],color,z)
    tube('Sole',(x-.061,y+.022,z),(x+.16,y+.022,z),.024,cream,6)

def stand(shirt,pants,pose):
    vendor=pose=='vendor'
    for s in (-1,1):
        x=.048*s
        hip=(0,.922,s*.093)
        knee=(x+.023,.524,s*.117)
        ankle=(x,.085,s*.149)
        limb('Trousers',hip,knee,.104,.079,pants)
        limb('Cuffs',knee,ankle,.081,.054,pants)
        shoe(x,0,s*.149,ink)
    form('Waist',[(.813,.095,.136,0),(.931,.129,.187,0),(1.042,.102,.143,0)],pants)
    form('Cotton shirt',[(.932,.144,.202,-.015),(.991,.132,.176,0),(1.081,.138,.166,.008),
                         (1.306,.148,.196,.015),(1.391,.114,.214,.015),(1.464,.085,.096,.016)],shirt)
    head(1.578,.064,'b46941' if vendor else skin)
    if vendor:
        form('Baseball cap',[(1.619,.136,.115,.066),(1.719,.095,.095,.063),(1.747,.05,.052,.058)],'384756')
        oval('Bill',.195,1.624,0,.096,.009,.099,'384756')
        box('Apron',(.147,1.051,0),(.049,.561,.341),'773d2e')
        for s in (-1,1):
            tube('Apron band',(.157,1.307,s*.136),(.067,1.448,s*.107),.019,'773d2e',5)
            elbow=(.126,1.14,s*.258)
            wrist=(.355,1.049,s*.173)
            limb('Sleeve',(.016,1.372,s*.193),elbow,.087,.066,shirt)
            limb('Forearm',elbow,wrist,.058,.042,skin)
            oval('Hand',*wrist,.065,.046,.046,skin)
    else:
        for s in (-1,1):
            elbow=(.059,1.113,s*.248)
            wrist=(.296,1.229,.094) if s==1 else (.105,.86,-.271)
            limb('Sleeve',(.016,1.368,s*.194),elbow,.082,.061,shirt)
            limb('Forearm',elbow,wrist,.062,.042,skin)
            oval('Hand',*wrist,.047,.066,.042,skin)
        box('Phone',(.327,1.272,.096),(.017,.132,.075),ink)
        box('Screen',(.317,1.272,.096),(.005,.119,.066),'8daebd')
        tube('Shoulder sling',(.167,1.366,.135),(.148,1.01,-.166),.026,ink,5)
        box('Canvas bag',(-.034,.972,-.219),(.257,.276,.121),'584439')
        box('Flap',(-.034,1.03,-.282),(.268,.122,.033),'70594a')
        for y in (1.06,1.286):box('Shirt placket',(.165,y,0),(.019,.011,.01),cream)

begin('Penumpang',-5)
stand('7399b1',denim,'phone')

begin('Penjemput',-3.8)
for s in (-1,1):
    tube('Leg',(.04*s,.47,s*.118),(.04*s,.071,s*.109),.059,denim,6)
    shoe(.04*s,0,s*.113,'935541')
form('Long skirt',[(.143,.216,.279,-.045),(.44,.193,.252,-.027),(.794,.147,.201,-.013),
                   (.921,.139,.183,0),(1.07,.109,.147,0)],'1e5b66',0,10)
form('Tunic',[(.813,.156,.212,0),(.923,.137,.209,0),(1.082,.133,.154,0),
              (1.244,.141,.197,.018),(1.357,.095,.183,0)],'cb7450')
head(1.504,.069,'ba7753',True)
form('Headscarf',[(1.249,.198,.251,-.007),(1.328,.171,.208,-.016),
                  (1.409,.127,.135,-.009),(1.52,.107,.114,.007),
                  (1.606,.133,.133,.065),(1.663,.073,.073,.046)],'e0b190')
for s in (-1,1):
    tube('Scarf fold',(.044,1.588,s*.108),(.044,1.391,s*.111),.037,'c08f75',6)
    elbow=(.079,1.064,s*.224)
    hand=(.246,1.351,.154) if s==1 else (.112,.852,-.243)
    limb('Tunic shoulder',(.013,1.289,s*.168),elbow,.082,.064,'cb7450')
    limb('Tunic sleeve',elbow,hand,.062,.047,'cb7450')
    oval('Hand',*hand,.042,.059,.043,'bb744f')
    tube('Grocery handle',(.112,.85,-.243),(.128*s+.097,.742,-.265),.014,'b68d57',5)
box('Woven tote',(.105,.585,-.265),(.36,.323,.155),'deb971')
for y in (.478,.496,.701):box('Woven stripe',(.105,y,-.265),(.365,.011,.159),'843729')

begin('Ojek',-2.3)
# Side saddle contact is just above the scooter seat at 0.867 m.
for s in (-1,1):
    hip=(-.192,.964,.153*s)
    knee=(.135,.723,.262*s)
    foot=(.113,.078,.383) if s==1 else (.22,.435,-.147)
    limb('Jeans',hip,knee,.111,.084,denim)
    limb('Jeans cuff',knee,foot,.086,.055,denim)
    shoe(foot[0],foot[1]-.077,foot[2],ink)
form('Rider jacket',[(.859,.122,.172,-.196),(.948,.143,.193,-.166),(1.164,.139,.178,-.083),
                    (1.298,.154,.209,-.039),(1.388,.113,.211,-.012),(1.443,.079,.102,.015)],green)
box('Cargo backpack',(-.249,1.189,0),(.175,.415,.358),ink)
for s in (-1,1):
    elbow=(.138,1.141,.307*s)
    hand=(.42,1.05,.315*s)
    limb('Shoulder',(-.019,1.329,.208*s),elbow,.093,.067,green)
    limb('Sleeve',elbow,hand,.068,.049,ink)
    tube('Reflector',(.217,1.116,.31*s),(.264,1.101,.311*s),.066,'dfdca5',8)
    oval('Glove',*hand,.061,.058,.055,ink)
form('Motorcycle helmet',[(1.398,.094,.108,.077),(1.488,.148,.137,.074),
    (1.602,.144,.146,.074),(1.701,.089,.091,.071),(1.717,.04,.048,.069)],'1e2629',0,12)
form('Helmet shell',[(1.579,.152,.156,.07),(1.661,.123,.128,.065),(1.712,.069,.076,.072),
    (1.724,.027,.03,.069)],green,0,12)
oval('Reflective visor',.169,1.538,0,.081,.077,.137,'334858',10)
oval('Visor glint',.234,1.575,0,.016,.009,.084,'7f9597',6)
# Reuse the scooter from Bekasi.blend in the editable scene and in the game.
with bpy.data.libraries.load(str(root/'art'/'Bekasi.blend'),link=False) as (source, target):
    target.collections=['Scooter']
scooter=target.collections[0]
scene.collection.children.link(scooter)
for obj in scooter.objects:
    obj.location+=origin

begin('EsTeh',0)
stand('e5c683','35333a','vendor')
box('Serving table',(.532,.909,0),(.691,.09,1.321),'9e5833')
box('Counter',(.562,.482,0),(.592,.764,1.224),'294e4d')
box('Signboard',(.875,.522,0),(.021,.458,1.181),'b62627')
for s in (-1,1):
    box('Chalk edge',(.886,.519+.218*s,0),(.017,.031,1.169),'f8c545')
    box('Foot rail',(.516,.085,.536*s),(.642,.165,.078),ink)
# 'ES TEH' on the street side, simple raised strokes.
for letter,center in zip('ESTEH',[.44,.231,-.04,-.243,-.443]):
    for j in ('01234' if letter=='E' else '01235' if letter=='S' else '06' if letter=='T' else '13457'):
        if j in '012':
            if letter=='H' and j=='2': continue
            box('Painted lettering',(.895,.661-.133*int(j),center),(.015,.031,.154),cream)
        else:
            y,z,h={'3':(.59,.063,.136),'4':(.461,.063,.136),'5':(.461,-.063,.136),
                   '6':(.517,0,.268),'7':(.59,-.063,.136)}[j]
            if letter=='S' and j=='4': continue
            box('Painted lettering',(.895,y,center+z),(.015,h,.028),cream)
tube('Steel urn',(.557,.951,.315),(.557,1.398,.315),.191,zinc,12)
tube('Urn lid',(.557,1.397,.315),(.557,1.429,.315),.21,'526067',12)
tube('Tap',(.533,1.076,.311),(.298,1.076,.311),.025,'c53b2b')
for j in range(3):
    form('Tea glass',[(.959,.058,.058,.687), (1.191,.077,.077,.687)],'c38128',-.464+.159*j)
    tube('Straw',(.685,1.166,-.464+.159*j),(.661,1.291,-.464+.159*j),.009,cream,5)

begin('Payung',3.)
tube('Pole',(0,.09,0),(0,2.74,0),.029,zinc)
tube('Foot',(0,0,0),(0,.11,0),.235,coal,10)
tube('Tip',(0,2.69,0),(0,2.86,0),.054,'b93c21')
for i in range(12):
    def tip(j,r,y):
        a=math.tau*j/12
        return (r*math.cos(a),y,r*math.sin(a))
    color='f0e0be' if i%2 else 'c9332b'
    v=[(0,2.762,0),tip(i,.71,2.57),tip(i+1,.71,2.57),tip(i,1.155,2.314),tip(i+1,1.155,2.314),tip(i,1.155,2.203),tip(i+1,1.155,2.203)]
    upper=[(0,2,1),(1,2,4,3),(3,4,6,5)]
    mesh('Umbrella panel',v,upper+[tuple(reversed(t)) for t in upper],color)
    tube('Rib',(0,2.387,0),tip(i,.872,2.462),.013,zinc,4)
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art'/'People.blend'),compress=True)
data = {}
for collection in bpy.data.collections:
    if collection.name not in offsets: continue
    vertices, faces = {}, []
    for obj in collection.objects:
        geo = obj.data
        geo.calc_loop_triangles()
        color = bytes.fromhex(geo.materials[0].name)
        for tri in geo.loop_triangles:
            for idx in tri.loops:
                p = obj.matrix_world @ geo.vertices[geo.loops[idx].vertex_index].co-offsets[collection.name]
                n = obj.matrix_world.to_3x3() @ geo.corner_normals[idx].vector
                buf = struct.pack('<3h3b3s',*[round(1000*v) for v in (p.x,p.z,-p.y)],*[round(127*v) for v in (n.x,n.z,-n.y)],color)
                faces.append(vertices.setdefault(buf,len(vertices)))
    blob = struct.pack('<H',len(vertices))+b''.join(vertices)+struct.pack('<%dH'%len(faces),*faces)
    data[collection.name] = base64.b64encode(blob).decode()
    print(collection.name, len(faces)//3, 'triangles,', len(blob), 'bytes')
(root/'src'/'people-meshes.json').write_text(json.dumps(data,separators=(',',':')))
