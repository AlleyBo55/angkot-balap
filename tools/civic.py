"""Street-scale studies of Bekasi's retail landmarks and Primaya Hospital.
Run with Blender --background --factory-startup --python tools/civic.py.
The facade faces +X, with the kerb at X=0. Y is up in game coordinates.
"""
import bpy, struct, json, base64, math
from mathutils import Vector
from pathlib import Path
root=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
bpy.context.scene.unit_settings.system='METRIC'
signs={}
def begin(name,offset):
    global coll,shift
    coll=bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(coll)
    shift=offset
    signs[name]=[]
def obj(name,pts,faces,col):
    geo=bpy.data.meshes.new(name)
    geo.from_pydata([(x,-z,y) for x,y,z in pts],[],faces)
    geo.update()
    part=bpy.data.objects.new(name,geo)
    coll.objects.link(part)
    part.location.y=shift
    mat=bpy.data.materials.get(col) or bpy.data.materials.new(col)
    mat.diffuse_color=tuple((t/255)**2.2 for t in bytes.fromhex(col))+(1.,)
    if col in ['355461','5d8691','304b57']:
        mat.metallic=.63;mat.roughness=.20
    geo.materials.append(mat)
    return part
def box(name,x,y,z,w,h,d,c):
    pts=[(x+i*w/2,y+j*h/2,z+k*d/2) for i in [-1,1] for j in [-1,1] for k in [-1,1]]
    return obj(name,pts,[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],c)
def tube(name,a,b,r,c,n=8):
    A,B=Vector(a),Vector(b)
    axis=(B-A).normalized()
    s=axis.orthogonal().normalized()
    t=axis.cross(s)
    pts=[p+r*(s*math.cos(i*math.tau/n)+t*math.sin(i*math.tau/n)) for p in (A,B) for i in range(n)]
    obj(name,pts,[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]+[tuple(reversed(range(n))),tuple(range(n,2*n))],c)
def printface(tag,a,b,y,h,col='355461',left=0,right=1):
    # Surface corners are exported separately to project the graphic atlas.
    p=[(x,y+v*h,z) for (x,z),v in [(a,1),(b,1),(b,0),(a,0)]]
    part=obj('Graphic • '+tag,p,[(0,3,2,1)],col)
    part['print']=tag
    signs[coll.name].append([tag,*[round(t,3) for t in (*a,*b,y,h,left,right)]])
def front(tag,x,y,z,w,h,col='355461'):
    printface(tag,(x,z+w/2),(x,z-w/2),y,h,col)
def side(tag,x,y,z,w,h,col='355461'):
    s=1 if z>0 else -1
    printface(tag,(x-s*w/2,z),(x+s*w/2,z),y,h,col)
def bay(x,y,z,width,height,tag):
    front(tag,x,y,z,width,height)
    for a in (-1,0,1):
        box('Shop mullion',x+.045,y+height/2,z+a*width/2,.137,height,.092,steel)
    box('Lintel',x+.199,y+height-.17,z,.44,.34,width,steel)
    box('Transom',x+.032,y+height*.71,z,.112,.084,width,bright)
def garden(x,z,l):
    box('Kerb',x,.39,z,1.86,.58,l,'c9beaa')
    box('Soil',x,.69,z,1.61,.09,l-.23,'4c4131')
    for j in range(3):
        box('Trimmed hedge',x,.96+.09*(j%2),z+(j-1)*l/3,1.56,.62+.14*(j%2),l/3-.115,['495f32','67763d','475832'][j])
def plant(x,y,z):
    box('Lift overrun',x,y+1.6,z,7.4,3.2,8.7,'938f86')
    box('Roof slab',x,y+3.23,z,7.81,.17,9.06,cream)
    for j in (-1,1):
        box('Condenser',x+6,y+.98,z+1.85*j,3.86,1.96,3.24,'727879')
        tube('Fan', (x+6,y+1.98,z+1.85*j),(x+6,y+2.19,z+1.85*j),1.16,steel,10)
steel='465057';bright='bcc6c7';cream='e6dfd0';glass='355461'

begin('GrandMall',0)
box('Drop off court',-9,.074,0,18,.146,96,'888781')
box('Arcade',-13.6,.168,0,10,.23,96,'c9bfb0')
box('Retail podium',-34,13.7,0,38,27.4,95.3,'b89b86')
box('Roof plant enclosure',-34,27.4,0,38.2,1.21,95.61,'968779')
plant(-35,28,-22);plant(-34,28,28)
# Deep glazed gallery below the copper crown.
for i in range(16):
    z=-45+i*6
    bay(-14.88,.28,z,5.96,5.1,'shop'+str(i%3))
    bay(-14.91,5.59,z,5.94,4.2,'office')
