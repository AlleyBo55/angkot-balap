import test from 'node:test'
import assert from 'node:assert/strict'
import {notes,rate,renderTelolet} from '../src/telolet.js'
import * as audio from '../src/audio.js'

test('the two quick taps retrigger and every valve opens on pitch and on time',()=>{
 const samples=renderTelolet()
 const at=ms=>Math.round(ms*rate/1000)
 const rms=(a,b)=>Math.sqrt(samples.subarray(at(a),at(b)).reduce((s,x)=>s+x*x,0)/(at(b)-at(a)))
 assert.equal(notes[3][2],notes[4][2])
 assert.ok(notes[4][0]-notes[3][0]<100)
 for(const [start,duration,hz] of notes){
   const a=at(start+25),b=at(start+duration)
   if(start)assert.ok(rms(start+25,start+58)>1.4*rms(start-5,start),'onset '+start)
   let x=0,y=0
   for(let i=a;i<b;i++){
     const phase=2*Math.PI*hz*i/rate
     x+=Math.cos(phase)*samples[i];y+=Math.sin(phase)*samples[i]
   }
   assert.ok(Math.hypot(x,y)/(b-a)>.095,'missing '+hz+' Hz at '+start+' ms')
 }
 assert.equal(samples.length,at(1570))
 assert.ok(samples.every(x=>Math.abs(x)<=.9))
 assert.ok(rms(0,1570)>.24&&rms(0,1570)<.4)
 assert.equal(Math.abs(samples.at(-1)),0)
})

test('preview and tactical horn share a single buffered voice, respect mute and cleanly retrigger',t=>{
 const nodes=[]
 class AudioContext {
   currentTime=2
   sampleRate=48000
   createGain(){return {gain:{},connect(){}}}
   createBiquadFilter(){return {frequency:{},Q:{},connect(){}}}
   createBuffer(_,n,hz){
     const samples=new Float32Array(n)
     return {sampleRate:hz,getChannelData:()=>samples}
   }
   createOscillator(){return {connect(){},start(){}}}
   createBufferSource(){
     const node={connect(out){this.out=out},start(time){this.startTime=time},
       stop(){this.stopped=true},disconnect(){this.disconnected=true}}
     nodes.push(node)
     return node
   }
 }
 globalThis.AudioContext=AudioContext
 globalThis.window={AudioContext}
 t.after(()=>{delete globalThis.AudioContext;delete globalThis.window})
 assert.equal(audio.previewHorn(),true)
 const horn=nodes.at(-1)
 assert.equal(horn.startTime,2)
 assert.equal(horn.buffer.sampleRate,rate)
 assert.ok(horn.buffer.getChannelData(0).every(v=>Math.abs(v*horn.out.gain.value*.21)<.29))
 assert.equal(audio.previewHorn(),false)
 assert.equal(audio.pulse(),false)
 horn.onended()
 assert.equal(horn.disconnected,true)
 assert.equal(audio.pulse(),true)
 const next=nodes.at(-1)
 assert.equal(horn.buffer,next.buffer)
 audio.toggle()
 assert.equal(next.stopped,true)
 assert.equal(audio.previewHorn(),false)
 assert.equal(audio.pulse(),false)
 audio.toggle()
 assert.equal(audio.previewHorn(),true)
 next.onended()
 assert.equal(audio.previewHorn(),false)
})
