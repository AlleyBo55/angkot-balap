import {fuelDepots,ignite,detonate} from './demolition.js'
import {skill} from './abilities.js'

export const WRECK_TIME=1.65
export const weapons={
 vortex:{name:'Vortex',action:'Fire',color:'#42edff'},
 mines:{name:'Mines',action:'Drop',color:'#ff507a'},
 ram:{name:'Ram',action:'Charge',color:'#ffcc32'}
}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const lanes=[2.3,-3.8,0,3.8,0,-3.8]
const kinds=['vortex','ram','mines']
export function battleGrid(road,zones,pickups,racers){
 const crates=[]
 for(let i=0,d=72;d<road.length-55;i++,d+=185){
   if(pickups.some(p=>Math.abs(p.d-d)<22))d+=44
   let x=lanes[i%lanes.length]
   if(zones.some(z=>z.side*x>1&&Math.abs(z.d-d)<52))x=-x
   crates.push({d,x,taken:false,kind:kinds[i%3]})
 }
 racers.forEach((q,gridId)=>Object.assign(q,{
   gridId,guardUntil:-5,attackUntil:-5,slingUntil:-5,wreckUntil:-5,protectedUntil:-5,
   hitBy:-1,hitAt:-5,ramHits:0
 }))
 return {crates,drums:fuelDepots(road,zones),vortices:[],mines:[],battleHits:[],wrecks:[],item:null,crateEvent:null,weaponEvent:null,
   draftCharge:0,draftTarget:-1,draftUntil:0,nextDraft:0,mineWarning:0,mineGrace:0,nextMine:9,
   takedowns:0,weaponHits:0,slings:0,chain:0,chainUntil:0}
}

// Stay in one wake to build pressure, then deliberately steer out to pass.
// Losing the wake alone (e.g. the lead driver swerves) never triggers boost.
export function slipstream({r,p,k,turn,notify},dt){
 if(k.brake||k.hand||p.recover>r.t||p.v<13||p.lastHit>r.t-.38||!k.gas){
   r.draftCharge=0;p.slingUntil=-5
   return
 }
 if(r.t<r.nextDraft)return
 if(r.draftCharge===1){
   if(r.t>r.draftUntil)r.draftCharge=0
   // The steering rack returns to centre before the tyres stop moving
   // sideways. Include the next quarter second of carry in the lane change.
   else if(turn*(p.x-r.draftX)>.32&&turn*(p.x-r.draftX+.25*p.lat)>1.2){
     r.slings++
     r.nextDraft=r.t+3.5
     p.slingUntil=r.t+1.55
     r.draftCharge=0
     notify('SLINGSHOT')
   }
   return
 }
 let target,gap=26
 for(const q of r.racers){
   const lead=q.d-p.d
   if(q.finish||q.wreckUntil>r.t||lead<4.2||lead>gap||Math.abs(q.x-p.x)>1.68)continue
   target=q;gap=lead
 }
 if(!target){r.draftCharge=Math.max(0,r.draftCharge-2*dt);return}
 if(target.gridId!==r.draftTarget)r.draftCharge=0
 r.draftTarget=target.gridId
 r.draftCharge=Math.min(1,r.draftCharge+dt*1.12)
 if(r.draftCharge===1){
   r.draftUntil=r.t+1.9
   r.draftX=p.x
 }
}

