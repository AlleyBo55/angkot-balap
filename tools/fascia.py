"""Rebuild Espass fittings with Blender --background --factory-startup --python tools/fascia.py."""
import ast, bpy, math, json
from pathlib import Path
from math import sin,cos,pi,sqrt
root=Path(__file__).resolve().parents[1]
import sys
sys.path.insert(0,str(root/'tools'))
from coachwork import form_panels
from lamp_pack import pack_lights
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
# Reuse the exact transverse stations without triggering the fleet export.
tree=ast.parse((root/'tools/fleet.py').read_text())
tree.body=[n for n in tree.body if
  isinstance(n,ast.FunctionDef) and n.name in ('mix','cap','profile','taper') or
  isinstance(n,ast.Assign) and isinstance(n.targets[0],ast.Name) and n.targets[0].id in ('van','espass','widths','radii')]
exec(compile(tree,'fleet.py','exec'))
family='van'
sections=taper(espass)

def begin(name):
    global group,rear
    rear=name=='Hatch01'
    group=bpy.data.collections.new(name)
    scene.collection.children.link(group)

def lamp_standoff(a,b,t,s,x,y,z,depth,extension):
    # Project lens glass, bezel, grille and trim along the instantaneous
    # plan normal on each coach. A constant forward offset used to bury
    # the outermost ribs in the metal as the panel turned into the flank.
    r=[mix(u,v,t) for u,v in zip(a,b)]
    lo=cap(r,max(-1,s-.001),False)
    hi=cap(r,min(1,s+.001),False)
    nx,nz=hi[2]-lo[2],hi[0]-lo[0]
    size=math.hypot(nx,nz)
    return x+depth*nx/size,-z+depth*nz/size-extension,y

def bumper_sweep(x,forward):
    # Maintain the central number-plate mounting and the existing arch
    # clearance. Wrap every lens and grille fastener with the bumper.
    amount={'classic':.041,'long':.049,'futura':.064,'modern':.078,
            'kapsul':.087,'apv':.089}[family]
    roll=max(0,(abs(x)-.277)/.704)
    blend=max(0,min(1,(forward-1.972)/.204))
    return forward-amount*roll*roll*blend*blend*(3-2*blend)

def xyz(u,v,depth):
    # Bilinear surface interpolation from the actual atlas pixel positions.
    k=0 if rear else 3
    i=next(j for j,row in enumerate(sections[1:]) if row[k]<=v)
    a,b=sections[i:i+2]
    t=(a[k]-v)/(a[k]-b[k])
    l,h=[mix(a[k+n],b[k+n],t) for n in (1,2)]
    # The texture extends a few pixels beyond the narrow upper shoulder.
    # Compress just the outer housing to follow the actual body edge.
    if rear and u<96:u=mix(l-11,96,(u-47)/49)
    elif not rear and u<706:u=mix(l-14,706,(u-680)/26)
    extension=max(0,l-u)*.0035
    s=((u-l)/(h-l)*2-1)*(1 if rear else -1)
    s=max(-1,min(1,s))
    j=next(j for j,w in enumerate(widths[1:]) if w>=s)
    c,d=widths[j:j+2]
    def sample(row):
        return [mix(m,n,(s-c)/(d-c)) for m,n in zip(cap(row,c,rear),cap(row,d,rear))]
    x,y,z=[mix(m,n,t) for m,n in zip(sample(a),sample(b))]
    if not rear and v>=314:return lamp_standoff(a,b,t,s,x,y,z,depth,extension)
    # Project the return lip outwards as the lamp wraps into the flank.
    edge=max(0,abs(s)-.86)/.14
    delta=depth*(1-.73*edge**3)-extension
    return (x+math.copysign(depth*edge,x),-z+(-delta if rear else delta),y)

def palette(c):
    mat=bpy.data.materials.get(c)
    if not mat:
        mat=bpy.data.materials.new(c)
        mat.diffuse_color=[(n/255)**2.2 for n in bytes.fromhex(c)]+[1.]
    return mat

