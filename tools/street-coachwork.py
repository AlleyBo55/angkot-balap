"""Build the loop's coachwork in a private Blender background process.
From kalimalang run Blender -b --factory-startup --python-exit-code 1 -P tools/street-coachwork.py
The optional YANI_PREVIEW path writes an inspection copy of the finished shells.
"""
import bpy, json, struct, base64, os
from mathutils.bvhtree import BVHTree
from pathlib import Path
from math import sin,cos,pi
src=Path(__file__).resolve().parents[1]/'src'
def load(key):return json.loads((src/(key+'-meshes.json')).read_text())
def packed(data):return base64.b64encode(data).decode()
fleet=load('fleet')|load('kijang')|load('transit')
civil=load('traffic')|load('avanza')
# The calibrated body dominates the silhouette. Keep every existing vertex
# and use the shell solely as the projection target for the new return lips.
axles={'AvanzaG':(-1.315,1.34,.307),'GranMax':(-1.32,1.33,.294),'RoofWagon':(-1.352,1.282,.336),
 'LightCab':(-1.352,1.282,.336),'DieselCab':(-1.905,1.445,.403)}
def shell(name):
 raw=base64.b64decode(fleet[name]['paint'] if name in fleet else civil[name])
 n=struct.unpack_from('<H',raw)[0];stride=11 if name in fleet else 12
 points=[tuple(x*.001 for x in struct.unpack_from('<hhh',raw,i*stride+2)) for i in range(n)]
 tris=list(struct.iter_unpack('<HHH',raw[2+stride*n:]))
 return points,tris
def build(name,i):
 points,tris=shell(name)
 tree=BVHTree.FromPolygons(points,tris,all_triangles=True)
 truck=name=='DieselCab';pickup=name=='LightCab';commercial=truck or pickup
 if name in fleet:
  cfg=fleet[name];sx,sy,sz=cfg['scale'];front,rear=cfg['hubs'];radius=cfg['radius']
 else:
  sx=sy=sz=1.;front,rear,radius=axles[name]
 # Derive real cross-sections from the triangle soup, rather than putting
 # decorative flat cards over door openings, corners or the wheel wells.
 verts=[];faces=[]
 def sweep(rows,profile):
  prev=None
  for row in rows:
   if not row:prev=None;continue
   x,y,z,a,b,c=row
   start=len(verts)
   for u,v,t in profile:
    verts.append((x+u*a,y+v*b,z+v*c,t))
   if prev!=None:
    for h in range(len(profile)-1):faces.append((prev+h,start+h,start+h+1,prev+h+1))
   prev=start
 def flank(side,y,z):
  p=tree.ray_cast((side*1.28,y,z),(-side,0,0),.67)[0]
  if p is None or abs(p.x)>.999 and name not in fleet:return None
  return p.x
 for s in [-1,1]:
  # Rolled rubber lip and folded return, sized around the original tyres.
  for hub in ([front] if commercial else [front,rear]):
   rows=[]
   for j in range(45):
    a=pi*j/44;h=radius+.061
    y=(radius+h*sin(a))/sy;z=hub+h*cos(a)/sz
    x=flank(s,y,z)
    rows.append((x,y,z,s,sin(a)/sy,cos(a)/sz) if x!=None else None)
   sweep(rows,[(-.018,-.010,0),(.001,-.009,0),(.005,-.004,1),(.006,.002,2),(.003,.007,1),(-.014,.008,0)])
 def make(label,v,f):
  mesh=bpy.data.meshes.new(label);mesh.from_pydata([(p[0],-p[2],p[1]) for p in v],[],f)
  mesh.update()
  obj=bpy.data.objects.new(label,mesh);bpy.context.collection.objects.link(obj)
  obj.location=((i%4)*3.55,(i//4)*7,0);obj.scale=(sx,sz,sy)
  return obj
 body=make(name,points,tris);trim=make(name+' • reveals',verts,faces)
 for o,color in [(body,(.39,.17,.12,1)),(trim,(.028,.032,.039,1))]:
  mat=bpy.data.materials.new(o.name);mat.use_nodes=True
  mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=color
  o.data.materials.append(mat)
 # Keep the original triangle index order for the UV atlas in Three.js.
 vb=b''.join(struct.pack('<hhhB',round(x*5000),round(y*5000),round(z*5000),t) for x,y,z,t in verts)
 ib=b''.join(struct.pack('<6H',a,b,c,a,c,d) for a,b,c,d in faces)
 print(name,'body',len(points),'trim',len(verts),'quads',len(faces))
 return {'v':packed(vb),'i':packed(ib)}
bpy.ops.wm.read_factory_settings(use_empty=True)
data={n:build(n,i) for i,n in enumerate([*fleet,*axles])}
(src/'street'/'coachwork.json').write_text(json.dumps(data,separators=(',',':')))
if os.getenv('YANI_PREVIEW'):bpy.ops.wm.save_as_mainfile(filepath=os.environ['YANI_PREVIEW'])
