// A still HUD for the device layout comparison. No race loop, score
// ticket, audio, sensor request, WebGL context or writes to preferences.
export function sampleHud(r,state,hud){
 const alert=state==='alert'
 const player=r.racers[0]
 Object.assign(player,{v:27.8,d:Math.min(504,r.track.length*.45),damage:.18})
 Object.assign(r,{t:21.68,place:3,charge:72,burstCharge:alert?100:62})
 r.racers.slice(1).forEach((car,i)=>{car.d=player.d+64-38*i})
 hud.inert=true
 hud.classList.add('sample')
 hud.querySelector('#rocket').classList.add('ready')
 if(alert){
   r.incoming={time:20.8,duration:2,x:player.x}
   hud.querySelector('#incoming').hidden=false
   hud.querySelector('#incoming strong').textContent='Incoming rocket'
   hud.querySelector('#incoming span').textContent='Dodge or use Klakson'
   hud.querySelector('#incoming i').style.width='56%'
 }
}
