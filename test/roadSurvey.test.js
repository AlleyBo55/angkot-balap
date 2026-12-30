import test from 'node:test'
import assert from 'node:assert/strict'
import survey from '../src/roadSurvey.json' with {type:'json'}
import {routeStats} from '../tools/route-check.mjs'

const {routes,total}=routeStats()

test('survey spans cover each preset once, including fractional final metres',()=>{
 assert.equal(routes.length,9)
 assert.deepEqual(Object.keys(survey.routes).sort(),routes.map(r=>r.key).sort())
 for(const {key,length,matched,name} of routes){
   const {roads,sites}=survey.routes[key]
   let end=0
   for(const row of roads){
     assert.equal(row.start,end,name)
     assert.ok(row.end>row.start&&row.start<length,name)
     assert.ok(Number.isSafeInteger(row.id)&&row.id>0,name)
     assert.equal(typeof row.oneway,'boolean')
     assert.equal(typeof row.reversed,'boolean')
     if(row.lanes!=null)assert.ok(Number.isInteger(row.lanes)&&row.lanes>0,name)
     end=row.end
   }
   assert.equal(end,Math.ceil(length),name)
   assert.equal(matched,length,name)
   assert.equal(new Set(sites.map(site=>site.id)).size,sites.length,name)
   for(const [i,{d,x}] of sites.entries()){
     assert.ok(d>0&&d<length&&Number.isFinite(x),name)
     if(i)assert.ok(d>=sites[i-1].d,name)
   }
 }
 assert.equal(total.length-total.lanes,1760)
 assert.deepEqual(routes.map(r=>r.reversed),[0,2630,1150,0,110,1010,0,0,0])
 assert.equal(total.reversed,4900)
})

test('Pekayon Rush starts on the four-lane toll road beside two elevated decks',()=>{
 const {roads}=survey.routes[routes[1].key]
 assert.ok(roads.filter(r=>r.start<1130).every(r=>r.type==='motorway'&&r.lanes===4&&r.width===20))
 assert.equal(roads.find(r=>r.type==='motorway_link').start,1130)
 assert.equal(roads.find(r=>r.name==='Jalan Ahmad Yani').start,2370)
 const {axes,samples}=survey.japek
 assert.equal(axes.length,3)
 assert.equal(samples.length,271)
 for(const [i,[x,a,b,c]] of samples.entries()){
   assert.equal(x,i*10-120)
   assert.ok(a>b&&b>c,'toll axes at '+x+' m')
 }
})

test('rendered canal stays close to the mapped axis on both banks',()=>{
 const limits={'kalimalang':[1362,.27,2.9],'cikunir-crossing':[142,2.2,4.8],'bekasi-kota':[232,.31,2.8]}
 for(const {key,name,samples,mean,peak} of routes){
   const [count,avg,max]=limits[key]??[0]
   assert.equal(samples,count,name)
   if(count)assert.ok(mean<avg&&peak<max,name)
   else assert.equal(mean,null,name)
 }
 assert.equal(total.samples,1736)
 assert.ok(total.mean<.43&&total.peak<4.8)
})
