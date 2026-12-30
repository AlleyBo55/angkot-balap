// Planimetric OSM outlines and side roads, indexed in 120 metre sections.
import {ShapeUtils,Vector2} from 'three'
import {banks} from './banks.js'
import {sideRoads} from './sideRoads.js'
import {plots} from './footprints.js'
import map from './neighbourhood.json' with {type:'json'}
import blocks from './blocks.json' with {type:'json'}

function wall(batch,a,b,bottom,variant){
 const u=variant%2*.5,v=1-Math.floor(variant/2)*.25
 batch.quad(a,b,[b[0],bottom,b[2]],[a[0],bottom,a[2]],'#f8f7ed',1,
   [u+.002,v-.002,u+.498,v-.248])
}

export function neighbourhood(road,key,street,props,facades,trees,treeUV,housing,tier,clear){
 const branch=sideRoads(road,key,street,props)
 if(road.key!=='kalimalang')return {entry:branch,infill:(d,s)=>!branch(d,s,5)}
 const entries=map.entries.filter(([d])=>Math.abs(d-key*120-60)<80)
 const entry=(d,s,pad=2)=>branch(d,s,pad)||entries.some(([n,side,w])=>s===side&&Math.abs(d-n)<w*.5+pad)
 const occupied=[],streets=[],blocked=new Set()
 for(let i=key-1;i<=key+1;i++)occupied.push(...plots(road,i))
 for(let i=key-1;i<=key+1;i++)for(const [d,x,e,z,w] of map.roads[i]||[]){
   const u=e-d,v=z-x
   streets.push({d,x,u,v,sq:u*u+v*v,w:w*.5})
 }
 for(let i=key-1;i<=key+1;i++)for(const src of [blocks,map.extra]){
   for(const [d,x,h,...pts] of src[i]||[]){
     let reach=0,depth=0
     for(let j=0;j<pts.length;j+=2){
       depth=Math.max(depth,Math.abs(pts[j]))
       reach=Math.max(reach,Math.abs(pts[j+1]))
     }
     if(i===key&&clear&&!clear(d,Math.sign(x),Math.abs(x)-depth,Math.abs(x)+depth,reach))
       blocked.add(d+'/'+x)
     occupied.push({d,x,reach,depth})
   }
 }
 // Test the whole plot against nearby street segments and mapped buildings.
 function vacant(d,x,r){
   if(clear&&!clear(d,Math.sign(x),Math.abs(x)-r,Math.abs(x)+r,r))return false
   for(const p of occupied){
     if(Math.abs(p.d-d)<p.reach+r&&Math.abs(p.x-x)<p.depth+r)return false
   }
   for(const p of streets){
     const a=d-p.d,b=x-p.x
     const t=Math.min(1,Math.max(0,(a*p.u+b*p.v)/p.sq))
     if((a-p.u*t)**2+(b-p.v*t)**2<(p.w+r)**2)return false
   }
   return true
 }
 const infill=(d,s)=>!entry(d,s,5)
 street.set()
 for(const [d,x,e,z,w] of map.roads[key]||[]){
   const a=road.at(d,x),b=road.at(e,z),dx=b.x-a.x,dz=b.z-a.z
   const len=Math.hypot(dx,dz)
   if(len<.2)continue
   const u=dx/len,v=dz/len
   // Overlap the short sides at bends. Stop at the edge of the live road.
   const y=(x<0?.009:.037)+(Math.abs(d)%7)*.00046
   function vertex(p,s,t,d,l){
     const dx=u*t-v*w*.5*s,dz=v*t+u*w*.5*s
     const nx=-Math.sin(p.a),nz=Math.cos(p.a),offset=l+dx*nx+dz*nz
     const clip=l<0?Math.min(0,-7.36-offset):Math.max(0,banks(road,d).lane+4.69-offset)
     return [p.x+dx+nx*clip,y,p.z+dz+nz*clip]
   }
   const left=vertex(a,-1,-.55,d,x),right=vertex(a,1,-.55,d,x)
   const endLeft=vertex(b,-1,.55,e,z),endRight=vertex(b,1,.55,e,z)
   street.quad(left,right,endRight,endLeft,'#c6bfb5',1.39,[0,0,w/5,len/5])
   // Carry the road edge down to the staggered soil on the outer blocks.
   for(const [p,q] of [[left,endLeft],[right,endRight]])
     props.quad(p,q,[q[0],-1.04,q[2]],[p[0],-1.04,p[2]],'#645d52')
 }
 const clay=['#9a614a','#907667','#a46344','#775243','#b37c5c']
 for(const [d,x,h,...pts] of map.extra[key]||[]){
   if(blocked.has(d+'/'+x))continue
   const p=road.at(d,x)
   for(const batch of [props,facades])batch.set(p.x,p.z,-p.a-Math.PI/2)
   const ring=[]
   for(let j=0;j<pts.length;j+=2)ring.push(new Vector2(pts[j],-pts[j+1]))
   const xyz=(i,y=h)=>[ring[i].x,y,ring[i].y]
   const color=clay[Math.floor(d)%clay.length]
   for(let i=0;i<ring.length;i++){
     const j=(i+1)%ring.length,w=ring[i].distanceTo(ring[j])
     if(w<.1)continue
     facades.quad(xyz(i,-1.1),xyz(j,-1.1),xyz(j),xyz(i),'#e4dbcd',1,[0,0,w/10,h/12])
     props.quad(xyz(i,h-.24),xyz(j,h-.24),xyz(j,h+.08),xyz(i,h+.08),color)
   }
   // Triangulate concave plots instead of bridging over their courtyards.
   for(const [i,j,k] of ShapeUtils.triangulateShape(ring,[])){
     props.quad(xyz(i),xyz(j),xyz(k),xyz(k),color,1.22)
     props.elements-=3
   }
 }
 // Wrap the two blank gable ends on the Blender houses. Follow the
 // original instance frame, including all independent scale variations.
 function front(p,variant){
   const [sx,sy,sz]=p.scale,yaw=-p.a-Math.PI/2+p.turn
   props.set(p.x,p.z,yaw)
   housing.set(p.x,p.z,yaw)
   const w=4.08*sx,l=3.51*sz,h=3.65*sy
   for(const s of [-1,1]){
     const face=(variant+(s>0?3:0))%8
     wall(housing,[-w,h,s*l],[w,h,s*l],-.28,face)
     // The second pair of elevations face the lane on straight sections.
     const x=s*(w+.046)
     wall(housing,[x,h,l],[x,h,-l],-.14,3+variant%5)
     const awning=face<3?1.04:.52
     props.box(0,h-.59,s*(l+awning*.46),w*1.86,.105,awning,
       ['#456572','#723e36','#747259'][variant%3])
     props.box(0,h-.69,s*(l+awning*.91),w*1.86,.18,.092,'#786252')
     props.box(-w*.91,h*.49,s*(l+.057),.088,h,.096,'#7a7a6c')
   }
   if(variant%3===0){
     // Low service platform with its screened condenser and vent cap.
     props.box(0,5.85*sy,0,1.44,.21,1.78,'#7d6f61')
     props.box(0,5.85*sy+.42,0,1.16,.75,1.43,'#bcb7a9')
     props.box(0,5.85*sy+.8,0,.95,.11,1.28,'#515657')
   }
 }
 // Fit low-rise infill next to detected houses, without inventing a grid
 // across empty land or parallel rows of apartment blocks behind the canal.
 const settled=(d,x)=>occupied.some(p=>Math.abs(p.d-d)<p.reach+28&&Math.abs(p.x-x)<p.depth+24)
 background(road,key,vacant,settled,props,trees,treeUV,housing,tier)
 return {entry,infill,vacant,settled,front,blocked}
}

