import {fitTouchHud} from './hudLayout.js'
import {storage} from './storage.js'
import {LAUNCH_WINDOW} from './sim.js'

// Tablets can report a desktop browser while using a touchscreen. A narrow
// desktop window by itself must never engage automatic throttle.
export function touchProfile(coarse,points,platform){
 return coarse||points>1&&/iPhone|iPad|iPod|MacIntel|Android/.test(platform)
}

// Project gravity onto the current right edge of the screen. Using the
// rotation matrix avoids a 180° jump in gamma near an upright position.
export function bank(beta,gamma,angle){
 const rad=Math.PI/180,b=beta*rad,g=gamma*rad,s=angle*rad
 return Math.asin(Math.max(-1,Math.min(1,
   Math.sin(g)*Math.cos(b)*Math.cos(s)+Math.sin(b)*Math.sin(s)
 )))/rad
}

export function tiltFilter(){
 let origin=0,smooth=0,begin,last
 return {
   reset(){begin=last=undefined;smooth=0},
   sample(beta,gamma,angle,now){
     if(!Number.isFinite(beta)||!Number.isFinite(gamma))return
     const raw=bank(beta,gamma,angle)
     if(last===undefined){begin=now;origin=raw;smooth=0}
     const dt=Math.max(1,now-(last??now))
     last=now
     if(now-begin<240){origin+=(raw-origin)*.28;return}
     smooth+=(raw-origin-smooth)*(1-Math.exp(-dt/68))
   },
   value(now){
     if(last===undefined||now-last>450)return 0
     return Math.sign(smooth)*Math.min(1,Math.max(0,(Math.abs(smooth)-3.5)/15))
   }
 }
}

// One owner per finger. Releasing one pointer cannot cancel an action
// still held by another. A short tap survives until the next physics tick.
export function fingers(){
 const active=new Map(),pending=new Set(),held=new Set()
 function rebuild(){
   held.clear()
   for(const code of active.values())held.add(code)
 }
 return {
   press(id,code){
     active.set(id,code)
     pending.add(code)
     rebuild()
   },
   move(id,code){
     if(active.has(id)&&active.get(id)!==code){
       pending.delete(active.get(id))
       active.set(id,code);rebuild()
       return true
     }
     return false
   },
   release(id,cancel=false){
     if(cancel)pending.delete(active.get(id))
     active.delete(id);rebuild()
   },
   down:code=>held.has(code),
   has:code=>held.has(code)||pending.has(code),
   consume(){pending.clear()},
   clear(){active.clear();pending.clear();held.clear()}
 }
}

export async function tiltPermission(sensor,secure){
 if(!secure)return 'Tilt requires HTTPS. Use the arrows to steer.'
 if(!sensor)return 'No motion sensor available. Use the arrows to steer.'
 try{
   // On iOS this call must stay inside the actual button click.
   if(sensor.requestPermission&&await sensor.requestPermission()!=='granted')
     return 'Motion permission denied. The arrows still work.'
   return ''
 }catch{return 'Tilt is unavailable here. Use the arrows to steer.'}
}

// A short duty cycle encodes partial wheel lock in the existing left/right
// bits. Never record raw sensor readings or require them on replay.
export function assist(input,auto,time,tilt,step){
 if(auto)input.gas=!input.brake&&(input.gas||time>=-LAUNCH_WINDOW)
 if(!input.left&&!input.right&&tilt&&step%10<Math.round(10*Math.abs(tilt))){
   input.left=tilt<0
   input.right=tilt>0
 }
 return input
}

