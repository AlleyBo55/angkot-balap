import {traction} from '../vehicleDynamics.js'

// Local free-drive physics. Metres, seconds, radians except for camera degrees.
// A change here never changes the simulation used for ranked race replays.
export const tuning={
  start:1080, length:1080, spawn:1420, seed:766637622, hz:120, maxCatchup:.15,
  engine:9.4, drag:.0034, coast:1.8, brake:15, top:49, edge:6.21,
  lateralSpeed:9.65, steeringHz:12, traction:29, wheelLock:.46,
  roll:.075, squat:.047, dive:.061, bodyHz:13, bodyDamping:.77,
  boom:6.14, eye:2.64, back:.89, close:.77, cameraHz:6.7, damping:.89,
  fovMin:55, fovMax:75, fovSpeed:44, fovHz:5.9, maxShakeDegrees:.39,
  lanes:[-4.75,0,4.75,11.34,14.96], cars:[5,5,5,6,6],
  trafficMin:9.7, trafficSpread:9.8, reaction:1.17, trafficBrake:7.5,
  gap:2.7, impactLoss:.23, shove:4.2, eventSeconds:20,
  chainTime:6.5, passWidth:1.02, minPass:6, hitPause:.041,
  minScale:.70, maxPixels:2100000, mobilePixels:900000, targetMs:1000/60
}
const C=tuning
export const wrap=(n,l=C.length)=>n-l*Math.floor(n/l)
export const station=d=>C.start+wrap(d-C.start)
export const delta=(a,b)=>wrap(a-b+C.length/2)-C.length/2
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const mix=(a,b,u)=>a+(b-a)*u
export function random(seed){
 let n=seed>>>0
 return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)
}
function spring(q,field,rate,target,frequency,damping,h){
 q[rate]+=(frequency*frequency*(target-q[field])-2*damping*frequency*q[rate])*h
 q[field]+=q[rate]*h
}
export function shake(d,v){
 // Two continuous bands in road space. Even their in-phase sum stays < 0.5°.
 return Math.min(.48,C.maxShakeDegrees)*Math.PI/180*Math.min(1,(v/C.top)**1.5)*
    (.53*Math.sin(1.07*d)+.27*Math.sin(1.813*d+.7)+.20*Math.sin(.637*d+1.9))
}
export function createDrive(race,start=C.spawn,reduced=false){
 const p=race.racers[0],catalog=race.traffic.slice(),rand=random(C.seed)
 const dt=1/C.hz,road=race.track
 race.racers.length=1;race.traffic.length=0;race.t=0
 Object.assign(p,{d:start,x:0,v:0,dir:1,accel:0,sideAccel:0,odometer:0,braking:false})
 // Every actor owns a persistent lane, body and pace. No allocation at wrap.
 for(const [lane,count] of C.cars.entries()){
   const dir=lane<3?1:-1
   for(let i=0;i<count;i++){
     // First convoy at RS Mitra Keluarga. A pickup, an MPV and the
     // adjacent lane of traffic follow the photographic sightline.
     const type=i===0?[7,3,8,1,2][lane]:(lane*5+i*2+1)%catalog.length,q=catalog[type]
     const desired=C.trafficMin+rand()*C.trafficSpread+lane*.55
     const gap=i===0?[10.1,8.35,22.6,43,76][lane]:[22,42,75,38,67][lane]+(i+(rand()-.5)*.16)*C.length/count
     const d=start+gap
     race.traffic.push({...q,crush:[0,0,0,0],dir,type,x:C.lanes[lane],d:start+delta(d,start),lane,
       desired,v:desired*(.65+.35*rand()),braking:false,phase:rand()*6.28,odometer:0})
   }
 }
 // Small underbones run between the right two lanes. Include them in the same
 // braking and separation solver as the four-wheel vehicles.
 for(let i=0;i<6;i++){
   const desired=10.1+rand()*5.7
   race.traffic.push({...catalog[3],crush:[0,0,0,0],type:'bike',lane:5,x:2.78,dir:1,
     halfLength:1,halfWidth:.36,desired,v:desired*.86,phase:rand()*6.28,
     odometer:0,d:start+delta(7.7+i*C.length/6,0)})
 }
 const actors=[p,...race.traffic],acc=new Float64Array(actors.length)
 const camera={zoom:C.fovMin,zoomV:0,back:C.boom,backV:0,lateral:p.x,lateralV:0,look:0,lookV:0,bank:0,bankV:0,shake:0}
 const fields=['d','x','v','lean','steer','pitch','roll','yaw','lift','lat','slide','odometer','tyreSlip','frontLoad']
 const cams=['zoom','back','lateral','look','bank','shake']
 const rendered=actors.map(a=>Object.create(a)),previous=new Float64Array(actors.length*fields.length+cams.length)
 const view=Object.create(race)
 view.racers=[rendered[0]];view.traffic=rendered.slice(1);view.camera={}
 let previousT=0,ticks=0,remaining=0,hitUntil=0,impulse=0,impact=0,hold=0
 race.chain=0;race.mark=-10;race.points=0
 function save(){
   previousT=race.t
   let k=0
   for(const q of actors)for(const f of fields)previous[k++]=q[f]??0
   for(const f of cams)previous[k++]=camera[f]
 }
 function present(alpha){
   let k=0
   for(let i=0;i<actors.length;i++){
     const a=actors[i],b=rendered[i]
     for(const f of fields){
       const x=previous[k++],y=a[f]??0
       b[f]=f==='d'?x+alpha*delta(y,x):mix(x,y,alpha)
     }
   }
   const car=rendered[0]
   car.d=station(car.d)
   for(const q of view.traffic)q.d=car.d+delta(q.d,car.d)
   for(const f of cams)view.camera[f]=mix(previous[k++],camera[f],alpha)
   view.t=mix(previousT,race.t,alpha)
   return view
 }
 function collide(q,dx,dz,width,length){
   const closing=(p.v-q.v)*(dz<0?-1:1)
   const front=length-Math.abs(dz)<width-Math.abs(dx)
   const side=Math.sign(dx)||((ticks&1)?1:-1)
   // Resolve even a grazing overlap every step. Limit only the impulse,
   // never contact correction. A kerb can block a sideways separation.
   const shift=q.x+side*(width+.012)
   if(front||Math.abs(shift)>C.edge){
     if(dz>0){p.d=q.d-length-.01;p.v=Math.min(p.v,q.v)}
     else{q.d=p.d-length-.01;q.v=Math.min(q.v,p.v);q.braking=true}
   }else{p.x=shift;p.lat=side*Math.max(.5,side*p.lat)}
   if(ticks<hitUntil)return
   const strength=clamp((Math.max(0,closing)+Math.abs(p.lat)*.65)/20*2*q.mass/(p.mass+q.mass),.18,1)
   const throwSide=Math.abs(shift)>C.edge?-side:side
   p.v*=1-C.impactLoss*strength
   impulse+=throwSide*C.shove*strength
   impact=strength;hitUntil=ticks+Math.round(.31*C.hz)
   hold=reduced?0:Math.round(strength*C.hitPause*C.hz)
   race.chain=0;p.lastHit=race.t
   race.hit={time:race.t,force:strength,x:throwSide,end:dz>0?1:-1}
 }
 function step(input){
   save()
   if(hold>0){hold--;return}
   race.t=++ticks*dt
   const steer=(+!!input.right)-(+!!input.left)
   race.braking=p.braking=!!input.brake&&p.v>.1
   const a=input.brake?-C.brake:(input.gas?C.engine:.0)-C.drag*p.v*p.v-(input.gas?.36:C.coast)
   // All followers read the same previous pose. Look for a slower leader
   // across the seam and anticipate both standstill gap and closing speed.
   for(let i=1;i<actors.length;i++){
     const q=actors[i]
     let leader=null,gap=110
     for(const other of actors){
       if(q===other||q.dir!==other.dir||(other!==p?other.lane!==q.lane:Math.abs(p.x-q.x)>p.halfWidth+q.halfWidth+.27))continue
       const ahead=delta(other.d,q.d)*q.dir
       if(ahead<=0)continue
       const room=ahead-q.halfLength-other.halfLength
       if(room<gap){gap=room;leader=other}
     }
     const target=q.desired*(.93+.1*Math.sin(race.t*.39+q.phase))
     const follow=leader?C.gap+q.v*C.reaction+Math.max(0,q.v*(q.v-leader.v)/7.2):0
     acc[i]=clamp(2.55*(1-(q.v/target)**4-(follow/Math.max(.2,gap))**2),-C.trafficBrake,2.55)
   }
   const sideGoal=steer*C.lateralSpeed*Math.min(1,p.v/13)
   p.sideAccel=clamp((sideGoal-p.lat)*C.steeringHz,-C.traction,C.traction)
   const prior=p.v
   traction(p,road,dt,a,1,0,C.top)
   p.accel=(p.v-prior)/dt
   p.lat+=p.sideAccel*dt
   impulse*=Math.exp(-dt*4.8);impact*=Math.exp(-dt*8)
   p.x+=(p.lat+impulse)*dt
   if(Math.abs(p.x)>C.edge){
     if(p.lat*p.x>1)p.v*=.986
     p.x=clamp(p.x,-C.edge,C.edge);p.lat=0;impulse*=.2
   }
   p.steer=clamp(Math.atan2(p.lat+.10*p.sideAccel,Math.max(p.v,8)),-C.wheelLock,C.wheelLock)
   p.lean+=clamp(Math.atan2(p.lat,Math.max(p.v,9))-p.lean,-.22,.22)*dt*11
   p.d=station(p.d+p.v*dt);p.odometer+=p.v*dt
   for(let i=1;i<actors.length;i++){
     const q=actors[i]
     q.v=clamp(q.v+acc[i]*dt,0,q.desired*1.1)
     q.d=p.d+delta(q.d+q.v*q.dir*dt,p.d)
     q.odometer+=q.v*dt
     q.braking=acc[i]<-.75
     q.pitch+=(.003*acc[i]-q.pitch)*dt*8
   }
   // Smallest bumper overlap is longer than 8 maximum-speed steps.
   // Resolve a stopped queue from front to back, including the join.
   for(let pass=0;pass<3;pass++)for(const q of race.traffic){
     const dx=p.x-q.x,dz=q.d-p.d,width=p.halfWidth+q.halfWidth+.07,length=p.halfLength+q.halfLength+.08
     if(q.dir===1&&Math.abs(dx)<width&&Math.abs(dz)<length)collide(q,dx,dz,width,length)
     for(const b of race.traffic){
       if(q===b||q.lane!==b.lane)continue
       const ahead=delta(b.d,q.d)*q.dir,gap=q.halfLength+b.halfLength+.17
       if(ahead>0&&ahead<gap){
         q.d=b.d-q.dir*gap;q.v=Math.min(q.v,b.v);q.braking=true
       }
     }
   }
   p.d=station(p.d)
   if(race.t-race.mark>C.chainTime)race.chain=0
   for(const q of race.traffic){
     if(q.dir<0)continue
     const gap=delta(q.d,p.d)+q.halfLength+p.halfLength
     const margin=Math.abs(q.x-p.x)-q.halfWidth-p.halfWidth
     if(q.lastGap>0&&q.lastGap<2&&gap<=0&&margin>.1&&margin<C.passWidth&&p.v-q.v>C.minPass&&race.t-(p.lastHit??-1)>1){
       race.mark=race.t
       race.chain=Math.min(8,race.chain+1)
       race.points+=Math.round((1.5-margin)*(p.v-q.v)*3)*race.chain
     }
     q.lastGap=gap
   }
   const bend=deltaHeading(road,p.d,12)
   const body=clamp((p.sideAccel+p.v*p.v*bend/12)/C.traction,-1,1)
   spring(p,'roll','rollV',body*C.roll,C.bodyHz,C.bodyDamping,dt)
   spring(p,'pitch','pitchV',p.accel>0?C.squat*p.accel/C.engine:C.dive*p.accel/C.brake,C.bodyHz,C.bodyDamping,dt)
   p.gear=1+Math.min(4,Math.floor(p.v/10))
   const v=clamp(p.v/C.fovSpeed,0,1)
   const load=p.accel>0?C.back*p.accel/C.engine:C.close*p.accel/C.brake
   spring(camera,'zoom','zoomV',C.fovMin+(C.fovMax-C.fovMin)*(reduced?0:v*v*(3-2*v)),C.fovHz,1,dt)
   spring(camera,'back','backV',C.boom+(reduced?0:load+impact*.27),C.cameraHz,C.damping,dt)
   spring(camera,'lateral','lateralV',p.x,C.cameraHz,C.damping,dt)
   spring(camera,'look','lookV',p.lean*.35+bend*.49,8,.95,dt)
   spring(camera,'bank','bankV',-body*.026,7,.9,dt)
   camera.shake=reduced?0:shake(p.odometer,p.v)
   if(reduced){camera.lateral=p.x;camera.look=bend*.49;camera.bank=0}
   race.shake=reduced?0:impact*.26
 }
 function advance(elapsed,input={}){
   remaining+=clamp(elapsed,0,C.maxCatchup)
   while(remaining+1e-10>=dt){step(input);remaining-=dt}
   return present(clamp(remaining/dt,0,1))
 }
 save();present(1)
 return {race,view,advance,step,present,camera}
}
function deltaHeading(road,d,look){
 const h=Math.min(look,C.start+C.length-d)
 return road.curve(d,h)*h+(h<look?road.curve(C.start,look-h)*(look-h):0)
}
