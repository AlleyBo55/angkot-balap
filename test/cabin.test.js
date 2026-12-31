import test from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import * as T from 'three'
import {cars} from '../src/sim.js'
import {fitCabin} from '../src/cabin.js'
import {fit,buildFleet} from '../src/fleet.js'

// Exercise the actual Cabin.blend export and the game's decoder.
const {outputFiles}=await build({stdin:{
 contents:"import {geometry} from './src/models.js';import pack from './src/interior-meshes.json';export const cabin=geometry('Cabin',pack)",
 resolveDir:process.cwd()},bundle:true,platform:'node',format:'cjs',write:false})
const packed={exports:{}}
Function('module',outputFiles[0].text)(packed)
const source=packed.exports.cabin
const make=()=>new T.Mesh(source,new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide}))

test('standard cabin preserves the original driver mesh and uses one shared draw for fittings',()=>{
 const copy=source.clone(),stock=new Set()
 for(const car of cars){
   const cab=make(),card=car.id.startsWith('JAK')
   fitCabin(cab,car,{tier:'low'})
   fitCabin(cab,car)
   const part=cab.children[0]
   assert.equal(cab.children.length,1)
   assert.equal(part.material,cab.material)
   assert.ok(part.geometry.userData.shared)
   assert.ok(part.geometry.index.count/3<750)
   assert.equal(part.geometry.groups.length,0)
   assert.ok(!part.geometry.index.array.some(i=>i>=part.geometry.attributes.position.count))
   for(const a of Object.values(part.geometry.attributes))assert.ok(a.array.every(Number.isFinite))
   assert.equal(part.geometry.attributes.cabinPart.array.includes(5),card)
   assert.equal(part.geometry.attributes.cabinPart.array.includes(7),!card)
   assert.equal(part.geometry,fitCabin(make(),car).children[0].geometry)
   assert.equal(fitCabin(make(),car,{player:false}).children.length,0)
   stock.add(part.geometry)
 }
 assert.equal(stock.size,7)
 for(const key of ['position','normal','color'])assert.deepEqual(source.attributes[key].array,copy.attributes[key].array)
})

test('the interior cowl blocks the grille on every fitted body without breaking through the glass',()=>{
 const ray=new T.Raycaster()
 for(const body of new Set(cars.map(c=>c.body))){
   const car=cars.find(c=>c.body===body),cab=fitCabin(make(),car)
   const form=fit(car).cabin
   const shell=new T.Mesh(buildFleet(car,true).paint,cab.material)
   for(const x of [-.81,-.44,0,.44,.81]){
     ray.set(new T.Vector3(x,1.035,-1.61),new T.Vector3(0,0,-1))
     const contact=ray.intersectObject(cab.children[0])[0]
     assert.ok(contact&&contact.distance<.8,body+' cowl '+x)
   }
   // Test the entire leading edge against the windscreen rake.
   const p=cab.children[0].geometry.attributes.position
   for(let i=0;i<p.count;i++){
     if(p.getZ(i)>-1.87||p.getY(i)<1.16)continue
     const pos=new T.Vector3().fromBufferAttribute(p,i).multiply(new T.Vector3(...form.slice(0,3)))
     pos.add(new T.Vector3(...form.slice(3)))
     ray.set(new T.Vector3(pos.x,pos.y,-.5),new T.Vector3(0,0,-1))
     const wall=ray.intersectObject(shell)[0]
     assert.ok(wall&&pos.z>wall.point.z,body+' front at '+p.getX(i))
   }
 }
})

test('material customizations retain the dome light and the shared texture',()=>{
 const modes=[]
 for(const id of ['K02','JAK22']){
   const cab=make()
   cab.material.onBeforeCompile=s=>{s.uniforms.dome={value:true}}
   cab.material.customProgramCacheKey=()=> 'existing-light'
   fitCabin(cab,cars.find(c=>c.id===id))
   const shader={...T.ShaderLib.phong,uniforms:{}}
   cab.material.onBeforeCompile(shader)
   assert.ok(shader.uniforms.dome.value&&shader.uniforms.cabinFilm.value.isDataTexture)
   assert.match(cab.material.customProgramCacheKey(),/^existing-light/)
   assert.match(shader.fragmentShader,/float worn=/)
   modes.push(shader.uniforms)
 }
 assert.equal(modes[0].cabinFilm.value,modes[1].cabinFilm.value)
 assert.deepEqual(modes.map(m=>m.patina.value.y),[0,1])
})

test('cowl follows the shell damage vector, with isolated materials and an undamaged default',()=>{
 const uniforms=[]
 for(const index of [0,1]){
   const crush={value:new T.Vector4(0,0,0,0)}
   const mesh=fitCabin(make(),cars[index],{},index?crush:undefined)
   const shader={...T.ShaderLib.phong,uniforms:{}}
   mesh.material.onBeforeCompile(shader)
   assert.equal(shader.uniforms.cabinCrush.value.length(),0)
   if(index)assert.equal(shader.uniforms.cabinCrush,crush)
   uniforms.push(shader.uniforms.cabinCrush)
   crush.value.set(.62,0,0,0)
 }
 assert.deepEqual(uniforms.map(u=>u.value.x),[0,.62])
})
