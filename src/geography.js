import {coordinates,distance} from './routes.js'
import {nearby} from './sitePlan.js'
import places from './places.json' with {type:'json'}

// Keep the road location distinct from the offset of a building or bridge.
// A Street View link should land on the course, not inside the mall.
export function viewpoint(route,metres){
 let d=Math.max(0,Math.min(metres,route.length)),a,b,n
 for(let i=1;i<route.points.length;i++){
   a=route.points[i-1];b=route.points[i];n=distance(a,b)
   if(d<=n||i===route.points.length-1)break
   d-=n
 }
 const f=n?Math.min(1,d/n):0
 const world=a.map((v,i)=>v+f*(b[i]-v))
 const point=coordinates(world)
 const heading=(Math.round(Math.atan2(b[0]-a[0],a[1]-b[1])*180/Math.PI)+360)%360
 const url=options=>'https://www.google.com/maps/@?'+new URLSearchParams({api:1,...options})
 return {point,heading,world,
  pano:url({map_action:'pano',viewpoint:point,heading,pitch:0,fov:82}),
  satellite:url({map_action:'map',center:point,zoom:18,basemap:'satellite'})}
}
const names=['Pura Agung Tirta Bhuana Bekasi','Universitas Gunadarma Kampus J1','Universitas Gunadarma Kampus J2','Jalan Jatibening','Jalan Bintara Jaya','Jembatan Caman','Jalan Pemuda Patriot','Jalan Jakasampurna','Masjid Jami Al-Azhar Jakapermai','Jalan Chandrabaga','Primaya Hospital','Grand Metropolitan','Metropolitan Mall','Bekasi Cyber Park','Simpang BCP']
export const stops=places.kalimalang.filter(site=>names.includes(site.name))
export function landmarksAt(key){
 const stops=(places[key]||[]).filter(p=>
   (key==='jatiwaringin'||key==='pondok-gede')&&['supermarket','school','university','department_store'].includes(p.kind)||
   ['mall','hospital','stadium','apartment','flyover','footbridge','junction'].includes(p.kind)||
   /^(Pura Agung|Universitas Gunadarma|Masjid Jami Al-Azhar|Kantor Kelurahan Pekayon|Kantor Walikota Bekasi|Gedung 10 Lantai|Hotel Horison|Hotel Phoenix|Amaris Hotel|Aston Imperial|Amaroossa Grande|Jembatan Caman|Bekasi Barat$|GT Cikunir|Cikunir 4|Toll Gate Bintara)/.test(p.name))
 for(const [d,x,kind,name] of nearby[key]||[])if(!stops.some(s=>s.name===name))stops.push({d,x,kind,name})
 return stops.sort((a,b)=>a.d-b.d)
}
export function nextStop(d){
 return stops.find(s=>s.d>=d-12)||stops.at(-1)
}
