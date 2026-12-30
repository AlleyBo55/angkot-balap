import test from 'node:test'
import assert from 'node:assert/strict'
import {course,verify} from '../server/verify.js'
import {skillIcon} from '../src/skillDisplay.js'
import {activate,abilities,skill} from '../src/abilities.js'
import {cars,newRace,tick} from '../src/sim.js'
import {record,decode,inputMask} from '../src/replay.js'
import {contact} from '../src/contact.js'

const route=course('kalimalang'),dt=1/120
// Straight road without outside intervention for isolating each mechanic.
function setup(car,speed=20){
 const r=newRace(route,car)
 r.t=1
 r.track.curve=()=>0
 const p=r.racers[0]
 p.x=0;p.v=speed;p.d=32
 for(const q of r.racers.slice(1))q.finish=.6
 r.traffic=[];r.zones=[];r.pickups=[]
 return r
}
function rival(r,i,d,x=0){
 return Object.assign(r.racers[i],{finish:0,d:r.racers[0].d+d,v:27,x,lane:x})
}
function play(r,n,keys={}){
 for(let i=0;i<n;i++)tick(r,keys,dt)
 return r.racers[0]
}
const fire={ability:true}

test('every angkot has one timed signature independent of combat and nitro',()=>{
 assert.equal(abilities.length,cars.length)
 assert.equal(new Set(abilities.map(a=>a.name)).size,cars.length)
 for(const [i,a] of abilities.entries()){
   assert.ok(a.description&&/^#[0-9a-f]{6}$/i.test(a.color))
   assert.ok(a.duration>=1.4&&a.cooldown>a.duration)
   const r=newRace(route,i)
   play(r,362,fire)
   assert.equal(r.ability,null,'no buffered action before GO')
   play(r,1)
   play(r,1,fire)
   assert.equal(r.ability.car,i)
   assert.equal(r.ability.time,r.t)
   assert.equal(r.nextAbility,r.t+a.cooldown)
   assert.equal(r.nextPulse+r.nextRocket+r.burst,0)
   assert.equal(r.charge,100)
   const old=r.ability
   play(r,1)
   play(r,1,fire)
   assert.equal(r.ability,old)
   play(r,Math.round(a.duration/dt)-3,fire)
   assert.equal(r.ability,old)
   play(r,1,fire)
   assert.equal(r.ability,null)
 }
})

test('holding the skill cannot re-arm it, including after cooldown',()=>{
 const r=setup(skill.shell)
 play(r,2200,fire)
 assert.equal(r.ability,null)
 play(r,1)
 play(r,1,fire)
 assert.equal(r.ability.time,r.t)
})

test('ghosting avoids a collision and lets a straddling vehicle clear after expiry',()=>{
 const r=setup(skill.ghost,40),p=r.racers[0]
 const o=newRace(route,0).traffic[0]
 r.traffic=[o]
 o.x=o.lane=0;o.d=p.d+p.halfLength+o.halfLength
 play(r,1,fire)
 assert.equal(p.damage,0)
 assert.equal(o.phased,true)
 r.t+=abilities[skill.ghost].duration
 play(r,1)
 assert.equal(r.ability,null)
 assert.equal(o.phased,true)
 o.d=p.d+12
 play(r,1)
 assert.equal(o.phased,false)
 o.d=p.d+p.halfLength+o.halfLength
 play(r,1)
 assert.ok(p.damage>0)
})

test('rear strip is stationary and catches each rival once, including late arrivals',()=>{
 const r=setup(skill.roadblock)
 const q=rival(r,1,-18),other=rival(r,2,-33,4)
 play(r,1,fire)
 assert.ok(q.v<23&&other.v>26)
 play(r,40)
 assert.ok(q.v>19)
 assert.deepEqual(r.ability.hits.map(h=>h.i),[1,2])
})

test('armor blocks a countershot and keeps dents off the chassis, but contact still slows the car',()=>{
 const r=setup(skill.shell,42),p=r.racers[0]
 rival(r,1,-22)
 r.incoming={time:r.t,source:1,duration:1.8,x:p.x}
 play(r,1,fire)
 assert.ok(r.counterBlast.blocked)
 const q=rival(r,2,p.halfLength+r.racers[2].halfLength-.1)
 q.v=12
 assert.ok(contact(r,p,q))
 assert.ok(p.v<40&&q.damage>0)
 assert.equal(p.damage,0)
 assert.deepEqual(p.crush,[0,0,0,0])
})

test('shock hits only uncompleted rivals inside the forward cone, EMP targets nearest on either side',()=>{
 for(const car of [skill.shock,skill.emp]){
   const r=setup(car)
   play(r,1,fire)
   assert.equal(r.nextAbility,0)
   play(r,1)
   const ahead=rival(r,1,17,-3),behind=rival(r,2,-11,2)
   rival(r,3,101,-2)
   rival(r,4,47,3)
   play(r,1,fire)
   assert.deepEqual(r.ability.hits.map(h=>h.i),[car===skill.shock?1:2])
   if(car===skill.shock)assert.ok(ahead.slide<0&&ahead.v<27)
   else assert.ok(behind.recover>=r.t+2&&behind.v<23)
 }
})

test('Pit Crew repairs gradually without clearing impact history',()=>{
 const r=setup(skill.repair),p=r.racers[0]
 p.damage=.63;p.crush=[.9,.1,.25,0];p.lastHit=.43
 play(r,180,fire)
 assert.ok(Math.abs(p.damage-.405)<1e-8)
 play(r,181)
 assert.ok(Math.abs(p.damage-.18)<1e-8&&Math.abs(p.crush[0]-.24)<1e-8)
 assert.deepEqual(p.crush.slice(1),[0,0,0])
 assert.equal(p.lastHit,.43)
})

test('Apex Grip resists slide and turns harder at speed',()=>{
 const a=setup(skill.apex,36),b=setup(skill.apex,36)
 a.racers[0].slide=b.racers[0].slide=2
 const p=play(a,24,{...fire,right:true}),q=play(b,24,{right:true})
 assert.ok(p.slide<q.slide&&p.lean>q.lean)
})

test('Magnet attracts across the road exactly once',()=>{
 const r=setup(skill.magnet)
 r.charge=0
 r.pickups=[{x:-4,d:33,taken:false}]
 play(r,4,fire)
 assert.ok(r.pickups[0].taken&&r.charge>=48&&r.charge<49)
})

test('Redline, Turbo Start, Drift Jet and Tailwind boost only under their own conditions',()=>{
 function gain(car,speed,keys,ahead=false){
   const a=setup(car,speed),b=setup(car,speed)
   if(ahead){rival(a,1,85);rival(b,1,85)}
   const p=play(a,45,{...keys,...fire}),q=play(b,45,keys)
   return p.v-q.v
 }
 const gas={gas:true}
 assert.ok(gain(skill.redline,cars[skill.redline].top/3.6,gas)>1)
 assert.equal(gain(skill.redline,24,{...gas,brake:true}),0)
 assert.ok(gain(skill.turbo,5,gas)>3)
 assert.equal(gain(skill.turbo,42,gas),0)
 assert.ok(gain(skill.drift,24,{...gas,hand:true,left:true})>2)
 assert.equal(gain(skill.drift,24,gas),0)
 assert.ok(gain(skill.wind,24,gas,true)>1)
 assert.equal(gain(skill.wind,24,gas),0)
})

test('eight-bit input streams and full runs with the ninth bit verify independently',()=>{
 assert.equal(decode(255).ability,false)
 assert.equal(decode(256).ability,true)
 assert.equal(inputMask,511)
 // Throttle-only eight-bit stream, timed against the current opponent physics.
 const base={name:'Bayu',route:route.key,car:0}
 const throttle=verify({...base,run:[1,21729]})
 assert.equal(throttle.ms,178075)
 assert.throws(()=>verify({...base,run:[1,21728]}),/did not finish/)
 assert.throws(()=>verify({...base,run:[512,1]}),/Invalid recording/)
 const car=skill.redline,r=newRace(route,car),run=[]
 for(let i=0;i<48000&&!r.over;i++){
   const keys={gas:true,ability:i%3000===900,fire:i===900,nitro:i>=520&&i<630}
   record(run,keys)
   tick(r,keys,dt)
 }
 assert.ok(r.over&&r.nextAbility>0&&run.some((m,i)=>i%2===0&&m>255))
 const official=verify({...base,car,run})
 assert.equal(official.ms,Math.floor(r.t*1000))
 assert.equal(official.place,r.place)
})

test('M26 wave hits in both directions only once, and each power has a distinct icon',()=>{
 assert.equal(new Set(cars.map((_,i)=>skillIcon(i))).size,cars.length)
 assert.equal(cars[skill.arus].id,'M26')
 const r=setup(skill.arus)
 const a=rival(r,1,15),b=rival(r,2,-24),distant=rival(r,3,37)
 r.burstCharge=0
 const run=t=>{r.t=t;activate(r,fire,dt,()=>{})}
 run(2);run(3.01)
 assert.equal(a.v,27*.83)
 assert.equal(b.v,27)
 assert.equal(r.burstCharge,12)
 run(4);run(4.39)
 assert.equal(a.v,27*.83)
 assert.equal(b.v,27*.83)
 assert.equal(distant.v,27)
 assert.equal(r.burstCharge,24)
 assert.equal(r.nextAbility,22)
 run(4.4)
 assert.equal(r.ability,null)
})
