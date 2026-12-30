import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {pose,seatOnRoad} from '../src/crash.js'
import {contactPatch} from '../src/vehicleSurfaces.js'
import {raceInstances} from '../src/raceInstances.js'

function grid(){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,2,.08,320)
 camera.layers.enable(1)
 camera.updateMatrixWorld()
 const stock=new T.CylinderGeometry(.336,.336,.18,12)
 function vehicle(x,z,heavy=false){
   const body=new T.Group(),radius=heavy?.403:.317
   const material=new T.MeshStandardMaterial()
   material.defines.WHEEL_FINISH=1
   const pivots=[]
   for(const s of [-1,1])for(const axle of heavy?[-1.5,1.5,1.5]:[-1.25,1.25]){
     pivots.push({x:.78*s,z:axle,turn:s<0?Math.PI:0})
   }
   const mesh=new T.InstancedMesh(stock,material,pivots.length)
   body.scale.set(.88,.91,.976)
   const a=radius/.336,scale=body.scale
   const basis=new T.Matrix4().makeScale(a/scale.x,a/scale.y,a/scale.z)
   const contact=contactPatch(heavy?'test-six':'test-four',heavy?3.03:2.85,heavy?7.28:5.52,[[.78,-1.25],[.78,1.25]])
   body.userData={paint:{userData:{crush:{value:new T.Vector4()},odometer:{}}},
     contact,wheels:{mesh,radius,basis,stock,matrix:new T.Matrix4(),pivots}}
   body.add(contact,mesh)
   body.position.set(x,0,z)
   scene.add(body)
   return body
 }
 const hero=vehicle(0,-4),rival=vehicle(-2,-12),van=vehicle(2,-13),truck=vehicle(0,-28,true)
 const batch=raceInstances(scene,[hero,rival],[van,truck])
 const shadows=scene.getObjectByName('Fleet contact patches')
 const pool=scene.getObjectByName('Fleet wheels')
 return {batch,camera,hero,rival,van,truck,shadows,pool}
}

function close(a,b){
 for(let i=0;i<16;i++)assert.ok(Math.abs(a.elements[i]-b.elements[i])<.00001,'matrix element '+i)
}
test('the footprint layer follows the actual wheelbase, suspension and bridge pose',()=>{
 const {batch,hero,rival,van,truck,shadows}=grid()
 const original=rival.userData.contact
 assert.ok(hero.userData.contact.layers.isEnabled(0))
 assert.ok(!original.layers.isEnabled(0))
 const shader={vertexShader:T.ShaderLib.basic.vertexShader,fragmentShader:T.ShaderLib.basic.fragmentShader,uniforms:{}}
 shadows.material.onBeforeCompile(shader)
 const masks=shader.uniforms.axleMasks.value
 assert.deepEqual([masks.format,masks.image.width,masks.image.height,masks.image.depth],[T.RedFormat,128,256,2])
 for(const [layer,model] of [rival,truck].entries()){
   const source=model.userData.contact.material.map.image.data
   const expected=source.filter((_,i)=>i%4===3)
   assert.deepEqual(masks.image.data.subarray(layer*expected.length,(layer+1)*expected.length),expected)
 }
 pose(rival,{pitch:.017,roll:-.033,yaw:.18,d:2434.5,crush:[0,0,0,0],lift:.01})
 seatOnRoad(rival,{a:-.72,y:8.2,grade:.044})
 batch.contacts()
 const matrix=new T.Matrix4()
 shadows.getMatrixAt(0,matrix)
 close(matrix,original.matrixWorld.clone().scale(new T.Vector3(2.85,5.52,1)))
 const layers=shadows.geometry.attributes.footprint
 assert.deepEqual([...layers.array],[0,0,1])
 // A rollover hides only its own shadow. Traffic beyond the visible
 // road span must not leave marks behind after its slot is recycled.
 original.visible=false;van.visible=false
 batch.contacts()
 assert.equal(shadows.count,1)
 assert.equal(layers.getX(0),1)
 truck.visible=false;batch.contacts()
 assert.equal(shadows.visible,false)
 let released=0
 masks.addEventListener('dispose',()=>released++)
 shadows.material.dispose()
 assert.equal(released,1)
})

test('pooled wheels preserve fractional steering, body counter-rotation, damage and source pivots',()=>{
 const {batch,camera,hero,rival,van,truck,pool}=grid()
 const world=new T.Matrix4(),local=new T.Matrix4()
 for(const t of [0,.5,1,1.5,2]){
   const q={d:100+.2*t,pitch:.02,roll:-.024,yaw:-.09,steer:.07*t,crush:[.7,.12,.19,0],lift:.012}
   for(const m of [rival,van,truck]){
     m.position.y=0;m.rotation.set(0,.32,0)
     pose(m,q,.84)
     seatOnRoad(m,{a:.84,y:2.5,grade:.036})
   }
   batch.wheels(camera)
   assert.ok(hero.userData.wheels.mesh.visible)
   assert.ok(pool.visible&&!pool.layers.isEnabled(0))
   assert.equal(pool.count,14)
   let slot=0
   for(const m of [rival,van,truck]){
     const wheels=m.userData.wheels.mesh
     assert.ok(!wheels.visible)
     for(let i=0;i<wheels.count;i++){
       pool.getMatrixAt(slot++,world)
       wheels.getMatrixAt(i,local)
       close(world,local.premultiply(wheels.matrixWorld))
     }
   }
   batch.restore()
   assert.ok(!pool.visible)
   assert.ok([rival,van,truck].every(m=>m.userData.wheels.mesh.visible))
 }
})

test('singletons, shadow casters, alternate rims, tinted finishes and offscreen wheels keep independent draws',()=>{
 const {batch,camera,rival,truck,pool}=grid()
 truck.visible=false
 const mesh=rival.userData.wheels.mesh
 const original=mesh.geometry
 for(const condition of ['castShadow','lod','tint','frustum']){
   mesh.castShadow=condition==='castShadow'
   mesh.geometry=condition==='lod'?new T.BoxGeometry():original
   mesh.material.color.setHex(condition==='tint'?0xb3b1a9:0xffffff)
   rival.position.z=condition==='frustum'?15:-10
   batch.wheels(camera)
   assert.ok(!pool.visible&&mesh.visible,condition)
   batch.restore()
 }
})
