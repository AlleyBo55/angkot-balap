import {thunder} from './stormClock.js'
import {bridgeResponse,ramp} from './flyoverProfile.js'
import {tunnelEcho} from './expressway.js'
import {banks,southBank} from './banks.js'
import {rush} from './pekayon.js'
import survey from './roadSurvey.json' with {type:'json'}

const clamp=x=>Math.max(0,Math.min(1,x))
const sampleRate=48000,baseRPM=2400

// Four-cylinder four-stroke exhaust. Record two pulses per revolution and
// wrap the resonating tails across the seam, including the last valve tick.
export function exhaustLoop(){
 const period=sampleRate*30/baseRPM
 const samples=new Float32Array(period*96)
 const pulse=new Float32Array(period*4)
 for(let i=0;i<pulse.length;i++){
   const t=i/sampleRate
   const tone=hz=>Math.sin(2*Math.PI*hz*t)
   pulse[i]=Math.exp(-105*t)*tone(99)+.66*Math.exp(-183*t)*tone(213)
     +.34*Math.exp(-288*t)*tone(411)+.24*Math.exp(-480*t)*tone(887)
 }
 // A fixed sequence keeps the starter independent of gameplay randomness.
 let seed=47
 const random=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296)-.5
 const strength=[1,.71,.94,.77]
 for(let i=0;i<96;i++){
   const start=i*period+7+Math.floor((random()+.5)*24)
   const pressure=strength[i%4]+random()*.22
   for(let j=0;j<pulse.length;j++){
     const tick=j<285?random()*.43*(1-j/285):0
     samples[(start+j)%samples.length]+=pressure*pulse[j]+tick
   }
 }
 const mean=samples.reduce((a,b)=>a+b)/samples.length
 const peak=samples.reduce((a,b)=>Math.max(a,Math.abs(b-mean)),0)
 for(let i=0;i<samples.length;i++)samples[i]=(samples[i]-mean)/peak
 return samples
}

// Prefer the simulated gearbox, including its downshift hysteresis and
// brief torque cut. The HUD speed bands also work before the first tick.
export function drivetrain(r,gas){
 const p=r.racers[0],gear=p.gear?p.gear-1:Math.min(4,Math.floor(p.v/10.5))
 const size=clamp(((p.wheelbase||2.3)-1.94)/.69)
 const throttle=(gas||r.boost)&&!r.braking
 const free=throttle?(r.armed?3100:r.t<0?2200:1550)+850*(r.launch||0):0
 const rev=clamp(.12+p.v*.052-gear*.432)
 const rpm=Math.max(free,(6830-770*size)*rev+(r.boost?240:0))
 const load=throttle ? .55+.45*clamp((p.accel||0)/7) : 0
 const clutch=1-.6*clamp((p.shift||0)/.117)
 return {gear,rpm,load,size,clutch}
}

// A single voice follows the closest vehicle. Pitch responds to its speed
// relative to the listener, with a lower baseline for heavy traffic.
function nearest(r,p){
 let car,distance=26
 for(const list of [r.racers,r.traffic]){
   for(const q of list){
     if(q===p||q.finish||Math.abs(q.d-p.d)>distance)continue
     const gap=Math.hypot(q.d-p.d,q.x-p.x)
     if(gap<distance){car=q;distance=gap}
   }
 }
 if(!car)return
 const approach=(p.v-car.v)*(car.d-p.d)/Math.max(1,distance)
 const pan=(car.x-p.x)/(1.5+distance)
 const rate=(.41+clamp(car.v/48)*1.55)*(car.mass>3?.66:1)*(343/(343-approach))
 return {pan,rate,gain:.28*(1-distance/26)**2}
}

function cover(road,p){
 if(road.key==='japek-express')return tunnelEcho(p.d)
 // At the MBZ interchange the decks leave the player's road. Look up the
 // nearer span in world coordinates so the echo fades as the ramp diverges.
 if(road.key===rush&&road.at){
   const {x,z}=road.at(p.d,p.x)
   const list=survey.japek.samples
   const j=Math.floor((x-list[0][0])/10)
   if(j<0||j>=list.length-1)return 0
   const a=list[j],b=list[j+1]
   const gap=k=>Math.abs(z-a[k]-(b[k]-a[k])*(x-a[0])*.1)
   return clamp((10-Math.min(gap(1),gap(2)))/6)
 }
 const south=road.key==='bekasi-kota'
 const span=south?southBank(p.d):banks(road,p.d)
 if(!span||road.key==='cikunir-crossing'&&p.d>=520)return 0
 const side=south?-p.x:p.x
 const offset=Math.min(Math.abs(span.deck1-side),Math.abs(span.deck2-side))
 return clamp((10-offset)/5)
}

