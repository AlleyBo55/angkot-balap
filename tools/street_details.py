"""Finish truss, signal heads, wayfinding, kerbs and roadside flags in Blender."""
from pathlib import Path
from math import sin, cos, pi
kit=Path(__file__).with_name("bekasi.py").read_text()
exec(kit[:kit.index("begin('Bumper')")])
def surface(n,points,faces,color):
    data=bpy.data.meshes.new(n)
    data.from_pydata([tuple(pt(p)) for p in points],[],faces)
    data.update()
    return finish(bpy.data.objects.new(n,data),n,color)
begin('FinishTruss')
for side in (-1,1):
    x=side*7.25
    block('Ballast',(x,.193,0),(.62,.407,1.28),'5f5a54',.045)
    for z in (-.459,.459):
        rod('Scaffold leg',(x,.24,z),(x,7.68,z),.102,'343440',8)
        for j in range(5):
            y=.54+j*.55
            rod('Impact pad',(x,y,z),(x,y+.549,z),.15,'ffbb14' if j%2 else '151727',8)
    for j in range(8):
        rod('Diagonal',(x,j+.31,(-1)**j*.459),(x,j+1.22,-(-1)**j*.459),.045,steel,6)
    for y in (5.356,7.627):
        rod('Top rail',(-7.25,y,side*.459),(7.25,y,side*.459),.087,chrome,8)
    for i in range(10):
        rod('Brace',(-7.25+i*1.45,6.5+1.1*(-1)**i,side*.459),(-7.25+(i+1)*1.45,6.5-1.1*(-1)**i,side*.459),.044,steel,6)
    for i in range(3):
        z=.636
        block('Marshal housing',(side*(4.23+i*1.1),5.24,0),(.935,.25,.387),'212532',.054)
        block('Finish strobe',(side*(4.23+i*1.1),5.24,.175),(.81,.151,.099),'ffe3a3',.021)
    for i in range(5):
        for j in range(4):
            block('Checkered pennant',(side*(4.49+.474*i),5.791+j*.478,.602),(.475,.478,.02),'10131a' if (i+j)%2 else 'f1f3ed')
block('Canvas banner',(0,6.51,.54),(13.9,1.92,.093),'161327')
for y in (5.42,7.60):block('Amber trim',(0,y,.57),(14.17,.148,.083),'f9b413')
begin('Sinyal')
rod('Traffic pole',(0,.05,0),(0,5.72,0),.09,'3c4748')
rod('Jib',(0,5.62,0),(3.37,5.62,0),.078,'5b6866')
rod('Arm brace',(.02,4.85,0),(1.08,5.6,0),.049,'3d4547')
for i in range(5):
    rod('Markings',(0,.11+i*.34,0),(0,.45+i*.34,0),.116,'ebb122' if i%2 else '252825')
block('Controller',(-.16,1.86,0),(.32,.55,.34),'868985',.036)
for x,y in ((3.13,4.93),(.31,3.43)):
    block('Signal box',(x,y,0),(.55,1.49,.34),'141722',.077)
    block('Back plate',(x,y,-.146),(.64,1.62,.076),'e2daac',.025)
    for i,c in enumerate(('75ff93','47311c','461a1d')):
        dy=y+(i-1)*.44
        rod('Seal',(x,dy,.155),(x,dy,.183),.193,'34352e',12)
        rod('Signal lens',(x,dy,.181),(x,dy,.202),.157,c,14)
        points=[(x+.207*cos(t*pi/10),dy+.207*sin(t*pi/10),z) for t in range(11) for z in (.139,.394)]
        surface('Lens hood',points,[(i,i+1,i+3,i+2) for i in range(0,20,2)],'202422')
begin('Chevron')
rod('Steel bollard',(0,.1,0),(0,2.47,0),.063,'6d6d66',8)
block('Retroreflective backing',(0,2,0),(2.51,1.15,.096),'141519',.047)
for i in (-1,1):
    block('Clamp',(0,2+i*.31,-.068),(.2,.12,.074),'696b6c')
    block('Band',(0,.8+i*.148,0),(.144,.094,.15),'ffbd34')
begin('MerahPutih')
for i,c in enumerate(('efefe8','c10b17')):
    points=[]
    for j in range(12):
        u=j/11
        for v in range(2):points.append((1.23*u,4.95+(i+v)*.401-u*.13+.065*sin(6*u),.122*sin(9*u)*u))
    surface('Flag cloth',points,[(j,j+2,j+3,j+1) for j in range(0,22,2)],c)
for name,c in (('KanstinPutih','d6d4ca'),('KanstinHitam','383837')):
    begin(name)
    for i in range(4):
        block('Kerbstone',(.28,.107,-.5-i),(.56,.284,.994),c,.021).modifiers[0].segments=1
        for z in (-.36,.36):block('Drain slit',(-.002,.042,-.5-i+z),(.012,.031,.124),'161616')
layout={'FinishTruss':(0,0,-14),'Sinyal':(-7.85,0,0),'Chevron':(7.45,0,-4),'MerahPutih':(-7.77,0,-6),'KanstinHitam':(7.39,0,0),'KanstinPutih':(7.39,0,-4)}
for g in bpy.data.collections:
    for o in g.objects:o.location+=pt(layout[g.name])
scene.unit_settings.system='METRIC'
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art'/'StreetDetails.blend'),compress=True)
for g in bpy.data.collections:
    for o in g.objects:o.location-=pt(layout[g.name])
bpy.context.view_layer.update()
exec(kit[kit.index('deps=bpy.context.evaluated_depsgraph_get()'):].replace('bekasi-meshes.json','street-details.json'))
