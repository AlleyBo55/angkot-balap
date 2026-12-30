import {radiance} from './skyLight.js'
import * as T from 'three'

import {thunder} from './stormClock.js'

// A single small tile with independent octaves baked once. Both the
// rotating column and cloud shelf use it, including on mobile.
let smoke
function cloudNoise(){
 if(smoke)return smoke
 const size=256,field=new Float32Array(size*size)
 let seed=1229
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296-.5)
 const fade=x=>x*x*(3-2*x)
 for(let n=4,gain=.89;n<=128;n*=2,gain*=.594){
   const grid=Float32Array.from({length:n*n},random),scale=n/size
   for(let y=0;y<size;y++){
     const j=Math.floor(y*scale),v=fade(y*scale-j),a=j*n,b=(j+1)%n*n
     for(let x=0;x<size;x++){
       const i=Math.floor(x*scale),k=(i+1)%n,u=fade(x*scale-i)
       field[y*size+x]+=gain*((grid[a+i]*(1-u)+grid[a+k]*u)*(1-v)+(grid[b+i]*(1-u)+grid[b+k]*u)*v)
     }
   }
 }
 const bytes=Uint8Array.from(field,v=>Math.max(0,Math.min(255,128+v*182)))
 smoke=new T.DataTexture(bytes,size,size,T.RedFormat)
 smoke.wrapS=smoke.wrapT=T.RepeatWrapping
 smoke.generateMipmaps=true
 smoke.minFilter=T.LinearMipmapLinearFilter
 smoke.magFilter=T.LinearFilter
 smoke.needsUpdate=true
 return smoke
}

// Project a photographed upper hemisphere over the city with low scud
// shearing over a higher cloud deck. Discard the source panorama's land.
export function stormSky(sky,fog,uniforms){
 sky.frustumCulled=false
 sky.material.customProgramCacheKey=()=>'bekasi-squall'
 sky.material.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,uniforms,{haze:{value:fog.color}})
   shader.vertexShader='varying vec3 look;\n'+shader.vertexShader.replace('#include <project_vertex>',`
     look=position;
     vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
     gl_Position=clip.xyww;
   `)
   shader.fragmentShader=`
     varying vec3 look;
     uniform float seconds,flash;
     uniform sampler2D vapour;
     uniform vec3 haze;
   `+shader.fragmentShader.replace('#include <map_fragment>',`
     vec3 ray=normalize(look);
     float h=max(.0,ray.y);
     vec2 uv=vec2(atan(ray.z,ray.x)*.159155+.468,.118+asin(min(.999,h))*.56);
     vec2 dx=dFdx(uv),dy=dFdy(uv);
     dx.x-=round(dx.x);dy.x-=round(dy.x);
     vec3 energy=${radiance};
     vec3 photo=energy/(.72+energy);
     vec2 st=ray.xz/(.24+h);
     vec2 wind=vec2(.009,-.003)*seconds;
     float layer=texture2D(vapour,st*.65+wind).r;
     float scud=texture2D(vapour,st*1.85+wind*2.47+layer*.26).r;
     float storm=smoothstep(.26,.94,.28*layer+.39*scud+.66*photo.g);
     float horizon=1.-smoothstep(.0,.315,h+(layer-.53)*.16+(scud-.5)*.094);
     vec3 ceiling=mix(vec3(.009,.018,.029),vec3(.206,.258,.284),storm);
     float opening=smoothstep(.18,.81,photo.r*.71+layer*.46+scud*.24);
     vec3 sky=mix(ceiling,vec3(.82,.446,.226),horizon*opening*.96);
     sky+=min(energy,vec3(14.))*vec3(.14,.102,.075)*opening*opening;
     sky+=flash*vec3(.46,.64,.86)*smoothstep(.15,.74,scud*.62+layer*.51);
     diffuseColor.rgb=mix(haze,sky,smoothstep(.0,.087,h));
   `)
 }
}

