import test from 'node:test'
import assert from 'node:assert/strict'
import {playlist,tracks,station,playlistId,validOrder} from '../src/playlist.js'

function deck(options={},saved={}){
 const prefs={
   getItem:key=>saved[key]??null,
   setItem:(key,value)=>{saved[key]=String(value)}
 }
 const attempts=[],sources=[],levels=[],updates=[]
 const media={
   currentTime:0,duration:NaN,error:null,paused:true,
   set src(value){sources.push(value);this.currentTime=0;this.error=null},
   play(){
     this.paused=false
     return new Promise((resolve,reject)=>attempts.push({resolve,reject}))
   },
   pause(){this.paused=true}
 }
 let created=0
 const radio=playlist({
   create(){created++;return media},
   connect:()=>v=>levels.push(v),
   notify:()=>updates.push(radio.status.state),
   prefs,...options
 })
 return {radio,media,attempts,sources,levels,updates,get created(){return created}}
}
const list='PL12345abc_DEF-890'

test('radio retries mixer connection after an interrupted first play',()=>{
 let attempt=0
 const {radio,attempts}=deck({connect(){
   if(++attempt===1)throw Error('audio interrupted')
   return ()=>{}
 }})
 radio.start()
 assert.equal(radio.status.state,'error')
 radio.play()
 assert.equal(attempt,2)
 assert.equal(attempts.length,1)
})

test('radio waits for a gesture, starts synchronously and keeps the same player between races',async()=>{
 const d=deck(),{radio,media,attempts,sources}=d
 assert.equal(d.created,0)
 assert.equal(radio.status.state,'idle')
 radio.start()
 assert.equal(attempts.length,1)
 assert.equal(media.preload,'none')
 assert.deepEqual(sources,[tracks[0].src])
 radio.start()
 assert.equal(attempts.length,1)
 attempts[0].resolve()
 await Promise.resolve()
 assert.deepEqual(d.updates,['loading','playing'])
 media.currentTime=18
 radio.start()
 assert.equal(radio.position,18)
 assert.equal(d.created,1)
 assert.equal(attempts.length,1)
})

test('choosing a song plays immediately and supersedes stale play and error callbacks',async()=>{
 const {radio,attempts,sources,media}=deck()
 radio.play(2)
 assert.deepEqual(sources,[tracks[2].src])
 radio.step(1)
 radio.step(1)
 attempts[0].resolve()
 attempts[1].reject(new Error('interrupted'))
 await Promise.resolve()
 assert.equal(radio.status.index,4)
 assert.equal(radio.status.state,'loading')
 media.onplaying()
 assert.equal(radio.status.state,'playing')
 radio.pause()
 attempts[2].resolve()
 await Promise.resolve()
 assert.equal(radio.status.state,'idle')
 assert.equal(radio.status.wanted,false)
})

test('manual pause survives a restart and a page reload until explicit playback',()=>{
 const saved={}
 const {radio,media}=deck({},saved)
 radio.start()
 radio.pause()
 media.onended()
 radio.start()
 assert.ok(media.paused)
 assert.equal(radio.status.index,0)
 const next=deck({},saved)
 next.radio.start()
 assert.equal(next.created,0)
 assert.equal(next.radio.status.autoplay,false)
 next.radio.play(1)
 assert.equal(next.attempts.length,1)
 assert.ok(deck({},saved).radio.status.autoplay)
})

test('mute, hidden tab and video independently block the music and resume in place',()=>{
 const d=deck({enabled:false}),{radio,attempts,media}=d
 radio.start()
 assert.equal(d.created,0)
 radio.setEnabled(true)
 assert.equal(attempts.length,1)
 media.currentTime=72
 radio.setVideo(true)
 assert.ok(media.paused)
 radio.setVisible(false)
 radio.setVideo(false)
 radio.setEnabled(false)
 radio.setVisible(true)
 assert.equal(attempts.length,1)
 radio.setEnabled(true)
 assert.equal(attempts.length,2)
 assert.equal(radio.position,72)
 assert.equal(d.sources.length,1)
 radio.setVisible(false)
 assert.ok(media.paused)
 radio.pause()
 radio.setVisible(true)
 assert.equal(attempts.length,2)
})

test('volume and seek are bounded, silent mode is lazy, and gain changes never restart a track',()=>{
 const saved={'radio-volume':'0'}
 const d=deck({},saved),{radio,media,levels}=d
 radio.start()
 assert.equal(d.created,0)
 radio.setVolume(35)
 radio.setVolume(71)
 assert.deepEqual(levels,[.35,.71])
 for(const v of [NaN,-1,101,3.5])radio.setVolume(v)
 assert.equal(d.attempts.length,1)
 assert.equal(deck({},saved).radio.status.volume,71)
 radio.seek(25)
 assert.equal(radio.position,0)
 media.duration=130
 radio.seek(140)
 assert.equal(radio.position,130)
 radio.seek(-2)
 assert.equal(radio.position,0)
 radio.seek(12)
 radio.seek(NaN)
 radio.setVolume(0)
 assert.ok(media.paused)
 radio.setVolume(100)
 assert.equal(radio.position,12)
 assert.equal(levels.at(-1),1)
})

