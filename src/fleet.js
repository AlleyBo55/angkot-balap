import {van} from './vehicles/espass.js'
import {classic} from './vehicles/st100.js'
import {futura} from './vehicles/futura.js'
import {apv} from './vehicles/apv.js'
import {long,kapsul} from './vehicles/kijang.js'
import {modern} from './vehicles/granmax.js'
import fleet from './fleet-meshes.json' with {type:'json'}
import kijang from './kijang-meshes.json' with {type:'json'}
import transit from './transit-meshes.json' with {type:'json'}

import * as T from 'three'
import {meshBytes} from './meshBytes.js'

const parts={...fleet,...kijang,...transit}

// Fixed-point meshes exported from FleetRefined.blend. The paint shader uses
// negative U for the roof and an encoded UV centre to spin distant wheels.
export const fit=car=>parts[car.body]
function unpack(source,channel){
 const binary=meshBytes(source[channel])
 const data=new DataView(binary.buffer),n=data.getUint16(0,true)
 const pos=new Float32Array(n*3),uv=new Float32Array(n*2),tint=new Float32Array(n*3)
 let j=2
 for(let i=0;i<n;i++){
   for(let k=0;k<3;k++,j+=2)pos[3*i+k]=data.getInt16(j,true)*.001
   if(channel==='trim'||channel==='simple'){
     for(let k=0;k<3;k++)tint[3*i+k]=(binary[j++]/255)**2
   }else{
     const u=data.getInt16(j,true)/10032,v=data.getInt16(j+2,true)/10032
     j+=4
     const light=binary[j++]/200
     tint[i*3]=tint[i*3+1]=tint[i*3+2]=light
     if(channel==='wheel'){
       const [front,rear,y]=source.axis
       uv[i*2]=u+2*(u<.5?front:rear)
       uv[i*2+1]=v+2*(1254-y)
     }else{
       uv[i*2]=u;uv[i*2+1]=v
     }
   }
 }
 // Some trim packs have odd byte offsets. Read them with DataView, and
 // release the original encoded vertex and index payload after unpacking.
 const idx=new Uint16Array((data.byteLength-j)/2)
 for(let i=0;i<idx.length;i++,j+=2)idx[i]=data.getUint16(j,true)
 return {pos,tint,uv,idx}
}
function build(source,channel,extra){
 const data=unpack(source,channel)
 if(extra){
   const other=unpack(source,extra),base=data.pos.length/3
   for(const key of ['pos','tint','uv','idx']){
     const a=data[key],b=other[key]
     const merged=key==='idx'?new Uint32Array(a.length+b.length):new Float32Array(a.length+b.length)
     merged.set(a);merged.set(b,a.length)
     if(key==='idx')for(let i=a.length;i<merged.length;i++)merged[i]+=base
     data[key]=merged
   }
 }
 const mesh=new T.BufferGeometry()
 mesh.setAttribute('position',new T.BufferAttribute(data.pos,3))
 mesh.setAttribute('color',new T.BufferAttribute(data.tint,3))
 mesh.setAttribute('uv',new T.BufferAttribute(data.uv,2))
 mesh.setIndex(new T.BufferAttribute(data.idx,1))
 return mesh
}
export function buildFleet(car,detailed){
 const source=parts[car.body]
 const buffers={paint:build(source,'paint',!detailed&&'wheel'),
                hardware:build(source,'trim',!detailed&&'simple')}
 coach[car.body].prepare?.(buffers,car.body,detailed,source)
 return buffers
}

// Each family owns its stock UV atlas and mirror socket. prepare runs once
// per cached geometry, finish per shell, after the standard material hooks.
export const coach={van,classic,futura,apv,long,kapsul,modern}
