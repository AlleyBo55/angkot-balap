import {activate,skill,poweredSpeed,power} from './abilities.js'
import {combat} from './combat.js'
import {battleGrid,slipstream,battleStep,armWeapon} from './battle.js'
import bodies from './bodies.json' with {type:'json'}
import {roadworks,workAhead,divert} from './roadworks.js'
import {chassis,suspension,contact,rail,strikeWorks} from './contact.js'
import {steer} from './handling.js'
import {gearbox,highwayTorque} from './drivetrain.js'
import {loadVehicle,traction} from './vehicleDynamics.js'
import {deckHeight,deckGrade} from './flyoverProfile.js'
import {scale, distance} from './routes.js'
// Arcade specifications, based on the silhouettes and paint schemes of the references.
export const cars=[
 ['K01','Pulo Gadung','#39c8ec','#39c8ec','van',169,84,89],
 ['K03','Kranji','#df2438','#df2438','classic',181,78,76],
 ['K06A','Kranggan','#ad433a','#ad433a','classic',162,94,85],
 ['K40','Pekayon','#e74131','#eee6d0','kapsul',177,81,82],
 ['K02','Pondok Gede','#ff5722','#ff5722','long',173,89,74],
 ['K05','Cikunir','#da443b','#f5533f','futura',159,98,82],
 ['K05A','Galaxi','#f33b25','#f33b25','classic',184,76,71],
 ['K25','Sumber Arta','#8bc6ef','#8bc6ef','long',175,79,90],
 ['K22A','Kalimalang','#47c838','#47c838','classic',164,88,96],
 ['JAK06','Kp. Rambutan','#1853bc','#faf9ee','apv',171,82,93],
 ['JAK22','Penas','#0879d1','#fffefe','modern',178,85,75],
 ['JAK39','Duren Sawit','#97e1fc','#b5e9fb','modern',166,91,90],
 ['M26','Perumnas II','#68bcec','#9bd7f8','long',172,86,87]
].map(([id,name,color,roof,body,top,power,grip])=>({id,name,color,roof,body,top,power,grip,model:bodies[body][0]}))
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export const mix=(a,b,f)=>a+(b-a)*f
export const angle=x=>Math.atan2(Math.sin(x),Math.cos(x))
export const BURST_TIME=1.35,LAUNCH_WINDOW=.36,LAUNCH_TIME=1.16
export const PULSE_COST=32,PULSE_RANGE=20,PULSE_COOLDOWN=8
// The horn shares its reserve with NOS. It affects rival suspension and
// momentum, but never civilian traffic or the player's collision immunity.
function horn(r,input,notify){
 const p=r.racers[0],press=input.pulse&&!r.hornDown
 r.hornDown=!!input.pulse
 if(r.pulse&&r.t-r.pulse.time>.7)r.pulse=null
 const available=r.t>=r.nextPulse&&r.charge>=PULSE_COST
 if(press&&!available)notify(r.t<r.nextPulse?'HORN RECHARGING':'NEED 32 N₂O')
 const fire=available&&press
 let count=0
 if(fire){
   r.charge-=PULSE_COST
   r.nextPulse=r.t+PULSE_COOLDOWN
   r.pulse={time:r.t,d:p.d,x:p.x,hits:[]}
 }
 for(let i=1;i<r.racers.length;i++){
   const q=r.racers[i],dx=q.x-p.x,dz=q.d-p.d
   if(q.finish||q.wreckUntil>r.t||q.guardUntil>r.t||dx*dx+dz*dz>PULSE_RANGE*PULSE_RANGE)continue
   count++
   if(!fire)continue
   const distance=Math.hypot(dx,dz)
   const side=Math.sign(dx)||(i%2?1:-1)
   const strength=(1-.69*distance/PULSE_RANGE)*clamp(1.28/q.mass,.74,1.21)
   // A struck rival briefly loses drive. Weight, distance and approach
   // angle determine the deflection, then tyre grip takes over.
   q.v=Math.max(0,q.v-9*strength)
   q.slide+=side*5.8*strength
   q.rollV+=side*2.19*strength
   q.yawV+=side*1.55*strength
   q.liftV+=.72*strength
   q.recover=r.t+.54*strength
   r.pulse.hits.push({i,d:q.d,x:q.x})
 }
 r.targets=count
 if(fire)notify(count?'KLAKSON  ×'+count:'KLAKSON')
}
// Integrating smoothed headings at fixed 4 m intervals used to accumulate
// the displacement of every bend. Remove the slowly varying position error
// against the mapped samples while retaining rounded corners. Do this once
// at load time, leaving race distance, steering curvature and replays intact.
function alignRoad(road,raw,{length,key}){
 const n=road.length-1,span=Math.min(n,20)
 const error=road.map(({x,z},i)=>[x+raw[0][0]-raw[i][0],z+raw[0][1]-raw[i][1]])
 // The last map sample falls at the exact finish, before the last 4 m knot.
 const extra=n*4-length
 error[n][0]-=extra*Math.cos(road[n].a)
 error[n][1]-=extra*Math.sin(road[n].a)
 for(let i=0;i<=n;i++){
   // Triangular filter with reflected errors to pin both endpoints.
   let x=0,z=0
   for(let j=1-span;j<span;j++){
     const k=i+j,b=clamp(k,0,n),w=span-Math.abs(j)
     x+=w*(2*error[b][0]-error[2*b-k][0])
     z+=w*(2*error[b][1]-error[2*b-k][1])
   }
   // Keep the pre-fitted canal on its line until the Cikunir turn.
   // Looking around this corner too soon pushes the water north.
   const t=key==='cikunir-crossing'?clamp((i*4-568)/80,0,1):1
   const gain=t*t*(3-2*t)/(span*span)
   road[i].x-=x*gain;road[i].z-=z*gain
 }
 // Remove the sub-metre residual from the fractional last interval.
 const f=extra/4
 const dx=(mix(road[n].x,road[n-1].x,f)+raw[0][0]-raw[n][0])/length
 const dz=(mix(road[n].z,road[n-1].z,f)+raw[0][1]-raw[n][1])/length
 for(let i=1;i<=n;i++){
   const p=road[i],prev=road[i-1]
   p.x-=i*4*dx;p.z-=i*4*dz
   prev.a+=angle(Math.atan2(p.z-prev.z,p.x-prev.x)-prev.a)
 }
 road[n].a=road[n-1].a
}
export function track(route){
 const pts=route.points
 // Resample and round sharp junctions so the widened race lane stays driveable.
 const count=Math.ceil(route.length/4),raw=[]
 let j=1,base=0
 for(let i=0;i<=count;i++){
   const d=Math.min(i*4,route.length)
   while(j<pts.length-1&&base+distance(pts[j-1],pts[j])<d){base+=distance(pts[j-1],pts[j]);j++}
   const a=pts[j-1],b=pts[j],f=(d-base)/distance(a,b)
   raw.push([mix(a[0],b[0],f)*scale,mix(a[1],b[1],f)*scale])
 }
 const h=[]
 for(let i=0;i<count;i++){
   let a=raw[Math.max(0,i-6)],b=raw[Math.min(count,i+7)]
   const dir=Math.atan2(b[1]-a[1],b[0]-a[0])
   h.push(i?h[i-1]+clamp(angle(dir-h[i-1]),-.116,.116):dir)
 }
 const road=[{x:0,z:0,a:h[0]}]
 for(let i=0;i<count;i++){
   const p=road[i],a=h[i]
   road.push({x:p.x+4*Math.cos(a),z:p.z+4*Math.sin(a),a:h[Math.min(i+1,count-1)]})
 }
 if(count&&route.name!=='Custom route')alignRoad(road,raw,route)
 function at(d,l=0,out={}){
   let i=clamp(Math.floor(d/4),0,count-1),p=road[i],q=road[i+1],t=(d-4*i)/4
   const a=mix(p.a,q.a,clamp(t,0,1))
   out.x=mix(p.x,q.x,t)-l*Math.sin(a)
   out.z=mix(p.z,q.z,t)+l*Math.cos(a)
   out.a=a
   if(route.key==='bekasi-kota'){
     out.y=deckHeight(d)
     out.grade=deckGrade(d)
   }
   return out
 }
 function curve(d,span=16){
   return (h[clamp(Math.floor((d+span)/4),0,count-1)]-h[clamp(Math.floor(d/4),0,count-1)])/span
 }
 return {at,curve,raw,length:route.length,key:route.key}
}
const lanes=[-3.8,0,3.8]
// Different driving styles are fixed at the grid, independent of frame
// rate. Pace is a fraction of the chosen van's own top speed.
const drivers=[
 {pace:.992,headway:.40,corner:17.4,turn:4.6,side:-1,line:.45,cooldown:16},
 {pace:.99,headway:.29,corner:19.7,turn:5.6,side:1,line:.83,cooldown:13},
 {pace:.976,headway:.34,corner:18.6,turn:5.1,side:-1,line:.64,cooldown:14},
 {pace:.994,headway:.27,corner:20.1,turn:5.4,side:1,line:.53,cooldown:12},
 {pace:.999,headway:.25,corner:20.6,turn:5.8,side:-1,line:.74,cooldown:11}
]
function lead(q,list,lane,range,end=Infinity){
 let nearest
 for(const other of list){
   const ahead=other.d-q.d
   if(ahead<=0||ahead>=range||other.finish||other.d>=end)continue
   if(Math.abs(other.x-lane)>q.halfWidth+other.halfWidth+.34)continue
   nearest=other;range=ahead
 }
 return nearest
}
function following(q,other,braking,headway){
 const gap=Math.max(0,other.d-q.d-q.halfLength-other.halfLength-1.1)
 const space=Math.max(0,gap-q.v*headway)
 // Stop before a stationary obstruction, or match a moving leader
 // while leaving a time gap. Close ranges demand a stronger response.
 const speed=Math.sqrt(other.v**2+2*braking*space)
 return Math.min(speed,other.v+(gap-headway*q.v)*1.5)
}
// Predict where the vehicles will be during and after a lane change.
// Test the middle of the manoeuvre too, so a driver cannot cut through
// the middle lane just because the far lane is unoccupied.
function safeGap(q,others,lane,horizon,end=Infinity){
 const civil=q.car===undefined
 for(const b of others){
   if(b===q||b.finish||b.d>=end)continue
   const dist=b.d-q.d,closing=q.v-b.v
   if(Math.abs(dist)>35+Math.abs(closing)*horizon)continue
   const width=q.halfWidth+b.halfWidth+.42
   const clearance=q.halfLength+b.halfLength
   // The vehicle we are leaving behind is handled by the braking
   // controller until our rear corner has cleared its lane.
   const same=Math.abs(b.x-q.x)<width
   if(same&&Math.abs(b.x-lane)>width&&(!b.signal||Math.abs(b.lane-lane)>width))continue
   for(let i=1;i<=4;i++){
     const u=i*.25,t=horizon*u
     const x=mix(q.x,lane,u*u*(3-2*u))
     const ahead=dist-closing*t
     const planned=b.signal?clamp(b.lane-b.x,-3.6*t,3.6*t):b.lat*Math.min(t,.68)
     const projected=b.x+planned+b.slide*.2
     if(Math.abs(projected-x)>width&&Math.abs(b.x-x)>width)continue
     // Crossing two lanes may force us to brake for middle-lane traffic.
     // Leave a full car length behind before starting that longer merge.
     const rear=Math.abs(lane-q.x)>5?5:3
     const margin=(civil?3.5:dist<0?rear:1.5)+Math.min(8,Math.abs(closing)*.24)
     if(Math.abs(ahead)<clearance+margin)return false
     if(dist<0&&ahead>=0&&Math.abs(projected-lane)<width)return false
   }
 }
 return true
}
function freeLane(q,obstacle,r,zone){
 const civil=q.car===undefined,driver=q.driver
 let best,score=Infinity
 for(const lane of lanes){
   if(zone&&zone.side*lane>2)continue
   if(obstacle&&Math.abs(obstacle.x-lane)<=2.25)continue
   const distance=Math.abs(lane-q.x)
   if(distance<1.8||civil&&distance>5.1)continue
   const horizon=civil?2.5:.7+distance/driver.turn
   if(!safeGap(q,r.racers,lane,horizon)||!safeGap(q,r.traffic,lane,horizon,r.track.length-40))continue
   const next=lead(q,r.traffic,lane,85,r.track.length-40)
   const rival=!civil&&lead(q,r.racers,lane,56)
   // Avoid pulling out directly behind a second slow vehicle. When
   // both sides are clear each driver has a preferred passing side.
   const queue=rival?Math.max(0,q.v+5-rival.v)*(1-(rival.d-q.d)/56):0
   const cost=distance+(next?(85-next.d+q.d)*.09:0)+queue-Math.sign(lane)*(driver?.side??-1)*.3
   if(cost<score){score=cost;best=lane}
 }
 return best
}
function commitLane(r,q,lane){
 if(lane===undefined||lane===q.lane)return
 const civil=q.car===undefined
 q.signal=Math.sign(lane-q.x)
 q.startTurn=r.t+(civil?.31:.07)
 q.changeAfter=r.t+(civil?3.8:1.1)
 q.beforeTurn=q.x
 q.priorLane=q.lane
 q.lane=lane
}
function laneGoal(r,q){
 if(r.t<q.startTurn)return q.beforeTurn
 // Re-check the blind spot after signalling. A racer can travel
 // fifteen metres between a civilian indicating and starting to merge.
 if(q.startTurn){
   q.startTurn=0
   const horizon=q.driver ? .65+Math.abs(q.x-q.lane)/q.driver.turn : 2.15
   if(!safeGap(q,r.racers,q.lane,horizon)||
     !safeGap(q,r.traffic,q.lane,horizon,r.track.length-40)){
     q.lane=q.priorLane
     q.changeAfter=r.t+.76
     q.signal=0
   }
 }
 if(Math.abs(q.x-q.lane)<.44)q.signal=0
 return q.lane
}
function brakes(q,r,accel){
 if(accel< -1.25)q.releaseBrake=r.t+.17
 q.braking=q.releaseBrake>r.t
}
function raceLine(r,q,zone,blocked,straight,pursuit){
 const {driver}=q
 const civilian=lead(q,r.traffic,q.lane,100,r.track.length-40)
 const rival=lead(q,r.racers,q.lane,58)
 const leader=civilian&&(!rival||civilian.d<rival.d)?civilian:rival
 const closing=leader?q.v-leader.v:0
 const pass=leader&&closing>-.25&&leader.d-q.d<15+q.v*driver.headway+Math.max(0,closing)*2.62
 if(blocked||pass){
   const lane=freeLane(q,leader,r,zone)
   if(lane!==undefined)commitLane(r,q,lane)
 }
 if(!straight||blocked||q.v<14)return
 let chase=false,threat
 for(const b of r.racers){
   if(b===q||b.finish)continue
   const gap=b.d-q.d
   if(gap>0)chase=true
   const gain=b.v-q.v
   if(gain>1&&gap< -12&&gap> -36&&-gap>gain*2+6&&
     (!threat||b.d>threat.d))threat=b
 }
 // Make one early move across the line of an approaching car. Hold it
 // through the pass instead of weaving repeatedly or closing the door late.
 if(threat&&!zone&&!pass&&!leader&&!(q.defendAfter>r.t)){
   const lane=Math.round(clamp(threat.x/3.8,-1,1))*3.8
   const delta=Math.abs(lane-q.x)
   if(delta>2&&delta<5.5&&!lead(q,r.traffic,lane,98,r.track.length-40)&&
     !lead(q,r.racers,lane,55)&&safeGap(q,r.racers,lane,1.65)&&
     safeGap(q,r.traffic,lane,1.65,r.track.length-40)){
     commitLane(r,q,lane)
     q.defendAfter=r.t+8
   }
 }
 // Use a short burst to complete a pass or escape a pursuer. It applies
 // through the pedals and is subject to the same braking and tyre limits.
 if((chase||threat)&&!(q.nextAttack>r.t)&&!q.signal&&
   (!civilian||civilian.d-q.d>72)&&(!rival||rival.d-q.d>30)){
   q.passEffort=1+.18*pursuit
   q.attackUntil=r.t+1.35+2.35*pursuit
   q.nextAttack=r.t+driver.cooldown*(1-.5*pursuit)
 }
}
function driveRival(r,q,i,dt,front){
 const road=r.track,zone=workAhead(r,q)
 const driver=q.driver,car=cars[q.car]
 const bend=road.curve(q.d,24),ahead=road.curve(q.d+28,39)
 // Brake early for the apex, with a different commitment to corner speed
 // for each driver. Clear straights allow a more aggressive drafting line.
 const bendSpeed=Math.sqrt(driver.corner*car.grip/85/(Math.abs(bend)+.0001))
 const entry=Math.sqrt(driver.corner*car.grip/85/(Math.abs(ahead)+.0001)+2*9*23)
 // A runaway leader can leave rocket range. Keep chasing on the road.
 // Assistance tapers off between 84 and 26 metres, so a close
 // pass is decided by the cars' own pace and the remaining NOS.
 const gap=clamp((front.d-q.d-26)/58,0,1)
 const pursuit=gap*gap*(3-2*gap)
 const effort=1+.18*pursuit
 const rated=car.top/3.6*(1-.075*q.damage)
 const top=rated*driver.pace*effort
 const recover=q.recover>r.t||q.wreckUntil>r.t
 const clear=!recover&&r.t-q.lastHit>.85
 const blocked=zone&&zone.side*q.lane>2
 // The front row can answer a fast start before the first overtake.
 if(r.t<2&&clear&&i>=4&&q.v>6&&front.v>q.v+3&&q.nextAttack===undefined){
   q.attackUntil=r.t+(i===4?2.15:2.75)
   q.nextAttack=r.t+driver.cooldown*.7
 }
 if(!clear&&q.attackUntil>r.t)q.attackUntil=r.t
 if(!recover&&r.t>=q.thinkAfter&&(blocked||q.v>7&&r.t>=q.changeAfter)){
   // Lane choice runs at driver reaction speed. Tyre forces continue
   // every tick and the vehicles already moving into a lane reserve it.
   q.thinkAfter=r.t+.07+driver.headway*.18
   raceLine(r,q,zone,blocked,clear&&Math.max(Math.abs(bend),Math.abs(ahead))<.005+.004*pursuit,pursuit)
 }
 // Keep braking until the old lane is actually clear. Short slipstream
 // gains help the drivers pass on a straight without catch-up teleports.
 const a=lead(q,r.traffic,q.x,85,road.length-40),b=lead(q,r.racers,q.x,42)
 const draft=b&&b.d-q.d<22&&q.v>18&&Math.abs(b.x-q.x)<1.6
 const boost=q.attackUntil>r.t
 // Carry the NOS run through the pass, subject to the same speed ceiling
 // as player NOS. Cornering, lane changes and traffic can still cut it short.
 const pass=rated*driver.pace*(q.passEffort??1)
 const target=boost?Math.max(top,pass)+9+4.5*pursuit:top+(draft?1.6:0)
 let goal=Math.min(rated*1.29,target,bendSpeed*effort,entry*effort)
 if(a)goal=Math.min(goal,following(q,a,10+2*pursuit,driver.headway))
 if(b)goal=Math.min(goal,following(q,b,10,driver.headway*.68))
 if(blocked&&zone.d-q.d<47)goal=Math.min(goal,Math.sqrt(Math.max(0,19*(zone.d-q.d-12))))
 const old=q.v
 gearbox(q,dt,!recover&&goal>=q.v-.15)
 const torque=r.midnight?highwayTorque(q):1
 const engine=(6.6+i*.295)*(1+.4*pursuit-.43*(q.v/top)**2)*torque
 const power=engine+(boost?8.8+2.8*pursuit:draft?1.5:0)
 const command=clamp((goal-q.v)*3.4,-12.3,recover?0:power)
 // Pedal response prevents full throttle / full brake oscillation as
 // another driver's rear corner moves across the detection corridor.
 q.drive+=clamp(command-q.drive,-dt*68,dt*31)
 if(recover)q.drive=Math.min(q.drive,0)
 const grip=car.grip/85*(1-.1*q.damage)
 const thrust=boost?Math.max(0,q.drive-engine):0
 traction(q,road,dt,q.drive-thrust,grip,thrust)
 const apex=clamp(43*bend-25*ahead,-1,1)*driver.line
 const bias=(apex+driver.side*.13)*clamp((q.v-6)/10,0,1)
 const aim=clamp(2.78*(laneGoal(r,q)+bias-q.x),-driver.turn,driver.turn)
 const accel=(q.v-old)/dt
 brakes(q,r,accel)
 steer(q,dt,recover?0:aim,road.curve(q.d),accel,grip,false,r.midnight)
 suspension(q,dt,accel,q.lean)
 rail(r,q,dt)
 q.d+=q.v*dt
 strikeWorks(r,q,zone)
}
function driveTraffic(r,q,dt){
 const zone=workAhead(r,q)
 const closingLane=zone&&zone.side*q.lane>2
 const ahead=lead(q,r.traffic,q.x,55,r.track.length-40)
 const racer=lead(q,r.racers,q.x,55)
 const leader=ahead&&(!racer||ahead.d<racer.d)?ahead:racer
 if(r.t>=q.thinkAfter&&(closingLane||r.t>=q.changeAfter)){
   q.thinkAfter=r.t+.24
   let yieldLane=false
   // Hold a predictable line when the passing vehicle is already close.
   // For a distant fast approach the middle lane can yield to a clear side.
   if(Math.abs(q.x)<1.8)for(const b of r.racers){
     if(b.finish||Math.abs(q.x-b.x)>1.7||b.v-q.v<9)continue
     const time=(q.d-b.d)/(b.v-q.v)
     if(time>1.85&&time<3.3){yieldLane=true;break}
   }
   if(closingLane||yieldLane||leader&&q.v-leader.v>2&&leader.d-q.d<33){
     const lane=freeLane(q,leader,r,zone)
     if(lane!==undefined)commitLane(r,q,lane)
   }
 }
 const old=q.v
 let target=q.cruise
 if(leader)target=Math.min(target,following(q,leader,6,.76))
 if(closingLane&&zone.d>q.d)target=Math.min(target,Math.sqrt(Math.max(0,11*(zone.d-q.d-17))))
 traction(q,r.track,dt,clamp((target-q.v)*1.7,-8,q.mass>2?1.45:2.3))
 const accel=(q.v-old)/dt
 brakes(q,r,accel)
 q.d+=q.v*dt
 if(q.d<r.track.length-40)divert(r,q,dt,laneGoal(r,q))
 suspension(q,dt,accel,q.lean)
 rail(r,q,dt)
}
function grid(route,humans,midnight){
 const opponents=[1,8,7,4,9,6].filter(i=>!humans.includes(i)).slice(0,6-humans.length)
 // Larger parties line up three abreast on the actual driving lanes.
 // Keep the existing staggered solo grid and side-by-side two-player start.
 const wide=humans.length>=3
 const racers=[...humans,...opponents].map((car,i)=>{
   const x=wide?lanes[i%3]:i%2?-2.3:2.3
   const d=(wide?Math.floor(i/3):Math.floor((i+2-humans.length)/2))*9
   return {car,d,x,v:0,lat:0,lean:0,finish:0,lane:x,gear:1,shift:0,turbo:0,rotationLoad:0}
 })
 for(let i=humans.length;i<racers.length;i++)racers[i].driver=drivers[i-1]
 const traffic=Array.from({length:9},(_,i)=>({d:175+i*103,x:lanes[[1,2,0,2,1,0,1,2,0][i]],v:14+i%4*1.6}))
 const pickups=Array.from({length:Math.floor((route.length-50)/152)},(_,i)=>({d:128+i*152,x:lanes[[0,1,2,0,2,1,0][i%7]],taken:false}))
 for(const q of racers){
   const [,length,width,,wheelbase]=bodies[cars[q.car].body]
   q.halfLength=length/2;q.halfWidth=width/2
   loadVehicle(q,cars[q.car].body)
   q.wheelbase=wheelbase;chassis(q)
 }
 traffic.forEach((q,i)=>{
   q.lane=q.x
   const truck=i===0||i===4,granMax=i===1,avanza=i===3||i===5||i===8
   q.halfLength=truck?2.98:granMax?2.023:avanza?2.035:2.13
   q.halfWidth=truck?1.015:granMax?.833:avanza?.815:.91
   loadVehicle(q,truck?'truck':granMax?'delivery':avanza?'mpv':i===7?'pickup':'wagon')
   q.wheelbase=truck?3.35:granMax?2.65:avanza?2.655:2.625;chassis(q)
 })
 const road=track(route),zones=roadworks(road,pickups)
 return {...battleGrid(road,zones,pickups,racers),track:road,zones,traffic,pickups,racers,midnight,t:-3,launch:0,startGas:false,armed:false,
   ability:null,nextAbility:0,abilityDown:false,
   rocket:null,blast:null,nextRocket:0,fireDown:false,directHits:0,evaded:0,
   retaliation:null,incoming:null,counterShot:null,counterBlast:null,
   pulse:null,nextPulse:0,targets:0,hornDown:false,charge:100,burstCharge:0,burst:0,nitroHeld:false,flash:0,shake:0,boost:false,
   drift:false,notice:'',until:0,place:6,over:false,passes:0}
}
export function newRace(route,index,midnight=false){
 return grid(route,[index],midnight)
}