export function armWeapon({r,p,k,notify}){
 if(!r.item||!k.fire||r.fireDown||p.wreckUntil>r.t)return
 const kind=r.item,time=r.t,owner=p.gridId
 r.fireDown=true
 r.weaponEvent={time,kind}
 r.item=null
 if(kind==='vortex'){
   r.vortices.push({time,owner,d:p.d+2.2,x:p.x,speed:Math.max(86,p.v+57),hits:0})
 }else if(kind==='mines'){
   // Stagger the charges along the previous line. Leave an escape lane.
   const side=p.x>0?-1:1
   for(let i=0;i<3;i++)r.mines.push({time,owner,d:p.d-3-3*i,x:p.x+side*[0,2.75,1.35][i]})
 }else{
   p.guardUntil=time+3.35
   p.ramHits=0
 }
 notify(kind==='mines'?'MINES DEPLOYED':kind==='ram'?'RAM ARMED':'VORTEX')
}
function collect({r,p,notify}){
 if(r.item||p.wreckUntil>r.t)return
 for(const c of r.crates){
   if(c.taken||Math.abs(p.d-c.d)>2.35||Math.abs(p.x-c.x)>1.76)continue
   c.taken=true
   r.item=c.kind
   r.crateEvent={time:r.t,kind:c.kind}
   notify(weapons[c.kind].name.toUpperCase()+' READY')
   return
 }
}
function scatter(r,d,x,radius){
 for(const z of r.zones){
   if(Math.abs(z.d-d)>radius+40)continue
   for(const part of z.items){
     if(part.hit||Math.hypot(part.d-d,part.x-x)>radius)continue
     part.hit={speed:39,side:Math.sign(part.x-x)||z.side,t:r.t}
   }
 }
}
function burst(r,d,x,kind,owner){
 ignite(r,d,x,owner,7)
 r.battleHits.push({time:r.t,d,x,kind})
 scatter(r,d,x,kind==='mines'?7:10)
}
function strike(r,frames,q,owner,kind,x){
 const victim=frames[q.gridId],source=frames[owner]
 const ram=kind==='ram',mine=kind==='mines'
 const side=Math.sign(q.x-x)||(q.gridId%2?-1:1)
 if(q.wreckUntil>r.t||q.protectedUntil>r.t||q.guardUntil>r.t||victim?.active===skill.shell)return
 if(mine&&victim?.r.mineGrace>r.t)return
 const damage=ram?.72:kind==='drum'?.28:mine?.42:.54
 q.v*=ram?.55:mine?.63:.68
 q.recover=Math.max(q.recover||0,r.t+(ram?.85:.64))
 q.slide=clamp(q.slide+side*(ram?15:8),-15,15)
 q.rollV+=side*2.6;q.pitchV+=mine?2.4:-1.4;q.yawV-=side*3.1;q.liftV+=mine?4.3:3.5
 q.lastHit=q.hitAt=r.t;q.hitBy=owner
 q.damage=Math.min(1,q.damage+damage)
 const corner=(mine?0:2)+(side>0?0:1)
 q.crush[corner]=Math.min(1,q.crush[corner]+damage*1.3)
 if(victim){
   victim.r.shake=.9;victim.r.flash=.6
   victim.r.mineGrace=r.t+1.6
   victim.notify(kind==='drum'?'FUEL BLAST':mine?'MINE HIT':ram?'RAMMED':'CAUGHT IN VORTEX')
 }
 if(source&&source!==victim){
   const view=source.r
   view.weaponHits++
   view.chain=r.t<view.chainUntil?view.chain+1:1
   view.chainUntil=r.t+1.4
   view.burstCharge=Math.min(100,view.burstCharge+18)
   const label=kind==='drum'?'FUEL BLAST':weapons[kind].name.toUpperCase()
   source.notify(label+(view.chain>1?'  ×'+view.chain:' HIT')+'  +18%')
   if(ram)source.r.shake=.48
 }
}
function vortex(r,frames,racers,w,dt){
 let target,nearest=48
 for(const q of racers){
   if(q.finish||q.gridId===w.owner||w.hits&(1<<q.gridId)||q.wreckUntil>r.t)continue
   if(q.d>=w.d&&q.d-w.d<nearest){target=q;nearest=q.d-w.d}
 }
 if(target)w.x+=clamp(target.x-w.x,-dt*11,dt*11)
 w.d+=w.speed*dt
 scatter(r,w.d,w.x,5)
 ignite(r,w.d,w.x,w.owner,4.6)
 for(const q of racers){
   if(q.finish||q.gridId===w.owner||w.hits&(1<<q.gridId))continue
   if(Math.abs(q.d-w.d)>3||Math.abs(q.x-w.x)>3.35)continue
   w.hits|=1<<q.gridId
   burst(r,q.d,q.x,'vortex',w.owner)
   strike(r,frames,q,w.owner,'vortex',w.x)
 }
}
function ram(r,frames,racers,p){
 scatter(r,p.d+2,p.x,3.4)
 ignite(r,p.d+2,p.x,p.gridId,4.25)
 for(const q of racers){
   if(q===p||q.finish||q.wreckUntil>r.t||p.ramHits&(1<<q.gridId))continue
   if(Math.abs(q.x-p.x)>2.32||q.d<p.d-.65||q.d-p.d>q.halfLength+p.halfLength+1.65)continue
   p.ramHits|=1<<q.gridId
   burst(r,q.d,q.x,'ram',p.gridId)
   strike(r,frames,q,p.gridId,'ram',p.x)
 }
}
// Rivals plant a single charge on a visible racing line. Never trap a driver
// at point blank range or stack a mine warning with an incoming rocket.
function trap({r,p}){
 if(p.v>=16&&r.t>=r.nextMine&&!r.incoming&&!r.counterBlast&&p.protectedUntil<=r.t&&r.t>=r.mineGrace){
   const q=r.racers.find(q=>q.driver&&!q.finish&&q.v>14&&!(q.recover>r.t)&&
     q.d-p.d>Math.max(36,p.v*1.25)&&q.d-p.d<72&&Math.abs(q.x-p.x)<1.65)
   if(!q||q.d>r.track.length-55||r.racers.some(b=>b!==q&&!b.finish&&Math.abs(b.d-q.d+3)<30&&Math.abs(b.x-q.x)<2.5))return
   if(r.mines.some(m=>Math.abs(m.d-q.d)<75))return
   r.mines.push({time:r.t,d:q.d-3,x:q.x,owner:q.gridId})
   r.nextMine=r.t+12
 }
}
function mines(r,frames,racers,active){
 for(const frame of active){frame.r.mineWarning=0;trap(frame)}
 for(let i=r.mines.length-1;i>=0;i--){
   const m=r.mines[i],age=r.t-m.time
   if(age>8){r.mines.splice(i,1);continue}
   const clear=active.some(({r,p})=>p.gridId!==m.owner&&r.pulse?.time===r.t&&Math.hypot(p.d-m.d,p.x-m.x)<20)
   const blown=r.vortices.some(w=>Math.hypot(m.d-w.d,m.x-w.x)<4)
   if(clear||blown){burst(r,m.d,m.x,'mines',m.owner);r.mines.splice(i,1);continue}
   for(const q of racers){
     if(q.finish||q.gridId===m.owner||q.wreckUntil>r.t)continue
     const gap=m.d-q.d,dx=Math.abs(m.x-q.x),view=frames[q.gridId]?.r
     if(view&&gap>0&&gap<72&&dx<1.85&&gap<(view.mineWarning||Infinity)){
       view.mineWarning=gap
     }
     if(age<.12||Math.abs(gap)>q.halfLength+.36||dx>q.halfWidth+.54)continue
     burst(r,m.d,m.x,'mines',m.owner)
     strike(r,frames,q,m.owner,'mines',m.x)
     r.mines.splice(i,1)
     break
   }
 }
}
function wreck(r,frames,q){
 const victim=frames[q.gridId],source=frames[q.hitBy]
 q.wreckUntil=r.t+WRECK_TIME
 q.protectedUntil=q.wreckUntil+1.25
 q.recover=q.wreckUntil
 q.v*=.39;q.drive=0;q.slide*=.45
 q.guardUntil=q.slingUntil=q.attackUntil=-5
 q.crush.fill(1)
 r.wrecks.push({time:r.t,d:q.d,x:q.x,target:q.gridId,kind:'wreck'})
 scatter(r,q.d,q.x,14)
 ignite(r,q.d,q.x,q.hitBy,8)
 if(victim){
   const view=victim.r
   view.shake=1;view.flash=.8;view.boost=false;view.burst=0
   view.ability=null;view.draftCharge=0
   victim.notify('WRECKED')
 }
 if(source&&source!==victim&&r.t-q.hitAt<2.6){
   source.r.takedowns++
   source.r.charge=Math.min(100,source.r.charge+35)
   source.r.burstCharge=100
   source.notify('TAKEDOWN  ·  BURST READY')
   source.r.until=r.t+1.45
 }
}
export function battleStep(frames,active,racers,dt){
 const r=active[0].r
 for(const {r,p} of active){
   if(r.blast?.time===r.t){
     const q=r.racers[r.blast.target]
     if(q&&!r.blast.blocked){q.hitAt=r.t;q.hitBy=p.gridId}
     scatter(r,r.blast.d,r.blast.x,12)
     ignite(r,r.blast.d,r.blast.x,p.gridId,8)
   }
   if(r.counterBlast?.time===r.t){
     const b=r.counterBlast,attacker=r.racers[b.source]?.gridId
     if(!b.miss&&!b.blocked){p.hitBy=attacker;p.hitAt=r.t}
     scatter(r,b.d,b.x,9)
     ignite(r,b.d,b.x,attacker,6)
   }
   if(p.guardUntil>r.t)ram(r,frames,racers,p)
 }
 for(let i=r.vortices.length-1;i>=0;i--){
   const w=r.vortices[i]
   if(r.t-w.time>2.85||w.d>r.track.length)r.vortices.splice(i,1)
   else vortex(r,frames,racers,w,dt)
 }
 mines(r,frames,racers,active)
 detonate(r,racers,(q,owner,x)=>strike(r,frames,q,owner,'drum',x))
 for(const q of racers){
   if(q.finish)continue
   if(q.wreckUntil>r.t){q.recover=q.wreckUntil;continue}
   if(q.wreckUntil>0){
     q.damage=0;q.crush.fill(0);q.wreckUntil=-5
     q.slide=q.yawV=q.rollV=0
     const view=frames[q.gridId]
     if(view){view.r.charge=Math.max(50,view.r.charge);view.notify('BACK IN ACTION')}
   }else if(q.damage>=1&&q.protectedUntil<=r.t)wreck(r,frames,q)
 }
 for(const frame of active)collect(frame)
 while(r.battleHits.length&&r.t-r.battleHits[0].time>.65)r.battleHits.shift()
 while(r.wrecks.length&&r.t-r.wrecks[0].time>2.25)r.wrecks.shift()
}
