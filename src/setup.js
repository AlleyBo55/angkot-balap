import {checkGraphics,gameCanvas} from './webgl.js'
import {qualityLabels,qualityMode,qualityPlan,deviceHints} from './quality.js'
import {storage} from './storage.js'
import {weatherLabels,weatherMode} from './forecast.js'
import {icon} from './icons.js'
import * as audio from './audio.js'
import './setup.css'

const instructions={
 'Chrome': 'Open Settings → System. Turn on “Use graphics acceleration when available” and relaunch Chrome.',
 'Edge': 'Search Edge settings for “graphics acceleration”. Enable it if available, then restart Edge.',
 'Firefox': 'Find Performance in Settings. Clear “Use recommended performance settings”, enable hardware acceleration if available, then restart Firefox.',
 'Safari / mobile': 'Update your browser and operating system. Open the game directly in a new browser tab. Close other 3D tabs, then reload.',
 'In-app browser': 'Open the same game link in a current desktop browser on this computer. Some embedded previews restrict 3D graphics.'
}

function browser(){
 const ua=navigator.userAgent
 if(/Android|iPhone|iPad|iPod/.test(ua))return 'Safari / mobile'
 if(ua.includes('Edg/'))return 'Edge'
 if(ua.includes('Firefox/'))return 'Firefox'
 if(ua.includes('Chrome/'))return 'Chrome'
 return ua.includes('Safari/')?'Safari / mobile':'In-app browser'
}

export function setup(panel,onChange){
 panel.innerHTML=`
 <div class="setupTitle"><h2 id="setup-title">Settings</h2><button aria-label="Close settings" class="square" id="close-setup">${icon('close')}</button></div>
 <section>
   <small>Graphics</small>
   <label>Race quality <select id="quality">${Object.entries(qualityLabels).map(([id,name])=>'<option value="'+id+'">'+name+'</option>').join('')}</select></label>
   <p id="quality-note" role="status"></p>
   <label>Weather <select id="weather">${Object.entries(weatherLabels).map(([id,name])=>'<option value="'+id+'">'+name+'</option>').join('')}</select></label>
   <p>Midnight Race overrides weather while the home switch is on. Switch it off to use this forecast.</p>
   <div class="setupRow"><strong>WebGL 2</strong><span id="gl-state" role="status"></span></div>
   <p id="gl-note"></p>
   <details><summary>How to enable 3D graphics</summary>
     <label>Browser <select>${Object.keys(instructions).map(key=>'<option>'+key+'</option>').join('')}</select></label>
     <p id="gl-help"></p>
     <p>Only your browser can enable graphics acceleration. If the switch is unavailable, update your graphics driver or try another supported browser. Reopen this game after a restart.</p>
   </details>
   <div class="setupButtons"><button id="test-gl">Check again</button><button id="reload-game" hidden>Reload game</button></div>
 </section>
 <section id="touch-settings" hidden></section>
 <section>
   <small>Sound</small>
   <div class="setupRow"><strong>Game audio</strong><button id="game-audio" aria-label="Game audio"></button></div>
   <div class="setupRow"><div><strong>Om Telolet Om</strong><p>Press E in a race</p></div><button id="hear-horn">${icon('sound')} Test horn</button></div>
   <p id="sound-note" role="status"></p>
 </section>`
 const get=s=>panel.querySelector(s)
 const quality=get('#quality')
 quality.value=qualityMode()
 const describe=()=>{
   let gl
   try{gl=gameCanvas().getContext('webgl2')}catch{}
   const plan=qualityPlan(quality.value,deviceHints(navigator,gl))
   get('#quality-note').textContent=plan.auto?'Starts on '+qualityLabels[plan.tier]+' and adjusts resolution, reflections and shadows as you drive.':
     {low:'Lighter traffic models, fewer effects and lower resolution.',balanced:'Reduced reflections and shadows. Best for tablets and phones.',high:'Detailed vehicles and shadows for faster desktops.',ultra:plan.mobile?'Full detail with a mobile resolution cap. Auto is recommended for longer races.':'Up to 4K with the highest shadow and reflection detail. For powerful graphics cards.'}[plan.tier]
 }
 quality.onchange=()=>{storage.setItem('quality',quality.value);describe()}
 const weather=get('#weather')
 weather.value=weatherMode()
 weather.onchange=()=>storage.setItem('weather',weather.value)
 const picker=get('details select')
 picker.value=browser()
 picker.onchange=()=>{get('#gl-help').textContent=instructions[picker.value]}
 picker.onchange()
 const toggle=get('#game-audio'),sample=get('#hear-horn'),note=get('#sound-note')
 function sound(){
   toggle.innerHTML=icon(audio.enabled?'sound':'mute')+(audio.enabled?'On':'Off')
   toggle.setAttribute('aria-pressed',String(audio.enabled))
   const support=!!window.AudioContext
   sample.disabled=!audio.enabled||!support
   note.textContent=!support?'Audio is unavailable in this browser.':audio.enabled?'':'Turn on game audio to hear the horn.'
 }
 toggle.onclick=()=>{audio.toggle();sound();onChange()}
 sample.onclick=()=>{note.textContent=audio.previewHorn()?'':'Wait for the horn to finish, then try again.'}
 let failed
 function check(){
   const {state,hdr,samples}=checkGraphics()
   const ready=state==='ready',lost=state==='lost',label=get('#gl-state')
   label.textContent=ready?'Ready':lost?'Connection lost':'Unavailable'
   label.dataset.ready=String(ready)
   const features=[hdr?'HDR lighting':'Standard color',samples?samples+'× MSAA':'No MSAA'].join(' · ')
   get('#gl-note').textContent=ready?
     (failed?'WebGL 2 is available. The 3D scene failed to load. Try reloading the game.':'Supported · '+features):
     lost?'The browser interrupted 3D rendering. Close other graphics-heavy tabs and check again.':
     'This browser could not start WebGL 2. You need it to drive, preview a route or view the garage.'
   describe()
   get('details').open=!ready
   get('#reload-game').hidden=ready&&!failed
 }
 get('#close-setup').onclick=()=>panel.close()
 get('#test-gl').onclick=check
 get('#reload-game').onclick=()=>location.reload()
 return (error=false)=>{
   failed=error
   sound();check()
   if(!panel.open)panel.showModal()
   panel.scrollTop=0
 }
}
