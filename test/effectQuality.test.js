import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {combatFx} from '../src/combatFx.js'
import {crashEffects} from '../src/crash.js'
import {tyreSmoke} from '../src/tyreSmoke.js'
import {chassis} from '../src/contact.js'

function fixture(){
 const scene=new T.Scene(),quality={tier:'high'}
 const racers=Array.from({length:6},(_,car)=>chassis({
   car,d:10+car*12,x:0,v:28,halfWidth:.8,halfLength:2,mass:1
 }))
 const models=racers.map(()=>new T.Group())
 const track={length:2000,calls:0,at(d,l,out){
   this.calls++
   out.x=d;out.a=0;out.z=l
   return out
 }}
 const race={racers,t:4,track}
 const combat=combatFx(scene,race,models,false,quality)
 const crash=crashEffects(scene,race,quality)
 return {get:name=>scene.getObjectByName(name),race,quality,combat,crash}
}

test('rocket wake reuses world samples and changes budgets without replacing meshes',()=>{
 const {get,race,quality,combat}=fixture()
 const trail=Array.from({length:43},(_,i)=>[race.t-(42-i)/120,18+i,2,2.4])
 race.rocket={d:60,x:2,y:2.4,time:race.t-.46,trail}
 const before=JSON.stringify(race.rocket)
 const smoke=get('Rocket smoke'),fire=get('Rocket flash')
 const buffer=smoke.geometry.attributes.origin.array
 assert.ok(get('Roket').isMesh)
 assert.equal(smoke.material.uniforms.puff.value,get('Engine smoke').material.uniforms.grain.value)
 assert.ok(smoke.material.uniforms.puff.value.userData.prewarm)
 const counts=[]
 for(const tier of ['high','balanced','low']){
   quality.tier=tier
   combat()
   counts.push(smoke.geometry.instanceCount)
   assert.ok(smoke.visible&&fire.visible)
   assert.equal(buffer,smoke.geometry.attributes.origin.array)
   race.track.calls=0
   combat()
   assert.equal(race.track.calls,1)
 }
 assert.ok(counts[0]>counts[1]&&counts[1]>counts[2]&&counts[2]>0)
 assert.equal(JSON.stringify(race.rocket),before)
 race.rocket=null
 combat()
 assert.ok(!fire.visible&&!smoke.visible&&!get('Rocket FX').visible)
})

test('all budgets preserve interception cues, lane warnings and explosion cleanup',()=>{
 const {get,race,quality,combat}=fixture()
 const smoke=get('Rocket smoke'),fire=get('Rocket flash')
 for(const tier of ['low','balanced','high']){
   quality.tier=tier
   race.incoming={time:race.t-.5,duration:1.8,x:.25}
   combat()
   const strip=get('Klakson dodge lane')
   assert.ok(strip.visible&&strip.geometry.attributes.position.array.every(Number.isFinite))
   race.incoming=null
   race.counterBlast={time:race.t-.17,d:10,x:0,y:1.6,blocked:true,trail:[]}
   combat()
   assert.ok(!strip.visible&&fire.visible&&!smoke.visible)
   race.counterBlast=null
   race.blast={time:race.t-.23,d:20,x:0,y:1.2,target:1,side:1,trail:[]}
   combat()
   assert.ok(smoke.visible&&fire.visible)
   for(const mesh of [smoke,fire]){
     const g=mesh.geometry
     assert.ok(g.instanceCount>0&&g.instanceCount<=g.attributes.origin.count)
     assert.ok(g.attributes.origin.array.every(Number.isFinite))
   }
   race.blast=null
   combat()
   assert.ok(!smoke.visible&&!fire.visible)
 }
})

test('moderate bumps leave a short local puff, heavy impacts shed bounded debris',()=>{
 const {get,race,quality,crash}=fixture()
 const smoke=get('Engine smoke'),panels=get('Torn panels'),glass=get('Lens fragments')
 const sparks=get('Impact sparks')
 assert.ok(sparks.instanceColor&&!sparks.visible)
 race.hit={type:'RIVAL',force:.38,d:10,xRoad:0,end:1,x:1,v:22}
 crash(0)
 assert.ok(smoke.visible&&!panels.visible&&!glass.visible)
 assert.equal(smoke.geometry.attributes.origin.getX(0),12)
 for(let i=0;i<45;i++)crash(1/60)
 assert.ok(!smoke.visible&&!sparks.visible)
 for(let i=0;i<8;i++){
   race.hit={...race.hit,force:.97}
   crash(0)
 }
 assert.ok(panels.count>10&&glass.count>24&&sparks.count>26)
 quality.tier='low'
 crash(1/60)
 assert.ok(panels.count>0&&panels.count<=10)
 assert.ok(glass.count>0&&glass.count<=24)
 assert.ok(sparks.count>0&&sparks.count<=26)
 quality.tier='high'
 for(let i=0;i<160;i++)crash(1/60)
 assert.ok(!panels.visible&&!glass.visible&&!sparks.visible&&!smoke.visible)
})

