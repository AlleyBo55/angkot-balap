import {test,before,after} from 'node:test'
import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
import {Client} from '@colyseus/sdk'
import {matchMaker} from '@colyseus/core'
import {createRaceServer} from '../server/raceRoom.js'
import {connectRace} from '../src/multiplayer.js'
import {newDuel} from '../src/sim.js'
import {course,verify} from '../server/verify.js'
import {motion} from '../src/motion.js'
import {encode,inputMask} from '../src/replay.js'

let server,endpoint
const host={name:'  Bu   Diah ',car:3,course:'bekasi-kota',weather:'rain'}
before(async()=>{
 server=createRaceServer()
 await server.listen(0,'127.0.0.1')
 endpoint='http://127.0.0.1:'+server.transport.server.address().port
})
after(()=>server.gracefullyShutdown(false))

test('a separately hosted client can check health and preflight matchmaking',async()=>{
 const origin='https://example.chatgpt.site'
 const health=await fetch(endpoint+'/__healthcheck')
 assert.equal(health.status,200)
 assert.equal(await health.text(),'OK')
 const response=await fetch(endpoint+'/matchmake/create/race',{
   method:'OPTIONS',
   headers:{origin,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'content-type'}
 })
 assert.ok(response.ok)
 assert.ok([origin,'*'].includes(response.headers.get('access-control-allow-origin')))
 assert.match(response.headers.get('access-control-allow-methods'),/POST/)
 assert.match(response.headers.get('access-control-allow-headers'),/content-type/i)
})

// Exercise HTTP matchmaking and the real WebSocket protocol on an ephemeral
// port. Move the cars through the finish only after proving inputs travel.
function seat(t,options){
 const code=Promise.withResolvers(),grid=Promise.withResolvers(),lost=Promise.withResolvers()
 const player={code:code.promise,grid:grid.promise,lost:lost.promise}
 player.link=connectRace(endpoint,{name:'Tari',...options},{
   waiting:code.resolve,roster:data=>{player.roster=data},grid:grid.resolve,error:lost.resolve
 })
 t.after(()=>player.link.close())
 return player
}
async function until(check){
 for(let i=0;i<200;i++){
   if(check())return
   await delay(10)
 }
 assert.fail('Timed out waiting for room state')
}

test('clients and the server reject missing or invalid nicknames before seating',{timeout:5000},async t=>{
 assert.match(await seat(t,{...host,name:' '}).lost,/nickname/)
 const a=seat(t,host)
 const code=await a.code
 await until(()=>a.roster?.cars.length===1)
 assert.deepEqual(a.roster.names,['Bu Diah'])
 assert.match(await seat(t,{code,car:2,name:undefined}).lost,/nickname/)
 const client=new Client(endpoint)
 await assert.rejects(client.joinById(code,{car:2}))
 await assert.rejects(client.joinById(code,{car:2,name:'A<name>'}))
 assert.equal(matchMaker.getLocalRoomById(code).drivers.length,1)
})

test('a private grid locks on start, waits for both clients and continues after first place exits',{timeout:12000},async t=>{
 const a=seat(t,host)
 const code=await a.code
 assert.match(code,/^[A-Z0-9]{6}$/)
 const b=seat(t,{code,car:8})
 await until(()=>a.roster?.cars.length===2)
 a.link.start()
 const grids=await Promise.all([a.grid,b.grid])
 const room=matchMaker.getLocalRoomById(code)
 assert.ok(room.locked)
 assert.ok((await matchMaker.getRoomById(code)).private)
 const games=grids.map((grid,slot)=>{
   assert.deepEqual(grid,{slot,cars:[3,8],names:['Bu Diah','Tari'],course:host.course,weather:'rain'})
   return newDuel(course(grid.course),grid.cars)[slot]
 })
 const third=seat(t,{code,car:4})
 assert.match(await third.lost,/already full/)
 const [one,two]=games
 const ready=a.link.ready(one,motion(one))
 await delay(100)
 assert.equal(room.duel[0].t,-3)
 await Promise.all([ready,b.link.ready(two,motion(two))])
 assert.ok(one.t<0&&two.t<0)
 // Skip the rest of the pre-race countdown.
 for(const game of room.duel)game.t=0
 b.link.input({gas:true})
 await until(()=>one.racers[1].d>.2&&two.racers[0].d>.2)
 assert.equal(one.racers[0].d,0)
 assert.equal(two.racers[1].d,0)
 assert.equal(two.place,5)
 assert.equal(one.place,6)
 const [p,q]=room.duel[0].racers
 q.d=room.route.length-.05
 await until(()=>two.over)
 assert.equal(two.place,1)
 assert.equal(two.won,true)
 assert.equal(two.humanPlace,1)
 assert.ok(two.run.length>0&&two.run.every(Number.isInteger))
 b.link.close()
 await until(()=>room.clients.length===1)
 await assert.rejects(new Client(endpoint).joinById(code,{car:0,name:'Lina'}))
 p.d=room.route.length-.1;p.v=12
 await until(()=>one.over)
 assert.equal(one.place,2)
 assert.equal(one.won,false)
 assert.equal(one.humanPlace,2)
 assert.deepEqual(one.run,room.run)
 assert.ok(!one.racers[1].autoDriven)
 assert.ok(one.t>two.t)
 assert.equal(one.racers[1].finish,two.t)
 a.link.close()
 await until(()=>!matchMaker.getLocalRoomById(code))
})

