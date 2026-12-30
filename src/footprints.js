// Local metre frames preserve the skew of the actual street elevations.
// Geometry is drawn into the district's existing opaque batches. All tiers
// share the same rooflines, plots and street-facing details.
import {ShapeUtils,Vector2} from 'three'
import dataset from './footprints.json' with {type:'json'}
import {banks} from './banks.js'
import {gateDistance,tollApproach} from './pekayon.js'
import {roadReserve} from './boulevards.js'
import branches from './sideRoads.json' with {type:'json'}
import {shopfront,streetCharacter,returnWall} from './shopfronts.js'

export const hasFootprints=road=>Object.hasOwn(dataset,road.key)
const tileCache=new Map()
const roof=['#94513b','#a76143','#a0362b','#785045','#716a5e','#6d777a','#99603f','#7b563e']
const plaster=['#fbf2dc','#e3dea9','#e9f3e8','#f8f4e8','#d0d2c5','#ebd1be','#ffeabf','#d2e4e6']
function plot(road,[d,x,h,...xy]){
 d*=.1;x*=.1;h*=.1
 const side=Math.sign(x),v=[]
 let depth=0,reach=0,near=Infinity
 for(let i=0;i<xy.length;i+=2){
   const u=xy[i]*.1,w=xy[i+1]*.1
   depth=Math.max(depth,Math.abs(u))
   reach=Math.max(reach,Math.abs(w))
   near=Math.min(near,side*(x+u))
   v.push(new Vector2(u,-w))
 }
 // A widened parallel road can consume part of a setback. Preserve the
 // frontage length, contracting only the affected depth toward its rear
 // lot line before any translation, to avoid piling buildings together.
 if(side>0){
   const limit=Math.max(roadReserve(road,d-reach),roadReserve(road,d),roadReserve(road,d+reach))
   if(near<limit){
     const span=x+Math.max(...v.map(vertex=>vertex.x))-near
     const scale=Math.max(.6,1-(limit-near)/Math.max(.01,span))
     for(const vertex of v)vertex.x*=scale
     x=limit+(x-near)*scale
     depth*=scale
     near=limit
   }
 }
 // Keep a consistent winding across OSM tiles and Microsoft GeoJSON.
 if(ShapeUtils.isClockWise(v))v.reverse()
 const seed=(Math.imul(Math.round(d*10),49297)^Math.imul(Math.round(x*10),10939))>>>0
 // Low domestic compounds on either side of the Pekayon gate in
 // 951757346. The outline source does not measure building heights.
 const gate=gateDistance(road.key,d)
 const walled=road.key==='cikunir-crossing'&&side<0&&d>1092&&d<1195&&near<27
 const compound=walled||gate>-10&&gate<43&&near<38
 if(compound)h=Math.min(h,3.28+.21*(seed%6))
 return {d,x,h,side,depth,reach,near,v,seed,compound,walled}
}
export function plots(road,key){
 const data=dataset[road.key]?.[key]
 if(!data)return []
 const id=road.key+'/'+key
 if(!tileCache.has(id))tileCache.set(id,data.map(row=>plot(road,row)))
 return tileCache.get(id)
}
function tri(batch,a,b,c,color,lit){
 batch.quad(a,b,c,c,color,lit)
 batch.elements-=3
}

// Raised domestic water tank, like the orange one behind the shop eaves
// at the Pekayon camera stop. Fold the curved sides into the prop batch.
function tank(props,h,seed){
 const top=h+1.46+seed%4*.27
 const steel='#555960',tone=seed%3?'#c35a31':'#647686'
 for(const s of [-1,1])for(const t of [-1,1])
   props.box(.52*s,(h+top)*.5,.52*t,.064,top-h,.064,steel)
 props.box(0,top,0,1.31,.09,1.31,steel)
 props.box(.68,(h+top)*.5,.12,.048,top-h+.24,.048,'#938777')
 const ring=[[0,.45],[.13,.57],[.42,.57],[.46,.59],[.51,.57],[1.23,.57],[1.36,.42],[1.4,.24]]
 for(let n=0;n<10;n++){
   const point=([y,r],i)=>[Math.cos(i*Math.PI/5)*r,top+y,Math.sin(i*Math.PI/5)*r]
   for(let k=1;k<ring.length;k++){
     const a=ring[k-1],b=ring[k]
     props.quad(point(a,n),point(a,n+1),point(b,n+1),point(b,n),tone,k===3?.62:.88)
   }
   tri(props,point(ring.at(-1),n),point(ring.at(-1),n+1),[0,top+1.44,0],'#463c34',1)
 }
}

