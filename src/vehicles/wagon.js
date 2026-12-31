// Generic roof wagon. Preserve the factory flares, hatch and roof rack.
// Only the reflector material and paint falloff use the Gran Max sheet.
function prepare({cab}){
 const g=cab.geometry,{position:p,normal,color}=g.attributes
 if(g.userData.wagonFit||p.count!==11018)return
 g.userData.wagonFit=true
 const uv=new Float32Array(3*p.count)
 const ids=g.index.array,indices=[]
 for(let i=0;i<ids.length;i+=3){
   const k=ids[i]
   // The stamped shell already has a continuous swept reflector.
   // Remove the overlapping circular inserts and their projecting bars.
   if((k>=3807&&k<3967)||(k>=4617&&k<4777))continue
   if((k>=6572&&k<6652)||(k>=9223&&k<9303))continue
   indices.push(k,ids[i+1],ids[i+2])
 }
 for(let i=56;i<816;i++){
   const y=p.getY(i)
   uv[3*i]=.917
   uv[3*i+1]=Math.max(.04,Math.min(.96,(y-.4)/.84))
   uv[3*i+2]=y<1.18?.026:0
 }
 // Carry the top lip around both corners without a jagged
 // intersection between the green sheet metal and the bumper.
 for(let i=2220;i<2522;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
   // Blend the side return into the front arch at the outer roll.
   if(z>-1.95&&y>.55){
     const length=y>.703?.31:y>.64?.206:.125
     p.setZ(i,z+length)
   }
   if(y>.703&&Math.abs(x)>.7){
     const arc=Math.min(1,(Math.abs(x)-.7)/.14)
     p.setX(i,x+Math.sign(x)*arc*.024)
     if(p.getZ(i)<-1.955)p.setZ(i,p.getZ(i)-arc*.015)
   }
 }
 // Measured crest of the hood sweeping from the lamp up to the
 // cowl. A single 6 mm ribbon follows both flanks of the pressing.
 const hood=[
   [.692,1.04,-2.097],[.698,1.058,-2.064],[.702,1.078,-2.054],
   [.705,1.098,-2.044],[.708,1.124,-2.034],[.712,1.143,-2.024],
   [.715,1.156,-2.013],[.718,1.164,-2],[.721,1.171,-1.99],
   [.724,1.174,-1.98],[.731,1.179,-1.96],[.737,1.184,-1.94],
   [.741,1.191,-1.85],[.744,1.195,-1.77],[.751,1.195,-1.61],
   [.759,1.193,-1.41],[.767,1.192,-1.202]
 ]
 const wing=[
   [.831,1.025,-2.031],[.841,1.031,-2.02],[.858,1.042,-2],
   [.868,1.054,-1.98],[.876,1.068,-1.95],[.88,1.075,-1.93],
   [.884,1.077,-1.90],[.884,1.086,-1.106]
 ]
 for(const s of [-1,1]){
   const light=s<0?3723:4533,side=s<0?0:2651
   for(let i=light;i<light+84;i++){
     const u=Math.max(0,Math.min(1,(Math.abs(p.getX(i))-.46)/.337))
     const v=Math.max(0,Math.min(1,(p.getY(i)-.745)/.304))
     uv[3*i]=(6+307*u)/384
     uv[3*i+1]=(6+180*v)/192
     uv[3*i+2]=.82
   }
   // Sink the reflectors into the bumper crown. The pressed face
   // falls 21 mm over 171 mm, leaving a 9 mm rounded red bead.
   for(let i=6516+side;i<6572+side;i++){
     const face=2.004-.126*(Math.abs(p.getX(i))-.607)
     p.setZ(i,face+.009+(p.getZ(i)-2.065)*.65)
   }
   // Seat the tall wraparound lamps into both rear pillars. The
   // four sweeps are housing, reverse, indicator and tail lenses.
   const start=6396+side
   for(let i=start;i<start+120;i++){
     const lens=i>=start+30
     // At the rear face keep the optical centre under the same
     // brake and turn-signal emitters as the original stamps.
     const wrap=Math.min(1,Math.max(0,(Math.abs(p.getX(i))+.138*(p.getY(i)-1.2)-.80)/.056))
     const centre=Math.min(1,Math.max(0,(p.getY(i)-1.2)/.13))
     const lift=centre*(.024-.021*Math.max(0,p.getY(i)-1.37))
     p.setZ(i,p.getZ(i)-(lens?.009:.013)-wrap*.026+lift*(1-wrap))
     p.setX(i,p.getX(i)-s*(lens?.002:.006))
   }
   // Finish the B and C cuts where the pillar meets the roof.
   for(let i=6094+side;i<6150+side;i++)if(p.getY(i)>1.79)p.setY(i,1.817)
   // Reuse the insert vertices for the black returns at the top,
   // bottom and sides. Each sweep follows the pressed edge in metres.
   let cursor=light+84
   function close(edge,nx,ny,nz){
     let last
     for(const j of edge){
       const i=start+j,k=cursor
       for(let b=0;b<2;b++){
         p.setXYZ(cursor,p.getX(i)-s*b*.067,p.getY(i),p.getZ(i)-b*.091)
         normal.setXYZ(cursor,nx,ny,nz)
         color.copyAt(cursor,color,start)
         cursor++
       }
       if(last!==undefined){
         if((ny||nz)*s>0)indices.push(last,k,last+1,last+1,k,k+1)
         else indices.push(last,last+1,k,last+1,k+1,k)
       }
       last=k
     }
   }
   function seam(stations,base,flank){
     for(const [j,[x,y,z]] of stations.entries()){
       const k=base+side+j*2
       const a=stations[Math.max(0,j-1)],b=stations[Math.min(stations.length-1,j+1)]
       const dz=b[2]-a[2],rise=b[flank?0:1]-a[flank?0:1]
       const len=Math.hypot(dz,rise)
       for(let n=0;n<2;n++){
         const gap=(n-.5)*.006
         p.setXYZ(k+n,s*(x+(flank?0:gap)),y+(flank?gap:0),z)
         normal.setXYZ(k+n,flank?s*dz/len:0,flank?0:dz/len,-rise/len)
         color.copyAt(k+n,color,start)
       }
       if(j){
         if((s>0)!==flank)indices.push(k-2,k,k-1,k-1,k,k+1)
         else indices.push(k-2,k-1,k,k-1,k+1,k)
       }
     }
   }
   seam(hood,6572,false)
   seam(wing,6632,true)
   // Terminate each arm directly in the bowed blade.
   for(let i=7340+side;i<7364+side;i++)if(p.getY(i)>1.24)p.setZ(i,p.getZ(i)+.028)
   // Blender visits the mirrored quad loops in the opposite order.
   close(s<0?[0,3,11,16,21,26]:[0,1,10,15,20,25],0,-1,0)
   close(s<0?[8,9,14,19,24,29]:[9,8,14,19,24,29],0,1,0)
   close(s<0?[0,1,4,6,8]:[0,3,5,7,9],-s*.806,0,.592)
   close(s<0?[26,25,27,28,29]:[25,26,27,28,29],s*.806,0,-.592)
 }
 // Form the fixed carrier from the old spare barrel. It overlaps
 // the hatch and seats behind the separately mounted detailed hub.
 for(let i=10450;i<10546;i++){
   p.setXYZ(i,-.183+.34*(p.getX(i)+.183),1.055+.34*(p.getY(i)-1.055),p.getZ(i)<2?1.875:2.007)
 }
 g.setIndex(indices)
 g.setAttribute('photoUV',new p.constructor(uv,3))
}
export const wagon={
 cab:'RoofWagon',glass:[1.219,1.773,-1.29,1.916],
 photo:'/art/delivery-optics.webp',prepare
}
