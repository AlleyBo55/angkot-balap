import {skill} from './abilities.js'
// Positions and velocities are in the road's lateral and longitudinal frame.
// Impulses feed a sprung body separately from the tyres' contact patches.
const limit=(x,m)=>Math.max(-m,Math.min(m,x))
export function chassis(q){
 // Polar moment of a rectangular chassis about its centre of mass.
 // Mass is in tonnes and all distances, including half extents, are metres.
 const invI=3/(q.mass*(q.halfLength**2+q.halfWidth**2))
 // Larger bodies have a longer settling time. Weight transfer increases
 // with centre-of-mass height and decreases with axle spacing.
 const springRate=1/(1+.083*Math.max(0,q.mass-1.15))
 const pitchArm=Math.min(1,3.36*(q.cgHeight??.68)/(q.wheelbase||2.34))
 q.frontStatic??=.55
 q.frontLoad=q.frontStatic
 q.normalLoad=1;q.gradeAccel=0;q.tyreSlip=0
 return Object.assign(q,{invI,springRate,pitchArm,drive:0,changeAfter:0,thinkAfter:0,startTurn:0,releaseBrake:0,signal:0,braking:false,accel:0,scraping:false,bound:7.16-(q.halfWidth||.96),crush:[0,0,0,0],damage:0,pitch:0,roll:0,yaw:0,lift:0,
  steer:0,lean:0,headingRate:0,sideAccel:0,pitchV:0,rollV:0,yawV:0,liftV:0,slide:0,lat:0,lastHit:-1,cruise:q.v})
}
export function suspension(q,dt,accel=0,steer=0){
 q.accel=accel
 // A shallow road undulation reaches the rear axle a wheelbase later.
 // Filter it through the springs instead of translating the entire van.
 const run=Math.min(1,q.v/7)
 const phase=q.d*.73,axle=(q.wheelbase||2.4)*.365
 const front=run*.006*Math.sin(phase+axle),rear=run*.006*Math.sin(phase-axle)
 // Progressive bump stops absorb the last part of the travel. Stronger
 // rebound damping limits oscillation after the tyres strike a barrier.
 const pitchStop=q.pitch-limit(q.pitch,.045),rollStop=q.roll-limit(q.roll,.057)
 // Gravity changes speed on a ramp without acting through the contact
 // patches. Only the tractive component of acceleration pitches the cab.
 q.pitchV+=(-136*q.pitch-15*q.pitchV-540*pitchStop+(accel-q.gradeAccel)*.39*q.pitchArm+(front-rear)*55)*q.springRate*dt
 q.rollV+=(-119*q.roll-13*q.rollV-490*rollStop+limit(q.sideAccel*.245,6)+steer*4)*q.springRate*dt
 q.yawV+=(-53*q.yaw-9*q.yawV)*dt
 q.liftV+=(208*((front+rear)*.5-q.lift)+9.80665*(1-q.normalLoad)-(q.liftV<0?19:14)*q.liftV)*q.springRate*dt
 q.pitch+=q.pitchV*dt;q.roll+=q.rollV*dt;q.yaw+=q.yawV*dt;q.lift+=q.liftV*dt
 q.x=limit(q.x+dt*q.slide,clearance(q))
 q.slide*=Math.exp(-dt*3.6)
}
function hit(r,q,x,end,velocity,type){
 if(velocity<1.65||r.t-q.lastHit<.19)return
 q.lastHit=r.t
 const protectedBody=q.guardUntil>r.t||q.protectedUntil>r.t||q===r.racers[0]&&r.ability?.car===skill.shell
 const force=Math.min(1,velocity/18),energy=protectedBody?0:Math.min(.72,Math.pow(Math.max(0,velocity-2)/24,1.4)*.56)
 // FL, FR, RL, RR. Off-centre contact crushes the near corner first.
 const front=(1+end)*.5,right=(1+x)*.5
 const weights=[front*(1-right),front*right,(1-front)*(1-right),(1-front)*right]
 for(let i=0;i<4;i++)q.crush[i]=Math.min(1,q.crush[i]+energy*weights[i]*2.25)
 q.damage=Math.min(1,q.damage+energy)
 q.pitchV=limit(q.pitchV-force*end*1.68,1.96)
 q.rollV=limit(q.rollV+x*force*1.7,1.96)
 // Body flex is separate from the rigid yaw impulse at the tyres.
 q.yawV+=x*force*(type==='BARRIER'?-1.2:type==='ROADWORKS'?1.85:end*.38)
 q.liftV=limit(q.liftV+force*.77,.98)
 if(q!==r.racers[0])return
 r.hit={time:r.t,x,end,force,type,d:q.d,xRoad:q.x,v:q.v}
 r.shake=force;r.flash=force*.78
 r.notice=velocity>14?'HEAVY IMPACT':type==='BARRIER'?'BARRIER HIT':'CONTACT'
 r.until=r.t+.84
}
// The forward corner reaches a straight rail before the side panel does.
// Keep q.bound as the straight-ahead centre limit used by the HUD and AI.
export function clearance(q){
 return q.bound-Math.abs(Math.sin(q.lean))*q.halfLength+(1-Math.cos(q.lean))*q.halfWidth
}
export function rail(r,p,dt){
 const player=p===r.racers[0]
 p.scraping=false
 if(player)r.scraping=false
 const edge=clearance(p)
 if(Math.abs(p.x)<edge)return
 const side=Math.sign(p.x),speed=(p.lat+p.slide)*side
 p.x=side*edge
 if(speed<=0)return
 const hard=speed>1.65&&p.v>5&&r.t-p.lastHit>.25
 if(hard){
   hit(r,p,side,.48,speed+.082*p.v,'BARRIER')
   p.headingRate=limit(p.headingRate-side*speed*p.halfLength*p.mass*p.invI*.34,4)
   p.slide=-side*speed*.42
   p.v=Math.max(0,p.v-speed*.44)
 }else{
   p.scraping=p.v>9
   if(player)r.scraping=p.scraping
   p.v=Math.max(Math.min(p.v,17),p.v-dt*16)
   p.slide=0
 }
 p.lat=0
}
export function contact(r,a,b,other=r){
 if(a.wreckUntil>r.t||b.wreckUntil>r.t)return false
 const dx=a.x-b.x,dz=a.d-b.d
 // Test each vehicle's two local axes, so the bumper leads a turn and
 // a rear corner can clip a passing van. Axes are in (lateral, road).
 if(Math.abs(dz)>a.halfLength+b.halfLength+1||Math.abs(dx)>5.2)return false
 const ca=Math.cos(a.lean),sa=Math.sin(a.lean),cb=Math.cos(b.lean),sb=Math.sin(b.lean)
 const parallel=Math.abs(ca*cb+sa*sb),cross=Math.abs(ca*sb-sa*cb)
 let depth=Infinity,nx=0,nz=0
 for(let axis=0;axis<4;axis++){
   const u=axis<2?a:b,w=axis<2?b:a
   const c=axis<2?ca:cb,s=axis<2?sa:sb
   const side=!(axis&1),x=side?c:s,z=side?-s:c
   const projection=dx*x+dz*z
   const span=side?u.halfWidth+w.halfWidth*parallel+w.halfLength*cross
                   :u.halfLength+w.halfLength*parallel+w.halfWidth*cross
   const overlap=span-Math.abs(projection)
   if(overlap<=0)return false
   if(overlap<depth){
     const direction=Math.sign(projection)||1
     depth=overlap;nx=x*direction;nz=z*direction
   }
 }
 const type=b.car===undefined?'TRAFFIC':'RIVAL'
 const share=b.mass/(a.mass+b.mass),split=depth+.002
 // Distribute correction by inverse mass. If one chassis is pinned to
 // the rail, the other absorbs the remaining lateral correction.
 const x=nx*split,ea=clearance(a),eb=clearance(b)
 const moveA=Math.max(-ea-a.x,x-eb+b.x,Math.min(ea-a.x,x+eb+b.x,x*share))
 a.x=limit(a.x+moveA,ea);b.x=limit(b.x+moveA-x,eb)
 a.d+=nz*split*share;b.d-=nz*split*(1-share)
 // Resolve impulses at the centre of the overlapping contact patch.
 // In the contact frame n points from B to A, t=(-nz,nx). The tangent
 // offset is the moment arm for a normal impulse, and vice versa.
 const an=Math.abs(ca*nx-sa*nz),at=Math.abs(sa*nx+ca*nz)
 const bn=Math.abs(cb*nx-sb*nz),bt=Math.abs(sb*nx+cb*nz)
 const ra=a.halfWidth*at+a.halfLength*an,rb=b.halfWidth*bt+b.halfLength*bn
 const offset=dz*nx-dx*nz
 const armB=(Math.max(-rb,offset-ra)+Math.min(rb,offset+ra))*.5
 const armA=armB-offset
 const edgeA=a.halfWidth*an+a.halfLength*at-depth*.5
 const edgeB=depth*.5-b.halfWidth*bn-b.halfLength*bt
 const vx=b.lat+b.slide-a.lat-a.slide,vz=b.v-a.v
 const normal=vx*nx+vz*nz+b.headingRate*armB-a.headingRate*armA
 const tangent=vz*nx-vx*nz+b.headingRate*edgeB-a.headingRate*edgeA
 if(normal>0){
   const invMass=1/a.mass+1/b.mass
   const nMass=invMass+armA*armA*a.invI+armB*armB*b.invI
   const tMass=invMass+edgeA*edgeA*a.invI+edgeB*edgeB*b.invI
   // Plastic crush dissipates more energy than a low-speed bumper tap.
   // Friction is bounded by the load at the contact, not by frame rate.
   const restitution=.06+.13/(1+normal*.17)
   const j=(1+restitution)*normal/nMass
   const friction=limit(tangent/tMass,j*.32)
   const lateral=nx*j-nz*friction,forward=nz*j+nx*friction
   a.slide+=lateral/a.mass;b.slide-=lateral/b.mass
   a.v=Math.max(0,a.v+forward/a.mass);b.v=Math.max(0,b.v-forward/b.mass)
   a.headingRate=limit(a.headingRate+(j*armA+friction*edgeA)*a.invI,5)
   b.headingRate=limit(b.headingRate-(j*armB+friction*edgeB)*b.invI,5)
   const flank=Math.abs(nx)>Math.abs(nz)
   const off=flank?-Math.sign(nx):limit(-dx/1.3,1)
   const end=flank?limit(-dz/(a.halfLength+b.halfLength),1):-Math.sign(nz)
   const impact=normal+(flank?Math.min(normal,.19*Math.abs(tangent)):0)
   hit(r,a,off,end,impact*2*share,type)
   // A human opponent has their own shell timer and impact feedback.
   hit(other,b,-off,-end,impact*2*(1-share),type)
   if(type==='RIVAL'&&impact>9){
     const [attacker,victim]=flank?Math.abs(a.lat)>Math.abs(b.lat)?[a,b]:[b,a]:dz<0?[a,b]:[b,a]
     if(victim.lastHit===r.t){victim.hitAt=r.t;victim.hitBy=attacker.gridId}
   }
 }
 return true
}

