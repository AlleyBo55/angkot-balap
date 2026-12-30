import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {tuning as C,random,delta,wrap} from './motion.js'

// The actors are rigid, instanced pieces. In stance the shoe travels
// backwards exactly as far as the hip advances. Swing uses a zero-velocity
// world-space landing. Solve the equal-length links in the sagittal plane.
export function stride(travel,length,side,out={}){
 const u=wrap(travel/length+side*.5,1),w=Math.max(0,(u-.5)*2)
 const blend=w*w*(3-2*w)
 out.phase=u
 out.foot=length*(.25-u+blend)
 out.height=.053+.118*(Math.sin(Math.PI*w)**2)
 out.hip=.827-.022*Math.cos(4*Math.PI*u)
 const y=out.hip-out.height,d=Math.hypot(out.foot,y),k=Math.sqrt(Math.max(0,.435**2-.25*d*d))
 out.knee=.5*out.foot+y*k/d
 out.kneeY=out.height+.5*y+out.foot*k/d
 return out
}
const palette=['#d59835','#39728a','#a74835','#afb8af','#686377','#637656']
function clothes(umbrella){
 const pieces=[]
 function add(shape,color,x,y,z,angle=0){
   shape.rotateX(angle);shape.translate(x,y,z)
   const geom=shape.index?shape.toNonIndexed():shape
   geom.deleteAttribute('uv')
   const ink=new T.Color(color),a=new Float32Array(geom.attributes.position.count*3)
   for(let i=0;i<a.length;i+=3)ink.toArray(a,i)
   geom.setAttribute('color',new T.BufferAttribute(a,3))
   pieces.push(geom)
 }
 const ell=(x,y,z,w,h,d,c)=>add(new T.SphereGeometry(1,10,7).scale(w,h,d),c,x,y,z)
 // Body origin is the pelvis. +Z is forward. One hand stays wrapped
 // around the shaft, shoulder and umbrella sharing the same parent sway.
 add(new T.CylinderGeometry(.18,.22,.48,12).scale(1,1,.75),'#afbbc1',0,.077,0)
 ell(0,.363,.005,.244,.21,.148,'#b2bfc3')
 ell(0,.522,-.086,.178,.11,.114,'#83959b')
 ell(0,.702,.024,.124,.155,.13,'#d8a17b')
 ell(0,.765,-.006,.137,.122,.154,'#302626')
 ell(0,.698,.141,.031,.028,.029,'#cf9064')
 add(new T.CapsuleGeometry(.073,.239,4,7),'#83979a',.213,.275,.05,-.33)
 add(new T.CapsuleGeometry(.064,.119,4,7),'#a6b6bc',.218,.245,.222,.95)
 ell(.218,.321,.309,.061,.075,.056,'#c78b67')
 // Coat closure, reflective shoulder strip and carry bag.
 add(new T.BoxGeometry(.014,.441,.009),'#414552',0,.101,.159)
 add(new T.BoxGeometry(.31,.024,.016),'#d6dbcd',0,.337,-.132)
 add(new T.BoxGeometry(.195,.3,.105),'#4d4641',-.162,.08,-.136)
 if(umbrella){
   add(new T.CylinderGeometry(.011,.011,.98,6),'#c4cbd2',.218,.713,.31)
   add(new T.CylinderGeometry(.014,.014,.412,7),'#98a9ad',.116,1.167,.15,-1.56)
   // Double-sided scalloped canopy and raised panel seams.
   const dome=new T.SphereGeometry(.682,24,6,0,Math.PI*2,0,1.39).scale(1,.414,1)
   const pos=dome.attributes.position
   for(let j=0;j<pos.count;j++){
     const angle=Math.atan2(pos.getZ(j),pos.getX(j))
     pos.setY(j,pos.getY(j)-.019*Math.cos(8*angle)*(1-pos.getY(j)/.283))
   }
   dome.computeVertexNormals()
   add(dome,'#ecf8fc',.036,.933,.035,.065)
   ell(.036,1.222,.05,.036,.049,.036,'#323236')
   for(let i=0;i<8;i++){
     const a=i*Math.PI/4
     ell(.036+.67*Math.sin(a),.964-.044*Math.cos(a),.035+.67*Math.cos(a),.015,.017,.015,'#f0eadd')
   }
 }
 return mergeGeometries(pieces)
}
export function walkers(scene,space,quality){
 const rand=random(C.seed+7),people=[]
 // Both paved sidewalks stay outside the swept road and inside storefronts.
 for(const x of [-8.39,18.03])for(let i=0;i<24;i++){
   const speed=.96+rand()*.58
   people.push({x,dir:rand()<.48?-1:1,origin:C.start+(i+rand()*.6)*C.length/24,
      height:.944+rand()*.119,length:1.10+(speed-.96)*.41,phase:rand()*4.81,
      speed,tint:new T.Color(palette[Math.floor(rand()*palette.length)])})
 }
 const max=people.length
 const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 function pool(shape,count,name,coat=false){
   const m=new T.InstancedMesh(shape,coat?material:new T.MeshLambertMaterial(),count)
   m.name=name;m.count=0;m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage)
   m.receiveShadow=true;scene.add(m);return m
 }
 const body=pool(clothes(quality.climate.wet>.3),max,'Rain coats',true)
 const segments=pool(new T.CapsuleGeometry(1,1,3,6),max*6,'Walking limbs')
 const shoes=pool(new T.SphereGeometry(1,8,5),max*2,'Shoes')
 const frame=new T.Matrix4(),matrix=new T.Matrix4(),obj=new T.Object3D(),point={},pose={}
 const tint=new T.Color(),steel=new T.Color('#293544'),sole=new T.Color('#312d29'),arm=new T.Color()
 function limb(x,y1,z1,y2,z2,width,ink){
   obj.position.set(x,(y1+y2)*.5,(z1+z2)*.5);obj.rotation.set(Math.atan2(z2-z1,y2-y1),0,0)
   obj.scale.set(width,Math.hypot(z1-z2,y1-y2)*.381,width)
   obj.updateMatrix();segments.setColorAt(segments.count,ink)
   segments.setMatrixAt(segments.count++,matrix.multiplyMatrices(frame,obj.matrix))
 }
 return (t,d)=>{
   body.count=segments.count=shoes.count=0
   for(const actor of people){
     const travel=t*actor.speed,dist=delta(actor.origin+actor.dir*travel,d)
     if(dist< -17||dist>(quality.mobile?68:111))continue
     const {x,dir,height,length,phase}=actor
     space.at(d+dist,x,point)
     const ground=x<0?.111:.116
     frame.makeRotationY(Math.PI*.5-point.a+(dir<0?Math.PI:0))
     frame.scale(obj.scale.set(height,height,height))
     frame.setPosition(point.x,ground,point.z)
     const glow=.5+.5*Math.cos((d+dist)*Math.PI/12)
     tint.copy(actor.tint)
     if(quality.climate.night){
       tint.multiplyScalar(1.18+glow*1.8)
       tint.r+=.39*glow;tint.b+=.27*(1-glow)
     }
     // Direction, stride, colour, and initial gait are independent seeds.
     stride(travel/height+phase,length,0,pose)
     const cycle=pose.phase*2*Math.PI,hip=pose.hip
     const sway=.031*Math.cos(cycle)
     obj.position.set(sway,hip,0);obj.scale.setScalar(1)
     obj.rotation.set(.079+.006*Math.sin(t*2.04+phase),.083*Math.sin(cycle),sway*.66)
     obj.updateMatrix()
     body.setColorAt(body.count,tint)
     body.setMatrixAt(body.count++,matrix.multiplyMatrices(frame,obj.matrix))
     for(let i=0;i<2;i++){
       stride(travel/height+phase,length,i,pose)
       const offset=(i-.5)*.183
       limb(offset,hip,0,pose.kneeY,pose.knee,.087,steel)
       limb(offset,pose.kneeY,pose.knee,pose.height,pose.foot,.07,steel)
       obj.position.set(offset,pose.height,pose.foot+.051)
       obj.rotation.set(0,0,0);obj.scale.set(.068,.053,.139);obj.updateMatrix()
       shoes.setColorAt(shoes.count,sole)
       shoes.setMatrixAt(shoes.count++,matrix.multiplyMatrices(frame,obj.matrix))
     }
     const swing=-.118*Math.cos(cycle),armX=sway-.219
     arm.copy(tint).multiplyScalar(.52)
     limb(armX,hip+.385,.032,hip+.118,swing-.04,.077,arm)
     limb(armX,hip+.118,swing-.04,hip-.129,swing*1.53+.056,.059,arm)
   }
   for(const m of [body,segments,shoes]){
     m.visible=!!m.count
     if(m.count){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}
   }
 }
}
