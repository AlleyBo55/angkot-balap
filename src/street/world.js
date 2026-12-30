import {hospital,planting} from './avenue.js'
import {district} from '../city.js'
import {tuning as C,station,delta} from './motion.js'

// Re-use the actual Ahmad Yani districts. Rigidly align the endpoint tangent
// and centre with the start. World coordinates never accumulate lap offsets.
export function loopSpace(road){
 const start=road.at(C.start),end=road.at(C.start+C.length)
 function shift(from,to){
   const a=to.a-from.a,c=Math.cos(a),s=Math.sin(a)
   const x=to.x-c*from.x+s*from.z,z=to.z-s*from.x-c*from.z
   return {a,c,s,x,z}
 }
 const forward=shift(start,end),back=shift(end,start),identity={a:0,c:1,s:0,x:0,z:0}
 const shiftFor=d=>d<C.start?back:d>=C.start+C.length?forward:identity
 function at(d,offset=0,p={}){
   road.at(station(d),offset,p)
   const mat=shiftFor(d),x=p.x,z=p.z
   p.x=mat.x+mat.c*x-mat.s*z;p.z=mat.z+mat.s*x+mat.c*z;p.a+=mat.a
   return p
 }
 return {at,shiftFor}
}
export async function blocks(scene,road,space,quality,progress){
 const chunks=[]
 for(let d=C.start;d<C.start+C.length;d+=120){
   const group=district(road,d/120,false,quality)
   hospital(group);planting(group,road,d)
   // The collision solver replaces these two decorative streams. Their
   // hidden instance buffers never need to advance with the street clock.
   for(const name of ['Perjalanan','MotorBebek']){
     const m=group.getObjectByName(name)
     if(m)m.visible=false
   }
   group.traverse(o=>{
     if(!o.geometry?.attributes.roadFinish)return
     const mat=o.material,compile=mat.onBeforeCompile,key=mat.customProgramCacheKey()
     mat.customProgramCacheKey=()=>key+'-street-loop'
     mat.onBeforeCompile=function(shader,...rest){
       compile.call(this,shader,...rest)
       shader.vertexShader=shader.vertexShader.replace('surfacePos=position;','surfacePos=(modelMatrix*vec4(position,1.)).xyz;')
     }
   })
   chunks.push({d:d+60,group});scene.add(group)
   await progress(chunks.length,C.length/120)
 }
 return d=>{
   for(const chunk of chunks){
     const distance=delta(chunk.d,d),g=chunk.group
     g.visible=distance>=-96&&distance<=(quality.tier==='low'?270:358)
     if(!g.visible)continue
     const transform=space.shiftFor(d+distance)
     if(chunk.transform!==transform){
       chunk.transform=transform
       g.rotation.y=-transform.a;g.position.set(transform.x,0,transform.z);g.updateMatrix()
     }
   }
 }
}
