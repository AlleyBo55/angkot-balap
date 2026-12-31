import * as T from 'three'
import {texture} from './graphics.js'
import {streetReflection} from './corridor.js'

// All street lights are baked analytically into the road material. The
// longitudinal paving UV is continuous across the 120 m district joins.
// Headlamps instead use world space, so the beams turn with the van.
const roadBeam=`
    vec2 delta=surfacePos.xz-headlamps.xy;
    float beamAhead=dot(delta,headlamps.zw);
    float crossBeam=abs(dot(delta,vec2(headlamps.w,-headlamps.z)));
    float reach=max(0.,beamAhead-1.65);
    float beamEdge=abs(crossBeam-(.58+.046*reach));
    float widthBeam=.67+.146*reach;
    float cone=1.-smoothstep(.21*widthBeam,1.12*widthBeam,beamEdge);
    float falloff=smoothstep(1.85,4.25,beamAhead)*(1.-smoothstep(9.,beamRange,beamAhead));
    float beam=falloff*(cone*.78+.22*(1.-smoothstep(.65,2.1,beamEdge/widthBeam)));
`
// Overcast daylight keeps the player beams visible in the rain while the
// overhead street lamps stay off. Both shaders use the same steering input.
const roadStorm=`
    vec3 scatter=diffuseColor.rgb*(.81+.28*paint)+vec3(.009+.015*tire)*wear;
    outgoingLight+=roadMask*beam*vec3(.88,.94,1.)*scatter;
`
const roadNight=`
    // Read only poles actually submitted by the active route. The
    // bowed, single-arm and canopy luminaires have different mounting
    // heights. Unoccupied slots contribute neither a glow nor a streak.
    vec3 lamp=vec3(0.),shine=vec3(0.);
    vec3 white=vec3(.83,.91,1.);
    float specNoise=(.38+.82*roadDust.a+.45*roadDust.g)*(.34+.98*pooling)*(1.-.53*roadRoughness);
    if(roadMask>0.)for(int i=0;i<8;i++){
      vec4 fixture=streetLights[i];
      if(fixture.w<.1)break;
      vec3 deltaLamp=fixture.xyz-surfacePos;
      float weight=dot(deltaLamp.xz,deltaLamp.xz);
      vec3 tint=abs(fixture.w-7.93)<.15?lampTone:vec3(.51,.77,.965);
      float pool=max(.0,1.-weight/(fixture.w*fixture.w*1.48));
      lamp+=tint*pool*pool;
      #ifdef WET_GLINTS
        vec2 hit=deltaLamp.xz-wetRay.xz*deltaLamp.y/max(.07,wetRay.y);
        vec2 offAxis=vec2(dot(hit,vec2(-headlamps.w,headlamps.z)),dot(hit,headlamps.zw));
        offAxis*=max(.12,wetRay.y)/mix(vec2(.68,2.58),vec2(.19,1.08),pooling);
        float glint=1./(1.+dot(offAxis,offAxis));
        shine+=tint*glint*glint*smoothstep(.06,.21,wetRay.y)*(.26+.82*pooling);
      #endif
    }
    float beamGloss=beam*(.26+.74*tire);
    vec3 spec=wetPavement*specNoise*(shine+grazing*white*.108*beamGloss);
    // Light the worn road paint as well as the aggregate. The same UV
    // atlas covers flyover decks, which must never catch the player's beam.
    vec3 bounce=diffuseColor.rgb*(white*beam*2.78+lamp*1.52)*(1.+paint*.66);
    outgoingLight+=roadMask*(bounce+spec+(.026*white*beam+.012*lamp)*wear);
`

