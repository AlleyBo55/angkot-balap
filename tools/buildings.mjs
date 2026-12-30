// Usage: node tools/buildings.mjs <z14 OpenFreeMap tile directory with @mapbox/vector-tile and pbf>
import {createRequire} from 'node:module'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import points from '../src/kalimalang.js'
import {distance,scale} from '../src/routes.js'
const dir=resolve(process.argv[2])
const require=createRequire(dir+'/package.json')
const {VectorTile}=require('@mapbox/vector-tile'),pbf=require('pbf')
const Pbf=pbf.default||pbf
let length=0
const segments=points.slice(1).map(([x,y],i)=>{
 const [a,b]=points[i],len=distance(points[i],points[i+1]),offset=length
 length+=len
 return {a,b,cos:(x-a)*scale/len,sin:(y-b)*scale/len,len,offset}
})
function project([x,y]){
 let min=Infinity,best
 for(const {a,b,cos,sin,len,offset} of segments){
   const u=(x-a)*scale,v=(y-b)*scale
   const d=u*cos+v*sin,l=v*cos-u*sin
   const sqd=l*l+(d-Math.max(0,Math.min(d,len)))**2
   if(sqd<min){min=sqd;best=[Math.round(offset+d),Math.round(l),cos,sin]}
 }
 return best
}
const chunks={},seen=new Set()
for(let x=13058;x<=13061;x++)for(let y=8476;y<=8477;y++){
 const tile=new VectorTile(new Pbf(readFileSync(dir+'/'+x+'-'+y+'.pbf')))
 const layer=tile.layers.building
 for(let i=0;i<layer.length;i++){
   const f=layer.feature(i),h=f.properties.render_height
   if(h<3||f.properties.render_min_height>0)continue
   for(let polygon of f.loadGeometry()){
     const ring=polygon.slice(0,-1).map(p=>[p.x+(x-13058)*4096,p.y+(y-8475)*4096])
     if(ring.length<3)continue
     const [a,b]=[0,1].map(k=>ring.reduce((t,p)=>t+p[k],0)/ring.length)
     const [d,l,cos,sin]=project([a,b])
     if(d<0||d>length||Math.abs(l)>(h>15?290:130))continue
     if(seen.has(d+','+l))continue
     const pts=ring.map(([x,y])=>[Math.round(((y-b)*cos-(x-a)*sin)*scale),Math.round(((x-a)*cos+(y-b)*sin)*scale)])
     if(pts.some(([x])=>l+x>-15&&l+x<42))continue
     const area=pts.reduce((sum,[x,y],i)=>{const v=pts[(i+1)%pts.length];return sum+x*v[1]-y*v[0]},0)
     if(Math.abs(area)<64)continue
     seen.add(d+','+l)
     ;(chunks[Math.floor(d/120)]??=[]).push([d,l,h,...pts.flat()])
   }
 }
}
console.log(seen.size,'mapped buildings')
writeFileSync('src/blocks.json',JSON.stringify(chunks))
