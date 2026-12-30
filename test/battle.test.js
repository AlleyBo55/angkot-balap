import test from 'node:test'
import assert from 'node:assert/strict'
import {battleGrid,WRECK_TIME} from '../src/battle.js'
import {newRace,tick,newDuel,tickDuel} from '../src/sim.js'
import {STEP} from '../src/motion.js'
import {scale} from '../src/routes.js'
import {course} from '../server/verify.js'
import {skill} from '../src/abilities.js'
import {applyFrame,raceFrame} from '../src/raceFrame.js'

const length=1600
const straight={name:'Custom route',key:'test-straight',points:[[0,0],[length/scale,0]],length}
const gas={gas:true}

// Leave the actual grid, contact bodies, crate locations and clock intact.
// Move uninvolved rivals down the road and remove civilian traffic.
function isolate(views){
 const world=views[0]
 for(const r of views)r.t=1
 world.traffic.length=0
 for(const q of world.racers.slice(views.length))q.d=800+100*q.gridId
 return views
}
const solo=(car=0)=>isolate([newRace(straight,car)])[0]
const pair=(cars=[0,0])=>isolate(newDuel(straight,cars))
function step(r,input={},n=1){
 for(let i=0;i<n;i++)tick(r,input,STEP)
}
function duel(views,inputs,n=1){
 for(let i=0;i<n;i++)tickDuel(views,inputs,STEP)
}
function place(q,d,x=0,v=0){
 Object.assign(q,{d,x,v,lane:x})
}

test('deterministic supplies alternate weapons and avoid nitro and closed lanes',()=>{
 const r=newRace(straight,0)
 const racers=r.racers.map(()=>({}))
 const grid=battleGrid(r.track,r.zones,r.pickups,racers)
 assert.deepEqual(grid.crates,r.crates)
 assert.deepEqual(grid.drums,r.drums)
 assert.deepEqual(racers.map(q=>q.gridId),[0,1,2,3,4,5])
 assert.deepEqual(grid.crates.slice(0,3).map(c=>c.kind),['vortex','ram','mines'])
 for(const c of grid.crates){
   assert.ok(!c.taken&&c.d>0&&c.d<length)
   assert.ok(r.pickups.every(p=>Math.abs(c.d-p.d)>=22))
   assert.ok(r.zones.every(z=>z.side*c.x<=1||Math.abs(z.d-c.d)>=52))
 }
 for(const drum of grid.drums)assert.ok(!drum.spent&&Math.abs(drum.x)>5)
})

test('a fresh fire press uses a collected item even during rocket cooldown',()=>{
 const r=solo(),[p,q]=r.racers,[first,next]=r.crates
 place(p,first.d,first.x)
 place(q,p.d+75)
 step(r,{fire:true})
 assert.ok(r.rocket&&first.taken)
 assert.equal(r.item,'vortex')
 assert.deepEqual(r.crateEvent,{time:r.t,kind:first.kind})
 step(r,{fire:true},3)
 assert.equal(r.vortices.length,0)
 const cooldown=r.nextRocket
 step(r)
 step(r,{fire:true},2)
 assert.equal(r.nextRocket,cooldown)
 assert.equal(r.item,null)
 assert.equal(r.vortices.length,1)
 assert.equal(r.weaponEvent.kind,'vortex')
 step(r)
 assert.equal(r.item,null,'an already looted box cannot refill the slot')
 place(p,next.d,next.x)
 step(r)
 assert.equal(r.item,'ram')
 const third=r.crates[2]
 place(p,third.d,third.x)
 step(r)
 assert.equal(third.taken,false)
 assert.equal(r.item,'ram')
 const nitro=r.pickups[0]
 place(p,nitro.d,nitro.x)
 r.charge=0
 step(r)
 assert.ok(nitro.taken&&r.charge>=32)
 assert.equal(r.item,'ram')
})

test('a vortex travels through the pack, striking each rival only once',()=>{
 const r=solo(),[p,q,s]=r.racers
 place(p,0);place(q,16,2);place(s,34,-1)
 r.item='vortex'
 step(r,{fire:true},68)
 assert.equal(r.rocket,null)
 assert.equal(r.directHits,0)
 assert.equal(r.weaponHits,2)
 assert.equal(r.burstCharge,36)
 assert.equal(p.damage,0)
 assert.ok(q.damage>0&&q.damage===s.damage)
 assert.equal(r.battleHits.filter(h=>h.kind==='vortex').length,2)
 assert.ok(r.vortices[0].d>s.d)
 step(r,{},350)
 assert.equal(r.vortices.length,0)
 assert.equal(r.battleHits.length,0)
})

