"""Indonesian 2012–14 Avanza G, before the facelift. Rebuild with
blender -b --factory-startup -P tools/avanza.py.
4.140 x 1.660 x 1.695 m, 2.655 m wheelbase, 185/70R14.
https://www.mobil123.com/dijual/toyota-avanza-g-dki-jakarta-tanjung-duren/8334708
Working coordinates (x right, y up, z aft) are converted to Blender Z up.
"""
import bpy, math, struct, json, base64
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
bpy.context.scene.unit_settings.system='METRIC'
silver='bcc1c6'
chrome='dce1e7'
glass='25384c'
rubber='141619'
trim='303338'
seam='52585b'
lamp='ee161c'
lens='f8fbff'
amber='e88730'
wheelbase=(-1.315,1.340)
def collection(name):
    global batch
    batch=bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(batch)
def mesh(name,pts,faces,col,smooth=False):
    name='GEO-'+name
    data=bpy.data.meshes.new(name)
    # Stretch only the bumper overhangs, leaving the axle centres intact.
    if batch.name=='AvanzaG':
        pts=[(x*1.0134,y+.010*max(0,(y-1)/.685),
              z+.035*max(-1,min(1,(z+1.75)/.26)) if z<-1.75 else
              z+.035*max(0,min(1,(z-1.79)/.24))) for x,y,z in pts]
    data.from_pydata([(x,-z,y) for x,y,z in pts],[],faces)
    data.update()
    obj=bpy.data.objects.new(name,data)
    batch.objects.link(obj)
    mat=bpy.data.materials.get(col)
    if not mat:
        mat=bpy.data.materials.new(col)
        mat.diffuse_color=tuple((v/255)**2.2 for v in bytes.fromhex(col))+(1,)
        mat.metallic=.69 if col==silver else .93 if col==chrome else .86 if col==glass else .04
        mat.roughness=.062 if col==glass else .68 if col in (rubber,trim) else .198 if col==silver else .11 if col==chrome else .25
        mat.use_nodes=True
        shader=mat.node_tree.nodes.get('Principled BSDF')
        shader.inputs['Base Color'].default_value=mat.diffuse_color
        shader.inputs['Roughness'].default_value=mat.roughness
        shader.inputs['Metallic'].default_value=mat.metallic
        if col in (silver,chrome,lamp,lens,glass):
            shader.inputs['Coat Weight'].default_value=.36
    data.materials.append(mat)
    if smooth:
        for f in data.polygons:f.use_smooth=len(f.vertices)==4
    return obj
def sheet(name,rows,col,wrap=False,smooth=True,flip=False):
    n=len(rows[0])
    assert all(len(row)==n for row in rows),name
    faces=[]
    for j in range(len(rows)-1):
        for i in range(n if wrap else n-1):
            a,b=j*n+i,j*n+(i+1)%n
            faces.append((a,b,b+n,a+n))
    if flip:faces=[face[::-1] for face in faces]
    return mesh(name,[p for row in rows for p in row],faces,col,smooth)
def box(name,x,y,z,w,h,d,col):
    pts=[(x+w*i/2,y+h*j/2,z+d*k/2) for i in (-1,1) for j in (-1,1) for k in (-1,1)]
    return mesh(name,pts,[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],col)
def rod(name,a,b,r,col,n=6):
    u,v=Vector(a),Vector(b)
    axis=(v-u).normalized()
    e=axis.orthogonal().normalized()
    f=axis.cross(e)
    pts=[p+r*(e*math.cos(math.tau*i/n)+f*math.sin(math.tau*i/n)) for p in [u,v] for i in range(n)]
    return mesh(name,pts,[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]+[tuple(reversed(range(n))),tuple(range(n,2*n))],col,True)
def strip(name,pts,r,col):
    for a,b in zip(pts,pts[1:]):rod(name,a,b,r,col,4)

collection('AvanzaG')
# Stamped shell at shoulder, belt line, glass and roof. Each end has its
# own crown and a radiused return from the centreline onto the side.
# The front lamps sit on the near-vertical nose, then the bonnet breaks
# back sharply into a low crown. A shoulder bead runs into the D pillar.
levels=[
 (.700,.805,-1.976,1.981),(.747,.807,-1.969,1.984),(.806,.807,-1.947,1.985),
 (.851,.808,-1.926,1.985),(.878,.808,-1.899,1.983),(.902,.808,-1.855,1.982),
 (.934,.807,-1.757,1.979),(.967,.805,-1.609,1.977),
 (.998,.803,-1.459,1.973),(1.018,.801,-1.337,1.971),
 (1.039,.799,-1.215,1.967),(1.078,.794,-1.114,1.960),
 (1.136,.786,-1.029,1.947),(1.258,.764,-.865,1.908),
 (1.366,.738,-.716,1.851),(1.480,.709,-.557,1.762),
 (1.536,.692,-.477,1.711),(1.570,.677,-.426,1.674),
 (1.601,.657,-.370,1.630),(1.628,.628,-.312,1.568),
 (1.650,.590,-.239,1.490),(1.667,.528,-.148,1.393),
 (1.679,.400,-.037,1.284),(1.685,.256,.081,1.186)]
