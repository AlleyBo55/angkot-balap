"""Create editable Bekasi commercial traffic and export compact indexed meshes.
Run Blender --background --factory-startup --python tools/traffic.py.
"""
import bpy, bmesh, base64, json, math, struct
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
rubber='18191d'
black='111416'
glass='23394b'
steel='656a6c'
bright='c4cbca'
white='e1e0d8'
paint='f6bb19'
red='f82121'
orange='fa8416'
wood='b87b44'
dark='45382a'
green='376251'

def group(name,offset=0):
    global collection,shift
    collection=bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(collection)
    shift=offset

def pt(a):return Vector((a[0],-a[2],a[1]))
def make(name,coords,faces,c,r=0,smooth=False):
    name='GEO-'+name
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata([pt(p) for p in coords],[],faces)
    mesh.update()
    o=bpy.data.objects.new(name,mesh)
    o.location.x=shift
    collection.objects.link(o)
    mat=bpy.data.materials.get(c) or bpy.data.materials.new(c)
    mat.diffuse_color=tuple((v/255.)**2.2 for v in bytes.fromhex(c))+(1.,)
    mat.metallic=.67 if c in (steel,bright) else .03
    mat.roughness=.13 if c==glass else .47
    mesh.materials.append(mat)
    if r:
        mod=o.modifiers.new('Rolled edges','BEVEL')
        mod.width=r;mod.segments=2;mod.harden_normals=True
        o.modifiers.new('Normals','WEIGHTED_NORMAL')
    bm=bmesh.new();bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(mesh);bm.free()
    if smooth:
        for face in mesh.polygons:face.use_smooth=len(face.vertices)==4
    return o

def loft(name,levels,c,r=0):
    verts=[];faces=[]
    for i,(y,w,front,back) in enumerate(levels):
        verts.extend([(-w,y,front),(w,y,front),(w,y,back),(-w,y,back)])
        if i:
            for j in range(4):
                a=i*4+j;b=i*4+(j+1)%4
                faces.append((a,b,b-4,a-4))
    faces+=[(0,1,2,3),tuple(range(len(verts)-4,len(verts)))]
    return make(name,verts,faces,c,r)
def box(name,x,y,z,w,h,d,c,r=0):
    points=[(x+w*a*.5,y+h*b*.5,z+d*f*.5) for a in [-1,1] for b in [-1,1] for f in [-1,1]]
    return make(name,points,[(0,1,3,2),(4,5,7,6),(0,4,5,1),(2,6,7,3),(0,2,6,4),(1,3,7,5)],c,r)
def tube(name,a,b,r,c,n=8):
    u,v=Vector(a),Vector(b)
    vec=(v-u).normalized()
    side=vec.orthogonal().normalized()
    cross=vec.cross(side)
    verts=[p+r*(math.cos(math.tau*i/n)*side+math.sin(math.tau*i/n)*cross) for p in [u,v] for i in range(n)]
    faces=[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]+[tuple(range(n)),tuple(range(n,n*2))]
    return make(name,verts,faces,c,0,True)

# Compound car glass. Keep the laminate, edge seal and mirror coating as
# separate surfaces for curved reflections, even in the packed traffic mesh.
def glazing(name,rows,samples,point,c,inside):
    coords=[];faces=[]
    for j,(a,b) in enumerate(zip(rows,rows[1:])):
        count=max(1,math.ceil((b[0]-a[0])/.135))
        for k in range(int(j!=0),count+1):
            row=[u+(v-u)*k/count for u,v in zip(a,b)]
            t=(row[0]-rows[0][0])/(rows[-1][0]-rows[0][0])
            coords.extend(point(row,t,u) for u in samples)
    n=len(samples)
    for j in range(n,len(coords)):
        if j%n:faces.append((j-n-1,j-1,j,j-n))
    make(name,coords,faces,c,0,True)
    if c in (rubber,black):
        edge=coords[:n]+coords[2*n-1::n]+list(reversed(coords[-n:-1]))+list(reversed(coords[n:-n:n]))
        perimeter=[]
        for p in edge:
            perimeter.extend([p,tuple(x+dx for x,dx in zip(p,inside))])
        m=len(perimeter)
        f=[((i-2)%m,(i-1)%m,i+1,i) for i in range(0,m,2)]
        make(name+' return',perimeter,f,c,0,True)

def wrapDepth(u):
    return .68*u*u+.32*u**6

def bowedPane(name,rows,c,wrap,camber):
    # Rows: height, half-width, centre depth. The glass turns more sharply
    # into each A-pillar than it does across the broad central viewing area.
    sign=1 if rows[0][2]<0 else -1
    def point(row,t,u):
        y,w,z=row
        return (u*w,y,z+sign*(wrap*wrapDepth(u)-camber*4*t*(1-t)))
    samples=(-1,-.956,-.899,-.818,-.716,-.582,-.413,-.211,0,.211,.413,.582,.716,.818,.899,.956,1)
    glazing(name,rows,samples,point,c,(0,0,sign*(wrap+.036)))

def sideGlass(name,rows,c,bow,s):
    # Rows: height, front depth, rear depth, positive half-width.
    def point(row,t,u):
        y,l,r,x=row
        crown=bow*(.62*(1-u*u)+.38*4*t*(1-t))
        return (s*(x+crown),y,(l+r+u*(r-l))*.5)
    glazing(name,rows,(-1,-.83,-.6,-.32,0,.32,.6,.83,1),point,c,(-s*(bow+.038),0,0))

def wingMirror(s,origin,width,height,depth,squareness=3.4,yaw=.23):
    # Superellipse shells, rolled lips and silvered convex inserts. Positive
    # lateral distances refer to either flank. Both lenses turn in slightly.
    x,y,z=origin
    ca,sa=math.cos(yaw),math.sin(yaw)
    n=16
    def surface(name,profile,col):
        v=[];faces=[]
        for i,(r,d) in enumerate(profile):
            for j in range(n):
                a=math.tau*j/n
                def signed(p):return math.copysign(abs(p)**(2/squareness),p)
                u=.5*width*r*signed(math.cos(a))
                h=.5*height*r*signed(math.sin(a))
                v.append((s*(x+ca*u-sa*d*depth),y+h,z+ca*d*depth+sa*u))
                if i:
                    p=i*n+j;q=i*n+(j+1)%n
                    faces.append((p-n,q-n,q,p))
        if profile[0][0]<.1:faces.append(tuple(reversed(range(n))))
        if profile[-1][0]<.1:faces.append(tuple(range(len(v)-n,len(v))))
        make(name,v,faces,col,0,True)
    surface('Mirror shell',[(.07,-.52),(.53,-.467),(.86,-.31),(1,.02),(.991,.351),
        (.952,.451),(.881,.462),(.851,.386),(.851,.325)],rubber)
    surface('Mirror silver',[(.873,.356),(.626,.396),(.343,.419),(.073,.431)],'b5ccd3')


# One shared short-wheelbase chassis and cab with the seat high over the engine.
def skin(name,rows,c):
    n=len(rows[0])
    return make(name,[p for row in rows for p in row],
        [(j*n+i,j*n+i+1,(j+1)*n+i+1,(j+1)*n+i)
         for i in range(n-1) for j in range(len(rows)-1)],c,0,True)

def atLevel(levels,y):
    for a,b in zip(levels,levels[1:]):
        if y<=b[0]:
            t=max(0,(y-a[0])/(b[0]-a[0]))
            return [u+t*(v-u) for u,v in zip(a,b)]
    return levels[-1]

def doorGap(s,profile,z,bottom,top,end=None):
    # Trace the actual shoulder stations. Long rods cut through the high
    # spots of a convex door and leave a broken line at grazing angles.
    rows=[atLevel(profile,bottom)]+[p for p in profile if bottom<p[0]<top]+[atLevel(profile,top)]
    end=z if end is None else end
    skin('Door cut', [[(s*(w+.003),y,z+(end-z)*(y-bottom)/(top-bottom)+t)
                        for t in (-.003,.003)] for y,w,*_ in rows],black)

def doorFoot(s,profile,front,rear,sill,axle,height,radius):
    # Cab-over doors follow the front wheel opening before turning back
    # into the sill. Offset both edges radially so the reveal stays even.
    def point(y,z):return (s*(atLevel(profile,y)[1]+.003),y,z)
    def horizontal(z):return [point(sill+d,z) for d in (-.0025,.0025)]
    # Intersect the inner and outer edges with the sill separately. At
    # the millimetre export precision a radial join would pinch shut.
    def arc(d):
        r=radius+d
        low=math.asin((sill+d-height)/r)
        high=math.acos(max(-math.cos(low),(front-axle)/r))
        return [point(height+r*math.sin(a),axle+r*math.cos(a))
                for i in range(21) for a in [high+(low-high)*i/20]]
    rows=list(zip(arc(-.0025),arc(.0025)))
    if front<axle-radius:rows.insert(0,horizontal(front))
    skin('Door foot',rows+[horizontal(rear)],'52585b')
    return sum(p[1] for p in rows[0])/2

def pressing(name,stations,c,returnEnd=0):
    """Horizontal sections with rolled corners and a shallow crown at each end."""
    verts=[];faces=[]
    for i,(y,w,front,back,radius,crown) in enumerate(stations):
        cross=[]
        # A short bumper folds tightly under the adjacent wing. Mirroring
        # its large outward radius here makes the two corners cross over.
        ends={-1:(front,radius,crown),1:(back,radius,crown)}
        if returnEnd:ends[returnEnd]=(ends[returnEnd][0],.059,.002)
        assert back-front>sum(r+b for _,r,b in ends.values()),name
        for sign,(end,r,bulge) in ends.items():
            for u in (-.78,-.52,-.26,0,.26,.52,.78):
                cross.append((-sign*u*(w-r),y,end-sign*bulge*u*u))
            # Ease the stamped corners out of the bow and end tangent to
            # the door. One straight section bridges the flat side panel.
            angles=(0,.232,.575,.958,1.31,math.pi/2)
            for a in angles:
                cross.append((-sign*(w-r+r*math.sin(a)),y,end-sign*(bulge+r*(1-math.cos(a)))))
            other,r,bulge=ends[-sign]
            for a in reversed(angles):
                cross.append((-sign*(w-r+r*math.sin(a)),y,other+sign*(bulge+r*(1-math.cos(a)))))
        # Walk from the left front corner to the rear along the right fender.
        n=len(cross)
        verts.extend(cross)
        if i:
            for j in range(n):
                u=i*n+j;v=i*n+(j+1)%n
                faces.append((u-n,v-n,v,u))
    faces+=[tuple(reversed(range(n))),tuple(range(len(verts)-n,len(verts)))]
    return make(name,verts,faces,c,0,True)

