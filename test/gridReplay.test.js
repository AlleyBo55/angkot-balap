import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync,readdirSync} from 'node:fs'
import {createServer} from 'node:http'
import {once} from 'node:events'
import pg from 'pg'
import {verifier,gridTicks,Invalid} from '../server/verification.js'
import {course,verify} from '../server/verify.js'
import {hostedBoard} from '../server/hosted.js'
import {ddl,leaderboard} from '../server/leaderboard.js'
import {newDuel,tickDuel} from '../src/sim.js'
import {recordGrid} from '../src/gridReplay.js'

const start={mode:'multiplayer',route:'bekasi-kota',slot:5,cars:[3,8,3,1,2,12],car:12,name:'  Tari   7 '}
const gas={gas:true},dt=1/120
function race(){
 const {route,cars,slot}=start,players=newDuel(course(route),cars),game=players[slot],run=[]
 for(let i=0;i<18000&&!game.over;i++){
   const keys=players.map((_,seat)=>({...gas,fire:i===380+seat*10,ability:i===800+seat*5}))
   recordGrid(run,keys,2)
   tickDuel(players,keys,dt)
   tickDuel(players,keys,dt)
 }
 assert.ok(game.over)
 return {run,place:game.place,ms:Math.floor(game.t*1000),ticks:Math.round((game.t+3)*120)}
}
const {run,ms,place,ticks}=race()
const payload={...start,run,ms:1,place:6}

test('grid input runs combine only when every human repeats the same controls',()=>{
 const run=[]
 recordGrid(run,[gas,{}],2)
 recordGrid(run,[gas,{}],2)
 recordGrid(run,[gas,{ability:true}],2)
 recordGrid(run,[{},gas],2)
 assert.deepEqual(run,[4,1,0,2,1,256,2,0,1])
 assert.equal(gridTicks(run,2),8)
})

test('simulating all seats derives the selected finish and tolerates only the last partial frame',()=>{
 const verified={route:start.route,name:'Tari 7',car:start.car,ms,place}
 assert.deepEqual(verify(payload),verified)
 const extra=gridTicks(run,6)-ticks,tail=run.length-7
 const padded=run.slice()
 padded[tail]+=3-extra
 assert.deepEqual(verify({...payload,run:padded}),verified)
 padded[tail]++
 assert.throws(()=>verify({...payload,run:padded}),/past the finish/)
 for(const fields of [
   {name:'<player>'},{slot:6},{slot:2},{slot:null},{car:88},{route:'mp:'+start.route},
   {slot:0,cars:[12]},{cars:start.cars.concat(3)},{cars:[1,2,3,4,-1,12]},
   {run:[1,0]},{run:[2,1,1,1,1,1,1]},{run:[2,1,1,512,1,1,1]},
   {run:[72364,1,1,1,1,1,1]},{run:[0,1,1,1,1,1,1]}
 ])assert.throws(()=>verify({...payload,...fields}),Invalid)
})

function sqlite(t){
 const db=new DatabaseSync(':memory:')
 t.after(()=>db.close())
 for(const f of readdirSync('drizzle').sort())if(f.endsWith('.sql'))db.exec(readFileSync('drizzle/'+f,'utf8'))
 return {
   prepare(sql){
     const stmt=db.prepare(sql)
     return {bind:(...args)=>({
       read:!!stmt.columns().length,
       all:()=>({results:stmt.all(...args)}),
       run:()=>({meta:stmt.run(...args)})
     })}
   },
   batch:statements=>statements.map(s=>s.read?s.all():s.run())
 }
}

const read='leaderboard?route='+start.route
const multiplayer=read+'&mode=multiplayer'
test('D1 binds the ticket to the browser, nickname, car grid and race clock, then isolates the multiplayer board',async t=>{
 const checks=verifier(readFileSync('public/roads.bin').buffer),db=sqlite(t)
 const origin='https://test.invalid'
 let now=Date.now(),cookie=''
 t.mock.method(Date,'now',()=>now)
 async function request(path,data,status=200){
   const req=new Request(origin+'/api/'+path,{
     headers:{origin,cookie,'content-type':'application/json','cf-connecting-ip':'192.0.2.88'},
     ...(data?{method:'POST',body:JSON.stringify(data)}:{})
   })
   const res=await hostedBoard(req,db,checks)
   if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0]
   const body=await res.json()
   assert.equal(res.status,status,JSON.stringify(body))
   return body
 }
 const {ticket}=await request('start',start)
 assert.ok(ticket&&cookie)
 const submit={...payload,ticket}
 await request('leaderboard',submit,400)
 now+=ms+4000
 const own=cookie
 cookie='__Host-angkot='+'0'.repeat(64)
 await request('leaderboard',submit,400)
 cookie=own
 await request('leaderboard',{...submit,name:'Someone Else'},400)
 await request('leaderboard',{...submit,cars:[1,...start.cars.slice(1)]},400)
 await request('leaderboard',{...submit,mode:'solo',run:[1,ticks]},400)
 const result=await request('leaderboard',submit)
 assert.equal(result.saved,true)
 assert.deepEqual(result.rows,[{name:'Tari 7',car:12,ms,place,rank:1,mine:1}])
 await request('leaderboard',submit,400)
 assert.equal((await request(multiplayer)).rows[0].ms,ms)
 assert.deepEqual((await request(read)).rows,[])
})

test('local PostgreSQL accepts ticketed multiplayer runs on a separate nickname board',{skip:!process.env.TEST_POSTGRES},async t=>{
 const client=new pg.Client(process.env.DATABASE_URL)
 await client.connect()
 await client.query(ddl.split(';')[0].replace('CREATE TABLE IF NOT EXISTS','CREATE TEMP TABLE'))
 const db=leaderboard(null,client),server=createServer(db.handle)
 t.after(async()=>{server.close();await db.close()})
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 let now=Date.now()
 t.mock.method(Date,'now',()=>now)
 async function request(path,data,status=200){
   const res=await fetch('http://127.0.0.1:'+server.address().port+'/api/'+path,data?{
     method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)
   }:{})
   const result=await res.json()
   assert.equal(res.status,status,JSON.stringify(result))
   return result
 }
 const {ticket}=await request('start',start)
 const submit={...payload,ticket}
 await request('leaderboard',submit,400)
 now+=ms+4000
 await request('leaderboard',{...submit,name:'Other'},400)
 const result=await request('leaderboard',submit)
 assert.equal(result.saved,true)
 assert.deepEqual(result.rows,[{name:'Tari 7',car:12,ms,place,rank:1,mine:true}])
 await request('leaderboard',submit,400)
 assert.equal((await request(multiplayer)).rows[0].ms,ms)
 assert.deepEqual((await request(read)).rows,[])
})
