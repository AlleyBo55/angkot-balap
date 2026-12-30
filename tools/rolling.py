"""Editable Blender source for the stamped-steel wheels and mirrors.
Run Blender --background --factory-startup --python tools/rolling.py.
Axes in the game are +Y up, -Z forward. Distances are in metres.
"""
import base64, bpy, json, math, struct
from pathlib import Path
root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
def group(name):
    global collection
    collection=bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(collection)
def pt(x,y,z):
    return (x,-z,y)
def paint(o,color):
    mat=bpy.data.materials.get(color) or bpy.data.materials.new(color)
    mat.diffuse_color=tuple((v/255.)**2.2 for v in bytes.fromhex(color))+(1.,)
    mat.metallic=.64 if color in metal else .02
    mat.roughness=.51 if color in metal else .68
    o.data.materials.append(mat)
    if collection not in o.users_collection:collection.objects.link(o)
    for other in list(o.users_collection):
        if other!=collection:other.objects.unlink(o)
def surface(name,verts,faces,color,smooth=True,bands=None):
    name='GEO-'+name
    geom=bpy.data.meshes.new(name)
    geom.from_pydata(verts,[],faces)
    geom.update()
    o=bpy.data.objects.new(name,geom)
    paint(o,color)
    if bands:
        # Material breaks follow pressed rings. Keep common vertices for
        # continuous normals, then bake the swatches into the game mesh.
        for ink in dict.fromkeys(bands):
            if ink!=color:paint(o,ink)
        slots={m.name:i for i,m in enumerate(geom.materials)}
        for face,ink in zip(geom.polygons,bands,strict=True):
            face.material_index=slots[ink]
    for f in geom.polygons:f.use_smooth=smooth
    return o
def wheelpt(x,r,angle):
    return pt(x,r*math.cos(angle),r*math.sin(angle))
def lathe(name,profile,color,n=64,offset=(0,0),phase=0,bands=None):
    # Profile goes counter-clockwise from the back to the front flange.
    verts=[pt(x,offset[0]+r*math.cos(math.tau*j/n+phase),offset[1]+r*math.sin(math.tau*j/n+phase))
           for x,r in profile for j in range(n)]
    faces=[]
    for i in range(len(profile)-1):
        for j in range(n):
            a=i*n+j;b=i*n+(j+1)%n
            faces.append((a,b,b+n,a+n))
    # A hex nut needs planar flats even when it is part of the smooth wheel.
    return surface(name,verts,faces,color,smooth=n>6,
                   bands=[ink for ink in bands for _ in range(n)] if bands else None)
def part(name,center,size,color,bevel):
    bpy.ops.mesh.primitive_cube_add(size=1,location=pt(*center))
    o=bpy.context.object
    o.name=name
    o.dimensions=(size[0],size[2],size[1])
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    paint(o,color)
    if bevel:
        mod=o.modifiers.new('Bevel','BEVEL')
        mod.width=bevel;mod.segments=3;mod.harden_normals=True
        o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
    return o
def bolt(name,x,y,z,depth,r,color,n):
    bpy.ops.mesh.primitive_cylinder_add(vertices=n,radius=r,depth=depth,location=pt(x,y,z),rotation=(0,math.pi/2,0))
    o=bpy.context.object;o.name=name;paint(o,color)
    for f in o.data.polygons:f.use_smooth=n>8 and len(f.vertices)==4
