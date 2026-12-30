import * as T from 'three'
import {lensPattern,roadFilm} from './vehicleSurfaces.js'
import {plateInk,platePanel,plateUniforms} from './plates.js'

// The older lamps encode the reflector gradient as individual swatches on
// each quad. Smooth the matched corners, without bleeding amber into red,
// touching the dark seal, or changing the physical flutes in the surface.
function blendOptics(geometry){
 if(geometry.userData.lenses)return
 geometry.userData.lenses=true
 const {color,position,lampGlass}=geometry.attributes
 const corners=new Map()
 for(let i=0;i<color.count;i++){
   if(!lampGlass.getX(i))continue
   const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
   const band=color.getY(i)<color.getX(i)*.095?0:color.getZ(i)<color.getX(i)*.225?1:2
   const key=(((Math.round(x*1000)+1100)*2048+Math.round(y*1000))*5120+Math.round(z*1000))*3+band
   const list=corners.get(key)
   if(list)list.push(i)
   else corners.set(key,[i])
 }
 for(const group of corners.values()){
   if(group.length<2)continue
   let r=0,g=0,b=0
   for(const i of group){r+=color.getX(i);g+=color.getY(i);b+=color.getZ(i)}
   for(const i of group)color.setXYZ(i,r/group.length,g/group.length,b/group.length)
 }
}

