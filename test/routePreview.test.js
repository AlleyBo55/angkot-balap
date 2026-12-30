import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'
import {network,presets} from '../src/routes.js'
import {cars} from '../src/sim.js'
import {viewpoint} from '../src/geography.js'
import shots from '../src/streetPhotos.json' with {type:'json'}

const data=readFileSync(new URL('../public/roads.bin',import.meta.url))
const streets=network(data.buffer.slice(data.byteOffset,data.byteOffset+data.length))
const custom=streets.route(['Custom route',[6100,7850],[8420,8180],'Start','Finish'])
const courses=[...presets.map(streets.route),custom]
const {outputFiles}=await build({entryPoints:['src/routePreview.js'],write:false,bundle:true,format:'esm',loader:{'.css':'empty'}})
const {routePreview,previewModel}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))

test('presets and a user-drawn line preview the selected angkot all the way to the finish',()=>{
 assert.ok(custom.length>=500)
 for(const [i,route] of courses.entries()){
   const car=(i*2+1)%cars.length
   const {race,seek,path}=previewModel(route,car)
   const player=race.racers[0]
   assert.equal(player.car,car)
   assert.equal(race.racers.length,1)
   assert.equal(race.zones.length+race.pickups.length,0)
   assert.equal(race.track.key,route.key)
   assert.ok(path.length>100)
   const start=seek(-8)
   assert.equal(start.fraction,0)
   const pass=seek(route.length*.66)
   const traffic=race.traffic.map(v=>v.d)
   const end=seek(route.length+3)
   assert.equal(end.fraction,1)
   assert.ok(Number.isFinite(end.cx+end.cy))
   assert.equal(player.d,route.length)
   assert.equal(player.v,0)
   if(route.closed)assert.ok(Math.hypot(start.cx-end.cx,start.cy-end.cy)<.001)
   assert.deepEqual(seek(route.length*.66),pass)
   assert.deepEqual(race.traffic.map(v=>v.d),traffic)
   assert.equal(player.x,0)
   assert.ok(race.traffic.every(v=>Math.abs(v.x-player.x)>3))
 }
})

function harness(t){
 class Field extends EventTarget{
   isConnected=true
   style={setProperty(){}}
   classList=new Set()
   attrs={}
   setAttribute(k,v){this.attrs[k]=v}
   replaceChildren(){this.empty=true}
   click(){this.onclick()}
   focus(){this.focused=true}
 }
 const host=new Field(),nodes=new Map(),frames=new Map()
 host.classList.remove=host.classList.delete
 host.querySelector=name=>{
    if(!nodes.has(name))nodes.set(name,new Field())
    return nodes.get(name)
 }
 let id=0
 globalThis.requestAnimationFrame=f=>{frames.set(++id,f);return id}
 globalThis.cancelAnimationFrame=i=>frames.delete(i)
 globalThis.ResizeObserver=class{observe(){} disconnect(){}}
 globalThis.matchMedia=()=>({matches:false})
 globalThis.document=new Field()
 globalThis.window=new Field()
 document.querySelector=()=>null
 t.after(()=>{for(const key of ['window','document','requestAnimationFrame','cancelAnimationFrame','matchMedia','ResizeObserver'])delete globalThis[key]})
 const tick=now=>{for(const [i,frame] of [...frames]){frames.delete(i);frame(now)}}
 return {host,frames,tick,$:host.querySelector}
}
const loaded=()=>new Promise(resolve=>setImmediate(resolve))

test('3D preview progresses, pauses, scrubs, rewinds, and disposes exactly once',async t=>{
 const {host,frames,tick,$}=harness(t)
 let game,closed=0,draws=0
 const view=routePreview(host,custom,4,async()=>({
   drive(scene,race,canal){
     game=race
     assert.equal(scene,$('.rp-scene'))
     assert.equal(canal,false)
     return {draw(dt,hood,reverse,survey){draws++;assert.equal(survey,'street')},close(){closed++}}
   }
 }),()=>view.close())
 await loaded()
 tick(16);tick(116)
 assert.equal(draws,2)
 const player=game.racers[0]
 assert.ok(Math.abs(player.d-2.4)<.0001)
 $('.rp-speed').click();tick(216)
 assert.ok(Math.abs(player.d-7.2)<.0001)
 $('.rp-toggle').click();tick(316)
 assert.equal(frames.size,0)
 const range=$('input')
 range.value=custom.length
 range.oninput();tick(416)
 assert.equal(player.d,custom.length)
 assert.equal($('.rp-toggle').attrs['aria-label'],'Replay preview')
 $('.rp-toggle').click();tick(516)
 assert.equal(player.d,0)
 assert.ok(frames.size)
 window.dispatchEvent(Object.assign(new Event('keydown'),{code:'Escape'}))
 view.close()
 assert.equal(frames.size,0)
 assert.equal(closed,1)
 assert.ok(host.empty)
})

test('leaving the preview while loading cannot steal the canvas from the next scene',async t=>{
 const {host,frames}=harness(t)
 let opened=false
 const view=routePreview(host,courses[0],0,async()=>({drive(){opened=true}}))
 view.close()
 await loaded()
 assert.equal(opened,false)
 assert.equal(frames.size,0)
})

