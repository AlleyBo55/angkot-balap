import * as T from 'three'

// One spun drum, including the rolled chimes, pressed lid and filler plug.
// The caution bands twist by exactly one sector so they meet the steel seam.
function drumGeometry(){
 const pos=[],normal=[],tint=[],index=[],paint=new T.Color()
 const red=0xf0231b,shadow=0x9a1014,steel=0xb0bac4,rim=0x515566
 const black=0x191929,yellow=0xffce1e,steps=24,turn=2*Math.PI/steps
 function vertex(x,y,z,nx,ny,nz){
   pos.push(x,y,z);normal.push(nx,ny,nz);tint.push(paint.r,paint.g,paint.b)
 }
 // Each profile entry specifies radius, height and the band starting there.
 function spin(rows,count,offset=0){
   const angle=2*Math.PI/count
   for(let j=0;j<rows.length-1;j++){
     const [a,y,ink]=rows[j],[b,h]=rows[j+1]
     const length=Math.hypot(b-a,h-y),side=(h-y)/length,up=(a-b)/length
     function point(r,v,t){
       const x=Math.sin(t),z=Math.cos(t)
       vertex(offset+r*x,v,r*z,x*side,up,z*side)
     }
     for(let i=0;i<count;i++){
       const lo=i*angle,hi=lo+angle,twist=ink===yellow?turn:0
       const k=pos.length/3
       paint.setHex(ink===yellow&&i%2?black:ink)
       point(a,y,lo);point(a,y,hi)
       point(b,h,lo+twist);point(b,h,hi+twist)
       index.push(k,k+1,k+2)
       if(b)index.push(k+1,k+3,k+2)
     }
   }
 }
 spin([
   [.407,0,rim],[.425,.018,steel],[.425,.052,rim],[.408,.065,shadow],
   [.408,.092,red],[.408,.168,black],[.41,.18,yellow],[.41,.314,black],
   [.408,.326,red],[.408,.373,shadow],[.425,.393,steel],[.425,.417,rim],
   [.408,.437,red],[.408,.783,shadow],[.425,.803,steel],[.425,.827,rim],
   [.408,.847,red],[.408,.894,black],[.41,.906,yellow],[.41,1.04,black],
   [.408,1.052,red],[.408,1.157,rim],[.425,1.167,steel],[.425,1.211,steel],
   [.411,1.22,rim],[.394,1.22,shadow],[.394,1.177,red],[0,1.177]
 ],steps)
 spin([[.075,1.177,rim],[.075,1.194,steel],[.06,1.207,rim],[.039,1.207,black],[0,1.207]],8,.245)

 // A flammable-liquid diamond on each approach face. Subdivide the label
 // across the curved barrel to keep the foil clear of the painted wall.
 for(const side of [-1,1]){
   function sticker(outline,radius,ink){
     const points=outline.map(([x,y])=>new T.Vector2(x,y))
     const k=pos.length/3
     paint.setHex(ink)
     for(const {x,y} of points){
       const angle=x/.408
       const nx=side*Math.sin(angle),nz=side*Math.cos(angle)
       vertex(radius*nx,.61+y,radius*nz,nx,0,nz)
     }
     for(const [a,b,c] of T.ShapeUtils.triangulateShape(points,[]))index.push(k+a,k+b,k+c)
   }
   for(let i=-4;i<4;i++){
     const a=i*.041,b=a+.041,y=.164-Math.abs(a),h=.164-Math.abs(b)
     sticker([[a,-y],[b,-h],[b,h],[a,y]],.412,0xfff4d8)
   }
   sticker([[-.062,-.045],[-.068,.01],[-.046,-.006],[-.028,.055],[-.009,.094],
            [.022,.048],[.025,.017],[.049,.045],[.065,-.007],[.05,-.05],
            [.023,-.066],[.01,-.025],[-.009,.001],[-.023,-.066]],.42,black)
   sticker([[-.064,-.086],[.064,-.086],[.064,-.071],[-.064,-.071]],.42,black)
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geometry.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(tint,3))
 geometry.setIndex(index)
 return geometry
}

export function fuelDrums(scene,r){
 const material=new T.MeshPhongMaterial({vertexColors:true,shininess:34,specular:0x43404a})
 const mesh=new T.InstancedMesh(drumGeometry(),material,10)
 const matrix=new T.Matrix4(),point={}
 mesh.name='Fuel drums'
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 mesh.count=0;mesh.visible=false
 scene.add(mesh)
 return function draw(survey=false){
   mesh.count=0
   if(!survey&&r.drums)for(const drum of r.drums){
     const gap=drum.d-r.racers[0].d
     if(drum.spent||gap< -100||gap>200)continue
     const p=r.track.at(drum.d,drum.x,point)
     matrix.makeRotationY(-p.a-Math.PI/2).setPosition(p.x,(p.y||0)+.005,p.z)
     mesh.setMatrixAt(mesh.count++,matrix)
     if(mesh.count===mesh.instanceMatrix.count)break
   }
   mesh.visible=mesh.count>0
   if(!mesh.visible)return
   mesh.computeBoundingSphere()
   mesh.instanceMatrix.clearUpdateRanges()
   mesh.instanceMatrix.addUpdateRange(0,16*mesh.count)
   mesh.instanceMatrix.needsUpdate=true
 }
}
