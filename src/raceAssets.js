import {LoadingManager,Texture,TextureLoader,ImageLoader,ImageBitmapLoader} from 'three'

// Garage and race textures share a cache. Follow only unfinished requests,
// including those still in flight when the player leaves a preview.
export const raceManager=new LoadingManager()
let loaded=0,total=0,busy=false
const waiting=new Set()
raceManager.onStart=(_,n,count)=>{busy=true;loaded=n;total=count}
raceManager.onProgress=(_,n,count)=>{
 loaded=n;total=count
 for(const update of waiting)update()
}
raceManager.onLoad=()=>{
 busy=false
 for(const update of waiting)update()
}

export function finishTextures(progress,limitMs=12000){
 if(!busy)return Promise.resolve()
 const before=loaded
 return new Promise(resolve=>{
   function finish(){
     clearTimeout(timer)
     waiting.delete(update)
     resolve()
   }
   function update(){
     if(!busy)return finish()
     if(loaded>before)progress?.(loaded-before,total-before)
   }
   // Slow optional images may finish streaming while driving.
   const timer=setTimeout(finish,limitMs)
   waiting.add(update)
 })
}

// Decode shared paint, road and sky images from the downloaded blobs.
// Starting this work with the request keeps image conversion out of the
// first WebGL draw. Bitmap uploads ignore UNPACK_FLIP_Y_WEBGL.
let bitmaps
export function raceTexture(url,ready,failed){
 if(typeof createImageBitmap!=='function'||typeof fetch!=='function'){
   return new TextureLoader(raceManager).load(url,texture=>{
     texture.userData.prewarm=true
     ready?.(texture)
   },undefined,failed)
 }
 bitmaps??=new ImageBitmapLoader(raceManager).setOptions({imageOrientation:'flipY',premultiplyAlpha:'none'})
 const texture=new Texture()
 function receive(image){
   texture.userData.prewarm=true
   texture.image=image
   texture.needsUpdate=true
   ready?.(texture)
 }
 bitmaps.load(url,receive,undefined,()=>{
   // A browser may expose the bitmap API without supporting this codec.
   new ImageLoader(raceManager).load(url,receive,undefined,failed)
 })
 return texture
}

// Warm each shared image only once. Keep loader updates and cancellation
// responsive when uploads consume more than a frame on a slower device.
export async function uploadRaceTextures(scene,renderer,progress){
 if(!renderer.initTexture)return
 const textures=new Set()
 function collect(texture){
   if(texture?.userData?.prewarm)textures.add(texture)
 }
 collect(scene.environment)
 scene.traverse(o=>{
   collect(o.material?.map)
   collect(o.material?.normalMap)
   for(const uniform of Object.values(o.material?.uniforms??{}))collect(uniform?.value)
 })
 let start=performance.now(),done=0
 for(const texture of textures){
   renderer.initTexture(texture)
   done++
   if(done<textures.size&&performance.now()-start>=5){
     await progress(82+Math.floor(8*done/textures.size),'Uploading textures · '+done+' / '+textures.size)
     start=performance.now()
   }
 }
}
