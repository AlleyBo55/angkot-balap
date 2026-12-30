import test from 'node:test'
import assert from 'node:assert/strict'
import {battleAudio} from '../src/battleAudio.js'

function fixture(stereo=true){
 const sources=[],pans=[]
 const param=()=>({
   value:0,
   setTargetAtTime(v,t,d){assert.ok(Number.isFinite(v+t+d));this.value=v},
   setValueAtTime(v,t){assert.ok(Number.isFinite(v+t));this.start=v},
   exponentialRampToValueAtTime(v,t){assert.ok(Number.isFinite(v+t)&&v>0);this.value=v}
 })
 const node=()=>({connect(to){this.to=to}})
 function source(){
   const voice={...node(),frequency:param(),playbackRate:param(),
     start(at,offset,length){this.at=at;if(length)this.until=at+length},
     stop(end){this.until=end}}
   sources.push(voice)
   return voice
 }
 const ctx={
   currentTime:10,
   createBuffer:(_,n)=>({getChannelData:()=>new Float32Array(n)}),
   createOscillator:source,createBufferSource:source,
   createGain:()=>({...node(),gain:param()}),
   createBiquadFilter:()=>({...node(),frequency:param(),Q:{}}),
   createStereoPanner:stereo?()=>{const p={...node(),pan:param()};pans.push(p);return p}:undefined
 }
 const out=node(),noise=node(),mix=battleAudio(ctx,out,noise,{})
 const p={d:112,x:0,v:29,gear:3},q={d:110,x:2.9,v:34}
 const r={t:2,racers:[p,q]}
 function tick(enabled=true,gas=true){
   const before=sources.length
   ctx.currentTime=r.t+8
   mix.update(r,gas,false,enabled)
   const batch=sources.slice(before)
   for(const voice of batch){
     assert.ok(voice.until>voice.at&&voice.until<=voice.at+1)
     let v=voice
     while(v&&v!==out)v=v.to
     assert.equal(v,out,'Every voice shares the race mute and pause gain')
   }
   return batch
 }
 return {mix,tick,r,p,q,sources,pans,noise}
}

test('each supply pickup and activation has its own motif, with no replay from snapshots, pause or mute',()=>{
 const {r,mix,tick}=fixture(false)
 const pickups=new Set(),weapons=new Set()
 const motif=batch=>batch.map(n=>n.frequency.start).join(',')
 for(const kind of ['vortex','mines','ram']){
   r.crateEvent={kind,time:++r.t}
   pickups.add(motif(tick()))
   r.crateEvent={...r.crateEvent}
   assert.equal(tick().length,0)
   r.weaponEvent={kind,time:++r.t}
   weapons.add(motif(tick()))
   mix.update(null)
   r.weaponEvent={...r.weaponEvent}
   assert.equal(tick().length,0)
 }
 assert.equal(pickups.size,3)
 assert.equal(weapons.size,3)
 r.weaponEvent={time:++r.t,kind:'ram'}
 assert.equal(tick(false).length,0)
 assert.equal(tick().length,0)
})

test('nearest boost and funnel follow the lane and fall silent without spawning new loops',()=>{
 const {r,mix,tick,p,q,sources,pans,noise}=fixture()
 const [motor,rival]=sources
 const wind=noise.to.to.gain
 const initial=sources.length
 tick()
 const loaded=motor.to.gain.value,rate=motor.playbackRate.value
 assert.ok(loaded>0)
 assert.equal(rival.to.gain.value,0)
 assert.equal(wind.value,0)
 q.attackUntil=3
 const storm={x:-3,d:110,time:1}
 r.vortices=[storm]
 p.v+=1
 tick(true,false)
 assert.ok(motor.to.gain.value<loaded&&motor.playbackRate.value>rate)
 assert.ok(wind.value>0&&rival.to.gain.value>0)
 assert.ok(pans[0].pan.value>0&&pans[1].pan.value<0)
 q.x=-2;storm.x=4
 for(let i=0;i<100;i++)tick()
 assert.ok(pans[0].pan.value<0&&pans[1].pan.value>0)
 assert.equal(sources.length,initial)
 r.t=3.1;storm.d+=90
 tick()
 assert.equal(wind.value,0)
 assert.equal(rival.to.gain.value,0)
 q.slingUntil=5
 tick()
 assert.ok(rival.to.gain.value>0)
 mix.update(null)
 assert.equal(rival.to.gain.value,0)
 assert.equal(motor.to.gain.value,0)
})

test('gear, draft readiness and slingshot trigger on transitions only',()=>{
 const {r,tick,p}=fixture()
 tick()
 p.gear=4
 assert.ok(tick().length)
 assert.equal(tick().length,0)
 r.draftCharge=1
 assert.ok(tick().length)
 r.draftCharge=.99
 tick()
 r.draftCharge=1
 assert.equal(tick().length,0)
 p.slingUntil=4
 assert.ok(tick().length)
 assert.equal(tick().length,0)
})

test('mine alerts respect the lane, arming time and incoming rockets',()=>{
 const {r,tick}=fixture()
 const mine={time:1,x:0,d:109}
 r.mines=[mine]
 assert.equal(tick().length,0)
 mine.d=128;mine.x=4
 assert.equal(tick().length,0)
 mine.x=0;mine.time=3
 assert.equal(tick().length,0)
 r.t=3;r.incoming={}
 assert.equal(tick().length,0)
 r.incoming=null
 assert.ok(tick().length)
 r.t=4
 assert.equal(tick().length,0)
})

test('fresh spatial hits coalesce and wrecks have a distinct metallic tail',()=>{
 const {r,tick,pans}=fixture()
 const wreck={time:1,kind:'wreck',x:-2,d:113}
 r.wrecks=[wreck]
 r.battleHits=[{time:2,kind:'mines',x:3,d:300}]
 assert.equal(tick().length,0)
 r.t=2.3
 r.battleHits=[{time:r.t,kind:'ram',x:3,d:114}]
 const hit=tick()
 assert.ok(hit.length>0&&pans.at(-1).pan.value>0)
 r.t=2.8
 wreck.time=r.t
 r.battleHits=Array.from({length:16},()=>({time:r.t,kind:'vortex',x:3,d:115}))
 const smash=tick()
 assert.ok(smash.length>hit.length&&smash.length<=6)
 assert.ok(pans.at(-1).pan.value<0)
 assert.ok(smash.some(v=>v.until-v.at>.5))
 r.wrecks=[{...wreck}]
 assert.equal(tick().length,0)
 r.t+=.9
 assert.equal(tick().length,0)
})
