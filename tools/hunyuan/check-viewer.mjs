// node tools/hunyuan/check-viewer.mjs play/Hunyuan [optional-directory-for-previews]
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {mkdir,readdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const input=resolve(process.argv[2]||'play/Hunyuan')
const shots=process.argv[3]
if(shots)await mkdir(shots,{recursive:true})

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--mute-audio',...(process.platform==='darwin'?['--use-angle=metal']:[])]})
try{
 const page=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true,reducedMotion:'reduce',offline:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,500))})
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('External request '+r.url())})
 // Measure the real GPU calls. Ignore the cached shadow target and the
 // two-triangle tyre contact planes. Also handle unindexed GLBs.
 await page.addInitScript(()=>{
   window.calls=[]
   const gl=WebGL2RenderingContext.prototype
   for(const [key,length,instances] of [['drawElementsInstanced',1,4],['drawArraysInstanced',2,3]]){
     const draw=gl[key]
     gl[key]=function(...args){
       if(args[length]>6&&!this.getParameter(this.FRAMEBUFFER_BINDING))calls.push([args[length]/3,args[instances]])
       return draw.apply(this,args)
     }
   }
 })
 const wait=async()=>{
   await page.waitForFunction(()=>!document.querySelector('#message').textContent.startsWith('Loading'))
   assert.deepEqual(errors,[])
   assert.equal(await page.locator('#message').textContent(),'')
   // Allow time for the renderer and observer callbacks to settle.
   await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))))
   return page.evaluate(()=>calls.splice(0))
 }
 const snap=async name=>{if(shots)await page.screenshot({path:join(shots,name+'.png')})}
 const metrics=()=>page.evaluate(()=>[Number(document.querySelector('#copies').textContent),Number(document.querySelector('#tris').textContent.replaceAll(',',''))])
 await page.goto(pathToFileURL(join(input,'Fleet.html')).href)
 const files=(await readdir(input)).filter(f=>/\.glb$/i.test(f)).map(f=>f.slice(0,-4))
 const vehicles=await page.locator('option').evaluateAll(xs=>xs.map(x=>x.value))
 assert.ok(vehicles.length)
 assert.deepEqual([...vehicles].sort(),files.sort())
 for(const [index,id] of vehicles.entries()){
   if(index)await page.selectOption('#vehicle',id)
   const draw=(await wait()).at(-1)
   assert.ok(draw&&draw[0]>0&&draw[1]===1,'Expected single vehicle draw for '+id)
   assert.deepEqual(await metrics(),[1,draw[0]])
   await snap(id)
 }
 if(vehicles.length>1)await page.selectOption('#vehicle',vehicles[0])
 await wait()
 const [,triangles]=await metrics()
 await page.getByText('Fleet',{exact:true}).tap()
 await wait()
 assert.deepEqual(await metrics(),[5,5*triangles])
 await snap('fleet')
 await page.locator('canvas').press('ArrowRight')
 assert.deepEqual(await wait(),[[triangles,5]],'Expected one draw call for all five vehicles')
 assert.deepEqual(await wait(),[],'Viewer should be idle between interactions')
 await page.setViewportSize({width:390,height:844})
 await wait()
 assert.deepEqual(await metrics(),[3,3*triangles])
 await snap('phone')
 await page.getByText('Clay',{exact:true}).tap()
 assert.deepEqual(await wait(),[[triangles,3]])
 await snap('clay')
 assert.deepEqual(errors,[])
 console.log('Verified '+vehicles.length+' GLBs offline, desktop and mobile instancing, material switch and idle rendering')
}finally{await browser.close()}
