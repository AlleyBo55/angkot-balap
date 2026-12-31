// Gran Max Mikrotrans, JAK22 and JAK39. The Blender pack uses a shared
// coach jig. Do the panel fit in metres, with the original axle centres.
const ramp=(x,a,b)=>Math.min(1,Math.max(0,(x-a)/(b-a)))
function eased(x,a,b){
 const t=ramp(x,a,b)
 return t*t*(3-2*t)
}

// Move the forward post aft with its rubber, brightwork, landing and
// folding leaves. Preserve the rear post to clear the inward-facing bench.
// Keep the scuttle, roof sign, bottom pan and fixed lamp packs on their jigs.
function form(geometry,skin,[sx,sy,sz]){
 const {position,uv,color}=geometry.attributes
 for(let i=0;i<position.count;i++){
   if(skin&&uv.getX(i)>1.5){
     // Roll both distant rims around one rectified wheel below the sill.
     // The UV integer pair encodes the centre for the odometer shader.
     const u=uv.getX(i),v=uv.getY(i)
     const dx=(u%2)*1254-Math.floor(u/2),dy=(v%2)*1254-Math.floor(v/2)
     uv.setXY(i,1024+(512+.49*dx)/1254,112+(56+.49*dy)/1254)
     continue
   }
   const x=Math.abs(position.getX(i))*sx,y=position.getY(i)*sy
   let z=position.getZ(i)*sz
   if(x>.61&&z>-.98&&z<.497&&y<1.85){
     const envelope=eased(z,-.98,-.64)*(1-ramp(z,-.325,.497))*(1-eased(y,1.66,1.85))
     z+=envelope*.094
     position.setZ(i,z/sz)
   }
   if(!skin){
     // Satin silver lift, leaving the black finger cup and keyway exposed.
     if(x>.826&&z>-.51&&z<-.334&&y>1.053&&y<1.132&&color.getX(i)>.015){
       const light=Math.min(.81,color.getX(i)*11)
       color.setXYZ(i,light,light,light*.98)
     }
     continue
   }
   // The stock atlas folds its painted wheel wells onto the rolled arch.
   // This sheet has no painted arches. Use a level projection below the
   // glass so the symbol, rub strips and skyline remain true on the lips.
   if(uv.getX(i)<0||uv.getY(i)>.30||y>=1.205)continue
   const u=uv.getX(i)*1254,v=(1-uv.getY(i))*1254
   // The front hinge and the stamped joint strips have their own UV
   // stations in the pack. Keep them fixed through the entire opening.
   if(u<201||Math.round(color.getX(i)*200)===48)continue
   const t=(1-eased(y,1.12,1.205))*eased(u,201,247)
   const panel=u<=520 ? 520+(z+.231)*339 : u>=765 ? 765+(z-.497)*308 : 520+(z+.231)*245/.728
   uv.setXY(i,(u+t*(panel-u))/1254,1-(v+t*(1139-(y-.278)*304-v))/1254)
 }
}
function prepare({paint,hardware},body,detailed,source){
 form(paint,true,source.scale)
 form(hardware,false,source.scale)
}
export const modern={atlas:'/art/granmax.webp',mirror:[.03,-1.17],prepare}