def grid(name,rows,color,mirror=False,smooth=False,glass=False):
    w=len(rows[0])
    faces=[];colors=[]
    for j in range(len(rows)-1):
        for i in range(w-1):
            a=j*w+i
            faces.append((a,a+w,a+w+1,a+1))
            colors.append(color(i,j) if callable(color) else color)
    points=[xyz(*p) for row in rows for p in row]
    for side in ([1,-1] if mirror else [1]):
        mesh=bpy.data.meshes.new(name)
        if glass:mesh["lamp_glass"]=True
        mesh.from_pydata([(side*x,y,z) for x,y,z in points],[],faces if side==1 else [f[::-1] for f in faces])
        mats=list(dict.fromkeys(colors))
        for c in mats:mesh.materials.append(palette(c))
        for poly,c in zip(mesh.polygons,colors):
            poly.material_index=mats.index(c);poly.use_smooth=smooth
        mesh.update()
        group.objects.link(bpy.data.objects.new(name,mesh))

def stroke(name,path,r,c,mirror=False):
    # Paths run along u or v, with varying stand-off at each joint.
    rows=[]
    for i,(u,v,z) in enumerate(path):
        a,b=path[max(i-1,0)],path[min(i+1,len(path)-1)]
        du,dv=b[0]-a[0],b[1]-a[1]
        span=math.hypot(du,dv)
        rows.append([(u+dv*r*k/span,v-du*r*k/span,z+h) for k,h in ((-1,0),(-.66,.003),(.66,.003),(1,0))])
    # Row direction follows the stroke. Columns point to its left.
    grid(name,rows,c,mirror,True)

def oval(name,x,y,w,h,z,c,r=1.35,mirror=False,n=24):
    stroke(name,[(x+w*cos(2*pi*i/n),y+h*sin(2*pi*i/n),z) for i in range(n+1)],r,c,mirror)

def badge(x,y,offset=0):
    lens('GEO-Hatch medallion',x-20,x+20,y-12,y+12,9,5,['292e31'],.014+offset,r=11,
         mirror=False,flute=False,base=0.,crown=.001)
    oval('Enamel seal',x,y,20,12,.008+offset,'2a2523',2.8)
    oval('Polished oval',x,y,20,12,.015+offset,'d2d3ca',1.9)
    stroke('Wing',[(x-14,y-5,.014+offset),(x+14,y-1,.014+offset),(x-6,y+8,.014+offset),(x-14,y-5,.014+offset)],1.4,'d3d3c9')

def plate(x,y,w,h):
    # Preserve the registration and expiry date on the paint sheet.
    for u in (x-w,x+w):
        stroke('Plate frame',[(u,y-h,.008),(u,y,.008),(u,y+h,.008)],1.9,'252327')
    for v in (y-h,y+h):
        stroke('Plate frame',[(x-w+w*i/3,v,.008) for i in range(7)],1.8,'343338')
    stroke('Folded edge',[(x-w+w*i/3,y-h,.013) for i in range(7)],.55,'7b7872')

def wiper_seats(u,v,x,y,blade):
    # Both sides of the glazing follow the same rake as the coach. Seat
    # the raised arm on its spindle and the blade on the glass itself.
    for name,cx,cy,r,base,tip in [('Spindle stem',u,v,3.6,-.002,.028),
                                ('Blade clip',x,y,2.2,.008,.036)]:
        grid('GEO-'+name,[[(cx+r*cos(i*pi/4),cy+r*sin(i*pi/4),d) for i in range(9)]
             for d in (base,tip)],'202326',smooth=True)
    grid('GEO-Wiper edge',[[(a,b,d*k) for a,b,d in blade] for k in (-.12,1)],'171919',smooth=True)

def wiper(u,v,x,y,angle):
    oval('Spindle seal',u,v,6,6,.012,'101217',2.8,n=12)
    oval('Pressed nut',u,v,3,3,.019,'656361',2,n=8)
    arm=[(mix(u,x,t),mix(v,y,t)-2*sin(pi*t),.024+.008*t) for t in (0,.35,.7,1)]
    stroke('Spring arm',arm,2.8,'272a2f')
    stroke('Arm highlight',[(a,b-1.8,c+.004) for a,b,c in arm],.55,'626369')
    blade=[(x+t*69,y+t*angle+2.1*t*t,.010) for t in [i/4 for i in range(-4,5)]]
    wiper_seats(u,v,x,y,blade)
    stroke('Squeegee',blade,1.8,'121317')
    for s in (-1,1):
        stroke('Wiper yoke',[(x+t*s*61,y+t*s*angle-1.8,.033-t*.02) for t in (0,.35,.8,1)],1.35,'303136')

