import {test} from 'node:test'
import assert from 'node:assert/strict'
import {course} from '../server/verify.js'
import {track} from '../src/sim.js'
import {footprintLayer,plots,streetLots} from '../src/footprints.js'
import {sideRoads} from '../src/sideRoads.js'
import {roadReserve} from '../src/boulevards.js'
import {banks} from '../src/banks.js'
import data from '../src/footprints.json' with {type:'json'}

function batch(){
 return {elements:0,set(){},quad(...points){
   this.elements+=6
   assert.ok(points.slice(0,4).every(p=>p.length===3&&p.every(Number.isFinite)))
 },box(){this.elements+=36}}
}
const empty={clear:()=>true,shopAt:()=>false}
test('mapped walls and roof geometry are present on every course and stay off the Kota flyover',()=>{
 for(const [key,tiles] of Object.entries(data)){
   const road=track(course(key))
   const props=batch(),facades=batch(),housing=batch()
   let detailed=0
   for(const tile of Object.keys(tiles).map(Number)){
     const layer=footprintLayer(road,tile,empty,props,facades,housing)
     for(const p of plots(road,tile)){
       if(key==='bekasi-kota'){
         assert.ok(p.d<2252)
         if(p.d<928)assert.ok(p.side>0)
       }
       if(layer.occupied(p.d,p.side))detailed++
     }
   }
   assert.ok(props.elements>0&&facades.elements>0&&housing.elements>0&&detailed>0,key)
 }
})
test('landmark reservations and mapped shop plots suppress conflicting footprints',()=>{
 const road=track(course('kalimalang'))
 const props=batch(),facades=batch(),housing=batch()
 for(const local of [{clear:()=>false},{...empty,shopAt:()=>true}]){
   for(const k of Object.keys(data.kalimalang)){
     const tile=Number(k),layer=footprintLayer(road,tile,local,props,facades,housing)
     for(const p of plots(road,tile))assert.equal(layer.occupied(p.d,p.side),false)
   }
   if(!local.shopAt)assert.equal(props.elements+facades.elements+housing.elements,0)
   assert.equal(housing.elements,0)
 }
})

test('unnamed infill clears the lanes, mapped footprints, side streets and adjacent lots',()=>{
 const local={...empty,junctions:[]},sink={set(){},quad(){}}
 for(const key of Object.keys(data)){
   const road=track(course(key)),previous={}
   for(let tile=0;tile*120<road.length;tile++){
     const detail={entry:sideRoads(road,tile,sink,sink)}
     const lots=streetLots(road,tile,local,detail)
     const mapped=[tile-1,tile,tile+1].flatMap(i=>plots(road,i))
     if(key==='10073,8202-12224,11301'){
       for(const p of lots)assert.ok(p.d-p.reach>=2370,'infill on toll road')
     }
     if(lots.length){
       for(const excluded of [{clear:()=>false},{shopAt:()=>true}])
         assert.deepEqual(streetLots(road,tile,{...local,...excluded},detail),[])
     }
     for(const p of lots){
       const {d,side,near,reach,depth,x}=p
       assert.equal(Math.floor(d/120),tile)
       assert.ok(near>12&&reach<6)
       assert.ok(!detail.entry(d,side,6))
       if(side>0){
         assert.ok(!banks(road,d))
         assert.ok(near>roadReserve(road,d)+2)
       }
       assert.ok(!mapped.some(q=>Math.abs(q.d-d)<q.reach+reach&&Math.abs(q.x-x)<q.depth+depth))
       const prev=previous[side]
       if(prev&&prev.d+12===d){
         const a=road.at(d,x),b=road.at(prev.d,prev.x)
         const along=(a.x-b.x)*Math.cos(a.a)+(a.z-b.z)*Math.sin(a.a)
         assert.ok(along>prev.reach+reach,key+' adjacent lots at '+d)
       }
       previous[side]=p
     }
   }
 }
})
