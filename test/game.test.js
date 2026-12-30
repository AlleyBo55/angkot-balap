import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {presets,network,coordinates} from '../src/routes.js'
import {newRace,tick,cars} from '../src/sim.js'
const map=network(fs.readFileSync(new URL('../public/roads.bin',import.meta.url)).buffer)
const routes=presets.map(map.route)
const input={gas:true}
const advance=(race,keys,n)=>{for(let i=0;i<n;i++)tick(race,keys,1/120)}
test('street data and route projection',()=>{
 assert.ok(map.size>30000)
 assert.equal(coordinates(routes[0].points[0]),'-6.249638,106.943804')
 assert.equal(Math.round(routes[0].length),5446)
 const local=map.route(['Custom route',[6100,7850],[8420,8180]])
 assert.ok(local.length>1300&&local.length<2000)
})
test('countdown, acceleration, boost, braking and lateral movement',()=>{
 const r=newRace(routes[0],0),p=r.racers[0]
 advance(r,input,350);assert.equal(p.d,0)
 advance(r,input,120);assert.ok(p.v>8)
 advance(r,{gas:true,nitro:true,left:true},60)
 assert.ok(r.boost&&r.charge<95&&p.x<0)
 advance(r,{brake:true},220);assert.equal(p.v,0)
})
test('no deadlock when rubbing barriers on a tight route',()=>{
 const r=newRace(routes[1],1)
 advance(r,{gas:true,right:true},120*360)
 assert.ok(r.over)
})
test('all angkots can finish a complete race with deterministic steering',()=>{
 for(let index=0;index<cars.length;index++){
   const race=newRace(routes[index%3],index)
   assert.equal(new Set(race.racers.map(r=>r.car)).size,6)
   for(let i=0;!race.over&&i<120*350;i++){
     const p=race.racers[0]
     const o=[...race.traffic,...race.racers.slice(1)].find(o=>o.d>p.d&&o.d-p.d<48&&Math.abs(o.x-p.x)<2.3&&o.v<=p.v)
     const direction=o?(o.x>0?-1:1):Math.abs(p.x)>4?-Math.sign(p.x):0
     tick(race,{gas:true,nitro:race.charge>12,left:direction<0,right:direction>0},1/120)
   }
   assert.ok(race.over&&race.place>=1&&race.place<=6)
   const finish=race.t
   advance(race,input,1);assert.equal(race.t,finish)
 }
})
