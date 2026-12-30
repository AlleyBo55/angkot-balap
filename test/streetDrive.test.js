import test from 'node:test'
import assert from 'node:assert/strict'
import {course} from '../server/verify.js'
import {cars,newRace} from '../src/sim.js'
import {tuning as C,createDrive,delta,shake,station} from '../src/street/motion.js'
import {stride} from '../src/street/walkers.js'
import {resolution} from '../src/street/timing.js'
import {buildFleet} from '../src/fleet.js'
import {createHash} from 'node:crypto'
import trim from '../src/street/coachwork.json' with {type:'json'}

function drive(index=4){return createDrive(newRace(course('bekasi-kota'),index),1650)}
test('the same driving inputs and springs converge at 30, 60 and 144 FPS',()=>{
 function sample(fps){
   const s=drive()
   for(let k=0;k<12;k++)for(let j=0;j<fps;j++)s.advance(1/fps,{gas:k<10,left:k===2||k===6,right:k===4,brake:k>=10})
   const p=s.view.racers[0]
   return [p.d,p.x,p.v,p.roll,p.pitch,p.steer,...Object.values(s.view.camera),...s.view.traffic.map(q=>q.d)]
 }
 const a=sample(30)
 for(const fps of [60,144])sample(fps).forEach((v,i)=>assert.ok(Math.abs(v-a[i])<1e-7))
})
test('weight transfer and the 55–75 degree chase lens recover after braking',()=>{
 const s=drive(),p=s.race.racers[0],cam=s.camera
 p.x=-2.32
 assert.equal(cam.zoom,55)
 const run=(sec,input)=>{for(let i=0;i<sec*C.hz;i++)s.step(input)}
 run(.5,{gas:true})
 assert.ok(p.pitch>0&&cam.back>C.boom)
 run(14,{gas:true})
 assert.ok(s.race.points>0&&cam.zoom>74.99&&cam.zoom<=75.001)
 run(.6,{brake:true})
 assert.ok(p.pitch<0&&cam.back<C.boom)
 run(6,{brake:true})
 assert.ok(cam.zoom<55.01)
 for(let d=0;d<100;d+=.02)assert.ok(Math.abs(shake(d,51))<Math.PI/360)
})
test('traffic brakes, makes contact, clears the driver and recycles without growth',()=>{
 const s=drive(),r=s.race,p=r.racers[0],pool=[...r.traffic]
 assert.equal(new Set(r.traffic.map(q=>q.type)).size,10)
 let brakes=0,hits=0
 for(let i=0;i<8100;i++){
   const hit=r.hit
   s.step({gas:true,left:i%950<84,right:i%950>830})
   if(hit!==r.hit)hits++
   for(const q of r.traffic){
     if(q.braking)brakes++
     assert.ok(Math.abs(p.x-q.x)>=p.halfWidth+q.halfWidth||Math.abs(delta(p.d,q.d))>=p.halfLength+q.halfLength)
   }
 }
 assert.ok(brakes>0&&hits>0&&p.odometer>C.length)
 assert.ok(pool.every((q,i)=>q===r.traffic[i])&&pool.length===r.traffic.length)
 assert.ok(Math.abs(delta(station(2160.2),2159.8)-.4)<1e-9)
})
test('subframe gait retains both segment lengths and stationary stance',()=>{
 for(const length of [1.1,1.23,1.34])for(let k=0;k<=600;k++){
   const travel=k*length/600,q=stride(travel,length,0)
   assert.ok(Math.abs(Math.hypot(q.knee,q.hip-q.kneeY)-.435)<1e-8)
   assert.ok(Math.abs(Math.hypot(q.knee-q.foot,q.kneeY-q.height)-.435)<1e-8)
   if(k<300)assert.ok(Math.abs(q.foot+travel-length*.25)<1e-8)
 }
})
test('render scaling respects CPU bottlenecks, the floor and headroom',()=>{
 const s=resolution()
 for(let i=0;i<420;i++)s.sample(1/30,26)
 assert.equal(s.scale,1)
 for(let i=0;i<420;i++)s.sample(1/30,5)
 assert.equal(s.scale,.7)
 for(let i=0;i<1200;i++)s.sample(1/60,6)
 assert.equal(s.scale,1)
})
test('the K02 shell stays registered to the project photo. Arch meshes remain independent',()=>{
 const {paint}=buildFleet({body:'long'},true)
 const hash=createHash('sha256').update(paint.attributes.position.array).digest('hex')
 // Window seals moved from painted geometry to opaque trim. Rechecked
 // all 26 photo points at 7.67 px fixed-camera RMS, rear glass 57.6 px.
 assert.equal(hash,'22510d5c82ccadf7e96cda92dbea4fcc843861070191468305edf1975b0f4a18','Check tools/coachfit.py after any KF50 re-registration')
 for(const key of new Set([...cars.map(c=>c.body),'DieselCab','LightCab','GranMax','RoofWagon','AvanzaG'])){
   const n=Buffer.from(trim[key].v,'base64').length/7,indices=Buffer.from(trim[key].i,'base64')
   assert.ok(n>0&&indices.length%6===0)
   for(let j=0;j<indices.length;j+=2)assert.ok(indices.readUInt16LE(j)<n)
 }
})