// Build only the visible wall of a variable-radius funnel. The outer
// wisps thin out at grazing angles and the upper rings merge into cloud.
function funnels(low,uniforms){
 const nx=low?28:48,ny=low?22:36,pts=[],tri=[]
 for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
   const k=j*(nx+1)+i
   pts.push(i/nx,j/ny,0)
   if(i&&j)tri.push(k-nx-2,k-1,k,k-nx-2,k,k-nx-1)
 }
 const g=new T.InstancedBufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pts,3))
 g.setAttribute('cell',new T.InstancedBufferAttribute(new Float32Array(16),4).setUsage(T.DynamicDrawUsage))
 g.setIndex(tri);g.instanceCount=0
 const m=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
   vertexShader:`
     attribute vec4 cell;
     uniform float seconds;
     varying vec2 polar;
     varying float face,opacity,keyLight,haze;
     void main(){
       float phase=cell.z;
       float a=position.x*6.2831853,h=position.y;
       float w=seconds*.53+phase;
       vec2 outDir=vec2(cos(a),sin(a));
       float spiral=a*3.+w*1.9-h*23.;
       float ring=1.+.053*sin(spiral)+.035*sin(spiral*2.+a)+.025*cos(spiral*4.+w);
       float r=cell.w*(.91+.39*sin(h*5.+phase)+.61*h+4.91*h*h*h+1.65*exp(-h*17.));
       vec2 bend=vec2(8.*sin(h*5.7+w*.31)+19.*h,6.*cos(h*6.1-w*.22));
       vec2 core=cell.xy+bend+vec2(6.*sin(w*.32),5.*cos(w*.41));
       vec2 p=core+outDir*r*ring;
       vec3 point=vec3(p.x,h*117.-5.,p.y);
       float dist=length(cameraPosition.xz-core);
       face=dot(outDir,normalize(cameraPosition.xz-p));
       keyLight=.5+.5*dot(outDir,vec2(-.83,.557));
       haze=.17*smoothstep(80.,312.,dist);
       opacity=(1.-smoothstep(263.,387.,dist))*smoothstep(12.,43.,dist);
       polar=vec2(position.x+phase,h);
       gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
     }`,
   fragmentShader:`
     uniform sampler2D vapour;
     uniform float seconds,flash;
     varying vec2 polar;
     varying float face,opacity,keyLight,haze;
     void main(){
       float y=polar.y;
       vec2 uv=vec2(polar.x+seconds*.093-y*.64,y*1.97-seconds*.043);
       float billow=texture2D(vapour,uv).r;
       // Independent turbulent eddies break up the rotation. A whole
       // number of wraps keeps the moving seam closed at azimuth zero.
       vec2 wrap=vec2(uv.x,uv.y*.81-polar.x+seconds*.067);
       float eddy=texture2D(vapour,uv*vec2(5.,2.7)+seconds*.018).r;
       wrap+=vec2(.084,.054)*(eddy-.5);
       float swirl=texture2D(vapour,wrap*vec2(2.,3.)+.19*billow).r;
       float wisps=texture2D(vapour,wrap*vec2(4.,9.)+.08*swirl).r;
       float shred=texture2D(vapour,wrap*vec2(12.,19.)+wisps*.12).r;
       float ridge=.27*billow+.32*swirl+.15*wisps+.16*eddy+.1*shred;
       float density=smoothstep(.06,.83,face+(ridge-.54)*1.52);
       float sun=smoothstep(.02,.86,keyLight*ridge*1.26);
       float skirt=1.-smoothstep(.035,.21,y+.07*(swirl-.5));
       vec3 c=mix(vec3(.007,.018,.03),vec3(.28,.337,.36),ridge*ridge*(.48+sun*1.7));
       c+=vec3(.12,.054,.021)*sun*sun*.67;
       c=mix(c,vec3(.235,.138,.073)*(.6+swirl),skirt*.77);
       c=mix(c,vec3(.37,.304,.25),haze);
       c+=flash*vec3(.23,.425,.52)*swirl;
       float mist=1.-smoothstep(.61,1.,y+(ridge-.5)*.22);
       gl_FragColor=vec4(c,opacity*mist*density*.965);
     }`})
 const mesh=new T.Mesh(g,m)
 mesh.name='Puting beliung'
 mesh.frustumCulled=false;mesh.renderOrder=-2
 return mesh
}

