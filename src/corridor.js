import * as T from 'three'
import {geometry,model} from './models.js'
import kit from './corridor-meshes.json'
import details from './street-details.json'
import bankside from './commute-meshes.json'
import {banks,southBank} from './banks.js'
import {sunPosition} from './weather.js'

// The directional street probes are already rendered for the angkot.
// Retain the pose at exposure, since a newer pose would slide the far bank.
const reflections=new WeakMap()
export function canalProbe(road,camera,target,front){
 const captured=reflections.get(road)
 if(!captured)return
 const view=front?captured.forward:captured.reverse
 view.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
 view.position.copy(camera.position)
 view.image=target.texture
 captured.camera=camera
}

// Wet asphalt and canal water borrow the same two views. Return per-mesh
// bindings so each material can independently disable its samples while
// either probe is being drawn, or during an aerial survey.
export function streetReflection(road,mesh){
 if(!reflections.has(road)){
   const view=()=>({matrix:new T.Matrix4(),position:new T.Vector3(),image:null})
   reflections.set(road,{forward:view(),reverse:view(),camera:null})
 }
 const probes=reflections.get(road)
 const {forward,reverse}=probes
 const flow={value:0},ahead={value:null},behind={value:null},live={value:0}
 mesh.onBeforeRender=(_,scene,camera)=>{
   flow.value=performance.now()*.001
   const active=camera!==probes.camera&&forward.image&&reverse.image&&camera.position.distanceToSquared(forward.position)<256
   ahead.value=active?forward.image:null
   behind.value=active?reverse.image:null
   live.value=active?1:0
 }
 return {flow,ahead,behind,live,frontMatrix:{value:forward.matrix},rearMatrix:{value:reverse.matrix}}
}

function canalWater(road,river,bridges,piers,air){
 const reflected=streetReflection(road,river)
 const uv=river.geometry.attributes.uv
 const cross=[],supports=[]
 // A district contains up to four pairs of actual Blender supports.
 const pierCenters=Array.from({length:8},(_,i)=>new T.Vector2(piers[i]?.x??0,piers[i]?.z??0))
 // Each strip follows the two surveyed toll decks, carriageways and the
 // crossing closest to it. Store offsets in metres from the near bank.
 for(let i=0;i<uv.count;i++){
   const d=Math.round(uv.getY(i)*12)
   const side=road.key==='bekasi-kota'?-1:1
   const b=side<0?southBank(d)??southBank(d-4):banks(road,d)??banks(road,d-4)
   const {a}=road.at(d)
   const bridge=bridges.reduce((best,v)=>Math.min(best,Math.abs(v-d)),1000)
   cross.push(-side*Math.sin(a),side*Math.cos(a),b.lane-b.near,bridge)
   const overpass=road.key!=='cikunir-crossing'||d<520
   supports.push(overpass?b.deck1-b.near:-200,overpass?b.deck2-b.near:-200,b.far-b.near)
 }
 river.geometry.setAttribute('channel',new T.Float32BufferAttribute(cross,4))
 river.geometry.setAttribute('viaduct',new T.Float32BufferAttribute(supports,3))
 river.name='Kalimalang'
 river.material.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,reflected,{
     skySun:{value:sunPosition},downpour:{value:air?.wet??0},
     illumination:{value:air?.night?new T.Vector3(.042,.075,.148):new T.Vector3(1,.99,.96)},
     pierCenters:{value:pierCenters},pierCount:{value:Math.min(8,piers.length)}})
   const inputs='varying vec3 streamPos; varying vec4 bankLine; varying vec3 spans;\n'
   shader.vertexShader=inputs+'attribute vec4 channel; attribute vec3 viaduct;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     streamPos=position;
     spans=viaduct;
     bankLine=channel;
   `)
   shader.fragmentShader=inputs+waterUniforms+shader.fragmentShader.replace('#include <map_fragment>',waterSurface)
 }
}

const waterUniforms=`
 uniform float flow,live;
 uniform float downpour;
 uniform vec3 illumination,skySun;
 uniform sampler2D ahead,behind;
 uniform mat4 frontMatrix,rearMatrix;
 uniform vec2 pierCenters[8];
 uniform int pierCount;
 float deckAt(float x){
   return 1.-smoothstep(5.96,6.54,min(abs(x-spans.x),abs(x-spans.y)));
 }
