import {drivetrain} from './roadAudio.js'

const clamp=x=>Math.max(0,Math.min(1,x))
const fresh=(r,event)=>event&&event.time<=r.t&&r.t-event.time<.24
const pan=(dx,distance)=>Math.tanh(dx/(2.8+.09*distance))
const empty=[]

// Induction harmonics above the existing exhaust. One cycle at 2400 RPM
// spans two firings, with slightly unequal pressure at the two intakes.
function intake(ctx){
 const buffer=ctx.createBuffer(1,1200,48000)
 const samples=buffer.getChannelData(0)
 for(let i=0;i<samples.length;i++){
   const a=2*Math.PI*i/samples.length
   samples[i]=(.55*Math.sin(4*a)+.24*Math.sin(6*a+.3)+.18*Math.sin(10*a+.7))*(.84+.16*Math.cos(a))
 }
 return buffer
}

// All voices feed the same pausable race gain as the engine. No extra
// context or stream, and at most one moving rival and one funnel at once.
export function battleAudio(ctx,out,noise,white){
 const buffer=intake(ctx),sessions=new WeakMap()
 function layer(source,spatial=false){
   const level=ctx.createGain()
   level.gain.value=0
   source.connect(level)
   const stereo=spatial&&ctx.createStereoPanner?.()
   if(stereo){level.connect(stereo);stereo.connect(out)}
   else level.connect(out)
   let previous=0,slew
   return {pan:stereo?.pan,volume(target,t,smoothing){
     if(target===previous&&smoothing===slew)return
     previous=target;slew=smoothing
     level.gain.setTargetAtTime(target,t,smoothing)
   }}
 }
 function motor(spatial){
   const loop=ctx.createBufferSource()
   loop.buffer=buffer;loop.loop=true
   const voice=layer(loop,spatial)
   loop.start(0,spatial?.007:0)
   return {...voice,rate:loop.playbackRate}
 }
 const player=motor(false),rival=motor(true)
 const filter=ctx.createBiquadFilter()
 filter.type='bandpass';filter.frequency.value=340;filter.Q.value=1.3
 noise.connect(filter)
 const funnel=layer(filter,true)
 const layers=[player,rival,funnel]

 // A cue uses a shared spatial position. Each transient terminates on the
 // audio clock, independent of rendering stalls or the next simulation tick.
 function cue(t,volume=1,side=0){
   const stereo=side&&ctx.createStereoPanner?.()
   if(stereo){stereo.pan.value=side;stereo.connect(out)}
   function sweep(voice,delay,from,to,length,peak,attack){
     const at=t+delay,level=ctx.createGain()
     voice.frequency.setValueAtTime(from,at)
     voice.frequency.exponentialRampToValueAtTime(to,at+length*.78)
     level.gain.setValueAtTime(.0001,at)
     level.gain.exponentialRampToValueAtTime(peak*volume,at+attack)
     level.gain.exponentialRampToValueAtTime(peak*volume*.4,at+length*.42)
     level.gain.exponentialRampToValueAtTime(.0001,at+length)
     voice.connect(level);level.connect(stereo||out)
   }
   function tone(delay,from,to,length,peak,type='sine'){
     const voice=ctx.createOscillator()
     voice.type=type
     sweep(voice,delay,from,to,length,peak,.006)
     voice.start(t+delay);voice.stop(t+delay+length)
   }
   function air(delay,from,to,length,peak,q=.8,attack=.006){
     const src=ctx.createBufferSource(),band=ctx.createBiquadFilter()
     src.buffer=white;band.type='bandpass';band.Q.value=q
     src.connect(band)
     sweep(band,delay,from,to,length,peak,attack)
     src.start(t+delay,0,length)
   }
   return {tone,air}
 }
 function deploy(kind,t,volume){
   const {tone,air}=cue(t,volume)
   if(kind==='vortex'){
     air(0,280,3320,.71,.74,1.9,.105)
     tone(.025,185,685,.41,.28)
     tone(.1,273,951,.37,.15)
   }else if(kind==='mines'){
     // Spring latch, then two short clanks as the traps hit the road.
     air(0,5700,1410,.115,.48)
     for(const d of [.06,.165]){
       tone(d,468,128,.108,.4,'triangle')
       air(d,1740,330,.136,.78)
     }
   }else if(kind==='ram'){
     tone(0,79,202,.31,.55,'triangle')
     air(.045,390,1950,.34,.56)
     tone(.13,156,57,.29,.41)
   }
 }
 function strike(event,p,t,volume){
   const dx=event.x-p.x,distance=Math.hypot(dx,event.d-p.d)
   const {tone,air}=cue(t,volume/(1+distance/18),pan(dx,distance))
   if(event.kind==='wreck'){
     // Chassis buckling, a low body resonance and a pair of discordant
     // sheet-metal rings that outlast the initial impact.
     tone(0,124,34,.73,1.25)
     air(0,2580,161,.49,1.75)
     tone(.014,817,491,.42,.23,'triangle')
     tone(.028,1259,742,.57,.15)
     air(.15,6050,810,.68,.48,1.6)
   }else if(event.kind==='vortex'){
     air(0,1980,170,.36,.88)
     tone(0,290,47,.28,.4)
   }else if(event.kind==='ram'){
     air(0,3160,740,.165,.89)
     tone(0,385,92,.185,.48,'triangle')
   }else{
     tone(0,154,41,.39,.78)
     air(0,3920,183,.32,1.26)
   }
 }
 function movingSources(r,p,t,outside){
   // Only boost attacks add a separate engine. Normal traffic and pass-by
   // noise are already audible in the road mix.
   let nearest,range=33
   for(let i=1;i<r.racers.length;i++){
     const q=r.racers[i]
     if(q.finish||!(q.attackUntil>r.t||q.slingUntil>r.t))continue
     const d=Math.hypot(q.x-p.x,q.d-p.d)
     if(d<range){nearest=q;range=d}
   }
   if(nearest){
     const dx=nearest.x-p.x,closing=(p.v-nearest.v)*(nearest.d-p.d)/Math.max(range,1)
     const pitch=.8+1.78*clamp(nearest.v/55)
     rival.rate?.setTargetAtTime(pitch*343/(343-closing),t,.04)
     rival.pan?.setTargetAtTime(pan(dx,range),t,.034)
   }
   rival.volume(.28*(1-range/33)**2*outside,t,.043)
   let storm,dist=42
   for(const v of r.vortices||empty){
     if(v.time>r.t)continue
     const d=Math.hypot(v.x-p.x,v.d-p.d)
     if(d<dist){dist=d;storm=v}
   }
   let wind=0
   if(storm){
     const phase=(r.t-storm.time)*12
     const close=1-dist/42
     wind=(.7+.14*Math.cos(phase))*close**2*outside
     filter.frequency.setTargetAtTime(185+close*505+96*Math.sin(phase),t,.04)
     funnel.pan?.setTargetAtTime(pan(storm.x-p.x,dist),t,.038)
   }
   funnel.volume(wind,t,.065)
 }
 function update(r,gas,hood,enabled=true,horn=false){
   if(!r||r.t<0){
     for(const voice of layers)voice.volume(0,ctx.currentTime,.025)
     return
   }
   const p=r.racers[0],t=ctx.currentTime
   let state=sessions.get(r)
   if(!state){
     state={lastHit:-1,lastSound:-1,lastWreck:-1,warning:-1,nextWarning:-1}
     sessions.set(r,state)
   }
   const busy=horn||r.incoming||r.burst>0||fresh(r,r.blast)||fresh(r,r.counterBlast)
   const volume=busy?.48:1
   const outside=volume*(hood?.69:1)
   const sling=p.slingUntil>r.t,wrecked=p.wreckUntil>r.t
   // The race gain is faded while muted. Keep consuming event timestamps
   // below, but skip the second gearbox calculation and spatial searches.
   if(enabled){
     const {rpm,load,clutch}=drivetrain(r,gas)
     player.rate?.setTargetAtTime(rpm/2400,t,.045)
     player.volume(wrecked?0:(.136*load+(sling?.075:0))*clutch*volume,t,.033)
     if(!wrecked&&p.gear>state.gear&&load&&!busy){
       const {tone,air}=cue(t,.55)
       tone(0,142,63,.094,.32,'triangle')
       air(.015,2630,690,.138,.43)
     }
     movingSources(r,p,t,outside)
   }else for(const voice of layers)voice.volume(0,t,.025)
   state.gear=p.gear

   if(fresh(r,r.crateEvent)&&r.crateEvent.time>(state.pickup??-1)){
     state.pickup=r.crateEvent.time
     if(enabled){
       const {tone}=cue(t,volume)
       tone(0,523,523,.105,.24,'triangle')
       const note=r.crateEvent.kind==='mines'?659:r.crateEvent.kind==='ram'?784:1047
       tone(.065,note,note,.17,.235)
     }
   }
   if(fresh(r,r.weaponEvent)&&r.weaponEvent.time>(state.weapon??-1)){
     state.weapon=r.weaponEvent.time
     if(enabled)deploy(r.weaponEvent.kind,t,volume)
   }
   if(r.draftCharge>=1&&!state.charged){
     state.charged=true
     if(enabled&&!busy)cue(t).tone(0,988,1480,.17,.176)
   }else if(!(r.draftCharge>.7))state.charged=false
   if(enabled&&sling&&!state.sling&&!r.burst){
     const {tone,air}=cue(t,volume)
     air(0,2900,270,.55,.59,1.1,.045)
     tone(0,135,392,.29,.29,'triangle')
   }
   state.sling=sling
   // Warn for an imminent collision in our lane, never a mine behind us.
   if(enabled&&!busy&&!wrecked&&p.v>5&&r.t>=state.nextWarning){
     for(const m of r.mines||empty){
       if(m.taken||m.time>r.t||m.owner!=null&&m.owner===p.gridId)continue
       const gap=m.d-p.d,dx=m.x-p.x
       if(gap<=0||gap>p.v*.95||Math.abs(dx)>1.65||m.time===state.warning)continue
       state.warning=m.time;state.nextWarning=r.t+.74
       const {tone}=cue(t,1,pan(dx,gap))
       tone(0,1320,1210,.076,.21)
       tone(.105,1320,1210,.076,.21)
       break
     }
   }
   // Select only one fresh hit per frame. Ignore old particles and repeated
   // network snapshots, and let a wreck take priority over a simultaneous hit.
   let chosen,score=Infinity,latest=state.lastHit
   if(!r.wrecks?.length&&!r.battleHits?.length)return
   for(let i=0;i<2;i++){
     const group=i?r.battleHits:r.wrecks
     if(!group)continue
     for(const e of group){
       if(!fresh(r,e)||e.time<=state.lastHit)continue
       latest=Math.max(latest,e.time)
       const d=Math.hypot(e.x-p.x,e.d-p.d)
       if(d>86)continue
       const cost=e.kind==='wreck'?d*.35:d
       if(cost<score){chosen=e;score=cost}
     }
   }
   state.lastHit=latest
   if(!enabled||!chosen)return
   if(chosen.kind==='wreck'){
     if(r.t-state.lastWreck<.12)return
     state.lastWreck=r.t
   }else if(r.t-state.lastSound<.095)return
   state.lastSound=r.t
   strike(chosen,p,t,outside*(fresh(r,r.hit)?.56:1))
 }
 return {update}
}
