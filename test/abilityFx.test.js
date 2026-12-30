import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {abilities,skill} from '../src/abilities.js'
import {abilityFx} from '../src/abilityFx.js'
import * as audio from '../src/audio.js'

function fixture(car,reduced=false){
 const racers=Array.from({length:6},(_,i)=>({car:i?i:car,d:40+i*7,x:1-i*.75,lean:i*.02,v:28,damage:0}))
 const scene=new T.Scene(),quality={tier:'high'}
 const hits=[skill.emp,skill.shock,skill.roadblock].includes(car)?
     racers.slice(1,car===skill.emp?2:6).map(({d,x},i)=>({d,x,i:i+1})):[]
 const r={racers,t:3.4,ability:{time:3,car,d:31,x:1,hits},traffic:[],
   pickups:[{taken:true,d:42,x:-1},{taken:false,d:51,x:3}],
   track:{length:500,at(d,l,out){out.x=d;out.z=l;out.a=0;return out}}}
 const update=abilityFx(scene,r,quality,reduced)
 assert.equal(scene.children.length,1)
 const mesh=scene.children[0],g=mesh.geometry
 const points=()=>Array.from(g.attributes.startWidth.array.subarray(0,4*g.instanceCount))
 return {r,mesh,g,update,points,quality}
}

test('every angkot has a distinct 3D signature in a single reusable draw',()=>{
 const patterns=new Set()
 for(let car=0;car<abilities.length;car++){
   const {mesh,g,r,update,points,quality}=fixture(car)
   const store=g.attributes.startWidth.array
   for(const tier of ['high','balanced','low']){
     quality.tier=tier
     for(const f of [0,.01,.21,.64,.99]){
       r.t=3+f*abilities[car].duration
       const before=JSON.stringify(r)
       update()
       assert.equal(JSON.stringify(r),before)
       assert.ok(mesh.visible&&g.instanceCount>0&&g.instanceCount<g.attributes.startWidth.count)
       assert.equal(store,g.attributes.startWidth.array)
       for(const key of ['startWidth','finishPoint','radiance']){
         const b=g.attributes[key]
         assert.ok(b.array.every(Number.isFinite))
         assert.equal(b.updateRanges[0].count,g.instanceCount*b.itemSize)
       }
       if(f===.21&&tier==='high')patterns.add(JSON.stringify(points()))
     }
   }
   update(true)
   assert.ok(!mesh.visible)
   r.t+=.5
   update()
   assert.equal(g.instanceCount,0)
   r.ability=null
   update()
   assert.ok(!mesh.visible)
 }
 assert.equal(patterns.size,abilities.length)
})

test('reduced motion preserves the active marker without moving effects',()=>{
 for(let car=0;car<abilities.length;car++){
   const {r,update,points,mesh}=fixture(car,true)
   update()
   const outline=points()
   r.t+=.71
   update()
   assert.ok(mesh.visible)
   assert.deepEqual(points(),outline)
 }
})

test('roadblock stays on the original 30 m stretch and EMP tracks the moving target',()=>{
 const wall=fixture(skill.roadblock)
 wall.update()
 const barricade=wall.points().slice(4*6,4*45)
 wall.r.racers[0].d+=40
 wall.update()
 assert.deepEqual(wall.points().slice(4*6,4*45),barricade)
 assert.equal(barricade[0],wall.r.ability.d)
 assert.equal(barricade[26*4],wall.r.ability.d-30)
 const emp=fixture(skill.emp)
 emp.update()
 const before=emp.points()
 emp.r.racers[1].d+=18
 emp.update()
 assert.notDeepEqual(emp.points(),before)
})

test('ability audio plays once per activation, follows mute and has distinct motifs for the full roster',t=>{
 const osc=[]
 const node=()=>({connect(){},start(){},stop(){},frequency:{
   setValueAtTime(f){this.from=f},exponentialRampToValueAtTime(f){this.to=f},setTargetAtTime(){}
 },gain:{setValueAtTime(){},setTargetAtTime(){},exponentialRampToValueAtTime(){}},Q:{}})
 class AudioContext {
   currentTime=2
   sampleRate=44100
   createOscillator(){const v=node();osc.push(v);return v}
   createBufferSource=node
   createBiquadFilter=node
   createGain=node
   createBuffer(_,size){return {getChannelData:()=>new Float32Array(size)}}
 }
 globalThis.AudioContext=AudioContext
 globalThis.window={AudioContext}
 t.after(()=>{delete globalThis.AudioContext;delete globalThis.window})
 audio.wake()
 const cues=new Set()
 for(let car=0;car<abilities.length;car++){
   const {r}=fixture(car)
   r.t=3.01
   const before=osc.length
   audio.sound(r,true)
   audio.sound(r,true)
   assert.equal(osc.length,before+2)
   cues.add(JSON.stringify(osc.slice(-2).map(v=>[v.frequency.from,v.frequency.to])))
 }
 assert.equal(cues.size,abilities.length)
 const {r}=fixture(0)
 r.t=3
 const before=osc.length
 audio.toggle()
 audio.sound(r,true)
 assert.equal(osc.length,before)
 audio.toggle()
})
