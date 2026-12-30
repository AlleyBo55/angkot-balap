import {DODGE_WIDTH} from './combat.js'
import {rate,renderTelolet} from './telolet.js'
import {storage} from './storage.js'
import {roadAudio} from './roadAudio.js'
import {battleAudio} from './battleAudio.js'
let context,bus,drive,battle,noiseBuffer,charging=false,bursting=false
let scoreBus,scoreGain=1
const passing=new WeakMap()
let skid,slip,burn,lastBurn=0,lastSkid=0
// A closing vehicle sweeps from a higher pitch to a lower one as the
// distance to the listener reaches its minimum. Lateral clearance sets pan.
function passBy(car,player,t){
 const gap=car.d-player.d,record=passing.get(car)
 if(!record){passing.set(car,{gap});return}
 const previous=record.gap
 record.gap=gap
 if(car.finish||previous*gap>0||previous===0||Math.abs(previous-gap)>12)return
 const dx=car.x-player.x,speed=Math.abs(car.v-player.v)
 if(speed<9||Math.abs(dx)>7||Math.abs(dx)<car.halfWidth+player.halfWidth-.05)return
 const peak=Math.min(.69,speed*.019)/(1+Math.abs(dx)*.33)
 const duration=Math.min(.52,6/speed+.115)
 const filter=context.createBiquadFilter(),level=context.createGain()
 const noise=context.createBufferSource()
 noise.buffer=noiseBuffer
 filter.type='bandpass'
 filter.Q.value=.85
 const pitch=car.mass>3?560:980
 filter.frequency.setValueAtTime(pitch*(1+speed/120),t)
 filter.frequency.exponentialRampToValueAtTime(pitch*.4,t+duration)
 level.gain.setValueAtTime(.001,t)
 level.gain.exponentialRampToValueAtTime(peak,t+.033)
 level.gain.exponentialRampToValueAtTime(.001,t+duration)
 noise.connect(filter);filter.connect(level)
 if(context.createStereoPanner){
   const stereo=context.createStereoPanner()
   stereo.pan.value=Math.tanh(dx*.4)
   level.connect(stereo);stereo.connect(drive.out)
 }else level.connect(drive.out)
 noise.start(t,0,duration)
}
export let enabled=storage.getItem('audio')!=='off'
export function wake(){
 if(!enabled||!window.AudioContext)return
 if(!context){
   context=new AudioContext()
   bus=context.createGain();bus.gain.value=.21
   // Catch peak sums when a takedown, rocket and horn land together.
   // Ordinary driving stays below the knee, including the music stream.
   const peaks=context.createDynamicsCompressor?.()
   if(peaks){
     peaks.threshold.value=-5;peaks.knee.value=3;peaks.ratio.value=16
     peaks.attack.value=.001;peaks.release.value=.13
     // Offset the compressor's automatic makeup gain at normal levels.
     const trim=context.createGain()
     trim.gain.value=.76
     peaks.connect(trim);trim.connect(context.destination)
   }
   bus.connect(peaks||context.destination)
   const buffer=context.createBuffer(2,context.sampleRate,context.sampleRate)
   noiseBuffer=buffer
   for(let side=0;side<2;side++){
     const samples=buffer.getChannelData(side)
     for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
   }
   const noise=context.createBufferSource();noise.buffer=buffer;noise.loop=true;noise.start()
   drive=roadAudio(context,bus,noise,buffer)
   battle=battleAudio(context,drive.out,noise,buffer)
   skid=context.createGain();skid.gain.value=0
   slip=context.createBiquadFilter();slip.type='bandpass';slip.Q.value=23
   noise.connect(slip);slip.connect(skid);skid.connect(drive.out)
   const roar=context.createBiquadFilter()
   roar.type='bandpass';roar.frequency.value=318;roar.Q.value=.61
   burn=context.createGain();burn.gain.value=0
   noise.connect(roar);roar.connect(burn);burn.connect(drive.out)
   // Prepare during menu idle time so the first tactical use is immediate.
   globalThis.requestIdleCallback?.(prepareHorn)
 }
 if(context.state==='suspended')context.resume()
}
// Use one stream and the existing mixer. Touch devices can adjust the
// music independently of engine effects without changing system volume.
export function musicLevel(element){
 wake()
 if(context?.createMediaElementSource){
   try{
     const level=context.createGain()
     const stream=context.createMediaElementSource(element)
     if(!scoreBus){scoreBus=context.createGain();scoreBus.connect(bus)}
     stream.connect(level);level.connect(scoreBus)
     return amount=>level.gain.setTargetAtTime(1.65*amount,context.currentTime,.018)
   }catch{}
 }
 return amount=>{element.volume=.35*amount}
}
export function toggle(){
 enabled=!enabled;storage.setItem('audio',enabled?'on':'off')
 wake();if(bus)bus.gain.value=enabled?.21:0
 if(!enabled&&activeHorn){activeHorn.stop();activeHorn=null}
}
export function beep(freq=515,length=.082){
 if(!enabled||!context)return
 const o=context.createOscillator(),v=context.createGain(),now=context.currentTime
 o.type='triangle';o.frequency.setValueAtTime(freq,now);o.frequency.exponentialRampToValueAtTime(freq*1.34,now+length)
 v.gain.setValueAtTime(.58,now);v.gain.exponentialRampToValueAtTime(.001,now+length)
 o.connect(v);v.connect(bus);o.start();o.stop(now+length)
}
let hornBuffer,hornOut,activeHorn
function prepareHorn(){
 if(hornBuffer)return
 const clip=renderTelolet()
 hornBuffer=context.createBuffer(1,clip.length,rate)
 hornBuffer.getChannelData(0).set(clip)
 hornOut=context.createGain()
 hornOut.gain.value=1.48
 hornOut.connect(bus)
}
export function pulse(){
 if(!enabled||!context||activeHorn)return false
 prepareHorn()
 const horn=context.createBufferSource()
 horn.buffer=hornBuffer
 horn.connect(hornOut)
 horn.onended=()=>{
   horn.disconnect()
   if(activeHorn===horn)activeHorn=null
 }
 horn.start(context.currentTime)
 activeHorn=horn
 return true
}
export function previewHorn(){
 if(!enabled||typeof window==='undefined'||!window.AudioContext)return false
 wake()
 return pulse()
}
export function sound(r,gas,weather,hood){
 if(!context)return
 drive.update(enabled?r:null,gas,weather,hood)
 battle.update(r,gas,hood,enabled,!!activeHorn)
 const t=context.currentTime,v=r?.racers[0].v||0
 // Leave the driver's radio selection and volume alone. Gently duck the
 // mix around collisions and warnings, returning to full level at speed.
 if(scoreBus){
   const duck=enabled&&r&&r.t>=0?Math.min(.36,.066*Math.max(0,1-v/40)+
     (r.incoming?.14:0)+(r.shake||0)*.32+(activeHorn?.135:0)):0
   const goal=1-Math.round(duck*100)/100
   if(goal!==scoreGain){
     scoreBus.gain.setTargetAtTime(goal,t,goal<scoreGain?.035:.28)
     scoreGain=goal
   }
 }
 if(enabled&&r&&r.t>=0){
   const p=r.racers[0]
   for(let i=1;i<r.racers.length;i++)passBy(r.racers[i],p,t)
   for(const q of r.traffic)if(q.d<r.track.length-40)passBy(q,p,t)
   impact(r,t)
   ordnance(r,p,t)
   abilitySound(r,t)
 }
 // Web Audio keeps approaching the previous target until it changes.
 // Do not enqueue another automation event for a silent or steady channel.
 const heat=Math.max(0,(r?.racers[0].damage||0)-.48)
 const fire=heat?heat*(.69+.18*Math.sin(t*41)+.125*Math.sin(t*17)):0
 if(lastBurn!==fire){burn.gain.setTargetAtTime(fire,t,.026);lastBurn=fire}
 const squeal=r?.drift||r?.launch>.64||Math.abs(r?.racers[0].slide)>1.5
 slip.frequency.setTargetAtTime(650+v*7.8+Math.sin(t*33)*32,t,.033)
 const level=squeal?.83:r?.braking&&v>25?.41:0
 if(lastSkid!==level){skid.gain.setTargetAtTime(level,t,.042);lastSkid=level}
 const burst=r?.burst>0
 if(r?.burstCharge>=100&&!charging){beep(697,.14);beep(1045,.22)}
 charging=r?.burstCharge>=100
 if(!bursting&&burst&&enabled){
   const whoosh=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain()
   whoosh.buffer=noiseBuffer;filter.type='bandpass';filter.Q.value=1.5
   filter.frequency.setValueAtTime(280,t)
   filter.frequency.exponentialRampToValueAtTime(3550,t+.12)
   filter.frequency.exponentialRampToValueAtTime(172,t+.78)
   gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(.76,t+.05)
   gain.gain.exponentialRampToValueAtTime(.001,t+.87)
   whoosh.connect(filter);filter.connect(gain);gain.connect(bus);whoosh.start(t)
   const bass=context.createOscillator(),level=context.createGain()
   bass.frequency.setValueAtTime(136,t);bass.frequency.exponentialRampToValueAtTime(48,t+.28)
   level.gain.setValueAtTime(.74,t);level.gain.exponentialRampToValueAtTime(.001,t+.53)
   bass.connect(level);level.connect(bus);bass.start(t);bass.stop(t+.54)
 }
 bursting=burst
}

