// node tools/streetBlades.mjs /path/to/z14-tiles
// OpenFreeMap transportation_name © OpenStreetMap contributors, ODbL 1.0.
// Save a nearby point on each exit, not a hard-coded arrow. A road name at
// the centre of an intersection cannot tell us which way the branch runs.
import {createRequire} from 'node:module'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {network,presets,scale} from '../src/routes.js'
import {track} from '../src/sim.js'
import places from '../src/places.json' with {type:'json'}
const dir=resolve(process.argv[2])
const require=createRequire(dir+'/package.json')
const {VectorTile}=require('@mapbox/vector-tile'),pbf=require('pbf')
const Pbf=pbf.default||pbf
const lines=new Map()
for(let x=13057;x<=13063;x++)for(let y=x===13057?8476:8475;y<=8478;y++){
 const tile=new VectorTile(new Pbf(readFileSync(dir+'/'+x+'-'+y+'.pbf')))
 const layer=tile.layers.transportation_name
 if(!layer)continue
 for(let i=0;i<layer.length;i++){
   const f=layer.feature(i),name=f.properties.name
   if(!name)continue
   if(!lines.has(name))lines.set(name,[])
   for(const path of f.loadGeometry())lines.get(name).push(path.map(p=>
     [p.x+(x-13058)*4096,p.y+(y-8475)*4096]))
 }
}
const data={}
const bytes=readFileSync('public/roads.bin')
const net=network(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
for(const route of presets.map(net.route)){
 const road=track(route),points=data[road.key]={}
 for(const {name,d} of places[road.key].filter(p=>p.kind==='junction')){
   const [x,y]=road.raw[Math.round(d/4)]
   const origin=road.raw[Math.max(0,Math.round(d/4)-7)]
   const a=Math.atan2(y-origin[1],x-origin[0])
   const branches=new Map()
   const paths=lines.get(name)||[]
   const toRoad=([u,v])=>Math.hypot(u*scale-x,v*scale-y)
   const closest=Math.min(...paths.flat().map(toRoad))
   for(const list of paths){
     for(let j=0;j<list.length;j++){
       const [u,v]=list[j]
       if(toRoad(list[j])>Math.min(13,closest+3.2))continue
       for(const step of [-1,1]){
         for(let k=j+step;k>=0&&k<list.length;k+=step){
           const [du,dv]=list[k]
           const dx=(du-u)*scale,dz=(dv-v)*scale,len=Math.hypot(dx,dz)
           if(len<22)continue
           const lateral=(dz*Math.cos(a)-dx*Math.sin(a))/len
           const side=Math.sign(lateral)
           if(Math.abs(lateral)>.43&&Math.abs(lateral)>(branches.get(side)?.weight??0))
             branches.set(side,{weight:Math.abs(lateral),edge:[u,v,du,dv]})
           break
         }
       }
     }
   }
   points[d]=[...branches.values()].map(p=>p.edge)
   console.log(route.name,d,name,[...branches.keys()].join('/')||'parallel')
 }
}
writeFileSync('src/streetBlades.json',JSON.stringify(data)+'\n')
