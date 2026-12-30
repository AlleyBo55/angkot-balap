import * as T from 'three'
import fleetNormals from './fleet-normals.json' with {type:'json'}
import {meshBytes} from './meshBytes.js'

// tools/fleet_normals.py samples the unrounded Blender quads. Recomputing
// these from the millimetre mesh introduces ripples in the reflected sky.
// The optional distant wheels follow the paint vertices in both packs.
export function curvedNormals(geo,body){
 const bytes=meshBytes(fleetNormals[body]),stride=bytes.length/3
 const count=geo.attributes.position.count
 if(!Number.isInteger(stride)||count>stride)throw Error('Invalid normals for '+body)
 const result=new Float32Array(count*3)
 let u=0,v=0
 for(let i=0;i<count;i++){
   // Sign-extend the accumulated 12-bit octahedral coordinates.
   const hi=bytes[2*stride+i]
   u=(u+bytes[i]+((hi&15)<<8))<<20>>20
   v=(v+bytes[stride+i]+((hi>>4)<<8))<<20>>20
   let x=u,y=v
   const z=2047-Math.abs(x)-Math.abs(y)
   if(z<0){
     x+=x<0?-z:z
     y+=y<0?-z:z
   }
   const inv=1/Math.sqrt(x*x+y*y+z*z)
   result[i*3]=x*inv
   result[i*3+1]=y*inv
   result[i*3+2]=z*inv
 }
 geo.setAttribute('normal',new T.BufferAttribute(result,3))
}

// Traffic panels already have authored normals. Reduce 8-bit stair steps
// within each indexed panel, with the weight falling to zero at 8 degrees.
// A fixed centre weight keeps the edges of small stampings in place.
function polishPanels(geo){
 const normal=geo.attributes.normal.array,faces=geo.index.array
 const sum=new Float32Array(normal.length)
 const cutoff=1/(1-Math.cos(8*Math.PI/180))
 for(let i=0;i<faces.length;i+=3){
   let a=faces[i+2]*3
   for(let j=i;j<i+3;j++){
     const b=faces[j]*3
     const dot=normal[a]*normal[b]+normal[a+1]*normal[b+1]+normal[a+2]*normal[b+2]
     const weight=1-(1-dot)*cutoff
     if(weight>0){
       for(let k=0;k<3;k++){
         sum[a+k]+=normal[b+k]*weight
         sum[b+k]+=normal[a+k]*weight
       }
     }
     a=b
   }
 }
 for(let i=0;i<normal.length;i++)normal[i]+=sum[i]/8
 geo.normalizeNormals()
}

const traffic=new Set(['AvanzaG','GranMax','RoofWagon','LightCab','DieselCab','Perjalanan'])
export function smoothFittings(geo,name){
 const bumper=name==='Bumper02'||name.startsWith('Bumper-')
 if(!bumper&&!traffic.has(name))return
 geo.normalizeNormals()
 if(!bumper)polishPanels(geo)

 // Weld highlights across tangent splits, keeping hard creases and
 // traffic swatches distinct. Bumpers are already smooth but use flat
 // colour bands per row. Interpolate these at shared corners instead.
 const {position:p,normal,color}=geo.attributes
 const seams=new Map(),groups=[]
 const n=new T.Vector3(),other=new T.Vector3()
 const minDot=bumper ? .9999 : Math.cos(20*Math.PI/180)
 const next=new Int32Array(p.count).fill(-1)
 for(let i=0;i<p.count;i++){
   const x=Math.round(p.getX(i)*1000),y=Math.round(p.getY(i)*1000),z=Math.round(p.getZ(i)*1000)
   if(name==='GranMax'&&Math.abs(x)===829&&y===696){
     // A single door edge spans both wheel arches. Use the same tangent
     // at every T-junction, from the neighbouring widths in traffic.py.
     // The valance returns are double-sided and have opposite winding.
     const slope=((829-821)/(696-644)+(831-829)/(810-696))*.5
     const side=Math.sign(normal.getX(i))
     n.set(side,-slope*side*Math.sign(x),0).normalize()
     normal.setXYZ(i,n.x,n.y,n.z)
     continue
   }
   const key=(x*65536+y)*65536+z
   const first=seams.get(key)
   if(first===undefined){
     seams.set(key,i)
     continue
   }
   if(!bumper&&(color.getX(i)!==color.getX(first)||color.getY(i)!==color.getY(first)||color.getZ(i)!==color.getZ(first)))continue
   if(n.fromBufferAttribute(normal,i).dot(other.fromBufferAttribute(normal,first))<minDot)continue
   if(next[first]<0)groups.push(first)
   next[i]=next[first]
   next[first]=i
 }
 const target=bumper?color:normal
 for(const first of groups){
   n.set(0,0,0)
   let count=0
   for(let i=first;i>=0;i=next[i]){
     n.add(other.fromBufferAttribute(target,i))
     count++
   }
   if(bumper)n.divideScalar(count)
   else n.normalize()
   for(let i=first;i>=0;i=next[i])target.setXYZ(i,n.x,n.y,n.z)
 }
}
