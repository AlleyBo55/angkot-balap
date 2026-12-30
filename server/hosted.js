import {Invalid,scoreKey,gridEntry,gridTicks} from './verification.js'
import {cars} from '../src/sim.js'
import {inputMask} from '../src/replay.js'

const lifetime=35*60000
// Existing D1 tables have a fixed 0–11 check on car. Store the original
// KF50 index as fallback for old readers and verify the exact new vehicle.
// A nullable additive migration preserves old scores and in-flight tickets.
const legacyBody=car=>car===12?7:car
const save=`INSERT INTO angkot_scores (route,name,driver_key,car,vehicle,ms,place)
 VALUES (?,?,?,?,?,?,?)
 ON CONFLICT(route,driver_key) DO UPDATE SET name=excluded.name,car=excluded.car,vehicle=excluded.vehicle,
 ms=excluded.ms,place=excluded.place,finished_at=CURRENT_TIMESTAMP
 WHERE excluded.ms<angkot_scores.ms`

// Limit before ranking so thousands of tied times cannot inflate the result.
// A personal result outside the first fifty is returned on submission only.
const board=`WITH front AS (
 SELECT * FROM angkot_scores WHERE route=? ORDER BY ms,finished_at,driver_key LIMIT 50
), ranked AS (
 SELECT *,rank() OVER (ORDER BY ms) AS rank FROM front
 UNION ALL
 SELECT s.*,(SELECT count(*)+1 FROM angkot_scores a WHERE a.route=s.route AND a.ms<s.ms)
 FROM angkot_scores s WHERE s.route=? AND s.driver_key=?
 AND NOT EXISTS(SELECT 1 FROM front f WHERE f.driver_key=s.driver_key)
)
 SELECT name,COALESCE(vehicle,car) AS car,ms,place,rank,driver_key=? AS mine FROM ranked
 ORDER BY ms,finished_at,driver_key LIMIT 51`
const ranking=(db,key,id='')=>db.prepare(board).bind(key,key,id,id)

const encoder=new TextEncoder()
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)))
const digest=async value=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(value))))
const reply=(data,status=200,headers={})=>Response.json(data,{status,headers:{'cache-control':'no-store',
 'cross-origin-resource-policy':'same-origin',...headers}})

// Public reads use a bounded, per-isolate burst limiter. For writes, charge
// the shared D1 bucket atomically so parallel Workers enforce one allowance.
// Only Cloudflare's connecting address is used, never X-Forwarded-For.
const reads=new Map()
async function admit(request,db,now,read){
 const address=request.headers.get('CF-Connecting-IP')||'missing-address'
 const key=await digest('network:'+address)
 if(read){
   const next=Math.max(now,reads.get(key)||0)
   if(next>now+29000)return false
   reads.delete(key)
   if(reads.size>=2048)reads.delete(reads.keys().next().value)
   reads.set(key,next+1000)
   return true
 }
 // One request replenished every five seconds, twelve available at once.
 const result=await db.prepare(`INSERT INTO angkot_limits(visitor,next_at) VALUES(?,?)
   ON CONFLICT(visitor) DO UPDATE SET next_at=max(next_at,?)+5000 WHERE next_at<=?`)
   .bind(key,now+5000,now,now+55000).run()
 return result.meta.changes===1
}

async function recording(request,max){
 if(!request.body)throw new Invalid('Expected JSON.')
 const reader=request.body.getReader(),decoder=new TextDecoder()
 let size=0,data=''
 for(;;){
   const {done,value}=await reader.read()
   if(done)break
   if((size+=value.length)>max){
     await reader.cancel()
     throw new Invalid('Race recording is too large.')
   }
   data+=decoder.decode(value,{stream:true})
 }
 try{return JSON.parse(data+decoder.decode())}
 catch{throw new Invalid('Invalid recording.')}
}

function duration(run){
 if(!Array.isArray(run)||run.length<2||run.length%2||run.length>48000)throw new Invalid('Invalid recording.')
 let ticks=0
 for(let i=0;i<run.length;i+=2){
   const mask=run[i],count=run[i+1]
   if(!Number.isInteger(mask)||mask<0||mask>inputMask||!Number.isInteger(count)||count<1||(ticks+=count)>216360)
     throw new Invalid('Invalid recording or race over 30 minutes.')
 }
 return ticks*1000/120
}

