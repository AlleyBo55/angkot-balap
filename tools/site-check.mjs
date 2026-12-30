// Exercise the packaged Worker against a new isolated SQLite database.
// D1 binding adapter implements only prepare/bind, all and batch used here.
import {DatabaseSync} from 'node:sqlite'
import {readFileSync,existsSync,readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {newRace,tick} from '../src/sim.js'
import {course} from '../server/verify.js'
import {record} from '../src/replay.js'
import worker from '../dist/server/index.js'
import {createHash,randomBytes} from 'node:crypto'
import {tracks} from '../src/playlist.js'
const db=new DatabaseSync(':memory:')
for(const file of readdirSync('drizzle').filter(s=>s.endsWith('.sql')).sort())db.exec(readFileSync('drizzle/'+file,'utf8'))
let now=Date.now()
Date.now=()=>now
const DB={
 prepare(sql){
   const statement=db.prepare(sql)
   return {bind(...args){return {
     read:!!statement.columns().length,
     run:()=>({meta:statement.run(...args)}),
     first:()=>statement.get(...args)??null,
     all:()=>({results:statement.all(...args)})
   }}}
 },
 batch(statements){
   db.exec('BEGIN')
   const result=statements.map(s=>s.read?s.all():s.run())
   db.exec('COMMIT')
   return result
 }
}
const url='https://test.invalid/'
const home=await worker.fetch(new Request(url),{DB})
assert.equal(home.status,200)
const html=await home.text()
for(const page of [html,readFileSync('dist/client/index.html','utf8')]){
 assert.match(page,/name="race-direct" content="1"/)
 assert.match(page,/id="multiplayer"/)
}
const files=html.match(/name="race-files" content="([^"]+)"/)?.[1].split(' ')
assert.ok(files?.some(f=>f.includes('/assets/scene-'))&&files.some(f=>f.includes('/assets/three-')))
const weights=html.match(/name="race-weights" content="([^"]+)"/)?.[1].split(' ').map(Number)
assert.ok(weights?.length===files.length&&weights.every(w=>w>0))
for(const file of files)assert.ok(existsSync('dist/client'+file),'missing loading milestone '+file)
for(const match of html.matchAll(/(?:src|href)="(\/[^"]+)"/g)){
 assert.ok(existsSync('dist/client'+match[1]),'missing client asset '+match[1])
}
// The comparison page and sample state ship separately from the main game.
for(const path of ['devices.html','devices.js'])assert.ok(existsSync('dist/client/'+path))
assert.match(readFileSync('dist/client/devices.html','utf8'),/src="\/devices\.js"/)
assert.ok(readdirSync('dist/client/assets').some(name=>name.startsWith('sampleHud-')))
// Test the owner-only station on the isolated DB. No production writes.
const password=randomBytes(32).toString('hex')
const RADIO_KEY_HASH=createHash('sha256').update(password).digest('hex')
const order=[3,1],youtube='PLtest_list_000000'
const station=async(body,key,origin=url.slice(0,-1))=>{
 const data=JSON.stringify(body)
 const headers={'content-type':'application/json','content-length':String(data.length),origin}
 if(key)headers.authorization='Bearer '+key
 return worker.fetch(new Request(url+'api/radio',{method:'PUT',headers,body:data}),{DB,RADIO_KEY_HASH})
}
assert.ok(html.includes('name="race-radio" content="'+tracks.map((_,i)=>i+1).join(',')+'|"'))
assert.equal((await station({order,youtube})).status,403)
assert.equal((await station({order,youtube},'a'.repeat(64))).status,403)
assert.equal((await station({order,youtube},password,'https://other.invalid')).status,403)
assert.equal((await station({order:[0,1],youtube},password)).status,400)
assert.equal((await station({order:[2,2],youtube},password)).status,400)
assert.equal((await station({order,youtube:'<img>'},password)).status,400)
assert.equal((await station({order,youtube},password)).status,200)
const changed=await (await worker.fetch(new Request(url),{DB,RADIO_KEY_HASH})).text()
assert.ok(changed.includes('name="race-radio" content="3,1|'+youtube+'"'))
assert.ok(!changed.includes(password)&&!changed.includes(RADIO_KEY_HASH))
assert.deepEqual(await (await worker.fetch(new Request(url+'api/radio'),{DB})).json(),{order,youtube})
for(const {src} of tracks)assert.ok(existsSync('dist/client'+src)&&readFileSync('dist/client'+src).length>100000)
const run=[],race=newRace(course('kalimalang'),12)
for(let i=0;i<45000&&!race.over;i++){
 const key={gas:true,fire:i===562,pulse:!!race.incoming,ability:i===440}
 record(run,key)
 tick(race,key,1/120)
}
assert.ok(race.over&&run.some((v,i)=>i%2===0&&v>=256))
const game={name:'Test Driver',route:'kalimalang',car:12,run}
const start={route:game.route,car:game.car}
const duration=3000+Math.ceil(1000*race.t)
let cookie=''
async function request(data,status=200,path='leaderboard?route=kalimalang',origin=url.slice(0,-1)){
 const request=new Request(url+'api/'+path,{
   method:data?'POST':'GET',headers:{cookie,origin,'cf-connecting-ip':'192.0.2.9','content-type':'application/json'},
   ...(data?{body:JSON.stringify(data)}:{})
 })
 const response=await worker.fetch(request,{DB})
 if(response.headers.get('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0]
 const result=await response.json()
 assert.equal(response.status,status,JSON.stringify(result).slice(0,200))
 return result
}
async function issue(){
 const {ticket}=await request(start,200,'start')
 assert.ok(ticket&&cookie)
 return {...game,ticket}
}
assert.deepEqual((await request()).rows,[])
await request(start,403,'start','https://elsewhere.invalid')
await request(game,400)
const expired=await issue()
now+=36*60000
await request(expired,400)
await request(await issue(),400)
const other=await issue()
const owner=cookie
cookie='__Host-angkot='+'2'.repeat(64)
now+=duration
await request(other,400)
cookie=owner
const wrongCar=await issue()
now+=duration
await request({...wrongCar,car:7},400)
const incomplete=await issue()
now+=duration
await request({...incomplete,run:[1,2]},400)
const valid=await issue()
now+=duration
const first=await request(valid)
assert.equal(first.saved,true)
assert.equal(first.rows[0].car,12)
assert.equal(first.rows[0].ms,Math.floor(race.t*1000))
assert.equal(first.rows[0].place,race.place)
await request(valid,400)
const repeat=await issue()
now+=duration
assert.equal((await request({...repeat,name:'TEST DRIVER'})).saved,false)
const publicRows=(await request()).rows
assert.equal(publicRows.length,1)
for(const key of Object.keys(publicRows[0]))assert.ok(['name','car','ms','place','rank','mine'].includes(key))
// The write limit is shared by start and submit, including anonymous starts.
now+=120000
for(let i=0;i<12;i++)await issue()
await request(start,429,'start')
now+=5000
await issue()
db.close()
console.log('Site assets, owner radio controls, D1 schema, replay validation and best-time upsert passed.')
