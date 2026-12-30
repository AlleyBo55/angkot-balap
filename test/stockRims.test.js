import test from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import bodies from '../src/bodies.json' with {type:'json'}
import {stockRim} from '../src/stockRims.js'

// Load the exact same fixed-point source mesh as the race scene.
const {outputFiles}=await build({stdin:{
 contents:"import {geometry} from './src/models.js';import rolling from './src/rolling.json';export const wheel=geometry('RollingWheel',rolling)",
 resolveDir:process.cwd()},bundle:true,platform:'node',format:'cjs',write:false})
const packed={exports:{}}
Function('module',outputFiles[0].text)(packed)
const raw=packed.exports.wheel

test('detailed stock families retain the same tread, radius and a single geometry batch',()=>{
 const before=raw.clone()
 const families=new Set()
 for(const [body,spec] of Object.entries(bodies)){
   const wheel=stockRim(raw,body,spec[5])
   assert.notEqual(wheel,raw,body)
   assert.equal(wheel,stockRim(raw,body,spec[5]))
   assert.ok(wheel.userData.shared)
   assert.equal(wheel.groups.length,0)
   assert.ok(wheel.index.count<=raw.index.count)
   families.add(wheel)
   for(const key of ['position','normal','color']){
     const a=raw.attributes[key],b=wheel.attributes[key],p=raw.attributes.position
     assert.ok(b.array.every(Number.isFinite),body+' '+key)
     for(let i=0;i<p.count;i++)if(Math.hypot(p.getY(i),p.getZ(i))>.201){
       assert.equal(a.getX(i),b.getX(i))
       assert.equal(a.getY(i),b.getY(i))
       assert.equal(a.getZ(i),b.getZ(i))
     }
   }
   assert.notDeepEqual(raw.attributes.color.array,wheel.attributes.color.array)
 }
 assert.equal(families.size,7)
 assert.equal(stockRim(raw,'unknown',.307),raw)
 assert.deepEqual(raw.index.array,before.index.array)
 for(const key of ['position','normal','color'])assert.deepEqual(raw.attributes[key].array,before.attributes[key].array)
})

test('indexed nut faces lie on the family pitch circle after the suspension scale',()=>{
 for(const [body,spec] of [...Object.entries(bodies),['delivery',[0,0,0,0,0,.336]]]){
   const radius=spec[5],wheel=stockRim(raw,body,radius)
   const n=['apv','modern','delivery'].includes(body)?5:4,pcd=body==='van'?110:114.3
   const hits=Array.from({length:n},()=>[])
   const p=wheel.attributes.position
   for(const i of new Set(wheel.index.array)){
     const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
     const r=Math.hypot(y,z)
     // Hex flats above the pressed face, excluding the cap and lip.
     if(x<.102||r<.045||r>.091)continue
     const angle=Math.atan2(z,y)*n/(2*Math.PI)
     hits[(Math.round(angle)+n)%n].push([y,z])
   }
   for(let j=0;j<n;j++){
     const cluster=hits[j],angle=j*2*Math.PI/n
     assert.ok(cluster.length>25,body)
     const centre=k=>cluster.reduce((sum,p)=>sum+p[k],0)/cluster.length*radius/.336
     assert.ok(Math.abs(centre(0)-pcd*.0005*Math.cos(angle))<.001,body+' Y')
     assert.ok(Math.abs(centre(1)-pcd*.0005*Math.sin(angle))<.001,body+' Z')
   }
 }
})
