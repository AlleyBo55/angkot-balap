import {raceTexture} from './raceAssets.js'
import {cabs} from './vehicles/commercial.js'
import * as T from 'three'
import {stockRim} from './stockRims.js'
import {brightwork} from './coachfinish.js'
import {lensPattern,roadFilm} from './vehicleSurfaces.js'
import {paintProfile} from './paintProfile.js'
import {paintTexture,paintRelief} from './paintFinish.js'
import {geometry} from './models.js'
import rolling from './rolling.json'
import {trafficVariant} from './vehicleVariant.js'

// Keep each manufacturer's hub and the original track. A common detailed
// carcass is fitted to the stock rims once, in the same 336 mm jig as the
// racer. Truck duals need narrower sidewalls than a uniformly scaled tyre.
const wheelSets=new Map()
function rollingStock(low){
 const key=low.name
 if(wheelSets.has(key))return wheelSets.get(key)
 const tyre=geometry('RollingWheel',rolling)
 if(key==='DeliveryWheel')return tyre
 const truck=key==='DieselWheel'
 const raw=low.geometry,ratio=.336/(truck?.403:.307)
 const width=truck?.756:.91
 const detailed=tyre.clone()
 detailed.scale(width,1,1)
 // Swap just the inner dish. Retain the rolled lip and the tread. On a
 // heavy wheel the ventilated steel face surrounds the wider six-stud hub.
 const radius=(p,i)=>Math.hypot(p.getY(i),p.getZ(i))
 const indices=[]
 const offset=tyre.attributes.position.count
 const cut=truck?.095:.176
 const select=(source,base,accept)=>{
   const p=source.attributes.position,index=source.index.array
   for(let k=0;k<index.length;k+=3){
     const a=index[k],b=index[k+1],c=index[k+2]
     const min=Math.min(radius(p,a),radius(p,b),radius(p,c))
     const max=Math.max(radius(p,a),radius(p,b),radius(p,c))
     if(accept(min,max))indices.push(a+base,b+base,c+base)
   }
 }
 select(tyre,0,(min,max)=>max>cut)
 // Neither the stock tyre nor the factory lip is included twice.
 select(raw,offset,(min,max)=>truck?min<.1&&max<.13:max<.181)
 for(const name of ['position','normal','color']){
   const a=detailed.attributes[name].array,b=raw.attributes[name].array
   const merged=new Float32Array(a.length+b.length)
   merged.set(a);merged.set(b,a.length)
   if(name==='position'){
     for(let i=a.length;i<merged.length;i+=3){
       merged[i]*=ratio
       merged[i+1]*=ratio
       merged[i+2]*=ratio
     }
   }
   detailed.setAttribute(name,new T.BufferAttribute(merged,3))
 }
 detailed.setIndex(indices)
 detailed.userData.shared=true
 wheelSets.set(key,detailed)
 return detailed
}

// Glass height and fore/aft cabin extents, in each manufacturer's local jig.
const cabins={
 AvanzaG:[1.085,1.565,-1.107,1.938],
 ...Object.fromEntries(Object.entries(cabs).map(([id,type])=>[id,type.glass]))
}

