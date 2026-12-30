import {encode} from './replay.js'
import {applyFrame} from './raceFrame.js'
import {driverName} from './driverName.js'
import {peerRace} from './peerRace.js'

// Only the server advances the shared grid. Apply snapshots as they arrive,
// even when animation frames are throttled in a background tab.
export function connectRace(endpoint,options,handlers){
 if(!endpoint)return peerRace(options,handlers)
 const {code,car,course,weather}=options,{waiting,roster,grid,error}=handlers
 const name=driverName(options.name)
 let room,closed=false,finished=false,previous=-1,lastSent=0,received=0
 const timeout=setTimeout(()=>fail('The server took too long to respond. Try again.'),15000)
 function close(){
   if(closed)return
   closed=true
   clearTimeout(timeout)
   room?.leave()
 }
 function fail(message){
   if(closed||finished)return
   close()
   error(message)
 }
 async function connect(){
   const {Client}=await import('@colyseus/sdk')
   if(closed)return
   if(!name)return fail('Enter a nickname before joining a room.')
   const client=new Client(endpoint)
   room=code?await client.joinById(code,{car,name}):await client.create('race',{car,name,course,weather})
   clearTimeout(timeout)
   if(closed){room.leave();return}
   room.reconnection.enabled=false
   room.onLeave(reason=>fail(reason===4100?'The host closed the room.':
     reason===4101?'The room timed out. Create a new room to try again.':
     reason===4102?'The race has already started.':'Lost connection to the race server.'))
   room.onMessage('roster',data=>{if(!closed)roster(data)})
   room.onMessage('grid',data=>{if(!closed)grid(data)})
   if(!code)waiting(room.roomId)
   room.send('seated')
 }
 connect().catch(e=>fail(code&&[521,522,524].includes(e.code)?
   'Room not found or already full. Check the code and try again.':
   'Could not connect to multiplayer. Check your connection and try again.'))

 function input(keys,now=performance.now()){
   if(closed||finished)return
   const mask=encode(keys)
   if(previous===mask&&now-lastSent<250)return
   previous=mask;lastSent=now
   room.send('input',mask)
 }
 return {
   close,input,
   start(){if(!closed&&!code)room?.send('start')},
   ready(game,presentation){
     return new Promise(resolve=>{
       room.onMessage('frame',frame=>{
         if(closed||finished)return
         presentation.capture()
         applyFrame(game,frame)
         for(const seat of frame.auto)game.racers.find(q=>q.seat===seat).autoDriven=true
         received=performance.now()
         finished=frame.over
         if(finished){
           game.won=frame.won
           game.humanPlace=frame.humanPlace
           game.run=frame.run
         }
         resolve()
       })
       room.send('ready')
     })
   },
   sample(now,presentation){
     presentation.sample((now-received)/(1000/30))
   }
 }
}