// Each asset is a single vertex-colour batch. Keep the metal, reflector,
// rubber and coloured glass responses distinct without splitting draw calls.
// Blender marks colour-matched mouldings with a swatch no real part uses:
// equal red and blue without green. Its level is the baked shading. Where
// a panel blends into the black chin, green carries the share of black.
const enamelSwatch=`
  float coating=min(vColor.r,vColor.b)-vColor.g;
  bool enamelled=coating>.012;
  if(enamelled)diffuseColor.rgb=enamel*coating*2.31+vColor.g;
`
// Plastic takes the same pigment a shade deeper than the swatch, as the
// weathered panels beside it do. White mouldings stay white.
const mouldingPaint=value=>{
 const paint=new T.Color(value),hue={};paint.getHSL(hue)
 return paint.multiplyScalar(1-.34*Math.min(1,hue.s*1.4))
}
export function brightwork(mesh,rim=false,climate,plate=-1,enamel=0x303338){
 const panel=!rim&&plate>=0?platePanel(mesh.geometry):null
 if(!rim)blendOptics(mesh.geometry)
 const metal=new T.MeshStandardMaterial({
   vertexColors:true,side:rim?T.FrontSide:T.DoubleSide,
   roughness:.34,metalness:0,envMapIntensity:1.16
 })
 mesh.material.dispose()
 mesh.material=metal
 metal.defines={...metal.defines,...(rim?{WHEEL_FINISH:1}:{LENS_FINISH:1}),...(panel?{STAMPED_PLATE:1}:{})}
 metal.onBeforeCompile=shader=>{
   shader.uniforms.running={value:climate?.night?1:climate?.storm?.66:0}
   shader.uniforms.rainFilm={value:climate?.wet||0}
   if(!rim)shader.uniforms.enamel={value:mouldingPaint(enamel)}
   if(panel){
     plateUniforms(shader,plate)
     shader.uniforms.plateBox={value:panel.box}
     shader.uniforms.plateFace={value:new T.Vector2(panel.z,Math.sign(panel.z))}
   }
   const glass=rim?'':'varying float vLampGlass;\n'
   shader.vertexShader=glass+(rim?'':'attribute float lampGlass;\n')+'varying vec3 fitting;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     fitting=position;
     #ifdef LENS_FINISH
       vLampGlass=lampGlass;
     #endif
   `)
   shader.fragmentShader=glass+'uniform float running,rainFilm;varying vec3 fitting;\n'+(rim?'':'uniform vec3 enamel;\n')+(panel?plateInk+'uniform vec4 plateBox;uniform vec2 plateFace;\n':'')+lensPattern+shader.fragmentShader
     .replace('#include <roughnessmap_fragment>',`
       #include <roughnessmap_fragment>
       bool stamped=false;
       #ifdef LENS_FINISH
         ${enamelSwatch}
       #endif
       #ifdef STAMPED_PLATE
         // Keep the side returns, brackets and grille clear of the print.
         // The stamped aluminium face is flat to millimetre precision.
         vec2 plateSpan=plateBox.zw-plateBox.xy;
         vec2 plateAtPoint=(fitting.xy-plateBox.xy)/plateSpan;
         vec2 plateUv=vec2(plateFace.y>0.?plateAtPoint.x:1.-plateAtPoint.x,1.-plateAtPoint.y);
         vec2 plateDx=dFdx(plateUv),plateDy=dFdy(plateUv);
         stamped=abs(fitting.z-plateFace.x)<.0015&&all(greaterThan(plateUv,vec2(0.)))&&all(lessThan(plateUv,vec2(1.)));
         if(stamped)diffuseColor.rgb=plateInk(plateUv,plateDx,plateDy)*.86;
       #endif
       vec3 finishColor=stamped?vec3(0.):diffuseColor.rgb;
       float neutral=min(min(finishColor.r,finishColor.g),finishColor.b);
       float hot=finishColor.r-max(finishColor.g,finishColor.b);
       #ifdef WHEEL_FINISH
         // Tread and sidewall are diffuse rubber. The pressed metal face
         // catches a broad reflection around the hub and vent openings.
         float plating=smoothstep(.051,.126,neutral);
         roughnessFactor=mix(.82,.409,plating);
         // A slight dish and a rolled edge on the six pressed wheel spokes.
         if(distance(finishColor,vec3(.509,.533,.565))<.005){
           float radius=length(fitting.yz);
           float angle=atan(fitting.y,fitting.z);
           float dish=cos(angle*6.);
           diffuseColor.rgb*=.63+.31*dish+.19*smoothstep(.12,.18,radius);
         }
         float spray=1.-smoothstep(.14,.235,length(fitting.yz));
         diffuseColor.rgb*=mix(.71+.21*spray,1.,plating);
         roughnessFactor-=rainFilm*(.23-.125*plating);
         plating*=.64;
       #else
         float lens=vLampGlass*smoothstep(.012,.095,finishColor.r);
         float plating=smoothstep(.155,.42,neutral)*(1.-.46*lens);
         roughnessFactor=mix(.57,.145,max(lens,plating));
         if(lens>0.){
           vec2 uv=vec2(abs(fitting.x)-.35*fitting.z,fitting.y);
           float ribs=reflector(uv*vec2(104.,63.));
           float ruby=smoothstep(.071,.28,hot)*(1.-smoothstep(.013,.083,finishColor.g));
           float beam=1.-smoothstep(.02,.17,hot);
           float glint=pow(.5+.5*sin(uv.y*83.-5.*uv.x),6.);
           diffuseColor.rgb*=mix(1.,.90*ribs+.24*glint,lens);
           totalEmissiveRadiance+=lens*finishColor*(ruby*(.176+running*4.6)+beam*(.111+running*3.7))*ribs;
         }
       #endif
     `)
     .replace('#include <metalnessmap_fragment>',`
       #include <metalnessmap_fragment>
       metalnessFactor=plating;
       if(stamped)roughnessFactor=.42;
       #ifdef LENS_FINISH
         if(enamelled&&!stamped){roughnessFactor=.3;metalnessFactor=0.;}
       #endif
     `)
 }
 return mesh
}

// Dust and scuffing collect on the upper face and lower edge of the rubber.
export function bumperFinish(mesh,enamel=0x303338){
 const material=mesh.material
 material.side=T.DoubleSide
 material.specular.setHex(0x212324)
 material.onBeforeCompile=shader=>{
   shader.uniforms.roadFilm={value:roadFilm()}
   shader.uniforms.enamel={value:mouldingPaint(enamel)}
   shader.vertexShader='varying vec3 moulding;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     moulding=position;
   `)
   shader.fragmentShader='varying vec3 moulding;uniform sampler2D roadFilm;uniform vec3 enamel;\n'+lensPattern+shader.fragmentShader
     .replace('#include <color_fragment>',`
       #include <color_fragment>
       vec2 uv=vec2(moulding.x+sign(moulding.x)*(2.18-moulding.z),moulding.y);
       vec4 grain=texture2D(roadFilm,uv*1.58);
       ${enamelSwatch}
       if(enamelled){
         diffuseColor.rgb*=.9+.14*grain.r;
         diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.234,.181,.126),.05*grain.a+.05*grain.b);
       }else if(vColor.r>.23&&vColor.g<.033){
         diffuseColor.rgb*=reflector(uv*vec2(133.,149.));
       }else{
         float dust=.067*grain.a+.076*grain.b+.025*grain.g;
         diffuseColor.rgb*=.88+.16*grain.r;
         diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.234,.181,.126),dust);
       }
     `)
 }
}
