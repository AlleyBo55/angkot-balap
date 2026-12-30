import {test} from 'node:test'
import assert from 'node:assert/strict'
import {track} from '../src/sim.js'
import {course} from '../server/verify.js'
import {plots,footprintLayer} from '../src/footprints.js'
import {streetCharacter,shopfront} from '../src/shopfronts.js'
import {roadReserve} from '../src/boulevards.js'
import data from '../src/footprints.json' with {type:'json'}

function sink(){
 return {elements:0,set(){},box(){this.elements+=36},quad(){this.elements+=6}}
}

test('street-facing plots add correctly cropped local textures on all courses',()=>{
 for(const [key,tiles] of Object.entries(data)){
   const road=track(course(key)),local={clear:()=>true,shopAt:()=>false}
   const ignored=sink(),shops=sink()
   let signs=0,frames=0
   shops.quad=(a,b,c,d,color,lit,uv)=>{
     assert.ok(uv.length===4&&uv.every(x=>x>=0&&x<=1))
     assert.ok(lit>0&&uv[2]>uv[0]&&uv[1]>uv[3])
     if(a[1]<4.9)signs++
     frames++
   }
   for(const tile of Object.keys(tiles).map(Number)){
     footprintLayer(road,tile,local,ignored,ignored,ignored,shops)
     for(const p of plots(road,tile)){
       if(p.side<0)continue
       const reserve=Math.max(...[p.d-p.reach,p.d,p.d+p.reach].map(d=>roadReserve(road,d)))
       for(const v of p.v)assert.ok(p.x+v.x>=reserve-1e-6)
     }
   }
   assert.ok(signs>0&&frames>=signs,key)
 }
})

test('canvas fascias and projecting signs are readable on both sides of the road',()=>{
 for(const side of [-1,1]){
   const point=(s,y,z=0)=>[side*(12-z),y,side*(3-s)]
   let fascia=0,blade=0
   const shops=sink()
   shops.quad=(a,b,c,d,color)=>{
     if(color==='#fffaf0'){
       assert.ok((a[2]-b[2])*side<0)
       fascia++
     }else if(color==='#f7f3e4'){
       assert.ok(a[0]<b[0])
       blade++
     }
   }
   for(let seed=0;seed<40;seed++)shopfront({props:sink(),housing:sink(),facades:sink(),shops},
     point,{h:8,seed,side},6,.8,'market','#ffffff')
   assert.ok(fascia>0&&blade>0)
 }
})

test('district treatments follow the same metre grid on shared streets',()=>{
 const at=(key,d)=>{
   const road=track(course(key)),p=road.at(d)
   return streetCharacter(p.x+road.raw[0][0],p.z+road.raw[0][1])
 }
 assert.equal(at('bekasi-kota',1650),'civic')
 assert.equal(at('13889,5245-15802,9280',550),'civic')
 assert.equal(at('10073,8202-12224,11301',3656),'market')
 assert.equal(at('pekayon-circuit',207),'market')
 assert.equal(at('kalimalang',1100),'workshop')
 assert.equal(at('galaxy-park',0),'arcade')
 assert.equal(at('cikunir-crossing',4400),'kampung')
})