`
const waterSurface=`
 vec2 metre=vec2(vMapUv.x*(spans.z+.84)-.42,vMapUv.y*12.);
 vec2 across=normalize(bankLine.xy);
 vec2 along=vec2(across.y,-across.x);
 vec3 view=normalize(cameraPosition-streamPos);
 vec2 slow=texture2D(map,metre*vec2(.013,.006)+vec2(.003,.004)*flow).rg-.5;
 vec2 wave=texture2D(map,metre*vec2(.049,.017)+vec2(-.008,.005)*flow+.011*slow).gb-.5;
 vec2 chop=texture2D(map,metre*vec2(.14,.052)+vec2(.016,.009)*flow).br-.5;
 float variation=smoothstep(-.32,.29,slow.y+wave.y*.47);
 vec2 slope=.028*slow+(.051+.034*variation)*wave+(.022+.041*downpour)*chop;
 // Narrow wind ripples refract the pier reflections. Fall back to the
 // larger undulations when a wave becomes smaller than a screen pixel.
 float scale=1.-smoothstep(.06,.42,fwidth(metre.x));
 slope.x+=.015*scale*sin(metre.x*18.+slow.y*5.+metre.y*.48-flow*2.1);
 vec2 plane=across*slope.x+along*slope.y;
 vec3 n=normalize(vec3(plane.x,1.,plane.y));
 vec3 dir=reflect(-view,n);
 float nv=clamp(dot(n,view),0.,1.);
 float fresnel=.022+.94*pow(1.-nv,5.);
 float bankDistance=min(metre.x,spans.z-metre.x);
 float bankSun=smoothstep(.0,1.38,bankDistance);
 float distanceToFar=max(.5,bankLine.z-5.-metre.x);
 float dt=dot(dir.xz,across);
 float path=min(125.,distanceToFar/max(.07,dt));
 float heightAtBank=dir.y*path;
 // The view below the reflected skyline meets the trees and retaining
 // walls. Outside the probe field this also covers the aerial survey.
 float treeLine=5.8+9.*slow.x+3.*wave.y;
 float sky=smoothstep(treeLine-2.,treeLine+2.,heightAtBank);
 vec3 lightLevel=illumination*(1.-vec3(.56,.49,.42)*downpour);
 vec3 reflected=mix(vec3(.054,.081,.047),vec3(.52,.658,.79),sky)*lightLevel;
 if(live>.5){
   vec4 target=vec4(streamPos+dir*path,1.);
   vec4 clip=frontMatrix*target;
   bool front=clip.w>0.;
   if(!front)clip=rearMatrix*target;
   vec2 uv=.5+.5*clip.xy/max(.1,clip.w);
   float visible=1.-smoothstep(.405,.49,max(abs(uv.x-.5),abs(uv.y-.5)));
   vec3 image=front?textureLod(ahead,uv,1.35).rgb:textureLod(behind,uv,1.35).rgb;
   reflected=mix(reflected,image,.91*visible*smoothstep(1.,5.,clip.w));
 }
 // Intersect light and reflection rays with the actual viaduct soffits.
 float reach=9.24/max(.048,dir.y);
 float overhang=deckAt(metre.x+dt*reach)*smoothstep(0.,6.,path-reach);
 reflected=mix(reflected,lightLevel*vec3(.068,.074,.081)*(1.+slow.y*.4),overhang*.92);
 vec3 sun=normalize(skySun);
 float roof=deckAt(metre.x+dot(sun.xz,across)*10.7/sun.y);
 float crossing=1.-smoothstep(3.8,5.45,bankLine.w);
 float shade=max(roof,crossing);
 float wake=0.;
 for(int i=0;i<8;i++){
   if(i>=pierCount)break;
   vec2 offset=pierCenters[i]-streamPos.xz;
   vec2 local=vec2(dot(offset,across),dot(offset,along));
   wake=max(wake,1.-smoothstep(1.12,2.91,length(local*vec2(.94,.72))+.19*wave.x));
   float t=clamp(dot(offset,dir.xz)/max(.01,dot(dir.xz,dir.xz)),0.,min(42.,reach));
   float pillar=1.-smoothstep(1.02,1.46,length(offset-t*dir.xz));
   reflected=mix(reflected,lightLevel*vec3(.151,.138,.122)*(1.+.39*slow.y),pillar);
 }
 vec3 body=mix(vec3(.138,.117,.052),vec3(.074,.105,.074),bankSun)*lightLevel;
 body*=1.+.16*slow.x+.083*wave.y;
 vec3 water=mix(body,reflected,clamp(.19+.67*fresnel,.16,.85));
 water*=mix(.63,1.,bankSun)*(1.-.37*shade)*(1.-.53*wake);
 float glint=pow(max(0.,dot(sun,dir)),480.);
 water+=vec3(1.,.87,.61)*glint*(1.-shade)*1.85*lightLevel.r*(1.-downpour);
 // Sodium lamps on the far walkway leave broken streaks in the channel.
 float lamps=abs(mod(metre.y+12.+wave.y*2.,32.)-16.);
 float spec=(1.-smoothstep(.21,1.42,lamps))*(.38+.62*variation);
 water+=vec3(.36,.166,.061)*spec*(1.-illumination.r)*fresnel;
 diffuseColor.rgb=water;
