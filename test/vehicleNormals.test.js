import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import bodies from '../src/bodies.json' with {type:'json'}
import packed from '../src/fleet-normals.json' with {type:'json'}
import {buildFleet} from '../src/fleet.js'
import {curvedNormals,smoothFittings} from '../src/vehicleNormals.js'

test('all fleet shells retain the same smooth normals with or without distant wheels',()=>{
 for(const body of Object.keys(bodies)){
   const shell=buildFleet({body},true).paint
   const combined=buildFleet({body},false).paint
   const {position:p,uv,color}=shell.attributes
   const indices=shell.index.array
   assert.equal(Buffer.from(packed[body],'base64').length,combined.attributes.position.count*3,body)
   curvedNormals(shell,body)
   curvedNormals(combined,body)
   const n=shell.attributes.normal
   assert.deepEqual(n.array,combined.attributes.normal.array.subarray(0,n.count*3))
   const vector=new T.Vector3()
   for(let i=0;i<combined.attributes.normal.count;i++){
     vector.fromBufferAttribute(combined.attributes.normal,i)
     assert.ok(Math.abs(vector.lengthSq()-1)<1e-5,body)
   }
   // The centre of the roof faces up. The flank exposure excludes
   // rolled wheel lips, which should retain their sharp return.
   const flank=new Uint8Array(p.count)
   for(let i=0;i<p.count;i++){
     if(uv.getX(i)<0&&Math.abs(p.getX(i))<.44&&Math.abs(p.getZ(i))<.96)assert.ok(n.getY(i)>.95,body)
     const exposure=Math.round(color.getX(i)*200)
     flank[i]=Math.abs(p.getX(i))>.86&&p.getY(i)>.35&&p.getY(i)<1.05&&uv.getX(i)>0&&uv.getY(i)<.5&&(exposure===162||exposure===204)
   }
   // Large jumps across short edges are visible as streaks in the
   // arches. Allow a few stamped creases to cross the 10 degree limit.
   const other=new T.Vector3(),limit=Math.cos(10*Math.PI/180)
   let edges=0,jumps=0
   for(let i=0;i<indices.length;i++){
     const a=indices[i],b=indices[i%3===2?i-2:i+1]
     if(!flank[a]||!flank[b])continue
     if(vector.fromBufferAttribute(p,a).distanceToSquared(other.fromBufferAttribute(p,b))>=.016**2)continue
     edges++
     if(vector.fromBufferAttribute(n,a).dot(other.fromBufferAttribute(n,b))<limit)jumps++
   }
   assert.ok(edges>0&&jumps<.05*edges,body)
 }
})

function splitPanel(secondNormal,secondColor){
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute([0,0,0,1,0,0,1,1,0,0,0,0,1,1,0,0,1,0],3))
 for(const [key,a,b] of [['normal',[0,0,1],secondNormal],['color',[.125,.125,.125],secondColor]]){
   geo.setAttribute(key,new T.Float32BufferAttribute([...a,...a,...a,...b,...b,...b],3))
 }
 geo.setIndex([0,1,2,3,4,5])
 return geo
}

test('traffic seams share highlights only across matching materials and shallow angles',()=>{
 const same=[.125,.125,.125],glass=[.02,.04,.06],soft=[0,.12,.99]
 for(const [direction,swatch,weld] of [[soft,same,true],[soft,glass,false],[[0,1,0],same,false]]){
   const geo=splitPanel(direction,swatch)
   const {normal,color}=geo.attributes,original=color.array.slice()
   smoothFittings(geo,'AvanzaG')
   assert.equal(normal.getY(0)===normal.getY(3),weld)
   assert.deepEqual(color.array,original)
 }
})

test('adjacent bumper rows blend in linear light and other models keep their colours',()=>{
 for(const name of ['Bumper02','Bumper-classic','ParcelBox']){
   const geo=splitPanel([0,0,1],[.375,.375,.375])
   smoothFittings(geo,name)
   const color=geo.attributes.color
   assert.equal(color.getX(0),name==='ParcelBox'?.125:.25)
   assert.equal(color.getX(1),.125)
   assert.equal(color.getX(5),.375)
 }
})
