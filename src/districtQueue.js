const leadMs=400
function defer(build,timeout=leadMs){
 if(typeof globalThis.requestIdleCallback==='function'){
   const id=globalThis.requestIdleCallback(build,{timeout})
   return ()=>globalThis.cancelIdleCallback?.(id)
 }
 const id=setTimeout(build,0)
 return ()=>clearTimeout(id)
}

// Move the first frustum check's vertex scans out of the draw loop. Moving
// traffic already has a sphere covering its entire path through the chunk.
function warmBounds(chunk){
 chunk.traverseVisible?.(mesh=>{
   if(!mesh.isMesh||!mesh.frustumCulled)return
   const target=mesh.isInstancedMesh?mesh:mesh.geometry
   if(target.boundingSphere===null)target.computeBoundingSphere()
 })
}

// One speculative section per drive. Only take() transfers it to the scene.
export function districtQueue(build,dispose){
 let pending=null,closed=false,buildMs=4
 function release(){
   const job=pending
   pending=null
   job?.cancel?.()
   if(job?.chunk!=null)dispose(job.chunk)
 }
 function schedule(index){
   if(closed||pending?.index===index)return
   release()
   const job=pending={index}
   const expires=performance.now()+leadMs
   function prepare(deadline){
     if(pending!==job)return
     // Districts share geometry scratch buffers. Keep each build atomic,
     // but skip short idle slots without restarting the original timeout.
     const start=performance.now(),left=expires-start
     if(left>1&&deadline&&!deadline.didTimeout&&deadline.timeRemaining()<buildMs){
       job.cancel=defer(prepare,Math.ceil(left))
       return
     }
     job.cancel=null
     const chunk=build(index)
     if(pending!==job){dispose(chunk);return}
     job.chunk=chunk
     buildMs=Math.min(8,Math.max(2,.7*buildMs+.3*(performance.now()-start)))
     // A dense block can use the whole idle slot. It is already usable:
     // an early take cancels this extra scan and Three computes on demand.
     if(chunk.traverseVisible&&deadline?.timeRemaining()<1){
       job.cancel=defer(()=>{
         if(pending!==job)return
         job.cancel=null
         warmBounds(chunk)
       },80)
     }else warmBounds(chunk)
   }
   job.cancel=defer(prepare)
 }
 function take(index){
   if(closed)throw new DOMException('District queue closed','AbortError')
   if(pending?.index!==index)return build(index)
   const job=pending
   pending=null
   job.cancel?.()
   return job.chunk??build(index)
 }
 function close(){
   closed=true
   release()
 }
 return {schedule,take,close}
}