for s in [-1,1]:
    for i in range(6):
        side('shop'+str(i%3),-18.25-i*6.25,.23,s*47.69,6.16,5.14)
    for n in range(4):
        y=5.55+n*5.23
        side('office',-34,y+.15,s*47.69,37.51,4.93)
        box('Balcony return',-34,y,s*47.65,37.8,.21,.69,cream)
    for j in range(12):box('Gallery pier',-16.25-j*3.12,16.03,s*47.83,.17,21.23,.24,'ac907b')
    side('title',-28,21.65,s*47.99,24.65,3.51,'b15c34')
    side('event',-41.5,6.82,s*47.99,9.62,13.43,'ab4835')
    garden(-2,s*35,19)
    garden(-6,s*20,9.79)
    for z in (12,21,30,39,46):
        tube('Polished steel pilotis',(-10.22,.21,z*s),(-10.22,10.64,z*s),.458,bright,10)
        tube('Column base',(-10.22,.21,z*s),(-10.22,1.28,z*s),.486,steel,10)
    box('Ribbon canopy',-12.27,5.45,31*s,5.77,.36,33.65,'dcd3c1')
    box('Glass railing',-9.42,6.176,31*s,.09,1.06,33.65,'5d8691')
    box('Balustrade',-9.42,6.73,31*s,.13,.083,33.65,bright)
    for i in range(11):box('Railing post',-9.37,6.1,(15+i*3.2)*s,.117,1.23,.063,steel)
# Continuous bowed frontage. Each rust-coloured panel has a recessed seam.
def bow(z):return -5.87-8.64*(z/48)**2
def sector(a,b,base,h,thickness,c,name):
    p=[(bow(z)-k,y,z) for z in (a,b) for y in (base,base+h) for k in (0,thickness)]
    obj(name,p,[(0,2,6,4),(1,5,7,3),(0,4,5,1),(2,3,7,6),(0,1,3,2),(4,6,7,5)],c)
for i in range(24):
    a=i*4-48;b=a+4;mid=a+2
    sector(a,b,10.25,17.93,10,'77432e','Bowed ring')
    for j in range(4):
        y=10.47+j*4.385
        col=['b35932','c16a3d','c87845','b96036','d07b48'][(i*7+j*3)%5]
        # Negative inset places the rain screen in front of the ring.
        sector(a+.03,b-.03,y,4.29,-.132,col,'Terracotta screen')
    sector(a,b,28.18,.327,1.64,'d8b89a','Coping')
    if -28<=a and b<=28:
        printface('title',(bow(b)+.217,b),(bow(a)+.217,a),21.36,5.51,'e0ca92',(28-b)/56,(28-a)/56)
    if -24<=a and b<=24:
        printface('atrium',(bow(b)+.18,b),(bow(a)+.18,a),10.29,9.94,'304b57')
        box('Glazed screen spline',bow(a)+.23,15.25,a,.34,10,.11,bright)
for s in (-1,1):
    front('event',-8.34,10.83,32*s,8.89,13.9,'b03c25')
    box('Poster casing',-8.67,17.77,32*s,.55,14.36,9.31,steel)
# Main drop-off. Compound-curving red and white architectural ribbon.
box('Entrance soffit',-8.82,6.17,0,12.1,.63,28,'a48b76')
box('Fascia',-2.76,6.48,0,.21,.36,28,cream)
for s in (-1,1):
    tube('Portico column',(-4.33,.18,11.27*s),(-4.33,6.1,11.27*s),.39,bright,12)
    for i in range(6):
        z=(i+.5)*1.81*s
        tube('Bollard',(-8.09,.22,z),(-8.09,1.11,z),.091,steel)
        tube('Yellow sleeve',(-8.09,.82,z),(-8.09,.94,z),.094,'dcbb58')
for j in range(2):
    pts=[];faces=[]
    for k in range(49):
        u=k*math.pi/24
        x=-2.15+1.12*math.cos(2*u)
        y=5.33+4.63*math.sin(2*u)
        z=11.7*math.sin(u)
        for r in (0,1):
            pts.append((x-.46*j-.42*r,y+.39*j+.68*r*math.cos(u),z+.64*r*math.sin(2*u)))
        if k:faces.append((2*k-2,2*k-1,2*k+1,2*k))
    obj('Twisting entrance ribbon',pts,faces,['b63427','fff1db'][j])

