"""Original Bekasi corridor props. Blender 5.1, metric, Y up in exported game.
blender --background --factory-startup --python tools/kampung.py
"""
from pathlib import Path
# Share the roadworks material and indexed vertex format.
source=Path(__file__).with_name('roadworks.py').read_text()
exec(source[source.index('import bpy'):source.index('def roundbody')])
grey='a4a39b'
concrete='afa896'
teal='256366'
pale='e9e3d1'
navy='1b3564'
blue='164d86'
wood='966339'
black='252523'
tile='835043'

# A squared, folded-metal JPO canopy under the viaduct soffit. The two
# stairs run along the pavement. Nothing enters the road below 5.48 m.
group('Jpo',0)
box('Walking deck',0,5.958,0,19.68,.204,2.18,concrete)
box('Lined canopy',0,8.414,0,19.72,.098,2.452,teal)
for j in range(-7,8):
    box('Deck cross member',j*1.299,5.76,0,.127,.228,2.103,steel)
    box('Roof purlin',j*1.299,8.337,0,.083,.077,2.386,grey)
    for s in (-1,1):
        box('Handrail post',j*1.299,6.592,s*1.046,.057,1.116,.061,teal)
        if j%2:
            box('Tubular column',j*1.299,7.186,s*1.045,.097,2.346,.097,teal)
            roller('Knee brace',(j*1.299,7.923,s*1.046),(j*1.299,8.345,s*.561),.042,teal,6)
for s in (-1,1):
    box('Fascia',0,8.443,s*1.229,19.72,.214,.039,teal)
    box('Yellow pinstripe',0,8.384,s*1.251,19.725,.047,.012,gold)
    z=s*.92
    box('Girder web',0,5.696,z,19.26,.364,.085,teal)
    for y in (5.507,5.871):box('Girder flange',0,y,z,19.34,.054,.254,'355353')
    for y in (6.362,6.752,7.116):box('Guardrail',0,y,s*1.044,19.32,.047,.049,teal if y<7 else gold)
    box('Poster frame',0,6.447,s*1.108,13.576,1.484,.042,'303834')
    for j in range(-4,5):
        box('Lamp bracket',j*1.554,7.123,s*1.277,.039,.044,.398,steel)
        box('LED flood',j*1.554,7.106,s*1.471,.294,.102,.078,black)
        box('Lamp',j*1.554,7.106,s*1.429,.252,.068,.011,pale)
    x=s*8.993
    for z,h in [(0,5.405),(6.247,2.597)]:
        box('Foundation',x,.171,z,1.709,.445,1.44,concrete)
        box('Pier',x,h/2,z,.672,h,.787,'bdb6a6')
        box('Pier cap',x,h,z,1.673,.25,1.422,concrete)
        for y in (.63,1.048):box('High visibility band',x,y,z,.68,.223,.798,gold if y<1 else teal)
    box('Rest platform',x,2.944,6.247,1.671,.172,1.26,concrete)
    for k in range(2):
        # 17 steps per flight, rise 178 mm and tread 266 mm.
        z0=1.095+k*5.782
        y0=6.06-3.03*k
        pts=[];faces=[]
        for j in range(17):
            z=z0+.266*j;h=y0-j*3.03/17
            if j==0:pts.extend((x+d*.821,h,z) for d in (-1,1))
            for end in (z,z+.266):
                i=len(pts);pts.extend((x+d*.821,h-3.03/17,end) for d in (-1,1))
                faces.append((i-2,i-1,i+1,i))
        mesh('Folded stairs',pts,faces,'968e7d')
        for edge in (-.804,.804):
            a=x+edge
            roller('Stringer',(a,y0-.18,z0),(a,y0-3.21,z0+4.522),.103,teal,6)
            for j in range(6):
                y=y0-j*.606;z=z0+j*.9044
                box('Newel',a,y+.397,z,.068,1.288,.068,teal)
            for dy in (.523,1.032):
                roller('Hand rail',(a,y0+dy,z0),(a,y0-3.03+dy,z0+4.522),.039,gold if dy>1 else teal,6)
                if k==0:box('Rest rail',a,y0-3.03+dy,6.247,.054,.061,1.26,teal)
    box('Top landing return',s*9.692,6.594,0,.072,1.132,.072,teal)
    for y in (6.512,7.112):box('End rail',s*9.69,y,0,.063,.064,2.125,teal)

