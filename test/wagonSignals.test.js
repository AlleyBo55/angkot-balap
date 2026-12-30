import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {signals} from '../src/signals.js'
import {lights} from '../src/nightTraffic.js'

test('both wagon slots place instances on the tall red and amber lenses as the car turns',()=>{
 const scene=new T.Scene(),fleet=Array.from({length:9},()=>new T.Group())
 const traffic=fleet.map((m,i)=>({d:i,braking:i===2||i===6,signal:i===2?-1:i===6?1:0,crush:[0,0,0,0]}))
 const race={t:.1,racers:[{d:0}],traffic}
 const update=signals(scene,race,[],fleet)
 for(const i of [2,6]){
   fleet[i].rotation.y=.21*i
   fleet[i].position.set(i,1.5,-10*i)
 }
 update()
 const geo=scene.children[0].geometry,attr=geo.attributes.lamp
 assert.equal(geo.instanceCount,6)
 for(let j=0;j<6;j++){
   const index=j<3?2:6
   const pos=new T.Vector3().fromBufferAttribute(attr,j).applyMatrix4(fleet[index].matrix.clone().invert())
   const amber=attr.getW(j)
   // Measured vertical bounds from pillarLamp in tools/traffic.py.
   if(amber){
     assert.ok(pos.y>1.318&&pos.y<1.424)
     assert.equal(Math.sign(pos.x),traffic[index].signal)
     assert.ok(pos.z>lights.RoofWagon[5])
   }else{
     assert.ok(pos.y>1.432&&pos.y<1.733)
     assert.ok(Math.abs(pos.z-lights.RoofWagon[5])<1e-4)
   }
 }
 traffic[6].crush[3]=1
 update()
 assert.equal(geo.instanceCount,4)
 race.t=.5
 update()
 assert.equal(geo.instanceCount,3)
})
