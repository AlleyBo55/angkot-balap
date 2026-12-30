import test from 'node:test'
import assert from 'node:assert/strict'
import {exhaustLoop,drivetrain,roadAudio} from '../src/roadAudio.js'

test('the 2400 RPM exhaust loop has two firings per revolution and a clean seam',()=>{
 const samples=exhaustLoop()
 assert.deepEqual(samples,exhaustLoop())
 assert.ok(samples.every(x=>Math.abs(x)<=1))
 assert.ok(Math.abs(samples.at(-1)-samples[0])<.02)
 assert.ok(Math.abs(samples.reduce((sum,x)=>sum+x,0)/samples.length)<.0001)
 function amplitude(hz){
   let a=0,b=0
   for(let i=0;i<samples.length;i++){
     const angle=2*Math.PI*i*hz/48000
     a+=Math.cos(angle)*samples[i]
     b+=Math.sin(angle)*samples[i]
   }
   return Math.hypot(a,b)/samples.length
 }
 assert.ok(amplitude(80)>.15)
 assert.ok(amplitude(240)>.035)
})

test('the motor follows the five HUD gears, revs at launch and backs off under braking',()=>{
 const p={v:0,wheelbase:1.94}
 const r={racers:[p],t:-.2}
 const idle=drivetrain(r,false).rpm
 const free=drivetrain(r,true).rpm
 r.armed=true
 assert.ok(idle<free&&free<drivetrain(r,true).rpm)
 r.armed=false;r.t=4
 for(let gear=1;gear<=4;gear++){
   p.v=10.5*gear-.01
   const before=drivetrain(r,true)
   p.v+=.02
   const after=drivetrain(r,true)
   assert.equal(after.gear,gear)
   assert.ok(after.rpm<before.rpm)
 }
 p.gear=5;p.v=41.8;p.shift=.117
 assert.equal(drivetrain(r,true).gear,4)
 assert.ok(drivetrain(r,true).clutch<.5)
 p.shift=0
 const compact=drivetrain(r,true)
 p.wheelbase=2.625
 assert.ok(drivetrain(r,true).rpm<compact.rpm)
 r.braking=true
 assert.equal(drivetrain(r,true).load,0)
})

test('traffic pan, rain, deck reflection and pause share a reusable race mix',()=>{
 const param=()=>({setTargetAtTime(value){assert.ok(Number.isFinite(value));this.value=value}})
 const node=()=>({connections:[],connect(next){this.connections.push(next)}})
 const sources=[]
 let delay,panner
 const ctx={
   currentTime:1,
   createBuffer:(_,n)=>({getChannelData:()=>new Float32Array(n)}),
   createBufferSource(){
     const src={...node(),start(){},playbackRate:param()}
     sources.push(src)
     return src
   },
   createBiquadFilter:()=>({...node(),frequency:param(),Q:{}}),
   createGain:()=>({...node(),gain:param()}),
   createDelay:()=>delay={...node(),delayTime:{}},
   createStereoPanner:()=>panner={...node(),pan:param()}
 }
 const bus=node(),white={},noise=node()
 const mix=roadAudio(ctx,bus,noise,white)
 const voices=sources.length
 const p={v:22,wheelbase:2.4,d:620,x:0}
 const q={v:18,d:626,x:3}
 const r={racers:[p],traffic:[q],track:{key:'kalimalang'}}
 const spray=sources.find(s=>s.buffer===white)
 const gain=src=>src.connections[0].connections[0].gain.value
 mix.update(r,true,'clear',false)
 assert.equal(mix.out.gain.value,1)
 assert.equal(gain(spray),0)
 assert.equal(gain(delay),0)
 assert.ok(panner.pan.value>0)
 q.x=-3
 mix.update(r,true,'storm',false)
 assert.ok(panner.pan.value<0)
 const open=gain(spray)
 p.d=3300
 mix.update(r,true,'storm',false)
 assert.ok(gain(delay)>0)
 assert.ok(gain(spray)>0&&gain(spray)<open)
 r.track={key:'10073,8202-12224,11301',at:()=>({x:180,z:-68})}
 mix.update(r,true,'storm',false)
 assert.ok(gain(delay)>0)
 r.track.at=()=>({x:1380,z:315})
 mix.update(r,true,'storm',false)
 assert.equal(gain(delay),0)
 mix.update(null)
 assert.equal(mix.out.gain.value,0)
 mix.update(r,false,'night-rain',true)
 assert.equal(mix.out.gain.value,1)
 assert.equal(sources.length,voices)
})
