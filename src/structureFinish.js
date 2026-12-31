import * as T from 'three'
import {raceTexture} from './raceAssets.js'

// Slot, repeat in metres, strength, RGB calibration, then normal gain,
// rain retention, weathering strength and office-window mask. Uniforms
// keep all finishes on the same shader even on the low-detail batches.
const surfaces={
 concrete:[0,1.55,.90, 7.05,7.18,7.26, 1.65,.71,1,0],
 painted: [0,1.55,.60, 7.05,7.18,7.26, 1.14,.82,.68,0],
 glass:   [0,1.55,.44, 7.05,7.18,7.26, 1.25,.94,.82,1],
 shop:    [0,1.55,.22, 7.05,7.18,7.26, .74,.64,.32,0],
 tile:    [1,2.26,.58, 19.2,44.5,95.0, 1.92,.91,.86,0],
 shutter: [2,2.00,.83, 4.53,4.18,3.96, 1.14,.87,.67,0],
 iron:    [3,1.00,.74, 2.83,3.08,4.25, 1.70,.74,.85,0],
 brick:   [4,2.01,.78, 3.04,3.75,4.55, 1.84,.58,1,0],
 clay:    [5,2.50,.85, 3.42,10.1,23.3, .92,.64,.86,0]
}
let albedo,relief
const ready={value:0}
// Start streaming during district creation, before the loading screen waits
// on the race manager. Keep the original materials if either request fails.
export function surfaceMaps(){
 if(albedo)return
 const uploaded=()=>{if(albedo?.image&&relief?.image)ready.value=1}
 albedo=raceTexture('/art/structure-colour.webp',uploaded)
 albedo.colorSpace=T.SRGBColorSpace
 relief=raceTexture('/art/structure-surface.webp',uploaded)
}
export function structureFinish(shader,kind,wet){
 const [slot,size,amount,r,g,b,bump,retention,age,office]=surfaces[kind]
 shader.uniforms.wallColour={value:albedo}
 shader.uniforms.wallRelief={value:relief}
 shader.uniforms.wallReady=ready
 shader.uniforms.wallCell={value:new T.Vector4(slot%3,1-Math.floor(slot/3),1/size,amount)}
 shader.uniforms.wallGain={value:new T.Vector4(r,g,b,wet||0)}
 shader.uniforms.wallResponse={value:new T.Vector4(bump,retention,age,office)}
 const shared=`
   uniform vec4 wallCell;
   varying vec4 wallUV;
   varying vec3 wallTangent;
 `
 shader.vertexShader=shared+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vec3 measured=position;
   vec3 wallNormal=normal;
   float patina=.5;
   #ifdef USE_INSTANCING
     // Scaled casts retain the same physical grain as their neighbours.
     vec3 span=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
     measured*=span;
     wallNormal/=max(span,vec3(.001));
     // A stable placement key avoids a repeating sawtooth on evenly
     // spaced posts and gives stacked floors different surface wear.
     vec3 key=fract(instanceMatrix[3].xyz*vec3(.1031,.1030,.0973));
     key+=dot(key,key.yzx+33.33);
     patina=fract((key.x+key.y)*key.z);
   #endif
   wallNormal/=max(.001,length(wallNormal));
   vec3 up=abs(wallNormal.y)>.91?vec3(0.,0.,-1.):vec3(0.,1.,0.);
   vec3 u=cross(up,wallNormal);
   u/=max(.001,length(u));
   vec2 phase=vec2(patina,.63*patina*step(.63,wallCell.z));
   wallUV=vec4(vec2(dot(measured,u),dot(measured,cross(wallNormal,u)))*wallCell.z+phase,patina,abs(wallNormal.y));
   #ifdef USE_INSTANCING
     u=mat3(instanceMatrix)*(u/max(span,vec3(.001)));
   #endif
   wallTangent=normalMatrix*u;
 `)
 shader.fragmentShader=shared+`
   uniform sampler2D wallColour,wallRelief;
   uniform vec4 wallGain,wallResponse;
   uniform float wallReady;
   // Local contact, retained water and pore grain from the district's
   // existing weather sample. Filters use the unwrapped metre-scale UV.
   vec4 wallWear=vec4(0.);
   float wallPane=0.;
   float wallSkin=1.;
 `+shader.fragmentShader
   .replace('#include <normal_fragment_maps>',`
     #include <normal_fragment_maps>
     // Differentiate before wrapping the 224 px tile. The 16 px periodic
     // gutter supports linear filtering and mip transitions at both edges.
     vec2 gx=dFdx(wallUV.xy),gy=dFdy(wallUV.xy);
     float area=max(dot(gx,gx),dot(gy,gy));
     float detail=wallReady*(1.-smoothstep(.0014,.013,area));
     float coverage=detail*wallCell.w*wallSkin;
     vec2 unit=vec2(1./3.,.5);
     // Disturb only cast concrete and corroded steel. Brick courses,
     // roof joints, tiles and shutter rails must remain straight.
     vec2 grain=wallWear.zw;
     vec2 offset=vec2(grain.y,.45*(wallWear.y-.5))*(.028*step(wallCell.x,.5));
     vec2 cellUV=(wallCell.xy+.0625+fract(wallUV.xy+offset)*.875)*unit;
     vec3 samplePaint=textureGrad(wallColour,cellUV,gx*.875*unit,gy*.875*unit).rgb;
     vec4 profile=textureGrad(wallRelief,cellUV,gx*.875*unit,gy*.875*unit);
     float cavity=1.-profile.a;
     float film=wallGain.w*wallResponse.y*clamp(.47+.53*wallWear.y+.34*cavity,0.,1.);
     float dry=profile.b+dot(grain,vec2(.19,.24))+.12*cavity;
     float varnish=mix(clamp(dry-.48*film,.16,1.),.14,wallPane);
     vec3 tint=mix(vec3(.93,.94,.96),vec3(1.07,1.035,.98),wallUV.z);
     vec3 mineral=clamp((samplePaint*wallGain.rgb-.88)*1.32+.84,.095,2.);
     diffuseColor.rgb*=tint*mix(vec3(1.),mineral*(1.-.25*cavity),coverage);
     diffuseColor.rgb*=1.-coverage*(.085*(1.-varnish)+.17*film);
     // Rebuild an orthogonal frame after interpolation. Correct the
     // biased zero of the oxidised metal normal map in the lower left.
     vec3 tangent=wallTangent-normal*dot(normal,wallTangent);
     tangent*=inversesqrt(max(.001,dot(tangent,tangent)));
     vec2 centre=wallCell.x+wallCell.y<.5?vec2(.453,.454):vec2(.5);
     // Combine the scanned tangent slope with the independent fine
     // and broad grains, all filtered by the same projected footprint.
     vec2 slope=2.*(profile.xy-centre)+grain*vec2(.13,.19);
     vec2 wallBevel=slope*(coverage*wallResponse.x*(1.-.28*film));
     #ifdef DOUBLE_SIDED
       wallBevel.x*=faceDirection;
     #endif
     normal=normalize(normal+tangent*wallBevel.x+cross(normal,tangent)*wallBevel.y);
   `)
   .replace('#include <lights_phong_fragment>',`
     #include <lights_phong_fragment>
     material.specularShininess=mix(material.specularShininess,5.+109.*(1.-varnish)*(1.-varnish),coverage);
     material.specularStrength*=1.+coverage*(1.72-2.54*varnish);
   `)
   .replace('#include <aomap_fragment>',`
     #include <aomap_fragment>
     #ifdef LAMBERT
       // Reuse the actual irradiance for a broad grazing reflection on
       // shop windows and wet tiles. No environment fetch or light loop.
       float grazing=1.-clamp(dot(normal,geometryViewDir),0.,1.);
       float fresnel=.026+.65*grazing*grazing*grazing*grazing*grazing;
       float gloss=1.-varnish;
       float sheen=fresnel*gloss*gloss*detail*max(wallPane,film);
       vec3 skyFill=reflectedLight.indirectDiffuse/max(diffuseColor.rgb,vec3(.034));
       reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,skyFill,sheen);
     #endif
     float wallAO=(1.-coverage*cavity)*(1.-.48*wallWear.x);
     reflectedLight.indirectDiffuse*=wallAO;
     reflectedLight.indirectSpecular*=wallAO;
   `)
}

// A single local atlas for the registered street details. Copy the prop
// transform at emission time, since the district builder reuses its buffers.
const panels=new WeakMap()
// Pixel rectangles exclude the atlas's three-pixel gutters. CC BY-SA 4.0
// source frames and adaptations are listed in public/NOTICE.txt.
const cuts={
 park:[8,8,160,116],stone:[184,8,208,103],bni:[406,8,96,145],
 limit:[8,139,105,107],alloy:[125,126,64,64],spoke:[201,126,64,64],
 wheel:[278,119,111,111],branch:[403,168,100,69],
 pane:[125,201,55,46],vent:[192,201,73,46]
}
let streetArt
export function photoPanel(props,corners,name){
 if(!Number.isFinite(props.cos))return
 const [x,y,w,h]=cuts[name]
 const l=(x+.5)/512,r=(x+w-.5)/512,t=1-(y+.5)/256,b=1-(y+h-.5)/256
 let cards=panels.get(props)
 if(!cards){
   cards={pos:[],uv:[],indices:[]}
   panels.set(props,cards)
 }
 const start=cards.pos.length/3
 for(const [x,y,z] of corners)
   cards.pos.push(props.x+x*props.cos+z*props.sin,y,props.z+z*props.cos-x*props.sin)
 cards.uv.push(l,t,r,t,r,b,l,b)
 // Viewed from the road in the order top left, top right, bottom right,
 // bottom left. Only the front receives lettering.
 cards.indices.push(start,start+2,start+1,start,start+3,start+2)
}
export function addPhotoCards(group,props,quality,preload=false){
 const cards=panels.get(props)
 if(!preload&&!cards)return
 // Pekayon starts on the tollway. Register the atlas with the race
 // loader on that first district, before a camera cut to any shopfront.
 if(!streetArt){
   streetArt=raceTexture('/art/bekasi-frontage.webp')
   streetArt.colorSpace=T.SRGBColorSpace
   streetArt.anisotropy=4
 }
 if(!cards)return
 panels.delete(props)
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(cards.pos,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(cards.uv,2))
 geo.setIndex(cards.indices)
 geo.computeVertexNormals()
 const lit=quality?.climate?.night
 const material=new T.MeshLambertMaterial({map:streetArt,alphaTest:.42,
   emissiveMap:lit?streetArt:null,emissive:lit?0x646464:0})
 const mesh=new T.Mesh(geo,material)
 mesh.name='Bekasi frontage'
 mesh.receiveShadow=true
 group.add(mesh)
}
