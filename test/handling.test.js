import test from 'node:test'
import assert from 'node:assert/strict'
import {newRace,tick,cars} from '../src/sim.js'
import {chassis,contact} from '../src/contact.js'
import {course} from '../server/verify.js'

const dt=1/120
const straight=()=>{
 const sim=newRace(course('kalimalang'),0)
 sim.track.curve=()=>0
 sim.t=1
 sim.zones=[];sim.traffic=[];sim.pickups=[]
 for(const q of sim.racers.slice(1))q.finish=1
 sim.racers[0].x=0
 return sim
}

test('a standing start holds all six grid slots and accelerates continuously',()=>{
 for(let i=0;i<cars.length;i++){
   const sim=newRace(course('kalimalang'),i)
   const slots=sim.racers.map(q=>({d:q.d,x:q.x}))
   for(let j=0;j<430;j++){
     const before=sim.racers.map(q=>q.v)
     tick(sim,{gas:true},dt)
     sim.racers.forEach((q,k)=>{
       if(sim.t<0)assert.equal(q.d,slots[k].d)
       assert.ok(Math.abs(q.x-slots[k].x)<.0001)
       assert.ok(Math.abs(q.lat)<.0001&&Math.abs(q.lean)<.0001)
       const drive=k?6.6+k*.295:cars[i].power*.082+2.98+1.6
       assert.ok(q.v>=before[k]&&q.v-before[k]<=dt*drive+1e-8)
       assert.ok(Math.abs(q.lift)<.006&&Math.abs(q.pitch)<.04)
     })
   }
 }
})

test('full opposite steering takes time to redirect wheel lock and momentum',()=>{
 const sim=straight(),p=sim.racers[0]
 p.v=40
 for(let i=0;i<32;i++)tick(sim,{right:true},dt)
 const {lat,lean,steer}=p
 assert.ok(lat>1&&lean>0&&steer>0)
 tick(sim,{left:true},dt)
 assert.ok(p.lat>0&&p.lean>0)
 assert.ok(p.steer<steer&&Math.abs(p.steer-steer)<.04)
 for(let i=0;i<64;i++)tick(sim,{left:true},dt)
 assert.ok(p.lat<0&&p.lean<0)
 for(let i=0;i<200;i++)tick(sim,{},dt)
 assert.ok(Math.abs(p.lat)<.05&&Math.abs(p.lean)<.003)
})

test('a blocked rival brakes and changes lanes without snapping or stopping',()=>{
 const sim=straight(),p=sim.racers[0],q=sim.racers[1]
 Object.assign(q,{v:28,d:120,lane:0,x:0,finish:0})
 Object.assign(p,{d:136,v:10})
 for(let i=0;i<36;i++){
   const {v,lat,x}=q
   tick(sim,{},dt)
   assert.ok(q.v>=v-16*dt)
   assert.ok(Math.abs(q.lat-lat)<.29&&Math.abs(q.x-x)<.05)
 }
 assert.ok(q.v<28&&q.v>22)
 assert.ok(Math.abs(q.lean)>.03&&q.lat*q.lean>0)
})

test('bumper corners make contact when the chassis turns into another lane',()=>{
 const van=(x,d)=>chassis({x,d,v:15,halfWidth:.8,halfLength:2,mass:1.3})
 const a=van(0,20),b=van(1.92,22)
 const r={racers:[a,b],t:4}
 assert.equal(contact(r,a,b),false)
 a.lean=.3;a.lat=4
 assert.equal(contact(r,a,b),true)
 assert.ok(a.slide<0&&b.slide>0)
 assert.equal(contact(r,a,b),false)
})

test('civilian vehicles sharing a lane make contact and cannot drive through one another',()=>{
 const sim=straight()
 const [a,b]=newRace(course('kalimalang'),0).traffic
 sim.traffic=[a,b]
 Object.assign(a,{x:0,lane:0,v:28,d:171})
 Object.assign(b,{x:0,lane:0,v:14,d:a.d+a.halfLength+b.halfLength+.03})
 tick(sim,{},dt)
 assert.ok(b.d-a.d>=a.halfLength+b.halfLength)
 assert.ok(a.v<25&&b.v>18)
})

