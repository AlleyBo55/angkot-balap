import {BlockBatch} from './graphics.js'

// Perkantoran contains four complete bays on each of four storeys. The
// strips between columns are weathered concrete, suitable for stair cores
// and shading ledges without loading another map or creating a new draw.
const finishes=[
 [1.02,.94,.82],[.84,.97,1.04],[.89,1.02,.92],
 [1.08,.87,.76],[.91,.90,1],[1.04,1.02,.99]
]
const cladding=['#ebe2d4','#83959b','#e3ba96','#9f6952','#7d877e','#cbc2ae']

export class FacadeBatch extends BlockBatch{
 set(x=0,z=0,yaw=0){
   // One key for all sides of the same building, independent of district
   // load order, quality setting and the traffic/planting random streams.
   let seed=Math.imul(Math.round(x*10),73856093)^Math.imul(Math.round(z*10),19349663)
   seed=Math.imul(seed^(seed>>>16),0x7feb352d)
   this.lot=(seed^(seed>>>15))>>>0
   return super.set(x,z,yaw)
 }
 quad(a,b,c,d,color,light=1,uv){
   const height=Math.abs(a[1]-d[1])
   // Leave individual windows, louvres, condensers, returns and storefront
   // crops at the authored scale. Only tile a complete rectangular wall.
   if(!uv||height<4.8||Math.abs(uv[1]-uv[3])<.31||a[1]!==b[1]||d[1]!==c[1]||
      a[0]!==d[0]||a[2]!==d[2]||b[0]!==c[0]||b[2]!==c[2])
     return super.quad(a,b,c,d,color,light,uv)
   const dx=b[0]-a[0],dz=b[2]-a[2],width=Math.hypot(dx,dz)
   if(width<2.2)return super.quad(a,b,c,d,color,light,uv)
   const seed=this.lot,style=seed%6
   const top=Math.max(a[1],d[1]),foot=Math.min(a[1],d[1])
   // Keep registered floor slabs on shopfronts. Elsewhere, fit whole
   // modules to the lot instead of leaving a cut window at the roof.
   const street=foot>.04
   const bays=Math.max(1,Math.round(street?Math.abs(uv[2]-uv[0])*4:width/(2.05+(seed%9)*.14)))
   const floors=Math.max(1,Math.round(Math.abs(uv[1]-uv[3])*4))
   // Larger integer offsets retain the same repeating atlas pixels while
   // giving adjacent towers a different window-light pattern after dark.
   const u=((seed>>>8)%32)*.25,v=1-((seed>>>13)%32)*.25
   const side=(dz*a[0]-dx*a[2]<0?-1:1)/width
   const p=(k,y,depth=0)=>[a[0]+dx*k/bays+dz*side*depth,y,a[2]+dz*k/bays-dx*side*depth]
   const tint=finishes[(seed>>>3)%finishes.length]
   const trim=cladding[(seed>>>19)%cladding.length]
   const paint=(l,r)=>{
     const first=this.vertices*3
     super.quad(p(l,top),p(r,top),p(r,foot),p(l,foot),color,light,
       [u+l*.25,v,u+r*.25,v-floors*.25])
     // Bake subdued courtyard shade at the base in existing vertex RGB.
     for(let i=0;i<12;i++)this.tint[first+i]*=tint[i%3]*(i<6?1:.81)
   }
   if(street||width<7||height<8||bays<3||floors<2)return paint(0,bays)
   const reveal=(a,b,c,d,lit)=>super.quad(a,b,c,d,trim,light*lit,[.237,1,.262,1-floors*.25])
   if(style===2||style===3){
     // One projecting vertical service bay, capped and closed at the sides.
     const l=style===2?1:bays-2,r=l+1,z=.32
     paint(0,l)
     paint(r,bays)
     reveal(p(l,top,z),p(r,top,z),p(r,foot,z),p(l,foot,z),1.06)
     for(const k of [l,r])reveal(p(k,top),p(k,top,z),p(k,foot,z),p(k,foot),.66)
     reveal(p(l,top),p(r,top),p(r,top,z),p(l,top,z),1.12)
   }else{
     paint(0,bays)
     if(style<4)return
     // At most two slab brows per side, aligned with the window heads.
     const pitch=Math.ceil(floors/3),z=style===4?.33:.52
     for(let i=pitch;i<floors;i+=pitch){
       const h=top-height*i/floors
       const strip=(lo,hi,o,f,shade)=>super.quad(p(0,hi,f),p(bays,hi,f),p(bays,lo,o),p(0,lo,o),
         trim,light*shade,[u,.999,u+bays*.25,.973])
       strip(h,h+.26,z,z,1.09)
       strip(h+.26,h+.26,0,z,1.2)
       strip(h,h,z,0,.6)
     }
   }
 }
}
