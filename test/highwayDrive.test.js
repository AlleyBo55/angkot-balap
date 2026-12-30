import test from 'node:test'
import assert from 'node:assert/strict'
import {cars,newRace,newDuel,tick,tickDuel} from '../src/sim.js'
import {STEP} from '../src/motion.js'
import {course} from '../server/verify.js'

const route=course('kalimalang')
const gas={gas:true}
function solo(speed,car=0,bend=0,midnight=true){
 const r=newRace(route,car,midnight)
 r.t=1
 r.track.curve=()=>bend
 r.traffic=[];r.zones=[];r.pickups=[];r.crates=[];r.drums=[]
 for(const q of r.racers.slice(1))q.finish=1
 Object.assign(r.racers[0],{x:0,v:speed,gear:Math.min(5,1+Math.floor(speed/10.5))})
 return r
}
function advance(r,k,n){
 for(let i=0;i<n;i++)tick(r,k,STEP)
 return r.racers[0]
}

test('turbo spools under load, unloads during a shift and vents when lifting',()=>{
 const r=solo(0),p=r.racers[0]
 assert.equal(p.turbo,0)
 let gears=1
 for(let i=0;i<1080;i++){
   const pressure=p.turbo,cut=p.shift
   tick(r,gas,STEP)
   assert.ok(p.turbo>=0&&p.turbo<=1)
   if(p.shift){
     if(!cut)assert.equal(p.gear,++gears)
     assert.ok(p.turbo<pressure)
   }
 }
 assert.equal(gears,5)
 assert.ok(p.turbo>.98)
 assert.equal(r.charge,100)
 assert.equal(r.boost,false)
 advance(r,{},30)
 assert.ok(p.turbo<.12)
 advance(r,gas,80)
 assert.ok(p.turbo>.8)
})

test('extra pull is confined to the highway tune and respects the rated top speed',()=>{
 const tuned=solo(0),classic=solo(0,0,0,false)
 const a=advance(tuned,gas,720),b=advance(classic,gas,720)
 assert.ok(a.v>b.v+4)
 assert.equal(tuned.midnight,true)
 assert.equal(classic.midnight,false)
 for(const race of [tuned,classic]){
   const p=advance(race,gas,600)
   assert.ok(Math.abs(p.v*3.6-cars[p.car].top)<.01)
 }
})

test('a lift or brake tap into a bend tightens the line and lets the rear settle on exit',()=>{
 for(const side of [-1,1]){
   const steer={right:side>0,left:side<0}
   const entry=keys=>{
     const r=solo(42,0,.01*side)
     const p=advance(r,{...steer,...keys},18)
     const load=p.rotationLoad
     advance(r,{...gas,...steer},24)
     advance(r,gas,78)
     assert.ok(p.rotationLoad<.001&&p.damage===0)
     return {load,v:p.v,inside:p.x*side}
   }
   const flat=entry(gas),lift=entry({}),brake=entry({brake:true})
   assert.equal(flat.load,0)
   assert.ok(lift.load>.6&&brake.load>lift.load)
   assert.ok(lift.inside>flat.inside+.6&&brake.inside>lift.inside)
   assert.ok(lift.v>brake.v&&lift.v>flat.v-1.5)
   for(const bend of [0,-.01*side]){
     const p=advance(solo(42,0,bend),{...steer,brake:true},18)
     assert.equal(p.rotationLoad,0)
   }
 }
})

test('at speed every chassis can trim the line or change one lane without snapback',()=>{
 for(const car of cars.keys()){
   for(const taps of [12,54]){
     const r=solo(44,car)
     advance(r,{gas:true,right:true},taps)
     const p=advance(r,gas,120)
     assert.ok(taps===12?p.x>.35&&p.x<.75:p.x>3&&p.x<4.5)
     assert.ok(Math.abs(p.lat)<.1&&Math.abs(p.lean)<.01&&p.damage===0)
   }
 }
})

test('a shared highway grid gives each driver independent pressure and rivals the same gearbox',()=>{
 function run(){
   const views=newDuel(route,[0,1],true)
   assert.ok(views.every(view=>view.midnight))
   const grid=views[0].racers
   assert.equal(grid.length,6)
   for(let i=0;i<820;i++)tickDuel(views,[gas,{}],STEP)
   assert.ok(grid[0].turbo>.25&&grid[1].turbo===0)
   for(const rival of grid.slice(2))assert.ok(rival.gear>1&&rival.turbo>0&&rival.turbo<=1)
   return grid
 }
 assert.deepEqual(run(),run())
})
