import {daylight} from './avenue.js'
import * as T from 'three'
import {newRace,cars} from '../sim.js'
import {network,presets} from '../routes.js'
import {van,sedan,vehicleDetail,prepareFleet} from '../graphics.js'
import {streetFinish} from './vehicles.js'
import {pose} from '../crash.js'
import {climate,weatherRig,sunPosition} from '../weather.js'
import commuter from '../commute-meshes.json' with {type:'json'}
import {lightRig,model} from '../models.js'
import {lens} from '../lens.js'
import {wetMirror} from '../wetMirror.js'
import {runningLights,lights} from '../nightTraffic.js'
import {tyreSmoke} from '../tyreSmoke.js'
import {qualityPlan,deviceHints} from '../quality.js'
import {raceSky,prepareSkyLighting,roadShadows} from '../skyLight.js'
import {finishTextures,uploadRaceTextures} from '../raceAssets.js'
import * as audio from '../audio.js'
import {tuning as C,createDrive} from './motion.js'
import {blocks,loopSpace} from './world.js'
import {streetLife} from './life.js'
import {meter,resolution} from './timing.js'

const $=id=>document.getElementById(id),params=new URLSearchParams(location.search)
const manual=params.has('inspect'),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const route=network(new ArrayBuffer(0)).route(presets.find(row=>row[0]==='Bekasi Kota'))
const index=Math.max(0,cars.findIndex(car=>car.id===(params.get('car')||'K02').toUpperCase()))
const mode=params.has('day')?'clear':'night-rain'
const sim=createDrive(newRace(route,index),Math.min(C.start+C.length-.01,Math.max(C.start,Number(params.get('m'))||C.spawn)),reduced)
const {view:r}=sim,p=r.racers[0],space=loopSpace(r.track)
// The existing Bekasi route theme runs through the game's mixer.
let song,level,silent=false,prevMark=-10
function wake(){
 if(manual||silent||!audio.enabled)return
 audio.wake()
 if(!song){
   song=new Audio('/radio/patriot-city.mp3');song.loop=true
   level=audio.musicLevel(song);level(.16)
 }
 if(song.paused)song.play().catch(()=>{})
}
const input={gas:false,brake:false,left:false,right:false}
const renderer=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance'})
$('drive').append(renderer.domElement)
const timings=meter(renderer),adaptive=resolution()
const base=qualityPlan('auto',deviceHints(navigator,renderer.getContext()))
const quality={...base,weather:mode,climate:climate(mode),get scale(){return adaptive.scale}}
const air=quality.climate,scene=new T.Scene(),camera=new T.PerspectiveCamera(55,1,.09,490)
// Vehicle deposits are a close-view detail. Keep them out of the road probe.
camera.layers.enable(1)
const sun=lightRig(scene,quality.tier!=='low'),lensFX=lens(renderer,quality)
roadShadows(renderer,sun,quality,sunPosition)
scene.fog=new T.FogExp2(0xc6d6e3,.00416);scene.background=scene.fog.color
const horizon=raceSky(scene,air.storm)
const sheet=wetMirror(renderer,scene,camera,quality)
const rain=weatherRig(scene,camera,sun,horizon,quality,mode,reduced)
daylight(air,horizon,sun,scene)
const skyUV=new T.Vector2(),sunDir=new T.Vector3(),vanishing=new T.Vector3(),loc={}
let raf,streets,driver,traffic,lightsOn,life,tracks,paused=false,previous=0,stats=false,ready=false