// Roof geometry is estimated. Preserve each detected quadrilateral's
// taper, spanning its shorter edges with clay hips or a full gable.
function cap(props,p,xyz){
 const {v,h,seed}=p
 const color=p.walled?'#ae5034':roof[(seed>>>2)%8]
 if(v.length===4&&h<13&&(p.walled||seed%5)&&v.every((a,i)=>{
   const b=v[(i+1)%4],c=v[(i+2)%4]
   return (b.x-a.x)*(c.y-a.y)>(b.y-a.y)*(c.x-a.x)
 })){
   const turn=v[0].distanceTo(v[1])>v[1].distanceTo(v[2])?1:0
   const [a,b,c,d]=[0,1,2,3].map(j=>xyz((j+turn)%4,h))
   const mid=(p,q,t=.5)=>[p[0]+(q[0]-p[0])*t,p[1],p[2]+(q[2]-p[2])*t]
   const across=Math.hypot(a[0]-b[0],a[2]-b[2])
   const e=mid(a,b),f=mid(c,d)
   const gable=seed%3===1,cut=gable?0:.21
   const m=mid(e,f,cut),n=mid(f,e,cut)
   m[1]=n[1]=h+Math.min(3.15,across*(.18+seed%7*.023))
   const end=gable?plaster[seed%8]:color
   tri(props,a,b,m,end,.81)
   props.quad(b,c,n,m,color,.95)
   tri(props,c,d,n,end,.97)
   props.quad(d,a,m,n,color,1.22)
   if(p.near<52){
     const dx=m[0]-n[0],dz=m[2]-n[2],w=.094/Math.max(.1,Math.hypot(dx,dz))
     const edge=(a,k)=>[a[0]+k*dz*w,a[1]+.052,a[2]-k*dx*w]
     props.quad(edge(m,1),edge(n,1),edge(n,-1),edge(m,-1),color,1.43)
   }
 }else{
   p.faces??=ShapeUtils.triangulateShape(v,[])
   for(const [i,j,k] of p.faces)tri(props,xyz(i,h),xyz(j,h),xyz(k,h),'#868076',1.08)
   if(h<12&&seed%2&&v.length===4&&p.near<32&&Math.min(p.reach,p.depth)>3){
     tank(props,h,seed)
   }else if(h>9&&v.length===4&&Math.min(p.reach,p.depth)>3){
     props.box(0,h+.63,0,3.67,1.26,2.91,'#b5b5a9')
     props.box(0,h+1.34,0,3.88,.18,3.14,'#d6cfc0')
     props.box(0,h+1.56,0,1.67,.28,1.79,'#56595a')
   }
 }
}
function draw(road,p,props,facades,housing,frontage,shops){
 const {v,h,d,x,side,seed}=p
 const centre=road.at(d,x)
 for(const batch of [props,facades,housing])batch.set(centre.x,centre.z,-centre.a-Math.PI/2)
 const xyz=(i,y)=>[v[i].x,y,v[i].y]
 const color=plaster[seed%8]
 const style=frontage&&streetCharacter(road.raw[0][0]+centre.x,road.raw[0][1]+centre.z)
 if(frontage&&shops)shops.set(centre.x,centre.z,-centre.a-Math.PI/2)
 cap(props,p,xyz)
 for(let i=0;i<v.length;i++){
   const j=(i+1)%v.length,a=v[i],b=v[j],w=a.distanceTo(b)
   if(w<.11)continue
   const tx=(b.x-a.x)/w,tz=(b.y-a.y)/w
   const face=side*tz<-.48
   const shop=face&&frontage&&w>3
   const light=.78+.18*tx-.13*tz
   const point=(s,y,r=0)=>[a.x+tx*s+tz*r,y,a.y+tz*s-tx*r]
   // Foundation, shaded deck band and cap overhang follow each edge.
   props.quad(xyz(i,.14),xyz(j,.14),xyz(j,-1.6),xyz(i,-1.6),'#756f66',light)
   if(frontage){
     props.quad(point(0,h+.08,.24),point(w,h+.08,.24),point(w,h-.18,.24),point(0,h-.18,.24),'#655143',light)
     props.quad(point(0,h,.24),point(w,h,.24),xyz(j,h),xyz(i,h),'#8e8172',light)
   }
   if(shop){
     shopfront({props,facades,housing,shops},point,p,w,light,style,color)
   }else{
     returnWall(props,facades,point,p,w,light,style,color,housing)
   }
 }
}

