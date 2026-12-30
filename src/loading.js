import {storage} from './storage.js'
import {qualityMode} from './quality.js'

// A first download, a visit after the garage and a restart have very
// different costs. Don't show a precise countdown from an unrelated load.
export function waitLabel(elapsed,estimate){
 const passed=Math.floor(elapsed/1000)+'s elapsed'
 if(!Number.isFinite(estimate)||estimate<=elapsed||estimate>180000)return passed
 return passed+' · ~'+Math.ceil((estimate-elapsed)/1000)+'s left'
}
export function moduleProgress(files,entries,weights=[]){
 const done=new Set(entries.map(e=>e.name.split('?')[0]))
 let count=0,total=0,received=0
 files.forEach((path,i)=>{
   const size=weights[i]||1
   total+=size
   if(done.has(path)){count++;received+=size}
 })
 return {count,fraction:total?received/total:0}
}
// File weights describe decoded modules. This estimate covers just the
// download and is shown only with enough completed data to infer a rate.
export function downloadHint(ms,fraction){
 if(ms<1100||fraction<.1||fraction>=1)return ''
 const left=ms*(1-fraction)/fraction
 return left>1000&&left<120000?'~'+Math.ceil(left/1000)+'s for assets':''
}
export function sceneFiles(){
 const files=(document.querySelector('meta[name=race-files]')?.content||'').split(' ').filter(Boolean).map(f=>new URL(f,location.href).href)
 const weights=(document.querySelector('meta[name=race-weights]')?.content||'').split(' ').map(Number)
 return {files,weights}
}
export function loadingScreen(warm,guide='',forecast=''){
 const key='load-ms-'+qualityMode()+(warm?'-warm':'-first')
 const estimate=Number(storage.getItem(key))
 const start=performance.now()
 const {files,weights}=sceneFiles()
 const root=document.createElement('section')
 root.className='race-load'
 root.setAttribute('aria-label','Loading race')
 root.innerHTML=`
 <div class="load-inner">
   <img src="/art/logo.svg" alt="Angkot Balap" class="load-logo">
   <div class="load-status"><div><small>Preparing race${forecast?' · '+forecast:''}</small>
     <h2>Bekasi</h2></div><b>0%</b></div>
   <div class="load-meter" role="progressbar" aria-label="Race preparation" aria-valuemin="0" aria-valuemax="100"><i></i></div>
   <div class="load-row"><span role="status"></span><span class="load-time"></span></div>
   ${guide}
   <button type="button">Cancel</button>
 </div>`
 const app=document.querySelector('#app')
 app.inert=true
 document.body.append(root)
 const find=s=>root.querySelector(s)
 const meter=find('.load-meter'),bar=find('i'),number=find('b'),stage=find('[role=status]'),clock=find('.load-time')
 const button=find('button')
 const abort=new AbortController()
 const {signal}=abort
 let value=0,updated=0,visible=true,downloadStart
 function cancel(){
   if(signal.aborted||!visible)return
   abort.abort()
   button.disabled=true
   stage.textContent='Returning to menu…'
 }
 button.onclick=cancel
 function set(percent,label){
   if(!visible||signal.aborted||percent<value)return
   if(percent===5)downloadStart=performance.now()
   value=percent
   number.textContent=percent+'%'
   bar.style.transform='scaleX('+percent/100+')'
   meter.setAttribute('aria-valuenow',String(percent))
   stage.textContent=label
   if(percent>=45)clock.textContent=waitLabel(performance.now()-start,estimate)
 }
 function refresh(){
   if(!visible||signal.aborted)return
   const elapsed=performance.now()-start
   clock.textContent=waitLabel(elapsed,estimate)
   if(value>=5&&value<44&&files.length){
     const {count,fraction}=moduleProgress(files,performance.getEntriesByType?.('resource')??[],weights)
     if(count>updated){
       updated=count
       set(5+Math.round(fraction*38),'Loading 3D assets · '+count+' / '+files.length)
     }
     const hint=downloadHint(performance.now()-downloadStart,fraction)
     if(hint&&elapsed>=estimate)clock.textContent=Math.floor(elapsed/1000)+'s elapsed · '+hint
   }
 }
 const timer=setInterval(refresh,250)
 set(1,'Loading street map')
 refresh()
 // A frame followed by a task gives the browser a paint opportunity before
 // synchronous geometry creation, even on a warm dynamic import.
 function step(percent,label,paint=true){
   set(percent,label)
   if(!paint)return
   return new Promise((resolve,reject)=>{
     const next=()=>signal.aborted?reject(signal.reason):resolve()
     if(signal.aborted||document.hidden)next()
     else requestAnimationFrame(()=>setTimeout(next,0))
   })
 }
 return {
   element:root,signal,cancel,step,
   title(name){find('h2').textContent=name},
   async wait(promise){
     if(signal.aborted)throw signal.reason
     let stop
     try{
       return await Promise.race([promise,new Promise((_,reject)=>{
         stop=()=>reject(signal.reason)
         signal.addEventListener('abort',stop,{once:true})
       })])
     }finally{signal.removeEventListener('abort',stop)}
   },
   close(success=false){
     if(!visible)return
     visible=false
     clearInterval(timer)
     app.inert=false
     root.remove()
     if(success&&!signal.aborted){
       const ms=performance.now()-start
       if(ms<180000)storage.setItem(key,Math.round(ms))
     }
   }
 }
}
