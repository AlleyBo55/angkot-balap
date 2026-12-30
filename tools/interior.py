"""Original Bekasi angkot interior. Units are metres in the common van frame.
Run Blender --background --factory-startup --python tools/interior.py.
The cabin is a single indexed colour mesh shared by the family of vans.
"""
from pathlib import Path
import math
from math import cos,sin,pi,tau
from mathutils import Matrix
# Reuse the traffic kit's mesh, material and compact binary format.
source=Path(__file__).with_name('traffic.py').read_text()
exec(source[source.index('import bpy'):source.index('# One shared short-wheelbase')])
bpy.context.scene.unit_settings.system='METRIC'
group('Cabin')
shadow='202126'
floor='54565a'
mat='353439'
plastic='5e5b54'
silk='d5c6ab'
trim='8b8172'
putty='968775'
piping='af9475'
vinyl='423338'
bolster='754437'
seat='65473e'
main='2e353c'
face='4d545a'
edge='a4977a'
silver='aeb8b8'
chrome='d6d9cf'
shirt='953b34'
shirtHem='602a29'
skin='996049'
cheek='ae7356'
hair='211c1b'
pants='213244'

def pad(name,x,y,z,w,h,d,c,r=.012):
    # Single chamfer for the small mouldings and double for thick cushions.
    obj=box(name,x,y,z,w,h,d,c,r)
    if r and r<.014:obj.modifiers[0].segments=1
    return obj

def rings(name,rows,c,n=8):
    v=[];f=[]
    for j,(x,y,z,w,d) in enumerate(rows):
        for i in range(n):
            a=tau*i/n
            v.append((x+w*cos(a),y,z+d*sin(a)))
            if j:
                k=j*n+i;l=j*n+(i+1)%n
                f.append((k-n,l-n,l,k))
    f.extend([tuple(range(n)),tuple(range(len(v)-n,len(v)))])
    return make(name,v,f,c,0,True)

def soft(name,x,y,z,w,h,d,c,n=8):
    rings(name,[(x,y+k*h,z,w*r,d*r) for k,r in
        ((-1,.39),(-.47,.91),(.23,1),(.79,.71),(1,.25))],c,n)

def contour(name,sections,c):
    # Closed cross sections, with shared vertices for continuous normals.
    n=len(sections[0])
    faces=[]
    for i in range(len(sections)-1):
        for j in range(n):
            k=i*n+j;l=i*n+(j+1)%n
            faces.append((k,l,l+n,k+n))
    end=(len(sections)-1)*n
    faces.extend([tuple(range(n)),tuple(range(end,end+n))])
    return make('GEO-'+name,[p for ring in sections for p in ring],faces,c,0,True)

def hands(t,s,wrist):
    # Palm and finger sections follow the radial, tangential and axial
    # directions of the tilted steering hoop. Knuckles face the windshield.
    radial=across*cos(t)+up*sin(t)
    tangent=(-across*sin(t)+up*cos(t))*s
    normal=across.cross(up)
    grip=rim(t)
    def oval(p,w,h):
        return [p+tangent*(w*cos(tau*j/10))+radial*(h*sin(tau*j/10)) for j in range(10)]
    contour('Palm',[oval(wrist,.03,.025),
         oval(grip+normal*.046+radial*.018,.04,.024),
         oval(grip+normal*.026+radial*.022,.043,.023),
         oval(grip+normal*.01+radial*.028,.036,.014)],cheek)
    for k in range(4):
        base=grip+tangent*((k-1.5)*.019)
        rows=[]
        for a,r,h in [(.021,.029,.011),(.003,.032,.011),(-.016,.025,.01),
                      (-.027,.008,.009),(-.024,-.007,.006)]:
            p=base+normal*a+radial*r
            out=(normal*a+radial*r).normalized()
            rows.append([p+tangent*(h*cos(tau*j/6))+out*(h*sin(tau*j/6)) for j in range(6)])
        contour('Curled finger',rows,cheek)
    tube('GEO-Thumb joint',grip+normal*.032+tangent*.022,grip+normal*.017-radial*.017+tangent*.037,.014,cheek,8)
    tube('GEO-Thumb tip',grip+normal*.018-radial*.018+tangent*.036,grip-radial*.023+tangent*.045,.011,skin,8)

