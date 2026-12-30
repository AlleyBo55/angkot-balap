import * as T from 'three'
import {registration} from './vehicleVariant.js'

// One sheet of stamped plates for the whole grid. Two columns of twelve.
export const plateSlots=24
const cw=512,ch=160,columns=2,rows=12,height=2048
const styles={public:['#eeb51d','#15150f'],white:['#e9eae6','#15171a'],black:['#15171b','#eceee9']}
let sheet
function rivet(g,x,y){
 const shade=g.createRadialGradient?.(x-2,y-2,1,x,y,8)
 if(shade?.addColorStop){
   shade.addColorStop(0,'#f5f3ea');shade.addColorStop(.6,'#8e8b80');shade.addColorStop(1,'#2c2a25')
   g.fillStyle=shade
 }else g.fillStyle='#8e8b80'
 g.beginPath();g.arc(x,y,7,0,Math.PI*2);g.fill()
}
export function plateSheet(){
 if(sheet)return sheet
 const canvas=document.createElement('canvas')
 canvas.width=cw*columns;canvas.height=height
 const g=canvas.getContext('2d')
 for(let i=0;i<plateSlots;i++){
   const {text,date,style}=registration(i),[ground,ink]=styles[style]
   const x=i%columns*cw,y=Math.floor(i/columns)*ch
   g.fillStyle=ground;g.fillRect(x,y,cw,ch)
   g.strokeStyle=ink;g.lineWidth=5;g.strokeRect(x+9,y+9,cw-18,ch-18)
   g.textAlign='center';g.textBaseline='middle'
   // A pressed edge on the letters: light below, dark above, then the ink.
   for(const [dx,dy,c] of [[1.5,2,style==='black'?'#00000099':'#ffffff88'],[-1.5,-2,'#00000055'],[0,0,ink]]){
     g.fillStyle=c
     g.font='bold 92px "Arial Narrow",Arial,sans-serif'
     g.fillText(text,x+cw/2+dx,y+66+dy,cw-66)
     g.font='bold 32px Arial,sans-serif'
     g.fillText(date,x+cw/2+dx,y+130+dy,160)
   }
   // Dried spray along the lower lip.
   for(let k=0;k<70;k++){
     const u=(Math.sin(k*91.7+i*17)*43758.5453)%1,v=(Math.sin(k*37.3+i*5)*24634.63)%1
     g.fillStyle='#4a371f'+(k%3?'16':'2c')
     g.fillRect(x+Math.abs(u)*cw,y+ch-6-Math.abs(v)**2*70,3+Math.abs(v)*16,2+Math.abs(u)*5)
   }
   rivet(g,x+34,y+34);rivet(g,x+cw-34,y+34)
 }
 sheet=new T.CanvasTexture(canvas)
 sheet.colorSpace=T.SRGBColorSpace
 sheet.anisotropy=8
 return sheet
}
export const plateCell=index=>{
 const i=index%plateSlots
 return new T.Vector4(i%columns/columns,1-Math.floor(i/columns)*ch/height,1/columns,ch/height)
}
// Position within the plate runs left to right and top to bottom. Inset by a
// texel so neighbouring registrations stay out of the smaller mip levels.
export const plateInk=`
 uniform sampler2D plateMap;
 uniform vec4 plateAt;
 vec3 plateInk(vec2 q,vec2 dx,vec2 dy){
   vec2 s=vec2(plateAt.z,-plateAt.w);
   return textureGrad(plateMap,plateAt.xy+clamp(q,.012,.988)*s,dx*s,dy*s).rgb;
 }
`
export function plateUniforms(shader,index){
 shader.uniforms.plateMap={value:plateSheet()}
 shader.uniforms.plateAt={value:plateCell(index)}
}

// Several lamp assemblies carry a modelled registration. Find its backing by
// the exporter's yellow swatches and keep the bounds with the geometry.
export function platePanel(geometry){
 if(geometry.userData.plate!==undefined)return geometry.userData.plate
 const {position:p,color:c}=geometry.attributes
 let l=9,r=-9,b=9,t=-9,z=0,n=0
 for(let i=0;i<p.count;i++){
   const red=c.getX(i),green=c.getY(i),blue=c.getZ(i)
   if(red<.63||red>.86||green<.31||green>.5||blue>.045)continue
   l=Math.min(l,p.getX(i));r=Math.max(r,p.getX(i))
   b=Math.min(b,p.getY(i));t=Math.max(t,p.getY(i))
   z+=p.getZ(i);n++
 }
 return geometry.userData.plate=n<12?null:{box:new T.Vector4(l,b,r,t),z:z/n}
}
