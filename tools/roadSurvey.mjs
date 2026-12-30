// Usage: node tools/roadSurvey.mjs /path/to/overpass.json
// Input is the result of tools/streets.ql. Data © OpenStreetMap contributors, ODbL.
// Retain way IDs and measurement provenance to distinguish observed lane counts
// from in-game width estimates. Coordinates follow the unsmoothed route.
import {gunzipSync} from 'node:zlib'
import {readFileSync,writeFileSync} from 'node:fs'
import {network,presets,scale,distance,coordinates} from '../src/routes.js'
import {viewpoint} from '../src/geography.js'

const raw=JSON.parse(readFileSync(process.argv[2]))
if(raw.remark || !raw.elements?.length)throw Error(raw.remark||'Incomplete Overpass extract')
const west=JSON.parse(gunzipSync(readFileSync('tools/survey/pondok-gede.json.gz')))
const connector=JSON.parse(gunzipSync(readFileSync('tools/survey/pondok-connector.json.gz')))
const net=network(Uint8Array.from(readFileSync('public/roads.bin')).buffer)
const result={asOf:raw.osm3s.timestamp_osm_base,jatiwaringinAsOf:west.osm3s.timestamp_osm_base,pondokAsOf:connector.osm3s.timestamp_osm_base,routes:{}}
const toGrid=({lat,lon})=>[((lon+180)*16384/360-13058)*4096,
  ((1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)*8192-8475)*4096]
function prepare(elements){
 const lines=[]
 const points=[]
 for(const {type,id,tags:t,geometry,lat,lon} of elements){
  if(type==='way'&&t.highway&&geometry&&!/^(unclassified|living_street|residential)$/.test(t.highway)){
    const path=geometry.map(toGrid)
    for(let i=1;i<path.length;i++){
      const [x,y]=path[i-1],len=distance(path[i],path[i-1])
      if(len>.1)lines.push({id,x,y,len,c:(path[i][0]-x)*scale/len,s:(path[i][1]-y)*scale/len,t})
    }
  }
  if(type==='node'&&(t.amenity||t.shop||t.highway||t.power)){
    const kind=t.highway||t.power||t.shop||t.amenity
    if(/entrance|parking|traffic_signals|police|hospital|place_of_worship|school|mall/.test(kind))continue
    const name=t.name||t.brand||''
    if(!name&&!t.highway&&!t.power)continue
    points.push({id,kind,name,xy:toGrid({lat,lon})})
  }
 }
 return {lines,points}
}
const east=prepare(raw.elements),data={jatiwaringin:prepare(west.elements),'pondok-gede':prepare(connector.elements)}
const project=([u,v],{x,y,c,s,len})=>{
 const dx=(u-x)*scale,dy=(v-y)*scale
 const lateral=dy*c-dx*s,along=dx*c+dy*s,d=Math.max(0,Math.min(len,along))
 return {lateral,d,gap:Math.hypot(lateral,along-d)}
}
for(const route of presets.map(net.route)){
 const {lines,points}=data[route.key]??east
 const pieces=[]
 let total=0
 for(let i=1;i<route.points.length;i++){
   const [x,y]=route.points[i-1],len=distance(route.points[i-1],route.points[i])
   if(!len)continue
   pieces.push({x,y,c:(route.points[i][0]-x)*scale/len,s:(route.points[i][1]-y)*scale/len,len,d:total})
   total+=len
 }
 const sites=[]
 for(const {xy,id,kind,name} of points){
   let best
   for(const piece of pieces){
     const {d,lateral,gap}=project(xy,piece)
     if(gap>(kind==='tower'?160:kind==='crossing'?6:kind==='bus_stop'?16:37)||best&&gap>=best.gap)continue
     best={d:Math.round(piece.d+d),x:Math.round(lateral*10)/10,gap}
   }
   if(!best || best.d<=0 || best.d>=total-2)continue
   sites.push({d:best.d,x:best.x,id,kind,name})
 }
 sites.sort((a,b)=>a.d-b.d)
 const roads=[]
 for(let d=0;d<route.length;d+=10){
   const {world,heading}=viewpoint(route,d+5)
   const a=heading*Math.PI/180
   let best
   for(const seg of lines){
     const align=seg.c*Math.sin(a)-seg.s*Math.cos(a)
     if(Math.abs(align)<.93)continue
     const {gap}=project(world,seg)
     if(gap>5)continue
     const score=gap+(1-Math.abs(align))*20
     if(!best||score<best.score)best={seg,score,align}
   }
   if(!best)continue
   const {id,t}=best.seg,last=roads.at(-1)
   if(last&&last.id===id&&last.end===d)last.end=d+10
   else roads.push({start:d,end:d+10,id,type:t.highway,reversed:best.align<0,name:t.name,lanes:Number(t.lanes)||undefined,width:Number(t.width)||undefined,oneway:t.oneway==='yes'||t.highway==='motorway',bridge:t.bridge})
 }
 if(roads.length)roads.at(-1).end=Math.min(roads.at(-1).end,Math.ceil(route.length))
 result.routes[route.key]={roads,sites}
 console.log(route.name,roads.length,'runs',sites.length,'sites')
}
// Trace the two MBZ decks and the other Jakarta–Cikampek carriageway
// independently of the slip road. Sample at common eastings so they stay
// aligned across streamed districts while the player's road curves away.
const routes=presets.map(net.route)
const [ox,oy]=routes[1].points[0]
function line(ids){
 const pts=raw.elements.filter(e=>e.type==='way'&&ids.includes(e.id)).flatMap(e=>e.geometry.map(toGrid))
   .map(([x,y])=>[(x-ox)*scale,(y-oy)*scale]).sort((a,b)=>a[0]-b[0])
 return x=>{
   const j=pts.findIndex(p=>p[0]>x)
   if(j<1)throw Error('Missing carriageway '+ids+' at '+x+' m')
   const [a,b]=pts[j-1],[c,e]=pts[j]
   return Math.round((b+(e-b)*(x-a)/(c-a))*100)/100
 }
}
const axes=[[538544157],[717581133],[502318765,1226436182,1226436183,45482073,1055560457]]
const fields=axes.map(line)
result.japek={axes,samples:Array.from({length:271},(_,i)=>{
 const x=10*i-120
 return [x,...fields.map(f=>f(x))]
})}
if(process.argv[3])writeFileSync(process.argv[3],JSON.stringify(routes.map(route=>({
 name:route.name,points:route.points.map(p=>coordinates(p).split(',').map(Number))
}))))
writeFileSync('src/roadSurvey.json',JSON.stringify(result)+'\n')