export async function hostedBoard(request,db,checks){
 try{
   const url=new URL(request.url),now=Date.now()
   const start=url.pathname==='/api/start',read=request.method==='GET'&&!start
   if(!read){
     if(request.method!=='POST')return reply({error:'Unsupported method.'},405,{allow:start?'POST':'GET, POST'})
     const origin=request.headers.get('origin')
     if((origin!==null&&origin!==url.origin)||request.headers.get('sec-fetch-site')==='cross-site')
       return reply({error:'Use this site to submit a race.'},403)
     if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')
       return reply({error:'Expected JSON.'},415)
   }
   if(!await admit(request,db,now,read))
     return reply({error:'Too many requests. Wait a few seconds.'},429,{'retry-after':'5'})
   if(read){
     const {key}=checks.course(url.searchParams.get('route'))
     const board=scoreKey(key,url.searchParams.get('mode'),url.searchParams.get('midnight')==='1')
     return reply({rows:(await ranking(db,board).all()).results})
   }
   const body=await recording(request,start?1024:196608)
   const {route,car,ticket,run,mode}=body||{}
   if(!Number.isInteger(car)||!cars[car]||typeof route!=='string'||route.length>32)
     throw new Invalid('Invalid angkot or course.')
   const entry=mode==='multiplayer'?gridEntry(body,checks.presetCourses):null
   const key=scoreKey(route,mode,body.midnight)
   const ticketHash=value=>digest('ticket:'+value+(entry?JSON.stringify(entry):''))
   const id=request.headers.get('cookie')?.match(/(?:^|;\s*)__Host-angkot=([a-f0-9]{64})(?:;|$)/)?.[1]
   const token=id||random(),driver=await digest('driver:'+token+(entry?':mp:'+entry.name.toLowerCase():''))
   if(start){
     checks.course(route)
     const ticket=random(),hash=await ticketHash(ticket)
     await db.batch([
       db.prepare('DELETE FROM angkot_tickets WHERE rowid IN (SELECT rowid FROM angkot_tickets WHERE issued_at<? LIMIT 32)').bind(now-lifetime),
       db.prepare('DELETE FROM angkot_limits WHERE rowid IN (SELECT rowid FROM angkot_limits WHERE next_at<? LIMIT 32)').bind(now),
       db.prepare('INSERT INTO angkot_tickets(ticket_hash,driver_key,route,car,vehicle,issued_at) VALUES(?,?,?,?,?,?)').bind(hash,driver,key,legacyBody(car),car,now)
     ])
     return reply({ticket},200,{'set-cookie':`__Host-angkot=${token}; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Strict`})
   }
   if(!id||typeof ticket!=='string'||!/^[a-f0-9]{64}$/.test(ticket))throw new Invalid('Start a new race to post a time.')
   const elapsed=entry?gridTicks(run,entry.cars.length)*1000/120:duration(run)
   // A single conditional deletion owns this replay before any simulation.
   // Include the countdown, permitting two seconds of network latency.
   const taken=await db.prepare(`DELETE FROM angkot_tickets WHERE ticket_hash=? AND driver_key=?
     AND route=? AND COALESCE(vehicle,car)=? AND issued_at BETWEEN ? AND ?`)
     .bind(await ticketHash(ticket),driver,key,car,now-lifetime,now+2000-elapsed).run()
   if(taken.meta.changes!==1)throw new Invalid('Invalid or expired race ticket. Start a new race.')
   const {name,ms,place}=checks.verify(body)
   const [update,result]=await db.batch([
     db.prepare(save).bind(key,name,driver,legacyBody(car),car,ms,place),
     ranking(db,key,driver)
   ])
   return reply({saved:update.meta.changes>0,rows:result.results})
 }catch(error){
   if(error instanceof Invalid)return reply({error:error.message},400)
   return reply({error:'Leaderboard temporarily unavailable. Please try again.'},503)
 }
}
