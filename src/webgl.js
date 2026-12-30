import {qualityPlan} from './quality.js'
// Both the diagnostic and Three request the same canvas and attributes.
// This matters on mobile browsers with a small WebGL context limit.
export const graphicsOptions={alpha:true,antialias:qualityPlan().tier==='high',powerPreference:'high-performance'}
let canvas
export function gameCanvas(){
 if(!canvas){
   canvas=document.createElement('canvas')
   canvas.addEventListener?.('webglcontextlost',event=>{
     event.preventDefault()
     window.dispatchEvent(new CustomEvent('angkot-graphics-error',{detail:'lost'}))
   })
 }
 return canvas
}

export function checkGraphics(surface=gameCanvas()){
 try{
   const gl=surface.getContext('webgl2',graphicsOptions)
   if(!gl)return {state:'blocked'}
   if(gl.isContextLost())return {state:'lost'}
   const hdr=!!gl.getExtension('EXT_color_buffer_float')
   const depth=gl.getInternalformatParameter(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,gl.SAMPLES)||[]
   const color=gl.getInternalformatParameter(gl.RENDERBUFFER,hdr?gl.RGBA16F:gl.SRGB8_ALPHA8,gl.SAMPLES)||[]
   const samples=Math.max(0,...color.filter(n=>n<=4&&depth.includes(n)))
   return {state:'ready',hdr,samples}
 }catch{return {state:'blocked'}}
}