// Each driver's HUD, controls and cooldowns belong to their own view.
// Positions, damage, traffic, roadworks and pickups all belong to one grid.
export function newDuel(route,carIndices,midnight=false){
 if(!Array.isArray(carIndices)||carIndices.length<2||carIndices.length>6)
   throw new RangeError('A multiplayer race needs two to six drivers.')
 const world=grid(route,carIndices,midnight)
 const humanCount=carIndices.length
 for(let i=0;i<humanCount;i++)world.racers[i].seat=i
 // Seat zero also retains canonical grid order for contact resolution.
 // Identify drivers by seat even when everyone picked the same van.
 return carIndices.map((_,seat)=>{
   const p=world.racers[seat],racers=[p,...world.racers.filter(q=>q!==p)]
   return {
     ...world,racers,seat,humanCount,place:1+racers.filter(q=>aheadOf(q,p)).length,
     rivalFlags:racers.map(()=>({})),trafficFlags:world.traffic.map(()=>({}))
   }
 })
}

function controls(r,k,dt){
 if(r.over)return
 const countdown=r.t<0
 r.t+=dt
 // The replay already includes the countdown. Require a fresh throttle
 // press on the last green beat, then keep it held across the line.
 if(countdown){
   const throttle=!!k.gas&&!k.hand&&!k.brake
   if(!throttle)r.armed=false
   else if(!r.startGas)r.armed=r.t>=-LAUNCH_WINDOW
   r.startGas=!!k.gas
   if(r.t<0){r.abilityDown=!!k.ability;return}
   if(r.armed){
     r.launch=LAUNCH_TIME
     r.notice='PERFECT LAUNCH'
     r.until=1.42
   }
   r.armed=false
 }
 const {track:road,racers}=r,p=racers[0],c=cars[p.car]
 if(p.wreckUntil>r.t)k={}
 const turn=Number(!!k.right)-Number(!!k.left),corner=road.curve(p.d), max=c.top/3.6*(1-p.damage*.105)
 const notify=s=>{r.notice=s;r.until=r.t+.85}
 r.shake=Math.max(0,r.shake-dt*2.6);r.flash=Math.max(0,r.flash-dt*3)
 const active=activate(r,k,dt,notify)
 horn(r,k,notify)
 return {r,k,p,c,turn,corner,max,notify,active,touched:false,nearMisses:0}
}
function drivePlayer(frame,dt){
 const {r,k,p,c,turn,corner,max,notify,active}=frame
 const {racers}=r
 r.braking=!!k.brake;p.braking=!!(k.brake||k.hand)
 r.drift=!!k.hand&&p.v>12&&!!turn
 // An earned burst is committed on a fresh press. Holding regular N₂O
 // never automatically spends it, even if the meter fills mid-boost.
 const canBoost=p.v>4&&!k.brake
 r.burst=canBoost&&r.burst>dt+1e-9?r.burst-dt:0
 if(canBoost&&k.nitro&&!r.nitroHeld&&r.burstCharge>=100){
   r.burst=BURST_TIME
   r.burstCharge=0
   notify('NITRO BURST')
 }
 r.nitroHeld=!!k.nitro
 r.boost=r.burst>0||(canBoost&&r.nitroHeld&&r.charge>0)
 if(!r.burst){
   if(r.boost)r.charge=Math.max(0,r.charge-dt*25)
   else if(!k.nitro)r.charge=Math.min(100,r.charge+dt*(r.drift?16:1.1))
 }
 const draft=racers.some(q=>q.d-p.d>4&&q.d-p.d<19&&Math.abs(q.x-p.x)<1.9)
 if(draft&&!r.boost){r.charge=Math.min(100,r.charge+dt*6);if(r.t>r.until)notify('SLIPSTREAM')}
 slipstream(frame,dt)
 const before=p.v
 // Wheel torque falls with speed. An automatic upshift briefly unloads the
 // front springs and cuts drive, while rolling resistance remains continuous.
 gearbox(p,dt,(k.gas||r.boost)&&!k.brake&&!k.hand&&!(p.recover>r.t))
 const torque=r.midnight?highwayTorque(p):p.shift?.16:1
 const drive=c.power*.082*(1-.67*(p.v/max)**2)+2.98*Math.max(0,1-p.v/13)
 const coast=(1.4+.00168*p.v*p.v)*(r.midnight?.68:1)
 const accel=k.brake?-14.8:k.gas||r.boost?drive*torque+(draft?1.6:0):-coast
 r.launch=k.gas&&!k.brake&&!k.hand?Math.max(0,r.launch-dt):0
 const launch=9.5*Math.sin(Math.PI*r.launch/LAUNCH_TIME)
 const ceiling=poweredSpeed(active,r,p,k,max)
 const special=k.brake?0:p.guardUntil>r.t?16:p.slingUntil>r.t?14:0
 const thrust=Math.max(special,r.burst?20.4:r.boost?11.6:0)+launch+power(active,p,k,ceiling>max,r.drift)
 const limit=Math.max(ceiling,max*(r.burst?1.46:special?1.39:r.boost?1.29:1))
 // A horn or EMP cuts a human driver's power for the same recovery
 // window as an AI driver's. Braking and steering remain available.
 const grip=c.grip/85*(1-.135*p.damage)*(active===skill.apex?1.32:1)
 const pedal=accel-(k.hand?7:0),recover=p.recover>r.t
 traction(p,r.track,dt,recover?Math.min(0,pedal+thrust):pedal,grip,recover?0:thrust,Math.max(limit,p.v-11*dt))
 const pull=(p.crush[1]-p.crush[0])*p.v*.016
 const aim=turn*Math.min(10.5,p.v*.64)*grip*(r.drift?1.23:1)
 // Release the rubbing front tyre when the driver centres the wheel.
 // A bent steering arm can still pull on the open road, but cannot pin
 // the car to a guardrail for the rest of a race with no steering input.
 const margin=p.bound-Math.abs(p.x)
 const release=turn?0:-Math.sign(p.x)*clamp((.82-margin)*2.5,0,1.75)
 steer(p,dt,aim+pull+release,corner,(p.v-before)/dt,grip,r.drift,r.midnight)
 suspension(p,dt,(p.v-before)/dt,p.lean)
 frame.lastHit=p.lastHit
 rail(r,p,dt)
 p.d+=p.v*dt
 strikeWorks(r,p,workAhead(r,p))
}
function passTraffic(frame,o,i){
 const {r,p,active}=frame,flags=r.trafficFlags?.[i]??o
 // Ghosting and near-miss credit are independent for each driver, even
 // if both pass the same civilian on opposite sides in the same tick.
 if(active===skill.ghost||flags.phased){
   flags.phased=Math.abs(p.d-o.d)<p.halfLength+o.halfLength+1&&Math.abs(p.x-o.x)<p.halfWidth+o.halfWidth+1
   if(flags.phased){flags.near=false;flags.passed=true;return}
 }
 if(contact(r,p,o)){frame.touched=true;flags.passed=true;return}
 if(flags.passed)return
 const delta=p.d-o.d,clear=p.halfLength+o.halfLength
 if(delta>=clear){
   if(flags.near&&p.v>27&&p.v-o.v>4)frame.nearMisses++
   flags.passed=true
 }else if(delta< -clear)flags.near=false
 else if(p.v>27&&p.v-o.v>4&&Math.abs(p.x-o.x)-p.halfWidth-o.halfWidth<.86)flags.near=true
}
function moveTraffic(r,activePlayers,dt){
 const {track:road,racers}=r
 for(let i=0;i<r.traffic.length;i++){
   const o=r.traffic[i]
   driveTraffic(r,o,dt)
   if(activePlayers.every(({p})=>o.d<p.d-125)){
     o.d+=927
     // Recycle outside the visible range, never into a passing vehicle.
     while(r.traffic.some(b=>b!==o&&Math.abs(b.d-o.d)<18)||racers.some(b=>Math.abs(b.d-o.d)<27))o.d+=30
     o.v=o.cruise;o.x=o.lane;chassis(o);o.near=false;o.passed=false
     for(const {r} of activePlayers)if(r.trafficFlags)r.trafficFlags[i]={}
   }
   if(o.d>=road.length-40)continue
   for(const player of activePlayers)passTraffic(player,o,i)
 }
 // Merging traffic can meet another driver during the manoeuvre,
 // especially at roadworks. Resolve every pair once after they move.
 for(let i=0;i<r.traffic.length;i++){
   const a=r.traffic[i]
   if(a.d>=road.length-40)continue
   for(let j=i+1;j<r.traffic.length;j++){
     const b=r.traffic[j]
     if(b.d<road.length-40&&Math.abs(a.d-b.d)<7)contact(r,a,b)
   }
 }
}
function collect({r,p,active,notify}){
 for(const o of r.pickups)if(!o.taken&&Math.abs(p.d-o.d)<2.3&&(active===skill.magnet||Math.abs(p.x-o.x)<1.65)){
   const amount=active===skill.magnet?48:32
   o.taken=true;r.charge=Math.min(100,r.charge+amount);notify('NITRO  +'+amount)
 }
}
function moveRivals(r,count,dt){
 const {track:road,racers}=r
 // Use the same leading human for every AI, including after one
 // multiplayer seat finishes. No human's drive or position is adjusted.
 let front=racers[0]
 for(let i=1;i<count;i++)if(!racers[i].finish&&racers[i].d>front.d)front=racers[i]
 for(let i=count;i<racers.length;i++){
   const q=racers[i]
   if(q.finish)continue
   driveRival(r,q,i,dt,front)
   for(const o of r.traffic)if(o.d<road.length-40)contact(r,q,o)
   if(q.d>=road.length)q.finish=r.t
 }
}
// For exact ties between humans, everyone uses the same grid order.
function aheadOf(q,p){
 return q.finish||q.d>p.d||q.d===p.d&&q.seat<p.seat
}
function rank({r,p,k,notify,turn,corner,touched,nearMisses,lastHit},dt){
 const {racers}=r
 let place=1,humanPlace=1,cleanPasses=0
 for(let i=1;i<racers.length;i++){
   const q=racers[i],flags=r.rivalFlags?.[i]??q
   if(aheadOf(q,p)){
     place++
     if(q.seat!==undefined)humanPlace++
   }else if(!flags.passed&&p.d-q.d>=p.halfLength+q.halfLength){
     flags.passed=true
     if(p.v>16)cleanPasses++
   }
 }
 if(place<r.place&&r.t>1)r.passes+=r.place-place
 r.place=place
 if(r.humanCount)r.humanPlace=humanPlace
 if(touched||r.scraping||lastHit!==p.lastHit){r.launch=0;r.passCombo=0;r.passUntil=0}
 if(r.burst&&(touched||r.scraping||lastHit!==p.lastHit)){
   r.burst=0
   r.boost=false
   notify('BURST LOST')
 }
 if(!touched&&!r.scraping&&r.t-p.lastHit>.55){
   if(cleanPasses||nearMisses){
     r.charge=Math.min(100,r.charge+cleanPasses*12+nearMisses*15)
     // Count consecutive precision passes. The multiplier describes
     // the run of clean manoeuvres, preserving the existing fuel economy.
     const streak=r.t<r.passUntil?r.passCombo:0
     r.passCombo=streak+nearMisses+cleanPasses
     r.passUntil=r.t+2.4
     const reward=cleanPasses*12+nearMisses*15
     notify((nearMisses?'NEAR MISS':'OVERTAKE')+(r.passCombo>1?' ×'+r.passCombo:'')+'  +'+reward+' N₂O')
   }
   // Lean into a real bend to build the meter. Wiggling on a straight
   // or grinding a barrier cannot farm a burst.
   const slide=r.drift&&p.v>16&&!k.brake&&turn*corner>.002&&turn*p.lean>.15&&Math.abs(p.x)<p.bound-.28
   if(!r.burst&&r.burstCharge<100){
     const earned=nearMisses*50+cleanPasses*25+(slide?dt*60:0)
     r.burstCharge=Math.min(100,r.burstCharge+earned)
     if(r.burstCharge===100)notify('BURST READY')
   }
 }
 if(r.hit?.time===r.t&&r.flash>.1)r.notice=r.hit.force>.77?'HEAVY IMPACT':r.hit.type==='BARRIER'?'BARRIER HIT':r.hit.type==='ROADWORKS'?'ROADWORKS HIT':'CONTACT'
}

