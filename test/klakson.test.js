import test from 'node:test'
import assert from 'node:assert/strict'
import {newRace,tick,PULSE_COST} from '../src/sim.js'
import {verify,course} from '../server/verify.js'
import {record,decode} from '../src/replay.js'
import {take,chapter,flightPath,duration} from '../src/tour.js'
import {stops} from '../src/geography.js'

const route=course('kalimalang')
const dt=1/120

test('Klakson spends one pickup, moves only nearby rivals and cannot repeat while held',()=>{
 const r=newRace(route,4)
 r.t=5
 const [p,a,b]=r.racers
 p.v=18
 a.v=b.v=23
 a.d=10;b.d=26
 a.x=-3;b.x=3
 r.traffic[0].d=16
 const civilian=r.traffic[0]
 tick(r,{pulse:true},dt)
 const event=r.pulse
 assert.ok(event.hits.some(h=>h.i===1)&&event.hits.every(h=>h.i!==2))
 assert.ok(a.v<23&&a.slide<0&&b.v>=23)
 assert.equal(civilian.slide,0)
 assert.ok(Math.abs(r.charge-(100-PULSE_COST))<.1)
 tick(r,{},dt)
 tick(r,{pulse:true},dt)
 assert.equal(r.pulse,event)
 for(let i=0;i<996;i++)tick(r,{pulse:true},dt)
 assert.equal(r.pulse,null)
 tick(r,{},dt)
 r.charge=12
 tick(r,{pulse:true},dt)
 assert.equal(r.pulse,null)
 tick(r,{},dt)
 r.charge=PULSE_COST
 tick(r,{pulse:true},dt)
 assert.ok(r.pulse)
})

test('leaderboard replays a complete race with horn and rejects unknown input bits',()=>{
 const r=newRace(route,4),run=[]
 assert.equal(decode(64).pulse,true)
 for(let i=0;i<48000&&!r.over;i++){
   const k={gas:true,pulse:i===562||i===2220}
   record(run,k)
   tick(r,k,dt)
 }
 assert.ok(r.over)
 const body={name:'Danu',route:route.key,car:4,run}
 const official=verify(body)
 assert.equal(official.ms,Math.floor(r.t*1000))
 assert.equal(official.place,r.place)
 assert.throws(()=>verify({...body,run:[512,2]}),/Invalid recording/)
})

test('aerial tour visits every mapped stop in increasing distance on wide and portrait screens',()=>{
 const road=newRace(route,4).track,visited=new Set()
 let last=-1
 for(let t=0;t<=duration*10;t++){
   const frame=take(t/10,route.length)
   assert.ok(frame.d>=last&&frame.d<=route.length)
   assert.equal(chapter(frame.site.d),frame.i*duration/stops.length)
   visited.add(frame.i)
   last=frame.d
   for(const aspect of [16/9,9/16]){
     const s=flightPath(road,frame,aspect)
     assert.ok(Number.isFinite(s.target.x+s.target.z+s.from.x+s.from.z+s.height+s.aimHeight))
     assert.ok(s.height>27&&s.height<170)
   }
 }
 assert.equal(visited.size,stops.length)
 assert.equal(last,route.length)
})
