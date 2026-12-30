import * as T from 'three'
import {tumble} from './tumble.js'
import {glow} from './graphics.js'
import {model} from './models.js'
import meshes from './roadworks-meshes.json'

// A 440 m visibility window can only meet one work zone at a time.
export function worksite(scene,r){
 const root=new T.Group()
 scene.add(root)
 const obj=new T.Object3D(),batches=new Map()
 if(!r.zones.length)return ()=>{}
 const beacons=[-1,1].map(side=>{
   const lamp=glow('#ffad31',1.36,.8);root.add(lamp)
   return {lamp,side}
 })
 const slots=new Map()
 for(const part of r.zones[0].items)slots.set(part.name,1+(slots.get(part.name)||0))
 for(const [name,count] of slots){
   const mesh=model(name,Array.from({length:count},()=>({x:0,z:0,a:0})),meshes)
   mesh.frustumCulled=false
   mesh.material.specular.setHex(0x201814)
   mesh.material.shininess=16
   batches.set(name,mesh);root.add(mesh)
 }
 const bodies=new WeakMap()
 let active=null,moving=false
 return ()=>{
   const p=r.racers[0]
   const zone=r.zones.find(z=>z.d-p.d<318&&z.d-p.d>-122)
   root.visible=!!zone
   if(!zone){active=null;return}
   for(const {lamp,side} of beacons)lamp.material.opacity=.1+Math.max(0,Math.sin(r.t*8)*side)*.88
   if(active===zone&&!moving&&!zone.items.some(o=>o.hit&&!bodies.has(o.hit)))return
   active=zone;moving=false
   for(const mesh of batches.values())mesh.count=0
   for(const o of zone.items){
     const mesh=batches.get(o.name)
     let d=o.d,x=o.x,lift=0,body
     if(o.hit){
       if(!bodies.has(o.hit))bodies.set(o.hit,tumble(o))
       body=bodies.get(o.hit).advance(r.t-o.hit.t)
       d-=body.pos.z+body.restOffset.z
       x+=body.pos.x+body.restOffset.x
       lift=body.pos.y+body.restOffset.y
       if(!body.stopped)moving=true
     }
     const loc=r.track.at(d,x)
     obj.position.set(loc.x,(loc.y||0)+lift+.006,loc.z)
     obj.rotation.set(Math.atan(loc.grade||0),-loc.a-Math.PI/2,0,'YXZ')
     if(body)obj.quaternion.multiply(body.rotation)
     if(o.name==='RoadArrow'&&o.side<0)obj.rotateY(Math.PI)
     obj.updateMatrix()
     if(o.name==='RoadArrow')for(const {lamp,side} of beacons){
       lamp.position.set(side*.584,2.565,0).applyMatrix4(obj.matrix)
     }
     mesh.setMatrixAt(mesh.count++,obj.matrix)
   }
   for(const mesh of batches.values())mesh.instanceMatrix.needsUpdate=true
 }
}