def wheelLip(s,z,c):
    # Blended wheel shoulder. Each section fans into the wing, turns in at
    # the tyre and leaves room for vertical suspension travel.
    rows=[(.516,.827),(.476,.88),(.449,.896),(.422,.914),(.393,.926),
          (.377,.926),(.365,.922),(.358,.911),(.357,.87)]
    verts=[];faces=[]
    n=len(rows)
    steps=24
    for i in range(steps+1):
        a=i*math.pi/steps
        for r,x in rows:
            # Tuck the low ends into the valance instead of leaving
            # square tabs poking out at the mudflaps.
            verts.append((s*(x-.046*(1-math.sin(a))**3),.337+math.sin(a)*r,z+r*math.cos(a)))
        if i:
            for j in range(n-1):
                k=n*i+j
                faces.append((k-n,k-n+1,k+1,k))
    make('Flared wheel arch',verts,faces,c,0,True)
    v=[(s*.889,.336+.36*math.sin(i*math.pi/steps),z+.361*math.cos(i*math.pi/steps)) for i in range(steps+1)]
    make('Wheel well',v,[tuple(range(steps+1))],black)

def noseStamp(wagon):
    """Matched sections for the apron, lamp reflectors, bezels and grille.
    x is a distance along the sheet so the outer lens wraps onto the wing.
    """
    def point(x,y,relief=0,lower=False):
        u=abs(x)
        pivot=.706 if wagon else .754
        r=.178 if wagon else .137
        bend=min(1.42,max(0,(u-pivot)/r))
        span=min(u,pivot)/pivot
        wrap=(.057 if wagon else .029)*span*span+r*(1-math.cos(bend))
        z=(-2.186+.125*(y-.737)) if wagon else (-2.191+.058*(y-.77))
        if lower:z=-2.237
        return (math.copysign(min(u,pivot)+(r+relief)*math.sin(bend),x),y,z+wrap-relief*math.cos(bend))
    def stamping(name,rows,col,s=1,bow=.004,lower=False,n=10,returnDepth=0):
        values=[];faces=[]
        for j,(y,l,r,h) in enumerate(rows):
            for i in range(n+1):
                t=i/n
                values.append(point(s*(l+(r-l)*t),y,h+4*bow*t*(1-t),lower))
                if i*j:
                    k=len(values)-1
                    faces.append((k-n-2,k-n-1,k,k-1))
        if returnDepth:
            m=n+1
            edge=list(range(m))+list(range(2*m-1,len(values),m))+list(range(len(values)-2,len(values)-m-1,-1))+list(range(len(values)-2*m,0,-m))
            count=len(values)
            for k in edge:
                x,y,z=values[k]
                values.append((x*.978,y,z+returnDepth))
            for i,b in enumerate(edge):
                faces.append((edge[i-1],b,count+i,count+((i-1)%len(edge))))
        make(name,values,faces,col,0,True)
    def circle(name,x,y,s,profile,col,lower=False,aspect=1):
        v=[];f=[]
        for j,(r,h) in enumerate(profile):
            for i in range(20):
                a=i*math.tau/20
                v.append(point(s*(x+r*math.cos(a)),y+r*aspect*math.sin(a),h,lower))
                if j:
                    k=j*20+i;b=j*20+(i+1)%20
                    f.append((k-20,b-20,b,k))
        make(name,v,f,col,0,True)
    if wagon:
        # Taruna-style swept halogen assemblies, tapering chrome intake,
        # cladded lower apron. Round fog lamps have a turned dark reveal.
        pressing('Body colour apron',[(.32,.804,-2.168,-1.756,.18,.055),
          (.382,.872,-2.221,-1.744,.18,.056),(.416,.884,-2.235,-1.748,.178,.057),
          (.57,.892,-2.238,-1.764,.182,.057),(.647,.884,-2.213,-1.807,.176,.057),
          (.704,.861,-2.179,-1.85,.159,.056)],'858a8b',returnEnd=1)
        stamping('Lower air dam',[(.363,-.335,.335,.001),(.406,-.431,.431,.007),(.542,-.465,.465,.004),(.566,-.431,.431,.002)],black,1,.002,True,14,.023)
        for y in (.407,.454,.501):
            stamping('Dam louvre',[(y,-.391,.391,.012),(y+.014,-.387,.387,.014)],'494e51',1,0,True)
        stamping('Chrome grille edge',[(.714,-.364,.364,.004),(.749,-.415,.415,.012),
                  (1.025,-.48,.48,.01),(1.055,-.464,.464,.005)],bright,1,.002,False,14,.03)
        stamping('Grille mesh',[(.734,-.356,.356,.014),(.76,-.399,.399,.018),(1.027,-.46,.46,.015)],black)
        for j in range(-6,7):
            x=j*.061
            stamping('Grille vane',[(.759,x-.004,x+.004,.02),(1.013,x-.004,x+.004,.02)],'313235',n=2)
        for i,y in enumerate([.798,.897,.99]):
            k=.403+i*.024
            stamping('Bright grille blade',[(y-.015,-k,k,.023),(y,-k,k,.034),(y+.016,-k,k,.027)],bright)
        circle('Radiator bezel',0,.89,1,[(.086,.008),(.086,.036)],rubber,aspect=.67)
        circle('Radiator badge',0,.89,1,[(.086,.033),(.081,.049),(.068,.049),(.065,.042)],bright,aspect=.67)
        circle('Radiator inset',0,.89,1,[(.066,.044),(.001,.047)],'1c2635',aspect=.67)
        box('Plate holder',0,.511,-2.25,.491,.165,.063,black,.014)
        box('Front plate',0,.511,-2.284,.463,.145,.012,'353737')
    else:
        stamping('Air slot',[(.671,-.417,.417,.002),(.705,-.455,.455,.004),(.924,-.455,.455,.001),(.951,-.414,.414,0)],black,returnDepth=.022)
        for y in (.708,.753,.798,.843,.888):
            stamping('Stamped vane',[(y,-.427,.427,.007),(y+.017,-.432,.432,.012)],'555655')
        for i in range(3):
            ang=i*math.tau/3
            def rhombus(dx,dy):
                return (math.cos(ang)*dx-math.sin(ang)*dy,.831+math.sin(ang)*dx+math.cos(ang)*dy,-2.216)
            badge=[rhombus(dx,dy) for dx,dy in [(0,0),(.018,.034),(0,.069),(-.018,.034)]]
            make('Triple lozenge',badge,[(0,1,2,3)],bright)
            skin('Lozenge support',[[p,(p[0],p[1],-2.18)] for p in badge+[badge[0]]],rubber)
        box('Plate holder',0,.471,-2.218,.479,.156,.034,black,.006)
        box('Black plate',0,.471,-2.239,.461,.146,.017,'353737')
    for s in (-1,1):
        if wagon:
            shell=[(.737,.479,.73,0),(.753,.447,.776,.005),(.818,.452,.829,.009),
                   (.947,.483,.912,.012),(1.004,.5,.915,.012),(1.039,.546,.811,.008),(1.049,.656,.745,.005)]
            circle('Fog pod',.64,.493,s,[(.122,-.02),(.11,.016),(.093,.021),(.085,.016)],'929997',True)
            circle('Deep fog recess',.64,.493,s,[(.086,.018),(.082,.006),(.069,.004),(.065,.009)],rubber,True)
            circle('Fog reflector',.64,.493,s,[(.067,.009),(.06,.015),(.047,.013),(.032,.019),(.001,.024)],'c1c6bf',True)
            circle('Fog bulb',.64,.493,s,[(.028,.023),(.005,.029)],'f3f4da',True)
            x,y=.59,.884
        else:
            shell=[(.685,.495,.795,.004),(.71,.473,.844,.006),(.946,.48,.86,.004),(.975,.51,.816,.002)]
            x,y=.604,.827
            stamping('Bumper air slot',[(.422,.288,.615,-.006),(.495,.276,.644,-.003),(.534,.311,.62,-.003)],black,s,0,True,6,.026)
            stamping('Apron signal',[(.451,.699,.82,-.002),(.516,.69,.838,-.001)],orange,s,.002,True,5,.027)
        stamping('Headlamp seal',shell,'2c3031',s,.006,False,10,.046)
        for gap,col,relief in [(.011,'90999e',.008),(.023,'d8e0e4',.013)]:
            lens=[(y+gap if i==0 else y-gap if i==len(shell)-1 else y,l+gap,r-gap,h+relief) for i,(y,l,r,h) in enumerate(shell)]
            # Keep the two short shoulder rows in height order at rounded tips.
            lens[0]=((shell[0][0]+min(gap,.012)),*lens[0][1:])
            lens[-1]=((shell[-1][0]-min(gap,.008)),*lens[-1][1:])
            stamping('Lamp flutes',lens,col,s,.013,False,11)
        # Faceted concave parabola inside the clear lens. The reflected
        # skyline crosses a different set of prisms above and below the bulb.
        socket=[]
        for j in range(14):
            a=j*math.tau/14;b=a+math.tau/14
            def ray(theta,r,depth):
                return point(s*(x+math.cos(theta)*r),y+math.sin(theta)*r*.89,depth)
            cup=[ray(a,.109,.049),ray(b,.109,.049),ray(b,.028,.043),ray(a,.028,.043)]
            col=('c2cacc','a9bcc6','d4dddd','95a2ab','a7beca','afbac2','79838e',
                 'bdced2','e6eeee','cddde0','f7f5e7','dfecf0','f7f3da','e7dfcc')[j]
            make('Reflector sector',cup,[(0,1,2,3)],col)
            socket.append([ray(a,.109,.006),cup[0]])
        skin('Reflector housing',socket+[socket[0]],'828b91')
        circle('Bulb cap',x,y,s,[(.033,.044),(.025,.054),(.004,.06)],'ccc9b2',aspect=.78)
        stamping('Horizontal lens break',[(y+.018,x-.121,x+.121,.054),(y+.025,x-.12,x+.12,.053)],steel,s,n=6)
        if wagon:
            arc=[(.817,.794,.814,.028),(.924,.744,.867,.03),(.998,.789,.884,.026)]
        else:
            arc=[(.705,.762,.81,.023),(.734,.742,.83,.025),(.932,.744,.83,.024),(.959,.766,.802,.025)]
        # The amber lens sits above the bowed flutes. Fit each rib inside
        # its own tapered section, including the narrower ends.
        arc=[(h,l,r,d+.017) for h,l,r,d in arc]
        stamping('Wrapped amber blinker',arc,'ea973a',s,.004,False,6,.034)
        for j in (1,2,3):
            h=arc[0][0]+(arc[-1][0]-arc[0][0])*j/4
            rib=[atLevel(arc,y1) for y1 in (h-.0025,h+.0025)]
            stamping('Blinker rib',[(y1,l+.006,r-.006,d+.005) for y1,l,r,d in rib],'ffd192',s,n=5)

