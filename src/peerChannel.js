const unavailable='Could not connect to multiplayer. Check your connection and try again.'
const directFailed='Could not connect directly to your friend. Try a different network or the same Wi-Fi.'
const expired='The room timed out. Create a new room to try again.'
const cancelled='Connection cancelled.'
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
class RoomError extends Error{}

async function request(data,signal){
 signal.throwIfAborted()
 const res=await fetch('/api/duel',{
   method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),
   signal:AbortSignal.any([signal,AbortSignal.timeout(12000)]),keepalive:['close','cancel','release'].includes(data.action)
 })
 if(!res.ok)await res.body?.cancel()
 if(res.status===404)throw new RoomError('Room not found or already full. Check the code and try again.')
 if(res.status===429)throw new RoomError('Too many room requests. Wait a minute and try again.')
 if(!res.ok)throw new RoomError(unavailable)
 return res.json()
}

// Send one complete SDP per driver. If STUN is blocked, LAN candidates may
// still work, so stop gathering after a few seconds and try the ones we have.
async function describe(pc,signal){
 await pc.setLocalDescription()
 if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
   const timer=setTimeout(done,5000)
   function done(){
     clearTimeout(timer)
     pc.removeEventListener('icegatheringstatechange',check)
     resolve()
   }
   function check(){if(pc.iceGatheringState==='complete')done()}
   pc.addEventListener('icegatheringstatechange',check,{signal})
   signal.addEventListener('abort',done,{once:true})
 })
 signal.throwIfAborted()
 return pc.localDescription.sdp
}

const cleanup=data=>request(data,AbortSignal.timeout(5000)).catch(()=>{})
const message=e=>e instanceof RoomError?e.message:unavailable

// A host has one independent connection to each guest. A failed handshake
// releases only that invitation seat. No guest needs a list of guest IPs.
function peer(lifetime,release){
 const pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.cloudflare.com:3478'}]})
 const channel=pc.createDataChannel('race',{negotiated:true,id:0,ordered:true})
 const life=new AbortController(),{signal}=life
 const timer=setTimeout(close,35000)
 function close(){
   if(signal.aborted)return
   clearTimeout(timer)
   life.abort()
   channel.close()
   pc.close()
   release()
 }
 lifetime.addEventListener('abort',close,{signal})
 channel.addEventListener('close',close,{signal})
 pc.addEventListener('connectionstatechange',()=>{if(pc.connectionState==='failed')close()},{signal})
 async function wait(){
   if(channel.readyState!=='open'&&!signal.aborted)await new Promise(resolve=>{
     channel.addEventListener('open',resolve,{once:true,signal})
     signal.addEventListener('abort',resolve,{once:true})
   })
   if(signal.aborted||channel.readyState!=='open')throw new RoomError(directFailed)
   clearTimeout(timer)
 }
 return {pc,channel,signal,close,wait}
}

async function join(code,lifetime,onChannel){
 let seat
 const link=peer(lifetime,()=>{if(seat)cleanup({action:'cancel',...seat})})
 const {pc,signal}=link
 try{
   const offer=await describe(pc,signal)
   const {token}=await request({action:'join',code,offer},signal)
   seat={code,token}
   for(;;){
     await delay(1000)
     const {answer}=await request({action:'poll',...seat},signal)
     if(!answer)continue
     await pc.setRemoteDescription({type:'answer',sdp:answer})
     break
   }
   await link.wait()
   seat=null
   onChannel(link.channel)
 }catch(e){
   const failed=signal.aborted
   link.close()
   throw failed?new RoomError(directFailed):e
 }
}

async function host(waiting,lifetime,onChannel,onError){
 const room=await request({action:'create'},lifetime)
 const guests=new Map(),lobby=new AbortController()
 const deadline=setTimeout(()=>fail(expired),300000)
 function lock(){
   if(lobby.signal.aborted)return
   lobby.abort()
   clearTimeout(deadline)
   for(const link of guests.values())if(!link.accepted)link.close()
   return cleanup({action:'close',...room})
 }
 function fail(reason){
   if(lobby.signal.aborted)return
   lock()
   onError(reason)
 }
 async function accept({id,offer}){
   function release(){
     guests.delete(id)
     if(!lobby.signal.aborted)cleanup({action:'release',...room,id})
   }
   let link
   try{
     link=peer(lifetime,release)
     guests.set(id,link)
     const {pc,signal}=link
     await pc.setRemoteDescription({type:'offer',sdp:offer})
     const answer=await describe(pc,signal)
     // The guest can receive the answer and open its channel before
     // our POST response arrives. Listen immediately for its first packet.
     request({action:'answer',...room,id,answer},signal).catch(()=>{
       if(!link.accepted)link.close()
     })
     await link.wait()
     if(lobby.signal.aborted)return link.close()
     link.accepted=true
     cleanup({action:'connected',...room,id})
     onChannel(link.channel)
   }catch{
     if(link)link.close()
     else release()
   }
 }
 async function listen(){
   while(!lobby.signal.aborted){
     await delay(1200)
     if(lobby.signal.aborted||guests.size===5)continue
     const {offers}=await request({action:'offers',...room},lobby.signal)
     if(lobby.signal.aborted)return
     for(const offer of offers){
       if(!guests.has(offer.id)&&guests.size<5)accept(offer)
     }
   }
 }
 if(lifetime.aborted){lock();throw new RoomError(cancelled)}
 lifetime.addEventListener('abort',lock,{signal:lobby.signal})
 waiting(room.code)
 listen().catch(e=>fail(message(e)))
 return {lock}
}

export async function openRoom(code,waiting,signal,onChannel,onError){
 if(typeof RTCPeerConnection==='undefined')throw Error('This browser does not support direct multiplayer.')
 if(signal.aborted)throw Error(cancelled)
 const page=new AbortController(),lifetime=AbortSignal.any([signal,page.signal])
 window.addEventListener('pagehide',()=>page.abort(),{signal:lifetime})
 try{
   if(!code)return await host(waiting,lifetime,onChannel,onError)
   await join(code,lifetime,onChannel)
   return {lock(){}}
 }catch(e){
   const reason=lifetime.aborted?cancelled:message(e)
   page.abort()
   throw Error(reason)
 }
}
