import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync,readdirSync} from 'node:fs'
import {signalDuel} from '../server/signaling.js'

const create={action:'create'}
const join=(code,n=0)=>({action:'join',code,offer:'v=0\r\na=offer'+n+'\r\n'})
const origin='https://game.invalid'
let visitor=0
function setup(t){
 const sqlite=new DatabaseSync(':memory:')
 t.after(()=>sqlite.close())
 for(const file of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())
   sqlite.exec(readFileSync('drizzle/'+file,'utf8'))
 const db={
   prepare(query){
     const stmt=sqlite.prepare(query)
     return {bind:(...args)=>({
       first:()=>stmt.get(...args)??null,
       all:()=>({results:stmt.all(...args)}),
       run:()=>({meta:stmt.run(...args)})
     })}
   },
   batch:statements=>statements.map(s=>s.run())
 }
 const headers={origin,'content-type':'application/json','cf-connecting-ip':'192.0.2.'+(++visitor)}
 function send(data,extra={}){
   return signalDuel(new Request(origin+'/api/duel',{
     method:'POST',headers:{...headers,...extra},body:JSON.stringify(data)
   }),db)
 }
 async function post(data,expected=200,extra){
   const response=await send(data,extra)
   assert.equal(response.status,expected)
   assert.equal(response.headers.get('cache-control'),'no-store')
   return response.json()
 }
 return {sqlite,send,post}
}

test('five guests can claim seats concurrently, with isolated offers and answers',async t=>{
 const {sqlite,post,send}=setup(t)
 const host=await post(create),{code}=host
 assert.match(code,/^[A-Z0-9]{6}$/)
 const offers=()=>post({action:'offers',...host})
 assert.deepEqual(await offers(),{offers:[]})
 const attempts=await Promise.all(Array.from({length:7},(_,i)=>send(join(code,i))))
 assert.deepEqual(attempts.map(r=>r.status).sort(),[200,200,200,200,200,404,404])
 const seats=await Promise.all(attempts.map(async r=>(await r.json()).token))
 assert.equal(new Set(seats.filter(Boolean)).size,5)
 const rows=await offers()
 assert.equal(rows.offers.length,5)
 assert.equal(new Set(rows.offers.map(o=>o.id)).size,5)
 const {id,offer}=rows.offers[0]
 assert.deepEqual(Object.keys(rows.offers[0]).sort(),['id','offer'])
 const guest={token:seats.find((_,i)=>join(code,i).offer===offer),code}
 const other={token:seats.find(token=>token&&token!==guest.token),code}
 assert.notEqual(guest.token,host.token)
 assert.ok(guest.token)
 const seat=()=>sqlite.prepare('SELECT * FROM angkot_room_guests WHERE id=?').get(id)
 assert.notEqual(seat().guest_hash,guest.token)
 assert.notEqual(sqlite.prepare('SELECT host_hash FROM angkot_duels').get().host_hash,host.token)
 await post({action:'offers',...guest},404)
 await post({action:'close',...guest},404)
 await post({action:'poll',...host},404)
 await post({action:'answer',...guest,id,answer:'bad'},404)
 const answer={action:'answer',...host,id,answer:'v=0\r\na=answer\r\n'}
 assert.deepEqual(await post(answer),{ok:true})
 await post({...answer,answer:'replacement'},404)
 assert.deepEqual(await post({action:'poll',...other}),{answer:null})
 assert.deepEqual(await post({action:'poll',...guest}),{answer:answer.answer})
 assert.equal(seat().offer,null)
 assert.equal((await offers()).offers.length,4)
 await post({action:'connected',...host,id})
 assert.equal(seat().answer,null)
 await post({action:'cancel',...guest},404)
 await post({action:'release',...other,id},404)
 await post(join(code),404)
 await post({action:'release',...host,id})
 await post(join(code))
 await post({action:'close',...host})
 assert.equal(sqlite.prepare('SELECT count(*) AS n FROM angkot_room_guests').get().n,0)
 await post(join(code),404)
})

test('a cancelled or expired invitation releases just its own seats',async t=>{
 const {sqlite,post}=setup(t)
 const room=await post(create),{code}=room
 const guest={code,...await post(join(code))}
 const {offers:[{id}]}=await post({action:'offers',...room})
 await post({action:'cancel',...guest})
 await post({action:'answer',...room,id,answer:'late'},404)
 await post({action:'poll',...guest},404)
 const replacement={code,...await post(join(code))}
 const other=await post(create)
 await post({action:'release',...other,id},404)
 await post({action:'close',...other})
 assert.deepEqual(await post({action:'poll',...replacement}),{answer:null})
 sqlite.exec('UPDATE angkot_duels SET expires_at=0')
 await post(join(code),404)
 await post({action:'offers',...room},404)
 await post({action:'poll',...replacement},404)
 await post(create)
 assert.equal(sqlite.prepare('SELECT count(*) AS n FROM angkot_duels').get().n,1)
 assert.equal(sqlite.prepare('SELECT count(*) AS n FROM angkot_room_guests').get().n,0)
})

test('signaling rejects cross-site, oversized and malformed JSON requests and throttles guesses',async t=>{
 const {post}=setup(t)
 await post(create,403,{origin:'https://other.invalid'})
 await post(create,415,{'content-type':'text/plain'})
 await post({...join('AAAAAA'),offer:'x'.repeat(16385)},400)
 await post({...create,padding:'x'.repeat(25000)},400)
 await post(join(['AAAAAA']),400)
 for(let i=0;i<12;i++)await post(join('AAAAAA'),404)
 await post(create,429)
 await post(create,200,{'cf-connecting-ip':'192.0.2.250'})
})