def laminatedScreen(name,bottom,top,sag,camber):
    # One continuous formed sheet. The glass, rubber fillet and recess
    # share an edge loop, so the black surround cannot break through.
    by,bw,bz=bottom
    ty,tw,tz=top
    side=1 if bz<0 else -1
    def point(u,t):
        edge=abs(u)**10
        f=t+.05*edge*(1-2*t)
        x=u*(bw+(tw-bw)*f)
        y=by+(ty-by)*f
        z=bz+(tz-bz)*f+side*(sag*wrapDepth(u)-camber*4*f*(1-f))
        return Vector((x,y,z))
    samples=[-1,-.984,-.945,-.885,-.793,-.687,-.52,-.33,-.16,0,.16,.33,.52,.687,.793,.885,.945,.984,1]
    rows=[0,.022,.082,.18,.34,.52,.69,.84,.926,.98,1]
    n=len(samples)
    v=[point(u*(1-.035*abs(2*t-1)**16),t) for t in rows for u in samples]
    f=[(j-n-1,j-1,j,j-n) for j in range(n,len(v)) if j%n]
    make(name,v,f,glass,0,True)
    edge=v[:n]+v[2*n-1::n]+list(reversed(v[-n:-1]))+list(reversed(v[n:-n:n]))
    loops=[(.0,0),(.005,.004),(.014,.005),(.023,-.002),(.027,-.094)]
    seal=[];faces=[]
    n=len(edge)
    for i,p in enumerate(edge):
        tangent=edge[(i+1)%n]-edge[i-1]
        a=Vector((0,0,1)).cross(tangent).normalized()*-1
        for j,(span,h) in enumerate(loops):
            dx=span*a.x
            dy=span*a.y
            dz=(tz-bz)/(ty-by)*dy+side*(sag*(wrapDepth((p.x+dx)/bw)-wrapDepth(p.x/bw))-h)
            seal.append(p+Vector((dx,dy,dz)))
            if j:
                k=i*len(loops)+j
                b=((i-1)%n)*len(loops)+j
                faces.append((b-1,k-1,k,b))
    make(name+' bonded reveal',seal,faces,rubber,0,True)

def glassBlade(s,y,z,w,sag):
    # The wiper also follows the bow, including the outside tip.
    p=None
    for i in range(7):
        x=s*.357-.233+.481*i/6
        q=(x,y+i*.002,z+sag*wrapDepth(x/w)+i*.001)
        if p:tube('Wiper blade',p,q,.01,black,6)
        p=q
    tube('Wiper arm',(s*.29,y-.05,z+.01),(s*.37,y+.008,z-.008),.009,rubber,6)

group('LightCab')
box('Frame',0,.464,0,1.32,.264,3.98,rubber,.027)
pressing('Front bumper',[(.378,.887,-2.206,-1.9,.1,.039),(.395,.909,-2.218,-1.896,.114,.043),
 (.422,.92,-2.225,-1.888,.12,.046),(.523,.92,-2.224,-1.888,.12,.046),
 (.556,.914,-2.216,-1.893,.116,.044),(.577,.891,-2.195,-1.9,.105,.04)],rubber,returnEnd=1)
box('Rear step',0,.342,2.054,1.83,.118,.136,steel,.018)
pickupCab=[(.425,.799,-2.143,-.588,.126,.038),(.621,.882,-2.165,-.572,.109,.03),
 (.749,.892,-2.174,-.569,.096,.027),(.922,.892,-2.167,-.566,.106,.037),
 (.963,.886,-2.162,-.565,.109,.042),(1.009,.891,-2.157,-.565,.111,.046),
 (1.101,.89,-2.15,-.565,.115,.049),(1.161,.886,-2.144,-.565,.124,.055),
 (1.184,.88,-2.141,-.565,.128,.058),
 (1.93,.816,-1.826,-.604,.096,.043),(2.012,.808,-1.79,-.607,.117,.034)]
pressing('Cab stamping',pickupCab,paint)
pressing('Rain gutter',[(1.996,.836,-1.837,-.582,.106,.05),(2.018,.836,-1.836,-.587,.106,.05)],rubber)
pressing('Crowned roof',[(2.016,.828,-1.832,-.589,.108,.048),(2.057,.806,-1.807,-.61,.126,.04),
 (2.079,.748,-1.746,-.669,.123,.034),(2.089,.605,-1.676,-.743,.115,.021)],paint)
for j in range(-2,3):box('Pressed roof rib',.263*j,2.089,-1.19,.035,.014,.941,paint,.005)
laminatedScreen('Pickup screen',(1.209,.772,-2.178),(1.928,.71,-1.869),.086,.013)
for g,c in [(0,rubber),(.024,glass)]:
    glazing('Cab rear',[(1.31+g,.62-g,-.519+.34*g),(1.36,.66-g,-.52+.34*g),
       (1.835,.647-g,-.551+.34*g),(1.89-g,.599-g,-.555+.34*g)],
       [j*.125 for j in range(-8,9)],lambda r,t,u:(u*r[1],r[0],r[2]-.029*u*u+.018*t*(1-t)),c,(0,0,-.069))
noseStamp(False)
box('Rear chassis',0,.614,2.011,1.791,.395,.085,steel)
box('Plate backing',0,.553,2.067,.512,.184,.047,rubber)
box('Rear plate',0,.553,2.093,.465,.154,.016,'e2bb35')
for z in [-1.352,1.282]:tube('Axle',(-.872,.336,z),(.872,.336,z),.059,steel)
for s in (-1,1):
    # Door window follows the lean of the cab's side panel.
    for g,c in [(0,black),(.026,glass)]:
        sideGlass('Cab side seal' if not g else 'Door glazing',[
          (1.215+g,-1.985+g,-.814-g,.892+g*.19),(1.282,-1.997+g,-.781-g,.888+g*.19),
          (1.867,-1.745+g,-.781-g,.836+g*.44),(1.927-g,-1.688+g,-.822-g,.83+g*.44)],c,.019,s)
    box('Door handle',s*.897,1.116,-.885,.041,.048,.187,rubber,.011)
    box('Release lever',s*.919,1.121,-.885,.012,.015,.132,steel)
    for a,b in ((-2.012,-1.933),(-1.916,-.757)):
        skin('Cab crease',[[(s*x,y,z) for z in (a,b)]
            for x,y in ((.886,.956),(.899,.96),(.899,.974),(.886,.979))],steel)
    box('Turn indicator',s*.896,.856,-2,.018,.065,.125,orange)
    tube('Wing mirror stalk',(s*.886,1.28,-1.924),(s*1.032,1.332,-1.924),.024,rubber)
    wingMirror(s,(1.043,1.452,-1.924),.176,.288,.124)
    glassBlade(s,1.243,-2.2,.774,.089)
    # Keep both jambs on the flat portion, inboard of the rolled corners.
    for z in (-1.924,-.751):
        doorGap(s,pickupCab,z,.529,1.183)
    doorFoot(s,pickupCab,-1.924,-.751,.529,-1.352,.337,.499)
    tube('Sill trim',(s*.886,1.183,-1.926),(s*.886,1.183,-.749),.009,black,6)
    for z in [-1.352,1.282]:
        wheelLip(s,z,paint)
        box('Mud flap',s*.825,.282,z+.354,.231,.341,.026,rubber)
    box('Tail light surround',s*.674,.582,2.073,.367,.178,.054,rubber,.015)
    for k,c in enumerate((bright,red,orange)):
        box('Tail light lens',s*(.565+.116*k),.583,2.103,.107,.137,.017,c)
    box('Reflector',s*.648,.339,2.126,.233,.053,.009,red)
tube('Tail pipe',(.443,.273,1.516),(.443,.273,2.049),.039,steel)
tube('Exhaust',(.443,.273,2.046),(.443,.273,2.053),.031,black)

# FE 74 HD cab chassis, in metres. Axles, cab and track from KTB Fuso
# Indonesia's February 2025 dimensional sheet. Local fabricated box, ladder
# frame, rain visor, trim and hinges are original designs for this fleet.
group('DieselCab',12)
front,rear=-1.905,1.445
charcoal='2c3338'
amber='ffab30'
lens='e2f1fc'
alloy='aeb5b5'
box('Engine sump',0,.587,-2.023,1.065,.616,1.312,charcoal,.069)
box('Rear crossmember',0,.749,2.806,1.962,.247,.156,charcoal,.033)
tube('Propeller shaft',(0,.546,-1.4),(0,.406,rear),.068,steel)
tube('Differential',(-.213,.403,rear),(.213,.403,rear),.193,charcoal,14)
for z in (front,rear):
    tube('Axle',(-.747,.403,z),(.747,.403,z),.086,charcoal)