// A soft cone tumbles away. A filled barrier also loads the suspension and
// dents the corner that made contact. Each object can be dislodged once.
export function strikeWorks(r,p,zone){
 if(!zone||zone.d-p.d>31)return
 for(const part of zone.items){
   if(part.hit||Math.abs(part.d-p.d)>p.halfLength+.254)continue
   const separation=part.x-p.x
   if(Math.abs(separation)>part.width+p.halfWidth)continue
   const speed=Math.max(p.v,Math.abs(p.lat))
   if(speed<.15)continue
   const side=Math.sign(separation)||zone.side
   part.hit={speed,side,t:r.t}
   const offset=limit(separation/(part.width+.74),1)
   if(p.guardUntil>r.t)continue
   const impulse=speed*part.weight*(1-.36*Math.abs(offset))
   p.v=Math.max(0,p.v-impulse*.79)
   p.slide-=side*Math.min(3.6,impulse*.34)
   if(part.name==='Cone'){
     // A soft contact near the centre of the bumper has no roll moment.
     const bump=Math.min(1,impulse)
     p.rollV+=.21*offset*bump
     p.pitchV-=bump*.14
     p.liftV+=bump*.084
     if(p===r.racers[0])r.tap={time:r.t,speed}
   }else hit(r,p,offset,1,impulse,'ROADWORKS')
 }
}
