import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {crashEffects} from '../src/crash.js'
import {chassis} from '../src/contact.js'

function setup(traffic=[]){
 const racers=Array.from({length:6},(_,car)=>chassis({
   d:car*12+30,x:0,lean:0,car,v:43,halfLength:2.15,halfWidth:.81
 }))
 const race={t:10,racers,traffic,track:{length:1600,at:(x,z)=>({x,z,a:0})}}
 const scene=new T.Scene()
 const update=crashEffects(scene,race)
 const fire=scene.getObjectByName('Fire and exhaust')
 const smoke=scene.getObjectByName('Engine smoke')
 const metal=scene.getObjectByName('Torn panels')
 return {scene,race,update,fire,smoke,metal}
}

test('boost starts on the exhaust, switches colour on burst and leaves hood view clear',()=>{
 const {race,update,fire,smoke}=setup()
 race.boost=true
 update(.016)
 const {origin,axis,pulse}=fire.geometry.attributes
 const q=race.racers[0]
 assert.ok(origin.getX(0)<q.d-q.halfLength+.01&&origin.getZ(0)>q.x)
 const length=-axis.getX(0)
 assert.ok(length>.8&&pulse.getW(1)===1)
 race.burst=1.2
 update(.016)
 assert.ok(-axis.getX(0)>length&&pulse.getW(1)===0)
 update(.016,true)
 assert.equal(fire.visible||smoke.visible,false)
})

test('rival impact throws burning panels and leaves a moving plume without changing simulation state',()=>{
 const {race,update,fire,smoke,metal}=setup()
 const q=race.racers[1]
 q.crush[3]=.79;q.damage=.71;q.lastHit=race.t
 const before=JSON.stringify(q)
 update(.016)
 assert.ok(fire.visible&&smoke.visible&&metal.visible)
 assert.equal(JSON.stringify(q),before)
 assert.ok(fire.geometry.instanceCount>5)
 q.d+=q.v*.13;race.t+=.13
 update(.13)
 const origin=smoke.geometry.attributes.origin
 assert.ok(origin.getX(1)>origin.getX(0))
 assert.ok(origin.getZ(1)>0)
 race.t+=3
 for(let i=0;i<150;i++)update(1/60)
 assert.ok(!metal.visible&&fire.visible&&smoke.visible)
 const count=fire.geometry.instanceCount
 q.damage=1
 update(.016)
 assert.ok(fire.geometry.instanceCount>count)
})

test('blast handoff avoids duplicate fire and limits smoke under sustained combat',()=>{
 const {race,update,fire,smoke,metal}=setup()
 const q=race.racers[2]
 race.blast={target:2,time:race.t}
 q.lastHit=race.t;q.damage=.45;q.crush[2]=.68
 update(.016)
 assert.ok(!fire.visible&&!metal.visible&&!smoke.visible)
 race.t+=1.21
 update(.016)
 assert.ok(fire.visible&&smoke.visible&&!metal.visible)
 for(const q of race.racers)q.damage=1
 race.boost=true
 for(let i=0;i<240;i++){
   update(1/60)
   for(const mesh of [fire,smoke]){
     const {instanceCount,attributes}=mesh.geometry
     assert.ok(instanceCount>0&&instanceCount<=attributes.origin.count)
     assert.ok(attributes.origin.array.every(Number.isFinite))
   }
 }
})

test('a heavy traffic strike burns from the truck panel and leaves no fire after recycling',()=>{
 const truck=chassis({x:3,d:77,v:24,halfLength:2.98,halfWidth:1.015})
 const {race,update,fire,smoke,metal}=setup([truck])
 truck.lastHit=race.t;truck.damage=.88;truck.crush[0]=.95
 update(.02)
 assert.ok(fire.visible&&smoke.visible&&metal.visible)
 const source=fire.geometry.attributes.origin
 assert.ok(source.getX(0)>truck.d&&source.getZ(0)<truck.x)
 const color=new T.Color()
 metal.getColorAt(0,color)
 assert.equal(color.getHex(),0xffc316)
 truck.d+=927
 chassis(truck)
 for(let i=0;i<150;i++)update(.02)
 assert.ok(!fire.visible&&!smoke.visible&&!metal.visible)
})

test('reduced motion allocates no fire, debris or smoke meshes',t=>{
 const prev=globalThis.matchMedia
 globalThis.matchMedia=()=>({matches:true})
 t.after(()=>{if(prev)globalThis.matchMedia=prev;else delete globalThis.matchMedia})
 const {update,scene}=setup()
 update(.02)
 assert.equal(scene.children.length,0)
})
