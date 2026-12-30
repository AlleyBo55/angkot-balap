import assert from 'node:assert/strict'
import test from 'node:test'
import specs from '../src/bodies.json' with {type:'json'}
import {buildFleet} from '../src/fleet.js'

test('door shut lines end at the lintel and sill, with no duplicate passenger jambs',()=>{
 for(const body of Object.keys(specs)){
   const {position,uv,color}=buildFleet({body},true).paint.attributes
   const header=body==='long'||body==='kapsul'?755:714
   for(const side of [-1,1]){
     const strips=new Map()
     for(let i=0;i<position.count;i++){
       // Stamped joints use 24% exposure on both sides of the shell.
       if(position.getX(i)*side<=0||Math.round(color.getX(i)*200)!==48)continue
       const u=Math.round(uv.getX(i)*1254),v=(1-uv.getY(i))*1254
       if(!strips.has(u))strips.set(u,[])
       strips.get(u).push([v,position.getY(i)])
     }
     // Two edges per strip. Only the cab door has one on the open side.
     assert.equal(strips.size,side<0?2:6,body)
     for(const points of strips.values()){
       const top=Math.min(...points.map(([v])=>v))
       const bottom=Math.min(...points.map(([,y])=>y))
       assert.ok(Math.abs(top-header)<.2,body+' header at '+top)
       assert.ok(bottom>=.35&&bottom<.39,body+' sill at '+bottom)
     }
   }
 }
})

// Pixel centres measured on the source sheets, down from the A-pillar
// towards the wheel opening. Sample inside triangles as well as on edges.
const carry=[[145,900],[133,920],[124.5,940],[122.5,960],[120.5,980],[119.5,1000],[118.5,1010]]
const mikro=[[177.5,900],[176.5,920],[176.5,940],[176.5,960],[176.5,980],[176.5,1000],[176.5,1010]]
const espass=[[191.5,900],[190.5,920],[189.5,940],[189.5,960],[189.5,980],[188.5,1000],[188.5,1010]]
const hinges={classic:[-1.78,carry],futura:[-1.67,carry],apv:[-1.2,mikro],modern:[-1.47,mikro],van:[-1.53,espass]}

test('the painted hinge on each short cab follows the same longitudinal plane on both sides',()=>{
 for(const [body,[hinge,pixels]] of Object.entries(hinges)){
   const {paint}=buildFleet({body},true)
   const {position,uv,color}=paint.attributes,index=paint.index.array
   for(const side of [-1,1]){
     const sampled=new Set()
     for(let i=0;i<index.length;i+=3){
       const a=index[i],b=index[i+1],c=index[i+2]
       if(position.getX(a)*side<=0||position.getZ(a)>-.9)continue
       if(Math.round(color.getX(a)*200)!==(side<0?204:162))continue
       const x=uv.getX(a)*1254,y=(1-uv.getY(a))*1254
       if(x>300||y<850||y>1060)continue
       const bx=uv.getX(b)*1254-x,by=(1-uv.getY(b))*1254-y
       const cx=uv.getX(c)*1254-x,cy=(1-uv.getY(c))*1254-y
       const det=bx*cy-by*cx
       if(Math.abs(det)<.001)continue
       for(const [u,v] of pixels){
         const s=((u-x)*cy-(v-y)*cx)/det,t=(bx*(v-y)-by*(u-x))/det
         if(s<-.0001||t<-.0001||s+t>1.0001)continue
         const z=(1-s-t)*position.getZ(a)+s*position.getZ(b)+t*position.getZ(c)
         assert.ok(Math.abs(z-hinge)<.008,body+' at '+[u,v]+' shifted by '+Math.round((z-hinge)*1000)+' mm')
         sampled.add(v)
       }
     }
     assert.equal(sampled.size,pixels.length,body+' missing hinge pixels')
   }
 }
})