// Wind-blown leaves and scraps have independent drag, curl and tumble.
// Positions wrap in a world-aligned volume. Fade out before recycling.
function debris(uniforms){
 const g=new T.InstancedBufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute([-.61,0,0,0,.18,-.29,.62,0,0,0,.04,.34,0,-.13,0],3))
 g.setIndex([0,1,4,1,2,4,2,3,4,3,0,4])
 const seeds=Float32Array.from({length:3*160},(_,i)=>T.MathUtils.euclideanModulo(Math.sin(i*83.9)*983.223,1))
 g.setAttribute('seed',new T.InstancedBufferAttribute(seeds,3))
 const m=new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader:`
   attribute vec3 seed;
   varying vec3 tint;
   uniform float seconds,deckHeight;
   void main(){
     float t=seconds+seed.y*23.;
     vec2 span=vec2(54.,54.);
     vec2 wind=vec2(9.9+seed.x*5.,-2.6+seed.z*5.);
     vec2 path=seed.xy*span+wind*seconds+vec2(sin(t*2.4),cos(t*2.1))*1.13;
     vec2 nearEye=mod(path-cameraPosition.xz+.5*span,span)-.5*span;
     float dist=length(nearEye);
     float tumble=t*(5.+seed.y*7.);
     float lift=.16+.5+.5*sin(t*1.94);
     vec3 point=vec3(cameraPosition.x+nearEye.x,deckHeight+lift*(.44+7.*seed.z*seed.z),cameraPosition.z+nearEye.y);
     float s=(.08+.24*seed.z)*smoothstep(2.,7.,dist)*(1.-smoothstep(17.,26.,dist));
     vec3 edge=position;
     edge.xy=mat2(cos(tumble),-sin(tumble),sin(tumble),cos(tumble))*edge.xy;
     point+=(edge+vec3(.0,.0,.69*edge.x))*s;
     tint=mix(vec3(.043,.028,.012),vec3(.26,.164,.037),seed.x)*(.55+.32*sin(tumble));
     if(seed.x>.92)tint=vec3(.48,.45,.38);
     gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
   }`,fragmentShader:'varying vec3 tint; void main(){gl_FragColor=vec4(tint,1.);}'})
 const mesh=new T.Mesh(g,m)
 mesh.name='Daun'
 mesh.frustumCulled=false;mesh.layers.set(1)
 return mesh
}

export function stormFront(scene,sky,air,quality,sun,fill,reduce){
 const uniforms={vapour:{value:cloudNoise()},seconds:{value:0},flash:{value:0},deckHeight:air.deckHeight}
 stormSky(sky,scene.fog,uniforms)
 const low=quality.tier==='low'
 const funnel=funnels(low,uniforms)
 scene.add(funnel)
 const leaves=reduce?null:debris(uniforms)
 if(leaves)scene.add(leaves)
 const power=sun.intensity,ambient=fill?.intensity
 const anchor={},cells=funnel.geometry.attributes.cell
 let prev=-1
 return (time,track,d)=>{
   if(!track)return
   // Fixed road stations keep the storm in the same place during a
   // reverse look, an overtake or a return to an earlier preview frame.
   const next=Math.floor((d-180)/300)
   if(prev!==next||!funnel.geometry.instanceCount){
     let count=0
     for(let i=Math.max(0,next-1);i<=next+2;i++){
       const m=180+i*300
       if(m>track.length+180)break
       const phase=(i*47.32+track.length*.02)%6.283
       const side=i%2?1:-1
       const p=track.at(m,side*(43+13*Math.sin(phase)),anchor)
       cells.setXYZW(count++,p.x,p.z,phase,16.8+3.9*Math.cos(phase))
     }
     cells.needsUpdate=true
     funnel.geometry.instanceCount=count
     prev=next
   }
   const t=reduce?0:Math.max(0,time)
   const flash=thunder(t)
   uniforms.seconds.value=t
   uniforms.flash.value=flash
   sun.intensity=power+flash*.62
   if(fill)fill.intensity=ambient+flash*.73
   if(leaves)leaves.geometry.instanceCount=low?38:quality.pressure||quality.mobile?72:160
 }
}