test('mines deploy behind their owner, warn the pursuing driver and grant hit grace',()=>{
 const views=pair(),[owner,chaser]=views,[p,q]=owner.racers
 place(p,48,0,29);place(q,25,0,25)
 owner.item='mines'
 duel(views,[{fire:true},{}])
 assert.equal(owner.mines.length,3)
 assert.ok(owner.mines.every(m=>m.d<p.d&&m.owner===p.gridId))
 assert.equal(owner.mineWarning,0)
 assert.ok(chaser.mineWarning>0)
 duel(views,[{},{}],100)
 assert.equal(owner.weaponHits,1)
 assert.ok(q.damage>0&&chaser.mineGrace>chaser.t)
 assert.equal(p.damage,0)
 const damage=q.damage
 owner.mines.push({time:owner.t-.5,d:q.d,x:q.x,owner:p.gridId})
 duel(views,[{},{}])
 assert.equal(owner.weaponHits,1)
 assert.equal(q.damage,damage)
})

test('horn and vortex clear approaching mines while Iron Shell absorbs a detonation',()=>{
 for(const defense of ['horn','vortex','shell','none']){
   const r=solo(skill.shell),p=r.racers[0]
   place(p,0,0,28)
   r.mines.push({time:0,owner:1,d:10,x:0})
   if(defense==='vortex')r.item='vortex'
   step(r,{pulse:defense==='horn',fire:defense==='vortex',ability:defense==='shell'})
   const clears=defense==='horn'||defense==='vortex'
   step(r,{},7)
   assert.equal(r.mines.length,clears?0:1)
   step(r,{},39)
   assert.equal(r.mines.length,0)
   assert.equal(p.damage>0,defense==='none')
   assert.ok(r.battleHits.some(e=>e.kind==='mines'))
 }
})

test('ram applies once per target and a simultaneous shell activation blocks it from either seat',()=>{
 for(const seat of [0,1])for(const shield of [false,true]){
   const views=pair([skill.shell,skill.shell])
   const source=views[seat],target=views[1-seat]
   const [p,q]=source.racers
   place(p,0,0,20);place(q,5,0,20)
   source.item='ram'
   duel(views,views.map(r=>r===source?{fire:true}:{ability:shield}),5)
   assert.ok(p.guardUntil>source.t&&p.v>20)
   assert.equal(source.weaponHits,shield?0:1)
   assert.equal(target.weaponHits,0)
   assert.equal(q.damage>0,!shield)
   assert.equal(p.damage,0)
   assert.equal(source.battleHits.length,1)
 }
})

test('draft requires a deliberate pullout and braking cancels the slingshot',()=>{
 const views=pair(),[r]=views,[p,q]=r.racers
 place(p,0,0,24);place(q,16,0,24)
 duel(views,[gas,gas],115)
 assert.equal(r.draftCharge,1)
 duel(views,[gas,{...gas,right:true}],60)
 assert.ok(Math.abs(q.x-p.x)>1.68)
 assert.equal(r.slings,0,'the leader changing lane is not a pullout')
 duel(views,[{...gas,left:true},gas],60)
 assert.equal(r.slings,1)
 assert.equal(r.draftCharge,0)
 assert.ok(p.slingUntil>r.t&&r.nextDraft>p.slingUntil&&p.v>q.v)
 duel(views,[{brake:true},gas])
 assert.ok(p.slingUntil<=r.t)
})

test('a wreck awards one takedown and temporarily disables the victim before protected recovery',()=>{
 const views=pair(),[a,b]=views,[p,q]=a.racers
 place(p,0,0,20);place(q,5,0,20)
 a.item='ram';a.charge=20
 b.charge=10;q.damage=.4
 duel(views,[{fire:true},{}])
 assert.equal(a.takedowns,1)
 assert.equal(a.burstCharge,100)
 assert.ok(a.charge>=55&&a.charge<56)
 assert.equal(a.wrecks[0].target,q.gridId)
 assert.equal(q.wreckUntil,b.t+WRECK_TIME)
 assert.ok(q.crush.every(v=>v===1))
 const speed=q.v
 b.item='mines'
 duel(views,[{},{gas:true,fire:true,ability:true,nitro:true}],60)
 assert.equal(b.item,'mines')
 assert.ok(!b.ability&&!b.boost&&q.v<=speed)
 assert.equal(a.takedowns,1)
 duel(views,[{},{}],145)
 assert.ok(q.wreckUntil<b.t&&q.protectedUntil>b.t)
 assert.ok(q.damage===0&&q.crush.every(v=>v===0)&&b.charge>=50)
 b.mines.push({time:b.t-.5,d:q.d,x:q.x,owner:p.gridId})
 duel(views,[{},{}])
 assert.equal(q.damage,0)
 assert.equal(a.takedowns,1)
})