// Short directional transients. Each source finishes on its own audio clock,
// even on a slow frame, and shares the engine's master gain and mute switch.
let lastShot,lastBlast,lastAlarm=-1
function ordnance(r,p,t){
 const shot=r.rocket||r.counterShot,blast=r.blast||r.counterBlast
 // Escalating warning, stopped immediately by dodging or intercepting.
 const alarm=r.incoming&&Math.abs(p.x-r.incoming.x)<DODGE_WIDTH?
   Math.floor(5*(r.t-r.incoming.time)/r.incoming.duration):-1
 if(alarm>=0&&alarm!==lastAlarm)beep(580+84*alarm,.095)
 lastAlarm=alarm
 const launching=shot&&shot!==lastShot&&r.t-shot.time<.18
 const hit=blast&&blast!==lastBlast&&r.t-blast.time<.18
 lastShot=shot;lastBlast=blast
 if(!launching&&!hit)return
 const dx=hit?blast.x-p.x:shot.x-p.x
 const distance=Math.hypot((blast||shot).d-p.d,dx)
 const volume=((blast?.blocked||blast?.miss) ? .46 : 1)/(1+distance/48)
 const out=context.createStereoPanner?.()||bus
 if(out!==bus){out.pan.value=Math.tanh(dx/(3+distance*.08));out.connect(bus)}
 function envelope(source,delay,peak,duration){
   const g=context.createGain(),start=t+delay
   g.gain.setValueAtTime(.001,start)
   g.gain.exponentialRampToValueAtTime(peak*volume,start+.007)
   g.gain.exponentialRampToValueAtTime(.001,start+duration)
   source.connect(g);g.connect(out)
 }
 function hiss(delay,from,to,peak,duration){
   const air=context.createBufferSource(),eq=context.createBiquadFilter()
   air.buffer=noiseBuffer;eq.type='lowpass'
   eq.frequency.setValueAtTime(from,t+delay)
   eq.frequency.exponentialRampToValueAtTime(to,t+delay+duration)
   air.connect(eq);envelope(eq,delay,peak,duration)
   air.start(t+delay,delay,duration)
 }
 const osc=context.createOscillator(),life=hit?.86:.34
 osc.frequency.setValueAtTime(hit?158:625,t)
 osc.frequency.exponentialRampToValueAtTime(hit?42:196,t+(hit?.15:.32))
 if(hit)osc.frequency.exponentialRampToValueAtTime(27,t+life)
 envelope(osc,0,hit?1.85:.22,life);osc.start(t);osc.stop(t+life)
 if(hit){
   if(blast.blocked)beep(1200,.18)
   hiss(0,10400,860,.97,.19)
   hiss(.011,1760,110,3.4,.94)
   hiss(.14,7600,510, .56,.42)
   hiss(.27,3200,220, .41,.37)
 }else{
   hiss(0,5800,140,1.26,.36)
   hiss(.032,240,3800,.72,.45)
 }
}

