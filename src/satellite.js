import {loadGoogle} from './map.js'
import {coordinates} from './routes.js'
import {stops,viewpoint} from './geography.js'

function element(tag,style,content=''){
 const el=document.createElement(tag)
 el.style.cssText=style
 el.textContent=content
 return el
}

// The Google layer belongs entirely to this optional viewer. The simulation
// never reads map pixels, asks for GPS permissions, or waits for imagery.
export async function satellite(host,route,d){
 let map,slot,markers,follow,button,ready=false,closed=false,timer
 const layers=[],listeners=[]
 let fail
 const failure=new Promise((_,reject)=>{fail=reject})
 const authFailed=()=>{
   if(ready)close()
   else fail(new Error('Google Maps authorization failed'))
 }
 function close(){
   if(closed)return
   closed=true
   clearTimeout(timer)
   window.removeEventListener('maps-auth-failed',authFailed)
   for(const listener of listeners)listener.remove()
   for(const layer of layers)layer.setMap(null)
   if(button){
     button.onclick=null
     const index=follow.getArray().indexOf(button)
     if(index!==-1)follow.removeAt(index)
   }
   slot?.remove()
 }
 window.addEventListener('maps-auth-failed',authFailed)
 timer=setTimeout(()=>fail(new Error('Satellite imagery timed out')),12000)
 try{
   const api=await Promise.race([loadGoogle(),failure])
   if(!host.isConnected)throw new Error('Map host disconnected')
   const position=point=>new api.LatLng(...point.split(',').map(Number))
   let current=viewpoint(route,d),center=position(current.point),following=true
   slot=element('div','width:100%;height:100%')
   host.append(slot)
   map=new api.Map(slot,{
     center,zoom:18,mapTypeId:'hybrid',tilt:0,heading:0,gestureHandling:'greedy',
     disableDefaultUI:true,zoomControl:true,clickableIcons:false
   })
   const path=route.points.map(p=>position(coordinates(p)))
   for(const [strokeWeight,strokeColor] of [[8,'#182637'],[4,'#ffd455']]){
     layers.push(new api.Polyline({map,path,clickable:false,strokeWeight,strokeColor,strokeOpacity:.94}))
   }

   const dotStyle='position:absolute;left:0;top:0;pointer-events:none;box-sizing:border-box;border-radius:50%;'
   const points=route.key==='kalimalang'?stops.map(site=>{
     const pin=element('span',dotStyle+'width:12px;height:12px;background:#ffcb38;border:2px solid #192231;box-shadow:0 0 0 1px white')
     pin.setAttribute('aria-label',site.name)
     return {pin,point:position(viewpoint(route,site.d).point)}
   }):[]
   const driver=element('span',dotStyle+'width:23px;height:23px;border:3px solid white;background:#1689ef;box-shadow:0 0 0 6px #2b9fff52,0 2px 8px #071127bf')
   driver.append(element('span','position:absolute;top:-14px;left:2px;width:13px;height:11px;background:white;clip-path:polygon(50% 0,100% 100%,50% 78%,0 100%)'))
   const layer=element('div','position:absolute;left:0;top:0;pointer-events:none')
   layer.append(...points.map(p=>p.pin),driver)
   class Progress extends api.OverlayView{
     onAdd(){this.getPanes().markerLayer.append(layer)}
     onRemove(){layer.remove()}
     draw(){
       const projection=this.getProjection()
       if(!projection)return
       function place(el,point,heading=0){
         const p=projection.fromLatLngToDivPixel(point)
         if(p)el.style.transform='translate('+p.x+'px,'+p.y+'px) translate(-50%,-50%) rotate('+heading+'deg)'
       }
       for(const {pin,point} of points)place(pin,point)
       place(driver,center,current.heading)
     }
   }
   markers=new Progress()
   layers.push(markers)
   markers.setMap(map)

   // Use a native control slot: attribution and legal links stay unobstructed.
   follow=map.controls[api.ControlPosition.TOP_RIGHT]
   button=element('button','margin:10px;padding:10px 15px;border:0;background:#fff;color:#123350;border-radius:4px;font:bold 14px Arial;box-shadow:0 1px 5px #0006;cursor:pointer','Recenter')
   button.type='button'
   button.hidden=true
   button.onclick=()=>{following=true;button.hidden=true;map.setCenter(center)}
   follow.push(button)
   listeners.push(map.addListener('dragstart',()=>{following=false;button.hidden=false}))
   await Promise.race([failure,new Promise(resolve=>{
     listeners.push(map.addListener('tilesloaded',resolve))
   })])
   if(!host.isConnected)throw new Error('Map host disconnected')
   ready=true
   clearTimeout(timer)
   return {
     move(metres){
       if(closed||metres===d)return
       d=metres
       current=viewpoint(route,d)
       center=position(current.point)
       if(following)map.setCenter(center)
       markers.draw()
     },
     close
   }
 }catch(error){
   close()
   throw error instanceof Error?error:new Error('Google Maps unavailable')
 }
}