def limb(name,a,b,ra,rb,c,n=7):
    a,b=Vector(a),Vector(b)
    axis=(b-a).normalized();u=axis.orthogonal().normalized();v=axis.cross(u)
    rings=[(a-.02*axis,.74*ra),(a+.032*axis,ra),(b-.031*axis,rb),(b+.018*axis,.6*rb)]
    verts=[p+r*(u*cos(tau*i/n)+v*sin(tau*i/n)) for p,r in rings for i in range(n)]
    faces=[]
    for row in range(3):
        for i in range(n):
            j=row*n+i;k=row*n+(i+1)%n
            faces.append((j,k,k+n,j+n))
    make(name,verts,faces+[tuple(range(n)),tuple(range(3*n,4*n))],c,0,True)

def loop(name,centre,u,v,r,width,c,n=16,k=5):
    u=Vector(u).normalized();v=Vector(v).normalized();z=u.cross(v)
    verts=[];faces=[]
    for i in range(n):
        a=tau*i/n
        radial=u*cos(a)+v*sin(a)
        for j in range(k):
            angle=tau*j/k
            verts.append(Vector(centre)+radial*(r+width*cos(angle))+z*width*sin(angle))
            a0=i*k+j;a1=i*k+(j+1)%k
            faces.append((a0,a1,(a1+k)%(n*k),(a0+k)%(n*k)))
    make(name,verts,faces,c,0,True)

# Punched steel floor, inset slats and stepped aluminium threshold. Side
# trim ends at the two edges of the open sliding entrance.
box('Floor pan',0,.345,.135,1.742,.04,3.45,floor)
box('Vinyl aisle mat',0,.368,.698,.827,.007,2.189,mat)
for i in range(15):
    box('Raised rib',(i-7)*.053,.375,.698,.014,.008,2.188,'49494b')
for x in [-.396,.396]:
    box('Aisle runner',x,.378,.698,.031,.015,2.188,silver)
    for z in [-.33,.303,.976,1.667]:box('Runner fixings',x,.388,z,.014,.005,.017,shadow)
box('Step recess',-.81,.35,-.012,.192,.068,.918,shadow)
box('Scuff plate',-.724,.379,-.01,.366,.013,.87,silver)
for j in range(5):box('Non-slip rib',-.835+j*.062,.389,-.012,.022,.013,.857,steel)
box('Sill lip',-.902,.368,-.01,.024,.055,.916,chrome)
for z in [-.474,.456]:
    tube('Door seal',(-.888,.378,z),(-.886,1.19,z),.018,shadow,7)
    tube('Window return',(-.886,1.19,z),(-.768,1.803,z),.022,trim,7)
for x,a,b in [(.856,-.443,1.803),(-.856,.496,1.803)]:
    # Stop the light trim above the tubs on the shared cabin so it
    # cannot show between the tyre and the lip of the wheel arch.
    box('Load space trim',x,.999,(a+b)*.5,.043,.414,b-a,plastic)
    box('Window sill',x,1.207,(a+b)*.5,.074,.042,b-a,putty)
box('Hatch panel',0,.793,1.828,1.637,.833,.054,plastic)
box('Hatch pull surround',0,.992,1.796,.288,.128,.044,shadow)
box('Hatch latch',0,1.015,1.765,.195,.036,.036,steel)
box('Rear window sill',0,1.177,1.801,1.62,.05,.052,trim)
for s in (-1,1):
    box('Front door liner',s*.848,.99,-1.016,.061,.393,1.027,trim)
    pad('Vinyl inset',s*.81,.949,-1.003,.031,.304,.905,main)
    pad('Armrest',s*.764,.924,-.972,.102,.067,.489,plastic)
    box('Latch recess',s*.787,1.048,-1.157,.019,.085,.17,shadow)
    box('Latch',s*.769,1.051,-1.163,.031,.021,.117,silver)
    box('Window channel',s*.847,1.191,-1.018,.059,.039,1.04,shadow)
    tube('Window winder',(s*.782,.813,-1.24),(s*.765,.758,-1.19),.012,steel,6)
    tube('Winder grip',(s*.77,.763,-1.191),(s*.741,.763,-1.191),.018,shadow,7)

