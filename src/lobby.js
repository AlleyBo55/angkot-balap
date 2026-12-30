import {icon} from './icons.js'
import {cars} from './sim.js'
import {driverName} from './driverName.js'
import {storage} from './storage.js'
import './lobby.css'

export function openLobby({car,route,host,join,start,cancel,direct}){
 const panel=document.querySelector('#lobby')
 panel.innerHTML=`
   <div class="lobby-head">
     <h2 id="lobby-title">Multiplayer</h2>
     <button class="square" aria-label="Close multiplayer">${icon('close')}</button>
   </div>
   <div class="lobby-options">
     <div class="lobby-car"><span class="swatch"></span><strong></strong></div>
     <p>Race with 2–6 players. AI drivers fill the open seats.</p>
     ${direct?'<p class="direct-note">Play with people you trust. Direct connections can reveal your IP address to other players.</p>':''}
     <label for="room-name">Driver name</label>
     <input id="room-name" placeholder="Your nickname" maxlength="20" required autocomplete="nickname" spellcheck="false" autofocus>
     <p class="name-note">Shown above your angkot and on times you post.</p>
     <button type="button" class="action primary">${icon('flag')} Create room</button>
     <p class="lobby-route"></p>
     <form>
       <label for="room-code">Have a room code?</label>
       <div class="lobby-row">
         <input id="room-code" placeholder="ABC123" maxlength="6" autocomplete="off"
           autocapitalize="characters" spellcheck="false" enterkeyhint="go">
         <button type="submit">Join room</button>
       </div>
     </form>
   </div>
   <div class="lobby-invite" hidden>
     <label for="invite-code">Share this room code</label>
     <div class="lobby-row">
       <input id="invite-code" readonly>
       <button type="button">Copy code</button>
     </div>
     <p role="status"></p>
   </div>
   <div class="lobby-grid" hidden>
     <div class="lineup-title"><strong></strong><span aria-live="polite"></span></div>
     <ol aria-label="Starting grid"></ol>
   </div>
   <p class="lobby-status" role="status"></p>
   <button class="action primary lobby-start" hidden>${icon('flag')} Start race</button>
   <button class="action lobby-cancel" hidden>Cancel</button>`
 const find=s=>panel.querySelector(s)
 const options=find('.lobby-options'),invite=find('.lobby-invite'),status=find('.lobby-status')
 const create=find('.primary'),code=find('#room-code'),submit=find('form button'),name=find('#room-name')
 const copy=find('.lobby-invite button'),share=find('#invite-code'),back=find('.lobby-cancel')
 const launch=find('.lobby-start'),lineup=find('.lobby-grid'),list=find('ol')
 name.value=storage.getItem('multiplayer-driver')||''
 find('.swatch').style.background=car.color
 find('.lobby-car strong').textContent=car.id+' · '+car.name
 find('.lobby-route').textContent='Host on '+route.name
 function busy(active,message){
   create.disabled=submit.disabled=code.disabled=name.disabled=active
   options.hidden=active
   back.hidden=!active
   status.classList.toggle('error',!active)
   status.textContent=message
 }
 function enter(guest){
   const driver=driverName(name.value)
   if(!driver){
     busy(false,'Enter a driver name of 1–20 characters, starting with a letter or number.')
     name.focus()
     return
   }
   if(guest&&!/^[A-Z0-9]{6}$/.test(code.value)){
     busy(false,'Enter all six letters or numbers from the room code.')
     code.focus()
     return
   }
   name.value=driver
   storage.setItem('multiplayer-driver',driver)
   busy(true,guest?'Joining room…':'Creating room…')
   if(guest)join(code.value,driver)
   else host(driver)
 }
 create.onclick=()=>enter(false)
 code.oninput=()=>{code.value=code.value.toUpperCase()}
 find('form').onsubmit=e=>{e.preventDefault();if(!submit.disabled)enter(true)}
 launch.onclick=()=>{if(!launch.disabled)start()}
 share.onclick=()=>share.select()
 copy.onclick=async()=>{
   const note=find('.lobby-invite p')
   try{
     await navigator.clipboard.writeText(share.value)
     note.textContent='Code copied.'
   }catch{
     share.focus()
     share.select()
     note.textContent='Copy the selected code to share it.'
   }
 }
 function leave(){
   panel.close()
   cancel()
 }
 find('.square').onclick=back.onclick=leave
 panel.oncancel=e=>{e.preventDefault();leave()}
 panel.showModal()
 return {
   waiting(roomCode){
     invite.hidden=false
     share.value=roomCode
     busy(true,'Waiting for players…')
     copy.focus()
   },
   roster({slot,names,cars:choices},track){
     const count=names.length
     lineup.hidden=false
     find('.lineup-title strong').textContent=track.name
     find('.lineup-title span').textContent=count+(count===1?' player':' players')+' · '+(6-count)+' AI'
     list.replaceChildren()
     for(let i=0;i<6;i++){
       const row=document.createElement('li'),vehicle=cars[choices[i]]
       const title=document.createElement('strong'),caption=document.createElement('small')
       row.className=vehicle?'player':'ai'
       if(vehicle){
         row.style.setProperty('--paint',vehicle.color)
         title.textContent=names[i]
         caption.textContent=[vehicle.id,i===slot?'You':'',i===0?'Host':''].filter(Boolean).join(' · ')
       }else{
         title.textContent='AI driver'
         caption.textContent='Open seat'
       }
       row.append(title,caption)
       list.append(row)
     }
     launch.hidden=slot!==0
     launch.disabled=count<2
     back.textContent=slot?'Leave room':'Close room'
     status.textContent=slot?'Waiting for the host to start.':count===1?'Invite at least one other player.':
       count===6?'Room full. All six drivers are here.':'Start now or wait for more players.'
   },
   error(message){
     invite.hidden=lineup.hidden=launch.hidden=true
     busy(false,message)
     if(code.value)code.select()
     else create.focus()
   },
   close(){panel.close()}
 }
}
