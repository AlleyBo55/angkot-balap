"""Street-facing studies of additional hospitals and retail sites in Bekasi.
Blender --background --factory-startup --python tools/landmark_sites.py
Approximate massing and finishes from exterior references noted by each site.
All coordinates in metres, kerb at x=0, front faces +X. One body per site.
"""
from pathlib import Path
kit=Path(__file__).with_name('civic.py').read_text()
exec(kit[:kit.index("begin('GrandMall'")])
from math import sin,cos,pi
white='f0f1e9'
teal='007c86'
dark='273540'

def surface(name,points,col):
    return obj(name,points,[tuple(range(len(points)))],col)

def fascia(x,y,z,w,h):
    box('Enamel tray',x-.098,y+h/2,z,.19,h+.16,w+.18,dark)
    front('title',x+.024,y,z,w,h)

def court(name,origin,width):
    begin(name,origin)
    box('Approach',-8,.073,0,16,.146,width,'93908a')
    box('Pavers',-12,.19,0,8,.16,width,'d6cdbc')
    for s in (-1,1):garden(-1.5,s*width*.379,width*.18)

def wings(x,z,width,base,height,n,tag='office'):
    for s in (-1,1):
        for i in range(n):
            y=base+i*height
            side(tag,x,y,s*z,width,height-.6)
            box('Ribbon sill',x,y-.05,s*z,width+.3,.18,.55,cream)

def arcade(x,y,z,width,n,h):
    for i in range(n):
        t=z+(i-(n-1)*.5)*width/n
        front('shop'+str(i%3),x,y,t,width/n-.09,h)
        box('Shopfront pier',x+.12,y+h/2,t+width/n*.5,.29,h,.23,steel)

def dropoff(x,z,w,y,rise,col,bays=10):
    def point(i,d):
        t=i/bays-.5
        return (x+d,y+rise*(1-4*t*t),z+t*w)
    for i in range(bays):
        for v in (0,-.19):
            points=[(a,b+v,c) for a,b,c in (point(i,0),point(i+1,0),point(i+1,-8),point(i,-8))]
            surface('Barrel vault',points,col if v==0 else '88928e')
        p,q=point(i,0),point(i+1,0)
        surface('Curved soffit', [p,q,(q[0],q[1]-.19,q[2]),(p[0],p[1]-.19,p[2])],white)
        if i%2==0:tube('Roof seam',p,point(i,-8),.055,steel,5)
    for s in (-1,1):tube('Round column',(x-.6,.12,z+s*w*.44),(x-.6,y+.15*rise,z+s*w*.44),.2,bright)

def ward(x,y,z,w,n,h=3.55):
    for j in range(n):
        a=y+j*h
        front('office',x,a,z,w,h*.61)
        box('Sun shelf',x+.19,a-.1,z,.75,.21,w+.43,white)

def er(x,z):
    box('Monument',x,2.31,z,.76,4.62,2.39,steel)
    front('directory',x+.41,.17,z,2.26,4.37)
    for s in (-1,1):side('directory',x,.34,z+s*1.23,.68,3.73)

# Five-storey pink and ivory west Bekasi hospital with a recessed annex.
# https://news.detik.com/berita/d-4942863/viral-pasien-ditolak-tes-virus-corona-ini-penjelasan-mitra-keluarga-bekasi
court('MitraBekasi',0,61)
box('Clinical rooms',-23,9.84,-4,22,19.68,49,'f4e8e3')
box('Ward extension',-37,11.83,10,18,23.66,40,'eecbc5')
box('Lift spine',-13.2,11.7,17.1,9.9,23.4,9.3,'bd5046')
box('Glazed stair',-22,10.86,23.9,12,21.72,7.8,'418780')
for s in (-1,1):
    z=-28.56 if s<0 else 30.07
    x=-23 if s<0 else -37
    for i in range(5 if s<0 else 6):
        side('office',x,.63+3.78*i,z,16,2.31)
        box('Recess shadow',x,3.1+3.78*i,z,18,.39,.82,'c87468')
    side('title',x,15.33,z+s*.56,17.3,2.49)
for j in range(4):
    y=4.72+j*3.76
    box('Rose apron',-11.95,y-.43,-7.88,.51,.87,40.69,'cb776c')
    for i in range(11):
        z=-26+i*3.61
        front('ward',-11.89,y,z,3.22,2.34)
        box('Deep jamb',-11.58,y+1.33,z-1.72,.87,3.47,.22,cream)
        if i%3==0:box('Compressor',-11.41,y-.21,z,.76,.69,1.23,'c2c4c2')