for s in (-1,1):
    box('C channel',s*.347,.744,0,.093,.189,5.709,'292d2e')
    for z in (front,rear):
        box('Spring pack',s*.359,.535,z,.079,.073,1.268,charcoal)
        for end in [-1,1]:
            tube('Spring hanger',(s*.359,.542,z+.601*end),(s*.359,.686,z+.628*end),.051,steel,6)
    box('Side underrun brackets',s*.825,.704,-.241,.05,.411,.082,charcoal)
    for y in (.435,.557):box('Side underrun rail',s*.906,y,-.235,.055,.075,1.924,alloy)
    box('Diesel tank' if s<0 else 'Battery case',s*.627,.627,-.253,.44,.416,1.133,steel if s<0 else charcoal,.053)
    for z in (-.603,.092):box('Tank strap',s*.85,.637,z,.025,.381,.057,rubber)
    box('Guard hanger',s*.352,.522,2.799,.073,.468,.129,rubber)
    box('Rear mudflap',s*.748,.481,1.939,.49,.544,.039,rubber)
    box('Front splash guard',s*.709,.539,-1.462,.335,.496,.033,charcoal)
box('Rear impact guard',0,.376,2.894,1.983,.133,.172,steel,.018)
box('Rear step tread',0,.461,2.89,1.11,.042,.179,charcoal)
box('Rear mount',0,.694,2.889,.56,.236,.075,rubber)
box('Rear plate',0,.693,2.944,.464,.151,.017,'e2bb35')
tube('Exhaust',(.425,.455,1.916),(.425,.444,2.84),.062,steel)
tube('Tailpipe opening',(.425,.444,2.841),(.425,.444,2.847),.052,black)
# Rolled front and narrower rear corner radii follow the cab stampings.
# Separate shoulder rows avoid pinching when the windscreen leans back.
def pressed(name,levels,c):
    rings=[]
    for y,w,nose,tail,r,bow in levels:
        t=min(.066,r)
        arc=[(0,y,nose),(.53*w,y,nose+bow*.21)]
        for j in range(6):
            a=j*math.pi/10
            arc.append((w-r+r*math.sin(a),y,nose+bow+r*(1-math.cos(a))))
        arc.extend([(w,y,nose+r+bow+.024),(w,y,tail-t-.029)])
        for j in range(4):
            a=j*math.pi/6
            arc.append((w-t+t*math.cos(a),y,tail-t+t*math.sin(a)))
        arc.extend([(.55*w,y,tail),(0,y,tail)])
        rings.append(arc+[(-x,y,z) for x,y,z in arc[-2:0:-1]])
    n=len(rings[0])
    edges=[]
    for j in range(len(rings)-1):
        for i in range(n):
            a=j*n+i;b=j*n+(i+1)%n
            edges.append((a,b,b+n,a+n))
    top=(len(rings)-1)*n
    return make(name,[v for row in rings for v in row],
                edges+[tuple(range(n)),tuple(range(top,top+n))],c,0,True)

canterBody=[
    (.835,.832,-2.882,-1.379,.146,.022),
    (.871,.85,-2.912,-1.349,.131,.021),
    (1.021,.864,-2.923,-1.345,.131,.024),
    (1.045,.867,-2.926,-1.345,.134,.023),
    (1.083,.865,-2.928,-1.344,.136,.022),
    (1.133,.867,-2.932,-1.343,.144,.019),
    (1.243,.871,-2.935,-1.343,.145,.023),
    (1.294,.877,-2.942,-1.343,.143,.027),
    (1.336,.875,-2.948,-1.342,.139,.03),
    (1.398,.874,-2.947,-1.342,.112,.032),
    (1.477,.872,-2.924,-1.342,.111,.034),
    (1.93,.841,-2.79,-1.368,.112,.035),
    (2.079,.831,-2.743,-1.38,.124,.034),
    (2.135,.827,-2.728,-1.384,.126,.031),
    (2.173,.814,-2.698,-1.388,.116,.023)]
pressed('Canter shoulder',canterBody,paint)
canterLedge=[
    (.609,.81,-2.853,-2.517,.109,.012),
    (.667,.857,-2.913,-2.49,.13,.017),
    (.727,.863,-2.926,-2.468,.127,.019),
    (.829,.86,-2.918,-2.455,.127,.019),
    (.91,.844,-2.898,-2.457,.13,.021)]
pressed('Lower cab ledge',canterLedge,paint)
canterBumper=[
    (.385,.828,-2.921,-2.716,.098,.011),
    (.401,.862,-2.952,-2.675,.122,.013),
    (.434,.881,-2.971,-2.646,.145,.018),
    (.476,.886,-2.979,-2.637,.145,.025),
    (.594,.884,-2.975,-2.633,.154,.027),
    (.643,.871,-2.952,-2.631,.149,.023),
    (.667,.854,-2.918,-2.637,.122,.022)]
pressed('Wraparound bumper',canterBumper,paint)
pressed('Bumper undertray',[(.352,.786,-2.896,-2.642,.102,.014),
    (.367,.81,-2.922,-2.638,.113,.018),(.389,.844,-2.93,-2.628,.122,.018),
    (.418,.855,-2.918,-2.628,.12,.014)],charcoal)
box('Air slot',0,.539,-2.971,1.037,.183,.02,rubber,.009)
box('Plate',0,.548,-2.982,.464,.151,.005,'e2bb35')
pressed('Hemmed gutter',[(2.138,.829,-2.721,-1.366,.115,.03),
    (2.151,.848,-2.735,-1.347,.121,.027),(2.168,.842,-2.732,-1.351,.131,.028)],'bc7813')
pressed('Crowned roof',[(2.161,.829,-2.723,-1.361,.116,.026),
    (2.188,.817,-2.708,-1.37,.137,.023),(2.214,.789,-2.685,-1.386,.147,.02),
    (2.233,.729,-2.647,-1.422,.167,.014),(2.241,.621,-2.562,-1.507,.168,.008)],paint)
for j in range(-2,3):box('Roof rib',j*.272,2.242,-2.061,.033,.006,.937,paint)
# The tall Canter's laminated screen and wipers share one press curve.
def wipeBlade(x,y,z,w,span,wrap):
    def at(i):
        u=x+(i/6-.5)*span
        return (u,y+i*.003,z+wrap*wrapDepth(u/w))
    for j in range(6):tube('Curved blade',at(j),at(j+1),.012,rubber,5)
    tube('Pendulum arm',(x-.124,y-.112,z+.026),at(3),.011,black,6)
    tube('Drive shaft',(x-.124,y-.112,z+.103),(x-.124,y-.112,z+.026),.014,black,6)
bowedPane('Window seal',[(1.362,.804,-3.018),(1.402,.841,-3.011),
                          (2.072,.786,-2.816),(2.129,.745,-2.799)],rubber,.099,.014)
bowedPane('Laminated windshield',[(1.409,.772,-3.018),(1.449,.804,-3.006),
                                   (2.036,.753,-2.835),(2.094,.726,-2.817)],glass,.083,.015)
bowedPane('Sun filter',[(2.001,.755,-2.858),(2.033,.752,-2.846),(2.094,.726,-2.824)],'152937',.083,.004)
box('Visor',0,2.143,-2.738,1.591,.036,.191,rubber,.016)
loft('Radiator surround',[(.693,.506,-2.94,-2.883),(1.064,.565,-2.956,-2.899)],rubber,.023)
for y in (.756,.843,.93,1.019):
    box('Grille blade',0,y,-2.956,.872+y*.199,.026,.023,steel)
box('Badge surround',0,.9,-2.96,.202,.245,.029,charcoal,.014)
for y in (1.09,1.285):
    tube('Pressed accent',(-.537,y,-2.932),(.537,y,-2.932),.007,'d19815',6)
# Chamfered diamond fleet emblem
make('Shield',[(0,1.,-2.978),(-.078,.896,-2.978),(0,.791,-2.978),(.078,.896,-2.978),(0,.93,-2.98)],
    [(j,(j+1)%4,4) for j in range(4)],bright)
# Interpolate against the forming dies so the lamps sweep around the same
# corner radius as the steel nose, rather than sitting in front of it.
def canterFace(levels,x,y):
    _,w,z,_,r,bow=atLevel(levels,y)
    if x<w-r:return z+bow*(x/(w-r))**2.5
    u=min(r,x-w+r)
    return z+bow+r-math.sqrt(max(0,r*r-u*u))

def lamps(s,van=False):
    # Surface coordinates (u,v) cover one entire headlamp. A double
    # return, polished reveal and convex insert give real depth to the lens.
    def point(u,v,d):
        if van:
            x=.405+.394*u-.007*v
            y=.664+.221*v+.019*u+.056*u*v
            z=vanFace(x,y)
        else:
            x=.523+.306*u+.013*v
            y=.693+.444*v+.008*u-.018*u*v
            if y<.812:z=canterFace(canterLedge,x,y)
            else:
                a=canterFace(canterLedge,x,.812)
                b=canterFace(canterBody,x,max(y,.92))
                z=a+(b-a)*min(1,(y-.812)/.108)
        return (s*x,y,z-d)
    def insert(name,bounds,col,profile):
        l,r,b,t=bounds
        rings=[]
        for shrink,d in profile:
            # Rounded rectangles sampled more densely at the four corners.
            rx=(r-l)*shrink*.5;ry=(t-b)*shrink*.5
            ring=[]
            for j in range(25):
                a=j*math.tau/24
                def power(v):return math.copysign(abs(v)**.34,v)
                u=(l+r)*.5+rx*power(math.cos(a))
                v=(b+t)*.5+ry*power(math.sin(a))
                ring.append(point(u,v,d))
            rings.append(ring)
        skin(name,rings,col)
        if profile[-1][0]<=.31:
            make(name+' centre',rings[-1][:-1],[tuple(range(24))],col)
    insert('Fitted gasket',(0,1,0,1),rubber,[(1,-.018),(1,.006),(.961,.018),(.935,.018)])
    insert('Rolled reflector rim',(.03,.97,.033,.967),alloy,[(1,.015),(.975,.023),(.892,.021),(.29,.011)])
    def diffuser(name,bounds,c):
        insert(name,bounds,c,[(1,.018),(.924,.024),(.62,.03),(.275,.033)])
    if van:
        diffuser('Main lamp',(.066,.774,.101,.897),lens)
        diffuser('Amber return',(.782,.922,.102,.898),amber)
        for u0,w in ((.285,.157),(.594,.128)):
            def ring(r,d):
                return [point(u0+r*w*math.cos(a*math.pi/8),.491+r*.258*math.sin(a*math.pi/8),d) for a in range(17)]
            skin('Reflector bowl',[ring(1,.033),ring(.85,.041),ring(.47,.036)],bright)
            make('Projector pupil',ring(.485,.037)[:-1],[tuple(range(16))],'7897a7')
    else:
        diffuser('Main beam',(.09,.91,.088,.412),lens)
        diffuser('Dipped beam',(.09,.91,.439,.761),lens)
        diffuser('Turn signal',(.094,.906,.782,.919),amber)
        for j in range(5):
            u=.219+.135*j
            for v in (.117,.467):
                skin('Fluted lens',[[point(u+k,y,.034) for k in (0,.013)] for y in (v,v+.253)],bright)
        def fog(u,v,depth):
            x=.574+.207*u;y=.487+.109*v
            return (s*x,y,canterFace(canterBumper,x,y)-depth)
        for inset,c,d in ((0,black,.005),(.076,orange,.011)):
            skin('Bumper lamp',[[fog(inset+pad+(1-2*(inset+pad))*i/8,v,d) for i in range(9)]
                              for v,pad in [(inset,.06),(.21,0),(.79,0),(1-inset,.06)]],c)
