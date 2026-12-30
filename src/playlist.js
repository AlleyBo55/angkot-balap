import {storage} from './storage.js'

export const tracks=[
 {key:'kalimalang',course:'Kalimalang Sprint',title:'Kalimalang Express',genre:'Dangdut EDM',seconds:137,src:'/radio/kalimalang-express.mp3'},
 {key:'custom',course:'Custom route',title:'Jatibening Rush',genre:'Drum & bass',seconds:136,src:'/radio/jatibening-rush.mp3'},
 {key:'japek-express',course:'Japek Express',title:'Neon Bekasi',genre:'Synthwave',seconds:139,src:'/radio/neon-bekasi.mp3'},
 {key:'10073,8202-12224,11301',course:'Pekayon Rush',title:'Tol Barat',genre:'Big beat',seconds:120,src:'/radio/tol-barat.mp3'},
 {key:'13889,5245-15802,9280',course:'Hasibuan Run',title:'Kayuringin',genre:'UK garage',seconds:124,src:'/radio/kayuringin.mp3'},
 {key:'pekayon-circuit',course:'Pekayon Circuit',title:'Gang Pekayon',genre:'Koplo funk',seconds:120,src:'/radio/gang-pekayon.mp3'},
 {key:'cikunir-crossing',course:'Cikunir Crossing',title:'Simpang Cikunir',genre:'Gamelan drum & bass',seconds:121,src:'/radio/simpang-cikunir.mp3'},
 {key:'bekasi-kota',course:'Bekasi Kota',title:'Patriot City',genre:'Disco house',seconds:124,src:'/radio/patriot-city.mp3'},
 {key:'galaxy-park',course:'Galaxy Park Run',title:'Orbit Galaxy',genre:'Progressive trance',seconds:120,src:'/radio/orbit-galaxy.mp3'},
 {key:'jatiwaringin',course:'Jatiwaringin',title:'Jatiwaringin Sore',genre:'City pop',seconds:120,src:'/radio/jatiwaringin.mp3'},
 {key:'pondok-gede',course:'Pondok Gede',title:'Lintas Pondok Gede',genre:'Angklung house',seconds:120,src:'/radio/pondok-gede.mp3'}
]

// Resolve by route key and recording, independently of the station order.
// A custom path can share endpoints with a preset, so use its name first.
export function themeFor(route,mix=tracks){
 if(!route)return
 const key=route.name==='Custom route'?'custom':route.key
 if(key)return mix.find(track=>track.key===key)
}

// Keep only the public list identifier. Never interpolate a pasted URL,
// query string, credentials or player parameters into the iframe.
export function playlistId(input){
 const value=String(input??'').trim()
 const valid=s=>/^(?:PL|OLAK5uy_|UU|RD|FL)[a-zA-Z0-9_-]{10,72}$/.test(s||'')?s:''
 if(valid(value))return value
 try{
   const u=new URL(value)
   if(u.protocol!=='https:'||u.username||u.password||u.port||
      !['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com','youtu.be'].includes(u.hostname))return ''
   return valid(u.searchParams.get('list'))
 }catch{return ''}
}
export function validOrder(order){
 return Array.isArray(order)&&order.length>0&&order.length<=tracks.length&&
   new Set(order).size===order.length&&order.every(n=>Number.isInteger(n)&&n>0&&n<=tracks.length)
}
export function station(content=''){
 const [ids,video]=content.split('|'),order=ids.split(',').map(Number)
 return {mix:validOrder(order)?order.map(i=>tracks[i-1]):tracks,video:playlistId(video)}
}
const bounded=(v,max,fallback)=>v!=null&&Number.isInteger(+v)&&+v>=0&&+v<=max?+v:fallback

export function playlist({create=()=>new Audio(),connect,notify=()=>{},prefs=storage,enabled=true,mix=tracks}){
 let index=0,course,theme=-1,following=false
 let volume=bounded(prefs.getItem('radio-volume'),100,52)
 let autoplay=prefs.getItem('radio-auto')!=='off'
 let player,level,loaded=-1,serial=0,wanted=false,video=false,visible=true
 let state='idle',error=''
 const allowed=()=>wanted&&enabled&&visible&&!video&&volume>0
 function publish(next,reason=''){
   state=next;error=reason;notify()
 }
 function failed(id,reason){
   if(id!==serial||!allowed())return
   wanted=false
   publish('error',reason?.name==='NotAllowedError'?'Press Play to allow audio.':'Track unavailable. Try Play again or skip to the next song.')
 }
 function sync(){
   const id=++serial
   if(!allowed()){
     player?.pause()
     publish('idle')
     return
   }
   try{
     if(!player){
       const candidate=create()
       candidate.preload='none'
       level=connect(candidate)
       player=candidate
       player.onended=()=>{
         if(!allowed())return
         if(following)player.currentTime=0
         select(following?index:index+1)
       }
       player.onerror=()=>{if(player.error)failed(serial,player.error)}
       player.onplaying=()=>{if(allowed())publish('playing')}
     }
     if(index!==loaded||player.error){
       player.src=mix[index].src
       loaded=index
     }
     level(volume/100)
     publish('loading')
     const pending=player.play()
     if(pending)pending.then(()=>{
       if(id===serial&&allowed())publish('playing')
     },reason=>failed(id,reason))
   }catch(reason){failed(id,reason)}
 }
 function select(i){
   index=(i+mix.length)%mix.length
   wanted=true
   sync()
 }
 // Cueing from the menu never starts a silent player. Switching courses
 // resets manual skips, while a retry on the same road keeps its position.
 function cue(route){
   if(!route||course===route.name+'|'+route.key)return
   course=route.name+'|'+route.key
   theme=mix.indexOf(themeFor(route,mix))
   following=theme!==-1
   const next=following?theme:0
   if(next===index){notify();return}
   index=next
   if(wanted)sync()
   else notify()
 }
 function automatic(on){
   autoplay=on
   prefs.setItem('radio-auto',on?'on':'off')
 }
 return {
   get status(){return {index,volume,autoplay,enabled,wanted,state,error,following,theme}},
   get position(){return loaded===index?player.currentTime:0},
   get duration(){return loaded===index&&Number.isFinite(player.duration)?player.duration:0},
   cue,
   start(route){
     cue(route)
     if(!wanted&&autoplay){wanted=true;sync()}
   },
   play(i){if(i!==undefined)following=i===theme;automatic(true);select(i??index)},
   step(n){following=false;automatic(true);select(index+n)},
   pause(){automatic(false);wanted=false;sync()},
   setEnabled(on){if(enabled!==on){enabled=on;sync()}},
   setVisible(on){if(visible!==on){visible=on;sync()}},
   setVideo(on){if(video!==on){video=on;sync()}},
   setVolume(v){
     const old=volume
     volume=bounded(v,100,volume)
     prefs.setItem('radio-volume',volume)
     if((old===0)!==(volume===0))sync()
     else{level?.(volume/100);notify()}
   },
   seek(seconds){
     if(loaded===index&&player&&Number.isFinite(player.duration)&&Number.isFinite(seconds))
       player.currentTime=Math.max(0,Math.min(seconds,player.duration))
   }
 }
}
