"""Distant Kalimalang traffic and neighbourhood infill. Rebuild via Blender --background --factory-startup --python tools/commute.py."""
from pathlib import Path
# The sidewalk cast supplies the same materials and coordinate conversion.
exec((Path(__file__).with_name('people.py')).read_text().split("def head(")[0])
bpy.context.preferences.filepaths.save_version=0

begin('Perjalanan',0)
def body(name,levels,color,bottom=False,top=False):
    # Match the rings at the glass edges. Spend the hidden cap triangles
    # on the hood break and the radius above the windscreen instead.
    pts=[];faces=[]
    for i,(y,w,f,r) in enumerate(levels):
        k=.865*w
        half=[(0,f),(.57*w,f+.026),(k,f+.084),(.972*w,f+.171),
              (w,f+.297),(w+.011,.43*f+.57*r),(w,r-.259),(.966*w,r-.115),(k,r-.038),(0,r)]
        ring=half+[(-x,z) for x,z in reversed(half[1:-1])]
        n=len(ring)
        pts.extend((x,y,z) for x,z in ring)
        if i:
            for j in range(n):
                a=n*i+j;b=n*i+(j+1)%n
                faces.append((a-n,a,b,b-n))
    if bottom:faces.append(tuple(range(n)))
    if top:faces.append(tuple(reversed(range(len(pts)-n,len(pts)))))
    geo=mesh(name,pts,faces,color)
    for face in geo.polygons:face.use_smooth=len(face.vertices)==4
waist=(1.038,.836,-1.493,2.022)
header=(1.591,.729,-.837,1.856)
body('Pressed doors',[(.23,.768,-1.94,1.984),(.397,.848,-2.089,2.068),(.71,.865,-2.076,2.057),
       (.868,.856,-2.02,2.049),(.94,.861,-1.918,2.038),(.994,.855,-1.733,2.036),waist],'dcd9d0',bottom=True)
body('Glazing',[waist,(1.292,.818,-1.229,1.984),
       (1.529,.761,-.927,1.909),header],'27333d')
body('Roof',[header,(1.635,.705,-.765,1.823),(1.672,.647,-.662,1.761),
       (1.687,.519,-.513,1.65)],'f6f5e9',top=True)
box('Skirt',(0,.303,0),(1.722,.131,3.821),'29282b')
box('Radiator grille',(0,.685,-2.057),(.883,.198,.066),coal)
box('Grille bar',(0,.677,-2.093),(.906,.036,.024),zinc)
for z in (-2.099,2.074):
    box('Plate',(0,.512,z),(.414,.145,.018),ink)
for s in (-1,1):
    oval('Front optic',s*.594,.781,-1.988,.181,.09,.074,'fff3d0',6)
    tube('Swept indicator',(s*.684,.791,-1.989),(s*.782,.826,-1.912),.056,'fdb24a',5)
    oval('Rear lights',s*.74,.987,1.96,.099,.293,.092,'b21a0d',6)
    tube('Mirror stalk',(s*.813,1.102,-1.083),(s*.942,1.126,-1.088),.036,coal,5)
    oval('Mirror shell',s*.95,1.179,-1.084,.111,.081,.078,'dcd9d0',6)
    oval('Rear glass insert',s*.95,1.179,-1.026,.097,.063,.025,'667486',6)
    for z,top in [(-1.212,-.673),(-.235,-.143),(1.072,1.048),(1.824,1.607)]:
        tube('Window post',(s*.845,1.019,z),(s*.748,1.601,top),.044,'979895' if abs(z)>1.16 else coal,5)
    tube('Belt',(s*.838,1.032,-1.182),(s*.838,1.032,1.803),.015,coal,5)
    for z in (-1.266,1.312):
        tube('Arch',(s*.827,.32,z),(s*.881,.32,z),.349,'262528',12)
        tube('Tyre',(s*.72,.32,z),(s*.902,.32,z),.316,'18191b',14)
        tube('Hubcap',(s*.89,.32,z),(s*.911,.32,z),.18,'afaead',8)
box('Contact patch',(0,.017,0),(1.79,.018,3.976),'262429')

begin('MotorBebek',3)
# Underbone in metres. Front points down -Z. Hollow cast wheels show
# daylight through the spokes even in silhouette at a side street.
def wheel(z,section,tone):
    n=14
    pts=[(x,.275+r*math.cos(math.tau*i/n),z+r*math.sin(math.tau*i/n))
         for x,r in section for i in range(n)]
    faces=[]
    for j in range(len(section)):
        for i in range(n):
            a=j*n+i;b=j*n+(i+1)%n
            faces.append((a,b,(b+n)%len(pts),(a+n)%len(pts)))
    geo=mesh('Wheel',pts,faces,tone)
    for face in geo.polygons:face.use_smooth=True
