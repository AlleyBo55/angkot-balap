import {test} from 'node:test'
import assert from 'node:assert/strict'
import {course} from '../server/verify.js'
import {track} from '../src/sim.js'
import {ramp,deckEnd,deckHeight,deckGrade,screenStart,screenEnd,southPier,northPier,bridgeResponse} from '../src/flyoverProfile.js'

test('only Bekasi Kota climbs, leaving a 130 m clear span between main piers',()=>{
 const road=track(course('bekasi-kota'))
 assert.ok(Math.abs(road.length-3029.706)<.01)
 assert.equal(northPier-southPier,130)
 assert.ok(screenStart>2550&&screenStart<2575&&screenEnd>2725&&screenEnd<2750)
 assert.equal(deckHeight(ramp),0)
 assert.equal(deckHeight(deckEnd),0)
 assert.equal(deckHeight(2645),12)
 assert.ok(deckHeight(road.length)>0)
 assert.equal(track(course('kalimalang')).at(2645).y??0,0)
 for(let d=ramp-3;d<=deckEnd+3;d+=.5){
   assert.ok(Math.abs(deckGrade(d))<.048)
   assert.ok(Math.abs(deckGrade(d)-deckGrade(d-.5))<.0003)
   assert.equal(road.at(d,-5).y,road.at(d,12).y)
   if(d>=southPier&&d<=northPier)assert.ok(road.at(d).y>11)
 }
})

test('tyre joint transients are separate from the softer screen echo',()=>{
 assert.equal(bridgeResponse(2640).thump,1)
 assert.equal(bridgeResponse(2642).thump,0)
 assert.ok(bridgeResponse(2642).echo>0)
 assert.equal(bridgeResponse(2758).echo,0)
 assert.deepEqual(bridgeResponse(1920),{echo:0,thump:0})
})
