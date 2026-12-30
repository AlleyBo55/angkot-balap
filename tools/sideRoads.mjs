// node tools/sideRoads.mjs
// Street-level junctions of the preset routes with the bundled OpenFreeMap
// graph. © OpenStreetMap contributors, ODbL. See BUILDINGS.md.
import {readFileSync,writeFileSync} from 'node:fs'
import {network,presets,distance,scale} from '../src/routes.js'
import {track} from '../src/sim.js'
import {banks,southBank} from '../src/banks.js'
import neighbourhood from '../src/neighbourhood.json' with {type:'json'}
import blades from '../src/streetBlades.json' with {type:'json'}

const bytes=readFileSync('public/roads.bin')
const net=network(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
const graph=new Map()
function vertex(point){
 const id=point.join()
 if(!graph.has(id))graph.set(id,{point,edges:[]})
 return graph.get(id)
}
for(const [kind,layer] of net.layers.entries())if(kind)for(const line of layer){
 let prev
 for(const p of line){
   const here=vertex(p)
   if(prev&&prev!==here){
     prev.edges.push([here,kind])
     here.edges.push([prev,kind])
   }
   prev=here
 }
}
function crossings(route){
 const road=track(route)
 let d=0
 const segments=route.points.slice(1).map(([x,y],i)=>{
   const [a,b]=route.points[i],length=distance([a,b],[x,y])
   const segment={d,length,a,b,u:(x-a)*scale/length,v:(y-b)*scale/length}
   d+=length
   return segment
 })
 function closest([x,y]){
   let best=Infinity,frame
   for(const {a,b,u,v,length,d} of segments){
     const dx=(x-a)*scale,dy=(y-b)*scale
     const t=Math.max(0,Math.min(length,u*dx+v*dy))
     const gap=(dx-u*t)**2+(dy-v*t)**2
     if(gap<best){
       best=gap
       frame={gap,d:d+t,x:u*dy-v*dx,u,v}
     }
   }
   return frame
 }
 // Trace the most nearly straight continuation at map vertices, so an
 // arm still follows its bends beyond the curb. No extension past a dead end.
 function branch(start,next,kind){
   const path=[start.point],visited=new Set([start])
   let len=0
   while(next&&!visited.has(next)&&len<85){
     const p=path.at(-1),q=next.point,step=distance(p,q)
     const m=Math.min(1,(85-len)/step)
     path.push([p[0]+(q[0]-p[0])*m,p[1]+(q[1]-p[1])*m])
     len+=step
     visited.add(next)
     let turn=.68,candidate
     for(const [node] of next.edges){
       if(visited.has(node))continue
       const r=node.point
       const direct=((q[0]-p[0])*(r[0]-q[0])+(q[1]-p[1])*(r[1]-q[1]))*scale**2/(step*distance(q,r))
       if(direct>turn){turn=direct;candidate=node}
     }
     next=candidate
   }
   if(len<12)return
   const [a,b]=path[0]
   // Locate the mouth of the side street on the actual edge of the
   // widened raceway. Keep a single tangent frame beyond that point so
   // later changes in the race bearing do not warp a side street.
   const f=closest(path[0])
   const t=path.map(([x,y])=>[(x-a)*scale,(y-b)*scale])
   const local=t.map(([x,y])=>[f.d+f.u*x+f.v*y,f.x+f.u*y-f.v*x])
   const i=local.findIndex(([,x])=>Math.abs(x)>=7.36)
   if(i<1)return
   const [d0,x0]=local[i-1],[d1,x1]=local[i],s=Math.sign(x1)
   const k=(s*7.36-x0)/(x1-x0)
   const at=d0+(d1-d0)*k
   if(at<0||at>route.length+10||Math.abs(at-f.d)>16)return
   const kota=route.key==='bekasi-kota'
   if(kota&&(at>=2252||s<0&&southBank(at)))return
   if(s>0&&banks(route,at))return
   if(route.key==='kalimalang'&&neighbourhood.entries.some(([d,side])=>side===s&&Math.abs(d-at)<6))return
   const width=[0,4.2,7.6,10.2][kind]
   const line=[]
   for(let j=i;j<path.length;j++){
     const [d,x]=local[j],along=d-at,across=x-s*7.36
     const [u,v]=line.at(-1)??[0,0]
     if(Math.hypot(along-u,across-v)<1||Math.abs(across)<width*.6)continue
     if(s*(across-v)<.32*Math.abs(along-u))break
     line.push([along,across])
   }
   if(!line.length||Math.abs(line.at(-1)[1])<6)return
   // Drop duplicate carriageway fragments and bits of the race itself
   // where it turns through a vertex of the graph.
   const sample=closest(path[Math.min(i+1,path.length-1)])
   if(sample.gap<81||Math.abs(sample.d-f.d)>135)return
   // An arm can return to a neighbouring leg of the widened course.
   // Don't render the intersecting segment over the racing surface.
   const p=road.at(at,s*7.36),u=Math.cos(p.a),v=Math.sin(p.a)
   for(let j=0;j<line.length;j++){
     const [x,y]=line[j],[a,b]=line[j-1]||[0,0]
     const length=Math.hypot(x-a,y-b)
     let blocked=false
     for(const edge of [-width/2,width/2]){
       const i=x-edge*(y-b)/length,r=y+edge*(x-a)/length
       const dx=p.x+u*i-v*r,dz=p.z+v*i+u*r
       for(let k=at-130;k<at+130;k+=2){
         const q=road.at(k)
         if((q.x-dx)**2+(q.z-dz)**2<7.4**2){blocked=true;break}
       }
     }
     if(blocked){line.length=j;break}
   }
   if(!line.length||Math.abs(line.at(-1)[1])<6)return
   const round=v=>Math.round(v*10)/10
   const row=[round(at),s,width,...line.flat().map(round)]
   const old=result.findIndex(([d,side,w])=>side===s&&Math.abs(at-d)<(w+width)*.45)
   if(old<0)result.push(row)
   else if(width>result[old][2])result[old]=row
 }
 const result=[]
 for(const node of graph.values()){
   if(closest(node.point).gap>3.5**2)continue
   for(const [next,kind] of node.edges)branch(node,next,kind)
 }
 // Include named ways cut short or split off in the simplified graph.
 for(const rows of Object.values(blades[route.key]||{}))for(const [x,y,a,b] of rows){
   if(closest([x,y]).gap>3.5**2)continue
   branch({point:[x,y]},{point:[a,b],edges:[]},2)
 }
 return result.sort(([a],[b])=>a-b)
}
const files={}
for(const p of presets){
 const r=net.route(p),mouths=crossings(r)
 files[r.key]=mouths
 console.log(r.name,mouths.length)
}
writeFileSync('src/sideRoads.json',JSON.stringify(files)+'\n')
