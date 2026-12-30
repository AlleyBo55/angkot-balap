import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {fragments} from '../src/fragments.js'
import {chassis,contact} from '../src/contact.js'
import {cars} from '../src/sim.js'

function fixture(){
 const van=(car,x,d,v)=>chassis({car,x,d,v,lean:0,halfWidth:.81,halfLength:2,mass:1})
 const racers=[van(4,.1,10,46),van(0,.93,13.95,12)]
 const race={t:20,racers,track:{at:(d,x)=>({x:-x,z:d,a:Math.PI/2})}}
 const scene=new T.Scene(),step=fragments(scene,race)
 assert.ok(contact(race,...racers))
 return {step,race,panels:scene.getObjectByName('Torn panels'),glass:scene.getObjectByName('Lens fragments')}
}

test('a hard strike transfers the two paint colors and tumbles fragments in world space',()=>{
 const {step,race,panels,glass}=fixture()
 const state=JSON.stringify(race)
 step(0)
 assert.ok(panels.visible&&glass.visible)
 const tint=new T.Color(),pose=new T.Matrix4()
 for(const [i,q] of race.racers.entries()){
   panels.getColorAt(i,tint)
   assert.equal(tint.getHex(),new T.Color(cars[q.car].color).getHex())
 }
 panels.getMatrixAt(0,pose)
 const initial=pose.clone()
 assert.ok(pose.elements[12]<0&&Math.abs(pose.elements[14]-12)<.1)
 step(.04)
 panels.getMatrixAt(0,pose)
 assert.ok(pose.elements[14]>initial.elements[14])
 assert.notEqual(pose.elements[0],initial.elements[0])
 let rebounded=false
 for(let i=0;i<170;i++){
   const y=pose.elements[13]
   step(1/120)
   panels.getMatrixAt(0,pose)
   const next=pose.elements[13]
   assert.ok(next>=.015&&pose.elements.every(Number.isFinite))
   if(y<.19&&next>y+.004)rebounded=true
 }
 assert.ok(rebounded)
 assert.equal(JSON.stringify(race),state)
})

test('minor contacts stay clean and repeated heavy strikes reuse a bounded pool',()=>{
 const {step,race,panels,glass}=fixture()
 const heavy=race.hit
 race.hit={...heavy,force:.22}
 step(.017)
 assert.equal(panels.count+glass.count,0)
 for(let i=0;i<18;i++){
   race.hit={...heavy}
   step(.033)
 }
 assert.equal(panels.count,panels.instanceMatrix.count)
 assert.equal(glass.count,glass.instanceMatrix.count)
 for(let i=0;i<150;i++)step(1/60)
 assert.equal(panels.visible||glass.visible,false)
})
