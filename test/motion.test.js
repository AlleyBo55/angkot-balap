import test from 'node:test'
import assert from 'node:assert/strict'
import {motion,STEP} from '../src/motion.js'
import {newRace,tick} from '../src/sim.js'
import {course} from '../server/verify.js'

const route=course('kalimalang')

test('sub-tick positions are continuous for all six racers and moving traffic',()=>{
 const r=newRace(route,3)
 const view=motion(r)
 const everyone=r.racers.concat(r.traffic)
 const start=everyone.map(q=>q.d)
 view.capture()
 for(const car of everyone){
   car.d+=.5;car.steer=.12;car.lean=.16;car.lift=.08
 }
 const {racers,traffic}=view.sample(.25)
 racers.concat(traffic).forEach((q,i)=>{
   assert.ok(Math.abs(q.d-start[i]-.125)<1e-8)
   assert.equal(q.steer,.03)
   assert.equal(q.lean,.04)
   assert.equal(q.lift,.02)
   assert.notEqual(q,everyone[i])
   assert.equal(everyone[i].d,start[i]+.5)
 })
 r.racers[0].damage=.4
 assert.equal(racers[0].damage,.4)
 r.over=true
 view.sample(0)
 assert.equal(racers[0].d,r.racers[0].d)
})

test('a reused traffic vehicle never interpolates through the player',()=>{
 const r=newRace(route,0)
 const car=r.traffic[0]
 const view=motion(r)
 car.d=-126
 view.capture()
 car.d+=927
 car.x=3.8
 for(const alpha of [0,.1,.5,.95,1]){
   const q=view.sample(alpha).traffic[0]
   assert.equal(q.d,car.d)
   assert.equal(q.x,car.x)
 }
})

test('sampling at variable display rates never changes the authoritative run',()=>{
 const r=newRace(route,0),baseline=newRace(route,0)
 const view=motion(r)
 for(let step=0;step<1500;step++){
   const input={gas:step>=330,fire:step===483,right:step>963&&step<1050}
   view.capture()
   tick(r,input,STEP)
   if(step%2)view.sample(step%7/7)
   if(step%3)view.sample(.5)
   tick(baseline,input,STEP)
 }
 assert.deepEqual(r.racers,baseline.racers)
 assert.deepEqual(r.traffic,baseline.traffic)
 assert.equal(r.t,baseline.t)
})


test('a heavy impact briefly holds the contact pose only, with no hold under reduced motion',()=>{
 const r=newRace(route,4),p=r.racers[0]
 const normal=motion(r,false),reduced=motion(r,true)
 r.hit={time:1,force:.95};r.t=1
 const first=normal.sample(1).racers[0].d
 reduced.sample(1)
 p.d+=.27;r.t+=.01
 assert.equal(normal.sample(1).racers[0].d,first)
 assert.equal(reduced.sample(1).racers[0].d,p.d)
 r.t+=.03
 assert.equal(normal.sample(1).racers[0].d,p.d)
})
