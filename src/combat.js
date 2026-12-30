import {skill} from './abilities.js'
// All attack state advances on the same 120 Hz clock as a verified run.
// Distances are measured along the course, including on hairpin turns.
export const ROCKET_COOLDOWN=9,ROCKET_RANGE=180,DODGE_WIDTH=1.5,PARRY_TIME=.35
const SPIN_TIME=1.08,WARNING=1.8,WINDUP=.6,COUNTER_FX=1.2
// Absorb clock drift at exact 120 Hz boundaries, e.g. 216 warning ticks.
const reached=(now,deadline)=>now+1e-9>=deadline
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi))
const protectedBody=(q,t)=>q.guardUntil>t||q.wreckUntil>t||q.protectedUntil>t
const trapAhead=r=>r.mineWarning>0||r.t<r.mineGrace

// Zero is the player index and doubles as the no-lock sentinel. Traffic
// lives in a separate array and is never considered, even on a direct line.
export function rocketTarget(r){
 const p=r.racers[0]
 if(p.wreckUntil>r.t||r.incoming?.proactive)return 0
 let best=Infinity,index=0
 for(let i=1;i<r.racers.length;i++){
   const q=r.racers[i],gap=q.d-p.d
   if(q.finish||q.wreckUntil>r.t||gap<=0||gap>ROCKET_RANGE)continue
   const score=gap*gap+(q.x-p.x)**2
   if(score<best){index=i;best=score}
 }
 return index
}

function projectile(p,target,time,gap,x,duration){
 const side=Math.sign(x-p.x)||(target%2?-1:1)
 const start=p.d-.48,offset=p.x+side*.38
 p.pitchV+=.48
 p.rollV-=side*.26
 return {time,target,side,start,offset,d:start,x:offset,y:2.49,
   duration,arc:.83+gap*.009,trail:[]}
}

function launch(r,target){
 const p=r.racers[0],q=r.racers[target],gap=q.d-p.d
 r.rocket=projectile(p,target,r.t,gap,q.x,clamp(.19+gap/82,.25,2.48))
 r.nextRocket=r.t+ROCKET_COOLDOWN
}

// Rise over the roof and descend along the course. Outbound shots follow
// lane changes, while a return shot aims at the original marked lane.
function advance(r,shot,target,x){
 const t=reached(r.t,shot.time+shot.duration)?1:clamp((r.t-shot.time)/shot.duration,0,1)
 const bend=t*t*(3-2*t)
 const tail=Math.max(shot.start+.1,target.d-target.halfLength*.86)
 shot.d=shot.start+(tail-shot.start)*t
 shot.x=shot.offset+(x-shot.offset)*bend
 shot.y=2.49+Math.sin(Math.PI*t)*shot.arc-1.37*bend
 // A fixed-clock wake gives the same path at 30 and 120 fps.
 shot.trail.push([r.t,shot.d,shot.x,shot.y])
 while(shot.trail.length&&shot.trail[0][0]<r.t-.36)shot.trail.shift()
 return t>=1
}

function strike(r,shot,q){
 const side=shot.side,mass=clamp(1.26/q.mass,.76,1.24)
 r.blast={time:r.t,d:shot.d,x:shot.x,y:shot.y,side,target:shot.target,trail:shot.trail}
 r.rocket=null
 r.directHits++
 r.retaliation={time:r.t+3.4,source:shot.target}
 // Apply an impulse to the struck rear corner. The usual suspension,
 // guardrails and car contacts still integrate all position changes.
 q.v*=1-.65*mass
 q.slide=clamp(q.slide+side*8.5*mass,-11,11)
 q.pitchV-=1.82*mass
 q.rollV+=side*2.3*mass
 q.yawV-=side*1.63*mass
 q.liftV+=3.1*mass
 q.spin=0
 q.lastHit=r.t
 q.recover=r.t+1.2
 q.damage=Math.min(1,q.damage+.45)
 for(let i=2;i<=3;i++){
   const near=i===(side>0?2:3)
   q.crush[i]=Math.min(1,q.crush[i]+(near?.68:.26))
 }
}

