import {motion,STEP} from './motion.js'
import {weapons,WRECK_TIME} from './battle.js'
import {rocketTarget,ROCKET_COOLDOWN,DODGE_WIDTH,PARRY_TIME} from './combat.js'
import {instruments} from './instruments.js'
import {clock,postRace,displayBoard,beginRun,beginMultiplayer,postMultiplayer} from './scores.js'
import {record} from './replay.js'
import {storage} from './storage.js'
import './style.css'
import {loadingScreen} from './loading.js'
import {garageLoading} from './garageLoading.js'
import './loading.css'
import './explore.css'
import {viewpoint} from './geography.js'
import {cars,newRace,newDuel,tick,clamp,BURST_TIME,LAUNCH_WINDOW,PULSE_COST} from './sim.js'
import {openLobby} from './lobby.js'
import {driverTags} from './driverTags.js'
import {connectRace} from './multiplayer.js'
import {network,raceRoutes,menuRoutes} from './routes.js'
import {directions,atlas} from './map.js'
import {routePreview,playIcon} from './routePreview.js'
import {icon} from './icons.js'
import * as audio from './audio.js'
import {setup} from './setup.js'
import {raceRadio} from './radio.js'
import {midnightMode,raceWeather,raceLabels as weatherLabels} from './forecast.js'
import {abilities} from './abilities.js'
import {skillIcon,skillGuide,skillStatus} from './skillDisplay.js'
import {mobileControls} from './touch.js'
import './touch.css'
import './hud.css'
import './homeLayout.css'
import './midnight.css'
import {setupInstall} from './install.js'
import './garageLayout.css'
import './shell.css'
import './garageRefresh.css'
import './raceRefresh.css'
import {initHomeLayout,updateHomeLayout} from './homeLayout.js'
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const home=$('#home'),screen=$('#screen'),world=$('#world'),hud=$('#hud'),dialog=$('dialog')
let view='home',index=clamp(Number(storage.getItem('car')??4)||0,0,cars.length-1),route,net,savedRoute,preview,game,scene,paused=false,hood=false,request,chosen=0
const keys=new Set()
const km=r=>(r.length/1000).toFixed(1)+' km'

