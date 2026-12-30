import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {smokeTile} from '../src/fire.js'
import {tyreSmoke} from '../src/tyreSmoke.js'

function setup({key='kalimalang',x=0,wet=0,night=false,tier='high',model,traffic=[],vehicles=[]}={}){
 const p={d:305,x,v:34,car:0,halfWidth:.8,normalLoad:1,crush:[0,0,0,0]}
 const track={key,length:3000,at:(x,z,out)=>Object.assign(out,{x,y:0,z,a:0})}
 const race={t:5,track,racers:[p],traffic}
 const scene=new T.Scene(),quality={tier,climate:{wet,night}}
 const draw=tyreSmoke(scene,race,quality,[model],vehicles)
 const mesh=scene.getObjectByName('Tyre smoke'),g=mesh.geometry
 return {scene,p,race,quality,draw,mesh,g,...g.attributes}
}

test('an outside wheel raises grit only on the dirt side of the current road',()=>{
 const {draw,p,race,g,axis,origin,mesh}=setup({x:-5.7})
 assert.equal(mesh.material.uniforms.grain.value,smokeTile())
 draw(.032)
 assert.ok(g.instanceCount>0)
 for(let i=0;i<g.instanceCount;i++){
   assert.ok(axis.getZ(i)>0&&origin.getZ(i)<p.x)
 }
 p.d+=32;p.x=5.7;draw(.032)
 assert.equal(g.instanceCount,0,'raised Kalimalang kerb')
 race.track.key='pekayon-circuit';draw(.032)
 assert.ok(g.instanceCount>0,'the same position is dirt on Pekayon Raya')
 race.track.key='bekasi-kota';p.d=2290;draw(.032)
 assert.equal(g.instanceCount,0,'flyover deck')
})

test('roadworks contribute loose material only inside the signed taper',()=>{
 const {draw,p,race,g,axis}=setup({key:'bekasi-kota',x:3.6})
 race.zones=[{d:p.d,side:1}]
 draw(.032)
 assert.ok(g.instanceCount>0&&axis.getZ(0)>0)
 p.x=-3.6;p.d+=12;draw(.032)
 assert.equal(g.instanceCount,0)
 p.x=3.6;p.d+=56;draw(.032)
 assert.equal(g.instanceCount,0)
})

test('brake smoke follows scaled outer hubs, negative slip and load',()=>{
 const model=new T.Group()
 model.scale.set(.9,1,1.1)
 model.userData.wheels={pivots:[{x:.84,z:-1},{x:-.71,z:1.4},{x:.89,z:1.4}]}
 const {draw,p,pulse,origin,g}=setup({model})
 p.braking=true;p.tyreSlip=-.08
 draw(.021)
 assert.equal(g.instanceCount,2)
 const light=pulse.getY(1)
 assert.ok(Math.abs(origin.getX(1)-(p.d-1.4*1.1))<.00002)
 assert.ok(Math.abs(origin.getZ(1)-.89*.9)<.00001)
 p.tyreSlip=-.13;draw(.021)
 const hard=pulse.getY(g.instanceCount-1)
 assert.ok(hard>light)
 p.normalLoad=.36;draw(.021)
 assert.ok(pulse.getY(g.instanceCount-1)<hard)
 p.normalLoad=0;draw(.6)
 assert.equal(g.instanceCount,0)
 p.normalLoad=1;p.tyreSlip=-.015;draw(.1)
 assert.equal(g.instanceCount,0,'ordinary rolling drag')
 p.tyreSlip=-.13;p.v=3;draw(.1)
 assert.equal(g.instanceCount,0,'near stop')
})

test('outside spray carries more load and a broken lamp stops lighting existing drops',()=>{
 const {draw,p,g,axis,origin,pulse}=setup({night:true,wet:1})
 p.sideAccel=13;p.braking=true
 draw(.021)
 assert.ok(origin.getZ(0)<0&&origin.getZ(1)>0)
 assert.ok(pulse.getY(0)>pulse.getY(1))
 assert.ok(axis.getX(0)>0&&axis.getX(1)>0)
 p.crush[2]=.9;draw(0)
 assert.ok(axis.getX(0)===0&&axis.getX(1)>0)
 p.braking=false;draw(0)
 assert.ok(axis.getX(1)<.5&&g.instanceCount===2)
})

test('adaptive pressure thins one shared draw and restores it without new buffers',()=>{
 const {draw,scene,quality,g,origin}=setup({wet:1})
 const buffer=origin.array
 for(const [pressure,max] of [[0,18],[1,11],[2,6],[0,18]]){
   quality.pressure=pressure
   for(let i=0;i<32;i++)draw(1/60)
   assert.ok(g.instanceCount>=max-2&&g.instanceCount<=max)
   assert.equal(g.attributes.origin.array,buffer)
   assert.equal(scene.children.length,1)
 }
})

test('nearby dry traffic shares the batch and yields its budget on low',()=>{
 const q={v:31,d:315,x:-5.67},model=new T.Group()
 const {draw,g,quality}=setup({traffic:[q],vehicles:[model]})
 draw(1/60,true)
 assert.ok(g.instanceCount>0&&g.instanceCount<=2)
 quality.tier='low';draw(1/60,true)
 assert.equal(g.instanceCount,0)
 quality.tier='high';model.visible=false;draw(1/60,true)
 assert.equal(g.instanceCount,0)
})

test('opposing traffic leaves water behind and a motorbike has one narrow wake',()=>{
 const q={v:29,d:316,x:3.4,dir:-1,lean:Math.PI,type:'bike'}
 const {draw,g,origin}=setup({traffic:[q],wet:.93,tier:'low'})
 draw(1/60,true)
 assert.equal(g.instanceCount,1)
 assert.ok(origin.getX(0)>q.d+.62&&Math.abs(origin.getZ(0)-q.x)<.00001)
})
