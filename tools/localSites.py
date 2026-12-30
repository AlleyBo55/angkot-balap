"""Bekasi public architecture. Run Blender -b --factory-startup -P tools/localSites.py.
Study models with approximate dimensions from public exterior references. Origin
on the site's street edge. Signs share the neighbourhood texture at runtime.
"""
from pathlib import Path
from math import pi,sin,cos
kit=Path(__file__).with_name('traffic.py').read_text()
exec(kit[:kit.index('# Compound car glass')])
ivory='eae4d5'
tile='893e2e'
teal='148380'
glass='325b70'
stone='a3a297'
gold='eeb448'
prints={}
def plaque(x,y,z,w,h,side=0):
    if side:
        box('Side lettering tray',x,y,z,w+.15,h+.17,.16,steel)
        a,b=(x-side*w*.5,z+side*.094),(x+side*w*.5,z+side*.094)
    else:
        box('Entrance lettering tray',x,y,z,.16,h+.17,w+.15,steel)
        a,b=(x+.095,z+w*.5),(x+.095,z-w*.5)
    prints.setdefault(collection.name,[]).append([*a,*b,y,h])
def flag(x,z,h=9):
    tube('Flagstaff',(x,0,z),(x,h,z),.064,bright)
    box('Pedestal',x,.4,z,.54,.8,.54,stone)
    for y,c in [(h-.45,'db1927'),(h-1.17,'fffcf1')]:
        band=[]
        for i in range(6):
            for dy in (-.36,.36):band.append((x+.24*sin(i*1.6),y+dy-.037*i,z+i*.46))
        make('Merah Putih',band,[(i,i+1,i+3,i+2) for i in range(0,10,2)],c)
def hip(x,y,z,w,h,d,c):
    def layer(y,w,d):
        return [(x+u*w*.5,y,z+v*d*.5) for u,v in [(-1,-1),(-1,1),(1,1),(1,-1)]]
    v=layer(y,w,d)+layer(y+h,w*.12,max(.41,d-w*.75))
    make('Hipped clay tiles',v,[(0,1,2,3),(7,6,5,4)]+[(i,(i+1)%4,(i+1)%4+4,i+4) for i in range(4)],c)
    box('Ridge cap',x,y+h,z,w*.13,.15,max(.51,d-w*.75),c)
    for i in range(4):tube('Hip ridge',v[i],v[i+4],.113,c,6)
    box('Eaves',x,y-.16,z,w,.33,d,'544037')
def pillars(x,z,n,h):
    for j in range(n):
        pos=(j/(n-1)*2-1)*z
        box('Column',x,h*.5,pos,.56,h,.58,ivory)
        for y in (.61,h-.31):box('Moulded band',x,y,pos,.84,.53,.86,'578b6b')

# https://jabar.idntimes.com/travel/destination/tempat-wisata-religi-di-bekasi-00-pw91v-vp3z5w
group('PuraAgung',0)
brick='ae5031'
lava='48403c'
box('Ground',-15,.07,0,30,.14,44,'b7a387')
for i in range(6):box('Processional steps',-2-i*.36,.23+i*.169,0,.55,.24,6.1,'938277')
box('Stone foot',-6,.65,0,5.08,1.3,5.99,lava)
for s in (-1,1):
    # Each half of the candi bentar has a straight inside cut and a
    # stepped silhouette tapering to a narrow stone crown.
    for i in range(8):
        w=4.52-i*.501
        z=s*(1.66+w*.5);y=.22+i*1.51
        depth=3.16-i*.27
        for dy,k,extension,c in [(0,.34,.27,lava),(.32,.19,.12,'ca7141'),(.49,.87,0,brick),(1.35,.16,.11,lava)]:
            box('Brick corbel',-6,y+dy+k*.5,z,depth+extension,k,w+extension,c)
        for u in (-1,1):
            box('Stepped pilaster',-6+.5*depth,y+.93,z+u*w*.39,.17,.79,.165,'d0885c')
        if i<5:
            box('Inset carving',-5.91+.5*depth,y+.93,z,.17,.59,w*.49,'7e3d2e')
            box('Golden centre',-5.76+.5*depth,y+.93,z,.13,.37,.38,gold)
    box('Court wall',-6.61,1.78,s*13,.85,3.56,17,brick)
    for h in (.58,2.88,3.62):box('Wall courses',-6.61,h,s*13,1.14,.33,17.2,lava)
    for k in (8,13,18):
        box('Wall pier',-6.52,2.13,s*k,1.49,4.26,1.62,brick)
        hip(-6.52,4.33,s*k,2.01,.94,2.01,lava)
    box('Door leaf',-13,3,s*1.09,.26,4.5,2.11,'8a4619')
    for j in range(3):
        box('Gilt door frame',-12.82,1.62+1.34*j,s*1.09,.21,1.25,1.8,gold)
        box('Inset teak',-12.68,1.62+1.34*j,s*1.09,.16,.86,1.31,'71321a')
    box('Gateway pier',-13,3.12,s*2.81,1.4,6.24,1.4,brick)