begin('PrimayaClinic',86)
box('Parking apron',-5.5,.056,0,11,.112,38,'918f88')
box('Ward block',-19.82,8.22,0,18.32,16.44,37.52,'b7bec0')
plant(-21.27,16.44,7.86)
for j in range(3):
    y=4.93+3.62*j
    for s in (-1,1):
        for i in range(4):
            z=(5.92+i*3.56)*s
            front('ward',-10.59,y,z,3.28,2.22)
            box('Window sill',-10.29,y,z,.72,.146,3.49,cream)
            box('Window hood',-10.27,y+2.275,z,.854,.238,3.55,'d6d2c6')
            box('Window fin',-10.35,y+1.16,z+1.65*s,.55,2.49,.128,'858e93')
            side('ward',-12.85-i*4.1,y,18.785*s,3.24,2.32)
        box('Side sun screen',-19.57,y+2.32,18.82*s,17.76,.25,.35,cream)
    box('Ribbon slab',-10.37,y-.55,0,.74,.55,37.67,'e1dfd7')
for s in (-1,1):
    for i in range(3):bay(-10.58,.226,(6.94+i*4.61)*s,4.58,3.61,'lobby')
    side('title',-19.69,14.94,s*18.86,17.74,1.45,'d1e0e0')
    garden(-2.29,14.21*s,7.667)
    box('Kerb',-10,.179,12.13*s,2.36,.21,13.29,cream)
    box('Glazed tower pier',-9.04,9.34,4.68*s,3.48,18.68,1.17,'176387')
    box('Tower cap',-7.32,9.43,4.64*s,.134,18.41,.16,'88cacf')
    for i in [-1,1]:
        tube('Polished column',(-3.28,.17,s*6.82+.24*i),(-3.28,4.31,s*6.82+.24*i),.166,bright)
box('Glass lift tower',-9.37,9.31,0,3.01,18.62,8.22,glass)
for i in range(4):
    front('atrium',-7.81,.27+i*4.49,0,8.03,4.47)
    box('Transom',-7.66,.27+4.49*i,0,.24,.12,8.23,bright)
for i in range(-3,4):
    box('Mullion',-7.69,9.29,1.18*i,.171,18.48,.083,bright)
box('Parapet',-7.43,18.37,0,.69,.75,10.8,cream)
box('Name board',-7.43,15.66,0,.75,2.87,19.6,'ebeee7')
front('title',-7.026,14.28,0,19.46,2.77,'f0eee4')
box('Entrance canopy',-6.55,4.48,0,8.67,.57,17.33,'efefe8')
box('Canopy fascia',-2.253,4.48,0,.13,.49,17.31,'28688a')
front('admit',-2.16,4.26,0,15.81,.439)
box('Emergency canopy',-7.25,3.44,-13.44,7.14,.48,8.09,'bf3429')
front('emergency',-3.62,3.12,-13.42,7.81,.68,'be342b')
for s in (-1,1):
    tube('Canopy post',(-4.02,.12,-13.44+3.72*s),(-4.02,3.24,-13.44+3.72*s),.123,bright)
    for i in range(4):
        box('Pedestrian marking',-4.8+i*1.02,.124,s*1.72,.49,.013,3.44,'d7d1be')
# Roadside directory, flag and drop-off signs.
box('Pylon',-2.82,4.44,10.12,3.34,8.82,.577,'214a66')
for s in (-1,1):side('directory',-2.82,1.12,10.12+s*.32,3.28,7.67,'e7e7da')
tube('Flag pole',(-5.61,.133,-7.88),(-5.61,10.23,-7.88),.064,bright)
for i,col in enumerate(['c12923','fff6df']):
    pts=[(-5.51+.22*math.sin(z*2.51),10.06-.62*i-.62*j-.076*z,-7.88+z)
         for z in (0,.54,1.04,1.51,1.956) for j in (0,1)]
    obj('Merah putih',pts,[(i,i+1,i+3,i+2) for i in range(0,8,2)],col)

# The two malls on opposite banks at Simpang BCP have different street
# elevations. The references inform the massing and materials. Dimensions
# are fitted to our reserved 96 m x 54 m sites, not survey measurements.
# https://www.malmetropolitan.com/index.php
# https://www.seva.id/blog/rekayasa-lalu-lintas-sistem-one-way-di-kalimalang-seperti-apa-aturannya-042023-bu/
# https://infopromodiskon.com/mall/profile/bekasi-cyber-park/
# https://www.poskota.co.id/2021/08/18/siap---siap-mall-kota-bekasi-segera-dibuka
def arc(name,x,z,r,y,h,start,stop,steps,c):
    # Continuous curved cladding with radial caps. Keep the normal smooth
    # around the turn but terminate it sharply at horizontal reveals.
    ring=[(x+r*math.cos(t),z+r*math.sin(t))
          for t in (start+(stop-start)*i/steps for i in range(steps+1))]
    pts=[(u,a,v) for u,v in ring for a in (y,y+h)]
    m=obj(name,pts,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(steps)],c)
    for f in m.data.polygons:f.use_smooth=True
    obj('Return slab',[(x,y+h,z)]+[(u,y+h,v) for u,v in ring],
        [(0,j+2,j+1) for j in range(steps)],c)
    return ring

