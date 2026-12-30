"""Modular Kalimalang street kit. Run in Blender 5.1 in background mode."""
from pathlib import Path
import random
from math import sin,cos,pi
# Share the object and pack routines with the vehicle hardware kit.
kit=Path(__file__).with_name('bekasi.py').read_text()
exec(kit[:kit.index("begin('Bumper')")])
def mesh(n,points,faces,col):
    data=bpy.data.meshes.new(n)
    data.from_pydata([tuple(pt(p)) for p in points],[],faces)
    data.update()
    o=bpy.data.objects.new(n,data)
    return finish(o,n,col)
def strip(n,vertices,c):
    p=[(x,y,z) for x,y in vertices for z in (0,-4)]
    return mesh(n,p,[(i,i+2,i+3,i+1) for i in range(0,len(p)-2,2)],c)
def tube(n,a,b,r,s,c,k=6):
    start,end=Vector(a),Vector(b)
    axis=(end-start).normalized()
    u=axis.orthogonal().normalized()
    v=axis.cross(u)
    p=[]
    for d,radius in [(start,r),(end,s)]:
        for j in range(k):
            t=2*pi*j/k;p.append(d+(u*cos(t)+v*sin(t))*radius)
    f=[(j,(j+1)%k,(j+1)%k+k,j+k) for j in range(k)]
    return mesh(n,p,f,c)
begin('Jalan')
# The 4 m section bends to follow the route spline at runtime.
strip('Crowned asphalt',[(-7.38,-.043),(-6.95,-.017),(-5.78,-.007),(-4.92,-.004),(-4.01,-.007),(-2.46,.001),(-.90,-.003),(0,.003),(.90,-.003),(2.46,.001),(4.01,-.007),(4.92,-.004),(5.78,-.007),(6.95,-.017),(7.38,-.043)],'f3f3ff')
begin('Guard')
for side in [0,1]:
    z=-side*2-.5
    block('Folded post',(.096,.322,z),(.112,.669,.135),'555859')
    block('Spacer',(.058,.56,z),(.169,.19,.16),'454746')
    for y in [.45,.62]:rod('Galvanized bolt',(-.043,y,z),(-.086,y,z),.02,'686c70',6)
    block('Reflector bracket',(.067,.748,z),(.068,.158,.055),'343231')
    block('Retroreflective plate',(.065,.771,z+.03),(.064,.072,.009),'fee49e')
for i,(col,pts) in enumerate([
 ('4d5056',[(.02,.36),(-.076,.422)]),
 ('949ba2',[(-.076,.422),(-.076,.461),(.002,.523)]),
 ('646968',[(.002,.523),(-.076,.585)]),
 ('b3b2a7',[(-.076,.585),(-.076,.626),(.026,.688)]),
 ('d0cebd',[(.026,.688),(.063,.687)]),
 ('777972',[(.063,.687),(.063,.36)])]):
    strip('Galvanized beam %d'%i,pts,col)
begin('Canal')
for z in (-.25,-2.25):
    block('Parapet stanchion',(0,.595,z),(.106,.82,.125),'356263',.014)
    block('Cap',(0,1.019,z),(.119,.047,.144),'dcc779',.009)
    block('Foot',(0,.277,z),(.245,.117,.21),'4e534e',.019)
for y,r,c in [(.43,.028,'324849'),(.63,.028,'405b5a'),(.904,.052,'d09f43')]:
    rod('Canal rail',(0,y,.002),(0,y,-4.002),r,c,8)
begin('Tollway')
strip('Overhead slab',[(-8.42,10.65),(8.42,10.65)],'796c60')
for i in range(-3,4):
    x=i*2.08
    # Precast I girders with upper and lower flanges.
    for s in (-1,1):
        strip('Girder web',[(x+s*w,y) for w,y in [(.73,9.56),(.73,9.75),(.29,9.96),(.29,10.37),(.79,10.65)]],'a39887')
    strip('Girder soffit',[(x-.73,9.56),(x+.73,9.56)],'9e9583')
for s in (-1,1):
    for lo,hi,c in [(10.65,10.77,'756d61'),(10.77,11.32,'e1d7c3'),(11.32,11.64,'1c5778'),(11.64,11.78,'ffb827'),(11.78,12.54,'d7cebd')]:
        strip('Fascia',[(8.42*s,lo),(8.42*s,hi)],c)
    strip('Parapet cap',[(8.42*s,12.48),(8.54*s,12.52),(8.54*s,12.71),(8.04*s,12.71)],'e4ddc7')
    rod('Conduit',(s*7.86,10.38,0),(s*7.86,10.38,-4),.091,'686159',8)
begin('Pier')
block('Footing',(0,.065,0),(5.95,1.38,5.58),'847b6d',.135)
block('Plinth',(0,.863,0),(4.43,.368,3.63),'aca18e',.077)
block('Pier shaft',(0,3.354,0),(3.68,4.73,2.94),'bdb5a8',.16)
for y,h,c in [(1.34,.53,'786f62'),(1.66,.09,'988c79'),(4.03,.48,'24607d'),(4.38,.132,'efa825')]:
    block('Becakayu livery',(0,y,0),(3.708,h,2.974),c,min(.105,h*.41))