// Test each actual branch segment as well as its mouth. A diagonal service
// road can run behind the first row of shops for several buildings.
function crossesBranch(road,d,x,r){
 for(const path of branches[road.key]||[]){
   const [at,s,width]=path
   if(s!==Math.sign(x)||Math.abs(at-d)>96)continue
   const a=road.at(at,7.36*s),b=road.at(d,x)
   const u=(b.x-a.x)*Math.cos(a.a)+(b.z-a.z)*Math.sin(a.a)
   const v=(b.z-a.z)*Math.cos(a.a)-(b.x-a.x)*Math.sin(a.a)
   let l=0,m=0
   for(let i=3;i<path.length;i+=2){
     const dx=path[i]-l,dz=path[i+1]-m
     const t=Math.max(0,Math.min(1,((u-l)*dx+(v-m)*dz)/(dx*dx+dz*dz||1)))
     if((u-l-t*dx)**2+(v-m-t*dz)**2<(r+width*.5)**2)return true
     l=path[i];m=path[i+1]
   }
 }
 return false
}

// Sparse building detection leaves gaps on local streets.
// Compact, unnamed infill uses the same elevations as neighbouring plots.
// Work on the route grid so loading a different tile never changes a lot.
export function streetLots(road,key,local,detail){
 if(!hasFootprints(road)||key<0)return []
 const lots=[],reserved=[]
 const end=Math.min(key*120+120,road.length-8)
 for(let k=key-1;k<=key+1;k++)reserved.push(...plots(road,k))
 for(let d=key*120+6;d<end;d+=12){
   if(tollApproach(road.key,d-6))continue
   if(Math.abs(road.curve(d-10,20))>.006||local.junctions.some(j=>Math.abs(j-d)<13))continue
   for(const side of [-1,1]){
     if(detail.entry(d,side,7))continue
     const lane=side>0?banks(road,d)?.lane:0
     // The canal, long views of landmark forecourts and the park remain open.
     if(lane||side===1&&road.key==='galaxy-park'&&d<80||
       side===-1&&road.key==='13889,5245-15802,9280'&&d<180)continue
     const edge=side>0?Math.max(10,roadReserve(road,d)):10
     const p=road.at(d,side*edge)
     const seed=Math.imul(Math.round(p.x*103+p.z*73),0x9e3779b1)>>>0
     const depth=31+(seed>>>12)%10
     const front=edge+2.3+(seed>>>19)%11*.21,x=side*(front+depth*.1)
     // The inner verge of a bend is shorter than the centreline. Trim
     // the back of each lot to its half block, including at tile joins.
     const back=x+side*depth*.1
     const base=road.at(d,back)
     const room=offset=>{
       const far=road.at(d+offset,back)
       return Math.floor((Math.hypot(base.x-far.x,base.z-far.z)-.53)*10)
     }
     const width=Math.min(39+seed%15,room(-6),room(6))
     if(width<30)continue
     const r=Math.hypot(width,depth)*.1
     if(!local.clear(d,side,front-2,front+depth*.2,6)||
       reserved.some(p=>Math.abs(p.d-d)<p.reach+6&&Math.abs(p.x-x)<p.depth+r)||
       [-8,0,8].some(m=>local.shopAt(Math.round(d/8)*8+m,side))||
       detail.vacant&&!detail.vacant(d,x,r)||crossesBranch(road,d,x,r))continue
     const levels=1+(seed>>>9)%3
     const h=levels*34+3+(seed>>>7)%7
     lots.push(plot(road,[d*10,Math.round(x*10),h,-depth,width,depth,width,depth,-width,-depth,-width]))
   }
 }
 return lots
}
export function footprintLayer(road,key,local,props,facades,housing,shops,detail){
 const occupied=[]
 for(let chunk=key-1;chunk<=key+1;chunk++){
   for(const p of plots(road,chunk)){
     const {d,x,reach,side,near}=p
     const lane=x>0?(banks(road,d)?.lane||0):0
     const toll=tollApproach(road.key,d)
     // The motorway's opposing lanes and the planted strip on the outer
     // shoulder take priority over footprints in the wider race frame.
     if(toll&&near<(side<0&&(d<1330||d>=1760&&d<2250)?45:19))continue
     const front=!toll&&near-lane<32
     if(!local.clear(d,side,near,Math.abs(x)+p.depth,reach))continue
     // Preserve specifically mapped merchants on the existing signed kit.
     if(front){
       let mapped=false
       for(let s=Math.floor((d-reach)/8)*8;s<=d+reach+5;s+=8){
         if(local.shopAt(s,side)){mapped=true;break}
       }
       if(mapped)continue
     }
     if(near-lane<30)occupied.push(p)
     if(chunk===key)draw(road,p,props,facades,housing,front,shops)
   }
 }
 if(detail)for(const p of streetLots(road,key,local,detail)){
   draw(road,p,props,facades,housing,true,shops)
   occupied.push(p)
 }
 return {occupied(d,s){return occupied.some(p=>s===p.side&&Math.abs(p.d-d)<p.reach+4.5)}}
}
