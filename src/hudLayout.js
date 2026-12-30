// Dimensions are CSS pixels inside the display's safe area. Steering and
// pedals share a baseline. The second row fits inside their outside edges.
const fit=(n,lo,hi)=>Math.round(Math.max(lo,Math.min(hi,n)))
export function hudLayout(w,h,auto){
 const count=auto?5:6
 const compact=h<460
 const tablet=w>=680&&h>=600
 const gap=fit(w*.014,4,tablet?10:7)
 const key=Math.min(Math.floor((w-count*gap-4)/count),tablet?86:compact?70:66)
 const pedal=fit(h*.085,50,tablet?76:62)
 const aux=fit(h*.058,44,tablet?58:48)
 const top=tablet?54:44
 const map=fit(Math.min(w*.215,h*.175),54,tablet?113:82)
 const speed=tablet?105:77
 const stacked=w<450||w<550&&h>=450
 const nav=Math.floor(stacked?Math.min(230,w-map-speed-12):Math.min(222,(w-162)/2-map-9))
 const alert=stacked?top+map+9:top+4
 return {key,gap,pedal,aux,top,map,speed,nav,alert}
}

export function fitTouchHud(hud){
 const safe=hud.querySelector('.hud-safe')
 let w,h,automatic
 function sync(){
   if(!hud.classList.contains('mobile-controls')||!w||!h)return
   const auto=hud.classList.contains('automatic')
   if(auto===automatic)return
   automatic=auto
   for(const [name,value] of Object.entries(hudLayout(w,h,auto))){
     safe.style.setProperty('--'+name,value+'px')
   }
 }
 if(typeof ResizeObserver!=='undefined'){
   const observer=new ResizeObserver(([entry])=>{
     w=Math.floor(entry.contentRect.width)
     h=Math.floor(entry.contentRect.height)
     automatic=undefined
     sync()
   })
   observer.observe(safe)
 }
 return sync
}
