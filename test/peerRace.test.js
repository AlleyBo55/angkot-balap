import test from 'node:test'
import assert from 'node:assert/strict'
import {setImmediate as flush} from 'node:timers/promises'
import {course} from '../server/verify.js'
import {motion} from '../src/motion.js'
import {peerRace} from '../src/peerRace.js'
import {newDuel} from '../src/sim.js'

// Each guest gets a separate ordered connection to the host. Queue messages
// and close events, so a handler can never run inside the other side's send.
function channelPair(host,guest){
 const pair=[0,1].map(i=>({
   readyState:'open',bufferedAmount:0,close,
   send(data){
     assert.equal(this.readyState,'open')
     queueMicrotask(()=>pair[1-i].onmessage({data}))
   }
 }))
 function close(){
   if(pair[0].readyState==='closed')return
   for(const end of pair){
     end.readyState='closed'
     queueMicrotask(()=>end.onclose())
   }
 }
 host.signal.addEventListener('abort',close)
 guest.signal.addEventListener('abort',close)
 host.attach(pair[0])
 guest.attach(pair[1])
}

const settings={course:'bekasi-kota',weather:'rain'}
async function lobby(t,count){
 t.mock.timers.enable({apis:['Date','setInterval','setTimeout']})
 t.mock.method(performance,'now',()=>Date.now())
 async function advance(ms){
   await flush()
   t.mock.timers.tick(ms)
   await flush()
 }
 let host,code,locks=0
 async function connect(invite,waiting,signal,attach){
   await Promise.resolve()
   if(!invite){
     host={signal,attach}
     waiting('ABC123')
     return {lock:()=>locks++}
   }
   if(invite!==code||locks)throw Error('Room closed')
   // Deliberately allow a seventh connection through signaling to test
   // the host's own capacity check when requests overlap.
   channelPair(host,{signal,attach})
   return {lock(){assert.fail('guest tried to lock the lobby')}}
 }
 const drivers=[]
 function join(){
   const name='Driver '+(drivers.length+1),car=drivers.length%3
   const driver={name,car,errors:[],grids:[]}
   const options=code?{code,car,name}:{...settings,car,name}
   driver.link=peerRace(options,{
     waiting:value=>{code=value},roster:data=>{driver.roster=data},
     grid:data=>driver.grids.push(data),error:message=>driver.errors.push(message)
   },connect)
   drivers.push(driver)
   t.after(()=>driver.link.close())
   return driver
 }
 join()
 await flush()
 assert.equal(code,'ABC123')
 while(drivers.length<count)join()
 await flush()
 return {drivers,join,advance,locks:()=>locks}
}

function checkGrid(drivers,started=false){
 const cars=drivers.map(d=>d.car),names=drivers.map(d=>d.name)
 for(const [slot,d] of drivers.entries()){
   assert.deepEqual(d.errors,[])
   assert.equal(d.grids.length,started?1:0)
   const info=started?d.grids[0]:d.roster
   assert.deepEqual(info,{...settings,cars,names,slot})
 }
}

test('an empty or invalid name never creates or joins a direct room',async()=>{
 for(const name of ['','   ','<b>Ghost</b>',undefined]){
   for(const code of [undefined,'ABC123']){
     const errors=[]
     peerRace({code,car:3,name,...settings},{error:message=>errors.push(message)},
       ()=>assert.fail('invalid name was sent to the room'))
     await flush()
     assert.match(errors[0],/name/i)
   }
 }
})

test('host starts explicitly, departed drivers free their seats, and a seventh cannot enter',async t=>{
 const {drivers,join,locks}=await lobby(t,1)
 const host=drivers[0]
 host.link.start()
 assert.equal(locks(),0)
 for(let i=1;i<6;i++)join()
 await flush()
 checkGrid(drivers)
 for(const d of drivers.slice(1))d.link.start()
 const extra=join()
 await flush()
 assert.equal(extra.errors.length,1)
 const active=drivers.slice(0,6)
 active.splice(2,1)[0].link.close()
 await flush()
 checkGrid(active)
 active.push(join())
 await flush()
 checkGrid(active)
 host.link.start()
 host.link.start()
 await flush()
 assert.equal(locks(),1)
 checkGrid(active,true)
 const late=join()
 await flush()
 assert.deepEqual(late.errors,['Room closed'])
 checkGrid(active,true)
})

