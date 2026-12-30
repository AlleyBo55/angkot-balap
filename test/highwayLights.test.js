import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {afterglow} from '../src/afterglow.js'
import {lens} from '../src/lens.js'
import {lights} from '../src/nightTraffic.js'

function setup(n=1,reduced=false){
 const scene=new T.Scene(),quality={tier:'high'}
 const racers=Array.from({length:n},(_,car)=>({car,v:48,d:9*car,x:0,crush:[0,0,0,0]}))
 const models=racers.map(()=>new T.Group())
 const race={t:0,racers,midnight:true}
 const draw=afterglow(scene,models,race,reduced,quality)
 function advance(dt){
   race.t+=dt
   racers.forEach((q,i)=>{q.d+=dt*q.v;models[i].position.z=-q.d})
   draw()
 }
 return {race,models,quality,draw,advance,scene,mesh:scene.children[0]}
}

test('tail streaks follow the scaled moving hatch and a broken lens no longer emits',()=>{
 const {race,models,draw,advance,mesh}=setup()
 const model=models[0],hatch=model.userData.hatch=new T.Group()
 model.scale.set(.84,.95,.91)
 model.rotation.set(.12,-.35,.24)
 hatch.position.set(.012,-.04,-.09)
 hatch.rotation.y=.054
 advance(0)
 advance(1/60)
 const {attributes,drawRange}=mesh.geometry
 const [,,,x,y,z]=lights.van
 const expected=new T.Vector3(-x,y,z).applyMatrix4(hatch.matrix).applyMatrix4(model.matrix)
 const current=new T.Vector3().fromBufferAttribute(attributes.position,2)
 assert.ok(current.distanceTo(expected)<.00001)
 const count=drawRange.count
 draw()
 assert.equal(drawRange.count,count,'paused draw keeps the same history')
 race.racers[0].crush[2]=.8
 draw()
 assert.equal(drawRange.count,count/2)
 race.racers[0].crush[3]=1
 draw()
 assert.equal(mesh.visible,false)
})

test('the shutter trims trails by elapsed time at 24 to 240 FPS and resets on a cut',()=>{
 const lengths=[]
 for(const fps of [24,60,120,240]){
   const {advance,mesh,draw}=setup()
   for(let i=0;i<fps/4;i++)advance(1/fps)
   const g=mesh.geometry,points=g.attributes.position
   const end=g.drawRange.count/2-1
   lengths.push(points.getZ(g.index.getX(end))-points.getZ(0))
   draw(true)
   assert.equal(mesh.visible,false)
   advance(1/fps)
   assert.equal(mesh.visible,false)
   advance(1/fps)
   assert.ok(mesh.visible)
   advance(.5)
   assert.equal(mesh.visible,false)
 }
 assert.ok(lengths[0]>1&&Math.max(...lengths)-Math.min(...lengths)<.0001)
})

test('turbo, braking and six sets of lamps share a bounded draw across quality levels',()=>{
 const {race,quality,scene,mesh,advance}=setup(6)
 const p=race.racers[0],g=mesh.geometry,buffer=g.attributes.position.array
 for(let i=0;i<30;i++)advance(1/120)
 assert.equal(scene.children.length,1)
 const full=g.drawRange.count
 quality.tier='low'
 advance(1/120)
 const low=g.drawRange.count
 quality.pressure=2
 advance(1/120)
 const solo=g.drawRange.count
 assert.ok(full>low&&low>solo&&solo>0)
 p.turbo=1
 advance(1/120)
 assert.ok(g.drawRange.count>solo)
 assert.ok(g.attributes.color.array.some((v,i)=>i%3===2&&v>1))
 p.turbo=0;p.v=13
 advance(.02)
 assert.equal(mesh.visible,false)
 p.braking=true
 advance(.02);advance(.02)
 assert.ok(mesh.visible)
 assert.equal(buffer,g.attributes.position.array)
 assert.ok(buffer.every(Number.isFinite))
 assert.equal(setup(6,true).scene.children.length,0)
})

test('highway light sweep uses existing lens passes and respects motion and frame pressure',()=>{
 for(const tier of ['low','balanced','high','ultra']){
   const quality={tier},point=new T.Vector2(0,0)
   const game={t:1,racers:[{v:55,turbo:1}],midnight:true}
   let passes=0,uniforms
   const fx=lens({
     getDrawingBufferSize:p=>p.set(800,600),setRenderTarget(){},
     render(o){if(o.isMesh){passes++;uniforms=o.material.uniforms}}
   },quality)
   fx.update(.02,game,false,point,point)
   fx.draw(new T.Scene(),{})
   assert.equal(passes,tier==='low'?1:4)
   assert.equal(uniforms.highway.value,1)
   fx.update(.02,game,true,point,point)
   assert.equal(uniforms.highway.value,0)
   fx.update(.02,game,false,point,null)
   assert.equal(uniforms.highway.value,0)
   quality.pressure=2
   fx.update(.02,game,false,point,point)
   assert.equal(uniforms.highway.value,0)
   fx.close()
 }
})