test('a burning fleet adjusts smoke and flame counts on a live quality change',()=>{
 const {get,race,quality,crash}=fixture()
 for(const q of race.racers)q.damage=.94
 const before=JSON.stringify(race.racers)
 const fire=get('Fire and exhaust'),smoke=get('Engine smoke')
 const counts=[]
 for(const tier of ['high','balanced','low']){
   quality.tier=tier
   for(let i=0;i<120;i++)crash(1/60)
   assert.ok(fire.visible&&smoke.visible)
   counts.push(fire.geometry.instanceCount+smoke.geometry.instanceCount)
 }
 assert.ok(counts[0]>counts[1]&&counts[1]>counts[2])
 assert.equal(JSON.stringify(race.racers),before)
})

test('drift and launch use one bounded tyre layer separate from the hood view',()=>{
 const {race,quality}=fixture(),scene=new T.Scene()
 const update=tyreSmoke(scene,race,quality)
 assert.equal(scene.children.length,1)
 const mesh=scene.getObjectByName('Tyre smoke')
 assert.ok(mesh.geometry.isInstancedBufferGeometry&&!mesh.visible)
 race.launch=1
 update(1/30)
 const origin=mesh.geometry.attributes.origin
 assert.ok(mesh.visible&&mesh.geometry.instanceCount===2)
 assert.ok(origin.getZ(0)*origin.getZ(1)<0)
 assert.ok(origin.getX(1)<race.racers[0].d)
 race.launch=0
 race.drift=true
 const before=JSON.stringify(race.racers)
 for(const [tier,limit] of [['high',18],['low',6],['balanced',11]]){
   quality.tier=tier
   for(let i=0;i<100;i++)update(1/60)
   assert.ok(mesh.geometry.instanceCount>0&&mesh.geometry.instanceCount<=limit)
   assert.equal(origin,mesh.geometry.attributes.origin)
 }
 assert.equal(JSON.stringify(race.racers),before)
 update(.016,true)
 assert.ok(!mesh.visible&&mesh.geometry.instanceCount===0)
 race.drift=false;race.flash=.4
 update(.016)
 assert.ok(mesh.visible)
 race.flash=0
 update(.6)
 assert.ok(!mesh.visible&&mesh.geometry.instanceCount===0)
})

test('tyre smoke respects reduced motion without allocating a mesh',t=>{
 const previous=globalThis.matchMedia
 globalThis.matchMedia=()=>({matches:true})
 t.after(()=>{if(previous)globalThis.matchMedia=previous;else delete globalThis.matchMedia})
 const scene=new T.Scene()
 tyreSmoke(scene,{drift:true})(.03)
 assert.equal(scene.children.length,0)
})

test('rain spray follows both rear contacts above a flyover and clears on a seek',()=>{
 const {race,quality}=fixture(),scene=new T.Scene(),p=race.racers[0]
 race.racers=[p] // Isolate the player's two contacts from the shared fleet layer.
 quality.climate={wet:.91,deckHeight:{value:6.1}}
 const update=tyreSmoke(scene,race,quality)
 const batch=scene.getObjectByName('Tyre smoke')
 const {origin,pulse}=batch.geometry.attributes
 p.v=3;update(1/60)
 assert.ok(!batch.visible)
 p.v=16;update(1/30)
 assert.ok(batch.visible&&batch.geometry.instanceCount===2)
 assert.ok(origin.getZ(0)*origin.getZ(1)<0)
 const initial=pulse.getY(0)
 p.v=38
 for(let i=0;i<30;i++)update(1/60)
 assert.ok(pulse.getY(batch.geometry.instanceCount-1)>initial)
 assert.ok(origin.getY(0)>6.1)
 assert.equal(scene.children.length,1)
 p.d+=125;quality.climate.deckHeight.value=0
 update(1/60)
 assert.equal(batch.geometry.instanceCount,1)
 assert.ok(origin.getY(0)<.4&&origin.getX(0)>130)
 p.lift=1;update(.5)
 assert.ok(!batch.visible)
})

