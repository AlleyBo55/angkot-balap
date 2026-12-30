"""Rebuild the KF50 angkot lamp, bumper and latch assemblies in Blender.
Run: blender --background --factory-startup --python tools/kijang_lamps.py

The original vehicle sheet uses 1254 px orthographic elevations. Project the
lens housings onto the very same body stations used by fleet.py. Flat parts
such as the stamped registration plates sit on their own mounting planes.
"""
import ast, bpy, math, json
from math import sin,cos,pi,sqrt
from pathlib import Path
root=Path(__file__).resolve().parents[1]
import sys
sys.path.insert(0,str(root/'tools'))
from coachwork import form_panels
from lamp_pack import pack_lights,finish_plate
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene

def helpers(file,names):
    # Import shared modelling functions without executing other exporters.
    tree=ast.parse((root/'tools'/file).read_text())
    tree.body=[node for node in tree.body if
        (isinstance(node,ast.FunctionDef) and node.name in names) or
        (isinstance(node,ast.Assign) and isinstance(node.targets[0],ast.Name) and node.targets[0].id in names)]
    exec(compile(tree,file,'exec'),globals())

helpers('fleet.py',('mix','cap','taper','widths','radii','kijang'))
helpers('fascia.py',('grid','stroke','fold','intake_rib','lens','wiper','wiper_seats','oval','palette','lamp_standoff','bumper_sweep'))
family='long'
sections=taper(kijang)
plane=None
def begin(name):
    global group,rear
    rear=name!='Fascia02'
    group=bpy.data.collections.new(name)
    scene.collection.children.link(group)

def xyz(u,v,depth):
    if plane:
        cx,cy,cz,sx,sy=plane
        sign=1 if rear else -1
        x=cx+sign*u*sx
        return x,-cz-depth if rear else bumper_sweep(x,-cz+depth),cy-v*sy
    key=0 if rear else 3
    i=next(i for i,r in enumerate(sections[1:]) if r[key]<=v)
    a,b=sections[i:i+2]
    t=(v-a[key])/(b[key]-a[key])
    l,h=(mix(a[key+n],b[key+n],t) for n in (1,2))
    # The extreme edge of the amber lens wraps onto the side panel.
    if rear and v>=288 and u<88:u=mix(l-5,88,(u-42)/46)
    if not rear and v>=367 and u<703:u=mix(l-5,703,(u-660)/43)
    excess=max(0,l-u)
    s=max(-1,min(1,((u-l)/(h-l)*2-1)*(1 if rear else -1)))
    j=next(i for i,w in enumerate(widths[1:]) if w>=s)
    lo,hi=widths[j:j+2]
    def at(r):
        return [mix(p,q,(s-lo)/(hi-lo)) for p,q in zip(cap(r,lo,rear),cap(r,hi,rear))]
    x,y,z=[mix(p,q,t) for p,q in zip(at(a),at(b))]
    if not rear and v>=314:return lamp_standoff(a,b,t,s,x,y,z,depth,.0036*excess)
    edge=max(0,abs(s)-.875)/.125
    delta=depth*(1-.8*edge**3)-.0036*excess
    return (x+math.copysign(depth*edge**2,x),-z+(-delta if rear else delta),y)

rubber='181c21'
gap='25272c'
chrome='c6c6bc'
brass='b69f75'
halogen=['535350','74736d','8c8a82','a5a298','c2c0b6','e4e1d3','f3f0e4','fffcee']
clear=['514b41','777671','94918a','b8b7aa','d9d9ca','eceadf','fff5e2']
amber=['4e2108','77410a','99440b','a9570c','d97417','ec8524','ffb039','ffe084']
tail=['37090f','520a13','790b15','9d0d13','ca1320','e41a22','ff4424','ff885a']
seal=['111217','2e2c29','23262a']

def bead(name,u,v,r,z,c,mirror=False):
    oval(name,u,v,r,r,z,c,r*.63,mirror,n=9)