function step(players,inputs,dt){
 const frames=players.map((r,i)=>controls(r,inputs[i],dt))
 const active=frames.filter(Boolean)
 if(!active.length)return
 // All drivers establish their defenses before any shots resolve. Keep
 // the original grid order for contact pairs, even after a driver finishes.
 for(const frame of active)armWeapon(frame)
 for(const {r,k,notify} of active)combat(r,k,dt,notify,players)
 for(const frame of active)drivePlayer(frame,dt)
 const world=active[0].r
 moveTraffic(world,active,dt)
 for(const frame of active)collect(frame)
 moveRivals(world,players.length,dt)
 const racers=players[0].racers
 for(let i=0;i<racers.length;i++)for(let j=i+1;j<racers.length;j++){
   const a=racers[i],b=racers[j]
   if(a.finish||b.finish||!contact(players[i]??world,a,b,players[j]??world))continue
   if(frames[i]){
     frames[i].touched=true
     const flags=players[i].rivalFlags?.[players[i].racers.indexOf(b)]??b
     flags.passed=true
   }
   if(frames[j]){
     frames[j].touched=true
     players[j].rivalFlags[players[j].racers.indexOf(a)].passed=true
   }
 }
 // Rank a photo finish by distance before freezing any driver's time.
 for(const frame of active)rank(frame,dt)
 battleStep(frames,active,racers,dt)
 for(const {r,p} of active)if(p.d>=r.track.length){
   r.over=true;p.finish=r.t
   if(r.humanCount)r.won=r.humanPlace===1
 }
}

export function tick(r,k,dt){
 step([r],[k],dt)
}
export function tickDuel(duel,inputs,dt){
 step(duel,inputs,dt)
}