let lastImpact,lastTap
function impact(r,t){
 if(r?.tap&&r.tap!==lastTap){
   lastTap=r.tap
   const knock=context.createOscillator(),gain=context.createGain()
   knock.type='triangle';knock.frequency.setValueAtTime(310,t)
   knock.frequency.exponentialRampToValueAtTime(61,t+.076)
   gain.gain.setValueAtTime(Math.min(.96,r.tap.speed*.025),t)
   gain.gain.exponentialRampToValueAtTime(.001,t+.117)
   knock.connect(gain);gain.connect(bus);knock.start(t);knock.stop(t+.125)
 }
 if(!r?.hit||lastImpact===r.hit)return
 lastImpact=r.hit
 const {force}=r.hit
 const thud=context.createOscillator(),gain=context.createGain()
 thud.frequency.setValueAtTime(142,t);thud.frequency.exponentialRampToValueAtTime(32,t+.18)
 gain.gain.setValueAtTime(force*2,t);gain.gain.exponentialRampToValueAtTime(.001,t+.31)
 thud.connect(gain);gain.connect(bus);thud.start();thud.stop(t+.32)
 for(let i=0;i<(force>.46?4:2);i++){
   const noise=context.createBufferSource(),filter=context.createBiquadFilter(),v=context.createGain()
   const at=t+[0,.02,.076,.145][i]
   filter.type='bandpass';filter.frequency.value=[330,1280,5110,3360][i];filter.Q.value=i>1?4:.64
   noise.buffer=noiseBuffer;noise.connect(filter);filter.connect(v);v.connect(bus)
   v.gain.setValueAtTime(force*(i?1.1:3),at);v.gain.exponentialRampToValueAtTime(.001,at+.24)
   noise.start(at,i*.18,.26)
 }
}


