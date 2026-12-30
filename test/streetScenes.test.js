import test from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {course} from '../server/verify.js'
import {track} from '../src/sim.js'
import sites from '../src/places.json' with {type:'json'}
import {observedStreets} from '../src/observedStreets.js'
import {landmarksAt,viewpoint} from '../src/geography.js'
import {landmarkFrame} from '../src/tour.js'
import {pondokLot,pondokReserves,pondokSignSize,drawPondokSigns} from '../src/pondokScenery.js'
import {pekayon} from '../src/pekayon.js'
import {customVerge} from '../src/utilities.js'
import {streetScenes,sceneReserves} from '../src/streetScenes.js'

// Use the production streaming buffer, including rotations and translations.
const {outputFiles}=await build({stdin:{
 contents:"export {BlockBatch} from './src/graphics.js'",
 resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false})
const {BlockBatch}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))

test('street furniture clears the race lane and loads once per mapped site',()=>{
 const batch=new BlockBatch()
 const bakeries=[],trees=[]
 for(const [id,records] of Object.entries(sites)){
   if(id==='kalimalang')continue
   const road=track(course(id)),reserves=[]
   const kit={add(name,p){trees.push([id,name,p])}}
   const sign=(d,x,h,title)=>{if(h<10&&title==='Holland Bakery Pekayon')bakeries.push([id,d,Math.sign(x)])}
   sceneReserves(road,records,reserves)
   let count=0
   for(let key=0;key*120<road.length;key++){
     streetScenes(road,key,records,batch.reset(),kit,sign)
     const n=batch.vertices
     if(!n)continue
     count+=n
     assert.ok(n<4*1200,id+' excessive geometry in section '+key)
     const centre=Array.from({length:161},(_,k)=>road.at(key*120+k-20))
     let closest=Infinity
     for(let i=0;i<3*n;i+=3){
       const x=batch.pos[i],y=batch.pos[i+1],z=batch.pos[i+2]
       assert.ok(Number.isFinite(x+y+z))
       if(y>5)continue
       for(const p of centre)closest=Math.min(closest,(x-p.x)**2+(z-p.z)**2)
     }
     assert.ok(closest>7.36**2,id+' section '+key+' intrudes into race lane')
   }
   assert.ok(count>0,id+' missing details')
   for(const p of records.filter(p=>p.kind==='bakery'&&p.name==='Holland Bakery Pekayon')){
     assert.ok(reserves.some(([d,s])=>p.d===d&&s===Math.sign(p.x)))
   }
 }
 assert.equal(bakeries.length,4)
 assert.deepEqual(bakeries.sort(),[
   ['10073,8202-12224,11301',3355,1],['galaxy-park',2733,-1],['pekayon-circuit',3819,1],['pondok-gede',2043,1]
 ])
 assert.ok(trees.filter(([id,name])=>id==='cikunir-crossing'&&name==='Kelapa').length>30)
})

test('photo-based gates, storefronts and signs clear the lane in both directions',()=>{
 const props=new BlockBatch(),trees=new BlockBatch(),shops=new BlockBatch(),placards=new BlockBatch()
 const treeUV=Array.from({length:4},()=>[0,1,1,0])
 for(const id of Object.keys(sites)){
   const road=track(course(id))
   for(const low of [true,false]){
     let sections=0
     const poles=[]
     for(let key=-1;key*120<road.length;key++){
       const streetKit={add(name,p){if(name==='Kabel')poles.push(p)}}
       const parked=[],parking=[]
       observedStreets(road,key,{props:props.reset(),trees:trees.reset(),shops:shops.reset(),
         treeUV,plant(){},parked,parking,placards:placards.reset(),streetKit,low})
       if(!props.vertices&&!trees.vertices)continue
       sections++
       const line=Array.from({length:161},(_,k)=>road.at(key*120+k-20))
       const clear=(x,z)=>line.every(p=>(x-p.x)**2+(z-p.z)**2>7.36**2)
       for(const batch of [props,shops,trees,placards]){
         const count=batch.vertices
         assert.ok(count<4*4200,id+' over budget at '+key)
         assert.ok(batch.uv.subarray(0,2*count).every(v=>v>=0&&v<=1))
         for(let i=0;i<3*count;i+=3){
           const x=batch.pos[i],y=batch.pos[i+1],z=batch.pos[i+2]
           assert.ok(Number.isFinite(x+y+z))
           if(y<5&&batch!==trees)assert.ok(clear(x,z),id+' at '+key+' intrudes into lane')
         }
       }
       for(const p of [...parked,...parking])assert.ok(clear(p.x,p.z))
     }
     assert.ok(sections>0,id+' missing photographic details')
     if(pekayon[id]){
       assert.equal(poles.length,3)
       const [base,dir]=pekayon[id]
       const p=road.at(base+dir*15,dir*8.52)
       assert.ok(poles.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<.001))
     }
   }
 }
})
test('each Pondok Gede approach uses the mapped side, a clear lot and a visible sign',()=>{
 const columns=new Set(),captions=new Set()
 const [width,height]=pondokSignSize
 drawPondokSigns({
   save(){},restore(){},fillRect(){},strokeRect(){},
   translate(x,y){
     assert.ok(x>=0&&x+512<=width&&y>=0&&y+128<=height)
     assert.ok(!columns.has(x+'/'+y))
     columns.add(x+'/'+y)
   },
   fillText(text){captions.add(text)}
 })
 assert.ok(captions.has('PLAZA PONDOK GEDE')&&captions.has('RSUD PONDOK GEDE'))
 const finishes=[]
 for(const id of ['jatiwaringin','pondok-gede']){
   const route=course(id),road=track(route),records=sites[id],reserved=[]
   const tours=landmarksAt(id)
   pondokReserves(road,records,reserved)
   assert.ok(tours.some(p=>p.name===(id==='jatiwaringin'?'BSI Jatiwaringin':'Bekasi Cyber Park')))
   assert.equal(tours.at(-1).name,'Plaza Pondok Gede')
   finishes.push(route.length-tours.at(-1).d)
   for(const site of records.filter(pondokLot)){
     const {d,x,lat,lon,name}=site
     const {point,heading}=viewpoint(route,d)
     const [a,b]=point.split(',').map(Number)
     const dx=(lon-b)*110650,dy=(lat-a)*111300,yaw=heading*Math.PI/180
     assert.equal(Math.sign(dx*Math.cos(yaw)-dy*Math.sin(yaw)),Math.sign(x),name)
     assert.ok(Math.abs(Math.hypot(dx,dy)-Math.abs(x))<1.3,name+' setback')
     const [,w,depth,edge]=pondokLot(site)
     assert.ok(reserved.some(([m,s,r,near,far])=>m===d&&s===Math.sign(x)&&r>=w/2&&near<=edge&&far>=edge+depth),name+' reserve')
     if(site.kind==='fuel')continue
     assert.ok(tours.includes(site),name+' missing from tour')
     const p=road.at(d,edge*Math.sign(x))
     const {target}=landmarkFrame(road,site,1.6)
     assert.ok(Math.hypot(target.x-p.x,target.z-p.z)<13,name+' preview')
   }
 }
 assert.ok(Math.abs(finishes[0]-finishes[1])<1)
})
test('toll mainline and ramp keep ordinary utility poles off the shoulder',()=>{
 for(const side of [-1,1]){
   for(let d=0;d<2370;d+=24)assert.ok(customVerge('10073,8202-12224,11301',d,side))
   assert.ok(!customVerge('10073,8202-12224,11301',2370,side))
 }
})
