import {Matrix4} from 'three'
import {banks,southBank} from './banks.js'

// OpenFreeMap bridge ends are not necessarily opposite one another. Extend
// their surveyed slope to the two widened carriageways. Use a shear instead
// of rotating the deck so the short edges still meet both roads flush.
export function bridgeSpan(road,{d,x,lo,hi,from,to}){
 const side=Math.sign(x),profile=side<0?southBank:t=>banks(road,t)
 const at=l=>from+(side*l-lo)*(to-from)/(hi-lo)
 const near=at(7.44)
 let far=d
 for(let i=0;i<5;i++)far=at(profile(far).lane-4.66)
 const p=road.at(near,side*7.44),q=road.at(far,side*(profile(far).lane-4.66))
 const a=(p.a+q.a)/2
 // Original Jembatan model runs from -18 to +18 along the local X axis.
 const matrix=new Matrix4().set(
   side*(q.x-p.x)/36,0,-Math.cos(a),(p.x+q.x)/2,
   0,1,0,-.177,
   side*(q.z-p.z)/36,0,-Math.sin(a),(p.z+q.z)/2,
   0,0,0,1)
 return {d,near,far,matrix,low:Math.min(near,far),high:Math.max(near,far)}
}