bumpers=[(.242,.763,-1.901,1.943),(.268,.776,-1.947,1.989),(.323,.79,-1.994,2.024),
         (.375,.798,-2.001,2.035),(.445,.802,-2.010,2.035),(.526,.806,-2.025,2.029),
         (.558,.805,-2.033,2.019),(.577,.804,-2.029,2.009),(.606,.802,-2.021,1.998),
         (.658,.802,-2.003,1.994),levels[0]]
shell=bumpers[:-1]+levels
def interp(y):
    for a,b in zip(shell,shell[1:]):
        if y<=b[0]+1e-6:
            t=(y-a[0])/(b[0]-a[0])
            return [v+t*(w-v) for v,w in zip(a[1:],b[1:])]
def smooth(x):
    t=min(1,max(0,x))
    return t*t*(3-2*t)
def arc(w,F,R,y):
    t=smooth((y-.962)/.113)
    X=(0,.27,.51,.70,.81,.886,.943,.982,1)
    Z=(0,.022,.066,.118,.152,.191,.221,.264,.308)
    screen=(0,.009,.025,.044,.067,.084,.109,.138,.171)
    nose=min(.338,-1.716-F) if F< -1.90 else .308
    return [(w*k,y,F+Z[i]*(1-t)*(1-(1-nose/.308)*max(0,(i-4)/4))+t*screen[i]) for i,k in enumerate(X)]+[
            (w,y,R-min(.284,R-1.736) if y<1.15 else R-.284),(.994*w,y,R-.201),(.972*w,y,R-.129),
            (.93*w,y,R-.079),(.86*w,y,R-.046),(.77*w,y,R-.026),(.57*w,y,R-.010),
            (.34*w,y,R-.003),(0,y,R)]
def sweep(y,z):
    # Raised quarter-panel pressings blend into the shut lines.
    w=interp(y)[0]
    # A long, rising shoulder ends under the tail light. The return below
    # it catches a separate highlight from the lower pressed door scallop.
    bead=y-.976-.046*z
    line=.013*math.exp(-(bead/.046)**2)-.005*math.exp(-((bead+.061)/.058)**2)
    w+=line*smooth((1.58-abs(z))/.32)*smooth((1.072-y)/.054)
    door=smooth((1.08-abs(z))/.29)
    w+=door*(.006*math.exp(-((y-.743)/.166)**2)-.017*math.exp(-((y-.497)/.125)**2))
    for axle in wheelbase:
        dz=(z-axle)/.454
        arch=.885-.183*dz**2 if axle<0 else .846-.197*dz**2
        flare=smooth((.88-abs(dz))/.44)*smooth((y-.35)/.23)
        w+=flare*(.017*smooth((arch-y+.062)/.137))
        # Finish the rolled lip in a broad fillet. Ease out at the two
        # bumper corners so the flange meets the existing end sections.
        r=math.hypot(z-axle,max(0,y-.306))
        w+=.010*smooth((.48-r)/.13)*smooth((1.69-abs(z))/.13)
    return w
def control(y):
    return arc(*interp(y),y)
# Match the side stations to the tops of the two wheel openings. Keeping
# a shared row here avoids cracks between the wings and upper doors.
segments=(6,28,6)
base=control(levels[0][0])
breaks=(base[8][2],*wheelbase,base[9][2])
def ring(y,n=None):
    row=control(y)
    l,r=row[8][2],row[9][2]
    if n:
        centres=[l+(r-l)*j/n for j in range(1,n)]
    else:
        ends=[l+(r-l)*(z-breaks[0])/(breaks[-1]-breaks[0]) for z in breaks]
        centres=[a+(b-a)*j/m for a,b,m in zip(ends,ends[1:],segments) for j in range(1,m+1)][:-1]
    row[9:9]=[(sweep(y,z),y,z) for z in centres]
    return row+[(-x,y,z) for x,y,z in row[-2:0:-1]]
