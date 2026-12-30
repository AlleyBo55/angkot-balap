import test from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {build} from 'esbuild'
import {course} from '../server/verify.js'
import {track} from '../src/sim.js'
import places from '../src/places.json' with {type:'json'}
import {banks} from '../src/banks.js'
import {landmarksAt} from '../src/geography.js'
import {landmarkFrame} from '../src/tour.js'

// Compile the real packed Blender geometries and UV sheets, stubbing only
// canvas painting. This catches a broken asset key or off-road placement.
const {outputFiles}=await build({stdin:{
 contents:"export * from './src/locations.js';export {Group,Box3,Vector3} from 'three'",
 resolveDir:process.cwd()},bundle:true,platform:'node',format:'cjs',write:false})
const compiled={exports:{}}
Function('module','exports','require',outputFiles[0].text)(compiled,compiled.exports,createRequire(import.meta.url))
const {locations,Group,Box3,Vector3}=compiled.exports
const labels=new Set()
const ctx=new Proxy({
 fillText(s){labels.add(s)},
 createLinearGradient(){return ctx},createRadialGradient(){return ctx}
},{get:(obj,k)=>obj[k]||(()=>{})})
globalThis.document={createElement(){return {getContext:()=>ctx}}}

const roads=new Map()
function site(key,d,name,side){
 if(!roads.has(key))roads.set(key,track(course(key)))
 const road=roads.get(key)
 const group=new Group(),kit={add(){}}
 locations(group,road,Math.floor(d/120),kit,kit)
 const building=group.getObjectByName(name)
 assert.ok(building,key+' '+name+' missing')
 const pos=road.at(d),right=road.at(d,1)
 const offset=(right.x-pos.x)*(building.position.x-pos.x)+(right.z-pos.z)*(building.position.z-pos.z)
 const bank=banks(road,d)
 assert.ok(side*offset>(side===1&&bank?bank.lane+6:9),key+' '+name+' misplaced')
 const box=new Box3().setFromObject(building,true)
 const size=box.getSize(new Vector3())
 assert.ok(size.y>6&&Number.isFinite(size.length()))
 for(const part of ['Nameplate','Glazing']){
   const mesh=building.getObjectByName(part)
   assert.ok(mesh.geometry.index.count>0&&mesh.material.map)
   assert.ok(mesh.geometry.attributes.uv.array.every(v=>Number.isFinite(v)&&v>=0&&v<=1))
 }
 return {building,height:size.y,offset}
}
test('setbacks follow the mapped centre, leaving room for buildings in front of and behind each lot',()=>{
 for(const [key,name,centre,depth] of [
   ['kalimalang','Grand Metropolitan',114,27],['kalimalang','Metropolitan Mall',124,26],
   ['kalimalang','Lagoon Avenue',450,27],['10073,8202-12224,11301','Lagoon Avenue',310,27],
   ['bekasi-kota','Grand Center Point',122,15],['13889,5245-15802,9280','Bekasi Cyber Park',-154,26]
 ]){
   const stop=landmarksAt(key).find(p=>p.name===name)
   assert.equal(stop.x,centre)
   const side=Math.sign(centre)
   const {offset}=site(key,stop.d,name,side)
   assert.ok(Math.abs(offset+side*depth-centre)<.01,name)
   const road=roads.get(key),kit={add(){}}
   const local=locations(new Group(),road,Math.floor(stop.d/120),kit,kit)
   const edge=Math.abs(offset)
   assert.ok(local.clear(stop.d,side,edge-20,edge-8,4),name+' frontage')
   assert.ok(!local.clear(stop.d,side,edge+1,edge+10,4),name+' collision')
   assert.ok(local.clear(stop.d,side,edge+depth*2+10,edge+depth*2+20,4),name+' background')
   const {target,from}=landmarkFrame(road,stop,1.6)
   const entrance=road.at(stop.d,offset)
   assert.ok(Math.hypot(target.x-entrance.x,target.z-entrance.z)<14,name+' preview aim')
   assert.ok(Math.hypot(target.x-from.x,target.z-from.z)<160,name+' preview range')
 }
})
test('Lagoon Avenue faces the mapped bank on all three approaches with two high-rise towers',()=>{
 for(const [key,d] of [['kalimalang',3957],['10073,8202-12224,11301',671],['cikunir-crossing',982]]){
   const {building,height}=site(key,d,'Lagoon Avenue',1)
   assert.ok(height>130)
   for(const name of ['Emerald Tower','Barclay Tower'])assert.ok(building.getObjectByName(name))
 }
 assert.ok([...labels].some(s=>/GRAND\s+KAMALA\s+LAGOON/.test(s)))
})
test('the new central route passes the mall, hospital, hotel, apartments and Patriot stadium',()=>{
 const key='bekasi-kota'
 const mapped=name=>{
   const p=places[key].find(p=>p.name===name)
   assert.ok(p,name+' missing from route data')
   return site(key,p.d,p.name,Math.sign(p.x))
 }
 mapped('Grand Metropolitan')
 mapped('Metropolitan Mall')
 mapped('Hotel Horison Bekasi')
 mapped('Bekasi Cyber Park')
 mapped('Aston Imperial')
 site(key,1348,'Grand Center Point',1)
 mapped('RS Mitra Keluarga Bekasi')
 const {building,height}=mapped('Stadion Patriot Candrabhaga')
 assert.ok(height>30&&building.getObjectByName('PatriotBowl'))
})
test('Galaxy and Pakuwon have distinct podiums and the same Pakuwon towers from either route',()=>{
 const galaxy=site('galaxy-park',24,'Grand Galaxy Park',1)
 assert.equal(galaxy.building.getObjectByName('GrandMall').userData.model,'GalaxyPromenade')
 for(const [key,d,side] of [['galaxy-park',3493,-1],['10073,8202-12224,11301',2596,1]]){
   const {building,height}=site(key,d,'Pakuwon Mall',side)
   assert.ok(height>124)
   assert.equal(building.getObjectByName('GrandMall').userData.model,'PakuwonPodium')
   for(const name of ['Amor Tower','Bella Tower'])assert.ok(building.getObjectByName(name))
 }
})
