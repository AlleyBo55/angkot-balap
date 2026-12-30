import test from 'node:test'
import assert from 'node:assert/strict'
import {course} from '../server/verify.js'
import {newRace,tick} from '../src/sim.js'
import {workAhead,divert} from '../src/roadworks.js'
import {strikeWorks} from '../src/contact.js'

function testImpact(name){
 const race=newRace(course('kalimalang'),0)
 const p=race.racers[0],zone=race.zones[0]
 const o=zone.items.find(o=>o.name===name)
 Object.assign(p,{x:o.x-.64,d:o.d-p.halfLength,v:42})
 race.t=5
 strikeWorks(race,p,workAhead(race,p))
 assert.ok(o.hit)
 const v=p.v
 strikeWorks(race,p,zone)
 assert.equal(p.v,v)
 return p
}
test('cones knock away once while weighted obstacles crush the contact corner',()=>{
 const cone=testImpact('Cone'),drum=testImpact('Drum'),barrier=testImpact('Barricade')
 assert.equal(cone.damage,0)
 assert.ok(cone.v>drum.v&&drum.v>barrier.v)
 assert.ok(drum.damage>0&&barrier.damage>drum.damage)
 assert.ok(barrier.crush[1]>barrier.crush[0]&&barrier.crush[2]===0)
})
test('traffic leaves the closed lane and returns after the taper',()=>{
 const r=newRace(course('kalimalang'),0)
 const zone=r.zones[0],lane=zone.x
 const q={lane,d:zone.d-116,x:lane}
 while(q.d<zone.d+115){
   divert(r,q,1/120)
   if(Math.abs(zone.d-q.d)<35)assert.ok(Math.abs(q.x)<1.4)
   q.d+=18/120
 }
 assert.ok(Math.abs(q.x-lane)<.05)
})
test('closures are repeatable, clear the nitro pickups, and reset on restart',()=>{
 for(const key of ['kalimalang','pekayon-circuit','cikunir-crossing']){
   const r=newRace(course(key),0)
   assert.deepEqual(r.zones,newRace(course(key),7).zones)
   for(const z of r.zones){
     assert.ok(r.pickups.every(p=>p.x*z.side<2||Math.abs(z.d-p.d)>60))
     assert.ok(z.items.every(part=>!part.hit))
   }
   for(let i=0;i<120*15;i++)tick(r,{gas:true},1/120)
   assert.ok(r.racers.every(q=>Number.isFinite(q.v)))
 }
})