# Stamped side sections and rounded corners share the same control points.
ys=sorted([y for y,*_ in levels if y<=1.078]+[.715,.732,.765,.785,.825,.840,.864,.891,.917,.95,.981,1.008])
sheet('Pressed shoulders',[ring(y) for y in ys],silver,True,flip=True)
rows=[ring(y,9) for y,*_ in levels if y>=1.078]
rows[0]=[(x,y,z) if abs(x)<.793 else (math.copysign(.794,x),y,z) for x,y,z in rows[0]]
sheet('Greenhouse',rows,silver,True,flip=True)
mesh('Roof crown',rows[-1],[tuple(reversed(range(len(rows[-1]))))],silver)
box('Lower pan',0,.49,0,1.204,.392,3.274,rubber)
def surface(y,x,rear):
    pts=control(y)
    pts=pts[9:][::-1] if rear else pts[:9]
    for a,b in zip(pts,pts[1:]):
        if abs(x)<=b[0]:
            return a[2]+(b[2]-a[2])*(abs(x)-a[0])/(b[0]-a[0])
    return pts[-1][2]
def apron(y,x):
    q=abs(x)
    recess=smooth((y-.295)/.069)*smooth((.563-y)/.059)
    scoops=smooth((.766-q)/.076)
    return surface(y,x,False)+recess*(.062*scoops+.034*math.exp(-((q-.62)/.128)**2))
def bumper(y):
    v=control(y)[9:][::-1]
    return [(-x,y,z) for x,y,z in v[:0:-1]]+v
sheet('Bumper',[bumper(y) for y,*_ in bumpers],silver)
# Press the number-plate recess into a curved liftgate surround. The
# factory registration and lamp coordinates remain the decal datums.
def pocket(v,half,offset):
    return [(x,v,surface(v,x,True)+offset*f) for x,f in [
        (-half,.08),(.033-half,.81),(.061-half,1),(-.172,1),(0,1),
        (.172,1),(half-.061,1),(half-.033,.81),(half,.08)]]
sheet('Liftgate finger recess',[pocket(*key) for key in [
    (.687,.289,.002),(.702,.318,.011),(.726,.327,.014),(.881,.345,.015),
    (.899,.343,.021),(.914,.319,.022),(.931,.285,.003)]],silver)
