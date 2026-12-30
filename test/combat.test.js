import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {newRace,tick} from '../src/sim.js'
import {course,verify} from '../server/verify.js'
import {record,decode} from '../src/replay.js'
import {combat,ROCKET_COOLDOWN,ROCKET_RANGE,DODGE_WIDTH,rocketTarget} from '../src/combat.js'
import {combatFx} from '../src/combatFx.js'

const route=course('kalimalang'),dt=1/120
function grid(){
 const r=newRace(route,4)
 r.t=3
 for(const q of r.racers.slice(1))q.d=-12
 return r
}
function step(r,fire=false){
 r.t+=dt
 combat(r,{fire},dt)
}

test('lock excludes traffic, racers behind, finishers and rivals out of range',()=>{
 const r=grid(),[,a,b]=r.racers
 r.traffic[0].d=9
 a.d=ROCKET_RANGE+1
 b.d=10;b.finish=2
 assert.equal(rocketTarget(r),0)
 step(r,true)
 assert.ok(!r.rocket&&!r.nextRocket)
 step(r)
 a.d=23;b.finish=0
 assert.equal(rocketTarget(r),2)
 step(r,true)
 assert.equal(r.rocket.target,2)
 b.finish=3
 step(r)
 assert.equal(r.rocket,null)
 assert.ok(!r.blast&&a.damage===0)
})

test('guided shot follows the original rival through a lane change and gives a physical rear-corner hit',()=>{
 const r=grid(),[p,a,b]=r.racers
 p.x=0;a.d=50;a.x=2;a.v=26
 const civilian={...r.traffic[0],d:11}
 Object.assign(r.traffic[0],civilian)
 step(r,true)
 const launched=r.t
 assert.ok(p.pitchV>0)
 b.d=21
 a.x=4
 for(let i=0;i<360&&r.rocket;i++){
   a.d+=a.v*dt
   const d=a.d
   step(r,true)
   assert.equal(a.d,d)
   assert.equal(a.x,4)
 }
 assert.equal(r.blast.target,1)
 assert.ok(Math.abs(a.x-r.blast.x)<a.halfWidth)
 assert.ok(a.v>0&&a.v<15&&a.slide>0&&a.liftV>0&&a.yawV<0)
 assert.ok(a.crush[2]>a.crush[3]&&a.damage>0)
 assert.equal(b.damage,0)
 assert.deepEqual(r.traffic[0],civilian)
 assert.equal(r.charge,100)
 step(r);step(r,true)
 assert.ok(!r.rocket&&a.recover>r.t&&a.spin<0)
 while(r.t<launched+ROCKET_COOLDOWN+.1)step(r,true)
 assert.ok(!r.rocket&&!r.blast&&a.recover<r.t&&a.spin===0)
 step(r);step(r,true)
 assert.equal(r.rocket.target,2)
})

test('projectile, smoke, impact and recovery render without changing simulation state',()=>{
 for(const reduced of [false,true]){
   const r=grid(),scene=new T.Scene(),models=r.racers.map(()=>new T.Group())
   r.racers[1].d=42
   r.racers[1].yaw=.057
   const draw=combatFx(scene,r,models,reduced)
   const fx=scene.getObjectByName('Rocket FX'),rocket=fx.getObjectByName('Roket')
   draw(dt)
   assert.equal(fx.visible,false)
   let impact=false
   for(let i=0;i<360;i++){
     step(r,i===0)
     const before=JSON.stringify(r.racers)
     draw(dt)
     assert.equal(JSON.stringify(r.racers),before)
     assert.equal(fx.visible,!!(r.blast||r.rocket))
     if(fx.visible){
       assert.equal(rocket.visible,!!r.rocket)
       impact||=!!r.blast
       if(r.blast){
         const q=r.racers[r.blast.target]
         const a=r.track.at(q.d,q.x).a+q.lean+q.yaw+(reduced?0:q.spin)
         assert.ok(Math.abs(models[r.blast.target].rotation.y+a+Math.PI/2)<1e-10)
       }
       scene.updateMatrixWorld()
       scene.traverseVisible(obj=>{
         assert.ok(obj.matrixWorld.elements.every(Number.isFinite))
         const geo=obj.geometry
         if(geo?.isInstancedBufferGeometry){
           assert.ok(geo.instanceCount>0)
           for(const attr of Object.values(geo.attributes))assert.ok(attr.array.every(Number.isFinite))
         }
       })
     }
   }
   assert.ok(impact&&!fx.visible)
 }
})