async function race(t,count){
 const {drivers,advance}=await lobby(t,count)
 drivers[0].link.start()
 await flush()
 checkGrid(drivers,true)
 const worlds=drivers.map(({grids:[g]})=>newDuel(course(g.course),g.cars))
 const games=worlds.map((world,i)=>world[i])
 const ready=i=>drivers[i].link.ready(games[i],motion(games[i]),worlds[i])
 const order=drivers.map((_,i)=>i)
 if(count%2===0)order.reverse()
 const last=order.pop(),pending=order.map(ready)
 // Loading the final driver's assets can take longer than a packet timeout.
 await advance(20000)
 for(const [i,d] of drivers.entries()){
   assert.deepEqual(d.errors,[])
   assert.equal(games[i].t,-3)
 }
 pending.push(ready(last))
 await advance(48)
 await Promise.all(pending)
 assert.ok(games[0].t>-3&&games[0].t<0)
 for(const world of worlds)for(const game of world){
   assert.equal(game.t,games[0].t)
 }
 for(const world of worlds)for(const game of world)game.t=0
 return {drivers,worlds,games,advance}
}

for(let n=2;n<=6;n++)test('direct grid synchronizes '+n+' human and '+(6-n)+' AI cars',async t=>{
 const {drivers,worlds,games,advance}=await race(t,n)
 const before=games.map(g=>g.racers[0].d)
 drivers[n-1].link.input({gas:true})
 await advance(180)
 assert.ok(games[n-1].racers[0].d>before[n-1])
 assert.equal(games[0].racers[0].d,before[0])
 for(const d of drivers)d.link.input({gas:true})
 await advance(180)
 const poses=world=>world[0].racers.map(({seat,d,x,v})=>({seat,d,x,v}))
 for(const [i,world] of worlds.entries()){
   assert.equal(games[i].racers.length,6)
   assert.equal(games[i].racers.filter(q=>q.driver).length,6-n)
   assert.ok(games[i].racers[0].d>before[i])
   assert.equal(games[i].t,games[0].t)
   assert.ok(games[i].run.length)
   assert.deepEqual(games[i].run,games[0].run)
   assert.deepEqual(poses(world),poses(worlds[0]))
   assert.deepEqual(drivers[i].errors,[])
 }
})

test('a disconnected guest gets automatic throttle and other racers keep driving',async t=>{
 const {drivers,worlds,games,advance}=await race(t,4)
 drivers[2].link.close()
 await advance(200)
 for(const i of [0,1,3]){
   const car=worlds[i][2].racers[0]
   assert.ok(car.autoDriven&&car.v>0)
   assert.equal(games[i].t,games[0].t)
   assert.deepEqual(drivers[i].errors,[])
 }
 drivers[0].link.close()
 await flush()
 for(const i of [1,3])assert.match(drivers[i].errors[0],/host/i)
})

for(const order of [[0,1,2],[1,0,2],[1,0]])test('drivers can leave after finishing in order '+order,async t=>{
 const {drivers,worlds,games,advance}=await race(t,order.length)
 for(const world of worlds)for(const game of world){
   const car=game.racers[0]
   car.d=game.track.length-(.1+order.indexOf(game.seat)*4)
   car.v=30
 }
 for(const [i,seat] of order.entries()){
   await advance(i===0?32:170)
   const game=games[seat]
   assert.ok(game.over)
   assert.equal(game.won,i===0)
   assert.equal(game.humanPlace,i+1)
   assert.equal(game.place,i+1)
   if(i)assert.ok(game.t>games[order[i-1]].t)
   for(const other of order.slice(i+1))assert.ok(!games[other].over)
   drivers[seat].link.close()
   await flush()
 }
 for(const d of drivers)assert.deepEqual(d.errors,[])
})
