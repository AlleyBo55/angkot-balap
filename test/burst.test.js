import test from 'node:test'
import assert from 'node:assert/strict'
import {newRace,tick,BURST_TIME} from '../src/sim.js'
import {course,verify} from '../server/verify.js'
import {record} from '../src/replay.js'

const dt=1/120
const route=course('kalimalang')
function step(r,keys,n=1){for(let i=0;i<n;i++)tick(r,keys,dt)}
function isolated(){
 const r=newRace(route,0),p=r.racers[0]
 r.zones=[];r.pickups=[];r.traffic=[]
 r.t=5;r.track.curve=()=>0
 for(const rival of r.racers.slice(1))rival.finish=1
 Object.assign(p,{d:100,v:39,x:0})
 return r
}
function trafficAt(r,gap){
 const p=r.racers[0],truck=newRace(route,0).traffic[0]
 truck.d=p.d+8
 p.x=truck.halfWidth+p.halfWidth+gap
 r.traffic=[truck]
 return truck
}

test('only a fast, fully cleared near miss earns a half burst',()=>{
 const r=isolated(),truck=trafficAt(r,.49)
 step(r,{gas:true},42)
 assert.ok(r.racers[0].d>truck.d)
 assert.equal(r.burstCharge,0)
 step(r,{gas:true},31)
 assert.equal(r.burstCharge,50)
 // Passing the same vehicle a second time cannot farm another reward.
 truck.d=r.racers[0].d+8
 step(r,{gas:true},76)
 assert.equal(r.burstCharge,50)
 const wide=isolated()
 trafficAt(wide,1.03);step(wide,{gas:true},90)
 assert.equal(wide.burstCharge,0)
 const slow=isolated()
 trafficAt(slow,.24);slow.racers[0].v=24;step(slow,{},240)
 assert.equal(slow.burstCharge,0)
 const scrape=isolated()
 trafficAt(scrape,.24);step(scrape,{gas:true},42)
 scrape.racers[0].x-=.32
 step(scrape,{gas:true},40)
 assert.equal(scrape.burstCharge,0)
})

test('a clean first overtake earns 25 once, and drift points require a real corner',()=>{
 const r=isolated(),q=r.racers[1]
 Object.assign(q,{finish:0,d:107,v:20,x:-3.8,lane:-3.8})
 step(r,{gas:true},90)
 assert.equal(r.burstCharge,25)
 q.d=r.racers[0].d+5
 step(r,{gas:true},110)
 assert.equal(r.burstCharge,25)
 const drift={gas:true,hand:true,right:true}
 step(r,drift,24)
 assert.equal(r.burstCharge,25)
 r.track.curve=()=>.008
 step(r,drift,20)
 assert.ok(r.burstCharge>25)
})

test('burst requires a new press, gives full thrust on tap and leaves the normal tank intact',()=>{
 const r=isolated(),base=isolated()
 r.charge=0;r.burstCharge=100;r.nitroHeld=true
 step(r,{nitro:true},5)
 assert.equal(r.burstCharge,100)
 assert.equal(r.burst,0)
 step(r,{})
 const tank=r.charge
 step(r,{nitro:true})
 assert.equal(r.burstCharge,0)
 assert.equal(r.burst,BURST_TIME)
 step(r,{},Math.round(BURST_TIME/dt)-1)
 step(base,{nitro:true},Math.round(BURST_TIME/dt))
 assert.ok(r.boost&&r.racers[0].v>base.racers[0].v)
 assert.equal(r.charge,tank)
 step(r,{})
 assert.equal(r.burst,0)
 assert.equal(r.boost,false)
})

test('braking and impacts cancel a burst immediately',()=>{
 const r=isolated(),p=r.racers[0]
 r.burstCharge=100
 step(r,{nitro:true})
 step(r,{brake:true})
 assert.equal(r.burst,0)
 r.burstCharge=100
 step(r,{nitro:true})
 p.x=p.bound;p.lat=9
 step(r,{right:true})
 assert.equal(p.lastHit,r.t)
 assert.equal(r.burst,0)
 assert.equal(r.boost,false)
})

test('a complete earned-burst run verifies using only the original six input bits',()=>{
 const race=newRace(route,0),p=race.racers[0],run=[]
 let fired=false
 for(let i=0;!race.over&&i<240*120;i++){
   // Use the same 48 m passing lookahead as the full-fleet driving test.
   const next=[...race.traffic,...race.racers.slice(1)].find(o=>
     o.d>p.d&&o.d-p.d<48&&Math.abs(o.x-p.x)<2.3&&o.v<=p.v)
   const turn=next?(next.x>0?-1:1):Math.abs(p.x)>3.5?-Math.sign(p.x):0
   const input={gas:true,nitro:race.burstCharge>=100?!race.nitroHeld:race.charge>14,left:turn<0,right:turn>0}
   record(run,input)
   tick(race,input,dt)
   if(race.burst>0)fired=true
 }
 assert.ok(fired,'the driver earned and fired a burst')
 assert.ok(race.over,'the driver reached the finish')
 const result=verify({route:route.key,car:0,name:'Test',run})
 assert.equal(result.ms,Math.floor(race.t*1000))
 assert.equal(result.place,race.place)
})
