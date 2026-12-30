// Append fine-grained OSM outlines and secondary street links without
// changing the Blender skyline source. See BUILDINGS.md.
import {createRequire} from 'node:module'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import points from '../src/kalimalang.js'
import blocks from '../src/blocks.json' with {type:'json'}
import {distance,scale,network} from '../src/routes.js'
import {banks} from '../src/banks.js'
const dir=resolve(process.argv[2]),require=createRequire(dir+'/package.json')
const {VectorTile}=require('@mapbox/vector-tile'),Pbf=require('pbf')
const route={key:'kalimalang'}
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
   if(sqd<min){min=sqd;best=[offset+d,l,cos,sin]}
 }
 return best
}
const round=x=>Math.round(x*10)/10
const extra={},roads={},entries=[]
const seen=Object.values(blocks).flat().map(([d,l,h,...xy])=>[d,l])
function footprint(ring,h){
 if(ring.length<3)return
 const [a,b]=[0,1].map(k=>ring.reduce((t,p)=>t+p[k],0)/ring.length)
 const [d,l,cos,sin]=project([a,b])
 if(d<0||d>length||Math.abs(l)>250)return
 const lane=banks(route,d).lane
 const pts=ring.map(([x,y])=>[round(((y-b)*cos-(x-a)*sin)*scale),round(((x-a)*cos+(y-b)*sin)*scale)])
 if(pts.some(([x])=>l<0?l+x>-20:l+x<lane+15))return
 const area=pts.reduce((sum,[x,y],i)=>{const v=pts[(i+1)%pts.length];return sum+x*v[1]-y*v[0]},0)
 if(Math.abs(area)<27||seen.some(([p,q])=>Math.abs(d-p)<3&&Math.abs(l-q)<3))return
 seen.push([d,l])
 ;(extra[Math.floor(d/120)]??=[]).push([round(d),round(l),h,...pts.flat()])
}
const response=JSON.parse(readFileSync(process.argv[3]))
for(const {tags,geometry} of response.elements){
 if(!tags.building||tags.building==='no'||!geometry?.length)continue
 const ring=geometry.slice(0,-1).map(({lat,lon})=>[
  ((lon+180)/360*16384-13058)*4096,
  ((1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)*8192-8475)*4096
 ])
 footprint(ring,Number.parseFloat(tags.height)||Number(tags['building:levels'])*3.2||5)
}
console.log(response.osm3s.timestamp_osm_base,seen.length-Object.values(blocks).flat().length,'new OSM outlines')
for(let x=13059;x<=13061;x++)for(let y=8476;y<=8477;y++){
 const tile=new VectorTile(new (Pbf.default||Pbf)(readFileSync(dir+'/'+x+'-'+y+'.pbf')))
 const layer=tile.layers.building
 for(let i=0;i<layer.length;i++){
   const f=layer.feature(i),h=f.properties.render_height
   if(h<3||f.properties.render_min_height>0)continue
   for(const polygon of f.loadGeometry()){
     const ring=polygon.slice(0,-1).map(p=>[p.x+(x-13058)*4096,p.y+(y-8475)*4096])
     footprint(ring,h)
   }
 }
}
const bytes=readFileSync('public/roads.bin')
const {layers}=network(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
for(let type=1;type<=2;type++)for(const line of layers[type]){
 const points=line.map(project)
 for(let i=1;i<points.length;i++){
   const [d,l]=points[i-1],[e,m]=points[i]
   if(Math.min(d,e)<0||Math.max(d,e)>length||Math.max(Math.abs(l),Math.abs(m))>195)continue
   const side=l+m<0?-1:1
   const edge=d=>side<0?-7.35:banks(route,d).lane+4.68
   const f=side*(l-edge(d)),g=side*(m-edge(e))
   if(Math.max(f,g)<.1||Math.min(f,g)<-17)continue
   const start=f<0?f/(f-g):0,end=g<0?f/(f-g):1
   const p=d+(e-d)*start,q=d+(e-d)*end,x=l+(m-l)*start,y=l+(m-l)*end
   if(Math.hypot(q-p,x-y)<.4)continue
   const width=type===1?4.2:7.6
   if(Math.min(f,g)<1.8&&Math.abs(g-f)>Math.abs(d-e)*.55){
      const n=Math.round(f<g?p:q)
      if(!entries.some(([j,s])=>s===side&&Math.abs(j-n)<5))entries.push([n,side,width])
   }
   ;(roads[Math.floor((p+q)/240)]??=[]).push([round(p),round(x),round(q),round(y),width])
 }
}
const count=Object.values(extra).flat()
console.log('extra footprints',count.length,'first 2 km',count.filter(([d])=>d<2000).length,'links',Object.values(roads).flat().length,'entries',entries.length,entries.filter(([d])=>d<2000).length)
writeFileSync('src/neighbourhood.json',JSON.stringify({extra,roads,entries})+'\n')
