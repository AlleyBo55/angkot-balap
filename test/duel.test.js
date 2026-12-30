import test from 'node:test'
import assert from 'node:assert/strict'
import {course} from '../server/verify.js'
import {newDuel,tickDuel} from '../src/sim.js'
import {skill} from '../src/abilities.js'

const route=course('bekasi-kota'),dt=1/120
const gas={gas:true}
function step(duel,inputs,n=1){
 for(let i=0;i<n;i++)tickDuel(duel,inputs,dt)
}
function straight(cars=[0,1]){
 const duel=newDuel(route,cars)
 const [a]=duel
 for(const r of duel)r.t=1
 a.track.curve=()=>0
 a.traffic.length=a.zones.length=a.pickups.length=0
 for(const q of a.racers.slice(cars.length))q.d+=500
 return duel
}

test('two to six players share six distinct starting positions with only open seats driven by AI',()=>{
 for(const n of [2,3,4,5,6]){
   const cars=Array(n).fill(skill.shell)
   const duel=newDuel(route,cars),grid=duel[0].racers
   assert.equal(duel.length,n)
   assert.equal(grid.length,6)
   assert.equal(grid.filter(q=>q.driver).length,6-n)
   assert.equal(new Set(duel.map(g=>g.place)).size,n)
   for(const [i,q] of grid.entries()){
     assert.ok(q.d>=0&&Math.abs(q.x)<q.bound)
     for(const other of grid.slice(i+1)){
       assert.ok(Math.abs(q.x-other.x)>q.halfWidth+other.halfWidth||
         Math.abs(q.d-other.d)>q.halfLength+other.halfLength)
     }
     if(i>=n){assert.ok(q.driver&&!cars.includes(q.car));continue}
     const view=duel[i]
     assert.equal(q.driver,undefined)
     assert.equal(q.seat,i)
     assert.equal(view.seat,i)
     assert.equal(view.humanCount,n)
     const expected=[q,...grid.filter(other=>q!==other)]
     expected.forEach((actor,j)=>assert.equal(view.racers[j],actor))
   }
   const before=grid.map(q=>q.d)
   step(duel,duel.map((_,seat)=>seat===n-1?gas:{}),480)
   for(const [i,q] of grid.entries()){
     if(i<n-1)assert.equal(q.d,before[i])
     else assert.ok(q.d>before[i])
   }
 }
 assert.throws(()=>newDuel(route,Array(7).fill(0)),RangeError)
})

test('two drivers share one grid, clock and set of traffic, with independent controls',()=>{
 const duel=newDuel(route,[8,8]),[a,b]=duel
 assert.equal(a.racers.length,6)
 assert.equal(a.racers[0],b.racers[1])
 assert.equal(b.racers[0],a.racers[1])
 assert.equal(a.racers[0].d,b.racers[0].d)
 assert.equal(a.racers[0].x,-b.racers[0].x)
 assert.equal(new Set(a.racers.map(q=>q.car)).size,5)
 assert.equal(a.racers.filter(q=>q.driver).length,4)
 assert.equal(a.traffic,b.traffic)
 assert.equal(a.zones,b.zones)
 assert.equal(a.pickups,b.pickups)
 const start=a.traffic[0].d
 step(duel,[{},gas],350)
 assert.equal(b.racers[0].d,0)
 assert.equal(a.traffic[0].d,start)
 step(duel,[{},gas],130)
 assert.equal(a.t,b.t)
 assert.equal(a.racers[0].d,0)
 assert.ok(b.racers[0].d>3)
 assert.ok(Math.abs(a.traffic[0].d-start-14)<.2)
})

test('a human collision sends both impacts, with armor applied to the correct driver',()=>{
 const duel=straight([1,skill.shell]),[a,b]=duel
 const [p,q]=a.racers
 p.x=q.x=0;p.v=39;q.v=8;q.d=p.halfLength+q.halfLength
 step(duel,[gas,{ability:true}])
 assert.equal(a.hit.type,'RIVAL')
 assert.equal(b.hit.type,'RIVAL')
 assert.equal(a.hit.time,b.hit.time)
 assert.ok(p.damage>0&&p.v<39&&q.v>8)
 assert.equal(q.damage,0)
})

test('contact flags and armor stay local to the two involved seats on a full grid',()=>{
 const duel=straight(Array(6).fill(skill.shell)),a=duel[1],b=duel[5]
 const p=a.racers[0],q=b.racers[0]
 p.x=q.x=0;p.v=39;q.v=8;p.d=100;q.d=p.d+p.halfLength+q.halfLength
 step(duel,duel.map(r=>r===b?{ability:true}:gas))
 assert.ok(p.damage>0&&q.damage===0)
 assert.equal(a.hit.type,'RIVAL')
 assert.equal(b.hit.type,'RIVAL')
 assert.ok(a.rivalFlags[a.racers.indexOf(q)].passed)
 assert.ok(b.rivalFlags[b.racers.indexOf(p)].passed)
 assert.equal(duel.filter(r=>r.hit).length,2)
})

test('both humans can earn a near miss, but only one can take a shared pickup',()=>{
 const duel=straight(),[a,b]=duel
 const civilian=newDuel(route,[0,1])[0].traffic[0]
 civilian.d=6
 a.traffic.push(civilian)
 for(const r of duel){r.racers[0].v=39;r.charge=0}
 a.pickups.push({d:3,x:-2.3,taken:false})
 step(duel,[gas,gas],76)
 assert.ok(a.pickups[0].taken&&b.charge>a.charge+30)
 assert.equal(a.burstCharge,50)
 assert.equal(b.burstCharge,50)
})

