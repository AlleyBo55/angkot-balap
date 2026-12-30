import {tyreLayer} from './fire.js'
import {surfaceAt} from './roadProfile.js'

const capacity=18
const saturate=n=>Math.max(0,Math.min(1,n))

// Read the same local jig and nonuniform body scale used by the rolling
// wheels. On duals, the visible wake leaves the outermost rear tyres.
function axle(q,model){
 // MotorBebek is one baked mesh in free drive (tools/commute.py).
 if(q.type==='bike')return {rear:.626,width:0}
 const pivots=model?.userData?.wheels?.pivots
 if(!pivots?.length)return {rear:(q.wheelbase??2.4)*.49,width:(q.halfWidth??.81)*.88}
 let hub=pivots[0]
 for(const p of pivots)if(p.z>hub.z||p.z===hub.z&&Math.abs(p.x)>Math.abs(hub.x))hub=p
 return {rear:hub.z*model.scale.z,width:Math.abs(hub.x)*model.scale.x}
}

// The edge values are asymmetric. A zero is a raised kerb, not earth.
// Ramp the contact across the dusty margin and the signed works taper.
function loose(r,d,x){
 if(Math.abs(x)<3.2)return 0
 const edge=surfaceAt(r.track.key,d).shoulder?.[x<0?0:1]
 let grit=edge?saturate((Math.abs(x)-edge+.12)*1.67):0
 if(r.zones&&!r.camera)for(const zone of r.zones){
   const offset=d-zone.d
   if(offset< -26)break
   if(offset>39||zone.side*x<3.2)continue
   const taper=Math.max(0,-offset-5,offset-25)
   grit=Math.max(grit,.77*saturate((zone.side*x-3.29-.121*taper)*1.72))
 }
 return grit
}

// Signed tread slip comes from traction(). Multiplayer poses omit that
// value, so use a conservative service-brake estimate for those frames.
function locking(q,brake){
 if(!brake||q.v<12)return 0
 const slip=-(q.tyreSlip||-.085)
 return saturate((slip-.048)*14)*saturate((q.v-12)/17)
}