def plinth(height,wall,signface):
    box('Parking court',-10,.07,0,20,.14,96,'777674')
    box('Tiled pedestrian arcade',-15,.205,0,9.52,.19,95.9,'bab5ab')
    box('Shopping centre',-36,height/2,0,33,height,95.4,wall)
    box('Coping slab',-36,height,0,33.3,.41,95.75,cream)
    plant(-42,height,-17);plant(-43,height,23)
    for a in (-1,1):
        side('office',-36,.36,a*47.79,32.72,5.02)
        side('office',-36,5.69,a*47.79,32.72,4.22)
        side('title',-36,height-5.14,a*47.82,29.3,3.56)
        side(signface,-36,11,a*47.86,27.3,6.8)
        for y in (5.46,10.12,height-5.4):box('Side fascia',-36,y,a*47.95,32.85,.31,.51,'8f918e')
        garden(-2.46,a*34.6,21)
        for j in range(7):box('Parking stripe',-6.56,.16,a*(22+j*3.49),5.43,.026,.086,'e7dcc8')
        for j in range(4):box('Crossing',-2-j*1.78,.165,a*10.4,.75,.024,3.9,'dfdbce')
    # Barrier arm across the inbound entrance and two separate exits.
    for j in (-1,1):
        box('Traffic island',-5.91,.26,3.67*j,7.87,.26,.79,cream)
        box('Ticket machine',-4.7,.95,3.67*j,.87,1.2,.49,'e59b2f')
        box('Card reader',-4.7,1.35,3.36*j,.57,.29,.17,'182432')
        box('Barrier case',-3.76,1,3.67*j,.44,1.17,.42,'cc6723')
    box('Boom',-3.76,1.47,.02,.13,.15,7.23,'f3e7d8')
    for i in range(7):box('Warning stripe',-3.68,1.47,i-3,.041,.138,.47,'cf3b27')
    box('Parking booth',-5.94,1.74,5.68,3.52,2.94,2.77,'d6d8d2')
    box('Guard window',-4.152,2,5.68,.11,1.42,2.56,'344854')
    box('Side window',-5.94,2,4.26,3.14,1.43,.11,'405360')
    box('Ticket canopy',-5.9,3.33,5.6,4.21,.36,3.32,'2c4951')
    front('parking',-3.74,2.88,5.6,3.44,.75)

begin('CyberPark',-106)
plinth(23.2,'b2afa3','tech')
# Two-storey shophouse strip underneath a continuous advertising crown.
for i in range(10):
    z=-44.6+i*6.08
    bay(-19.34,.31,z,5.96,5.1,'shop'+str((i+1)%3))
    front('office',-19.36,5.72,z,6.05,4.52)
    box('Arcade pier',-15.94,5.49,z-2.96,.78,10.43,.53,bright)
box('Advertising beam',-16.84,16.69,-15.6,5.51,12.82,64.2,'616970')
for tag,w,z,c in [('tech',34,-30.35,'184659'),('computer',28,1.03,'b53025')]:
    box('Luminous frame',-13.92,16.67,z,.45,11.6,w+.23,'e5e4dc')
    front(tag,-13.606,11.23,z,w,10.93,c)
for y in (5.45,10.07):
    box('Shaded deck',-16.05,y,-15.4,7.46,.44,64.69,'b7b5a9')
    box('Glass blade',-12.28,y+.58,-15.4,.12,.84,64.66,'496d7a')
    box('Steel handrail',-12.26,y+1,-15.4,.145,.091,64.66,bright)
for i in range(16):box('Handrail post',-12.17,6.07,-46.57+4*i,.091,1.15,.107,'778081')
front('bank',-12.12,5.21,-34.1,25,2.88)
front('food',-12.12,5.21,-4.27,30.68,2.88)
# Cylindrical glass landmark. The high fascia wraps through the corner
# so that oncoming traffic can read the centre name along the approach.
cx,cz=-23.2,30.43
for y,h,r,c in [(.29,26.45,16,'305660'),(4.88,.68,16.82,cream),(10.43,.76,16.71,bright),
                 (15.86,.51,16.7,cream),(20.53,5.93,16.77,'244755'),(26.39,.58,17,cream),
                 (26.95,.29,16.78,'728383')]:
    arc('Circular entrance',cx,cz,r,y,h,-1.91,1.95,30,c)