for s in (-1,1):
    box('Cab step well',s*.717,.669,-2.465,.142,.306,.299,rubber,.024)
    box('Door step',s*.75,.499,-2.508,.267,.063,.329,steel,.018)
    for j in range(4):box('Grip',s*.761,.533,-2.606+.069*j,.207,.018,.023,rubber)
    # The recessed step and arch share a single radiused upper jamb.
    skin('Step eyebrow',[[(s*x,y,z) for z in (-2.714,-2.609,-2.527,-2.395,-2.298)]
                          for x,y in ((.776,.783),(.844,.783),(.861,.805),
                                      (.862,.85),(.856,.898),(.842,.936))],paint)
    skin('Step cheek',[[(s*x,y,z) for x,z in ((.752,-2.644),(.818,-2.633),
                    (.849,-2.588),(.856,-2.561),(.846,-2.539),(.792,-2.517))]
                   for y in (.503,.58,.702,.819)],paint)
    # Fold the lip over a dark wheel tub. The outer shoulder continues
    # into the door skin and closes the triangular gap above each step.
    def arch(x,r):
        return [(s*x,.403+r*math.sin(a*math.pi/24),front-r*math.cos(a*math.pi/24)) for a in range(25)]
    skin('Inner splash liner',[arch(.631,.431),arch(.841,.431),arch(.858,.439)],charcoal)
    upper=[arch(x,r) for x,r in ((.829,.437),(.871,.437),(.883,.442),(.888,.452),(.888,.468),(.882,.481),(.869,.496))]
    outer=upper[-1]
    for t,x in ((.186,.866),(.79,.86),(1,.841)):
        upper.append([(s*x,y+t*(.948-y),z+(z-front)*t*.095) for _,y,z in outer])
    skin('Drawn wheel arch',upper,paint)
    skin('Wheel arch return',[outer,arch(.75,.482)],paint)
    skin('Lower fender edge',[[(s*x,y,front+t*z) for x,y,z in
           ((.754,.418,.434),(.869,.416,.438),(.877,.412,.474),(.865,.418,.496))]
           for t in (-1,-1.012)],paint)
    for k,c in ((0,rubber),(.025,glass)):
        coords=[(1.335+k,-2.606+k,-2.559+k),(1.394+k,-2.763+k,-2.218-k),
                (1.506+k,-2.731+k,-1.519-k),(2.045-k,-2.583+k,-1.519-k),
                (2.088-k,-2.537+k,-1.548-k)]
        sideGlass('Door seal' if not k else 'Door glass',
                  [(y,l,r,.887-.066*(y-1.394)+k*.29) for y,l,r in coords],c,.02,s)
    for a,b in zip([(s*.909,1.395,-2.426),(s*.901,1.698,-2.411)],
                   [(s*.901,1.698,-2.411),(s*.86,2.069,-2.389)]):
        tube('Division post',a,b,.017,rubber,7)
    doorGap(s,canterBody,-1.452,1.028,1.482)
    box('Door handle',s*.882,1.336,-1.633,.039,.072,.203,rubber,.016)
    box('Indicator',s*.873,1.113,-2.613,.026,.061,.137,orange,.012)
    for y,c in [(1.028,'dc991b'),(1.043,paint)]:
        tube('Door return',(s*.869,y,-2.46),(s*.869,y,-1.452),.009,c)
    doorGap(s,canterBody,-2.46,1.028,1.318,-2.593)
    tube('Belt moulding',(s*.881,1.318,-2.593),(s*.878,1.482,-1.452),.007,'946411',6)
    tube('Mirror top arm',(s*.841,1.998,-2.559),(s*1.108,2.045,-2.734),.022,rubber)
    tube('Mirror bottom arm',(s*.887,1.365,-2.664),(s*1.108,1.371,-2.734),.022,rubber)
    tube('Mirror post',(s*1.108,1.371,-2.734),(s*1.108,2.045,-2.734),.02,rubber)
    wingMirror(s,(1.071,1.728,-2.721),.231,.408,.141,3.72,.214)
    wipeBlade(s*.374,1.449,-3.024,.804,.594,.083)
    lamps(s)
    box('Tail light housing',s*.713,.701,2.891,.487,.208,.1,rubber,.027)
    for j,c in enumerate((bright,red,orange)):
        box('Prismatic lens',s*(.57+.143*j),.704,2.945,.131,.142,.025,c)
    for x in (.365,.765):box('Retroreflective trim',s*x,.38,2.978,.323,.059,.004,'d71c29')

# Stamped steel fascia and lower cooling fins, door reinforcement,
# anti-glare visor, side convex inspection glass and cab clearance lights.
for s in (-1,1):
    for j in range(3):
        box('Lower grille fins',s*.366,.497+j*.046,-2.983,.231,.012,.002,steel)
    for j in range(4):
        box('Radiator air guide',s*(.137+.105*j),.884,-2.947,.014,.304,.018,charcoal)
    box('Clearance lamp',s*.649,2.192,-2.687,.143,.052,.054,amber,.016)
    skin('Bumper return seam',[[(s*x,y,canterFace(canterLedge,x,y)-.008)
                 for x in (.502,.57,.65,.728,.773,.8,.828,.849)] for y in (.672,.683)],charcoal)
    tube('Access grab handle',(s*.89,1.499,-1.437),(s*.867,1.894,-1.437),.017,charcoal)
    for y in (1.49,1.89):
        tube('Rail socket',(s*.807,y,-1.437),(s*(.89-.056*(y-1.49)),y,-1.437),.024,steel)
    box('Drip visor',s*.857,2.088,-2.076,.065,.038,.959,rubber,.012)
    box('Door plate',s*.879,1.178,-1.878,.015,.098,.315,'353738')
    for j in range(3):
        box('Door badge',s*.889,1.18,-1.963+.089*j,.008,.047,.068,bright if j<2 else red)
    for j in range(3):
        box('Rear lens diffuser',s*(.57+.143*j),.716,2.96,.103,.013,.004,['ede4da','cc1816','fcad4b'][j])
tube('Near side mirror arm',(-.993,1.371,-2.732),(-1.065,1.319,-2.722),.023,rubber)
wingMirror(-1,(1.065,1.262,-2.719),.219,.219,.086,2,.321)
# Rounded nose aero deflector fitted to the forward face of the box.
# Roll the roof deflector down both cheeks without a hard vertical seam.
fairing=[(2.217,.728,-2.373),(2.24,.741,-2.314),(2.291,.747,-2.222),
         (2.368,.753,-2.104),(2.471,.761,-1.932),(2.591,.783,-1.71),
         (2.664,.799,-1.561),(2.706,.811,-1.459),(2.729,.819,-1.361),
         (2.743,.824,-1.273),(2.748,.827,-1.188)]
def caprow(y,w,z):
    a=[(w*u,2.214+(y-2.214)*h,z+.103*u*u)
       for u,h in [(0,1.04),(.44,1.03),(.695,1.004),(.811,.97),(.892,.912),
                   (.951,.811),(.984,.678),(.998,.506),(1,.288),(1,.02)]]
    return [(-x,y,z) for x,y,z in a[:0:-1]]+a
skin('Air deflector',[caprow(*level) for level in fairing],paint)
for s in (-1,1):
    tube('Deflector bead',(s*.749,2.227,-2.208),(s*.82,2.227,-1.207),.018,'be8914',7)
# Rolled alloy cargo box with folded beads and long locking bars.
group('ParcelBox',12)
box('Insulated body',0,2.008,.834,1.977,2.147,4.053,white,.02)
box('Load threshold',0,.931,.835,2.029,.126,4.119,steel)
box('Roof band',0,3.095,.835,2.03,.09,4.119,bright,.036)
for i in range(-3,4):
    box('Insulated roof channel',i*.258,3.139,.835,.041,.013,3.882,'cdd0cb',.005)
for s in (-1,1):
    for z in (-1.159,2.827):
        box('Cast roof cap',s*.974,3.083,z,.105,.129,.157,steel,.042)
        box('Bottom corner shoe',s*.973,.971,z,.099,.161,.165,alloy,.028)
