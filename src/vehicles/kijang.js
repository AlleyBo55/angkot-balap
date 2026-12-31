// The KF50 and F80 share the old side atlas. The Blender export carries
// separate joints, locks, lights, handles, glass channels and wheel liners.

// Trim triangle ranges in the fixed-point Blender export, checked against
// the first corner of each piece in mm. Preserve the actual rounded
// glazing channels and drop the separate flat strips clipping through them.
function trimWindows(geo,spans){
 const {position:p}=geo.attributes,idx=geo.index.array
 let head=0,tail=0
 for(const [triangle,length,x,y,z] of spans){
   const start=3*triangle,i=idx[start]
   if(Math.round(Math.abs(p.getX(i))*1000)!==x||Math.round(p.getY(i)*1000)!==y||
      Math.round(p.getZ(i)*1000)!==z)continue
   idx.copyWithin(head,tail,start)
   head+=start-tail
   tail=start+length*3
 }
 if(!tail)return
 idx.copyWithin(head,tail)
 geo.setIndex(new geo.index.constructor(idx.subarray(0,head+idx.length-tail),1))
}

// Neutralise the studio lighting baked into the two body sides but keep
// the rolled edges and the deep returns in the wheel tubs.
function balance({paint,hardware},body){
 const {position,uv,color}=paint.attributes
 for(let i=0;i<position.count;i++){
   const u=uv.getX(i),v=uv.getY(i)
   if(u<0||u>1)continue
   const light=color.getX(i)
   let value
   if(light<.3)continue // recessed door joint, separate from the outer panel
   else if(v>.5)value=1.02
   else if(position.getX(i)>0)value=light*1.02/.81
   else continue
   color.setXYZ(i,value,value,value)
 }
 if(body==='kapsul'){
   // F80 does not carry the Super visor. Only the three flat strips
   // overlap its curved rubber gaskets.
   trimWindows(hardware,[[4898,4,928,1234,-772],[8868,4,928,1234,-772],[9266,2,926,1222,120]])
   return
 }
 trimWindows(hardware,[
   [4250,52,923,1199,-1015], // waist moulding, satin insert and rain visor
   [4906,4,934,1198,-940],   // projecting triangular weather strip
   [8016,52,923,1199,-1015],
   [9060,4,934,1198,-940],
   [9458,2,932,1196,112]     // rear sash strip
 ])
 // Both ends of the moulded rub strip originally sank into the
 // flare. Follow the two measured returns and keep the lip flush.
 const {position:p,color:c}=hardware.attributes
 for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
   if(Math.abs(x)<.90||y<.547||y>.569||c.getX(i)<.015||c.getX(i)<1.8*c.getY(i))continue
   const lift=z< -1?.016:z>1.47&&z<1.52?.005:0
   p.setX(i,x+Math.sign(x)*lift)
 }
}

// Remove only the short brown strokes crossing the bonnet in the
// original optics. Their straight chords dip in and out of the curved
// wing, doubling the continuous painted seam. Keep the lens tags,
// all vertex indices and the rest of the shared geometry unchanged.
function fittings(root){
 const geo=root.userData.nose?.geometry
 if(!geo||geo.userData.kf50Hem)return
 const {color}=geo.attributes,idx=geo.index.array
 let count=0
 for(let j=0;j<idx.length;j+=3){
   const i=idx[j]
   // Fascia02 bonnet ridge (964f43), hem (462625) and return (4e2825).
   if(Math.abs(color.getX(i)-.30499)<.0001&&Math.abs(color.getZ(i)-.05613)<.0001)continue
   if(Math.abs(color.getZ(i)-.01850)<.0001&&
     (Math.abs(color.getX(i)-.06125)<.0001||Math.abs(color.getX(i)-.07619)<.0001))continue
   idx[count++]=i
   idx[count++]=idx[j+1]
   idx[count++]=idx[j+2]
 }
 geo.setIndex(new geo.index.constructor(idx.subarray(0,count),1))
 geo.userData.kf50Hem=true
}