// A single small contact sheet for asphalt repairs and tyre marks, generated
// once and shared by all roads. Paint in metres across a 48 m stretch.
export function repairs(){
 const t=texture(384,960,(g,w,h)=>{
   let seed=868
   const rnd=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
   g.fillStyle='#000';g.fillRect(0,0,w,h)
   g.translate(w/2,h);g.scale(w/15,-h/48)
   g.lineJoin=g.lineCap='round'
   // A crack meanders around its local course. Branches grow from
   // existing joints, so the edges meet at every mip level.
   function seam(x,y,u,v,width){
     const n=Math.ceil(Math.hypot(u-x,v-y)*8)
     g.beginPath();g.moveTo(x,y)
     let dx=0,dy=0
     for(let j=1;j<n;j++){
       dx=dx*.68+(rnd()-.5)*.109;dy=dy*.68+(rnd()-.5)*.094
       g.lineTo(x+(u-x)*j/n+dx,y+(v-y)*j/n+dy)
     }
     g.lineTo(u,v)
     g.strokeStyle='#540000';g.lineWidth=width*2.8;g.stroke()
     g.strokeStyle='#c50000';g.lineWidth=width;g.stroke()
   }
   for(const [x,y,width,length] of [[-4.41,5.8,1.19,2.24],[.55,16,1.72,3.61],[-1.85,38,2.54,2.19],[5.39,27,.83,4.1],[-3.78,43.12,2.07,1.09]]){
     g.fillStyle='#660000';g.fillRect(x,y,width,length)
     seam(x,y,x+width,y,.037);seam(x+width,y,x+width,y+length,.046)
     seam(x+width,y+length,x,y+length,.036);seam(x,y+length,x,y,.054)
   }
   for(let i=0;i<30;i++){
     const x=rnd()*12-6,y=1+rnd()*40
     const u=x+rnd()*1.55-.75,v=y+.68+rnd()*3.52
     seam(x,y,u,v,.021+rnd()*.049)
     seam(u,v,u+.66-rnd()*1.6,v+rnd()*1.6,.024)
   }
   g.globalCompositeOperation='lighter'
   for(const [x,y,bend] of [[-4.8,19,.78],[.1,4,-.47],[4.18,34,-1.13]]){
     const shade=g.createLinearGradient(0,y,0,y+11)
     shade.addColorStop(0,'#000');shade.addColorStop(.77,'#00a800');shade.addColorStop(1,'#000')
     g.strokeStyle=shade
     for(const s of [-.682,.682]){
       g.beginPath();g.moveTo(x+s,y);g.quadraticCurveTo(x+s,y+7,x+s+bend,y+11)
       g.lineWidth=.154;g.stroke()
     }
   }
   // The blue channel holds utility trenches and cast access covers.
   // Use the same mip chain as the existing tar and tyre impressions.
   for(const [x,y,length] of [[-5.9,3.65,15.6],[3.24,21.81,9.33],[-2.9,35.04,5.45]]){
     g.fillStyle='#000043';g.fillRect(x-.27,y,.54,length)
     g.strokeStyle='#0000ab';g.lineWidth=.046
     g.strokeRect(x-.27,y,.54,length)
   }
   for(const [x,y] of [[-5.9,10.7],[3.24,29.26]]){
     for(const [r,ink] of [[.435,'#000092'],[.378,'#000024'],[.304,'#000055']]){
       g.beginPath();g.arc(x,y,r,0,2*Math.PI)
       g.strokeStyle=ink;g.lineWidth=.05;g.stroke()
     }
     g.strokeStyle='#000050';g.lineWidth=.042
     for(let n=-4;n<=4;n++){
       const u=n*.067,span=Math.sqrt(.09-u*u)
       g.beginPath();g.moveTo(x+u,y-span);g.lineTo(x+u,y+span);g.stroke()
     }
   }
   // The outside 80 cm of the blue channel is free of access covers.
   // Put clusters of fallen leaves and loose stone along the drain.
   for(const side of [-1,1])for(let i=0;i<27;i++){
     const centre=1+rnd()*46
     for(let n=0;n<14;n++){
       const x=side*(7.31-.67*rnd()**2),y=centre+(rnd()-.5)*1.7
       g.beginPath();g.ellipse(x,y,.029+rnd()*.061,.026+rnd()*.019,rnd()*Math.PI,0,Math.PI*2)
       g.fillStyle=rnd()<.38?'#00009c':'#0000ed';g.fill()
     }
   }
 })
 t.colorSpace=T.NoColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping
 t.anisotropy=2
 return t
}

