import * as T from 'three'
import {raceTexture} from './raceAssets.js'
import {model} from './models.js'
import {contactPatch} from './vehicleSurfaces.js'
import {trafficVariant} from './vehicleVariant.js'
import kit from './avanza-meshes.json'
import {cars} from './sim.js'
import {plateInk,plateCell,plateSheet} from './plates.js'

// Vertex runs follow the stock Blender exporter in tools/avanza.py. Fit
// only the stamped fittings on this shared geometry, before either LOD
// caches its index. Leave the axle jig, panel normals and signals intact.
function fitPressings(geometry){
 if(geometry.userData.pressings)return
 const p=geometry.attributes.position
 if(p.count!==22196)return
 geometry.userData.pressings=true
 // The shell shifts from a short nose to a deeper return at 878 mm.
 // Bridge the intermediate row between the two sections. Its original
 // forward bulge covered the tip of each headlight by up to 18 mm.
 for(let i=0;i<3388;i++){
   const x=Math.abs(p.getX(i)),y=p.getY(i),z=p.getZ(i)
   if(Math.abs(y-.864)<.0001&&z< -1.70){
     const t=T.MathUtils.clamp((x-.663)/.156,0,1)
     p.setZ(i,z+.048*t*t)
   }
 }
 // Bring the two endcaps of the bonnet bead to the bezel's top
 // tangent. The small radius keeps the shut line closed at a grazing angle.
 for(let i=21199;i<21359;i++){
   const x=p.getX(i)
   if(Math.abs(x)>.45){
     p.setX(i,x+Math.sign(x)*.028)
     p.setZ(i,p.getZ(i)+.011)
   }
 }
 // The filler flap's long vertical chords cut through the belt bead.
 // Carry the short return along the outside of that stamping.
 for(let i=20447;i<20511;i++){
   const y=p.getY(i)
   p.setX(i,p.getX(i)+.008*T.MathUtils.smoothstep(y,.94,1.055))
 }
 // Draw the lip over the top of the backlight. Both returns taper
 // into the D-pillars at the same height.
 for(let i=15463;i<15498;i++){
   const x=p.getX(i),z=p.getZ(i)
   const aft=T.MathUtils.smoothstep(z+.094*(x/.635)**2,1.516,1.723)
   p.setZ(i,z+aft*.108)
   p.setY(i,p.getY(i)+aft*.022)
 }
 // The rear door jamb used to sink into the arch as it turned forward.
 for(const start of [8397,12637])for(let i=start;i<start+522;i++){
   const y=p.getY(i),z=p.getZ(i),x=p.getX(i)
   if(z>.83&&y>.31&&y<.72)p.setX(i,x+Math.sign(x)*.003)
 }
 // Remove the extra bars on both rear lamp faces and the projecting
 // reflector rings within the teardrop lenses. Keep the moulded returns
 // and silver bezels. This simplifies the same areas on the far shell.
 const keep=[],ids=geometry.index.array
 for(let j=0;j<ids.length;j+=3){
   const i=ids[j],part=i>=18067&&i<20447?i-2380:i
   // End the belt bead at the C pillar, where the closed
   // quarterlight already has its own rubber return.
   if((i>=8341&&i<8349)||(i>=12581&&i<12589))continue
   if((part>=16148&&part<16188)||(part>=16887&&part<17579))continue
   keep.push(i,ids[j+1],ids[j+2])
 }
 geometry.setIndex(keep)
}

