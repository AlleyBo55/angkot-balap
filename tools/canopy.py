"""Blender 5.1 canopy and understory for the Kalimalang corridor.

The crown sits on the existing mahogany scaffold. The atmosphere layer uses
bent sprays with an atlas, while near edges are solid folded leaf blades.
Game coordinates are metres with Y up, editable Blender scene has Z up.
"""
from pathlib import Path
from math import sin, cos, pi, atan2
from mathutils import Vector
import random, base64, json, struct, bpy

root=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
rng=random.Random(1948)
atlas=bpy.data.images.load(str(root/'public/art/trees.webp'))
atlas.pack()
foliage=bpy.data.materials.new('Mahoni foliage')
foliage.use_nodes=True
nodes=foliage.node_tree.nodes
tex=nodes.new('ShaderNodeTexImage')
tex.image=atlas
for key in ['Color','Alpha']:
    foliage.node_tree.links.new(tex.outputs[key],nodes.get('Principled BSDF').inputs['Base Color' if key=='Color' else 'Alpha'])
def pt(v):return Vector((v[0],-v[2],v[1]))
locations={}
def begin(name,offset=(0,0,0)):
    global group
    group=bpy.data.collections.new(name)
    scene.collection.children.link(group)
    locations[name]=pt(offset)
def mesh(name,verts,faces,color,uv=None):
    data=bpy.data.meshes.new(name)
    data.from_pydata([pt(v) for v in verts],[],faces)
    data.update()
    obj=bpy.data.objects.new(name,data)
    group.objects.link(obj)
    obj.location=locations[group.name]
    for poly in data.polygons: poly.use_smooth=True
    if uv:
        data.materials.append(foliage)
        layer=data.uv_layers.new(name='Canopy atlas')
        for loop in data.loops:
            layer.data[loop.index].uv=uv[loop.vertex_index]
    else:
        material=bpy.data.materials.get(color) or bpy.data.materials.new(color)
        material.diffuse_color=[(v/255.)**2.2 for v in bytes.fromhex(color)]+[1]
        data.materials.append(material)
    # Bake ambient occlusion by darkening the lower and interior leaves.
    colors=data.color_attributes.new(name='Shade',type='BYTE_COLOR',domain='POINT')
    for i,v in enumerate(verts):
        base=color[i] if uv else color
        colors.data[i].color_srgb=[v/255 for v in bytes.fromhex(base)]+[1.]
    return data

up=Vector((0,1,0))
def direction(angle):return Vector((cos(angle),0,sin(angle)))
def wood(a,b,r,shade):
    slope=(b-a).normalized()
    u=slope.orthogonal().normalized()
    v=slope.cross(u)
    pts=[p+s*(u*cos(i*pi*.5)+v*sin(i*pi*.5)) for p,s in [(a,r),(b,r*.36)] for i in range(4)]
    mesh('Leaf stem',pts,[(i,(i+1)%4,(i+1)%4+4,i+4) for i in range(4)],shade)

# One curved fan has a shaded underside and sunlit top. Its corners curl
# inward around the branch. All pieces use a shared photo atlas.
def fan(center,angle,width,height,kind,tone):
    normal=direction(angle)
    right=direction(angle+pi/2)
    verts=[];uv=[];faces=[];colors=[]
    u0,u1,v0,v1=[(.004,.545,.628,.998),(.53,.998,.142,.495)][kind]
    if rng.random()>.5:u0,u1=u1,u0
    slant=rng.uniform(-.22,.19)
    shades=[['787d68','bac497','fff3c4'],['6e796b','b0c7ac','ecefb9'],['63655c','acba8f','e1e5ab']][tone]
    for row,(h,w,bend) in enumerate([(-.47,.81,.03),(.03,1.,.24),(.54,.83,-.13)]):
        for j in [-1,0,1]:
            vert=center+right*width*(w*j*.5+slant*h)+up*height*(h+rng.uniform(-.09,.09))
            verts.append(vert+normal*width*(bend-.161*j*j))
            uv.append((u0+(u1-u0)*(j*.5+.5),v0+(v1-v0)*.5*row))
            colors.append(shades[row])
    for i in (0,1,3,4):faces.append((i,i+3,i+4,i+1))
    mesh('Crown spray',verts,faces,colors,uv)

# Repeat the branch heights and endpoints of tools/corridor.py exactly.
def anchor_list():
    anchors=[]
    rnd=random.Random(152)
    rnd.randrange(4);rnd.randrange(4)
    for i in range(9):
        a=i*2.399
        rnd.randrange(4);rnd.randrange(4)
        for sign in [-1,1]:
            y=3.15+i*.24+1.55+rnd.random()*1.47
            p=direction(a)*2.77+direction(a+pi/2)*sign*.928+up*y
            anchors.append(p)
            rnd.randrange(4)
    return anchors
anchors=anchor_list()
begin('Rimbun')
for i,p in enumerate(anchors):
    a=atan2(p.z,p.x)
    for j in range(2):
        angle=a+(.38 if j==0 else -.54)+rng.uniform(-.33,.33)
        fan(p+direction(angle)*rng.uniform(.19,.82)+up*(.74-j*.49),angle,
            rng.uniform(2.34,3.71),rng.uniform(2.19,3.48),i%3==0,rng.randrange(3))
for i in range(17):
    a=i*2.399
    r=2.12*(1-i/20)
    fan(direction(a)*r+up*(8.62-r*.22),a,3.82-r*.39,2.64+rng.random()*.6,i%4==0,rng.randrange(2))

