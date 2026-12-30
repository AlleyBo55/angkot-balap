// Each player builds the same grid, track and roadwork layout once. Send only
// the changing render state. A frame is independent of earlier frames, so a
// slow browser can skip straight to the latest one without replaying physics.
const hud=['t','over','place','passes','directHits','evaded','notice','until',
 'charge','burstCharge','burst','boost','launch','armed','braking','drift',
 'item','draftCharge','draftTarget','draftUntil','mineWarning','takedowns','weaponHits','slings',
 'scraping','flash','shake','targets','nextPulse','nextAbility','nextRocket']
const shared=['mines','vortices','battleHits','wrecks']
const clocks=['slingUntil','attackUntil','guardUntil','wreckUntil']
const events=['crateEvent','weaponEvent','ability','pulse','incoming','rocket','blast','counterShot','counterBlast','hit','tap']
const pose=['d','x','v','lean','steer','pitch','roll','yaw','lift','lat','slide','spin','damage']

// Fixed point keeps the many small suspension and steering values compact in
// MessagePack. Keep finish and contact clocks exact for ranking and effects.
function vehicle(q){
 return [pose.map(key=>Math.round((q[key]??0)*10000)),q.braking,q.signal,
   q.lastHit,q.finish??0,q.crush.map(n=>Math.round(n*10000)),q.car===undefined?null:clocks.map(key=>Math.round(q[key]*120)),q.car===undefined?null:[q.gear,Math.round(q.shift*1000),Math.round(q.turbo*1000),Math.round(q.rotationLoad*1000)]]
}
function update(q,[values,braking,signal,lastHit,finish,crush,timers,engine]){
 for(let i=0;i<pose.length;i++)q[pose[i]]=values[i]/10000
 q.braking=braking;q.signal=signal;q.lastHit=lastHit
 if(q.car!==undefined)q.finish=finish
 if(engine){
   q.gear=engine[0];q.shift=engine[1]/1000;q.turbo=engine[2]/1000;q.rotationLoad=engine[3]/1000
 }
 if(timers)clocks.forEach((key,i)=>q[key]=timers[i]/120)
 for(let i=0;i<4;i++)q.crush[i]=crush[i]/10000
}

function effect(event,now){
 if(!event)return null
 if(event.hits)return {...event,hits:event.hits.slice()}
 if(!event.trail)return {...event}
 // Smoke samples expire well before the explosion ends. Keep the original
 // 120 Hz sample sequence so the renderer can choose its own quality level.
 const trail=[]
 for(const [t,d,x,y] of event.trail)if(now-t<.36)
   trail.push([Math.round(t*120),Math.round(d*1000),Math.round(x*1000),Math.round(y*1000)])
 return {...event,trail}
}
export function raceFrame(game){
 const frame={racers:game.racers.map(vehicle),traffic:game.traffic.map(vehicle),taken:[],works:[]}
 for(const key of hud)frame[key]=game[key]??false
 for(const key of events)frame[key]=effect(game[key],game.t)
 for(const key of shared)frame[key]=game[key].map(event=>({...event}))
 frame.spent=[]
 game.drums.forEach((p,i)=>{if(p.spent)frame.spent.push(i)})
 frame.looted=[]
 game.crates.forEach((p,i)=>{if(p.taken)frame.looted.push(i)})
 game.pickups.forEach((p,i)=>{if(p.taken)frame.taken.push(i)})
 game.zones.forEach((z,i)=>{
   const gap=z.d-game.racers[0].d
   if(gap< -150||gap>360)return
   z.items.forEach(({hit},j)=>{if(hit)frame.works.push([i,j,hit])})
 })
 return frame
}

export function applyFrame(game,frame){
 for(const key of hud)game[key]=frame[key]
 frame.racers.forEach((row,i)=>update(game.racers[i],row))
 frame.traffic.forEach((row,i)=>update(game.traffic[i],row))
 for(const key of shared)if(frame[key])game[key].splice(0,game[key].length,...frame[key])
 for(const i of frame.spent||[])game.drums[i].spent=true
 for(const i of frame.looted||[])game.crates[i].taken=true
 for(const i of frame.taken)game.pickups[i].taken=true
 for(const [i,j,hit] of frame.works)game.zones[i].items[j].hit??=hit
 // Audio, particle emitters and the worksite physics use object identity to
 // trigger once per event. A moving rocket still needs its latest pose.
 for(const key of events){
   const next=frame[key]
   if(!next){game[key]=null;continue}
   const current=game[key]&&game[key].time===next.time?game[key]:{}
   game[key]=Object.assign(current,next)
   if(next.trail)current.trail=next.trail.map(([tick,d,x,y])=>[Math.min(frame.t,tick/120),d/1000,x/1000,y/1000])
 }
 return game
}