profile=[(1.84,5.3),(1.92,5.68),(2.32,6.12),(3.57,6.97),(6.32,7.92),(7.46,8.26),(7.46,9.28)]
ring=[(-x,y) for x,y in profile[::-1]]+profile
for i in range(len(ring)-1):
    x,y=ring[i];u,v=ring[i+1]
    mesh('Hammerhead cantilever',[(x,y,1.47),(u,v,1.47),(u,v,-1.47),(x,y,-1.47)],[(0,1,2,3)],'978d7d')
for s in (-1,1):
    mesh('Formwork',[(x,y,s*1.47) for x,y in ring],[list(range(len(ring)))],'c5bbaa')
    rod('Drainpipe',(s*1.91,.88,.89),(s*1.91,5.46,.89),.09,'696c63')
    rod('Drain bend',(s*1.91,5.46,.89),(s*7.72,8.35,.89),.09,'65665e')
    rod('Downpipe',(s*7.72,8.35,.89),(s*7.72,10.65,.89),.09,'65655e')
    for y in [1.9,3.32,4.99]:
        rod('Pipe clamp',(s*1.91,y,.89),(s*1.91,y+.095,.89),.119,'4b4c48')
block('Cap beam',(0,9.297,0),(15.29,.23,3.15),'d6cbb8',.051)
for i in range(-3,4):
    block('Elastomeric bearing',(i*2.08,9.49,0),(1.21,.165,1.56),'514b47')
begin('Lamp')
tube('Galvanised steel column',(0,0,0),(0,7.37,0),.103,.047,'74736a',10)
block('Inspection port',(0,.858,0),(.274,1.32,.276),'555d60',.041)
path=[(0,7.36),(.04,7.55),(.128,7.68),(.28,7.78),(.46,7.83),(2.04,8.04)]
for (u,v),(x,y) in zip(path,path[1:]):
    rod('Curved neck',(u,v,0),(x,y,0),.049,'7f8180',8)
block('Luminaire',(2.19,8.06,0),(.92,.14,.344),'585854',.065)
block('Diffuser',(2.19,7.98,0),(.782,.073,.281),'fcf6d7',.031)
rod('Maintenance band',(0,2.21,0),(0,2.39,0),.099,'efc336')
begin('Kabel')
tube('Concrete pole',(0,0,0),(0,9.53,0),.17,.081,'635d54',9)
for y in (6.67,7.76,8.85):
    block('Crossbar',(0,y,0),(1.91,.093,.12),'363732')
    for x in (-.76,-.36,.36,.76):
        rod('Insulator',(x,y,0),(x,y+.21,0),.056,'2a393a',6)
for y in (3.2,3.52,4.51):rod('Marker band',(0,y,0),(0,y+.135,0),.156,'c5bca8',8)
block('Distribution box',(.32,4.06,0),(.5,.85,.58),'504f48',.033)
begin('Mahoni')
rng=random.Random(152)
def branch(p,q,r,s,k=7):
    tube('Mahogany',p,q,r,s,rng.choice(['473729','5b4b3c','695540','78654f']),k)
branch((0,-.21,0),(.12,2.94,-.11),.42,.29,11)
branch((.12,2.94,-.11),(-.07,5.31,0),.29,.19,9)
for i in range(9):
    a=i*2.399
    x=cos(a);z=sin(a)
    branch((x*.726,-.115,z*.726),(.07,.83,0),.207,.148,5)
    h=3.15+i*.24
    base=(.03,h,0);mid=(x*1.35,h+.957,z*1.35)
    branch(base,mid,.181,.102)
    for j in [-1,1]:
        edge=(x*2.77-j*z*.928,h+1.55+rng.random()*1.47,z*2.77+j*x*.928)
        branch(mid,edge,.113,.027,5)
begin('Kelapa')
for i in range(9):
    a=i/9;b=(i+1)/9
    tube('Leaning coconut trunk',(.73*a*a,7.04*a-.07,0),(.73*b*b,7.04*b-.07,0),.176-.081*a,.16-.081*b,'84694e' if i%2 else '785e44',8)
for i in range(12):
    a=i*2.4;u,v=cos(a),sin(a)
    h=1.83-(i%4)*.57;span=2.08+.31*(i%3)
    for j in range(10):
        t=j/10
        def leaf(f):return (.73+span*u*f,6.97+h*f+2.42*f*(1-f)-.96*f*f,span*v*f)
        x,y,z=leaf(t);l,m,n=leaf(t+.1)
        width=.42*sin(pi*(.07+t))**.65
        for s in (-1,1):
            tip=(x-s*v*width+u*.284,y-width*.836,z+s*u*width+v*.284)
            mesh('Pinna',[(x,y,z),(l,m,n),tip],[(0,1,2)],rng.choice(['60712f','778644','597137','405e32','8d9744']))
# Put every module in an editable street assembly with hidden offsets only on export.
scene.unit_settings.system='METRIC'
layout={'Tollway':(15,0,0),'Pier':(15,0,-2),'Guard':(-7.36,0,0),'Canal':(7.85,0,0),'Lamp':(-7.88,0,0),'Kabel':(-10,0,-4),'Mahoni':(-9,0,-9),'Kelapa':(9,0,-6)}
for g in bpy.data.collections:
    for o in g.objects:o.location+=pt(layout.get(g.name,(0,0,0)))
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art'/'Kalimalang.blend'),compress=True)
for g in bpy.data.collections:
    for o in g.objects:o.location-=pt(layout.get(g.name,(0,0,0)))
bpy.context.view_layer.update()
exec(kit[kit.index('deps=bpy.context.evaluated_depsgraph_get()'):].replace('bekasi-meshes.json','corridor-meshes.json'))
