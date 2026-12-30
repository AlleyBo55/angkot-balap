import {clearance} from './contact.js'
// Road frame: +d along the road, +x to the driver's right. Wheel lock
// (steer) is relative to the body, heading (lean) relative to the road.
// V is the longitudinal component. Integrate the transverse component
// separately so releasing a key never immediately removes momentum.
const clip=(x,m)=>Math.max(-m,Math.min(m,x))
// A lift while turning puts weight over the front wheels. A short brake
// input does the same job on auto throttle. The rear must settle after
// power returns, but unwinding the wheel or countersteering arrests yaw.
function transfer(q,dt,aim,bend,accel,drift){
 const corner=Math.min(1,Math.abs(bend)*500)*Math.min(1,Math.abs(aim)/3)
 const entry=aim*bend>0&&q.v>14&&!drift
 const target=entry&&!q.onThrottle&&accel<-.5?corner*(accel< -6?1:.76):0
 const rate=target>q.rotationLoad?17:entry?5:14
 q.rotationLoad+=(target-q.rotationLoad)*(1-Math.exp(-dt*rate))
 return entry?q.rotationLoad:0
}
export function steer(q,dt,aim,bend,accel,grip,drift=false,highway=false){
 const v=q.v,L=q.wheelbase
 const load=clip((accel-q.gradeAccel)/20,1)
 const speed=Math.max(2.6,v),run=Math.min(1,v/3)
 // The steering rack has finite travel and sweep time. Turn-in assistance
 // follows the route tangent, leaving the driver to correct understeer.
 // A guardrail straightens a rubbing vehicle. Keep a small amount of
 // steering load against the rail but allow immediate opposite lock.
 const outer=aim*q.x>0?Math.max(0,Math.min(1,1.25*(clearance(q)-Math.abs(q.x)))):1
 aim*=.09+.91*outer
 const rotation=highway?transfer(q,dt,aim,bend,accel,drift):0
 // At expressway speeds shorten the rack travel and wind off lock as
 // lateral momentum catches up. A tap trims the line, a hold changes lane.
 const pace=highway?Math.min(1,Math.max(0,(v-12)/30)):0
 const target=aim*(1-pace*.13)-q.lat*pace*.16
 const desired=Math.atan2(target,speed)+(drift?.154:rotation*.13)*outer*Math.sign(aim)
 const assist=clip(bend,19/(speed*speed))
 const gain=10.8/(1+.013*v)*(1+.27*pace)
 const lock=clip(Math.atan(L*(assist+gain*(desired-q.lean)/speed)),.55)
 q.steer+=clip((lock-q.steer)*(1-Math.exp(-dt*24)),dt*(7.6/(1+.029*v)))
 // The shorter Carry chassis turns in more quickly than a Kijang. At
 // speed, cap yaw velocity by tyre adhesion rather than by steering lock.
 const lateralLimit=grip*(33-.235*Math.min(48,v))*q.normalLoad*(1-.11*Math.abs(load)+.17*rotation)
 const yaw=clip(v*(Math.tan(q.steer)/L-assist),lateralLimit/speed)
 // Restore the line progressively after an impulse. Heavy, long bodies
 // keep more angular momentum than small, short-wheelbase vans.
 const damping=51/(L*(1+v*.007))*(1+.38*pace)
 q.headingRate+=clip((yaw-q.headingRate)*(1-Math.exp(-dt*damping)),dt*(9+1.1*lateralLimit))
 q.lean=clip(q.lean+dt*q.headingRate,.82)
 if(v<2.6)q.lean*=Math.exp(-dt*8*(1-v/2.6))
 // Contact-patch velocity includes rotation around the centre of mass.
 // Front weight unloads under power and rear grip falls under handbrake.
 // Use the chassis' static balance for the two fixed moment arms. Blend
 // load-sensitive tyre stiffness with steering assist at arcade speeds.
 const omega=q.headingRate+v*assist,balance=q.frontStatic
 const front=balance+.25*(q.frontLoad-balance)+.055*rotation
 const sf=q.lean+q.steer-Math.atan2(q.lat+(1-balance)*L*omega,speed)
 const sr=q.lean-Math.atan2(q.lat-balance*L*omega,speed)
 const rearGrip=drift?.48:1-.31*rotation
 const fyFront=clip(sf*289,lateralLimit)*front
 const fyRear=clip(sr*268,lateralLimit*rearGrip)*(1-front)
 const fy=fyFront+fyRear
 // Signed tyre forces times their distances from the centre of mass
 // add yaw moment to the steering servo. Rear grip loss enables rotation.
 const moment=L*(fyFront*(1-balance)-fyRear*balance)*q.mass
 q.headingRate+=moment*q.invI*dt*run*(drift?.6:.29+.16*rotation)
 const outward=clip(bend*v*v,23)
 // Let the van run wider as the road consumes the available grip.
 // Loading the nose earns back line without the handbrake's scrub.
 const demand=highway?Math.min(1,Math.abs(outward)/lateralLimit):0
 const side=fy*run-outward*(drift?.31:.62+.19*demand*demand-.29*rotation)
 const old=q.lat
 q.lat=clip((q.lat+side*dt)*Math.exp(-dt*(1-run)*19),Math.min(17,v*.8))
 q.x+=(old+q.lat)*.5*dt
 // Cornering scrub costs speed, especially under sustained slip.
 const scrub=Math.abs(sf)*front+Math.abs(sr)*(1-front)
 // Turning redirects kinetic energy. Sliding wheels or locked brakes
 // recover less of the lateral energy as the driver straightens out.
 const redirected=old*old-q.lat*q.lat
 const recovery=run*(drift ? .34 : accel < -6 ? .5+.28*rotation : .93)
 const remaining=v*v+Math.min(redirected,redirected*recovery)
 q.v=Math.max(0,Math.sqrt(Math.max(0,remaining))-dt*Math.min(5,scrub*v*.45*(1-.42*rotation)))
 q.sideAccel=(q.lat-old)/dt+outward
}