strip('Bumper joint',bumper(.572),.004,seam)
yrows=sorted([y for y,*_ in bumpers]+[.299,.340,.358,.488,.513,.542,.565,.688]+[.306+.362*math.sin(math.pi*i/24) for i in range(13)])
sheet('Chin',[[(x,y,apron(y,x)) for x in [interp(y)[0]*i/27 for i in range(-27,28)]] for y in yrows],silver,flip=True)
for s in (-1,1):
    # Shared arc samples avoid long twisted n-gons between both wheels.
    elevations=[.306+.362*math.sin(math.pi*i/24) for i in range(13)]
    radii=[(y,math.sqrt(max(0,.362**2-max(0,y-.306)**2))) for y in sorted(set(yrows+elevations))]
    for z in wheelbase:
        def arch(r):
            half=[(r*t/.362,.306+(h-.306)*r/.362 if h>.306 else h) for h,t in radii if h<=.6681]
            return [(z-t,h) for t,h in half]+[(z+t,h) for t,h in half[-2::-1]]
        sheet('Wheel well',[[(s*(.589 if i==0 else sweep(y,q)-.008),y,q) for q,y in arch(.354)] for i in range(2)],rubber,flip=s>0)
        sheet('Folded wheel lip',[[(s*(sweep(y,q)+off),y,q) for q,y in arch(r)] for r,off in
                                   [(.354,-.008),(.354,.001),(.357,.003),(.362,0)]],silver,flip=s>0)
    for i,n in enumerate(segments):
        band=[]
        for y,r in radii:
            l,h=[(control(y)[8][2],-1.315-r),(-1.315+r,1.340-r),(1.34+r,control(y)[9][2])][i]
            band.append([(s*sweep(y,z),y,z) for z in [l+(h-l)*j/n for j in range(n+1)]])
        sheet('Pressed wing',band,silver,flip=s>0)
    sheet('Rolled sill',[[(s*x,y,z) for z in (-.946,.972)] for x,y in
             [(.750,.218),(.768,.223),(.778,.239),(.780,.249),(.781,.271),(.782,.294)]],silver,flip=s>0)
    for z0,z1 in [(-.823,.092),(.11,.875)]:
        sheet('Door moulding',[[(s*(sweep(y,z)+q*f),y,z) for z,f in
             [(z0,.18),(z0+.03,.87),(z0+.075,1),((z0+z1)*.5,1),(z1-.075,1),(z1-.03,.87),(z1,.18)]] for q,y in
             [(.002,.395),(.012,.400),(.017,.408),(.017,.428),(.012,.436),(.003,.441)]],
             '9fa7af',flip=s>0)
    # The front glass arcs from the triangular sail panel to a continuous
    # dark daylight opening, with a rising, rounded-off D-pillar return.
    def sideglass(y,front,rear,gap):
        def flank(z):
            pts=control(y)
            for a,b in zip(pts[:8],pts[1:9]):
                if z<b[2]:
                    return a[0]+(b[0]-a[0])*(z-a[2])/(b[2]-a[2])
            return pts[8][0]
        return [(s*(flank(z)+gap+.007*math.sin(math.pi*t)),y,z)
                 for t in (0,.11,.29,.5,.71,.89,1) for z in [front+(rear-front)*t]]
    panes=[
        [(1.076,-.936,.049),(1.094,-.921,.050),(1.181,-.812,.052),(1.258,-.708,.053),
         (1.366,-.559,.054),(1.466,-.421,.055),(1.527,-.331,.054),(1.561,-.223,.053),
         (1.577,-.080,.050),(1.581,.018,.049)],
        [(1.090,.045,1.048),(1.122,.043,1.057),(1.181,.043,1.048),
         (1.258,.043,1.032),(1.366,.043,1.001),(1.480,.043,.957),
         (1.542,.043,.934),(1.574,.043,.912),(1.582,.043,.763)],
        [(1.126,1.045,1.384),(1.137,1.043,1.496),(1.156,1.042,1.574),
         (1.185,1.039,1.637),(1.225,1.035,1.654),(1.258,1.028,1.647),
         (1.366,1.001,1.577),(1.456,.968,1.502),(1.519,.942,1.438),
         (1.548,.931,1.390),(1.565,.927,1.293),(1.579,.910,1.102),(1.581,.907,.933)]]
    for k,pane in enumerate(panes):
        for inset,col in [(0,rubber),(.012,glass)]:
            rows=[]
            for j,(y,left,right) in enumerate(pane):
                dy=inset*(1 if j<=2 else -1 if j>=len(pane)-3 else 0)
                shift=dy*1.22 if k==0 else 0
                row=sideglass(y+dy,left+inset+shift,right-inset,.007+inset*.49)
                rows.append([(x,h+(.022*(z-left) if j==0 else .010*(z-left) if j==1 else 0),z) for x,h,z in row])
            sheet('Door glass',rows,col,flip=s>0)
        if k<2:
            visor=[(1.576,.058,.905),(1.515,.058,.923)]
            slats=[(1.483,-.423,-.391),(1.514,-.371,.043),(1.546,-.319,.043),(1.571,-.202,.043),(1.58,-.056,.043)] if k==0 else visor[::-1]
            sheet('Smoke visor',[sideglass(y,l,r,.029) for y,l,r in slats],'1e2734',flip=s>0)
    sheet('B pillar',[sideglass(y,.012,.092,.024) for y in (1.090,1.136,1.258,1.366,1.48,1.537,1.580)],rubber,flip=s>0)
    sheet('C pillar',[sideglass(y,z-.034,z+.034,.021) for y,z in [(1.124,1.05),(1.258,1.03),(1.366,1.001),(1.48,.955),(1.571,.91)]],rubber,flip=s>0)
    strip('Belt bead',[(s*(interp(y)[0]+.012),y,z) for z,y in [(-.921,1.073),(-.4,1.076),(.046,1.087),(.57,1.103),(1.06,1.123),(1.384,1.124)]],.005,trim)
    for z in (-1.315,1.34):
        box('Mudguard',s*.716,.244,z+.378,.119,.183,.018,rubber)
    # Rear quarterlight retainers and opening door gutters.
    # The front jamb turns under the mirror sail into the A pillar.
    # Use the same corner on both pieces, including its panel offset.
    sail=(-.955,1.070)
    strip('Upper door seam',[(s*(sweep(y,z)+.002),y,z) for z,y in [
        sail,(-.873,1.136),(-.721,1.258),(-.570,1.366),(-.435,1.481),(-.33,1.561),
        (-.05,1.606),(.854,1.608),(.945,1.599)]],.003,seam)
    for path in [[sail,(-.953,1.039),(-.927,.967),(-.900,.838),(-.889,.70),(-.864,.303)],
                 [(.074,1.57),(.081,1.365),(.085,1.09),(.087,1.038),(.097,.795),(.1,.70),(.105,.30)],
                 [(.946,1.569),(1.010,1.365),(1.054,1.092),(1.068,1.038),(1.091,.795),(1.093,.70),(1.021,.575),(.947,.496),(.865,.319)]]:
        samples=[]
        for j,(z,y) in enumerate(path):
            if j:
                u,v=path[j-1]
                for h in (1.258,1.078,1.016,.993,.969,.938,.908,.865,.76,.642,.561,.454,.379):
                    if y+.005<h<v-.005:samples.append((u+(z-u)*(v-h)/(v-y),h))
            samples.append((z,y))
        strip('Door cut',[(s*(sweep(y,z)+.002),y,z) for z,y in samples],.0029,seam)
    sheet('Door foot',[[(s*(sweep(y,z)+.003),y,z) for z in
          (-.864,-.83,-.78,-.65,.105,.65,.78,.83,.865)]
          for y in (.300,.305)],seam,flip=s>0)
    for z in (-.062,.907):
        # Recessed handle cups, narrow chromed arches and lock cylinder.
        y=.952+.036*z
        sheet('Handle recess',[[(s*(sweep(y,z)+q),y+k*.054*math.cos(a),z+k*.087*math.sin(a))
            for a in [math.tau*i/18 for i in range(18)]] for k,q in [(1,.001),(.82,.007),(.14,.011)]],'858d94',True,flip=s>0)
        for dy,c in [(-.011,trim),(.002,chrome)]:
            strip('Pull handle',[(s*(.817+.023*math.sin(math.pi*t)),y+dy,z-.093+.186*t)
                       for t in (0,.14,.28,.72,.86,1)],.014,c)
    rod('Lock cylinder',(s*.803,.889,-.001),(s*.819,.889,-.001),.012,chrome,10)
    sheet('Sail panel',[sideglass(y,l,r,.023) for y,l,r in [(1.076,-.956,-.706),(1.090,-.941,-.696),
            (1.137,-.866,-.699),(1.212,-.764,-.698),(1.240,-.722,-.702)]],rubber,flip=s>0)
    rod('Mirror foot',(s*.759,1.125,-.778),(s*.933,1.164,-.795),.039,rubber,10)
    # Chrome cap is swept over a black rim. Back face is subtly convex.
    def pod(z,k):
        def rounded(x):return math.copysign(abs(x)**.68,x)
        return [(s*(.925+.113*k*rounded(math.cos(a))),
                 1.202+k*(.077*rounded(math.sin(a))+.009*math.cos(a)),
                 z+.033*k*rounded(math.cos(a)))
                for a in [math.tau*j/24 for j in range(24)]]
    sheet('Mirror pod',[pod(z,k) for z,k in [(-.855,0),(-.854,.28),(-.844,.57),(-.829,.78),(-.810,.93),(-.786,.996),(-.777,1)]],
          chrome,True,flip=s<0)
    for dy,col in [(-.029,rubber),(-.021,'f1f6fb')]:
        strip('Mirror repeater',[(s*(.915+.087*t),1.203+dy+.003*t,-.855+.03*t+.019*t*t)
             for t in (-.72,-.40,-.1,.15,.46,.77,.92)],.006,col)
    sheet('Mirror edge',[pod(-.778,1),pod(-.756,.999),pod(-.749,.96),pod(-.751,.89)],rubber,True,flip=s<0)
    sheet('Mirror glass',[pod(-.752,.90),pod(-.748,.65),pod(-.745,.07)],'8c9ba4',True,flip=s<0)
    strip('Rain channel',[(s*x,y,z) for x,y,z in [(.593,1.57,-.334),(.573,1.600,-.270),(.558,1.628,-.193),(.537,1.65,-.113),(.517,1.667,-.021),(.517,1.670,.12),(.517,1.670,1.143),(.510,1.662,1.321)]],.005,trim)

