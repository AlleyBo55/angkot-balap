import test from 'node:test'
import assert from 'node:assert/strict'
import {chooseTier,deviceHints,qualityMode,qualityPlan} from '../src/quality.js'
import {storage} from '../src/storage.js'
import {lens} from '../src/lens.js'

test('phones and desktop-mode iPads begin below the desktop maximum',()=>{
 for(const nav of [{platform:'MacIntel',maxTouchPoints:5},{userAgent:'iPhone'},{userAgent:'Android 12'},{userAgentData:{mobile:true}}]){
   const hints=deviceHints({...nav,hardwareConcurrency:10})
   assert.equal(hints.mobile,true)
   assert.equal(chooseTier(hints),'balanced')
 }
 assert.equal(chooseTier(deviceHints({hardwareConcurrency:4,userAgent:'iPad'})),'low')
 assert.equal(chooseTier(deviceHints({hardwareConcurrency:12,platform:'MacIntel',maxTouchPoints:0})),'high')
})
test('power and memory hints work when APIs are restricted or missing',()=>{
 for(const limits of [{saveData:true},{cores:2},{ram:4},{limit:4096},{gpu:'SwiftShader'},{gpu:'Intel HD Graphics 4000'}]){
   assert.equal(chooseTier({cores:12,...limits}),'low')
 }
 assert.equal(chooseTier(deviceHints({},{getParameter(){throw Error('restricted')}})),'balanced')
 storage.setItem('quality','bad')
 assert.equal(qualityMode(),'auto')
})
test('pixel budgets bound high DPI models, rotation and GPU texture limits',()=>{
 for(const [mode,max] of [['low',560000],['balanced',1100000],['high',1600000],['ultra',2100000]]){
   const plan=qualityPlan(mode,{mobile:true})
   for(const wh of [[812,375],[375,812],[2560,1680],[1000,20000],[1,1]]){
     const [x,y]=plan.dimensions(...wh,3,4096)
     assert.ok(x>0&&y>0&&x*y<=max&&x<=4096&&y<=4096)
     assert.deepEqual(plan.dimensions(wh[1],wh[0],3,4096),[y,x])
   }
 }
})
test('isolated spikes are ignored, sustained load reduces resolution and stable play restores it',()=>{
 const auto=qualityPlan('auto',{cores:6})
 const run=(frames,dt)=>{for(let i=0;i<frames;i++)auto.sample(dt)}
 run(40,1/60);run(2,.1);run(5,1);run(120,1/60)
 assert.equal(auto.scale,1)
 run(73,1/30)
 assert.equal(auto.scale,.8)
 run(200,1/30)
 assert.equal(auto.scale,.6)
 run(125,1/60)
 assert.equal(auto.scale,.6)
 run(900,1/60)
 assert.equal(auto.scale,1)
 storage.setItem('quality','high')
 const manual=qualityPlan(qualityMode(),{cores:2})
 for(let i=0;i<160;i++)assert.equal(manual.sample(.04),false)
 assert.equal(manual.tier,'high')
 assert.equal(manual.scale,1)
})

test('Ultra is opt-in, desktop defaults are bounded and touch screens use smaller targets',()=>{
 const desktop={cores:16,ram:16}
 const automatic=qualityPlan('auto',desktop)
 assert.equal(automatic.tier,'high')
 const [w,h]=automatic.dimensions(3840,2160,2)
 assert.ok(w*h<=2700000)
 storage.setItem('quality','ultra')
 const ultra=qualityPlan(qualityMode(),desktop)
 assert.equal(ultra.tier,'ultra')
 assert.deepEqual(ultra.dimensions(3840,2160,2),[3840,2160])
 assert.equal(ultra.shadowSize,4096)
 const tablet=qualityPlan('ultra',{...desktop,mobile:true})
 assert.equal(tablet.shadowSize,2048)
 assert.ok(tablet.probeSize<ultra.probeSize)
 storage.setItem('quality','auto')
})

function traceLens(plan){
 const size=[1920,1080],scene={}
 const gl={getInternalformatParameter:()=>[4,2]}
 let target,passes,samples,relief,filterEdges
 const camera=lens({
   getContext:()=>gl,
   getDrawingBufferSize:v=>v.set(...size),
   setRenderTarget:t=>{target=t},
   render(obj){
     if(obj===scene)samples=target.samples
     else{
       passes++
       if(target===null){
         relief=obj.material.uniforms.relief.value
         filterEdges=obj.material.uniforms.filterEdges.value
       }
     }
   }
 },plan)
 return {
   draw(w,h){
     size[0]=w;size[1]=h;passes=0
     camera.draw(scene,{})
     assert.equal(target,null)
     return {passes,samples,relief}
   },
   get filterEdges(){return filterEdges},
   close:camera.close
 }
}

test('sustained pressure trims effects and then restores them without resizing manual modes',()=>{
 for(const mode of ['auto','high']){
   const plan=qualityPlan(mode,{cores:10})
   const camera=traceLens(plan)
   const size=()=>plan.dimensions(1920,1080)
   const draw=()=>camera.draw(...size())
   const first=draw(),shadow=plan.shadowPeriod,probe=plan.probePeriod
   assert.deepEqual(first,{passes:4,samples:4,relief:true})
   for(let i=0;i<180;i++)plan.sample(1/30)
   assert.equal(plan.pressure,2)
   assert.ok(plan.shadowPeriod>shadow&&plan.probePeriod>probe)
   assert.deepEqual(size(),plan.auto?[1152,648]:[1920,1080])
   assert.deepEqual(draw(),{passes:1,samples:plan.auto?0:4,relief:false})
   for(let i=0;i<900;i++)plan.sample(1/60)
   assert.equal(plan.pressure,0)
   assert.deepEqual(draw(),first)
   camera.close()
 }
})
test('avoid multisampled targets at 4K and on touch devices',()=>{
 for(const mobile of [false,true]){
   const camera=traceLens(qualityPlan('ultra',{mobile}))
   assert.equal(camera.draw(3840,2160).samples,0)
   assert.equal(camera.filterEdges,true)
   assert.equal(camera.draw(1280,720).samples,mobile?0:4)
   assert.equal(camera.filterEdges,mobile)
   camera.close()
 }
})
test('edge filtering reuses the grading pass and yields first under GPU pressure',()=>{
 for(const tier of ['low','balanced','high','ultra']){
   const plan=qualityPlan(tier,{mobile:true})
   const camera=traceLens(plan)
   const first=camera.draw(960,480)
   assert.equal(first.samples,0)
   assert.equal(first.passes,tier==='low'?1:4)
   assert.equal(camera.filterEdges,true)
   for(let i=0;i<55;i++)plan.sample(1/30)
   assert.equal(plan.pressure,1)
   assert.deepEqual(camera.draw(960,480),first)
   assert.equal(camera.filterEdges,false)
   for(let i=0;i<500;i++)plan.sample(1/60)
   assert.deepEqual(camera.draw(960,480),first)
   assert.equal(camera.filterEdges,true)
   camera.close()
 }
})

test('Auto reacts to recurring stutters on a fast display without reacting to an isolated frame',()=>{
 const plan=qualityPlan('auto',{mobile:true,cores:8})
 // Five 120 Hz frames and one 30 Hz frame still average 80 fps.
 for(let i=0;i<108;i++)plan.sample(i%6===5?1/30:1/120)
 assert.equal(plan.pressure,1)
 assert.equal(plan.scale,.8)
 for(let i=0;i<900;i++)plan.sample(1/120)
 assert.equal(plan.scale,1)
})