hip(-13,6.14,0,4,2.2,8,lava)
for i in range(3):hip(-22,5.72+i*2.31,-9,10-1.87*i,2.55,11-1.87*i,lava)
box('Shrine',-22,2.9,-9,7.46,5.8,8.7,'753d30')
plaque(-5.49,1.78,12.9,11.9,1.38)
# Open-sided bale with square gilded posts set behind the wall.
box('Pavilion dais',-20,.53,10,10.14,1.05,12.47,lava)
for x in (-24,-16):
    for z in (5,10,15):
        box('Saka',x,3.22,z,.37,4.7,.37,'873725')
        for h in (1.49,4.94):box('Gilt collar',x,h,z,.58,.39,.58,gold)
hip(-20,5.39,10,11.84,3.78,14,lava)

# https://pendaftaran.gunadarma.ac.id/2025/home/infoug
group('GunadarmaJ6',60)
box('Campus steps',-9,.21,0,16,.42,44,stone)
box('Five floors',-16,10.08,0,18,20.16,40,ivory)
box('Curtain wall',-6.92,10.49,0,.42,19.88,39.25,'267b86')
for i in range(5):
    h=i*3.91+.6
    box('Opaque spandrel',-6.65,h+.48,0,.66,.96,39.9,'25a6aa')
    for s in (-1,1):
        box('End glazing',-16,h+2.15,s*20,17.73,2.78,.27,glass)
        box('End transom',-16,h+.39,s*20,18.85,.82,1.06,'36adac')
    for j in range(14):
        z=(j-6.5)*2.74
        if j in (1,2,9,10,12) or (i+j)%7==0:
            box('Ceramic blade',-6.28,h+1.94,z,1.04,3.83,2.65,['f1bf37','f96434','d73b57','f0eee8'][(j+i//2)%4])
for j in range(15):box('Curtain mullion',-6.54,10.28,(j-7)*2.74,.24,19.64,.115,bright)
for s in (-1,1):
    def curve(j):
        a=j*pi/16
        return (-16+9.65*cos(a),19.98+3.92*sin(a),20.52*s)
    pts=[curve(j) for j in range(17)]
    make('Glazed arched gable',pts,[tuple(range(17))],glass)
    for a,b in zip(pts,pts[1:]):tube('Arch rim',a,b,.19,ivory)
    for j in range(2,16,2):
        x,y,z=pts[j]
        tube('Gable rib',(x,19.88,z),(x,y,z),.084,bright,6)
    plaque(-16,16.99,s*20.85,16.37,2.34,s)
roof=[]
for j in range(17):
    x,y,z=curve(j)
    roof.extend([(x,y,-20.63),(x,y,20.63)])
make('Zinc barrel',roof,[(i,i+1,i+3,i+2) for i in range(0,32,2)],'c6cdcc',0,True)
box('Drop-off',-4.41,4.81,0,6,.66,16,teal)
pillars(-2,7,4,4.71);plaque(-5.64,17.07,0,22.33,2.81)
flag(-2,-12)


# https://commons.wikimedia.org/wiki/File:Stasiun_LRT_Bekasi_Barat_(Oktober_2024)_02.jpg
group('LRTBekasiBarat',120)
for z in range(-48,49,16):
    box('Elevated pier',-13,4.26,z,2.78,8.52,2.86,stone)
    box('Precast beam',-13,8.44,z,20.04,1.45,3.27,stone)
    for s in (-1,1):tube('Cantilever',(-13,5.32,z),(-13+6.3*s,8.14,z),.66,stone)
box('Concourse',-13,9.13,0,21.47,1.44,105.62,'aaa9a3')
box('Platform glazing',-13,13.38,0,19.13,7.54,103.4,'346274')
for j in range(36):
    z=(j-17.5)*2.89
    box('Glass jamb',-3.34,13.54,z,.26,7.68,.174,bright)
for h,c,k in [(10.09,teal,.55),(12.04,'c4d952',.36),(12.47,teal,.55),(15.07,steel,.31),(16.5,white,1.27)]:
    box('Platform band',-13,h,0,20.65,k,104.48,c)
for i in range(24):
    def shell(j,z):
        a=j*pi/24
        return (-13+11.87*cos(a),16.68+5.62*sin(a),z)
    make('Curved roof panel',[shell(i,-53),shell(i,53),shell(i+1,53),shell(i+1,-53)],[(0,1,2,3)],'bac1c5')
    tube('Standing seam',shell(i,-53),shell(i,53),.088,'909898',6)
for s in (-1,1):
    pts=[shell(i,52.13*s) for i in range(25)]
    make('Glazed lunette',pts,[tuple(range(25))],glass)
    for a,b in zip(pts,pts[1:]):tube('Rolled roof return',a,b,.24,white,7)
    for h in range(4):
        box('Wind louvre',-13,17.59+h*.98,s*52.26,21.1-h*2.01,.29,.42,bright)
    plaque(-13,14.3,52.18*s,16.09,2.11,s)
    for j in range(14):
        z=s*(34-1.19*j)
        box('Escalator step',-5,.4+j*.622,z,4.28,.91,1.37,stone)
    for x in (-7.11,-2.89):
        for h in (.94,1.91):
            tube('Escalator rail',(x,h,s*34),(x,8.63+h,s*17.8),.127,'469a6c')
plaque(-2.28,13.35,0,20.73,2.59)

# https://nusantara.medcom.id/jawa-barat/peristiwa-jabar/yNLdrGyN-pemkot-bekasi-optimis-capai-target-pendapatan-daerah
group('PemkotBekasi',180)
box('Forecourt',-19,.11,0,38,.22,52,stone)
box('Civic block',-26,19.07,0,21.92,38.14,49.7,'d0d3d2')
for i in range(10):
    h=1.02+i*3.73
    box('Reflection band',-14.73,h+1.05,0,1,2.16,48,'2f6588')
    box('Horizontal fin',-14.26,h+2.29,0,2.66,.28,49.43,ivory)
    for s in (-1,1):box('Return lights',-26,h+1.06,s*24.88,20.81,2.34,.26,'2c5b79')
for j in range(17):box('Aluminium jamb',-14.21,19.45,(j-8)*2.9,.22,37.03,.1,bright)
for s in (-1,1):
    box('Lift shaft',-15,20.34,s*21.46,5.4,40.68,4.89,'b5b8b8')
    plaque(-26,35.52,25.21*s,20.21,2.39,s)
    for i in range(5):
        z=s*(11.6+i*2.81)
        tube('Pennant mast',(-2,0,z),(-2,10,z),.086,steel)
        make('Pennant',[(-2,9.83,z),(-2,4.24,z),(-2.49,5.39,z+1.12),(-2,9.4,z+1.31)],[(0,1,2,3)],
            ['e85d83','3c966b','e88c39','316bbf','e75444'][i])
box('Skylight',-24,39.02,0,12.31,2.43,24.7,'849199')
box('Vestibule',-13,4.48,0,8,8.96,18,glass)
box('Canopy',-9,5.36,0,12.76,.84,25.1,white)
pillars(-4,11.3,4,5.18)
flag(-1.26,-8.19,14)
plaque(-12.75,33.76,0,25,3.28)

# https://inspektorat.bekasikota.go.id/index.php/halaman/sejarah-kota-bekasi
# Local administration office is an interpretation of municipal architecture.
for i,key in enumerate(('BalaiKota','KelurahanPekayon')):
    group(key,240+i*60)
    w=52-22*i
    box('Court',-16,.11,0,32,.22,w+4,'ababa8')
    box('Plaster walls',-20,4.42,0,16,8.84,w,'e3e9d6' if not i else 'c3dbb0')
    hip(-20,9.27,0,18.11,4.37-i,w+2,tile)
    for j in range(2):
        for k in range(-6+3*i,7-3*i):
            z=k*3.87
            box('Deep framed opening',-11.89,2.64+j*4.11,z,.38,2.85,2.79,'315974')
            box('Window frame',-11.59,2.64+j*4.11,z,.31,2.91,.17,ivory)
        for s in (-1,1):box('End return',-20,2.64+j*4.11,s*w*.5,12,2.85,.25,glass)
    if not i:
        box('Gallery',-10,4.84,0,4.94,.54,w,'17784f')
        pillars(-8.39,24,9,8.88)
        for s in (-1,1):plaque(-20,7.18,s*(w*.5+.24),12.8,1.61,s)
    box('Covered reception',-8,5.77-i,0,11.7,.47,18.85-4*i,'30845d')
    if not i:
        hip(-8,6.09,0,12,3.78,19.21,'ac4b37')
    else:
        box('Street balcony',-7.28,5.41,0,9.34,.54,14.82,'dde5d4')
        box('Service core',-7.73,7.19,0,9,3.34,12.82,'87b483')
        box('Gallery window',-3.15,7.13,0,.22,2.12,11.53,glass)
        for z in range(-6,7,2):
            box('Brise soleil',-2.94,7.22,z,.51,2.89,.17,ivory)
        hip(-8.24,9.28,0,12.16,3.76,14.52,'536e54')
        for j in range(4):
            box('Access step',-.74-j*.48,.13+j*.15,0,.52,.24,7.32,stone)
    pillars(-3.61,8-2*i,4,5.68-i)
    plaque(-2.05,5.6-i,0,16.12-4*i,1.87-i*.36)
    flag(-3,-12+2*i,10)

# https://news.detik.com/berita/d-3427712/kebanjiran-gerbang-tol-cikunir-dan-jatibening-ditutup
group('GerbangTol',360)
box('Lanes',0,.064,0,14.89,.12,28,'7b7b75')
box('Portal',0,6.21,0,15.41,1.28,8,'234f77')
for h in (5.7,6.73):box('Trim',0,h,0,15.57,.2,8.22,'edb929')
for x in (-7,-2.33,2.33,7):
    box('Toll island',x,.27,0,1.03,.54,11,stone)
    box('Post',x,3,0,.41,6,.48,ivory)
    box('Reader',x,1.13,1,.93,1.54,1.64,'e4952d')
    box('Cabin',x,1.99,-.78,1.09,3.37,2.38,'186087')
    box('Booth glass',x,2.64,-.78,1.16,1.18,2.54,glass)
    for z in (-5,4):box('Amber marker',x,.91,z,.24,1.55,.24,'efc139')
for x in (-4.67,0,4.67):
    box('Reader',x,5.06,4.26,1.49,.89,.42,black)
    for s in (-1,1):tube('Lane indicator',(x,4.82,4.54),(x+s*.33,5.24,4.54),.089,'40f089',6)
plaque(0,6.21,4.12,13,1.19,1)
plaque(7.96,6.21,0,7.84,1.15)

# Retain native metre scale in Blender, use two-millimetre quantization
# to cover the station length and ten-storey tower in the compact pack.
export=kit[kit.index("bpy.ops.object.select_all(action='DESELECT')"):]
exec(export.replace('Traffic.blend','LocalSites.blend').replace('traffic-meshes.json','local-sites.json')
     .replace('round(1000*v)','round(500*v)').replace('data={}',"data={'prints':prints}"))