# The glass is represented by prism facets and a recessed reflector gradient.
# No transparency pass or texture lookup is needed in the game.
def fold(name,rows,depth,color,mirror=False):
    # Follow the actual profile, including the rolled corners. The inward
    # edge buries in its support, so no daylight is visible in side views.
    loop=rows[0]+[line[-1] for line in rows[1:-1]]+rows[-1][::-1]
    loop.extend(line[0] for line in rows[-2::-1])
    grid('GEO-'+name+' return',[loop,[(u,v,depth) for u,v,_ in loop]],color,mirror)

def intake_rib(samples,y,r):
    # Fold the narrow centre blade down on both sides and at the two
    # ends, including the end seen in silhouette behind the front plate.
    profile=((-1,.001),(-.96,.014),(-.66,.017),(.66,.017),(.96,.014),(1,.001))
    span=[samples[0]-1,*samples,samples[-1]+1]
    grid('GEO-Intake rib',[[(u,y+r*f,d if samples[0]<=u<=samples[-1] else .001)
                           for f,d in profile] for u in span],'404248',True,True)

def lens(name,u0,u1,v0,v1,n,m,colors,z,tilt=0,r=4,mirror=True,flute=True,base=None,crown=.006):
    rows=[]
    for j in range(m+1):
        t=j/m
        row=[]
        for i in range(n+1):
            s=i/n
            edge=min(t,1-t)*(v1-v0)
            inset=r-sqrt(max(0,r*r-max(0,r-edge)**2))
            u=mix(u0+inset,u1-inset,s)+tilt*t
            dome=sin(pi*s)*sin(pi*t)
            if flute:
                # Bow the reflector cover in both axes. Round its raised
                # sealing lip and terminate the ribs beneath that lip.
                edge=2*max(abs(s-.5),abs(t-.5))
                depth=z+.009*(4*s*(1-s))*(4*t*(1-t))
                depth+=.0024*math.exp(-((edge-.84)/.11)**2)
                depth+=.0014*(i%2)*min(1,(1-edge)*7)
            else:
                depth=z+crown*dome
            row.append((u,mix(v0,v1,t),depth))
        rows.append(row)
    def shade(i,j):
        a=(i+.5)/n;b=(j+.5)/m
        if name in ('Halogen reflector','Amber side flasher'):
            # Pressed lenses scatter the top half of the silver reflector
            # into long alternating flutes. Keep the marker much warmer.
            x,y=a*2-1,b*2-1
            radius=math.hypot(x*1.38,y)
            glint=lambda d,w:math.exp(-(d/w)**2)
            light=.48+.09*cos(i*pi*.5)+.045*sin(i*3.2)
            light+=.165*glint(radius-.79,.135)-.128*glint(radius-.41,.13)
            light+=.255*glint(y+.61-x*x*.15,.135)+.225*glint(y-.64+x*x*.19,.16)
            light+=.325*glint(x,.28)*glint(y,.15)-.15*max(0,(max(abs(x),abs(y))-.82)/.18)
            k=max(0,min(1,light))
            if name=='Amber side flasher':
                return bytes((round(83+159*k),round(46+148*k),round(18+112*k))).hex()
            return bytes((round(51+194*k),round(46+191*k),round(36+177*k))).hex()
        value=.24+.56*math.exp(-((a-.51)**2*10+(b-.47)**2*10))
        if flute:
            # Fine vertical ribs over a shaded reflector. The low filament
            # glints slightly above centre, just below the silvered rim.
            value+=.052*(i%2)-.18*(i in (0,n-1))
            value+=.18*math.exp(-((b-.225)*15)**2)
            if j==m-1:value-=.11
        return colors[max(0,min(len(colors)-1,int(value*len(colors))))]
    grid(name,rows,shade,mirror,True,glass=flute)
    if base is not None:fold(name,rows,base,'232529',mirror)
    return rows