for j in range(8):box('Floor joist',0,.865,-1.123+.548*j,1.947,.065,.063,charcoal)
for s in (-1,1):
    x=s*.996
    for z in (-1.16,2.83):box('Corner guard',x,2.022,z,.036,2.052,.072,alloy,.014)
    # Press the side ribs into a single corrugated sheet.
    v=[];f=[]
    for j in range(12):
        for dy,depth in ((0,.99),(.018,1.001),(.043,1.001),(.058,.99)):
            y=1.101+j*.165+dy
            i=len(v)
            v.extend([(s*depth,y,-1.118),(s*depth,y,2.791)])
            if i:f.append((i-2,i-1,i+1,i))
    make('Pressed aluminium wall',v,f,white)
    for j in range(9):
        box('Reflective strip',s*1.016,.931,-.917+.439*j,.009,.049,.292,'ffb020')
    for z in (-1.037,.835,2.721):box('Marker',s*1.007,3.087,z,.013,.054,.123,amber)
    box('Roller seal',s*.49,2.016,2.867,.962,2.059,.023,charcoal)
    box('Rear door',s*.49,2.016,2.885,.911,2.01,.022,'dcdbd2')
    for x in (.05,.93):box('Door perimeter',s*x,2.016,2.903,.031,2.002,.018,alloy)
    for y in (1.231,2.018,2.792):
        box('Hinge strap',s*.826,y,2.921,.264,.068,.027,steel)
        tube('Hinge pin',(s*.945,y-.06,2.942),(s*.945,y+.06,2.942),.026,bright)
        for x in (.727,.858):tube('Bolt',(s*x,y,2.934),(s*x,y,2.946),.014,bright,6)
    tube('Latch rod',(s*.208,.951,2.931),(s*.208,3.072,2.931),.023,steel)
    for y in (.991,1.485,2.56,3.032):box('Locked collar',s*.208,y,2.93,.077,.089,.066,bright)
    box('Lever stop',s*.486,1.482,2.921,.092,.133,.043,steel)
    box('Lever',s*.393,1.469,2.953,.391,.047,.049,rubber)
    box('Marker light',s*.871,3.093,2.903,.146,.048,.029,red)
    for y in (1.078,2.941):box('Warning tape',s*.49,y,2.899,.848,.051,.005,'cb2116')
    box('Striplight',s*.899,2.013,2.901,.032,1.881,.006,'cb2116')

# Open platform with ratchet straps, timber produce crates and tarpaulin.
group('MarketBed',3)
box('Tray',0,.796,.801,1.824,.137,2.513,steel,.018)
for side in (-1,1):
    box('Dropside',side*.884,1.091,.804,.069,.538,2.496,paint)
    for z in (-.418,.384,1.217,2.003):box('Stanchion',side*.919,1.082,z,.039,.553,.077,steel)
    box('Top rail',side*.884,1.362,.79,.097,.042,2.511,steel)
    for y in (.977,1.119,1.257):
        # Pressed sheet with feathered ends and a double return at the fold.
        skin('Pressed rib',[[(side*(.917+lift*d),y+dy,z) for z,d in
            ((-.398,0),(-.353,.88),(-.297,1),(1.901,1),(1.966,.88),(2.012,0))]
            for dy,lift in ((-.042,0),(-.03,.011),(-.021,.015),(.021,.015),(.03,.011),(.042,0))],paint)
    box('Headboard bar',side*.812,1.504,-.415,.067,1.311,.057,steel)
    for y in (1.47,1.79,2.13):box('Headboard tie',0,y,-.415,1.691,.034,.042,steel)
box('Tailgate',0,1.098,2.023,1.736,.526,.066,paint,.024)
for y in (.886,1.305):box('Tailgate rib',0,y,2.058,1.675,.028,.022,steel)
for x in (-.793,.793):
    box('Latch',x,1.231,2.071,.093,.167,.052,black)
    box('Hinge',x,.866,2.069,.134,.067,.041,bright)
for i,(x,z,n) in enumerate([(-.403,.016,2),(.394,.036,2),(-.396,.821,1),(-.398,1.567,2),(.399,1.557,1)]):
    h=n*.473
    box('Produce',x,.868+h*.5,z,.668,h-.018,.658,dark)
    for a in (-.338,.338):
        for b in (-.341,.341):box('Crate corner',x+a,.871+h*.5,z+b,.045,h,.047,wood)
    for row in range(3*n):
        y=.946+.156*row
        c='9d6037' if row%2 else 'c88d53'
        for side in (-1,1):
            box('Slat',x+.343*side,y,z,.032,.122,.696,c)
            box('Slat',x,y,z+.354*side,.693,.122,.039,c)
tube('Canvas roll',(.411,1.265,.598),(.411,1.265,1.157),.365,green,14)
for z in (.663,1.105):tube('Strap',(.411,1.265,z),(.411,1.265,z+.046),.371,'b78c5b',14)
for x in (-.827,.827):
    tube('Tie down',(x,1.291,.12),(-x,1.827,.857),.018,'d2a655',6)

# Light commercial wheel. Sidewalls, tread, rim and five exposed bolts.
group('DeliveryWheel',6)
def ring(name,profile,c):
    n=20
    verts=[(x,r*math.cos(math.tau*i/n),r*math.sin(math.tau*i/n)) for x,r in profile for i in range(n)]
    faces=[]
    for j in range(len(profile)-1):
        for i in range(n):
            a=j*n+i;b=j*n+(i+1)%n
            faces.append((a,b,b+n,a+n))
    make(name,verts,faces,c,0,True)
ring('Tyre',[(-.108,.168),(-.11,.301),(-.081,.336),(.076,.336),(.112,.301),(.115,.219),(.106,.187)],'232326')
ring('Pressed rim',[(.106,.202),(.123,.192),(.107,.167),(.097,.142),(.11,.099),(.108,.042)],bright)
tube('Wheel hub',(.088,0,0),(.131,0,0),.058,steel,12)
for n in range(5):
    a=n*math.tau/5
    y,z=.074*math.cos(a),.074*math.sin(a)
    tube('Lug nut',(.102,y,z),(.129,y,z),.012,black,6)
    tube('Vent',(.093,y*1.96,z*1.96),(.108,y*1.96,z*1.96),.027,rubber,8)
# Deep dish steel wheels. Six studs on a 16-inch wheel and 7.50 tyre.
group('DieselWheel',15)
ring('Sidewall',[(-.109,.194),(-.112,.364),(-.087,.403),(.087,.403),(.111,.36),(.102,.251),(.099,.204)],'212224')
ring('Steel dish',[(.093,.224),(.113,.208),(.095,.189),(.079,.164),(.079,.12),(.102,.098),(.104,.043)],'a6a5a0')
tube('Cap',(.089,0,0),(.119,0,0),.064,steel,12)
for j in range(6):
    t=j*math.tau/6
    for radius,x,c,size in [(.079,.114,black,.013),(.146,.085,rubber,.032)]:
        y,z=radius*math.cos(t),radius*math.sin(t)
        tube('Stud' if radius<.1 else 'Vent',(x-.019,y,z),(x,y,z),size,c,6)
# Boxy family wagon with a roof rack and a full-size rear-mounted spare.
group('RoofWagon',9)
box('Chassis',0,.441,-.038,1.593,.178,3.878,rubber,.04)
wagonBody=[(.422,.799,-2.12,1.88,.155,.038),(.612,.858,-2.158,1.91,.149,.048),
  (.738,.878,-2.163,1.923,.136,.051),(.861,.881,-2.151,1.924,.138,.058),
  (.995,.884,-2.131,1.92,.139,.062),(1.057,.883,-2.117,1.917,.141,.063),
  (1.093,.879,-2.1,1.916,.142,.063),(1.132,.872,-2.086,1.912,.15,.061),
  (1.151,.862,-2.072,1.909,.157,.058),(1.169,.846,-2.045,1.903,.169,.052),(1.18,.815,-2.017,1.897,.18,.045),
  (1.202,.68,-1.901,1.82,.211,.03)]
pressing('Wagon body',wagonBody,paint)
wagonPillars=[(1.154,.857,-1.25,1.873,.134,.053),(1.281,.844,-1.147,1.849,.136,.041),
  (1.744,.775,-.761,1.745,.11,.039),(1.842,.754,-.677,1.721,.127,.037)]
pressing('Pillars',wagonPillars,paint)
laminatedScreen('Wagon windshield',(1.231,.784,-1.307),(1.784,.694,-.844),.109,.013)
laminatedScreen('Tailgate glass',(1.241,.667,1.922),(1.764,.6,1.794),.045,.012)
pressing('Roof',[(1.806,.759,-.723,1.727,.116,.061),(1.854,.762,-.723,1.731,.133,.057),
 (1.897,.725,-.68,1.703,.128,.057),(1.919,.627,-.561,1.63,.138,.049),
 (1.926,.432,-.392,1.458,.151,.038)],paint)
box('Brake light',0,1.852,1.726,.413,.038,.042,red)
for z in (-.45,.41,1.42):box('Roof crossbeam',0,1.993,z,1.421,.047,.062,steel)
for z in (-1.352,1.282):tube('Axle',(-.821,.336,z),(.821,.336,z),.068,steel)
noseStamp(True)
pressing('Rear bumper',[(.32,.837,1.684,1.968,.112,.057),(.402,.892,1.679,2.045,.114,.061),
  (.604,.891,1.691,2.034,.113,.054),(.673,.876,1.707,1.963,.122,.05)],'858a8b',returnEnd=-1)
