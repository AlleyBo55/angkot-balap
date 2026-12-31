// K01. The rolled waist seal sits over the curved glass channel. Its
// original square ends hung below the corner on both sides. Follow the
// rise from (232,871) to (463,867) on the door-glass template.
function prepare({hardware}){
 const p=hardware.attributes.position
 // The baked crease and frame also share these heights. Restrict the
 // adjustment to the two twelve-vertex strips in FleetRefined.
 for(const start of [6202,10276])for(let i=start;i<start+12;i++){
   const y=Math.round(p.getY(i)*1000),z=p.getZ(i)
   if((y!==1312&&y!==1339)||Math.abs(p.getX(i))<.924||z< -1.31||z>-.45)continue
   const t=(z+1.30)/.84
   p.setY(i,1.324+.013*t+(y===1339?.013:0))
 }
}

// Keep the shared enamel, road film, damage and distant wheel passes. The
// reference wears a small red sign under the rear glass. Use the game's
// own type atlas and the same physical baseline on both flanks.
function shader(source){
 return source.replace('float pixel=max(fwidth(vPanel.y),.001);',`
   $&
   #ifdef PHYSICAL
   if(one>.5&&vWear.z<.5&&vMapUv.x>0.&&!stamped){
     float z=vPanel.z,y=vPanel.y,wing=abs(vPanel.x);
     vec3 base=paintColor*(.615+.235*smoothstep(.42,1.32,y));
     if(z< -1.30&&wing>.46&&y<1.31){
       // The old printed lamp and bumper return used to peek through the
       // outer corner. Continue the pressing behind the new swept optics.
       float edge=mix(.775,.525,smoothstep(.565,.665,y));
       float wrap=smoothstep(edge,edge+.10,wing)*smoothstep(1.30,1.48,-z)
                 *(1.-smoothstep(1.23,1.31,y));
       float width=max(pixel,.0015);
       float gap=min(abs(z+1.530),abs(y-.684)+max(0.,z+1.636));
       float slit=1.-smoothstep(.003-width,.003+width,gap);
       painted.rgb=mix(painted.rgb,base*(1.-.88*slit),wrap);
       enamelMask=max(enamelMask,wrap);
     }
     if(lower&&wing>.78){
       // Leave the recessed lift and barrel to the hardware. The stock
       // image also carried a handle and a keyhole several cm below it.
       float pull=1.-smoothstep(1.,1.38,max(abs(pos.x-466.)/23.,abs(pos.y-935.)/26.));
       if(pull>0.)painted.rgb=mix(painted.rgb,texture2D(map,source-vec2(.158,0.)).rgb,pull);
       if(z>.585&&z<1.62&&y>.99&&y<1.25){
         float oldInk=max(abs(pos.x-953.)*.0086,abs(pos.y-935.)*.033);
         vec2 clean=vec2((631.+(pos.x-953.)*.48)/1254.,source.y);
         painted.rgb=mix(texture2D(map,clean).rgb,painted.rgb,smoothstep(.90,1.13,oldInk));
         vec2 signUV=vec2(.5-sign(vPanel.x)*(z-1.058)/.587,(1.156-y)/.087);
         if(all(greaterThan(signUV,vec2(0.)))&&all(lessThan(signUV,vec2(1.)))){
           float ink=1.-texture2D(services,vec2(.254+.242*signUV.x,.999-.046*signUV.y)).r;
           painted.rgb=mix(painted.rgb,vec3(.395,.043,.021),ink);
         }
       }
     }
   }
   #endif
 `)
}
export const van={atlas:'/art/angkot.webp',mirror:[.03,-1.2],prepare,shader}