test('rockets from either driver give the other a chance to block and never auto-retaliate',()=>{
 for(const attacker of [0,1])for(const block of [false,true]){
   const duel=straight(),a=duel[attacker],b=duel[1-attacker]
   const [p,q]=a.racers
   p.v=q.v=28;q.d=36
   const inputs=[gas,gas]
   inputs[attacker]={...gas,fire:true}
   step(duel,inputs)
   assert.equal(b.incoming.source,1)
   step(duel,[gas,gas],90)
   assert.equal(a.rocket.d,b.counterShot.d)
   inputs[1-attacker]={...gas,pulse:block}
   step(duel,inputs,130)
   assert.equal(b.counterBlast.blocked,block)
   assert.equal(a.directHits,block?0:1)
   assert.equal(b.evaded,block?1:0)
   assert.equal(q.damage>0,!block)
   assert.ok(!b.incoming&&!a.rocket&&!a.retaliation)
 }
})

test('simultaneous nonadjacent shots mirror into the right cameras, even with identical vans',()=>{
 const duel=straight(Array(6).fill(0)),distances=[600,336,100,900,300,136]
 for(const {seat,racers:[p]} of duel){p.v=28;p.x=0;p.d=distances[seat]}
 const shots=[[duel[2],duel[5]],[duel[4],duel[1]]]
 step(duel,duel.map(r=>({...gas,fire:shots.some(([a])=>a===r)})))
 step(duel,duel.map(()=>gas),90)
 for(const [attacker,defender] of shots){
   assert.equal(defender.racers[defender.incoming.source],attacker.racers[0])
   assert.equal(attacker.racers[attacker.rocket.target],defender.racers[0])
   assert.equal(attacker.rocket.d,defender.counterShot.d)
 }
 step(duel,duel.map(r=>({...gas,pulse:r.seat===1})),130)
 assert.equal(duel[1].evaded,1)
 assert.equal(duel[1].racers[0].damage,0)
 assert.ok(duel[5].racers[0].damage>0)
 assert.deepEqual(duel.map(r=>r.directHits),[0,0,1,0,0,0])
 assert.ok(duel.every(r=>!r.incoming&&!r.rocket&&!r.retaliation))
})

test('the second driver can finish first and keep their result while the other continues',()=>{
 const duel=straight(),[a,b]=duel
 const [p,q]=a.racers
 p.v=q.v=30;p.d=route.length-10;q.d=route.length-.1
 step(duel,[gas,gas])
 assert.ok(b.over&&!a.over)
 const time=b.t,position=q.d
 step(duel,[gas,{pulse:true}],100)
 assert.equal(b.t,time)
 assert.equal(q.d,position)
 assert.equal(b.place,1)
 assert.ok(a.over&&a.t>time&&a.place===2)
})

test('same-tick finishes have unique places, including a dead heat',()=>{
 for(const lead of [-.05,0,.05]){
   const duel=straight([0,0]),[a,b]=duel
   const [p,q]=a.racers
   p.v=q.v=30;p.d=route.length-.1;q.d=p.d+lead
   step(duel,[gas,gas])
   assert.ok(a.over&&b.over&&a.t===b.t)
   assert.deepEqual([a.place,b.place],lead>0?[2,1]:[1,2])
 }
})

test('a six-way dead heat gives every driver a unique order and a single winner',()=>{
 const duel=straight(Array(6).fill(0))
 for(const {seat,racers:[p]} of duel){p.v=30;p.d=route.length-.1;p.x=(seat-2.5)*2}
 step(duel,duel.map(()=>gas))
 assert.ok(duel.every(r=>r.over&&r.t===duel[0].t))
 assert.deepEqual(duel.map(r=>r.place),[1,2,3,4,5,6])
 assert.deepEqual(duel.map(r=>r.won),[true,false,false,false,false,false])
})

test('every party size can finish with a unique human winner and complete rankings',()=>{
 for(const n of [2,3,4,5,6]){
   const duel=newDuel(route,[3,8,0,5,3,6].slice(0,n))
   for(let i=0;i<120*300&&duel.some(r=>!r.over);i++){
     step(duel,duel.map(({seat})=>({gas:true,fire:i%1500===500+seat*45,ability:i===960,
       pulse:i%1100===860-seat*50,nitro:i%1700<600})))
   }
   const results=duel.toSorted((a,b)=>a.place-b.place)
   assert.equal(new Set(results.map(r=>r.place)).size,n)
   for(const [i,r] of results.entries()){
     assert.ok(r.over&&r.t===r.racers[0].finish&&r.t>0)
     assert.equal(r.humanPlace,i+1)
     assert.equal(r.won,i===0)
     if(i)assert.ok(r.t>=results[i-1].t)
   }
 }
})

test('replaying two input streams reproduces a full race with traffic, attacks and AI',()=>{
 function run(){
   const duel=newDuel(route,[3,8])
   for(let i=0;i<120*300&&duel.some(r=>!r.over);i++){
     const a={gas:true,nitro:i%1600<300,fire:i%800===17,ability:i%390===0}
     const b={gas:i>1300,pulse:i%900===401,fire:i%790===40}
     step(duel,[a,b])
   }
   assert.ok(duel.every(r=>r.over&&r.t===r.racers[0].finish))
   assert.notEqual(duel[0].place,duel[1].place)
   return duel.map(({t,place,racers,traffic,directHits})=>({t,place,racers,traffic,directHits}))
 }
 assert.deepEqual(run(),run())
})
