import {streetSides} from '../src/streetSide.js'
import {track} from '../src/sim.js'
import {course} from '../server/verify.js'
import test from 'node:test'
import assert from 'node:assert/strict'

test('street name boards use the branch side seen by the approaching driver',()=>{
 for(const [key,d,side] of [
  ['kalimalang',202,-1],['kalimalang',1032,1],['kalimalang',2760,1],
  ['kalimalang',3893,1],['10073,8202-12224,11301',3924,-1],
  ['pekayon-circuit',475,-1],['galaxy-park',2164,1],
  ['10073,8202-12224,11301',2918,1],['galaxy-park',3170,-1]
 ])assert.deepEqual(streetSides(track(course(key)),d),[side],key+' at '+d)
})
test('parallel streets with no observed exit get no turn arrow',()=>{
 for(const [key,d] of [['13889,5245-15802,9280',2382],['cikunir-crossing',695]])
   assert.deepEqual(streetSides(track(course(key)),d),[])
})
