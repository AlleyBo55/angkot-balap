// node tools/footprints.mjs /path/to/bekasi-extract /path/to/310013000.csv.gz
// OpenFreeMap z14 tiles © OpenStreetMap contributors (ODbL), then
// Microsoft's Global ML Building Footprints v2026-02-03 Indonesia quad
// 310013000 (CDLA Permissive 2.0). See public/footprint-license.txt.
// https://github.com/microsoft/GlobalMLBuildingFootprints
import {createRequire} from 'node:module'
import {readFileSync,writeFileSync,createReadStream} from 'node:fs'
import {createGunzip} from 'node:zlib'
import {createInterface} from 'node:readline'
import {resolve} from 'node:path'
import {distance,network,presets,scale} from '../src/routes.js'
import {banks} from '../src/banks.js'
import {track} from '../src/sim.js'
import blocks from '../src/blocks.json' with {type:'json'}
import neighbourhood from '../src/neighbourhood.json' with {type:'json'}

const dir=resolve(process.argv[2]),require=createRequire(dir+'/package.json')
const {VectorTile}=require('@mapbox/vector-tile'),Pbf=require('pbf')
const bytes=readFileSync('public/roads.bin')
// --pondok updates only the two new corridors, retaining earlier course data.
const westOnly=process.argv.includes('--pondok')
const routes=(westOnly?presets.slice(7):presets).map(network(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length)).route)
const grid=new Map(),output={},stats={}
const key=(x,y)=>Math.floor(x/256)*1000+Math.floor(y/256)
for(const r of routes){
 output[r.key]={}
 stats[r.key]={osm:0,ml:0,near:0}
 let d=0
 for(let i=1;i<r.points.length;i++){
   const [a,b]=r.points[i-1],[x,y]=r.points[i],len=distance([a,b],[x,y])
   if(!len)continue
   const seg={r,a,b,len,d,u:(x-a)*scale/len,v:(y-b)*scale/len}
   d+=len
   for(let j=Math.floor((Math.min(a,x)-370)/256);j<=Math.floor((Math.max(a,x)+370)/256);j++)
     for(let k=Math.floor((Math.min(b,y)-370)/256);k<=Math.floor((Math.max(b,y)+370)/256);k++){
       const id=j*1000+k
       if(!grid.has(id))grid.set(id,[])
       grid.get(id).push(seg)
     }
 }
}
// The racing spline rounds corners and widens narrow streets. Drop
// outlines whose walls would intersect that swept path or its shoulders.
const roads=Object.fromEntries(routes.map(r=>[r.key,track(r)]))
function obstructs(route,d,x,xy){
 const road=roads[route],o=road.at(d,x)
 const u=Math.cos(o.a),v=Math.sin(o.a)
 const points=[]
 for(let i=0;i<xy.length;i+=2)points.push([o.x-v*xy[i]+u*xy[i+1],o.z+u*xy[i]+v*xy[i+1]])
 const p={}
 for(let j=Math.max(0,d-200);j<=Math.min(road.length,d+200);j+=2){
   road.at(j,0,p)
   for(let k=0;k<points.length;k++){
     const [a,b]=points[k],[c,e]=points[(k+1)%points.length]
     const dx=c-a,dz=e-b,denom=dx*dx+dz*dz
     const t=denom?Math.max(0,Math.min(1,((p.x-a)*dx+(p.z-b)*dz)/denom)):0
     if((a+t*dx-p.x)**2+(b+t*dz-p.z)**2<10.05**2)return true
   }
 }
 return false
}

// Project whole outlines in a common tangent frame so a curve in the road
// never skews an individual building. Quantise offsets to decimetres.
const prev={}
function record(route,d,x,h,xy,source){
 const data=output[route],tile=Math.floor(d/120)
 const radius=Math.max(...xy.filter((_,i)=>i%2).map(Math.abs))
 const width=Math.max(...xy.filter((_,i)=>i%2===0).map(Math.abs))
 const bucket=prev[route]??={}
 const old={d,x,radius,width,source}
 if(source!=='base'){
   for(let i=tile-1;i<=tile+1;i++)
     for(const other of bucket[i]||[]){
       if(other.source===source&&source==='ml')continue
       if(Math.abs(d-other.d)<(radius+other.radius)*.73&&Math.abs(x-other.x)<(width+other.width)*.73)return
     }
   if(obstructs(route,d,x,xy))return
   ;(data[tile]??=[]).push([Math.round(d*10),Math.round(x*10),Math.round(h*10),...xy.map(a=>Math.round(10*a))])
   stats[route][source]++
   if(Math.abs(x)-width<(x<0?28:28+(banks({key:route},d)?.lane||0)))stats[route].near++
 }
 ;(bucket[tile]??=[]).push(old)
}
if(!westOnly)for(const src of [blocks,neighbourhood.extra])for(const [d,x,h,...xy] of Object.values(src).flat())record('kalimalang',d,x,h,xy,'base')

