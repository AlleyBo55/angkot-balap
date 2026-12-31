import * as T from 'three'
import models from './bekasi-meshes.json'
import {meshBytes} from './meshBytes.js'
import {smoothFittings} from './vehicleNormals.js'
const cache=new Map()
// A swatch occurs thousands of times per Blender pack. The conversion to
// linear light is separable and identical for each 8-bit channel.
const swatch=Float32Array.from({length:256},(_,i)=>new T.Color().setRGB(i/255,0,0,T.SRGBColorSpace).r)
export function geometry(name,source=models){
 if(cache.has(name))return cache.get(name)
 const bytes=meshBytes(source[name])
 const view=new DataView(bytes.buffer),count=view.getUint16(0,true)
 const pos=new Float32Array(count*3),norm=new Float32Array(count*3),rgb=new Float32Array(count*3)
 for(let i=0;i<count;i++){
   const off=i*12+2
   for(let j=0;j<3;j++){
     pos[i*3+j]=view.getInt16(off+j*2,true)*.001
     norm[i*3+j]=view.getInt8(off+6+j)/127
     rgb[i*3+j]=swatch[bytes[off+9+j]]
   }
 }
 // The three Gerobak wheel cylinders share end planes at x = ±.477
 // and ±.571. Recess each tyre cap by 10 mm, the chrome rim by 5 mm
 // and the wheel centre by 2 mm. Leave both banks of spokes in place.
 if(name==='Gerobak')for(let i=0;i<pos.length;i+=3){
   const x=pos[i],cap=Math.abs(x)-.524
   if(Math.abs(Math.abs(cap)-.047)>.0005)continue
   const radius=Math.hypot(pos[i+1]-.37,pos[i+2]-.23)
   const recess=Math.abs(radius-.369)<.001?.01:
     Math.abs(radius-.334)<.001?.005:Math.abs(radius-.294)<.001?.002:0
   pos[i]-=Math.sign(cap*x)*recess
 }
 const geo=new T.BufferGeometry()
 for(const [key,value] of [['position',pos],['normal',norm],['color',rgb]])geo.setAttribute(key,new T.BufferAttribute(value,3))
 geo.setIndex(new T.BufferAttribute(new Uint16Array(bytes.buffer,2+12*count),1))
 const lenses=source.lensRanges?.[name]
 if(lenses){
   const glass=new Uint8Array(count)
   for(const [start,end] of lenses)glass.fill(1,start,end)
   geo.setAttribute('lampGlass',new T.BufferAttribute(glass,1))
 }
 smoothFittings(geo,name)
 geo.userData.shared=true;cache.set(name,geo)
 return geo
}
export function model(name,instances,source=models){
 const geo=geometry(name,source)
 const mat=new T.MeshPhongMaterial({vertexColors:true,shininess:36,specular:0x353535})
 const mesh=instances?new T.InstancedMesh(geo,mat,instances.length):new T.Mesh(geo,mat)
 if(instances){
   const dummy=new T.Object3D(),shade=new T.Color()
   instances.forEach(({x,z,a,turn=0,tint,y=.045,scale},i)=>{
     if(scale)dummy.scale.fromArray(scale)
     else dummy.scale.setScalar(1)
     dummy.position.set(x,y,z);dummy.rotation.y=-a-Math.PI/2+turn
     dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix)
     if(tint)mesh.setColorAt(i,shade.set(tint))
   })
 }
 mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true
 return mesh
}
export function lightRig(scene,shadows=false){
 scene.add(new T.HemisphereLight(0xe0efff,0xab998a,1.76))
 const sun=new T.DirectionalLight(0xffe2b9,2.26)
 sun.position.set(-40,53,14);scene.add(sun,sun.target)
 if(shadows){
   sun.castShadow=true
   Object.assign(sun.shadow.camera,{left:-44,right:44,top:44,bottom:-44,near:1,far:155})
   sun.shadow.camera.updateProjectionMatrix()
   sun.shadow.mapSize.set(1536,1536)
   sun.shadow.bias=-.00034;sun.shadow.normalBias=.028
   sun.shadow.intensity=.89
 }
 return sun
}
