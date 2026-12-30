// Rebuild the reference index from public KartaView sequence metadata.
// node tools/street-references.mjs CACHE [--fetch] > tools/street-references.json
// --fetch requests missing metadata pages only. No image files are fetched.
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {network,presets} from '../src/routes.js'
import {viewpoint} from '../src/geography.js'

const api='https://api.kartaview.org/2.0/photo/'
const pages={
 2151794:[3,4], 2164598:[7,8,9,12,13,14], 2176862:[10],
 2182818:[12,13,14], 2189914:[7,8,9], 2203238:[34,37,40,41,42],
 2213138:[6,7,8,9], 2223046:[7], 2229846:[3,4], 2250318:[4],
 2289142:[9,10,11], 2305010:[5],
 2325006:[1,2], 2327714:[2], 2354246:[10], 2355234:[1], 2384218:[9,10],
 2384354:[9,10,11,12], 2391218:[1,2], 2394110:[1,2,3], 2414650:[1],
 2427882:[7], 2706970:[3,4], 2711654:[2,3,4], 2711690:[1],
 2711694:[4,5,6,7,8,9], 2717242:[31,32], 2721654:[1,2,3]
}

// Clear daytime views of both Becakayu decks and the fenced Japek bridge.
// The plaza approach appears in both races. Keep the same photo at the
// same corner. All preferred frames still pass position and bearing checks.
const preferred={
 jatiwaringin:{225:806720558,1375:806720850,4825:813202578},
 'pondok-gede':{16525:813202578}
}

async function sequence(cache,id,pages,download){
 const frames=new Map()
 for(const page of pages){
   const path=join(cache,id+'-'+page+'.json')
   let raw
   if(existsSync(path))raw=readFileSync(path,'utf8')
   else{
     if(!download)throw Error('Missing '+path+' (use --fetch to request metadata)')
     await wait(1000)
     const res=await fetch(api+'?'+new URLSearchParams({sequenceId:id,page,itemsPerPage:150}),{signal:AbortSignal.timeout(30000)})
     if(!res.ok)throw Error(res.status+' '+res.url)
     raw=await res.text()
   }
   const data=JSON.parse(raw).result?.data
   if(!data?.length||data.some(x=>x.sequenceId!==id))throw Error('Invalid page '+path)
   if(!existsSync(path))writeFileSync(path,raw)
   for(const x of data){
     if(x.visibility!=='public'||x.orgCode!=='CMNT'||x.status!=='active'||
       x.autoImgProcessingStatus!=='FINISHED'||x.autoImgProcessingResult!=='BLURRED'||!x.imageLthUrl)continue
     frames.set(+x.sequenceIndex,{id:+x.id,sequence:+id,frame:+x.sequenceIndex,date:x.shotDate.slice(0,10),
       lat:+x.lat,lon:+x.lng,heading:+x.heading})
   }
 }
 // A run with every heading set to zero has no recorded compass bearings.
 // Require two neighbouring GPS fixes. Do not estimate across missing frames.
 if(!Array.from(frames.values()).some(x=>x.heading!==0)){
   for(const [i,x] of frames){
     const a=frames.get(i-1),b=frames.get(i+1)
     x.heading=null
     if(!a||!b)continue
     const east=(b.lon-a.lon)*Math.cos(x.lat*Math.PI/180),north=b.lat-a.lat
     const span=Math.hypot(east,north)*111320
     if(span>2&&span<120)x.inferred=Math.round(((Math.atan2(east,north)*180/Math.PI+360)%360)*100)%36000/100
   }
 }
 return [...frames.values()].filter(x=>Number.isFinite(x.heading??x.inferred))
}

function match(route,photos){
 const forward=[],reverse=[],seen=new Set()
 for(let d=0;d<=route.length;d+=25){
   const {point,heading}=viewpoint(route,d)
   const [lat,lon]=point.split(',').map(Number)
   let best
   for(const x of photos){
     if(Math.abs(x.lat-lat)>.00018||Math.abs(x.lon-lon)>.00018||seen.has(x.id))continue
     const offset=Math.hypot(x.lat-lat,x.lon-lon)*111320
     if(offset>=20)continue
     const angle=Math.abs(((x.heading??x.inferred)-heading+540)%360-180)
     const backward=angle>160
     const error=backward?180-angle:angle
     if(error>=20)continue
     // Prefer a forward view, then close recorded bearings over estimated ones.
     const score=offset+.3*error+(backward?50:0)+(x.heading===null?10:0)
     if(!backward&&x.id===preferred[route.key]?.[d]){
       best={score,backward,x}
       break
     }
     if(!best||score<best.score)best={score,backward,x}
   }
   if(best){
     const {backward,x}=best
     seen.add(x.id)
     const list=backward?reverse:forward
     list.push({d,...x})
   }
 }
 console.error(route.name,forward.length,'forward,',reverse.length,'reverse only')
 return {forward,reverse}
}

const [cache,mode]=process.argv.slice(2)
if(!cache||cache.startsWith('-')||mode&&mode!=='--fetch')throw Error('Usage: node tools/street-references.mjs CACHE [--fetch]')
if(mode)mkdirSync(cache,{recursive:true})
const photos=[]
for(const [id,range] of Object.entries(pages))photos.push(...await sequence(cache,id,range,mode))
const map=network(Uint8Array.from(readFileSync(new URL('../public/roads.bin',import.meta.url))).buffer)
const routes={}
for(const route of presets.map(map.route))routes[route.key]=match(route,photos)
const index={
 attribution:'© Grab and KartaView Contributors. Filtered metadata with route matches and estimated bearings.',
 license:'https://creativecommons.org/licenses/by-sa/4.0/',terms:'https://kartaview.org/terms',
 source:api+'{id}',stepMetres:25,routes
}
console.log(JSON.stringify(index,null,2).replace(/\{\n +"d": [^{}]+?\n +\}/g,s=>s.replace(/\n +/g,'')))