const roofs=['#ad735c','#9f5b42','#824733','#9b7c69','#837d71','#958170','#914833','#74797a']
const hedge=['#68705a','#646d4a','#747c53','#6f7558','#858060','#878369']
// Scenic infill only. The mapped footprints and the carriageways take
// precedence. Reuse the same batches as the road to avoid extra draw calls.
function background(road,key,vacant,settled,props,trees,uv,housing,tier){
 // Only procedural scenery behind the mapped blocks changes with budget.
 // Keep the same ground plane, roads and mapped buildings at every tier.
 const low=tier==='low',balanced=tier==='balanced'
 const rows=low?3:balanced?5:7
 let seed=key*3721+5931
 const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
 const pick=items=>items[Math.floor(rand()*items.length)]
 const start=key*120
 const centre=road.at(start+60)
 const deep=-2.3-((key%19+19)%19)*.04
 props.set(centre.x,centre.z,-centre.a-Math.PI/2)
 props.quad([-1350,deep,-680],[-1350,deep,680],[1350,deep,680],[1350,deep,-680],'#727965')
 function tree(p,h){
   const palm=rand()<.29
   const cut=palm?uv[1]:rand()<.5?uv[0]:uv[3]
   const radius=h*(palm?.35:.53)
   for(const angle of [.28,1.84]){
     trees.set(p.x,p.z,angle+p.a)
     trees.quad([-radius,h,0],[radius,h,0],[radius,-1.25,0],[-radius,-1.25,0],
       '#bec4a1',.77+rand()*.33,cut)
   }
 }
 function house(p,w,l,h){
   const a=-p.a-Math.PI/2
   props.set(p.x,p.z,a)
   housing.set(p.x,p.z,a)
   const roof=pick(roofs)
   const base=[[-w,h,-l],[w,h,-l],[w,h,l],[-w,h,l]]
   const floors=Math.max(1,Math.round(h/3.87)),style=Math.abs(Math.floor(p.x+p.z*2))
   for(let i=0;i<4;i++){
     const a=base[i],b=base[(i+1)%4]
     const foot=-.6
     props.quad([a[0],foot,a[2]],[b[0],foot,b[2]],[b[0],-3,b[2]],[a[0],-3,a[2]],'#746e61')
     for(let f=0;f<floors;f++){
       const height=(h-foot)/floors,y=h-height*f
       const which=f===floors-1?(style+i*3)%8:3+(style+i)%5
       wall(housing,[a[0],y,a[2]],[b[0],y,b[2]],y-height,which)
     }
   }
   if(low){
     props.quad(...base,roof,1.09)
   }else{
     props.box(0,h-.085,0,2*w+.57,.22,2*l+.57,'#6d5441')
     for(const q of base){q[0]+=.29*Math.sign(q[0]);q[2]+=.29*Math.sign(q[2])}
     const ridge=h+Math.min(2.8,w*.51)
     const a=[-.11,ridge,-l*.58],b=[.11,ridge,-l*.58]
     const c=[.11,ridge,l*.58],d=[-.11,ridge,l*.58]
     props.quad(base[0],base[1],b,a,roof,.87)
     props.quad(base[1],base[2],c,b,roof,1.14)
     props.quad(base[2],base[3],d,c,roof,.88)
     props.quad(base[3],base[0],a,d,roof,.96)
     props.quad(a,b,c,d,roof,.78)
     if(style%3===1)props.box(0,ridge+.09,0,.27,.21,l*1.28,'#b47c62')
     if(style%4===0)props.box(0,h-.83,l+.38,w*1.73,.13,.87,'#4b6868')
   }
 }
 for(const side of [-1,1]){
   for(let row=0;row<rows;row++){
     const offset=62+row*12+rand()*2
     const twist=(rand()-.5)*.24
     for(let d=start+5+rand()*3;d<start+120;d+=12){
       const x=side<0?-offset:banks(road,d).lane+offset
       const p=road.at(d,x)
       p.a+=twist
       // Compact garden plots and planted buffers can fit a narrower gap.
       const open=vacant(d,x,5.2)
       if(!open&&!vacant(d,x,1.95))continue
       if(open&&settled(d,x)&&rand()>.32){
         house(p,3.8+rand()*1.35,3.4+rand()*1.55,
           3.3+rand()*2.5+(rand()<.26?3.5:0))
         if(rand()<.35)tree(road.at(d+5,x+4),6+rand()*8)
       }else{
         tree(p,6+rand()*12)
         if(!open||rand()<.55)continue
         props.set(p.x,p.z,-p.a-Math.PI/2)
         const ground=-.23-rand()*.13
         props.quad([-5,ground,-5],[-5,ground,5],[5,ground,5],[5,ground,-5],pick(hedge))
         tree(road.at(d+3,x-3),5+rand()*7)
       }
     }
   }
 }
}
