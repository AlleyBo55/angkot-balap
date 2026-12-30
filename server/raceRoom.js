import {randomInt} from 'node:crypto'
import {Room,Server,matchMaker} from '@colyseus/core'
import {WebSocketTransport} from '@colyseus/ws-transport'
import {cars,newDuel,tickDuel} from '../src/sim.js'
import {decode,inputMask} from '../src/replay.js'
import {raceFrame} from '../src/raceFrame.js'
import {raceLabels} from '../src/forecast.js'
import {driverName} from '../src/driverName.js'
import {recordGrid} from '../src/gridReplay.js'
import {presetCourses} from './verify.js'

const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const invite=()=>Array.from({length:6},()=>alphabet[randomInt(alphabet.length)]).join('')
const validCar=i=>Number.isInteger(i)&&i>=0&&i<cars.length
const controls=Array.from({length:inputMask+1},(_,mask)=>decode(mask))

class RaceRoom extends Room {
 onCreate({course,weather}){
   this.route=presetCourses.find(r=>r.key===course)
   if(!this.route)throw Error('Choose a preset course.')
   this.weather=typeof weather==='string'&&Object.hasOwn(raceLabels,weather)&&weather!=='random'?weather:'clear'
   do{this.roomId=invite()}while(matchMaker.getLocalRoomById(this.roomId))
   this.maxClients=6
   this.maxMessagesPerSecond=180
   this.setPrivate()
   this.drivers=[]
   this.run=[]
   this.auto=[]
   this.timeout(5*60_000)
   this.onMessage('seated',client=>{
     const driver=client.userData
     if(driver.seated)return
     // A reservation can complete just as the host locks the grid.
     if(this.duel)return client.leave(4102)
     driver.seated=true
     if(client===this.host)this.drivers.unshift(driver)
     else this.drivers.push(driver)
     this.lineup('roster')
   })
   this.onMessage('start',client=>{
     if(this.duel||client!==this.host||!client.userData.seated||this.drivers.length<2)return
     this.lock()
     this.duel=newDuel(this.route,this.drivers.map(d=>d.car),this.weather==='midnight')
     this.timeout(2*60_000)
     this.lineup('grid')
   })
   this.onMessage('ready',client=>{
     if(!this.duel||this.started||!client.userData.seated)return
     client.userData.ready=true
     this.beginWhenReady()
   })
   this.onMessage('input',(client,mask)=>{
     if(!this.started||!Number.isInteger(mask)||mask<0||mask>inputMask)return
     const driver=client.userData
     // Keep even a short press that was released between server ticks.
     driver.pressed|=mask&~driver.held
     driver.held=mask
     driver.updated=this.clock.elapsedTime
   })
 }
 onAuth(client,options){
   return !this.duel&&validCar(options?.car)&&!!driverName(options.name)
 }
 onJoin(client,{car,name}){
   this.host??=client
   client.userData={client,car,name:driverName(name),held:0,pressed:0,updated:0}
 }
 lineup(type){
   const cars=this.drivers.map(d=>d.car)
   const names=this.drivers.map(d=>d.name)
   this.drivers.forEach((driver,slot)=>{
     driver.slot=slot
     driver.client.send(type,{slot,cars,names,course:this.route.key,weather:this.weather})
   })
 }
 beginWhenReady(){
   if(this.started||!this.clients.length||this.drivers.some(d=>d.client&&!d.ready))return
   this.started=true
   this.timeout(10*60_000)
   this.setFixedTimestep(ctx=>this.advance(ctx),60,{subSteps:2})
 }
 timeout(ms){
   this.deadline?.clear()
   this.deadline=this.clock.setTimeout(()=>this.disconnect(4101),ms)
 }
 advance({tick,subSteps,subDt}){
   if(this.done)return
   const inputs=this.drivers.map(driver=>{
     if(!driver.client)return {gas:true}
     const mask=driver.held|driver.pressed
     driver.pressed=0
     return controls[this.clock.elapsedTime-driver.updated>1000?0:mask]
   })
   recordGrid(this.run,inputs,subSteps)
   for(let i=0;i<subSteps;i++)tickDuel(this.duel,inputs,subDt)
   // Send snapshots at 30 Hz, but deliver the final input recording on
   // the exact 60 Hz update a driver finishes, before later controls arrive.
   for(const driver of this.drivers){
     if(driver.finished||!driver.client)continue
     const game=this.duel[driver.slot]
     if(tick%2===0&&!game.over)continue
     const frame=raceFrame(game)
     frame.auto=this.auto
     if(game.over){
       // A substitute still earns an overall place, but cannot win the
       // human standings. A player who finished before leaving still counts.
       const substitutes=this.auto.filter(i=>this.duel[i].over&&this.duel[i].place<game.place).length
       frame.humanPlace=game.humanPlace-substitutes
       frame.won=frame.humanPlace===1
       frame.run=this.run
     }
     driver.client.send('frame',frame)
     driver.finished=game.over
   }
   if(this.drivers.every(d=>d.finished||!d.client)){
     this.done=true
     this.timeout(5000)
   }
 }
 onLeave(client){
   const driver=client.userData
   if(!this.duel){
     if(client===this.host){
       this.host=null
       this.disconnect(4100)
     }else if(driver?.seated&&this.host){
       this.drivers.splice(driver.slot,1)
       this.lineup('roster')
     }
   }else if(driver?.seated){
     // Race seats remain stable even when a driver quits during loading.
     driver.client=null
     if(!this.duel[driver.slot].over)this.auto.push(driver.slot)
     this.beginWhenReady()
   }
 }
}

export function createRaceServer(standalone=false){
 const server=new Server({
   transport:new WebSocketTransport({maxPayload:1024,pingMaxRetries:4}),
   gracefullyShutdown:standalone,greet:false
 })
 matchMaker.controller.exposedMethods=['create','joinById']
 matchMaker.controller.standardHttpStatus=true
 server.define('race',RaceRoom)
 return server
}