def applique(name,rows,col,rear=True,gap=.008,foldEdge=False):
    output=[]
    # Split at every hard change in the slope under the lens or grille.
    for i,(y,l,r) in enumerate(rows):
        if i:
            y0,l0,r0=rows[i-1]
            for h,*_ in levels:
                if y0+.003<h<y-.003:
                    t=(h-y0)/(y-y0)
                    output.append((h,l0+(l-l0)*t,r0+(r-r0)*t))
        output.append((y,l,r))
    grid=[]
    for y,l,r in output:
        n=22 if 'glass' in name else 10 if any(abs(b-a)>.15 for _,a,b in rows) else 3
        grid.append([(x,y,surface(y,x,rear)+(gap if rear else -gap))
                     for x in [l+(r-l)*j/n for j in range(n+1)]])
    sheet(name,grid,col,flip=(r>l)!=rear)
    # Fold the outer edge into the sheet metal so the grille and lamp
    # housings stay attached in profile. Inner layers sit on this backing.
    if foldEdge:
        edge=grid[0]+[row[-1] for row in grid[1:-1]]+grid[-1][::-1]+[row[0] for row in grid[-2:0:-1]]
        sheet(name+' return',[edge,[(x,y,z+gap+.006) for x,y,z in edge]],col,wrap=True,smooth=False,flip=r>l)
for aft in [False,True]:
    for t,col in [(0,rubber),(.020,glass)]:
        rows=[(1.086+t,.560),(1.101+t,.599),(1.127+t,.621),(1.180,.629),(1.366,.614),
               (1.493,.592),(1.537-t,.574),(1.563-t,.541),(1.572-t,.502)] if aft else [
              (1.063+t,.588),(1.068+t,.653),(1.081+t,.689),(1.100+t,.699),(1.137,.704),
              (1.258,.700),(1.366,.670),(1.48,.635),(1.531-t,.609),(1.566-t,.563),
              (1.586-t,.474),(1.596-t,.342),(1.598-t,.174)]
        applique('Laminated glass',[(y,-w+t,w-t) for y,w in rows],col,aft,.005+t*.32)