def ventilated_disc():
    # The pressed web and the lip share 64 samples. Each patch is an
    # annulus deformed onto a 22.5 degree sector of the conical pan.
    verts=[];faces=[];ids={};bands=[]
    for j in range(16):
        phase=j*math.tau/16
        loops=[]
        for row in range(6):
            loop=[]
            for i in range(16):
                t=math.tau*i/16
                if row==0:
                    # Square perimeter in radius / azimuth space, with
                    # welded corners between neighboring sectors.
                    u=1.-min(2.,max(0.,(min(i,16-i)-2)*.5))
                    v=1.-min(2.,max(0.,(abs(i-4 if i<12 else i-20)-2)*.5))
                    r=.142+.027*u
                    a=phase+v*math.pi/16
                    x=.081-u*.015
                else:
                    # A rolled edge, straight punch and dark inner wall.
                    # The die draws the holes slightly longer radially.
                    radial,width,depth=((.023,.022,.001),(.020,.019,.004),
                                        (.018,.017,.003),(.017,.016,-.002),
                                        (.016,.015,-.013))[row-1]
                    r=.142+radial*math.cos(t)
                    a=phase+width/.142*math.sin(t)*(1+.07*math.cos(t))
                    x=.081-(r-.142)*.556+depth
                key=tuple(round(c,7) for c in wheelpt(x,r,a))
                if key not in ids:
                    ids[key]=len(verts);verts.append(key)
                loop.append(ids[key])
            loops.append(loop)
        for a,b,ink in zip(loops,loops[1:],[alloy,alloy,alloy,steel,shadow]):
            for i in range(16):
                faces.append((a[i-1],a[i],b[i],b[i-1]))
                bands.append(ink)
    surface('Deep drawn vented wheel pan',verts,faces,alloy,bands=bands)

def tread(side,outer):
    # Stagger the moulded shoulder lugs and centre blocks. The carcass
    # under these islands shows through the transverse drainage cuts.
    if outer:
        profile=[(.044,.326),(.046,.330),(.066,.329),(.08,.325),(.091,.319),(.1,.310),(.102,.306)]
    else:
        profile=[(.004,.326),(.007,.33),(.024,.33),(.035,.33),(.038,.326)]
    verts=[];faces=[]
    count=44
    for j in range(count):
        p=math.tau/count
        phase=(j+(.36 if side==1 else .08)+(.4 if outer else 0))*p
        start=len(verts)
        for x,r in profile:
            a=phase+min(.05,.84*x)-max(0,x-.07)*.32
            for t,h in ((.014,-.004),(.026,0),(.95,0),(.972,-.004)):
                verts.append(wheelpt(x*side,r+h,a+p*t))
        for k in range(len(profile)-1):
            for i in range(3):
                a=start+4*k+i
                face=(a,a+1,a+5,a+4)
                faces.append(face if side>0 else face[::-1])
    surface('Tread shoulder' if outer else 'Siped ribs',verts,faces,'27282a' if outer else '26272a')

def mould(text,angle,height,radius):
    # Broad original raised sidewall type. Each simple stroke is wrapped
    # around the tyre so lettering survives the 1 mm mesh quantization.
    glyphs={
        'A':'00 16 36 40|13 33','B':'06 00 30 41 42 33 03|33 44 45 36 06',
        'D':'06 00 30 41 45 36 06','E':'40 00 06 46|03 33',
        'G':'45 36 16 05 01 10 30 41 43 23',
        'I':'10 30|20 26|16 36','K':'00 06|46 02|13 40','L':'06 00 40',
        'M':'00 06|06 23 46|46 40','N':'00 06|06 40|40 46','R':'00 06 36 45 44 33 03|23 40',
        'S':'45 36 16 05 04 13 33 42 41 30 10 01','T':'06 46|26 20',
        'U':'06 01 10 30 41 46',
    }
    verts=[];faces=[];unit=height/6
    for j,char in enumerate(text):
        if char==' ':continue
        offset=(j-(len(text)-1)*.5)*6.3
        for path in glyphs[char].split('|'):
            points=[(int(p[0])-2+offset,int(p[1])-3) for p in path.split()]
            start=len(verts)
            for k,(u,v) in enumerate(points):
                lo=points[max(k-1,0)];hi=points[min(k+1,len(points)-1)]
                t=math.atan2(hi[1]-lo[1],hi[0]-lo[0])
                for d,x in ((-.69,.112),(-.5,.116),(.5,.116),(.69,.112)):
                    verts.append(wheelpt(x,radius+(v+d*math.cos(t))*unit,
                                         angle-(u-d*math.sin(t))*unit/radius))
            for k in range(len(points)-1):
                for i in range(3):
                    a=start+k*4+i
                    faces.append((a,a+4,a+5,a+1))
            end=len(verts)-4
            faces.append((start,start+1,start+2,start+3))
            faces.append((end+3,end+2,end+1,end))
    surface('Mould mark '+text,verts,faces,'414245')

