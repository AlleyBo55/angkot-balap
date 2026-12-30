import test from 'node:test'
import assert from 'node:assert/strict'
import {course} from '../server/verify.js'
import {newRace,tick} from '../src/sim.js'
import {chassis,suspension} from '../src/contact.js'
import {traction} from '../src/vehicleDynamics.js'
import {deckHeight,ramp,deckEnd} from '../src/flyoverProfile.js'

const dt=1/120,flat=course('kalimalang'),hill=course('bekasi-kota')
const close=(x,y,err=1e-8)=>assert.ok(Math.abs(x-y)<err,`${x} differs from ${y}`)

test('the same wheel force accelerates a laden vehicle less and shifts load between axles',()=>{
 const empty=newRace(flat,4).racers[0]
 const laden=chassis({...empty,mass:empty.mass+.4})
 for(const q of [empty,laden]){
   q.v=15
   traction(q,flat,dt,5)
   assert.ok(q.frontLoad<q.frontStatic&&q.tyreSlip>0)
 }
 assert.ok(laden.v<empty.v)
 close((laden.v-15)*laden.mass,(empty.v-15)*empty.mass)
 assert.ok(laden.invI<empty.invI)
 traction(laden,flat,dt,-14.8)
 assert.ok(laden.frontLoad>laden.frontStatic&&laden.tyreSlip<0)
})

test('hard cornering reserves tyre force and a stationary braked wheel stays still',()=>{
 const p=newRace(flat,1).racers[0]
 const straight={...p,v:25},corner={...p,v:25,sideAccel:22}
 traction(straight,flat,dt,-14.8)
 traction(corner,flat,dt,-14.8)
 assert.ok(corner.v>straight.v&&corner.tyreSlip<straight.tyreSlip)
 traction(p,flat,dt,-14.8)
 assert.ok(p.tyreSlip===0&&p.v===0)
})

test('rolling uphill trades kinetic for potential energy, then regains it downhill',()=>{
 const race=newRace(hill,4)
 for(const source of [race.racers[0],race.racers[1],race.traffic[0]]){
   const q={...source,v:35,d:ramp}
   let compressed=false,unloaded=false
   for(let step=0;step<4000&&q.d<deckEnd;step++){
     const old=q.v
     traction(q,hill,dt,0)
     suspension(q,dt,(q.v-old)/dt)
     if(q.normalLoad>1.03&&q.lift<-.001)compressed=true
     if(q.normalLoad<.97&&q.lift>.001)unloaded=true
     q.d+=q.v*dt
     close(q.v*q.v/2+9.80665*deckHeight(q.d),35*35/2,.21)
     close(q.frontLoad,q.frontStatic)
   }
   assert.ok(compressed&&unloaded&&q.d>=deckEnd)
   close(q.v,35,.002)
 }
})

test('the shared tick applies signed gravity only to vehicles on the mapped ramp',()=>{
 for(const [road,d,sign] of [[flat,2430,0],[hill,2430,-1],[hill,2880,1]]){
   const r=newRace(road,0)
   r.t=1
   Object.assign(r.racers[0],{d,v:20})
   r.racers[1].d=d+14
   r.traffic[0].d=d+60
   tick(r,{},dt)
   for(const q of [r.racers[0],r.racers[1],r.traffic[0]])assert.equal(Math.sign(q.gradeAccel),sign)
 }
})
