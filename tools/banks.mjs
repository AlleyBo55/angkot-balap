// node tools/banks.mjs <OpenFreeMap z14 tile folder with @mapbox/vector-tile and pbf>
// Centre lines © OpenStreetMap contributors. See PLACES.md.
import {createRequire} from 'node:module'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {network,presets,scale,distance} from '../src/routes.js'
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


const lines=[]
for(const {id,p,paths} of features(['waterway','transportation'])){
 const river=id==='waterway'&&/kali ?malang/i.test(p.name)
 const kind=river?'water':id==='transportation'&&['primary','trunk','motorway','secondary'].includes(p.class)?p.class:null
 if(!kind)continue
 for(const path of paths)for(let i=1;i<path.length;i++){
   const [u,v]=path[i-1],[w,h]=path[i]
   if(Math.min(v,h)>8660||Math.max(v,h)<7500||Math.min(u,w)>14100||Math.max(u,w)<4200)continue
   lines.push({kind,u,v,dx:w-u,dy:h-v})
 }
}
function sample(d,r){
 const {a,b,cos,sin,offset}=r.segments.find(t=>t.offset+t.len>=d)||r.segments.at(-1)
 const x=a+cos*(d-offset)/scale,y=b+sin*(d-offset)/scale
 const hits={water:[],primary:[],secondary:[],trunk:[],motorway:[]}
 for(const {kind,u,v,dx,dy} of lines){
  const den=dx*cos+dy*sin
  if(Math.abs(den)<.75*Math.hypot(dx,dy)||!den)continue
  const t=((x-u)*cos+(y-v)*sin)/den
  if(t<0||t>1)continue
  const l=((v+t*dy-y)*cos-(u+t*dx-x)*sin)*scale
  if(Math.abs(l)<110&&!hits[kind].some(h=>Math.abs(h-l)<1))hits[kind].push(Math.round(l*10)/10)
 }
 return hits
}

// From the Grand Metropolitan approach the channel runs along the left.
const kota=routes.find(r=>r.key==='bekasi-kota')
if(kota){
 const rows=[]
 for(let d=0;d<=920;d+=20){
   const {water,primary,motorway}=sample(d,kota)
   const decks=motorway.filter(n=>n<0).sort((a,b)=>b-a)
   rows.push([-water[0],-Math.min(...primary),-decks[0],-decks[1]])
 }
 writeFileSync('src/southBank.json',JSON.stringify(rows)+'\n')
}
const result={}
for(const index of [0,4]){
 const r=routes[index],samples=[]
 const end=index===0?5440:540
 for(let d=0;d<=end;d+=20){
   const p=sample(d,r)
   const centre=p.water[0]
   const lane=Math.min(...p.primary.filter(n=>n>centre+8))
   const motorway=p.motorway.filter(n=>n>=-1&&n<70).sort((a,b)=>a-b)
   // Trace the through carriageways, dropping ramps and parallel spurs.
   let deck1=motorway[0],deck2=motorway.at(-1)
   if(index===0&&d>=140&&d<980)deck1=motorway.at(-2)
   if(index===0&&d>=1630&&d<2950)deck2=motorway.find(n=>n>27)
   if(!Number.isFinite(centre))throw Error('No canal centre at '+d)
   samples.push([centre,lane,deck1,deck2])
 }
 for(let j=0;j<4;j++){
   for(let i=0;i<samples.length;i++){
     const row=samples[i]
     if(!Number.isFinite(row[j]))row[j]=samples[i-1][j]
   }
 }
 result[r.key]=samples
}
writeFileSync('src/banks.json',JSON.stringify(result)+'\n')