def side_markers():
    # Moulded hatching in the two blank arcs between the legends.
    verts=[];faces=[]
    for sign in (-1,1):
        for i in range(-10,11):
            phase=sign*math.pi/2+i*.034
            end=.271-abs(i)*.001
            start=len(verts)
            for r in (.241,end):
                for t,x in ((-.008,.112),(0,.116),(.008,.112)):
                    verts.append(wheelpt(x,r,phase+t+(r-.25)*1.4))
            for j in range(2):
                a=start+j
                faces.append((a,a+3,a+4,a+1))
    surface('Sidewall hatch marks',verts,faces,'303133')
    # Small, slightly weathered rim balance clip.
    verts=[];faces=[]
    for j in range(6):
        a=1.87+j*.034
        start=len(verts)
        for x,r in ((.1,.199),(.105,.202),(.114,.199),(.116,.195),(.115,.187),(.11,.185)):
            verts.append(wheelpt(x,r,a))
        if j:
            for i in range(5):
                a=start+i
                faces.append((a-6,a,a+1,a-5))
    surface('Balance clip',verts,faces,'858988')

alloy='929694'
chrome='babbb5'
edge='a8aba7'
steel='737975'
shadow='4c504e'
black='18191d'
metal=[alloy,chrome,edge,steel,shadow,'727773','797c7e','94968f','9ea19e','858988','a6a8a6','646866','b4b4af']
group('RollingWheel')
lathe('Radial carcass',[
    (-.083,.184),(-.098,.201),(-.108,.234),(-.11,.272),(-.106,.298),
    (-.096,.31),(-.086,.319),(-.069,.325),(-.038,.326),(0,.326),
    (.038,.326),(.069,.325),(.086,.319),(.096,.31),(.103,.301),
    (.109,.288),(.113,.273),(.114,.255),(.113,.235),(.108,.218),
    (.101,.204),(.099,.19),(.099,.181)
], '252629')
for side in (-1,1):
    tread(side,True);tread(side,False)
lathe('Shoulder moulding',[(.107,.295),(.11,.293),(.11,.291),(.108,.288)],'343539')
lathe('Sidewall pinstripe',[(.11,.287),(.112,.285),(.111,.283)],'393a3c')
lathe('Rim protector',[(.111,.23),(.114,.228),(.114,.225),(.111,.222),(.108,.217)],'191a1d')
lathe('Raised bead',[(.108,.218),(.112,.214),(.111,.209),(.105,.206),(.101,.195)],'303033')
mould('KALIMALANG',0,.035,.256)
mould('RADIAL  TUBELESS',math.pi,.024,.256)
side_markers()
lathe('Recessed wheel barrel',[(-.093,.185),(-.093,.194),(-.084,.197),(-.076,.189),
                               (.072,.19),(.099,.196)],'858988')
# The unbroken return rolls into the weld beside the stamped pan. The two
# narrow contact edges catch the light while the inner channel stays dull.
lathe('Rolled lip and return',[(.099,.196),(.104,.199),(.109,.199),(.112,.197),
      (.113,.194),(.112,.191),(.109,.189),(.104,.188),(.094,.185),(.085,.182),
      (.082,.180),(.081,.177),(.079,.175),(.074,.174),(.069,.173),(.066,.169)],
      alloy,bands=[alloy,alloy,chrome,chrome,chrome,alloy,alloy,steel,steel,alloy,
                   alloy,alloy,steel,shadow,shadow])