for z in (-.633,.626):
    wheel(z,[(-.031,.268),(0,.275),(.031,.268),(.046,.224),(0,.195),(-.046,.224)],'191b20')
    wheel(z,[(-.027,.217),(.027,.217),(.018,.19),(-.018,.19)],'94999e')
    for i in range(5):
        t=math.tau*i/5
        tube('Spoke',(0,.275,z),(0,.275+.201*math.cos(t),z+.201*math.sin(t)),.016,'60646a',4)
    tube('Axle',(-.075,.275,z),(.075,.275,z),.066,'797b80',8)
    if z<0:tube('Brake disc',(.029,.275,z),(.043,.275,z),.112,'c3c0b8',10)

def shell(name,levels,tone,n=8):
    # centreline profiles (height, half-width, fore/aft centre, half-length)
    pts=[];faces=[]
    for i,(h,w,c,r) in enumerate(levels):
        for j in range(n):
            t=math.tau*j/n
            pts.append((w*math.cos(t),h,c+r*math.sin(t)))
            if i:
                a=i*n+j;b=i*n+(j+1)%n
                faces.append((a-n,a,b,b-n))
    faces.extend([tuple(range(n)),tuple(reversed(range(len(pts)-n,len(pts))))])
    geo=mesh(name,pts,faces,tone)
    for face in geo.polygons:face.use_smooth=len(face.vertices)==4

shell('Front mudguard',[(.52,.061,-.671,.219),(.563,.083,-.658,.202),(.602,.049,-.625,.101)],'283c51')
shell('Engine',[(.166,.091,.102,.143),(.303,.16,.122,.238),(.46,.121,.171,.174)],'514e4e')
shell('Lower fairing',[(.293,.127,-.046,.31),(.457,.16,-.041,.438),(.531,.123,.032,.423)],'1a2532')
shell('Tail',[(.394,.117,.194,.239),(.631,.173,.336,.498),(.751,.139,.407,.44)],'294962')
shell('Seat',[(.691,.163,.312,.448),(.772,.176,.312,.445),(.811,.121,.321,.367)],'1f1e21')
shell('Shield',[(.333,.119,-.363,.111),(.661,.207,-.502,.14),(.853,.152,-.554,.105)],'24364c')
shell('Head unit',[(.818,.079,-.549,.07),(.936,.208,-.588,.148),(1.02,.167,-.553,.099)],'253444')
oval('Headlight',0,.93,-.71,.12,.061,.048,'fff6d1',6)
oval('Tail lamp',0,.70,.811,.116,.052,.047,'ff3814',6)
tube('Silencer',(.135,.222,.152),(.158,.385,.79),.064,'4e4a4c',7)
tube('Chrome trim',(.191,.293,.358),(.201,.395,.724),.027,zinc,5)
box('Mudflap',(0,.541,.881),(.122,.278,.027),coal)
box('Plate',(0,.568,.902),(.224,.102,.018),ink)
tube('Handlebar',(-.333,.951,-.519),(.333,.951,-.519),.023,coal,6)
for s in (-1,1):
    tube('Fork',(s*.074,.269,-.634),(s*.074,.727,-.51),.024,zinc,5)
    tube('Swingarm',(s*.073,.274,.626),(s*.091,.286,.177),.039,'484649',5)
    tube('Shock',(s*.083,.28,.593),(s*.103,.65,.471),.031,zinc,5)
    tube('Accent',(s*.171,.618,.321),(s*.125,.703,.659),.021,'89c0c9',4)
    tube('Mirror arm',(s*.213,.946,-.539),(s*.334,1.121,-.608),.011,coal,4)
    oval('Mirror shell',s*.347,1.132,-.606,.078,.049,.029,coal,5)
    tube('Mirror insert',(s*.347,1.132,-.586),(s*.347,1.132,-.572),.042,'9cb5be',6)
    box('Indicator',(s*.15,.93,-.678),(.051,.052,.046),'ffac24')
    box('Tail signal',(s*.114,.68,.788),(.049,.048,.042),'ffac24')

