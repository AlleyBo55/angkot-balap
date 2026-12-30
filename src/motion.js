// A presentation-only copy of vehicle transforms. Physics and the leaderboard
// share fixed 120 Hz samples. The camera, rims and bodies all see the same
// sub-tick pose even on displays that don't divide 120 evenly.
export const STEP=1/120
const keys=['d','x','v','lean','steer','pitch','roll','yaw','lift','lat','slide']

export function motion(race,reduceMotion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
 const actors=race.racers.concat(race.traffic)
 const poses=actors.map(car=>Object.create(car))
 const before=new Float64Array(keys.length*actors.length)
 const render=Object.create(race)
 render.racers=poses.slice(0,race.racers.length)
 render.traffic=poses.slice(race.racers.length)

 function capture(){
   let n=0
   for(const q of actors)for(const key of keys)before[n++]=q[key]??0
 }
 let lastHit=-Infinity,holdUntil=-Infinity
 function sample(fraction){
   // Show the actual contact pose for up to two display frames. Inputs,
   // net play, the physics clock and replay recording continue at full rate.
   const hit=race.hit
   if(!reduceMotion&&!race.over&&hit&&hit.force>.52){
     if(hit.time!==lastHit){
       lastHit=hit.time
       holdUntil=lastHit+.034*Math.min(1,(hit.force-.52)/.48)
     }else if(race.t<holdUntil)return render
   }
   const blend=race.over?1:Math.min(1,Math.max(0,fraction))
   let n=0
   for(let i=0;i<poses.length;i++){
     const q=actors[i],pose=poses[i]
     // A traffic slot reused far behind the player is a different car.
     // Interpolating it across the whole track would send it through the grid.
     const alpha=Math.abs(before[n]-q.d)>6?1:blend
     for(const key of keys){
       const a=before[n++]
       pose[key]=a+alpha*((q[key]??0)-a)
     }
   }
   return render
 }
 capture()
 sample(1)
 return {capture,sample,render}
}