lathe('Cast iron drum',[(-.078,.14),(-.062,.151),(.032,.157),(.04,.157),(.041,.118),(.04,.093)],'181818',32)
lathe('Drum edge',[(.035,.156),(.041,.156),(.043,.153),(.043,.151)],'413a34',32)
ventilated_disc()
lathe('Dish',[(.096,.115),(.100,.109),(.102,.103),(.102,.099),(.100,.095),
              (.097,.091),(.091,.085),(.086,.075),(.086,.059),
              (.088,.054),(.092,.050),(.092,.041)],alloy,
      bands=[alloy,alloy,alloy,alloy,alloy,alloy,steel,steel,steel,alloy,alloy])
lathe('Centre hub bevel',[(.09,.054),(.096,.05),(.097,.045),(.094,.041)],'9ea19e',32)
lathe('Grease cap flange',[(.093,.043),(.101,.042),(.103,.04),(.104,.035)],'646866',32)
lathe('Dust cap',[(.103,.037),(.107,.037),(.110,.035),(.117,.034),(.121,.031),
                  (.123,.027),(.124,.023),(.125,.011)],'a6a8a6',32,
      bands=[steel,edge,alloy,alloy,alloy,alloy,alloy])
bolt('Cap plug',.124,0,0,.003,.013,'94968f',12)
for j in range(5):
    a=j*math.tau/5
    y,z=.068*math.cos(a),.068*math.sin(a)
    lathe('Conical stud seat',[(.088,.022),(.092,.020),(.094,.017),(.094,.015),(.092,.012)],
          steel,16,(y,z),bands=[steel,edge,edge,shadow])
    bolt('Washer',.095,y,z,.003,.015,shadow,12)
    lathe('Plated hex nut',[(.095,.011),(.098,.013),(.110,.013),(.113,.011),(.114,.007),(.112,.006)],
          chrome,6,(y,z),a*.31,bands=[steel,edge,chrome,edge,shadow])
    bolt('Stud end',.114,y,z,.003,.006,steel,10)