test('autoplay restrictions and missing songs offer a recoverable error',async()=>{
 const {radio,media,attempts,sources}=deck()
 radio.start()
 attempts[0].reject({name:'NotAllowedError'})
 await Promise.resolve()
 assert.equal(radio.status.state,'error')
 assert.match(radio.status.error,/Press Play/)
 radio.play()
 media.error={code:4}
 media.onerror()
 assert.match(radio.status.error,/unavailable/)
 assert.equal(radio.status.wanted,false)
 radio.play()
 assert.deepEqual(sources,[tracks[0].src,tracks[0].src])
 attempts.at(-1).resolve()
 await Promise.resolve()
 assert.equal(radio.status.state,'playing')
 assert.equal(radio.status.error,'')
})

test('station order controls selection, auto-advance and wrap in both directions',()=>{
 const {mix,video}=station('3,1|'+list)
 assert.equal(video,list)
 assert.deepEqual(mix,[tracks[2],tracks[0]])
 const {radio,media,sources}=deck({mix})
 radio.start()
 media.onended()
 media.onended()
 radio.step(-1)
 assert.deepEqual(sources,[tracks[2].src,tracks[0].src,tracks[2].src,tracks[0].src])
 assert.ok(validOrder([2]))
 for(const bad of [null,[],['1'],[0],[1,1],[1.5],[tracks.length+1],[1,2,3,4,1]])
   assert.equal(validOrder(bad),false)
 assert.deepEqual(station('2,2|junk'),{mix:tracks,video:''})
})

test('YouTube links expose only the ID, ignoring tracking and autoplay parameters',()=>{
 assert.equal(playlistId(' '+list+' '),list)
 for(const host of ['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com','youtu.be']){
   assert.equal(playlistId('https://'+host+'/watch?v=q&list='+list+'&autoplay=1#other'),list)
 }
 for(const id of ['OLAK5uy_123456789012','UU123456_789012','RD123456789012','FL123456789012'])
   assert.equal(playlistId(id),id)
 for(const prefix of ['javascript:','http://youtube.com/','https://youtube.com.test/',
   'https://evil.test@youtube.com/','https://youtube.com@evil.test/','https://youtube.com:444/']){
   assert.equal(playlistId(prefix+'?list='+list),'')
 }
 for(const invalid of [null,'PL1','PL'+'x'.repeat(73),'untrusted123456',list+'"',list+'&x=1',
   'https://youtube.com/playlist?list='+list+'%26autoplay%3D1'])assert.equal(playlistId(invalid),'')
})

test('all preset themes are distinct, queue silently and repeat on their own course',async()=>{
 const {presets,network}=await import('../src/routes.js')
 const {readFileSync}=await import('node:fs')
 const net=network(Uint8Array.from(readFileSync('public/roads.bin')).buffer)
 const d=deck({mix:[...tracks].reverse()})
 const seen=new Set()
 for(const route of presets.map(net.route)){
   const song=tracks.find(t=>t.key===route.key)
   assert.equal(song.course,route.name)
   assert.ok(!seen.has(song.src))
   seen.add(song.src)
   if(!d.created){d.radio.cue(route);assert.equal(d.created,0)}
   d.radio.start(route)
   assert.equal(d.sources.at(-1),song.src)
   assert.equal(d.radio.status.following,true)
   d.media.currentTime=43
   d.radio.start(route)
   assert.equal(d.radio.position,43)
   d.media.onended()
   assert.equal(d.radio.position,0)
   assert.equal(d.sources.at(-1),song.src)
 }
 assert.equal(d.created,1)
 assert.equal(d.sources.length,presets.length)
})

test('manual song choice survives launch, and switching courses respects pause and station exclusions',()=>{
 const {radio,sources,media}=deck()
 const rush={key:tracks[3].key},galaxy={key:'galaxy-park'}
 radio.cue(rush)
 radio.play(2)
 radio.start(rush)
 assert.equal(sources.at(-1),tracks[2].src)
 assert.equal(radio.status.following,false)
 media.onended()
 assert.equal(sources.at(-1),tracks[3].src)
 radio.pause()
 radio.start(galaxy)
 assert.ok(media.paused)
 assert.equal(radio.status.theme,8)
 radio.play()
 assert.equal(sources.at(-1),tracks[8].src)
 radio.step(1)
 assert.equal(sources.at(-1),tracks[9].src)
 radio.step(1)
 assert.equal(sources.at(-1),tracks[10].src)
 radio.step(1)
 assert.equal(sources.at(-1),tracks[0].src)
 radio.start({name:'Custom route',key:'123-456'})
 assert.equal(sources.at(-1),tracks[1].src)
 const custom=deck({mix:[tracks[2],tracks[0]]})
 custom.radio.start(rush)
 assert.equal(custom.radio.status.theme,-1)
 assert.equal(custom.sources.at(-1),tracks[2].src)
})

test('all station entries ship as different local MP3 recordings',async()=>{
 const {readFileSync}=await import('node:fs')
 assert.equal(new Set(tracks.map(t=>t.src)).size,tracks.length)
 for(const song of tracks){
   const bytes=readFileSync('public'+song.src)
   assert.equal(bytes.toString('ascii',0,3),'ID3',song.title)
   assert.ok(bytes.length>song.seconds*10000,song.title)
 }
})