def espass_lamps():
    # Measured along the curved wing. Near the side return a millimetre
    # of projected width can span several millimetres of the indicator.
    arc=[(0,684),(12,688.4),(24,692),(36,696),(58,706),(80,726),(112,756),(160,804)]
    n,m,split=46,16,16
    def cover(i,j,inset,depth):
        s,t=i/n,j/m
        x,y=s*160,t*68
        # The Espass has a long round sweep above the reflector and a
        # smaller radius at its lower inner tip beside the grille slot.
        r=(12 if t<.5 else 21) if s<.5 else (35 if t<.5 else 13)
        dx=max(0,r-min(x,160-x))
        dy=max(0,r-min(y,68-y))
        x+=math.copysign(dx*(1-sqrt(1-.5*(dy/r)**2)),.5-s)
        y+=math.copysign(dy*(1-sqrt(1-.5*(dx/r)**2)),.5-t)
        x=mix(inset,160-inset,x/160)
        y=mix(inset,68-inset,y/68)
        a,b=next((a,b) for a,b in zip(arc,arc[1:]) if x<=b[0])
        u=mix(a[1],b[1],(x-a[0])/(b[0]-a[0]))+7*s*y/68
        v=354+y-4*sin(pi*s)+2*s
        return u,v,depth

    # The outer rubber bead turns into the sheet metal. Its last loop
    # shares every sample with the edge of the prismatic glass.
    edge=[(i,0) for i in range(n)]+[(n,j) for j in range(m)]
    edge+=[(n-i,m) for i in range(n)]+[(0,m-j) for j in range(m)]+[(0,0)]
    rim=[(0,-.004),(.6,.012),(2,.019),(3.4,.017),(4.3,.018)]
    rubber=['191b1c','2a2826','171718','95876c']
    grid('GEO-Wrapped lamp seal',[[cover(i,j,r,d) for i,j in edge] for r,d in rim],
         lambda i,j:rubber[j],True,True)
    def lens_point(i,j):
        # The indicator and headlamp share a flange but each has its
        # own crown, ending at the narrow separator between the bowls.
        s=i/split if i<=split else (i-split)/(n-split)
        t=j/m
        h=16*s*(1-s)*t*(1-t)
        return cover(i,j,rim[-1][0],rim[-1][1]+.011*h+.0016*(i%2)*min(1,5*h))
    def reflector(i,j):
        amber=i<split
        x=2*(i/split if amber else (i-split)/(n-split))-1
        y=2*j/m-1
        radius=math.hypot(x*(1 if amber else 1.66),y)
        def glint(d,w):return math.exp(-(d/w)**2)
        k=.405+.072*cos(i*pi*.5)+.038*sin(i*2.7)
        k+=.19*glint(radius-.78,.15)-.12*glint(radius-.42,.15)
        k+=.25*glint(y+.66-x*x*.18,.14)+.19*glint(y-.62+x*x*.18,.16)
        k+=.41*glint(x,.23)*glint(y,.18)-.17*max(abs(x),abs(y))**6
        k=max(0,min(1,k))
        tint=(89+153*k,52+149*k,23+114*k) if amber else (52+191*k,46+184*k,35+166*k)
        return (*[c/255 for c in tint],1.)
    # Keep the reflector gradient on the vertices so the light scatters
    # continuously across the ribs, even in the packed game geometry.
    glass=palette('af956f')
    glass.use_nodes=True
    nodes=glass.node_tree.nodes
    color=nodes.new('ShaderNodeVertexColor')
    color.layer_name='Reflector'
    glass.node_tree.links.new(color.outputs[0],nodes.get('Principled BSDF').inputs['Base Color'])
    grid('GEO-Fluted combination lamp',[[lens_point(i,j) for i in range(n+1)] for j in range(m+1)],
         glass.name,True,True,glass=True)
    for lamp in group.objects:
        if lamp.active_material!=glass:continue
        tones=lamp.data.color_attributes.new(name='Reflector',type='BYTE_COLOR',domain='POINT')
        for k,point in enumerate(tones.data):
            point.color_srgb=reflector(k%(n+1),k//(n+1))
    stroke('GEO-Indicator partition',[lens_point(split,j) for j in range(m+1)],.78,'554630',True)

begin('Fascia01')
espass_lamps()
# The early Espass has a painted nose above a shallow black slot. The
# central medallion sits on the bonnet itself, clear of the grille.
lens('GEO-Narrow air slot',812,1062,396,419,26,6,['13161a','202326'],.007,0,7,False,False,base=-.003)
for u in (838,888,986,1036):
    stroke('GEO-Radiator stay',[(u,397,.014),(u,418,.014)],1.2,'393a3b')
for v,r,c,d in ((396,1.2,'344348',.009),(405,2.1,'636e70',.017),
                (404,.94,'c2cbca',.019),(418,1.,'424a4b',.009)):
    stroke('GEO-Grille bead',[(u,v,d) for u in range(816,1059,11)],r,c)
lens('GEO-Badge pad',924,950,357,375,12,6,['202a2d','3a4243'],.016,0,9,False,False,base=-.002,crown=.001)
oval('GEO-Espass emblem',937,366,13,9,.016,'c8ccca',1.45)
stroke('GEO-Emblem wing',[(928,362,.017),(946,365,.017),(933,372,.017),(928,362,.017)],1.42,'dadee1')
# The plate is offset from the bonnet centre. Leave the folded edge clear on both sides.
for v in (477,490,506,522):
    stroke('Lower intake rib',[(u,v,.009) for u in range(741,852,9)],1.7,'343639',True)
for u in (748,799,844):
    stroke('Inlet brace',[(u,475,.007),(u,503,.007),(u,525,.007)],1.1,'232729',True)

plate(941,503,81,28)
wiper(762,267,902,239,-4)
wiper(942,262,1072,240,-2)

begin('Hatch01')
lens('Lamp housing',48,96,285,423,14,9,['1d181a','2d2929'],.009,-2,9,True,False)
lens('Indicator',53,91,290,323,10,6,['5a280d','783410','9c4315','ba581b','e17527','ffa24a'],.023,-1)
lens('Reverse lamp',52,91,325,354,10,6,['51483e','756a5e','948574','b69f82','d1bba3','eadbc0'],.023,-1)
lens('Stop and tail',51,92,356,418,12,12,['430811','690711','910911','aa0713','ce141f','fa2b32','ff8051'],.024,-1)
for v in (324,355):
    stroke('Partition',[(u,v,.024) for u in (51,54,58,65,76,90)],1.2,'31272b',True)
stroke('Lamp surround',[(94,287,.015),(96,308,.016),(96,347,.015),(95,399,.016),(94,421,.015)],1.42,'1b2022',True)
stroke('Tailgate seam',[(100,278,.005),(99,319,.006),(98,378,.006),(97,433,.005),(98,463,.005),(105,471,.005),(146,472,.006)],1.1,'263638',True)
stroke('Hatch lower bead',[(u,472,.006) for u in range(144,501,12)],1.5,'2a3639')
stroke('Hatch seal',[(u,253+.003*(u-322),.006) for u in range(111,528,11)],1.25,'24272a')
for v in (367,383,399,411):
    stroke('Lens bead',[(u,v,.029) for u in (56,60,64,68,76,82,89)],.46,'a62f2c',True)
stroke('Lens reflection',[(59,298,.034),(58,318,.034)],.78,'e99b62',True)
stroke('Lens reflection',[(56,364,.035),(56,390,.035),(55,409,.035)],.78,'ef5150',True)
plate(321,389,82,28)
badge(322,298)
lens('Handle pad',202,439,334,360,15,4,['131418','27252a'],.009,0,6,False,False)
lens('Moulded pull',204,437,335,357,15,4,['292729','363539','414045'],.024,0,6,False,False,base=0.)
stroke('Handle highlight',[(u,339,.030) for u in range(211,436,14)],.85,'898682')
stroke('Latch',[(271,357,.027),(317,357,.029),(366,357,.027)],1.1,'101016')
oval('Barrel lock',470,420,5,5,.011,'b5b6b1',1.4,n=12)
stroke('Keyway',[(470,417,.013),(470,423,.013)],.95,'141415')
wiper(386,268,278,232,2)

for module in bpy.data.collections:form_panels(module,'van')
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.shading.color_type='MATERIAL'
        area.spaces.active.region_3d.view_distance=5
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/FasciaStock.blend'),compress=True)
data={}
for group in bpy.data.collections:
    pack_lights(data,group)
(root/'src/fascia-meshes.json').write_text(json.dumps(data,separators=(',',':')))
