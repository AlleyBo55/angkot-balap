import sashes from './door-glass.json' with {type:'json'}

// These are the same convex paths swept into rubber channels by fleet.py.
// Inward half planes follow the actual corners, including the mirror sail.
// Compute once per shell, in paint atlas pixels. No extra texture or draw.
export const maxDoorEdges=Math.max(...Object.values(sashes).map(path=>path.length))
const profiles=new Map()
export function doorEdges(body){
 if(profiles.has(body))return profiles.get(body)
 const path=sashes[body],planes=new Float32Array(maxDoorEdges*3)
 for(let i=0;i<maxDoorEdges;i++){
   // Repeat an existing edge to keep the shader identical for all bodies.
   const [a,b]=path[i%path.length],[x,y]=path[(i+1)%path.length]
   const len=Math.hypot(x-a,y-b),u=(b-y)/len,v=(x-a)/len
   planes.set([u,v,-a*u-b*v],3*i)
 }
 profiles.set(body,planes)
 return planes
}
