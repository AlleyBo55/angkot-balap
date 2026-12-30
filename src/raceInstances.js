import * as T from 'three'

// Contact patches differ only in their dimensions and opacity masks. Copy the
// source alpha bytes into separate layers so the mip levels never bleed across
// chassis. The original transforms stay on the vehicles for suspension/tumbles.
function contactInstances(scene,vehicles){
 const maps=[...new Set(vehicles.map(m=>m.userData.contact.material.map))]
 const {width,height}=maps[0].image
 const stride=width*height
 const data=new Uint8Array(stride*maps.length)
 maps.forEach(({image},i)=>{
   for(let j=0;j<stride;j++)data[i*stride+j]=image.data[j*4+3]
 })
 const masks=new T.DataArrayTexture(data,width,height,maps.length)
 masks.format=T.RedFormat
 masks.magFilter=T.LinearFilter
 masks.minFilter=T.LinearMipmapLinearFilter
 masks.generateMipmaps=true
 masks.needsUpdate=true
 const base=new T.PlaneGeometry()
 const layers=new T.InstancedBufferAttribute(new Uint8Array(vehicles.length),1)
 base.setAttribute('footprint',layers.setUsage(T.DynamicDrawUsage))
 const mat=new T.MeshBasicMaterial({color:0,transparent:true,depthWrite:false})
 mat.onBeforeCompile=shader=>{
   shader.uniforms.axleMasks={value:masks}
   shader.vertexShader='attribute float footprint; varying vec3 patchUV;\n'+shader.vertexShader.replace(
     '#include <uv_vertex>','#include <uv_vertex>\n patchUV=vec3(uv,footprint);')
   shader.fragmentShader='uniform highp sampler2DArray axleMasks; varying vec3 patchUV;\n'+shader.fragmentShader.replace(
     '#include <map_fragment>','diffuseColor.a*=texture(axleMasks,patchUV).r;')
 }
 mat.addEventListener('dispose',()=>masks.dispose())
 const packed=new T.InstancedMesh(base,mat,vehicles.length)
 packed.name='Fleet contact patches'
 packed.renderOrder=-1 // below spray, lamp halos and road markings
 packed.frustumCulled=false
 packed.instanceMatrix.setUsage(T.DynamicDrawUsage)
 scene.add(packed)
 const matrix=new T.Matrix4()
 const rows=vehicles.map(model=>{
   const patch=model.userData.contact
   patch.layers.disableAll()
   const {width,height}=patch.geometry.parameters
   return {model,patch,size:new T.Vector3(width,height,1),layer:maps.indexOf(patch.material.map)}
 })
 return ()=>{
   let count=0
   for(const {model,patch,size,layer} of rows){
     if(!model.visible||!patch.visible)continue
     patch.updateWorldMatrix(true,false)
     layers.setX(count,layer)
     packed.setMatrixAt(count++,matrix.copy(patch.matrixWorld).scale(size))
   }
   packed.count=count
   packed.visible=count>0
   layers.needsUpdate=packed.instanceMatrix.needsUpdate=true
 }
}

// The player keeps its own contact shadow and detailed wheels so a directional
// probe can hide the whole vehicle. The main camera can combine compact wheels
// from opponents and traffic using the same factory geometry and rim finish.
export function raceInstances(scene,models,traffic){
 const vehicles=models.slice(1).concat(traffic)
 const contacts=vehicles.length?contactInstances(scene,vehicles):()=>{}
 const groups=new Map()
 const capacity=vehicles.reduce((n,m)=>n+m.userData.wheels.mesh.count,0)
 for(const model of traffic){
   const {stock,mesh}=model.userData.wheels
   if(!stock||groups.has(stock))continue
   const wheels=new T.InstancedMesh(stock,mesh.material,capacity)
   wheels.name='Fleet wheels'
   wheels.visible=false
   wheels.layers.set(1)
   wheels.frustumCulled=false
   wheels.receiveShadow=mesh.receiveShadow
   wheels.instanceMatrix.setUsage(T.DynamicDrawUsage)
   scene.add(wheels)
   groups.set(stock,{wheels,first:null})
 }
 const frustum=new T.Frustum(),matrix=new T.Matrix4()
 const hidden=[]
 function append(batch,mesh){
   hidden.push(mesh)
   mesh.visible=false
   for(let i=0;i<mesh.count;i++){
     mesh.getMatrixAt(i,matrix)
     batch.setMatrixAt(batch.count++,matrix.premultiply(mesh.matrixWorld))
   }
 }
 function wheels(camera){
   frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   for(const model of vehicles){
     if(!model.visible)continue
     const mesh=model.userData.wheels.mesh
     const group=groups.get(mesh.geometry)
     if(!group||!mesh.visible||mesh.castShadow||mesh.instanceColor||
        !mesh.material.defines?.WHEEL_FINISH||!mesh.material.color.equals(group.wheels.material.color))continue
     mesh.updateWorldMatrix(true,false)
     if(!frustum.intersectsObject(mesh))continue
     // Leave singletons in place. A second vehicle makes the upload worthwhile.
     if(!group.first){group.first=mesh;continue}
     const batch=group.wheels
     if(!batch.visible){
       batch.visible=true
       batch.count=0
       append(batch,group.first)
       batch.instanceMatrix.needsUpdate=true
     }
     append(batch,mesh)
   }
 }
 function restore(){
   for(const mesh of hidden)mesh.visible=true
   hidden.length=0
   for(const group of groups.values()){
     group.first=null
     group.wheels.visible=false
   }
 }
 return {contacts,wheels,restore}
}
