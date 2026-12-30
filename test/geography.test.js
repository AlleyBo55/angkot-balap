import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {network,presets,distance,scale} from '../src/routes.js'
import {track} from '../src/sim.js'
import {streetSides} from '../src/streetSide.js'
import {Vector3} from 'three'
import {bridgeSpan} from '../src/bridgeSpan.js'
import {sideRoads} from '../src/sideRoads.js'
import arms from '../src/sideRoads.json' with {type:'json'}
import neighbourhood from '../src/neighbourhood.json' with {type:'json'}
import {viewpoint,stops,nextStop} from '../src/geography.js'
import {landmarksAt} from '../src/geography.js'
import {landmarkFrame} from '../src/tour.js'
import offsets from '../src/southBank.json' with {type:'json'}
import {banks,southBank} from '../src/banks.js'
import profiles from '../src/banks.json' with {type:'json'}
import places from '../src/places.json' with {type:'json'}

const bytes=readFileSync(new URL('../public/roads.bin',import.meta.url))
const streets=network(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length))
const routes=presets.map(streets.route)
const sprint=routes.find(r=>r.key==='kalimalang')

// Measure against segments, not just vertices. The simplified Kalimalang
// polyline skips junction nodes and has three points between graph vertices.
function distanceTo(layer){
  const segments=[]
  for(const line of streets.layers[layer])for(let i=1;i<line.length;i++){
    const [x,y]=line[i-1],u=line[i][0]-x,v=line[i][1]-y,w=u*u+v*v
    if(w)segments.push({x,y,u,v,w})
  }
  return ([a,b])=>{
    let min=Infinity
    for(const {x,y,u,v,w} of segments){
      const t=Math.max(0,Math.min(1,((a-x)*u+(b-y)*v)/w))
      min=Math.min(min,(a-x-u*t)**2+(b-y-v*t)**2)
    }
    return Math.sqrt(min)*scale
  }
}
const water=distanceTo(0),majorRoad=distanceTo(3)

test('map links clamp to the snapped endpoints of each race',()=>{
  for(const [i,r] of routes.entries()){
    const [,from,to]=presets[i]
    for(const [d,anchor] of [[-100,from],[r.length+100,to]]){
      const view=viewpoint(r,d)
      assert.ok(distance(view.world,streets.snap(anchor).p)<.001,r.name+' at '+d)
      assert.equal(new URL(view.pano).searchParams.get('viewpoint'),view.point)
      assert.equal(new URL(view.satellite).searchParams.get('center'),view.point)
    }
  }
  assert.equal(viewpoint(sprint,0).point,'-6.249638,106.943804')
  assert.equal(viewpoint(sprint,sprint.length).point,'-6.246817,106.992443')
})

test('all preset routes follow the original streets, with bounded drift from rounded corners',()=>{
  const edges=new Set()
  for(const layer of streets.layers.slice(1))for(const line of layer){
    for(let i=1;i<line.length;i++){
      edges.add(line[i-1]+'>'+line[i])
      edges.add(line[i]+'>'+line[i-1])
    }
  }
  // Corners still round off for the racing lane. Position errors must
  // not accumulate down the whole course or leave the circuit open.
  const limits={'kalimalang':.75,'10073,8202-12224,11301':2.6,'13889,5245-15802,9280':7,
    'pekayon-circuit':7.5,'cikunir-crossing':10,'bekasi-kota':8,'galaxy-park':6.6,'jatiwaringin':1.9,'pondok-gede':10}
  for(const r of routes){
    const road=track(r),[ox,oy]=r.points[0]
    if(r!==sprint)for(let j=1;j<r.points.length;j++){
      const edge=r.points[j-1]+'>'+r.points[j]
      assert.ok(edges.has(edge),r.name+' leaves the network at '+edge)
    }
    assert.equal(road.raw.length,Math.ceil(r.length/4)+1)
    for(const [i,[x,y]] of road.raw.entries()){
      const d=Math.min(i*4,r.length),p=road.at(d),{world}=viewpoint(r,d)
      const at=r.name+' at '+d+' m'
      assert.ok(distance([x/scale,y/scale],world)<.001,at)
      const drift=Math.hypot(p.x+ox*scale-x,p.z+oy*scale-y)
      assert.ok(drift<=limits[r.key],at+' drifted '+drift+' m')
      if(i===0||d===r.length)assert.ok(drift<1e-6,at+' must meet the mapped endpoint')
      if(i){
        const last=road.at((i-1)*4)
        const rate=Math.hypot(p.x-last.x,p.z-last.z)/(d-(i-1)*4)
        assert.ok(rate>.72&&rate<1.11,at+' has a collapsed or stretched section')
        const tangent=Math.atan2(p.z-last.z,p.x-last.x)
        assert.ok(Math.cos(tangent-last.a)>.99999,at+' disagrees with the camera heading')
      }
      if(r===sprint)assert.ok(majorRoad(world)<.6,at+' left the mapped road')
    }
  }
})