def badge(x,y,w,h,z):
    lens('Badge backing',x-w,x+w,y-h,y+h,10,5,[rubber],z+.012,r=h*.6,mirror=False,
         flute=False,base=0.,crown=.001)
    oval('Oval chrome emblem',x,y,w,h,z+.012,'c5c8c7',1.85)
    oval('Vertical inner',x,y,w*.234,h*.862,z+.013,'ddddd5',1.27,n=16)
    oval('Upper oval',x,y-h*.427,w*.835,h*.369,z+.014,chrome,1.29,n=18)
    stroke('Polished crest',[(x+w*cos(i*pi/8),y+h*sin(i*pi/8),z+.016) for i in range(9,15)],.67,'fff4d6')

def rounded(name,left,top,right,bottom,r,z,c,width,mirror=False):
    path=[]
    for j,(x,y) in enumerate([(right-r,bottom-r),(left+r,bottom-r),(left+r,top+r),(right-r,top+r)]):
        for i in range(4):
            a=(j+i/3)*pi/2
            path.append((x+r*cos(a),y+r*sin(a),z))
    # A chord between the two corners can disappear inside the lamp
    # housing. Follow the bowed wing along each long edge of the seal.
    rim=[]
    for a,b in zip(path,path[1:]+path[:1]):
        count=1 if plane else math.ceil(math.dist(a,b)/14)
        rim.extend((mix(a[0],b[0],i/count),mix(a[1],b[1],i/count),z) for i in range(count))
    stroke(name,rim+rim[:1],width,c,mirror)

def beam(left,right,top,bottom,base):
    """Pressed rectangular beam with a dished reflector under fluted glass.

    Encode the silver bowl, shadow of the bulb cap and split filament as
    vertex colours. The front flutes are real profiles, so the reflection
    moves along the glass without a transparent overdraw pass.
    """
    n,m=40,20
    rows=[]
    for j in range(m+1):
        row=[]
        y=2*j/m-1
        corner=max(0,7-(1-abs(y))*(bottom-top)*.5)
        inset=7-sqrt(49-corner*corner)
        for i in range(n+1):
            x=2*i/n-1
            u=mix(left+inset,right-inset,i/n)
            # A shallow convex lens with a raised, rolled perimeter,
            # sitting in a recessed rubber boot. The vertical prisms
            # die away under the rim instead of breaking its silhouette.
            edge=max(abs(x),abs(y))
            z=base+.015*(1-x*x)*(.94-.8*y*y)-.002*y*y
            z+=.0035*math.exp(-((edge-.90)/.08)**2)
            z+=.0018*sin(pi*i/2)*(1-.65*abs(y))*min(1,(1-edge)*8)
            row.append((u,mix(top,bottom,j/m),z))
        rows.append(row)
    def shade(i,j):
        # Narrow, irregular catchlights refracted by the vertical prisms.
        x=(2*i+1)/n-1;y=(2*j+1)/m-1
        y+=.035*sin(i*1.58)
        r=math.hypot(x*1.4,y)
        fall=lambda d,w:math.exp(-(d/w)**2)
        edge=max(0,(max(abs(x),abs(y))-.76)/.24)
        a=.495+.09*y-.295*edge+.047*cos(i*pi*.5)
        a+=.32*fall(y+.54-.19*x*x,.106)
        a+=.24*fall(y-.65+.3*x*x,.15)
        a+=.107*fall(r-.86,.12)-.126*fall(r-.39,.18)
        a+=.54*fall(x,.34)*fall(y,.107)+.19*fall(r,.33)
        a+=.32*fall(abs(x)-.82,.06)*fall(y,.54)
        k=max(0,min(24,round(a*24)))
        return bytes((38+9*k,37+round(8.76*k),35+round(8.09*k))).hex()
    grid('GEO-Fluted silvered reflector',rows,shade,True,True,glass=True)
    # Retaining clips and three alignment tabs sit outside the beam.
    for i in (.14,.86):
        u=mix(left,right,i)
        stroke('GEO-Lens tab',[(u-2.8,top+.8,base+.004),(u+2.8,top+.8,base+.004)],.8,'c3c4bd',True)
    x=(left+right)*.5
    stroke('GEO-Lens tab',[(x-4,bottom-1,base+.004),(x+4,bottom-1,base+.004)],.89,'d3d3cb',True)

