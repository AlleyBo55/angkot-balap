import {defineConfig,loadEnv} from 'vite'
import {leaderboard} from './server/leaderboard.js'
import {createRaceServer} from './server/raceRoom.js'
import {guideFiles} from './tools/guide.mjs'

// Guides are normal HTML documents. They don't load the race engine, and
// the play page never has to download street directories or course charts.
const guide={
 name:'bekasi-guide',
 configureServer(server){
   const pages=guideFiles()
   server.middlewares.use((req,res,next)=>{
     const path=req.url.split('?')[0]
     if(!pages.has(path))return next()
     res.setHeader('Content-Type',(path.endsWith('.xml')?'application/xml':path.endsWith('.txt')?'text/plain':'text/html')+'; charset=utf-8')
     res.end(pages.get(path))
   })
 },
 generateBundle(){
   for(const [path,source] of guideFiles()){
     const fileName=path.slice(1)+(path.endsWith('/')?'index.html':'')
     this.emitFile({type:'asset',fileName,source})
   }
 }
}
async function connect(server){
 const db=leaderboard(loadEnv(server.config.mode,process.cwd(),'DATABASE_URL').DATABASE_URL)
 // Use the same origin on desktop and LAN. Each Vite instance owns a
 // separate loopback port, so dev and preview can be open simultaneously.
 if(!server.config.env.VITE_COLYSEUS_URL){
   const races=createRaceServer()
   await races.listen(0,'127.0.0.1')
   const {port}=races.transport.server.address()
   const proxy={'/multiplayer/':{target:'http://127.0.0.1:'+port,ws:true,rewrite:path=>path.slice('/multiplayer'.length)}}
   for(const config of [server.config.server,server.config.preview])config.proxy={...config.proxy,...proxy}
   server.httpServer?.once('close',()=>races.gracefullyShutdown(false))
 }
 server.middlewares.use((req,res,next)=>{
   if(req.url==='/roads.bin')res.setHeader('X-Angkot-Multiplayer','/multiplayer')
   if(req.url.startsWith('/api/'))return db.handle(req,res)
   next()
 })
 server.httpServer?.once('close',db.close)
}
// Rollup already knows the static dependencies of the lazy race module.
// Report real completed resource requests on slow connections without a
// second fetch, service worker, or the overhead of instrumenting the bundle.
function raceFiles(_,context){
  if(!context.bundle)return
  const scene=Object.values(context.bundle).find(c=>c.type==='chunk'&&c.moduleIds.some(id=>id.endsWith('/src/scene.js')))
  if(!scene)throw Error('Race module missing from build')
  const files=new Set()
  function add(chunk){
    if(!chunk||files.has(chunk.fileName)||chunk.isEntry)return
    files.add(chunk.fileName)
    chunk.imports.forEach(name=>add(context.bundle[name]))
  }
  add(scene)
  return [
    {tag:'meta',attrs:{name:'race-files',content:[...files].map(name=>'/'+name).join(' ')}},
    {tag:'meta',attrs:{name:'race-weights',content:[...files].map(name=>context.bundle[name].code.length).join(' ')}}
  ]
}
export default defineConfig({
  plugins:[guide,{name:'race-loading',apply:'build',transformIndexHtml:raceFiles},{name:'local-scores',configureServer:connect,configurePreviewServer:connect}],
  build:{outDir:'dist/client',rollupOptions:{output:{manualChunks(id){
    if(id.includes('node_modules/three/'))return 'three'
    if(id.includes('skyline.json'))return 'skyline'
    if(id.includes('corridor-meshes.json'))return 'corridor'
    if(id.includes('ruko-meshes.json')||id.includes('bekasi-meshes.json'))return 'streets'
    if(id.endsWith('-meshes.json'))return id.split('/').at(-1).slice(0,-12)
    if(id.endsWith('/landmarks.json'))return 'landmarks'
    if(id.endsWith('/rolling.json')||id.endsWith('/street-details.json'))return 'details'
  }}}}
})