// A simple parallax interior behind factory-tinted glazing. Project the ray
// through the opposing pane, then test the seat backs and restraints along
// that same ray. No transparency sort, additional meshes or framebuffer.
const cabinGlass=`
 varying vec3 cabinRay;
 flat varying vec3 bodyUp,bodySide;
 uniform vec4 cab;
 uniform vec3 fleetTint;
 uniform float flake;
 uniform float streetNight;
 uniform vec4 paintProfile;
 uniform sampler2D roadFilm;
 float seatBack(vec3 p,vec3 d,vec3 centre){
   vec3 q=p-centre;
   vec3 hit=q-d*min(0.,dot(q,d));
   // Filleted head restraint, paired support rods and the seat shoulder.
   vec3 halfRest=vec3(.089,.036,.016);
   float rest=length(max(abs(hit)-halfRest,0.))-.055;
   vec3 post=q-vec3(.074*sign(hit.x),-.112,0.);
   post-=d*min(0.,dot(post,d));
   float stem=max(length(post.xz)-.012,abs(post.y)-.061);
   float shoulder=length(max(vec3(abs(hit.x)-.153,hit.y+.221,abs(hit.z)-.021),0.))-.072;
   return 1.-smoothstep(-.002,.015,min(rest,min(stem,shoulder)));
 }
 vec3 glazing(vec3 p){
   vec3 d=normalize(cabinRay);
   float mid=(cab.z+cab.w)*.5;
   float depth=(cab.w-cab.z)*.5;
   vec2 farWall=(vec2(.787,depth)-sign(d.xz)*vec2(p.x,p.z-mid))/max(vec2(.001),abs(d.xz));
   vec3 through=p+d*max(.0,min(farWall.x,farWall.y));
   float span=cab.y-cab.x;
   float y=(through.y-cab.x)/span;
   bool side=farWall.x<farWall.y;
   float sky=smoothstep(.02,.17,y)*(1.-smoothstep(.78,.93,y));
   float bar=side?abs(through.z-mid+.25):abs(through.x)-.72;
   sky*=side?smoothstep(.03,.096,bar):1.-smoothstep(-.17,-.02,bar);
   if(side)sky*=1.-smoothstep(depth-.49,depth-.11,abs(through.z-mid));
   vec3 seat=vec3(.385,cab.x+span*.404,depth>1.2?mid-.43:mid+.28);
   vec3 mirror=vec3(-1.,1.,1.);
   float blocked=max(seatBack(p,d,seat),seatBack(p,d,seat*mirror));
   if(depth>1.2){
     seat.z+=1.043;
     blocked=max(blocked,max(seatBack(p,d,seat),seatBack(p,d,seat*mirror)));
   }
   float height=(p.y-cab.x)/span;
   float sunband=smoothstep(.78,1.,height);
   vec3 shade=vec3(.008,.012,.015)+vec3(.021,.033,.035)*sky*(.31+.69*clamp(y,0.,1.));
   shade+=vec3(.007,.013,.016)*smoothstep(.0,.82,height);
   return mix(shade,vec3(.006,.009,.012),blocked)*(1.-sunband*.57);
 }
`