# Vinyl benches are upholstered above the rear wheel boxes. The right side
# extends behind the driver and the shorter left row clears the entrance.
for s,a,b,count in [(1,-.344,1.769,5),(-1,.516,1.769,3)]:
    mid=(a+b)/2;length=b-a
    x=s*.628
    box('Seat plinth',x,.535,mid,.398,.318,length,shadow)
    box('Blue black base',s*.416,.541,mid,.03,.261,length-.041,main)
    box('Kick rail',s*.397,.436,mid,.017,.028,length-.044,steel)
    pad('Cushion',x,.724,mid,.473,.131,length,vinyl,.048)
    pad('Seat face',s*.59,.779,mid,.35,.062,length-.049,seat,.027)
    pad('Rolled front edge',s*.422,.751,mid,.083,.092,length-.027,bolster,.033)
    box('Cushion welt',s*.379,.757,mid,.008,.009,length-.077,piping)
    # A slanted padded back with contrasting rolled upper section.
    pad('Back pad',s*.786,.972,mid,.118,.418,length,vinyl,.049)
    pad('Bolster',s*.758,1.146,mid,.112,.106,length-.02,bolster,.043)
    box('Backrest welt',s*.697,1.129,mid,.009,.009,length-.079,piping)
    for i in range(count):
        z=a+length*(i+.5)/count
        tube('Tuft',(s*.731,.974,z),(s*.712,.974,z),.019,bolster,8)
        tube('Button',(s*.714,.974,z),(s*.706,.974,z),.01,piping,7)
        if i:
            seam=z-length/count*.5
            box('Seat seam',s*.593,.811,seam,.325,.006,.007,vinyl)
            box('Back seam',s*.727,.962,seam,.006,.262,.009,seat)
            box('Plinth rib',s*.397,.556,seam,.013,.197,.016,steel)
    for z in (a+.04,b-.04):
        tube('Chrome end cap',(s*.417,.666,z),(s*.417,.476,z),.019,silver,6)
    # High grab rail with stamped brackets and suspended pull rings.
    tube('Grab rail',(s*.503,1.783,a),(s*.503,1.783,b),.017,chrome)
    for z in (a+.048,b-.115):
        tube('Ceiling stay',(s*.503,1.782,z),(s*.503,1.879,z),.013,steel,6)
        box('Rail mounting',s*.503,1.877,z,.081,.018,.071,putty)
    for j in range(2 if s<0 else 3):
        z=a+.193+j*.565
        box('Hanging belt',s*.503,1.736,z,.014,.108,.036,edge)
        loop('Pull ring',(s*.503,1.627,z),(0,0,1),(0,1,0),.055,.011,silk,12,5)
tube('Rear entrance pole',(-.67,.398,.489),(-.67,1.831,.489),.023,chrome,10)
for y in (.399,1.813):tube('Socket',(-.67,y-.017,.489),(-.67,y+.017,.489),.034,steel,8)
tube('Hand grip',(-.669,.879,.489),(-.669,1.229,.489),.027,'464747',8)
# Ceiling slats sit just behind the upper glazing line.
box('Roof lining',0,1.899,.313,1.254,.022,2.666,'a39783')
for z in (-.671,-.249,.271,.839,1.366):
    box('Padded header',0,1.878,z,1.296,.029,.043,trim)
pad('Dome light',0,1.867,.097,.186,.035,.119,white)

# Independent front seats, worn bolsters, contrasting stitch lines and
# tubular head-rest stalks. An interior rail separates driver and riders.
for s in (-1,1):
    x=.448*s
    box('Engine pedestal',x,.532,-.899,.558,.303,.613,plastic)
    for i in range(4):
        box('Ventilation slot',x,.462+i*.038,-.59,.362,.018,.01,shadow)
    for t in (-1,1):
        box('Seat glide',x+t*.19,.692,-.915,.039,.047,.622,steel)
        tube('Headrest pin',(x+t*.112,1.24,-.576),(x+t*.112,1.389,-.576),.014,silver)
        tube('Belt stalk',(x+t*.29,.639,-.747),(x+t*.276,.831,-.714),.023,black,6)
        box('Seatbelt buckle',x+t*.276,.834,-.714,.042,.018,.053,'b32922')
    pad('Cushion',x,.763,-.919,.573,.124,.553,main,.043)
    pad('Velour',x,.811,-.957,.389,.052,.399,face,.021)
    loft('Reclined backrest',[(.759,.271,-.751,-.604),(.988,.287,-.718,-.566),
      (1.248,.248,-.663,-.514),(1.283,.219,-.642,-.519)],main,.014).data.transform(
      Matrix.Translation((x,0,0)))
    pad('Headrest',x,1.407,-.577,.357,.191,.149,main,.052)
    box('Headrest piping',x,1.423,-.499,.281,.007,.007,trim)
    for t in (-1,1):
        u=x+t*.199
        tube('Stitched piping',(u,.856,-.763),(u,1.238,-.669),.005,edge,5)
        tube('Back piping',(u,.844,-.588),(u,1.228,-.511),.005,trim,5)
    for j in range(5):
        y=.911+j*.065
        box('Horizontal pleat',x,y,-.74+j*.014,.327,.043,.023,face)
    box('Seatback pocket',x,.952,-.539,.357,.163,.061,face)
    box('Pocket trim',x,1.033,-.5,.357,.015,.021,edge)
