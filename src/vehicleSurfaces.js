import * as T from 'three'

// One footprint per chassis, shared by all liveries. The soft body occlusion
// ends inside the quad. Contact at the actual tyre centres stays much darker.
const footprints=new Map()
export function contactPatch(key,w,h,axles){
 if(!footprints.has(key)){
   const width=128,height=256,data=new Uint8Array(width*height*4)
   const smooth=T.MathUtils.smoothstep
   for(let j=0;j<height;j++)for(let i=0;i<width;i++){
     const x=Math.abs((i+.5)/width-.5),z=(.5-(j+.5)/height)
     const a=Math.max(0,x-.212),b=Math.max(0,Math.abs(z)-.266)
     const corner=Math.hypot(a,b)
     let opacity=(1-smooth(corner,.023,.232))*.75
     for(const [track,axle] of axles){
       const r=Math.hypot((x*w-track)/.24,(z*h-axle)/.29)
       opacity+=(1-opacity)*(1-smooth(r,.22,1.54))
     }
     data[(i+j*width)*4+3]=Math.round(opacity*255)
   }
   const map=new T.DataTexture(data,width,height)
   map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
   map.generateMipmaps=true;map.needsUpdate=true
   footprints.set(key,map)
 }
 const patch=new T.Mesh(new T.PlaneGeometry(w,h),
   new T.MeshBasicMaterial({map:footprints.get(key),transparent:true,depthWrite:false}))
 patch.rotation.x=-Math.PI/2;patch.position.y=.026
 return patch
}

// A single mipmapped material sample used across the fleet. Vertical water
// trails and road spray stay attached to the steel as the suspension moves.
let grime
export function roadFilm(){
 if(grime)return grime
 const size=256,pixels=new Uint8Array(size*size*4)
 let seed=29158
 const rand=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
 for(let i=0;i<pixels.length;i+=4){
   pixels[i]=rand()*255
   pixels[i+1]=0
   pixels[i+2]=rand()**15*235
   pixels[i+3]=0
 }
 for(let k=0;k<470;k++){
   const x=Math.floor(rand()*size),y=Math.floor(rand()*size)
   const run=12+Math.floor(rand()*107),density=rand()*183
   for(let t=0;t<run;t++){
     const j=(x+((y+t)%size)*size)*4
     pixels[j+1]=Math.max(pixels[j+1],density*(1-t/run))
   }
 }
 // Cloud the clearcoat with overlapping, feathered, tileable dust patches.
 for(let k=0;k<870;k++){
   const x=Math.floor(rand()*size),y=Math.floor(rand()*size)
   const w=3+Math.floor(rand()*21),h=2+Math.floor(rand()*10)
   const density=rand()*85
   for(let t=-h;t<=h;t++)for(let i=-w;i<=w;i++){
     const j=4*((x+i+size)%size+((y+t+size)%size)*size)+3
     const f=Math.max(0,1-(i*i/(w*w)+t*t/(h*h)))
     pixels[j]=Math.min(255,pixels[j]+density*f*f)
   }
 }
 grime=new T.DataTexture(pixels,size,size)
 grime.wrapS=grime.wrapT=T.RepeatWrapping
 grime.magFilter=T.LinearFilter;grime.minFilter=T.LinearMipmapLinearFilter
 grime.generateMipmaps=true;grime.needsUpdate=true
 return grime
}

// Prism ribs behind a continuous outer lens. Attenuate each frequency as
// the part recedes to prevent sparkles in distant cars and mirror views.
export const lensPattern=`
 float reflector(vec2 uv){
   vec2 mask=1.-smoothstep(vec2(.28),vec2(.64),fwidth(uv));
   vec2 facet=cos(6.2831853*uv)*mask;
   float sparkle=max(0.,facet.x+facet.y-1.);
   return .92+.14*facet.x+.05*facet.y+.42*sparkle*sparkle;
 }
`