test('only the host starts, only controls are accepted and a substitute cannot win the human standings',{timeout:6000},async t=>{
 const a=seat(t,host)
 const code=await a.code
 const room=matchMaker.getLocalRoomById(code)
 await until(()=>a.roster?.cars.length===1)
 a.link.start()
 await delay(60)
 assert.ok(!room.duel)
 const b=await new Client(endpoint).joinById(code,{car:2,name:'Fira'})
 t.after(()=>b.leave())
 b.onMessage('roster',()=>{})
 b.onMessage('grid',()=>b.send('ready'))
 b.onMessage('frame',()=>{})
 b.send('seated')
 b.send('seated')
 b.send('start')
 await until(()=>a.roster?.cars.length===2)
 await delay(60)
 assert.ok(!room.duel)
 assert.equal(room.drivers.length,2)
 a.link.start()
 const grid=await a.grid
 const game=newDuel(course(grid.course),grid.cars)[0]
 await a.link.ready(game,motion(game))
 for(const data of [-1,1.5,inputMask+1,{d:99999,car:10,finish:1},'gas'])b.send('input',data)
 await delay(90)
 assert.equal(room.drivers[1].held,0)
 assert.equal(game.racers[1].d,0)
 assert.equal(game.racers[1].car,2)
 b.send('input',encode({gas:true}))
 await until(()=>room.drivers[1].held===1)
 await b.leave()
 await until(()=>game.racers[1].autoDriven)
 assert.deepEqual(room.auto,[1])
 assert.ok(!game.racers[0].autoDriven)
 for(const g of room.duel)g.t=0
 await until(()=>game.racers[1].d>.2)
 const [p,q]=room.duel[0].racers
 q.d=room.route.length-.05
 await until(()=>game.racers[1].finish)
 p.d=room.route.length-.1;p.v=12
 await until(()=>game.over)
 assert.equal(game.place,2)
 assert.equal(game.humanPlace,1)
 assert.ok(game.won)
})

test('six seats, no seventh, replacements before start and all six drivers finish',{timeout:15000},async t=>{
 const a=seat(t,host)
 const code=await a.code
 const room=matchMaker.getLocalRoomById(code)
 const players=[a]
 async function add(car,name){
   players.push(seat(t,{code,car,name}))
   await until(()=>players.every(p=>p.roster?.cars.length===players.length))
 }
 for(const [car,name] of [[8,'Sinta'],[8,'Arief'],[0,'Nuri'],[1,'Yudi'],[12,'Tommy']])await add(car,name)
 assert.deepEqual(a.roster.cars,[3,8,8,0,1,12])
 assert.ok(room.locked&&!room.duel)
 assert.match(await seat(t,{code,car:4}).lost,/already full/)
 players.splice(2,1)[0].link.close()
 await until(()=>!room.locked&&players.every(p=>p.roster.cars.length===5))
 assert.deepEqual(a.roster.cars,[3,8,0,1,12])
 await add(7,'  Mei Ling ')
 assert.ok(!room.duel)
 a.link.start()
 const grids=await Promise.all(players.map(p=>p.grid))
 const games=grids.map((grid,slot)=>{
   assert.deepEqual(grid,players[slot].roster)
   assert.deepEqual(grid,{slot,cars:[3,8,0,1,12,7],names:['Bu Diah','Sinta','Nuri','Yudi','Tommy','Mei Ling'],course:host.course,weather:host.weather})
   return newDuel(course(grid.course),grid.cars)[slot]
 })
 assert.ok(room.duel[0].racers.every(car=>car.seat!==undefined))
 const ready=i=>players[i].link.ready(games[i],motion(games[i]))
 const firstFive=games.slice(0,5).map((_,i)=>ready(i))
 await until(()=>room.drivers.filter(d=>d.ready).length===5)
 assert.equal(room.duel[0].t,-3)
 await Promise.all([...firstFive,ready(5)])
 for(const game of room.duel)game.t=0
 players[5].link.input({gas:true})
 await until(()=>games.every(g=>g.racers.find(q=>q.seat===5).v>0))
 for(const [index,slot] of [5,0,4,2,3,1].entries()){
   const car=room.duel[slot].racers[0]
   car.d=room.route.length-.05;car.v=20
   await until(()=>games[slot].over)
   assert.equal(games[slot].humanPlace,index+1)
   assert.equal(games[slot].place,index+1)
   assert.equal(games[slot].won,index===0)
   assert.ok(games[slot].run.length>0&&games[slot].run.every(Number.isInteger))
   players[slot].link.close()
 }
 await until(()=>!matchMaker.getLocalRoomById(code))
})

