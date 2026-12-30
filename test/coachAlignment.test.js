import assert from 'node:assert/strict'
import test from 'node:test'
import {build} from 'esbuild'
import {platePanel} from '../src/plates.js'
import coaches from '../src/coachlights.json' with {type:'json'}
import kijang from '../src/optics-meshes.json' with {type:'json'}

// Exercise the same fixed-point coordinates and prism tags as Three.js.
const {outputFiles}=await build({stdin:{
 contents:"export {geometry} from './src/models.js'",resolveDir:process.cwd()},
 bundle:true,platform:'node',format:'cjs',write:false})
const packed={exports:{}}
Function('module',outputFiles[0].text)(packed)
const {geometry}=packed.exports

test('all seven stamped faces stay flat and clear of obsolete registration relief',()=>{
 for(const name of ['apv','modern','classic','futura','kapsul','Fascia02','Hatch02']){
   const mesh=geometry(name,kijang[name]?kijang:coaches)
   const {box,z}=platePanel(mesh),p=mesh.attributes.position
   assert.equal(z>0,name==='Hatch02',name)
   assert.ok(box.z-box.x>.56&&box.w-box.y>.15,name)
   let n=0
   for(let i=0;i<p.count;i++){
     const x=p.getX(i),y=p.getY(i),depth=p.getZ(i)
     if(x<box.x+.015||x>box.z-.015||y<box.y+.015||y>box.w-.015)continue
     assert.ok((depth-z)*Math.sign(z)<.0015,name+' raised print')
     if(Math.abs(depth-z)<.0015)n++
   }
   assert.ok(n>=20,name+' printable face')
 }
})

test('Mikrotrans corner seals end within 25 mm of the lens on both wings',()=>{
 for(const name of ['apv','modern'])for(const side of [-1,1]){
   const {position:p,lampGlass}=geometry(name,coaches).attributes
   let marker=-Infinity,tip=-Infinity
   for(let i=0;i<p.count;i++){
     if(side*p.getX(i)<.92||p.getY(i)<.92||p.getZ(i)>-1.55)continue
     if(lampGlass.getX(i))marker=Math.max(marker,p.getZ(i))
     else tip=Math.max(tip,p.getZ(i))
   }
   assert.ok(tip>=marker&&tip-marker<=.025,name+' corner overhang '+(tip-marker))
 }
})

test('Carry beams bridge the front stamping without a kink on the straight part of each edge',()=>{
 for(const name of ['classic','futura'])for(const side of [-1,1]){
   const {attributes:{position:p},index}=geometry(name,coaches)
   const [start,end]=coaches.lensRanges[name].reduce((a,b)=>a[1]-a[0]>b[1]-b[0]?a:b)
   // Intersect the lens triangles at five-millimetre intervals between
   // the rounded corners. Exclude the separate marker on the outer wing.
   const rows=Array.from({length:27},()=>[Infinity,-Infinity])
   for(let i=0;i<index.count;i++){
     const a=index.getX(i),b=index.getX(i%3===2?i-2:i+1)
     if(a<start||a>=end||side*p.getX(a)<0)continue
     const x=side*p.getX(a),x2=side*p.getX(b)
     const y=p.getY(a),y2=p.getY(b)
     for(let j=0;j<rows.length;j++){
       const h=.768+.005*j
       if((y>h)===(y2>h))continue
       const cut=x+(x2-x)*(h-y)/(y2-y)
       rows[j][0]=Math.min(rows[j][0],cut)
       rows[j][1]=Math.max(rows[j][1],cut)
     }
   }
   for(const k of [0,1])for(let i=0;i<rows.length;i++){
     const chord=rows[0][k]+(rows.at(-1)[k]-rows[0][k])*i/(rows.length-1)
     assert.ok(Math.abs(rows[i][k]-chord)<.0015,name+' at '+(768+5*i)+' mm')
   }
 }
})
