"""Landmark registration for the user's 739 x 415 orange K02 reference.
The coordinates below are hand-picked from photo 5. No photographs are stored.
Coordinates in the model are in metres with +Y up and -Z forward.
"""
from pathlib import Path
import numpy as np, json, base64, struct
from scipy.optimize import least_squares
import trimesh
root=Path(__file__).resolve().parents[1]
shape=json.loads((root/'src/kijang-meshes.json').read_text())['long']
def read(data):
    buf=base64.b64decode(data)
    n=struct.unpack_from('<H',buf)[0]
    vertices=np.ndarray((n,5),dtype='<i2',buffer=buf,offset=2,strides=(11,2))
    uv=vertices[:,3:5]/8
    uv[:,1]=1254-uv[:,1]
    triangles=np.frombuffer(buf,dtype='<u2',offset=2+n*11).reshape(-1,3)
    return vertices[:,:3]/1000,uv,triangles
xyz,uv,tri=read(shape['paint'])
scale=np.array(shape['scale'])
body=trimesh.Trimesh(vertices=xyz*scale,faces=tri,process=False)
def pick(u,v):
    points=uv[tri]
    valid=np.where((np.min(points,axis=1)<=[u,v]).all(axis=1)&(np.max(points,axis=1)>=[u,v]).all(axis=1)&(np.mean(xyz[tri,0],axis=1)<0 if v>630 else np.mean(xyz[tri,2],axis=1)<0))[0]
    for t in valid:
        a,b,c=points[t]
        q=np.array([b-a,c-a])
        if abs(np.linalg.det(q))<.001:continue
        m,n=np.linalg.solve(q.T,[u,v]-a)
        if m>=-1e-5 and n>=-1e-5 and m+n<1.0001:
            return np.array([1-m-n,m,n])@xyz[tri[t]]
    raise ValueError((u,v))
# Highest weights on wheel hubs and wheel radii. The front wheel, rear roof
# and lower fascia are not obscured by the conductor. Door shape is secondary.
front,rear=shape['hubs']
pts=[];target=[];weight=[];names=[]
def add(k,t,p,w=1):
    pts.append(p);target.append(t);weight.append(w);names.append(k)
for k,x,y,r,z in [('front',271,361,51,front),('rear',561,276,38,rear)]:
    add(k+' hub',(x,y),(-.947,.317/scale[1],z),3)
    add(k+' high',(x+3,y-r),(-.925,.634/scale[1],z),1.3)
    add(k+' low',(x-3,y+r),(-.925,0,z),1.3)
for name,x,y,u,v in [
 ('far headlamp',73,263,681,377),('near headlamp',193,284,1194,377),
 ('front corner',193,325,1194,447),('grille',122,274,938,374),
 ('windshield left',208,189,711,238),('windshield right',337,202,1163,238),
 ('windshield top',382,122,1124,84),('windshield far',284,122,754,84),
 ('door rear pillar',460,193,590,905),('door upper',445,120,589,764),
 ('window shoulder',550,169,905,894),('rear side glass',622,159,1158,893),
 ('rear header',607,112,1151,757),('door number',421,256,505,1010),
 ('bonnet',170,268,1167,348)]:
    add(name,(x,y),pick(u,v))
add('roof sign',(391,75),(0,shape['height']+.122,.014))
add('roof corner',(600,86),(-.65,shape['height'],1.77))
add('rear panel',(640,156),(-.87,1.198,1.998))
add('bumper side',(633,251),(-.90,.415,2.026))
add('front bumper',(161,390),(-.875,.315,-2.215))
a=np.array(pts)*scale
target=np.array(target)
def basis(c):
    yaw,pitch,roll=c[:3]
    sx,cx=np.sin(yaw),np.cos(yaw)
    sy,cy=np.sin(pitch),np.cos(pitch)
    F=np.array([sx*cy,-sy,cx*cy])
    R=np.array([-cx,0,sx]);D=np.cross(F,R)
    return np.array([R*np.cos(roll)-D*np.sin(roll),R*np.sin(roll)+D*np.cos(roll),F])
def project(p,c):
    m=(p-[0,1,0])@basis(c).T
    m[:,2]+=c[3]
    return m[:,:2]*c[4]/m[:,2:]+c[5:7]
def residual(v):
    return np.r_[((project(a,v)-target)*np.array(weight)[:,None]).ravel(),(v[5]-369)/15,(v[6]-207)/12,v[2]*65]
v=least_squares(residual,[.87,.15,0,5.6,715,369,207],bounds=([.5,-.05,-.12,3.7,320,270,125],[1.38,.5,.12,11,1450,460,292]),loss='soft_l1',f_scale=9).x
diff=project(a,v)-target
if __name__=='__main__':
    import sys,manifold3d as mf
    # Test four full-size solid envelopes, independent of rotated wheel LOD.
    radius=shape['radius']
    swept=mf.Manifold.cylinder(.158,radius,quality=64,center=True).rotate((0,90,0))
    tyreset=mf.Manifold.batch_boolean([swept.translate((side*.854*scale[0],radius,hub*scale[2]))
             for side in (-1,1) for hub in (front,rear)],mf.OpType.Add).to_mesh()
    tyres=trimesh.Trimesh(tyreset.vert_properties[:,:3],tyreset.tri_verts,process=False)
    assert tyres.is_watertight and len(tyres.split())==4
    assert abs(tyres.bounds[0,1])<.001
    if len(sys.argv)>1:
        Path(sys.argv[1]).write_text(json.dumps({'v':v.tolist(),'basis':basis(v).tolist()}))
    print('camera',v.round(4),'bounds',body.extents.round(3))
    for key,err in zip(names,diff):print(key,err.round(1))
    print('RMS px',round(np.sqrt(np.mean(np.sum(diff**2,axis=1))),2))

    # Freeze the earlier camera so changing the framing can't mask geometry
    # regressions. Rows 755 and 912 are the rear sash and rubber surround.
    camera=np.asarray(json.loads((root/'art/validation/coach-camera.json').read_text())['v'])
    def window_edge(row):
        points=[]
        for u in np.linspace(902,1160,23):
            try:
                points.append(pick(u,row))
            except ValueError:
                continue  # cutouts can leave a sample outside the skin
        edge=project(np.asarray(points)*scale,camera)
        edge=edge[np.argsort(edge[:,0])]
        return np.interp([565,570,580,590,600,610],edge[:,0],edge[:,1])
    height=np.mean(window_edge(912)-window_edge(755))
    print('Fixed camera RMS px',round(np.sqrt(np.mean(np.sum((project(a,camera)-target)**2,axis=1))),2))
    print('Estimated rear window height px',round(height,1),'reference 57.0')
