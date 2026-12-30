import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const worker=readFileSync(new URL('../public/sw.js',import.meta.url),'utf8')
const origin='https://game.test',entry='index-DFbD-lV2.js'
const script='/assets/'+entry,style='/assets/index-CJDKUFlU.css',scene='/assets/scene-D_jM9Y4L.js'
const shell='<meta name="offline-menu" content="1"><meta name="race-files" content="'+scene+'">'+
 '<script type="module" crossorigin src="'+script+'"></script><link rel="stylesheet" href="'+style+'">'
const types={json:'application/json',js:'text/javascript',css:'text/css',bin:'application/octet-stream',
 woff2:'font/woff2',webp:'image/webp',svg:'image/svg+xml',jpg:'image/jpeg'}
function file(path){
 const body=path==='/offline.json'?JSON.stringify({html:shell}):path===style?'url(/assets/barlow-latin-Aa1_2345.woff2)':path
 return new Response(body,{headers:{'Content-Type':types[path.split('.').pop()],'ETag':'a'}})
}
function offline(){throw Error('Offline')}

// Exercise the actual classic worker with isolated caches and no real network.
function game(){
 const listeners={},stores=new Map(),calls=[],writes=[]
 const state={stores,calls,writes,network:file,claimed:false}
 const caches={
   async open(key){
     if(!stores.has(key))stores.set(key,new Map())
     return {async put(path,data){
       if(state.full)throw Error('Quota exceeded')
       writes.push(path)
       stores.get(key).set(path,data.clone())
     }}
   },
   async match(path,{cacheName}){return stores.get(cacheName)?.get(path)?.clone()},
   async keys(){return [...stores.keys()]},
   async delete(key){return stores.delete(key)}
 }
 const self={location:new URL('/sw.js?v='+entry,origin),clients:{claim(){state.claimed=true}},
   addEventListener(type,fn){listeners[type]=fn}}
 async function fetch(req,options){
   const path=typeof req==='string'?req:new URL(req.url).pathname
   calls.push({path,options})
   return state.network(path)
 }
 runInNewContext(worker,{self,caches,fetch,Response,URL})
 state.dispatch=async(type,path='/',options={})=>{
   let response
   const pending=[]
   listeners[type]({
     request:{url:new URL(path,origin).href,method:'GET',...options,headers:new Headers(options.headers)},
     respondWith(promise){response=promise},waitUntil(promise){pending.push(promise)}
   })
   const result=await response
   await Promise.all(pending)
   return result
 }
 state.get=(path,options)=>state.dispatch('fetch',path,options)
 state.home=(path='/')=>state.get(path,{mode:'navigate'})
 return state
}

test('install warms only the static menu and starts the game without a race download',async()=>{
 const sw=game()
 await sw.dispatch('install')
 assert.deepEqual(sw.calls.map(c=>c.path).sort(),['/offline.json',script,style,'/roads.bin',
   '/art/logo.svg','/art/sprint.jpg','/art/midnight.jpg','/icon.svg','/assets/barlow-latin-Aa1_2345.woff2'].sort())
 assert.ok(sw.calls.every(c=>c.options.credentials==='omit'&&c.options.redirect==='error'))
 const live='<meta name="race-radio" content="updated">'
 sw.network=()=>new Response(live,{headers:{'Content-Type':'text/html'}})
 assert.equal(await (await sw.home()).text(),live)
 sw.network=()=>new Response('maintenance',{status:503})
 assert.equal((await sw.home()).status,503)
 sw.network=offline
 for(const path of ['/','/index.html'])assert.equal(await (await sw.home(path)).text(),shell)
 for(const path of [script,style,'/roads.bin','/art/logo.svg'])assert.equal((await sw.get(path)).status,200)
 assert.match((await sw.home()).headers.get('Content-Type'),/^text\/html/)
 assert.ok(!sw.writes.includes('/')&&!sw.writes.includes('/index.html'))
})

test('missing, mismatched, dynamic or incomplete menu leaves a retry link instead of a broken app',async()=>{
 for(const html of [shell.replace('offline-menu','other'),shell.replace(entry,'index-12345678.js'),
   shell+'<meta name="race-radio">',shell]){
   const sw=game()
   sw.network=path=>path==='/offline.json'?Response.json({html}):offline()
   await sw.dispatch('install')
   sw.network=offline
   const reply=await sw.home()
   assert.equal(reply.status,503)
   assert.match(await reply.text(),/Try again/)
   assert.ok(!sw.writes.includes('/offline.html'))
 }
})

test('bypasses private links, APIs, streaming, non-game pages and cross-origin requests entirely',async()=>{
 const sw=game()
 for(const path of ['/api/start','/api/leaderboard?route=x','/api/radio','/api/duel','/multiplayer/room',
   '/radio/track.mp3','/devices.js','/sw.js','/','/offline.html','/offline.json','/assets/main.js','/assets/scene-12345678.js?owner',
   'https://elsewhere.test'+script]){
   assert.equal(await sw.get(path),undefined,path)
 }
 for(const path of ['/?admin','/?playlist=example','/owner','/devices.html',script]){
   assert.equal(await sw.home(path),undefined,path)
 }
 for(const options of [{method:'POST'},{method:'HEAD'},{cache:'no-store'},{headers:{Range:'bytes=0-10'}},
   {headers:{Authorization:'Bearer example'}},{headers:{Accept:'text/event-stream'}},{destination:'audio'}]){
   assert.equal(await sw.get(script,options),undefined)
 }
 assert.equal(sw.calls.length+sw.stores.size,0)
})

test('hashed chunks stay warm while unversioned maps and artwork refresh without duplicate writes',async()=>{
 const sw=game()
 await sw.get(scene)
 await sw.get(scene)
 assert.equal(sw.calls.length,1)
 await sw.get(scene,{cache:'reload'})
 assert.equal(sw.calls.length,2)
 for(const path of ['/roads.bin','/art/angkot.webp']){
   await sw.get(path)
   await sw.get(path)
 }
 assert.deepEqual(sw.writes,[scene,'/roads.bin','/art/angkot.webp'])
 sw.network=()=>new Response('updated',{headers:{'Content-Type':'image/webp',ETag:'b'}})
 assert.equal(await (await sw.get('/art/angkot.webp')).text(),'updated')
 sw.network=offline
 assert.equal(await (await sw.get('/art/angkot.webp')).text(),'updated')
 await assert.rejects(sw.get('/art/mikro.webp'),/Offline/)
})

test('errors and sensitive or invalid responses are never stored, and full caches cannot break a download',async()=>{
 const sw=game()
 for(const [status,headers] of [[404,{}],[206,{}],[200,{'Cache-Control':'private'}],
   [200,{'Cache-Control':'no-store'}],[200,{Vary:'Cookie'}],[200,{'Content-Type':'text/html'}]]){
   sw.network=()=>new Response('body',{status,headers:{'Content-Type':'text/javascript',...headers}})
   assert.equal((await sw.get(scene)).status,status)
 }
 sw.full=true
 sw.network=file
 assert.equal(await (await sw.get(scene)).text(),scene)
 assert.equal(sw.writes.length,0)
})

test('activation removes only older game caches and claims the first menu for runtime downloads',async()=>{
 const sw=game()
 await sw.dispatch('install')
 const [current]=sw.stores.keys()
 sw.stores.set('angkot-balap-game-1-index-12345678.js',new Map())
 sw.stores.set('other-app',new Map())
 await sw.dispatch('activate')
 assert.deepEqual([...sw.stores.keys()],[current,'other-app'])
 assert.ok(sw.claimed)
})