function resize(){
 const w=innerWidth,h=innerHeight
 const scale=Math.min(devicePixelRatio||1,Math.sqrt(Math.min(quality.tier==='low'?640000:Infinity,quality.mobile?C.mobilePixels:C.maxPixels)/(w*h)))*adaptive.scale
 renderer.setSize(Math.floor(w*scale),Math.floor(h*scale),false)
 camera.aspect=w/h;camera.updateProjectionMatrix()
}
function place(model,q,player){
 const gap=q.d-p.d
 model.visible=player||(gap>-9&&gap<(quality.mobile?124:183)&&!(gap< -2&&Math.abs(q.x-p.x)<1.89))
 if(!model.visible)return
 model.userData.surface?.(gap,q.v,q.odometer)
 if(q.type!=='bike'&&!player)vehicleDetail(model,gap,quality)
 const point=space.at(q.d,q.x,loc)
 model.position.set(point.x,player?.014:q.dir<0?-.028:0,point.z)
 model.rotation.order='YXZ';model.rotation.y=-point.a-Math.PI/2-q.lean+(q.dir<0?Math.PI:0)
 if(q.type==='bike')return
 // Odometer is continuous over the lap boundary even though the street
 // position wraps. The shared axle solver cancels body pitch and roll.
 const d=q.d;q.d=q.odometer
 pose(model,q,point.a)
 q.d=d
}
function aim(){
 const point=space.at(p.d,p.x,loc),a=point.a,c=Math.cos(a),s=Math.sin(a)
 const rig=r.camera,narrow=Math.max(0,1-camera.aspect)
 const back=rig.back+1.8*narrow
 const lag=T.MathUtils.clamp(rig.lateral-p.x,-1.08,1.08)
 const shift=T.MathUtils.clamp(p.x+lag,-6.42,6.42)-p.x
 const lift=C.eye+.35*narrow
 camera.position.set(point.x-back*c-shift*s,lift,point.z-back*s+shift*c)
 camera.fov=rig.zoom
 const head=a+rig.look
 camera.lookAt(point.x+14*Math.cos(head),lift-(back+14)*(.145+.042*narrow),point.z+14*Math.sin(head))
 camera.rotateZ(rig.bank+rig.shake*.62)
 camera.rotateX(rig.shake*.75)
 if(manual&&params.has('survey')){
   camera.position.set(point.x,1.61,point.z);camera.fov=35
   camera.lookAt(point.x+22*Math.cos(a-.195),3.02,point.z+22*Math.sin(a-.195))
   driver.visible=false
 }
 camera.updateProjectionMatrix();camera.updateMatrixWorld()
 air.beams.set(point.x,point.z,Math.cos(a+p.lean),Math.sin(a+p.lean))
 sun.userData.follow({x:point.x+c*17,z:point.z+s*17})
 sunDir.copy(sunPosition).add(camera.position).project(camera)
 skyUV.set(.5+sunDir.x*.5,sunDir.z>1?-1:.5+sunDir.y*.5)
 vanishing.set(c,0,s).multiplyScalar(100).add(camera.position).project(camera)
 return point
}
function draw(dt){
 rain?.(r.t,p.v)
 streets(p.d)
 place(driver,p,true)
 for(let i=0;i<traffic.length;i++)place(traffic[i],r.traffic[i],false)
 life(r.t);lightsOn();tracks(dt)
 const point=aim()
 sheet?.expose(dt,point,false,false,false)
 lensFX.update(dt,r,reduced,skyUV,vanishing)
 lensFX.draw(scene,camera)
}
function frame(dt,controls=input){
 timings.begin()
 sim.advance(dt,controls)
 draw(dt)
 if(!manual){
   audio.sound(r,input.gas,mode,false)
   level?.(.139+p.v/C.top*.117+r.chain*.009)
   if(r.mark!==prevMark){prevMark=r.mark;audio.beep(470+49*r.chain,.057)}
 }
 const ms=timings.end(dt)
 if(!manual&&adaptive.sample(dt,ms))resize()
}
let lastStamp=0
function ui(){
 $('speed').textContent=Math.round(p.v*3.6)
 $('info').textContent=(p.odometer*.001).toFixed(2)+' km  ·  Lap '+(1+Math.floor((p.odometer+initialD-C.start)/C.length))
 if(p.v>2)$('hint').hidden=true
 const celebrating=r.chain>0&&r.t-r.mark<1.5
 $('reward').hidden=!celebrating
 if(celebrating)$('reward').textContent='Clean pass ×'+r.chain+'   ·   '+r.points+' pts'
 if(!timings.last||lastStamp===timings.revision)return
 lastStamp=timings.revision
 const s=timings.last
 $('meter').textContent=Math.round(1000/s.frameMs)+' FPS'
 if(stats)$('stats').textContent=[s.frameMs.toFixed(2)+' ms    '+Math.round(adaptive.scale*100)+'%',
 s.calls+' calls    '+s.triangles.toLocaleString('en-US')+' tris',
 'CPU frame     '+s.cpuMs.toFixed(2)+' ms',...(s.gpuMs==null?[]:['GPU frame     '+s.gpuMs.toFixed(2)+' ms']),s.source+' per pass',
 ...Object.entries(s.passes).map(([k,v])=>k.padEnd(18)+v.ms.toFixed(2)+' ms')].join('\n')
}
const initialD=p.d
function loop(now){
 if(paused||manual)return
 const dt=previous?Math.min((now-previous)/1000,C.maxCatchup):1/60
 previous=now
 frame(dt);ui();raf=requestAnimationFrame(loop)
}
function pause(on){
 if(!ready||manual||on===paused)return
 paused=on;previous=0;cancelAnimationFrame(raf)
 $('hold').textContent=on?'Resume':'Pause'
 for(const key of Object.keys(input))input[key]=false
 for(const button of document.querySelectorAll('[data-action]'))button.classList.remove('on')
 if(on){audio.sound(null,false,mode,false);song?.pause()}
 else{wake();raf=requestAnimationFrame(loop)}
}
function showStats(value){stats=value;timings.set(value);$('stats').hidden=!value}
const controls={ArrowUp:'gas',KeyW:'gas',ArrowDown:'brake',KeyS:'brake',ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right'}
function keys(e){
 if(e.target===$('vehicle')&&e.type==='keydown')return
 const action=controls[e.code],down=e.type==='keydown'
 if(action){
   e.preventDefault()
   if(down&&!e.repeat){wake();if(paused)pause(false)}
   input[action]=down
 }else if(down&&!e.repeat){
   if(e.code==='KeyP'||e.code==='Escape')pause(!paused)
   if(e.code==='KeyF')showStats(!stats)
   if(e.code==='KeyM'){silent=!audio.enabled?false:true;audio.toggle();if(silent)song?.pause();else wake()}
   if(e.code==='KeyE'){audio.wake();audio.previewHorn()}
 }
}
addEventListener('keydown',keys);addEventListener('keyup',keys)
for(const button of document.querySelectorAll('[data-action]')){
 button.onpointerdown=e=>{button.setPointerCapture(e.pointerId);wake();pause(false);input[button.dataset.action]=true;button.classList.add('on')}
 button.onlostpointercapture=()=>{input[button.dataset.action]=false;button.classList.remove('on')}
}
$('meter').onclick=()=>showStats(!stats)
$('hold').onclick=()=>pause(!paused)
$('route').textContent=cars[index].id
for(const car of cars)$('vehicle').add(new Option(car.id+'  '+car.name,car.id,false,car.id===cars[index].id))
$('vehicle').onchange=e=>{const url=new URL(location.href);url.searchParams.set('car',e.target.value);location.href=url.href}
addEventListener('resize',resize);addEventListener('blur',()=>pause(true))
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause(true)})
async function start(){
 resize()
 await prepareFleet(r.racers,async()=>{})
 driver=van(cars[index],true,{tier:quality.tier,player:true,climate:air})
 driver.userData.surface=streetFinish(driver,index,quality,true)
 scene.add(driver)
 traffic=r.traffic.map((q,i)=>{
   if(q.type!=='bike'){
     const m=sedan(q.type,quality)
     m.userData.surface=streetFinish(m,100+i,quality)
     return m
   }
   const rider=model('MotorBebek',null,commuter)
   rider.material.side=T.DoubleSide
   rider.material.onBeforeCompile=shader=>{
     shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
       if(vColor.r>.995)outgoingLight+=vColor.rgb*1.75;
       #include <opaque_fragment>
     `)
   }
   return rider
 })
 scene.add(...traffic)
 lightsOn=runningLights(scene,r,[driver],traffic.filter((_,i)=>r.traffic[i].type!=='bike'),quality)
 // Spray follows wrapped positions and the opposing lanes' reversed heading.
 const wakes=Object.create(r)
 wakes.track=Object.create(r.track);wakes.track.at=space.at
 wakes.traffic=r.traffic.map(q=>{
   if(q.dir>0)return q
   const proxy=Object.create(q)
   Object.defineProperty(proxy,'lean',{get:()=>Math.PI+q.lean})
   return proxy
 })
 tracks=tyreSmoke(scene,wakes,quality,[driver],traffic)
 streets=await blocks(scene,r.track,space,quality,async(n,count)=>{
   $('progress').textContent='Jalan Ahmad Yani · '+n+' / '+count
   await new Promise(requestAnimationFrame)
 })
 life=streetLife(scene,r,space,quality,reduced,traffic,driver,lights)
 $('progress').textContent='Preparing lights…'
 await finishTextures(()=>{})
 await uploadRaceTextures(scene,renderer,async()=>new Promise(requestAnimationFrame))
 const skyLight=prepareSkyLighting(renderer,scene,horizon,quality)
 window.addEventListener('pagehide',event=>{if(!event.persisted)skyLight?.dispose()})
 await lensFX.prepare(scene,camera)
 draw(0)
 $('status').hidden=true
 ready=true
 showStats(params.has('stats')||manual)
 if(manual){
   document.querySelectorAll('header,footer,nav,#stats').forEach(o=>o.hidden=true)
   window.streetTest={r,sim,scene,frame,draw,timings,renderer,camera,quality,driver,traffic,cars,T,van,streetFinish,prepareFleet,finishTextures,pose,lensFX}
 }else raf=requestAnimationFrame(loop)
}
start().catch(err=>{$('progress').textContent=err.message;console.error(err)})