for i in range(21):
    a=1.9-i*.19;b=a-.19
    def radial(r,t):return cx+r*math.cos(t),cz+r*math.sin(t)
    if i<20:
        printface('atrium',radial(16.08,a),radial(16.08,b),.42,20.17)
        x,z=radial(16.12,a)
        box('Glazing fin',x,10.41,z,.21,20.23,.23,'a4aca6')
    if i in range(1,18):
        printface('title',radial(16.88,a),radial(16.88,b),20.87,5.06,'255263',(i-1)/17,i/17)
    if i in range(3,15):
        printface('tech',radial(16.94,a),radial(16.94,b),11.34,8.71,'184659',(i-3)/12,(i-2)/12)
arc('Curved portico',cx,cz,19.11,4.64,.41,-1.06,1.06,17,cream)
for i in (-3,-2,0,2,3):
    x=cx+18.3*math.cos(.305*i);z=cz+18.3*math.sin(.305*i)
    tube('Canopy column',(x,.2,z),(x,4.66,z),.252,bright)
# Green motorcycle pickup tent, visible just to the side of the boom.
for i in (-1,1):
    for j in (-1,1):
        x,z=-4.56+2.15*i,-16.1+2.83*j
        tube('Tent leg',(x,.15,z),(x,3,z),.051,bright,5)
obj('Pickup shelter',[(-2.1,2.93,-19.22),(-2.1,2.93,-12.98),(-7,2.93,-12.98),
     (-7,2.93,-19.22),(-4.56,4.56,-16.1)],[(i,(i+1)%4,4) for i in range(4)],'279567')
front('pickup',-2.09,2.28,-16.1,6.25,.67,'158450')
box('Directory post',-2.79,7.35,-40.51,1.34,14.5,1.32,'45505b')
for s in (-1,1):side('computer',-3.2,13.1,-40.51+s*.4,6.19,2.92)
box('Wayfinding panel',-3.2,14.56,-40.51,6.21,2.95,.64,'ad2a22')

begin('Metropolitan',215)
plinth(27.24,'e1ddd4','stores')
# Sculpted corner facing Kalimalang. Brushed steel bands frame blue
# curtain glass and a continuous crown with a yellow vertical feature.
cx,cz=-26.46,-30.57
for y,h,r,c in [(.29,26.95,16.86,'285672'),(4.92,.62,17.23,cream),(10.17,.44,17.39,bright),
                (15.65,.46,17.21,cream),(20.62,6.58,17.31,'136282'),(27.2,.47,17.42,cream)]:
    arc('Corner gallery',cx,cz,r,y,h,-1.91,1.88,30,c)
for i in range(20):
    a=1.9-i*.19;b=a-.19
    def radial(r,t):return cx+r*math.cos(t),cz+r*math.sin(t)
    printface('atrium',radial(16.95,a),radial(16.95,b),.48,20.07)
    x,z=radial(16.99,a)
    box('Glazed curtain fin',x,10.43,z,.22,20.68,.18,'87aaba')
    if 2<=i<19:printface('title',radial(17.43,a),radial(17.43,b),21.61,4.7,'106584',(i-2)/17,(i-1)/17)
    if 4<=i<17:printface('stores',radial(17.28,a),radial(17.28,b),11.71,3.79,'17314e',(i-4)/13,(i-3)/13)
box('Vertical marker',-10.61,14.15,-17.53,4.28,28.15,3.07,'e7af1e')
box('Marker shadow',-10.5,14.04,-15.74,4.13,28.07,.49,'a76323')
for i in range(10):
    z=-12.21+6.24*i
    bay(-19.35,.29,z,6.16,5.07,'shop'+str(i%3))
    front('office',-19.35,5.61,z,6.17,4.34)
    tube('Steel column',(-13.89,.27,z-3.1),(-13.89,10.34,z-3.1),.351,bright)
box('Cantilever slab',-15.27,5.41,16.31,8.53,.48,62.71,cream)
box('Glazed rail',-10.98,6.18,16.3,.138,1.19,62.7,'408692')
box('Roof beam',-16,18.69,16.35,7.73,17.24,62.58,'abacac')
# Triangle tiles compose a flowing field of turquoise, blue and coral.
for j in range(5):
    for i in range(20):
        left=-14.83+i*3.115;bottom=10.71+j*3.16
        pts=[(-12.049,bottom+y,left+z) for y,z in [(0,0),(3.12,0),(3.12,3.08),(0,3.08)]]
        row=int(2.27+1.24*math.sin(i*.356)-j)
        palette=(('3e809d','2c6b8c'),('b6ccc9','c2d9dd'),('cf5864','de7681'),('ba374f','ce465b'))
        colors=palette[max(0,min(3,row+1))]
        obj('Glazed tile',pts,[(0,1,2)],colors[0])
        obj('Folded tile',pts,[(2,3,0)],colors[1])