test('fuel drums chain after a fuse, credit the owner and never hit the same driver twice',()=>{
 const r=solo(),[p,q]=r.racers,[first,second]=r.drums
 place(p,first.d,first.x)
 place(q,second.d+3,second.x+2)
 step(r)
 assert.ok(first.spent&&!second.spent&&second.fuse>r.t)
 assert.equal(second.owner,p.gridId)
 assert.ok(p.damage>0&&q.damage===0)
 assert.equal(r.weaponHits,0)
 step(r,{},13)
 assert.ok(second.spent&&q.damage>0)
 assert.equal(p.damage,q.damage)
 assert.equal(r.weaponHits,1)
 assert.equal(r.wrecks.filter(e=>e.target===-1).length,2)
})

test('a self-inflicted fuel wreck grants no takedown or burst',()=>{
 const r=solo(),p=r.racers[0],drum=r.drums[0]
 place(p,drum.d,drum.x)
 p.damage=.8
 step(r)
 assert.ok(p.wreckUntil>r.t)
 assert.equal(r.weaponHits,0)
 assert.equal(r.takedowns,0)
 assert.equal(r.burstCharge,0)
})

test('both human views replicate consumed supplies, shared impacts and driver-specific rewards after skipped frames',()=>{
 const views=newDuel(straight,[0,0]),[victim,attacker]=views
 for(const r of views)r.t=1
 const box=attacker.crates[0]
 place(attacker.racers[0],box.d,box.x)
 place(victim.racers[0],box.d+18,box.x)
 victim.racers[0].damage=.5
 const clients=views.map(({seat})=>newDuel(straight,[0,0])[seat])
 const sync=()=>views.forEach((r,i)=>applyFrame(clients[i],JSON.parse(JSON.stringify(raceFrame(r)))))
 duel(views,[{},{}])
 sync()
 assert.ok(clients.every(r=>r.crates[0].taken))
 assert.ok(!clients[0].item)
 assert.equal(clients[1].item,'vortex')
 duel(views,[{},{fire:true}])
 sync()
 const event=clients[1].weaponEvent
 assert.ok(event&&clients.every(r=>r.vortices[0].owner===1))
 duel(views,[{},{}],35)
 sync()
 assert.equal(clients[1].weaponEvent,event)
 assert.deepEqual(clients.map(r=>r.takedowns),[0,1])
 for(const [i,c] of clients.entries()){
   assert.deepEqual(c.wrecks,views[i].wrecks)
   assert.deepEqual(c.battleHits,views[i].battleHits)
   assert.equal(c.wrecks[0].target,0)
   assert.ok(c.racers[i].wreckUntil>c.t)
   assert.ok(!c.item)
 }
 const drum=attacker.drums[0]
 place(attacker.racers[0],drum.d,drum.x)
 duel(views,[{},{}],375)
 sync()
 for(const c of clients){
   assert.ok(c.drums[0].spent&&c.drums[1].spent&&!c.drums[2].spent)
   assert.equal(c.wrecks.length+c.vortices.length+c.battleHits.length,0)
 }
})

test('a fresh horn block fills Burst only inside the perfect timing window',()=>{
 for(const elapsed of [1.28,1.6]){
   const r=solo(),[p,q]=r.racers
   r.t=3
   place(p,105,0,20)
   place(q,55,0,20)
   q.passed=true // No overtake reward from placing the pursuer behind us.
   r.incoming={time:r.t-elapsed,duration:1.8,source:1,x:0}
   step(r,gas)
   assert.ok(r.counterShot)
   step(r,{gas:true,pulse:true})
   assert.ok(r.counterBlast.blocked)
   assert.equal(p.damage,0)
   assert.equal(r.burstCharge,elapsed===1.6?100:0)
 }
})

test('a short right turn on the Kalimalang starting grid leaves room to finish the slingshot',()=>{
 for(const ticks of [25,36]){
   const r=newRace(course('kalimalang'),0),p=r.racers[0]
   for(let i=0;i<1200&&r.draftCharge<1;i++)step(r,gas)
   assert.equal(r.draftCharge,1)
   const previous=p.lastHit
   step(r,{...gas,right:true},ticks)
   assert.equal(r.slings,1)
   step(r,gas,150)
   assert.ok(p.slingUntil>r.t&&p.v>42)
   assert.equal(p.lastHit,previous)
   assert.ok(p.x<p.bound)
 }
})