for x in (-.716,.717):
    tube('Partition support',(x,.374,-.413),(x,1.225,-.413),.018,steel)
tube('Grab bar',(-.717,1.225,-.414),(.717,1.225,-.414),.021,chrome,9)
tube('Rubber wrap',(-.21,1.225,-.414),(.21,1.225,-.414),.025,rubber)
# Angled moulded dashboard: glovebox on the left, instruments on the right.
loft('Dashboard',[(.849,.75,-1.557,-1.448),(.941,.797,-1.586,-1.363),
                  (1.132,.794,-1.59,-1.353),(1.183,.751,-1.577,-1.39)],main,.023)
pad('Glovebox',-.433,.991,-1.36,.503,.161,.044,plastic)
box('Catch',-.438,1.033,-1.334,.119,.024,.013,black)
pad('Hooded instrument cluster',.45,1.183,-1.446,.474,.137,.178,shadow,.043)
for x in (-.69,-.081,.074,.695):
    box('Air vent',x,1.116,-1.356,.142,.07,.026,shadow)
    for k in range(3):box('Louvre',x,1.099+.018*k,-1.34,.122,.006,.006,steel)
for x,r in [(.303,.045),(.45,.062),(.591,.045)]:
    y=1.176
    tube('Instrument bezel',(x,y,-1.369),(x,y,-1.337),r,silver,12)
    tube('Speed dial',(x,y,-1.338),(x,y,-1.332),r*.917,black,12)
    tube('Pointer',(x,y,-1.327),(x+r*.49,y+r*.602,-1.327),.004,red,5)
box('Radio',0,1.012,-1.334,.246,.082,.025,black)
box('Tuner',0,1.023,-1.319,.147,.027,.009,'6bafa5')
for x in (-.093,.093):
    tube('Volume',(x,1.012,-1.329),(x,1.012,-1.305),.017,steel,8)
for x in (-.073,0,.073):
    tube('Ventilation dial',(x,.933,-1.363),(x,.933,-1.327),.028,rubber,8)
box('Centre tunnel',0,.477,-.958,.243,.222,.777,plastic)
rings('Shift boot',[(0,.578,-1.037,.081,.092),(0,.619,-1.037,.071,.081),
                     (0,.624,-1.037,.054,.066),(0,.682,-1.037,.03,.032)],black)
tube('Lever',(0,.662,-1.037),(.023,.914,-.981),.012,steel)
soft('Gear knob',.023,.919,-.981,.039,.045,.038,black)
tube('Handbrake',(.013,.606,-.708),(.013,.711,-.901),.018,rubber)
# Slightly inclined steering column. The driver's wrists meet the rim
# exactly at the two grip coordinates computed from the same curve.
cx=.45
hub=Vector((cx,1.144,-1.262))
across=Vector((1,0,0));up=Vector((0,.78,-.626)).normalized()
def rim(t):return hub+.187*(across*cos(t)+up*sin(t))
tube('Column',(cx,.984,-1.457),hub,.049,shadow,9)
loop('Steering wheel',hub,across,up,.187,.018,black,24,7)
for t in (.01,pi-.01,pi*1.5):
    tube('Spoke',hub,rim(t),.019,main,6)
pad('Horn',cx,1.147,-1.244,.158,.087,.063,rubber,.021)
box('Horn badge',cx,1.147,-1.213,.041,.022,.01,steel)
# Driver viewed from across the cab. Toes follow the two pedals,
# elbows are bent below shoulder height and the gaze follows the road.
rings('Polo shirt',[(cx,.809,-.852,.181,.12),(cx,.868,-.83,.196,.124),
    (cx,1.071,-.832,.186,.133),(cx,1.211,-.834,.186,.126),
    (cx,1.305,-.842,.213,.106),(cx,1.355,-.846,.145,.067),
    (cx,1.368,-.839,.092,.061)],shirt,18)