function counterHit(r,p,side){
 // A short loss of drive and rear-corner kick, never a forced spin.
 const force=clamp(1.26/p.mass,.76,1.24)
 p.v*=1-.15*force
 p.slide=clamp(p.slide+side*3.4*force,-8,8)
 p.pitchV+=1.12*force
 p.rollV-=side*1.27*force
 p.yawV-=side*.87*force
 p.liftV+=1.35*force
 p.damage=Math.min(1,p.damage+.15*force)
 const corner=side>0?2:3
 p.crush[corner]=Math.min(1,p.crush[corner]+.34*force)
 p.lastHit=r.t
 r.shake=Math.max(r.shake,.56)
 r.flash=Math.max(r.flash,.36)
}

// A single firing decision after all human commands preserves priority
// for duels. Evaluate the whole grid, not whichever seat ticks first.
function pursuit(r,players){
 if(r.t<10||Math.round(r.t*120)%30)return
 players??=[r]
 if(players.findLast(view=>!view.over)!==r)return
 let best=Infinity,defender,source
 for(const view of players){
   if(view.over)continue
   if(view.incoming||view.counterBlast||view.rocket||view.blast||view.retaliation)return
   const p=view.racers[0]
   if(view.nextThreat>r.t||view.nextRocket+2>r.t||p.v<16||
      p.d<120||view.track.length-p.d<Math.max(95,p.v*2.5)||
      p.recover>r.t||r.t-p.lastHit<2||protectedBody(p,r.t)||
      view.ability?.car===skill.shell||trapAhead(view))continue
   for(let i=1;i<view.racers.length;i++){
     const q=view.racers[i],gap=p.d-q.d
     if(!q.driver||q.finish||q.recover>r.t||q.wreckUntil>r.t||
       r.t-q.lastHit<1||q.v<14||q.reloadUntil>r.t)continue
     // Leave room to dodge and avoid a lock the attacker will pass
     // before firing. Prefer a clean line behind a nearby opponent.
     if(gap<10+Math.max(0,q.v-p.v)*WINDUP||gap>155)continue
     const score=Math.abs(gap-38)+Math.abs(p.x-q.x)*3-q.driver.side*p.x*.01
     if(score<best){
       best=score;defender=view;source=i
     }
   }
 }
 if(!defender)return
 const q=defender.racers[source]
 defender.incoming={time:r.t,source,duration:WARNING,x:defender.racers[0].x,proactive:true}
 q.reloadUntil=r.t+20
 for(const view of players)view.nextThreat=Math.max(view.nextThreat||0,r.t+(view===defender?13:6))
}

function retaliate(r,dt,notify){
 const p=r.racers[0],fx=r.counterBlast
 if(fx){
   const age=r.t-fx.time
   if(reached(age,COUNTER_FX))r.counterBlast=null
   else if(!fx.blocked&&!fx.miss&&!protectedBody(p,r.t)&&!reached(age,.3))p.v=Math.max(0,p.v-7*dt)
 }
 if(r.retaliation&&reached(r.t,r.retaliation.time)){
   // Check eligibility once. A rival outside the window cannot bank a
   // return shot for later, or interfere with the next player launch.
   const {source}=r.retaliation,q=r.racers[source]
   r.retaliation=null
   if(r.incoming||!q||q.finish||q.recover>r.t||q.wreckUntil>r.t||r.t-q.lastHit<1||
      p.wreckUntil>r.t||trapAhead(r)||q.v<=6||p.v<=8||q.d>=p.d||p.d-q.d>120||
      r.nextRocket<r.t+WARNING+COUNTER_FX||r.rocket||r.blast)return
   r.incoming={time:r.t,source,duration:WARNING,x:p.x}
   r.nextThreat=r.t+10
 }
 const lock=r.incoming
 if(!lock)return
 const q=r.racers[lock.source],launchTime=lock.time+WINDUP
 // Armor lasts for its full window. A horn must be newly fired.
 const blocked=protectedBody(p,r.t)||r.ability?.car===skill.shell||r.pulse?.time>lock.time
 if(!blocked&&!r.counterShot&&reached(r.t,launchTime)){
   if(!q||q.finish||q.d>=p.d||q.wreckUntil>r.t||q.driver&&(q.recover>r.t||r.t-q.lastHit<.6)){
     r.incoming=null;return
   }
   r.counterShot=projectile(q,0,launchTime,p.d-q.d,lock.x,lock.duration-WINDUP)
   r.counterShot.source=lock.source
 }
 const shot=r.counterShot
 if(!blocked&&(!shot||!advance(r,shot,p,lock.x)))return
 const miss=!blocked&&Math.abs(p.x-lock.x)>=DODGE_WIDTH
 const side=Math.sign(p.x-lock.x)||shot?.side||1
 r.counterBlast={
   time:r.t,source:lock.source,target:0,side,blocked,miss,
   d:blocked?Math.min(shot?.d??p.d-8,p.d-6):shot.d,
   x:shot?.x??lock.x,y:shot?.y??1.6,trail:shot?.trail??[]
 }
 r.incoming=r.counterShot=null
 if(!miss&&!blocked){
   counterHit(r,p,side)
   p.hitBy=q.gridId;p.hitAt=r.t
 }else r.evaded++
 if(blocked&&shot&&r.pulse?.time===r.t&&reached(r.t,lock.time+lock.duration-PARRY_TIME)){
   r.burstCharge=100
   notify('PERFECT BLOCK  ·  BURST READY')
 }else notify(blocked?'ROCKET BLOCKED':miss?'ROCKET DODGED':'ROCKET HIT')
}

