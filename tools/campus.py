"""Rebuild three original Kalimalang frontage models in a clean Blender process.
Run Blender --background --factory-startup --python tools/campus.py.
The centreline in src/places.json sets longitude and orientation in the game.
Signs are runtime canvas layers, kept separate from this opaque architectural kit.
"""
import bpy, struct, math, json, base64, ast
from pathlib import Path
from mathutils import Vector
from math import sin, cos, pi
root=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
offsets={}
# Use the same panel constructors and fixed-point axes as the Ruko kit,
# without executing its storefront build or overwriting the editable file.
utils=ast.parse((root/'tools/ruko.py').read_text())
utils.body=[n for n in utils.body if isinstance(n,ast.FunctionDef) and n.name in
            ['begin','pt','mesh','box','tube','planter']]
exec(compile(utils,'ruko.py','exec'))
ivory='d3cfc3'
concrete='b7b4ac'
teal='326b75'
alum='aaa99e'
rubber='26383d'
navy='1e3974'
blue='29599a'
cobalt='1c4486'
gold='c49946'
cream='ece5ce'
glass=('3c5a64','44666b','3f5f67','41585f','476a71','344e56')
def front(label,x,y,z,w,h,tone):
    mesh(label,[(x,y-h/2,z+w/2),(x,y-h/2,z-w/2),(x,y+h/2,z-w/2),(x,y+h/2,z+w/2)],[(0,1,2,3)],tone)

def gate(width,sign,half):
    # Low stone wall punctuated by open steel wickets. The lettering
    # plane projects 2 cm beyond the backing at x=11.53 in campus.js.
    box('Driveway',(4.88,.069,0),(15,.16,width+4),'8e908b')
    for s in (-1,1):
        z=s*(width*.25+2.5)
        box('Masonry boundary',(10.61,.52,z),(.37,.84,width/2-5),'ababa3')
        box('Coping',(10.61,.968,z),(.52,.112,width/2-5),cream)
        for j in range(4):
            zz=s*(5+(width*.5-5)*j/3)
            box('Gate pier',(10.61,1.29,zz),(.533,2.36,.533),concrete)
            box('Gate cap',(10.61,2.49,zz),(.615,.095,.615),ivory)
        for j in range(int(width*.5-5)*2):
            box('Railing',(10.61,1.47,s*(5.24+.5*j)),(.055,1.052,.061),rubber)
        box('Rail',(10.61,1.966,z),(.11,.066,width/2-5),rubber)
    box('Entry stone',(10.98,1.456,half),(.86,2.625,10.56),'4a5152')
    box('Name plate',(11.423,1.659,half),(.185,1.891,10.19),sign)
    box('Stone lintel',(11.04,2.832,half),(.98,.175,10.73),ivory)