test('projectile, warning, exhaust and bouncing debris share the sloped road datum',()=>{
 const {race,get,combat,crash}=fixture()
 const deck=d=>7+.04*d
 race.track.at=(x,z,out={})=>Object.assign(out,{x,y:deck(x),z,a:0,grade:.04})
 race.incoming={time:race.t-.1,duration:1.8,x:0}
 combat()
 const strip=get('Klakson dodge lane').geometry.attributes.position
 for(let i=0;i<strip.count;i++)assert.ok(Math.abs(strip.getY(i)-deck(strip.getX(i))-.041)<1e-5)
 race.incoming=null
 race.rocket={d:46,x:0,y:2.1,time:race.t-.1,trail:[[race.t-.01,45,0,2.1],[race.t,46,0,2.1]]}
 combat()
 assert.equal(get('Roket').position.y,deck(46)+2.1)
 race.rocket=null
 race.blast={d:46,x:0,y:1.12,time:race.t-.18,target:1,side:1}
 combat()
 const wave=get('Rocket FX').children.find(o=>o.geometry?.isRingGeometry||o.geometry?.type==='RingGeometry')
 assert.equal(wave.position.y,deck(46)+.065)
 const normal=new T.Vector3(0,0,1).applyQuaternion(wave.quaternion)
 assert.ok(Math.abs(normal.x/normal.y+.04)<1e-6)
 race.boost=true
 race.hit={type:'RIVAL',force:.98,d:10,xRoad:0,end:1,x:1,v:30}
 const pose=new T.Matrix4()
 for(let i=0;i<100;i++){
   crash(1/60)
   const jets=get('Fire and exhaust').geometry.attributes.origin
   assert.ok(jets.getY(0)>deck(jets.getX(0)))
   for(const name of ['Impact sparks','Lens fragments','Torn panels']){
     const parts=get(name)
     if(!i)assert.ok(parts.count>0)
     for(let j=0;j<parts.count;j++){
       parts.getMatrixAt(j,pose)
       assert.ok(pose.elements[13]>=deck(pose.elements[12]),name)
     }
   }
 }
})

test('ballistic flashes use world velocities and the smoke tile packs isolated spray droplets',()=>{
 const {race,get,combat}=fixture()
 race.blast={d:36,x:0,y:1.2,time:race.t-.12,target:2,side:1}
 combat()
 const mesh=get('Rocket flash'),{origin,flow}=mesh.geometry.attributes
 const rgba=mesh.material.uniforms.puff.value.image.data
 const droplets=rgba.filter((a,i)=>i%4===3&&a>70)
 assert.ok(droplets.length>80&&droplets.length<rgba.length/20)
 const first=Array.from({length:mesh.geometry.instanceCount},(_,i)=>i)
   .find(i=>flow.getX(i)>0)
 assert.ok(first>0&&flow.getW(first)===0&&flow.getW(0)>.5)
 const x=origin.getX(first),vy=flow.getY(first)
 race.t+=.01;combat()
 assert.ok(origin.getX(first)>x&&flow.getY(first)<vy)
})

test('spray stays above the sloping contact patch and tyre slip increases its intensity',()=>{
 const {race,quality}=fixture(),p=race.racers[0]
 race.racers=[p]
 quality.climate={wet:.92}
 race.track.at=(x,z,out)=>Object.assign(out,{x,y:6+.09*x,z,a:0,grade:.09})
 const scene=new T.Scene(),update=tyreSmoke(scene,race,quality)
 const batch=scene.getObjectByName('Tyre smoke')
 const {origin,pulse,axis}=batch.geometry.attributes
 update(.032)
 const opacity=pulse.getY(1)
 p.slide=7;p.lean=-.13
 update(.044)
 assert.ok(pulse.getY(batch.geometry.instanceCount-1)>opacity)
 for(let i=0;i<batch.geometry.instanceCount;i++){
   assert.ok(Math.abs(origin.getY(i)-axis.getY(i)-6-.09*origin.getX(i))<1e-5)
   assert.ok(pulse.getW(i)<0)
 }
})

test('wet traffic and rivals share the player draw and respect broken tail lamps',()=>{
 const {race,quality}=fixture(),scene=new T.Scene()
 const [player,rival,traffic]=race.racers
 race.racers=[player,rival];race.traffic=[traffic]
 quality.climate={wet:.91,night:true}
 traffic.car=undefined;traffic.braking=true;traffic.crush[2]=.81
 const update=tyreSmoke(scene,race,quality)
 const mesh=scene.getObjectByName('Tyre smoke'),{origin,axis}=mesh.geometry.attributes
 const before=JSON.stringify(race.racers)
 update(.01,true)
 assert.equal(scene.children.length,1)
 const high=mesh.geometry.instanceCount
 assert.ok(high>4&&high<=12)
 let broken=false,lit=false
 for(let i=0;i<high;i++){
   if(origin.getX(i)<26)continue
   if(origin.getZ(i)<0)broken ||= axis.getX(i)===0
   else lit ||= axis.getX(i)>0
 }
 assert.ok(broken&&lit)
 quality.tier='low';update(.01,true)
 assert.ok(mesh.geometry.instanceCount>0&&mesh.geometry.instanceCount<=4)
 assert.equal(JSON.stringify(race.racers),before)
 rival.v=0;traffic.d+=800
 update(.01,true)
 assert.equal(mesh.visible,false)
})
