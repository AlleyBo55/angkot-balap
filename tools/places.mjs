// Usage: node tools/places.mjs <OpenFreeMap z14 tile directory with @mapbox/vector-tile and pbf>
// Map data © OpenStreetMap contributors (ODbL). Source notes in PLACES.md.
import {createRequire} from 'node:module'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {network,presets,coordinates,scale,distance} from '../src/routes.js'
const dir=resolve(process.argv[2])
const require=createRequire(dir+'/package.json')
const {VectorTile}=require('@mapbox/vector-tile'),pbf=require('pbf')
const Pbf=pbf.default||pbf
const routes=presets.map(network(readFileSync('public/roads.bin').buffer).route)
for (const route of routes){
 let length=0
 route.segments=route.points.slice(1).map(([x,y],i)=>{
 const [a,b]=route.points[i],len=distance(route.points[i],route.points[i+1]),offset=length
 length+=len
 return {a,b,cos:(x-a)*scale/len,sin:(y-b)*scale/len,len,offset}
 })
}
function project(route,[x,y]){
 let min=Infinity,best
 for(const {a,b,cos,sin,len,offset} of route.segments){
   const u=(x-a)*scale,v=(y-b)*scale
   const along=u*cos+v*sin,across=v*cos-u*sin
   const t=Math.max(0,Math.min(along,len))
   const sqd=across*across+(along-t)**2
   if(sqd<min){
     min=sqd
     best={d:Math.round(offset+t),x:(across<0?-1:1)*Math.round(Math.sqrt(min)),heading:Math.atan2(sin,cos)}
   }
 }
 return best
}
function *features(layers){
for(let x=13058;x<=13063;x++)for(let y=8475;y<=8478;y++){
 const tile=new VectorTile(new Pbf(readFileSync(dir+'/'+x+'-'+y+'.pbf')))
 for(const id of layers){
  const layer=tile.layers[id]
  if(!layer)continue
  for(let i=0;i<layer.length;i++){
    const f=layer.feature(i)
    yield {id,p:f.properties,paths:f.loadGeometry().map(line=>line.map(pt=>[pt.x+(x-13058)*4096,pt.y+(y-8475)*4096])),type:f.type}
  }
 }
}
}

