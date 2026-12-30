import test from 'node:test'
import assert from 'node:assert/strict'
import {getMessageBytes,Protocol} from '@colyseus/core'
import {course} from '../server/verify.js'
import {newDuel,newRace,tick,tickDuel} from '../src/sim.js'
import {STEP,motion} from '../src/motion.js'
import {raceFrame,applyFrame} from '../src/raceFrame.js'

const route=course('kalimalang')
const copy=server=>JSON.parse(JSON.stringify(raceFrame(server)))
const near=(a,b,tolerance=.000051)=>assert.ok(Math.abs(a-b)<tolerance,`${a} differs from ${b}`)

for(const cars of [[4,1],[4,1,4,8,3,1]])test('all '+cars.length+' seats can skip frames and resume with the same actors, HUD and finish clock',()=>{
 for(const seat of cars.keys()){
   const duel=newDuel(route,cars),server=duel[seat]
   for(let step=0;step<1160;step++)tickDuel(duel,cars.map((_,i)=>({gas:true,nitro:step>1000-i*50})),STEP)
   const client=newDuel(route,cars)[seat],view=motion(client)
   const originals=client.racers.concat(client.traffic)
   const frame=copy(server)
   assert.ok(getMessageBytes.raw(Protocol.ROOM_DATA,'frame',frame).length<3000)
   assert.equal(frame.track,undefined)
   applyFrame(client,frame)
   const actors=server.racers.concat(server.traffic)
   client.racers.concat(client.traffic).forEach((q,i)=>{
     assert.equal(q,originals[i])
     assert.equal(q.car,actors[i].car)
     assert.equal(q.seat,actors[i].seat)
     for(const key of ['d','x','v','steer','pitch','lean','slide','damage'])near(q[key],actors[i][key])
   })
   for(const key of ['t','place','charge','boost','passes'])assert.equal(client[key],server[key])
   view.capture()
   const x=client.racers[1].x
   server.racers[1].x+=.3
   applyFrame(client,copy(server))
   near(view.sample(.5).racers[1].x,x+.15)
   server.racers[0].finish=server.t
   server.over=true
   applyFrame(client,copy(server))
   assert.equal(client.over,true)
   assert.equal(client.racers[0].finish,server.t)
 }
})

test('persistent effects play once, projectiles move and retired effects clear',()=>{
 const server=newRace(route,1),client=newRace(route,1)
 server.t=1
 tick(server,{ability:true,pulse:true,fire:true},STEP)
 server.hit={time:server.t,type:'BARRIER',force:.6}
 server.tap={time:server.t,speed:18}
 server.pickups[0].taken=true
 server.zones[0].items[0].hit={side:1,speed:18,t:server.t}
 applyFrame(client,copy(server))
 assert.ok(client.pickups[0].taken)
 const prop=client.zones[0].items[0].hit
 assert.deepEqual(prop,server.zones[0].items[0].hit)
 const events=['ability','pulse','rocket','hit','tap'].map(key=>[key,client[key]])
 const before=client.rocket.d,impact=client.hit
 for(let i=0;i<4;i++)tick(server,{},STEP)
 applyFrame(client,copy(server))
 assert.equal(client.zones[0].items[0].hit,prop)
 for(const [key,event] of events){
   assert.ok(event)
   assert.equal(client[key],event)
 }
 assert.ok(client.rocket.d>before)
 near(client.rocket.trail.at(-1)[1],server.rocket.d,.00051)
 for(let i=0;i<92;i++)tick(server,{},STEP)
 server.hit={...server.hit,time:server.t}
 applyFrame(client,copy(server))
 assert.notEqual(client.hit,impact)
 assert.equal(client.rocket,null)
 assert.equal(client.pulse,null)
 assert.equal(client.blast.target,server.blast.target)
 assert.equal(client.blast.trail.length,0)
})