// Reuse the race's prefiltered panorama. Glass, stamped bodywork, rubber
// and brightwork occupy one draw call, selected from the Blender swatches.
const photos=new Map()
function photoSheet(path){
 if(!path)return null
 if(photos.has(path))return photos.get(path)
 const ready=()=>map.dispatchEvent({type:'ready'})
 const map=raceTexture(path,ready,()=>{
   photos.delete(path)
   map.userData.loadFailed=true
   ready()
 })
 map.colorSpace=T.SRGBColorSpace
 map.anisotropy=4
 photos.set(path,map)
 return map
}
function enamel(body,tint,climate,rich,sheet){
 // Commercial vehicles share a single shader, even when a panel has no photo.
 // Attribute values live with their Blender meshes, independently of paint.
 const commercial=body.name!=='AvanzaG'
 if(commercial&&!body.geometry.hasAttribute('photoUV')){
   const n=body.geometry.attributes.position.count
   body.geometry.setAttribute('photoUV',new T.BufferAttribute(new Uint8Array(3*n),3,true))
 }
 const original=body.material,compile=original.onBeforeCompile
 // Clear lacquer over a rougher pigment on desktop. Phones keep one lobe.
 const mat=new (rich?T.MeshPhysicalMaterial:T.MeshStandardMaterial)({vertexColors:true,side:T.DoubleSide,
   roughness:.57,metalness:.025,envMapIntensity:1.19,...(rich?{clearcoat:1,clearcoatRoughness:.07}:{})})
 mat.userData=original.userData
 const key=original.customProgramCacheKey()
 mat.customProgramCacheKey=()=>key+' / traffic enamel'
 mat.onBeforeCompile=shader=>{
   compile(shader)
   shader.uniforms.streetNight={value:climate?.night?1:climate?.storm?.47:0}
   shader.uniforms.fleetTint={value:new T.Color(tint)}
   shader.uniforms.cab={value:new T.Vector4(...(cabins[body.name]||[0,1,0,1]))}
   shader.uniforms.roadFilm={value:roadFilm()}
   shader.uniforms.finishMap={value:paintTexture()}
   shader.vertexShader='varying vec3 cabinRay; flat varying vec3 bodyUp,bodySide;\n'+shader.vertexShader.replace('#include <project_vertex>',`
     #include <project_vertex>
     cabinRay=mvPosition.xyz*mat3(modelViewMatrix);
     bodyUp=normalize(normalMatrix[1]);
     bodySide=normalize(normalMatrix[0]);
   `)
   shader.fragmentShader=cabinGlass+paintRelief+lensPattern+shader.fragmentShader
     .replace('#include <roughnessmap_fragment>',`
       #include <roughnessmap_fragment>
       bool familySilver=distance(vColor.rgb,vec3(.503,.533,.565))<.018;
       bool windscreen=distance(vColor.rgb,vec3(.0177,.0402,.0715))<.006;
       bool paintwork=familySilver||distance(vColor.rgb,vec3(.922,.497,.010))<.024;
       bool brightwork=!paintwork&&!cargoWrap&&min(vColor.r,min(vColor.g,vColor.b))>.49;
       bool ruby=vColor.r>.77&&vColor.g<.024&&vColor.b<.024;
       bool amber=vColor.r>.73&&vColor.g>.15&&vColor.g<.42&&vColor.b<.044;
       bool headlight=p.z< -1.51&&p.y<1.148&&abs(p.x)>.404&&brightwork;
       bool steel=distance(vColor.rgb,vec3(.13014,.14413,.14996))<.003;
       float pixelHeight=fwidth(p.y);
       float sill=1.-smoothstep(.22,.86,p.y);
       // Wheel spray settles below the doors. Use the soft dust and
       // splatter channels only, leaving the coat normals continuous.
       vec4 dust=texture2D(roadFilm,vec2(.93*p.x+.64*p.z,.85*p.y+.073*p.z)+paintProfile.xy);
       float spray=sill*paintProfile.z*(.14*dust.a+.095*dust.b+.033*dust.g);
       if(familySilver)diffuseColor.rgb*=fleetTint;
       // The mip chain averages metallic flakes instead of flickering
       // between random highlights as the camera crosses the panel.
       vec4 relief=readFinish(p,paintProfile.xy);
       float glitter=flake*relief.w;
       if(paintwork)diffuseColor.rgb*=1.+.10*glitter;
       // The second parcel depot prints the same waybill design in bottle
       // green. Select only the navy ink so the white type stays legible.
       if(cargoWrap&&paintProfile.w>.5&&diffuseColor.b>diffuseColor.r+.042){
         diffuseColor.rgb*=vec3(1.,1.47,.67);
       }
       if(mirrorGlass){
         diffuseColor.rgb=vec3(.74,.81,.85);
       }else if(windscreen){
         diffuseColor.rgb=glazing(p);
         if(p.z>1.76){
           float rows=p.y*23.;
           float wire=1.-smoothstep(.009,.054,abs(fract(rows)-.5));
           diffuseColor.rgb+=vec3(.018,.012,.008)*wire*(1.-smoothstep(.22,.5,23.*pixelHeight));
         }
       }else if(ruby||amber||headlight){
         float prism=mix(1.,reflector(vec2((abs(p.x)+.27*p.z)*109.,p.y*122.)),.68);
         float focus=.5+.5*cos(42.*p.y-4.*abs(p.x));
         if(headlight){
           diffuseColor.rgb*=.28+.51*prism*(.4+.6*focus);
           totalEmissiveRadiance+=vec3(.072,.065,.048)*prism;
         }else{
           float bulb=.22+.69*focus*focus;
           diffuseColor.rgb*=prism*bulb;
           totalEmissiveRadiance+=diffuseColor.rgb*(ruby?.18:.068);
         }
       }else{
         // Soft underbody occlusion. Keep the paint free of baked-in
         // highlights so a single reflection can sweep across the doors.
         diffuseColor.rgb*=(paintwork?.88:1.)-.29*sill;
         diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.128,.092,.059),spray);
       }
       #ifdef CAB_PHOTO
         vec2 photoDx=dFdx(vPhoto.xy),photoDy=dFdy(vPhoto.xy);
         if(vPhoto.z>0. && photoReady){
           vec4 ink=textureGrad(photoSheet,vPhoto.xy,photoDx,photoDy);
           diffuseColor.rgb=mix(diffuseColor.rgb,ink.rgb,ink.a*clamp(vPhoto.z,0.,1.));
         }
       #endif
       bool lens=ruby||amber||headlight;
       roughnessFactor=mirrorGlass?.094:windscreen?.108:lens?.146:
         paintwork?(${rich?'.33':'.16'}+relief.z+.07*glitter)+.035*sill+.36*spray:brightwork?.191:steel?.36:cargoWrap?.41:.63;
     `)
     .replace('#include <metalnessmap_fragment>',`
       #include <metalnessmap_fragment>
       metalnessFactor=mirrorGlass?.96:familySilver?.44:brightwork?.60:steel?.53:0.;
     `)
     .replace('#include <normal_fragment_begin>',`
       #include <normal_fragment_begin>
       if(windscreen){
         normal=normalize(normal+bodyUp*(.088*(p.y-.5*(cab.x+cab.y))));
       }else if(paintwork){
         // Slight convexity down to the rocker and a rolled belt at the
         // window sill. Tilt in the car's own frame, even in banked turns.
         float h=p.y-cab.x;
         float flank=(1.-smoothstep(.26,.73,abs(dot(normal,bodyUp))))*(1.-smoothstep(-.04,.16,h));
         float crown=.34*clamp(h+.42,-.53,.47);
         float belt=1.-smoothstep(0.,.10,abs(h+.076));
         float detail=1.-smoothstep(.018,.1,pixelHeight);
         normal=normalize(normal+bodyUp*flank*(crown+.091*belt*detail));
       }
       float rim=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),2.6);
       vec3 rimLight=mix(vec3(.096,.46,.55),vec3(.87,.26,.094),smoothstep(-.8,.8,p.x));
       totalEmissiveRadiance+=streetNight*(rimLight*rim*.57+diffuseColor.rgb*.131);
       if(lens)totalEmissiveRadiance+=streetNight*diffuseColor.rgb*(ruby?4.:headlight?3.4:.44);
       // Include the shoulder roll in Three's specular antialiasing.
       nonPerturbedNormal=normal;
       if(paintwork){
         mat3 frame=mat3(bodySide,bodyUp,cross(bodySide,bodyUp));
         normal=normalize(normal+faceDirection*frame*finishSlope(relief.xy));
       }
     `)
     .replace('#include <clearcoat_normal_fragment_begin>',`
       #include <clearcoat_normal_fragment_begin>
       #ifdef USE_CLEARCOAT
         if(paintwork)clearcoatNormal=normal;
       #endif
     `)
     .replace('#include <lights_physical_fragment>',`
       #include <lights_physical_fragment>
       // One specular lobe for clear enamel over opaque pigment. Keep the
       // coat neutral on dark paint without another panorama lookup.
       if(paintwork&&!familySilver)material.specularColor=vec3(.083);
       else if(windscreen)material.specularColor=vec3(.040,.048,.052);
       else if(!lens&&metalnessFactor==0.)material.specularColor=vec3(.021);
       #ifdef USE_CLEARCOAT
         material.clearcoat=paintwork?1.-.7*spray:0.;
         if(paintwork)material.clearcoatRoughness=clamp(material.clearcoatRoughness+.55*relief.z+.18*spray,.0525,1.);
       #endif
     `)
     .replace('#include <lights_fragment_maps>',`
       #include <lights_fragment_maps>
       // Below the horizon a door reflects the street, not the open sky.
       #if defined(RE_IndirectSpecular)
         float up=dot(reflect(-normalize(vViewPosition),normal),bodyUp);
         float open=mix(.2,1.,smoothstep(-.14,.52,up));
         radiance*=open;
         #ifdef USE_CLEARCOAT
           clearcoatRadiance*=open;
         #endif
       #endif
     `)
   if(commercial){
     shader.uniforms.photoSheet={value:sheet}
     shader.uniforms.photoReady={get value(){return !!sheet?.image}}
     shader.vertexShader='attribute vec3 photoUV; varying vec3 vPhoto;\n'+shader.vertexShader
       .replace('#include <project_vertex>','vPhoto=photoUV;\n#include <project_vertex>')
     shader.fragmentShader='#define CAB_PHOTO\nuniform sampler2D photoSheet; varying vec3 vPhoto;\n'+shader.fragmentShader
   }
 }
 body.material=mat
 original.dispose()
}

