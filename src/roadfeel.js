import * as T from 'three'

// Damped travel of the chase rig after a hit, measured in seconds. The
// positive direction is the struck side. Braking carries the rig forward.
export function recoil(hit,age){
 if(!hit||age<0||age>.88)return 0
 return hit.force*Math.exp(-6.3*age)*Math.sin(19*age)
}

// All six racers and the moving traffic share one circular tyre-mark buffer.
// World-space samples come from the actual steering and suspension matrices.
export function rubber(scene){
 const max=512
 const geo=new T.PlaneGeometry(1,1,10,1).rotateX(-Math.PI/2)
 const color=[]
 for(let i=0;i<geo.attributes.position.count;i++){
   const value=[.055,.019,.016,.033,.016,.014,.016,.033,.016,.019,.055][i%11]
   color.push(value,value,value*1.14)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(color,3))
 const scorch=new T.MeshBasicMaterial({transparent:true,opacity:.55,vertexColors:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
 const tracks=new T.InstancedMesh(geo,scorch,max)
 tracks.count=0
 tracks.instanceMatrix.setUsage(T.DynamicDrawUsage)
 tracks.frustumCulled=false
 tracks.visible=false
 scene.add(tracks)
 const state=new WeakMap(),point=new T.Vector3(),matrix=new T.Matrix4(),segment=new T.Object3D()
 let cursor=0
 return (body,q,t,skidding)=>{
   const wheels=body.userData.wheels
   if(!wheels)return
   if(!skidding||q.v<1||q.lift>.075){
     const pair=state.get(body)
     if(pair)pair.t=-1
     return
   }
   let pair=state.get(body)
   if(!pair){
     pair={t:-1,last:wheels.pivots.map(()=>new T.Vector3())}
     state.set(body,pair)
   }
   body.updateMatrix()
   for(let i=0;i<wheels.pivots.length;i++){
     if(wheels.pivots[i].z<0)continue
     wheels.mesh.getMatrixAt(i,matrix)
     point.setFromMatrixPosition(matrix).applyMatrix4(body.matrix)
     const tail=pair.last[i],dx=point.x-tail.x,dz=point.z-tail.z
     const dy=body.userData.roadHeight===undefined?0:point.y-tail.y
     const span=Math.hypot(dx,dz)
     if(t-pair.t<.16&&pair.t>=0&&span<8){
       if(span<.3)continue
       segment.position.set((point.x+tail.x)*.5,(body.userData.roadHeight===undefined?0:point.y-wheels.radius-.5*dy)+.016,(point.z+tail.z)*.5)
       segment.rotation.set(-Math.atan2(dy,span),Math.atan2(dx,dz),0,'YXZ')
       segment.scale.set(wheels.radius*.58,1,span+.01)
       segment.updateMatrix()
       tracks.setMatrixAt(cursor,segment.matrix)
       cursor=(cursor+1)%max
       tracks.count=Math.min(max,tracks.count+1)
       tracks.instanceMatrix.needsUpdate=true
       tracks.visible=true
     }
     tail.copy(point)
   }
   pair.t=t
 }
}
