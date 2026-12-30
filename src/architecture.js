import {model} from './models.js'
import {doorway} from './shopfronts.js'
import parts from './architecture-meshes.json'

const plaster=['#f7edda','#ede8dd','#d7dacc','#e3c8af','#fffdf5','#efccb6']
const towers=['#dee8eb','#fff5e3','#d1e6e3','#dccbbb']

export function architecture(group,road,key,facades,housing){
 const batches=Object.fromEntries(Object.keys(parts).map(name=>[name,[]]))
 // Keep appearance repeatable across chunk reloads without advancing the traffic RNG.
 function variant(d,x){
   return Math.imul((key*31+d*73+Math.round(x*100))|0,0x9e3779b1)>>>0
 }
 function shell(d,x,side,H,W){
   const seed=variant(d,x)
   const p=road.at(d,x),sx=.97+(seed%9)*.01
   const tint=plaster[(seed>>>8)%plaster.length]
   batches.Pasangan.push({...p,y:0,turn:side===1?Math.PI:0,scale:[sx,H/6,W/8.1],tint})
   // The sides of the Blender shop kit face the driver on narrow bends.
   // Keep the downpipe, ring beam and ventilation slots proud of the wall.
   for(const sheet of [facades,housing])sheet.set(p.x,p.z,-p.a-Math.PI/2)
   for(const s of [-1,1]){
     const panel=(sheet,lo,hi,uv)=>{
       const z=s*(W*.5+.023),l=1.29*sx*side,r=7.87*sx*side
       sheet.quad([l,hi,z],[r,hi,z],[r,lo,z],[l,lo,z],tint,.85,uv)
     }
     panel(housing,.125,Math.min(3.33,.48*H),doorway((seed>>>4)%3))
     if(H>=6)panel(facades,.542*H,.756*H,[0,.75,.5,.50])
   }
 }
 function tower(d,x,h){
   const seed=variant(d,x),sections=Math.max(2,Math.round(h/12))
   const width=.94+(seed%15)*.01,depth=.9+((seed>>>8)%20)*.01
   const base={...road.at(d,x),tint:towers[(seed>>>24)%towers.length]}
   const scale=[width,h/(12*sections),depth]
   for(let i=0;i<sections;i++)batches.Menara.push({...base,y:h*i/sections,scale})
   batches.Mahkota.push({...base,y:h,scale:[width,1,depth]})
   facades.set(base.x,base.z,-base.a-Math.PI/2)
   for(const s of [-1,1]){
     const x=7.33*width,z=10.79*depth
     facades.quad([-x,h,s*z],[x,h,s*z],[x,0,s*z],[-x,0,s*z],'#aec8da',.94,[0,1,1.75,1-sections])
     facades.quad([s*x,h,-z],[s*x,h,z],[s*x,0,z],[s*x,0,-z],'#b3cbdc',.88,[0,1,2.5,1-sections])
   }
 }
 function overpass(d,high){
   batches[high?'LintasTinggi':'LintasKota'].push({...road.at(d,0),y:0,scale:[2,1,1]})
 }
 function finish(){
   for(const [name,instances] of Object.entries(batches)){
     if(!instances.length)continue
     const mesh=model(name,instances,parts)
     mesh.castShadow=name!=='Menara'&&name!=='Mahkota'
     mesh.material.specular.setHex(0x161616)
     group.add(mesh)
   }
 }
 return {tower,shell,overpass,finish}
}
