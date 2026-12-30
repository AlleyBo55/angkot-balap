import test from 'node:test'
import assert from 'node:assert/strict'
import {course,presetCourses,verify} from '../server/verify.js'
import {gridEntry,scoreKey} from '../server/verification.js'
import {raceRoutes} from '../src/routes.js'
import {forecast,raceWeather,midnightMode} from '../src/forecast.js'
import {newRace,newDuel,tick,tickDuel,track} from '../src/sim.js'
import {record} from '../src/replay.js'
import {recordGrid} from '../src/gridReplay.js'
import {raceFrame,applyFrame} from '../src/raceFrame.js'
import {STEP} from '../src/motion.js'

const route=course('japek-express')

test('Japek Express is a continuous point-to-point race registered on client and server',()=>{
 const info=raceRoutes.find(([name])=>name===route.name)
 assert.equal(route.name,'Japek Express')
 assert.deepEqual([info[1],info[2]],[route.points[0],route.points.at(-1)])
 assert.deepEqual([route.start,route.end],['Jatibening','Bekasi Timur'])
 assert.equal(Math.round(route.length),7744)
 assert.equal(presetCourses.filter(r=>r.key===route.key).length,1)
 const road=track(route)
 let left=false,right=false
 for(let d=0;d<road.length;d+=4){
   const a=road.at(d),b=road.at(d+4),bend=road.curve(d)
   assert.ok(b.x>a.x&&Math.hypot(b.x-a.x,b.z-a.z)<4.1)
   assert.ok(Math.abs(bend)<.005)
   if(bend<-.001)left=true
   if(bend>.001)right=true
 }
 assert.ok(left&&right)
})

test('Midnight defaults on and respects saved switches and explicit links',()=>{
 const fresh=new URLSearchParams()
 assert.equal(midnightMode(fresh,null),true)
 assert.equal(midnightMode(fresh,'on'),true)
 assert.equal(midnightMode(fresh,'off'),false)
 assert.equal(midnightMode(new URLSearchParams('midnight=0'),'on'),false)
 assert.equal(midnightMode(new URLSearchParams('midnight=1'),'off'),true)
})

test('Midnight separates both solo and multiplayer records on each course',()=>{
 assert.equal(raceWeather(true,'clear'),'midnight')
 assert.notEqual(raceWeather(false,'midnight'),'midnight')
 for(let i=0;i<100;i++)assert.notEqual(forecast('random',undefined,i/100),'midnight')
 const keys=new Set()
 for(const {key} of presetCourses){
   assert.equal(scoreKey(key,'solo'),key)
   assert.equal(scoreKey(key,'multiplayer'),'mp:'+key)
   for(const mode of ['solo','multiplayer']){
     keys.add(scoreKey(key,mode,false))
     keys.add(scoreKey(key,mode,true))
   }
 }
 assert.equal(keys.size,4*presetCourses.length)
 const entry={route:route.key,name:'Jati',slot:0,cars:[0,4],car:0}
 assert.equal(gridEntry(entry,presetCourses).midnight,false)
 assert.equal(gridEntry({...entry,midnight:true},presetCourses).midnight,true)
})

test('the server verifies a full six-racer Midnight solo run with combat on Japek Express',()=>{
 const car=12,race=newRace(route,car,true),run=[]
 assert.equal(race.racers.length,6)
 assert.ok(race.crates.length&&race.traffic.length&&race.drums.length)
 let fired=false,usedSkill=false
 for(let i=0;!race.over&&i<360*120;i++){
   const input={gas:i>=335,ability:i===480,fire:i===550,nitro:i%1450<290}
   record(run,input)
   tick(race,input,STEP)
   if(race.rocket)fired=true
   if(race.ability)usedSkill=true
 }
 assert.ok(race.over&&fired&&usedSkill)
 const data={name:'Arus',route:route.key,car,run,midnight:true}
 const result=verify(data)
 assert.equal(result.ms,Math.floor(1000*race.t))
 assert.equal(result.place,race.place)
})

test('the second driver’s time verifies from both Midnight input streams',()=>{
 const cars=[0,4],slot=1,duel=newDuel(route,cars,true),game=duel[slot],run=[]
 for(let i=0;!game.over&&i<360*60;i++){
   const p=game.racers[0]
   const slower=game.traffic.find(q=>q.d>p.d&&q.d-p.d<46&&q.v<p.v&&Math.abs(q.x-p.x)<2.4)
   const turn=slower?(slower.x>0?-1:1):Math.abs(p.x)>4?-Math.sign(p.x):0
   const inputs=[{gas:true,fire:i===270},{gas:i>=168,nitro:i%900<190,ability:i===405,left:turn<0,right:turn>0}]
   recordGrid(run,inputs,2)
   tickDuel(duel,inputs,STEP)
   tickDuel(duel,inputs,STEP)
 }
 assert.ok(game.over)
 const result=verify({name:'Jati',route:route.key,car:cars[slot],cars,slot,run,mode:'multiplayer',midnight:true})
 assert.equal(result.ms,Math.floor(1000*game.t))
 assert.equal(result.place,game.place)
})

test('a host snapshot restores turbo, shift and weight transfer for a joining display',()=>{
 const cars=[0,4],duel=newDuel(route,cars,true),server=duel[1],client=newDuel(route,cars,true)[1]
 for(const view of duel)view.t=1
 let d=0
 while(d<route.length&&Math.abs(server.track.curve(d))<.0015)d+=4
 assert.ok(d<route.length)
 const [local,other]=server.racers
 Object.assign(local,{v:38,d,gear:4,turbo:.9})
 Object.assign(other,{v:31.6,d:d+40,gear:3,turbo:.75})
 const bend=server.track.curve(d)
 const inputs=[{gas:true},{brake:true,right:bend>0,left:bend<0}]
 for(let i=0;i<8;i++)tickDuel(duel,inputs,STEP)
 assert.ok(local.rotationLoad>.1&&local.turbo>.1&&other.shift>0)
 applyFrame(client,JSON.parse(JSON.stringify(raceFrame(server))))
 assert.equal(client.midnight,true)
 assert.equal(client.t,server.t)
 for(const [i,q] of client.racers.entries()){
   const original=server.racers[i]
   assert.equal(q.gear,original.gear)
   for(const field of ['turbo','shift','rotationLoad'])assert.ok(Math.abs(q[field]-original[field])<=.000501)
 }
})
