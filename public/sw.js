// v is Vite's hashed entry filename. Keep the previous worker in charge of
// open games until its clients close, then retire only this game's caches.
const prefix='angkot-balap-game-'
const entry=new URL(self.location.href).searchParams.get('v')
const version=prefix+'3-'+entry
const menu='/offline.html'
const bundle=/^\/assets\/[\w-]+-[\w-]{8}\.(?:js|css|woff2?)$/
const artwork=/^\/art\/[\w-]+\.(?:webp|png|jpg|svg)$/
const types={
 js:/^(?:text|application)\/javascript$/,css:/^text\/css$/,woff:/^font\/woff$/,woff2:/^font\/woff2$/,
 webp:/^image\/webp$/,png:/^image\/png$/,jpg:/^image\/jpeg$/,svg:/^image\/svg\+xml$/,
 json:/^application\/json$/,bin:/^application\/octet-stream$/
}
function safe(path,response){
 const h=response.headers
 return response.status===200&&!response.redirected&&!h.has('Content-Range')&&
   !/private|no-store/i.test(h.get('Cache-Control'))&&!/\*|cookie|authorization/i.test(h.get('Vary'))&&
   types[path.split('.').pop()].test((h.get('Content-Type')||'').split(';')[0].trim())
}

// Only the build's anonymous copy can become the fallback. Never save live
// HTML or follow redirects to a sign-in page. Ignore the large race-files
// metadata list and warm just the menu, map and small presentation assets.
async function prepare(){
 const cache=await caches.open(version)
 const get=path=>fetch(path,{credentials:'omit',redirect:'error'})
 // The host redirects .html URLs and may decorate navigations. Request
 // the static menu as data and reconstruct a document only for offline use.
 const page=await get('/offline.json')
 if(!safe('/offline.json',page))return
 const {html}=await page.json()
 if(typeof html!=='string')return
 if(!html.includes('<meta name="offline-menu" content="1">')||html.includes('name="race-radio"'))return
 const files=[...html.matchAll(/(?:src|href)="(\/assets\/index-[\w-]{8}\.(?:js|css))"/g)].map(m=>m[1])
 if(!files.includes('/assets/'+entry)||!files.some(f=>f.endsWith('.css')))return
 const extras=new Set(['/art/logo.svg','/art/sprint.jpg','/art/midnight.jpg','/icon.svg'])
 async function warm(path){
   const response=await get(path)
   if(!safe(path,response))throw Error('Menu asset unavailable')
   if(path.endsWith('.css')){
     const css=await response.clone().text()
     for(const [font] of css.matchAll(/\/assets\/barlow-[\w-]+\.woff2/g))extras.add(font)
   }
   await cache.put(path,response)
 }
 await Promise.all([...files,'/roads.bin'].map(warm))
 await cache.put(menu,new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8'}}))
 await Promise.allSettled([...extras].map(warm))
}
self.addEventListener('install',event=>event.waitUntil(prepare().catch(()=>{})))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 try{
   const keys=await caches.keys()
   await Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==version).map(k=>caches.delete(k)))
 }catch{}
 await self.clients.claim()
})()))

async function cached(path){
 try{return await caches.match(path,{cacheName:version})}catch{}
}
async function save(path,copy){
 try{await (await caches.open(version)).put(path,copy)}catch{}
}
async function navigate(request){
 try{return await fetch(request)}catch{
   return await cached(menu)||new Response(
     '<!doctype html><meta name="viewport" content="width=device-width"><title>Angkot Balap</title>'+
     '<body style="background:#06091c;color:white;font:1.2em system-ui;padding:8%"><h1>Angkot Balap</h1>'+
     '<p>Reconnect to load the game.</p><a style="color:#ffd13a" href="/">Try again</a>',
     {status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})
 }
}
function unchanged(hit,response){
 if(!hit)return false
 const tag=response.headers.get('ETag')
 if(tag)return hit.headers.get('ETag')===tag
 const modified=response.headers.get('Last-Modified')
 return modified&&hit.headers.get('Last-Modified')===modified&&
   hit.headers.get('Content-Length')===response.headers.get('Content-Length')
}
async function asset(event,path){
 const request=event.request,hit=await cached(path)
 // Only content-hashed bundles can skip the network. In particular the map
 // response can advertise the local multiplayer endpoint, which may change.
 if(hit&&bundle.test(path)&&request.cache!=='reload'&&request.cache!=='no-cache')return hit
 let response
 try{response=await fetch(request)}catch(error){
   if(hit)return hit
   throw error
 }
 if(safe(path,response)&&!unchanged(hit,response)){
   event.waitUntil(save(path,response.clone()))
 }
 return response
}
self.addEventListener('fetch',event=>{
 const r=event.request
 if(r.method!=='GET'||r.cache==='no-store'||r.cache==='only-if-cached'||
    r.headers.has('Authorization')||r.headers.has('Range')||
    r.destination==='audio'||r.destination==='video'||r.headers.get('Accept')?.includes('text/event-stream'))return
 const url=new URL(r.url),path=url.pathname
 if(url.origin!==self.location.origin||url.search)return
 if(r.mode==='navigate'){
   if(path==='/'||path==='/index.html')event.respondWith(navigate(r))
 }else if(path==='/roads.bin'||path==='/icon.svg'||bundle.test(path)||artwork.test(path)){
   event.respondWith(asset(event,path))
 }
})