# A slight forward lean, bent elbows and both hands meeting the grips.
green='079546'
shell('Jacket',[(.805,.187,.091,.13),(.939,.167,.069,.144),(1.172,.209,-.006,.144),
                (1.277,.218,-.039,.123),(1.324,.107,-.056,.092)],green)
shell('Hem',[(.808,.19,.094,.136),(.863,.184,.081,.146)],coal)
shell('Reflective band',[(1.131,.207,.008,.148),(1.159,.21,-.001,.147)],'b1ef97')
tube('Collar',(0,1.281,-.049),(0,1.403,-.088),.099,coal,7)
shell('Helmet',[(1.345,.134,-.092,.118),(1.443,.171,-.108,.192),
                (1.567,.173,-.116,.184),(1.654,.136,-.107,.14),(1.69,.065,-.107,.074)],'19bd58',10)
shell('Visor',[(1.404,.127,-.194,.112),(1.468,.172,-.193,.142),(1.568,.173,-.18,.131),(1.588,.139,-.172,.118)],'233344')
tube('Pivot',(-.177,1.527,-.158),(.177,1.527,-.158),.026,'121415',6)
for s in (-1,1):
    tube('Sleeve',(s*.171,1.245,-.036),(s*.268,1.007,-.236),.077,green,7)
    tube('Arm panel',(s*.227,1.264,-.058),(s*.303,1.073,-.204),.035,coal,5)
    tube('Forearm',(s*.262,1.048,-.164),(s*.274,.959,-.493),.058,green,6)
    tube('Cuff',(s*.272,.99,-.41),(s*.273,.959,-.491),.058,coal,6)
    oval('Hand',s*.274,.964,-.519,.056,.051,.064,'995e42',5)
# A narrow, tapered contact shadow is shared by the moving and waiting bikes.
shell('Contact patch',[(.004,.217,0,.902),(.008,.189,0,.836)],'292828')

# Keep the left leg last. A matching section lowers one foot for stops
# without duplicating the whole MotorBebek mesh in the download.
def leg(s,down=False):
    knee=(s*.218,.447,-.069) if down else (s*.193,.64,-.226)
    x,y,z=(s*.268,.066,-.136) if down else (s*.195,.306,-.16)
    hip=Vector((s*.111,.829,.104))
    ankle=Vector((x,y+.016,z+.089))
    tube('Thigh',hip,hip+(Vector(knee)-hip)*1.12,.086,denim,6)
    tube('Calf',ankle+(Vector(knee)-ankle)*1.15,ankle,.066,denim,6)
    oval('Trainer',x,y,z,.073,.064,.136,'302e32',6)
    box('Sole',(x,y-.053,z),(.111,.025,.202),'bab5a6')
leg(1)
leg(-1)
begin('Tumpuan',23)
leg(-1,True)

