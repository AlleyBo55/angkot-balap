// Use the same local Playwright install as street-check.mjs. This measures
// browser presentation intervals in a moving game, not GPU query time.
import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

const port=Number(process.argv[2]||4173),out=process.argv[3]
assert.ok(Number.isInteger(port)&&port>0&&port<=65535)
if(out)await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--mute-audio',...(process.platform==='darwin'?['--use-angle=metal']:[])]})
try{
 for(const [width,height,touch,quality] of [[1366,768,false,'auto'],[844,390,true,'auto'],[844,390,true,'low']]){
   const page=await browser.newPage({serviceWorkers:'block',hasTouch:touch,isMobile:touch,deviceScaleFactor:touch?2:1,viewport:{width,height}})
   const errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240))})
   // Measure the browser's presentation cadence without the game, including
   // any refresh-rate cap imposed by the browser or the device's power plan.
   const blankFps=await page.evaluate(async()=>{
     const frame=()=>new Promise(requestAnimationFrame)
     const start=await frame()
     let end=start
     for(let i=0;i<45;i++)end=await frame()
     return +(45000/(end-start)).toFixed(1)
   })
   await page.addInitScript(q=>{
     localStorage.setItem('angkot:quality',q)
     localStorage.setItem('angkot:radio-auto','off')
   },quality)
   await page.goto(`http://127.0.0.1:${port}/?course=kalimalang&midnight=0&weather=night-rain&car=K02`)
   await page.waitForSelector('#garage')
   const start=Date.now()
   await page.locator('#start').click()
   await page.waitForSelector('#hud:not([hidden])')
   await page.locator('.race-load').waitFor({state:'detached'})
   const loadMs=Date.now()-start
   await page.keyboard.down('w')
   await page.waitForTimeout(3350)
   const stats=await page.evaluate(async()=>{
     const frame=()=>new Promise(requestAnimationFrame)
     const el=document.querySelector('#world canvas'),gl=el.getContext('webgl2')
     const times=[]
     let previous=await frame()
     for(let i=0;i<240;i++){
       const next=await frame()
       times.push(next-previous)
       previous=next
     }
     times.sort((a,b)=>a-b)
     return {pixels:[el.width,el.height],p50:+times[120].toFixed(2),p95:+times[228].toFixed(2),
       fps:+(240000/times.reduce((a,b)=>a+b,0)).toFixed(1),over25ms:times.filter(t=>t>25).length,
       kmh:Number(document.querySelector('#speed').innerText),contextLost:gl.isContextLost()}
   })
   console.log(JSON.stringify({quality,width,height,touch,loadMs,blankFps,...stats}))
   if(out)await page.screenshot({path:`${out}/race-${width}-${quality}.jpg`,quality:93})
   await page.close()
   assert.deepEqual(errors,[])
   assert.ok(stats.kmh>0&&!stats.contextLost)
 }
}finally{await browser.close()}
