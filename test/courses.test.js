import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {network,presets,menuRoutes} from '../src/routes.js'
import {angle,newRace,tick,track} from '../src/sim.js'
import {record} from '../src/replay.js'
import {verify} from '../server/verify.js'

const bytes=readFileSync(new URL('../public/roads.bin',import.meta.url))
const streets=network(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length))
const routes=presets.map(streets.route)
const technical=routes.filter(r=>['pekayon-circuit','cikunir-crossing','galaxy-park'].includes(r.key))

test('Kalimalang opens on every fresh load, with custom routes still selectable',()=>{
  for(const saved of [null,'{',JSON.stringify(presets[2]),JSON.stringify(['Custom route',null,null])]){
    const {route,custom}=menuRoutes(streets,saved)
    assert.equal(route.key,'kalimalang')
    assert.equal(route.start,'Jatibening')
    assert.equal(custom,undefined)
  }
  const drawn=routes[1]
  const {route,custom}=menuRoutes(streets,JSON.stringify(['Custom route',drawn.points[0],drawn.points.at(-1)]))
  assert.equal(route.key,'kalimalang')
  assert.equal(custom.key,drawn.key)
})

test('original route keys remain stable and technical races have separate boards',()=>{
  assert.deepEqual(routes.slice(0,5).map(r=>r.key),[
    'kalimalang','10073,8202-12224,11301','13889,5245-15802,9280',
    'pekayon-circuit','cikunir-crossing'
  ])
  assert.deepEqual(technical.map(r=>Math.round(r.length)),[3913,6747,4671])
  assert.equal(new Set(routes.map(r=>r.key)).size,routes.length)
  assert.equal(technical[0].closed,true)
  assert.deepEqual(technical[0].points[0],technical[0].points.at(-1))
  assert.notDeepEqual(technical[1].points[0],technical[1].points.at(-1))
})

test('technical routes only follow connected street segments without backtracking',()=>{
  for(const route of technical){
    const seen=new Set()
    let current=streets.snap(route.points[0])
    for(const [i,point] of route.points.entries()){
      if(i)current=current.edges.find(([next])=>next.p[0]===point[0]&&next.p[1]===point[1])?.[0]
      assert.deepEqual(current?.p,point,route.name+' leaves the street graph at '+point)
      if(route.closed&&i===route.points.length-1)continue
      assert.ok(!seen.has(current),'Repeated junction at '+point)
      seen.add(current)
    }
  }
})

test('technical courses alternate turn directions and avoid overlapping race lanes',()=>{
  for(const route of technical){
    const road=track(route),samples=[]
    let left=0,right=0
    for(let d=0;d<road.length;d+=8){
      const p=road.at(d)
      samples.push(p)
      const turn=road.curve(d,8)*8
      if(turn>0)right+=turn
      else left-=turn
      assert.ok(Math.abs(road.curve(d,100)*100)<Math.PI*.8,'Avoid a U-turn at '+d+' m')
    }
    assert.ok(left>Math.PI&&right>Math.PI)
    if(route.closed)assert.ok(Math.abs(angle(samples[0].a-samples.at(-1).a))<.04)
    for(let i=0;i<samples.length;i++){
      // Ignore the neighbouring 120 m and the common start/finish straight.
      for(let j=i+15;j<samples.length;j++){
        if(route.closed&&road.length-8*(j-i)<120)break
        const dx=samples[i].x-samples[j].x,dz=samples[i].z-samples[j].z
        assert.ok(dx*dx+dz*dz>60*60)
      }
    }
  }
})

test('a complete run of each technical and western course verifies against its server route',()=>{
  for(const route of [...technical,...routes.slice(7)]){
    const car=3,game=newRace(route,car),run=[]
    for(let i=0;!game.over&&i<120*1600;i++){
      const p=game.racers[0]
      const bend=game.track.curve(p.d+20,40)
      const correction=bend*p.v*p.v*.34-p.x*1.75
      const keys={gas:true,brake:Math.abs(bend)>.014&&p.v>25,left:correction<-2,right:correction>2}
      record(run,keys)
      tick(game,keys,1/120)
    }
    assert.ok(game.over)
    const verified=verify({route:route.key,car,name:'Test driver',run})
    assert.equal(verified.ms,Math.floor(game.t*1000))
    assert.equal(verified.place,game.place)
  }
})

test('Jatiwaringin and Pondok Gede have separate approaches and a common plaza finish',async()=>{
 const {course}=await import('../server/verify.js')
 const [jati,pondok]=routes.slice(7)
 assert.deepEqual([jati.key,pondok.key],['jatiwaringin','pondok-gede'])
 assert.deepEqual([jati,pondok].map(r=>Math.round(r.length)),[5075,16772])
 assert.equal(pondok.start,'Bekasi Cyber Park')
 assert.equal(jati.start,'Kalimalang')
 assert.deepEqual(pondok.points.at(-1),jati.points.at(-1))
 assert.notDeepEqual(pondok.points[0],jati.points[0])
 for(const route of [jati,pondok]){
   const data=['Custom route',route.points[0],route.points.at(-1),'Start','Finish']
   const {custom}=menuRoutes(streets,JSON.stringify(data))
   assert.ok(custom.length>500)
   assert.deepEqual(course(custom.key).points,custom.points)
   assert.ok(custom.points.at(-1)[0]<0)
   assert.notEqual(custom.key,route.key)
 }
})
