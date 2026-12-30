// Exercise the built touch HUD in Chrome. No score is submitted.
import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

const url=new URL(process.argv[2]||'http://127.0.0.1:4173/')
const out=process.argv[3]
if(out)await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--enable-gpu',...(process.platform==='darwin'?['--use-angle=metal']:[])]})
try{
 for(const auto of [true,false]){
   const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,serviceWorkers:'block'})
   const errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   await page.addInitScript(auto=>{
     localStorage.setItem('angkot:automatic',auto?'on':'off')
     localStorage.setItem('angkot:quality','low')
     localStorage.setItem('angkot:radio-auto','off')
   },auto)
   const route='?device=phone&course=kalimalang&car=K02&weather=night-rain&midnight=0'
   await page.goto(url+route+'&sample=alert')
   await page.waitForSelector('#hud.sample #touch')
   await page.evaluate(()=>document.fonts.ready)
   for(const [width,height] of [[320,568],[568,320],[360,800],[390,844],[844,390],[430,932],[932,430],[768,1024],[1024,768],[1366,1024]]){
     await page.setViewportSize({width,height})
     await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))))
     const parts=await page.evaluate(()=>[...document.querySelectorAll('#touch button,#ability,#weapons button')]
       .filter(el=>el.offsetWidth).map(el=>{
         const {left,right,top,bottom,width,height}=el.getBoundingClientRect()
         return {key:el.dataset.key,left,right,top,bottom,width,height}
       }))
     const row=parts.filter(el=>el.bottom===Math.max(...parts.map(el=>el.bottom))).sort((a,b)=>a.left-b.left)
     const where=width+'x'+height+' auto='+auto
     assert.deepEqual(row.map(el=>el.key),['ArrowLeft','ArrowDown','Space','ShiftLeft',...auto?[]:['ArrowUp'],'ArrowRight'],where)
     assert.ok(Math.abs(row[0].left)<.1&&Math.abs(row.at(-1).right-width)<.1,where+' arrows at edges')
     for(const [i,p] of parts.entries()){
       assert.ok(p.width>=44&&p.height>=44&&p.left>=-.1&&p.right<=width+.1&&p.bottom<=height,where+' bounds '+JSON.stringify(p))
       for(const q of parts.slice(i+1))assert.ok(p.left>=q.right||p.right<=q.left||p.top>=q.bottom||p.bottom<=q.top,where+' '+p.key+' overlaps '+q.key)
     }
     if(out&&[320,390,844].includes(width))await page.screenshot({path:out+'/controls-'+width+'-'+(auto?'auto':'manual')+'.jpg',quality:93})
   }
   console.log('10 screen sizes passed, automatic throttle',auto)
   await page.setViewportSize({width:844,height:390})
   await page.goto(url+route)
   await page.locator('#start').tap()
   await page.waitForSelector('#hud:not([hidden]) #touch')
   await page.locator('.race-load').waitFor({state:'detached'})
   const driver=await page.context().newCDPSession(page)
   const fire=(type,...touchPoints)=>driver.send('Input.dispatchTouchEvent',{type,touchPoints})
   const button=k=>page.locator('#touch [data-key="'+k+'"]')
   async function point(k,id){
     const b=await button(k).boundingBox()
     return {x:b.x+b.width/2,y:b.y+b.height/2,id}
   }
   const left=await point('ArrowLeft',1),right=await point('ArrowRight',1)
   const action=auto?'ShiftLeft':'ArrowUp',second=await point(action,2)
   const pressed=async(...keys)=>assert.deepEqual((await page.locator('#touch button.pressed').evaluateAll(els=>els.map(el=>el.dataset.key))).sort(),keys.sort())
   await fire('touchStart',left)
   await fire('touchStart',left,second)
   await pressed('ArrowLeft',action)
   await fire('touchMove',right,second)
   // Chrome coalesces captured motion until the next presentation interval.
   await page.waitForSelector('#touch [data-key=ArrowRight].pressed',{timeout:1400})
   await pressed('ArrowRight',action)
   await fire('touchEnd')
   await pressed()
   await fire('touchStart',right)
   await fire('touchStart',right,await point('ArrowDown',2))
   await pressed('ArrowRight','ArrowDown')
   await fire('touchCancel')
   await pressed()
   if(out){
     if(!auto)await fire('touchStart',second)
     await page.waitForTimeout(4900)
     await page.screenshot({path:out+'/controls-drive-'+(auto?'auto':'manual')+'.jpg',quality:94})
     if(!auto)await fire('touchEnd')
   }
   await page.close()
   assert.deepEqual(errors,[])
   console.log('Right, left, simultaneous pedals, captured drag and cancellation passed')
 }
}finally{await browser.close()}
