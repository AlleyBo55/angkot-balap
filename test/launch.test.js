import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {newRace,tick} from '../src/sim.js'
import {record} from '../src/replay.js'
import {verify,course} from '../server/verify.js'
import {recoil,rubber} from '../src/roadfeel.js'

const route=course('kalimalang'),dt=1/120

test('green-beat throttle awards a single launch and no movement before the start',()=>{
 const early=newRace(route,4),timed=newRace(route,4),released=newRace(route,4)
 for(let i=0;i<420;i++){
   tick(early,{gas:true},dt)
   tick(timed,{gas:i>=333},dt)
   tick(released,{gas:i>=333&&(i<352||i>370)},dt)
   if(timed.t<0)assert.equal(timed.racers[0].d,0)
 }
 assert.equal(early.launch,0)
 assert.equal(released.launch,0)
 assert.ok(timed.launch>0)
 assert.ok(timed.racers[0].v>early.racers[0].v+2)
 tick(timed,{brake:true},dt)
 assert.equal(timed.launch,0)
 tick(timed,{gas:true},dt)
 assert.equal(timed.launch,0)
})

test('a complete Kalimalang launch and horn replay scores exactly on the server',()=>{
 const race=newRace(route,4),run=[]
 let used=false
 for(let i=0;i<48000&&!race.over;i++){
   const input={gas:i>=326,pulse:i===422,nitro:i>=800&&race.charge>18}
   record(run,input)
   tick(race,input,dt)
   if(race.launch>0&&race.pulse)used=true
 }
 assert.ok(used&&race.over)
 const result=verify({name:'Caman',car:4,route:route.key,run})
 assert.equal(result.ms,Math.floor(1000*race.t))
 assert.equal(result.place,race.place)
})

test('crash travel rebounds and settles, tyre marks follow both rear wheels in one bounded buffer',()=>{
 const hit={force:1}
 assert.equal(recoil(undefined,.01),0)
 assert.ok(recoil(hit,.075)>.5)
 assert.ok(recoil(hit,.225)<0)
 assert.equal(recoil(hit,1),0)
 const scene=new T.Scene(),mark=rubber(scene)
 const car=new T.Group(),mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),4)
 const pivots=[{x:-.8,z:-1},{x:-.8,z:1},{x:.8,z:-1},{x:.8,z:1}]
 pivots.forEach(({x,z},i)=>mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(x,.3,z)))
 car.userData.wheels={pivots,mesh,radius:.3}
 const q={v:30,lift:0},strip=scene.children[0]
 mark(car,q,0,true)
 assert.ok(!strip.visible)
 car.position.z=-1
 mark(car,q,.03,true)
 assert.equal(strip.count,2)
 const m=new T.Matrix4()
 for(let i=0;i<2;i++){
   strip.getMatrixAt(i,m)
   assert.ok(Math.abs(m.elements[12]-(i?.8:-.8))<1e-6)
   assert.equal(m.elements[14],.5)
 }
 mark(car,q,.04,false)
 for(let i=0;i<360;i++){
   car.position.z-=1
   mark(car,q,.06+i*.03,true)
 }
 assert.equal(strip.count,512)
 assert.ok(strip.instanceMatrix.array.every(Number.isFinite))
 assert.equal(scene.children.length,1)
})
