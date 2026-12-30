import {cars,tickDuel} from './sim.js'
import {raceLabels} from './forecast.js'
import {decode,encode,inputMask} from './replay.js'
import {openRoom} from './peerChannel.js'
import {driverName} from './driverName.js'
import {recordGrid} from './gridReplay.js'

// Each guest has one connection to the host. The host orders the inputs,
// then every browser replays the same small array of masks in grid order.
const validCar=n=>Number.isInteger(n)&&n>=0&&n<cars.length
const validMask=n=>Number.isInteger(n)&&n>=0&&n<=inputMask
const controls=Array.from({length:inputMask+1},(_,i)=>decode(i))
const automatic=encode({gas:true})
const disconnected='Lost connection to the host. Join a new room to race again.'
const expired='The room timed out. Create a new room to try again.'
const interval=1000/60
const seat=()=>({held:0,pressed:0,updated:0})

export function peerRace({code,car,name,course,weather},{waiting,roster,grid,error},connect=openRoom){
 const host=!code,life=new AbortController(),self={...seat(),car,name:driverName(name)}
 const drivers=[self]
 let room,slot=0,locked=false,closed=false,detached=false,independent=false
 let duel,view,timer,deadline,lastTick,lastFrame,resolveReady,previous=-1,lastSent=0

 function stop(){
   if(closed)return
   closed=true
   clearInterval(timer)
   clearTimeout(deadline)
   life.abort()
 }
 function close(){
   // A finished host can return to the menu while the remaining drivers
   // keep racing. Keep just the input clock alive until they finish.
   if(host&&duel?.[0].over&&timer&&!closed){
     detached=true
     view=null
   }else stop()
 }
 function fail(message){
   if(closed)return
   stop()
   if(!detached&&!duel?.[slot].over)error(message)
 }
 function limit(ms){
   clearTimeout(deadline)
   deadline=setTimeout(()=>fail(expired),ms)
 }
 function send(driver,message){
   const ch=driver.channel
   if(!ch||driver.gone)return
   if(ch.readyState!=='open'||ch.bufferedAmount>32768)return lost(driver)
   try{ch.send(JSON.stringify(message))}catch{lost(driver)}
 }
 function lost(driver){
   if(driver.gone||closed||independent)return
   driver.gone=true
   driver.channel?.close()
   if(!host)return fail(disconnected)
   if(!locked){
     const i=drivers.indexOf(driver)
     if(i>0){drivers.splice(i,1);announce()}
   }else begin()
 }
 function lineup(){
   return {cars:drivers.map(d=>d.car),names:drivers.map(d=>d.name),course,weather}
 }
 function announce(){
   const info=lineup()
   for(const [i,d] of drivers.entries())if(i){
     send(d,{...info,slot:i})
     if(d.gone)return
   }
   roster({...info,slot:0})
 }
 function start(){
   if(!host||!room||closed||locked||drivers.length<2)return
   locked=true
   room.lock()
   limit(120000)
   const info=lineup()
   for(const [i,d] of drivers.entries())if(i)send(d,{...info,slot:i,start:true})
   grid({...info,slot:0})
 }
 function update(driver,mask){
   driver.pressed|=mask&~driver.held
   driver.held=mask
   driver.updated=performance.now()
 }
 function read(driver,now){
   if(driver.gone)return -1
   const mask=driver.held|driver.pressed
   driver.pressed=0
   return now-driver.updated>1000?0:mask
 }
 function step(masks){
   view?.capture()
   const keys=masks.map((mask,i)=>{
     if(mask!==-1)return controls[mask]
     const player=duel[i]
     if(!player.over)player.racers[0].autoDriven=true
     return controls[automatic]
   })
   const game=duel[slot]
   if(!game.over)recordGrid(game.run,keys,2)
   tickDuel(duel,keys,1/120)
   tickDuel(duel,keys,1/120)
   lastFrame=performance.now()
   resolveReady()
   if(game.over){
     game.humanPlace=1+duel.filter(p=>p.over&&!p.racers[0].autoDriven&&p.place<game.place).length
     game.won=game.humanPlace===1
   }
 }
 function pump(){
   const now=performance.now()
   if(!host&&!independent){
     if(now-lastFrame>15000)fail(disconnected)
     return
   }
   // Cap catch-up after background throttling or system sleep.
   lastTick=Math.max(lastTick,now-250)
   while(!closed&&now-lastTick>=interval){
     lastTick+=interval
     if(independent){
       step(duel.map((_,i)=>i===slot?read(self,now):-1))
       if(duel[slot].over)stop()
       continue
     }
     for(const d of drivers.slice(1))if(!d.gone&&now-d.updated>15000)lost(d)
     const masks=drivers.map(d=>read(d,now))
     step(masks)
     for(const d of drivers.slice(1))send(d,masks)
     if(duel.every((p,i)=>p.over||drivers[i].gone)){
       // Let the reliable channel deliver its last tick before teardown.
       clearInterval(timer)
       limit(3000)
       return
     }
   }
 }
 function clock(){
   limit(600000)
   lastTick=performance.now()
   timer=setInterval(pump,8)
 }
 function begin(){
   if(!host||!duel||timer||drivers.some(d=>!d.gone&&!d.ready))return
   for(const d of drivers)d.updated=performance.now()
   clock()
 }
 function fromGuest(d,msg){
   if(d.car===undefined){
     d.name=driverName(msg?.name)
     if(locked||drivers.length>=6||!d.name||!validCar(msg?.car))return lost(d)
     d.car=msg.car
     drivers.push(d)
     announce()
   }else if(locked&&msg==='ready'&&!d.ready){
     d.ready=true
     begin()
   }else if(timer&&validMask(msg))update(d,msg)
   else lost(d)
 }
 function fromHost(msg){
   if(!locked){
     if(!Array.isArray(msg?.cars)||msg.cars.length<2||msg.cars.length>6||!msg.cars.every(validCar)||
       !Number.isInteger(msg.slot)||msg.slot<1||msg.cars[msg.slot]!==car||
       !Array.isArray(msg.names)||msg.names.length!==msg.cars.length||!msg.names.every(driverName)||
       msg.names[msg.slot]!==self.name||
       typeof msg.course!=='string'||typeof msg.weather!=='string'||
       !Object.hasOwn(raceLabels,msg.weather)||msg.weather==='random')return fail(disconnected)
     slot=msg.slot
     const info={slot,cars:msg.cars,names:msg.names.map(driverName),course:msg.course,weather:msg.weather}
     if(msg.start!==true)return roster(info)
     locked=true
     limit(120000)
     grid(info)
     return
   }
   if(!duel||!Array.isArray(msg)||msg.length!==duel.length||
     !msg.every(n=>n===-1||validMask(n))||msg[slot]===-1)return fail(disconnected)
   if(!timer)clock()
   step(msg)
   // With one driver left, no more inputs are needed from the host. This
   // lets the last guest cross the line after everyone else has left.
   if(!duel[slot].over&&duel.every((p,i)=>i===slot||p.over||msg[i]===-1)){
     independent=true
     lastTick=lastFrame
     life.abort()
   }
 }
 function attach(channel){
   if(closed||locked){channel.close();return}
   const driver=host?seat():self
   driver.channel=channel
   channel.onclose=channel.onerror=()=>lost(driver)
   channel.onmessage=({data})=>{
     if(closed||driver.gone||independent)return
     if(typeof data!=='string'||data.length>384)return lost(driver)
     let msg
     try{msg=JSON.parse(data)}catch{return lost(driver)}
     if(host)fromGuest(driver,msg)
     else fromHost(msg)
   }
   if(!host)send(self,{car,name:self.name})
 }
 if(!self.name)queueMicrotask(()=>fail('Enter your driver name before joining.'))
 else connect(code,waiting,life.signal,attach,fail).then(service=>{
   if(closed||locked)return
   room=service
   limit(300000)
   if(host)announce()
 },e=>fail(e.message))
 return {
   close,start,
   ready(game,presentation,players){
     duel=players
     game.run=[]
     view=presentation
     return new Promise(resolve=>{
       resolveReady=resolve
       self.ready=true
       if(host)begin()
       else send(self,'ready')
     })
   },
   input(keys,now=performance.now()){
     if(closed||detached)return
     const mask=encode(keys)
     if(mask===previous&&now-lastSent<250)return
     previous=mask;lastSent=now
     update(self,mask)
     if(!host&&!independent)send(self,mask)
   },
   sample(now,presentation){presentation.sample((now-lastFrame)/interval)}
 }
}
