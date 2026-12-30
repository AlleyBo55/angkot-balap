import {storage} from './storage.js'

export const qualityLabels={auto:'Auto',low:'Performance',balanced:'Balanced',high:'High',ultra:'Ultra'}
export function qualityMode(){
 const mode=storage.getItem('quality')
 return Object.hasOwn(qualityLabels,mode)?mode:'auto'
}

// Local, coarse capability hints. Desktop-mode iPads identify as Macs.
export function deviceHints(nav=globalThis.navigator??{},gl){
 const ua=nav.userAgent||''
 const tablet=/iPad|Tablet/i.test(ua)||(/Mac/.test(nav.platform||ua)&&nav.maxTouchPoints>1)
 const mobile=!!(tablet||nav.userAgentData?.mobile||/Android|iPhone|iPod|Mobile/i.test(ua)||globalThis.matchMedia?.('(pointer: coarse)')?.matches)
 let gpu='',limit=0
 try{
   gpu=gl?.getParameter?.(gl.RENDERER)||''
   limit=gl?.getParameter?.(gl.MAX_TEXTURE_SIZE)||0
 }catch{}
 return {mobile,cores:nav.hardwareConcurrency,ram:nav.deviceMemory,saveData:nav.connection?.saveData,gpu,limit}
}
export function chooseTier({mobile,cores,ram,saveData,gpu='',limit}){
 if(saveData||(cores>0&&cores<=4)||(ram>0&&ram<=4)||(limit>0&&limit<=4096)||
     /swiftshader|llvmpipe|software|Intel.*HD Graphics/i.test(gpu))return 'low'
 if(mobile||!cores||cores<8||/Intel|Iris/i.test(gpu))return 'balanced'
 return 'high'
}

// A pixel budget is separate from CSS resolution. Keep text, touch targets
// and the minimap sharp while bounding the cost of the 3D framebuffer.
// Ultra is opt-in. Mobile caps also apply in landscape and desktop-mode Safari.
const profiles={
 low:     {pixels:640000, mobilePixels:460000, ratio:1,   mobileRatio:1.35,shadow:0,   probe:0,  hud:50},
 balanced:{pixels:1250000,mobilePixels:900000,ratio:1.25,mobileRatio:1.6, shadow:1536,probe:256,hud:33},
 high:    {pixels:3686400,mobilePixels:1600000,ratio:1.8, mobileRatio:1.8, shadow:2048,probe:448,hud:24},
 ultra:   {pixels:8294400,mobilePixels:2100000,ratio:2,   mobileRatio:2,   shadow:4096,probe:640,hud:16}
}

export function qualityPlan(mode=qualityMode(),hints=deviceHints()){
 const auto=!Object.hasOwn(profiles,mode)
 const tier=auto?chooseTier(hints):mode
 const mobile=!!hints.mobile,profile=profiles[tier]
 const pixels=mobile?profile.mobilePixels:auto?Math.min(profile.pixels,2100000):profile.pixels
 const maxRatio=mobile?profile.mobileRatio:profile.ratio
 const mid=tier==='balanced',ultra=tier==='ultra'
 let pressure=0,elapsed=0,frames=0,late=0,slow=0,fast=0,cooldown=0
 const scales=[1,.8,.6]
 const scale=()=>auto?scales[pressure]:1
 return {
   tier,auto,mobile,statsInterval:profile.hud,
   shadowSize:mobile?Math.min(profile.shadow,mid?1024:2048):auto?Math.min(1536,profile.shadow):profile.shadow,
   probeSize:mobile?Math.min(profile.probe,320):profile.probe,
   get pressure(){return pressure},
   get scale(){return scale()},
   get shadowPeriod(){
     // Never leave a moving shadow behind a car for more than a few frames.
     return (mid||mobile?1/30:1/60)*(1+pressure*.5)
   },
   get probePeriod(){
     return (mid||mobile?.1:ultra?.032:.05)*(1+pressure*.75)
   },
   dimensions(w,h,dpr=1,maxTextureSize=8192){
     const ratio=Math.min(Math.max(1,dpr),maxRatio,Math.sqrt(pixels/(w*h)),maxTextureSize/Math.max(w,h))*scale()
     return [Math.max(1,Math.floor(w*ratio)),Math.max(1,Math.floor(h*ratio))]
   },
   // One slow frame cannot force a resize. Under load, reduce update
   // rates in all modes and resolution only in Auto. Recover more slowly.
   sample(dt){
     if(!(dt>0)||dt>.14)return false
     if(cooldown>0){cooldown-=dt;return false}
     // A fast panel can hide repeated missed frames in a good mean.
     // Count them as well, ignoring a single shader or tab-resume stall.
     elapsed+=dt;frames++
     if(dt>.025)late++
     if(elapsed<(pressure===0?.6:.8))return false
     const average=elapsed/frames
     const uneven=late>=3&&late>=frames*.12
     slow=average>.0205||uneven?slow+1:0
     fast=average<.0178&&late<=1?fast+1:0
     elapsed=frames=late=0
     const next=slow>=2?Math.min(2,pressure+1):fast>=6?Math.max(0,pressure-1):pressure
     if(next===pressure)return false
     pressure=next;cooldown=1.6;slow=fast=0
     return auto
   }
 }
}
