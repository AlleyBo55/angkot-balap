import {loadGoogle} from './map.js'
import {coordinates} from './routes.js'
import {viewpoint} from './geography.js'

function latLng(point){
 const [lat,lng]=point.split(',').map(Number)
 return {lat,lng}
}
function camera(route,d){
 const {point,heading}=viewpoint(route,d)
 return {center:latLng(point),heading:heading>180?heading-360:heading}
}

// An opt-in, live Maps JavaScript view of the course. All geometry sent to
// Google comes from the game's street graph. No scene data enters the race.
export async function cityView(host,route,d){
 if(!import.meta.env.VITE_GOOGLE_MAPS_API_KEY)throw new Error('Google Maps is not configured')
 if(!host.isConnected)throw new Error('Map host disconnected')
 let map,ready=false,closed=false,flying=false,rejectLoad
 const lifecycle=new AbortController()
 const events={signal:lifecycle.signal}
 const failure=new Promise((_,reject)=>{rejectLoad=reject})
 const timeout=setTimeout(()=>rejectLoad(new Error('Google 3D timed out')),16000)

 function stop(){
   if(!flying)return
   flying=false
   map.stopCameraAnimation()
 }
 function close(){
   if(closed)return
   closed=true
   clearTimeout(timeout)
   lifecycle.abort()
   stop()
   map?.remove()
 }
 function failed(){
   if(!ready)return rejectLoad(new Error('Google 3D failed to load'))
   close()
   host.dispatchEvent(new Event('city-view-failed',{bubbles:true}))
 }
 window.addEventListener('maps-auth-failed',failed,events)
 try{
   const maps=await Promise.race([loadGoogle(),failure])
   if(!host.isConnected)throw new Error('Map host disconnected')
   const sdk=await Promise.race([maps.importLibrary('maps3d'),failure])
   if(!host.isConnected)throw new Error('Map host disconnected')
   map=new sdk.Map3DElement({
     ...camera(route,d),range:365,tilt:53,mode:sdk.MapMode.HYBRID,
     internalUsageAttributionIds:['gmp_git_agentskills_v1']
   })
   map.style.cssText='display:block;width:100%;height:100%'
   map.setAttribute('aria-label',route.name+' · Google 3D')
   map.addEventListener('gmp-error',failed,events)
   map.addEventListener('gmp-animationend',()=>{flying=false},events)
   // A manual gesture immediately yields control to the built-in camera.
   for(const action of ['pointerdown','wheel','keydown']){
     map.addEventListener(action,stop,{...events,passive:true,capture:true})
   }
   const rendered=new Promise(resolve=>{
     function steady(event){
       if(!event.isSteady)return
       map.removeEventListener('gmp-steadychange',steady)
       resolve()
     }
     map.addEventListener('gmp-steadychange',steady,events)
   })
   // Ground-clamped progress is meaningful even without a building mesh.
   // Keep the native controls, imagery credits and copyright links in view.
   map.append(new sdk.Polyline3DElement({
     path:route.points.map(p=>latLng(coordinates(p))),
     strokeColor:'#ffd455',strokeWidth:6,outerColor:'#162c42',outerWidth:.3
   }))
   host.append(map)
   await Promise.race([rendered,failure])
   if(!host.isConnected)throw new Error('Map host disconnected')
   clearTimeout(timeout)
   ready=true
   return {
     move(metres){
       if(closed||metres===d||!Number.isFinite(metres))return
       const jump=Math.abs(metres-d)>120
       d=metres
       const destination=camera(route,d)
       stop()
       // Keep the user's chosen tilt and zoom. Continuous scrubbing doesn't
       // enqueue flights. Widely separated landmarks get a short transition.
       if(jump&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
         flying=true
         map.flyCameraTo({endCamera:{...destination,range:map.range,tilt:map.tilt},durationMillis:650})
       }else{
         map.center=destination.center
         map.heading=destination.heading
       }
     },
     close
   }
 }catch(error){
   close()
   throw error instanceof Error?error:new Error('Google 3D unavailable')
 }
}
