import {icon} from './icons.js'
import {playlist,playlistId,station,themeFor} from './playlist.js'
import * as audio from './audio.js'
import {storage} from './storage.js'
import './radio.css'

const stamp=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
const youtubeUrl=id=>'https://www.youtube.com/playlist?list='+id

export function raceRadio(panel,opener,skip,unmute){
 const shared=station(document.querySelector('meta[name="race-radio"]')?.content)
 const tracks=shared.mix
 const songs=playlist({mix:tracks,connect:audio.musicLevel,notify:refresh,enabled:audio.enabled})
 const find=s=>panel.querySelector(s)
 let timer
 panel.innerHTML=`
 <div class="radio-head"><h2 id="radio-heading">Race Radio</h2>
   <button type="button" class="square" id="radio-close" aria-label="Close radio">${icon('close')}</button>
 </div>
 <div class="radio-source" role="group" aria-label="Select music source">
   <button id="radio-mix" aria-pressed="true">Soundtrack</button>
   <button id="radio-yt" aria-pressed="false">YouTube</button>
 </div>
 <section id="radio-deck">
   <div class="radio-track">
     <div class="sleeve" aria-hidden="true"><i></i><b></b></div>
     <div><small></small><h3></h3></div>
   </div>
   <div class="radio-seek"><span></span><input type="range" id="radio-time" min="0" max="1" step=".1" value="0" aria-label="Seek in song"><span></span></div>
   <div class="radio-desk">
     <button id="radio-prev" aria-label="Previous song">${icon('next')}</button>
     <button id="radio-play" aria-label="Play music">${icon('play')}</button>
     <button id="radio-next" aria-label="Next song">${icon('next')}</button>
     <label>${icon('sound')}<input type="range" id="radio-volume" min="0" max="100" aria-label="Music volume"></label>
   </div>
   <p id="radio-note" role="status"></p>
   <div class="radio-list" role="group" aria-label="Race songs">${tracks.map((track,i)=>`<button data-song="${i}">
    <span>${String(i+1).padStart(2,'0')}</span><b>${track.title}<small>${track.course||'Bonus track'}</small></b><span>${stamp(track.seconds)}</span>
   </button>`).join('')}</div>
 </section>
 <section id="video-deck" hidden>
   <button id="featured-list" hidden>Play featured playlist</button>
   <form><label for="yt-list">Public YouTube playlist</label>
     <div><input type="text" inputmode="url" autocapitalize="off" autocomplete="off" spellcheck="false" maxlength="1500" id="yt-list" placeholder="Paste playlist link">
     <button type="submit">Load</button></div>
   </form>
   <button type="button" id="yt-clear" hidden>Remove saved playlist</button>
   <p id="yt-note" role="status"></p>
   <div id="yt-frame"></div>
   <div id="yt-actions" hidden><a target="_blank" rel="noopener noreferrer">Open on YouTube ↗</a><button type="button">Copy game link</button></div>
   <p>YouTube plays in this menu only. Use Soundtrack to keep music playing during a race.</p>
 </section>
 <details class="radio-help">
  <summary>How to add, change or remove a playlist</summary>
  <p><strong>Race music</strong> · Each route repeats its own theme. Pick a different song or press N to play the shared mix. Select your route’s song to go back to its theme. Pause music to turn autoplay off.</p>
  <div id="radio-yt-help">
   <p><strong>Add or replace</strong> · In YouTube, open a public playlist and copy its share link. Choose YouTube above, paste the link, then tap Load and press Play.</p>
   <p><strong>Edit songs</strong> · Use Open on YouTube to add, remove or reorder videos in a playlist you own. Load the link again to hear the changes.</p>
   <p><strong>Remove</strong> · Remove saved playlist stops the video and clears this device’s saved link. Your original playlist and the game’s featured list stay intact.</p>
   <p><strong>Share</strong> · Copy game link opens this list for friends. Each listener chooses when to play. Closing Radio ends video playback.</p>
  </div>
 </details>`
 const source=find('.radio-source'),deck=find('#radio-deck'),video=find('#video-deck')
 const play=find('#radio-play'),seek=find('#radio-time'),volume=find('#radio-volume')
 const field=find('#yt-list'),frame=find('#yt-frame'),note=find('#yt-note'),actions=find('#yt-actions')
 const list=[...panel.querySelectorAll('[data-song]')]
 const clear=find('#yt-clear')
 const saved=playlistId(storage.getItem('yt-list'))
 clear.hidden=!saved
 if(saved||shared.video)field.value=youtubeUrl(saved||shared.video)
 if(shared.video){
   const featured=find('#featured-list')
   featured.hidden=false
   featured.onclick=()=>{field.value=youtubeUrl(shared.video);find('form').requestSubmit()}
 }

 function clock(){
   if(!panel.open||deck.hidden)return
   const position=songs.position,duration=songs.duration
   seek.max=duration||1;seek.disabled=!duration
   seek.value=position
   seek.previousElementSibling.textContent=stamp(position)
   seek.nextElementSibling.textContent=stamp(duration||tracks[songs.status.index].seconds)
 }
 function refresh(){
   const {index,enabled,state,wanted,autoplay,volume:amount,error,following,theme}=songs.status
   const song=tracks[index],playing=state==='playing'
   opener.classList.toggle('on-air',playing)
   opener.title=playing?'Playing · '+song.title:'Race Radio'
   skip.hidden=!playing
   skip.querySelector('span').textContent=song.title
   if(!panel.open)return
   const title=!enabled?'Enable sound':wanted?'Pause music':'Play music'
   if(title!==play.title){
     play.title=title;play.setAttribute('aria-label',title)
     play.innerHTML=icon(!enabled?'mute':wanted?'pause':'play')
   }
   volume.value=amount
   panel.dataset.tone=index
   panel.classList.toggle('on-air',playing)
   find('.sleeve b').textContent=String(index+1).padStart(2,'0')
   find('.radio-track small').textContent=(playing?'On air':state==='loading'?'Loading':'Up next')+' · '+song.genre
   find('.radio-track h3').textContent=song.title
   list.forEach((b,i)=>{
     b.setAttribute('aria-current',String(i===index))
     b.classList.toggle('route-song',i===theme)
   })
   find('#radio-note').textContent=error||(!enabled?'Game audio is muted. Tap the speaker to enable it.':
     !amount?'Raise the music volume to listen.':
     playing&&following?'Looping the route theme. Press N for the full mix.':
     playing?'Playing the full mix. Press N to skip during a race.':
     state==='loading'?'Loading music…':
     autoplay?'Music is on. Tap Play or any song to listen.':'Music paused. Press Play to turn race music back on.')
   clock()
 }
 function next(n){
   audio.wake()
   songs.step(n)
 }
 play.onclick=()=>{
   audio.wake()
   let s=songs.status
   if(!s.enabled){unmute();if(!s.wanted)songs.play();return}
   if(s.wanted)songs.pause()
   else songs.play()
 }
 find('#radio-next').onclick=()=>next(1)
 find('#radio-prev').onclick=()=>next(-1)
 list.forEach((b,i)=>b.onclick=()=>{audio.wake();songs.play(i)})
 volume.oninput=()=>songs.setVolume(+volume.value)
 seek.oninput=()=>songs.seek(+seek.value)
 function stopVideo(){
   frame.replaceChildren()
   actions.hidden=true
   note.textContent=''
   songs.setVideo(false)
 }
 function sourceMode(yt){
   if(!yt)stopVideo()
   deck.hidden=yt
   video.hidden=!yt
   find('#radio-mix').setAttribute('aria-pressed',String(!yt))
   find('#radio-yt').setAttribute('aria-pressed',String(yt))
   if(yt&&location.protocol==='file:')note.textContent='Open the game online for embedded playback.'
   refresh()
 }
 clear.onclick=()=>{
   field.onblur=null
   stopVideo()
   storage.removeItem('yt-list')
   field.value=''
   clear.hidden=true
   note.textContent='Saved playlist removed from this device.'
   field.focus()
 }
 find('#radio-yt').onclick=()=>sourceMode(true)
 find('#radio-mix').onclick=()=>sourceMode(false)
 find('form').onsubmit=e=>{
   e.preventDefault()
   const id=playlistId(field.value)
   if(!id){note.textContent='Use a public YouTube playlist link with a list ID.';return}
   const url=youtubeUrl(id)
   storage.setItem('yt-list',id)
   clear.hidden=false
   field.value=url
   actions.hidden=false
   actions.querySelector('a').href=url
   const share=actions.querySelector('button')
   share.hidden=location.protocol==='file:'
   if(share.hidden)return
   share.onclick=async()=>{
     const link=new URL('/',location.href)
     link.searchParams.set('playlist',id)
     try{
       await navigator.clipboard.writeText(link.href)
       note.textContent='Game link copied with this playlist.'
     }catch{
       field.value=link.href;field.select()
       note.textContent='Copy the selected game link.'
       field.onblur=()=>{field.value=url;field.onblur=null}
     }
   }
   songs.setVideo(true)
   const player=document.createElement('iframe')
   player.title='YouTube playlist'
   player.referrerPolicy='strict-origin-when-cross-origin'
   player.allow='encrypted-media; fullscreen'
   player.src='https://www.youtube-nocookie.com/embed/videoseries?playsinline=1&list='+id
   frame.replaceChildren(player)
   note.textContent='Press Play in the player. Some videos may require sign-in or block embedding.'
   player.scrollIntoView({block:'nearest'})
 }
 function open(inRace=false,id=''){
   source.hidden=inRace
   find('#radio-yt-help').hidden=inRace
   if(id)field.value=youtubeUrl(id)
   panel.showModal()
   sourceMode(!inRace&&!!id)
   panel.scrollTop=0
   const active=list[songs.status.index],parent=active.parentElement
   parent.scrollTop=active.offsetTop-(parent.clientHeight-active.offsetHeight)/2
   timer=setInterval(clock,500)
 }
 opener.onclick=()=>open()
 skip.onclick=()=>next(1)
 find('#radio-close').onclick=()=>panel.close()
 panel.onclose=()=>{
   clearInterval(timer)
   stopVideo()
 }
 document.addEventListener('visibilitychange',()=>{
   songs.setVisible(!document.hidden)
   if(document.hidden&&frame.childElementCount)stopVideo()
 })
 refresh()
 return {
   get open(){return panel.open},
   cue:route=>songs.cue(route),
   theme:route=>themeFor(route,tracks)?.title,
   start:route=>songs.start(route),
   next:()=>next(1),
   sync:()=>songs.setEnabled(audio.enabled),
   guide(){
     if(!panel.open)open()
     find('.radio-help').open=true
     find('summary').scrollIntoView({block:'nearest'})
   },
   invite(value){
     const id=playlistId(value)
     if(id&&!panel.open)open(false,id)
   },
   pauseButton(host){
     const button=document.createElement('button')
     button.id='paused-radio';button.innerHTML=icon('music')+' Radio'
     button.onclick=()=>open(true)
     host.querySelector('h2').append(button)
   }
 }
}