rings('Collar',[(cx,1.318,-.856,.111,.09),(cx,1.373,-.858,.098,.078)],shirtHem,16)
box('Placket',cx,1.259,-.97,.026,.122,.022,shirtHem)
for j in range(2):
    box('Button',cx,1.247+.04*j,-.985,.009,.01,.004,silk)
for s in (-1,1):
    x=cx+s*.113
    make('GEO-Folded collar',[(cx+s*w,y,z) for w,y,z in
      [(.094,1.37,-.87),(.118,1.326,-.921),(.047,1.287,-.962),(.01,1.332,-.96),(.054,1.37,-.929)]],
      [(0,1,4),(1,2,3,4)],'89322f')
    limb('Thigh',(x,.881,-.868),(x+s*.021,.881,-1.232),.108,.084,pants,8)
    limb('Shin',(x+s*.021,.881,-1.232),(x,.491,-1.331),.083,.05,pants,8)
    soft('Shoe',x,.439,-1.39,.069,.063,.142,hair)
    box('Sole',x,.393,-1.391,.118,.021,.238,mat)
    box('Pedal',x,.446,-1.511,.073,.105,.022,rubber)
    shoulder=Vector((cx+s*.179,1.294,-.843))
    elbow=Vector((cx+s*.247,1.094,-.996))
    cuff=shoulder.lerp(elbow,.57)
    t=.454 if s>0 else pi-.382
    grip=rim(t)
    wrist=grip+Vector((s*.029,-.009,.058))
    limb('Upper arm',cuff,elbow,.062,.051,skin,10)
    limb('Sleeve',shoulder,cuff,.084,.072,shirt,12)
    tube('Sleeve seam',cuff,cuff.lerp(elbow,.095),.073,shirtHem,12)
    limb('Forearm',elbow,wrist,.054,.031,cheek,12)
    if s<0:tube('Watch strap',wrist,wrist.lerp(elbow,.082),.039,black,12)
    hands(t,s,wrist)

rings('GEO-Neck',[(cx,1.332,-.858,.082,.071),(cx,1.392,-.867,.068,.068),
      (cx,1.49,-.878,.061,.064)],skin,16)
# Millimetres relative to ear height. Front samples are denser around
# the nasal bridge. Recess both orbits and ease the jaw into the chin.
def head(x,y,z):return (cx+x*.001,1.515+y*.001,-.891+z*.001)
# Smooth exposed crown and heavier adult jaw. Sample the same cheek
# surface for the eyes, moustache and creases to keep the skin unbroken.
angles=[0,4,8,13,18,23,28,34,40,47,55,66,79,91,107,126,145,163,180]
angles=[math.radians(a) for a in angles+[-a for a in angles[-2:0:-1]]]
sections=[
    (-111,15,84,-58,0,0),(-106,37,98,-33,0,0),(-97,53,102,2,0,0),
    (-84,67,99,32,0,0),(-74,72,100,56,0,0),(-68,74,104,62,0,0),
    (-62,76,103,72,0,0),(-57,77,101,78,0,0),(-48,81,100,86,6,0),
    (-44,82,100,87,17,0),(-39,83,100,88,26,0),(-33,84,100,92,25,0),
    (-23,86,102,94,16,1),(-12,87,102,99,10,3),(-4,87,99,100,9,5),
    (5,86,100,101,7,8),(13,85,101,102,4,4),(22,85,104,103,1,0),
    (33,84,103,105,0,0),(54,84,100,101,0,0),(70,81,94,98,0,0),
    (84,76,86,92,0,0),(96,68,76,83,0,0),(107,56,62,69,0,0),
    (115,42,45,55,0,0),(120,27,28,39,0,0),(123,13,10,24,0,0),(124,4,-3,13,0,0)]
def skin_z(a,w,front,back,nose,socket):
    z=(back-front)/2-(front+back)*cos(a)/2
    if cos(a)>0:
        z-=nose*math.exp(-(a/.155)**2)
        z+=socket*math.exp(-((abs(a)-.38)/.21)**2)
        z-=8*sin(2*a)**2*min(1,w/75)
    return z
def on_face(x,y,relief=0):
    for q,r in zip(sections,sections[1:]):
        if q[0]<=y<=r[0]:
            f=(y-q[0])/(r[0]-q[0])
            _,w,*vals=[a+(b-a)*f for a,b in zip(q,r)]
            return head(x,y,skin_z(math.asin(x/w),w,*vals)-relief)