box('Mall sign crown',-11.82,24.65,12.2,.83,5.23,49.67,'f2f2ea')
front('title',-11.35,22.38,12.2,48.26,4.64,'f2f2ea')
front('stores',-11.63,12.42,16.1,43.2,5.19)
for z in (-9.24,41.51):
    box('Poster cassette',-11.78,16.21,z,.82,10.98,6.78,steel)
    front('event',-11.29,10.98,z,6.47,10.49,'ab432a')
# Angled glass entry skylight on steel rafters.
peak=(-10.74,12.22,17.21)
corners=[(-3,5.52,7.21),(-3,5.52,27.21),(-18.44,5.52,27.21),(-18.44,5.52,7.21)]
obj('Pyramid skylight',corners+[peak],[(i,(i+1)%4,4) for i in range(4)],'477889')
for i,p in enumerate(corners):
    q=corners[(i+1)%4]
    for j in range(5):
        point=tuple(a+(b-a)*j/5 for a,b in zip(p,q))
        tube('Glazing bar',point,peak,.089,bright,5)
    tube('Steel eave',p,q,.18,cream)
    tube('Porch column',(p[0],.23,p[2]),p,.29,cream)

# Street-facing studies, not surveyed elevations. Meter coordinates in the
# Blender scene, encoded at 4 mm (8 mm for the oval) for long sections.
# https://www.malmetropolitan.com/about-us
# https://pp-properti.com/en/product/commercial/lagoon-avenue-bekasi
# https://www.pakuwonjati.com/upload/2026/04/69f2e5afd9760-ar-pakuwonjati-2025.pdf p149
# https://www.agungsedayu.com/en/cluster/grand-galaxy-park
# https://sakip.bekasikota.go.id/2025/public/uploads/tujuan/1756109408_e4bbaffd99869cbb4552.pdf p1
# Hotel and apartment masses stack on the mall podiums or stand alone.
for key,offset,floors in [('MenaraHotel',300,11),('MenaraHunian',360,31),('MenaraLagoon',420,34)]:
    begin(key,offset)
    hotel=key=='MenaraHotel'
    lagoon=key=='MenaraLagoon'
    h=4.8+floors*3.12
    edge='d8e2e1' if lagoon else 'e5dbc8'
    rib='68a198' if lagoon else 'b68656' if hotel else '5e5754'
    box('Recessed glazing',-19,h/2,0,20,h,32,glass)
    # Tilted parapets, mechanical room, shadow gaps and accessible terraces.
    for s in (-1,1):
        for i in range(floors):
            y=4.8+i*3.12
            side('office',-19,y,s*16.035,19.85,2.94,glass)
            box('Sun shelf',-19,y,s*16.24,20.84,.28,1.09,edge)
        side('lobby',-19,.32,s*16.05,19.85,4.26)
        side('title',-19,h+.4,s*16.167,18.88,2.61)
        for j in (-1,1):
            box('Edge blade',-19+9.66*j,h*.5+1,s*15.85,1.18,h+2,1.67,edge)
        box('Service riser',-19,h*.5,s*16.54,3.12,h,.85,rib)
        for j in (-1,1):
            z=s*(4 if j==1 else 13)
            box('Glazed reveal',-8.48,h*.5+.8,z,.78,h+1.6,.72,edge)
            box('Vertical fin',-7.99,h*.5+.8,z,.32,h+1.6,.20,rib)
        if not hotel:
            box('Upright',-8.93,h*.5+3,s*14.59,1.44,h+6,2.49,rib)
            for k in range(4):
                box('Crown brise soleil',-8.1,h+3.62+k*.6,s*10,.8,.22,10,edge)
    for i in range(floors):
        y=4.8+i*3.12
        front('office',-8.957,y,0,31.85,3.008,glass)
        box('Balcony slab',-8.89,y,0,1.66,.22,32.28,edge)
        if not hotel:
            box('Glass balcony rail',-8.126,y+.57,0,.099,.9,31.82,'638d96' if lagoon else '496874')
            box('Brushed aluminium rail',-8.096,y+1.07,0,.15,.108,31.85,edge)
        elif i%3==2:
            box('Caramel band',-8.28,y+.17,0,.58,.175,31.8,rib)
    box('Crown',-19,h+1.6,0,20.56,3.2,32.25,edge)
    box('Crown cap',-19,h+3.31,0,21.48,.35,33.03,rib)
    plant(-20,h+3.47,0)
    front('title',-8.642,h+.31,0,24,2.75)
    # Portico, lanterns and shop-height bays.
    for i in range(-3,4):bay(-8.933,.15,i*4.5,4.47,4.52,'lobby')
    box('Portico',-5.48,4.13,0,7.95,.55,17,edge)
    box('Portico trim',-1.44,4.23,0,.27,.27,17.1,rib)
    for s in (-1,1):
        box('Portico pier',-2.57,1.94,s*7.86,.68,3.88,.82,edge)
        garden(-5.6,s*12.6,6.69)
    box('Lobby terrace',-6,.08,0,10,.16,32,'b3a794')