# Blue, white and red traffic post. The local street front is z=0.
group('PosPolisi',14)
box('Plinth',0,.116,-1.848,5.473,.263,3.586,grey)
box('Porch',0,.28,-1.887,4.684,.167,3.27,pale)
box('Lintel',0,2.708,-1.976,4.641,.519,2.874,pale)
box('Blue skirt',0,.674,-1.976,4.626,.694,2.852,navy)
box('Red band',0,1.029,-1.976,4.637,.094,2.862,'c33532')
box('Sill',0,1.112,-1.976,4.68,.081,2.89,white)
box('Window tint',0,1.834,-1.976,4.501,1.461,2.754,'314451')
for s in (-1,1):
    for z in (-.598,-3.354):
        box('Column',s*2.224,1.832,z,.152,1.518,.151,'e2e0d6')
    for z in (-1.31,-1.99,-2.71):box('Side mullion',s*2.256,1.829,z,.075,1.376,.045,white)
    for x in (.53,1.312):box('Glazing frame',s*x,1.807,-.576,.054,1.364,.083,white)
    box('Side transom',s*2.262,2.176,-1.979,.047,.036,2.627,white)
    box('Transom',s*1.372,2.176,-.588,1.674,.036,.049,white)
    box('Side sign',s*2.472,2.927,-1.831,.107,.668,3.226,blue)
    box('Porch pillar',s*2.21,1.49,-.387,.139,2.379,.136,navy)
    for j in range(5):box('Checker',s*(.706+j*.302),.862,-.541,.149,.135,.021,white)
    for j in range(4):box('Checker',s*(.858+j*.302),.731,-.541,.149,.135,.021,white)
box('Entry frame',0,1.411,-.521,1.074,2.146,.105,white)
box('Door',0,1.396,-.458,.946,2.021,.039,'2b414e')
box('Door panel',0,.598,-.43,.963,.462,.025,blue)
roller('Grip',(.342,1.212,-.396),(.342,1.603,-.396),.019,silver)
box('Canopy',0,2.617,-1.847,5.051,.11,3.362,grey)
box('Nameplate',0,2.928,-.162,5.055,.669,.152,blue)
box('Roof lip',0,3.29,-1.839,5.231,.112,3.598,'14365d')
loft('Pitched tile roof',[(3.33,0,-1.826,2.601,1.795,.019),(4.131,0,-1.826,1.037,.061,.019)],tile)
for i in range(1,7):
    t=i/7
    loft('Tile course',[(3.33+.801*t,0,-1.826,2.63-1.564*t,1.823-1.734*t,.011),
      (3.361+.801*t,0,-1.826,2.57-1.564*t,1.754-1.734*t,.011)],'623f35')
roller('Ridge cap',(-1.109,4.123,-1.826),(1.109,4.123,-1.826),.089,'693930')
roller('Flagstaff',(-2.619,.19,-.189),(-2.619,5.198,-.189),.033,silver)
for j,c in enumerate((red,white)):
    p=[(-2.613+i*.207,5.087-.358*(j+k)-.032*i,-.185-.111*math.sin(i*1.79)) for i in range(6) for k in (0,1)]
    mesh('Merah Putih',p,[(i,i+1,i+3,i+2) for i in range(0,10,2)],c)
roller('Radio aerial',(1.878,3.37,-2.29),(1.878,5.082,-2.29),.017,black,6)
for i in range(4):box('Aerial bar',1.878,4.619+.112*i,-2.29,.63-.098*i,.018,.022,steel)

# Tenda pecel lele. Folded tarpaulin with laced valance, back windbreak
# and counter. Open aisle to the right. Canvas artwork lives in kampung.js.
group('TendaLele',21)
canvas='d6492d'
box('Paving',0,.043,-1.634,5.301,.112,3.184,grey)
for s in (-1,1):
    for z in (-.218,-1.596,-3.072):
        roller('Bamboo upright',(s*2.535,.074,z),(s*2.535,2.813 if z==-1.596 else 2.291,z),.041,'ad884e',7)
        for y in (.457,1.884,2.199):roller('Tie',(s*2.535,y,z),(s*2.535,y+.07,z),.047,'654d31',7)
    roller('Rafter',(s*2.535,2.221,-.198),(s*2.535,2.811,-1.596),.038,wood,7)
    roller('Rafter',(s*2.535,2.811,-1.596),(s*2.535,2.229,-3.072),.038,wood,7)
    pts=[];faces=[]
    for j in range(29):
        x=-2.69+.192*j
        droop=.042*math.sin(.53*j)**2
        for k in range(6):
            t=k/5;i=len(pts)
            pts.append((x,2.876-t*.596-droop-.1*math.sin(t*math.pi),-1.624+s*1.604*t))
            if k and j:faces.append((i-7,i-6,i,i-1))
    mesh('Roped tarpaulin',pts,faces,canvas if s>0 else 'ac3528')
    for j in range(14):
        x=-2.69+.384*j;z=-1.624+s*1.604
        plaque('Valance',[(x,2.29),(x+.384,2.29),(x+.384,2.153),(x+.319,2.095),(x+.056,2.095),(x,2.153)],z,.018,canvas if j%2 else 'f3cb80')
    box('Side cloth',s*2.524,1.254,-1.604,.018,1.555,2.81,'eadcc4')
box('Windbreak',0,1.27,-3.038,5.022,1.644,.025,'c8b796')
for z,y in [(-.201,2.22),(-1.607,2.816),(-3.067,2.221)]:
    roller('Crossbar',(-2.598,y,z),(2.598,y,z),.041,wood,7)