export function finishPavement(paving,road,a,quality,bankSide){
 paving.material.dispose()
 paving.material=new T.MeshLambertMaterial({vertexColors:true,map:a.asphalt,side:T.DoubleSide})
 paving.receiveShadow=true
 const climate=quality.climate
 const night=!!climate?.night
 const headlights=night||!!climate?.storm
 const planar=climate?.planar
 if(planar)paving.layers.set(2)
 const relief=quality.tier!=='low'
 // A planar road never samples the pair of vehicle probes. Avoid their
 // per-district callbacks and sampler bindings in the main race.
 const reflected=!planar&&relief&&climate?.wet>0?streetReflection(road,paving):null
 const ripples=!!((planar||reflected)&&climate.rainClock)
 paving.material.customProgramCacheKey=()=>['pavement',night,headlights,relief,!!reflected,ripples,!!planar,!!a.grit].join('-')
 paving.material.onBeforeCompile=shader=>{
   if(planar)Object.assign(shader.uniforms,planar)
   if(a.grit)shader.uniforms.gritMap={value:a.grit}
   shader.uniforms.surfaceWear={value:a.wear}
   shader.uniforms.wetPavement={value:climate?.wet??0}
   if(ripples)shader.uniforms.rainClock=climate.rainClock
   if(headlights){
     shader.uniforms.headlamps={value:climate.beams}
     shader.uniforms.beamRange={value:climate.mist?24:climate.midnight?54:night?39:29}
   }
   if(night){
     shader.uniforms.streetLights={value:climate.streetLights||Array.from({length:8},()=>new T.Vector4(0,0,0,0))}
     shader.uniforms.lampTone={value:climate.horror?new T.Vector3(.53,.125,.05):
       climate.midnight?new T.Vector3(1.68,.71,.23):climate.city?new T.Vector3(1.14,.58,.21):new T.Vector3(.99,.44,.132)}
   }
   shader.uniforms.contactMap={value:a.repairs}
   shader.vertexShader='attribute vec4 roadFinish; varying vec3 surfacePos; varying vec4 vRoadFinish;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     surfacePos=position;
     vRoadFinish=roadFinish;
   `)
   if(reflected)Object.assign(shader.uniforms,reflected)
   const uniforms=`
     varying vec3 surfacePos;
     varying vec4 vRoadFinish;
     ${planar?'#define PLANAR\nuniform sampler2D sheet; uniform mat4 sheetMatrix; uniform float sheetGain;':''}
     ${a.grit?'#define SCAN_NORMAL\nuniform sampler2D gritMap;':''}
     uniform float wetPavement;
     uniform sampler2D surfaceWear,contactMap;
     ${headlights?'uniform vec4 headlamps; uniform float beamRange;':''}
     ${night?'uniform vec4 streetLights[8]; uniform vec3 lampTone;':''}
     ${night&&relief&&(reflected||planar)?'#define WET_GLINTS':''}
     ${reflected?'#define WET_REFLECTIONS\nuniform float live; uniform sampler2D ahead,behind; uniform mat4 frontMatrix,rearMatrix;':''}
     ${ripples?rainImpact:''}
   `
   // Decode the overbright vertex paint before the usual colour multiply,
   // leaving only ordinary albedo for the lighting model to shade.
   shader.fragmentShader=uniforms+shader.fragmentShader
     .replace('#include <map_fragment>',roadColour)
     .replace('#include <color_fragment>','')
     .replace('#include <normal_fragment_maps>',relief?roadRelief:'')
     .replace('#include <opaque_fragment>',
       (relief&&!night?roadSun:'')+(reflected||planar?roadReflection(relief):'')+
       (headlights?roadBeam+(night?roadNight:roadStorm):'')+'\n#include <opaque_fragment>')
 }
}

const roadColour=`
    vec2 p=vMapUv;
    vec2 metres=vec2((p.x-.5)*4.92,p.y*5.6);
    vec2 footprint=max(fwidth(metres),vec2(.006));
    float fade=1.-smoothstep(.09,.76,footprint.x);
    float age=vRoadFinish.r, slab=step(.99,vRoadFinish.g), paint=vRoadFinish.b;
    float express=step(.1,vRoadFinish.g)-slab;
    float roadMask=step(.01,age);
    float edge=abs(metres.x);
    float halfWidth=vRoadFinish.a*8.;
    float openVerge=step(.1,halfWidth)*(1.-smoothstep(7.32,8.,halfWidth));

    // Running traffic polishes two bands in each lane. Vary their centre
    // gently over tens of metres, independently of the short patches.
    vec4 roadDust=texture2D(surfaceWear,p*vec2(.295,.135));
    vec4 chip=texture2D(surfaceWear,p*vec2(1.39,1.14));
    // Asphalt 033 covers 2.5 m. Preserve fine luminance in all channels
    // through WebP chroma subsampling. G is linear albedo / .264, R-G
    // and B-G are centred displacement and roughness (x3.6 and x3).
    vec2 scanUV=mat2(.399,.028,-.028,.399)*metres;
    vec3 scan=texture2D(map,scanUV).rgb;
    vec3 grit=vec3(.5,.5,1.);
    #ifdef SCAN_NORMAL
      grit=texture2D(gritMap,scanUV).rgb;
    #endif
    // Bright stones are narrow enough to vanish under the first mip.
    // Recover only the upper tail, keeping the average bitumen neutral.
    float stone=clamp(scan.g-.279,0.,.20);
    vec3 pavement=vec3(1.,1.005,.964)*(.26*scan.g+2.1*stone*stone);
    float grain=.264*texture2D(map,p*vec2(.31,.172)).g;
    float roughnessDelta=(scan.b-scan.g)/3.;
    float polish=clamp(1.-5.4*roughnessDelta,.45,1.55);
    // Match the surveyed divider positions rather than placing a pair of
    // polished wheel tracks down the middle of every centre stripe.
    float laneCode=vRoadFinish.g*255.;
    float threeLanes=step(.5,laneCode)-step(1.5,laneCode);
    float pitch=laneCode>1.5&&laneCode<2.5?3.48:mix(6.95,4.92,threeLanes);
    float wander=.24*(roadDust.r-.5)+.065*(roadDust.g-.5);
    float lane=abs(fract((metres.x+wander)/pitch+.5*threeLanes)-.5)*pitch;
    float lineDist=abs(lane-.79)/4.92;
    // On narrow two-way streets traffic follows either side of a worn
    // centre seam. The width of the driveable simulation stays unchanged.
    float twoWay=openVerge*(1.-smoothstep(5.,5.9,halfWidth));
    lineDist=mix(lineDist,abs(abs(edge-.5*halfWidth+.18*(roadDust.r-.5))-.78)/4.92,twoWay);
    float lineEdge=vRoadFinish.g*12.75;
    float laneWidth=mix(4.95,3.52,smoothstep(5.,7.,lineEdge));
    float tollTrack=abs(abs(fract((metres.x+.12*(roadDust.r-.5))/laneWidth)-.5)*laneWidth-.78);
    lineDist=mix(lineDist,tollTrack/4.92,express);
    float tire=(1.-smoothstep(.018,.103,lineDist))*fade*roadMask;
    float scuff=(1.-smoothstep(.003,.045,lineDist))*tire*(.41+.87*roadDust.g);
    float wear=clamp(grain*3.8+pavement.r*2.1+roadDust.r*.55,.18,.98);
    float aggregate=.83+.43*roadDust.a+.36*(roadDust.r-.5)+.26*(roadDust.g-.5);
    float repaired=smoothstep(.62,.73,roadDust.r+.11*(roadDust.a-.5));
    vec3 tar=pavement*aggregate*(1.11+grain*1.4-tire*.29-repaired*.25);

    float cavity=clamp((1.-grit.b)*1.43,0.,1.);
    tar*=1.-.42*cavity-.14*scuff*age;
    // Saw cuts and patched panel edges on the concrete approaches.
    // Analytic filtering keeps thin seams from flashing at speed.
    vec2 apron=abs(mod(metres+vec2(1.84,2.75),vec2(3.68,5.5))-vec2(1.84,2.75));
    vec2 seams=(1.-smoothstep(vec2(.008),vec2(.022)+.56*footprint,apron))*
       min(vec2(1.),.045/footprint);
    float joint=max(seams.x,seams.y)*slab;
    tar=mix(tar,tar*.57+vec3(.058,.055,.051)*aggregate*(1.-.13*tire),slab);
    tar*=1.-joint*.67;

    // Vary the contact sheet phase without disturbing the principal gutter.
    vec2 uvMetres=metres;
    uvMetres.x+=1.14*sin(metres.y*.052)*(1.-smoothstep(4.4,6.55,edge));
    uvMetres.y+=2.57*sin(metres.y*.038);
    vec3 scar=texture2D(contactMap,uvMetres/vec2(15.,48.)+vec2(.5,0.)).rgb;
    scar*=fade*roadMask*(.64+.72*roadDust.r)*(1.-.81*express);
    float leaves=scar.b*smoothstep(6.5,6.66,edge);
    scar.b-=leaves;
    float middle=abs(metres.x+.048*(chip.a-.5)+.19*(roadDust.r-.5));
    float seam=(1.-smoothstep(.008,.033+.4*footprint.x,middle))*min(1.,.058/footprint.x);
    float seal=min(.81,dot(scar,vec3(.83,.46,.67))*(.45+.84*age)*(1.-.63*openVerge)+seam*.42*twoWay);
    float gutter=smoothstep(6.88,7.36,edge)*roadMask*(1.-openVerge)*(1.-express);
    float dust=smoothstep(5.65,7.28,edge+.72*(roadDust.r-.5)+.12*(chip.a-.5))*roadMask*(1.-express);
    // The outside tyre throws a ragged band of silt onto the broken
    // shoulder. Follow the shoulder width even when it opens at a driveway.
    float margin=mix(7.36,halfWidth,openVerge)-edge;
    float silt=(1.-smoothstep(.06,1.19,margin+.54*(chip.r-.5)))*roadMask*(1.-express);
    silt*=smoothstep(.21,.71,roadDust.g*.48+chip.a*.36+chip.b*.16);
    float occlusion=(1.-smoothstep(.03,.32,margin))*roadMask*(1.-express)*(1.-openVerge);
    // Milled shoulder grooves follow the white and amber lines as the
    // motorway tapers. Attenuate the repetition beyond pixel resolution.
    float runOut=edge-lineEdge;
    float strip=1.-smoothstep(.124,.16+footprint.x,abs(runOut-.324));
    float groove=abs(mod(metres.y,.306)-.153);
    float rumble=express*strip*(1.-smoothstep(.045,.082,groove))*(1.-smoothstep(.05,.26,footprint.y));
    tar*=1.-.48*rumble-.14*express*smoothstep(.11,.42,runOut);
    tar*=1.-seal;
    tar=mix(tar,vec3(.163,.122,.081)*aggregate,dust*age*.76);
    tar=mix(tar,vec3(.175,.125,.083)*aggregate,silt*age*.65);
    tar*=1.-.31*gutter-.34*occlusion;
    tar=mix(tar,vec3(.31,.16,.042)*(.55+.78*chip.a),clamp(leaves,0.,1.));

    // Pigment erodes in irregular islands. Whole flecks disappear beneath
    // wheel paths and crack repairs instead of turning uniformly grey.
    if(paint>0.){
      float erosion=.42*chip.a+.21*chip.b+.17*chip.r+.2*wear-.185*scuff-.17*cavity;
      float flakes=smoothstep(.23+.205*age,.43+.16*age,erosion);
      float coverage=mix(1.-.48*age,flakes,fade)*(1.-seal);
      vec3 enamel=vColor.rgb/(1.+7.2*paint);
      // Only surviving pigment catches the lights. A bare patch must
      // keep its asphalt roughness, rain film and scanned stone normal.
      paint*=coverage*fade;
      diffuseColor.rgb=mix(tar,enamel*(.51+.39*wear),paint);
    }else diffuseColor.rgb=tar*vColor.rgb;

    // Broken bitumen, dusty run-off and compacted earth. All three layers
    // use the same metre coordinates as the apron beyond the crown.
    float ragged=.43*(chip.r-.5)+.24*(chip.a-.5)+.09*(chip.b-.5)+.68*(pavement.r-.052);
    float distanceToEdge=edge-halfWidth+ragged;
    float gravel=smoothstep(-.065-footprint.x,.045+footprint.x,distanceToEdge)*openVerge;
    float scoured=1.-smoothstep(.018,.14+footprint.x,abs(distanceToEdge+.021));
    float erosion=smoothstep(-.69,.21,distanceToEdge)*openVerge;
    float stones=clamp(.36+grain*2.65+pavement.r*4.7+.37*chip.a,.5,1.64);
    float weeds=smoothstep(.5,.71,chip.r+.45*(chip.a-.5))*smoothstep(6.44,7.35,edge);
    vec3 soil=mix(vec3(.219,.137,.076),vec3(.29,.235,.165),smoothstep(.29,.65,roadDust.r));
    soil=mix(soil,vec3(.081,.098,.031),weeds*.9)*stones;
    diffuseColor.rgb=mix(diffuseColor.rgb,soil,.24*erosion+.76*gravel);
    diffuseColor.rgb*=1.-.41*openVerge*scoured*fade;

    vec3 eyeDir=normalize(cameraPosition-surfacePos);
    // vNormal follows the road crown and the approach grade. Do not feed
    // the microscopic aggregate normal into Fresnel at the horizon.
    vec3 roadUp=normalize(vNormal*mat3(viewMatrix));
    if(roadUp.y<0.)roadUp=-roadUp;
    float grazing=1.-clamp(dot(eyeDir,roadUp),0.,1.);
    float gloss=grazing*grazing*(.73+scuff*.82+repaired*.37)*wear*polish;
    diffuseColor.rgb+=vec3(.026,.031,.039)*gloss*(1.-seal);
    // A rough wet film settles into smooth isolated puddles.
    float basin=roadDust.r+.24*(roadDust.a-.5)+.103*(chip.a-.5)+.24*gutter-.12*tire;
    basin+=.13*(cavity-.25)+.071*seal-.094*silt-.11*rumble;
    #if defined(WET_REFLECTIONS) || defined(PLANAR)
      // Cross-grain runoff in world space breaks the road UV repeat.
      vec4 runoff=texture2D(surfaceWear,mat2(.041,-.027,.027,.041)*surfacePos.xz);
      basin+=.38*(runoff.r-.5)+.13*(runoff.a-.5)-.047*joint;
    #endif
    float meniscus=.035+.042*smoothstep(.024,.32,footprint.y);
    float pooling=smoothstep(.52-meniscus,.52+meniscus,basin+wetPavement*.057)*(1.-.91*gravel);
    pooling*=smoothstep(.18,.6,wetPavement)*roadMask;
    float roughRoad=clamp(.74+roughnessDelta+.12*(chip.a-.5)+.14*silt+.16*gravel
       -.16*scuff-.22*seal-.095*paint,.34,.98);
    // Rain intensity controls the puddle footprint. Once covered by
    // water even a shallow patch reflects a recognisable silhouette.
    float roadRoughness=mix(roughRoad,.075,mix(.29*wetPavement,1.,pooling));
    float sheen=wetPavement*grazing*grazing*mix(.26*polish,1.,pooling);
    diffuseColor.rgb*=1.-wetPavement*(.36+.29*pooling)*(1.-paint*.64);
    float mirrorWeight=0.;
    #ifdef PLANAR
      mirrorWeight=sheetGain*roadMask;
    #endif
    // Keep the sky response under load and during an aerial survey.
    diffuseColor.rgb*=1.-.29*wetPavement*(1.-paint)*mirrorWeight;
    diffuseColor.rgb+=mix(vec3(.049,.068,.09),vec3(.009,.012,.016),mirrorWeight)*sheen;
`

// One deterministic splash per half-metre cell. A compact crest and
// trough travel outward, fading before reaching the cell boundary.
// Filter with the road footprint, never derivatives of a wrapped UV.
const rainImpact=`
    #define RAIN_RIPPLES
    uniform float rainClock;
    vec2 rainSlope(vec2 xz,float span){
      vec2 grid=xz*2.;
      vec2 cell=mod(floor(grid),1024.);
      vec3 seed=fract(cell.xyx*vec3(.1031,.103,.0973));
      seed+=dot(seed,seed.yzx+33.33);
      vec3 hit=fract((seed.xxy+seed.yzz)*seed.zyx);
      float phase=rainClock*(.93+.6*hit.x)+hit.z;
      float t=fract(phase);
      vec2 centre=.5+.30*(fract(hit.xy+floor(phase)*vec2(.371,.617))-.5);
      vec2 radial=(fract(grid)-centre)*.5;
      float radius=length(radial);
      float width=.011+.29*span;
      float d=(radius-.18*t)/width;
      float wave=d*exp2(-1.41*d*d);
      float decay=smoothstep(.0,.08,t)*(1.-smoothstep(.27,.86,t));
      float filterWeight=1.-smoothstep(.026,.096,span);
      return radial/max(.004,radius)*wave*decay*filterWeight;
    }
`

// Recover a view-space gradient from the mip-filtered height in metres.
// Millimetre-scale aggregate, tar seals and joints catch directional light.
const roadRelief=`
    float dryRelief=fade*(1.-wetPavement*pooling);
    float relief=(.010*(scan.r-scan.g)-.005*joint-.004*seal-.008*rumble
                  +.002*silt-.002*occlusion+.001*paint)*dryRelief;
    vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
    vec3 across=cross(dy,normal),along=cross(normal,dx);
    float determinantN=dot(dx,across);
    vec2 slopePx=vec2(dFdx(relief),dFdy(relief));
    #ifdef SCAN_NORMAL
      // NormalGL shares the 2.5 m scan basis, rotated on the crown. Its
      // tangent slopes add to the relief in metres per screen pixel.
      float resolved=1.-smoothstep(.018,.24,max(footprint.x,footprint.y));
      vec2 grainSlope=(grit.xy*2.-1.)*(2.5*dryRelief*resolved)*(1.-.64*paint-.19*slab);
      slopePx-=vec2(dot(grainSlope,dFdx(scanUV)),dot(grainSlope,dFdy(scanUV)));
    #endif
    vec3 gradient=slopePx.x*across+slopePx.y*along;
    normal=normalize(normal-sign(determinantN)*gradient/max(1.e-7,abs(determinantN)));
`

// One dielectric highlight on sunlit patches. Reuse the Lambert shadow
// result, including moving vehicles, without sampling another shadow map.
const roadSun=`
    #if NUM_DIR_LIGHTS > 0
      vec3 halfSun=normalize(directionalLights[0].direction+normalize(vViewPosition));
      float nh=max(0.,dot(normal,halfSun));
      float alpha=max(.13,roadRoughness*roadRoughness);
      float den=1.+nh*nh*(alpha*alpha-1.);
      float lobe=min(1.6,.035*alpha*alpha/(den*den));
      float lit=dot(reflectedLight.directDiffuse,vec3(.333))/max(.01,dot(diffuseColor.rgb,vec3(.333)));
      outgoingLight+=directionalLights[0].color*(.21*lobe*min(1.,lit)*roadMask*(1.-.7*gravel));
    #endif
`

// Reproject the existing forward and rear exposures. Intersect the reflected
// ray with a virtual roof line, softening parallax errors in rough areas.
const roadReflection=relief=>`
    float wetSpan=max(footprint.x,footprint.y);
    vec2 waterSlope=(chip.ag-.5)*mix(.127,.021,pooling)+.037*(runoff.ag-.5);
    #ifdef RAIN_RIPPLES
      if(wetSpan<.096&&pooling>.001&&roadMask>0.){
        vec2 capillary=rainSlope(surfacePos.xz,wetSpan)*pooling;
        waterSlope+=.158*capillary;
        outgoingLight+=vec3(.134,.164,.183)*dot(capillary,capillary)*wetPavement;
      }
    #endif
    vec3 wetRay=reflect(-eyeDir,normalize(roadUp+vec3(waterSlope.x,0.,waterSlope.y)));
    #ifdef PLANAR
    if(sheetGain>.5&&roadMask>0.){
      vec4 clip=sheetMatrix*vec4(surfacePos,1.);
      vec2 ref=.5+.5*clip.xy/max(.1,clip.w);
      float bounds=1.-smoothstep(.46,.5,max(abs(ref.x-.5),abs(ref.y-.5)));
      // Preserve vertical edges. Most of the disturbance runs down the
      // reflected column. Only a small amount moves the silhouette sideways.
      vec2 slope=waterSlope+.09*(grit.xy-.5)*(1.-pooling*.92);
      ref+=slope*vec2(.021,.178)*fade;
      float blur=clamp(4.5*roadRoughness-.12,.21,3.6)+.86*smoothstep(.12,.68,wetSpan);
      // Limit tap separation to the mip footprint. A wide screen-space
      // stretch otherwise duplicates bright contours on tall displays.
      float mipSpan=1.8*exp2(blur)/float(textureSize(sheet,0).y);
      float extent=min(.004+.067*roadRoughness,mipSpan)*mix(.55,1.,grazing);
      vec2 drag=vec2(0.,extent);
      ${relief?`
        vec3 mirror=textureLod(sheet,ref,blur).rgb*.54;
        mirror+=textureLod(sheet,ref+drag,blur+.38).rgb*.26;
        mirror+=textureLod(sheet,ref-drag*.72,blur+.46).rgb*.20;
      `:`
        // Two overlapping mip samples for the 256-pixel mirror.
        vec3 mirror=textureLod(sheet,ref-drag*.27,blur).rgb*.59;
        mirror+=textureLod(sheet,ref+drag*.58,blur+.36).rgb*.41;
      `}
      float fresnel=.06+.90*pow(grazing,3.2);
      float amount=bounds*wetPavement*(.3+.68*pooling)*fresnel*sheetGain;
      amount*=1.-.64*gravel-.25*occlusion;
      outgoingLight=mix(outgoingLight,mirror,amount);
    }
    #elif defined(WET_REFLECTIONS)
    if(live>.5&&roadMask>0.){
      vec4 target=vec4(surfacePos+wetRay*min(48.,12.5/max(.12,wetRay.y)),1.);
      vec4 clip=frontMatrix*target;
      bool front=clip.w>0.;
      if(!front)clip=rearMatrix*target;
      vec2 uv=.5+.5*clip.xy/max(.1,clip.w);
      float visible=1.-smoothstep(.385,.495,max(abs(uv.x-.5),abs(uv.y-.5)));
      float lod=clamp(6.9*roadRoughness,.68,5.)+1.65*smoothstep(.07,.41,wetSpan);
      vec3 reflection=front?textureLod(ahead,uv,lod).rgb:textureLod(behind,uv,lod).rgb;
      float fresnel=.088+.82*grazing*grazing;
      float amount=visible*wetPavement*(.27+.73*pooling)*fresnel;
      outgoingLight=mix(outgoingLight,reflection,amount);
    }
    #endif
`
