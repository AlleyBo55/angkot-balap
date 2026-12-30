import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {battleFx} from '../src/battleFx.js'

function fixture(reduced=false){
 const scene=new T.Scene(),quality={tier:'high'}
 // A road facing north checks that both the decals and jets use its basis.
 const r={t:3,racers:[{d:100,x:2},{d:116,x:-2}],crates:[],mines:[],vortices:[],battleHits:[],
   track:{at(d,x,out){out.a=-Math.PI/2;out.x=x;out.z=-d;return out}}}
 const draw=battleFx(scene,r,quality,reduced)
 const signs=scene.getObjectByName('Power-up beacons'),plates=scene.getObjectByName('Pressure mines')
 const g=scene.getObjectByName('Battle trails').geometry
 const points=()=>g.attributes.position.array.slice(0,2*g.drawRange.count)
 return {scene,r,quality,draw,signs,plates,g,points}
}
const types=['vortex','mines','ram']
function matrixAt(mesh,i){const m=new T.Matrix4();mesh.getMatrixAt(i,m);return m}

test('pickups share one draw and project each symbol over the correct lane',()=>{
 const {scene,r,draw,signs}=fixture()
 r.crates=types.map((kind,i)=>({kind,x:i*3-3,d:120+i*30,taken:false}))
 r.crates.push({kind:'ram',d:112,x:0,taken:true},{kind:'mines',x:0,d:90},{kind:'vortex',x:1,d:420})
 draw()
 assert.deepEqual(scene.children.filter(o=>o.visible),[signs])
 assert.equal(signs.count,6)
 const buffer=signs.instanceMatrix.array
 for(let i=0;i<3;i++){
   const q=r.crates[i],j=i*2+1
   const glyph=matrixAt(signs,j),road=matrixAt(signs,j-1)
   const center=new T.Vector3().setFromMatrixPosition(glyph)
   const marking=new T.Vector3(0,.32,0).applyMatrix4(road)
   assert.equal(signs.geometry.attributes.beacon.getX(j),i)
   assert.equal(center.x,q.x);assert.equal(center.z,-q.d)
   assert.ok(center.y>1&&center.y<2.5)
   assert.ok(Math.abs(marking.x-q.x)<.01&&Math.abs(marking.z+q.d)<.01&&marking.y>.01)
   assert.ok(signs.boundingSphere.containsPoint(center))
   const color=new T.Color();signs.getColorAt(j,color)
   assert.equal(color.getHex(),[0x42edff,0xff426a,0xffcc32][i])
 }
 r.crates[0].taken=true
 draw()
 assert.equal(signs.instanceMatrix.array,buffer)
 assert.equal(signs.count,4)
 draw(false,true)
 assert.ok(scene.children.every(o=>!o.visible))
})

test('battle effects are deterministic, bounded and leave simulation data untouched',()=>{
 const {scene,r,quality,draw,signs,plates,g,points}=fixture()
 r.mines=[{time:2,x:4,d:124},{time:2,x:4,d:520}]
 r.vortices=[{time:2.3,x:-1,d:112}]
 r.battleHits=[{time:2.83,x:1,d:112,kind:'ram'}]
 r.racers[0].guardUntil=4
 r.racers[1].attackUntil=4
 const before=JSON.stringify(r),storage=g.attributes.position.array
 const work=[]
 for(const tier of ['high','balanced','low']){
   quality.tier=tier
   draw()
   assert.equal(plates.count,1);assert.equal(signs.count,1)
   assert.deepEqual(new T.Vector3().setFromMatrixPosition(matrixAt(plates,0)).toArray(),[4,0,-124])
   assert.equal(scene.children.length,3)
   assert.ok(scene.children.every(o=>o.frustumCulled&&o.visible))
   assert.equal(g.attributes.position.array,storage)
   const xyz=points()
   assert.ok(xyz.length>0&&xyz.length<storage.length&&xyz.every(Number.isFinite))
   assert.equal(g.attributes.position.updateRanges[0].count,xyz.length)
   assert.ok(g.boundingSphere.radius>0&&g.boundingSphere.radius<26)
   work.push(g.drawRange.count)
   draw()
   assert.deepEqual(points(),xyz)
 }
 assert.ok(work[0]>work[1]&&work[1]>work[2])
 assert.equal(JSON.stringify(r),before)
 draw(true,true)
 assert.ok(scene.children.every(o=>!o.visible))
 assert.equal(g.drawRange.count,0)
})

test('hood view hides player trails but retains rivals and road warnings until expiry',()=>{
 const {r,draw,points,scene}=fixture()
 r.racers[0].slingUntil=4
 draw()
 const launch=points()
 const exhaust=launch.slice(0,12)
 assert.equal(exhaust[2],-98)
 assert.ok(exhaust[8]>exhaust[2])
 draw(true)
 assert.equal(points().length,0)
 r.racers[1].attackUntil=4
 draw(true)
 assert.ok(points().length>0)
 r.t=4
 draw()
 assert.equal(points().length,0)
 r.battleHits.push({time:4,d:101,x:2,kind:'vortex'})
 draw(true)
 assert.ok(points().length>0)
 r.t=4.66
 draw()
 assert.ok(scene.children.every(o=>!o.visible))
})

test('reduced motion keeps the same warning shapes and follows moving targets',()=>{
 const {r,draw,signs,points}=fixture(true)
 r.crates=[{kind:'vortex',d:156,x:0}]
 r.vortices=[{d:124,x:0,time:2}]
 r.mines=[{d:113,x:-3,time:2}]
 r.racers[1].guardUntil=5
 draw()
 const before=points(),m=signs.instanceMatrix.array.slice()
 r.t+=.35
 draw()
 assert.deepEqual(points(),before)
 assert.deepEqual(signs.instanceMatrix.array,m)
 assert.equal(signs.geometry.attributes.beacon.getY(1),0)
 r.vortices[0].d+=22
 draw()
 assert.notDeepEqual(points(),before)
})
