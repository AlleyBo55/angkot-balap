import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {course} from '../server/verify.js'
import {track} from '../src/sim.js'
import {wetMirror} from '../src/wetMirror.js'
import {stormFront} from '../src/storm.js'
import {skylineSplats} from '../src/splats.js'
import survey from '../src/kotaSurvey.json' with {type:'json'}

const road=track(course('bekasi-kota'))
const point=road.at(2430)
const foot=new T.Vector3(point.x,point.y,point.z)
const along=new T.Vector3(Math.cos(point.a),point.grade,Math.sin(point.a))
const normal=new T.Vector3(-along.x*point.grade,1,-along.z*point.grade).normalize()

function mirrorRig(){
 const scene=new T.Scene(),view=new T.PerspectiveCamera(65,16/9,.1,400)
 view.position.copy(foot).addScaledVector(normal,3)
 view.lookAt(foot.clone().addScaledVector(along,22))
 const previous={},quality={tier:'low',pressure:0,climate:{wet:1}}
 const renderer={
   target:previous,shadowMap:{autoUpdate:true},calls:0,
   getRenderTarget(){return this.target},
   setRenderTarget(target){this.target=target},
   render(world,camera){
     assert.equal(world,scene)
     assert.equal(this.target.texture,quality.climate.planar.sheet.value)
     assert.equal(this.shadowMap.autoUpdate,false)
     this.camera=camera
     this.calls++
     if(this.fail)throw Error('reflection failed')
   }
 }
 const mirror=wetMirror(renderer,scene,view,quality)
 return {renderer,quality,previous,view,mirror,...quality.climate.planar}
}

test('wet reflection follows the ramp and clips the underside without sampling its own receiver',()=>{
 const {renderer,previous,view,mirror,sheetMatrix}=mirrorRig()
 assert.ok(mirror.expose(0,point,false))
 const eye=renderer.camera
 assert.ok(view.layers.isEnabled(2)&&!eye.layers.isEnabled(2)&&eye.layers.isEnabled(0))
 assert.ok(eye.position.distanceTo(foot.clone().addScaledVector(normal,-3))<1e-7)
 // In WebGL homogeneous clip space z + w is negative behind the near plane.
 for(const metres of [10,48])for(const offset of [-.1,.1]){
   const p=foot.clone().addScaledVector(along,metres).addScaledVector(normal,offset)
   const clip=new T.Vector4(p.x,p.y,p.z,1).applyMatrix4(sheetMatrix.value)
   assert.ok(clip.w>0)
   assert.equal(Math.sign(clip.z+clip.w),Math.sign(offset))
 }
 assert.equal(renderer.target,previous)
 assert.equal(renderer.shadowMap.autoUpdate,true)
 mirror.close()
})

test('mirror restores render state after failure, throttles, and refreshes after pressure or reversal',()=>{
 const {renderer,previous,quality,mirror,sheetGain,view}=mirrorRig()
 const original={},proxy={},mesh={geometry:original}
 mirror.addAxles({mesh,proxy})
 const draw=renderer.render.bind(renderer)
 renderer.render=(...args)=>{assert.equal(mesh.geometry,proxy);draw(...args)}
 renderer.fail=true
 assert.throws(()=>mirror.expose(0,point,false),/reflection failed/)
 assert.equal(mesh.geometry,original)
 assert.equal(renderer.target,previous)
 assert.equal(renderer.shadowMap.autoUpdate,true)
 assert.equal(sheetGain.value,0)
 renderer.fail=false
 assert.ok(mirror.expose(0,point,false))
 assert.equal(mesh.geometry,original)
 assert.equal(mirror.expose(.001,point,false),false)
 assert.ok(mirror.expose(.001,point,true))
 quality.pressure=2
 assert.equal(mirror.expose(.2,point,true),false)
 assert.equal(sheetGain.value,0)
 assert.equal(renderer.calls,3)
 quality.pressure=0
 assert.ok(mirror.expose(0,point,true))
 assert.equal(sheetGain.value,1)
 view.position.copy(foot)
 assert.equal(mirror.expose(.2,point,true),false)
 assert.equal(sheetGain.value,0)
 mirror.close()
})

