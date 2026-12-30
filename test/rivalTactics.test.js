import test from 'node:test'
import assert from 'node:assert/strict'
import {course} from '../server/verify.js'
import {newRace,newDuel,tick,tickDuel} from '../src/sim.js'
import {combat,DODGE_WIDTH} from '../src/combat.js'

const route=course('kalimalang'),dt=1/120
function chase(){
 const r=newRace(route,0),[p,q]=r.racers
 r.t=12
 r.track.curve=()=>0
 r.traffic=[];r.zones=[];r.pickups=[]
 for(const other of r.racers.slice(2))other.finish=1
 Object.assign(p,{x:0,d:400,v:36})
 Object.assign(q,{x:-3.8,lane:-3.8,d:362,v:35})
 return r
}
function advance(r,ticks){
 for(let i=0;i<ticks;i++){
   r.t+=dt
   combat(r,{},dt)
 }
}

test('a pursuing rival independently marks one fixed lane and allows 216 ticks of counterplay',()=>{
 for(const defense of ['none','dodge','guard','pulse']){
   const r=chase(),[p]=r.racers
   combat(r,{},dt)
   assert.equal(r.incoming.source,1)
   assert.equal(r.incoming.proactive,true)
   advance(r,90)
   assert.ok(r.counterShot)
   if(defense==='dodge')p.x=DODGE_WIDTH
   if(defense==='guard')p.guardUntil=r.t+3
   if(defense==='pulse')r.pulse={time:r.t}
   advance(r,125)
   if(defense==='none'||defense==='dodge')assert.equal(r.incoming.x,0)
   advance(r,1)
   assert.ok(!r.incoming&&!r.counterShot)
   assert.equal(r.counterBlast.miss,defense==='dodge')
   assert.equal(r.counterBlast.blocked,['guard','pulse'].includes(defense))
   assert.equal(p.damage>0,defense==='none')
   assert.equal(r.nextRocket,0)
   advance(r,1200)
   assert.ok(!r.incoming&&!r.counterBlast)
 }
})

test('pursuers give space at launch, mine warnings, the finish and after an impact',()=>{
 for(const exclude of [
   r=>{r.t=8},r=>{r.mineWarning=42},r=>{r.mineGrace=13},
   (r,p)=>{p.guardUntil=13},(r,p)=>{p.lastHit=11},
   (r,p,q)=>{q.recover=13},(r,p,q)=>{q.wreckUntil=13},
   (r,p,q)=>{q.lastHit=11.5},(r,p,q)=>{q.d=p.d-6},
   (r,p,q)=>{p.d=route.length-48;q.d=p.d-30}
 ]){
   const r=chase()
   exclude(r,...r.racers)
   combat(r,{},dt)
   assert.equal(r.incoming,null)
 }
 const r=chase()
 combat(r,{},dt)
 r.racers[1].recover=r.t+2
 advance(r,73)
 assert.ok(!r.incoming&&!r.counterShot)
})

test('guard, wreck and recovery protection can intercept a rocket already in flight',()=>{
 for(const timer of ['guardUntil','wreckUntil','protectedUntil']){
   const r=chase(),[,q]=r.racers
   q.d=435
   combat(r,{fire:true},dt)
   assert.ok(r.rocket)
   q[timer]=r.t+2
   advance(r,120)
   assert.ok(!r.rocket&&!r.blast&&!r.retaliation)
   assert.equal(q.damage,0)
   assert.equal(r.directHits,0)
 }
})

test('the best firing line chooses the same physical target in either seat order',()=>{
 for(const target of [0,1]){
   const views=newDuel(route,[0,0])
   const grid=views[0].racers
   for(const view of views){
     view.t=12-dt
     Object.assign(view.racers[0],{v:35,d:400,x:view.seat===target?-3.8:3.8})
   }
   Object.assign(grid[2],{v:32,d:362,x:-3.8,lane:-3.8})
   for(const q of grid.slice(3))q.finish=1
   tickDuel(views,[{},{}],dt)
   const chosen=views[target]
   assert.equal(chosen.racers[chosen.incoming.source],grid[2])
   assert.equal(views[1-target].incoming,null)
 }
})

test('rivals accelerate through a timed pass and signal an early defense without snapping lanes',()=>{
 const r=chase(),[p,q]=r.racers
 tick(r,{gas:true},dt)
 assert.ok(q.attackUntil>r.t&&q.v>35&&q.v<35.1)
 const cooldown=q.nextAttack
 for(let i=0;i<200;i++)tick(r,{gas:true},dt)
 assert.ok(q.attackUntil<r.t&&r.t<cooldown)
 assert.equal(q.nextAttack,cooldown)
 Object.assign(p,{x:3.8,d:450,v:42})
 Object.assign(q,{x:0,lane:0,d:475,v:38,thinkAfter:0})
 tick(r,{gas:true},dt)
 assert.equal(q.lane,3.8)
 assert.equal(q.signal,1)
 assert.ok(q.defendAfter>r.t&&Math.abs(q.x)<.01)
})

test('a rival beyond rocket range can close the gap through acceleration and spend NOS',()=>{
 const r=chase(),[p,q]=r.racers
 r.crates=[];r.drums=[]
 Object.assign(p,{d:600,v:46})
 Object.assign(q,{d:370,v:46})
 for(let i=0;i<240;i++){
   const speed=q.v,station=q.d
   tick(r,{gas:true},dt)
   assert.ok(q.v<=speed+dt*24)
   assert.ok(Math.abs(q.d-station-q.v*dt)<1e-8)
 }
 assert.ok(q.attackUntil>r.t)
 assert.ok(p.d-q.d<210&&q.v>p.v)
 assert.equal(r.incoming,null)
})

test('a fast launch prompts the front row to answer, but recovery and cooldowns still apply',()=>{
 const r=newRace(route,4)
 for(let i=0;i<545;i++)tick(r,{gas:true,nitro:true},dt)
 const q=r.racers[5]
 assert.ok(q.attackUntil>r.t&&q.nextAttack>q.attackUntil)
 const reload=q.nextAttack
 q.recover=r.t+1
 tick(r,{gas:true},dt)
 assert.ok(q.attackUntil<=r.t&&q.nextAttack===reload)
})

test('a distant pursuer ignores finished drivers and gets no extra pace when already leading',()=>{
 const r=chase(),[p,q]=r.racers
 p.d=90;p.v=25
 q.d=500;q.v=40
 for(const other of r.racers.slice(2))other.d=900
 for(let i=0;i<480;i++)tick(r,{gas:true},dt)
 assert.ok(q.attackUntil<r.t&&q.v<51)
})