# Rear brightwork, wiper, badge, and plate pocket.
# Paired wipers fitted to the curved screen and parked rear glass wiper.
for x in (-.34,.292):
    def screen(a,y):
        return (a,y,surface(y,a,False)-.030)
    strip('Wiper linkage',[screen(x-.134,1.086),screen(x+.02,1.116)],.009,rubber)
    strip('Blade rail',[screen(x+u,1.117+.047*u) for u in (-.265,-.108,.062,.251)],.011,trim)
    rod('Wiper pivot',screen(x-.136,1.083),screen(x-.166,1.083),.018,rubber)
strip('Rear wiper',[(.12,1.094,1.991),(-.251,1.163,1.972),(-.44,1.175,1.954)],.011,rubber)
rod('Rear pivot',(.12,1.092,1.95),(.12,1.092,1.995),.025,rubber,10)
# Slightly raised upper liftgate, lifted trailing edge and centre stop unit.
sheet('Roof flange',[[(x,y-.022*(x/.627)**2,z-.094*(x/.627)**2) for x in (-.627,-.555,-.412,0,.412,.555,.627)]
                   for z,y in [(1.518,1.642),(1.638,1.633),(1.723,1.613),(1.721,1.597),(1.650,1.583)]],silver)
for x in (-.198,.198):
    box('Plate light',x,.904,2.014,.073,.019,.022,trim)
box('High stop light',0,1.526,1.756,.288,.033,.024,lamp)
box('Plate recess',0,.811,1.998,.522,.182,.012,seam)
box('Registration',0,.809,2.006,.444,.142,.011,rubber)
sheet('Hatch pull',[pocket(*key) for key in [(.902,.272,.023),(.911,.298,.036),
      (.93,.297,.038),(.939,.281,.025),(.941,.27,.005)]],chrome)