// CC BY-SA 4.0, Alex Neman. See the surface notices. One filtered
// sheet per family. The existing glass, lacquer and lamp lobes stay live.
const optics={value:null},photosReady={value:false}
function maps(){
 if(optics.value)return
 const sheet=raceTexture('/art/avanza-optics.webp',loaded=>{
   photosReady.value=true
   loaded.dispatchEvent({type:'ready'})
 },()=>{
   sheet.userData.loadFailed=true
   sheet.dispatchEvent({type:'ready'})
 })
 sheet.colorSpace=T.SRGBColorSpace
 sheet.anisotropy=4
 optics.value=sheet
}
const common=`
 varying vec3 localBody;
 varying float fold;
`
function silverPaint(mat,uniforms){
 mat.side=T.DoubleSide
 mat.userData=uniforms
 mat.shininess=57
 mat.specular.setHex(0x505659)
 mat.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,uniforms)
   shader.vertexShader=common+'uniform vec4 crush;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     localBody=position;
     vec2 damage=mix(crush.xz,crush.yw,smoothstep(-.77,.77,position.x));
     fold=mix(damage.x,damage.y,smoothstep(-1.1,1.1,position.z))
       *smoothstep(.78,1.98,abs(position.z))*(1.-smoothstep(.69,1.105,position.y));
     // Compress the hit corner most. Stop short of the screen seal and
     // keep the creases out of the central registration recess.
     float corner=smoothstep(.23,.68,abs(position.x));
     float crease=corner*fold;
     transformed.z-=sign(position.z)*(.178*fold+.023*crease*sin(27.*position.y+abs(position.x)*8.));
     transformed.y+=crease*(.027+.017*sin(8.*abs(position.x)+10.*position.z));
   `)
   shader.fragmentShader=common+`
     uniform vec4 crush;
     uniform sampler2D optics;
     uniform bool photosReady;
     ${plateInk}
   `+shader.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec3 p=localBody;
     bool mirrorGlass=distance(vColor.rgb,vec3(.26225,.32778,.37124))<.003;
     bool cargoWrap=false;
     bool backPlate=p.z>2.020&&abs(p.y-.809)<=.0711;
     bool frontPlate=p.z< -2.020&&distance(vColor.rgb,vec3(.00857,.00972,.01161))<.0008;
     if((backPlate||frontPlate)&&abs(p.x)<.2251){
       vec2 uv=vec2(.5+(backPlate?p.x:-p.x)/.450,.5+((backPlate?.809:.431)-p.y)/.142);
       vec2 scale=vec2(backPlate?2.222:-2.222,-7.042);
       diffuseColor.rgb=plateInk(uv,dFdx(p.xy)*scale,dFdy(p.xy)*scale);
     }
     vec2 dx=dFdx(p.xy),dy=dFdy(p.xy);
     vec2 sideDx=dFdx(p.zy),sideDy=dFdy(p.zy);
     float avanzaX=abs(p.x);
     float chromeInk=0.;
     bool sealedBeam=p.z< -1.5&&distance(vColor.rgb,vec3(.386,.445,.509))<.006;
     bool tailLens=p.z>1.69&&avanzaX>.605&&p.y>.71&&p.y<1.395&&vColor.r>.72&&vColor.b<.69;
     if(photosReady){
       // UVs stay on the uncrushed part. The edge of each lens is the
       // actual stamped bezel, so the neighbouring paint stays clean.
       if(sealedBeam){
         float u=clamp((avanzaX-.36)/.43,0.,1.);
         float lower=.70+.086*pow(u,5.);
         float upper=.79+.15*smoothstep(0.,.86,u);
         vec2 uv=vec2(u,clamp((p.y-lower)/max(.105,upper-lower),0.,1.));
         vec2 scale=vec2(sign(p.x)*1.48,1.44);
         vec3 reflectorTint=textureGrad(optics,(vec2(8.,349.)+uv*vec2(325.,154.))/512.,dx*scale,dy*scale).rgb;
         diffuseColor.rgb=reflectorTint*.74+.026;
       }else if(tailLens){
         float inner=.622+.046*clamp((p.y-.86)*4.,0.,1.);
         float width=.18-.101*smoothstep(.87,1.42,p.y);
         vec2 uv=clamp(vec2((avanzaX-inner)/width,(p.y-.714)/.675),0.,1.);
         vec2 scale=vec2(.301*sign(p.x)/width,.70);
         vec3 lensInk=textureGrad(optics,(vec2(349.,261.)+uv*vec2(154.,242.))/512.,dx*scale,dy*scale).rgb;
         diffuseColor.rgb*=.56+1.43*lensInk.r;
       }else if(p.z< -1.89&&avanzaX<.4&&distance(vColor.rgb,vec3(.00972,.0137,.0203))<.0015){
         vec2 scale=vec2(.63,.86);
         diffuseColor.rgb=.002+textureGrad(optics,vec2(.744,.402)+vec2(p.x,p.y-.76)*scale,dx*scale,dy*scale).rgb*1.8;
       }else if(distance(vColor.rgb,vec3(.503,.533,.565))<.018){
         if(avanzaX>.77&&abs(p.z)<1.08&&p.y<1.12){
           vec2 q=clamp(vec2(.5+p.z*.46,(p.y-.324)*1.32),0.,1.);
           vec2 scale=vec2(.447,.338);
           float film=textureGrad(optics,(vec2(8.,13.)+q*vec2(495.,131.))/512.,sideDx*scale,sideDy*scale).r;
           float edge=smoothstep(.77,.806,avanzaX)*(1.-smoothstep(.80,1.08,abs(p.z)))*smoothstep(.3,.41,p.y)*(1.-smoothstep(.98,1.12,p.y));
           diffuseColor.rgb*=1.+edge*.66*(film-.33);
         }
         // Three separate four-corner badges with transparent margins. Clip above the pull.
         if(p.z>1.92&&avanzaX<.565&&abs(p.y-1.01)<.053){
           bool centre=avanzaX<.068;
           bool modelName=p.x>-.558&&p.x<-.313;
           bool grade=p.x>.448&&p.x<.514;
           if(centre||modelName||grade){
             vec2 size=centre?vec2(.136,.097):grade?vec2(.066,.054):vec2(.245,.039);
             vec2 mid=vec2(centre?0.:grade?.481:-.4355,1.01);
             vec2 uv=(p.xy-mid)/size;
             vec2 home=centre?vec2(71.,207.):grade?vec2(200.,210.):vec2(144.,306.);
             vec2 span=centre?vec2(125.,89.):grade?vec2(80.,67.):vec2(271.,43.);
             vec2 scale=span/(size*512.);
             vec4 emblem=textureGrad(optics,(home+clamp(uv,-.5,.5)*span)/512.,dx*scale,dy*scale);
             if(abs(uv.y)<.5){
               diffuseColor.rgb=mix(diffuseColor.rgb,emblem.rgb,emblem.a);
               chromeInk=emblem.a;
             }
           }
         }
       }
     }
     // The actual lens can fail only at the struck corner. Adjacent
     // panels continue to use the body deformation field above.
     if(sealedBeam||tailLens){
       vec2 lampDamage=p.z<0.?crush.xy:crush.zw;
       float chip=smoothstep(.34,.62,p.x<0.?lampDamage.x:lampDamage.y);
       diffuseColor.rgb*=1.-.86*chip;
     }
     diffuseColor.rgb*=1.-fold*.52;
   `).replace('#include <normal_fragment_maps>',`
     #include <normal_fragment_maps>
     // Chrome lettering is polished independently of the paint colour.
     roughnessFactor=mix(roughnessFactor,.22,chromeInk);
     metalnessFactor=mix(metalnessFactor,.81,chromeInk);
   `)
 }
}