`

// The road follows both endpoints of the Blender tile so adjacent turns meet.
export function pave(batch,d,p,q,tint,shade){
 const mesh=geometry('Jalan',kit)
 const xyz=mesh.attributes.position.array,color=mesh.attributes.color.array
 const offset=batch.pos.length/3
 const sc=Math.sin(p.a),cc=Math.cos(p.a),sn=Math.sin(q.a),cn=Math.cos(q.a)
 for(let k=0;k<xyz.length;k+=3){
   const x=xyz[k],y=xyz[k+1],next=xyz[k+2]<-2
   const s=next?q:p,v=next?d+4:d
   batch.pos.push(s.x-x*(next?sn:sc),y,s.z+x*(next?cn:cc))
   batch.uv.push(x/4.92+.5,v/5.6)
   const light=shade(x,next)
   for(let n=0;n<3;n++)batch.tint.push(color[k+n]*light*tint[n])
 }
 for(const i of mesh.index.array)batch.idx.push(offset+i)
}
export function corridor(road,group,concrete,air){
 const parts=new Map()
 function add(name,loc,opts={}){
   if(!parts.has(name))parts.set(name,[])
   parts.get(name).push({...loc,y:0,...opts})
 }
 function span(name,d,x,x2=x,flip=false,{width=1,height=1,y=0}={}){
   const p=road.at(d,x),q=road.at(d+4,x2)
   const dx=q.x-p.x,dz=q.z-p.z
   add(name,flip?q:p,{a:Math.atan2(dz,dx),turn:flip?Math.PI:0,y,scale:[width,height,(Math.hypot(dx,dz)+.024)/4]})
 }
 function attach(){
   for(const [name,instances] of parts){
     const mesh=model(name,instances,bankside[name]?bankside:details[name]?details:kit)
     if(name==='MerahPutih'||name==='Sinyal')mesh.material.side=T.DoubleSide
     if(name==='Tollway'||name==='Pier'){
       mesh.material.side=T.DoubleSide
       mesh.material.specular.setHex(0x121110)
       // Align formwork with the precast pieces. The deck uses 4 m
       // segments. Run the horizontal texture exactly once along each.
       mesh.material.onBeforeCompile=shader=>{
         shader.uniforms.weathering={value:concrete}
         shader.vertexShader='varying vec4 casting;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
           #include <begin_vertex>
           vec3 face=abs(normal);
           vec2 panel=face.x>face.z?position.zy:position.xy;
           if(face.y>.71)panel=position.zx;
           // Ambient occlusion in deep girder recesses above the flanges.
           float trough=smoothstep(9.74,10.61,position.y)*(1.-step(10.7,position.y));
           casting=vec4(panel,position.y,trough);
         `)
         shader.fragmentShader='uniform sampler2D weathering; varying vec4 casting;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
           #include <color_fragment>
           vec2 sheet=casting.xy*vec2(.25,.167);
           vec3 stains=texture2D(weathering,sheet).rgb;
           vec2 cell=fract(sheet*vec2(4.,3.));
           vec2 pixel=max(fwidth(sheet)*vec2(4.,3.),.003);
           vec2 bevel=min(cell,1.-cell);
           vec2 joint=(1.-smoothstep(vec2(.003),vec2(.01)+pixel*.6,bevel))*min(vec2(1.),.026/pixel);
           // Form ties sit inside the seams. Filter both by distance so
           // neither the holes nor the narrow joints sparkle at speed.
           float footprint=max(pixel.x,pixel.y);
           float tie=length((bevel-vec2(.13,.09))*vec2(1.,2.));
           float hole=(1.-smoothstep(.017,.033+footprint,tie))*min(1.,.029/footprint);
           float cap=1.-.38*smoothstep(7.98,9.35,casting.z)*(1.-smoothstep(9.35,9.64,casting.z));
           float patina=.93-.27*max(joint.x,joint.y)-.59*hole;
           diffuseColor.rgb*=min(vec3(1.19),vec3(.29)+1.62*stains)*patina*cap*(1.-.54*casting.w);
         `)
       }
     }
     if(name==='Kelapa'||name==='Mahoni'){
       mesh.material.side=T.DoubleSide;mesh.material.specular.setHex(0x12140c)
     }
     const inset=name==='KisiSaluran'||name==='PakuJalan'
     if(inset||['PagarAir','TepiSeberang','Kabel','Guard','KanstinPutih','KanstinHitam'].includes(name))mesh.castShadow=false
     if(name==='PakuJalan')mesh.material.specular.setHex(0x878579)
     group.add(mesh)
   }
 }
 function water(river,key,bridges){
   canalWater(road,river,bridges,parts.get('Pier')??[],air)
   group.add(river)
 }
 return {add,span,attach,water}
}