for i in range(5):front('lobby',-11.94,.3,-24+8*i,7.84,3.48)
front('atrium',-8.18,1,17,6.41,18)
box('Ambulance entrance',-8.45,4.02,-5,9,.64,37,white)
for z in [-22,-11,1,12]:tube('Portico post',(-4.7,.19,z),(-4.7,4,z),.24,'bd5046')
front('emergency',-3.88,3.36,-14,10,1.26)
fascia(-7.9,19.84,12,20,2.61)
plant(-25,19.7,-16);er(-2,-13)

# https://www.emc.id/id/hospitals/pekayon
court('EMCPekayon',78,46)
box('Low diagnostic wing',-28,5.68,0,32,11.36,44,'eaf4f0')
box('Setback inpatient wing',-29,19.7,1,23,17.83,37,'f0f1ef')
box('Teal lift spine',-19,15.13,-11.7,11.6,30.26,7.88,'008792')
box('Feature window',-12.7,14.4,-11.75,1.3,27.3,3.68,'245065')
ward(-17.44,12.1,5.72,23.9,5,3.25)
ward(-11.9,5,5.2,29.9,2,3.28)
for i in range(6):box('Terracotta fin',-17.22,20.25,-6.5+i*.65,.84,17.48,.24,'be9057')
for i in range(5):front('lobby',-11.92,.31,-17+8.4*i,8.28,4.32)
wings(-27.8,22.07,28,.81,3.58,3)
for s in (-1,1):
    z=-17.57 if s<0 else 19.57
    for i in range(5):side('office',-29,12.13+i*3.23,z,20.8,2.08)
    side('title',-28.86,25.4,z+s*.06,18.36,2.76)
dropoff(-3.09,3.48,22.83,4.21,.61,'b8e0e3')
fascia(-12.86,25.29,1,22,3.05)
front('emergency',-11.79,3.22,-15,9.9,1.25)
er(-2,11.36);plant(-30,28.65,6)

# https://hellosehat.com/care/rumah-sakit/rs-juwita-901/
court('Juwita',144,38)
box('Sandstone wing',-19,6.18,0,19,12.36,36,'ddc7a2')
box('Stepped parapet',-17,12.32,-2,17.86,.68,30,'f2e6cd')
for i in range(7):
    z=-15+i*5
    for j in range(3):
        y=.65+3.92*j
        front('lobby' if not j else 'ward',-9.42,y,z,4.32,2.91)
    box('Vertical reveal',-9.18,6,z-2.35,.84,12,.34,white)
for y in (4.1,8.08,12.12):box('Rendered sill',-9.36,y,0,1.43,.43,36,white)
wings(-19,18.08,16,.56,3.92,3,'ward')
box('Drop-off',-6.4,3.77,-2,7,.47,16,'537069')
for z in [-9,5]:box('Portico pier',-3.51,1.91,z,.61,3.82,.56,'c1a16e')
fascia(-2.85,3.53,-2,16.1,1.63)
front('admit',-2.87,2.91,-2,15.64,.57)
for s in (-1,1):side('title',-19,9.01,18.34*s,16.2,2.01)
er(-2,8.6);plant(-22,12.66,6)

# https://hellosehat.com/care/rumah-sakit/hermina-galaxy-2341/
court('HerminaGalaxy',203,44)
box('Mint nursery',-22,6.21,0,21,12.42,40,'d1e5b2')
box('Ochre stairwell',-11.81,7.02,0,5.67,14.04,5.74,'e2cd70')
for s in (-1,1):
    for j in range(3):
        y=.53+3.88*j
        for k in range(4):front('ward',-11.43,y,s*(5.65+k*3.88),3.33,2.65)
        box('Balcony',-10.47,y-.11,11.35*s,2.26,.26,16.9,'80bcb0')
        if j:
            box('Balcony glass',-9.47,y+.41,11.35*s,.08,.94,16.63,'60988d')
            box('Top rail',-9.46,y+.9,11.35*s,.11,.09,16.68,white)
    side('title',-22,10.11,s*20.45,16.05,1.86)
wings(-22,20.03,17,.61,3.88,3)
plant(-22,12.44,9)
front('atrium',-8.91,.39,0,2.93,10.9)
dropoff(-2.91,0,14.7,3.53,1.72,'6aa097')
fascia(-8.74,11.54,0,16.5,2.18)
er(-2,9)
tube('Flagpole',(-5,.21,-9),(-5,10.3,-9),.07,bright)
for y,c in [(10,'c72a2b'),(9.39,white)]:box('Merah Putih',-5,y,-8,.054,.61,2,c)

