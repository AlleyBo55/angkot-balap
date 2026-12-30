import * as T from 'three'
import {combustion} from './fire.js'
import {clamp} from './sim.js'
import {fragments,launchFloor,slideFloor} from './fragments.js'

// Shared scratch transforms. No per-wheel allocations in the render loop.
const counterBody=new T.Matrix4(),joint=new T.Matrix4()

export function pose(mesh,q,heading=0,handbrake=false,launch=false){
 const {paint,bumper,hatch}=mesh.userData
 paint.userData.crush.value.fromArray(q.crush)
 paint.userData.odometer.value=q.d
 mesh.rotation.order='YXZ'
 mesh.rotation.x=q.pitch
 mesh.rotation.y-=q.yaw
 mesh.rotation.z=q.roll
 const {x:sx,y:sy,z:sz}=mesh.scale
 const cp=Math.cos(q.pitch),sp=Math.sin(q.pitch),cr=Math.cos(q.roll),sr=Math.sin(q.roll)
 // At full compression a bump stop takes the load instead of allowing
 // the tyre through the arch. Ordinary braking does not lift the van.
 const wheels=mesh.userData.wheels
 mesh.position.y+=q.lift+(wheels?Math.max(0,Math.abs(sp)*1.4+Math.abs(sr)*.74-.061):0)
 // Keep tyre contact at road height as the sprung body pitches and rolls.
 if(wheels){
   const {matrix,pivots,basis,radius}=wheels
   // Wheel angle is relative to the sprung body, including countersteer.
   const steer=clamp(-(q.steer??q.lean??0),-.59,.59)
   const wheelbase=q.wheelbase||2.4
   // Track rotation separately on each hub. Integration is in metres
   // travelled rather than elapsed frames, including a locked rear axle.
   const travel=q.d-(wheels.station??q.d)
   const angle=heading+(q.lean??0)+q.yaw
   const bend=angle-(wheels.heading??angle)
   const jumped=Math.abs(travel)>8||Math.abs(bend)>1
   wheels.station=q.d
   wheels.heading=angle
   wheels.roll??=new Float64Array(pivots.length)
   const sinLock=Math.sin(steer),cosLock=Math.cos(steer)
   counterBody.makeRotationZ(-q.roll).multiply(joint.makeRotationX(-q.pitch))
   for(let i=0;i<pivots.length;i++){
     const {x,z,turn}=pivots[i]
     const side=x<0?-1:1,front=z<0
     // Corner crush is FL, FR, RL, RR, while the pivots are grouped by side.
     const bent=Math.max(0,q.crush[(front?0:2)+(side>0?1:0)]-.38)
     // The inside front wheel follows the smaller circle (Ackermann).
     const lock=front?Math.atan2(sinLock,cosLock+x*sx*sinLock/wheelbase):0
     const yaw=turn+lock+side*bent*.066
     if(jumped)wheels.roll[i]=0
     else{
       const distance=(travel-x*sx*bend)/Math.max(.8,Math.cos(lock))
       // Driven rear tyres overspeed under power. Braking loads the
       // front axle, while a handbrake still locks the rears.
       const ratio=q.tyreSlip??(launch?.29:0)
       const slip=front?1+Math.min(0,ratio)*(q.frontLoad??.55)*1.7:handbrake?.08:1+ratio
       wheels.roll[i]=(wheels.roll[i]+distance*slip/radius)%(2*Math.PI)
     }
     const spin=-side*wheels.roll[i]
     const camber=bent*(.121+.027*Math.sin(spin))
     // Solve hub height in world metres first. Several bodies have a
     // non-uniform parent scale, which otherwise distorts steering and spin.
     const ground=((radius-mesh.position.y+sp*z*sz)/cp-sr*x*sx)/(cr*sy)
     // Limit droop so an unloaded inside wheel lifts off the road instead
     // of remaining glued to it as the axle leaves the ground.
     const hub=ground+Math.max(0,q.lift-.058)/sy
     matrix.makeRotationY(yaw)
     if(bent)matrix.multiply(joint.makeRotationZ(camber))
     matrix.multiply(joint.makeRotationX(spin)).premultiply(counterBody).premultiply(basis)
     matrix.setPosition(x,hub,z)
     wheels.mesh.setMatrixAt(i,matrix)
   }
   wheels.mesh.instanceMatrix.needsUpdate=true
 }
 const shadow=mesh.userData.contact
 shadow.rotation.order='ZXY'
 shadow.rotation.set(-Math.PI/2-q.pitch,0,-q.roll,'ZXY')
 shadow.position.y=(.026-mesh.position.y)/(cp*cr*sy)
 const [,,l,r]=q.crush
 mesh.userData.lamps?.forEach((lamp,i)=>{lamp.visible=q.crush[i+2]<.58})
 const damage=Math.max(l,r)
 if(bumper){
   bumper.rotation.z=(l-r)*.158
   bumper.position.set((r-l)*.065,-.13*damage,-damage*.09)
   bumper.rotation.y=(r-l)*.09
 }
 const nose=mesh.userData.nose
 if(nose){
   const [a,b]=q.crush
   nose.position.z=(a+b)*.112
   nose.rotation.y=(a-b)*.078
   nose.rotation.z=(a-b)*.037
   nose.position.y=-Math.max(a,b)*.066
 }
 if(hatch){
   hatch.position.z=-damage*.15
   hatch.rotation.y=(r-l)*.066
   hatch.position.y=-damage*.034
 }
}
// Apply grade after the suspension solve, which uses local tyre heights.
// Rotate about the road's transverse axis even when the player drifts.
const across=new T.Vector3(),gradeRotation=new T.Quaternion()
export function seatOnRoad(m,loc){
  m.userData.roadHeight=loc.y
  if(!loc.y)return
  m.position.y+=loc.y
  across.set(-Math.sin(loc.a),0,Math.cos(loc.a))
  m.quaternion.premultiply(gradeRotation.setFromAxisAngle(across,Math.atan(loc.grade)))
}