def registration(cy,cz,h):
    global plane
    start=len(group.objects)
    plane=(.005 if rear else 0,cy,cz,.00358,h/56)
    lens('Plate plinth',-92,92,-30,30,8,4,['151615'],.001,r=4,mirror=False,flute=False,base=-.064)
    lens('Pressed yellow plate',-89,89,-27,27,8,6,['be861d','d39a1f','e5af28','edb936'],.017,r=3,
         mirror=False,flute=False,base=0.,crown=0)
    rounded('Rolled edge',-87,-25,87,25,3,.017,'815613',.86)
    relief=len(group.objects)
    # Original narrow black registration letterforms, matched to the sheet.
    glyphs={
      'B':[[(0,0),(0,27),(9,27),(13,24),(13,17),(9,14),(0,14)],[(0,0),(9,0),(12,3),(12,10),(9,14)]],
      '2':[[(0,6),(0,3),(3,0),(10,0),(13,3),(13,9),(0,22),(0,27),(14,27)]],
      '5':[[(13,0),(1,0),(0,12),(10,12),(13,15),(13,24),(10,27),(3,27),(0,24)]],
      '0':[[(0,4),(4,0),(9,0),(13,4),(13,23),(9,27),(4,27),(0,23),(0,4)]],
      '3':[[(0,4),(4,0),(10,0),(13,3),(13,10),(9,14),(13,18),(13,24),(10,27),(3,27),(0,24)],[(9,14),(4,14)]],
      'T':[[(0,0),(14,0)],[(7,0),(7,27)]],
      'Y':[[(0,0),(7,14),(14,0)],[(7,14),(7,27)]]}
    for letter,u in zip('B2503TY',(-76,-46,-26,-6,14,45,64)):
        for path in glyphs[letter]:
            stroke('Registration '+letter,[(u+x,y-16,.019) for x,y in path],1.71,'20201d')
    for x in [-58,36]:
        bead('Plate rivet',x,-19,1.67,.019,'65604c')
        bead('Plate rivet',x,19,1.67,.019,'80704b')
    finish_plate(group,start,relief)
    plane=None

