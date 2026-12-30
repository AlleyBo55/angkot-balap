import labels from './streets.json'
import {coordinates} from './routes.js'
const key=import.meta.env.VITE_GOOGLE_MAPS_API_KEY
let googleLoad
export function loadGoogle(){
 if(!googleLoad)googleLoad=new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  window.showBekasiMap=()=>resolve(window.google.maps)
  window.gm_authFailure=()=>window.dispatchEvent(new Event('maps-auth-failed'))
  script.src='https://maps.googleapis.com/maps/api/js?key='+encodeURIComponent(key)+'&loading=async&callback=showBekasiMap'
  script.onerror=reject;document.head.append(script)
 })
 return googleLoad
}
export function directions(route){
 const p=route.points
 const waypoints=[.33,.66].map(k=>coordinates(p[Math.floor(k*p.length)])).join('|')
 return 'https://www.google.com/maps/dir/?'+new URLSearchParams({api:1,origin:coordinates(p[0]),destination:coordinates(p.at(-1)),waypoints,travelmode:'driving'})
}
export function atlas(host,net,pick){
 const canvas=host.querySelector('canvas'),g=canvas.getContext('2d')
 const events=new AbortController()
 let route,marker,zoom,ox,oy,map,poly
 let magnification=1,cx=8150,cy=10000,drag,frame
 const bounds=(n,lo,hi)=>Math.min(hi,Math.max(lo,n))
 const controls=document.createElement('div')
 controls.className='atlasControls'
 controls.innerHTML='<button aria-label="Zoom in">+</button><button aria-label="Zoom out">−</button><button aria-label="Fit map">Fit</button>'
 host.append(controls)
 const xy=([x,y])=>[x*zoom+ox,y*zoom+oy]
 function draw(r=route,m=marker){
  route=r;marker=m
  if(map){
   const toLatLng=p=>{const [lat,lng]=coordinates(p).split(',').map(Number);return {lat,lng}}
   poly.setPath(!m&&!r?[]:m?[toLatLng(m),toLatLng([m[0]+12,m[1]])]:r.points.map(toLatLng))
   return
  }
  const w=canvas.width=host.clientWidth*2,h=canvas.height=host.clientHeight*2
  zoom=Math.min(w/24400,h/12100)*magnification
  const dx=Math.max(0,12200-w/(2*zoom)),dy=Math.max(0,6050-h/(2*zoom))
  cx=bounds(cx,8150-dx,8150+dx);cy=bounds(cy,10000-dy,10000+dy)
  ox=w/2-cx*zoom;oy=h/2-cy*zoom
  g.lineCap='round';g.lineJoin='round'
  const path=line=>{for(let i=0;i<line.length;i++){let [x,y]=xy(line[i]);if(i)g.lineTo(x,y);else g.moveTo(x,y)}}
  for(let i of [0,1,2,3]){
    g.beginPath();net.layers[i].forEach(path);g.lineWidth=[7,1.6,2.5,4.5][i];g.strokeStyle=['#11648a','#28385b','#42587c','#6b7292'][i];g.stroke()
  }
  g.textAlign='center';g.font='bold 23px Barlow';g.fillStyle='#a5badf'
  for(let [name,x,y] of [['JATIWARINGIN',-1950,9680],['PONDOK GEDE',-1250,14320],['CAMAN',5610,7180],['JAKASAMPURNA',9800,6650],['PEKAYON',11420,10800],['BEKASI',14800,6200],['BEKASI TIMUR',17740,9130]])g.fillText(name,...xy([x,y]))
  if(magnification>1.1){
    const used=[]
    g.font='bold 22px Barlow';g.lineWidth=6;g.strokeStyle='#0b1531';g.fillStyle='#dae1f8'
    for(let [name,u,v,angle,length] of labels){
      const [x,y]=xy([u,v])
      if(length*magnification<400||x<30||x>w-30||y<18||y>h-18)continue
      const width=g.measureText(name).width
      if(used.some(([a,b,r])=>Math.hypot(x-a,y-b)<(r+width)*.59))continue
      used.push([x,y,width]);g.save();g.translate(x,y);g.rotate(angle)
      g.strokeText(name,0,-10);g.fillText(name,0,-10);g.restore()
    }
  }
  if(!m&&r){
    g.beginPath();path(r.points);g.lineWidth=16;g.strokeStyle='#07091a';g.stroke()
    g.lineWidth=9;g.strokeStyle='#ffca15';g.stroke()
  }
  for(let [i,p] of (m?[m]:r?.closed?[r.points[0]]:r?[r.points[0],r.points.at(-1)]:[]).entries()){
   g.beginPath();g.arc(...xy(p),14,0,7);g.fillStyle=i?'#ff2b64':'#44edff';g.fill();g.strokeStyle='#fff';g.lineWidth=4;g.stroke()
  }
 }
 function schedule(){
   if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw()})
 }
 function zoomAt(change,x=0,y=0){
   const next=bounds(magnification*change,1,9)
   const ratio=1-magnification/next
   cx+=x*ratio/zoom;cy+=y*ratio/zoom;magnification=next
   schedule()
 }
 const [plus,minus,fit]=controls.children
 plus.onclick=()=>zoomAt(1.6);minus.onclick=()=>zoomAt(1/1.6)
 fit.onclick=()=>zoomAt(0)
 canvas.onwheel=e=>{
   e.preventDefault()
   zoomAt(Math.exp(-e.deltaY*.0025),e.offsetX*2-canvas.width/2,e.offsetY*2-canvas.height/2)
 }
 canvas.onpointerdown=e=>{
   if(!e.isPrimary)return
   canvas.setPointerCapture(e.pointerId)
   drag={x:e.clientX,y:e.clientY,cx,cy,moved:false}
 }
 canvas.onpointermove=e=>{
   if(!e.isPrimary||!drag)return
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y
   if(Math.hypot(dx,dy)>5)drag.moved=true
   if(drag.moved){
     cx=drag.cx-2*dx/zoom;cy=drag.cy-2*dy/zoom
     schedule()
   }
 }
 canvas.onpointerup=e=>{
   if(!e.isPrimary||!drag)return
   if(!drag.moved){
     const x=(2*e.offsetX-ox)/zoom,y=(2*e.offsetY-oy)/zoom
     if(x>=-3650&&x<=20000&&y>=4300&&y<=15600)pick([x,y])
   }
   drag=null
 }
 canvas.onpointercancel=()=>{drag=null}
 const observer=new ResizeObserver(()=>{draw()});observer.observe(host)
 if(key)loadGoogle().then(api=>{
  if(!host.isConnected)return
  controls.hidden=true
  const slot=document.createElement('div');slot.style.cssText='position:absolute;inset:0';host.append(slot)
  map=new api.Map(slot,{center:{lat:-6.258,lng:106.963},zoom:12,streetViewControl:true,mapTypeId:'hybrid',mapTypeControl:true,fullscreenControl:false})
  poly=new api.Polyline({map,strokeColor:'#ffcd27',strokeWeight:5})
  const fallback=()=>{map=null;slot.remove();controls.hidden=false;draw()}
  window.addEventListener('maps-auth-failed',fallback,{once:true,signal:events.signal})
  map.addListener('click',e=>{
   const lat=e.latLng.lat(),lon=e.latLng.lng()
   pick([((lon+180)/360*16384-13058)*4096,((1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)*8192-8475)*4096])
  })
  draw()
 }).catch(()=>{})
 return {draw,fit(r){magnification=1;draw(r,null)},close(){events.abort();cancelAnimationFrame(frame);observer.disconnect();poly?.setMap(null)}}
}
