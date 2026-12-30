// Keep explosive drum pairs outside the normal racing lanes. A fuse travels
// between neighbours, so a chase camera can see the second drum go off.
export function fuelDepots(road,zones){
 const drums=[]
 for(let d=164;d<road.length-95;d+=269){
   if(zones.some(z=>Math.abs(z.d-d)<65))continue
   const side=drums.length%4?1:-1
   for(const at of [d,d+6])drums.push({d:at,x:side*5.95,spent:false})
 }
 return drums
}
export function ignite(r,d,x,owner,radius){
 for(const drum of r.drums){
   if(drum.spent||drum.fuse||Math.abs(drum.d-d)>radius||Math.hypot(drum.x-x,drum.d-d)>radius)continue
   drum.fuse=r.t+.075
   drum.owner=owner
 }
}
export function detonate(r,racers,hit){
 for(const drum of r.drums){
   if(drum.spent)continue
   if(!drum.fuse){
     for(const q of racers){
       if(q.finish||q.wreckUntil>r.t||Math.abs(q.d-drum.d)>q.halfLength+.42||Math.abs(q.x-drum.x)>q.halfWidth+.42)continue
       drum.fuse=r.t;drum.owner=q.gridId
       break
     }
   }
   if(drum.fuse===undefined||r.t<drum.fuse)continue
   const {d,x,owner}=drum
   drum.spent=true
   r.wrecks.push({time:r.t,d,x,kind:'wreck',target:-1})
   ignite(r,d,x,owner,7)
   for(const q of racers){
     if(q.finish||q.wreckUntil>r.t||q.nextDrum>r.t||Math.hypot(q.d-d,q.x-x)>5.8)continue
     q.nextDrum=r.t+.55
     hit(q,owner,x)
   }
 }
}
