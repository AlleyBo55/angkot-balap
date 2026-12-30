import * as T from 'three'
import cages from './coachwork.json' with {type:'json'}
import {meshBytes} from '../meshBytes.js'
import {raceTexture} from '../raceAssets.js'

// The measured factory shells, their authored normals and UVs stay intact.
// Blender fits the thin rolled reveals to each original arch separately.
const families=new Map()
const rubber=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.37,metalness:.08})
function family(key){
 if(families.has(key))return families.get(key)
 const spec=cages[key]
 const trim=new T.BufferGeometry(),raw=meshBytes(spec.v),vb=new DataView(raw.buffer)
 const tint=[0x17191b,0x282c2d,0x444c52,0x899395].map(v=>new T.Color(v))
 const pos=[],colors=[]
 for(let i=0;i<raw.length;i+=7){
   for(let j=0;j<6;j+=2)pos.push(vb.getInt16(i+j,true)/5000)
   colors.push(...tint[raw[i+6]].toArray())
 }
 trim.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 trim.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 trim.setIndex(new T.BufferAttribute(new Uint16Array(meshBytes(spec.i).buffer),1))
 trim.computeVertexNormals()
 trim.userData.shared=true
 families.set(key,trim)
 return trim
}

let patina,relief
function weatherSkin(mat,passenger,scale,seed){
 if(!patina){
   patina=raceTexture('/art/yani-oxidation.webp')
   relief=raceTexture('/art/yani-abraded.webp')
   patina.colorSpace=T.SRGBColorSpace
   for(const map of [patina,relief]){map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4}
 }
 const original=mat.onBeforeCompile,program=mat.customProgramCacheKey()
 mat.customProgramCacheKey=()=>program+'-street-formed-'+passenger
 mat.onBeforeCompile=function(shader,...args){
   original.call(this,shader,...args)
   Object.assign(shader.uniforms,{
     chipped:{value:patina},chippedNormal:{value:relief},bodyScale:{value:scale},
     sampleShift:{value:new T.Vector2(seed*.3731%1,seed*.613%1)}
   })
   shader.fragmentShader='uniform sampler2D chipped,chippedNormal; uniform vec3 bodyScale; uniform vec2 sampleShift;\n'+shader.fragmentShader
   const vars=passenger?
    'vec3 part=vPanel*bodyScale;float rawPaint=(pane.x<.1&&!routeCard&&!doorCard)?1.:0.;float windowFilm=routeCard?0.:pane.x;':
    'vec3 part=p*bodyScale;float rawPaint=paintwork||cargoWrap?1.:0.;float windowFilm=windscreen?1.:0.;'
   const wear=vars+`
    // One tile spans two metres. Select the dominating tangent plane from
    // local surface gradients. Keep the scan out of emissive optics.
    vec3 face=abs(cross(dFdx(part),dFdy(part)));
    vec2 sheet=face.y>max(face.x,face.z)?part.xz:vec2(face.x>face.z?part.z:part.x,part.y);
    vec2 stamp=sheet*.5+sampleShift;
    vec4 abrasion=texture2D(chippedNormal,stamp);
    vec3 deposit=texture2D(chipped,stamp).rgb;
    float oxideFilm=clamp((.86-abrasion.b)*1.8+.35*(1.-abrasion.a),0.,1.);
    float dirtBand=1.-smoothstep(.23,.89,part.y+.12*oxideFilm);
    float streak=smoothstep(.06,.27,deposit.r)*2.2;
    float stain=rawPaint*clamp(.036+.19*oxideFilm+.41*dirtBand+.23*streak,0.,.83);
    diffuseColor.rgb*=1.-stain*.23;
    diffuseColor.rgb=mix(diffuseColor.rgb,deposit*vec3(1.45,1.17,.96),stain*(.095+.70*dirtBand));
    roughnessFactor=clamp(roughnessFactor+stain*.49+.058*windowFilm*oxideFilm,.073,.946);
    // Factory glass reflects the sky on the upper third. Keep route type readable.
    float band=smoothstep(.98,1.86,part.y);
    diffuseColor.rgb+=windowFilm*band*vec3(.006,.009,.012)*(1.-.48*oxideFilm);
   `
   shader.fragmentShader=shader.fragmentShader
     .replace('#include <metalnessmap_fragment>',wear+'\n#include <metalnessmap_fragment>')
     .replace('#include <normal_fragment_maps>',`
       #include <normal_fragment_maps>
       vec3 dp1=dFdx(-vViewPosition),dp2=dFdy(-vViewPosition);
       vec2 du1=dFdx(sheet),du2=dFdy(sheet);
       vec3 ax=cross(dp2,normal),ay=cross(normal,dp1);
       vec3 tx=ax*du1.x+ay*du2.x,ty=ax*du1.y+ay*du2.y;
       float inv=inversesqrt(max(1.e-18,max(dot(tx,tx),dot(ty,ty))));
       vec2 bump=(abrasion.rg-.5)*2.;
       normal=normalize(normal+(bump.x*tx+bump.y*ty)*inv*(.13*rawPaint+.32*stain+.041*windowFilm));
     `)
 }
}

export function formBody(m,key,seed,passenger){
 const trim=family(key)
 for(const part of m.children){
   if(part.material===m.userData.paint||['ParcelBox','MarketBed'].includes(part.name)){
     weatherSkin(part.material,passenger,m.scale,seed)
   }
 }
 const details=new T.Mesh(trim,rubber)
 details.receiveShadow=true;details.name='Rolled arch returns'
 m.add(details)
 return details
}
