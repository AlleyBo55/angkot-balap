import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildFleet} from '../src/fleet.js'
import {curvedNormals} from '../src/vehicleNormals.js'
import {prepareDetail,vehicleDetail} from '../src/vehicleDetail.js'

// The old positional merge stretched 482 APV and 707 Futura triangles
// across the atlas. Reproduce it at the actual low-tier switch distance.
for(const body of ['apv','futura'])test(body+' preserves UV islands and restores the full body after a pass',()=>{
 const {paint}=buildFleet({body},true)
 curvedNormals(paint,body)
 const model=new T.Group()
 const shell=new T.Mesh(paint,new T.MeshBasicMaterial())
 model.add(shell)
 model.userData={paint:shell.material,wheels:{mesh:new T.Mesh(),basis:[],stockBasis:[],stock:new T.BufferGeometry()}}
 prepareDetail(model)
 for(const distance of [4,28,3]){
   vehicleDetail(model,distance,{tier:'low'})
   if(distance<15){
     assert.equal(shell.geometry,paint)
     continue
   }
   const g=shell.geometry,idx=g.index.array,uv=g.attributes.uv
   let crossings=0
   for(let i=0;i<idx.length;i+=3){
     for(let j=0;j<3;j++){
       const a=idx[i+j],b=idx[i+(j+1)%3]
       if(Math.abs(uv.getX(a)-uv.getX(b))>.10 || Math.abs(uv.getY(a)-uv.getY(b))>.10){
         crossings++
         break
       }
     }
   }
   assert.equal(g.attributes.position,paint.attributes.position)
   assert.ok(crossings<60,body+' has '+crossings+' stretched triangles')
   assert.ok(idx.length/3<14000)
 }
})
