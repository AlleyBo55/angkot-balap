"""Bake Bekasi shophouse kits and pavement furniture from the storefront atlas.
Run in Blender 5.1 with --background --factory-startup --python tools/ruko.py.
The editable street is laid out along Blender's Y axis. In the game each kit
starts at the front wall and is oriented and instanced alongside the road.
"""
import bpy, math, base64, json, struct
from pathlib import Path
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
offsets = {}
atlas = bpy.data.images.load(str(root / 'public/art/shops.webp'))
atlas.pack()
photo = bpy.data.materials.new('Ruko storefront atlas')
photo.use_nodes = True
tex = photo.node_tree.nodes.new('ShaderNodeTexImage')
tex.image = atlas
photo.node_tree.links.new(tex.outputs['Color'], photo.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
# In material preview the four elevations display their source texture.
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            area.spaces.active.shading.color_type = 'TEXTURE'
            area.spaces.active.region_3d.view_distance = 32

def begin(name, offset, height):
    global group, origin, H
    group = bpy.data.collections.new(name)
    scene.collection.children.link(group)
    origin = Vector((0, offset, 0))
    offsets[name] = origin
    H = height

def pt(p):
    return Vector((p[0], -p[2], p[1]))

def mesh(name, points, faces, tone):
    geo = bpy.data.meshes.new(name)
    geo.from_pydata([pt(p) for p in points], [], faces)
    geo.update()
    obj = bpy.data.objects.new(name, geo)
    group.objects.link(obj)
    obj.location = origin
    if tone:
        mat = bpy.data.materials.get(tone) or bpy.data.materials.new(tone)
        mat.diffuse_color = [(v/255.)**2.2 for v in bytes.fromhex(tone)]+[1]
        geo.materials.append(mat)
    return geo

def box(name, at, size, tone, rise=0):
    # Use a sheared box for simple pitched roof and canopy sections.
    x, y, z = at
    w, h, d = size
    pts = [(x+a*w/2,y+b*h/2+a*rise/2,z+c*d/2)
           for a,b,c in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),
                         (-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
    faces = [(0,3,2,1),(4,5,6,7),(0,1,5,4),(2,3,7,6),(1,2,6,5),(0,4,7,3)]
    return mesh(name, pts, faces, tone)

def tube(name, a, b, radius, shade, count=8):
    a, b = Vector(a), Vector(b)
    axis = (b-a).normalized()
    u = axis.orthogonal().normalized()
    v = axis.cross(u)
    ring = [radius*(u*math.cos(math.tau*i/count)+v*math.sin(math.tau*i/count)) for i in range(count)]
    sides = [(i,(i+1)%count,(i+1)%count+count,i+count) for i in range(count)]
    sides += [tuple(reversed(range(count))),tuple(range(count,count*2))]
    geo = mesh(name, [p+n for p in (a,b) for n in ring], sides, shade)
    for face in geo.polygons:
        face.use_smooth = len(face.vertices)==4

plaster='c9bfad'
metal='43474a'
zinc='aaa596'
coal='272932'
port='b76434'

def shell(rect, parapet, storefront=None):
    left, top, right, bottom = rect
    h=storefront or H
    pts = [(0,h,4),(0,h,-4),(0,.02,-4),(0,.02,4)]
    plane = mesh('Photo elevation',pts,[(3,2,1,0)],None)
    plane.materials.append(photo)
    uv = plane.uv_layers.new(name='Street atlas')
    coords = [(left,top),(right,top),(right,bottom),(left,bottom)]
    for l in plane.loops:
        x,y = coords[l.vertex_index]
        uv.data[l.index].uv = (x/1254,1-y/1254)
    # The original wall, landing and photo plane remain batched at all distances.
    box('Party wall',(-4.08,H/2,0),(8,H,8),'999183')
    box('Shop plinth',(-.53,.06,0),(5,.13,8),'948b79')
    for s in [-1,1]:
        box('Concrete pier',(.042,H*.5,3.927*s),(.26,H,.18),plaster)
        box('Dado',(.063,.37,3.927*s),(.274,.69,.202),'776f64')
    if parapet:
        box('Concrete parapet',(-.04,H+.13,0),(.25,.39,8.02),plaster)
        box('Coping',(-.033,H+.334,0),(.41,.069,8.09),'a9a391')
    box('Doorstep',(.306,.161,0),(.63,.088,7.71),'b8ac96')

def ac(x,y,z):
    box('AC condenser cabinet',(x,y,z),(.41,.67,1.05),'d3cdbd')
    tube('Fan recess',(x+.206,y,z-.092),(x+.222,y,z-.092),.271,coal,12)
    tube('Motor hub',(x+.222,y,z-.092),(x+.251,y,z-.092),.081,'98948a')
    for i in range(-2,3):
        box('Fan guard',(x+.246,y+.084*i,z-.092),(.025,.023,.44),zinc)
    box('Compressor grille',(x+.213,y,z+.34),(.027,.442,.153),'79786c')
    for s in [-1,1]:
        box('Bracket',(x,y-.358,z+.427*s),(.464,.053,.04),metal)
    box('Line cover',(.055,y-.76,z+.61),(.086,1.61,.069),plaster)

def awning(y,w,pitch,color,posts=True):
    box('Weathered sheet awning',(w*.5,y+pitch*.5,0),(w,.079,8.08),color,-pitch)
    box('Rain gutter',(w,y,0),(.117,.145,8.09),'918775')
    if posts:
        for s in [-1,1]:
            box('Canopy post',(w-.104,y/2,s*3.76),(.084,y,.083),metal)
            box('Roof return',(w/2,y-.08+pitch/2,s*3.76),(w,.112,.075),'65503e',-pitch)
    for j in range(-4,5):
        box('Folded seam',(w/2,y+.057+pitch/2,j*.865),(w,.032,.038),zinc,-pitch)

def clay_roof():
    # A continuous corrugated strip shares the pan edges.
    spans = 32
    pts = []
    for x,y in [(-3.8,H+1.265),(.53,H-.17)]:
        for i in range(2*spans+1):
            pts.append((x,y+.086*(i%2),-4.012+i*4.012/spans))
    n=2*spans+1
    mesh('Pantile runs',pts,[(i,i+1,i+n+1,i+n) for i in range(n-1)],'aa5735')
    box('Fascia',(.48,H-.234,0),(.159,.231,8.088),'813e2a')
    box('Rear pitch',(-6.025,H+.586,0),(4.45,.185,8.076),'843f26',1.39)
    tube('Tile ridge',(-3.8,H+1.385,-4.02),(-3.8,H+1.385,4.02),.16,'c17146')
    for i in range(1,7):
        box('Tile overlap',(.53-i*.611,H-.115+i*.202,0),(.061,.073,8.028),'713722')

def planter(x,z):
    # Tapered pots and individual folded leaves read in silhouette. Keep
    # both sides of each leaf in the same instanced, opaque material.
    n=9
    rings=[(y,r) for y,r in [(.19,.205),(.62,.292),(.65,.316),(.704,.316),(.704,.267),(.66,.257)]]
    pts=[(x+r*math.cos(i*math.tau/n),y,z+r*math.sin(i*math.tau/n)) for y,r in rings for i in range(n)]
    mesh('Terracotta planter',pts,[(j*n+i,(j+1)*n+i,(j+1)*n+(i+1)%n,j*n+(i+1)%n)
                                   for j in range(len(rings)-1) for i in range(n)],'98553a')
    tube('Compost',(x,.62,z),(x,.656,z),.255,'42312a',n)
    for i in range(10):
        a=2.39996*i
        c,s=math.cos(a),math.sin(a)
        height=.83+.22*math.cos(5*i)
        out=.23+.179*math.sin(i*3.782)
        pts=[]
        for t,h,w in ((0,0,.014),(.43,.81,.116),(1,.69,.008)):
            for side in (-1,0,1):
                pts.append((x+(t*out+.06)*c+w*side*s,.65+height*h-.039*abs(side),z+(t*out+.06)*s-w*side*c))
        quads=[(k,k+1,k+4,k+3) for k in (0,1,3,4)]
        mesh('Broad leaves',pts,quads+[q[::-1] for q in quads],('40542e','667542','3c5733','728344')[i%4])

begin('RukoGenteng',-13,5.8)
shell((1,4,306,339),False)
clay_roof()
awning(3.75,1.68,.392,'74533d')
box('Window sill',(.12,4.022,0),(.34,.081,8),'987b56')
tube('Drainpipe',(.181,.23,-3.929),(.181,5.7,-3.929),.081,zinc)
box('Sign shadow',(.064,2.37,0),(.205,.089,7.78),metal)
box('Counter canopy light',(.103,2.28,0),(.076,.06,2.85),'ffe39b')
for s in [-1,1]:
    box('Corner trim',(.175,3.002,3.827*s),(.132,1.29,.084),'85442d')

begin('RukoToko',-4.5,5.6)
shell((2,351,378,648),True)
awning(4.517,1.29,.192,'537987',False)
ac(.312,5.113,-2.714)
for s in [-1,1]:
    box('Sign casing',(.112,3.944,3.743*s),(.197,1.36,.139),'a59481')
    box('Window frame',(.114,1.579,3.514*s),(.177,3.13,.08),metal)
    box('Fluorescent light',(.173,3.234,1.836*s),(.24,.054,2.41),'fff4cd')
    box('Bollard',(.794,.493,3.556*s),(.151,.835,.151),'d08827')
    box('Bollard stripe',(.794,.713,3.556*s),(.16,.098,.16),coal)
box('Sign lip',(.161,3.341,0),(.32,.085,7.83),'7c817c')
box('Copper drain',(.168,2.85,3.906),(.091,5.67,.081),'844d33')

begin('RukoWarung',4.5,4.2)
shell((332,660,588,922),False)
awning(3.182,1.702,1.231,'874e38')
box('Shade valance',(1.692,3.064,0),(.083,.142,7.93),'8d3f20')
box('Eave beam',(.144,2.054,0),(.186,.132,7.93),'5f3825')
for z in (-2.91,.21,3.2):
    tube('Lamp cord',(.271,2.1,z),(.271,1.91,z),.013,metal,5)
    tube('Bulb',(.271,1.91,z),(.271,1.798,z),.066,'ffd085',6)
for z in (-2.75,1.04):
    box('Table top',(.932,.932,z),(.782,.065,1.827),'a47445')
    for s in [-1,1]:box('Table end',(.932,.525,z+.781*s),(.58,.78,.062),'5a4b38')
    for s in [-1,1]:
        zz=z+s*.509
        c='a33227' if s==1 else '2e6762'
        box('Plastic stool',(1.695,.553,zz),(.355,.084,.355),c)
        for t in [-1,1]:box('Stool leg',(1.695,.311,zz+t*.13),(.312,.402,.059),c)
    # The condiment tray and a pair of tea glasses sit on the timber table.
    box('Condiment tray',(.726,.993,z),(.218,.069,.47),'e1a446')
    for j,col in enumerate(('773022','d64a28','8eaf48')):
        zz=z+(j-1)*.124
        tube('Sauce bottle',(.72,1,zz),(.72,1.21,zz),.05,col,6)
        tube('Bottle cap',(.72,1.207,zz),(.72,1.26,zz),.027,'ddd0a6',5)
    for side in (-1,1):
        tube('Teh manis',(1.04,.964,z+side*.48),(1.04,1.117,z+side*.48),.061,'99521e',6)
        tube('Glass lip',(1.04,1.116,z+side*.48),(1.04,1.136,z+side*.48),.063,'dedbc8',6)
box('Rice counter',(.71,.57,2.886),(1.12,.78,1.179),'735939')
box('Stainless lid',(.71,.982,2.886),(1.14,.06,1.206),'b4b6ac')
tube('Rice steamer',(.77,1.008,2.866),(.77,1.457,2.866),.33,'999d98',10)
tube('Lid',(.77,1.457,2.866),(.77,1.497,2.866),.356,'d5d3ba',10)
box('Steamer grip',(.77,1.527,2.866),(.077,.067,.208),coal)

begin('RukoTingkat',13,8.)
shell((284,934,543,1245),True)
box('Balcony floor',(.59,4.304,0),(1.37,.24,7.987),'a5a193')
box('Ledge trim',(1.261,4.231,0),(.091,.136,8.018),plaster)
box('Window canopy',(.51,7.273,0),(1.197,.16,8.072),'b2a890')
for i in range(-6,7):
    box('Baluster',(1.2,4.868,i*.627),(.053,.968,.043),'614f43')
for y in (4.548,4.965,5.34):
    box('Balcony rail',(1.2,y,0),(.063,.053,7.716),metal)
for s in (-1,1):
    box('Handrail return',(.609,5.34,3.767*s),(1.19,.055,.061),'68503e')
    box('Upper pilaster',(.174,5.811,3.771*s),(.348,2.86,.126),'b8ad99')
ac(.316,5.688,2.832)
box('Door sign frame',(.167,2.713,0),(.284,.121,7.824),metal)
box('Canopy light',(.19,2.615,0),(.139,.057,3.13),'ece0c6')
tube('Header tank',(-2.12,8.05,2.33),(-2.12,9.73,2.33),.73,'975739',12)
for y in [8.26,9.55]: tube('Tank rim',(-2.12,y,2.33),(-2.12,y+.07,2.33),.762,'7e4432',12)

begin('RukoShutter',22,2.8)
for s in (-1,1):box('Shutter jamb',(.121,1.41,s*3.70),(.132,2.8,.145),'836653')
for j in range(17):
    box('Rolled steel rib',(.037,.244+.147*j,0),(.055,.021,7.31),'533b2b')
box('Lock',(.12,.34,0),(.15,.26,.18),metal)
box('Guide track',(.15,2.87,0),(.24,.086,7.58),metal)

# Three-storey commercial bays, modelled as an alternative to the older
# tiled blocks. The upper windows sit behind deep piers and projecting
# sunshades rather than being part of the street-level photo atlas.
begin('RukoNiaga',31,10.94)
shell((1028,3,1251,339),True,4.28)
box('Upper cladding',(-.006,7.56,0),(.13,6.72,7.88),'dfd2be')
box('Arcade canopy',(.79,4.223,0),(1.63,.143,8.04),'988c7a')
box('Leading edge',(1.566,4.217,0),(.084,.24,8.08),'604739')
for s in (-1,1):
    box('Canopy brace',(.76,4.58,s*3.47),(1.338,.049,.054),metal,-.695)
    box('Downlight',(.71,4.135,s*1.75),(.177,.043,2.13),'fff2c2')
    box('Pilaster',(.281,7.572,s*3.609),(.48,6.74,.588),'b9a289')
    box('Tiled reveal',(.153,2.186,s*3.61),(.306,3.962,.525),'775b48')
    box('Polished jamb',(.192,1.487,s*1.043),(.144,2.62,.047),'9d9580')
    box('Door pull',(.319,1.483,s*.863),(.096,.71,.034),'d5cfbd')
    for y in (1.19,1.774):box('Pull bracket',(.194,y,s*.863),(.258,.031,.031),metal)
for floor in (4.41,7.55):
    box('Transom shadow',(.145,floor+1.495,0),(.22,2.816,6.735),'302e31')
    for j in range(6):
        z=(j-2.5)*1.085
        box('Glazing',(.253,floor+1.494,z),(.057,2.635,1.034),('465859','544f46','374c53','435159','334247','56544b')[j])
        box('Sky reflection',(.282,floor+2.491,z),(.008,.646,1.034),'67787a')
        box('Aluminium fin',(.314,floor+1.495,z-.534),(.162,2.88,.05),'655b50')
    box('Transom',(.32,floor+2.14,0),(.107,.068,6.51),metal)
    box('Sunshade',(.374,floor+2.958,0),(.84,.157,6.78),'d9cab3')
    box('Sill',(.29,floor+.113,0),(.566,.153,6.665),'705443')
    # Timber brise-soleil screens the western bay of each office floor.
    for k in range(9):
        box('Teak louvers',(.535,floor+1.519,2.117+.139*k),(.153,2.748,.058),'946041' if k%2 else 'a1724d')
box('Roof cornice',(.273,10.86,0),(.946,.36,8.07),'cfc1a9')
box('Fascia return',(.376,10.675,0),(.798,.072,8.04),'7a6252')
ac(.357,4.965,-2.453)
planter(.638,-3.144)
box('Bench seat',(.432,.645,2.494),(.453,.084,1.899),'9c6947')
for s in (-1,1):box('Bench feet',(.432,.414,2.494+.691*s),(.373,.388,.081),metal)

begin('RukoKopi',40,3.1)
# Separate furniture kit fits both a converted old shop and a new arcade.
for z in (-1.887,1.958):
    tube('Cafe table',(1.214,.935,z),(1.214,1.001,z),.446,'97633f',12)
    tube('Table leg',(1.214,.183,z),(1.214,.943,z),.064,metal,6)
    tube('Footplate',(1.214,.179,z),(1.214,.232,z),.236,metal,8)
    tube('Cup',(1.268,1.001,z),(1.268,1.138,z),.064,'e7dec0',7)
    tube('Coffee',(1.268,1.138,z),(1.268,1.143,z),.056,'5e3823',7)
    for s in (-1,1):
        zz=z+s*.632
        box('Seat',(1.273,.609,zz),(.43,.069,.43),'845738')
        for t in (-1,1):
            box('Chair support',(1.273+t*.178,.401,zz),(.044,.431,.386),metal)
            box('Chair back post',(1.273+t*.178,.828,zz+s*.178),(.04,.51,.041),metal)
        box('Chair back',(1.273,1.028,zz+s*.178),(.431,.162,.049),'895b41')

bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art'/'Ruko.blend'),compress=True)
data = {}
for collection in bpy.data.collections:
    vertices, faces = {}, []
    for obj in collection.objects:
        if obj.name.startswith(('Photo elevation','Party wall','Shop plinth')):continue
        geo = obj.data
        geo.calc_loop_triangles()
        color = bytes.fromhex(geo.materials[0].name)
        for tri in geo.loop_triangles:
            for idx in tri.loops:
                p = obj.matrix_world @ geo.vertices[geo.loops[idx].vertex_index].co-offsets[collection.name]
                n = obj.matrix_world.to_3x3() @ geo.corner_normals[idx].vector
                buf = struct.pack('<3h3b3s',*[round(1000*v) for v in (p.x,p.z,-p.y)],*[round(127*v) for v in (n.x,n.z,-n.y)],color)
                faces.append(vertices.setdefault(buf,len(vertices)))
    blob = struct.pack('<H',len(vertices))+b''.join(vertices)+struct.pack('<%dH'%len(faces),*faces)
    data[collection.name] = base64.b64encode(blob).decode()
    print(collection.name, len(faces)//3, 'triangles,', len(blob), 'bytes')
(root/'src'/'ruko-meshes.json').write_text(json.dumps(data,separators=(',',':')))