def university(small):
    # The J1 massing is a broad converted plaza. J2 is a lower two-storey
    # neighbour with shaded corridors and a projecting entrance pavilion.
    w=30 if small else 60
    levels=2 if small else 6
    h=levels*3.82
    active=6 if small else 14
    site='GunadarmaJ2' if small else 'GunadarmaJ1'
    begin(site,92 if small else 0,h)
    gate(w,'524069',9.83 if small else 14.)
    # The terrain drops behind the raised road shoulder. Extend the
    # concrete pad through the sloped verge to support the entire plot.
    box('Foundation',(-7.81,-.716,0),(40.36,1.432,w+3.99),'817d72')
    box('Classroom block',(-14,h/2,0),(27.86,h,w),ivory)
    box('Roof cornice',(-13.7,h+.222,0),(29.49,.526,w+.81),concrete)
    # Recessed light and dark ribbon panes behind continuous sun blades.
    for j in range(levels):
        y=3.82*j
        box('Window reveal',(-.037,y+2.05,0),(.28,2.911,w-.761),rubber)
        for i in range(active):
            z=(i+.5-active/2)*(w-1)/active
            b=(w-1)/active
            front('Tinted glazing',.112,y+2.15,z,b-.102,2.348,glass[(j*3+i)%6])
            front('Upper sky reflection',.121,y+2.994,z,b-.12,.598,'678282')
            box('Centre mullion',(.16,y+2.148,z),(.098,2.43,.058),alum)
        for offset in (0,.192,.389):
            box('Horizontal sun blade',(.386,y+3.356+offset,0),(.962,.088,w+.365),ivory)
        box('Slab edge',(.169,y+.487,0),(.571,.7,w+.395),teal if j%2 else '49838c')
        for s in (-1,1):
            box('Side glazing',(-13.55,y+2.073,s*(w/2+.022)),(25.726,2.43,.081),glass[(j+1)%6])
            box('Side shade',(-13.55,y+3.38,s*(w/2+.31)),(26.91,.147,.722),ivory)
            for t in range(7):
                box('Side pilaster',(-1.27-t*4.079,y+1.984,s*(w/2+.112)),(.174,3.533,.24),ivory)
    for i in range(active//2+1):
        z=(i-active/4)*(w-1)/(active//2)
        box('White fin',(.445,h*.5,z),(.93,h+.196,.384),ivory)
        box('Metal return',(.942,h*.5,z),(.082,h+.22,.091),alum)
    centre=4.55 if small else 7.48
    box('Atrium',(.948,h/2,0),(1.892,h+.208,centre*2),rubber)
    for i in range(8):
        z=centre*((i+.5)/4-1)
        for j in range(levels):
            front('Atrium panes',1.898,j*3.82+1.933,z,centre/4-.093,3.691,glass[(i//2+2*j)%6])
        box('Atrium mullion',(1.961,h/2,z-centre/8),(.14,h,.071),alum)
    for s in (-1,1):
        box('Portal frame',(1.156,h/2,s*centre),(2.043,h+.688,.559),ivory)
        tube('Canopy column',(5.18,.087,s*4.82),(5.18,3.628,s*4.82),.237,ivory)
        box('Porte cochere beam',(3.25,3.358,s*4.82),(4.999,.388,.327),alum)
        planter(5.46,5.666*s)
    box('Entrance roof',(3.522,3.731,0),(6.296,.528,11.616),ivory)
    box('Entrance shadow',(6.675,3.668,0),(.08,.193,11.627),teal)
    # Sign backing extends slightly above the cornice of the atrium.
    box('University sign backing',(2.182,h-.575,0),(.697,3.861,centre*2+1.671),ivory)
    box('Top coping',(2.158,h+1.424,0),(.932,.169,centre*2+1.99),teal)
    # Near-side projecting identification readable in chase view.
    box('Campus blade',(2.506,5.561,centre+.401),(3.272,1.596,.194),'493565')
    if small:
        for s in (-1,1):
            box('Panelled portico',(1.869,2.211,s*8.49),(3.816,4.371,.697),concrete)
            box('Side arcade',(2.25,4.569,s*9.515),(5.15,.379,9.92),ivory)
    else:
        for s in (-1,1):
            for i in (0,1):
                z=s*(12.682+i*8.409)
                box('Ornamental projecting bay',(.677,12.388,z),(1.505,14.936,6.887),ivory)
                for j in range(4):
                    y=6.661+j*3.68
                    front('Shadowed windows',1.432,y,z,5.95,2.61,glass[(i+j)%6])
                    for n in (-1,0,1):box('Window rail',(1.492,y,z+1.48*n),(.13,2.621,.072),alum)
                    box('Box sill',(1.553,y-1.32,z),(.271,.152,6.16),teal)
        box('Lift room',(-6.765,h+1.378,2.25),(7.497,2.508,9.615),concrete)
        box('Lift roof',(-6.765,h+2.739,2.25),(7.872,.362,10.02),ivory)

def arch(x,y,z,w,h,band,tone):
    # Pointed arc with deep perpendicular returns, not a decal on a box.
    def boundary(inset):
        r=w*.5-inset
        run=[(z+r,y)]
        for j in range(17):
            a=pi*j/16
            run.append((z+r*cos(a),y+h-r-band+r*sin(a)*(1-.25*abs(cos(a)))-inset))
        return run+[(z-r,y)]
    rows=[]
    for xx,inset in ((x-.262,0),(x,0),(x,band),(x-.262,band)):
        rows.append([(xx,b,a) for a,b in boundary(inset)])
    n=len(rows[0])
    quads=[(j*n+i,j*n+i+n,j*n+i+n+1,j*n+i+1) for j in range(3) for i in range(n-1)]
    mesh('Arched surround',sum(rows,[]),quads,tone)

def dome(x,y,z,r,steps,n):
    # Latitude bands of navy, cobalt and ivory tesserae. A shared curved
    # surface gives a smooth silhouette without a tile texture or decals.
    pts=[];faces=[];tones=[]
    for j in range(steps+1):
        a=j*pi/(2*steps)
        for i in range(n):
            b=2*pi*i/n
            pts.append((x+r*cos(a)*cos(b),y+.889*r*sin(a),z+r*cos(a)*sin(b)))
    for j in range(steps):
        for i in range(n):
            k=j*n+i;t=j*n+(i+1)%n
            faces.append((k,k+n,t+n,t) if j<steps-1 else (k,k+n,t))
            diag=min((i+j)%8,(i-j)%8)
            tones.append(cream if diag==0 else '76a8bb' if diag==1 else cobalt if diag==2 else navy)
    grid=mesh('Mosaic cupola',pts,faces,navy)
    for colour in sorted(set(tones)):
        if colour==navy:continue
        mat=bpy.data.materials.get(colour) or bpy.data.materials.new(colour)
        mat.diffuse_color=[(v/255.)**2.2 for v in bytes.fromhex(colour)]+[1]
        grid.materials.append(mat)
    for p,t in zip(grid.polygons,tones):
        p.material_index=grid.materials.find(t)
        p.use_smooth=True
    for dy,amount,tone in [(-.557,1.017,cream),(-.21,1.031,blue)]:
        tube('Dome drum',(x,y+dy,z),(x,y+dy+.353,z),amount*r,tone,n)
    top=y+.889*r
    tube('Finial',(x,top-.03,z),(x,top+1.154,z),.058,gold,8)
    tube('Finial bead',(x,top+.42,z),(x,top+.754,z),.187,gold,8)

def masjid():
    begin('MasjidAlAzhar',-86,28)
    box('Raised prayer hall',(-14.9,5.047,0),(29.619,10.038,35.482),cream)
    box('Terrace',(-10.56,-.31,0),(39.65,2.179,39.86),'c8bba3')
    for i in range(5):
        box('Stone stair',(9.41+i*.338,.387-i*.073,0),(.371,.764-i*.144,11.573),ivory)
    for k in (-3,-2,-1,0,1,2,3):
        z=k*4.706
        front('Glazed timber doors',.007,3.782,z,3.58,5.933,'66402b')
        front('Glass panel',.027,4.26,z,3.35,4.245,'284d57')
        for a in (-1,0,1):
            box('Timber stile',(.078,3.769,z+a*1.148),(.108,5.824,.132),'a57542')
        arch(.398,.832,z,4.471,7.711,.332,blue)
        arch(.599,.832,z,3.856,7.285,.114,gold)
    for s in (-1,1):
        box('Blue tiled band',(-14.82,7.423,17.797*s),(29.338,.477,.269),cobalt)
        for i in range(6):
            xx=-2.42-4.807*i
            box('Clerestory',(xx,4.215,17.808*s),(3.64,5.289,.13),'285462')
            box('Buttress',(xx+2.19,4.42,17.911*s),(.48,8.631,.893),ivory)
        # Blue-and-ivory patterned twin towers framing the main cupola.
        z=s*17.36;x=1.981
        tube('Minaret base',(x,.61,z),(x,5.34,z),1.777,cream,12)
        tube('Minaret shaft',(x,5.26,z),(x,23.74,z),1.232,ivory,12)
        for j in range(8):
            points=[]
            for i in range(13):
                a=i*pi/6
                for edge in (0,.688):
                    points.append((x+1.254*cos(a),5.281+j*2.007+.697*(i%2)+edge,z+1.254*sin(a)))
            mesh('Chevron inlay',points,[(i,i+1,i+3,i+2) for i in range(0,24,2)],blue)
        for h,r,depth,tone in ((4.908,1.863,.351,blue),(12.88,1.536,.392,navy),
                               (20.837,1.691,.582,blue),(21.404,1.834,.205,cream),
                               (21.662,1.274,2.586,navy),(24.189,1.63,.462,cream)):
            tube('Minaret band',(x,h,z),(x,h+depth,z),r,tone,12)
        for i in range(8):
            a=i*pi/4
            tube('Lantern column',(x+1.382*cos(a),21.47,z+1.382*sin(a)),(x+1.382*cos(a),24.308,z+1.382*sin(a)),.116,cream,6)
        dome(x,24.857,z,1.524,6,16)
        box('Gate post',(7.047,4.289,s*5.642),(1.834,7.416,1.568),cream)
        box('Tile inlay',(7.973,4.327,s*5.649),(.102,7.236,.811),cobalt)
    for y,d,c in [(8.365,.47,blue),(8.719,.195,cream),(9.118,.645,navy),(9.647,.233,cream)]:
        box('Coursed frieze',(-14.22,y,0),(31.109,d,36.057),c)
    tube('Octagonal cupola base',(-12.61,9.525,0),(-12.61,11.625,0),11.88,cream,16)
    dome(-12.61,11.95,0,11.47,16,64)
    arch(8.133,.745,0,11.336,10.318,1.084,cobalt)
    arch(8.155,.745,0,11.215,10.14,.156,cream)
    arch(8.172,.745,0,9.284,9.366,.116,gold)
    box('Entry sign backing',(8.145,6.905,0),(.597,1.756,12.961),navy)
    for side in (-1,1):
        box('Canopy beam',(4.047,6.957,side*4.417),(7.809,.698,.464),cream)
        box('Courtyard railing',(8.062,1.377,side*12.491),(.371,1.249,12.229),cream)
        for j in range(10):
            box('Blue tile insert',(8.281,1.443,side*(7.072+j*1.166)),(.077,.914,.829),blue)

university(False)
university(True)
masjid()
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/Campus.blend'),compress=True)
data={}
for collection in bpy.data.collections:
    indices=[];vertices={}
    for obj in collection.objects:
        geo=obj.data
        geo.calc_loop_triangles()
        for tri in geo.loop_triangles:
            c=bytes.fromhex(geo.materials[tri.material_index].name)
            for k in tri.loops:
                p=obj.matrix_world@geo.vertices[geo.loops[k].vertex_index].co-offsets[collection.name]
                n=geo.corner_normals[k].vector
                v=struct.pack('<3h3b3s',*[round(v*1000) for v in (p.x,p.z,-p.y)],*[round(v*127) for v in (n.x,n.z,-n.y)],c)
                indices.append(vertices.setdefault(v,len(vertices)))
    blob=struct.pack('<H',len(vertices))+b''.join(vertices)+struct.pack('<%dH'%len(indices),*indices)
    data[collection.name]=base64.b64encode(blob).decode()
    print(collection.name,len(indices)//3,len(blob))
(root/'src/campus-meshes.json').write_text(json.dumps(data,separators=(',',':')))