export function mobileControls(hud,settings,profile){
 const syncLayout=fitTouchHud(hud)
 const doc=document,device=window,axis=tiltFilter(),pad=fingers()
 const buttons=[...hud.querySelectorAll('[data-key]')]
 const steering=hud.querySelector('.steering')
 let middle=0,shown=0
 const screenAngle=()=>device.screen.orientation?.angle??device.orientation??0
 let active=profile??touchProfile(matchMedia('(pointer:coarse)').matches,navigator.maxTouchPoints,navigator.platform)
 let automatic=storage.getItem('automatic')!=='off',running=false
 let enabled=false,asking=false,watching=false,status='',timeout,started=0,received=0,angle,frame=0
 const panels=()=>doc.querySelectorAll('[data-driving-options]')
 const auto=()=>active&&automatic
 function headsUp(){
   hud.classList.toggle('mobile-controls',active)
   hud.classList.toggle('automatic',auto())
   syncLayout()
   hud.querySelector('[data-key="ArrowUp"]').hidden=auto()
   for(const panel of panels()){
     panel.hidden=!active
     for(const [key,on] of [['auto',automatic],['tilt',enabled]]){
       const el=panel.querySelector('[data-setting="'+key+'"]')
       el.setAttribute('aria-pressed',String(on))
       el.textContent=asking&&key==='tilt'?'Allow…':on?'On':'Off'
       el.disabled=asking&&key==='tilt'
     }
     panel.querySelector('[data-setting="center"]').hidden=!enabled
     panel.querySelector('[role="status"]').textContent=status
     panel.querySelector('[data-gas-help]').textContent=automatic?
       'Starts on green. Hold Brake to slow down or stop.':'Hold Gas when 1 turns green for a perfect launch.'
   }
 }
 function tip(message,ms){
   const note=hud.querySelector('#tilt-note')
   clearTimeout(timeout)
   note.textContent=message
   timeout=setTimeout(()=>{note.textContent=''},ms)
 }
 function off(reason){
   enabled=false;status=reason
   sync();headsUp()
   if(reason&&running)tip('Tilt unavailable · Use arrows',3600)
 }
 function center(){
   angle=screenAngle()
   axis.reset();frame=0;received=0;started=performance.now()
   status='Hold your device steady to centre steering.'
   if(running)tip('Centre tilt · Hold steady',850)
   headsUp()
 }
 function read(e){
   if(!Number.isFinite(e.beta)||!Number.isFinite(e.gamma))return
   if(screenAngle()!==angle)center()
   received=performance.now()
   axis.sample(e.beta,e.gamma,angle,received)
   if(received-started>=260&&status.startsWith('Hold')){
     status='Tilt left or right. The arrow buttons override tilt.'
     headsUp()
   }
 }
 let watchdog
 function sync(){
   const want=enabled&&!doc.hidden&&(running||[...panels()].some(p=>p.closest('dialog')?.open))
   if(want===watching)return
   watching=want
   if(want){
     center()
     device.addEventListener('deviceorientation',read)
     watchdog=setInterval(()=>{
       if(!received&&performance.now()-started>2400)off('No motion data received. Use the arrows to steer.')
     },500)
   }else{
     clearInterval(watchdog)
     device.removeEventListener('deviceorientation',read)
     axis.reset()
   }
 }
 async function toggle(){
   if(enabled){off('');return}
   if(asking)return
   asking=true;headsUp()
   status=await tiltPermission(device.DeviceOrientationEvent,device.isSecureContext)
   asking=false;enabled=!status
   sync();headsUp()
 }
 function mount(panel){
   if(!panel)return
   panel.setAttribute('data-driving-options','')
   panel.innerHTML='<small>Touch controls</small>'+
    '<div class="drive-row"><span>Auto throttle</span><button type="button" data-setting="auto" aria-label="Auto throttle"></button></div>'+
    '<p data-gas-help></p>'+
    '<div class="drive-row"><span>Tilt steering</span><button type="button" data-setting="center" hidden>Centre</button><button type="button" data-setting="tilt" aria-label="Tilt steering"></button></div>'+
    '<p role="status"></p>'
   panel.querySelector('[data-setting="auto"]').onclick=()=>{
     automatic=!automatic
     storage.setItem('automatic',automatic?'on':'off')
     clear();headsUp()
   }
   panel.querySelector('[data-setting="tilt"]').onclick=toggle
   panel.querySelector('[data-setting="center"]').onclick=center
   headsUp()
   sync()
 }
 function draw(){
   for(const b of buttons){
     const down=pad.down(b.dataset.key)
     b.classList.toggle('pressed',down)
     b.setAttribute('aria-pressed',String(down))
   }
 }
 function clear(){
   pad.clear();draw();frame=0;shown=0
   steering.removeAttribute('data-bank')
   hud.querySelector('#tilt-note').textContent=''
 }
 for(const b of buttons){
   const code=b.dataset.key
   b.oncontextmenu=e=>e.preventDefault()
   b.onpointerdown=e=>{
     if(!running||e.button!==0)return
     e.preventDefault()
     if(steering.contains(b)){
       const box=steering.getBoundingClientRect()
       middle=box.left+box.width*.5
     }
     b.setPointerCapture(e.pointerId)
     pad.press(e.pointerId,code);draw()
   }
   if(steering.contains(b))b.onpointermove=e=>{
     if(!b.hasPointerCapture(e.pointerId))return
     if(pad.move(e.pointerId,e.clientX<middle?'ArrowLeft':'ArrowRight'))draw()
   }
   b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{
     if(e.type==='lostpointercapture'&&b.hasPointerCapture(e.pointerId))return
     pad.release(e.pointerId,e.type==='pointercancel');draw()
   }
   // Assistive technologies may activate a button without a pointer.
   b.onclick=e=>{
     if(!running||e.detail!==0)return
     const id=Symbol()
     pad.press(id,code);draw()
     setTimeout(()=>{pad.release(id);draw()},180)
   }
 }
 device.addEventListener('pointerdown',e=>{
   if(profile===undefined&&!active&&e.pointerType==='touch'){active=true;headsUp()}
 },true)
 function rotate(){
   clear()
   if(watching)center()
 }
 device.screen.orientation?.addEventListener?.('change',rotate)
 device.addEventListener('orientationchange',rotate)
 doc.addEventListener('visibilitychange',sync)
 for(const dialog of doc.querySelectorAll('dialog'))dialog.addEventListener('close',sync)
 mount(settings.querySelector('#touch-settings')||settings.appendChild(doc.createElement('section')))
 return {
   clear,mount,sync,has:pad.has,
   get active(){return active},
   get auto(){return auto()},
   driving(value){
     running=value;clear()
     if(running&&watching)center()
     sync()
   },
   sample(now){
     const value=watching?axis.value(now):0
     const direction=Math.abs(value)<.05||pad.down('ArrowLeft')||pad.down('ArrowRight')?0:Math.sign(value)
     if(direction!==shown){
       shown=direction
       steering.dataset.bank=String(shown)
     }
     return value
   },
   apply(input,time,value){
     pad.consume()
     return assist(input,auto(),time,value,frame++)
   }
 }
}
