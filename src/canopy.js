import {meshBytes} from './meshBytes.js'
import * as T from 'three'
import kit from './canopy-meshes.json'
import trunks from './corridor-meshes.json'
import {geometry,model} from './models.js'
import {raceTexture} from './raceAssets.js'

// Each bent spray has its own atlas coordinates. The buffer is shared by all
// districts, including the bank opposite the player.
function atlasGeometry(){
 const geo=geometry('Rimbun',kit.meshes)
 if(!geo.hasAttribute('uv')){
   const bytes=meshBytes(kit.uv.Rimbun)
   const uv=new T.BufferAttribute(new Uint16Array(bytes.buffer),2,true)
   // Both original portions of trees.webp used a crop ending partway
   // through a crown. Map the full twig from stem to tip onto each fan.
   for(let i=0;i<uv.count;i++){
     const x=uv.getX(i),y=uv.getY(i)
     uv.setXY(i,y>.55?(x-.004)/.541:(x-.53)/.468,y>.55?(y-.628)/.37:(y-.142)/.353)
   }
   geo.setAttribute('uv',uv)
 }
 return geo
}
function foliageBatch(name,instances,atlas){
 if(name==='Rimbun')atlasGeometry()
 const m=model(name,instances,kit.meshes)
 const crown=name==='Rimbun'
 m.material.dispose()
 // Baked fan colours already include occlusion underneath each branch.
 // Small folded leaves catch directional light on the sun-facing side.
 m.material=crown
   ?new T.MeshLambertMaterial({vertexColors:true,map:atlas,alphaTest:.46,side:T.DoubleSide})
   :new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 // The existing silhouette casts the main shadow. Avoid another full
 // depth pass over thousands of small, overlapping leaf triangles.
 m.castShadow=false
 m.receiveShadow=true
 return m
}

