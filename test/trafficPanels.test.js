import test from 'node:test'
import assert from 'node:assert/strict'
import {Ray,Vector3} from 'three'
import traffic from '../src/traffic-meshes.json' with {type:'json'}
import avanza from '../src/avanza-meshes.json' with {type:'json'}

// Probe the packed mesh in millimetres. Testing projected visibility catches
// seams hidden inside a curved door and strips bridging two moving panels.
function probe(name){
 const data=Buffer.from(traffic[name]??avanza[name],'base64')
 const count=data.readUInt16LE()
 const positions=[],colors=[]
 for(let i=0;i<count;i++){
   const p=2+12*i
   positions.push(new Vector3(data.readInt16LE(p),data.readInt16LE(p+2),data.readInt16LE(p+4)))
   colors.push(data.readUIntBE(p+9,3))
 }
 const start=2+count*12
 const indices=new Uint16Array(data.buffer,data.byteOffset+start,(data.length-start)/2)
 return (side,y,z)=>{
   const ray=new Ray(new Vector3(side*2000,y,z),new Vector3(-side,0,0))
   const point=new Vector3(),hits=new Map()
   for(let i=0;i<indices.length;i+=3){
     const a=indices[i],b=indices[i+1],c=indices[i+2]
     if(!ray.intersectTriangle(positions[a],positions[b],positions[c],false,point))continue
     const color=colors[a],depth=point.x*side
     if(depth>0&&depth>(hits.get(color)??0))hits.set(color,depth)
   }
   return hits
 }
}

const jamb=0x111416,foot=0x52585b
const samples={
 RoofWagon:[[-1106,864,jamb],[-72,864,jamb],[876,864,jamb],[-72,1490,jamb],[876,1490,jamb]],
 LightCab:[[-1924,650,jamb],[-751,650,jamb],[-751,1110,jamb],[-1352,836,foot]],
 DieselCab:[[-1452,1080,jamb],[-1452,1336,jamb],[-2525,1170,jamb]],
 GranMax:[[-1460,735,jamb],[-1320,676,foot],[-850,354,foot],[-30,354,foot],[809,1370,0x818588]],
 AvanzaG:[[-954,1055,foot],[-1475,644,foot],[0,302,foot]]
}
for(const [name,points] of Object.entries(samples)){
 test(name+' door reveals follow the shell on both sides',()=>{
   const at=probe(name),paint=name==='AvanzaG'?0xbcc1c6:0xf6bb19
   for(const side of [-1,1]){
     for(const [z,y,material] of points){
       const hits=at(side,y,z),gap=hits.get(material)-hits.get(paint)
       const where=name+' side '+side+' at '+[z,y]
       assert.equal(hits.get(material),Math.max(...hits.values()),where+' hidden joint')
       assert.ok(gap>0&&gap<8,where+' gap '+gap+' mm')
       if(name==='RoofWagon'&&y===864){
         for(const offset of [-24,24]){
           const trim=at(side,y,z+offset)
           assert.equal(trim.get(0x818788),Math.max(...trim.values()),where+' missing moulding')
         }
       }
     }
   }
 })
}
