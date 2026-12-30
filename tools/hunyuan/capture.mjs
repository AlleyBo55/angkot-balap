// Run from kalimalang. Intercept the isolated page locally, including all art
// requests. No vehicle data is sent to a server or added to the game bundle.
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {createServer} from 'node:http'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {cars} from '../../src/sim.js'

const compiled=await build({entryPoints:['tools/hunyuan/source.js'],bundle:true,format:'iife',write:false,minify:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--mute-audio',...(process.platform==='darwin'?['--use-angle=metal']:[])]})
const contours=process.argv.includes('--contours')
const out=contours?'.tools/hy3d/contours':'.tools/hy3d/input'
const errors=[]
const server=createServer(async(req,res)=>{
 const path=req.url
 if(path==='/')return res.writeHead(200,{'Content-Type':'text/html'}).end('<script src="/run.js"></script>')
 if(path==='/run.js')return res.writeHead(200,{'Content-Type':'text/javascript'}).end(compiled.outputFiles[0].contents)
 if(path==='/favicon.ico')return res.writeHead(204).end()
 if(/^\/art\/[\w.-]+\.(?:webp|png|svg|jpg)$/.test(path)){
   try{return res.end(await readFile(join('public',path)))}catch{}
 }
 errors.push('Unexpected asset '+path)
 res.writeHead(404).end()
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
try{
 const page=await browser.newPage({serviceWorkers:'block'})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,500))})
 await page.goto('http://127.0.0.1:'+server.address().port+'/',{timeout:90000})
 if(errors.length)throw Error(errors.join('\n'))
 const ids=process.argv.slice(2).filter(arg=>arg!=='--contours')
 const all=[...cars.map(c=>c.id),'avanza','canter','pickup','gran-max','wagon']
 for(const id of ids.length?ids:all){
   const dir=join(out,id)
   const {input,panels,finish,...meta}=await page.evaluate(args=>window.capture(...args),[id,contours])
   if(errors.length)throw Error(errors.join('\n'))
   await mkdir(dir,{recursive:true})
   await writeFile(join(dir,'input.png'),Buffer.from(input,'base64'))
   await writeFile(join(out,'finish.rgba'),Buffer.from(finish))
   meta.panels=[]
   for(const [i,{color,orm,...info}] of panels.entries()){
     await writeFile(join(dir,i+'-color.png'),Buffer.from(color,'base64'))
     if(orm)await writeFile(join(dir,i+'-orm.png'),Buffer.from(orm,'base64'))
     meta.panels.push(info)
   }
   await writeFile(join(dir,'camera.json'),JSON.stringify(meta,null,2))
   console.log(id,meta.size.map(v=>v.toFixed(3)))
 }
}finally{server.close();await browser.close()}
