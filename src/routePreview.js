import {newRace,cars,clamp} from './sim.js'
import {landmarksAt,viewpoint} from './geography.js'
import photosByRoute from './streetPhotos.json' with {type:'json'}
import {forecast} from './forecast.js'
import {icon} from './icons.js'
import './routePreview.css'

export const playIcon='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 3 21 12 5 21z"/></svg>'
const metresPerSecond=24
const km=d=>(d/1000).toFixed(2)

// A separate simulation keeps race timing, collisions and leaderboards untouched.
// Everything on the street is a function of distance, including traffic and wheel
// rotation, so seeking backwards returns to the same point on the drive.
export function previewModel(route,index){
 const race=newRace(route,index)
 race.racers.length=1
 race.zones=[];race.pickups=[]
 race.traffic.length=6
 const player=race.racers[0],raw=race.track.raw
 const xs=raw.map(p=>p[0]),ys=raw.map(p=>p[1])
 const x=Math.min(...xs),y=Math.min(...ys)
 const spanX=Math.max(...xs)-x,spanY=Math.max(...ys)-y
 const size=Math.min(120/Math.max(1,spanX),64/Math.max(1,spanY))
 const at=([u,v])=>[68+size*(u-x-spanX/2),40+size*(v-y-spanY/2)]
 const path=raw.map(v=>at(v).map(n=>n.toFixed(2)).join(',')).join(' ')
 function seek(value){
   const d=player.d=clamp(value,0,route.length)
   player.x=0
   player.v=d===route.length?0:metresPerSecond
   const curve=race.track.curve(d-4,12)
   player.lean=clamp(2.4*curve,-.1,.1)
   player.roll=clamp(-1.45*curve,-.047,.047)
   race.t=d/metresPerSecond
   for(const [i,v] of race.traffic.entries()){
     v.x=i%2?3.91:-3.91
     v.d=d+((i*56+94-d*.48)%336+336)%336-58
     v.v=metresPerSecond*.52
   }
   const i=Math.min(raw.length-2,Math.floor(d/4))
   const t=(d-4*i)/Math.min(4,route.length-4*i)
   const [cx,cy]=at(raw[i].map((a,k)=>a+(raw[i+1][k]-a)*t))
   return {d,cx,cy,fraction:d/route.length}
 }
 seek(0)
 return {race,seek,path}
}

