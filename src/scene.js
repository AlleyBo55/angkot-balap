import * as T from 'three'
import {graphicsOptions,gameCanvas} from './webgl.js'
import {photoBooth,orbit} from './inspection.js'
import {glow,van,sedan,pickup,dispose,vehicleDetail} from './graphics.js'
import {cars,clamp,mix} from './sim.js'
import bodies from './bodies.json' with {type:'json'}

import {rubber,recoil} from './roadfeel.js'
import {runningLights,lights} from './nightTraffic.js'
import {raceInstances} from './raceInstances.js'
import {deckHeight} from './flyoverProfile.js'
import {highwayCamera} from './highwayCamera.js'
import {signals} from './signals.js'
import {fuelDrums} from './drums.js'
import {battleFx} from './battleFx.js'
import {WRECK_TIME} from './battle.js'
import {combatFx} from './combatFx.js'
import {abilityFx} from './abilityFx.js'
import {sonic} from './sonic.js'
import {afterglow} from './afterglow.js'
import {climate,weatherRig,sunPosition} from './weather.js'
import {coatSplats,skylineSplats} from './splats.js'
import {roadLights} from './streetLights.js'
import {wetMirror} from './wetMirror.js'
import {lens} from './lens.js'
import {tyreSmoke} from './tyreSmoke.js'
import {qualityPlan,qualityMode,deviceHints} from './quality.js'
import {raceSky,prepareSkyLighting,roadShadows} from './skyLight.js'
import {finishTextures,uploadRaceTextures} from './raceAssets.js'
export {finishTextures}
export {prepareFleet} from './graphics.js'
import {pose,seatOnRoad,crashEffects} from './crash.js'
import {lightRig} from './models.js'
import {worksite} from './worksite.js'
import {district} from './city.js'
import {districtQueue} from './districtQueue.js'
import {banks} from './banks.js'
import {canalProbe} from './corridor.js'
import {landmarkFrame,flightPath} from './tour.js'
let renderer,outings=0
function daylight(scene,studio,quality){
 const low=quality.tier==='low'
 const sun=lightRig(scene,studio||!low)
 if(studio){
   const shadow=sun.shadow
   const pixels=Math.min(renderer.capabilities.maxTextureSize,low||quality.mobile?1024:2048)
   shadow.mapSize.set(pixels,pixels)
   shadow.normalBias=.003
   shadow.bias=-.000045
   shadow.intensity=.96
   sun.shadow.radius=5.5
   sun.intensity=1.9
   sun.color.setHex(0xfff5eb)
   sun.position.set(39,48,-32)
   const fill=scene.children.find(o=>o.isHemisphereLight)
   fill.intensity=.64
   fill.color.setHex(0xf7f9ff)
   fill.groundColor.setHex(0xc5bfb6)
   return sun
 }
 sun.intensity=low?3.01:4.02
 sun.color.setHex(0xfff1df)
 const fill=scene.children.find(o=>o.isHemisphereLight)
 fill.intensity=1.68
 fill.color.setHex(0xcce1ff)
 fill.groundColor.setHex(0xaa9e8e)
 sun.shadow.intensity=.96
 roadShadows(renderer,sun,quality,sunPosition)
 return sun
}
function init(host,racing=false){
 if(!renderer){
  renderer=new T.WebGLRenderer({...graphicsOptions,canvas:gameCanvas()})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  renderer.setClearColor(0,0);renderer.setPixelRatio(1)
 }
 const quality=qualityPlan(qualityMode(),deviceHints(globalThis.navigator,renderer.getContext?.()))
 renderer.shadowMap.enabled=!racing||quality.tier!=='low'
 renderer.shadowMap.type=racing?T.PCFSoftShadowMap:T.PCFShadowMap
 renderer.toneMapping=racing?T.NoToneMapping:T.ACESFilmicToneMapping
 renderer.toneMappingExposure=racing?1:.93
 host.append(renderer.domElement)
 const pipeline=racing?lens(renderer,quality):null
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(55,1,.09,490)
 camera.layers.enable(1)
 let w=0,h=0,bw=0,bh=0
 function resize(){
   w=Math.max(1,host.clientWidth);h=Math.max(1,host.clientHeight)
   camera.aspect=w/h
   // A 1x desktop display has spare pixels inside the garage budget.
   // Keep mobile, Performance and the real-time race at their usual sizes.
   const native=globalThis.devicePixelRatio||1
   const dpr=racing||quality.mobile?native:Math.max(1.5,native)
   const [x,y]=quality.dimensions(w,h,dpr,renderer.capabilities.maxTextureSize)
   if(x!==bw||y!==bh){bw=x;bh=y;renderer.setSize(x,y,false)}
   camera.updateProjectionMatrix()
 }
 const observer=new ResizeObserver(resize);observer.observe(host);resize()
 let frames=0,total=0,sampled=0
 function render(dt){
   if(dt&&dt<.15){
     total+=dt;frames++
     if(total>3){
       sampled=Math.round(frames/total)
       total=0;frames=0
     }
   }
   if(pipeline&&quality.sample(dt))resize()
   if(pipeline)pipeline.draw(scene,camera)
   else renderer.render(scene,camera)
 }
 return {scene,camera,render,pipeline,quality,fps:()=>sampled,close(warming){
   observer.disconnect()
   renderer.domElement.remove()
   const release=()=>{pipeline?.close();dispose(scene)}
   // Three polls material state during async compilation. Cancel returns
   // immediately but must keep those materials alive until polling ends.
   if(warming)warming.then(release,release)
   else release()
 }}
}
export function showroom(host,index,traffic=false,onPreview){
 const {scene,camera,render,quality,close}=init(host)
 // Softbox reflections, separate from the outdoor environment used in races.
 const studioMap=photoBooth(renderer,quality.mobile||quality.tier==='low')
 scene.environment=studioMap.texture
 scene.environmentIntensity=.48
 const studio=daylight(scene,true,quality)
 studio.shadow.camera.left=studio.shadow.camera.bottom=-4
 studio.shadow.camera.right=studio.shadow.camera.top=4
 studio.shadow.camera.near=55
 studio.shadow.camera.far=81
 studio.shadow.camera.updateProjectionMatrix()
 // A previous vehicle may still be downloading. Only the current paint
 // and its first rendered frame determine when this preview is ready.
 let model,pending=false
 const fill=scene.children.find(o=>o.isHemisphereLight),ambient=fill.intensity
 const dome=new T.PointLight(0xffe2bc,0,3.55,1.65)
 scene.add(dome)
 const inspection=orbit(host,camera,inside=>{
   // Only the inspection view lifts the cabin exposure. Retain the
   // studio's neutral backdrop and the exterior model's own colour.
   fill.intensity=inside?ambient*1.55:ambient
   dome.intensity=inside?2.72:0
   const lining=model.userData.paint.userData.insideCoach
   if(lining)lining.value=inside?1:0
   if(inside){
     const cabin=model.getObjectByName('Cabin')
     dome.position.set(.0,1.70,.26).applyMatrix4(cabin.matrixWorld)
   }
   render()
   if(!pending)return
   const map=model.userData.paint.map??model.userData.photoSheet
   if(map&&!map.image&&!map.userData.loadFailed)return
   pending=false
   onPreview?.(map?.userData.loadFailed?'failed':'ready')
 })
 const rim=new T.DirectionalLight(0xe8efff,1.18)
 rim.position.set(-3,3,5)
 scene.add(rim)
 function set(i,civilian=false){
  if(model){
    (model.userData.paint.map??model.userData.photoSheet)?.removeEventListener('ready',inspection.draw)
    scene.remove(model);dispose(model)
  }
  model=civilian?sedan(i):van(cars[i],true)
  coatSplats(model,civilian?100+i:i,quality,true)
  model.traverse(o=>{if(o.isSprite)o.visible=false})
  const map=model.userData.paint.map??model.userData.photoSheet
  map?.addEventListener('ready',inspection.draw)
  pending=true
  if(map&&!map.image)onPreview?.('paint')
  scene.add(model);inspection.set(model)
 }
 set(index,traffic)
 // Neutral seamless floor. Feather the perimeter into the garage background.
 const mask=new Uint8Array(256*256*4)
 for(let i=0;i<65536;i++){
   const d=Math.hypot((i%256)-127.5,Math.floor(i/256)-127.5)/128
   mask[4*i+1]=255*(1-T.MathUtils.smoothstep(d,.35,.99))
 }
 const falloff=new T.DataTexture(mask,256,256)
 falloff.magFilter=falloff.minFilter=T.LinearFilter
 falloff.needsUpdate=true
 const floor=new T.Mesh(new T.PlaneGeometry(14,14),new T.MeshStandardMaterial({color:0x45484d,roughness:.68,metalness:.08,transparent:true,alphaMap:falloff}))
 floor.receiveShadow=true;floor.position.y=-.005;floor.rotation.x=-Math.PI/2;floor.renderOrder=-3
 scene.add(floor)
 return {set,view:inspection.view,close(){
   (model.userData.paint.map??model.userData.photoSheet)?.removeEventListener('ready',inspection.draw)
   inspection.close()
   studio.shadow.dispose();studioMap.dispose();falloff.dispose();close()
 }}
}
export function drive(host,r,canal,weather='clear'){
 const {scene,camera,render,pipeline,fps,quality,close}=init(host,true)
 const low=quality.tier==='low',mid=quality.tier==='balanced'
 quality.weather=weather
 // Deal new paint to the traffic on every start of the engine.
 quality.outing=++outings
 const air=quality.climate=climate(weather)
 quality.raceCamera=camera
 const fixtures=roadLights(air)
 const drivingLights=air.night||air.storm
 const reach=low||air.mist||quality.mobile||weather==='storm'?2:3
 const sunDir=new T.Vector3(),sunUV=new T.Vector2()
 const sun=daylight(scene,false,quality),effects=crashEffects(scene,r,quality)
 scene.fog=new T.FogExp2(0xc6d6e3,low?.0074:.00416)
 scene.background=scene.fog.color
 const mirror=new T.WebGLRenderTarget(quality.probeSize||1,quality.probeSize/2||1,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 const forward=mirror.clone()
 const probe=new T.PerspectiveCamera(72,2,.22,137)
 let probeDelay=0,front=false,probesReady=false,shadowDelay=0
 const sheet=wetMirror(renderer,scene,camera,quality)
 probe.layers.enable(2)
 const horizon=raceSky(scene,air.storm)
 const works=worksite(scene,r)
 const chunks=new Map()
 const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches
 const rain=weatherRig(scene,camera,sun,horizon,quality,weather,reduceMotion)
 const models=r.racers.map((q,i)=>{const m=van(cars[q.car],true,{tier:quality.tier,player:i===0,climate:air});scene.add(m);return m})
 // At the resolution of a puddle or wing mirror the closed silhouette
 // carries the reflection. Keep upholstery and fittings in the main view.
 for(const model of models){
   model.getObjectByName('Cabin')?.traverse(part=>part.layers.set(1))
   model.getObjectByName('WingMirror')?.layers.set(1)
   sheet?.addAxles(model.userData.wheels)
 }
 const marks=rubber(scene)
 const shock=sonic(scene,r,reduceMotion)
 const ability=abilityFx(scene,r,quality,reduceMotion)
 const weapons=combatFx(scene,r,models,reduceMotion,quality)
 const battle=battleFx(scene,r,quality,reduceMotion)
 const drums=fuelDrums(scene,r)
 const streaks=afterglow(scene,models,r,reduceMotion,quality)
 const glass=models[0].userData.paint.userData
 glass.rearView.value=mirror.texture
 glass.frontView={value:forward.texture}
 const traffic=r.traffic.map((q,i)=>{const m=sedan(i,quality);scene.add(m);return m})
 const instances=raceInstances(scene,models,traffic)
 const skyline=skylineSplats(scene,r.track,quality)
 const coating=models.map((m,i)=>coatSplats(m,r.racers[i].car,quality,!i))
 const spray=traffic.map((m,i)=>coatSplats(m,100+i,quality))
 const indicators=signals(scene,r,models,traffic)
 const running=runningLights(scene,r,models,traffic,quality)
 const bolts=[pickup(),pickup(),pickup()];scene.add(...bolts)
 const [,,,tailX,tailY,tailZ]=lights[cars[r.racers[0].car].body]
 const trails=[-1,1].map(side=>{
   const light=glow('#ff124b',1.4,.68)
   light.position.set(tailX*side,tailY,tailZ+.06);models[0].add(light)
   const pool=new T.Mesh(new T.PlaneGeometry(.61,2.24),new T.MeshBasicMaterial({color:'#ff1b45',transparent:true,map:light.material.map,opacity:.38,blending:T.AdditiveBlending,depthWrite:false}))
   pool.rotation.x=-Math.PI/2;pool.position.set(tailX*side,.035,tailZ+.3);models[0].add(pool);light.userData.pool=pool
   return light
 })
 const tyres=tyreSmoke(scene,r,quality,models,traffic)
 const player=r.racers[0]
 const [,length,,height]=bodies[cars[player.car].body]
 const vanishing=new T.Vector3()
 const follow=highwayCamera(length,height,reduceMotion)
 let zoom=52,lastKey=-100
 const queue=districtQueue(i=>district(r.track,i,canal,quality),dispose)
 function addDistrict(i){
   if(chunks.has(i))return
   const chunk=queue.take(i)
   chunks.set(i,chunk);scene.add(chunk)
 }
 // The race clock stays frozen while all of the starting grid is built.
 // Yield between neighbourhoods so phones can paint progress and cancel.
 let warming,skyLight
 async function prepare(progress=async()=>{},wait=p=>p){
   const key=Math.floor(player.d/120)
   for(let i=key-1;i<=key+reach;i++){
     addDistrict(i)
     const n=i-key+2,total=reach+2
     await progress(53+Math.round(n/total*18),'Building the route · '+n+' / '+total)
   }
   await progress(72,'Loading textures')
   await wait(finishTextures((done,count)=>progress(72+Math.floor(10*done/count),'Loading textures · '+done+' / '+count,false)))
   await progress(82,'Preparing textures')
   await uploadRaceTextures(scene,renderer,progress)
   await progress(90,'Preparing lights and effects')
   skyLight??=prepareSkyLighting(renderer,scene,horizon,quality)
   warming=pipeline.prepare(scene,camera)
   await wait(warming)
   warming=null
 }
 const elevation=r.track.key==='bekasi-kota'?deckHeight:()=>0
 function draw(dt,hood,reverse=false,survey=false){
  if(reverse)hood=false
  const p=r.racers[0],key=Math.floor(p.d/120)
  air.deckHeight.value=elevation(p.d)
  skyline?.(p.d)
  const changed=key!==lastKey
  if(changed){
   for(let [i,chunk] of chunks)if(i<key-1||i>key+reach){scene.remove(chunk);dispose(chunk);chunks.delete(i)}
   for(let i=key-1;i<=key+reach;i++)addDistrict(i)
   lastKey=key
  }
  // Give the upcoming section at least half a block to build outside
  // the render pass. A jump or a missed deadline still builds on demand.
  if(!survey&&p.v>0&&p.d-key*120>=60&&(key+1)*120<=r.track.length)queue.schedule(key+reach+1)
  // Beyond this distance exponential fog leaves less than 1% contrast.
  const visibleRange=Math.min(reach*120,2.16/scene.fog.density)
  r.racers.forEach((q,i)=>{
   // All six angkots retain their cabin, optics and working suspension.
   const m=models[i],gap=q.d-p.d
   m.visible=i?!q.finish&&gap>=-118&&gap<visibleRange:!hood&&survey!=='survey'
   // Keep a bumper-to-bumper rival from blocking the chase camera.
   // A rear view flips which side of the player's van needs clearance.
   if(i&&!hood&&!survey&&Math.abs(q.x-p.x)<1.75){
     const behind=reverse?gap:-gap
     if(behind>2&&behind<12)m.visible=false
   }
   if(i&&!m.visible)return
   if(i)vehicleDetail(m,gap,quality)
   coating[i](gap)
   const loc=r.track.at(q.d,q.x)
   m.position.set(loc.x,.014,loc.z)
   m.rotation.order='YXZ';m.rotation.y=-loc.a-Math.PI/2-q.lean
   m.userData.contact.visible=true
   pose(m,q,loc.a,!i&&r.drift,!i&&r.launch>.58)
   seatOnRoad(m,loc)
   if(!survey)marks(m,q,r.t,Math.abs(q.slide)>1.55||(!i&&(r.drift||r.launch>.64||(r.braking&&p.v>25))))
  })
  r.traffic.forEach((q,i)=>{
   const m=traffic[i];m.visible=q.d<r.track.length-40&&q.d-p.d<visibleRange&&q.d>p.d-118
   if(!m.visible)return
   vehicleDetail(m,q.d-p.d,quality)
   spray[i](q.d-p.d)
   const loc=r.track.at(q.d,q.x);m.position.set(loc.x,0,loc.z);m.rotation.y=-loc.a-Math.PI/2-(q.lean??Math.atan2(q.lat,Math.max(q.v,6)));pose(m,q,loc.a)
   seatOnRoad(m,loc)
   if(!survey)marks(m,q,r.t,Math.abs(q.slide)>1.55)
  })
  let used=0
  for(const q of r.pickups)if(!q.taken&&q.d>p.d-2&&q.d<p.d+Math.min(290,reach*120)){
   const m=bolts[used++],loc=r.track.at(q.d,q.x)
   m.visible=true;m.position.set(loc.x,(loc.y||0)+.22*Math.sin(r.t*4),loc.z);m.rotation.y=-loc.a-Math.PI/2
  }
  for(;used<bolts.length;used++)bolts[used].visible=false
  works()
  effects(dt,hood)
  weapons(dt)
  instances.contacts()
  battle(hood||reverse,!!survey)
  drums(!!survey)
  indicators()
  running()
  shock()
  ability(survey)
  air.stormUpdate?.(r.t,r.track,p.d)
  rain?.(r.t,p.v)
  streaks(hood||reverse||survey)
  trails.forEach((light,i)=>{
    const broken=p.crush[i+2]>.58
    const braking=r.braking||r.drift||r.flash>.1
    light.material.opacity=broken?0:braking?(drivingLights?.89:.36):drivingLights?.14:0
    light.userData.pool.material.opacity=broken?0:braking?(drivingLights?.41:.086):drivingLights?.19:0
  })
  tyres(dt,hood)
  const pos=r.track.at(p.d,p.x)
  fixtures?.(chunks,pos,reverse)
  air.beams.set(pos.x,pos.z,Math.cos(pos.a+p.lean),Math.sin(pos.a+p.lean))
  // Keep the boom warm during a glance back or a switch to the hood.
  const rig=follow(dt,r,pos,camera.aspect)
  const {thrust,pace,bend}=rig,head=pos.a
  const chase=!survey&&!hood&&!reverse
  const kick=chase&&!reduceMotion?recoil(r.hit,r.t-p.lastHit):0
  const yawKick=kick*(r.hit?.x||0)
  const brakeKick=kick*(r.hit?.end||0)
  const portrait=clamp((1.16-camera.aspect)/.68,0,1)
  const aim=chase?rig:r.track.at(p.d+12,p.x*.90)
  const profile=models[0].scale
  const distance=survey?6.25*profile.z+.64+1.4*portrait:rig.back+.22
  // Open the chase shot during a rollover, then smoothly settle on the
  // repaired van before the controls come back. Never move the race clock.
  const rollTime=clamp(1-(p.wreckUntil-r.t)/WRECK_TIME,0,1)
  const pullBack=chase&&!reduceMotion&&p.wreckUntil>r.t?Math.sin(rollTime*Math.PI)**2:0
  const back=hood?-1.83*profile.z:distance-.54*brakeKick+2.75*pullBack
  const side=(chase?rig.side:0)+(reduceMotion?0:clamp(p.yaw*1.15,-.34,.34))+yawKick*.51
  // Vibration follows engine and road speed. A crash adds a single
  // directional impulse with a short rebound instead of frame-rate jitter.
  const shake=reduceMotion||survey?0:r.shake+.085*thrust
  const blast=r.wrecks.findLast(e=>Math.abs(e.d-p.d)<48&&r.t-e.time<.55)||r.blast
  const blastAge=blast?r.t-blast.time:Infinity
  const wave=reduceMotion||survey||blastAge>=.55?0:
     Math.exp(-blastAge*6)*Math.sin(32*blastAge)*clamp(1-Math.abs(blast.d-p.d)/130,0,1)
  // Couple the hood view to the existing sprung chassis. Transfer only
  // part of the pitch to the driver's eye and cap impact displacement.
  const sprung=hood&&!reduceMotion&&!survey
  const pitchTravel=sprung?clamp(p.pitch,-.052,.052):0
  const heave=sprung?clamp(p.lift,-.045,.085)+pitchTravel*.86:0
  const rumble=.122*wave+heave+shake*(.071*Math.sin(81*r.t)+.041*Math.sin(127*r.t))
  const lift=rig.lift-.16*brakeKick
  camera.position.set(pos.x-Math.cos(head)*back-Math.sin(head)*side,
     (hood?1.52:survey?.67+1.91*profile.y:lift)+rumble+pullBack*.68,
     pos.z-Math.sin(head)*back+Math.cos(head)*side)
  if(reverse){
    const far=r.track.at(p.d+6,p.x)
    camera.position.set(far.x,2.32,far.z)
    aim.x=pos.x-3*Math.cos(head);aim.z=pos.z-3*Math.sin(head)
  }
  // For comparison with a street photograph, sit at windscreen height
  // on the sampled road. Playing the route restores the chase camera.
  const shot=survey==='survey'
    ?{from:r.track.at(p.d),target:r.track.at(p.d+22),height:1.6,aimHeight:1.42,fov:55+portrait*14}
    :survey?.focus?landmarkFrame(r.track,survey.focus,camera.aspect):
    typeof survey==='object'?flightPath(r.track,survey,camera.aspect):null
  const flight=!!shot||survey==='air'
  const bank=flight&&banks(r.track,p.d)
  if(shot){
    camera.position.set(shot.from.x,shot.height,shot.from.z)
    aim.x=shot.target.x;aim.z=shot.target.z
  }else if(bank){
    const lift=clamp(1.35/camera.aspect,1,1.8)
    const from=r.track.at(p.d-36*lift,bank.near+7)
    camera.position.set(from.x,48*lift,from.z)
    const to=r.track.at(p.d+19,bank.near+7)
    aim.x=to.x;aim.z=to.z
  }
  const aimHeight=lift-Math.tan(rig.pitch)*Math.hypot(aim.x-camera.position.x,aim.z-camera.position.z)
  let targetHeight=shot?shot.aimHeight:flight?0:hood?1.14+pitchTravel*3.8:chase?aimHeight:1.04
  if(r.track.key==='bekasi-kota'){
    const eyeD=reverse?p.d+6:p.d-back
    const reach=reverse?-3:chase?Math.hypot(aim.x-pos.x,aim.z-pos.z):12
    camera.position.y+=shot?shot.from.y||0:flight?pos.y:elevation(eyeD)
    targetHeight+=shot?shot.target.y||0:flight?pos.y:elevation(p.d+reach)
  }
  camera.lookAt(aim.x,targetHeight,aim.z)
  const roll=chase?rig.roll:reduceMotion?0:-p.lean*.07-p.roll*.23
  camera.rotateZ(roll+rumble*.106-.068*yawKick)
  const fov=(hood?65:54)+4.1*pace+1.8*bend+10*portrait+11*thrust
  zoom=chase?rig.fov-3.2*brakeKick+5*pullBack:r.t<0?fov:mix(zoom,fov,1-Math.exp(-dt*8))
  if(survey)zoom=shot?shot.fov:flight?57:61
  camera.fov=zoom+wave*2.1;camera.updateProjectionMatrix()
  horizon.visible=!!horizon.material.map.image
  sun.userData.follow(r.track.at(p.d+17))
  // Resolve fog visibility against this frame, including preview seeks.
  for(const chunk of chunks.values())chunk.userData.commute?.(r.t)
  // Alternate two directional probes at the vehicle. Only the first frame
  // needs both. The body samples the one facing each reflected ray.
  let probeFrame=false
  probeDelay-=dt
  const combat=!!r.rocket||blastAge<.46||!!r.ability||r.shake>.18
  const idle=p.v<.25&&!combat&&!survey
  if(low||hood||flight||quality.pressure===2&&(quality.auto||quality.mobile||mid))glass.mirrorActive.value=0
  else if((probeDelay<=0&&!(mid&&combat))||!glass.mirrorActive.value){
    probeDelay=idle?.24:quality.probePeriod*(combat?2:1)
    models[0].visible=false
    renderer.shadowMap.autoUpdate=false
    const dx=Math.cos(pos.a+p.lean),dz=Math.sin(pos.a+p.lean)
    // The loader populates both maps. Returning from the hood or a slow
    // spell can reuse the other map until the next alternating update.
    const passes=probesReady?1:2
    for(let i=0;i<passes;i++){
      const dir=front?1:-1,y=front?2.02*profile.y:1.58
      const x=pos.x+dir*dx*2.18*profile.z,z=pos.z+dir*dz*2.18*profile.z
      probe.position.set(x,y+elevation(p.d+dir*2.18),z)
      probe.lookAt(x+dir*dx*14,y+elevation(p.d+dir*16)+(front?3.08:1.22),z+dir*dz*14)
      renderer.setRenderTarget(front?forward:mirror)
      renderer.render(scene,probe)
      canalProbe(r.track,probe,front?forward:mirror,front)
      front=!front
    }
    renderer.setRenderTarget(null)
    renderer.shadowMap.autoUpdate=true
    models[0].visible=true
    probeFrame=probesReady
    probesReady=true
    glass.mirrorActive.value=1
  }
  camera.updateMatrixWorld()
  const mirrorFrame=sheet?.expose(dt,pos,reverse,flight,probeFrame,idle)
  sunDir.copy(sunPosition).add(camera.position).project(camera)
  sunUV.set(.5+sunDir.x*.5,sunDir.z>1?-1:.5+sunDir.y*.5)
  vanishing.set(Math.cos(head),0,Math.sin(head)).multiplyScalar(100).add(camera.position).project(camera)
  pipeline.update(dt,r,reduceMotion,sunUV,reverse||flight?null:vanishing)
  // Work in elapsed seconds so high refresh screens do not multiply
  // the shadow cost. Force an update after a jump to a new viewpoint.
  shadowDelay-=dt
  // Stagger expensive work on adaptive devices. Never postpone two
  // consecutive shadow updates, or reuse after a survey seek or teleport.
  const stagger=(probeFrame||mirrorFrame)&&(quality.auto||quality.mobile||mid||air.night)&&shadowDelay>-.015
  const reuse=!low&&(shadowDelay>.0005||stagger)&&!survey&&!changed
  if(!reuse)shadowDelay=idle?.125:quality.shadowPeriod
  renderer.shadowMap.autoUpdate=!reuse
  try{
    instances.wheels(camera)
    render(dt)
  }finally{
    instances.restore()
    renderer.shadowMap.autoUpdate=true
  }
 }
 const pin=new T.Vector3()
 function project(d,x,y=0){
   const point=r.track.at(d,x)
   pin.set(point.x,y+(point.y||0),point.z).project(camera)
   if(pin.z>1||pin.z< -1||Math.abs(pin.x)>.91||Math.abs(pin.y)>.78)return null
   return [(pin.x+1)*50,(1-pin.y)*50]
 }
 return {draw,project,racerVisible:i=>models[i].visible,fps,quality,prepare,close(){queue.close();skyLight?.dispose();sheet?.close();mirror.dispose();forward.dispose();sun.shadow.dispose();close(warming)}}
}
