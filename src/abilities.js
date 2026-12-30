// In the same order as cars. No skill selection or timer is accepted from
// the client. The verifier derives both from the car and one input bit.
export const abilities=[
 ['Ghost Lane','Pass through civilian traffic. Rivals and barriers stay solid.',17,2.4,'#55eaff'],
 ['Redline','Raise top speed by 14% and accelerate harder under throttle.',23,3.4,'#ff335b'],
 ['Roadblock','Leave a 30 m braking strip behind you. Each rival trips it once.',15,3,'#ffad42'],
 ['Iron Shell','Block incoming rockets and prevent new body damage.',17,3,'#fff2ac'],
 ['Shock Front','Force rivals up to 45 m ahead toward the edges of the road.',19,2,'#ff701f'],
 ['Turbo Start','Get a hard launch or regain speed after a crash. Strongest below 90 km/h.',16,2,'#ff63ac'],
 ['EMP','Cut power to the nearest rival within 100 m, ahead or behind.',20,2.4,'#ee62ff'],
 ['Pit Crew','Repair up to 45% damage and straighten crumpled panels as you drive.',24,3,'#a8e8ff'],
 ['Apex Grip','Increase tyre grip on turns and settle sideways slides.',14,4,'#91ff50'],
 ['Magnet','Collect nitro across all lanes for 48 units per pickup.',16,6,'#4f91ff'],
 ['Drift Jet','Hold throttle through a drift to turn handbrake drag into thrust.',15,4,'#6d6aff'],
 ['Tailwind','Gain power and 12% extra top speed while chasing a rival.',21,5,'#39ffcf'],
 ['Arus Balik','Send a wave 36 m forward and back. Slow each rival it catches and gain 12% Burst per hit.',20,2.4,'#28dbff']
].map(([name,description,cooldown,duration,color])=>({name,description,cooldown,duration,color}))

export const skill=Object.freeze({
 ghost:0,redline:1,roadblock:2,shell:3,shock:4,turbo:5,
 emp:6,repair:7,apex:8,magnet:9,drift:10,wind:11,arus:12
})

function tripStrip(r,a){
 for(let i=1;i<r.racers.length;i++){
   const q=r.racers[i]
   if(q.finish||q.d>a.d||q.d<a.d-30||a.hits.some(h=>h.i===i))continue
   q.v*=.78
   q.pitchV-=.45
   q.recover=Math.max(q.recover||0,r.t+.56)
   a.hits.push({i,d:q.d,x:q.x})
 }
}

// The expanding wave stays centred on the moving M26. Test once per
// rival, even if they weave back through the ring in the opposite direction.
function arus(r,a,p){
 const reach=36*Math.min(1,(r.t-a.time)/abilities[skill.arus].duration)
 for(let i=1;i<r.racers.length;i++){
   const q=r.racers[i]
   if(q.finish||Math.abs(q.d-p.d)>reach||a.hits.some(h=>h.i===i))continue
   q.v*=.83
   q.pitchV-=.35
   q.recover=Math.max(q.recover||0,r.t+.38)
   r.burstCharge=Math.min(100,r.burstCharge+12)
   a.hits.push({i,d:q.d,x:q.x})
 }
}

function attack(r,a){
 let target=0,nearest=100
 for(let i=1;i<r.racers.length;i++){
   const q=r.racers[i],gap=q.d-a.d
   if(q.finish)continue
   if(a.car===skill.emp){
     const distance=Math.hypot(gap,q.x-a.x)
     if(distance<=nearest){nearest=distance;target=i}
   }else if(gap>0&&gap<=45){
     const strength=(1-.5*gap/45)*Math.min(1.18,1.29/q.mass)
     const side=Math.sign(q.x)||(i%2?1:-1)
     q.v=Math.max(0,q.v-7*strength)
     q.slide+=side*8*strength
     q.rollV+=side*1.65*strength
     q.yawV+=side*1.26*strength
     q.recover=Math.max(q.recover||0,r.t+.54*strength)
     a.hits.push({i,d:q.d,x:q.x})
   }
 }
 if(target){
   const q=r.racers[target]
   q.v*=.79
   q.drive=Math.min(0,q.drive)
   q.recover=Math.max(q.recover||0,r.t+abilities[a.car].duration)
   a.hits.push({i:target,d:q.d,x:q.x})
 }
}

export function activate(r,keys,dt,notify){
 const p=r.racers[0],car=p.car,spec=abilities[car]
 const press=keys.ability&&!r.abilityDown
 r.abilityDown=!!keys.ability
 if(r.ability&&r.t+1e-9>=r.ability.time+spec.duration)r.ability=null
 if(press){
   if(r.t+1e-9<r.nextAbility)notify('SKILL RECHARGING')
   else{
     const a={time:r.t,car,d:p.d,x:p.x,hits:[]}
     if(car===skill.emp||car===skill.shock){
       attack(r,a)
       if(!a.hits.length){
         notify(car===skill.emp?'NO RIVAL IN RANGE':'NO RIVAL AHEAD')
         return
       }
     }
     r.ability=a
     r.nextAbility=r.t+spec.cooldown
     notify(spec.name.toUpperCase())
   }
 }
 if(!r.ability)return
 if(car===skill.roadblock)tripStrip(r,r.ability)
 if(car===skill.arus)arus(r,r.ability,p)
 if(car===skill.repair){
   p.damage=Math.max(0,p.damage-dt*.15)
   for(let i=0;i<4;i++)p.crush[i]=Math.max(0,p.crush[i]-dt*.22)
 }
 if(car===skill.apex)p.slide*=Math.exp(-dt*6)
 return car
}

// Extra drive only applies on throttle. Preserve the usual NOS speed
// ceiling when both are active to avoid multiplying their maximums.
export function poweredSpeed(id,r,p,keys,base){
 if(id===undefined||!keys.gas||keys.brake)return base
 if(id===skill.redline)return base*1.14
 if(id===skill.wind&&r.racers.some(q=>!q.finish&&q.d>p.d))return base*1.12
 if(id===skill.drift&&r.drift)return base*1.08
 return base
}
export function power(id,p,keys,raised,drift){
 if(!keys.gas||keys.brake)return 0
 if(id===skill.turbo)return 11*Math.max(0,1-Math.max(0,p.v-25)/14)
 if(!raised)return 0
 if(id===skill.redline)return 4.8
 if(id===skill.wind)return 3.7
 if(id===skill.drift&&drift)return 12
 return 0
}