# Separate red-brick and light-metal storefront at Pakuwon and an open,
# planted festival arcade at Galaxy, with a bow-fronted central lobby.
for key,offset in [('PakuwonPodium',540),('GalaxyPromenade',650)]:
    begin(key,offset)
    galaxy=key=='GalaxyPromenade'
    accent='697944' if galaxy else '9d4935'
    wall='e2d8c0' if galaxy else 'e6e1d5'
    top=18 if galaxy else 27
    box('Drop off',-9,.07,0,18,.14,96,'7d8080')
    box('Arcade',-11,.2,0,12,.28,96,'c9c2b3')
    box('Retail core',-34,top/2,0,38,top,95,wall)
    box('Coping',-34,top+.05,0,38.5,.3,95.56,steel)
    for i in range(16):
        z=i*6-45
        bay(-14.89,.36,z,5.98,5.25,'shop'+str(i%3))
        if abs(z)<15:continue
        if galaxy:
            bay(-14.88,6.1,z,5.97,5.56,'office')
            box('Timber screen',-11.62,15,z,5.91,5.79,5.95,'98704c' if i%2 else 'b1895e')
            for a in range(5):
                box('Batten',-8.51,15,z+(a-2)*1.13,.38,5.83,.14,cream)
            garden(-4,z,5.7)
        else:
            box('Metal panel',-12,16.48,z,5.99,20.62,5.95,wall if i%2 else 'd6d0c1')
            for j in range(8):
                box('Horizontal terracotta strip',-8.8,8+2.45*j,z,.45,.74,5.98,accent)
    for s in (-1,1):
        side('stores',-34,.4,s*47.66,37,5.16)
        side('event',-46,6,s*47.66,9.97,top-6.37)
        side('title',-28,top-5,s*47.68,24,3.43)
        side('office',-28,6,s*47.69,24,top-11.35)
        box('Gallery canopy',-11,5.86,31*s,10,.42,33.38,wall)
        box('Portal band',-5.92,5.93,31*s,.23,.26,33.4,accent)
        for j in range(6):
            z=(17+j*5.8)*s
            tube('Portico column',(-7.51,.25,z),(-7.51,5.93,z),.295,bright)
            if galaxy:
                box('Window box',-6.72,6.27,z,1.69,.6,5.73,'715137')
                box('Shrubs',-6.72,6.84,z,1.53,.74+.15*(j%3),5.66,'4f753b')
            else:
                box('Mall blade',-8.24,16.52,z,.88,20.99,.39,bright)
        front('event',-8.14,7,39*s,8.57,top-8)
    for i in range(-5,5):
        def frontage(j):return (-4.52-.143*j*j,3*j)
        a,b=frontage(i+1),frontage(i)
        printface('atrium',a,b,.32,top-4.5)
        tube('Aluminium frame',(a[0],.3,a[1]),(a[0],top,a[1]),.142,bright)
        for y in (5.7,top-4.23,top):
            tube('Fascia rail',(a[0],y,a[1]),(b[0],y,b[1]),.26,accent)
    box('Name band',-10.33,top-2.08,0,12.46,4.18,30.39,wall)
    front('title',-4.041,top-3.91,0,29.88,3.62)
    box('Entrance',-4,5.82,0,6.85,.61,25.61,wall)
    for s in (-1,1):
        tube('Portal',(-2,.2,s*11.5),(-2,5.83,s*11.5),.34,accent)

# Patriot Candrabhaga. White cantilever canopy, sweeping pale green stripe,
# radial ribs and concourse gates. Long axis lies along Jl. Ahmad Yani.
begin('PatriotBowl',885)
def oval(i,r,h,lift=0):
    a=math.tau*i/72
    return (-107+83*r*math.cos(a),h+lift*math.cos(a)**2,111*r*math.sin(a))