// Keep the shared scaffold. Project the grain down each face in metres.
// Break up the regular ring of identical triangular buttress roots while
// keeping every copy of a given vertex on the same side of a UV seam.
let relief
const barkReady={value:0}
export function bark(mesh,map,wet=0){
 const geo=mesh.geometry
 if(!geo.hasAttribute('uv')){
   const {position:p,normal:n,color:c}=geo.attributes
   const uv=new T.BufferAttribute(new Float32Array(p.count*2),2)
   for(let i=0;i<p.count;i++){
     const x=p.getX(i),z=p.getZ(i),y=p.getY(i)
     const foot=y<.04&&Math.hypot(x,z)>.5
     if(foot){
       const flare=.79+.19*Math.sin(7*x-4*z)
       p.setXYZ(i,x*flare,y,z*flare)
     }
     const across=Math.abs(n.getX(i))>Math.abs(n.getZ(i))?z:x
     uv.setXY(i,across*.72,y*.63)
     const light=.35+.65*T.MathUtils.smoothstep(y,.03,.97)
     c.setXYZ(i,.58*light,.67*light,.82*light)
   }
   geo.setAttribute('uv',uv)
 }
 mesh.material.map=map
 mesh.material.specular.setHex(0x181610)
 if(!relief){
   relief=raceTexture('/art/bark-surface.webp',()=>{barkReady.value=1})
   relief.wrapS=relief.wrapT=T.RepeatWrapping
 }
 const mat=mesh.material
 mat.normalMap=relief
 mat.normalScale.setScalar(.78)
 mat.customProgramCacheKey=()=>'mahoni-wet-bark'
 mat.onBeforeCompile=shader=>{
   shader.uniforms.barkReady=barkReady
   shader.uniforms.rainWetness={value:wet}
   // Offset both sheets together, in the instance's own grain direction.
   shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
     #include <uv_vertex>
     #ifdef USE_INSTANCING
       vec2 phase=fract(instanceMatrix[3].xz*vec2(.137,.183));
       vMapUv+=phase;
       vNormalMapUv+=phase;
     #endif
   `)
   shader.fragmentShader='uniform float barkReady, rainWetness;\n'+shader.fragmentShader
     .replace('#include <normal_fragment_maps>',`
       vec4 grain=mix(vec4(.5,.5,1.,.92),texture2D(normalMap,vNormalMapUv),barkReady);
       vec2 ridges=(grain.rg*2.-1.)*normalScale;
       normal=normalize(tbn*vec3(ridges,sqrt(max(.15,1.-dot(ridges,ridges)))));
       float soak=rainWetness*(.38+.62*grain.b);
       diffuseColor.rgb*=1.-.31*soak;
     `).replace('#include <lights_phong_fragment>',`
       #include <lights_phong_fragment>
       float gloss=1.-grain.a+.42*soak;
       material.specularShininess=7.+gloss*gloss*182.;
       material.specularStrength*=grain.b*(.48+3.1*soak);
     `).replace('#include <aomap_fragment>',`
       #include <aomap_fragment>
       reflectedLight.indirectDiffuse*=.36+.64*grain.b;
     `)
 }
}

// Root openings and volunteer groundcover occupy the back edge of the
// sidewalk. Reuse the opaque prop batch and the existing plant instances.
function treePit(props,loc,radius,rand){
 props.set(loc.x,loc.z,-loc.a-Math.PI/2)
 const w=Math.min(1.07,.64+.31*radius),l=w*(1.13+.42*rand())
 const lip=.164+rand()*.025
 props.box(0,.015,0,w*2,.245,l*2,'#473d2b')
 for(const s of [-1,1]){
   props.box(w*s,lip*.5-.014,0,.11,lip+.052,l*2+.11,'#797463')
   props.box(0,lip*.5-.014,l*s,w*2-.11,lip+.052,.11,'#918574')
 }
 for(let i=0;i<6;i++){
   const x=(rand()-.5)*w*1.55,z=(i%2?1:-1)*l*(.56+rand()*.35)
   const height=.16+rand()*.34
   for(let k=0;k<7;k++){
     const a=k*2.4+rand(),dx=Math.sin(a),dz=Math.cos(a)
     const reach=height*(.39+.61*rand())
     const y=.13+height*(.42+.58*rand())
     props.quad([x,.13,z],[x+.59*reach*dx-dz*.038,y-.05,z+.59*reach*dz+dx*.038],
       [x+dx*reach,y,z+dz*reach],[x+.59*reach*dx+dz*.038,y-.065,z+.59*reach*dz-dx*.038],
       ['#7c883f','#52622d','#3e562d','#9e9548'][k%4])
   }
 }
}

const hues=['#e7fff8','#fff2cc','#ecffdc','#ffefd7','#fbffef']
export function canopy(group,road,key,atlas,tier,props){
 const low=tier==='low',balanced=tier==='balanced'
 const sets={Rimbun:[],Mahoni:[],Kelapa:[]}
 const detail=Array.from({length:2},()=>({Tunas:[],Pisang:[],Pucuk:[],Lili:[]}))
 let seed=Math.imul(key+27,356131)
 const random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
 function plant(d,x,type,h,rotation){
   const near=Math.abs(x)<17
   // city.js retains crossed photo cutouts and near-road trunks at
   // every tier. Limit only the overlapping sprays and distant branches.
   if(low||balanced&&!near)return
   const local=detail[balanced||d<key*120+60?0:1]
   const factor=h/10
   const tint=hues[Math.floor(random()*hues.length)]
   const loc=road.at(d,x)
   if(Math.abs(x)>=9.45&&Math.abs(x)<11&&type!==2){
     treePit(props,loc,factor,random)
   }
   if(type===2){
     // Short red-tipped hedges and broad banana leaves alternate in front
     // of the lower storeys. Narrow the verge plants at the canal railing.
     const spread=Math.min(h*.56,near?.935:1.42)
     if(random()<.58){
       local.Pisang.push({...loc,y:0,turn:rotation*9,scale:[spread,h*.525,spread],tint})
     }else{
       local.Pucuk.push({...loc,y:0,turn:rotation*9,scale:[spread*1.3,h*.79,spread*1.36],tint})
     }
     if(!balanced&&random()>.41){
       for(let i=0,n=1+Math.floor(random()*2);i<n;i++){
         const s=.67+random()*.58
         local.Lili.push({...road.at(d-.63-i*.35,x-Math.sign(x)*.59),
             y:x>0?.14:-.026,turn:i*2.399,scale:[s,s,s],tint})
       }
     }
     return
   }
   // Match the existing trunk's orientation exactly, including the narrow
   // variety. The opposite bank normally only gets a distant silhouette.
   const radius=type===3?factor*.66:factor
   const instance={...loc,y:0,turn:rotation*4,scale:[radius,factor,radius],tint}
   if(!near)sets[type===1?'Kelapa':'Mahoni'].push(instance)
   if(type===1)return
   if(atlas)sets.Rimbun.push(instance)
   if(!balanced)local.Tunas.push(instance)
 }
 function attach(batches){
   for(const [name,instances] of Object.entries(batches)){
     if(!instances.length)continue
     if(name==='Mahoni'||name==='Kelapa'){
       const scaffold=model(name,instances,trunks)
       scaffold.castShadow=false;scaffold.material.side=T.DoubleSide
       group.add(scaffold)
     }else{
       group.add(foliageBatch(name,instances,atlas))
     }
   }
 }
 function finish(){
   attach(sets)
   for(const section of detail)attach(section)
 }
 return {plant,finish}
}
