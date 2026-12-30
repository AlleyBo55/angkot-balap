import test from 'node:test'
import assert from 'node:assert/strict'
import pg from 'pg'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {network,presets} from '../src/routes.js'
import {readFileSync} from 'node:fs'
import {course,verify} from '../server/verify.js'
import {ddl,leaderboard} from '../server/leaderboard.js'
import {record} from '../src/replay.js'
import {newRace,tick} from '../src/sim.js'
import {contact} from '../src/contact.js'

function replay(delay=0,car=0){
 const route='kalimalang',run=[]
 const race=newRace(course(route),car)
 for(let i=0;i<48000&&!race.over;i++){
   const input={gas:i>=360+delay}
   record(run,input)
   tick(race,input,1/120)
 }
 assert.ok(race.over)
 return {name:'Race Tester',route,car,run}
}
test('impact strength, directional damage, suspension recovery and repair',()=>{
 const sim=newRace(course('kalimalang'),0)
 const [p,q]=sim.racers
 sim.t=1;p.x=0;q.x=1;p.v=44;q.v=14;q.d=p.halfLength+q.halfLength-.1
 contact(sim,p,q)
 assert.ok(p.pitchV<0&&q.pitchV>0&&p.v<44&&q.v>14)
 assert.ok(p.crush[1]>p.crush[0]&&q.crush[2]>q.crush[3]&&p.damage>.4)
 const damage=p.damage
 for(const rival of sim.racers.slice(1))rival.d+=200
 for(let i=0;i<240;i++)tick(sim,{},1/120)
 assert.ok(Math.abs(p.yaw)<.01&&p.damage===damage)
 const fresh=newRace(course('kalimalang'),0)
 assert.equal(fresh.racers[0].damage,0)
})
test('coasting side by side does not damage players',()=>{
 const r=newRace(course('kalimalang'),1)
 const [a,b]=r.racers
 a.v=b.v=35;b.d=0;a.x=0;b.x=a.halfWidth+b.halfWidth-.04;r.t=3
 contact(r,a,b)
 assert.equal(a.damage,0)
 assert.ok(b.x-a.x>=a.halfWidth+b.halfWidth)
})
test('server derives elapsed time and rejects edited, unfinished or invalid recordings',()=>{
 const payload=replay()
 const v=verify({...payload,ms:1})
 assert.ok(v.ms>100000)
 assert.equal(v.ms,verify(payload).ms)
 for(const invalid of [{name:'<b>hi'},{name:' '},{run:[1,150]},{run:[1,9999999]},{car:99},{route:'fake'},{run:[...payload.run,1,1]}]){
   assert.throws(()=>verify({...payload,...invalid}))
 }
})
test('real PostgreSQL ranks each driver once and keeps their fastest finish',{skip:!process.env.TEST_POSTGRES},async()=>{
 const client=new pg.Client(process.env.DATABASE_URL)
 await client.connect()
 // A temporary table shadows the actual leaderboard for this connection only.
 await client.query(ddl.split(';')[0].replace('CREATE TABLE IF NOT EXISTS','CREATE TEMP TABLE').replace('CONSTRAINT angkot_vehicle_check ','').replace('AND 12','AND 11'))
 const db=leaderboard(null,client)
 const server=createServer(db.handle)
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 const url='http://127.0.0.1:'+server.address().port+'/api/leaderboard?route='
 const post=async data=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 try{
   const [payload,faster]=[replay(3600),replay()].sort((a,b)=>verify(b).ms-verify(a).ms)
   assert.equal((await post({...payload,run:[]})).status,400)
   assert.equal((await (await post(payload)).json()).saved,true)
   const other=await (await post({...faster,name:'Fast Rival'})).json()
   assert.deepEqual(other.rows.map(s=>s.rank),[1,2])
   const update=await (await post({...faster,name:'RACE TESTER'})).json()
   assert.equal(update.saved,true)
   assert.deepEqual(update.rows.map(s=>s.rank),[1,1])
   const slow=await (await post(payload)).json()
   assert.equal(slow.saved,false)
   assert.equal(slow.rows.length,2)
   assert.equal((await (await fetch(url+'kalimalang')).json()).rows.length,2)
   const late=await (await post({...replay(0,12),name:'M26 driver'})).json()
   assert.equal(late.rows.find(row=>row.name==='M26 driver').car,12)
   const map=network(readFileSync('public/roads.bin').buffer)
   const custom=map.route(['Custom route',[6100,7850],[8420,8180]])
   for(const route of [map.route(presets[1]),custom]){
     const board=await (await fetch(url+encodeURIComponent(route.key))).json()
     assert.deepEqual(board.rows,[])
   }
 }finally{server.close();await db.close()}
})
