import test from 'node:test'
import assert from 'node:assert/strict'
import {assist,bank,fingers,tiltFilter,tiltPermission,touchProfile} from '../src/touch.js'
import {newRace,tick,LAUNCH_WINDOW} from '../src/sim.js'
import {record} from '../src/replay.js'
import {course,verify} from '../server/verify.js'

const dt=1/120,route=course('kalimalang')
test('mobile profiles cover an iPad in desktop mode and keep ordinary desktops manual',()=>{
 assert.equal(touchProfile(false,5,'MacIntel'),true)
 assert.equal(touchProfile(true,1,'Linux'),true)
 assert.equal(touchProfile(false,0,'MacIntel'),false)
 assert.equal(touchProfile(false,10,'Win32'),false)
 assert.deepEqual(assist({gas:false,left:true},false,10,0,0),{gas:false,left:true})
})

test('auto throttle launches on the green beat and yields to the brake',()=>{
 const race=newRace(route,4)
 for(let i=0;i<389;i++){
   const input=assist({},true,race.t,0,i)
   assert.equal(input.gas,race.t>=-LAUNCH_WINDOW)
   tick(race,input,dt)
 }
 assert.ok(race.launch>0)
 for(let i=0;i<140;i++){
   const input=assist({gas:true,brake:true},true,race.t,0,i)
   assert.equal(input.gas,false)
   tick(race,input,dt)
 }
 assert.equal(race.racers[0].v,0)
 assert.equal(assist({},true,race.t,0,0).gas,true)
})

test('touch pointers slide, cancel, and release independently across a pause',()=>{
 const f=fingers()
 f.press(1,'ArrowLeft');f.press(2,'ShiftLeft');f.press(3,'ShiftLeft')
 f.consume()
 f.move(1,'ArrowRight')
 assert.ok(f.has('ArrowRight')&&!f.has('ArrowLeft'))
 f.release(2)
 assert.ok(f.has('ShiftLeft'))
 f.press(5,'KeyQ');f.release(5)
 assert.ok(f.has('KeyQ'))
 f.consume();assert.ok(!f.has('KeyQ'))
 f.press(4,'ArrowDown');f.release(4,true)
 assert.ok(!f.has('ArrowDown')&&f.has('ArrowRight'))
 f.clear()
 f.move(1,'ArrowRight')
 assert.ok(!f.has('ShiftLeft')&&!f.has('ArrowRight'))
})

test('orientation permission requests degrade to steering buttons on unsupported or denied sensors',async()=>{
 let asked=0
 const sensor={async requestPermission(){asked++;return 'granted'}}
 assert.match(await tiltPermission(sensor,false),/HTTPS/)
 assert.equal(asked,0)
 assert.equal(await tiltPermission(sensor,true),'')
 assert.equal(asked,1)
 assert.equal(await tiltPermission({},true),'')
 for(const bad of [null,{requestPermission:async()=>'denied'},{requestPermission(){throw Error()}}])
   assert.match(await tiltPermission(bad,true),/arrows/)
})

test('bank follows both landscape directions, auto-centres and releases on stale samples',()=>{
 for(const [beta,gamma,rotation] of [[0,15,0],[15,0,90],[-15,0,270],[0,-15,180]])
   assert.ok(Math.abs(bank(beta,gamma,rotation)-15)<1e-6)
 const f=tiltFilter()
 f.sample(null,null,0,0)
 for(let t=0;t<=400;t+=20)f.sample(10,2,90,t)
 assert.equal(f.value(400),0)
 for(let t=420;t<=680;t+=20)f.sample(24,2,90,t)
 assert.ok(f.value(680)>.6&&f.value(680)<1)
 assert.equal(f.value(1200),0)
 f.reset();f.sample(24,2,90,1220)
 assert.equal(f.value(1220),0)
 const override=assist({left:true,right:false},false,3,1,0)
 assert.ok(override.left&&!override.right)
})

test('a multi-touch race with partial steering, nitro and auto launch verifies unchanged',()=>{
 const race=newRace(route,4),run=[]
 for(let i=0;i<48000&&!race.over;i++){
   const tilt=i>560&&i<638?.4:i>=638&&i<715?-.4:0
   const input=assist({nitro:i>=460&&i<610,pulse:i===610},true,race.t,tilt,i)
   record(run,input)
   tick(race,input,dt)
 }
 assert.ok(race.over)
 const official=verify({route:route.key,name:'Touch',car:4,run})
 assert.equal(official.ms,Math.floor(race.t*1000))
 assert.equal(official.place,race.place)
})
