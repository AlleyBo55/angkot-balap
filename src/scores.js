import {storage} from './storage.js'
import {cars} from './sim.js'

export const clock=t=>[Math.floor(t/60),Math.floor(t%60)].map(v=>String(v).padStart(2,'0')).join(':')+'.'+String(Math.floor(t*1000)%1000).padStart(3,'0')
const offline=import.meta.env.MODE==='portable'||location.protocol==='file:'
const hosted=import.meta.env.PROD&&!offline&&!['localhost','127.0.0.1','[::1]'].includes(location.hostname)
const hint='Open the local game server to view or post times. Offline races still save your personal best.'
// Start the ticket request before the countdown. Connectivity never gates play.
// Only the finished, explicitly submitted run leaves this browser.
export function beginRun(game,route){
 if(!hosted)return
 game.entry=request(route,{midnight:game.midnight,route:route.key,car:game.racers[0].car},'/api/start')
   .catch(e=>({error:e.message}))
}
async function request(route,data,path='/api/leaderboard'){
 if(offline)throw Error(hint)
 const query=(path.includes('?')?'&':'?')+'route='+encodeURIComponent(route.key)
 const res=await fetch(path+query,{
  credentials:'same-origin',
  signal:AbortSignal.timeout(12000),
  ...(data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})
 }).catch(()=>null)
 if(!res?.headers.get('Content-Type')?.includes('application/json'))throw Error('Leaderboard unavailable. Check your connection and try again.')
 const result=await res.json()
 if(!res.ok)throw Error(result.error)
 return result
}
const formHTML='<form class="entry"><label for="driver">Post your race time</label><div><input id="driver" required maxlength="20" placeholder="Driver name" autocomplete="nickname" spellcheck="false"><button>Submit</button></div><p role="status"></p></form>'
export function postRace(dialog,route,game,open){
 const menu=dialog.querySelector('button')
 if(offline){menu.insertAdjacentHTML('beforebegin','<p>'+hint+'</p>');return}
 menu.insertAdjacentHTML('beforebegin',formHTML)
 const form=dialog.querySelector('.entry'),name=form.querySelector('input'),btn=form.querySelector('button')
 if(hosted){
   form.querySelector('label').textContent='Public leaderboard · Use a nickname'
   form.querySelector('p').textContent='One best time per browser and course. Posting shares your nickname, angkot and result.'
 }
 name.value=storage.getItem('driver')||''
 form.onsubmit=async e=>{
  e.preventDefault()
  const status=form.querySelector('p')
  if(btn.disabled)return
  btn.disabled=name.disabled=true
  status.textContent='Checking your run…'
  try{
    const driver=name.value.normalize('NFKC').trim().replace(/ +/g,' ')
   if(!/^[\p{L}\p{N}][\p{L}\p{N} ._'’-]{0,19}$/u.test(driver))throw Error('Use a nickname of 1–20 letters or numbers.')
   const entry=await game.entry
   if(hosted&&!entry?.ticket)throw Error(entry?.error||'This run has no ticket. Race again to post a time.')
   const result=await request(route,{name:driver,midnight:game.midnight,route:route.key,car:game.racers[0].car,run:game.run,ticket:entry?.ticket})
    storage.setItem('driver',name.value.trim())
    if(form.isConnected&&dialog.open){dialog.close();open(result)}
  }catch(e){status.textContent=e.message;btn.disabled=name.disabled=false}
 }
}
export function beginMultiplayer(game,route,grid){
 const {slot,cars,names}=grid
 // Only the local nickname is submitted. Replay validation needs the
 // other cars and control masks, without the other drivers' identities.
 game.scoreEntry={mode:'multiplayer',midnight:game.midnight,route:route.key,car:cars[slot],slot,cars,name:names[slot]}
 game.entry=request(route,game.scoreEntry,'/api/start').catch(e=>({error:e.message}))
}
export function postMultiplayer(dialog,route,game,open){
 const post=document.createElement('div')
 post.className='entry multiplayer-post'
 post.innerHTML='<button type="button"></button><p role="status"></p>'
 const button=post.querySelector('button'),status=post.querySelector('p')
 button.textContent='Post time as '+game.scoreEntry.name
 dialog.querySelector('button').before(post)
 button.onclick=async()=>{
   if(button.disabled)return
   button.disabled=true
   status.textContent='Checking your race…'
   try{
     const entry=await game.entry
     if(!entry?.ticket)throw Error(entry?.error||'Race again to post a time.')
     const result=await request(route,{...game.scoreEntry,run:game.run,ticket:entry.ticket})
     if(post.isConnected&&dialog.open){dialog.close();open(result,true,route)}
   }catch(e){status.textContent=e.message;button.disabled=false}
 }
}
export function displayBoard(container,route,data,multiplayer=false,switchMode,midnight=false){
 container.innerHTML='<div class="boardHead"><div><small>Fastest times</small><h3></h3></div><button class="back">Refresh</button></div><p class="help" role="status"></p><div class="rankings"></div>'
 container.querySelector('h3').textContent=route.name
 if(midnight)container.querySelector('.boardHead small').textContent='Midnight Race · Fastest times'
 const status=container.querySelector('p'),table=container.querySelector('.rankings')
 const refresh=container.querySelector('button')
 if(switchMode){
   const modes=document.createElement('div')
   modes.className='board-mode'
   for(const mode of [false,true]){
     const choice=document.createElement('button')
     choice.textContent=mode?'Multiplayer':'Solo'
     choice.setAttribute('aria-pressed',String(mode===multiplayer))
     choice.onclick=()=>{if(mode!==multiplayer)switchMode(mode)}
     modes.append(choice)
   }
   container.prepend(modes)
 }
 async function read(result){
   refresh.disabled=true
   status.textContent='Loading times…'
   try{
     const {rows,saved}=result||await request(route,null,'/api/leaderboard?mode='+(multiplayer?'multiplayer':'solo')+(midnight?'&midnight=1':''))
     if(!table.isConnected)return
     const mine=rows.find(r=>r.mine)
     const empty=multiplayer?'No times yet. Finish a multiplayer race and post your time.':'No times yet. Finish this route and enter your name to set the first record.'
     status.textContent=mine?((saved?'Time posted!':'Your faster time stands.')+' You rank #'+mine.rank+' on this route.'):rows.length?(hosted&&!multiplayer?'Best time per browser · Top 50':'Best time per driver · Top 50'):empty
     table.innerHTML=''
     if(!rows.length)return
     const line=(values,style)=>{
       const row=document.createElement('div');row.className='scoreRow '+style
       for(let value of values){
         const cell=document.createElement('span')
         cell.textContent=value;row.append(cell)
       }
       table.append(row)
       return row
     }
     line(['#','Driver','Angkot','Time'],'columns')
     for(let row of rows){
       const car=cars[row.car]
       const el=line([row.rank,row.name,car.id+' · '+car.name,clock(row.ms/1000+.00001)],row.mine?'mine':'')
       el.children[2].style.setProperty('--paint',car.color)
     }
     table.querySelector('.mine')?.scrollIntoView({block:'nearest'})
   }catch(e){status.textContent=e.message}
   finally{refresh.disabled=offline}
 }
 refresh.onclick=()=>read()
 read(data)
}