box('Rear step',0,.373,1.984,1.163,.044,.154,bright)
box('Plate holder',0,.525,2.047,.518,.184,.094,black)
box('Plate',0,.553,2.094,.46,.149,.02,'e2bb35')
for s in [-1,1]:
    x=s*.688
    tube('Roof rail',(x,1.962,-.526),(x,1.962,1.456),.033,steel)
    for z in (-.478,1.414):box('Rail support',x,1.933,z,.078,.081,.157,rubber)
    for z in (-1.352,1.282):
        wheelLip(s,z,'858a8b')
        box('Mudflap',s*.811,.32,z+.346,.242,.382,.041,rubber)
    # Cut each run of trim at the same door boundary as the steel beneath.
    # The B and C cuts continue up the taper between the window seals.
    cuts=(-1.106,-.072,.876)
    for a,b in zip((-1.933,*cuts),(*cuts,1.767)):
        box('Side moulding',s*.878,.864,(a+b)*.5,.027,.042,b-a-.012,'818788',.007)
        if a>=cuts[0]:
            tube('Beltline trim',(s*.858,1.209,max(-1.05,a+.006)),(s*.858,1.209,min(1.71,b-.006)),.009,rubber,6)
    doorGap(s,wagonBody,cuts[0],.705,1.151)
    skin('Door corner',[[(s*x,y,z+t) for t in (-.003,.003)]
         for x,y,z in ((.865,1.151,cuts[0]),(.851,1.169,-1.087),(.855,1.21,-1.05))],black)
    for z in cuts[1:]:
        doorGap(s,wagonBody,z,.61,1.158)
        doorGap(s,wagonPillars,z,1.158,1.793)
    skin('Sill cladding',[[(s*(.839+offset*depth),y,z) for z,depth in
        ((-.938,.12),(-.916,.81),(-.88,1),(.808,1),(.844,.81),(.863,.12))]
        for y,offset in ((.428,-.037),(.43,.034),(.448,.056),(.483,.061),(.563,.063),
                         (.582,.058),(.612,.057),(.628,.044),(.635,-.01))],'858a8b')
    for a,b in [(-.916,cuts[1]-.006),(cuts[1]+.006,.844)]:
        box('Side impact strip',s*.899,.597,(a+b)*.5,.022,.018,b-a,bright,.006)
    box('Step',s*.877,.388,0,.142,.068,1.819,steel,.022)
    box('Indicator',s*.881,.975,-1.86,.041,.06,.124,orange)
    # Tall lamps climb the rear pillars on either side of the hatch glass,
    # and wrap onto the quarter panel. Reflectors sit in the bumper.
    def pillarLamp(name,y0,y1,inset,lift,c):
        rows=[]
        for t in (0,.25,.5,.75,1):
            y=y0+(y1-y0)*t
            h=(y-1.2)/.55
            x=.852-.076*h
            z=1.899-.122*h+lift
            rows.append([(s*a,y,b) for a,b in ((x-.142+inset,z+.004),(x-.115+inset,z+.021),
                (x-.052,z+.012),(x-.019-inset*.5,z-.026),(x+.006+lift*.4,z-.083),(x+.009+lift*.4,z-.133+inset))])
        skin(name,rows,c)
    pillarLamp('Taillight housing',1.196,1.752,0,.004,rubber)
    for y0,y1,c in ((1.215,1.31,bright),(1.318,1.424,orange),(1.432,1.733,red)):
        pillarLamp('Lens',y0,y1,.013,.014,c)
    box('Bumper reflector',s*.69,.53,2.05,.15,.06,.03,red,.01)
    # Hood shut line, upturned A-pillar and the upper edge of the cladding.
    seam=[(.667,1.088,-2.024),(.713,1.166,-1.94),(.742,1.184,-1.875),(.789,1.189,-1.249)]
    for a,b in zip(seam,seam[1:]):
        tube('Bonnet gap',(s*a[0],*a[1:]),(s*b[0],*b[1:]),.005,steel,5)
    tube('Wing line',(s*.881,1.077,-1.851),(s*.884,1.086,-1.106),.006,steel,5)
    for z0,z1,lean,end in [(-1.117,-.104,.433,.009),(-.041,.846,.013,.024),(.907,1.739,.018,.126)]:
        for g,c in [(0,rubber),(.022,glass)]:
            sideGlass('Door glazing' if g else 'Door seal',[
              (1.21+g,z0+.046+g,z1-.059-g,.862+g*.18),
              (1.267,z0+.07*lean+g,z1-g,.857+g*.34),
              (1.712,z0+.909*lean+g,z1-.81*end-g,.791+g*.34),
              (1.778-g,z0+lean+.048+g,z1-end-.068-g,.78+g*.44)],c,.024,s)
    glassBlade(s,1.255,-1.312,.783,.114)
    for z in (-.137,.764):
        box('Handle',s*.887,1.102,z-.064,.036,.049,.122,rubber,.01)
        box('Latch lever',s*.905,1.108,z-.064,.009,.014,.098,steel)
    make('Mirror sail',[(s*.883,1.228,-1.075),(s*.883,1.228,-.883),(s*.858,1.435,-.883)],[(0,1,2)],rubber)
    tube('Mirror arm',(s*.867,1.266,-.934),(s*.998,1.293,-.938),.029,black)
    wingMirror(s,(1.041,1.335,-.945),.214,.157,.132,2.87)
tube('Spare tyre',(-.183,1.055,1.919),(-.183,1.055,2.169),.339,rubber,24)
tube('Spare rim',(-.183,1.055,2.17),(-.183,1.055,2.189),.213,bright,24)
tube('Hub',(-.183,1.055,2.184),(-.183,1.055,2.211),.091,steel,16)
for j in range(8):
    angle=j*math.tau/8
    x,y=-.183+.155*math.cos(angle),1.055+.155*math.sin(angle)
    tube('Vent',(x,y,2.188),(x,y,2.195),.031,black,8)
box('Handle',.455,1.035,1.929,.212,.069,.038,rubber,.014)

# Gran Max Blind Van 1.3. Based on Daihatsu Indonesia MB 2022 drawing
# 4045 x 1665 x 1900. White pressed panels, sealed van sides, liftgate.
group('GranMax',18)
levels=[(.259,.762,-1.92,1.943),(.319,.802,-2.003,2.011),(.39,.818,-2.022,2.022),
        (.56,.824,-2.012,2.013),(.603,.816,-1.996,1.984),(.644,.821,-1.972,1.961),(.696,.829,-1.961,1.957),
        (.81,.831,-1.948,1.951),(.897,.832,-1.924,1.947),(.957,.83,-1.876,1.945),
        (1.007,.828,-1.822,1.943),(1.037,.827,-1.783,1.942),(1.074,.825,-1.733,1.941),
        (1.099,.819,-1.688,1.939),
        (1.26,.804,-1.58,1.931),(1.571,.776,-1.36,1.908),(1.762,.747,-1.218,1.887),
        (1.823,.719,-1.165,1.876),(1.865,.666,-1.109,1.851),(1.888,.551,-1.026,1.776),
        (1.9,.343,-.927,1.671)]
def vanrow(y,w,f,b):
    # Short parabolic prow and a tighter return at the tail lamps.
    side=[(0,y,f),(.36*w,y,f+.004),(.63*w,y,f+.013),
          (w-.186,y,f+.029),(w-.12,y,f+.049),(w-.077,y,f+.076),
          (w-.034,y,f+.119),(w-.007,y,f+.175),(w,y,f+.233),
          (w,y,b-.193),(w-.005,y,b-.123),(w-.019,y,b-.076),
          (w-.042,y,b-.043),(w-.076,y,b-.025),(w-.121,y,b-.012),
          (.55*w,y,b-.004),(0,y,b)]
    # The final crown narrows below the width of the main body.
    if w<.56:
        side=[(x*w/.718,y1,z) for x,y1,z in vanrow(y,.718,f,b)[:17]]
    return side+[(-x,y,z) for x,y,z in side[-2::-1]]
rows=[vanrow(*p) for p in levels]
def vanFace(x,y):
    # Follow the same stamped corner profile as the adjacent bonnet.
    row=vanrow(*atLevel(levels,y))
    for p,q in zip(row[:8],row[1:9]):
        if q[0]>=x:
            return p[2]+(q[2]-p[2])*(x-p[0])/(q[0]-p[0])
    return row[8][2]

def bumperSkin(name,start,end,c):
    # The side belt is formed separately below the doors, leaving physical
    # openings all the way round both tyres, including at the low sill.
    points=[p for row in rows[start:end+1] for p in row]
    n=len(rows[0]);faces=[]
    for j in range(start,end):
        for i in range(n-1):
            if j<6 and i in (8,23):continue
            a=(j-start)*n+i
            faces.append((a,a+1,a+n+1,a+n))
    make(name,points,faces,c,0,True)
bumperSkin('Black bumper chin',0,1,rubber)
bumperSkin('Delivery shell',1,len(rows)-1,paint)
for s in (-1,1):
    def contour(y,z):
        return (s*atLevel(levels,y)[1],y,z)
    for j in range(6):
        a,b=levels[j],levels[j+1]
        for frontBand in (True,False):
            def endcap(row):
                y,w,f,r=row
                p,q=(f+.233,-1.685) if frontBand else (1.695,r-.193)
                return [contour(y,p),contour(y,q)]
            skin('Radiused valance return',[endcap(a),endcap(b)],rubber if j<1 else paint)
    skin('Lower door skin',[[contour(y,-.955),contour(y,.965)] for y,*_ in levels[:7]],paint)
    for z in (-1.32,1.33):
        def opening(r):
            return [(z-r,.259)]+[(z-r*math.cos(j*math.pi/24),.294+r*math.sin(j*math.pi/24)) for j in range(25)]+[(z+r,.259)]
        skin('Dark splash tray',[[(s*x,y,v) for v,y in opening(.323)] for x in (.638,.781)],rubber)
        lip=[[(s*(atLevel(levels,y)[1]+h),y,v) for v,y in opening(r)]
             for h,r in ((-.043,.323),(-.003,.323),(.008,.326),(.014,.334),(.015,.343),(.01,.354),(0,.365))]
        skin('Rolled wheel lip',lip,paint)
        crown=opening(.365)[1:-1]
        # Match every height on the valance and door at either end. The
        # inner loops shorten smoothly as they approach the arch crown.
        heights=[.294]+[row[0] for row in levels[1:7]]
        skin('Pressed quarter panel',[[contour(y+(.696-y)*(h-.294)/.402,v)
             for v,y in crown] for h in heights],paint)
make('Roof crown',rows[-1][:-1],[tuple(range(len(rows[-1])-1))],paint)
pressed('Stamped floor pan',[(.198,.478,-1.446,1.574,.112,.022),
     (.226,.581,-1.608,1.724,.133,.021),(.293,.621,-1.784,1.84,.138,.022),
     (.351,.627,-1.896,1.925,.138,.022)],rubber)
