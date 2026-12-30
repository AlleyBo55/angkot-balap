import * as T from 'three'

// Changes of type or side seen from the route, rather than surveyed pole
// positions. Positive x is right in the direction of the race. The only
// spacing measurements here are game choices, in multiples of a road tile.
const observations={
 // KartaView 785146162 shows the canal wall on the right. 785146274
 // and 950261222 look under the deck with arms on the shop side.
 kalimalang:[[384,860,1,32],[860,2360,-1,32]],
 // 766637458 & 766637622: median double outreach and outer single poles.
 'bekasi-kota':[[1040,2160,2,32]],
 // Pondok Gede 951763282, Galaxy 951762378 and Cikunir 892820766.
 'pondok-gede':[[4348,5088,2,32]],
 'galaxy-park':[[320,496,2,32]],
 'cikunir-crossing':[[996,1200,1,32]],
 '13889,5245-15802,9280':[[396,1072,2,32]]
}
export function observedLights(key,d){
 const list=observations[key]
 if(list)for(const row of list)if(d>=row[0]&&d<row[1])return row
}
// Keep a short list of real fixture centres for the paving, independent of
// how many city sections are streamed. Resolve nearest first without sorting
// all the lights or allocating a fresh uniform array during a race.
export function roadLights(air){
 if(!air.night)return
 const bulbs=air.streetLights=Array.from({length:8},()=>new T.Vector4())
 const rank=new Float32Array(bulbs.length)
 return (districts,pose,reverse)=>{
   const dir=reverse?-1:1,x=pose.x+dir*16*Math.cos(pose.a),z=pose.z+dir*16*Math.sin(pose.a)
   rank.fill(88*88)
   for(const group of districts.values()){
     const lamps=group.userData.streetBulbs?.bulb
     if(!lamps)continue
     for(let i=0;i<lamps.count;i++){
       const u=lamps.getX(i),v=lamps.getZ(i),h=lamps.getW(i)
       const dist=(x-u)**2+(z-v)**2
       let j=bulbs.length-1
       if(dist>=rank[j])continue
       while(j>0&&rank[j-1]>dist){
         rank[j]=rank[j-1];bulbs[j].copy(bulbs[j-1]);j--
       }
       rank[j]=dist
       bulbs[j].set(u,lamps.getY(i),v,h)
     }
   }
   for(let j=0;j<rank.length;j++)if(rank[j]===88*88)bulbs[j].w=0
 }
}
