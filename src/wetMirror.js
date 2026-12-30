import * as T from 'three'

// Traffic, storefronts and the player use layer zero. Road receivers
// live on layer 2, which the reflected camera never sees. There is no
// recursion, framebuffer feedback or per-material visibility walk.
export function wetMirror(renderer,scene,view,quality){
 const air=quality.climate
 if(!air.wet)return null
 const low=quality.tier==='low',mid=quality.mobile||quality.tier==='balanced'
 const hdr=renderer.extensions?.has('EXT_color_buffer_float')
 // Keep the existing pixel budget, sharing it between axes in portrait
 // as well as landscape. A fixed 16:9 target stretches vertical detail
 // across only 144 texels on a portrait phone.
 const width=low?256:mid?384:quality.tier==='ultra'?896:608
 const budget=width*Math.floor(width*.5625)
 const target=new T.WebGLRenderTarget(width,Math.floor(width*.5625),{
   type:hdr?T.HalfFloatType:T.UnsignedByteType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 const eye=new T.PerspectiveCamera()
 eye.name='Puddle camera'
 const plane=new T.Plane(),axis=new T.Vector3(),foot=new T.Vector3(),look=new T.Vector3()
 const clip=new T.Vector4(),corner=new T.Vector4(),last=new T.Vector3()
 const binding=air.planar={
   sheet:{value:target.texture},sheetMatrix:{value:new T.Matrix4()},sheetGain:{value:0}}
 view.layers.enable(2)
 // Only wheels sharing the same axle jig can use the simpler mesh.
 const axles=[]
 function addAxles(wheels){
   if(wheels?.proxy)axles.push({mesh:wheels.mesh,proxy:wheels.proxy,original:null})
 }
 let next=0,ready=false,back=false,aspect=16/9
 function expose(dt,point,reverse,skip,stagger,idle=false){
   next-=dt
   if(skip||quality.pressure===2&&(quality.auto||low||mid)){binding.sheetGain.value=0;ready=false;return false}
   const moved=last.distanceToSquared(view.position)
   const current=Math.max(.45,Math.min(2.3,view.aspect))
   // Ignore small viewport fluctuations from mobile browser chrome.
   const resize=Math.abs(current-aspect)>.024
   if(!resize&&ready&&back===reverse&&moved<12&&(next>.0001||stagger&&next>-.021))return false
   next=(idle?.15:low?1/12:mid?1/17:1/25)*(1+(quality.pressure||0)*.66)
   back=reverse
   const slope=point.grade||0
   axis.set(-Math.cos(point.a)*slope,1,-Math.sin(point.a)*slope).normalize()
   foot.set(point.x,point.y||0,point.z)
   plane.setFromNormalAndCoplanarPoint(axis,foot)
   const h=plane.distanceToPoint(view.position)
   if(h<.09){binding.sheetGain.value=0;ready=false;return false}
   if(resize){
     aspect=current
     const columns=Math.floor(Math.sqrt(budget*aspect))
     target.setSize(columns,Math.floor(budget/columns))
   }
   last.copy(view.position)
   eye.position.copy(last).addScaledVector(axis,-2*h)
   look.set(0,0,-1).applyQuaternion(view.quaternion).reflect(axis).add(eye.position)
   eye.up.set(0,1,0).applyQuaternion(view.quaternion).reflect(axis)
   eye.lookAt(look)
   eye.updateMatrixWorld()
   eye.aspect=view.aspect
   eye.fov=view.fov+4
   eye.far=low?68:mid?94:132
   eye.updateProjectionMatrix()
   // Oblique near plane clips terrain under the bridge. Rotate it with
   // the road tangent, so piers and the railway cannot cut into the deck.
   plane.constant+=.034
   plane.applyMatrix4(eye.matrixWorldInverse)
   clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant)
   const p=eye.projectionMatrix.elements
   corner.set(Math.sign(clip.x)/p[0],Math.sign(clip.y)/p[5],-1,(1+p[10])/p[14])
   clip.multiplyScalar(2/clip.dot(corner))
   p[2]=clip.x;p[6]=clip.y;p[10]=clip.z+1;p[14]=clip.w
   eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert()
   ready=false
   binding.sheetGain.value=0
   binding.sheetMatrix.value.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)
   const prior=renderer.getRenderTarget?.()??null,shadows=renderer.shadowMap.autoUpdate
   for(const a of axles){a.original=a.mesh.geometry;a.mesh.geometry=a.proxy}
   try{
     renderer.shadowMap.autoUpdate=false
     renderer.setRenderTarget(target)
     renderer.render(scene,eye)
     binding.sheetGain.value=1
     ready=true
   }finally{
     for(const a of axles)a.mesh.geometry=a.original
     renderer.setRenderTarget(prior)
     renderer.shadowMap.autoUpdate=shadows
   }
   return true
 }
 return {addAxles,expose,close(){target.dispose()}}
}