// Draw paint on the unbent jig so seams and grime follow the damage pass.
// Coordinates are in local metres before the per-family scale in fleet.js.
const enamel=`
    if(longNose>.5&&vWear.z<.5&&vMapUv.x>0.){
      float y=vPanel.y,z=vPanel.z;
      bool f80=kapsul>.5;
      bool bonnet=!lower&&pos.x>630.;
      bool hatch=!lower&&!bonnet;
      // Leave the old under-glass lamps in place for distant traffic.
      bool lamp=bonnet&&zone>=370.&&zone<=443.||
                hatch&&abs(pos.x-319.)>231.&&zone>=298.&&zone<=438.;
      bool bump=bonnet&&y<.563||hatch&&y<.487;
      if(bump&&bonnet&&abs(pos.x-938.)<99.)painted.rgb=vec3(.021,.024,.027);
      if(!lamp&&!bump){
        // Retain small variations from the existing paint sheet without
        // the fixed tree reflections, wheel shading or printed hardware.
        float pigment=m.r-max(m.g,m.b);
        float patina=smoothstep(.08,.23,pigment)*clamp((m.r-.50)*.18,-.043,.043);
        // Continue the cream upper body across the D-pillar, under the
        // glass and around the bonnet. Use the formed shoulder lift.
        float waist=(f80?1.208:1.157)+(f80?.026:.052)*smoothstep(-.3,1.,z);
        float line=bonnet&&f80?366.-zone:(y-waist)*280.;
        vec3 paint=mix(paintColor,roofColor,smoothstep(-.58,.58,line));
        painted.rgb=paint*(.72+patina);
        enamelMask=.68;
        if(f80&&line<0.)painted.rgb+=vec3(.001,.013,.012);
        // F80 has the Toyota badge in the atlas above the tailgate pull.
        if(f80&&hatch&&abs(pos.x-320.)<23.&&abs(zone-324.)<16.)
          painted.rgb=mix(m,painted.rgb,smoothstep(.09,.27,pigment));
        // The six preserved photo samples include a warmer red at the
        // wing and a paler, chalked red on top of the old K02 coach.
        if(koasi>.5&&koasi<1.5){
          float sky=smoothstep(.18,.94,vBodyNormal.y);
          painted.rgb+=vec3(.002,.037,.020)+sky*vec3(.02,.066,.073);
        }
        // The lamp modules already have a pressed grille lip, tailgate
        // shut, bumper lip and sill. Extend these only on bare panels.
        float gap=1.;
        if(bonnet&&y>.90&&z< -1.20){
          float seam=abs(pos.x-936.)-mix(234.,241.,clamp((zone-268.)/98.,0.,1.));
          gap=max(seam,zone-(f80?366.:367.))*.0031;
        }else if(hatch&&zone<(f80?269.:285.)){
          gap=max(abs(pos.x-319.)-mix(209.,f80?223.:231.,smoothstep(55.,268.,zone)),50.-zone)*.0031;
        }else if(lower&&y<.955){
          // Match the stepped returns of the upright hinges. Front and
          // rear door bottom edges end exactly on their own joint.
          float sill=(f80?.354:.372)-y;
          gap=f80?sill:max(-1.07-z,sill);
          if(z<(f80?-1.07:-1.18))gap=1.;
          if(z>(f80?-.038:-.031)){
            gap=vPanel.x>0.&&z>=(f80?.041:.049)&&z<=(f80?.747:.617)?sill:1.;
          }
        }
        float aa=clamp(fwidth(gap)*.6,.0007,.04);
        float joint=smoothstep(.003-aa,.003+aa,abs(gap));
        painted.rgb*=mix(joint,1.,.14+.86*smoothstep(.003,.015,aa));
        if(vColor.r<.3)painted.rgb*=.15; // stock 24% joint channel
        // The exposed upper glass of the secondary routes carries one
        // outward-facing wordmark. K02 and M26 add their own boards.
        if(!lower&&zone<141.){
          float title=koasi<.5&&vPanel.z*vEye.z>0.?smoothstep(.17,.63,min(m.r,min(m.g,m.b))):0.;
          m=vec3(title);
          if(koasi>.5&&zone<=113.&&zone>65.){
            float dx=abs(pos.x-(bonnet?938.:319.));
            if(dx<(bonnet?188.+.246*(zone-67.):207.+.126*(zone-65.)))painted.rgb=vec3(.009,.012,.016);
          }
          if(title>0.)painted.rgb=mix(painted.rgb,vec3(.9),title);
        }
      }
    }
`
function shader(source){
 return source
   .replace('if(kapsul>.5&&vPanel.z< -1.2',enamel+'if(kapsul>.5&&vPanel.z< -1.2')
   .replace('bool glass=pane.x>.5;',`
     // Meet the same signed aperture used by the transparent glass.
     if(longNose>.5&&!routeCard&&sealDistance<6.){
       float rubber=1.-smoothstep(3.,5.,sealDistance);
       if(!lower&&zone<141.&&vPanel.z*vEye.z>0.)
         rubber*=koasi>.5&&zone<=113.?0.:1.-m.r;
       painted.rgb=mix(painted.rgb,vec3(.009,.012,.016),rubber);
       enamelMask*=1.-rubber;
     }
     bool glass=pane.x>.5;
   `)
}
export const long={atlas:'/art/kijang.webp',mirror:[-.0862,-.684],prepare:balance,fittings,shader}
export const kapsul={atlas:'/art/kijang.webp',mirror:[-.056,-.725],prepare:balance}
