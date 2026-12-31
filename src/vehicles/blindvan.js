// Gran Max, 2.65 m axle spacing. Retain the delivery doors and lettering.
// Only the optical insert and neutral paint light come from the JAK photos.
function prepare({cab}){
 const g=cab.geometry,p=g.attributes.position
 if(g.userData.deliveryFit||p.count!==9904)return
 g.userData.deliveryFit=true
 const uv=new Float32Array(3*p.count)
 const indices=[],ids=g.index.array
 for(let i=0;i<ids.length;i+=3){
   const k=ids[i]
   // Replace the pairs of projecting circular inserts with the single
   // continuous factory reflector left inside each rolled alloy rim.
   if((k>=4801&&k<4935)||(k>=6838&&k<6972))continue
   // The hatch gasket defines the full lower edge of the backlight.
   // A second pair of short bars under it made a broken double edge.
   if((k>=3038&&k<3062)||(k>=3510&&k<3534))continue
   indices.push(k,ids[i+1],ids[i+2])
 }
 // Close the inboard faces of all four splash trays. Without a dark
 // liner, the reverse side of the opposite white wing shows through.
 for(const start of [786,1202,1681,2097]){
   const inner=[]
   for(let i=start;i<start+54;i++)if(Math.abs(p.getX(i))<.65)inner.push(i)
   inner.sort((a,b)=>p.getZ(a)-p.getZ(b))
   for(let j=1;j<inner.length-1;j++)indices.push(inner[0],inner[j],inner[j+1])
 }
 g.setIndex(indices)
 // The valance returns have alternating winding. Match their tangents
 // across the vertical welds without reversing a double-sided normal.
 const normal=g.attributes.normal
 const shoulders=[[.319,.22],[.39,.13],[.56,-.045],[.603,-.022],[.644,.12],[.696,.08]]
 for(let i=0;i<p.count;i++){
   const x=Math.abs(p.getX(i)),y=p.getY(i)
   if(x>.79&&y<=.697&&Math.abs(p.getZ(i))>1.68&&Math.abs(p.getZ(i))<1.84){
     for(const [h,slope] of shoulders)if(Math.abs(h-y)<.0008){
       const sign=Math.sign(normal.getX(i)),side=Math.sign(p.getX(i))
       const roll=Math.sign(p.getZ(i))*Math.max(0,Math.abs(p.getZ(i))-1.705)*1.19
       const scale=sign/Math.hypot(1,slope,roll)
       normal.setXYZ(i,scale,-side*scale*slope,side*scale*roll)
     }
   }
   // Invert the tapered headlight jig from tools/traffic.py. The
   // corner indicator and main reflector are separate material swatches.
   if((i>=4553&&i<4801)||(i>=6590&&i<6838)){
     const u=Math.max(0,Math.min(1,(x-.427)/.339))
     const v=Math.max(0,Math.min(1,(y-.69-.023*u)/(.178+.043*u)))
     uv[3*i]=(6+307*u)/384
     uv[3*i+1]=(6+180*v)/192
     uv[3*i+2]=x>.707?.43:.88
   }
   // A broad, low-contrast paint-light strip, ending at the belt.
   // Do not lift the cargo decals, seals or any of the glazing.
   if(i<3038&&g.attributes.color.getX(i)>.90){
     uv[3*i]=.917
     uv[3*i+1]=Math.max(.04,Math.min(.96,(y-.28)/.88))
     uv[3*i+2]=y<1.165?.053:0
   }
 }
 g.setAttribute('photoUV',new p.constructor(uv,3))
}

export const blindvan={
 cab:'GranMax',glass:[1.165,1.745,-1.6,1.953],
 photo:'/art/delivery-optics.webp',prepare
}
