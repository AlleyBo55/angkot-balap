import test from 'node:test'
import assert from 'node:assert/strict'
import {tumble} from '../src/tumble.js'

test('road props react identically under 30 and 144 Hz drawing and are still at rest',()=>{
 for(const name of ['Cone','Drum','Barricade','RoadArrow']){
   const o={name,x:4,width:.79,hit:{speed:41,side:1}}
   const a=tumble(o),b=tumble(o)
   for(let i=0;i<30;i++)a.advance(i/30)
   for(let i=0;i<144;i++)b.advance(i/144)
   a.advance(1);b.advance(1)
   assert.deepEqual(a.pos,b.pos)
   assert.deepEqual(a.rotation,b.rotation)
   assert.ok(a.pos.y>0&&a.pos.z<0&&a.pos.x+o.x<7.1)
   const rest=a.advance(5).pos.clone()
   assert.ok(a.stopped)
   assert.deepEqual(a.advance(12).pos,rest)
 }
})
test('light objects travel further than water-filled barriers',()=>{
 const part={x:4,width:.25,hit:{speed:32,side:1}}
 const point=name=>tumble({...part,name}).advance(.5).pos
 assert.ok(point('Cone').z<point('Barricade').z)
 assert.ok(point('Cone').y>point('Barricade').y)
})