# Individual leaves use a folded midrib and swept tip. Grouping several blades
# on a twig keeps the canopy outline open to shafts of sunlight.
def blade(p,radial,y,length,width,bow,color):
    r=direction(radial)
    tangent=direction(radial+pi*.5)
    base=r*length+up*y
    q=p+base*.45+up*bow
    verts=[p,q+tangent*width-up*width*.41,q+up*width*.22,
           q-tangent*width-up*width*.45,p+base]
    mesh('Folded leaf',verts,[(0,1,2),(2,1,4),(0,2,3),(3,2,4)],color)
begin('Tunas')
for i,p in enumerate(anchors):
    a=atan2(p.z,p.x)
    end=p+direction(a)*rng.uniform(1.18,1.75)+up*rng.uniform(-.57,.83)
    wood(p,end,.051,'4c412e')
    for j in range(11):
        t=.2+j*.077
        sign=(-1)**j
        angle=a+sign*rng.uniform(.35,1.23)
        q=p.lerp(end,t)
        tone=rng.choice(['455e36','62743d','869848','556d2f','7a8634','909c4d'])
        blade(q,angle,rng.uniform(-.29,.21),rng.uniform(.27,.59),rng.uniform(.073,.148),.094,tone)
        if j in [3,6,8,10]:
            blade(q,angle+.41,rng.uniform(-.083,.18),.33,.094,.037,'a4a651' if j>6 else '6a813d')

def banana(p,a,h,span,pitch,width,tone):
    # Curved banana leaf with asymmetrical split edges and a raised rib.
    r=direction(a)
    tangent=direction(a+pi*.5)
    verts=[];faces=[]
    base=p+r*.07+up*h
    wood(p,base,.04,'6b8349')
    for i in range(7):
        t=i/6
        axis=base+r*span*t+up*(pitch*t+.21*sin(t*2.91))
        w=width*(sin(t*pi*.99)**.7+.017)
        left=rng.uniform(.55,1.07) if i%3 else .85
        verts.extend([axis+tangent*w*left-up*w*.39,axis,axis-tangent*w-up*w*.57])
        if i:
            j=i*3
            faces.extend([(j-3,j,j+1,j-2),(j-2,j+1,j+2,j-1)])
    mesh('Pisang',verts,faces,tone)
begin('Pisang',(-6.65,0,0))
for i in range(14):
    t=i/14
    a=i*2.4
    banana(direction(a)*.076-up*.052,a,.21+t*.91,1.02-t*.48,-.22+t*.89,.147+t*.08,
           rng.choice(['597833','4f672c','6c8f39','88a544','97a638']))

begin('Pucuk',(-9.12,0,0))
for i in range(12):
    a=i*2.399
    p=direction(a)*.13-up*.025
    q=direction(a)*rng.uniform(.32,.55)+up*rng.uniform(.29,.93)
    wood(p,q,.021,'6b5834')
    for j in range(7):
        height=.11 if j>4 else .032
        tint=rng.choice(['95502b','bb6530','be7e38','93a14c']) if j>4 else rng.choice(['446335','638039','72913e'])
        blade(p.lerp(q,.21+.12*j),a+(-1)**j*.89,height,.222,.066,.074,tint)
begin('Lili',(-10.62,0,0))
for i in range(18):
    a=i*2.399
    p=direction(a)*.076-up*.029
    blade(p,a,rng.uniform(.18,.41),rng.uniform(.12,.39),rng.uniform(.019,.051),.154,rng.choice(['527239','879345','7e9d38']))
for i in range(4):
    a=i*.5*pi+.3
    q=direction(a)*.115+up*rng.uniform(.43,.71)
    wood(Vector((0,0,0)),q,.0089,'869336')
    for j in range(5):blade(q,j*1.256,.048,.071,.038,.015,'f6ae34' if j%2 else 'ed7242')

# Import the original Blender trunk in the working scene only. It is already
# instanced once in the game by the corridor kit.
with bpy.data.libraries.load(str(root/'art'/'Kalimalang.blend'),link=False) as (src,dst):
    dst.collections=['Mahoni']
trunk=dst.collections[0]
scene.collection.children.link(trunk)
for obj in trunk.objects:obj.location-=pt((-9,0,-9))
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.shading.color_type='TEXTURE'
            area.spaces.active.region_3d.view_distance=17
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art'/'Canopy.blend'),compress=True)
out={'meshes':{},'uv':{}}
for name,origin in locations.items():
    vertices={};indices=[]
    for obj in bpy.data.collections[name].objects:
        geo=obj.data
        geo.calc_loop_triangles()
        for tri in geo.loop_triangles:
            for loop in tri.loops:
                k=geo.loops[loop].vertex_index
                pos=obj.matrix_world@geo.vertices[k].co-origin
                norm=geo.vertices[k].normal
                shade=geo.color_attributes['Shade'].data[k].color_srgb
                uv=geo.uv_layers.active.data[loop].uv if geo.uv_layers.active else None
                packet=struct.pack('<3h3b3B',*[round(1000*c) for c in (pos.x,pos.z,-pos.y)],
                       *[round(127*c) for c in (norm.x,norm.z,-norm.y)],*[round(c*255) for c in shade[:3]])
                if uv:packet+=struct.pack('<2H',*[round(v*65535) for v in uv])
                indices.append(vertices.setdefault(packet,len(vertices)))
    assert len(vertices)<65536
    blob=struct.pack('<H',len(vertices))+b''.join(p[:12] for p in vertices)+struct.pack('<%dH'%len(indices),*indices)
    out['meshes'][name]=base64.b64encode(blob).decode()
    if name=='Rimbun':out['uv'][name]=base64.b64encode(b''.join(p[12:] for p in vertices)).decode()
    print(name,len(indices)//3,'triangles',len(blob),'bytes')
(root/'src'/'canopy-meshes.json').write_text(json.dumps(out,separators=(',',':')))