export function tyreSmoke(scene,r,quality={},models,traffic){
 if(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return ()=>{}
 const wet=quality.climate?.wet??0,night=quality.climate?.night
 const darkness=night?.64:quality.climate?.storm?.31:0
 const fleet=r.racers.length-1+(r.traffic?.length??0)
 const layer=tyreLayer(scene,capacity+(wet?6:2)*fleet,darkness),point={x:0,z:0,a:0}
 const axles=r.racers.map((q,i)=>axle(q,models?.[i]))
 r.traffic?.forEach((q,i)=>axles.push(axle(q,traffic?.[i])))
 const p=r.racers[0],{rear,width}=axles[0]
 const pool=Array.from({length:capacity},()=>({start:0,x:0,y:0,z:0,dx:0,dy:0,dz:0,seed:0,opacity:0,spray:0,grit:0,side:0,c:0,s:0}))
 let last=p.d
 let time=0,next=0,count=0,cursor=0,serial=0
 function tail(q,side,brake){
   if(q.crush?.[side<0?2:3]>.58)return 0
   return brake?(night?.96:.49):night?.46:.06
 }
 // Reconstruct a short wake on the race clock for the rest of the grid.
 // Only the player needs a full history. Nearby wheels contribute up to
 // three samples each to the same instanced layer, with no emitter objects.
 function other(q,key,model,low,balanced){
   const gap=q.d-p.d,range=!wet?35:low?47:balanced?74:106
   if(model?.visible===false||gap< -range*.6||gap>range||q.v<6||q.finish||q.lift>.06||q.wreckUntil>r.t||q.normalLoad<=0)return
   if(q.car===undefined&&q.d>=r.track.length-40)return
   const fade=1-saturate((Math.abs(gap)/range-.64)/.36)
   const spray=wet*saturate((q.v-5)/22)*fade
   const skid=wet?0:Math.max(locking(q,q.braking),saturate((Math.abs(q.slide??0)-1.6)*.22))
   if(spray<.045&&(wet||!skid&&Math.abs(q.x)<2))return
   const {rear,width}=axles[key]
   const loc=r.track.at(q.d,q.x,point),yaw=(q.lean??0)+(q.yaw??0)+(q.spin??0)
   const c=Math.cos(loc.a+yaw),s=Math.sin(loc.a+yaw),cy=Math.cos(yaw),sy=Math.sin(yaw)
   const slide=(q.lat??0)+(q.slide??0)
   const grade=loc.grade??0,ground=loc.y??0
   const n=!wet||low||Math.abs(gap)>43?1:balanced||Math.abs(gap)>21?2:3
   const clock=(r.t??time)*3.13+key*.367
   for(let side=width?-1:0;side<=1;side+=2){
     const grit=wet?0:loose(r,q.d-rear*cy-side*width*sy,q.x-rear*sy+side*width*cy)
     const intensity=wet?spray:fade*saturate((q.v-5)/21)*Math.max(.66*skid,.82*grit)
     if(intensity<.045)continue
     const lamp=tail(q,side,q.braking)
     for(let j=0;j<n;j++){
       const stamp=clock+j/n+side*.134,t=stamp-Math.floor(stamp)
       // Leave the wake behind at the van's road-frame velocity. The
       // yawed axle then offsets the two jets in the body frame.
       const age=.033+.246*t,run=(q.dir??1)*q.v*age*(wet?.49:.74)
       const offset=side*(width+age*(.61+intensity*1.28))
       const d=-(rear+run*cy+slide*age*sy),x=offset+run*sy-slide*age*cy
       const h=.11+age*(1.71+intensity*1.19-4.905*age)
       const size=(.71+t*(1.25+.53*intensity))*(width?1:.64)
       const a=(n===1?.57:.38)*intensity*(1-t*t)*saturate(t*10)
       layer.add(loc.x+c*d-s*x,ground+grade*(cy*d-sy*x)+h,loc.z+s*d+c*x,size,
         lamp*(1-t),h,wet?c:grit,t,a,key*1.64+side*2.19+j*2.4,wet?-spray:.06,s)
     }
   }
 }
 return function update(dt,hood=false){
   time+=dt
   if(Math.abs(p.d-last)>10){count=0;next=time}
   last=p.d
   const low=quality.tier==='low'||quality.pressure===2
   const balanced=quality.tier==='balanced'||quality.pressure===1
   if(fleet&&(wet||!low)){
     for(let i=1;i<r.racers.length;i++)other(r.racers[i],i,models?.[i],low,balanced)
     if(r.traffic)for(let i=0;i<r.traffic.length;i++)other(r.traffic[i],i+r.racers.length,traffic?.[i],low,balanced)
   }
   if(hood){
     layer.flush(time)
     count=0;next=time
     return
   }
   const limit=low?6:balanced?11:capacity
   const launch=r.launch>.54
   const speed=p.v??0
   // Concentrate the same pool close to the bumper at speed. A constant
   // slow cadence leaves isolated islands several metres apart on low.
   const period=low?Math.max(.032,Math.min(.057,1.04/speed)):
     balanced?Math.max(.024,Math.min(.034,.84/speed)):.021
   const spray=wet*saturate((speed-5)/32)
   const braking=r.braking||p.braking
   const lock=locking(p,braking)
   const normal=p.normalLoad??1
   const water=spray>.09?spray:0
   const verge=wet<.3&&!water&&speed>5&&Math.abs(p.x)>1.45
   const contact=!p.finish&&(p.lift??0)<.06&&normal>0&&!(p.wreckUntil>r.t)
   const active=contact&&(launch||r.drift||r.flash>.25||water||lock>0||Math.abs(p.slide)>1.6||verge)
   if(!active)next=time
   else if(time>=next&&dt>0){
     // Emit by elapsed seconds. Backfill at most two samples when a frame
     // is late, placing older ones farther down the path behind the van.
     const loc=r.track.at(p.d,p.x,point)
     const yaw=(p.lean??0)+(p.yaw??0)+(p.spin??0),angle=loc.a+yaw
     const c=Math.cos(angle),s=Math.sin(angle),cy=Math.cos(yaw),sy=Math.sin(yaw)
     const slide=(p.lat??0)+(p.slide??0)
     const vx=Math.cos(loc.a)*speed-Math.sin(loc.a)*slide
     const vz=Math.sin(loc.a)*speed+Math.cos(loc.a)*slide
     const grade=loc.grade??0,ground=loc.y??quality.climate?.deckHeight?.value??0
     const scrub=(slide-(p.headingRate??0)*rear)*cy-speed*sy
     const slip=saturate(Math.abs(scrub)/8)
     const skid=Math.max(lock,saturate((Math.abs(p.slide??0)-1.6)*.22))
     const smoke=Math.max(launch?.22:r.drift?.25+.17*slip:r.flash>.25?.15:0,.34*skid)
     // More loose material leaves the outside, loaded tyre in a bend.
     const transfer=Math.max(-.4,Math.min(.4,(p.sideAccel??0)*.024))
     const load=Math.sqrt(Math.min(1.45,normal))
     // With only one tyre off the asphalt, keep the full cadence on that
     // tyre rather than throwing away every other sample.
     const outside=Math.sign(p.x-rear*sy)
     const single=verge&&!smoke&&!loose(r,p.d-rear*cy,p.x-rear*sy-outside*width*cy)
     next=Math.max(next,time-period)
     while(next<=time){
       const stamp=next,age=time-stamp
       const side=single?outside:serial&1?1:-1
       serial++
       next+=period
       const back=speed*age+rear*cy+side*width*sy
       const across=p.x-slide*age-rear*sy+side*width*cy
       const grit=verge?loose(r,p.d-back,across)*saturate((speed-5)/19)*(1-wet):0
       const opacity=Math.max(smoke*(1-.47*wet),(.32+.17*slip+.11*lock)*water,(.30+.14*slip)*grit)
       if(opacity<.008)continue
       const puff=pool[cursor]
       cursor=(cursor+1)%capacity
       count=Math.min(limit,count+1)
       puff.start=stamp
       puff.side=side
       puff.c=c;puff.s=s
       puff.x=loc.x-vx*age-c*rear-s*side*width
       puff.y=ground-grade*back
       puff.z=loc.z-vz*age-s*rear+c*side*width
       puff.seed=(serial*2.39996)%31
       // Water inherits more forward momentum than hot rubber smoke.
       // Speed and slip fan the spray out beyond each contact patch.
       puff.spray=water;puff.grit=grit
       const spread=.71+(water+.62*grit)*(1.41+.36*Math.sin(puff.seed)+slip)
       const carried=.21+.38*water+.15*grit
       puff.dx=carried*vx-s*side*spread;puff.dz=carried*vz+c*side*spread
       puff.dy=grade*(carried*speed-side*spread*sy)
       puff.opacity=opacity*load*(1-side*transfer)*(low?1.27:1)
     }
   }
   if(!count){layer.flush(time);return}
   count=Math.min(count,limit)
   const life=low?.31:.365
   const first=cursor+capacity-count
   const end=first+count
   for(let i=first;i<end;i++){
     const puff=pool[i%capacity],age=time-puff.start
     if(age>=life){count--;continue}
     const t=age/life
     const thrown=puff.spray+.63*puff.grit
     const y=thrown?.129+(1.55+1.24*thrown)*age-4.905*age*age:.19+.38*t
     const size=thrown?.52+(1.13+.7*thrown)*t:.56+1.35*t
     const lamp=tail(p,puff.side,braking||r.drift||r.flash>.1)*(1-t)*(1-.6*t)
     // Finite drag and a ballistic arc keep the wake on the deck after
     // the van has moved on. Use the existing puff axis for ground fade.
     const travel=age/(1+age*(puff.spray?1.13:2.04))
     layer.add(puff.x+puff.dx*travel,puff.y+puff.dy*travel+y,puff.z+puff.dz*travel,size,
       lamp,y,puff.spray?puff.c:puff.grit,t,puff.opacity*(1-t*t),puff.seed,puff.spray?-puff.spray:.06,puff.s)
   }
   layer.flush(time)
 }
}
