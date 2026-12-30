"""Bekasi skyline and street apparatus for the racing corridor."""
from pathlib import Path
from math import pi,sin,cos
kit=Path(__file__).with_name('bekasi.py').read_text()
exec(kit[:kit.index("begin('Bumper')")])
ivory='d9d5c7'
black='33363b'
brass='cf9f35'
green='178379'
def shape(n,v,f,c):
    mesh=bpy.data.meshes.new(n);mesh.from_pydata([pt(p)[:] for p in v],[],f)
    mesh.update()
    return finish(bpy.data.objects.new(n,mesh),n,c)
def lathe(n,x,z,profile,c,nseg=16):
    verts=[];faces=[]
    for i,(h,r) in enumerate(profile):
        for j in range(nseg):
            t=2*pi*j/nseg
            verts.append((x+r*cos(t),h,z+r*sin(t)))
            if i:
                a=i*nseg+j;b=i*nseg+(j+1)%nseg
                faces.append((a,b,b-nseg,a-nseg))
    return shape(n,verts,faces,c)
begin('Gapura')
for s in [-1,1]:
    block('Plinth',(s*8.55,2.75,0),(1.788,5.95,2.56),'90877a',.14)
    block('Inset',(s*8.55,2.91,1.31),(.92,5.32,.14),'345e75',.05)
    for y in [.62,.96,4.65,5.2]:
        block('Golden fillet',(s*8.55,y,0),(1.95,.18,2.7),brass,.022)
    for i in range(22):
        def point(k,z):
            x=k*.46;h=5.65+5.944*(1-(x/10.12)**2)
            return (s*x,h,z)
        for z in (-.68,.68):
            rod('Arch',point(i,z),point(i+1,z),.365,ivory,10)
        if i<17:
            rod('Tie',point(i,0),(i*.46*s,6.37,0),.036,'584632',6)
block('Steel beam',(0,6.094,0),(17.87,.682,1.342),'344d64',.074)
block('Frieze',(0,6.63,.58),(17.91,.146,.36),brass,.052)
begin('BecakayuSign')
rod('Column',(-7.78,0,0),(-7.78,7.51,0),.125,'4a5457')
for h in (5.99,7.31):
    rod('Gantry',(-7.78,h,0),(-.84,h,0),.078,'544f48')
for i in range(7):
    x=-7.73+i
    rod('Diagonal',(x,5.99,0),(x+1,7.31,0),.044,'3d4241',6)
block('Porcelain surround',(-4.27,6.65,.21),(6.72,1.82,.14),'e4e6db',.063)
for x in (-6.6,-4.25,-1.97):
    rod('Bracket',(x,7.32,-.06),(x,7.83,.73),.041,'354a4e',6)
    block('Reflector',(x,7.789,.729),(.75,.11,.282),'333939',.038)
    block('Sign light',(x,7.72,.721),(.62,.03,.262),'f3eeb7')
begin('Reklame')
rod('Tubular column',(0,0,0),(0,14.76,0),.246,steel,12)
block('Display',(0,11.85,0),(5.25,9.64,.49),'23252a',.059)
for x in (-2.5,0,2.5):
    rod('Slimline support',(x,7.21,-.543),(x,16.4,-.543),.069,black)
    rod('Floodlight arm',(x,16.5,0),(x,17.03,1.48),.058,steel)
    block('Floodlight',(x,17.05,1.435),(.845,.226,.33),'504743',.055)
    block('Diffuser',(x,16.933,1.441),(.773,.06,.32),'ffefb8')
for i in range(6):
    h=7.32+1.49*i
    rod('Horizontal',(-2.53,h,-.63),(2.53,h,-.63),.056,'4c5052')
    rod('Brace',(-2.47,h,-.63),(2.47,h+1.46,-.63),.04,'484640',6)
begin('Taman')
for x in (-1.23,1.23):
    block('Coping',(x,.22,0),(.21,.42,5.97),'a29b84',.03)
block('Brick walk',(0,.093,0),(2.31,.203,6),'af7652')
for i in range(6):
    block('Pavers',(0,.195,i-2.65),(2.28,.013,.134),'d3ae77')
rod('Pedestal',(1,.1,0),(1,2.76,0),.047,'486a62')
def petal(a,r):return (1,2.18+cos(a)*r,sin(a)*r)
for j in range(16):
    a=j*pi/8;b=(j+1)*pi/8
    rod('Petal',petal(a,.579),petal(b,.579),.03,brass,5)
    rod('Petal',petal(a,.58),petal(b,.22),.022,green,5)
begin('Masjid')
block('Prayer hall',(0,4.4,0),(20,8.84,15),'dec9a9',.09)
block('Arcade',(0,8.522,0),(21,1.63,16),'549187',.14)
for i in range(-4,5):
    block('Clerestory',(i*2.18,4.4,7.53),(1.57,6.8,.11),'335058',.02)
    rod('Colonnade',(i*2.18+.986,0,7.78),(i*2.18+.986,8.11,7.78),.145,ivory)
lathe('Drum',0,0,[(8.9,5.85),(11.2,5.85),(11.62,6.12)],ivory,24)
lathe('Copper dome',0,0,[(11.24,6.21),(12,6.19),(14,5.8),(15.9,4.8),(17.26,2.72),(18.14,.8),(19,0)],green,24)
rod('Finial',(0,17.98,0),(0,20.27,0),.115,brass)
for x in (-8,8):
    z=6.55
    lathe('Minaret',x,z,[(0,1.39),(11.32,1.39),(11.76,1.04),(19.32,1.04),(19.71,1.47),(20.38,1.47),(20.4,1),(23.61,.823)],ivory,12)
    lathe('Crown',x,z,[(23.62,1.06),(24,1.1),(24.94,.78),(25.98,0)],green,12)
    for y in (11.57,15.84,20.12,23.01):rod('Inlay',(x,y,z),(x,y+.24,z),1.49 if y>20 and y<21 else 1.168,brass,12)
for i,g in enumerate(bpy.data.collections):
    for o in g.objects:o.location.x+=i*24
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art'/'Landmarks.blend'),compress=True)
for i,g in enumerate(bpy.data.collections):
    for o in g.objects:o.location.x-=i*24
bpy.context.view_layer.update()
exec(kit[kit.index('deps=bpy.context.evaluated_depsgraph_get()'):].replace('bekasi-meshes.json','landmarks.json'))
