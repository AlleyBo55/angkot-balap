import {test} from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'

// Bundle the same Three and JSON modules as the renderer without a browser.
const {outputFiles}=await build({entryPoints:['src/facadeLots.js'],platform:'node',
  bundle:true,format:'esm',write:false})
const {FacadeBatch}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))

test('complete bays, sleeves and slab edges stay bounded across reloads and opposite elevations',()=>{
 const walls=new FacadeBatch()
 function draw(x,side=1){
   const z=side*5
   walls.reset().set(x,-6)
   walls.quad([-8,0,z],[8,0,z],[8,21,z],[-8,21,z],'white',1,[0,.1,1.57,1.81])
   const g=walls.geometry(),{position:p,uv,color}=g.attributes
   assert.ok(p.count<=28&&g.index.array.every(j=>j<p.count))
   assert.ok(p.array.every(Number.isFinite)&&uv.array.every(Number.isFinite))
   for(let i=0;i<p.count;i++){
     assert.ok(Math.abs(p.getX(i)-x)<=8 && p.getY(i)>=0 && p.getY(i)<=21)
     assert.ok(p.getZ(i)*side+6*side>=5 && p.getZ(i)*side+6*side<=5.521)
   }
   // Never crop the first row across a window or put its lintel at the bottom.
   assert.ok(uv.getY(0)>uv.getY(2))
   assert.ok([uv.getX(0),uv.getX(1),uv.getY(0),uv.getY(2)].every(v=>Number.isInteger(v*4)))
   return [p.array,uv.array,color.array]
 }
 const original=draw(13),forms=new Set(),offsets=new Set()
 for(let i=1;i<=48;i++){
   const [p,uv]=draw(i)
   forms.add(p.length)
   offsets.add(uv[0]+','+uv[1])
   assert.deepEqual(draw(i,-1)[1],uv)
 }
 assert.equal(forms.size,3)
 assert.ok(offsets.size>20)
 assert.deepEqual(draw(13),original)
})

test('individual condenser and shopfront crops keep authored UVs and placement',()=>{
 const wall=new FacadeBatch(),crop=[.674,.587,.736,.539]
 wall.quad([1,4,3],[2,4,3],[2,3,3],[1,3,3],'white',1,crop)
 const {position,uv}=wall.geometry().attributes
 assert.deepEqual(position.array,Float32Array.from([1,4,3,2,4,3,2,3,3,1,3,3]))
 assert.deepEqual(uv.array,Float32Array.from([.674,.587,.736,.587,.736,.539,.674,.539]))
})
