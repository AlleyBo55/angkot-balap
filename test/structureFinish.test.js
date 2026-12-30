import assert from 'node:assert/strict'
import test from 'node:test'
import {ShaderLib,Texture,TextureLoader} from 'three'
import {structureFinish,surfaceMaps} from '../src/structureFinish.js'

function finish(model,kind,wet){
 const {vertexShader,fragmentShader}=ShaderLib[model]
 const shader={uniforms:{},vertexShader,fragmentShader}
 structureFinish(shader,kind,wet)
 return shader
}

test('architectural finishes share two maps and wait for both before using relief',t=>{
 const loads=[]
 t.mock.method(TextureLoader.prototype,'load',(path,ready)=>{
   const texture=new Texture()
   loads.push(()=>{texture.image={width:768,height:512};ready(texture)})
   return texture
 })
 surfaceMaps()
 surfaceMaps()
 assert.equal(loads.length,2)
 const {wallReady}=finish('phong','iron',1).uniforms
 assert.equal(wallReady.value,0)
 loads[1]()
 assert.equal(wallReady.value,0)
 loads[0]()
 assert.equal(wallReady.value,1)
 const types=['concrete','painted','glass','shop','tile','shutter','iron','brick','clay']
 for(const model of ['lambert','phong']){
   const base=finish(model,'concrete',0)
   for(const kind of types){
     const shader=finish(model,kind,.87)
     // Switching finishes or the rain level must not compile a variant.
     assert.equal(shader.vertexShader,base.vertexShader)
     assert.equal(shader.fragmentShader,base.fragmentShader)
     const {wallColour,wallRelief,wallResponse,wallGain}=shader.uniforms
     assert.equal(wallColour.value,base.uniforms.wallColour.value)
     assert.equal(wallRelief.value,base.uniforms.wallRelief.value)
     assert.equal(wallGain.value.w,.87)
     assert.ok(wallResponse.value.x>0&&wallResponse.value.y>0)
     assert.equal(wallResponse.value.w,Number(kind==='glass'),kind)
   }
   assert.equal(base.fragmentShader.match(/textureGrad\(wall/g)?.length,2)
   assert.match(base.fragmentShader,/reflectedLight\.indirectDiffuse\*=wallAO/)
 }
})

test('office glazing, shop artwork, wet tiles and porous brick use distinct responses',()=>{
 const material=kind=>finish('lambert',kind,1).uniforms
 assert.ok(material('shop').wallResponse.value.z<material('glass').wallResponse.value.z)
 assert.ok(material('tile').wallResponse.value.y>material('brick').wallResponse.value.y)
 assert.ok(material('painted').wallResponse.value.x<material('concrete').wallResponse.value.x)
})