def ridge(name,points,colour):
    # Tapered sculpted contour on the skin in millimetres.
    rows=[]
    for x,y,r,depth in points:
        rows.append([on_face(x,y+r*cos(j*tau/6),depth+r*sin(j*tau/6)) for j in range(6)])
    contour(name,rows,colour)
contour('Driver bald head',[[head(w*sin(a),h,skin_z(a,w,*v)) for a in angles]
       for h,w,*v in sections],cheek)
for s in (-1,1):
    soft('Auricle',*head(s*86,-6,4),.013,.034,.021,skin,11)
    soft('Ear fold',*head(s*96,-6,2),.005,.021,.011,'824433',9)
    soft('Lobe',*head(s*88,-32,-1),.009,.011,.011,cheek,8)
    soft('Nostril wing',*head(s*12,-40,-106),.009,.007,.01,skin,9)
    soft('Nostril',*head(s*10,-45,-112),.004,.0025,.004,'582f25',8)
    # The lids occlude the iris, keeping the driver's gaze forward.
    soft('Eye socket',*on_face(s*32,4,2),.016,.006,.005,'734130',10)
    soft('Sclera',*on_face(s*32,4,4),.013,.004,.004,'cfb8a0',10)
    soft('Brown iris',*on_face(s*31,4,8),.005,.004,.002,'261d1a',9)
    soft('Catchlight',*on_face(s*31+1,5,10),.0012,.0012,.001,'f0dfb9',6)
    ridge('Upper lid',[(s*x,y,r,dep) for x,y,r,dep in [(18,4,1,5),(25,8,2,7),(33,9,2,7),(41,8,2,8),(48,4,1,6)]],'4b2b20')
    ridge('Under eye crease',[(s*x,y,r,4) for x,y,r in [(19,-3,.6),(29,-7,1),(38,-7,1),(50,-2,.5)]],'925941')
    ridge('Brows',[(s*x,y,r,3) for x,y,r in [(13,16,2),(21,18,4),(31,21,4),(43,21,3),(56,16,1)]],'372821')
    ridge('Smile line',[(s*x,y,r,2) for x,y,r in [(20,-40,.6),(26,-49,1.2),(33,-63,1.1),(35,-73,.6)]],'92513b')
    ridge('Moustache',[(s*x,y,r,3) for x,y,r in [(1,-55,2),(9,-54,4),(16,-56,5),(22,-60,4),(27,-66,2),(28,-69,1)]],'453530')
    ridge('Silver whisker',[(s*x,y,r,7) for x,y,r in [(17,-55,.5),(21,-60,.8),(25,-64,.5)]],'826859')
    ridge('Upper lip',[(s*x,y,r,3) for x,y,r in [(0,-65,2),(7,-64,3),(17,-66,2),(23,-67,1)]],'804134')
    ridge('Lip shadow',[(s*x,y,r,5) for x,y,r in [(0,-68,1),(10,-68,1),(23,-67,1)]],'552e26')
ridge('Lower lip',[(-18,-70,1,3),(-10,-71,3,3),(0,-72,3,2),(10,-71,3,3),(18,-70,1,3)],'a35b49')
for y in (43,52):
    ridge('Forehead crease',[(x,y+1.5*cos(x*.14),.6 if abs(x)>29 else .95,2) for x in range(-40,41,8)],'9e664b')
for s in (-1,1):
    # A loose fabric sleeve seam and a stitched chest pocket.
    tube('Shoulder seam',(cx+s*.093,1.36,-.862),(cx+s*.181,1.32,-.906),.004,shirtHem,6)
pad('Shirt pocket',cx-.096,1.208,-.946,.094,.098,.014,'8e342d',.005)
tube('Pocket welt',(cx-.144,1.247,-.953),(cx-.05,1.247,-.953),.004,'b9614a',6)
# Small taxi rear view mirror and hanging charm.
tube('Mirror stem',(0,1.848,-1.21),(0,1.737,-1.238),.012,shadow,6)
pad('Rear view mirror',0,1.733,-1.245,.26,.083,.037,shadow)
box('Glass',0,1.733,-1.225,.226,.067,.009,'607378')
tube('Charm cord',(-.067,1.718,-1.248),(-.069,1.565,-1.248),.003,shadow,5)
soft('Charm',-.069,1.554,-1.248,.02,.029,.014,'d89b4e',6)
# Blender file retains all objects. The runtime mesh is one draw.
export=source[source.index("bpy.ops.object.select_all(action='DESELECT')"):]
exec(export.replace('Traffic.blend','Cabin.blend').replace('traffic-meshes.json','interior-meshes.json'))
