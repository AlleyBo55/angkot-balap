import test from 'node:test'
import assert from 'node:assert/strict'
import {track} from '../src/sim.js'
import {course} from '../server/verify.js'
import {banks,southBank} from '../src/banks.js'
import {divided,roadReserve,oppositeCentre,boulevard} from '../src/boulevards.js'
import {sideRoads} from '../src/sideRoads.js'
import arms from '../src/sideRoads.json' with {type:'json'}

const roads=Object.keys(arms).map(key=>track(course(key)))
test('median profiles follow mapped sections and stay clear of canal corridors',()=>{
 const expected={
   'pondok-gede':['arterial','park','palm'], 'jatiwaringin':['avenue','arterial'], 'kalimalang':[], '10073,8202-12224,11301':[], 'pekayon-circuit':[],
   '13889,5245-15802,9280':['arterial'], 'bekasi-kota':['arterial'],
   'cikunir-crossing':['park','park','palm','park'], 'galaxy-park':['avenue','arterial']
 }
 assert.equal(roads.length,9)
 for(const road of roads){
   const sections=new Set()
   for(let d=0;d<road.length;d+=4){
     const row=divided(road,d)
     if(!row){
       if(!divided(road,d,12))assert.equal(roadReserve(road,d),0)
       continue
     }
     sections.add(row)
     assert.equal(road.key==='bekasi-kota'?southBank(d):banks(road,d),null)
   }
   assert.deepEqual([...sections].map(row=>row[2]),expected[road.key],road.key)
   for(const [start,end] of sections){
     assert.ok(Number.isInteger(start/4))
     assert.ok(Number.isInteger(end/4))
     assert.equal(divided(road,start-1),null)
     assert.equal(divided(road,end),null)
     const clearance=roadReserve(road,start)
     assert.ok(clearance>18)
     assert.equal(roadReserve(road,start-12),clearance)
     assert.equal(roadReserve(road,end+11),clearance)
   }
 }
})

function slice(row,d,entry,junction=false){
 const panels=[],plants=[]
 boulevard(row,d,'street','stone','props',
   (batch,left,right,y,h)=>panels.push({batch,left,right,y,h}),entry,junction,
   (at,x)=>plants.push({at,x}))
 return {panels,plants}
}

test('two oncoming lanes fit between raised kerbs and the reserved sidewalk',()=>{
 for(const road of roads){
   for(let d=0;d<road.length;d+=4){
     const row=divided(road,d)
     if(!row)continue
     const mid=oppositeCentre(row),reserve=roadReserve(road,d)
     const {panels,plants}=slice(row,d,()=>false)
     const [bed,...layers]=panels
     assert.ok(bed.left<=7.36&&bed.right>=mid+5&&bed.batch==='street')
     const kerbs=layers.filter(p=>p.left===p.right&&Math.max(p.y,p.h)>.1)
     assert.equal(kerbs.length,2)
     assert.ok(Math.abs((kerbs[0].left+kerbs[1].left)/2-mid)<1e-6)
     for(const panel of layers){
       // The tapered back edge returns to ground underneath the plots.
       assert.ok(panel.left<=panel.right&&panel.left<=reserve)
       if(panel.h>0)assert.ok(panel.right<=reserve)
       if(Math.max(panel.y,panel.h)>0)assert.ok(panel.right<=mid-3.5||panel.left>=mid+3.5)
     }
     for(const plant of plants)assert.ok(plant.at===d+2&&plant.x>7.65&&plant.x<9.25)
     assert.deepEqual(slice(row,d,()=>false,true),{panels:[bed],plants:[]})
   }
 }
})

test('all mapped right-hand junction mouths cut through both kerbs and leave the asphalt continuous',()=>{
 let mouths=0
 const sink={set(){},quad(){}}
 for(const road of roads){
   for(const [d,s] of arms[road.key]){
     const start=Math.floor(d/4)*4
     const row=divided(road,start)
     if(s<0||!row)continue
     mouths++
     const entry=sideRoads(road,Math.floor(d/120),sink,sink)
     const {panels,plants}=slice(row,start,entry)
     assert.equal(panels.length,1,road.key+' '+d)
     assert.equal(panels[0].batch,'street')
     assert.equal(plants.length,0)
   }
 }
 assert.ok(mouths>=20)
})

// Use projected world positions. Simply adding the branch offset to d
// misses the effect of the tight bend at Simpang BCP.
function inside(p,a,b,c){
 const side=(u,v)=>(p.x-u[0])*(v[2]-u[2])-(p.z-u[2])*(v[0]-u[0])
 const x=side(a,b),y=side(b,c),z=side(c,a)
 return Math.min(x,y,z)>=0||Math.max(x,y,z)<=0
}

test('outer kerbs and paving do not block angled branches across the median',()=>{
 for(const road of roads){
   const quads=[],entries=[]
   const surfaces={set(){},quad(a,b,c,d){quads.push([a,b,c,d])}}
   for(let i=0;i<=road.length/120;i++)entries.push(sideRoads(road,i,surfaces,{set(){},quad(){}}))
   for(let d=0;d<road.length;d+=4){
     const row=divided(road,d)
     if(!row)continue
     const {panels}=slice(row,d,entries[Math.floor(d/120)])
     for(const panel of panels){
       if(panel.left<=oppositeCentre(row)||Math.max(panel.y,panel.h)<=0)continue
       const p=road.at(d+2,(panel.left+panel.right)/2)
       assert.ok(!quads.some(([a,b,c,e])=>inside(p,a,b,c)||inside(p,c,e,a)),road.key+' at '+d)
     }
   }
 }
})