box('Rocker sill',0,.293,.005,1.557,.09,1.91,paint,.025)
for side in [-1,1]:
    tube('Rolled lower sill',(side*.807,.332,-.958),(side*.807,.332,.966),.014,paint)
    jamb=doorFoot(side,levels,-1.445,.809,.354,-1.32,.294,.383)
    doorGap(side,levels,-1.445,jamb,1.098,-1.532)
    for z1,z2 in [(-1.459,-.476),(-.422,.778),(.838,1.748)]:
        tube('Belt reveal',(side*.828,1.094,z1),(side*.828,1.094,z2),.009,'c6c7c6',6)
        # A soft bead formed from the door itself runs into the shut lines.
        skin('Stamped side crease',[[(side*(.829+lift*f),y,z) for z,f in
              ((z1,.05),(z1+.05,.88),(z1+.115,1),(z2-.115,1),(z2-.05,.88),(z2,.05))]
              for y,lift in ((.741,0),(.76,.007),(.769,.01),(.778,.009),(.794,0))],paint)
    for b in [1.08,1.819]:
        tube('Hatch reveal',(side*.625,b,1.948 if b<1.2 else 1.875),
             (side*.125,b,1.958 if b<1.2 else 1.884),.005,steel,6)
    for a,b in zip(levels[8:15],levels[9:16]):
        tube('Liftgate shutline',(side*(a[1]-.132),a[0],a[3]-.006),
             (side*(b[1]-.132),b[0],b[3]-.006),.005,steel,6)
box('Brake lamp surround',0,1.795,1.895,.474,.054,.029,rubber,.013)
box('Third brake light',0,1.796,1.911,.431,.035,.014,red,.006)
box('Cooler intake',0,.453,-2.015,.901,.168,.029,black,.014)
for y in (.4,.451,.502):box('Intake',0,y,-2.032,.844,.019,.012,'42494d',.005)
for x in (-.337,-.16,.16,.337):box('Cooling vane',x,.455,-2.029,.012,.138,.008,steel)
box('Front plate plinth',0,.58,-1.991,.476,.158,.086,rubber,.006)
box('Front plate',0,.58,-2.037,.464,.152,.014,black)
skin('Bow grille',[[ (x,y,vanFace(abs(x),y)-d) for x in (-.44,-.396,-.25,0,.25,.396,.44)]
    for y,d in ((.681,.002),(.695,.016),(.718,.018),(.813,.018),(.833,.009),(.838,.002))],black)
for h in (.725,.778):
    skin('Curved lamella',[[(x,h+dy,vanFace(abs(x),h)-d) for x in (-.411,-.29,0,.29,.411)]
        for dy,d in ((-.012,.012),(-.005,.027),(.006,.03),(.013,.018))],steel)
for s in (-1,1):
    lamps(s,True)
    seal=[(.71,.982,-1.76),(.651,.965,-1.846),(.483,.954,-1.865),(.22,.952,-1.883),(0,.951,-1.889)]
    for a,b in zip(seal,seal[1:]):
        tube('Bonnet seam',(s*a[0],*a[1:]),(s*b[0],*b[1:]),.0045,steel,6)
    for z in (-1.32,1.33):
        box('Mudflap',s*.732,.262,z+.327,.185,.211,.022,black)
    def side(y):
        for a,b in zip(levels,levels[1:]):
            if y<=b[0]:return a[1]+(b[1]-a[1])*(y-a[0])/(b[0]-a[0])
    def panel(rows,col,d):
        skin('Sliding panel' if col==paint else 'Window seal',
            [[(s*(side(y)+d),y,z) for z in (l,r)] for y,l,r in rows],col)
    for l,r in ((-.405,.76),(.849,1.732)):
        for k,col in ((0,'a7a8a3'),(.018,paint)):
            panel([(1.13+k,l+.046,r-.046),(1.187,l+k,r-k),(1.571,l+k,r-.013-k),
                   (1.704,l+k,r-.029-k),(1.752-k,l+.055,r-.07)],col,.004+.36*k)
        # Fold the bright rim down into the long sliding door recess.
        skin('Window blank lower return',[[(s*(side(y)+h),y,z) for z in (l+.049,r-.05)]
             for y,h in ((1.126,0),(1.132,.005),(1.146,.011),(1.161,.01))],paint)
    for k,c in ((0,rubber),(.026,glass)):
        coords=[(1.109+k,-1.53+k,-.515-k),(1.17,-1.552+k,-.49-k),
               (1.571,-1.273+k,-.49-k),(1.696,-1.178+k,-.491-k),
               (1.763-k,-1.117+k,-.542-k)]
        sideGlass('Window moulding' if not k else 'Cab door glazing',
                  [(y,l,r,side(y)+.008+k*.29) for y,l,r in coords],c,.019,s)
    for z in (-.444,.809):
        seam=[.354]+[a[0] for a in levels if .354<a[0]<1.815]+[1.815]
        skin('Door reveal',[[(s*(side(y)+.002),y,z+t) for t in (-.0032,.0032)] for y in seam],'818588')
    box('Side slide track',s*.827,1.041,1.265,.018,.048,.885,steel)
    for z in (-.624,-.275):
        box('Handle pocket',s*.833,.992,z,.022,.077,.143,black,.01)
        box('Pull latch',s*.845,1.004,z,.011,.028,.134,steel)
    tube('Mirror stalk',(s*.814,1.17,-1.47),(s*.939,1.188,-1.499),.024,black)
    wingMirror(s,(.952,1.283,-1.49),.179,.241,.147,2.91,.257)
    box('Lamp surround',s*.733,.862,1.91,.164,.503,.077,rubber,.032)
    for j,col in enumerate((bright,red,orange,red)):
        box('Lamp lens',s*.734,.697+j*.113,1.95,.139,.104,.023,col,.011)
    tube('Hatch edge',(s*.651,.61,1.949),(s*.651,1.094,1.93),.006,steel)
    wipeBlade(s*.349,1.144,-1.749,.716,.507,.074)
    a=s*.349-.118
    tube('Blade hinge',(a,1.068,-1.797+.041*abs(a)),
         (s*.349,1.156,-1.745),.009,black,6)
for k,c in ((0,rubber),(.031,glass)):
    bowedPane('Van windscreen',[(1.068+k,.681-k,-1.792+k*.43),(1.157,.744-k,-1.727-k*.31),
        (1.57,.693-k,-1.432-k*.30),(1.714,.658-k,-1.323-k*.31),(1.775-k,.596-k,-1.273-k*1.094)],
        c,.094-.47*k,.022)
    bowedPane('Hatch glass',[(1.098+k,.605-k,1.981+k*.22),(1.156,.654-k,1.978+k*.22),
        (1.571,.638-k,1.951+k*.23),(1.709,.613-k,1.937+k*.23),(1.756-k,.547-k,1.929+k*.23)],
        c,.043-.32*k,.008)
box('Hatch pocket',0,.846,1.953,.509,.194,.026,steel,.012)
box('Rear plate',0,.845,1.969,.465,.149,.009,black)
box('Hatch release',0,.963,1.965,.358,.04,.062,rubber,.012)
for j in range(-2,3):box('Roof channel',j*.209,1.896,.384,.026,.014,2.199,paint,.005)
# Follow the swept nose and the nearly vertical hatch. A fixed depth
# leaves the top of the front badge suspended over the bonnet.
for nose,y in [(True,.9),(False,1.038)]:
    def badgePoint(x,h,d):
        z=vanFace(abs(x),h)-d if nose else atLevel(levels,h)[3]+d
        return x,h,z
    sketch=[(math.cos(j*math.tau/16),math.sin(j*math.tau/16)) for j in range(17)]
    skin('Badge rim',[[badgePoint(x*rx,y+v*ry,d) for x,v in sketch]
         for rx,ry,d in ((.062,.036,-.004),(.062,.036,.012),(.054,.029,.012),(.054,.029,-.004))],bright)
    for x in (-.022,.02):
        tube('Mark',badgePoint(x-.014,y-.017,.004),badgePoint(x+.015,y+.016,.004),.006,bright)
def rake(name,belt,rise,hinge,shift,span):
    """Lay a cab back to its measured windscreen angle.

    Sheet metal, glass, seals, mirrors and wipers go through one mapping so
    no seam opens. The beltline climbs by rise. Above it everything between
    the nose and the fixed hinge post leans back, up to shift at the roof.
    """
    def ease(a,b,x):
        t=max(0.,min(1.,(x-a)/(b-a)));return t*t*(3-2*t)
    low,high,front=span
    for obj in bpy.data.collections[name].objects:
        coords=obj.data.vertices
        for v in coords:
            y,z=v.co.z,-v.co.y
            lean=shift*max(0.,min(1.,(y-belt)/(high-belt)))
            if z<hinge and lean:
                t=max(0.,min(1.,(hinge-z)/(hinge-front(y))))
                z+=lean*t
            y+=rise*ease(low,belt,y)*(1-ease(belt+.04,high-.12,y))
            v.co.z=y;v.co.y=-z
        obj.data.update()
rake('GranMax',1.09,.07,-.46,.27,(.86,1.84,lambda y:atLevel(levels,y)[2]))
rake('LightCab',1.18,.03,-.7,.2,(1.1,2.04,lambda y:atLevel(pickupCab,y)[2]))

bpy.ops.object.select_all(action='DESELECT')
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art'/'Traffic.blend'),compress=True)
deps=bpy.context.evaluated_depsgraph_get()
data={}
for group in bpy.data.collections:
    vertices={};faces=[]
    for obj in group.objects:
        evaluated=obj.evaluated_get(deps)
        mesh=evaluated.to_mesh()
        mesh.calc_loop_triangles()
        mat=bytes.fromhex(obj.data.materials[0].name)
        # Reject triangles that collapse at the game's millimetre precision.
        points=[Vector([round(1000*t) for t in v.co]) for v in mesh.vertices]
        for tri in mesh.loop_triangles:
            a,b,c=(points[i] for i in tri.vertices)
            if not (b-a).cross(c-a).length_squared:continue
            for i in tri.loops:
                p=points[mesh.loops[i].vertex_index]
                n=evaluated.matrix_world.to_3x3() @ mesh.corner_normals[i].vector
                buf=struct.pack('<3h3b3s',int(p.x),int(p.z),-int(p.y),*[round(127*v) for v in (n.x,n.z,-n.y)],mat)
                faces.append(vertices.setdefault(buf,len(vertices)))
        evaluated.to_mesh_clear()
    packed=struct.pack('<H',len(vertices))+b''.join(vertices)+struct.pack('<%dH'%len(faces),*faces)
    data[group.name]=base64.b64encode(packed).decode()
    print(group.name,len(faces)//3,'triangles',len(packed),'bytes')
(root/'src'/'traffic-meshes.json').write_text(json.dumps(data,separators=(',',':')))