box('Hatch sill',0,.652,1.994,1.166,.017,.016,seam)
for s in (-1,1):
    # Tall wrap-around combination lenses, clear central turn/reverse bands.
    for lo,hi,c in [(.695,1.410,'742229'),(.715,.920,lamp),(.932,1.020,'dfddcd'),(1.031,1.108,amber),(1.117,1.382,lamp)]:
        a=[]
        for i in range(5):
            y=max(.701,lo+(hi-lo)*i/4)
            w=interp(y)[0]
            left=.601+.046*min(1,max(0,(y-.86)*4))
            left+=.024*max(0,(y-1.302)/.108)**2
            if c!='742229':left+=.012
            a.append((y,s*left,s*(w-.013)))
        applique('Tail lamp',a,c,True,.012 if c=='742229' else .033)
    strip('Hatch seam',[(s*.599,.672,1.979),(s*.595,.887,1.971),(s*.641,1.065,1.934)],.006,trim)
    for y in (.806,.952,1.064,1.184,1.264):
        a=.629+.046*min(1,max(0,(y-.86)*4))
        applique('Lens highlights',[(v,s*a,s*(interp(v)[0]-.034)) for v in (y,y+.007)],'f29576',True,.037)
    # Deep headlight capsules, a twin-wall chromed reflector and a
    # swept amber indicator. Mould all bezels into the tangency of the hood.
    profile=[(.691,.395,.592),(.695,.356,.636),(.705,.348,.671),(.731,.360,.713),
             (.770,.379,.740),(.810,.405,.760),(.847,.443,.771),
             (.879,.491,.781),(.905,.540,.789),(.924,.592,.787),(.932,.652,.775),(.939,.701,.757),(.941,.717,.739)]
    for t,col,gap in [(0,trim,.008),(.006,chrome,.013),(.009,'a7b2bd',.018)]:
        applique('Teardrop bezel',[(y+t*(.820-y)/.13,s*(a+t),s*(b-t)) for y,a,b in profile],col,False,gap,foldEdge=t==0)
    def lensRing(cx,cy,rx,ry,r,h):
        row=[]
        for i in range(26):
            a=math.tau*i/26
            x=cx+r*(rx*math.cos(a)*(1+.10*math.sin(2*a))+ry*.62*math.sin(a))
            y=cy+r*ry*math.sin(a)*(1+.19*math.sin(a))
            row.append((s*x,y,surface(y,x,False)-h))
        return row
    for cx,cy,rx,ry,bands in [
       (.540,.783,.142,.081,[(1,.029,chrome),(.89,.042,'a7b3bf'),(.79,.040,chrome),(.54,.030,'d3d8e3'),(.35,.029,'7d858b'),(.136,.046,lens),(.01,.051,lens)]),
       (.692,.870,.070,.042,[(1,.036,chrome),(.86,.055,'8d9296'),(.78,.049,chrome),(.5,.044,'bd884d'),(.26,.046,'db8833'),(.01,.058,'f6b46e')])]:
        for (r,h,c),(r1,h1,c1) in zip(bands,bands[1:]):
            sheet('Reflector collar',[lensRing(cx,cy,rx,ry,u,v) for u,v in [(r,h),(r1,h1)]],c,True,flip=s>0)
    for y,l,h in [(.754,.416,.646),(.789,.41,.656),(.815,.462,.619)]:
        strip('Optic prism',[(s*x,y,surface(y,x,False)-.052) for x in [l+(h-l)*j/5 for j in range(6)]],.0026,chrome)
    strip('Hood shutline',[(s*x,y,surface(y,x,False)-.006) for y,x in
              [(.847,.443),(.878,.49),(.902,.542),(.934,.659),(.967,.666),(.998,.677),(1.018,.677),(1.039,.684),(1.058,.683)]],.0028,seam)
    for x in (.35,.54):
        ridge=[(y,x+(y-.895)*.275) for y in (.895,.902,.934,.967,.998,1.018,1.039)]
        sheet('Bonnet rib',[[(s*(a+t),y,surface(y,a+t,False)-off) for t,off in [(-.022,.001),(-.005,.005),(0,.006),(.014,.001)]] for y,a in ridge],silver,flip=s>0)
    strip('Fender split',[(s*x,y,surface(y,x,False)-.003) for x,y in [(.733,.787),(.757,.783),(.790,.769),(.805,.751)]]+
             [(s*(sweep(y,z)+.004),y,z) for y,z in [(.732,-1.646),(.701,-1.586),(.650,-1.488),(.634,-1.458)]],.0028,seam)
    def fog(r,gap):
        ring=[]
        for i in range(24):
            a=math.tau*i/24
            x=.621+.89*r*math.cos(a)
            y=.415+r*math.sin(a)
            ring.append((s*x,y,apron(y,x)-gap))
        return ring
    for col,shape in [(silver,[(.095,.000),(.081,.018),(.073,.023)]),
                      (trim,[(.073,.023),(.068,.019),(.059,.013)]),
                      (chrome,[(.059,.013),(.054,.021),(.043,.027)]),
                      ('9ba7ab',[(.043,.027),(.028,.037)]),
                      (lens,[(.028,.037),(.001,.042)])]:
        sheet('Fog recess',[fog(r,q) for r,q in shape],col,True,flip=s>0)
    if s>0:
        strip('Fuel door',[(s*(sweep(y,z)+.004),y,z) for z,y in [(1.278,.933),(1.263,.947),
            (1.263,1.070),(1.279,1.085),(1.414,1.085),(1.428,1.070),(1.428,.947),(1.416,.933),(1.278,.933)]],.004,seam)
# Central two-vane grille. The tapered sides return into a rolled chrome lip.
grille=[(.674,.218),(.679,.252),(.696,.282),(.751,.329),(.824,.385),(.846,.391),(.852,.372)]
for inset,c,gap in [(0,chrome,.012),(.014,'191f27',.018)]:
    applique('Grille',[(y+(.758-y)*inset*10,-w+inset,w-inset) for y,w in grille],c,False,gap,foldEdge=inset==0)
for y,w,thick in [(.686,.26,.016),(.751,.335,.029),(.827,.399,.038)]:
    sheet('Chromed V', [[(x,y+q+.023*(x/w)**2,surface(y+q+.023*(x/w)**2,x,False)-gap)
            for x in [w*i/12 for i in range(-12,13)]]
            for q,gap in [(-thick*.48,.018),(-thick*.38,.037),(thick*.38,.044),(thick*.48,.018)]],chrome,flip=True)
for s in (-1,1):
    for x in (.111,.215):
        strip('Grille web',[(s*(x+t),y,surface(y,x+t,False)-.021)
              for t,y in [(0,.696),(.025,.758),(.058,.821)]],.007,trim)
strip('Bonnet edge',[(x,.846+.019*(x/.45)**2,surface(.846+.019*(x/.45)**2,x,False)-.011)
        for x in [i*.045 for i in range(-10,11)]],.003,trim)
for rx,ry,Y,c,off in [(.085,.061,.789,trim,.05),(.081,.057,.789,chrome,.054),(.024,.046,.789,chrome,.056),(.067,.022,.806,chrome,.057)]:
    ovals=[]
    for j,h in [(0,0),(.003,.007),(.008 if c==chrome else .054,.005)]:
        row=[]
        for i in range(22):
            a=math.tau*i/22
            x=(rx-j)*math.cos(a)
            y=Y+(ry-j)*math.sin(a)
            row.append((x,y,surface(y,x,False)-off-h))
        ovals.append(row)
    if c==trim:
        ovals.insert(0,[(x,y,z+.039) for x,y,z in ovals[0]])
    sheet('Badge',ovals,c,True,flip=True)