const bestKey=()=> (midnight?'best-midnight-':'best-')+route.key
const best=()=>Number(storage.getItem(bestKey()))
let loading,moduleReady=false,weather
let endpoint,match,soloRoute
const sceneModule=()=>import('./scene.js').then(mod=>{moduleReady=true;return mod})
for(let el of all('[data-icon]'))el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon))
const button=(id,fn)=>{$('#'+id).onclick=fn}
const radio=raceRadio($('#radio'),$('#radio-open'),$('#skip-track'),()=>$('#audio').click())
const audioIcon=()=>{radio.sync();$('#audio').innerHTML=icon(audio.enabled?'sound':'mute');$('#audio').ariaPressed=String(audio.enabled)}
audioIcon()
initHomeLayout()
const install=import.meta.env.MODE==='portable'||location.protocol==='file:'?null:setupInstall(modal)
const settings=$('#setup')
const openSettings=setup(settings,audioIcon)
const query=new URLSearchParams(location.search)
const nightSwitch=$('#midnight')
let midnight=midnightMode(query)
// A shared link can select the opening solo forecast. Do not rewrite
// preferences, multiplayer rules or later rolls on a restart.
const requested=query.get('weather')
let firstForecast=Object.hasOwn(weatherLabels,requested)&&requested!=='midnight'&&requested!=='random'?requested:null
if(firstForecast)settings.addEventListener('change',e=>{
 if(e.target.id==='weather')firstForecast=null
})
function showMode(){
 $('#app').classList.toggle('midnight',midnight)
 nightSwitch.setAttribute('aria-checked',String(midnight))
 nightSwitch.querySelector('span').textContent=midnight?'On':'Off'
}
showMode()
nightSwitch.onclick=()=>{
 midnight=!midnight
 storage.setItem('midnight',midnight?'on':'off')
 showMode()
 info()
}
const device=query.get('device')
const demoDevice=['phone','ipad','desktop'].includes(device)
const touch=mobileControls(hud,settings,demoDevice?device!=='desktop':undefined)
button('settings',()=>{openSettings();touch.sync()})
addEventListener('angkot-graphics-error',e=>{
 if(view==='race'&&e.detail==='lost'&&!paused)pause()
 openSettings(true)
})
// A trusted click also covers touch. Start on the menu, within the browser's
// audio activation window, and keep this same stream through the countdown.
function menuMusic(){
 if(view==='home'&&!radio.open&&!document.hidden)radio.start(route)
}
addEventListener('click',event=>{
 if(event.isTrusted&&!event.target.closest('#audio,#game-audio,#radio'))menuMusic()
},true)
button('audio',()=>{audio.toggle();audioIcon();if(audio.enabled)menuMusic()})
button('fullscreen',async()=>{
 try{
  if(document.fullscreenElement)await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
 }catch{modal('Fullscreen','<p>This browser does not support fullscreen here. Use the browser’s fullscreen command to expand the game.</p>',[['Back',dismiss]])}
})
if(!document.fullscreenEnabled)$('#fullscreen').hidden=true
function info(){
 if(!route)return
 radio.cue(route)
 const c=cars[index]
 $('#selectedCar .swatch').style.background=c.color
 const power=$('#home-skill'),a=abilities[index]
 power.innerHTML=skillIcon(index)+a.name
 power.style.setProperty('--skill-color',a.color)
 $('#selectedCar').title=c.id+' · '+a.name+' · '+a.description
 $('#selectedCar b').textContent=c.id+'  ·  '+c.name
 $('#selectedRoute b').innerHTML=route.name+' <em> / '+km(route)+'</em>'
 $('#best b').textContent=best()?clock(best()):'--:--.---'
 updateHomeLayout(route)
}
function show(next){
 preview?.close();preview=null
 screen.classList.toggle('showroom',next==='Garage')
 view=next;home.hidden=$('header').hidden=next!=='home'
 screen.hidden=next==='home'||next==='race';screen.innerHTML=''
 hud.hidden=next!=='race';$('#art').hidden=next==='race'||next==='explore'
 install?.home(next==='home')
 if(next==='home')info()
}
function menu(){
 match?.close();match=null
 if(soloRoute){route=soloRoute;soloRoute=null}
 cancelAnimationFrame(request);scene?.close();scene=null;game=null;presentation=null
 keys.clear();touch.driving(false);audio.sound(null);show('home')
}
function multiplayer(){
 const tracks=raceRoutes.map(net.route)
 const hostRoute=tracks.find(t=>t.key===route.key)??tracks[0]
 let connection
 const lobby=openLobby({
   car:cars[index],route:hostRoute,direct:!endpoint,
   host:name=>connect(undefined,name),join:connect,start:()=>connection?.start(),cancel:()=>connection?.close()
 })
 function connect(code,name){
   connection=connectRace(endpoint,{code,name,car:index,course:hostRoute.key,weather:raceWeather(midnight,weather)},{
     waiting:lobby.waiting,
     roster(data){
       const course=tracks.find(t=>t.key===data.course)
       if(!course){connection.close();lobby.error('Unknown course. Reload the game and try again.');return}
       lobby.roster(data,course)
     },
     grid(data){
       const course=tracks.find(t=>t.key===data.course)
       if(!course||data.cars[data.slot]!==index||data.names[data.slot]!==name){
         connection.close();lobby.error('The track or car changed. Reload the game and try again.');return
       }
       lobby.close()
       soloRoute=route;route=course
       match=connection
       start(data)
     },
     error(message){
       if(match!==connection){lobby.error(message);return}
       if(loading){
         loading.roomError=message
         loading.cancel()
       }else roomClosed(message)
     }
   })
 }
}
function roomClosed(message){
 dismiss();menu()
 modal('Race ended','<p>'+message+'</p>',[['Multiplayer',multiplayer],['Main menu',dismiss]])
}
button('multiplayer',multiplayer)
function modal(title,html,actions){
 dialog.innerHTML='<h2>'+title+'</h2>'+html+actions.map(([s],i)=>'<button class="action '+(!i?'primary':'')+'">'+s+'</button>').join('')
 all('#dialog button').forEach((b,i)=>b.onclick=()=>{dismiss();actions[i][1]()})
 dialog.showModal()
}
function dismiss(){dialog.close()}
const highwayGuide='<div class="nos-help"><strong>Midnight Race</strong><p>Keep the throttle down to build turbo pressure. Ease off or tap Brake as you turn in, then accelerate out. Follow the illuminated side markers through the bends.</p></div>'
const drivingOptions='<section class="drive-options"></section>'
const nitroGuide='<div class="nos-help"><strong>'+icon('bolt')+' NOS · Nitro</strong><p>Above 14 km/h, hold Shift or the NOS button for speed. Collect blue lightning bolts to refill. Klakson uses 32 of the same 100 units.</p><p>Clean passes, close calls and fast corner drifts fill Burst. When it’s ready, release Shift or NOS and tap it again for a stronger boost. Braking or crashing ends it.</p></div>'
const battleGuide='<div class="nos-help"><strong>'+icon('vortex')+' Battle pickups</strong><p>Drive through a glowing symbol, then press Q or tap its icon. Vortex sweeps rivals ahead. Mines drop three charges behind you. Ram shields your angkot and smashes rivals out of your way.</p><p>Draft close behind a rival until the blue bar fills. Steer out for a free Slingshot boost. A takedown fills Burst. A wreck costs 1.65 seconds before your crew repairs the van.</p><p>Keep clear of red drums. Dodge mines or use Klakson within 20 m to clear them. Rivals can fire first. Leave the marked lane or use Klakson to block a rocket. A block in the final 0.35 seconds fills Burst.</p></div>'
function abilityGuide(i){return skillGuide(i,touch.active)}
function controls(){
 const rows=[
 ['Accelerate','W / ↑'],['Brake','S / ↓'],['Steer','A D / ← →'],['Drift','Space + steer'],['NOS','Hold Shift'],['Vehicle skill','X'],['Next song','N'],['Fire / use pickup','Q'],['Klakson · Telolet','E'],['Camera','C'],['Look back','Hold R'],['Pause','Esc'],['Sound / Fullscreen','M / F']
 ].map(([s,k])=>'<div class="row">'+s+'<kbd>'+k+'</kbd></div>').join('')
 const keyboard=rows+'<p>Press the accelerator when 1 turns green. Hold through GO for a perfect launch.</p>'
 const guide=touch.active?'<p>Hold the bottom left or right arrow to steer. Slide past the centre to switch direction. Hold Drift while turning. For tilt, hold your device steady and tap On.</p><p>The bottom cyan bar on NOS shows fuel. The gold bar above it fills with Burst. Tap NOS when it turns gold.</p><details><summary>Keyboard controls</summary>'+keyboard+'</details>':keyboard
 modal('Controls',drivingOptions+abilityGuide(index)+guide+highwayGuide+battleGuide+nitroGuide+'<p>Without a pickup, Q fires a rocket at the marked rival up to 180 m ahead. Reload takes 9 seconds. Klakson pushes rivals within 20 m and recharges in 8 seconds.</p>',[['Got it',dismiss]])
 touch.mount(dialog.querySelector('.drive-options'))
 dialog.scrollTop=0
}
button('controls',controls)
function sub(title,html){
 show(title)
 screen.innerHTML='<div class="subheader"><h2>'+title+'</h2><button class="back">'+icon('back')+'Back</button></div><div class="split"><div class="choices"></div><div class="detail">'+html+'</div></div>'
 $('.back').onclick=menu
}
function highlight(i){
 all('.option').forEach((el,n)=>{el.classList.toggle('active',i===n);el.ariaPressed=String(i===n);if(i===n)el.scrollIntoView({block:'nearest',inline:'nearest'})})
}
// Indices reference the same vehicles used by newRace. Inspection never
// modifies the selected angkot, recorded inputs or leaderboard identity.
const trafficModels=[
 ['avanza',3,'Avanza G','Silver · 1.3 MPV','#c7ccd4'],
 ['canter',0,'Canter FE 74 HD','Box truck · six wheels','#ffc316'],
 ['gran-max',1,'Gran Max','Blind van · 1.3','#e9ebea'],
 ['wagon',2,'Roof wagon','Two-tone · rear spare','#475d53'],
 ['pickup',7,'Market pickup','Cab-over · open bed','#5c625e']
]
async function garage(showVehicle){
 sub('Garage','<div class="stage"></div><div class="inspection"><span class="label">Drag to rotate</span><div role="group" aria-label="Inspect vehicle"><button data-shot="body">Full</button><button data-shot="front">Front</button><button data-shot="side">Side</button><button data-shot="rear">Rear</button><button data-shot="cabin">Cabin</button><button data-shot="out" aria-label="Zoom out">−</button><button data-shot="in" aria-label="Zoom in">+</button></div></div><div class="garage-skill" aria-live="polite"></div><div class="stats"></div><div class="details"><div class="vehicle-name"><h3></h3><small class="vehicle-model"></small></div><button class="action primary confirm">Select angkot</button></div>')
 let pick=index,inspect=trafficModels.findIndex(t=>t[0]===showVehicle)
 const host=$('.stage')
 const loader=garageLoading(host,moduleReady)
 let room
 // Back and Select can both leave while the scene import is in flight.
 preview={close(){loader.close();room?.close()}}
 const choices=$('.choices')
 choices.setAttribute('role','group')
 const switcher=document.createElement('button')
 switcher.className='inspect-traffic'
 $('.subheader').insertBefore(switcher,$('.back'))
 const shots=all('[data-shot]')
 const outside=[['body','Full'],['front','Front'],['side','Side'],['rear','Rear'],['cabin','Cabin']]
 const inside=[['body','Outside'],['dash','Dash'],['seats','Seats'],['cabin','Aisle']]
 function controls(items){
   outside.forEach((_,i)=>{
     const control=shots[i]
     control.hidden=!items[i]||inspect>=0&&i===4
     if(items[i])[control.dataset.shot,control.textContent]=items[i]
     else delete control.dataset.shot
   })
   $('.inspection .label').textContent=items===inside?'Drag to look around':'Drag to rotate'
 }
 for(const control of shots)control.onclick=()=>{
   if(!room)return
   const key=control.dataset.shot
   if(key==='cabin')controls(inside)
   if(key==='body')controls(outside)
   room.view(key)
 }
 const angkotOptions=cars.map((c,i)=>{
   const a=abilities[i]
   return `<button class="option" data-angkot="${c.id}" style="--skill-color:${a.color}" title="${a.description}">
     <span class="swatch" style="background:${c.color}"></span>
     <span><b>${c.id} · ${c.name}</b><small>${c.model} · ${c.top} KM/H</small>
       <span class="skill-chip">${skillIcon(i)}${a.name}<span>${a.cooldown}s</span></span>
     </span>
   </button>`
 }).join('')
 function choose(i){
   pick=i;highlight(i);controls(outside)
   $('.garage-skill').innerHTML=abilityGuide(i)
   const c=cars[i]
   loader.select(c.id+' · '+c.model,false)
   room?.set(i,false)
   $('h3').innerHTML='<em>'+c.id+'</em> '+c.name
   $('.vehicle-model').textContent=c.model
   $('.stats').innerHTML=[['Top speed',c.top+' km/h',c.top/2],['Acceleration',c.power,c.power],['Handling',c.grip,c.grip]].map(([s,v,k])=>'<div><small>'+s+'<em>'+v+'</em></small><div class="bar"><i style="width:'+k+'%"></i></div></div>').join('')
 }
 function trafficChoice(i){
   inspect=i;controls(outside)
   const [,slot,name,note]=trafficModels[i]
   highlight(i)
   loader.select(name,true)
   room?.set(slot,true)
   $('h3').textContent=name
   $('.vehicle-model').textContent=''
   $('.garage-skill').innerHTML='<p class="traffic-info">'+note+' · Traffic vehicle · View only</p>'
 }
 function catalog(next){
   inspect=next
   const traffic=next>=0
   $('.stats').hidden=traffic
   $('.subheader h2').textContent=traffic?'Traffic':'Garage'
   switcher.textContent=traffic?'Angkots':'Traffic'
   $('.confirm').textContent=traffic?'Back to angkots':'Select angkot'
   choices.setAttribute('aria-label',traffic?'Traffic vehicles':'Angkots')
   choices.innerHTML=traffic?trafficModels.map(([id,slot,name,note,color])=>
     '<button class="option" data-traffic="'+id+'"><span class="swatch" style="background:'+color+'"></span><span><b>'+name+'</b><small>'+note+'</small></span></button>'
   ).join(''):angkotOptions
   const select=traffic?trafficChoice:choose
   all('.option').forEach((el,i)=>el.onclick=()=>select(i))
   select(traffic?next:pick)
 }
 switcher.onclick=()=>catalog(inspect<0?0:-1)
 catalog(inspect)
 $('.confirm').onclick=()=>{
   if(inspect>=0){catalog(-1);return}
   index=pick;storage.setItem('car',index);menu()
 }
 try{
   const mod=await sceneModule()
   if(!host.isConnected)return
   await loader.prepare()
   if(!host.isConnected)return
   room=mod.showroom(host,inspect<0?pick:trafficModels[inspect][1],inspect>=0,loader.update)
   if(inspect<0&&query.has('cabin'))shots[4].click()
 }
 catch(e){
   console.error(e)
   if(!host.isConnected)return
   loader.close()
   $('.inspection').hidden=true
   host.innerHTML='<p class="help">Garage preview unavailable.</p><button id="open-graphics">Check WebGL 2</button>'
   button('open-graphics',()=>openSettings(true))
   openSettings(true)
 }
}
async function explore(at,tour=false){
 if(!net)return
 const course=net.route(raceRoutes[0])
 show('explore')
 screen.innerHTML='<h2>Loading Kalimalang…</h2>'
 try{
   const {explorer}=await import('./explore.js')
   if(view!=='explore')return
   preview=explorer(screen,world,course,index,menu,()=>{
     route=course
     start()
   },at,tour)
 }catch(e){
   console.error(e)
   screen.classList.remove('exploring');menu()
   openSettings(true)
 }
}
button('explore',()=>explore())
function routes(options={}){
 if(!net)return
 const previewLabel=playIcon+'<span>Preview<span class="rp-long"> route</span></span>'
 sub('Select route',`<div class="stage rp-stage">
   <div class="rp-atlas"><canvas id="atlas"></canvas><a class="credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors · OpenFreeMap</a></div>
   <div class="rp-view" hidden></div>
  </div>
  <div class="rp-tools">
   <button class="rp-switch">${previewLabel}</button>
   <button class="rp-default" aria-label="Reset to Kalimalang, the default route">${icon('route')}<span>Kalimalang<span class="rp-long"> · Default</span></span></button>
   <a class="external" target="_blank" aria-label="Open in Google Maps" rel="noopener">${icon('pin')}<span>Google Maps ↗</span></a>
  </div>
  <p class="help" role="status"></p>
  <div class="details"><h3></h3><button class="action primary confirm"><span>Select<span class="rp-long"> route</span></span></button></div>`)
 const picker=$('.split')
 picker.classList.add('rp-picker')
 const tracks=raceRoutes.map(net.route)
 if(midnight)tracks.unshift(tracks.pop())
 if(savedRoute)tracks.push(savedRoute)
 const film=$('.rp-view'),mapHost=$('.rp-atlas'),swap=$('.rp-switch'),help=$('.help')
 let pick=route,from=null,simulation=null
 function stopPreview(){
   if(!simulation)return
   simulation.close();simulation=null
   film.hidden=true;mapHost.inert=false;help.hidden=false
   picker.classList.remove('rp-playing')
   swap.innerHTML=previewLabel
 }
 function backToMap(){
   stopPreview()
   picker.querySelector('.option.active')?.scrollIntoView({block:'nearest',inline:'nearest'})
   swap.focus({preventScroll:true})
 }
 swap.onclick=()=>{
   if(simulation){backToMap();return}
   picker.classList.add('rp-playing')
   film.hidden=false;mapHost.inert=true;help.hidden=true
   swap.innerHTML=icon('back')+' Back to map'
   simulation=routePreview(film,pick,index,sceneModule,backToMap,{...options,weather:options.weather??(midnight?'midnight':undefined)})
   options={}
   film.querySelector(film.classList.contains('rp-showPhoto')?'.rp-return':'.rp-toggle').focus({preventScroll:true})
 }
 $('.choices').innerHTML=[...tracks,{name:'Draw a route'}].map(r=>'<button class="option">'+icon('route')+'<span><b>'+r.name+'</b><small>'+(r.start?'<span class="rp-endpoints">'+r.start+' – '+r.end+' · </span>'+km(r):'Choose two points')+'</small></span></button>').join('')
 function refresh(reset=false){
   stopPreview();swap.disabled=false
   $('.external').hidden=false
   const title=radio.theme(pick)
   $('h3').innerHTML=pick.name+' <em>'+km(pick)+'</em>'+
     (title?'<span class="rp-theme">'+icon('music')+title+'</span>':'')
   $('.external').href=directions(pick)
   $('.confirm').disabled=false
   const hint=pick.key==='japek-express'?'A fast toll-road sprint through illuminated tunnels and sweeping bends. Draft on the straights and watch for traffic.':
     pick.key==='pondok-gede'?'From Bekasi Cyber Park via Pekayon, Galaxy, Cikunir and Jatimakmur to Plaza Pondok Gede.':
     pick.key==='jatiwaringin'?'Cross Kalimalang and the toll road, then follow Jatiwaringin south to Plaza Pondok Gede.':
     pick.key==='kalimalang'?'Jatibening to Simpang BCP via Jembatan Caman. The canal is on your right.':pick.key==='bekasi-kota'?'Grand Metropolitan to Summarecon Bridge via BCP and Stadion Patriot. Open Preview route to jump to a landmark.':'Blue marks the start. Pink marks the finish. Tap the map to draw a route.'
   if(pick.closed)help.textContent='One lap. The blue marker is the start and finish.'
   else help.innerHTML='<span class="rp-hint">'+hint+'</span><span class="rp-legend"><span>'+pick.start+'</span> → <span>'+pick.end+'</span></span>'
   if(reset)map.fit(pick);else map.draw(pick,null)
   const i=tracks.findIndex(r=>r.key===pick.key&&r.name===pick.name)
   highlight(i<0?tracks.length:i)
 }
 function custom(){
  stopPreview();swap.disabled=true
  from=null;highlight(tracks.length);$('.confirm').disabled=true;$('.external').hidden=true;map.draw(null,null)
  $('.help').textContent='Tap the map to set your starting point.'
  $('h3').textContent='Custom route'
 }
 const map=atlas(mapHost,net,p=>{
  if(simulation)return
  if(!from){
   custom();from=net.snap(p).p;map.draw(pick,from);$('.help').textContent='Choose the finish at least 500 m away.';return
  }
  const result=net.route(['Custom route',from,p,'Start','Finish'])
  if(result.length<500){$('.help').textContent='Too short. Pick a finish at least 500 m from the start.';return}
  pick=result;from=null;refresh()
 })
 preview={close(){stopPreview();map.close()}}
 $('.rp-default').onclick=()=>{
   from=null;route=pick=tracks.find(t=>t.key==='kalimalang');refresh(true)
   help.textContent=savedRoute?'Kalimalang Sprint selected. Your custom route is still saved.':'Kalimalang Sprint selected as the current route.'
 }
 all('.option').forEach((el,i)=>el.onclick=()=>{if(i===tracks.length)custom();else{from=null;pick=tracks[i];refresh(true)}})
 $('.confirm').onclick=()=>{
   route=pick
   if(route.name==='Custom route'){
     savedRoute=route
     storage.setItem('route',JSON.stringify([route.name,route.points[0],route.points.at(-1)]))
   }
   menu()
 }
 refresh()
}
function scores(result,online=false,selected=route,nightBoard=game?.midnight??midnight){
 if(!route)return
 if(game)menu()
 sub('Leaderboard','')
 const tracks=raceRoutes.map(net.route)
 if(!online&&savedRoute)tracks.push(savedRoute)
 if(!online&&!tracks.some(t=>t.key===route.key))tracks.push(route)
 $('.choices').innerHTML=tracks.map(r=>'<button class="option">'+icon('trophy')+'<span><b>'+r.name+'</b><small>'+km(r)+'</small></span></button>').join('')
 $('.detail').classList.add('board')
 function choose(i,data){
   highlight(i)
   displayBoard($('.detail'),tracks[i],data,online,$('#multiplayer').hidden?null:mode=>scores(null,mode,tracks[i],nightBoard),nightBoard)
 }
 all('.option').forEach((el,i)=>el.onclick=()=>choose(i))
 choose(Math.max(0,tracks.findIndex(t=>t.key===selected.key)),result)
}
button('scores',()=>scores())
function pause(){
 if(loading||paused||!game||game.over||!scene)return
 if(match){
   releaseControls()
   const warning=!endpoint&&game.seat===0?'Leaving ends the hosted race.':'If you leave, your angkot will drive automatically.'
   modal('Live race','<p>The race continues while this menu is open. '+warning+'</p>',
     [['Keep racing',dismiss],['Leave race',menu]])
   return
 }
 paused=true;cancelAnimationFrame(request);queuedPulse=queuedFire=queuedAbility=false;audio.sound(null);keys.clear();touch.driving(false)
 const loc=viewpoint(route,game.racers[0].d)
 const at='<p class="pausedLocation">'+loc.point.replace(',',', ')+' · '+loc.heading+'°</p><div class="here"><a target="_blank" rel="noopener" href="'+loc.pano+'">Street View ↗</a><a target="_blank" rel="noopener" href="'+loc.satellite+'">Satellite ↗</a></div>'
 modal('Paused','<p>'+route.name+' · '+weatherLabels[weather]+' · '+clock(Math.max(0,game.t))+(scene.fps()?' · '+scene.fps()+' FPS':'')+'</p>'+(touch.active?'':at),[['Resume',resume],['Restart race',start],['Main menu',menu]])
 radio.pauseButton(dialog)
 const help=abilityGuide(index)+drivingOptions+(game.midnight?highwayGuide:'')+'<details class="nos-guide"><summary>Weapons and Slingshot</summary>'+battleGuide+'</details><details class="nos-guide"><summary>How to use NOS</summary>'+nitroGuide+'</details>'
 dialog.insertAdjacentHTML('beforeend',touch.active?
   '<details><summary>Driving controls and skill</summary>'+help+'</details><details><summary>Race location</summary>'+at+'</details>':help)
 touch.mount(dialog.querySelector('.drive-options'))
 dialog.scrollTop=0
}
function resume(){dismiss();paused=false;touch.driving(true);previous=performance.now();request=requestAnimationFrame(loop)}
dialog.oncancel=e=>{
 e.preventDefault()
 if(view!=='race'||match&&!game.over)dismiss()
 else if(paused)resume()
 else{dismiss();menu()}
}
button('pause',pause)
function finish(){
 touch.driving(false)
 audio.sound(null);audio.beep(840,.52)
 const t=game.t,record=!match&&(!best()||t<best())
 if(record)storage.setItem(bestKey(),t)
 const positions=['','1st','2nd','3rd','4th','5th','6th'],place=positions[game.place]
 const results=[['Passes',game.passes],['Hits',game.directHits+game.weaponHits],['Takedowns',game.takedowns],['Slingshots',game.slings]]
 const stats='<div class="raceStats">'+results.map(([name,n])=>'<div><b>'+n+'</b>'+name+'</div>').join('')+'</div>'
 if(match){
   match.close()
   dismiss()
   const result=game.won?'First among players':positions[game.humanPlace]+' among players'
   modal(result,'<p>'+route.name+' · '+place+' of 6 overall</p><h3>'+clock(t)+'</h3>'+stats,
     [['Multiplayer',()=>{menu();multiplayer()}],['Main menu',menu]])
   postMultiplayer(dialog,route,game,scores)
   return
 }
 modal('<em>'+place+'</em> place','<p>'+route.name+' · '+km(route)+'</p><h3>'+clock(t)+'</h3><p>'+(record?'New personal best!':'Personal best  '+clock(best()))+'</p>'+stats,[['Race again',start],['Main menu',menu]])
 postRace(dialog,route,game,scores)
}
let minimap,presentation
let previous,accum=0,counter,lastRefill=-1,lastPulse=null,queuedPulse=false,queuedFire=false,queuedAbility=false
const ui=Object.fromEntries(['message','progress','place','left','speed','time','nitro','bonus','lines','impact','skill','horn','rocket','ability','targetLock','incoming','weapons','nos','touch-nos','nos-action','turbo'].map(s=>[s,$('#'+s)]))
const rivalLabel=document.createElement('span')
rivalLabel.id='rival'
ui.left.before(rivalLabel)
const friend=$('#friend')
let showTags
// Update the lead label on resize, without querying viewport dimensions
// between HUD writes. Hidden attributes and meter fills also stay untouched
// while their values are unchanged.
let compactLead=innerWidth<890
addEventListener('resize',()=>{compactLead=innerWidth<890})
function setHidden(el,value){
 if(el.hidden!==value)el.hidden=value
}
function meterFill(el,key,value){
 const fill=value+'%'
 if(el.style.getPropertyValue(key)!==fill)el.style.setProperty(key,fill)
}
function targeting(reverse){
 const {rocket,blast,nextRocket,t}=game,button=ui.rocket,marker=ui.targetLock
 if(t<0){showTags?.(scene);return}
 const {incoming}=game,warning=ui.incoming
 const player=game.racers[0],mine=game.mineWarning,down=player.wreckUntil-t
 setHidden(warning,!incoming&&!mine&&down<=0)
 if(down>0||!incoming&&mine){
   const canClear=game.charge>=PULSE_COST&&t>=game.nextPulse&&mine<=20
   warning.classList.toggle('clear',false)
   writeMetric(warning.firstElementChild,down>0?'Wrecked':'Mine · '+Math.ceil(mine)+' m')
   writeMetric(warning.children[1],down>0?'Repairs in '+down.toFixed(1)+' s':canClear?'Klakson or dodge':'Change lanes')
   warning.lastElementChild.style.transform='scaleX('+(down>0?1-down/WRECK_TIME:mine/72)+')'
 }else if(incoming){
   const clear=Math.abs(game.racers[0].x-incoming.x)>=DODGE_WIDTH
   const block=game.charge>=PULSE_COST&&t>=game.nextPulse
   warning.classList.toggle('clear',clear)
   const title=clear?'Lane clear':'Incoming rocket'
   const parry=block&&t>=incoming.time+incoming.duration-PARRY_TIME
   const hint=parry?'Klakson for Burst':clear?'Stay clear':block?'Dodge or use Klakson':'Change lanes'
   if(warning.firstElementChild.textContent!==title)warning.firstElementChild.textContent=title
   if(warning.children[1].textContent!==hint)warning.children[1].textContent=hint
   warning.lastElementChild.style.transform='scaleX('+clamp(1-(t-incoming.time)/incoming.duration,0,1)+')'
 }
 const pickup=weapons[game.item],kind=game.item||'rocket'
 if(button.dataset.weapon!==kind){
   button.dataset.weapon=kind
   button.querySelector('[data-icon]').innerHTML=icon(kind)
   writeMetric(button.querySelector('b'),pickup?.name||'Rocket')
   button.style.setProperty('--color',pickup?.color||'#ffa66a')
   button.title=pickup?'Q · '+pickup.action+' '+pickup.name:'Q · Fire a homing rocket'
   button.ariaLabel=button.title
 }
 const reload=pickup?0:Math.max(0,nextRocket-t)
 const lock=rocket?.target||(!pickup&&!reload&&rocketTarget(game))
 const q=lock&&presentation.render.racers[lock]
 const tag=down>0?'Offline':pickup?touch.active?pickup.name:pickup.action:blast&&t-blast.time<.8?'Hit':rocket?'Flying':reload?Math.ceil(reload)+' s':lock?'Locked':'Ready'
 if(button.lastElementChild.textContent!==tag)button.lastElementChild.textContent=tag
 button.classList.toggle('ready',down<=0&&!reload)
 button.classList.toggle('locked',down<=0&&(!!lock||!!pickup))
 meterFill(button,'--ammo',100*(1-reload/ROCKET_COOLDOWN))
 const point=q&&!reverse&&scene.project(q.d,q.x,2.48+q.lift)
 setHidden(marker,!point||down>0||touch.active&&(!!mine||!!incoming||point[1]<34||point[1]>72))
 if(match){
   showTags(scene,marker.hidden?null:q)
   marker.classList.toggle('friend',!!q&&q.seat!==undefined&&!q.autoDriven)
 }
 if(marker.hidden)return
 marker.style.left=point[0]+'%'
 marker.style.top=point[1]+'%'
 marker.classList.toggle('tracking',!!rocket)
 meterFill(marker,'--body',Math.round(100*(1-q.damage)))
 marker.classList.toggle('critical',q.damage>=.55)
 const label=rocket?'IN FLIGHT':Math.max(1,Math.round(q.d-presentation.render.racers[0].d))+' M'
 if(marker.firstElementChild.textContent!==label)marker.firstElementChild.textContent=label
}
function writeMetric(element,value){
 const text=String(value)
 if(element.textContent!==text)element.textContent=text
}
let lastStats=-Infinity
// Replay and multiplayer encode the input synchronously. Refresh every key
// before polling the assist layer, which may modify steering and throttle.
const driveInput={},noInput={}
const held=(a,b)=>keys.has(a)||touch.has(a)||(!!b&&(keys.has(b)||touch.has(b)))
function loop(now){
 if(paused||!game||!scene)return
 const dt=clamp((now-previous)/1000,.001,.1);previous=now
 const input=driveInput
 input.gas=held('KeyW','ArrowUp');input.brake=held('KeyS','ArrowDown')
 input.left=held('KeyA','ArrowLeft');input.right=held('KeyD','ArrowRight')
 input.hand=held('Space');input.nitro=held('ShiftLeft','ShiftRight')
 input.pulse=queuedPulse||held('KeyE');input.fire=queuedFire||held('KeyQ')
 input.ability=queuedAbility||held('KeyX')
 const {left,right,gas}=input,tilt=touch.sample(now)
 if(match){
   const blocked=dialog.open||settings.open||document.hidden
   if(!blocked)touch.apply(input,game.t,tilt)
   match.input(blocked?noInput:input,now)
   queuedPulse=queuedFire=queuedAbility=false
   match.sample(now,presentation)
 }else{
   accum+=dt
   while(accum>=STEP&&!game.over){
     presentation.capture()
     input.gas=gas;input.left=left;input.right=right
     touch.apply(input,game.t,tilt)
     record(game.run,input)
     tick(game,input,STEP)
     queuedPulse=queuedFire=queuedAbility=false
     accum-=STEP
   }
   presentation.sample(accum/STEP)
 }
 const reverse=held('KeyR')
 scene.draw(dt,hood,reverse)
 audio.sound(game,input.gas,weather,hood&&!reverse)
 targeting(reverse)
 paintHud(now,scene.quality.statsInterval)
 minimap()
 if(game.over)finish();else request=requestAnimationFrame(loop)
}
function paintHud(now,interval){
 const p=game.racers[0],t=game.t,n=t<0?Math.ceil(-t):t<.8?'GO!':''
 const green=t<0&&t>=-LAUNCH_WINDOW
 ui.message.classList.toggle('green',green)
 if(counter!==n){counter=n;ui.message.textContent=n;if(n)audio.beep(n==='GO!'?920:420,.19)}
 if(game.notice!==ui.bonus.textContent&&game.until>t&&game.notice.startsWith('NITRO  +')&&game.until!==lastRefill){audio.beep(1050,.15);lastRefill=game.until}
 if(game.pulse&&lastPulse!==game.pulse){lastPulse=game.pulse;audio.pulse()}
 const remaining=Math.ceil(game.nextPulse-t)
 const offline=p.wreckUntil>t
 const armed=!offline&&remaining<=0&&game.charge>=PULSE_COST
 setHidden(ui.weapons,t<0)
 const power=skillStatus(game,index)
 writeMetric(ui.ability.lastElementChild,offline?'Offline':power.label)
 ui.ability.classList.toggle('ready',!offline&&power.ready)
 ui.ability.classList.toggle('active',!!game.ability)
 meterFill(ui.ability,'--fill',power.fill)
 ui.horn.classList.toggle('ready',armed)
 ui.horn.classList.toggle('locked',armed&&(game.targets>0||!!game.incoming||game.mineWarning>0&&game.mineWarning<=20))
 const status=offline?'Offline':remaining>0?remaining+' s':armed&&game.incoming?'Block':armed&&game.mineWarning>0&&game.mineWarning<=20?'Clear':armed&&game.targets&&!touch.active?'×'+game.targets+'   ·   32 N₂O':'32 N₂O'
 if(ui.horn.lastElementChild.textContent!==status)ui.horn.lastElementChild.textContent=status
 // Keep steering, targeting and sound at frame rate. The small readouts
 // don't need to rebuild their text nodes on every display refresh.
 if(now-lastStats>=interval||game.over){
   lastStats=now
   writeMetric(ui.place,game.place)
   writeMetric(ui.speed,Math.round(p.v*3.6))
   if(game.midnight)meterFill(ui.turbo,'--spool',Math.round(100*p.turbo))
   writeMetric(ui.time,clock(Math.max(0,t)))
   writeMetric(ui.left,Math.ceil(Math.max(0,route.length-p.d))+' M')
   if(match){
     let rival
     for(const q of game.racers){
       if(q===p||q.seat===undefined||q.autoDriven||q.finish)continue
       if(!rival||Math.abs(q.d-p.d)<Math.abs(rival.d-p.d))rival=q
     }
     const gap=rival&&Math.round(rival.d-p.d)
     const status=gap?Math.abs(gap)+' m '+(gap>0?'ahead':'behind'):'Level'
     writeMetric(rivalLabel,rival?game.names[rival.seat]+' · '+status:'Final driver')
   }else{
     // Keep the pursuing van in the race even when it is off camera.
     let runner
     if(game.place===1&&t>1)for(const q of game.racers){
       if(q!==p&&!q.finish&&(!runner||q.d>runner.d))runner=q
     }
     setHidden(rivalLabel,!runner)
     if(runner){
       const gap=Math.max(0,Math.round(p.d-runner.d))
       const closing=runner.v>p.v+1.5&&gap<100
       rivalLabel.classList.toggle('closing',closing)
       const label=touch.active||compactLead?'Lead '+gap+' m':cars[runner.car].id+' · '+gap+' m back'
       writeMetric(rivalLabel,label)
     }
   }
   ui.progress.style.transform='scaleX('+clamp(p.d/route.length,0,1)+')'
 }
 ui.nitro.style.transform='scaleX('+game.charge/100+')'
 const active=game.burst>0,ready=game.burstCharge>=100
 const fuel=Math.ceil(game.charge)
 const nosLabel=fuel+'%'
 const action=ready?'Tap':'Hold'
 writeMetric(ui['nos-action'],action)
 writeMetric(ui['touch-nos'].lastElementChild,active?'Burst':action+' NOS')
 ui['touch-nos'].classList.toggle('charged',ready||active)
 ui.nos.classList.toggle('firing',game.boost)
 if(ui.nos.lastElementChild.textContent!==nosLabel){
   ui.nos.lastElementChild.textContent=nosLabel
   ui['touch-nos'].style.setProperty('--tank',fuel+'%')
 }
 ui.nos.classList.toggle('locked',ready||active)
 ui.nos.classList.toggle('ready',game.charge>0&&p.v>4)
 const amount=active?game.burst/BURST_TIME:game.burstCharge*.01
 if(touch.active)meterFill(ui['touch-nos'],'--burst',Math.floor(amount*100))
 setHidden(ui.skill,amount<=0||t<0||touch.active)
 if(!ui.skill.hidden){
   const state=active?'firing':ready?'armed':''
   if(ui.skill.getAttribute('class')!==state)ui.skill.className=state
   const label=active?'Burst':ready?'Tap Shift':'Burst  '+Math.floor(amount*100)+'%'
   if(ui.skill.lastElementChild.textContent!==label)ui.skill.lastElementChild.textContent=label
   for(let i=0;i<4;i++)meterFill(ui.skill.firstElementChild.children[i],'--full',clamp(amount*4-i,0,1)*100)
 }
 ui.lines.style.opacity=active?.87:p.slingUntil>t||p.guardUntil>t?.64:game.boost?.44:game.launch>0?.29:p.v>42?.11:0;ui.impact.style.opacity=game.flash
 const sling=p.slingUntil>t,ram=p.guardUntil>t,draft=game.draftCharge
 const urgent=game.until>t&&game.notice!=='SLIPSTREAM'&&game.notice!=='SLINGSHOT'&&(!game.notice.endsWith(' READY')||game.notice.includes('·'))
 const mode=!ui.incoming.hidden||t<1||urgent?'':sling?'sling':ram?'ram':draft>=1?'ready':draft>0?'draft':''
 const text=mode==='sling'?'SLINGSHOT':mode==='ram'?'RAM':mode==='ready'?'STEER OUT':mode==='draft'?'DRAFT':''
 if(ui.bonus.dataset.mode!==mode)ui.bonus.dataset.mode=mode
 if(mode)meterFill(ui.bonus,'--fill',100*(sling?(p.slingUntil-t)/1.55:ram?(p.guardUntil-t)/3.35:draft))
 const notice=!ui.incoming.hidden?'':text?text:t<0?(touch.auto?'AUTO LAUNCH':game.armed?'HOLD':green?'GO FULL THROTTLE':t< -1?'GAS ON GREEN':''):t<.9?'':game.until>t?game.notice:active?'NITRO BURST':game.boost?'NITRO':game.drift?'DRIFT':''
 writeMetric(ui.bonus,notice)
}
function setupHud(grid){
 friend.hidden=!match
 ui.targetLock.classList.remove('friend')
 ui.weapons.hidden=ui.targetLock.hidden=ui.incoming.hidden=true
 const spec=abilities[index]
 ui.ability.querySelector('.power-logo').innerHTML=skillIcon(index)
 ui.ability.querySelector('b').textContent=spec.name
 ui.ability.querySelector('.power-kind').textContent=cars[index].id+' · Skill'
 ui.ability.classList.remove('active','ready')
 ui.ability.lastElementChild.textContent='On GO'
 ui.ability.style.setProperty('--fill','100%')
 ui.ability.style.setProperty('--color',spec.color)
 ui.ability.title=spec.name+' (X) · '+spec.description
 ui.ability.setAttribute('aria-label','Activate '+spec.name+'. '+spec.description)
 rivalLabel.className=match?'':'lead-gap'
 rivalLabel.hidden=!match
 $('#pause').ariaLabel=match?'Race menu':'Pause'
 const duel=match&&newDuel(route,grid.cars,weather==='midnight')
 if(duel)game=duel[grid.slot]
 else{game=newRace(route,index,weather==='midnight');game.run=[]}
 hud.classList.toggle('midnight-race',game.midnight)
 ui.turbo.hidden=!game.midnight
 presentation=motion(game)
 if(match)game.names=grid.names
 showTags=driverTags(friend,presentation.render,game.names)
 show('race');ui.message.textContent='';ui.skill.hidden=true
 ui.bonus.dataset.mode='';ui.bonus.textContent='';ui.lines.style.opacity=0;ui.impact.style.opacity=0
 return duel
}
async function start(grid){
 if(loading)return
 audio.wake()
 radio.start(route)
 weather=match?grid.weather:(!midnight&&firstForecast)||raceWeather(midnight,weather)
 firstForecast=null
 const tip=weather==='midnight'?'<section class="ability-info" style="--skill-color:var(--cyan)"><div><b>Midnight Race</b><span>6 racers · Full combat</span></div><p>Hold the throttle to spool the turbo. Lift or tap Brake into turns, then accelerate out.</p></section>':abilityGuide(index)
 const loader=loading=loadingScreen(moduleReady,tip,weatherLabels[weather])
 loader.element.classList.toggle('midnight',weather==='midnight')
 cancelAnimationFrame(request)
 keys.clear();touch.driving(false)
 try{
   if(route)loader.title(route.name)
   await loader.step(1,'Loading street map')
   await loader.wait(mapReady)
   if(!route)return
   loader.title(route.name)
   scene?.close();scene=null;paused=false;accum=0;counter=null;lastStats=-Infinity
   lastPulse=null;queuedPulse=queuedFire=queuedAbility=false
   const duel=setupHud(grid)
   await loader.step(5,'Loading 3D assets')
   const mod=await loader.wait(sceneModule())
   await loader.step(45,'Preparing angkots and traffic')
   await mod.prepareFleet(game.racers,loader.step)
   scene=mod.drive(world,presentation.render,route.key==='kalimalang',weather)
   await loader.step(53,'Setting up the starting grid')
   minimap=instruments(net,presentation.render,scene.quality)
   await scene.prepare(loader.step,loader.wait)
   await loader.step(94,'Rendering the first frame')
   scene.draw(.016,hood)
   if(world.firstElementChild?.getContext('webgl2')?.isContextLost())throw Error('WebGL context lost')
   await loader.step(100,match?'Waiting for all drivers…':'Ready to race')
   if(match){
     beginMultiplayer(game,route,grid)
     await loader.wait(match.ready(game,presentation,duel))
   }
   loader.close(!match);loading=null
   touch.driving(true)
   if(!match)beginRun(game,route)
   previous=performance.now()
   if(!match&&(document.hidden||settings.open))pause()
   else request=requestAnimationFrame(loop)
 }catch(e){
   loader.close()
   if(loader.roomError){roomClosed(loader.roomError);return}
   menu()
   if(loader.signal.aborted)$('#start').focus({preventScroll:true})
   else{
     console.error(e)
     if(!moduleReady)modal('Race download interrupted','<p>Check your connection and reload the game to retry the 3D download.</p>',[['Reload',()=>location.reload()],['Main menu',dismiss]])
     else openSettings(true)
   }
 }finally{
   loader.close()
   loading=null
 }
}
button('garage',garage)
button('route',routes)
button('start',start)
addEventListener('pointerdown',e=>{audio.wake();if(e.target.closest('button:not([data-key]):not(#hear-horn)'))audio.beep()},true)
addEventListener('keydown',e=>{
 if(hud.inert||dialog.open||settings.open||radio.open||$('#lobby').open)return
 if(loading){
   if(e.code==='Escape')loading.cancel()
   return
 }
 if(!route)return
 const code=e.code
 if(view==='explore'){if(code==='Escape')menu();return}
 if(view!=='race'&&code==='Space'&&e.target.closest('button'))return
 if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(code))e.preventDefault()
 keys.add(code);if(e.repeat)return
 audio.wake()
 if(code==='KeyM')$('#audio').click()
 else if(e.isTrusted)menuMusic()
 if(code==='KeyF')$('#fullscreen').click()
 if(view==='race'){
   if(code==='Escape'||code==='KeyP'){e.preventDefault();pause()}
   if(code==='KeyC')hood=!hood
   if(code==='KeyE')queuedPulse=true
   if(code==='KeyQ')queuedFire=true
   if(code==='KeyX')queuedAbility=true
   if(code==='KeyN')radio.next()
 }else if(code==='Escape')menu()
 else if(code.startsWith('Arrow')){
   let buttons=all(view==='home'?'#home nav button:not([hidden]),#garage,#route':'.option')
   const active=buttons.findIndex(b=>b===document.activeElement||b.classList.contains('active'))
   chosen=((active<0?0:active)+(['ArrowUp','ArrowLeft'].includes(code)?-1:1)+buttons.length)%buttons.length
   if(view==='home')buttons[chosen].focus();else{buttons[chosen].click();buttons[chosen].blur()}
 }else if(code==='Enter'&&!document.activeElement.matches('button,a,input,select,textarea,summary')){
   e.preventDefault();if(view==='home')start();else $('.confirm')?.click()
 }
})
addEventListener('keyup',e=>keys.delete(e.code))
function releaseControls(){
 keys.clear();touch.clear()
 queuedPulse=queuedFire=queuedAbility=false
 if(view==='race'&&!loading){
   if(match)match.input({})
   else pause()
 }
}
addEventListener('blur',releaseControls)
document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseControls()})
async function boot(){
 const data=await fetch('/roads.bin')
 if(!data.ok)throw Error('Street map unavailable')
 net=network(await data.arrayBuffer())
 const initial=menuRoutes(net,storage.getItem('route'))
 route=initial.route
 savedRoute=initial.custom
 endpoint=import.meta.env.VITE_COLYSEUS_URL||data.headers.get('X-Angkot-Multiplayer')
 $('#multiplayer').hidden=(!endpoint&&!document.querySelector('meta[name="race-direct"]'))||
   import.meta.env.MODE==='portable'||location.protocol==='file:'
 // Sky loading belongs to the chosen race. The menu and garage need neither panorama.
 if(query.has('course')){
   const name=query.get('course')
   route=raceRoutes.map(net.route).find(t=>t.key===name||t.name.toLowerCase().replaceAll(' ','-')===name)??route
 }
 if(query.get('car')==='jingga')index=4
 if(query.get('car')==='biru')index=0
 const body=cars.findIndex(c=>c.body===query.get('car')||c.id.toLowerCase()===query.get('car')?.toLowerCase())
 if(body>=0)index=body
 info()
 if(loading)return
 if(demoDevice&&query.has('sample')){
   const {sampleHud}=await import('./sampleHud.js')
   setupHud()
   sampleHud(game,query.get('sample'),hud)
   paintHud(0,0)
   instruments(net,game)()
   return
 }
 if(query.has('playlist'))radio.invite(query.get('playlist'))
 else if(query.has('soundtrack'))$('#radio-open').click()
 else if(query.has('radio'))radio.guide()
 else if(query.has('settings'))openSettings()
 else if(query.has('routes')||query.has('preview')){
   routes({landmark:query.get('landmark'),metres:query.has('m')?Number(query.get('m')):undefined,photos:query.has('photos'),
     weather:Object.hasOwn(weatherLabels,query.get('weather'))?query.get('weather'):undefined})
   if(query.has('preview'))$('.rp-switch').click()
 }
 else if(query.has('garage'))garage(query.get('traffic'))
 else if(query.has('tour'))explore(0,true)
 else if(query.get('explore')==='kalimalang')explore(query.has('m')&&Number.isFinite(+query.get('m'))?+query.get('m'):1022)
}
const mapReady=boot().catch(e=>{console.error(e);modal('Map unavailable','<p>Reload to retry loading the street map.</p>',[['Reload',()=>location.reload()]])})