// Start with a real outbound hit at maximum range. Between the impact and
// the answer we put the struck rival behind the lead car, in firing range.
function provoke(){
 const r=grid(),[p,q]=r.racers
 p.x=0;p.v=28;q.d=ROCKET_RANGE;q.v=34
 step(r,true)
 for(let i=0;i<300&&r.rocket;i++)step(r)
 assert.equal(r.blast.target,1)
 p.d=q.d+46
 for(let i=0;i<407;i++)step(r)
 assert.ok(!r.incoming&&!r.blast)
 return r
}

test('only an eligible struck rival gets one chance to retaliate',()=>{
 for(const skip of [
   (p,q)=>{q.d=p.d+1},(p,q)=>{q.d=p.d-121},(p,q)=>{q.v=6},
   (p,q)=>{q.finish=2},(p,q)=>{q.recover=99},p=>{p.v=5},
   (p,q,r)=>{r.nextRocket=r.t+2}
 ]){
   const r=provoke(),[p,q,b]=r.racers
   b.d=p.d-10;b.v=21
   skip(p,q,r);step(r)
   assert.ok(!r.retaliation&&!r.incoming)
   q.d=p.d-30;q.finish=0;q.v=p.v=23;q.recover=0
   for(let i=0;i<432;i++)step(r)
   assert.ok(!r.incoming&&!r.counterShot&&!r.counterBlast&&!p.damage)
 }
 const r=grid()
 tick(r,{pulse:true},dt)
 assert.ok(r.pulse&&!r.retaliation)
})

test('counter targets a fixed lane for 216 ticks and clears before next Q',()=>{
 for(const offset of [0,1.49,-1.5,1.5]){
   const r=provoke(),[p,q,b]=r.racers
   step(r)
   assert.equal(r.incoming.source,1)
   assert.equal(r.incoming.duration,1.8)
   assert.equal(r.incoming.x,0)
   const before=p.v
   p.x=offset
   for(let i=1;i<=216;i++){
     step(r)
     assert.equal(!!r.counterShot,i>=72&&i<216)
     if(r.counterShot){
       assert.equal(r.counterShot.target,0)
       assert.equal(r.counterShot.source,1)
       assert.equal(r.incoming.x,0)
     }
   }
   const result=r.counterBlast
   assert.ok(!r.incoming&&!r.counterShot&&result.trail.length)
   assert.equal(result.x,0)
   assert.equal(result.miss,Math.abs(offset)>=DODGE_WIDTH)
   assert.equal(result.blocked,false)
   if(result.miss){
     assert.ok(!p.damage&&!p.slide&&p.v===before)
   }else{
     assert.ok(p.damage>0&&p.damage<.25&&p.crush.slice(2).some(x=>x>0))
     assert.ok(p.v<before&&p.v>before*.75&&p.slide&&p.liftV>0&&!p.spin&&!r.over)
   }
   for(let i=0;i<144;i++)step(r)
   assert.ok(!r.counterBlast&&r.t<r.nextRocket)
   assert.ok(q.d<p.d&&!r.retaliation)
   while(r.t<r.nextRocket)step(r)
   b.d=p.d+16
   step(r,true)
   assert.equal(r.rocket.target,2)
 }
})

test('only a fresh, successfully fired horn intercepts before or during flight',()=>{
 for(const wait of [5,110]){
   const r=provoke(),p=r.racers[0]
   r.pulse={time:r.t}
   step(r)
   for(let i=0;i<wait;i++)step(r)
   assert.ok(r.incoming)
   r.charge=0
   tick(r,{pulse:true},dt)
   assert.ok(r.incoming&&!r.counterBlast)
   r.charge=100
   tick(r,{pulse:true},dt)
   assert.ok(r.incoming&&!r.counterBlast)
   tick(r,{},dt)
   tick(r,{pulse:true},dt)
   const result=r.counterBlast
   assert.ok(result.blocked&&!result.miss&&result.d<p.d-5&&!p.damage)
   assert.equal(result.trail.length>0,wait>72)
   assert.ok(!r.incoming&&!r.counterShot&&!r.retaliation)
   for(let i=0;i<240;i++)step(r)
   assert.ok(!r.counterBlast&&!p.damage)
 }
})

test('rocket input, retaliation and horn defense survive a complete leaderboard replay',()=>{
 const r=newRace(route,4),run=[]
 assert.equal(decode(128).fire,true)
 let hit=false,blocked=false
 for(let i=0;i<48000&&!r.over;i++){
   const k={gas:true,fire:i===562||i===2200,pulse:!!r.counterShot&&!blocked}
   record(run,k);tick(r,k,dt)
   hit||=!!r.blast
   blocked||=!!r.counterBlast?.blocked
 }
 assert.ok(hit&&blocked&&r.over)
 const official=verify({name:'Ardi',route:route.key,car:4,run})
 assert.equal(official.ms,Math.floor(r.t*1000))
 assert.equal(official.place,r.place)
})
