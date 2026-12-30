import {moduleProgress,sceneFiles,waitLabel} from './loading.js'
import {qualityMode} from './quality.js'
import {storage} from './storage.js'

// The download occupies the first 80% of the cold preview. Only revise
// the projection when a file finishes, never tick upward during a stall.
const buildAt=80
export function garageEstimate(elapsed,fraction,previous){
 if(elapsed<1000||fraction<.1||fraction>1)return previous
 return elapsed/(fraction*buildAt/100)
}

export function garageLoading(host,warm){
 const root=document.createElement('div')
 root.className='garage-load'
 root.innerHTML=`
   <div class="garage-progress">
     <div class="load-status"><div><small></small><strong></strong></div><b></b></div>
     <div class="load-meter" role="progressbar" aria-label="Vehicle preview" aria-valuemin="0" aria-valuemax="100"><i></i></div>
     <div class="load-row"><span role="status"></span><span class="load-time"></span></div>
   </div>`
 host.append(root)
 const find=s=>root.querySelector(s)
 const meter=find('.load-meter'),bar=find('i'),number=find('b'),stage=find('[role=status]'),clock=find('.load-time')
 const {files,weights}=sceneFiles()
 const prefix='garage-ms-'+qualityMode()+'-'
 let opening=true,downloading=!warm,finished=0,sampled=0,timer,reveal
 let key,start,estimate,paintStart
 function set(percent,text){
   number.textContent=percent+'%'
   meter.setAttribute('aria-valuenow',String(percent))
   bar.style.transform='scaleX('+percent/100+')'
   stage.textContent=text
 }
 function refresh(){
   const elapsed=performance.now()-start
   if(downloading&&files.length){
     const {count,fraction}=moduleProgress(files,performance.getEntriesByType?.('resource')??[],weights)
     if(count>finished){
       finished=count
       set(3+Math.round((buildAt-4)*fraction),'3D assets · '+count+' / '+files.length)
     }
     if(count>sampled&&elapsed>=1000){
       estimate=garageEstimate(elapsed,fraction,estimate)
       sampled=count
     }
   }
   const label=waitLabel(elapsed,estimate)
   if(estimate>elapsed&&estimate<=180000)clock.textContent=label
   else clock.textContent=elapsed<1000?'Estimating time…':label+' · Estimating…'
 }
 function stop(){
   clearInterval(timer)
   clearTimeout(reveal)
   host.removeAttribute('aria-busy')
   root.hidden=true
 }
 function begin(kind){
   key=prefix+kind
   start=performance.now()
   estimate=Number(storage.getItem(key))
   paintStart=0
   host.setAttribute('aria-busy','true')
   meter.hidden=number.hidden=false
   set(downloading?3:buildAt,downloading?'Loading 3D assets':'Preparing model')
   refresh()
   timer=setInterval(refresh,250)
 }
 begin(warm?'warm':'first')
 return {
   select(name,traffic){
     find('small').textContent=traffic?'Loading vehicle':'Loading angkot'
     find('strong').textContent=name
     if(opening){
       paintStart=0
       return
     }
     stop()
     begin('switch')
     // Cached swaps normally render on the next frame. Avoid a flash.
     reveal=setTimeout(()=>{root.hidden=false},120)
   },
   prepare(){
     downloading=false
     set(buildAt,'Preparing model')
     // Let the meter paint before building the studio and vehicle.
     if(!document.hidden)return new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)))
   },
   update(state){
     const now=performance.now()
     if(state==='paint'){
       paintStart=now
       const paintTime=Number(storage.getItem(prefix+'paint'))
       if(paintTime>0)estimate=now-start+paintTime
       else if(!warm&&opening)estimate=garageEstimate(now-start,1,estimate)
       set(90,'Loading paint')
       refresh()
       return
     }
     opening=false
     if(state==='ready')set(100,'Ready')
     stop()
     if(state==='failed'){
       root.hidden=false
       meter.hidden=number.hidden=true
       find('small').textContent='Preview unavailable'
       stage.textContent='Select this vehicle again to retry.'
       clock.textContent=''
       return
     }
     if(now-start<180000)storage.setItem(key,Math.round(now-start))
     if(paintStart&&now-paintStart<180000)storage.setItem(prefix+'paint',Math.round(now-paintStart))
   },
   close(){stop();root.remove()}
 }
}