function add(ring,height,source){
 const n=ring.length
 if(n<3||n>64)return
 let X=0,Y=0,area=0
 for(let i=0;i<n;i++){
   const [x,y]=ring[i],[a,b]=ring[(i+1)%n]
   X+=x;Y+=y;area+=x*b-y*a
 }
 X/=n;Y/=n;area=Math.abs(area)*scale*scale/2
 if(area<20||area>7600)return
 const segments=grid.get(key(X,Y))
 if(!segments)return
 const best={}
 for(const {r,a,b,len,d,u,v} of segments){
   const dx=(X-a)*scale,dy=(Y-b)*scale
   const across=dy*u-dx*v,along=dx*u+dy*v
   const t=Math.max(0,Math.min(len,along))
   const q=across*across+(t-along)**2
   if(q<42500&&q<(best[r.key]?.q??Infinity))best[r.key]={r,u,v,q,d:d+t,x:across,extra:along-t}
 }
 for(const {r,u,v,d,x,extra} of Object.values(best)){
   if(d<1||d>r.length-1||Math.abs(extra)>7)continue
   if(r.key==='bekasi-kota'&&(d>=2252||d<=928&&x<0))continue
   const lane=x<0?0:banks(r,d)?.lane||0
   const gap=Math.abs(x)-lane
   // Keep fine grain near the course, reserving the far skyline for larger
   // mapped buildings and tagged high-rises. Height of untagged roofs is
   // a visual estimate only. Microsoft uses -1 for unavailable heights.
   if(gap<9||gap>180||gap>116&&area<550&&height<11||gap>78&&area<135&&height<9)continue
   const xy=ring.flatMap(([a,b])=>[((b-Y)*u-(a-X)*v)*scale,((a-X)*u+(b-Y)*v)*scale])
   const near=Math.min(...xy.filter((_,i)=>i%2===0).map(t=>Math.sign(x)*t+gap))
   if(near<6.5||Math.max(...xy.map(Math.abs))>86)continue
   const seed=Math.abs((X*37+Y*157)|0)
   const floors=area>850?3+seed%4:area>230?2+seed%3:gap<29?1+seed%3:1+seed%2
   const h=height>=2.5?Math.min(height,134):floors*3.39+.35+seed%11*.077
   record(r.key,d,x+Math.sign(x)*Math.max(0,10.65-near),h,xy,source)
 }
}
for(let x=13057;x<=13063;x++)for(let y=x===13057?8476:8475;y<=8478;y++){
 const tile=new VectorTile(new (Pbf.default||Pbf)(readFileSync(dir+'/'+x+'-'+y+'.pbf')))
 const layer=tile.layers.building
 if(!layer)continue
 for(let i=0;i<layer.length;i++){
   const f=layer.feature(i),p=f.properties
   if(p.render_min_height>0)continue
   for(const path of f.loadGeometry()){
     const ring=path.slice(0,-1).map(a=>[a.x+(x-13058)*4096,a.y+(y-8475)*4096])
     add(ring,p.render_height,'osm')
   }
 }
}
const path=process.argv[3]
if(path&&path!=='--pondok'){
 const input=createReadStream(path)
 const lines=createInterface({input:path.endsWith('.gz')?input.pipe(createGunzip()):input,crlfDelay:Infinity})
 for await(const line of lines){
   if(!/\[\[\[(106\.9[0-9]|107\.00)\d*,\s*-6\.2[2-9]/.test(line))continue
   const {geometry,properties}=JSON.parse(line)
   if(geometry.type!=='Polygon'||properties.confidence>=0&&properties.confidence<.68)continue
   const ring=geometry.coordinates[0].slice(0,-1).map(([lon,lat])=>[
     ((lon+180)/360*16384-13058)*4096,((1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)*8192-8475)*4096])
   add(ring,properties.height,'ml')
 }
}
console.table(stats)
const previous=westOnly?JSON.parse(readFileSync('src/footprints.json')):{}
writeFileSync('src/footprints.json',JSON.stringify({...previous,...output})+'\n')
