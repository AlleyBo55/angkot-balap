import assert from 'node:assert/strict'
import test from 'node:test'
import {course} from '../server/verify.js'
import sites from '../src/places.json' with {type:'json'}
import {track} from '../src/sim.js'
import {shelterAt,shelter,printShelters} from '../src/halte.js'
import {sceneReserves} from '../src/streetScenes.js'
import {flyoverGround} from '../src/summareconGround.js'
import {northPier,ramp,southPier} from '../src/flyoverProfile.js'

function counter(check){
 let ox=0,oz=0,cos=1,sin=0
 return {
   quads:0,panels:[],
   set(x=0,z=0,a=0){
     assert.ok(Number.isFinite(x+z+a))
     ox=x;oz=z;cos=Math.cos(a);sin=Math.sin(a)
   },
   quad(a,b,c,d,color,l,uv){
     assert.ok([...a,...b,...c,...d].every(Number.isFinite))
     if(check)for(const [x,,z] of [a,b,c,d])check(ox+x*cos+z*sin,oz+z*cos-x*sin)
     if(uv)this.panels.push({uv,l})
     this.quads++
   },
   box(x,y,z,w,h,d){
     assert.ok(Number.isFinite(x+y+z)&&w>0&&h>0&&d>0)
     this.quads+=6
   }
 }
}

test('the bus stop kit is reserved once per site and weather detail stays within the city sign atlas',()=>{
 const used=[]
 for(const [id,records] of Object.entries(sites)){
   const road=track(course(id)),reserved=[]
   sceneReserves(road,records,reserved)
   for(const p of records.filter(p=>p.kind==='bus')){
     const site=shelterAt(p)
     if(!site)continue
     used.push(site.index)
     assert.ok(reserved.some(([d,s,r,l,h])=>d===site.d&&s===Math.sign(p.x)&&r>=3.33&&l<=8&&h>=10.8))
     assert.ok(Math.abs(site.x)-1.35>7.36)
     const build=(tier,night,wet)=>{
       const b=counter(),signs=counter()
       shelter(b,signs,site,{tier,climate:{night,wet}})
       assert.ok(b.quads<520)
       assert.equal(signs.quads,3,'two diffusers and the stop name only')
       for(const {uv:[l,t,r,b]} of signs.panels)assert.ok(.25<=l&&l<r&&r<=1&&0<b&&b<t&&t<=3/32)
       return {faces:b.quads,tube:signs.panels[0].l}
     }
     const rain=build('high',true,.96),dry=build('high',false,0),low=build('low',true,.96)
     assert.ok(rain.tube>dry.tube)
     assert.ok(rain.faces>dry.faces&&dry.faces>low.faces)
   }
 }
 assert.deepEqual(used.sort(),[0,1,2,3,4,5,6,7])
 let x,y
 printShelters({
   translate(u,v){x=u;y=v},save(){},restore(){},fillText(){},
   fillRect(u,v,w,h){assert.ok(x+u>=512&&y+v>=1856&&x+u+w<=2048&&y+v+h<=2048)}
 })
})

test('Summarecon valley trees stay outside the deck and railway, including the low tier',()=>{
 const road=track(course('bekasi-kota'))
 const origin=road.at(2645,4.25),cos=Math.cos(.55),sin=Math.sin(.55)
 for(const low of [true,false]){
   let trees=0
   const districts=new Set()
   // Check the transformed edges of the crowns and walls against the
   // catenary axis, which runs at an angle to the flyover.
   const clearance=kind=>(x,z)=>{
     const dx=x-origin.x,dz=z-origin.z
     const along=dx*cos+dz*sin,lateral=dz*cos-dx*sin
     assert.ok(Math.abs(lateral)>=27)
     if(Math.abs(lateral)<125&&Math.abs(along)>45&&Math.abs(along)<180)
       districts.add([kind,Math.sign(along),Math.sign(lateral)].join('/'))
   }
   for(let key=Math.floor(ramp/120);key*120<road.length;key++){
     const props=counter(),foliage=counter(clearance('trees')),facades=counter(clearance('walls'))
     const plant=(d,x,type,h)=>{
       assert.ok(d<southPier-6||d>northPier+6)
       assert.ok(x< -8.5||x>17)
       if(type!==2)assert.ok(Math.abs(x)>17)
       assert.ok(h>0&&Number.isFinite(h))
       trees++
     }
     flyoverGround(road,key,{props,trees:foliage,treeUV:Array(4).fill([0,1,1,0]),facades,plant,low})
     assert.ok(props.quads<1600)
     assert.ok(facades.quads<320&&foliage.quads<480)
   }
   assert.equal(districts.size,8,'trees and buildings occupy all four corners of the rail crossing')
   assert.ok(trees>70)
 }
})