def bumper():
    # Straight centre rib with separate shallow roll, lower valance and
    # swept ends. Cross sections close back onto the pressed rear corners.
    z0=2.174 if rear else -2.274
    sign=1 if rear else -1
    top=.492 if rear else .611
    end=.295 if rear else .367
    half=[(0,0),(.324,.001),(.603,.004),(.809,.012),(.852,.019),(.892,.037),(.924,.059),(.947,.085),(.965,.118),(.973,.149),(.975,.203),(.974,end-.03),(.963,end),(.934,end+.012),(.922,end-.056)]
    section=[(.271,.046,'22262a'),(.283,.023,'25282b'),(.31,.008,'303337'),(.332,.003,'33373b'),
             (.341,.004,'27292c'),(.346,.008,'181b1d'),(.353,.008,'191c1f'),(.359,.004,'404346'),
             (.421,0,'303236'),(top-.067,.002,'36393a'),
             (top-.061,.007,'1c1d1f'),(top-.055,.009,'17191b'),(top-.049,.005,'424446'),
             (top-.035,.002,'52555a'),(top-.019,.008,'67696d'),(top-.006,.024,'777a7a'),
             (top,.051,'494d50'),(top,.141,'373a3b')]
    if not rear:
        # The K02 has a black wraparound corner cap, with one continuous
        # swept upper shoulder under its clear marker lamps.
        section=[(.265,.087,'202224'),(.276,.048,'27292c'),(.309,.016,'292a2c'),
                 (.343,.007,'303133'),(.407,0,'292b30'),(.474,0,'28292a'),
                 (.54,.004,'303033'),(.557,.012,'343638'),(.568,.026,'29272a'),
                 (.574,.05,'242323'),(.575,.10,'272628'),(.572,.146,'18171a'),(.554,.174,'18171a')]
    verts=[];faces=[];inks=[]
    path=[(-x,z) for x,z in half[:0:-1]]+half
    n=len(path)
    for j,(y,inset,c) in enumerate(section):
        for i,(x,d) in enumerate(path):
            side=min(1,max(0,(abs(x)-.80)/.17))
            xx=x-math.copysign(inset*side,x)
            forward=-z0+sign*(d+inset*(1-side*.88))
            # The corner sweeps up towards the wing opening.
            lip=0 if rear else max(0,min(1,(abs(x)-.607)/.35))*max(0,min(1,(y-.35)/.21))*(.047+.018*min(1,d/end))
            verts.append((xx,forward if rear else bumper_sweep(xx,forward),y+lip))
            if j and i:
                k=j*n+i
                f=(k-n-1,k-n,k,k-1)
                faces.append(f if rear else f[::-1]);inks.append(section[j-1][2])
    m=bpy.data.meshes.new('Impact bumper')
    m.from_pydata(verts,[],faces)
    for _,_,c in section:m.materials.append(palette(c))
    for i,f in enumerate(m.polygons):
        f.material_index=i//(n-1);f.use_smooth=True
    m.update()
    group.objects.link(bpy.data.objects.new('Moulded return bumper',m))
    global plane
    plane=(0,.38,z0,.0035,.0035)
    if rear:
        for u in (108,166,213):
            bead('Recessed fastener',u,1,3.6,.002,'232629',True)
            bead('Steel cap',u,1,1.78,.006,'868685',True)
        stroke('Grip trim',[(-214,0,.002),(-154,0,.007),(0,0,.008),(154,0,.007),(214,0,.002)],3.8,'282a2c')
        stroke('Crest',[(u,-17,.002) for u in range(-200,201,40)],.51,'727677')
    else:
        # Fold the metal across the front, with separate black end caps.
        for u in (230,233):
            stroke('GEO-Corner cap seam',[(u,y,d) for y,d in
                ((-37,-.014),(-31,-.003),(-18,.001),(0,.002),(9,.001),(15,-.002),(23,-.008))],
                1.17,'15181b' if u==230 else '535658',True)
        for u in (96,149):
            bead('GEO-Domed fixing',u,-25,2.4,.003,'17191b',True)
            bead('GEO-Galvanised stud',u,-25,1.34,.008,'918c7f',True)
        lens('Inlet',-224,224,-16,16,16,4,['111416'],.006,r=5,mirror=False,flute=False,base=-.012)
        for y in (-12,0,12):intake_rib(range(84,188,14),y,1.31)
        for u in (113,163):stroke('Inlet stay',[(u,-14,.014),(u,14,.014)],1.55,'3f4144',True)
        rounded('Lower fog bezel',170,-14,222,13,3,.012,'232425',2.61,True)
        lens('Amber fog lens',173,219,-11,10,10,4,['33231f','4f3723','623c1c','7d431b'],.017,r=2)
    plane=None

begin('Fascia02')
bumper()
registration(.376,-2.299,.171)
# Stacked marker lenses wrap at the front fender. Their individual
# fluted prisms return to the sealed rectangular headlight socket.
lens('Lamp carrier',660,796,370,446,19,6,seal,.009,0,5,True,False,base=-.003)
lens('Parking light',663,694,375,413,15,10,clear,.018,r=3)
lens('Clear amber indicator',663,694,416,442,15,9,['3b3431','716557','a9967b','b9b5a8','dedbcf'],.019,r=3)
stroke('Marker divider',[(u,414,.023) for u in (662,667,672,674,679,685,695)],1.41,gap,True)
stroke('Bezel upright',[(700,371,.023),(699,398,.018),(699,438,.019)],2.25,'1f1e20',True)
rounded('Square headlamp gasket',703,375,791,439,6,.019,'100e0e',3.64,True)
rounded('Black steel bezel',705,378,789,436,5,.022,'47484a',1.48,True)
beam(707,787,379,435,.023)
stroke('Marker catch',[(677,377,.027),(676,395,.026),(676,407,.029)],.69,'e0d7bd',True)
# Slatted early grille with raised plated perimeter and badge.
lens('Radiator aperture',794,1078,371,454,18,6,['0e1012','15181b'],.006,r=5,mirror=False,flute=False)
for u in range(809,1070,20):
    grid('Radiator lattice',[[(u+du,v,d) for du,d in [(-1.8,.004),(-1.3,.016),(1.3,.016),(1.8,.004)]] for v in (375,392,412,432,450)],'373938')
