import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {installOffer,installHelp} from '../src/install.js'
import {storage} from '../src/storage.js'

const appKey='pwa-installed'
const events=()=>new EventTarget()
function browser({installed=false,nav={}}={}){
 const screen=Object.assign(events(),{matches:installed})
 const win=Object.assign(events(),{
   location:new URL('https://game.example/'),navigator:{userAgent:'Chrome',...nav},
   matchMedia:()=>screen,document:events()
 })
 const state={visible:false,steps:[],win,screen}
 state.offer=installOffer(win,value=>{state.visible=value},(text,done)=>state.steps.push({text,done}))
 state.revisit=()=>{state.offer.home(false);assert.equal(state.visible,false);state.offer.home(true)}
 state.native=prompt=>{
   const e=Object.assign(new Event('beforeinstallprompt',{cancelable:true}),{prompt})
   win.dispatchEvent(e)
   assert.ok(e.defaultPrevented)
   return e
 }
 return state
}
test.beforeEach(()=>storage.removeItem(appKey))

test('dismissal expires only on a real return home, including a back-forward cache visit',()=>{
 const s=browser()
 assert.equal(s.visible,true)
 s.offer.close()
 s.offer.home(true)
 s.native(()=>{})
 assert.equal(s.visible,false)
 s.revisit()
 assert.equal(s.visible,true)
 s.offer.close()
 s.win.dispatchEvent(Object.assign(new Event('pageshow'),{persisted:true}))
 assert.equal(s.visible,true)
 s.offer.close()
 assert.equal(browser().visible,true)
})

test('a native prompt is gesture-triggered, one-shot and cancellation only dismisses this visit',async()=>{
 const s=browser()
 let prompts=0
 const e=s.native(()=>{prompts++})
 e.userChoice=Promise.resolve({outcome:'dismissed'})
 assert.equal(prompts,0)
 await s.offer.install()
 assert.equal(s.visible,false)
 assert.equal(prompts,1)
 s.revisit()
 assert.equal(s.visible,true)
 await s.offer.install()
 assert.equal(prompts,1)
 assert.equal(s.steps.length,1)
})

test('accepted installs, browser installs and standalone launches survive a reload',async()=>{
 for(const kind of ['accept','browser','launch','ios','mode-change']){
   storage.removeItem(appKey)
   const s=browser({installed:kind==='launch',nav:{standalone:kind==='ios'}})
   if(kind==='browser')s.win.dispatchEvent(new Event('appinstalled'))
   if(kind==='mode-change'){s.screen.matches=true;s.screen.dispatchEvent(new Event('change'))}
   if(kind==='accept'){
     s.native(async()=>({outcome:'accepted'}))
     await s.offer.install()
   }
   s.revisit()
   assert.equal(s.visible,false,kind)
   const next=browser()
   assert.equal(next.visible,false,kind)
   next.native(()=>{})
   assert.equal(next.visible,true,'eligible again after removal')
 }
})

test('related-app detection matches only this app and tolerates an unavailable API',async()=>{
 for(const [app,visible] of [
   [{platform:'webapp',url:'/manifest.webmanifest'},false],
   [{platform:'webapp',id:'https://game.example/'},false],
   [{platform:'webapp',url:'https://elsewhere.example/manifest.webmanifest'},true],
   [{platform:'play',id:'/'},true],
   [null,true]
 ]){
   storage.removeItem(appKey)
   const s=browser({nav:{async getInstalledRelatedApps(){if(!app)throw Error('blocked');return [app]}}})
   await new Promise(resolve=>setImmediate(resolve))
   assert.equal(s.visible,visible)
 }
})

test('manual steps alone never mark an install and explicit confirmation persists',async()=>{
 const s=browser({nav:{platform:'MacIntel',maxTouchPoints:5}})
 await s.offer.install()
 assert.match(s.steps[0].text,/Add to Home Screen/)
 assert.equal(storage.getItem(appKey),null)
 s.steps[0].done()
 assert.equal(s.visible,false)
 const next=browser()
 next.native(()=>{})
 assert.equal(next.visible,false)
 assert.match(installHelp({userAgent:'Android'}),/Chrome/)
 assert.match(installHelp({userAgent:'Version Safari',platform:'MacIntel'}),/Add to Dock/)
})

test('a delayed native result cannot close the next menu visit',async()=>{
 const s=browser()
 let resolve
 s.native(()=>new Promise(r=>{resolve=r}))
 const response=s.offer.install()
 s.revisit()
 resolve({outcome:'dismissed'})
 await response
 assert.equal(s.visible,true)
 s.native(()=>{throw Error('unavailable')})
 await s.offer.install()
 assert.equal(s.steps.length,1)
})

test('the standalone manifest has matching regular, maskable and Apple icon sizes',()=>{
 const m=JSON.parse(readFileSync('public/manifest.webmanifest','utf8'))
 assert.equal(m.display,'standalone')
 for(const key of ['start_url','id','scope'])assert.equal(m[key],'/')
 for(const [size,purpose] of [[192,'any'],[512,'any'],[512,'maskable'],[180,'apple']]){
   const src=purpose==='apple'?'/apple-touch-icon.png':m.icons.find(i=>i.purpose===purpose&&i.sizes===size+'x'+size)?.src
   const png=readFileSync('public'+src)
   assert.equal(png.toString('ascii',1,4),'PNG')
   assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[size,size])
 }
})