test('a mixed grid starts when a driver leaves during loading',{timeout:6000},async t=>{
 const a=seat(t,host)
 const code=await a.code
 const players=[a,...[0,1,2].map(car=>seat(t,{code,car}))]
 await until(()=>a.roster?.cars.length===4)
 a.link.start()
 const grids=await Promise.all(players.map(p=>p.grid))
 const room=matchMaker.getLocalRoomById(code)
 assert.equal(room.duel[0].racers.filter(q=>q.seat===undefined).length,2)
 const ready=players.slice(1).map((p,i)=>{
   const grid=grids[i+1]
   const race=newDuel(course(grid.course),grid.cars)[grid.slot]
   return p.link.ready(race,motion(race))
 })
 await until(()=>room.drivers.filter(d=>d.ready).length===3)
 a.link.close()
 await Promise.all(ready)
 assert.ok(room.started)
 assert.deepEqual(room.auto,[0])
 assert.match(await seat(t,{code,car:9}).lost,/already full/)
})

test('each of six finish packets replays to the same nickname, place and time',{timeout:25000},async t=>{
 const a=seat(t,host)
 const code=await a.code
 const players=[a,...[0,1,2,4,5].map(car=>seat(t,{code,car,name:'Driver '+car}))]
 await until(()=>a.roster?.cars.length===6)
 a.link.start()
 const grids=await Promise.all(players.map(p=>p.grid))
 const games=grids.map(g=>newDuel(course(g.course),g.cars)[g.slot])
 const room=matchMaker.getLocalRoomById(code)
 const ready=players.map((p,i)=>p.link.ready(games[i],motion(games[i])))
 await until(()=>room.started)
 // Fast-forward the complete race with the usual simulation and final
 // packets. An even tick suppresses only intermediate camera snapshots.
 for(let tick=0;tick<36000&&!room.done;tick++){
   for(const d of room.drivers){
     d.updated=room.clock.elapsedTime
     d.held=encode({gas:true,nitro:tick%900<180,fire:tick%650===d.slot,ability:tick%435===d.slot})
   }
   room.advance({tick:0,subSteps:2,subDt:1/120})
 }
 assert.ok(room.done)
 await Promise.all(ready)
 await until(()=>games.every(g=>g.over))
 for(const [i,game] of games.entries()){
   const {slot,names,cars,course:route}=grids[i]
   const name=names[slot],car=cars[slot]
   const result=verify({mode:'multiplayer',slot,cars,route,name,car,run:game.run})
   assert.deepEqual(result,{name,route,car,place:game.place,ms:Math.floor(game.t*1000)})
 }
})

test('a cancelled waiting room releases every guest and cannot be joined',{timeout:5000},async t=>{
 const a=seat(t,host)
 const code=await a.code
 const guests=[1,2].map(car=>seat(t,{code,car}))
 await until(()=>a.roster?.cars.length===3)
 a.link.close()
 for(const guest of guests)assert.match(await guest.lost,/host closed/)
 await until(()=>!matchMaker.getLocalRoomById(code))
 const b=seat(t,{code,car:0})
 assert.match(await b.lost,/Room not found/)
})