test('the leading corner stays inside a rail while the body is yawed',()=>{
 for(const side of [-1,1]){
   const sim=straight(),p=sim.racers[0]
   Object.assign(p,{v:28,x:4.8*side,lat:6*side,lean:.23*side})
   for(let i=0;i<96;i++){
     tick(sim,{gas:true,right:side>0,left:side<0},dt)
     const corner=Math.abs(p.x)+Math.abs(Math.sin(p.lean))*p.halfLength+Math.cos(p.lean)*p.halfWidth
     assert.ok(corner<=7.16+1e-8)
   }
   assert.ok(p.lastHit>0&&p.v>0)
 }
})

test('a closing car in the preferred lane changes a rival’s passing decision',()=>{
 const sim=straight(),[p,rival,fast]=sim.racers
 Object.assign(p,{d:119,v:10})
 Object.assign(rival,{d:100,x:0,lane:0,v:26,finish:0})
 Object.assign(fast,{d:80,x:-3.8,lane:-3.8,v:45,finish:0})
 tick(sim,{},dt)
 assert.equal(rival.signal,1)
 assert.equal(rival.lane,3.8)
 assert.ok(Math.abs(rival.x)<.001)
})

test('traffic signals for a fast racer and rechecks its blind spot before merging',()=>{
 const sim=straight(),[p,b]=sim.racers
 const q=newRace(course('kalimalang'),0).traffic[0]
 sim.traffic=[q]
 Object.assign(q,{d:145})
 Object.assign(p,{d:100,v:36})
 for(let i=0;i<25;i++)tick(sim,{},dt)
 assert.equal(q.signal,-1)
 assert.equal(q.x,0)
 Object.assign(b,{d:q.d-1,x:-3.8,lane:-3.8,v:14,finish:0})
 for(let i=0;i<22;i++)tick(sim,{},dt)
 assert.equal(q.signal,0)
 assert.equal(q.lane,0)
 assert.equal(q.x,0)
})

test('an NPC brakes for a stopped player while indicating its escape lane',()=>{
 const sim=straight(),p=sim.racers[0]
 const q=newRace(course('kalimalang'),0).traffic[0]
 sim.traffic=[q]
 Object.assign(q,{d:100})
 Object.assign(p,{d:120})
 for(let i=0;i<24;i++)tick(sim,{},dt)
 assert.ok(q.braking&&q.accel<0&&q.v<13)
 assert.ok(q.signal!==0&&q.x===0)
 assert.equal(p.damage,0)
})

test('turning redirects speed without adding kinetic energy while coasting',()=>{
 const sim=straight(),p=sim.racers[0]
 p.v=35
 for(let i=0;i<140;i++){
   const before=p.v**2+p.lat**2
   tick(sim,{left:i<35,right:i>=35&&i<75},dt)
   assert.ok(p.v**2+p.lat**2<=before+1e-8)
 }
 assert.equal(p.damage,0)
})

test('all five different drivers complete the course without a moving player',()=>{
 const sim=newRace(course('kalimalang'),4),rivals=sim.racers.slice(1)
 assert.equal(new Set(rivals.map(q=>q.driver.pace)).size,5)
 for(let i=0;i<180*120&&!rivals.every(q=>q.finish);i++){
   tick(sim,{},dt)
   for(const q of rivals){
     assert.ok(Math.abs(q.x)<=q.bound+1e-6)
     if(sim.t>4)assert.ok(q.v>0)
   }
 }
 assert.ok(rivals.every(q=>q.finish>95&&q.finish<180))
})

test('a bent wheel cannot hold the angkot against a barrier with steering released',()=>{
 for(const side of [-1,1]){
   const r=straight(),p=r.racers[0]
   p.crush[side>0?1:0]=.97
   p.x=side*p.bound
   p.v=17
   for(let i=0;i<360;i++)tick(r,{gas:true},dt)
   assert.ok(p.v>24&&!p.scraping)
   assert.ok(Math.abs(p.x)<p.bound-.35)
 }
})
