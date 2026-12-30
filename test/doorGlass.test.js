import assert from 'node:assert/strict'
import test from 'node:test'
import paths from '../src/door-glass.json' with {type:'json'}
import bodies from '../src/bodies.json' with {type:'json'}
import {doorEdges,maxDoorEdges} from '../src/doorGlass.js'

// Signed distance used in wear.js. The Blender rubber runs along d=0,
// with d positive towards the centre of the aperture.
function sample(edges,u,v){
 let d=Infinity
 for(let i=0;i<edges.length;i+=3)d=Math.min(d,u*edges[i]+v*edges[i+1]+edges[i+2])
 return d
}
test('every cab glass mask follows the swept rubber, even at the lower mirror corner',()=>{
 assert.deepEqual(Object.keys(paths).sort(),Object.keys(bodies).sort())
 for(const [body,path] of Object.entries(paths)){
   const edges=doorEdges(body)
   assert.equal(doorEdges(body),edges)
   assert.equal(edges.length,maxDoorEdges*3)
   for(const [i,[u,v]] of path.entries()){
     const [x,y]=path[(i+1)%path.length]
     for(const f of [0,.125,.5,.875,1]){
       const d=sample(edges,u+(x-u)*f,v+(y-v)*f)
       assert.ok(Math.abs(d)<.001,body+' gasket shifted at '+i+' + '+f)
     }
     const l=Math.hypot(x-u,y-v)
     const m=(u+x)/2,n=(v+y)/2
     assert.ok(sample(edges,m+4*(y-v)/l,n-4*(x-u)/l)<-3.99,body+' lost paint outside seal')
   }
   assert.ok(sample(edges,body==='long'||body==='kapsul'?525:384,811)>35)
 }
})
test('the Gran Max and APV share a livery but have different front window rakes',()=>{
 assert.ok(sample(doorEdges('modern'),243,810)>5)
 assert.ok(sample(doorEdges('apv'),243,810)<-5)
})