for x in (-1.24,1.095):
    roller('Flex',(x,2.024,-1.403),(x,2.736,-1.403),.009,black,5)
    roller('Shade',(x,1.969,-1.403),(x,2.036,-1.403),.116,'f9cd62',9)
    roller('Bulb',(x,1.871,-1.403),(x,1.988,-1.403),.056,'fff7c1',9)
for x in (-1.124,.89):
    box('Table top',x,.845,-2.207,1.906,.085,.65,'ce3e27')
    for s in (-1,1):
        box('Table support',x+s*.811,.473,-2.207,.074,.741,.54,wood)
        for j in range(2):
            z=-2.204+s*.605;u=x+(j-.5)*.98
            loft('Plastic stool',[(.104,u,z,.196,.196,.041),(.493,u,z,.163,.163,.032),(.542,u,z,.19,.19,.037)],'bc2e25' if j else '278680')
            box('Foot opening',u,.208,z+.19,.182,.195,.022,'392c23')
    for j,c in enumerate(('821907','d6982a','303d2e')):
        u=x-.126+j*.126
        roller('Sambal',(u,.888,-2.22),(u,1.071,-2.22),.048,c,8)
        roller('Cap',(u,1.07,-2.22),(u,1.103,-2.22),.031,white,8)
box('Worktop',-1.458,.959,-.714,2.006,.079,.742,'bc8756')
box('Cooking cabinet',-1.451,.559,-.752,1.809,.758,.587,wood)
for i in range(8):box('Panel',-2.276+.237*i,.56,-.448,.04,.688,.04,'6f412b')
for x,r,h in [(-2.087,.239,.291),(-1.511,.241,.358),(-.921,.159,.213)]:
    roller('Stock pot',(x,.993,-.719),(x,.995+h,-.719),r,silver,12)
    roller('Rim',(x,.984+h,-.719),(x,1.011+h,-.719),r+.022,steel,12)
    roller('Lid',(x,1.011+h,-.719),(x,1.046+h,-.719),r*.94,'dadcd7',12)
    roller('Knob',(x,1.046+h,-.719),(x,1.1+h,-.719),.048,black,7)
    box('Handles',x,.903+h,-.719,2*r+.144,.045,.061,black)
roller('Banner support',(-.309,.094,-.217),(-.309,2.263,-.217),.038,wood,7)

# A narrow steel-framed footbridge set low above the canal. Separate
# under-deck bents, tie beams and braces keep an open view of the water.
group('Titian',39)
for i in range(25):
    x=i+.5
    box('Deck slab',x,.523,0,.998,.129,1.861,concrete)
    box('Cross tie',x,.384,0,.104,.135,2.04,teal)
for x in (0,6.25,12.5,18.75,25):
    box('Pier cap',x,.216,0,.406,.211,2.084,concrete)
    for z in (-.653,.653):
        roller('Pile',(x,-.896,z),(x,.194,z),.129,'74766b',8)
for s in (-1,1):
    z=s*.904
    box('Stringer',12.5,.382,s*.719,25,.21,.112,teal)
    box('Curb',12.5,.616,z,25,.133,.09,teal)
    for i in range(21):
        x=i*1.25
        box('Guard post',x,1.103,z,.062,1.074,.063,teal)
        if i<20:
            roller('Diagonal',(x,.696 if i%2 else 1.477,z),(x+1.25,1.477 if i%2 else .696,z),.023,teal,5)
    for y,c in ((.718,teal),(1.47,teal),(1.631,gold)):
        roller('Handrail',(0,y,z),(25,y,z),.04,c,7)
for x in (0,25):
    for i in range(3):
        box('Step',x+(1 if x else -1)*(.122+i*.243),.377-.149*i,0,.243,.134,1.747,concrete)
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art'/'Kampung.blend'),compress=True)
deps=bpy.context.evaluated_depsgraph_get()
data={}
for group in bpy.data.collections:
    vertices={};faces=[]
    for obj in group.objects:
        evaluated=obj.evaluated_get(deps)
        mesh=evaluated.to_mesh()
        mesh.calc_loop_triangles()
        mat=bytes.fromhex(obj.data.materials[0].name)
        for tri in mesh.loop_triangles:
            for i in tri.loops:
                p=mesh.vertices[mesh.loops[i].vertex_index].co
                n=evaluated.matrix_world.to_3x3() @ mesh.corner_normals[i].vector
                buf=struct.pack('<3h3b3s',*[round(1000*v) for v in (p.x,p.z,-p.y)],*[round(127*v) for v in (n.x,n.z,-n.y)],mat)
                faces.append(vertices.setdefault(buf,len(vertices)))
        evaluated.to_mesh_clear()
    packed=struct.pack('<H',len(vertices))+b''.join(vertices)+struct.pack('<%dH'%len(faces),*faces)
    data[group.name]=base64.b64encode(packed).decode()
    print(group.name,len(faces)//3,'triangles',len(packed),'bytes')
(root/'src'/'kampung-meshes.json').write_text(json.dumps(data,separators=(',',':')))