test('canal and both toll decks follow the bundled water and road layers',()=>{
  for(const r of routes){
    const road=track(r),[ox,oy]=r.points[0],rows=profiles[r.key]
    const crossing=r.key==='cikunir-crossing'
    if(r===sprint||crossing)assert.equal(rows.length,crossing?28:273)
    for(const [i,[river,lane,deck1,deck2]] of (rows||[]).entries()){
      const {world:[x,y],heading}=viewpoint(r,i*20),a=heading*Math.PI/180
      const at=l=>[x+l*Math.cos(a)/scale,y+l*Math.sin(a)/scale]
      const label=r.name+' at '+i*20+' m'
      assert.ok(water(at(river))<.15,label)
      for(const deck of [deck1,deck2])assert.ok(majorRoad(at(deck))<.15,label)
      // At BCP the opposite carriageway diverges. The extractor carries
      // forward the last usable offset for this final cross section only.
      if(r===sprint&&i*20===5440)assert.equal(lane,rows[i-1][1])
      else assert.ok(majorRoad(at(lane))<.4,label)
    }
    const errors=[]
    for(let d=0;d<r.length;d+=4){
      const b=banks(road,d),label=r.name+' at '+d+' m'
      if(r!==sprint&&(!crossing||d>=568)){
        assert.equal(b,null,label)
        continue
      }
      assert.ok(b.near>=9.65&&b.lane-b.far>=6.399&&b.deck2-b.deck1>=12.899,label)
      assert.ok(b.far-b.near>=16.999&&b.far-b.near<=24.001,label)
      const p=road.at(d,(b.near+b.far)/2)
      errors.push(water([ox+p.x/scale,oy+p.z/scale]))
    }
    // The widened westbound Cikunir lane pushes the canal further out.
    if(errors.length){
      assert.ok(Math.max(...errors)<(crossing?4.8:2.9),r.name)
      assert.ok(errors.reduce((a,b)=>a+b,0)/errors.length<(crossing?2.2:.27),r.name)
    }
  }
})

test('Kalimalang bridge centres and signed landmark offsets match the mapped approach',()=>{
  const spans=places.kalimalang.filter(s=>s.kind==='bridge'||s.kind==='footpath')
  assert.equal(spans.length,16)
  for(const {d,x,lo,hi,name} of spans){
    const {near,far}=banks(sprint,d)
    assert.ok(lo<x&&x<hi&&near<x&&x<far,name+' at '+d+' m')
  }
  assert.deepEqual(stops.filter(s=>s.kind==='bridge'||s.kind==='hospital'||s.kind==='mall').map(s=>s.name),
    ['Jembatan Caman','Primaya Hospital','Grand Metropolitan','Metropolitan Mall','Bekasi Cyber Park'])
  assert.equal(nextStop(0).name,'Jalan Jatibening')
  assert.equal(nextStop(sprint.length).name,'Simpang BCP')
  for(const site of stops){
    assert.equal(nextStop(site.d),site)
    const {point,heading}=viewpoint(sprint,site.d),[lat,lon]=point.split(',').map(Number)
    // Local metres per degree near 6.25° S. Sites and offsets are rounded.
    const east=(site.lon-lon)*110630,north=(site.lat-lat)*110575,a=heading*Math.PI/180
    assert.ok(Math.abs(Math.hypot(east,north)-Math.abs(site.x))<2,site.name)
    if(site.x)assert.equal(Math.sign(east*Math.cos(a)-north*Math.sin(a)),Math.sign(site.x),site.name)
  }
})

test('Bekasi Kota uses the left bank up to the crossing and ends on the Summarecon flyover',()=>{
 const route=routes.find(r=>r.key==='bekasi-kota')
 for(const [i,[river,lane,deck1,deck2]] of offsets.entries()){
   const {world:[x,y],heading}=viewpoint(route,i*20)
   const a=heading*Math.PI/180
   const at=m=>[x-m*Math.cos(a)/scale,y-m*Math.sin(a)/scale]
   assert.ok(water(at(river))<.2,'canal at '+i*20)
   for(const d of [lane,deck1,deck2])assert.ok(majorRoad(at(d))<.42,'deck at '+i*20)
   assert.ok(southBank(i*20).near>=8.85)
 }
 assert.equal(southBank(928),null)
 const list=landmarksAt(route.key)
 assert.equal(list[0].name,'Grand Metropolitan')
 assert.match(list.at(-1).name,/Summarecon/)
 assert.ok(route.length-list.at(-1).d<300)
})

