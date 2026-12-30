import south from './southBank.json' with {type:'json'}
import profiles from './banks.json' with {type:'json'}

// Samples at 20 m intervals, from OSM centreline intersections. A short
// triangular filter softens jumps between independently digitised roadways.
const sections={}
for(const [key,rows] of Object.entries({...profiles,south})){
 sections[key]=rows.map((row,i)=>row.map((v,j)=>{
   const reach=j>1?4:2
   let sum=0
   for(let n=-reach;n<=reach;n++)
     sum+=(reach+1-Math.abs(n))*(rows[i+n]?.[j]??v)
   return sum/(reach+1)**2
 }))
}

export function southBank(d){
 if(d>=928)return null
 return banks({key:'south'},d)
}
export function banks(road,d){
 const rows=sections[road.key]
 if(!rows||road.key==='cikunir-crossing'&&d>=568)return null
 const p=Math.max(0,Math.min(d/20,rows.length-1)),i=Math.floor(p)
 const a=rows[i],b=rows[i+1]??a
 const at=k=>a[k]+(b[k]-a[k])*(p-i)
 // The carriageways approach each other near Galaxy. Keep both verges
 // intact when the race's extra width pushes the bank off the OSM line.
 const centre=at(0),lane=at(1),left=road.key==='south'?8.85:9.65
 // Width is an estimate. Contract symmetrically around the measured axis
 // before displacing it to make room for the two road shoulders.
 const half=Math.max(8.5,Math.min(12,centre-left,lane-6.4-centre))
 const near=Math.min(lane-6.4-2*half,Math.max(left,centre-half))
 const mid=(at(2)+at(3))*.5,gap=Math.max(6.45,(at(3)-at(2))*.5)
 return {near,far:near+2*half,lane,deck1:mid-gap,deck2:mid+gap}
}
