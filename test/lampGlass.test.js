import test from 'node:test'
import assert from 'node:assert/strict'
import espass from '../src/fascia-meshes.json' with {type:'json'}
import kijang from '../src/optics-meshes.json' with {type:'json'}
import coaches from '../src/coachlights.json' with {type:'json'}

test('lamp prisms stop at the Blender glass boundaries on every coach',()=>{
 for(const pack of [espass,kijang,coaches]){
   for(const [name,payload] of Object.entries(pack)){
     if(name==='lensRanges'||name.startsWith('Bumper'))continue
     const bytes=Buffer.from(payload,'base64')
     const count=bytes.readUInt16LE(0),glass=new Uint8Array(count)
     assert.ok(pack.lensRanges[name]?.length,name)
     let previous=0
     for(const [start,end] of pack.lensRanges[name]){
       assert.ok(previous<=start&&start<end&&end<=count,name)
       glass.fill(1,start,end)
       previous=end
     }
     // Grilles, emblems, hatch handles and plates occupy the centre.
     for(let i=0;i<count;i++){
       if(glass[i])assert.ok(Math.abs(bytes.readInt16LE(2+12*i))>400,name)
     }
     for(let i=2+count*12;i<bytes.length;i+=6){
       const a=glass[bytes.readUInt16LE(i)]
       assert.equal(a,glass[bytes.readUInt16LE(i+2)],name)
       assert.equal(a,glass[bytes.readUInt16LE(i+4)],name)
     }
   }
 }
})