# Offset valve sits between holes and clears the polished flange.
a=math.pi/16
y,z=.169*math.cos(a),.169*math.sin(a)
lathe('Valve stem',[(.063,.008),(.071,.008),(.078,.005),(.105,.004)],black,10,(y,z))
bolt('Valve cap',.107,y,z,.011,.005,'353639',10)
def mirror_pair(key,w,h,shape,rake,arc,yaw):
    """Continuous swept shells. The mould split, EPDM lip, and curved
    silvered plate form a single draw per pair, even in the showroom."""
    group(key)
    def strip(label,profile,n,fn,ink,bands=None):
        xyz=[];loops=[]
        for row in profile:
            first=len(xyz)
            if row[0]==0:
                # One welded pole avoids a dark pinhole after quantisation.
                xyz.append(fn(*row,0))
                loops.append([first]*n)
            else:
                xyz.extend(fn(*row,math.tau*j/n) for j in range(n))
                loops.append(list(range(first,first+n)))
        faces=[]
        for a,b in zip(loops,loops[1:]):
            for j in range(n):
                k=(j+1)%n
                ids=list(dict.fromkeys((a[j],a[k],b[k],b[j])))
                if side<0:ids.reverse()
                faces.append(ids)
        surface(label,xyz,faces,ink,bands=[v for v in bands for _ in range(n)] if bands else None)
    for side in (-1,1):
        def mount(x,y,z,ry,rz,a):
            return pt(side*x,y+ry*math.cos(a),z+rz*math.sin(a))
        # Thick base rubber mounts flush with a sloping door. A short
        # rising support meets the hinge below the actual mirror aperture.
        strip('Foot seal',[
            (.876,1.319,0,.058,.076),(.921,1.319,0,.061,.076),
            (.928,1.319,0,.060,.075),(.933,1.319,0,.056,.072),
            (.945,1.319,-.002,.051,.065),(.955,1.318,-.004,.040,.050)
        ],14,mount,'151619',['151619','151619','151619','292a2c','292a2c'])
        # A cast neck behind the boot meets a rounded swivel under the
        # housing. The thin retaining collar stays outside the glass.
        strip('Swing arm and swivel',[
            (.952,1.318,-.004,.040,.050),(.958,1.318,-.004,.034,.044),
            (.962,1.318,-.004,.034,.044),(.965,1.318,-.004,.031,.041),
            (.978,1.319,-.007,.026,.036),(.995,1.322,-.010,.023,.031),
            (1.016,1.328,-.014,.023,.032),(1.031,1.338,-.016,.030,.035),
            (1.045,1.353,-.016,.037,.037),(1.059,1.359,-.013,.030,.029),
            (1.071,1.362,-.012,.003,.003)
        ],10,mount,'292a2c',['151619','505153','151619','292a2c','292a2c',
                '292a2c','292a2c','292a2c','292a2c','292a2c'])
        def dome(r,depth,a):
            def rounded(t):return math.copysign(abs(t)**shape,t)
            u,v=rounded(math.cos(a)),rounded(math.sin(a))
            x=w*u*r*(1-rake*v*.49)
            y=h*v*r*(1-rake*u*.75)+rake*x*.31
            # True positive crown of the reflective plate. The outer
            # corner tips away from the nose, so the driver sees inward.
            d=depth-arc*((x/w)**2+(y/h)**2)*.5
            return pt(side*(1.070+x*math.cos(yaw)-d*math.sin(yaw)),
                      1.434+y,d*math.cos(yaw)+x*math.sin(yaw))
        strip('Formed mirror back',[
            (0,-.083),(.30,-.080),(.57,-.073),(.75,-.061),
            (.89,-.044),(.953,-.023),(.981,-.012),(1,.019),(.992,.035)
        ],24,dome,'242529')
        strip('Glass retainer',[
            (.992,.035),(.990,.038),(1,.041),(.992,.047),(.953,.055),(.908,.057)
        ],24,dome,'38393c',['151619','38393c','38393c','38393c','38393c'])
        strip('Rubber lip',[(.908,.057),(.877,.055),(.864,.049),(.850,.045)],24,dome,'151619')
        strip('Convex glass',[(v,.049) for v in (.864,.643,.42,.20,0)],
              24,dome,'7e929f')

# Half widths and heights in the three body jigs before family scaling.
mirror_pair('WingMirror',.102,.136,.56,.043,.011,.249)
mirror_pair('WingMirrorKijang',.129,.096,.62,.10,.012,.304)
mirror_pair('WingMirrorAPV',.125,.116,.73,.16,.015,.296)
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art'/'Rolling.blend'),compress=True)
deps=bpy.context.evaluated_depsgraph_get()
data={}
for group in bpy.data.collections:
    vertices={};faces=[]
    for obj in group.objects:
        evaluated=obj.evaluated_get(deps)
        mesh=evaluated.to_mesh()
        mesh.calc_loop_triangles()
        colors=[bytes.fromhex(material.name) for material in mesh.materials]
        for tri in mesh.loop_triangles:
            mat=colors[tri.material_index]
            for i in tri.loops:
                p=evaluated.matrix_world @ mesh.vertices[mesh.loops[i].vertex_index].co
                n=evaluated.matrix_world.to_3x3() @ mesh.corner_normals[i].vector
                buf=struct.pack('<3h3b3s',*[round(1000*v) for v in (p.x,p.z,-p.y)],*[round(127*v) for v in (n.x,n.z,-n.y)],mat)
                faces.append(vertices.setdefault(buf,len(vertices)))
        evaluated.to_mesh_clear()
    packed=struct.pack('<H',len(vertices))+b''.join(vertices)+struct.pack('<%dH'%len(faces),*faces)
    data[group.name]=base64.b64encode(packed).decode()
    print(group.name,len(faces)//3,'triangles',len(packed),'bytes')
(root/'src'/'rolling.json').write_text(json.dumps(data,separators=(',',':')))
