import test from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {build} from 'esbuild'
import {course} from '../server/verify.js'
import {track} from '../src/sim.js'
import {divided} from '../src/boulevards.js'
import paths from '../src/sideRoads.json' with {type:'json'}
import meshes from '../src/commute-meshes.json' with {type:'json'}

const {outputFiles}=await build({entryPoints:['src/commute.js'],bundle:true,platform:'node',format:'cjs',write:false})
const bundled={exports:{}}
Function('module','exports','require',outputFiles[0].text)(bundled,bundled.exports,createRequire(import.meta.url))
const {waitingRiders,commute}=bundled.exports

test('waiting bikes are off the course and clear of the opposite lanes on every preset',()=>{
 for(const key of Object.keys(paths)){
   const road=track(course(key))
   const sites=[]
   for(let i=0;120*i<road.length;i++){
     for(const rider of waitingRiders(road,i)){
       const {x,z,d}=rider,p=road.at(d)
       const side=(z-p.z)*Math.cos(p.a)-(x-p.x)*Math.sin(p.a)
       assert.ok(Math.abs(side)>=9.2,key+' '+d)
       assert.ok(side<0||!divided(road,d,6))
       assert.ok(d>=i*120&&d<(i+1)*120)
       for(let n=-5;n<=5;n+=.25){
         const q=road.at(d+n)
         assert.ok(Math.hypot(x-q.x,z-q.z)>8.6,key+' '+d)
       }
       sites.push(d)
     }
   }
   assert.ok(sites.length,key)
 }
})

test('waiting and moving bikes have independent poses and transforms',()=>{
 const group={userData:{},add(mesh){this[mesh.name]=mesh}}
 commute(group,track(course('kalimalang')),0,{tier:'high',junctions:[],clear:()=>false})
 const {Ojek:parked,MotorBebek:moving}=group
 assert.ok(parked.isInstancedMesh&&moving.isInstancedMesh)
 assert.notEqual(parked.geometry,moving.geometry)
 const footY=mesh=>mesh.geometry.attributes.position.array.at(-2)
 assert.ok(footY(parked)<.03&&footY(moving)>.22)
 const before=parked.instanceMatrix.array.slice()
 group.userData.commute(12)
 assert.deepEqual(parked.instanceMatrix.array,before)
})

test('the grounded foot can replace the last leg without moving the rest of the rider',()=>{
 function read(name){
   const data=Buffer.from(meshes[name],'base64'),count=data.readUInt16LE(0)
   const offset=data.byteOffset+2+12*count
   return {count,indices:new Uint16Array(data.buffer,offset,(data.length-2-count*12)/2)}
 }
 const base=read('MotorBebek'),rest=read('Tumpuan')
 assert.ok(base.indices.length/3<=2500)
 const start=base.count-rest.count
 assert.deepEqual(base.indices.slice(-rest.indices.length),rest.indices.map(i=>i+start))
})
