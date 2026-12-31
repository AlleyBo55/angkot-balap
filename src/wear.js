import * as T from 'three'
import {texture} from './graphics.js'
import {maxDoorEdges} from './doorGlass.js'
import {paintRelief} from './paintFinish.js'
let marks
export function wearMap(){
 if(!marks)marks=texture(512,512,g=>{
   // Red is fractured glass. Green is the exposed metal beneath the paint.
   let seed=21
   const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
   g.fillStyle='black';g.fillRect(0,0,512,512);g.globalCompositeOperation='lighter'
   // The blue channel carries a shared, mipmapped coat of dust.
   const pixels=g.getImageData(0,0,512,512)
   for(let i=2;i<pixels.data.length;i+=4)pixels.data[i]=rand()*255
   g.putImageData(pixels,0,0)
   for(let [x,y] of [[72,185],[435,286]]){
    for(let i=0;i<24;i++){
      let a=i*6.28/24+rand()*.21,u=x,v=y
      g.beginPath();g.moveTo(u,v)
      for(let j=0;j<5+rand()*10;j++){
        const d=rand()*25+7
        a+=(rand()-.5)*.82;u+=d*Math.cos(a);v+=d*Math.sin(a);g.lineTo(u,v)
        if(rand()>.59){g.lineTo(u+Math.cos(a+1)*27,v+Math.sin(a+1)*27);g.moveTo(u,v)}
      }
      g.lineWidth=rand()*2+.6;g.strokeStyle='#ae0000';g.stroke()
    }
   }
   for(let i=0;i<240;i++){
     const x=rand()*512,y=rand()*512
     g.lineWidth=rand()**3*6+.6
     g.beginPath();g.moveTo(x,y)
     g.lineTo(x+rand()*110,y+rand()*30-11);g.strokeStyle='#009900';g.stroke()
   }
 })
 return marks
}
const surfaceData=`
 varying vec3 vPanel;
 varying vec3 vBodyNormal;
 varying vec3 vEye;
 varying vec3 vWear;
 #ifdef PHYSICAL
   flat varying vec3 coatX;
   flat varying vec3 coatY;
 #endif
`
export const deform=surfaceData+`
 uniform vec4 crush;
`
export const deformBody=`
 #include <begin_vertex>
 vPanel=position;
 vBodyNormal=normal;
 float side=smoothstep(-.92,.92,position.x);
 vec2 ends=mix(crush.xz,crush.yw,side);
 float force=mix(ends.x,ends.y,smoothstep(-1.7,1.7,position.z));
 float bend=smoothstep(.64,2.12,abs(position.z))*force;
 float dent=bend*(1.-smoothstep(1.22,1.99,position.y)*.83);
 // The primary dent stays at the impact. Hard hits transfer some stress to
 // distant window frames and leave dust along the damaged side of the van.
 float stress=max(ends.x,ends.y);
 vWear=vec3(dent,stress,step(1.5,uv.x));
 // Futura bumper lens UV island, rows 550–610. Rotate with the bumper.
 if(position.z>2. && uv.x>.02 && uv.x<.19 && uv.y>.51 && uv.y<.564){
   float bias=crush.z-crush.w, damage=max(crush.z,crush.w);
   vec2 a=vec2(.158,-.09)*bias;
   vec2 s=sin(a),c=cos(a);
   transformed.xy=mat2(c.x,s.x,-s.x,c.x)*transformed.xy;
   transformed.xz=mat2(c.y,-s.y,s.y,c.y)*transformed.xz;
   transformed+=vec3(-.065*bias,-.13*damage,-.09*damage);
 }else if(uv.x<1.5){
   float crease=sin(32.*position.y+position.x*7.+sin(position.z*8.)*2.);
   transformed.z-=sign(position.z)*(.26+.066*crease)*dent;
   transformed.x-=sign(position.x)*(.08+.047*crease)*dent;
   transformed.y+=.059*crease*dent;
   vBodyNormal.y+=.48*dent*crease;
 }
 #ifdef PHYSICAL
   // Strip the different length, width and height scales of each chassis.
   // Use the same orthonormal frame for the street probe and clearcoat.
   coatX=normalize(modelViewMatrix[0].xyz);
   coatY=normalize(modelViewMatrix[1].xyz);
   mat3 axes=mat3(coatX,coatY,cross(coatX,coatY));
   vEye=-(modelViewMatrix*vec4(transformed,1.)).xyz*axes;
   vBodyNormal=vNormal*axes+vec3(0.,vBodyNormal.y-normal.y,0.);
 #else
   vEye=(cameraPosition-(modelMatrix*vec4(transformed,1.)).xyz)*mat3(modelMatrix);
 #endif
`
export const surface=surfaceData+`
 uniform vec4 paintProfile;
 uniform vec3 doorEdges[${maxDoorEdges}];
 #ifdef PHYSICAL
   uniform vec3 finishScale;
   ${paintRelief}
 #endif
 uniform sampler2D wear;
 uniform sampler2D roadFilm;
 uniform sampler2D rearView;
 uniform sampler2D frontView;
 uniform float mirrorActive;
 // Atlas-space distance to the inside of the rubber seal. Follow each
 // tapered sash with a rounded return instead of clipping a rectangle.
 float sealDistance=1000.;
 vec3 skyRay=vec3(0.,1.,0.);
 float aperture(vec2 p,vec4 bounds,float radius,float inset){
   vec2 d=max(bounds.xy-p,p-bounds.zw)+radius;
   float edge=length(max(d,0.))+min(max(d.x,d.y),0.)-radius+inset;
   sealDistance=edge;
   return 1.-smoothstep(-1.,1.,edge);
 }
 // Coverage and base opacity. Coordinates follow tools/fleet.py's
 // windscreen(), front door sashes and passenger window mouldings.
 vec2 paneAt(vec2 p,bool utility,bool carryVan,bool transitVan){
   if(p.y<630.){
     bool rear=p.x<630.;
     vec2 span=rear?(utility?vec2(65.,255.):vec2(69.,250.))
                   :(utility?vec2(67.,254.):vec2(69.,262.));
     vec2 extent=rear?(utility?vec2(207.,231.):vec2(194.,222.))
                     :(utility?vec2(188.,234.):vec2(195.,238.));
     float w=mix(extent.x,extent.y,clamp((p.y-span.x)/(span.y-span.x),0.,1.));
     float cx=rear?(utility?319.:318.):938.;
     return vec2(aperture(p,vec4(cx-w,span.x,cx+w,span.y),16.,5.),rear?.73:.36);
   }
   bool st=carryVan&&!utility;
   if(p.x<(utility?605.:500.)){
     // The rubber overlaps the glass by 3.16 atlas pixels. Evaluate
     // just the cab sash here, keeping the same edge for both doors.
     float d=1000.;
     for(int i=0;i<${maxDoorEdges};i++)d=min(d,dot(vec3(p,1.),doorEdges[i]));
     sealDistance=2.5-d;
     return vec2(smoothstep(1.6,3.4,d),.38);
   }
   vec4 limits=utility?vec4(630.,860.,896.,1170.):st?vec4(519.,749.,790.,1140.):
                 transitVan?vec4(542.,750.,770.,1130.):vec4(541.,755.,791.,1134.);
   vec2 span=utility?vec2(755.,912.):st?vec2(719.,886.):
             transitVan?vec2(720.,872.):vec2(714.,884.);
   vec2 ends=p.x<limits.z?limits.xy:limits.zw;
   return vec2(aperture(p,vec4(ends.x,span.x,ends.y,span.y),19.,7.),.69);
 }
`
export const finish=`
 // Keep the door graphics and body creases from each coach's own
 // sheet. Extra vinyl used to cross the jambs and the Futura vents.
 float pixel=max(fwidth(vPanel.y),.001);
 if(!lower&&vPanel.z>1.86&&enamelMask>0.&&vPanel.y<.98&&!routeCard&&pixel<.061){
   // Paired reflectors outboard of the plate recess, below the latch.
   float aa=.64*pixel;
   float weight=enamelMask*(1.-smoothstep(.019,.061,pixel));
   vec2 box=abs(vec2(abs(vPanel.x)-.511,vPanel.y-.697))-vec2(.061+.035*paintProfile.w,.019);
   float edge=max(box.x,box.y);
   painted.rgb=mix(painted.rgb,vec3(.89,.235,.029),weight*(1.-smoothstep(-aa,aa,edge)));
 }
 vec3 coatNormal=vNormal;
 vec2 pane=vec2(0.);
 float coatRoughness=0.;
 #ifdef PHYSICAL
   // Sample before branching on the atlas masks. One derivative footprint
   // follows the actual panel width across all seven chassis scales.
   vec4 enamelFilm=readFinish(vPanel*finishScale,paintProfile.xy);
 #endif
 vec3 eye=normalize(vEye);
 float dent=vWear.x,stress=vWear.y;
 if(vWear.z>.5){
   // Retain the stamped steel texture as it turns. Motion does not carry the
   // highlight with the hub, since the sun stays fixed.
   float upper=smoothstep(.19,.55,vPanel.y);
   float steel=smoothstep(.045,.22,m.g);
   painted.rgb*=.70+upper*.33;
   painted.rgb+=steel*vec3(.24,.21,.17)*pow(upper,4.);
 }else{
   vec3 norm=normalize(vBodyNormal);
   bool roof=vMapUv.x<0.;
   if(!roof&&!routeCard&&zone<286.&&zone>60.){
     pane=paneAt(pos,longNose>.5,carry>.5,transit>.5);
     // Keep opaque lettering, jambs and coloured bodywork out of the glass.
     // Preserve the white destination lettering from outside. Looking
     // through the cabin should never show the far sticker in reverse.
     if(!lower&&zone<141.&&vPanel.z*vEye.z>0.){
       pane.x*=1.-smoothstep(.24,.44,min(m.r,min(m.g,m.b)));
       if(koasi>.5&&zone<=113.)pane.x=0.;
     }else if(lower&&one>.5&&pos.x>810.&&pos.x<881.&&pos.y<785.){
       pane.x*=1.-smoothstep(.09,.24,max(m.g,m.b));
     }
   }
   bool glass=pane.x>.5;
   #ifdef PHYSICAL
     vec2 slope=vec2(0.);
     // The original road spray varies colour and roughness. Keep the
     // polished surface normals intact under the streaks and scratches.
     vec2 panelUV=roof?vPanel.xz:vec2(lower?vPanel.z:vPanel.x,vPanel.y);
     vec4 film=texture2D(roadFilm,panelUV*vec2(.72,.69)+paintProfile.xy);
     if(!glass&&!routeCard){
       float base=roof?.09:1.-smoothstep(.27,1.03,vPanel.y);
       float spray=min(.83,base*base*(.08+.50*film.b+.3*film.a)*paintProfile.z);
       painted.rgb*=1.+.068*(film.r-.5)-.082*(film.a-.16)-.20*film.g*paintProfile.z;
       painted.rgb=mix(painted.rgb,vec3(.115,.082,.056),spray);
       coatRoughness+=.22*spray+.084*film.g+.04*film.a;
     }
     if(glass&&!lower&&vPanel.z>1.78){
       // Subtle compound curve across the tempered rear pane.
       slope+=vec2(.074*vPanel.x,.094*(vPanel.y-1.48));
       float lines=(vPanel.y-1.217)*19.;
       float wire=1.-smoothstep(.005,.055,abs(fract(lines)-.5));
       wire*=1.-smoothstep(.19,.54,fwidth(lines));
       totalEmissiveRadiance+=vec3(.018,.009,.003)*wire;
       coatRoughness+=.034*wire;
     }
   #endif
   if(roof){
     // Shallow pressed roof channels. Per-pixel bevels avoid adding strips of
     // triangles to every rival. Fade the ribs near the front and rear rolls.
     vec2 uvRoof=vec2(vMapUv.x+1.5,vMapUv.y);
     float rib=fract(uvRoof.x*7.+.5)-.5;
     float taper=smoothstep(.05,.13,uvRoof.y)*(1.-smoothstep(.83,.93,uvRoof.y));
     float shoulder=(1.-smoothstep(.10,.23,abs(rib)))*taper;
     shoulder*=1.-smoothstep(.08,.30,fwidth(uvRoof.x)*7.);
     painted.rgb=roofColor*(.74+.045*shoulder);
     #ifdef PHYSICAL
       slope.x+=sign(rib)*shoulder*smoothstep(.03,.135,abs(rib))*.125;
       painted.rgb*=1.+.06*(film.r-.5)-.12*film.g;
     #endif
   }else{
     // Let the lower doors and tail turn away from the sky.
     painted.rgb*=.78+.16*smoothstep(.34,1.03,vPanel.y)+.08*norm.y;
   }
   #ifdef PHYSICAL
     if(!glass&&!stamped&&!routeCard&&insideCoach<.5){
       // Broad ripples in the pressed steel, with finer relief and scuffs
       // in the lacquer. Rain fills the shallow texture before it beads.
       vec4 swell=texture2D(roadFilm,panelUV*.19+paintProfile.yx);
       vec2 dimple=(swell.wx-vec2(.16,.5))*.035;
       vec3 roll=roof?vec3(dimple.x,0.,dimple.y):lower?vec3(0.,dimple.y,dimple.x):vec3(dimple,0.);
       vec4 relief=enamelFilm*(1.-.54*bodyWet)*(1.-pane.x);
       norm=normalize(norm+roll+finishSlope(relief.xy));
       coatRoughness+=relief.z;
       painted.rgb*=1.+.039*relief.w;
     }
     if(roof||glass)norm=normalize(norm+(roof?vec3(slope.x,0.,0.):vec3(slope,0.)));
     else if(!lower&&vPanel.z>1.78&&zone>250.){
       // A shallow crown and the reverse fold around the recessed
       // number plate give the broad hatch a continuous reflected line.
       float metal=smoothstep(.64,.97,norm.z);
       vec2 offset=vec2(vPanel.x*.068,(vPanel.y-.78)*.27);
       bool shortCab=carry>.5&&longNose<.5;
       vec2 plate=pos-vec2(319.,shortCab?391.:405.);
       vec2 rim=abs(plate)-vec2(longNose>.5?100.:89.,37.);
       float recess=max(rim.x,rim.y);
       float roll=smoothstep(-4.,2.,recess)*(1.-smoothstep(2.,13.,recess));
       offset-=vec2(1.,-1.)*sign(plate)*smoothstep(-4.,4.,rim-rim.yx)*roll*.125;
       painted.rgb*=1.-metal*(1.-smoothstep(0.,14.,recess))*.17;
       norm=normalize(norm+vec3(offset*metal,0.));
     }
     if(lower&&vPanel.y<.96){
       float axle=min(abs(vPanel.z-wheelWell.x),abs(vPanel.z-wheelWell.y));
       float lip=length(vec2(axle,vPanel.y-wheelWell.z))-wheelWell.z;
       // Shade the folded return behind the fender and the tucked sill.
       float cavity=(1.-smoothstep(.012,.082,lip))*.3;
       float sill=.17*(1.-smoothstep(.22,.54,vPanel.y));
       painted.rgb*=1.-cavity-sill;
       coatRoughness+=sill*.31;
     }
     // Pins of water stay on the metal when the vehicle moves. Filter
     // out sub-pixel drops before changing the reflected direction.
     if(bodyWet>0.&&vWear.z<.5&&!routeCard){
       vec2 cell=panelUV*vec2(22.,roof?22.:17.)+paintProfile.xy;
       float visible=1.-smoothstep(.29,.89,max(fwidth(cell.x),fwidth(cell.y)));
       vec3 key=fract(floor(cell).xyx*vec3(.1031,.11369,.13787));
       key+=dot(key,key.yzx+19.19);
       vec3 seed=fract((key.xxy+key.yzz)*key.zyx);
       vec2 q=fract(cell)-.19-.62*seed.xy;
       float radius=.066+.124*seed.z;
       float bead=visible*bodyWet*(1.-smoothstep(radius*.52,radius+.055,length(q)));
       vec3 slope3=roof?vec3(q.x,0.,q.y):lower?vec3(0.,q.y,q.x):vec3(q,0.);
       norm=normalize(norm+slope3*bead*1.8);
       coatRoughness=max(-.039,coatRoughness-bodyWet*.032-bead*.042);
       totalEmissiveRadiance+=vec3(.038,.047,.059)*bead*max(0.,q.y*8.);
     }
     coatNormal=coatX*norm.x+coatY*norm.y+cross(coatX,coatY)*norm.z;
   #endif
   float grazing=1.-min(1.,abs(dot(eye,norm)));
   float edge=grazing*grazing*grazing*grazing*grazing;
   vec3 ray=reflect(-eye,norm);
   skyRay=ray;
   #ifdef PHYSICAL
     // Three already reflects the sky and sun. Add only nearby scenery,
     // independent of the diffuse lighting and its cast shadows.
     if(mirrorActive>.5){
       vec3 dir=ray;
       bool ahead=dir.z<0.;
       // Both street probes are 72 degrees high and twice as wide as
       // tall. Front and rear look up at different parts of the skyline.
       float pitch=ahead?.22:.0871;
       dir.z=abs(dir.z);
       dir.xy+=vec2(vPanel.x,vPanel.y-(ahead?2.02:1.58))*.16;
       float depth=dir.z+pitch*dir.y;
       vec2 uv=.5+vec2((ahead?.3523:-.3454)*dir.x,.6882*(dir.y-pitch*dir.z))/max(.14,depth);
       float bounds=max(abs(uv.x-.5),abs(uv.y-.5));
       float coverage=(1.-smoothstep(.397,.497,bounds))*smoothstep(.18,.51,depth);
       uv=clamp(uv,.005,.995);
       // A window resolves individual wires. Lacquer scatters those same
       // lines, increasingly so after a collision has scuffed the panel.
       float mip=(glass?.78:roof?1.3:1.55)+2.*stress+4.*coatRoughness;
       vec3 street=ahead?textureLod(frontView,uv,mip).rgb:textureLod(rearView,uv,mip).rgb;
       float light=dot(street,vec3(.213,.715,.072));
       street=mix(street,vec3(light),.21)/(1.+.83*light);
       float weight=glass?.27+.235*edge:roof?.096+.11*edge:.105+.14*edge;
       weight*=coverage*(1.-.66*stress);
       painted.rgb*=1.-weight;
       totalEmissiveRadiance+=street*weight*(glass?vec3(.78,.91,.95):vec3(1.));
     }
   #else
     // Distant vehicles use only the directional and hemisphere lights.
     // Approximate the skyline with two lobes and skip the street probe.
     vec3 sky=mix(vec3(.046,.038,.032),vec3(.48,.57,.67),smoothstep(-.06,.32,ray.y));
     float reflectance=glass?.13+.32*edge:.038+.18*edge;
     painted.rgb=mix(painted.rgb,vec3(.012,.028,.041),pane.x);
     painted.rgb=mix(painted.rgb,sky,reflectance);
   #endif
   if(stress>.008){
     vec2 coord=lower?vec2(vPanel.z*.34+.54,vPanel.y*.62):vec2(.5+vPanel.x*.54,(vPanel.y-1.22)*1.6);
     vec3 fracture=texture2D(wear,fract(coord)).rgb;
     if(glass){
       float cracks=max(smoothstep(.035,.31,dent),smoothstep(.44,.95,stress)*.85);
       painted.rgb*=1.-.48*smoothstep(.28,.58,dent);
       painted.rgb+=vec3(.61,.79,.85)*fracture.r*cracks;
     }else{
       float grit=(1.-smoothstep(.45,1.6,vPanel.y))*stress;
       painted.rgb=mix(painted.rgb,vec3(.125,.078,.057),grit*(.22+fracture.b*.61));
       painted.rgb*=1.-.61*dent;
       float scratches=fracture.g*max(smoothstep(.04,.52,dent),.44*grit);
       painted.rgb=mix(painted.rgb,vec3(.42,.39,.34),scratches);
     }
   }
 }
 diffuseColor*=painted;
`
