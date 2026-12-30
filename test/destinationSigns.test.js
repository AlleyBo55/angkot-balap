import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {network,presets,scale,coordinates} from '../src/routes.js'
import {track,newRace} from '../src/sim.js'
import {directionsFor} from '../src/navigation.js'
import {destinationSigns,drawDestinations,destinationSize,routeBoards} from '../src/destinationSigns.js'

const bytes=readFileSync(new URL('../public/roads.bin',import.meta.url))
const streets=network(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length))
const courses=presets.map(p=>streets.route(p))
const routes=courses.map(track)

// Trace the actual painted glyph and label tiles and sample their centres
// from UVs on each mounted gantry. This also catches reversed winding/UVs.
function readSigns(road){
 const cells=[],mounts=[],markings=[]
 let x=0,y=0,angle=0,accent=false,scale=1
 const canvas=new Proxy({
   scale(k){scale=k},
   translate(a,b){x=a;y=b;accent=false},
   fillRect(){if(this.fillStyle==='#ffcf30')accent=true},
   fillText(name,a,b){cells.push({x:a*scale,y:b*scale,name})},
   rotate(t){angle=t},
   moveTo(a,b){
     cells.push({x:x*scale,y:y*scale,accent,arrow:Math.sign(Math.round(a*Math.cos(angle)-b*Math.sin(angle)))})
   }
 },{get:(t,p)=>t[p]||(()=>{})})
 drawDestinations(canvas)
 const supports={add(name,d){assert.equal(name,'BecakayuSign');mounts.push({d,names:[],arrows:[]})}}
 const faces={set(){},quad(a,b,c,e,color,light,[u,v,r,h]){
   assert.ok(u>=0&&r<=1&&u<r&&h>=0&&v<=1&&h<v)
   assert.ok(a[0]<b[0]&&a[1]>e[1])
   const [w,height]=destinationSize
   const found=cells.filter(p=>p.x>u*w&&p.x<r*w&&p.y>(1-v)*height&&p.y<(1-h)*height)
   assert.equal(found.length,1)
   const board=mounts.at(-1),[cell]=found
   if(cell.name)board.names.push(cell.name)
   else{
     assert.equal(cell.accent,board.arrows.length===0,'only the route row gets a yellow arrow')
     board.arrows.push(cell.arrow)
   }
 }}
 const pavement={set(a,b){markings.push({x:a,z:b})},quad(a,b,c,d){
   // Final triangle is the painted arrowhead. Its tip must point into
   // the same lane as the yellow arrow above, never the optional exit.
   if(c===d||c.every((v,i)=>v===d[i]))markings.at(-1).arrow=Math.sign(b[0])
 }}
 for(let k=0;k<=Math.ceil(road.length/120);k++)destinationSigns(road,k,supports,faces,pavement)
 return {mounts,markings}
}

test('each yellow route row, lane marking and significant HUD turn agrees on all preset courses',()=>{
 for(const [i,road] of routes.entries()){
   const race=newRace(courses[i],0)
   const cues=directionsFor(road,race.zones).filter(c=>c.kind!=='merge'&&c.amount>=.42)
   const boards=routeBoards(road),{mounts,markings}=readSigns(road)
   assert.ok(boards.length>=2)
   assert.equal(new Set(mounts.map(m=>m.d)).size,boards.length)
   assert.equal(markings.length,boards.length)
   for(const [j,b] of boards.entries()){
     const cue=cues.find(c=>Math.abs(c.d-b.junction)<=32)
     const expected=cue?.side??0
     const tag=road.key+' at '+b.junction
     assert.equal(mounts[j].d,b.d,tag)
     assert.deepEqual(mounts[j].names,b.names,tag)
     assert.deepEqual(mounts[j].arrows,b.arrows,tag)
     assert.equal(mounts[j].arrows[0],expected,tag)
     const p=road.at(b.paint,4.92*expected),mark=markings[j]
     assert.ok(Math.hypot(mark.x-p.x,mark.z-p.z)<.01,tag)
     assert.equal(mark.arrow,expected,tag)
     assert.ok(b.d<b.paint&&b.paint<b.junction&&b.junction<=road.length+.5,tag)
   }
   for(const cue of cues.filter(c=>c.kind==='turn')){
     assert.ok(boards.some(b=>Math.abs(b.junction-cue.d)<=32&&b.arrows[0]===cue.side),road.key+' '+cue.d)
   }
 }
 assert.deepEqual(readSigns({...routes[0],key:'custom'}).mounts,[])
})

function board(key,d){
 const road=routes.find(r=>r.key===key)
 const row=routeBoards(road).find(b=>b.junction===d)
 assert.ok(row,key+' '+d)
 return row
}
test('Grand Galaxy lies south of both canal approaches and only Cikunir turns toward it',()=>{
 for(const [key,d,arrows] of [['kalimalang',3893,[0,1]],['cikunir-crossing',571,[-1,0]]]){
   const road=routes.find(r=>r.key===key)
   const [x,y]=road.raw[Math.round(d/4)]
   const [lat,lon]=coordinates([x/scale,y/scale]).split(',').map(Number)
   assert.ok(Math.abs(lon-106.97865)<.0001&&Math.abs(lat+6.24786)<.0003,key)
   const b=board(key,d)
   assert.deepEqual(b.arrows,arrows)
   assert.ok(Math.cos(road.at(b.d).a)*b.arrows[b.names.indexOf('Grand Galaxy')]>.96)
 }
 for(const [d,side] of [[202,-1],[1032,1],[2760,1],[2986,-1],[3246,-1],[3559,-1]]){
   assert.deepEqual(board('kalimalang',d).arrows,[0,side])
 }
 assert.deepEqual(board('kalimalang',5446).arrows,[0])
 assert.deepEqual(board('galaxy-park',4671).arrows,[0])
})

test('Pulau Ribung, Kemang and Kemandoran signs reverse correctly with approach',()=>{
 assert.deepEqual(board('pekayon-circuit',475).arrows,[1,-1])
 assert.deepEqual(board('galaxy-park',2164).arrows,[-1,1])
 assert.deepEqual(board('10073,8202-12224,11301',2918).arrows,[-1,1])
 assert.deepEqual(board('galaxy-park',3170).arrows,[1,-1])
 assert.deepEqual(board('pekayon-circuit',1524).arrows,[1,0])
 assert.deepEqual(board('galaxy-park',1120).arrows,[0,-1])
 assert.deepEqual(board('galaxy-park',1552).arrows,[-1])
 assert.deepEqual(board('galaxy-park',3616).arrows,[-1])
})

test('Bekasi Kota crosses the canal then turns north at BCP',()=>{
 const road=routes.find(r=>r.key==='bekasi-kota')
 assert.ok(!routeBoards(road).some(b=>b.names.includes('Grand Galaxy')))
 for(const [d,dir] of [[938,-1],[1011,1],[1076,-1]]){
   assert.equal(board(road.key,d).arrows[0],dir)
   assert.equal(Math.sign(road.at(d+30).a-road.at(d-30).a),dir)
 }
 assert.deepEqual(board(road.key,2019).arrows,[0,-1])
})
