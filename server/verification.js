import {network,raceRoutes} from '../src/routes.js'
import {cars,newRace,tick,newDuel,tickDuel} from '../src/sim.js'
import {decode,inputMask} from '../src/replay.js'
import {driverName} from '../src/driverName.js'
export class Invalid extends Error {}

export const scoreKey=(route,mode,midnight=false)=>(midnight===true?'night:':'')+(mode==='multiplayer'?'mp:':'')+route
const validCar=i=>Number.isInteger(i)&&i>=0&&i<cars.length
// The same normalized fields bind the ticket at start and submission.
export function gridEntry(body,presetCourses){
 const {route,car,slot,cars:grid}=body
 const name=driverName(body.name)
 if(!name)throw new Invalid('Choose a nickname of 1–20 characters.')
 if(!presetCourses.some(p=>p.key===route))throw new Invalid('Choose a preset course.')
 if(!Array.isArray(grid)||grid.length<2||grid.length>6||!grid.every(validCar)||
   !Number.isInteger(slot)||slot<0||slot>=grid.length||grid[slot]!==car)
   throw new Invalid('Invalid multiplayer grid.')
 return {route,car,slot,cars:grid,name,midnight:body.midnight===true}
}

// Validate the entire stream before spending a ticket or running physics.
// The 30 Hz snapshot containing the finish may include up to 3 more ticks.
const trailing=3
export function gridTicks(run,seats){
 const stride=seats+1
 if(!Array.isArray(run)||!run.length||run.length%stride||run.length>96000)
   throw new Invalid('Invalid multiplayer recording.')
 let ticks=0
 for(let i=0;i<run.length;i+=stride){
   const count=run[i]
   if(!Number.isInteger(count)||count<1||(ticks+=count)>603*120+trailing)
     throw new Invalid('Invalid recording or race over 10 minutes.')
   for(let j=1;j<stride;j++){
     const mask=run[i+j]
     if(!Number.isInteger(mask)||mask<0||mask>inputMask)throw new Invalid('Invalid multiplayer controls.')
   }
 }
 return ticks
}

function verifyGrid(body,presetCourses){
 const {route,car,slot,cars:grid,name}=gridEntry(body,presetCourses),{run}=body
 let left=gridTicks(run,grid.length)
 const players=newDuel(presetCourses.find(p=>p.key===route),grid,body.midnight===true),race=players[slot]
 for(let i=0;i<run.length;i+=grid.length+1){
   const inputs=run.slice(i+1,i+1+grid.length).map(decode)
   for(let j=0;j<run[i];j++){
     tickDuel(players,inputs,1/120)
     left--
     if(!race.over)continue
     if(left>trailing)throw new Invalid('Recording continues past the finish.')
     return {route,car,name,ms:Math.floor(race.t*1000),place:race.place}
   }
 }
 throw new Invalid('Race did not finish. Try racing again.')
}

export function verifier(buffer){
 const streets=network(buffer)
 const presetCourses=raceRoutes.map(streets.route)
 const courses=new Map(presetCourses.map(route=>[route.key,route]))
 function course(key){
  if(courses.has(key))return courses.get(key)
  const match=typeof key==='string'&&/^(-?\d{1,5},\d{1,5})-(-?\d{1,5},\d{1,5})$/.exec(key)
  if(!match)throw new Invalid('Unknown course.')
  const ends=match.slice(1).map(pair=>pair.split(',').map(Number))
  const route=streets.route(['Custom route',...ends])
  if(route.key!==key||route.length<500)throw new Invalid('Choose a route of at least 500 m.')
  if(courses.size>50)courses.delete([...courses.keys()][raceRoutes.length])
  courses.set(key,route)
  return route
 }
 function verify(body){
  if(body?.mode==='multiplayer')return verifyGrid(body,presetCourses)
  const name=typeof body?.name==='string'?body.name.normalize('NFKC').trim().replace(/ +/g,' '):''
  if(!/^[\p{L}\p{N}][\p{L}\p{N} ._'’-]{0,19}$/u.test(name))throw new Invalid('Use 1–20 characters and start with a letter or number.')
  const {car,run,route}=body
  if(!Number.isInteger(car)||!cars[car])throw new Invalid('Invalid angkot.')
  if(!Array.isArray(run)||!run.length||run.length%2||run.length>48000)throw new Invalid('Invalid race recording.')
  const race=newRace(course(route),car,body.midnight===true)
  let ticks=0
  for(let i=0;i<run.length;i+=2){
    const mask=run[i],count=run[i+1]
    if(!Number.isInteger(mask)||mask<0||mask>inputMask||!Number.isInteger(count)||count<1||(ticks+=count)>216360)
     throw new Invalid('Invalid recording or race over 30 minutes.')
    const input=decode(mask)
    for(let j=0;j<count;j++){
      if(race.over)throw new Invalid('Recording continues past the finish.')
      tick(race,input,1/120)
    }
  }
  if(!race.over)throw new Invalid('Race did not finish. Try racing again.')
  return {route,car,name,ms:Math.floor(race.t*1000),place:race.place}
 }
 return {course,verify,presetCourses}
}
