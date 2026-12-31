// The APV slider's parked position is on top of the rear wing. Use its
// own door coordinates below the window, including the coloured sill.
function fitSlider({paint}){
 const {position,uv}=paint.attributes
 for(let i=0;i<position.count;i++){
   // Legacy combined body and wheels. Share the rear wheel island
   // on the compact sheet, preserving the encoded hub for rotation.
   const x=uv.getX(i),y=uv.getY(i)
   if(x>1.5){
     const dx=(x%2)*1254-Math.floor(x/2),dy=(y%2)*1254-Math.floor(y/2)
     uv.setXY(i,1896+(948+.96*dx)/1254,194+(97+.96*dy)/1254)
     continue
   }
   const u=uv.getX(i)*1254,v=(1-uv.getY(i))*1254
   // The original texture bent its wheel image over the front opening.
   // Keep the rising vinyl straight as it crosses the low door pressing.
   if(u>176.5&&u<499&&v>982&&v<1150){
     const flat=520+(position.getZ(i)+.294)*(520-176.5)/.906
     const height=982+(.955-position.getY(i))*135/.580
     const weight=Math.min(1,(v-982)/18,(u-176.5)/64)
     uv.setXY(i,(u+(flat-u)*weight)/1254,1-(v+(height-v)*weight)/1254)
   }
   if(u<522||u>762||v<872||v>1118||position.getX(i)>-.92)continue
   const t=Math.max(0,Math.min(1,(v-872)/17))
   const s=(position.getZ(i)-.471)/.787
   // Keep the entire rubber lip in the original aperture coordinates.
   const slide=522+240*Math.min(1,Math.max(0,s))
   uv.setX(i,(u+(slide-u)*t*t*(3-2*t))/1254)
 }
}
export const apv={atlas:'/art/apv.webp',mirror:[.03,-.96],prepare:fitSlider}
