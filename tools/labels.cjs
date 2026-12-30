// Keep one label per major street, aligned to the longest visible segment.
const {names}=require(process.argv[2])
const roads=new Map()
for(const [name,kind,path] of names){
 if(!['primary','secondary','tertiary','trunk','motorway'].includes(kind))continue
 for(let i=1;i<path.length;i++){
   const [x,y]=path[i-1],[u,v]=path[i],cx=Math.round((x+u)/2),cy=Math.round((y+v)/2)
   if(cx<3000||cx>19900||cy<4400||cy>12200)continue
   const length=Math.round(Math.hypot(x-u,y-v))
   if(length<60||roads.get(name)?.[4]>=length)continue
   const angle=Math.round(Math.atan((y-v)/(x-u))*100)/100
   roads.set(name,[name.replace(/^Jalan /,'Jl. '),cx,cy,angle,length])
 }
}
const labels=[...roads.values()].sort((a,b)=>b[4]-a[4])
require('fs').writeFileSync('src/streets.json',JSON.stringify(labels))