def band(name,a,b,c):
    pts=[oval(i,*u) for i in range(72) for u in (a,b)]
    geom=obj(name,pts,[(i*2,i*2+1,(i*2+3)%144,(i*2+2)%144) for i in range(72)],c)
    for f in geom.data.polygons:f.use_smooth=True
band('Concourse',(.94,0),(.987,11),'56605a')
band('Balcony',(.987,11),(1,12),cream)
band('Lower tier',(1,12),(1.03,20),'4a614e')
band('Upper tier',(1.03,20),(1.05,23,4),'527e56')
band('Cornice',(1.05,23,4),(1.055,24,4),cream)
for i in range(36):
    a=i*2
    for j in (-.62,.62):
        tube('Canopy strut',oval(a,.94,.3),oval(a+j,1.052,24,4),.45,'efefe8',6)
    for y,r in [(11.14,.995),(19.89,1.037)]:
        tube('Concourse rail',oval(a,r,y),oval(a+2,r,y),.395,'dfdfd8',6)
    if i%3!=0:
        printface('lobby',oval(a+1.6,.981,0)[::2],oval(a+.4,.981,0)[::2],.34,7.18)
for a,b,c in [((1.064,24,4),(1.07,25.73,4),'d7dada'),((1.07,25.73,4),(.998,27.21,4),'f4f5f1'),
              ((.998,27.21,4),(.956,28.16,4),'a9c674'),((.956,28.16,4),(.76,30.5,4),'f2f2ed'),
              ((.76,30.5,4),(.69,31,4),'ecece9')]:
    band('Cantilever roof',a,b,c)
for i in range(36):
    tube('Roof rib',oval(i*2,1.067,25.78,4),oval(i*2,.693,31.13,4),.24,cream,5)
for i,c in enumerate(['82af41','8ab84a','9ab652','d9be44','63839a']):
    band('Seating',(.53+.08*i,3.44*i),(.61+.08*i,3.44*(i+1)),c)
box('Track',-107,.04,0,91,.08,158,'ae5947')
box('Pitch',-107,.104,0,68,.06,105,'47894a')
for i in range(-4,5):
    a,b=oval(i+1,1.049,0),oval(i,1.049,0)
    printface('title',a[::2],b[::2],13.53,5.66,cream,(5-i-1)/9,(5-i)/9)
box('Entrance canopy',-17.99,8.29,0,13.66,.86,58,'d2d6d0')
for i in range(-4,5):
    box('Turnstile',-13.38,3.98,i*6.94,.83,7.96,.97,cream)
box('Forecourt',-19,.082,0,33,.16,87,'9d998e')

# Compress X and Z at two millimetres for the mall's 96 m frontage.
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art'/'Civic.blend'),compress=True)
mallkeys=('CyberPark','Metropolitan')
basekeys=('GrandMall','PrimayaClinic')
out={'prints':{k:v for k,v in signs.items() if k in basekeys}}
landmarks={'prints':{k:v for k,v in signs.items() if k not in mallkeys+basekeys}}
malls={'prints':{k:v for k,v in signs.items() if k in mallkeys}}
for coll in bpy.data.collections:
    legacy=coll.name in basekeys+mallkeys
    scale=125 if coll.name=='PatriotBowl' else 250
    sx,sy=(500,1000) if legacy else (scale,scale)
    verts={};idx=[]
    for part in coll.objects:
        if 'print' in part:continue
        geo=part.data
        geo.calc_loop_triangles()
        color=bytes.fromhex(geo.materials[0].name)
        for tri in geo.loop_triangles:
            for loop in tri.loops:
                p=geo.vertices[geo.loops[loop].vertex_index].co
                n=geo.corner_normals[loop].vector.copy()
                n.z*=sx/sy;n.normalize()
                buf=struct.pack('<3h3b3s',round(p.x*sx),round(p.z*sy),round(-p.y*sx),
                    *[round(v*127) for v in (n.x,n.z,-n.y)],color)
                idx.append(verts.setdefault(buf,len(verts)))
    packed=struct.pack('<H',len(verts))+b''.join(verts)+struct.pack('<%dH'%len(idx),*idx)
    target=malls if coll.name in mallkeys else out if coll.name in basekeys else landmarks
    target[coll.name]=base64.b64encode(packed).decode()
    print(coll.name,len(idx)//3,'triangles',len(packed),'bytes')
(root/'src'/'civic-meshes.json').write_text(json.dumps(out,separators=(',',':')))
(root/'src'/'mall-meshes.json').write_text(json.dumps(malls,separators=(',',':')))
(root/'src'/'civic-towers-meshes.json').write_text(json.dumps(landmarks,separators=(',',':')))
