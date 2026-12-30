// Only WebRTC handshakes pass through D1. Each guest makes a separate offer
// to the host. Starting the race removes the invitation and all five seats.
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const invite=()=>Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>alphabet[n&31]).join('')
const description=s=>typeof s==='string'&&s.length<=16384&&s.trim().length>0
const reply=(data,status=200)=>Response.json(data,{status,headers:{
 'cache-control':'no-store','cross-origin-resource-policy':'same-origin'
}})
const missing=()=>reply({error:'Room not found or already full.'},404)
const invalid=()=>reply({error:'Invalid invitation request.'},400)
const busy=()=>reply({error:'Too many requests.'},429)
async function digest(value){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))
 return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
}

// Limit bursts locally, including polls. Creating and guessing invite codes
// also share a separate D1 allowance across isolates (12, then one per 5s).
const bursts=new Map()
function admit(visitor,now){
 const next=Math.max(now,bursts.get(visitor)||0)
 if(next>now+3900)return false
 bursts.delete(visitor)
 if(bursts.size>=2048)bursts.delete(bursts.keys().next().value)
 bursts.set(visitor,next+100)
 return true
}
async function readBody(request){
 if(!request.body)return null
 const reader=request.body.getReader(),decoder=new TextDecoder()
 let text='',bytes=0
 for(;;){
   const {done,value}=await reader.read()
   if(done)break
   if((bytes+=value.length)>24576){await reader.cancel();return null}
   text+=decoder.decode(value,{stream:true})
 }
 try{return JSON.parse(text+decoder.decode())}catch{return null}
}

export async function signalDuel(request,db){
 if(request.method!=='POST')return reply({error:'Use POST.'},405)
 const origin=request.headers.get('origin')
 if((origin!==null&&origin!==new URL(request.url).origin)||request.headers.get('sec-fetch-site')==='cross-site')
   return reply({error:'Open the game to join.'},403)
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')
   return reply({error:'Expected JSON.'},415)
 try{
   const now=Date.now(),visitor=await digest('duel:'+(request.headers.get('cf-connecting-ip')||'unknown'))
   if(!admit(visitor,now))return busy()
   const {action,code,token,offer,answer,id}=await readBody(request)||{}
   if(action!=='create'&&(typeof code!=='string'||!/^[A-Z0-9]{6}$/.test(code)))return invalid()
   if(action==='create'||action==='join'){
     if(action==='join'&&!description(offer))return invalid()
     const limit=await db.prepare(`INSERT INTO angkot_limits(visitor,next_at) VALUES(?,?)
       ON CONFLICT(visitor) DO UPDATE SET next_at=max(next_at,?)+5000 WHERE next_at<=?`)
       .bind(visitor,now+5000,now,now+55000).run()
     if(!limit.meta.changes)return busy()
     const secret=crypto.randomUUID(),hash=await digest(secret)
     if(action==='join'){
       // Count and claim in the same statement, including when the last
       // two drivers open their invitations at exactly the same time.
       const seat=await db.prepare(`INSERT INTO angkot_room_guests(code,id,guest_hash,offer)
         SELECT code,?,?,? FROM angkot_duels WHERE code=? AND expires_at>?
         AND (SELECT count(*) FROM angkot_room_guests WHERE code=?)<5`)
         .bind(crypto.randomUUID(),hash,offer,code,now,code).run()
       return seat.meta.changes?reply({token:secret}):missing()
     }
     await db.batch([
       db.prepare('DELETE FROM angkot_duels WHERE rowid IN (SELECT rowid FROM angkot_duels WHERE expires_at<=? LIMIT 32)').bind(now),
       db.prepare('DELETE FROM angkot_limits WHERE rowid IN (SELECT rowid FROM angkot_limits WHERE next_at<=? LIMIT 32)').bind(now)
     ])
     for(let i=0;i<3;i++){
       const code=invite()
       const result=await db.prepare(`INSERT INTO angkot_duels(code,host_hash,expires_at)
         VALUES(?,?,?) ON CONFLICT(code) DO NOTHING`).bind(code,hash,now+300000).run()
       if(result.meta.changes)return reply({code,token:secret})
     }
     return busy()
   }
   if(typeof token!=='string'||token.length!==36)return missing()
   const hash=await digest(token)
   if(action==='offers'){
     // A valid room with no new offers yields one null row. The host never
     // sees guest credentials, and a guest never sees another guest's SDP.
     const {results}=await db.prepare(`SELECT g.id,g.offer FROM angkot_duels r
       LEFT JOIN angkot_room_guests g ON r.code=g.code AND g.offer IS NOT NULL
       WHERE r.code=? AND r.host_hash=? AND r.expires_at>?`).bind(code,hash,now).all()
     return results.length?reply({offers:results.filter(g=>g.id)}):missing()
   }
   if(action==='poll'){
     const guest=await db.prepare(`SELECT g.answer FROM angkot_room_guests g
       JOIN angkot_duels r ON r.code=g.code
       WHERE g.code=? AND g.guest_hash=? AND r.expires_at>?`).bind(code,hash,now).first()
     return guest?reply({answer:guest.answer}):missing()
   }
   if(action==='close'){
     const result=await db.prepare('DELETE FROM angkot_duels WHERE code=? AND host_hash=?')
       .bind(code,hash).run()
     return result.meta.changes?reply({ok:true}):missing()
   }
   if(action==='cancel'){
     // Guests can withdraw a pending request. Once connected, only the
     // host can free the seat, on data channel closure.
     const result=await db.prepare(`DELETE FROM angkot_room_guests WHERE code=? AND guest_hash=?
       AND (offer IS NOT NULL OR answer IS NOT NULL)`).bind(code,hash).run()
     return result.meta.changes?reply({ok:true}):missing()
   }
   if(typeof id!=='string'||id.length!==36)return invalid()
   const owner=`WHERE code=? AND id=? AND EXISTS(
     SELECT 1 FROM angkot_duels WHERE code=? AND host_hash=? AND expires_at>?)`
   const key=[code,id,code,hash,now]
   let result
   if(action==='answer'){
     if(!description(answer))return invalid()
     result=await db.prepare(`UPDATE angkot_room_guests SET answer=?,offer=NULL
       ${owner} AND offer IS NOT NULL`).bind(answer,...key).run()
   }else if(action==='connected'){
     // Keep the reservation, erase both drivers' network addresses.
     result=await db.prepare(`UPDATE angkot_room_guests SET answer=NULL
       ${owner} AND answer IS NOT NULL`).bind(...key).run()
   }else if(action==='release'){
     result=await db.prepare('DELETE FROM angkot_room_guests '+owner).bind(...key).run()
   }else return invalid()
   return result.meta.changes?reply({ok:true}):missing()
 }catch{
   return reply({error:'Multiplayer temporarily unavailable.'},503)
 }
}