// Replace the original low-poly cylinders on the roof-rack wagon only.
// The spare is bolted to the hatch, independent of the four rolling hubs.
let tailgate
function mountSpare(body,wheels){
 if(!tailgate){
   const source=body.geometry,ids=source.index.array,p=source.attributes.position
   const onCarrier=i=>p.getZ(i)>1.918&&Math.hypot(p.getX(i)+.183,p.getY(i)-1.055)<.341
   const keep=[]
   for(let i=0;i<ids.length;i+=3){
     if(onCarrier(ids[i])&&onCarrier(ids[i+1])&&onCarrier(ids[i+2]))continue
     keep.push(ids[i],ids[i+1],ids[i+2])
   }
   tailgate=source.clone().setIndex(keep)
   tailgate.userData.shared=true
 }
 body.geometry=tailgate
 const spare=new T.Mesh(wheels.geometry,wheels.material)
 spare.name='Hatch spare'
 spare.position.set(-.183,1.055,2.05)
 spare.rotation.y=-Math.PI/2
 spare.castShadow=spare.receiveShadow=true
 body.add(spare)
}

// The factory axle jig supplies track and hub locations. Both wheel
// resolutions share one instanced mesh and the same suspension pivots.
export function civilian(root,index,compact=false,climate,quality={}){
 const low=root.children.find(m=>m.isInstancedMesh)
 const truck=low.name==='DieselWheel',mpv=low.name==='AvanzaAlloy'
 const radius=truck?.403:mpv?.307:index===1?.294:.336
 // The factory models already include their own rims. Keep their original
 // radius and track, including the truck duals, on smaller GPUs.
 const detail=new T.InstancedMesh(compact?low.geometry:rollingStock(low),
   low.material,low.count)
 if(!compact&&low.name==='DeliveryWheel')detail.geometry=stockRim(detail.geometry,index===1?'modern':'delivery',radius)
 brightwork(detail,true,climate)
 detail.name='RollingWheel'
 detail.receiveShadow=detail.castShadow=true
 detail.instanceMatrix.setUsage(T.DynamicDrawUsage)
 const stockJig=truck?.403:mpv?.307:.336
 const jig=compact?stockJig:.336
 const matrix=new T.Matrix4(),basis=new T.Matrix4().makeScale(radius/jig,radius/jig,radius/jig)
 const pivots=[]
 for(let i=0;i<low.count;i++){
   low.getMatrixAt(i,matrix)
   const x=matrix.elements[12],z=matrix.elements[14]
   pivots.push({x,z,turn:x<0?Math.PI:0})
   detail.setMatrixAt(i,matrix.multiply(basis))
 }
 const scale=radius/stockJig
 root.userData.wheels={mesh:detail,pivots,radius,basis,matrix,y:radius,
   stock:low.geometry,stockBasis:compact?basis:new T.Matrix4().makeScale(scale,scale,scale)}
 root.remove(low)
 low.dispose()
 root.add(detail)
 const body=root.children.find(m=>m.material===root.userData.paint)
 body.material.userData.paintProfile={value:paintProfile('Bekasi/'+index)}
 if(body.name==='RoofWagon')mountSpare(body,detail)
 const tint=new T.Color(...trafficVariant(index,quality.outing).metal)
 const rich=!compact&&!!quality.tier&&!quality.mobile
 // The cargo bed uses the same paint as the cab and the same damage
 // parameters. Keep the two exporter batches on the same shader.
 const sheet=photoSheet(cabs[body.name]?.photo)
 if(sheet)root.userData.photoSheet=sheet
 for(const part of root.children){
   if(part.material?.userData===body.material.userData)enamel(part,tint,climate,rich,sheet)
 }
 root.userData.paint=body.material
 cabs[body.name]?.finish?.({body,root,index,climate,compact,quality})
 return root
}
