"""Editable cross sections for the KH Noer Ali rail crossing.
Blender --background --factory-startup --python tools/summarecon.py
The race stitches the sections along its curved road spline, in metres.
"""
from pathlib import Path
from math import pi, sin, cos
kit=Path(__file__).with_name('bekasi.py').read_text()
exec(kit[:kit.index("begin('Bumper')")])
bpy.context.preferences.filepaths.save_version=0

# The canopy turns in at the shoulders, with a gently crowned centre.
# Match this profile to the woven screen coordinates in summarecon.js.
def profile():
    half=[(8.12,.78),(8.12,3.28)]
    for i in range(1,11):
        a=(pi/2-.235)*i/10
        half.append((4.74+3.38*cos(a),3.28+3.38*sin(a)))
    for i in range(1,7):
        t=i/6
        x=half[11][0]*(1-t)
        half.append((x,7.23-.02167*x*x))
    return [(-x,y) for x,y in half]+list(reversed(half[:-1]))

def sweep(name,points,cross,col,r=0):
    # Cross section points are radial offsets and depths. A single ring
    # per station gives continuous mitres with no capped rod intersections.
    verts=[];faces=[];n=len(cross)
    for i,(x,y) in enumerate(points):
        a,b=points[max(0,i-1)],points[min(i+1,len(points)-1)]
        dx,dy=b[0]-a[0],b[1]-a[1]
        length=math.hypot(dx,dy)
        for j,(out,z) in enumerate(cross):
            verts.append(pt((x-out*dy/length,y+out*dx/length,z))[:])
            if i:
                k=i*n+j;l=i*n+(j+1)%n
                faces.append((l-n,k-n,k,l))
    faces.extend([tuple(range(n)),tuple(reversed(range(len(verts)-n,len(verts))))])
    data=bpy.data.meshes.new(name)
    data.from_pydata(verts,[],faces)
    data.update()
    import bmesh
    bm=bmesh.new();bm.from_mesh(data)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
    bm.to_mesh(data);bm.free()
    return finish(bpy.data.objects.new(name,data),name,col,r)

def section(low,high,z0,z1):
    return [(low,z0),(high,z0),(high,z1),(low,z1)]
arch=profile()
begin('SummareconLamp')
# The light standards on the northbound approach bow away from the
# lanes, returning at the tip. See KartaView 766637822 and 766637918.
mast=[(-.86*sin(pi*i/24)+.26*i/24,10.7*i/24) for i in range(25)]
sweep('Curved standard',mast,section(-.078,.078,-.065,.065),'939b9e')
block('Stanchion base',(0,.11,0),(.31,.24,.38),'535758',.03)
for x in (-.115,.115):
    for z in (-.132,.132):
        rod('Anchor bolt',(x,.225,z),(x,.27,z),.026,'9a9d9a',6)
rod('Lantern arm',(.025,9.96,0),(1.44,9.98,0),.05,'707676')
block('Slimline lantern',(1.53,9.98,0),(.89,.13,.34),'4f5659',.045)
block('Opal lens',(1.53,9.904,0),(.78,.05,.29),'fff6c9',.02)
begin('SummareconFin')
sweep('Fluted median fin',[(0,0),(0,9)],section(-.146,.146,-.197,.197),'babab3',.025)
for z in (-.198,.198):
    block('Brushed face',(0,4.48,z),(.24,8.91,.019),'d4d3c9',.006)
    for y in (2.25,4.5,6.75):
        block('Joint',(0,y,z),(.289,.029,.023),'5e6466')
block('Anchor plate',(0,.049,0),(.46,.096,.51),'626465',.018)
begin('SummareconRib')
sweep('Rolled web',arch,section(-.08,.12,-.055,.055),'78858a')
for out in (-.1,.13):
    sweep('Stainless flange',arch,section(out-.021,out+.021,-.14,.14),'d6dbd2')
for side in (-1,1):
    x=8.12*side
    block('Bearing pedestal',(x,1.19,0),(.46,.77,.6),'abb0a9',.048)
    block('Anchor shoe',(x,1.61,0),(.53,.07,.65),'595e62')
    for z in (-.237,.237):
        rod('Stud',(x-.20*side,1.64,z),(x-.20*side,1.701,z),.042,'a6a5a4',6)
begin('SummareconLED')
sweep('Flush strip',arch[1:-1],section(-.131,-.045,.142,.15),'ffffff')
sweep('Inboard diffuser',arch[1:-1],section(-.133,-.126,-.12,.13),'ffffff')

begin('SummareconPortal')
sweep('Wrapped collar',arch,section(-.24,.28,-.42,.42),'c1c5bd',.04)
# Individual letters mounted clear of the top chord, not a billboard.
for i in range(-8,9):
    x=i*.765
    block('Letter post',(x,7.43-.02167*x*x,.19),(.044,.61,.042),'52524a')
begin('SummareconLetters')
font=bpy.data.curves.new('Anodized letters','FONT')
font.body='SUMMARECON BEKASI'
font.space_character=1.085
font.align_x='CENTER'
font.align_y='CENTER'
font.resolution_u=5
font.extrude=.044
font.bevel_depth=.014
font.bevel_resolution=1
obj=finish(bpy.data.objects.new('Raised gold script',font),'Raised gold script','855942')
bpy.context.view_layer.objects.active=obj
obj.select_set(True)
bpy.ops.object.convert(target='MESH')
letters=bpy.context.object
vertices=letters.data.vertices
x0=min(v.co.x for v in vertices);x1=max(v.co.x for v in vertices)
y0=min(v.co.y for v in vertices);y1=max(v.co.y for v in vertices)
for v in vertices:
    x=((v.co.x-x0)/(x1-x0)-.5)*14.15
    y=7.52-.02167*x*x+(v.co.y-y0)/(y1-y0)*1.13
    v.co=pt((x,y,.19+v.co.z*1.8))
letters.data.update()

bpy.ops.wm.save_as_mainfile(filepath=str(root/'art'/'Summarecon.blend'),compress=True)
exec(kit[kit.index('deps=bpy.context.evaluated_depsgraph_get()'):].replace('bekasi-meshes.json','summarecon-meshes.json'))