export function routePreview(host,route,index,load,onBack,options={}){
 const photos=photosByRoute[route.key]??[]
 const landmarks=landmarksAt(route.key).filter(p=>p.d<=route.length)
 let focus=null
 const optionText=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;')
 const {race,seek,path}=previewModel(route,index)
 race.midnight=options.weather==='midnight'
 const car=cars[index],life=new AbortController(),events={signal:life.signal}
 host.innerHTML=`<div class="rp-scene"></div>
   <div class="rp-car"><span style="background:${car.color}"></span>${car.id} · ${car.name}</div>
   ${landmarks.length?`<select class="rp-landmark" aria-label="Jump to landmark">
     <option value="">Jump to landmark</option>
     ${landmarks.map((p,i)=>'<option value="'+i+'">'+km(p.d)+' km · '+optionText(p.name==='Lagoon Avenue'?'Grand Kamala Lagoon · Lagoon Avenue':p.name)+'</option>').join('')}
   </select>`:''}
   <svg class="rp-trace" viewBox="0 0 136 80" aria-label="Route progress" role="img">
     <polyline fill="none" stroke="#c6d4ec" stroke-width="2" points="${path}"/>
     <polyline fill="none" stroke="#ffcf16" stroke-width="3" pathLength="1" points="${path}" class="rp-path"/>
     <circle fill="#44e4ff" stroke="#061026" stroke-width="2" r="5"/>
   </svg>
   <div class="rp-status" role="status">Loading street preview…</div>
   <div class="rp-reference">
    ${photos.length?'<button type="button" class="rp-photos">'+icon('camera')+' Street photos</button>':''}
    <a class="rp-pano" target="_blank" rel="noopener noreferrer" aria-label="Open Google Street View at preview position">Street View ↗</a>
   </div>
   <div class="rp-bar">
    <button type="button" class="rp-toggle"></button>
    <input type="range" min="0" max="${route.length}" step="any" value="0" aria-label="Preview distance">
    <output aria-live="off"><span>${km(0)}</span><span class="rp-long"> / ${km(route.length)}</span> km</output>
    <button type="button" class="rp-speed" aria-label="Playback speed, 1 times">1×</button>
   </div>
   ${photos.length?`<section class="rp-gallery" hidden aria-label="Street photos">
     <img alt="" decoding="async">
     <div class="rp-caption"><strong aria-live="polite"></strong>
      <button type="button" class="rp-return">${icon('back')} Game view</button>
     </div>
     <div class="rp-sources">
       <button class="rp-earlier" aria-label="Previous street photo" ${photos.length===1?'hidden':''}>${icon('back')}</button>
       <div><span></span><br><a target="_blank" rel="noopener noreferrer" class="rp-credit">© Grab and KartaView Contributors</a>
       · <a target="_blank" rel="noopener noreferrer" href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a></div>
       <button class="rp-later" aria-label="Next street photo" ${photos.length===1?'hidden':''}>${icon('back')}</button>
     </div>
   </section>`:''}`
 const $=s=>host.querySelector(s)
 const picker=$('.rp-landmark'),pano=$('.rp-pano')
 const gallery=photos.length?$('.rp-gallery'):null
 let currentPhoto=-1,streetLevel=false
 const scene=$('.rp-scene'),toggle=$('.rp-toggle'),speed=$('.rp-speed'),slider=$('input'),readout=$('output span')
 const pathLine=$('.rp-path'),dot=$('circle'),status=$('.rp-status')
 let driving=!matchMedia('(prefers-reduced-motion: reduce)').matches,rate=1
 let renderer,frame=0,d=0,last=null,ready=false,lastDistance=''
 function controls(){
   const label=driving?'Pause':d===route.length?'Replay':'Play'
   toggle.innerHTML=(driving?icon('pause'):playIcon)+'<span>'+label+'</span>'
   toggle.setAttribute('aria-label',label+' preview')
 }
 function progress(metres){
   const pos=seek(metres)
   d=pos.d
   slider.value=String(d)
   const distance=km(d)
   if(distance!==lastDistance){
     slider.setAttribute('aria-valuetext',distance+' / '+km(route.length)+' km')
     readout.textContent=lastDistance=distance
     pano.href=viewpoint(route,d).pano
   }
   slider.style.setProperty('--travel',(pos.fraction*100)+'%')
   pathLine.setAttribute('stroke-dasharray',pos.fraction+' 1')
   dot.setAttribute('cx',pos.cx)
   dot.setAttribute('cy',pos.cy)
 }
 function schedule(){
   if(!frame&&ready&&!life.signal.aborted)frame=requestAnimationFrame(draw)
 }
 function fallback(error){
   renderer?.close();renderer=null
   scene.replaceChildren()
   host.classList.add('rp-mapOnly')
   status.hidden=false
   status.textContent='Map preview · 3D requires WebGL 2'
   if(error){
     console.warn('Street preview unavailable',error)
     window.dispatchEvent(new CustomEvent('angkot-graphics-error'))
   }
 }
 function draw(now){
   frame=0
   const dt=last===null?0:clamp((now-last)/1000,0,.12)
   last=now
   if(driving){
     progress(d+dt*metresPerSecond*rate)
     if(d===route.length){driving=false;controls()}
   }
   try{renderer?.draw(dt||1/60,false,false,focus?{focus}:streetLevel?'survey':'street')}catch(error){fallback(error)}
   if(driving)schedule()
 }
 function jump(to,place=null){
   driving=false;last=null;focus=place;streetLevel=false
   if(picker&&!focus)picker.value=''
   progress(to);controls();schedule()
 }
 // Keep the game paused at the selected camera position. The images
 // have no src until explicitly requested, including on slow connections.
 function showPhoto(index){
   currentPhoto=(index+photos.length)%photos.length
   const photo=photos[currentPhoto]
   jump(photo.d)
   streetLevel=true
   const title=km(photo.d)+' km · '+photo.date
   $('.rp-gallery strong').textContent=title
   $('.rp-sources span').textContent='Street photo '+(currentPhoto+1)+' / '+photos.length
   const frame=$('.rp-gallery img')
   frame.alt=route.name+' near '+title
   frame.src=photo.file
   $('.rp-credit').href='https://api.kartaview.org/2.0/photo/'+photo.id
   gallery.hidden=false
   host.classList.add('rp-showPhoto')
 }
 function closePhoto(){
   currentPhoto=-1
   gallery.hidden=true
   host.classList.remove('rp-showPhoto')
   $('.rp-photos').focus({preventScroll:true})
   schedule()
 }
 if(gallery){
   $('.rp-photos').onclick=()=>{
     const nearest=photos.reduce((j,p,i)=>Math.abs(p.d-d)<Math.abs(photos[j].d-d)?i:j,0)
     showPhoto(nearest)
     $('.rp-return').focus({preventScroll:true})
   }
   $('.rp-return').onclick=closePhoto
   $('.rp-earlier').onclick=()=>showPhoto(currentPhoto-1)
   $('.rp-later').onclick=()=>showPhoto(currentPhoto+1)
   gallery.onkeydown=e=>{
     if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
       e.preventDefault();e.stopPropagation()
       showPhoto(currentPhoto+(e.code==='ArrowLeft'?-1:1))
     }
   }
 }
 // Capture the exact metre at activation even between display updates.
 pano.onclick=()=>{pano.href=viewpoint(route,d).pano;jump(d)}
 if(picker){
   picker.onchange=()=>{
     const place=picker.value===''?null:landmarks[+picker.value]
     jump(place?Math.max(0,place.d-60):d,place)
   }
   picker.onkeydown=e=>{if(e.code!=='Escape')e.stopPropagation()}
 }
 toggle.onclick=()=>{
   focus=null;streetLevel=false
   if(picker)picker.value=''
   if(d===route.length)progress(0)
   driving=!driving;last=null
   controls();schedule()
 }
 speed.onclick=()=>{
   rate=rate===4?1:rate*2
   speed.textContent=rate+'×'
   speed.setAttribute('aria-label','Playback speed, '+rate+' times')
 }
 slider.oninput=()=>jump(+slider.value)
 slider.onkeydown=e=>{
   const step=e.shiftKey?100:25
   const target={ArrowLeft:d-step,ArrowRight:d+step,ArrowUp:d+step,ArrowDown:d-step,
     PageUp:d+route.length*.1,PageDown:d-route.length*.1,Home:0,End:route.length}
   if(e.code in target){e.preventDefault();jump(target[e.code])}
   if(e.code==='Space'||e.code==='Enter'){e.preventDefault();toggle.click()}
   if(e.code!=='Escape')e.stopPropagation()
 }
 // Escape exits the preview first. Leave the menu's own Escape and arrow
 // bindings untouched whenever the map is open.
 window.addEventListener('keydown',e=>{
   if(e.code==='Escape'&&!document.querySelector('dialog[open]')){e.preventDefault();e.stopPropagation();if(currentPhoto!==-1)closePhoto();else onBack()}
 },{capture:true,...events})
 host.addEventListener('keydown',e=>{if(e.code==='Space')e.stopPropagation()},events)
 window.addEventListener('angkot-graphics-error',e=>{
   if(e.detail==='lost'&&renderer)fallback()
 },events)
 document.addEventListener('visibilitychange',()=>{
   if(document.hidden&&driving){driving=false;last=null;controls()}
 },events)
 const resize=new ResizeObserver(schedule);resize.observe(scene)
 controls();progress(0)
 if(Number.isFinite(options.metres))jump(options.metres)
 if(options.landmark&&picker){
   const i=landmarks.findIndex(site=>site.name.toLowerCase().replace(/[^a-z0-9]+/g,'-')===options.landmark)
   if(i!==-1){picker.value=String(i);picker.onchange()}
 }
 if(options.photos&&gallery)$('.rp-photos').click()
 load().then(async mod=>{
   if(life.signal.aborted||!host.isConnected)return
   renderer=mod.drive(scene,race,route.key==='kalimalang',race.midnight?'midnight':forecast(options.weather))
   // Prepare the same sky, lighting and textures as the driving camera.
   // Yield between districts so Back and course changes stay responsive.
   const current=renderer
   if(current?.prepare){
     const check=()=>{
       if(life.signal.aborted||current!==renderer)throw new DOMException('Preview closed','AbortError')
     }
     await current.prepare(async (_,label,paint=true)=>{
       if(!paint&&(life.signal.aborted||current!==renderer))return
       check()
       status.textContent=label
       if(!paint)return
       await new Promise(requestAnimationFrame)
       check()
     },async promise=>{await promise;check()})
     check()
   }else mod.finishTextures?.().then(schedule)
   status.hidden=true
 }).catch(error=>{if(!life.signal.aborted&&error.name!=='AbortError')fallback(error)}).finally(()=>{
   ready=true;schedule()
 })
 // A paused opening frame may precede the texture loader.
 const settle=setTimeout(schedule,1200)
 return {close(){
   if(life.signal.aborted)return
   life.abort();resize.disconnect();cancelAnimationFrame(frame);clearTimeout(settle)
   renderer?.close()
   host.classList.remove('rp-mapOnly','rp-showPhoto')
   host.replaceChildren()
 }}
}