const places=Object.fromEntries(routes.map(route=>[route.key,[]]))
function add(route,kind,name,point,extra={}){
 const {d,x,heading}=project(route,point)
 const list=places[route.key]
 if(list.some(p=>p.kind===kind&&p.name===name&&Math.abs(p.d-d)<12))return
 const [lat,lon]=coordinates(point).split(',').map(Number)
 // Compass bearing towards the road, an estimate for an unsigned shopfront.
 const facing=(Math.round(heading*180/Math.PI)+(x<0?180:0)+360)%360
 list.push({kind,d,x,name,lat,lon,facing,...extra})
}
const junctions=new Set(['Jalan Jatibening','Jalan Bintara Jaya','Jalan Caman Raya','Jalan Pemuda Patriot','Jalan Jatiluhur Raya','Jalan Jakasampurna','Jalan Satria Raya','Jalan Chandrabaga','Jalan Tawes Raya','Jalan Kemandoran','Jalan Kemang Pratama Raya','Jalan Veteran','Jalan RA. Kartini','Jalan Palm Raya','Jalan Ketapang Raya','Jalan Suluki Cempaka'])
const candidates=[...features(['poi','transportation_name','transportation'])]
for(const [index,r] of routes.entries()){
 // This extension runs outside the original tile rectangle. Use the
 // centres of the mapped OSM way bounds, not entrances in nearby blocks.
 // Overpass snapshot, 19 December 2026.
 if(r.key==='jatiwaringin'||r.key==='pondok-gede'){
   const sites=r.key==='jatiwaringin'?[
     [155950360,-6.2485625,106.9076471,'supermarket',"Naga Swalayan"],
     [502518061,-6.2519156,106.9088874,'fuel',"Pertamina 34.13.603"],
     [500968912,-6.2535949,106.9090246,'school',"Sekolah Pilar Bangsa"],
     [706554415,-6.2620753,106.9100935,'university',"Universitas Islam As-Syafiiyah"],
     [706566172,-6.2636282,106.9106245,'university',"BSI Jatiwaringin"],
     [706566173,-6.2652311,106.9120256,'school',"Pesantren Putri As-Syafi'iyah Jatiwaringin"],
     [1255482580,-6.2694746,106.9119860,'fuel',"Shell Pondok Gede-1 BKS"],
     [753358863,-6.2704225,106.9116660,'fuel',"Pertamina"],
     [504672784,-6.2753223,106.9129870,'fuel',"Pertamina"],
     [1236738021,-6.2828534,106.9135259,'hospital',"RSUD Pondok Gede"],
   ]:[
     [342033408,-6.2485694,106.9927278,'fuel',"Shell Ahmad Yani-1 BKS"],
     [356386391,-6.2509672,106.9921626,'fuel',"SPBU Pertamina 31.171.01"],
     [359275175,-6.2569130,106.9884226,'fuel',"Pertamina"],
     [1164032128,-6.2673701,106.9745174,'fuel',"BP Grand Galaxy"],
     [363096059,-6.2593392,106.9592399,'fuel',"Pertamina 34 171 43"],
     [258738689,-6.2638338,106.9498873,'supermarket',"Super Indo"],
     [1226866673,-6.2659782,106.9504441,'school',"SDN Jatibening II"],
     [721087265,-6.2702546,106.9505951,'fuel',"Pertamina"],
     [1189529827,-6.2869790,106.9444374,'fuel',"SPBU VIVO Jatikramat"],
     [1255477481,-6.2863400,106.9460942,'fuel',"Shell Jatimekar-1"],
     [721502556,-6.2819292,106.9301621,'hospital',"RS Masmitra"],
     [720893941,-6.2859966,106.9228613,'fuel',"Pertamina"],
     [158667930,-6.2855590,106.9180406,'supermarket',"Tiptop Pondokgede"],
     [1570399308,-6.2850521,106.9181862,'school',"SDN Poncol"],
     [721072722,-6.2841817,106.9143213,'school',"SD Negeri Jatiwaringin 1"]
   ]
   sites.push(
     [158663685,-6.2845036,106.9123498,'department_store',"Ramayana Department Store"],
     [158663679,-6.2846743,106.9115100,'mall',"Plaza Pondok Gede"]
   )
   for(const [way,lat,lon,kind,name] of sites)add(r,kind,name,tilePoint(lat,lon),{way})
   // Project the same premises onto the selected BCP–Pekayon–Galaxy
   // approach. Reusing the old station or side would mirror most of them.
   if(r.key==='pondok-gede'){
     const shared=new Set(['Aston Imperial','Bekasi Cyber Park','Metropolitan Mall','Mega Bekasi Hypermall',
       'Amaroossa Grande Bekasi','Amaris Hotel Bekasi Barat','Revo Town','Pakuwon Mall','Masjid Raya At Taqwa',
       'Holland Bakery Pekayon','Mall Naga Pekayon','Kantor Kelurahan Pekayon Jaya','Rumah Sakit EMC Pekayon',
       'Mesjid Muhammad Ramadhan','Ruko Galaxy 2','Masjid Jannatul Firdaus','Masjid Arrohmah Darussalam',
       'Universitas Gunadarma J6 Cikunir'])
     for(const {kind,name,lat,lon} of Object.values(places).flat()){
       if(shared.delete(name))add(r,kind,name,tilePoint(lat,lon))
     }
     if(shared.size)throw Error('Missing shared sites: '+[...shared].join(', '))
   }
   continue
 }
 const bridges=[]
 const city=r.key==='bekasi-kota'
 for(const {id,p,paths,type} of candidates){
   const name=p.name
   if(id==='poi'&&type===1){
     const point=paths[0][0]
     const {x,d}=project(r,point)
     const kind=p.subclass==='mall'&&!/Entrance/.test(name)?'mall':p.class==='hospital'?p.subclass:p.class
     const range=({mall:180,hospital:160,stadium:200,police:300})[kind]||85
     if(city&&d>=2252)continue
     if(d<=0||d>=r.length-1||Math.abs(x)>range||(!name&&kind!=='police'))continue
     if(['parking','motorcycle_parking','pitch','atm','bank','clothing_store','car','cemetery'].includes(kind))continue
     add(r,kind,name||'Polisi',point)
   }else if(id==='transportation_name'&&junctions.has(name)){
     for(const path of paths){
       const pts=path.map(point=>({point,...project(r,point)})).sort((a,b)=>Math.abs(a.x)-Math.abs(b.x))
       const {point,d,x}=pts[0]
       if(d<2||d>r.length-2||Math.abs(x)>10||Math.abs(pts.at(-1).x)<20)continue
       if(places[r.key].some(p=>p.kind==='junction'&&p.name===name&&Math.abs(p.d-d)<60))continue
       add(r,'junction',name,point)
     }
   }else if(id==='transportation'&&p.brunnel==='bridge'&&type===2){
     const foot=p.class==='path'&&p.subclass!=='steps'
     if(!foot&&((index!==0&&!city)||!['primary','secondary','tertiary','minor','trunk'].includes(p.class)))continue
     for(const path of paths){
       const a=project(r,path[0]),b=project(r,path.at(-1))
       const lo=Math.min(a.x,b.x),hi=Math.max(a.x,b.x)
       if(Math.abs(a.d-b.d)>45||hi-lo<14||hi>90||lo< -90)continue
       const span=lo<0&&hi>0
       if(!(foot&&span)&&!(index===0&&lo>=0&&lo<38&&hi>=34&&hi<80)&&!(city&&a.d<928&&hi<=0&&hi>-38&&lo<=-34&&lo>-80))continue
       const mid=path[0].map((n,i)=>(n+path.at(-1)[i])/2)
       const {d}=project(r,mid)
       if(d===0||d>=r.length-1)continue
       const kind=foot?(span?'footbridge':'footpath'):'bridge'
       bridges.push({d,mid,kind,lo,hi,from:a.x<b.x?a.d:b.d,to:a.x<b.x?b.d:a.d})
     }
   }
 }
 for(const {d,mid,kind,lo,hi,from,to} of bridges.sort((a,b)=>(b.hi-b.lo)-(a.hi-a.lo))){
   if(places[r.key].some(p=>p.kind===kind&&Math.abs(p.d-d)<19))continue
   const name=kind==='footbridge'?'JPO':kind==='footpath'?'Jembatan pejalan kaki':Math.abs(d-1032)<25?'Jembatan Caman':'Jembatan Kalimalang'
   add(r,kind,name,mid,kind==='bridge'?{lo,hi,from,to}:{lo,hi})
 }
}
// Snapshot of one OSM node per signal cluster from Overpass. Each approach
// is grouped with its intersection. Positive x may be across the canal.
function tilePoint(lat,lon){return [((lon+180)/360*16384-13058)*4096,((1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)*8192-8475)*4096]}
const signals=[
 [[0],9742871826,-6.250047,106.9530096,'Simpang Caman'],
 [[0],3658491262,-6.2497126,106.9687143,'Simpang Jakasampurna'],
 [[0,4],9404233902,-6.2480127,106.9786312,'Simpang Chandrabaga'],
 [[0],579472849,-6.246819,106.9924423,'Simpang BCP'],
 [[2],579472844,-6.2468255,106.9925725,'Simpang BCP'],
 [[2],3470834493,-6.2491265,106.9969468,'Simpang Veteran'],
 [[1,3],2640672783,-6.2661082,106.9849181,'Simpang Kemang Pratama'],
 [[1],13335772872,-6.2562601,106.9907534,'Simpang Pekayon']
]
for(const [indices,node,lat,lon,name] of signals)for(const i of indices){
 const point=tilePoint(lat,lon)
 add(routes[i],'signal',name,point,{node})
 if(name==='Simpang BCP')add(routes[i],'police','Pos Polisi BCP',point,{approximate:true})
}
const kota=routes.find(r=>r.key==='bekasi-kota')
if(kota){
 for(const [indices,node,lat,lon,name] of signals){
   if(!indices.includes(0)||name!=='Simpang BCP')continue
   const point=tilePoint(lat,lon)
   add(kota,'signal',name,point,{node})
   if(name==='Simpang BCP')add(kota,'police','Pos Polisi BCP',point,{approximate:true})
 }
 add(kota,'flyover','Jembatan K.H. Noer Ali Summarecon',[13968,4852])
}
const galaxy=routes.find(r=>r.key==='galaxy-park')
if(galaxy){
 for(const [,node,lat,lon,name] of signals){
   if(!['Simpang Kemang Pratama','Simpang Pekayon'].includes(name)&&node!==579472849)continue
   const point=tilePoint(lat,lon)
   add(galaxy,'signal',name,point,{node})
   if(name==='Simpang BCP')add(galaxy,'police','Pos Polisi BCP',point,{approximate:true})
 }
}
for(const [key,items] of Object.entries(places)){
 items.sort((a,b)=>a.d-b.d)
 console.log(key,items.length)
}
writeFileSync(process.argv[3]||'src/places.json',JSON.stringify(places)+'\n')