export function avanza(i,texture,outing=0){
 maps()
 const root=new T.Group(),body=model('AvanzaG',null,kit)
 fitPressings(body.geometry)
 const uniforms={crush:{value:new T.Vector4(0,0,0,0)},odometer:{value:0},
   optics,photosReady,flake:{value:trafficVariant(i,outing).flake},
   plateMap:{value:plateSheet()},plateAt:{value:plateCell(cars.length+i)}}
 silverPaint(body.material,uniforms)
 const pivots=[]
 for(const s of [-1,1])for(const [x,z] of [[.7025,-1.315],[.7075,1.34]])
   pivots.push({x:s*x,y:.307,z,a:-Math.PI/2,turn:s<0?Math.PI:0})
 const wheels=model('AvanzaAlloy',pivots,kit)
 wheels.material.side=T.DoubleSide
 wheels.material.onBeforeCompile=shader=>{
   shader.uniforms.distanceDriven=uniforms.odometer
   shader.vertexShader='uniform float distanceDriven;\n'+shader.vertexShader
    .replace('#include <beginnormal_vertex>',`
      #include <beginnormal_vertex>
      float spin=sign(instanceMatrix[3].x)*distanceDriven/.307;
      mat2 roll=mat2(cos(spin),-sin(spin),sin(spin),cos(spin));
      objectNormal.yz=roll*objectNormal.yz;
    `).replace('#include <begin_vertex>',`
      #include <begin_vertex>
      transformed.yz=roll*transformed.yz;
    `)
 }
 const contact=contactPatch('avanza',2.34,5.12,[[.7025,-1.315],[.7075,1.34]])
 root.name='Avanza 1.3 G'
 root.userData.photoSheet=optics.value
 root.userData.contact=contact
 root.userData.paint=body.material
 root.add(body,wheels,contact)
 return root
}
