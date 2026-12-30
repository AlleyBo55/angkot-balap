// Build a planar race graph from an OpenFreeMap extract. This simplifies local
// intersections and ignores traffic direction. It is not a navigation graph.
const {roads,water}=require(process.argv[2])
const data=[],seen=new Set(),grid=new Map(),segments=[]
const inside=([x,y])=>x>=3000&&x<=19900&&y>=4400&&y<=12200
const key=([x,y])=>x*20000+y
function add(c,line){
 if(line.length>1)data.push(c,line.length,...line.flat())
}
for(let [,p] of water)add(0,p.filter(inside))
function intersect(s,t){
 const [x,y]=s.a,[u,v]=t.a
 const dx=s.b[0]-x,dy=s.b[1]-y,du=t.b[0]-u,dv=t.b[1]-v
 const det=dx*dv-dy*du
 if(!det)return
 const a=((u-x)*dv-(v-y)*du)/det,b=((u-x)*dy-(v-y)*dx)/det
 if(a<0||a>1||b<0||b>1)return
 const cross=[Math.round(x+a*dx),Math.round(y+a*dy)]
 if(a>0&&a<1)s.points.set(key(cross),[a,cross])
 if(b>0&&b<1)t.points.set(key(cross),[b,cross])
}
for(let [c,line,bridge] of roads){
 const kind=['primary','trunk','motorway'].includes(c)?3:['secondary','tertiary'].includes(c)?2:1
 let group=[]
 for(let i=1;i<line.length;i++){
   const a=line[i-1],b=line[i]
   if(!inside(a)||!inside(b))continue
   const ix=Math.min(key(a),key(b))+'-'+Math.max(key(a),key(b))
   if(seen.has(ix)||key(a)===key(b)){group=[];continue}
   seen.add(ix)
   const s={a,b,kind,points:new Map(),group}
   if(!group.length)segments.push(group)
   group.push(s)
   if(bridge||c==='motorway')continue
   for(let x=Math.min(a[0],b[0])>>7;x<=Math.max(a[0],b[0])>>7;x++)
   for(let y=Math.min(a[1],b[1])>>7;y<=Math.max(a[1],b[1])>>7;y++){
     const cell=x*1000+y
     if(!grid.has(cell))grid.set(cell,[])
     const list=grid.get(cell)
     for(const t of list)intersect(s,t)
     list.push(s)
   }
 }
}
for(let group of segments){
 const line=[group[0].a]
 for(let s of group){
  for(const [,p] of [...s.points.values()].sort((a,b)=>a[0]-b[0]))if(key(p)!==key(s.a)&&key(p)!==key(s.b))line.push(p)
  line.push(s.b)
 }
 add(group[0].kind,line)
}
require('fs').writeFileSync('public/roads.bin',Buffer.from(new Uint16Array(data).buffer))
