import * as T from 'three'

// One linear tile for the entire fleet. Each texel spans 2 mm on the
// projection plane. Keep slopes (RG), polish (B) and flakes (A) together
// so distant paint filters to a smooth surface in one texture lookup.
let tile
export function paintTexture(){
 if(tile)return tile
 const n=256,bytes=new Uint8Array(n*n*4),height=new Float32Array(n*n)
 let state=0x538c729a
 const noise=()=>(state=Math.imul(state,1664525)+1013904223>>>0)/4294967296
 const index=(x,y)=>(x&255)+((y&255)<<8)
 for(let i=0;i<height.length;i++){
   height[i]=noise()
   bytes[i*4+3]=noise()*256
 }
 // Sparse hairlines from washing the panel. Carry both ends across the
 // repeat boundary before differentiating the height field.
 const lines=new Float32Array(n*n)
 for(let k=0;k<43;k++){
   const x=noise()*n,y=noise()*n,run=8+noise()*38,angle=noise()*Math.PI
   const dx=Math.cos(angle),dy=Math.sin(angle),depth=.24+.74*noise()
   for(let t=0;t<run;t+=.5){
     const u=x+t*dx,v=y+t*dy,ix=Math.floor(u),iy=Math.floor(v)
     const a=depth*4*(t/run)*(1-t/run)
     for(let j=0;j<2;j++)for(let i=0;i<2;i++){
       const p=index(ix+i,iy+j)
       lines[p]=Math.max(lines[p],a*(1-Math.abs(ix+i-u))*(1-Math.abs(iy+j-v)))
     }
   }
 }
 for(let i=0;i<height.length;i++)height[i]-=1.65*lines[i]
 const at=(x,y)=>height[index(x,y)]
 // A slower, continuous variation in the polish survives minification
 // after the fine relief disappears. Both fields wrap on the same period.
 const cloud=Float32Array.from({length:256},()=>noise()-.5)
 const sample=(x,y)=>cloud[(x&15)+((y&15)<<4)]
 const mix=(a,b,t)=>a+(b-a)*t
 const encode=x=>Math.max(0,Math.min(255,Math.round(127.5+255*x)))
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const i=index(x,y),u=x>>4,v=y>>4,a=(x&15)/16,b=(y&15)/16
   const haze=mix(mix(sample(u,v),sample(u+1,v),a),mix(sample(u,v+1),sample(u+1,v+1),a),b)
   bytes[i*4]=encode(.34*(at(x-1,y)-at(x+1,y))+.12*(at(x-2,y)-at(x+2,y)))
   bytes[i*4+1]=encode(.34*(at(x,y-1)-at(x,y+1))+.12*(at(x,y-2)-at(x,y+2)))
   bytes[i*4+2]=encode(.52*haze+.27*(height[i]-.5)+1.16*lines[i])
 }
 tile=new T.DataTexture(bytes,n,n)
 tile.name='Fleet enamel • normal XY, roughness, flake'
 tile.wrapS=tile.wrapT=T.RepeatWrapping
 tile.minFilter=T.LinearMipmapLinearFilter
 tile.magFilter=T.LinearFilter
 tile.generateMipmaps=true
 tile.needsUpdate=true
 return tile
}

export const paintRelief=`
 uniform sampler2D finishMap;
 // The same oblique projection crosses the bonnet, door and roof. UVs
 // stay on the undamaged shell, independent of paint seams and camera.
 const vec3 finishU=vec3(.93,0.,.86),finishV=vec3(-.36,1.,.41);
 vec4 readFinish(vec3 metres,vec2 offset){
   vec2 uv=vec2(dot(metres,finishU),dot(metres,finishV))/.512+offset;
   vec2 dx=dFdx(uv),dy=dFdy(uv);
   float span=max(max(abs(dx.x),abs(dx.y)),max(abs(dy.x),abs(dy.y)));
   if(span>=.088)return vec4(0.);
   vec4 value=textureGrad(finishMap,uv,dx,dy)-.5;
   return value*vec4(.042,.042,.16,1.)*(1.-smoothstep(.022,.088,span));
 }
 vec3 finishSlope(vec2 slope){
   return finishU*slope.x+finishV*slope.y;
 }
`
