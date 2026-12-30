import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {districtQueue} from '../src/districtQueue.js'

function idle(t){
 const callbacks=[],cancelled=[],timeouts=[]
 const request=globalThis.requestIdleCallback,cancel=globalThis.cancelIdleCallback
 globalThis.requestIdleCallback=(fn,{timeout})=>{
   timeouts.push(timeout)
   return callbacks.push(fn)-1
 }
 globalThis.cancelIdleCallback=id=>cancelled.push(id)
 t.after(()=>{
   if(request)globalThis.requestIdleCallback=request
   else delete globalThis.requestIdleCallback
   if(cancel)globalThis.cancelIdleCallback=cancel
   else delete globalThis.cancelIdleCallback
 })
 return {callbacks,cancelled,timeouts}
}

test('a busy frame defers one build, preserving the first deadline and adapting to its cost',t=>{
 const {callbacks,timeouts}=idle(t),built=[]
 let now=100
 t.mock.method(performance,'now',()=>now)
 const q=districtQueue(index=>{now+=10;built.push(index);return {index}},assert.fail)
 q.schedule(3)
 now+=25
 callbacks[0]({timeRemaining:()=>.8})
 assert.deepEqual(built,[])
 assert.deepEqual(timeouts,[400,375])
 callbacks[1]({timeRemaining:()=>12})
 assert.equal(q.take(3).index,3)
 q.schedule(4)
 callbacks[2]({timeRemaining:()=>5})
 assert.deepEqual(built,[3])
 callbacks[3]({timeRemaining:()=>0,didTimeout:true})
 assert.equal(q.take(4).index,4)
 q.schedule(5)
 now+=400
 callbacks[4]({timeRemaining:()=>.2})
 assert.equal(q.take(5).index,5)
 assert.deepEqual(built,[3,4,5])
 q.close()
})

test('an exhausted idle slot yields before bounds scans and leaves the block ready to take',t=>{
 const {callbacks,cancelled}=idle(t),built=[]
 const q=districtQueue(()=>{
   const mesh=new T.Mesh(new T.BoxGeometry())
   built.push(mesh)
   return mesh
 },assert.fail)
 q.schedule(1);callbacks[0]({timeRemaining:()=>built.length?0:12})
 assert.equal(built[0].geometry.boundingSphere,null)
 callbacks[1]()
 assert.ok(q.take(1).geometry.boundingSphere.radius>0)
 q.schedule(2);callbacks[2]({timeRemaining:()=>0,didTimeout:true})
 const taken=q.take(2)
 callbacks[3]()
 assert.deepEqual(cancelled,[3])
 assert.equal(taken,built[1])
 assert.equal(taken.geometry.boundingSphere,null)
 assert.equal(built.length,2)
 q.close()
})

test('repeated scheduling and unrelated takes preserve the next section',t=>{
 const {callbacks}=idle(t),built=[],disposed=[]
 const q=districtQueue(index=>{built.push(index);return {index}},chunk=>disposed.push(chunk))
 q.schedule(4);q.schedule(4)
 assert.equal(q.take(2).index,2)
 assert.deepEqual(built,[2])
 callbacks[0]()
 q.schedule(4)
 assert.equal(q.take(3).index,3)
 assert.equal(q.take(4).index,4)
 q.close()
 assert.equal(callbacks.length,1)
 assert.deepEqual(built,[2,4,3])
 assert.deepEqual(disposed,[])
})

test('a jump, early take or closed drive invalidates even a late idle callback',t=>{
 const {callbacks,cancelled}=idle(t),built=[]
 const q=districtQueue(index=>{built.push(index);return {index}},assert.fail)
 q.schedule(2);q.schedule(5)
 assert.equal(q.take(5).index,5)
 q.schedule(6);q.close();q.close()
 q.schedule(7)
 callbacks.forEach(fn=>fn())
 assert.deepEqual(cancelled,[0,1,2])
 assert.deepEqual(built,[5])
 assert.throws(()=>q.take(7),{name:'AbortError'})
})

test('only unused sections are disposed on replacement and close',t=>{
 const {callbacks}=idle(t),disposed=[]
 const q=districtQueue(index=>({index}),chunk=>disposed.push(chunk.index))
 q.schedule(0);callbacks[0]()
 q.schedule(3);callbacks[1]()
 assert.deepEqual(disposed,[0])
 q.close();q.close()
 assert.deepEqual(disposed,[0,3])
})

test('closing during a speculative build releases its result',t=>{
 const {callbacks}=idle(t),disposed=[]
 const q=districtQueue(index=>{q.close();return {index}},chunk=>disposed.push(chunk.index))
 q.schedule(1);callbacks[0]()
 assert.deepEqual(disposed,[1])
})

test('timer fallback warms mesh and instance bounds while retaining traffic bounds',async()=>{
 const group=new T.Group(),mesh=new T.Mesh(new T.BoxGeometry())
 const instances=new T.InstancedMesh(mesh.geometry,mesh.material,1)
 instances.setMatrixAt(0,new T.Matrix4().makeTranslation(12,0,0))
 const traffic=new T.InstancedMesh(mesh.geometry,mesh.material,1)
 const path=new T.Sphere(new T.Vector3(),104)
 traffic.boundingSphere=path
 group.add(mesh,instances,traffic)
 const q=districtQueue(()=>group,assert.fail)
 q.schedule(1)
 assert.equal(mesh.geometry.boundingSphere,null)
 await new Promise(resolve=>setTimeout(resolve,5))
 assert.ok(mesh.geometry.boundingSphere.radius>0)
 assert.equal(instances.boundingSphere.center.x,12)
 assert.equal(traffic.boundingSphere,path)
 assert.equal(path.radius,104)
 assert.equal(q.take(1),group)
 q.close()
})