// Matched to the car order in abilities.js. Each sting has a tuned start
// and end pitch, a second voice, and a brief sweep of shared engine noise.
// The entire cue lives on the audio clock, even through a slow frame.
const cues=[
 [740,185,1110,370,.071,.68,2800,470],  // Ghost Lane
 [98,490,196,980,.041,.49,510,3900],   // Redline
 [187,49,187,49,.132,.21,3300,183],    // Roadblock
 [367,370,550,554,.061,.62,5900,820],  // Iron Shell
 [214,36,116,38,.071,.47,2900,117],    // Shock Front
 [130,655,98,144,.099,.37,185,3400],   // Turbo Start
 [1600,72,870,51,.092,.26,6900,320],   // EMP
 [659,659,988,988,.127,.35,1200,3900], // Pit Crew
 [390,117,585,176,.082,.22,3600,740],  // Apex Grip
 [244,734,488,734,.043,.62,360,1700],  // Magnet
 [155,62,233,699,.067,.47,540,4650],   // Drift Jet
 [294,588,441,882,.138,.72,550,2800],  // Tailwind
 [392,784,523,262,.104,.61,3050,360]   // Arus Balik
]
let lastSkill
function abilitySound(r,t){
 const event=r.ability
 if(!event||event===lastSkill||r.t<event.time||r.t-event.time>.24)return
 lastSkill=event
 const cue=cues[event.car??r.racers[0].car]
 if(!cue)return
 const [a,b,c,d,delay,duration,lo,hi]=cue
 function voice(node,start,from,to,life,peak){
   const gain=context.createGain()
   node.frequency.setValueAtTime(from,start)
   node.frequency.exponentialRampToValueAtTime(to,start+life*.63)
   gain.gain.setValueAtTime(.001,start)
   gain.gain.exponentialRampToValueAtTime(peak,start+.009)
   gain.gain.exponentialRampToValueAtTime(peak*.41,start+life*.35)
   gain.gain.exponentialRampToValueAtTime(.001,start+life)
   node.connect(gain);gain.connect(bus)
 }
 for(let i=0;i<2;i++){
   const osc=context.createOscillator(),start=t+(i?delay:0),f=i?c:a
   osc.type=i?'triangle':'sine'
   const level=f<250?.59:.31
   voice(osc,start,f,i?d:b,duration,i?.76*level:level)
   osc.start(start);osc.stop(start+duration)
 }
 const noise=context.createBufferSource(),band=context.createBiquadFilter()
 noise.buffer=noiseBuffer;band.type='bandpass';band.Q.value=1.14
 voice(band,t,lo,hi,duration,.56)
 noise.connect(band);noise.start(t,0,duration)
}