begin('AtapKampung',-10)
box('Brick infill',(0,1.4,0),(8.16,4.9,6.97),'cabfb0')
box('Fascia',(0,3.754,0),(8.7,.255,7.6),'6b4c40')
roof=[(-4.4,3.913,-3.84),(-4.4,3.913,3.84),(4.4,3.913,3.84),(4.4,3.913,-3.84),(-2,5.877,0),(2,5.877,0)]
mesh('Clay tiles',roof,[(0,1,4),(1,2,5,4),(2,3,5),(3,0,4,5)],'b9684a')
tube('Ridge',roof[4],roof[5],.142,'d8855b',5)
for j in range(4):tube('Hip',roof[j],roof[4+j//2],.094,'d6845a',4)
for s in (-1,1):
    for z in (-1.826,1.826):
        box('Awning',(4.117*s,2.813,z),(.415,.121,1.51),'937361')
        box('Opening',(4.084*s,2.1,z),(.027,1.235,1.27),'48484b')

# Narrow-section steel rails are repeated hundreds of times. Square
# stanchions and rolled tubing keep the cross section without micro-bevels.
begin('PagarAir',6)
for z in (-.25,-2.25):
    box('Stanchion',(0,.542,z),(.106,.933,.125),'356263')
    box('Brass cap',(0,1.019,z),(.129,.047,.144),'dcc779')
    box('Anchor plate',(0,.107,z),(.241,.113,.2),'454e49')
for y,r,c in [(.43,.028,'324849'),(.63,.028,'405b5a'),(.904,.052,'d09f43')]:
    tube('Rolled tube',(0,y,.002),(0,y,-4.002),r,c,6)

begin('TepiSeberang',8)
for z,c in ((-1,'343432'),(-3,'d9d7cb')):
    box('Painted kerb',(-.21,.122,z),(.42,.267,1.999),c)

# Near-side equipment on the Becakayu columns. The centre of the shaft
# is the same datum as the Pier collection in Corridor.blend.
begin('PilarUtilitas',14)
for s in (-1,1):
    box('GEO-Pour collar',(0,5.488,s*1.475),(3.692,.384,.065),'b6ac9b')
    box('GEO-Drip lip',(0,5.306,s*1.486),(3.705,.044,.092),'857e72')
    for x in (-1.32,-.47,.47,1.32):
        tube('GEO-Form tie',(x,5.45,s*1.507),(x,5.45,s*1.519),.045,'756c5e',6)
# Steel conduit and an inspection enclosure on the side facing the road.
for z,r in [(-.572,.038),(-.465,.027)]:
    tube('GEO-Service riser',(-1.915,1.029,z),(-1.915,5.69,z),r,'60645e',6)
    tube('GEO-Elbow',(-1.915,5.675,z),(-2.35,6.125,z),r,'676962',6)
for y in [1.333,2.983,4.849]:
    box('GEO-Channel',(-1.87,y,-.519),(.082,.074,.481),'797975')
    box('GEO-Clamp',(-1.951,y,-.519),(.054,.052,.263),'b6b4a8')
box('GEO-Box seal',(-1.925,2.224,-.437),(.243,.96,.746),'484c4d')
box('GEO-Access hatch',(-2.052,2.224,-.437),(.037,.91,.706),'96998e')
box('GEO-Rain hood',(-1.989,2.705,-.437),(.317,.05,.81),'aaa99d')
box('GEO-Turn lock',(-2.078,2.211,-.704),(.041,.146,.038),'333532')
for k in range(4):
    box('GEO-Louvre',(-2.074,1.895+.044*k,-.425),(.025,.022,.428),'515652')
# Reflective obstacle marker at the incoming corner; its arrow points away
# from the water. Shallow embossed strips sit under a galvanized top lip.
box('GEO-Marker frame',(-1.28,2.212,1.507),(.664,1.71,.101),'c4c0ab')
box('GEO-Backing',(-1.28,2.212,1.564),(.612,1.66,.032),'252829')
for y in [1.574,1.979,2.384,2.789]:
    box('GEO-Reflective tape',(-1.28,y,1.586),(.61,.181,.018),'e6a72a',.182)
for y in [1.434,2.991]:
    tube('GEO-Stud',(-1.28,y,1.573),(-1.28,y,1.604),.026,'bbb49e',6)

# Set flush in the runoff strip. The crossfall matches Jalan's last
# 430 mm. Model just the grate's visible top faces for economical repeats.
begin('KisiSaluran',17)
def iron(name,x,z,width,length,height,color):
    points=[(x+i*width/2,height-.0605*(x+i*width/2),z+j*length/2)
            for i,j in [(-1,-1),(-1,1),(1,1),(1,-1)]]
    mesh('GEO-'+name,points,[(0,1,2,3)],color)
iron('Grate frame',0,0,.326,.812,.006,'5d5750')
iron('Drain slot',0,0,.281,.754,.008,'191b19')
iron('Centre bar',0,0,.027,.754,.011,'908a7e')
for i in range(-5,6):
    iron('Grate rib',0,i*.065,.304,.031,.013,'766e61')

begin('PakuJalan',18)
def marker(name,base,top,level,height,shade):
    layers=[(x*w,y,z*w) for w,y in ((base,level),(top,height))
            for x,z in [(-1,1),(1,1),(1,-1),(-1,-1)]]
    mesh('GEO-'+name,layers,[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)],shade)
marker('Inlaid road stud',.094,.075,-.004,.012,'3d4043')
marker('Prismatic cap',.074,.046,.011,.032,'aba89b')
for x in [-.032,.032]:
    mesh('GEO-Glass lens',[(x+i*.025,y,z) for i,y,z in [(-1,.012,.076),(1,.012,.076),(1,.03,.051),(-1,.03,.051)]],[(0,1,2,3)],'fffcdb')
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art'/'Commute.blend'),compress=True)
for name,offset in offsets.items():
    for ob in bpy.data.collections[name].objects:ob.location-=offset
bpy.context.view_layer.update()
shared=(root/'tools/bekasi.py').read_text()
exec(shared[shared.index('deps=bpy.context.evaluated_depsgraph_get()'):].replace('bekasi-meshes.json','commute-meshes.json'))
