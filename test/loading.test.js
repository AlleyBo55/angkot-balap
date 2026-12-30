import test from 'node:test'
import assert from 'node:assert/strict'
import {loadingScreen,waitLabel,moduleProgress,downloadHint} from '../src/loading.js'
import {garageEstimate,garageLoading} from '../src/garageLoading.js'
import {finishTextures,raceManager,raceTexture,uploadRaceTextures} from '../src/raceAssets.js'
import {storage} from '../src/storage.js'

test('garage estimates use measured transfer progress and allow time for the first frame',()=>{
 assert.equal(garageEstimate(300,.3,5000),5000)
 assert.equal(garageEstimate(2300,.02,0),0)
 const total=garageEstimate(2000,.5,0)
 assert.equal(waitLabel(2000,total),'2s elapsed · ~3s left')
 assert.equal(waitLabel(3000,total),'3s elapsed · ~2s left')
 assert.equal(waitLabel(7200,total),'7s elapsed')
})

test('garage timings stay separate from race loads, failed previews and early exits',async t=>{
 const parts={},root={
   querySelector(s){return parts[s]??={style:{},setAttribute(){}}},
   remove(){this.removed=true}
 }
 const host={append(){},setAttribute(){this.busy=true},removeAttribute(){this.busy=false}}
 globalThis.document={hidden:true,createElement:()=>root,querySelector:()=>null}
 const key='garage-ms-auto-first'
 t.after(()=>{delete globalThis.document;storage.removeItem(key);storage.removeItem('garage-ms-auto-paint')})
 storage.setItem(key,6000)
 const loading=garageLoading(host,false)
 try{
   loading.select('K01',false)
   assert.match(parts['.load-time'].textContent,/s left/)
   loading.select('JAK06',false)
   assert.equal(parts.strong.textContent,'JAK06')
   await loading.prepare()
   loading.update('paint')
   assert.equal(parts.b.textContent,'90%')
   assert.equal(host.busy,true)
   loading.update('failed')
   assert.equal(host.busy,false)
   assert.equal(storage.getItem(key),'6000')
   loading.select('K01',false)
   loading.update('paint')
 }finally{loading.close()}
 assert.ok(root.removed&&!host.busy)
 assert.equal(storage.getItem('garage-ms-auto-switch'),null)
 assert.equal(storage.getItem('garage-ms-auto-paint'),null)
 assert.equal(storage.getItem('load-ms-auto-first'),null)
})

test('module progress counts unique finished requests and excludes unrelated resources',()=>{
 const files=['https://test/scene.js','https://test/a.js']
 const entries=['scene.js','scene.js','logo.svg','a.js?v=3'].map(f=>({name:'https://test/'+f}))
 assert.equal(moduleProgress(files,entries).count,2)
 assert.equal(moduleProgress(files,entries.slice(0,3)).count,1)
 assert.equal(moduleProgress(files,[]).count,0)
 assert.equal(moduleProgress(files,entries.slice(0,3),[25,75]).fraction,.25)
 assert.equal(downloadHint(2000,.25),'~6s for assets')
 assert.equal(downloadHint(100,.25),'')
 assert.equal(downloadHint(7000,.01),'')
 assert.equal(downloadHint(3000,1),'')
 assert.equal(waitLabel(2120,0),'2s elapsed')
 assert.equal(waitLabel(2120,7050),'2s elapsed · ~5s left')
 assert.equal(waitLabel(8030,7050),'8s elapsed')
})
test('only outstanding images delay the first frame, including across warm restarts',async()=>{
 const results=[]
 raceManager.itemStart('sky')
 raceManager.itemStart('paint')
 raceManager.itemEnd('sky')
 raceManager.itemStart('street')
 const promise=finishTextures((i,n)=>results.push([i,n]))
 raceManager.itemEnd('paint')
 raceManager.itemEnd('street')
 await promise
 assert.deepEqual(results,[[1,2],[2,2]])
 await finishTextures()
 raceManager.itemStart('optional')
 await finishTextures(undefined,1)
 raceManager.itemEnd('optional')
 await finishTextures()
})
test('loader blocks race input, handles cancellation and stores durations only on success',async t=>{
 const parts={},app={inert:false}
 const root={
   setAttribute(){},remove(){this.removed=true},
   querySelector(s){return parts[s]??={style:{},setAttribute(){}}}
 }
 globalThis.document={
   hidden:true,body:{append(){root.removed=false}},createElement:()=>root,
   querySelector:s=>s==='#app'?app:null
 }
 t.after(()=>{delete globalThis.document})
 const aborted=loadingScreen(false)
 try{
   assert.ok(app.inert)
   await aborted.step(53,'Grid')
   await aborted.step(45,'Stale event')
   assert.equal(parts.b.textContent,'53%')
   const download=aborted.wait(new Promise(()=>{}))
   parts.button.onclick()
   await assert.rejects(download,{name:'AbortError'})
   await assert.rejects(aborted.step(100,'Race'),{name:'AbortError'})
 }finally{aborted.close()}
 assert.equal(storage.getItem('load-ms-auto-first'),null)
 assert.ok(!app.inert&&root.removed)
 const warm=loadingScreen(true)
 try{
   assert.equal(await warm.wait(Promise.resolve('ok')),'ok')
   await warm.step(100,'Ready')
   assert.equal(parts.b.textContent,'100%')
 }finally{warm.close(true)}
 assert.ok(storage.getItem('load-ms-auto-warm')!==null)
 assert.ok(!app.inert&&root.removed)
})


test('shared race images decode before upload, using the same UV orientation as paint and signs',async t=>{
 const bitmap={width:128,height:64}
 let args,received
 const keep=Object.getOwnPropertyDescriptor(globalThis,'createImageBitmap')
 t.after(()=>{
   if(keep)Object.defineProperty(globalThis,'createImageBitmap',keep)
   else delete globalThis.createImageBitmap
 })
 globalThis.createImageBitmap=async (blob,options)=>{args=options;return bitmap}
 const paint=raceTexture('data:image/png;base64,AA==',texture=>{received=texture})
 await finishTextures(undefined,1000)
 assert.equal(received,paint)
 assert.equal(paint.image,bitmap)
 assert.equal(args.imageOrientation,'flipY')
 assert.equal(args.premultiplyAlpha,'none')
 const uploads=[],warm={userData:{prewarm:true}}
 const scene={environment:paint,traverse(visit){
   visit({material:{map:paint,uniforms:{effect:{value:warm}}}})
   visit({material:{map:{isRenderTargetTexture:true}}})
   visit({material:{map:paint,uniforms:{effect:{value:warm}}}})
 }}
 await uploadRaceTextures(scene,{initTexture:t=>uploads.push(t)},async()=>{})
 assert.deepEqual(uploads,[paint,warm])
})