export function crashEffects(scene,r,quality={}){
 if(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return ()=>{}
 const debris=fragments(scene,r,spawn,quality),fire=combustion(scene,r,quality)
 let last,seed=920,n=0,clock=0,busy=false
 const random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
 const dummy=new T.Object3D()
 const point={x:0,z:0,a:0}
 const chips=Array.from({length:72},()=>({t:0,x:0,y:0,z:0,vx:0,vy:0,vz:0,size:0}))
 const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({
   toneMapped:false,transparent:true,depthWrite:false,blending:T.AdditiveBlending
 }),chips.length)
 const hot=new T.Color(3,1.66,.49),cool=new T.Color(.89,.094,.008),tint=new T.Color()
 mesh.name='Impact sparks'
 mesh.visible=false
 // Allocate the color attribute before the renderer's material warm-up.
 mesh.setColorAt(0,hot)
 mesh.instanceColor.setUsage(T.DynamicDrawUsage)
 mesh.count=0
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 mesh.frustumCulled=false;scene.add(mesh)
 function spawn(d,x,velocity,strength,num){
   const pos=r.track.at(d,x,point),c=Math.cos(pos.a),s=Math.sin(pos.a)
   num=Math.ceil(num*(quality.tier==='low'?.36:quality.tier==='balanced'?.67:1))
   busy=true
   for(let i=0;i<num;i++){
     const chip=chips[n++%chips.length]
     launchFloor(chip,pos,d)
     const t=random()*6.28,speed=(2+random()*10)*strength,v=velocity*(.3+random()*.53)
     chip.x=pos.x;chip.z=pos.z;chip.y=.24+random()*.38;chip.t=random()*.31+.13
     chip.vx=Math.cos(t)*speed+c*v;chip.vz=Math.sin(t)*speed+s*v
     chip.vy=(random()*5+1)*strength;chip.size=.008+.012*random()
   }
 }
 return function update(dt,hood=false){
   const p=r.racers[0]
   fire(dt,hood,debris(dt))
   clock=Math.max(0,clock-dt)
   if(r.hit&&r.hit!==last){
     last=r.hit
     spawn(last.d+last.end*p.halfLength,last.xRoad+last.x*p.halfWidth,last.v,last.force,Math.ceil(last.force*46))
   }else if(r.scraping&&clock===0){
     spawn(p.d,p.x+Math.sign(p.x)*p.halfWidth,p.v,.31,4)
     clock=quality.tier==='low'?.068:.038
   }
   if(!busy)return
   mesh.count=0
   const max=quality.tier==='low'?26:quality.tier==='balanced'?48:chips.length
   for(let i=0;i<chips.length;i++){
     const c=chips[(n+chips.length-1-i)%chips.length]
     if(c.t<=0||(c.t-=dt)<=0)continue
     if(mesh.count>=max){c.t=0;continue}
     c.vy-=dt*13;c.y+=c.vy*dt;c.x+=c.vx*dt;c.z+=c.vz*dt
     slideFloor(c,r.track,c.vx,c.vz,dt,point)
     if(c.y<.04){c.vy=Math.abs(c.vy)*.37;c.y=.04;c.vx*=.64;c.vz*=.64}
     dummy.position.set(c.x,c.floor+c.y,c.z)
     const horizontal=Math.hypot(c.vx,c.vz)
     dummy.scale.set(c.size,c.size,clamp(.013*horizontal,.048,.34))
     dummy.rotation.set(-Math.atan2(c.vy,horizontal),Math.atan2(c.vx,c.vz),0,'YXZ')
     tint.copy(cool).lerp(hot,clamp((c.t-.045)*4,0,1)).multiplyScalar(clamp(c.t*14,0,1))
     mesh.setColorAt(mesh.count,tint)
     dummy.updateMatrix();mesh.setMatrixAt(mesh.count++,dummy.matrix)
   }
   mesh.visible=busy=mesh.count>0
   if(mesh.visible)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
 }
}