test('rotating the viewport redirects the existing mirror budget to the long edge',()=>{
 const {mirror,view,sheet,renderer}=mirrorRig()
 const original=sheet.value
 for(const aspect of [16/9,9/16,1,2.1]){
   view.aspect=aspect
   assert.ok(mirror.expose(.001,point,false),'refresh on orientation change')
   assert.equal(sheet.value,original)
   const {width,height}=sheet.value.image
   assert.ok(width*height<=256*144)
   assert.ok(Math.abs(width/height-aspect)<.02)
   assert.equal(renderer.camera.aspect,aspect)
   assert.equal(mirror.expose(.001,point,false),false)
 }
 mirror.close()
})

test('storm cells stay anchored on rewind and reduced motion suppresses debris, rotation and flashes',()=>{
 for(const reduce of [false,true]){
   const scene=new T.Scene(),sky=new T.Mesh(),quality={tier:'high',pressure:0}
   const sun=new T.DirectionalLight(),fill=new T.HemisphereLight()
   scene.fog=new T.FogExp2()
   const tick=stormFront(scene,sky,{deckHeight:{value:point.y}},quality,sun,fill,reduce)
   const funnel=scene.getObjectByName('Puting beliung'),leaves=scene.getObjectByName('Daun')
   const {seconds,flash}=funnel.material.uniforms
   tick(2.78,road,2430)
   assert.equal(seconds.value,reduce?0:2.78)
   assert.equal(flash.value>0,!reduce)
   for(const light of [sun,fill]){
     if(reduce)assert.equal(light.intensity,1)
     else assert.ok(light.intensity>1)
   }
   assert.equal(!!leaves,!reduce)
   const cells=funnel.geometry.attributes.cell.array.slice()
   assert.ok(funnel.geometry.instanceCount>0&&cells.every(Number.isFinite))
   const count=leaves?.geometry.instanceCount
   quality.pressure=1
   tick(5,road,1310)
   assert.notDeepEqual(funnel.geometry.attributes.cell.array,cells)
   assert.equal(sun.intensity,1)
   assert.equal(fill.intensity,1)
   if(leaves)assert.ok(leaves.geometry.instanceCount<count)
   tick(2.78,road,2430)
   assert.deepEqual(funnel.geometry.attributes.cell.array,cells)
 }
})

test('Kota splats use measured depth, share stable samples on mobile and fade in at the crest',()=>{
 const scene=new T.Scene()
 scene.fog=new T.FogExp2()
 skylineSplats(scene,{key:'kalimalang'},{})
 assert.equal(scene.children.length,0)
 const base=road.at(survey.origin)
 const ordered=survey.points.slice().sort((a,b)=>b[2]-a[2])
 for(const mobile of [false,true]){
   const show=skylineSplats(scene,road,{tier:'high',mobile,climate:{mist:mobile}})
   const cloud=scene.children.at(-1),step=mobile?2:1
   const {centre,sigma}=cloud.geometry.attributes
   assert.equal(cloud.geometry.instanceCount,Math.ceil(ordered.length/step))
   assert.ok(sigma.array.every(n=>n>0&&Number.isFinite(n)))
   for(let i=0;i<centre.count;i++){
     const dx=centre.getX(i)-base.x,dz=centre.getZ(i)-base.z
     const depth=dx*Math.cos(base.a)+dz*Math.sin(base.a)
     assert.ok(Math.abs(depth-ordered[i*step][2])<.001)
   }
   show(2440)
   assert.equal(cloud.visible,false)
   show(2700)
   assert.ok(cloud.visible)
   assert.equal(cloud.material.uniforms.strength.value,mobile?.15:1)
 }
})

test('a stopped vehicle refreshes reflected traffic at a lower rate until the camera moves',()=>{
 const {mirror,renderer,view}=mirrorRig()
 mirror.expose(0,point,false,false,false,true)
 assert.equal(mirror.expose(.1,point,false,false,false,true),false)
 view.position.x+=4
 assert.equal(mirror.expose(.01,point,false,false,false,false),true)
 assert.equal(renderer.calls,2)
 mirror.close()
})
