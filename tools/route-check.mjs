// node tools/route-check.mjs
// Measure the bundled survey against the race paths and the rendered canal
// axis against the water lines in roads.bin. All distances are in metres.
import {readFileSync,realpathSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {network,presets,scale} from '../src/routes.js'
import {track} from '../src/sim.js'
import {banks,southBank} from '../src/banks.js'
import survey from '../src/roadSurvey.json' with {type:'json'}

function waterDistance(lines){
 const segments=[]
 for(const line of lines)for(let i=1;i<line.length;i++){
   const [x,y]=line[i-1],dx=line[i][0]-x,dy=line[i][1]-y
   const length2=dx*dx+dy*dy
   if(length2)segments.push({x,y,dx,dy,length2})
 }
 return (a,b)=>{
   let min=Infinity
   for(const {x,y,dx,dy,length2} of segments){
     const u=a-x,v=b-y,t=Math.max(0,Math.min(1,(u*dx+v*dy)/length2))
     min=Math.min(min,(u-t*dx)**2+(v-t*dy)**2)
   }
   return Math.sqrt(min)*scale
 }
}

export function routeStats(){
 const bytes=readFileSync(new URL('../public/roads.bin',import.meta.url))
 const streets=network(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
 const water=waterDistance(streets.layers[0])
 const routes=presets.map(streets.route).map(route=>{
   const {name,key,length}=route
   let matched=0,lanes=0,reversed=0
   for(const row of survey.routes[key].roads){
     // Survey bins end on whole metres. Count only the part on the course.
     const metres=Math.min(row.end,length)-row.start
     matched+=metres
     if(row.lanes)lanes+=metres
     if(row.oneway&&row.reversed)reversed+=metres
   }
   const road=track(route),[ox,oy]=route.points[0],left=key==='bekasi-kota'
   let samples=0,error=0,peak=0
   for(let d=0;d<length;d+=4){
     const bank=left?southBank(d):banks(road,d)
     if(!bank)continue
     const p=road.at(d,(left?-.5:.5)*(bank.near+bank.far))
     const gap=water(ox+p.x/scale,oy+p.z/scale)
     samples++
     error+=gap
     peak=Math.max(peak,gap)
   }
   return {name,key,length,matched,lanes,reversed,samples,
     mean:samples?error/samples:null,peak:samples?peak:null}
 })
 const sum=k=>routes.reduce((n,row)=>n+row[k],0)
 const canals=routes.filter(r=>r.samples),samples=sum('samples')
 const total={name:'Total',length:sum('length'),matched:sum('matched'),lanes:sum('lanes'),
   reversed:sum('reversed'),samples,
   mean:canals.reduce((n,r)=>n+r.mean*r.samples,0)/samples,
   peak:Math.max(...canals.map(r=>r.peak))}
 return {routes,total}
}

if(process.argv[1]&&fileURLToPath(import.meta.url)===realpathSync(process.argv[1])){
 const {routes,total}=routeStats()
 console.log('Metres. Reversed counts only opposing mapped one-way travel. Canal sampled every 4 m.')
 console.table([...routes,total].map(r=>({
   route:r.name,length:+r.length.toFixed(1),matched:+r.matched.toFixed(1),
   'known lanes':+r.lanes.toFixed(1),reversed:r.reversed,samples:r.samples,
   'canal mean':r.mean?.toFixed(3)??'—','canal max':r.peak?.toFixed(3)??'—'
 })))
}
