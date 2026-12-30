// Reuse the actual highlights of the current frame for glare and shafts.
// Only the low-resolution pass samples along the ray toward the sun.
import * as T from 'three'
import {airLight,mistLights} from './rainHaze.js'

const vertexShader=`
 varying vec2 screen;
 void main(){ screen=uv; gl_Position=vec4(position.xy,0.,1.); }
`
const scatter=`
 varying vec2 screen;
 uniform sampler2D photo;
 uniform sampler2D zBuffer;
 uniform vec2 sun;
 uniform vec2 pixel;
 uniform float shafts;
 ${airLight}
 vec3 bright(vec2 uv){
    vec3 c=texture2D(photo,uv).rgb;
    float peak=max(c.r,max(c.g,c.b));
    #ifdef HDR
    return min(c,vec3(7.))*smoothstep(1.,1.68,peak);
    #else
    return c*smoothstep(.795,.985,peak);
    #endif
 }
 void main(){
    vec2 u=screen;
    vec2 ray=sun-u;
    vec2 b=pixel*1.28;
    vec3 light=bright(u+b)+bright(u-b)+bright(u+vec2(b.x,-b.y))+bright(u+vec2(-b.x,b.y));
    float raySum=0.;
    // Only open sky transmits sunlight. Luminous signs and the paint on
    // white vehicles must not cast shafts through a bridge or tree.
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.0058388))));
    if(shafts>0.)for(int i=0;i<RAY_STEPS;i++){
       vec2 v=u+ray*(float(i)+jitter)/float(RAY_STEPS);
       raySum+=smoothstep(.9998,.99999,texture2D(zBuffer,v).r)*smoothstep(.48,.72,v.y);
    }
    vec3 haze=vec3(0.);
    if(humidity>.01)haze=integrate(u,jitter);
    gl_FragColor=vec4(light*.1875+haze,raySum/float(RAY_STEPS));
 }
`
const diffusion=`
 varying vec2 screen;
 uniform sampler2D source;
 uniform vec2 axis,vanishing;
 uniform float highway,humidity;
 void main(){
   // Stretch the existing horizontal bloom taps along the perspective
   // lines of the passing street lights. Leave the centre in focus.
   vec2 offset=axis*(1.+humidity*.57);
   if(axis.x>0.&&highway>0.){
     vec2 ray=screen-vanishing;
     offset+=axis.x*ray*sign(ray.x)*3.6*highway*smoothstep(.15,.47,abs(ray.x));
   }
   vec4 c=texture2D(source,screen)*.227027;
   c+=.316216*(texture2D(source,screen+offset*1.384615)+texture2D(source,screen-offset*1.384615));
   c+=.070270*(texture2D(source,screen+offset*3.230769)+texture2D(source,screen-offset*3.230769));
   if(humidity>.01){
     vec2 b=offset*(axis.x>0.?6.8:5.5);
     vec4 outer=texture2D(source,screen-b)+texture2D(source,screen+b);
     outer+=texture2D(source,screen-b*.69)+texture2D(source,screen+b*.69);
     c=mix(c,outer*.25,.295);
   }
   gl_FragColor=c;
 }
`
const film=`
 varying vec2 screen;
 uniform sampler2D photo;
 uniform sampler2D lights;
 uniform vec2 vanishing;
 uniform vec2 sun;
 uniform vec2 pixel;
 uniform float ratio,velocity,boost,impact,burst,time,mirage,shafts,highway,printStrength;
 uniform bool relief,filterEdges;
 uniform float focalHeight;
 uniform float humidity,drops;
 // Distinct lens drops stay in camera space. Keep the projection small
 // and the middle of the driving line clear.
 vec2 refractRain(vec2 u){
   vec2 cells=vec2(ratio,1.)*7.;
   vec2 p=u*cells;
   vec3 seed=fract(floor(p).xyx*vec3(.143,.291,.162));
   seed+=dot(seed,seed.yzx+19.23);
   seed=fract((seed.xxy+seed.zyx)*seed.yzz);
   float age=fract(time*.089+seed.x);
   vec2 q=fract(p)-.28-seed.yz*.41;
   q.y+=.19*(age*age-.36);
   q.y*=.79;
   float amount=smoothstep(.23,.45,length(u-.5))*step(.725,seed.y);
   float radius=.035+.059*seed.z;
   float edge=1.-smoothstep(.68*radius,radius,length(q));
   return amount*edge*q/cells*smoothstep(.0,.12,age)*(1.-smoothstep(.77,1.,age));
 }
 uniform sampler2D zBuffer;
 // Reconstruct view depth (near 9 cm, far 490 m) with no position buffer.
 float metres(vec2 p){
   return 44.1/(490.-texture2D(zBuffer,p).r*489.91);
 }
 // Symmetric pairs cancel the average slope of a flat surface. Reject
 // occluders on the wrong side of a silhouette or too far from the sample.
 float crease(vec2 u,vec2 offset,float z,float radius){
   vec2 delta=(vec2(metres(u-offset),metres(u+offset))-z)/radius;
   float concavity=smoothstep(.036,.68,-delta.x-delta.y);
   return concavity*(1.-smoothstep(.53,1.42,max(abs(delta.x),abs(delta.y))));
 }
 float ambient(vec2 u,float z){
   if(z>62.)return 1.;
   // Project the contact radius using the live lens. Speed zoom and
   // portrait framing must not change the size of a wheel-well shadow.
   float radius=clamp(.032*z,.16,.85);
   float footprint=min(.038,radius*.42*focalHeight/z);
   vec2 reach=vec2(1./ratio,1.)*footprint;
   vec2 border=min(u,1.-u)/reach;
   float edge=smoothstep(.18,1.,min(border.x,border.y));
   float occlusion=crease(u,reach*vec2(.92,.38),z,radius)+crease(u,reach*vec2(-.38,.92),z,radius);
   #ifdef MID
   return 1.-edge*occlusion*.21*(1.-smoothstep(19.,62.,z));
   #else
   occlusion+=crease(u,reach*vec2(.39,-.15),z,radius*.55)+crease(u,reach*vec2(.15,.39),z,radius*.55);
   occlusion+=crease(u,reach*vec2(.23,.14),z,radius*.29)+crease(u,reach*vec2(-.14,.23),z,radius*.29);
   return 1.-edge*occlusion*.103*(1.-smoothstep(19.,62.,z));
   #endif
 }
 // Compress highlights by their brightest channel to preserve paint hue.
 // Desaturate only the specular peaks that approach display white.
 vec3 filmic(vec3 c){
   float peak=max(c.r,max(c.g,c.b));
   if(peak<.64)return c;
   float mapped=1.-.1296/(peak-.28);
   return mix(c*(mapped/peak),vec3(mapped),.72*smoothstep(1.3,6.,peak));
 }
 void main(){
   vec2 u=screen;
   if(drops>.0)u-=refractRain(u)*drops;
   vec2 d=u-vanishing;
   float r=dot(u-.5,u-.5);
   #ifndef LIGHT
   float depthM=metres(u);
   // Subpixel shimmer is concentrated on distant sightlines. A single
   // existing colour sample moves, leaving the vehicle and HUD stable.
   if(mirage>.0&&depthM>35.&&depthM<320.){
     float band=1.-smoothstep(.02,.14,abs(d.y));
     u.x+=sin(u.y*660.+time*4.1+3.*sin(u.x*35.-time))*band*.0012*smoothstep(35.,100.,depthM);
   }
   #endif
   vec3 c=texture2D(photo,u).rgb;
   // When the render target has no MSAA, use the existing grading pass
   // to soften high-contrast stair steps along the local edge. Sampling
   // along its tangent preserves straight trim, plate text and lane lines.
   if(filterEdges){
     float luma=dot(c,vec3(.21,.72,.07));
     vec2 tangent=vec2(-dFdy(luma),dFdx(luma));
     float strength=max(abs(tangent.x),abs(tangent.y));
     if(strength>.027){
       vec2 tap=pixel*tangent*(.72/strength);
       vec3 pair=textureLod(photo,u-tap,0.).rgb+textureLod(photo,u+tap,0.).rgb;
       c=mix(c,pair*.5,.58*smoothstep(.027,.13,strength));
     }
   }
   // Keep the angkot and the road ahead crisp at full speed.
   float side=smoothstep(.135,.49,abs(d.x))+.24*smoothstep(.31,.51,abs(d.y));
   float sweep=highway*smoothstep(.185,.49,abs(d.x));
   #ifdef LIGHT
   if(boost+impact>.04||sweep>.06||side*velocity>.51){
     vec2 offset=d*(side*(.037*boost+.015*velocity)+.015*impact+.027*sweep);
     vec3 passing=texture2D(photo,u-offset).rgb;
     c=mix(c,passing,.33)+max(vec3(0.),passing-.36)*sweep*.25;
   }
   #else
   float road=smoothstep(5.,11.,depthM);
   sweep*=road;
   // Limit the exposure distance at the horizon. At speed, verges
   // close to the lens cross more pixels during the shutter interval.
   float parallax=mix(.24,1.,1.-smoothstep(12.,96.,depthM));
   float lengthPull=side*road*parallax*(.052*velocity+.12*boost)+impact*.027+sweep*(.078-.048*boost);
   if(lengthPull>.001){
      vec2 delta=d*lengthPull*.23;
      // Bias the trail toward bright signs and lamps by reusing the
      // existing blur samples. The hue comes from the passing object.
      vec3 nearLight=texture2D(photo,u-delta).rgb;
      #ifdef MID
      vec3 farLight=texture2D(photo,u-delta*2.7).rgb;
      c=(c*2.+nearLight+farLight)*.25;
      #else
      vec3 farLight=texture2D(photo,u-delta*3.).rgb;
      c=(c*3.+nearLight*2.+texture2D(photo,u-delta*2.).rgb+
         farLight+texture2D(photo,u-delta*4.).rgb)*.125;
      if(boost+impact>.08){
        c.r=mix(c.r,texture2D(photo,u+delta*.44).r,(boost+impact)*.36);
        c.b=mix(c.b,texture2D(photo,u-delta*1.3).b,(boost+impact)*.45);
      }
      #endif
      c+=max(vec3(0.),max(nearLight,farLight)-.34)*sweep*.34;
   }
   if(relief){
     // Screen-space occlusion attenuates bounce, never a lamp's HDR core.
     float lit=smoothstep(.42,1.05,max(c.r,max(c.g,c.b)));
     c*=mix(ambient(u,depthM),1.,lit);
   }
   if(relief&&depthM>48.&&humidity>.0){
     vec2 w=pixel*smoothstep(48.,142.,depthM)*1.64;
     c=mix(c,(texture2D(photo,u+w).rgb+texture2D(photo,u-w).rgb)*.5,.56);
   }
   if(r>.14&&relief){
     vec2 fringe=(u-.5)*pixel*1.7*smoothstep(.14,.42,r);
     c.r=texture2D(photo,u+fringe).r*.25+.75*c.r;
     c.b=texture2D(photo,u-fringe).b*.25+.75*c.b;
   }
   #endif
   float lum=dot(c,vec3(.21,.72,.07));
   // Neutral highlight balance keeps cumulus white even above red shops.
   // Retain a cool toe in the shade without tinting every sunlit surface.
   c=mix(vec3(lum),c,.963+.079*smoothstep(.023,.11,lum)*(1.-smoothstep(.49,.85,lum)));
   c*=mix(vec3(.82,.883,.96),vec3(1.038,1.021,1.),smoothstep(.017,.32,lum));
   c=max(vec3(.0),c-vec3(.00145,.00123,.00093));
   #ifndef LIGHT
   if(relief){
   vec4 details=texture2D(lights,u);
   vec2 offset=(sun-u)*vec2(ratio,1.);
   float dist=dot(offset,offset);
   float direct=texture2D(lights,sun).a;
   float glow=details.a*(.23+.77*direct)/(1.+dist*14.);
   c+=shafts*vec3(1.,.795,.553)*glow*(.135+.51/(1.+dist*103.));
   c+=details.rgb*(.223+.29*sweep);
   if(humidity>.01){
      vec2 line=vec2(pixel.x*23.,.0);
      vec3 flare=texture2D(lights,u-line).rgb+texture2D(lights,u+line).rgb;
      flare+=.43*(texture2D(lights,u-2.*line).rgb+texture2D(lights,u+2.*line).rgb);
      c+=.052*max(vec3(0.),flare-.085)*vec3(.83,.937,1.1);
   }
   }
   #endif
   c+=vec3(.005,.012,.021)*boost*side;
   if(burst>.001&&side>.025){
     // Thin irregular ink strokes run away from the vanishing point.
     vec2 a=d*vec2(ratio,1.);
     float angle=floor(atan(a.y,a.x)*146.);
     float seed=fract(51.976*fract(angle*.1793));
     float ink=step(.924,seed);
     float t=fract(length(a)*.97+seed*4.9-time*(1.87+seed*2.1));
     float slash=ink*smoothstep(.01,.23,t)*(1.-smoothstep(.23,.26,t));
     vec3 color=mix(vec3(.04,.67,1.),vec3(1.,.26,.02),step(.961,seed));
     c+=burst*side*(color*slash*.73+vec3(.065,.017,.049));
   }
   c*=1.-smoothstep(.1,.57,r)*.18;
   // A restrained split tone on the scene only. Protect route paint,
   // red brake lights and bright whites while opening up dark wet roads.
   float luma=dot(c,vec3(.2126,.7152,.0722));
   float toe=1.-smoothstep(.035,.27,luma);
   float shoulder=smoothstep(.115,.52,luma)*(1.-smoothstep(.6,1.55,luma));
   vec3 balanced=c*mix(vec3(1.),vec3(.89,1.032,1.053),toe);
   balanced*=mix(vec3(1.),vec3(1.10,1.025,.927),shoulder);
   balanced=mix(vec3(luma),balanced,.866+.125*smoothstep(.11,.45,max(c.r,max(c.g,c.b))-luma));
   balanced=balanced*(.927+.144*smoothstep(.092,.453,luma))+vec3(.0022,.004,.0053)*toe;
   gl_FragColor=vec4(filmic(mix(c,balanced,printStrength)),1.);
   #include <colorspace_fragment>
   gl_FragColor.rgb+=(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.0058388))))-.5)*(1.+1.45*humidity)/255.;
 }
`
export function lens(renderer,quality={tier:'high'}){
 const light=quality.tier==='low',mid=quality.tier==='balanced'
 const ultra=quality.tier==='ultra'
 const divisor=mid?6:ultra?4:5
 const depth=light?null:new T.DepthTexture(1,1,T.UnsignedIntType)
 const gl=renderer.getContext?.()
 const supported=format=>gl?.getInternalformatParameter?.(gl.RENDERBUFFER,format,gl.SAMPLES)??[]
 const depthSamples=supported(gl?.DEPTH_COMPONENT24)
 const aa=format=>Math.max(0,...supported(format).filter(n=>n<=4&&depthSamples.includes(n)))
 // The colour and depth attachments must resolve from the same sample
 // count. Some mobile GPUs provide multisampling only for 8-bit colour.
 const hdr=renderer.extensions?.has('EXT_color_buffer_float')
 const samples=light||mid||quality.mobile?0:aa(hdr?gl.RGBA16F:gl?.SRGB8_ALPHA8)
 const photo=new T.WebGLRenderTarget(1,1,{samples,depthTexture:depth,type:hdr?T.HalfFloatType:T.UnsignedByteType})
 if(!hdr)photo.texture.colorSpace=T.SRGBColorSpace
 const lights=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
 const scratch=lights.clone()
 const camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const uniforms={
   humidity:{value:0},drops:{value:0},printStrength:{value:0},mirage:{value:0},shafts:{value:1},relief:{value:true},filterEdges:{value:false},highway:{value:0},
   photo:{value:photo.texture},lights:{value:lights.texture},vanishing:{value:new T.Vector2(.5,.6)},
   sun:{value:new T.Vector2(.38,.789)},pixel:{value:new T.Vector2()},
   focalHeight:{value:1},zBuffer:{value:depth},burst:{value:0},time:{value:0},ratio:{value:1},velocity:{value:0},boost:{value:0},impact:{value:0},
   source:{value:lights.texture},axis:{value:new T.Vector2()}
 }
 const fogLights=mistLights(uniforms)
 const defines={RAY_STEPS:mid?7:ultra?22:14,FOG_STEPS:mid||quality.mobile?5:ultra?14:9}
 if(hdr)defines.HDR=1
 if(light)defines.LIGHT=1
 if(mid)defines.MID=1
 const pass=fragmentShader=>new T.ShaderMaterial({vertexShader,fragmentShader,defines,uniforms,depthTest:false,depthWrite:false})
 const bloom=light?null:pass(scatter),blur=light?null:pass(diffusion),grade=pass(film)
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),grade)
 quad.frustumCulled=false
 const size=new T.Vector2()
 function bind(){
     renderer.getDrawingBufferSize(size)
     if(photo.width!==size.x||photo.height!==size.y){
       // Avoid a second multisampled HDR surface at very high resolutions.
       // Re-evaluate only at resize boundaries, never per rendered frame.
       const nextSamples=size.x*size.y>4000000||(quality.auto&&quality.pressure>0)?0:samples
       if(photo.samples!==nextSamples)photo.samples=nextSamples
       photo.setSize(size.x,size.y)
       // Cap the expensive six-source march independently of the sharp
       // scene target. Auto scales this target down first on slow devices.
       const compact=quality.mobile||quality.pressure>0
       const scale=quality.climate?.night?Math.max(compact?3:2,Math.sqrt(size.x*size.y/720000)):divisor
       lights.setSize(Math.ceil(size.x/scale),Math.ceil(size.y/scale))
       scratch.setSize(lights.width,lights.height)
       uniforms.pixel.value.set(1/size.x,1/size.y)
       uniforms.ratio.value=size.x/size.y
     }
     renderer.setRenderTarget(photo)
 }
 function glow(){
     quad.material=bloom
     renderer.setRenderTarget(lights)
     renderer.render(quad,camera)
     quad.material=blur
     uniforms.source.value=lights.texture
     uniforms.axis.value.set(1/lights.width,0)
     renderer.setRenderTarget(scratch)
     renderer.render(quad,camera)
     uniforms.source.value=scratch.texture
     uniforms.axis.value.set(0,1/lights.height)
     renderer.setRenderTarget(lights)
     renderer.render(quad,camera)
 }
 return {
   async prepare(scene,view){
     // Warm the same programs as the linear, offscreen race pass.
     const previous=renderer.getRenderTarget?.()??null
     let ready
     try{
       bind()
       if(renderer.compileAsync)ready=renderer.compileAsync(scene,view)
       else renderer.compile?.(scene,view)
     }finally{renderer.setRenderTarget(previous)}
     await ready
   },
   draw(scene,view){
     bind()
     renderer.render(scene,view)
     // Bypass the three glare passes and depth taps under sustained
     // pressure. A uniform keeps the existing shader variant warm.
     if(!light&&view?.isPerspectiveCamera)uniforms.focalHeight.value=view.projectionMatrix.elements[5]*.5
     uniforms.relief.value=quality.pressure!==2
     uniforms.filterEdges.value=photo.samples===0&&!quality.pressure
     if(!light&&uniforms.relief.value){
       if(uniforms.humidity.value&&view?.isCamera)fogLights(scene,view)
       glow()
     }
     renderer.setRenderTarget(null)
     quad.material=grade
     renderer.render(quad,camera)
   },
   update(dt,r,reduceMotion,sunUv,point){
     const center=uniforms.vanishing.value
     if(point)center.set(.5+T.MathUtils.clamp(point.x,-.35,.35)*.5,.5+T.MathUtils.clamp(point.y,-.2,.5)*.5)
     else center.set(.5,.6)
     const edge=Math.max(Math.abs(sunUv.x-.5),Math.abs(sunUv.y-.5))
     uniforms.sun.value.set(T.MathUtils.clamp(sunUv.x,0,1),T.MathUtils.clamp(sunUv.y,0,1))
     uniforms.time.value=r.t
     uniforms.humidity.value=quality.climate?.night?.42+.58*quality.climate.wet:0
     uniforms.drops.value=!reduceMotion&&quality.climate?.rainClock?quality.climate.wet:0
     uniforms.printStrength.value=quality.weather==='storm'?1:quality.climate?.night?.76:.54
     uniforms.mirage.value=!reduceMotion&&quality.weather==='hot'&&quality.scale>=.8?1:0
     const energy=quality.climate?.night?0:quality.climate?.wet?.04:quality.weather==='hot'?1.25:1
     uniforms.shafts.value=energy*(1-T.MathUtils.smoothstep(edge,.47,.69))
     uniforms.burst.value+=((r.burst>0&&!reduceMotion?1:0)-uniforms.burst.value)*(1-Math.exp(-dt*19))
     uniforms.velocity.value=reduceMotion?0:T.MathUtils.smoothstep(r.racers[0].v,12,55)
     const player=r.racers[0]
     const nightRun=point&&!reduceMotion&&(r.midnight||quality.climate?.midnight)
     uniforms.highway.value=nightRun&&quality.pressure!==2
       ?T.MathUtils.smoothstep(player.v,19,54)*(.72+.28*(player.turbo??0)):0
     uniforms.impact.value=reduceMotion?0:r.shake
     const thrust=r.boost||r.burst>0||r.launch>0
     const shutter=thrust?.23+.77*T.MathUtils.smoothstep(player.v,0,43):0
     uniforms.boost.value=reduceMotion?0:T.MathUtils.damp(uniforms.boost.value,shutter,thrust?15:8,dt)
   },
   close(){photo.dispose();lights.dispose();scratch.dispose();bloom?.dispose();blur?.dispose();grade.dispose();quad.geometry.dispose()}
 }
}
