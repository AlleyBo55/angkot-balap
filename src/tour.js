import {stops} from './geography.js'
import {banks} from './banks.js'
import {civicLot} from './sitePlan.js'
import {pondokLot} from './pondokScenery.js'

// Distances follow the road graph. Each shot passes a named location,
// without making the viewer sit through all the travel in between.
export const duration=90
const beat=duration/stops.length
const unit=x=>Math.max(0,Math.min(1,x))
export function chapter(distance){
 let i=0
 for(let k=1;k<stops.length;k++)if(Math.abs(stops[k].d-distance)<Math.abs(stops[i].d-distance))i=k
 return i*beat
}
export function take(time,length){
 const i=Math.min(stops.length-1,Math.max(0,Math.floor(time/beat)))
 const site=stops[i],t=unit(time/beat-i)
 const approach=i===0?0:Math.max(site.d-68,(stops[i-1].d+site.d)*.5)
 const out=i===stops.length-1?length:Math.min(site.d+45,(site.d+stops[i+1].d)*.5)
 const d=approach+(out-approach)*t
 return {i,site,t,d,fade:Math.max(i?1-t*23:0,i===stops.length-1?0:1-(1-t)*23,0)}
}
export function flightPath(track,frame,aspect){
 const {site,i,t,d}=frame
 const ratio=Math.min(1.64,Math.max(1,1.27/aspect))
 const canal=banks(track,d).near+12
 const landmark=['mall','hospital','college','place_of_worship'].includes(site.kind)
 const bridge=site.kind==='bridge'
 const eased=t*t*(3-2*t)
 let from,target,height,aimHeight,fov
 if(landmark){
   // Cross the road's axis to look towards the building from the canal.
   const sign=Math.sign(site.x)
   const facade=site.kind==='mall'||site.kind==='hospital'?civicLot(track,site).x:site.x-sign*9
   target=track.at(site.d,facade+sign*3)
   from=track.at(site.d-66+64*t,canal-sign*(12+10*t))
   height=(76-15*eased)*ratio
   aimHeight=site.kind==='mall'?11:9
   fov=49
 }else if(bridge){
   from=track.at(site.d-75+53*t,canal+39-48*t)
   target=track.at(site.d,canal)
   height=(56-22*eased)*ratio
   aimHeight=1
   fov=53
 }else{
   const swing=(i%2?1:-1)*(36-34*t)
   from=track.at(d-43,canal+swing)
   target=track.at(d+12,canal*.67)
   height=(i===stops.length-1?40+48*eased:56-24*eased)*ratio
   aimHeight=1
   fov=53
 }
 return {from,target,height,aimHeight,fov}
}

// Look across the road from the approach, keeping the bridge axis visible.
// Move the survey camera to distant compounds instead of pulling their
// geometry across the canal-side streets to meet the camera.
export function landmarkFrame(track,site,aspect){
 const {d,x,kind}=site
 if(kind==='junction')return {
   from:track.at(Math.max(0,d-58)),target:track.at(d),height:5.5,aimHeight:3.4,fov:53
 }
 if(kind==='flyover'&&track.key==='bekasi-kota')return {
   from:track.at(2598,-47),target:track.at(2640,4),height:18,aimHeight:0,fov:55
 }
 const span=kind==='flyover'||kind==='footbridge'||kind==='bridge'
 const tall=kind==='apartment'||kind==='mall'||kind==='stadium'||kind==='lodging'||kind==='department_store'
 const sign=Math.sign(x)
 const lift=Math.min(1.55,Math.max(1,1.14/aspect))
 const facade=pondokLot(site)?.[3]??(tall||kind==='hospital'?Math.abs(civicLot(track,site).x):Math.max(12,Math.abs(x)-19))
 if(facade>98&&!span){
   const towers=site.name==='Lagoon Avenue'
   const from=track.at(d,sign*(facade-96))
   // View BCP past the hotel on the southbound Pondok Gede approach.
   const offset=track.key==='pondok-gede'&&site.name==='Bekasi Cyber Park'?38:-64
   from.x+=Math.cos(from.a)*offset*lift
   from.z+=Math.sin(from.a)*offset*lift
   return {from,target:track.at(d,sign*(facade+12)),height:(towers?90:50)*lift,
     aimHeight:towers?72:18,fov:towers?72:60}
 }
 const range=span?74:tall?64:41
 const from=track.at(Math.max(0,d-range*lift),span?0:-sign*(tall?17:9))
 const target=track.at(d,span?0:sign*(facade+(tall?12:3)))
 return {from,target,height:(span?11:tall?48:26)*lift,aimHeight:span?6:tall?12:6,fov:span?53:62}
}
