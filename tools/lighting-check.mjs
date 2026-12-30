// Render the real race, including the mirror camera and the startup HDR bake.
// All instrumentation is inside this test's esbuild bundle. No online assets.
import {build} from 'esbuild'
import {createServer} from 'node:http'
import {chromium} from 'playwright'
import {mkdir,readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const out=process.argv[2]||'art/validation/light'
const cases=[
 [0,0,'clear','high',4],[0,841,'rain','low',3],[0,4685,'night-rain','high',4],
 [1,1140,'gloom','low',1],[2,520,'night','balanced',5],[3,240,'hot','balanced',2],
 [3,1820,'night-fog-rain','low',6],[4,1090,'citylight','high',7],[5,2390,'storm','low',9,true],
 [5,2565,'night-rain','high',10],[6,550,'horror','low',11],[7,260,'night-fog','balanced',0],
 [8,1220,'horror-rain','high',8],[9,800,'midnight','ultra',12],[0,180,'storm','high',4]
]
const {outputFiles}=await build({bundle:true,format:'iife',minify:true,write:false,stdin:{resolveDir:process.cwd(),contents:`
import * as T from 'three'
import {network,raceRoutes} from './src/routes.js'
import {cars,newRace,tick} from './src/sim.js'
import {drive} from './src/scene.js'
import {storage} from './src/storage.js'
const net=fetch('/roads.bin').then(r=>r.arrayBuffer()).then(network)
const bake=T.PMREMGenerator.prototype.fromScene
let peak,bakes
T.PMREMGenerator.prototype.fromScene=function(...args){
 const target=bake.apply(this,args)
 const {width,height}=target,bytes=new Uint16Array(width*height*4)
 this._renderer.readRenderTargetPixels(target,0,0,width,height,bytes)
 for(let i=0;i<bytes.length;i+=4)peak=Math.max(peak,T.DataUtils.fromHalfFloat(bytes[i+1]))
 bakes++
 return target
}
window.frame=async([index,d,weather,tier,vehicle])=>{
 peak=bakes=0
 storage.setItem('quality',tier)
 const course=(await net).route(raceRoutes[index])
 const race=newRace(course,vehicle,weather==='midnight')
 for(const q of [...race.racers,...race.traffic])q.d+=d
 const world=drive(document.body,race,course.key==='kalimalang',weather)
 await world.prepare()
 // Use a moving race, not the locked starting camera.
 for(let i=0;i<560;i++)tick(race,{gas:true},1/120)
 for(let i=0;i<12;i++){
   tick(race,{gas:true},1/60)
   world.draw(1/60,false)
   await new Promise(requestAnimationFrame)
 }
 const canvas=document.querySelector('canvas'),gl=canvas.getContext('webgl2')
 const {climate}=world.quality
 window.closeRace=world.close
 return {course:course.key,car:cars[vehicle].id,bakes,peak,mirror:climate.planar?.sheetGain.value||0,
   wet:climate.wet>0,speed:race.racers[0].v,float:!!gl.getExtension('EXT_color_buffer_float'),error:gl.getError()}
}
`}})
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--mute-audio',...(process.platform==='darwin'?['--use-angle=metal']:[])]})
const serve=createServer(async(req,res)=>{
 const path=req.url
 if(path==='/')return res.writeHead(200,{'Content-Type':'text/html'}).end('<style>body{margin:0;width:100vw;height:100vh}canvas{display:block;width:100%;height:100%}</style><body><script src="/scene.js"></script>')
 if(path==='/scene.js')return res.writeHead(200,{'Content-Type':'text/javascript'}).end(outputFiles[0].contents)
 if(path==='/favicon.ico')return res.writeHead(204).end()
 if(path==='/roads.bin'||/^\/art\/[\w.-]+$/.test(path)){
   try{return res.end(await readFile('public'+path))}catch{}
 }
 res.writeHead(404).end()
})
try{
 await new Promise(resolve=>serve.listen(0,'127.0.0.1',resolve))
 const page=await browser.newPage({serviceWorkers:'block'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error'||/GL_INVALID/.test(m.text()))errors.push(m.text().slice(0,850))})
 await page.goto('http://127.0.0.1:'+serve.address().port+'/',{timeout:90000})
 assert.deepEqual(errors,[])
 for(const sample of cases){
   const [,,weather,tier,,portrait]=sample
   await page.setViewportSize(portrait?{width:406,height:721}:{width:1088,height:612})
   const stats=await page.evaluate(row=>window.frame(row),sample)
   console.log(JSON.stringify({weather,tier,...stats}))
   assert.deepEqual(errors,[])
   assert.equal(stats.error,0)
   assert.ok(stats.speed>0)
   assert.equal(stats.mirror,Number(stats.wet))
   assert.equal(stats.bakes,Number(stats.float))
   if(stats.float)assert.ok(Number.isFinite(stats.peak)&&stats.peak>(weather==='clear'?1:.002))
   await page.screenshot({path:out+'/'+stats.course+'-'+weather+'.jpg',quality:95})
   await page.evaluate(()=>window.closeRace())
 }
}finally{serve.close();await browser.close()}
