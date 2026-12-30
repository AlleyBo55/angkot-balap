// The server reconstructs the same lane closures and impact order from the route.
export function roadworks(road,pickups){
 const zones=[]
 for(let planned=265;planned<road.length-110;planned+=652){
   // Keep the sequence visible on approach and leave a clear path to pickups.
   let d=planned
   while(d<planned+180){
     let sharp=false
     for(let i=-76;i<51;i+=12)if(Math.abs(road.curve(d+i,12))>.010)sharp=true
     if(!sharp)break
     d+=12
   }
   if(d>=planned+180||d>road.length-82)continue
   let side=zones.length%2? -1:1
   if(pickups.some(p=>p.x*side>2&&Math.abs(p.d-d)<60))side*=-1
   const items=[]
   const part=(name,offset,x,width,weight)=>{
     items.push({name,d:d+offset,x:x*side,width,weight,side,hit:null})
   }
   part('Cone',-28,6.6,.23,.027)
   part('Cone',-22,5.9,.23,.027)
   part('Cone',-16,5.2,.23,.027)
   part('Cone',-10,4.5,.23,.027)
   part('Drum',-5,4.15,.29,.12)
   part('RoadArrow',0,5.72,.76,.31)
   for(let i=0;i<3;i++)part('Barricade',4+i*8,4.38,.8,.35)
   part('Drum',28,4.2,.29,.12)
   part('Cone',34,5.21,.23,.027)
   part('Cone',40,6.15,.23,.027)
   zones.push({d,side,items,x:3.8*side})
 }
 return zones
}
export function workAhead(r,q){
 let i=q.zoneIndex||0
 while(i<r.zones.length&&q.d>r.zones[i].d+44)i++
 q.zoneIndex=i
 const z=r.zones[i]
 return z&&z.d-q.d<104?z:null
}
// The traffic planner supplies a safe lane after checking approaching
// racers. An independent vehicle can also follow the signed taper alone.
export function divert(r,q,dt,goal){
 if(goal===undefined){
   const zone=workAhead(r,q)
   goal=zone&&zone.side*q.lane>2?zone.side*.9:q.lane
 }
 const v=q.v??18,cap=Math.min(2.1,v*.26)
 const wanted=Math.max(-cap,Math.min(cap,(goal-q.x)*1.55))
 const lat=q.lat||0
 q.lat=lat+Math.max(-4*dt,Math.min(4*dt,(wanted-lat)*dt*9))
 const heading=Math.atan2(q.lat,Math.max(v,4))
 q.headingRate=(q.headingRate||0)*Math.exp(-dt*14)+(heading-(q.lean||0))*dt*85
 q.lean=(q.lean||0)+q.headingRate*dt
 q.sideAccel=(q.lat-lat)/dt+v*v*r.track.curve(q.d)
 const lock=Math.atan2((q.wheelbase||2.4)*q.sideAccel,Math.max(v,4)**2)
 const old=q.steer||0
 q.steer=old+Math.max(-dt*3,Math.min(dt*3,(lock-old)*dt*15))
 q.x+=q.lat*dt
}
