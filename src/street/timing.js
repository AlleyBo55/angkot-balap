import {tuning as C} from './motion.js'

// Query only the local renderer. One bounded pool is drained asynchronously,
// with no readPixels, finish, busy-wait, or query reuse before completion.
export function meter(renderer){
 const gl=renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
 const queue=[],free=[],rows=new Map()
 let pending,enabled=false,started=0,ticket=0,post=0,frame=0,last,windowStart=0,elapsed=0,draws=0,triangles=0,script=0,version=0
 const row=key=>{
   if(!rows.has(key))rows.set(key,{name:key,n:0,ms:0})
   return rows.get(key)
 }
 const names=['Light extraction','Bloom X','Bloom Y','Grade']
 renderer.info.autoReset=false
 const render=renderer.render
 renderer.render=(root,cam)=>{
   if(!enabled)return render.call(renderer,root,cam)
   const name=cam.name==='Puddle camera'?'Road reflection':root.isScene?
     (renderer.shadowMap.autoUpdate&&renderer.shadowMap.enabled?'Street + shadows':'Street'):
     !renderer.getRenderTarget()?'Grade':names[post++]??'Atmosphere'
   const start=performance.now()
   try{return render.call(renderer,root,cam)}
   finally{
     const entry=row(name);entry.ms+=performance.now()-start;entry.n++
   }
 }
 function poll(){
   if(!ext||!queue.length)return
   const disjoint=gl.getParameter(ext.GPU_DISJOINT_EXT)
   if(disjoint)version++
   while(queue.length){
     const q=queue[0]
     if(!gl.getQueryParameter(q.query,gl.QUERY_RESULT_AVAILABLE))break
     if(q.version===version){
       const e=row(q.name)
       e.ms+=gl.getQueryParameter(q.query,gl.QUERY_RESULT)/1e6;e.n++
     }
     queue.shift();free.push(q)
   }
 }
 function clear(){
   rows.clear();frame=elapsed=draws=triangles=script=0;windowStart=performance.now()
 }
 function reset(){version++;clear()}
 function snapshot(){
   const result={source:'CPU submit',gpuMs:rows.has('GPU')?rows.get('GPU').ms/rows.get('GPU').n:null,frames:frame,frameMs:elapsed/Math.max(1,frame),cpuMs:script/Math.max(1,frame),
     calls:Math.round(draws/Math.max(1,frame)),triangles:Math.round(triangles/Math.max(1,frame)),passes:{}}
   for(const {name,n,ms} of rows.values())if(n&&name!=='GPU')result.passes[name]={ms:ms/n,samples:n}
   return result
 }
 return {
   set(on){enabled=on;reset()},reset,snapshot,
   begin(){
     renderer.info.reset();post=0
     if(enabled){
       poll()
       // Tile-based GPUs can overlap consecutive draws. Time one GPU frame,
       // with CPU submission windows for the individual render passes.
       if(ext&&(free.length||queue.length<12)){
         pending=free.pop()||{query:gl.createQuery()}
         pending.name='GPU';pending.version=version
         gl.beginQuery(ext.TIME_ELAPSED_EXT,pending.query)
       }
     }
     started=performance.now()
   },
   end(dt){
     const ms=performance.now()-started
     if(pending){gl.endQuery(ext.TIME_ELAPSED_EXT);queue.push(pending);pending=null}
     script+=ms;elapsed+=dt*1000;frame++
     draws+=renderer.info.render.calls;triangles+=renderer.info.render.triangles
     if(performance.now()-windowStart>600){
       last=snapshot();ticket++;clear()
     }
     return ms
   },
   get last(){return last},get revision(){return ticket}
 }
}
export function resolution(){
 let frames=0,elapsed=0,cpu=0,slow=0,fast=0,scale=1
 return {get scale(){return scale},sample(dt,ms){
   if(dt<=0||dt>.14)return false
   frames++;elapsed+=dt;cpu+=ms
   if(elapsed<.8)return false
   const mean=1000*elapsed/frames,script=cpu/frames
   // Changing shader fill rate cannot fix a JS bottleneck.
   slow=mean>C.targetMs*1.08&&script<C.targetMs*.92?slow+1:0
   fast=mean<C.targetMs*1.025&&script<C.targetMs*.79?fast+1:0
   frames=elapsed=cpu=0
   const target=slow>=2?Math.max(C.minScale,scale-.1):fast>=6?Math.min(1,scale+.1):scale
   if(Math.abs(target-scale)<.001)return false
   scale=Math.round(100*target)/100;slow=fast=0
   return true
 }}
}
