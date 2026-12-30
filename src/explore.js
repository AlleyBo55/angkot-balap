import {viewpoint,stops} from './geography.js'
import {take,chapter,duration} from './tour.js'
import {banks} from './banks.js'
import {newRace,clamp} from './sim.js'
import {drive} from './scene.js'
import {icon} from './icons.js'

const key=import.meta.env.VITE_GOOGLE_MAPS_API_KEY
const embed=import.meta.env.VITE_GOOGLE_EMBED_API_KEY
export function explorer(host,world,route,index,exit,begin,position=1022,autoTour=false){
 const race=newRace(route,index)
 race.pickups=[];race.zones=[];race.racers.length=1;race.t=0
 const player=race.racers[0]
 const renderer=drive(world,race,true)
 const lifetime=new AbortController()
 const event={signal:lifetime.signal}
 let d=clamp(position,0,route.length),lastTime=0,frame,live=false,mode='air',sat=null,changing=0
 let elapsed=0,shot=null
 const intro=matchMedia('(prefers-reduced-motion: reduce)').matches
 const items=stops.map(({name,d})=>'<option value="'+d+'">'+name+'</option>').join('')
 host.classList.add('exploring')
 host.innerHTML=`<section class="survey">
    <div class="tourCut"></div>
    <div class="surveyMap" hidden></div>
    <div class="surveyTop">
      <div><small>Bekasi &nbsp; / &nbsp; Eastbound</small><h2>Kalimalang</h2><p></p></div>
      <button class="back">${icon('back')} Back</button>
    </div>
    <div class="worldPin" hidden>Kalimalang</div><div class="worldPin sitePin" hidden></div>
    <div class="surveyConsole">
     <div class="surveyModes">
       <button data-mode="tour">Tour 90s</button><button data-mode="air">Aerial</button><button data-mode="street">Chase</button>
       ${key?'<button data-mode="sat">Satellite</button><button data-mode="city">Google 3D</button>':'<a target="_blank" rel="noopener" class="sat">Satellite ↗</a>'}
       ${embed?'<button data-mode="pano">Street View</button>':'<a target="_blank" rel="noopener" class="pano">Street View ↗</a>'}
     </div>
     <div class="surveySeek">
      <button class="play" aria-label="Play tour">▶</button>
      <div class="range"><div class="ticks"></div><input type="range" aria-label="Distance along Kalimalang" min="0" max="${route.length}" step="1"></div>
      <output></output>
     </div>
     <div class="surveyBottom">
      <div class="visit"><button aria-label="Previous landmark">‹</button>
       <select aria-label="Jump to landmark">${items}</select><button aria-label="Next landmark">›</button>
      </div>
      <button class="raceHere">Race Kalimalang ${icon('flag')}</button>
     </div>
     <div class="surveyNote"></div>
    </div>
  </section>`
 const $=s=>host.querySelector(s)
 const [prev,after]=host.querySelectorAll('.visit button')
 const choose=$('select'),slider=$('input'),pane=$('.surveyMap'),note=$('.surveyNote')
 const buttons=[...host.querySelectorAll('[data-mode]')]
 const airPin=$('.worldPin'),sitePin=$('.sitePin')
 const play=$('.play'),curtain=$('.tourCut'),title=$('.surveyTop h2'),subtitle=$('.surveyTop small')
 const size=new ResizeObserver(()=>host.style.setProperty('--console-h',$('.surveyConsole').offsetHeight+'px'))
 size.observe($('.surveyConsole'))
 const spin=on=>{
   live=on;play.textContent=live?'Ⅱ':'▶'
   play.setAttribute('aria-label',live?'Pause tour':'Play tour')
 }
 function locate(){
   const loc=viewpoint(route,d)
   const spot=shot?.site??stops.reduce((a,b)=>Math.abs(b.d-d)<Math.abs(a.d-d)?b:a)
   if(choose.value!==String(spot.d))choose.value=spot.d
   if($('.sat'))$('.sat').href=loc.satellite
   if($('.pano'))$('.pano').href=loc.pano
   $('.surveyTop p').textContent=(d<2772?'Jl. Raya Kalimalang':'Jl. K.H. Noer Ali')+'  ·  '+loc.point.replace(',',', ')
   title.textContent=shot?.site.name??'Kalimalang'
   subtitle.textContent=shot?'Kalimalang   /   '+String(shot.i+1).padStart(2,'0')+'  of  '+stops.length:'Bekasi   /   Eastbound'
   $('output').textContent=shot?Math.floor(elapsed)+' / '+duration+' s':(d/1000).toFixed(2)+' / 5.45 km'
   prev.disabled=d<=stops[0].d
   after.disabled=d>=stops.at(-1).d
   if(shot){prev.disabled=!shot.i;after.disabled=shot.i===stops.length-1}
   slider.value=shot?elapsed:d
   slider.style.setProperty('--travel',(shot?elapsed/duration:d/route.length)*100+'%')
   sat?.move(d)
   if(mode==='pano'){
     const q=new URLSearchParams({key:embed,location:loc.point,heading:loc.heading,source:'outdoor',radius:60,fov:85})
     const frame=document.createElement('iframe')
     frame.title='Google Street View near '+spot.name
     frame.referrerPolicy='strict-origin-when-cross-origin'
     frame.allowFullscreen=true
     frame.src='https://www.google.com/maps/embed/v1/streetview?'+q
     pane.replaceChildren(frame)
   }
 }
 function seek(seconds){
   elapsed=clamp(seconds,0,duration)
   shot=take(elapsed,route.length)
   d=shot.d
   curtain.style.opacity=live&&!intro?shot.fade:0
 }
 function jump(metres){
   spin(false)
   if(mode==='tour')seek(chapter(metres)+3.75)
   else d=clamp(metres,0,route.length)
   locate()
 }
 function selectMode(next){
   ++changing
   sat?.close();sat=null;pane.replaceChildren()
   mode=next
   pane.hidden=next==='air'||next==='street'||next==='tour'
   host.classList.toggle('touring',next==='tour')
   spin(false)
   shot=null;curtain.style.opacity=0
   slider.max=next==='tour'?duration:route.length
   slider.step=next==='tour'?.05:1
   slider.ariaLabel=next==='tour'?'Tour time in seconds':'Distance along Kalimalang'
   if(next==='tour'){seek(0);spin(!intro)}
   play.disabled=next==='pano'||next==='city'
   host.classList.toggle('onMap',!pane.hidden)
   for(const b of buttons)b.ariaPressed=String(b.dataset.mode===mode)
   note.textContent=pane.hidden?'Reconstructed street scene  ·  © OpenStreetMap contributors':next==='city'?'Google Maps  ·  3D buildings depend on local coverage':next==='sat'?'Google Maps  ·  Satellite imagery':'Google Street View  ·  Nearest available panorama'
   locate()
 }
 function mapError(){
   if(mode!=='sat'&&mode!=='city')return
   selectMode('air')
   note.innerHTML='This map is unavailable. <a target="_blank" rel="noopener">Open Google Maps ↗</a>'
   note.querySelector('a').href=viewpoint(route,d).satellite
 }
 window.addEventListener('maps-auth-failed',mapError,event)
 for(const b of buttons)b.onclick=async()=>{
   if(b.dataset.mode===mode){if(mode==='tour')play.click();return}
   selectMode(b.dataset.mode)
   if(mode==='sat'||mode==='city'){
     const task=changing
     const container=document.createElement('div')
     pane.append(container)
     try{
       container.addEventListener('city-view-failed',()=>{if(task===changing)mapError()},{once:true})
       const showMap=mode==='city'?(await import('./cityView.js')).cityView:(await import('./satellite.js')).satellite
       if(task!==changing)return
       const view=await showMap(container,route,d)
       if(task!==changing)view.close()
       else{sat=view;sat.move(d)}
     }catch{if(task===changing)mapError()}
   }
 }
 for(const {d:metres,name} of stops){
   const dot=document.createElement('button')
   dot.title=name;dot.setAttribute('aria-label',name)
   dot.style.left=metres/route.length*100+'%'
   dot.onclick=()=>jump(metres)
   $('.ticks').append(dot)
 }
 $('.back').onclick=exit
 $('.raceHere').onclick=begin
 choose.onchange=()=>jump(Number(choose.value))
 prev.onclick=()=>jump(shot?stops[shot.i-1]?.d??0:stops.findLast(s=>s.d<d-1)?.d??0)
 after.onclick=()=>jump(shot?stops[shot.i+1]?.d??route.length:stops.find(s=>s.d>d+1)?.d??route.length)
 function scrub(){
   spin(false)
   if(mode==='tour'){seek(Number(slider.value));locate()}
   else jump(Number(slider.value))
 }
 slider.oninput=()=>{if(mode!=='pano'&&mode!=='city')scrub()}
 slider.onchange=scrub
 play.onclick=()=>{
   if(shot){if(elapsed>=duration)seek(0);curtain.style.opacity=0}
   else if(d>=route.length)jump(0)
   spin(!live)
 }
 window.addEventListener('keydown',e=>{
   if(e.target.closest('input,select,iframe,.surveyMap'))return
   if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
     e.preventDefault()
     if(shot){(e.code==='ArrowLeft'?prev:after).click();return}
     jump(d+(e.code==='ArrowLeft'?-1:1)*(e.shiftKey?100:10))
   }
   if(e.code==='Space'&&!e.target.closest('button')){e.preventDefault();play.click()}
 },event)
 function pin(element,point){
   element.hidden=!point||point[1]<23||point[1]>65
   if(!element.hidden){
     element.style.left=point[0]+'%'
     element.style.top=point[1]+'%'
   }
 }
 let lastUpdate=0
 function update(t){
   frame=requestAnimationFrame(update)
   const dt=lastTime?clamp((t-lastTime)/1000,0,.08):.016
   lastTime=t
   if(live){
     if(shot)seek(elapsed+dt)
     else d=Math.min(route.length,d+dt*23)
     if(shot?elapsed>=duration:d===route.length){spin(false);locate()}
     else if(t-lastUpdate>100){locate();lastUpdate=t}
   }
   if(!pane.hidden){airPin.hidden=sitePin.hidden=true;return}
   player.d=d;player.v=live?(shot?13:23):0
   race.t+=dt
   race.traffic.forEach((v,i)=>{
     v.d=d+((i*38+84+race.t*v.v-d%342+342)%342)-66
     if(Math.abs(v.d-d)<12&&v.x>0)v.d+=21
   })
   renderer.draw(dt,false,false,shot??mode)
   if(mode==='air'){
     const {near}=banks(race.track,d)
     pin(airPin,renderer.project(d+24,near+12,.3))
     const s=stops.find(p=>p.d>d-9&&p.d<d+62)
     if(s){
       sitePin.textContent=s.name
       const actual=renderer.project(s.d,s.x,1)
       if(actual&&Math.abs(s.x)<44&&s.kind!=='bridge')pin(sitePin,actual)
       else{
         sitePin.textContent=s.kind==='bridge'?s.name:(s.x<0?'← ':'')+s.name+(s.x>0?' →':'')
         pin(sitePin,renderer.project(s.d,0,1))
       }
     }else sitePin.hidden=true
   }else airPin.hidden=sitePin.hidden=true
 }
 selectMode(autoTour?'tour':'air')
 frame=requestAnimationFrame(update)
 return {close(){
   ++changing
   size.disconnect();lifetime.abort();cancelAnimationFrame(frame);sat?.close()
   host.classList.remove('exploring','onMap','touring')
   renderer.close()
 }}
}