# The grille blades fold back to meet both the vertical stays and backplate.
for v in (378,394,412,431,449):
    u0=799+(v-378)*.056
    blade=[]
    for off,d in [(-3.9,.005),(-3.4,.019),(-2.1,.029),(-1.45,.031),(-.85,.031),(.18,.03),(2.86,.018),(3.36,.006)]:
        blade.append([(u0+(936-u0)*j/11,v+off,d) for j in range(23)])
    tones=['101112','222527','343739','5b5d5d','303234','1d1e20','141516']
    grid('Folded grille vane',blade,lambda i,j:tones[j],smooth=True)
for y in (373,452):
    stroke('Grille edge',[(u,y,.022) for u in range(798,1075,12)],1.61,'777977')
stroke('Chromed jamb',[(795,371,.018),(796,397,.021),(799,438,.021),(802,453,.018)],2.84,'565756',True)
# Raised black centre bar on the early KF50 grille.
lens('GEO-Badge bar',878,994,392,417,10,3,['121416'],.034,r=3,mirror=False,flute=False,base=.005)
for u in (882,984):
    stroke('GEO-Inset bar',[(u,395,.036),(u+7,395,.036)],.62,'646563')
badge(936,405,20,12,.035)
stroke('Bonnet seam',[(u,367,.006) for u in range(692,1184,12)],1.08,'462625')
stroke('Bonnet return',[(695,366,.007),(696,345,.007),(698,317,.008),(699,290,.007),(702,268,.006)],.86,'4e2825',True)
stroke('Hood ridge',[(793,359,.007),(791,345,.009),(789,325,.008),(787,304,.006),(786,284,.005)],.67,'964f43',True)
wiper(773,262,897,239,-5)
wiper(959,262,1086,237,-3)

begin('Hatch02')
# Tail light heights and handle placement come from the rear elevation.
lens('Weather seal',42,90,294,441,14,10,seal,.008,0,6,True,False)
lens('Tail marker',46,85,298,334,10,6,tail[:5],.019,r=4)
lens('Amber flasher',45,85,336,365,10,5,amber,.022,r=2)
lens('Reverse lamp',45,85,366,373,10,2,clear,.021,r=1)
lens('Brake reflector',45,86,374,435,12,11,tail,.024,r=4)
for v in (335,366,373):
    stroke('Lamp partition',[(u,v,.026) for u in (45,48,51,54,58,67,83)],1.04,'2c2423',True)
for v in (388,398,408,418,428):
    stroke('Stop glass fluting',[(u,v,.031) for u in (51,54,57,61,68,74,81)],.45,'c9342a',True)
stroke('Glint',[(55,301,.027),(54,318,.029),(54,329,.03)],.79,'cd846d',True)
stroke('Glint',[(54,380,.034),(53,405,.034),(53,422,.032)],.74,'fb5b50',True)
stroke('Housing edge',[(88,295,.013),(88,338,.016),(88,389,.016),(88,438,.016)],1.24,'302e32',True)
stroke('Tailgate seam',[(90,284,.007),(90,331,.007),(90,404,.007),(91,444,.006),(92,477,.006),(95,489,.006),(102,492,.006)],1.06,'2b1e21',True)
stroke('Lower return',[(u,492,.008) for u in range(101,545,9)],1.14,'312324')
stroke('Rear seal',[(u,254,.006) for u in range(107,535,9)],1.82,'282423')
badge(319,324,18,12,.009)
lens('Boot handle gasket',191,446,350,381,20,4,seal,.009,r=7,mirror=False,flute=False)
lens('Handle top',194,443,352,377,20,6,['242527','323236','48484a'],.027,r=6,mirror=False,flute=False,base=0.)
stroke('Handle catch',[(u,356,.037) for u in range(200,439,14)],1.13,'84827d')
stroke('Latch',[(271,376,.033),(319,376,.032),(369,376,.033)],1.89,'141417')
registration(.703,2.117,.215)
wiper(369,266,274,239,2)
begin('Bumper02')
bumper()

for module in bpy.data.collections:form_panels(module,'long')
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.shading.color_type='MATERIAL'
        area.spaces.active.region_3d.view_distance=5
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art'/'KijangLightsStock.blend'),compress=True)
out={}
for coll in bpy.data.collections:
    pack_lights(out,coll)
(root/'src'/'optics-meshes.json').write_text(json.dumps(out,separators=(',',':')))
