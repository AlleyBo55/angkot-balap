import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {network,presets} from '../src/routes.js'
import {viewpoint} from '../src/geography.js'
import index from '../tools/street-references.json' with {type:'json'}
import stops from '../src/streetPhotos.json' with {type:'json'}

const map=network(Uint8Array.from(readFileSync(new URL('../public/roads.bin',import.meta.url))).buffer)
const routes=presets.map(map.route)

test('KartaView metadata keeps forward and reverse samples separate on all presets',()=>{
 assert.equal(index.license,'https://creativecommons.org/licenses/by-sa/4.0/')
 assert.ok(index.attribution.includes('© Grab and KartaView Contributors'))
 assert.equal(index.stepMetres,25)
 for(const route of routes){
   const samples=index.routes[route.key]
   const ids=new Set(),distances=new Set()
   assert.ok(samples.forward.length>0)
   for(const direction of ['forward','reverse']){
     let previous=-1
     for(const x of samples[direction]){
       assert.ok(x.d>previous&&x.d<=route.length&&x.d%index.stepMetres===0)
       previous=x.d
       assert.ok(!ids.has(x.id)&&!distances.has(x.d))
       ids.add(x.id)
       distances.add(x.d)
       assert.ok([x.id,x.frame,x.sequence].every(Number.isSafeInteger))
       assert.equal('inferred' in x,x.heading===null)
       const bearing=x.heading??x.inferred
       assert.ok(bearing>=0&&bearing<360)
       const {point,heading}=viewpoint(route,x.d)
       const [lat,lon]=point.split(',').map(Number)
       assert.ok(Math.hypot(lat-x.lat,lon-x.lon)*111320<20)
       const error=Math.abs((bearing-heading+540)%360-180)
       assert.ok(direction==='forward'?error<20:error>160)
     }
   }
 }
})

test('each route has a matched forward stop available offline',()=>{
 for(const route of routes){
   const {forward}=index.routes[route.key]
   const matched=stops[route.key].filter(s=>forward.some(x=>x.id===s.id&&x.d===s.d))
   assert.ok(matched.length>0,route.name)
   for(const s of matched){
     const x=forward.find(x=>x.id===s.id)
     for(const key of ['lat','lon','heading','date'])assert.equal(x[key],s[key])
   }
 }
})

test('Bekasi Kota follows the Summarecon approach, screen and descent on one dated run',()=>{
 const {forward}=index.routes['bekasi-kota']
 const photos=stops['bekasi-kota'].filter(p=>p.d>=2300&&p.d<=2800)
 assert.deepEqual(photos.map(p=>p.d),[2300,2450,2550,2600,2725,2750,2800])
 assert.ok(photos.every(p=>forward.find(f=>f.id===p.id)?.sequence===2325006))
 checkCredits(photos,forward)
})

test('Jatiwaringin follows the two overpasses, campus and plaza approach with dated offline previews',()=>{
 const {forward}=index.routes.jatiwaringin
 assert.deepEqual(forward.map(x=>x.d),Array.from({length:203},(_,i)=>i*25))
 const photos=stops.jatiwaringin
 assert.deepEqual(photos.map(s=>s.d),[0,225,1375,2200,3775,4350,4625,4825])
 checkCredits(photos,forward)
})

test('Pondok Gede follows the Cyber Park route and shares the correct Pekayon and plaza shots',()=>{
 const {forward,reverse}=index.routes['pondok-gede']
 assert.equal(forward.length,579)
 assert.equal(reverse.length,16)
 const photos=stops['pondok-gede']
 assert.deepEqual(photos.map(s=>s.d),[0,1550,3150,4800,5750,7775,8675,14900,15250,16525])
 assert.equal(photos[2].file,stops['pekayon-circuit'].find(s=>s.d===1000).file)
 assert.equal(photos.at(-1).file,stops.jatiwaringin.at(-1).file)
 checkCredits(photos,forward)
})

function checkCredits(photos,forward){
 const notice=readFileSync(new URL('../public/NOTICE.txt',import.meta.url),'utf8')
 for(const shot of photos){
   const match=forward.find(x=>x.d===shot.d)
   assert.equal(shot.id,match.id)
   assert.equal(shot.date,match.date)
   assert.ok(notice.includes(shot.id+' · '+shot.date+' · '+index.source.replace('{id}',shot.id)))
 }
}