test('preview approaches each landmark on every course in portrait and landscape',()=>{
 for(const course of routes){
   const road=track(course)
   const places=landmarksAt(course.key)
   assert.ok(places.length>0)
   for(const place of places){
     assert.ok(place.d<=course.length,place.name)
     for(const aspect of [.7,1.92]){
       const {from,target,height}=landmarkFrame(road,place,aspect)
       assert.ok(Number.isFinite(height+from.x+from.z+target.x+target.z))
       assert.ok(Math.hypot(from.x-target.x,from.z-target.z)>5)
     }
   }
 }
})

test('mapped bridge decks join each road at the correct end, including the diagonal BCP approach',()=>{
  for(const route of [sprint,routes.find(r=>r.key==='bekasi-kota')]){
    const road=track(route)
    for(const site of places[route.key].filter(p=>p.kind==='bridge')){
      const {near,far,matrix}=bridgeSpan(road,site),s=Math.sign(site.x)
      const lane=s<0?southBank(far).lane:banks(road,far).lane
      const start=road.at(near,s*7.44),end=road.at(far,s*(lane-4.66))
      assert.ok(matrix.determinant()>0)
      for(const [p,k] of [[start,-s],[end,s]]){
        const v=new Vector3(k*18,.18,0).applyMatrix4(matrix)
        assert.ok(Math.hypot(v.x-p.x,v.z-p.z)<.001)
      }
      if(site.d===5417)assert.ok(near>5440&&far<5400)
      if(site.name==='Jembatan Caman')assert.ok(near>1024&&far<1020)
    }
  }
})

test('both ends of a Kalimalang street are clipped outside the widened carriageways',()=>{
  for(const [d,x,e,y] of Object.values(neighbourhood.roads).flat()){
    for(const [at,lateral] of [[d,x],[e,y]]){
      if(lateral<0)assert.ok(lateral<=-7.29)
      else assert.ok(lateral>=banks(sprint,at).lane+4.58)
    }
  }
})

test('mapped side streets cut matching kerb gaps and remain clear of the racing line',()=>{
  const props={set(){},quad(){}}
  for(const r of routes){
    const road=track(r),rows=arms[r.key],chunks=new Map()
    const samples=road.raw.map((_,i)=>road.at(i*4))
    let pieces=0
    const street={set(){},quad(a,b,c,d){
      pieces++
      for(const [x,y,z] of [a,b,c,d]){
        assert.ok(Number.isFinite(x+y+z))
        for(const p of samples)assert.ok((p.x-x)**2+(p.z-z)**2>6.8**2)
      }
    }}
    for(let i=0;i<=Math.ceil(r.length/120);i++)chunks.set(i,sideRoads(road,i,street,props))
    assert.ok(pieces>0,r.name)
    assert.equal(pieces,rows.reduce((sum,row)=>sum+(row.length-3)/2,0))
    const open=(d,s)=>chunks.get(Math.floor(d/120))(d,s)
    for(const [d,side] of rows)assert.ok(open(d,side))
    if(r===sprint){
      assert.ok(open(2174,-1)) // Jalan Pemuda Patriot
      assert.ok(!open(2174,1))
    }
    if(r.key==='pekayon-circuit')assert.ok(open(475,-1)) // Kemang Pratama
    if(r.key==='galaxy-park')assert.ok(open(2164,1)) // same junction in reverse
  }
})

test('each named turn with an observed direction has an opening on that side of its approach',()=>{
  for(const r of routes){
    const road=track(r)
    const exits=arms[r.key].map(([d,s])=>[d,s])
    if(r===sprint){
      // The right side here leads over the canal. An entrance on the
      // opposite bank does not count as an exit on the racing lane.
      exits.push(...neighbourhood.entries.filter(([,s])=>s<0))
      for(const p of places.kalimalang.filter(p=>p.kind==='bridge')){
        exits.push([bridgeSpan(road,p).near,1])
      }
    }
    for(const {d,name,kind} of places[r.key]){
      if(kind!=='junction')continue
      for(const side of streetSides(road,d)){
        assert.ok(exits.some(([at,s])=>s===side&&Math.abs(at-d)<18),r.name+' at '+name)
      }
    }
  }
})