# Landmark sawtooth skin and folding triangular roof with raking struts.
# https://senengdolan.com/wisata/revo-town-bekasi/
court('RevoTown',290,98)
box('Retail podium',-33,10.4,0,36,20.8,97,'7a6d64')
arcade(-14.91,.32,0,96,14,5.06)
palette=['fbbe55','a44433','dd772d','6d5f54','bbb3ab','d75129','9b9183','eda552']
for i in range(40):
    z=-48+i*2.4
    h=20.5+.58*(i%3)
    x=-14-(i%2)*.47
    surface('Folded perforated screen',[(x,5.6,z),(x+.57,5.6,z+2.35),(x+.57,h,z+2.35),(x,h,z)],palette[(i*5+i//4)%8])
    surface('Fin return',[(x+.57,5.6,z+2.35),(-15,5.6,z+2.4),(-15,h,z+2.4),(x+.57,h,z+2.35)],steel)
box('Recessed lobby',-13,8.1,0,5,16.2,27,'384854')
front('atrium',-10.45,.28,0,26.5,15.48)
for i in range(-5,6):box('Spider glass joint',-10.37,7.87,i*2.52,.18,15.74,.1,bright)
for s in [-1,1]:
    a=(-15,10.51,s*24.12);b=(-2.8,5.72,s*17);c=(-1.4,11.24,0);d=(-15,13.54,0)
    surface('Folded triangular roof',[a,b,c],'b8b1a1')
    surface('Folded triangular roof',[a,c,d],'e0dbd0')
    for u,v in [(a,b),(b,c),(c,d),(a,c)]:
        tube('Steel eaves',u,v,.22,white)
    for tip in [b,c,(-11,10.25,s*13.3)]:tube('Diagonal truss leg',(-5.3,.16,s*12.2),tip,.29,bright)
    side('title',-31,15.95,48.77*s,23.5,3.53)
    side('event',-22,4.52,48.77*s,9.52,10.65)
    side('stores',-38,5.22,48.77*s,21,3.7)
    for j in range(13):
        box('Return fins',-16.4-2.69*j,12.72,48.59*s,.58,15.95,.19,palette[j%8])
    front('event',-13.22,6.08,33.6*s,8.38,11.6)
    box('Ribbon shade',-12,5.32,34*s,6,.27,28,dark)
fascia(-10.34,15.56,0,23.75,3.85)
plant(-33,20.83,-24)

# Grand Kamala Lagoon. Twin residential towers remain separate so the
# existing offsets, names and skyline can be retained across approaches.
# https://vakansi.co/lagoon-avenue-bekasi-destinasi-belanja-baru-di-bekasi/
# https://rm.id/baca-berita/ekonomi-bisnis/78485/tebar-promo-pp-properti-genjot-penjualan-lagoon-series
court('LagoonPodium',402,101)
box('Tower transfer floor',-37,13.82,0,34,27.64,95,'5e8e8b')
for j in range(4):
    y=.38+5.47*j
    x=-10-2.48*j
    w=99-2.21*j
    box('Terraced gallery',(x-41)/2,y+2.37,0,41+x,5.15,w,glass)
    box('Cantilevered terrace',x-.3,y+5.01,0,3,.52,w+.4,white)
    box('Planted edge',x-.67,y+5.42,0,1.48,.43,w-.18,'738743')
    for s in [-1,1]:
        side('office',-34,y+.31,s*max(47.61,w*.5+.09),29,4.27)
        front('office',x+.05,y+.33,s*34,22,4.6)
    if j==0:arcade(x+.11,y,0,42,7,4.56)
# Faceted starburst screens wrap the projecting atrium.
for i in range(8):
    a,b=(-1+i/4),(-1+(i+1)/4)
    x1,x2=-4.85-4.25*a*a,-4.85-4.25*b*b
    z1,z2=a*24,b*24
    printface('lobby',(x2,z2),(x1,z1),.3,5.45)
    centre=((x1+x2)/2+.69,13.71,(z1+z2)/2)
    corners=[(x1,5.8,z1),(x2,5.8,z2),(x2,21.6,z2),(x1,21.6,z1)]
    for j in range(4):
        u,v=corners[j-1],corners[j]
        surface('Kinetic cladding',[u,v,centre],['196474','bf9d52','5ca99c','6b5171','d58a56','96bc8f','357784','d5c68b'][(i+j*3)%8])
        tube('Metal reveal',u,centre,.084,bright,5)
    tube('Base rail',corners[0],corners[1],.14,white)
    tube('Roof rail',corners[2],corners[3],.19,cream)
fascia(-4.31,19.83,0,26.41,3.95)
for s in [-1,1]:
    side('title',-35,22.17,s*47.8,29,4.64)
    box('Display support',-27,12.51,48.72*s,8.84,12.67,2.25,dark)
    side('event',-27,6.33,s*49.89,8.6,12.37)
    for i in range(7):
        x=-50+4.47*i
        tube('Pitched screen return',(x,5.66,s*49.41),(x+3.8,21.8,s*47.62),.32,'cfbb84',6)
    box('Reflecting pool',-5.91,.21,34*s,6.13,.18,19,'407d82')
    box('Pool rim',-2.82,.31,34*s,.28,.51,19,white)

# https://letakbekasi.blogspot.com/2016/05/20-mall-dan-pusat-perbelanjaan-di-kota.html
court('NagaPekayon',505,63)
box('Supermarket',-25,6.1,0,30,12.2,61,'dba849')
arcade(-9.91,.34,0,59.76,10,3.69)
for s in (-1,1):
    side('title',-23,6.81,s*30.64,22.36,3.05)
    side('stores',-24,3.52,s*30.62,27.39,2.41)
    for j in range(7):
        z=s*(13+2.61*j)
        box('Painted vertical blade',-9.54,8.14,z,.97,8.26,2.53,['ed9739','ce4832','f7be48','4e859b'][j%4])
    front('stores',-8.88,5.17,s*20,15.55,2.25)
for i in range(12):
    def curve(j,y,depth=0):
        a=(j-6)*pi/26
        return (-6.17-14*(1-cos(a))+depth,y,sin(a)*16)
    for y,h,c in [(4.08,1.03,'b72720'),(5.11,7.83,'f5c336'),(12.94,.71,'bc271c')]:
        surface('Round market entrance',[curve(i,y),curve(i+1,y),curve(i+1,y+h),curve(i,y+h)],c)
    printface('title',curve(i+1,7,.052)[::2],curve(i,7,.052)[::2],7.2,3.55,left=(11-i)/12,right=(12-i)/12)
    surface('Canopy underside',[curve(i,4.08),curve(i+1,4.08),(-10,4.08,curve(i+1,4)[2]),(-10,4.08,curve(i,4)[2])],cream)
dropoff(-2.1,0,19.2,3.86,.66,'b73623')


# https://investasiproperti.id/mengintip-gavenue-di-grand-metropolitan-bekasi/
court('GAVenueCourt',575,38)
for s in (-1,1):
    box('Open-air food court',-16,3.36,s*11.9,16,6.72,12.76,'bd956a')
    arcade(-7.93,.26,s*11.92,12.64,3,4.06)
    side('stores',-16,2.49,s*18.34,14.86,2.81)
    box('Black steel roof',-14,6.87,s*11.88,21.8,.49,13.4,dark)
    side('title',-13,5.49,s*18.62,17.2,2.17)
    for j in range(5):
        x=-4.32-j*4.39
        box('Pergola column',x,3.64,s*5.28,.24,7.27,.21,dark)
        box('Bench',x-.9,.58,s*3.81,2.1,.69,.65,'915e37')
        tube('Planter',(x-.78,5.61,s*4.95),(x-.78,6.55,s*4.95),.43,'526439',6)
        for k in range(4):
            xs=x-k
            y=7.09
            tube('Black steel rafter',(xs,y,s*5.43),(xs,8.38,0),.09,dark,5)
        if not j:continue
        for k in range(8):
            x1=x+k*.545
            surface('Louvred skylight',[(x1,7.07,s*5.4),(x1+.34,7.07,s*5.4),(x1+.34,8.36,0),(x1,8.36,0)],'91b4b9')
    box('Service eave',-5.55,4.77,s*12.12,5.77,.42,12.8,'383435')
    for i in range(4):box('Service post',-3.59,2.46,s*(6.5+i*3.7),.2,4.92,.2,dark)
fascia(-3.01,5.84,0,12.7,1.92)
front('food',-8.71,3.57,0,10.65,1.31)
box('Inner court',-24,2.92,0,.41,5.84,11.81,'6e655b')
front('lobby',-23.63,.43,0,10.6,5.06)

# https://infopromodiskon.com/mall/profile/mega-bekasi-hypermall/
court('MegaHypermall',665,101)
box('Hypermarket',-35,10.6,0,41,21.2,99,'dbd1c0')
box('Sign tower',-18,13.49,-26,13,26.98,27,'c8c0b3')
box('Sign wall',-17,11.68,28,12,23.36,32,'d6c3a9')
for i in range(11):
    box('Raised coping',-13.13,21.52,(i-5)*2.2,1.34,1.81-.18*abs(i-5),1.58,'9a4331')
    box('Spider glass rib',-14.06,13.77,(i-5)*2.2,.27,14.16,.17,bright)
arcade(-10.83,.32,0,98,16,4.69)
box('Arcade support',-13.13,2.6,0,4.52,5.2,98,'494e50')
front('atrium',-14.42,5.06,.2,24.21,15.91)
for z in (-39,-32,-25,-18,-11,-4,4,11,18,25,32,39):
    tube('Portico columns',(-5,.32,z),(-5,6.1,z),.33,white)
    box('Roof tie',-8.89,5.6,z,9.85,.46,.61,'676867')
box('Deep porte cochere',-9.75,6.31,0,12.44,.76,98,'d4d8d2')
box('Red fascia',-3.44,6.32,0,.25,.52,98,'b5212c')
for s in [-1,1]:
    side('title',-35,15.12,s*49.65,32,4.22)
    side('bank',-35,9.92,s*49.64,34,3.7)
    side('stores',-35,5.26,s*49.67,33,3.97)
    front('event',-10.81,7.39,s*36,10,12.84)
    front('stores',-10.84,10.95,s*22,17,4.78)
    front('bank',-10.83,16.69,s*22,17,3.93)
fascia(-11.25,22.12,-25.9,25,3.91)
plant(-35,21.2,11)

# District shophouse style, approximate rather than a surveyed row.
# https://kiosrumah.com/iklan/ruko/ruko-di-grand-galaxy-city/25857
court('RukoGalaxy',754,48)
for i in range(7):
    z=(i-3)*6.7
    h=12.21+(i%3)*.62
    box('Party wall',-14.16,h*.5,z,16.37,h,6.69,['c9ac8a','d7c6a9','cab497'][i%3])
    front('shop'+str(i%3),-5.89,.27,z,6.34,3.74)
    front('office',-5.89,8.55,z,5.46,2.56)
    box('Arcaded balcony',-5.51,4.37,z,2.52,.37,6.69,'b7a182')
    box('Balustrade',-4.26,4.98,z,.24,.92,6.26,'f0dfbf')
    front('lobby',-5.83,4.54,z,5.51,3.57)
    for s in [-1,1]:box('Arch pier',-4.26,5.72,z+s*2.69,.37,2.47,.39,cream)
    for j in range(10):
        def arch(k,r):
            a=k*pi/10
            return (-4.09,6.89+.58*r*sin(a),z+r*cos(a))
        surface('Arcade arch',[arch(j,2.49),arch(j+1,2.49),arch(j+1,2.9),arch(j,2.9)],cream)
    box('Coping',-5.81,h,z,.73,.41,6.69,white)
fascia(-4.19,11.98,0,17.97,2.15)
for s in [-1,1]:side('title',-14.28,8.72,s*23.56,14.76,2.13)

# Re-use the same packing convention as civic.py. Uniform 2 mm precision
# keeps curved wall normals intact. Artwork is batched separately by atlas.
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art'/'LandmarkSites.blend'),compress=True)
sites={'prints':signs}
for coll in bpy.data.collections:
    verts={};idx=[]
    for part in coll.objects:
        if 'print' in part:continue
        geo=part.data
        geo.calc_loop_triangles()
        color=bytes.fromhex(geo.materials[0].name)
        for tri in geo.loop_triangles:
            for loop in tri.loops:
                p=geo.vertices[geo.loops[loop].vertex_index].co
                n=geo.corner_normals[loop].vector
                buf=struct.pack('<3h3b3s',round(p.x*500),round(p.z*500),round(-p.y*500),
                    *[round(v*127) for v in (n.x,n.z,-n.y)],color)
                idx.append(verts.setdefault(buf,len(verts)))
    packed=struct.pack('<H',len(verts))+b''.join(verts)+struct.pack('<%dH'%len(idx),*idx)
    sites[coll.name]=base64.b64encode(packed).decode()
    print(coll.name,len(idx)//3,'triangles',len(packed),'bytes')
(root/'src'/'landmark-sites.json').write_text(json.dumps(sites,separators=(',',':')))
