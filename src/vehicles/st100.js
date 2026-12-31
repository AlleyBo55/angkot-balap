// The ST100's quarter light is shorter than the Futura's. The 05A
// reference puts the centre of the divider at 1.1815 on this export jig.
// Move the pressing and both rubber edges together. Keep the split UVs,
// curved roof, normals and wheel islands from FleetRefined.blend.
function prepare({paint,hardware},_,detailed,form){
 const post=paint.attributes.position,trim=hardware.attributes.position
 const shift=.065/form.scale[2]
 for(const [array,start,count] of [[post,18381,78],[post,28124,78],
                                   [trim,9328,72],[trim,14583,64]]){
   const z=array.getZ(start)
   if(!(z>1.04&&z<1.16))continue
   for(let i=start;i<start+count;i++)array.setZ(i,array.getZ(i)+shift)
 }
 // Terminate both side swages before the tail lamps. Otherwise
 // the .837 and 1.084 waist creases also bend the lens and its boot.
 for(const p of [post,trim])for(let i=0;i<p.count;i++){
   const z=p.getZ(i),y=p.getY(i)
   if(z<1.61||y<.73||y>1.22)continue
   const t=Math.min(1,(z-1.61)/.32),fall=t*t*(3-2*t)
   const low=(y-.847)/.027,high=(y-1.106)/.024
   const relief=.011*Math.exp(-low*low)+.007*Math.exp(-high*high)
   p.setX(i,p.getX(i)*(1.-fall*relief/.94))
 }
 // The six raised lenses sample the full Carry sheet. Only the steel
 // underneath them needs a plain swatch on the original hatch strip.
 const uv=paint.attributes.uv
 if(Math.round(uv.getX(7866)*1254)!==45||post.getZ(7866)<1.9)return
 for(let i=3933;i<7866;i++){
   const y=post.getY(i)
   if(y<.48||y>1.24)continue
   const u=uv.getX(i)*1254,right=u>313
   const dist=right?627-u:u
   if(dist>161)continue
   const panel=116+.38*(dist-45)
   uv.setX(i,(right?627-panel:panel)/1254)
 }
}

// The two swept stampings are the first rows in their own CoachLightsStock
// packs. Their baked swatches are interpreted by coachfinish.js. Use its
// shared colour channel so even four ST100s can carry different liveries.
function foldedEdges(mesh,columns,rows){
 const g=mesh?.geometry
 if(!g||g.userData.foldedEdges)return
 const {position,color}=g.attributes
 if(position.count<columns*rows.length)return
 for(let i=0;i<columns*rows.length;i++){
   if(position.getY(i)>.583||Math.abs(position.getZ(i))<1.83)return
 }
 for(let row=0;row<rows.length;row++){
   const amount=rows[row]
   if(!amount)continue
   for(let i=row*columns;i<(row+1)*columns;i++)color.setXYZ(i,amount,0,amount)
 }
 color.needsUpdate=true
 g.userData.foldedEdges=true
}
function fittings({userData}){
 // Keep the lower lip, pressed grooves, fittings and reflector returns dark.
 foldedEdges(userData.nose,66,[0,0,0,.14,.20,.22,0,.27,.225,.19,0,.22,.245,.24,.255,.26,.22,.15])
 foldedEdges(userData.bumper,86,[0,0,.14,.21,.20,.12,0,.25,.22,.24,.26,.235,.18])
}

function shader(source){
 // The recessed handles and door jambs are already in the trim
 // batch. Suppress only the old printed returns under that hardware.
 return source.replace('vec4 painted=texture2D(map,source);',`
   float stHingeAA=max(.0015,fwidth(vPanel.z));
   bool st100=carry>.5&&longNose<.5&&abs(wheelWell.x+1.342)<.001&&vMapUv.x>0.&&vWear.z<.5;
   if(st100){
     if(pos.x>783.&&pos.x<1056.&&pos.y>78.&&pos.y<129.)source.x+=.032;
     if(abs(pos.x-457.)<10.&&abs(pos.y-431.)<10.)source.x+=.023;
     if(pos.y>890.&&pos.y<979.){
       if(abs(pos.x-433.)<35.)source.x-=.085;
       if(abs(pos.x-737.)<21.)source.x-=.062;
     }
     if(pos.y>714.&&pos.y<1140.&&pos.x>469.&&pos.x<513.){
       source.x=(491.+(pos.x-491.)*.23)/1254.;
     }
   }
   $&
 `).replace('bool routeCard=false;',`
   $&
   if(st100){
     #ifdef PHYSICAL
       float wing=abs(vPanel.x);
       if(vPanel.z< -1.67&&wing>.62&&vPanel.y<1.335){
         float slit=1.-smoothstep(.003-stHingeAA,.003+stHingeAA,abs(vPanel.z+1.780));
         float wrap=smoothstep(.62,.84,wing)*smoothstep(1.67,1.735,-vPanel.z);
         vec3 coat=paintColor*(.235+.184*smoothstep(.61,1.18,vPanel.y));
         painted.rgb=mix(painted.rgb,coat*(1.-.84*slit),wrap);
       }
     #endif
     if(lower&&abs(vPanel.x)>.78&&vPanel.y<1.31){
       // The cab door tag follows the pressed panel in local coordinates.
       // Flip the print alone, keeping the hinge and lock on the right edge.
       float tagWidth=serviceTile.z<.085?.310:.384;
       vec2 tag=vec2(.5-sign(vPanel.x)*(vPanel.z+1.553)/tagWidth,(1.249-vPanel.y)/.252);
       if(all(greaterThan(tag,vec2(0.)))&&all(lessThan(tag,vec2(1.)))){
         vec2 uv=serviceTile.xy+vec2((tag.x-.5)*serviceTile.z,-.003-.042*tag.y);
         float border=min(.5-abs(tag.x-.5),.5-abs(tag.y-.5));
         float ink=max(1.-smoothstep(.006,.038,border),smoothstep(.15,.78,texture2D(services,uv).r));
         painted.rgb=mix(vec3(.94,.90,.81),vec3(.012,.011,.013),ink);
         enamelMask=0.;
       }
     }
     if(!lower&&vPanel.z< -1.2&&vEye.z<0.){
       vec2 tag=(pos-vec2(1021.,78.))/vec2(79.,36.);
       if(all(greaterThan(tag,vec2(0.)))&&all(lessThan(tag,vec2(1.)))){
         vec2 uv=serviceTile.xy+vec2((tag.x-.5)*serviceTile.z,-.003-.042*tag.y);
         float ink=1.-smoothstep(.14,.81,texture2D(services,uv).r);
         ink*=smoothstep(.012,.055,min(.5-abs(tag.x-.5),.5-abs(tag.y-.5)));
         routeCard=ink>.05;
         painted.rgb=mix(painted.rgb,vec3(.96,.93,.86),ink);
       }
     }
   }
 `)
}
export const classic={atlas:'/art/carry.webp',mirror:[.02,-1.5],prepare,fittings,shader}