// Keep all continuous sounds on a common fade, separate from the radio,
// button beeps and tactical horn. Sources are shared across restarts.
export function roadAudio(ctx,bus,noise,white){
 const out=ctx.createGain()
 out.gain.value=0;out.connect(bus)
 const level=(src,type,hz,q,dest=out)=>{
   const filter=ctx.createBiquadFilter(),volume=ctx.createGain()
   filter.type=type;filter.frequency.value=hz;filter.Q.value=q
   volume.gain.value=0
   src.connect(filter);filter.connect(volume);volume.connect(dest)
   return {frequency:filter.frequency,gain:volume.gain}
 }
 const sample=exhaustLoop(),buffer=ctx.createBuffer(1,sample.length,sampleRate)
 buffer.getChannelData(0).set(sample)
 const motor=ctx.createBufferSource()
 motor.buffer=buffer;motor.loop=true
 const engine=level(motor,'lowpass',500,.3)
 motor.start()
 const panner=ctx.createStereoPanner?.()
 panner?.connect(out)
 const rival=ctx.createBufferSource()
 rival.buffer=buffer;rival.loop=true
 const traffic=level(rival,'lowpass',720,.4,panner)
 rival.start(0,.31)
 // Thunder trails the silent cloud flash. Reuse the wind noise and
 // let each pulse decay through the same cockpit and pause fades.
 let rumble
 const air=level(noise,'lowpass',450,.2)
 // A narrow, rising compressor whistle and a softer valve release reuse
 // the running noise source. No new audio nodes per frame or gear change.
 const turbine=level(noise,'bandpass',820,24)
 const valve=level(noise,'bandpass',2800,1.4)
 let loaded=false,vent=0,ventTime,spooling=false
 const tread=level(noise,'bandpass',154,.83)
 // A second playback speed keeps spray distinct from the tyre rumble.
 const spray=ctx.createBufferSource()
 spray.buffer=white;spray.loop=true
 if(spray.playbackRate)spray.playbackRate.value=.793
 const water=level(spray,'bandpass',2300,.75)
 spray.start()
 let echo
 if(ctx.createDelay){
   const delay=ctx.createDelay(.1)
   delay.delayTime.value=.047
   motor.connect(delay)
   echo=level(delay,'lowpass',690,.2)
 }
 let running=false
 function update(r,gas,weather,hood){
   const t=ctx.currentTime
   if(running!==!!r){
     running=!!r
     out.gain.setTargetAtTime(running?1:0,t,.012)
   }
   if(spooling&&!r?.midnight){
     spooling=loaded=false;vent=0;ventTime=undefined
     turbine.gain.setTargetAtTime(0,t,.012)
     valve.gain.setTargetAtTime(0,t,.012)
   }
   if(!r)return
   const p=r.racers[0],v=clamp(p.v/50)
   const {rpm,load,size,clutch}=drivetrain(r,gas)
   if(r.midnight){
     spooling=true
     const pressureRatio=p.turbo||0
     const pulling=!!load&&!p.shift&&pressureRatio>.32
     if(loaded&&!pulling&&pressureRatio>.24)vent=pressureRatio
     loaded=pulling
     targetTurbo(turbine,840+1780*pressureRatio+rpm*.055,.23*pressureRatio**2*(hood?.72:1))
     targetTurbo(valve,1250+vent*2450,vent*.39)
     vent*=Math.exp(-Math.max(0,t-(ventTime??t))*11)
     ventTime=t
   }
   function targetTurbo(node,hz,gain){
     node.frequency.setTargetAtTime(hz,t,.048)
     node.gain.setTargetAtTime(gain,t,.022)
   }
   const bridge=r.track.key==='bekasi-kota'&&p.d>=ramp
   const response=bridge?bridgeResponse(p.d+(p.wheelbase||2.4)*.5):null
   const shade=bridge?response.echo:cover(r.track,p)
   const joint=bridge?response.thump+.76*bridgeResponse(p.d-(p.wheelbase||2.4)*.5).thump:0
   const rain=weather==='gloom'||weather?.endsWith('rain')
   const wet=weather==='storm' ? 1 : rain ? .78 : 0
   if(weather==='storm'){
     rumble??=level(noise,'lowpass',105,1.32)
     const peak=thunder(r.t-.82)
     rumble.frequency.setTargetAtTime(79+128*peak,t,.14)
     rumble.gain.setTargetAtTime((.42+4.6*peak)*(hood?.62:1),t,peak>.36?.06:.62)
   }else if(rumble)rumble.gain.setTargetAtTime(0,t,.04)
   const pressure=(.22+load*.39+.06*v)*clutch
   const target=(param,value,time=.07)=>param.setTargetAtTime(value,t,time)
   const vibration=.005+(1-clamp(p.v/6))*.019+(p.damage||0)*.019
   const pitch=1+vibration*(Math.sin(t*17)+.75*Math.sin(t*7))
   motor.playbackRate?.setTargetAtTime(rpm/baseRPM*pitch,t,.065)
   const other=nearest(r,p)
   target(traffic.gain,(other?.gain||0)*(hood?.67:1))
   if(other){
     rival.playbackRate?.setTargetAtTime(other.rate,t,.065)
     if(panner)target(panner.pan,other.pan,.045)
   }
   target(engine.frequency,(380+rpm*.115+load*920-size*180)*(hood?.71:1))
   target(engine.gain,pressure*(hood?.88:1),.027)
   if(echo)target(echo.gain,pressure*.37*shade)
   // Road texture grows with rolling speed. The higher spray band also
   // carries rain at a standstill and recedes under the elevated roadway.
   const rough=1+.095*Math.sin(p.d*.73)+.054*Math.sin(p.d*.29)
   target(tread.frequency,85+v*175)
   target(tread.gain,Math.sqrt(v)*(.48+.28*wet)*rough+joint*v*.42,joint?.012:.034)
   target(water.frequency,1920+v*1390)
   target(water.gain,wet*(.092*(1-(bridge?.14:.78)*shade)+v*.184)*(hood?.75:1))
   target(air.frequency,r.scraping?5700:r.drift?3120:r.boost?2280:440+v*1070)
   target(air.gain,(r.flash||0)*.24+(r.scraping?.28:r.drift?.20:r.boost?.24:v*v*.185)*(hood?.63:1))
 }
 return {out,update}
}