export function combat(r,input,dt,notify=()=>{},players){
 if(r.t<0||r.over)return
 const press=input.fire&&!r.fireDown
 r.fireDown=!!input.fire
 if(r.blast){
   const {time,target,side}=r.blast
   const age=r.t-time,q=r.racers[target]
   // One full turn, slowing as the tyres bite again. A separate turn
   // angle keeps wheel steering and suspension independent of the spin.
   if(q){
     q.recover=Math.max(q.recover,time+1.2)
     const u=clamp(age/SPIN_TIME,0,1)
     q.spin=u===1?0:-side*2*Math.PI*u*(2-u)
   }
   if(age>=1.85)r.blast=null
 }
 // Shots at another player use the marked lane, warning, horn and armor
 // rules. Advance the projectile once in the defender's frame and mirror
 // its pose in the attacker's HUD, without an automatic return shot.
 const attacker=r.incoming&&players?.[r.racers[r.incoming.source]?.seat]
 if(r.retaliation||r.incoming||r.counterBlast)retaliate(r,dt,notify)
 if(attacker&&!attacker.over){
   const target=attacker.racers.indexOf(r.racers[0])
   attacker.rocket=r.counterShot?{...r.counterShot,target}:null
   if(r.counterBlast?.time===r.t){
     const {blocked,miss}=r.counterBlast
     if(!blocked&&!miss)attacker.directHits++
     attacker.notice=blocked?'ROCKET BLOCKED':miss?'ROCKET DODGED':'DIRECT HIT'
     attacker.until=r.t+.85
   }
 }
 if(press){
   if(r.rocket||r.t<(r.nextRocket||0))notify('ROCKET RELOADING')
   else if(r.incoming?.proactive)notify('DODGE OR USE KLAKSON')
   else{
     const target=rocketTarget(r)
     const defender=target&&players?.[r.racers[target].seat]
     if(defender){
       if(defender.incoming)notify('RIVAL ALREADY TARGETED')
       else{
         const source=defender.racers.indexOf(r.racers[0])
         defender.incoming={time:r.t,source,duration:WARNING,x:r.racers[target].x}
         r.nextRocket=r.t+ROCKET_COOLDOWN
         notify('ROCKET AWAY')
       }
     }else if(target){launch(r,target);notify('ROCKET AWAY')}
     else notify('NO RIVAL AHEAD')
   }
 }
 pursuit(r,players)
 const shot=r.rocket
 if(!shot)return
 const q=r.racers[shot.target]
 if(!q||q.finish){
   r.rocket=null;notify('LOCK LOST')
   return
 }
 if(q.seat!==undefined)return
 if(advance(r,shot,q,q.x-shot.side*q.halfWidth*.5)){
   if(protectedBody(q,r.t)){
     r.rocket=null;notify('ROCKET BLOCKED')
     return
   }
   strike(r,shot,q)
   notify('DIRECT HIT')
 }
}