def vent(y,w,off):
    return [(x,y,apron(y,x)-off) for x in [w*i/12 for i in range(-12,13)]]
sheet('Air intake',[vent(y,w,.007) for y,w in [(.366,.360),(.377,.400),(.410,.429),(.466,.463),(.492,.475),(.504,.455)]],rubber,flip=True)
for y,w in [(.395,.411),(.434,.441),(.473,.458)]:
    sheet('Intake louvre',[vent(y+v,w,q) for v,q in [(-.009,.009),(.001,.018),(.006,.011)]],trim,flip=True)
# A shallow registration surround overlapping the lower scoop.
box('Plate bracket',0,.431,-1.964,.462,.150,.036,trim)
box('Front plate',0,.431,-1.986,.444,.142,.010,'17191c')
rod('Tailpipe',(-.485,.244,1.76),(-.485,.244,2.008),.031,seam,10)
rod('Tailpipe bore',(-.485,.244,2.008),(-.485,.244,2.011),.025,rubber,10)
for z in wheelbase:rod('Axle',(-.711,.307,z),(.711,.307,z),.055,rubber)

collection('AvanzaAlloy')
def revolution(name,sections,col,segments=24):
    ring=lambda x,r:[(x,r*math.cos(math.tau*i/segments),r*math.sin(math.tau*i/segments)) for i in range(segments)]
    sheet(name,[ring(*p) for p in sections],col,True)
revolution('185/70R14',[(-.086,.167),(-.092,.228),(-.089,.285),(-.069,.307),(.069,.307),(.087,.295),(.092,.247),(.086,.182)],rubber,28)
# This is also the compact wheel supplied on phones. The desktop race
# replaces the casing with its separate tread and retains the cast hub.
revolution('Sidewall',[(.09,.263),(.093,.266),(.089,.27)],'202227',24)
revolution('Alloy lip',[(.08,.193),(.094,.183),(.094,.169),(.06,.157)],silver)
rod('Brake drum',(-.089,0,0),(.064,0,0),.179,rubber,20)
rod('Centre cap',(.065,0,0),(.099,0,0),.069,silver,12)
for i in range(4):
    a=i*math.tau/4
    y,z=.046*math.cos(a),.046*math.sin(a)
    rod('Lug pocket',(.098,y,z),(.101,y,z),.016,rubber)
    rod('Lug nut',(.101,y,z),(.104,y,z),.008,chrome)
for i in range(6):
    a=math.tau*i/6
    pts=[(x,r*math.cos(a+b),r*math.sin(a+b)) for x in [.066,.093] for r,b in [(.045,-.60),(.176,-.246),(.176,.246),(.045,.60)]]
    mesh('Cast spoke',pts,[(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6)],'bdc1c6')

# Export local coordinates for instancing and also assemble the four wheels in Blender.
data={}
for coll in list(bpy.data.collections):
    verts={};idx=[]
    for obj in coll.objects:
        geo=obj.data
        geo.calc_loop_triangles()
        rgb=bytes.fromhex(geo.materials[0].name)
        # Reject triangles that collapse at the game's millimetre precision.
        points=[Vector([round(1000*t) for t in v.co]) for v in geo.vertices]
        for tri in geo.loop_triangles:
            a,b,c=(points[i] for i in tri.vertices)
            if not (b-a).cross(c-a).length_squared:continue
            for i in tri.loops:
                p=points[geo.loops[i].vertex_index]
                n=geo.corner_normals[i].vector
                v=struct.pack('<3h3b3s',int(p.x),int(p.z),-int(p.y),*[round(t*127) for t in (n.x,n.z,-n.y)],rgb)
                idx.append(verts.setdefault(v,len(verts)))
    payload=struct.pack('<H',len(verts))+b''.join(verts)+struct.pack('<%dH'%len(idx),*idx)
    data[coll.name]=base64.b64encode(payload).decode()
    print(coll.name,len(idx)//3,'triangles',len(payload),'bytes')
(root/'src'/'avanza-meshes.json').write_text(json.dumps(data,separators=(',',':')))
for obj in list(batch.objects):
    for side in (-1,1):
        for x,z in zip((.7025,.7075),wheelbase):
            instance=obj.copy()
            instance.location=(side*x,-z,.307)
            instance.rotation_euler.z=math.pi if side<0 else 0
            batch.objects.link(instance)
    bpy.data.objects.remove(obj,do_unlink=True)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art'/'Avanza.blend'),compress=True)