test('a graphics error preserves animated route and seek controls and signals settings',async t=>{
 const {host,$,tick}=harness(t)
 let settings=0
 window.addEventListener('angkot-graphics-error',()=>settings++)
 t.mock.method(console,'warn',()=>{})
 const view=routePreview(host,courses[0],0,async()=>({drive(){throw Error('WebGL unavailable')}}))
 await loaded()
 tick(0);tick(100)
 assert.equal(settings,1)
 assert.ok(host.classList.has('rp-mapOnly'))
 assert.ok(+$('input').value>0)
 view.close()
})

test('a lost WebGL context releases the renderer and preserves map playback',async t=>{
 const {host,$,tick}=harness(t)
 let closed=0
 const view=routePreview(host,courses[0],0,async()=>({drive:()=>({draw(){},close(){closed++}})}))
 await loaded()
 tick(0)
 window.dispatchEvent(new CustomEvent('angkot-graphics-error',{detail:'lost'}))
 assert.ok(host.classList.has('rp-mapOnly'))
 tick(100)
 assert.ok(+$('input').value>0)
 view.close()
 assert.equal(closed,1)
})

test('jump to a real landmark on each course, pause, then return to the street',async t=>{
 const {host,$,tick}=harness(t)
 for(const route of courses.slice(0,presets.length)){
   let shot,sky
   const view=routePreview(host,route,0,async()=>({
     drive(_s,_r,_c,weather){sky=weather;return {draw(_d,_h,_rev,cam){shot=cam},close(){}}}
   }),()=>{},{metres:85,weather:'citylight'})
   await loaded()
   tick(1)
   assert.equal(+$('input').value,85)
   assert.equal(sky,'citylight')
   const select=$('.rp-landmark')
   select.value='0';select.onchange();tick(2)
   assert.ok(shot.focus.name)
   assert.equal(+$('input').value,Math.max(0,shot.focus.d-60))
   $('.rp-toggle').click();tick(3)
   assert.equal(shot,'street')
   view.close()
 }
})

test('each preset has a local, credited photo near the route and facing along it',()=>{
 const notice=readFileSync('public/NOTICE.txt','utf8')
 for(const route of courses.slice(0,presets.length)){
   assert.ok(shots[route.key]?.length,route.name)
   let previous=-1
   for(const shot of shots[route.key]){
     const {point,heading}=viewpoint(route,shot.d)
     const [lat,lon]=point.split(',').map(Number)
     assert.ok(shot.d>previous&&shot.d<=route.length)
     previous=shot.d
     assert.ok(Math.hypot(shot.lat-lat,shot.lon-lon)*111320<20,route.name+' '+shot.id)
     if(shot.heading!==null)assert.ok(Math.abs((shot.heading-heading+540)%360-180)<20)
     assert.ok(notice.includes('https://api.kartaview.org/2.0/photo/'+shot.id))
     assert.equal(shot.file,'/art/kv-'+shot.id+'.jpg')
     assert.equal(readFileSync('public'+shot.file).readUInt16BE(0),0xffd8)
   }
 }
})

test('street photos load only on request, seek and return paused with a current panorama link',async t=>{
 const {host,$,tick}=harness(t)
 const route=courses[0]
 let camera
 const view=routePreview(host,route,0,async()=>({drive:()=>({draw(_dt,_hood,_reverse,shot){camera=shot},close(){}})}),()=>{},{metres:3180})
 await loaded()
 tick(0)
 assert.equal($('.rp-gallery img').src,undefined)
 $('.rp-photos').click()
 tick(100)
 assert.equal(+$('input').value,3300)
 assert.ok(host.classList.has('rp-showPhoto'))
 assert.equal($('.rp-gallery img').src,'/art/kv-950262682.jpg')
 $('.rp-later').click()
 tick(300)
 assert.equal(+$('input').value,3850)
 $('.rp-earlier').click()
 $('.rp-return').click()
 tick(500);tick(700)
 assert.equal($('.rp-gallery').hidden,true)
 assert.equal(camera,'survey')
 assert.equal(+$('input').value,3300)
 assert.equal($('.rp-pano').href,viewpoint(route,3300).pano)
 $('.rp-toggle').click()
 tick(750);tick(850)
 assert.equal(camera,'street')
 $('.rp-pano').click()
 assert.equal($('.rp-pano').href,viewpoint(route,+$('input').value).pano)
 assert.equal($('.rp-toggle').attrs['aria-label'],'Play preview')
 view.close()
})

test('Bekasi Kota links open the hospital and stadium cameras on the left side',async t=>{
 const {host,$,tick}=harness(t)
 for(const [slug,d] of [['rs-mitra-keluarga-bekasi',1711],['stadion-patriot-candrabhaga',2019]]){
   let camera
   const view=routePreview(host,courses[5],0,async()=>({
     drive:()=>({draw(dt,hood,rev,shot){camera=shot},close(){}})
   }),()=>{},{landmark:slug})
   await loaded()
   tick(0)
   assert.equal(camera.focus.d,d)
   assert.ok(camera.focus.x<0)
   assert.equal(+$('input').value,d-60)
   assert.equal($('.rp-toggle').attrs['aria-label'],'Play preview')
   view.close()
 }
})
