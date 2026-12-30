// Indonesian stock fitments. Count, pitch circle diameter in mm, axial
// press depth in mm, finish brightness and weathering. Only the first
// two columns represent fitment measurements. The patinas are art choices.
const profiles={
 van:     [4,110,   5,.94,.45], // Zebra Espass
 classic: [4,114.3, 8,.75,.75], // Carry ST100
 futura:  [4,114.3, 6,.91,.55],
 long:    [4,114.3, 7,.85,.66], // Kijang Super
 kapsul:  [4,114.3, 3,1.04,.36],
 modern:  [5,114.3, 2,1.07,.24], // Gran Max
 apv:     [5,114.3, 4,.97,.31],
 delivery:[5,114.3, 5,.81,.61]
}
const cache=new WeakMap()
const tau=2*Math.PI

// tools/rolling.py exports the five complete bolt assemblies directly
// before the valve. Check the seat landmarks before moving any vertices
// so a different wheel or revised export can always fall back to stock.
const stride=320,valve=80
function firstSeat(p){
 const start=p.count-valve-5*stride
 if(start<0)return -1
 for(let j=0;j<5;j++){
   const i=start+j*stride,a=tau*j/5
   if(Math.abs(p.getX(i)-.088)>.0006||
      Math.abs(p.getY(i)-.022-.068*Math.cos(a))>.0006||
      Math.abs(p.getZ(i)-.068*Math.sin(a))>.0006)return -1
 }
 return start
}

// Fit once per shared source wheel and family. No extra meshes, maps,
// materials or per-frame animation. The axle still uses its 336 mm jig.
export function stockRim(source,body,radius){
 const profile=profiles[body]
 if(!profile||!(radius>0))return source
 let variants=cache.get(source)
 if(!variants)cache.set(source,variants=new Map())
 const key=body+'/'+radius
 if(variants.has(key))return variants.get(key)
 const start=firstSeat(source.attributes.position)
 if(start<0)return source
 const [lugs,pcd,depth,brightness,wear]=profile
 const wheel=source.clone(),{position:p,normal:n,color:c}=wheel.attributes
 const scale=.336/radius,boltRadius=.0005*pcd*scale,press=depth*.001*scale
 const end=start+5*stride
 if(lugs===4){
   // Omit the fifth seat but leave the valve and all tyre indices intact.
   const indices=source.index.array,keep=[]
   for(let i=0;i<indices.length;i+=3){
     if(indices[i]>=end-stride&&indices[i]<end)continue
     keep.push(indices[i],indices[i+1],indices[i+2])
   }
   wheel.setIndex(keep)
 }else wheel.setIndex(source.index)
 for(let i=0;i<end;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
   if(x<.049||Math.abs(y)>.2||Math.abs(z)>.2)continue
   const r=Math.hypot(y,z)
   if(r>.2||c.getX(i)<.044)continue
   if(i>=start){
     // Reposition and rotate the complete washer, socket and nut as
     // one rigid part. Preserve the authored twist of each hex head.
     const j=Math.floor((i-start)/stride)
     if(j>=lugs)continue
     const a=tau*j/lugs,angle=a-tau*j/5,cos=Math.cos(angle),sin=Math.sin(angle)
     const dy=y-.068*Math.cos(tau*j/5),dz=z-.068*Math.sin(tau*j/5)
     const ny=n.getY(i),nz=n.getZ(i)
     p.setXYZ(i,x-press,boltRadius*Math.cos(a)+dy*cos-dz*sin,boltRadius*Math.sin(a)+dy*sin+dz*cos)
     n.setXYZ(i,n.getX(i),ny*cos-nz*sin,ny*sin+nz*cos)
   }else if(r<.166){
     // The raised centre cap must clear the smaller bolt circles. Sink
     // the dish into the fixed rolled lip with a smooth radial profile.
     const shrink=Math.max(0,.068-boltRadius)
     const u=Math.min(1,Math.max(0,(r-.094)/.072))
     const inset=press*(1-u*u*(3-2*u))
     const factor=1-shrink*Math.min(1,Math.max(0,1-(r-.05)/.043))/.068
     p.setXYZ(i,x-inset,y*factor,z*factor)
     if(u>0){
       const slope=6*u*(1-u)*press/.072,nx=n.getX(i)
       const ny=n.getY(i)-nx*slope*y/r,nz=n.getZ(i)-nx*slope*z/r
       const inv=1/Math.hypot(nx,ny,nz)
       n.setXYZ(i,nx*inv,ny*inv,nz*inv)
     }
   }
   // Localized oxide near the nut seats, vent returns and rim bead.
   // Spatial noise is locked to the steel and shared across split edges.
   const spot=Math.sin(y*149+depth)*Math.cos(z*201-depth)+.45*Math.sin(365*(y+z))
   const oxide=wear*Math.max(0,spot-.56)*(r<.085||r>.163?.86:.51)
   const gain=brightness*(1-oxide)
   c.setXYZ(i,c.getX(i)*gain+.163*oxide,c.getY(i)*gain+.056*oxide,c.getZ(i)*gain+.019*oxide)
 }
 wheel.boundingBox=wheel.boundingSphere=null
 wheel.userData.shared=true
 variants.set(key,wheel)
 return wheel
}
