import {commercialBodies} from './vehicles/commercial.js'
import * as T from 'three'
import {model} from './models.js'
import {contactPatch} from './vehicleSurfaces.js'
import stock from './traffic-meshes.json'
import {cars} from './sim.js'
import {plateInk,plateCell,plateSheet} from './plates.js'
import {trafficVariant} from './vehicleVariant.js'

// One shared sheet for the delivery liveries, plates, and tailgate lettering.
// The shader projects the same design onto each cargo box in local metres.
let signage
function makeMaps(texture){
 if(signage)return
 signage=texture(1024,1024,g=>{
   function text(s,color,x,y,w,size,style='bold'){
     g.font=style+' '+size+'px Arial'
     g.fillStyle=color;g.textAlign='center';g.textBaseline='middle'
     g.fillText(s,x,y,w)
   }
   const ink='#073652',orange='#ef6619'
   for(let i=0;i<2;i++){
     const x=512*i
     g.fillStyle=i?'#1d2224':'#ffc339'
     g.fillRect(x,0,512,160)
   }
   g.fillStyle='#e5e3dc';g.fillRect(0,200,1024,480)
   g.fillStyle=ink;g.fillRect(0,528,1024,152)
   for(let j=0;j<3;j++){
     const x=27+j*67
     g.fillStyle=j===2?orange:ink
     g.beginPath();g.moveTo(x+29,287);g.lineTo(x+99,372)
     g.lineTo(x+30,458);g.lineTo(x,458);g.lineTo(x+51,372);g.lineTo(x,287);g.fill()
   }
   // Leave gutters so the blind van can reuse these as two separate prints.
   text('KIRIM',ink,438,368,318,133,'italic 900')
   text('CEPAT',orange,786,368,330,133,'italic 900')
   text('PENGIRIMAN BARANG',ink,438,463,326,31)
   text('KOTA BEKASI',ink,786,463,317,31)
   text('BEKASI      /      JAKARTA      /      KARAWANG','white',512,604,875,36)
   g.fillStyle=ink;g.fillRect(0,690,512,168)
   g.fillStyle=orange;g.fillRect(512,690,512,168)
   text('KIRIM','white',256,776,416,118,'italic 900')
   text('CEPAT','white',768,776,416,118,'italic 900')
   g.fillStyle='#f6bb19';g.fillRect(0,160,1024,40)
   text('F  U  S  O','#383a3a',512,180,224,39,'900')
   text('JAGA JARAK','#f8edc8',512,948,925,122,'bold italic')
 })
 signage.anisotropy=4
}
const attrs=`
 varying vec3 cabPoint;
 varying float cabDent;
 uniform vec4 crush;
 uniform float heavy;
 uniform bool blindVan;
`
const decorate=`
 #include <color_fragment>
 vec3 p=cabPoint;
 // Take derivatives before the panel tests. Atlas mip selection must
 // stay stable even where a label ends partway through a pixel quad.
 vec3 dx=dFdx(p),dy=dFdy(p);
 vec3 pigment=diffuseColor.rgb;
 bool panel=distance(pigment,vec3(.922,.497,.010))<.024;
 bool mirrorGlass=distance(pigment,vec3(.4621,.6038,.6514))<.003;
 if(panel)diffuseColor.rgb=enamel;
 // Only the wagon and pickup have a solid sheet behind the flared
 // arch. The van already has open arches and a rolled return in the mesh.
 if(heavy<.5&&!blindVan&&panel&&abs(p.x)>.64&&p.y<.736){
   float dz=min(abs(p.z+1.352),abs(p.z-1.282));
   if(length(vec2(dz,max(0.,p.y-.336)))<.345)discard;
 }
 // Side decals, markers, plates and rear stickers use physical panel bounds.
 bool cargoWall=heavy>.5&&abs(p.x)>.988&&p.z>-1.119&&p.z<2.792&&p.y>1.099&&p.y<2.98;
 bool doorSkin=heavy>.5&&p.z>2.894&&p.z<2.897&&abs(p.x)<.926&&p.y>1.01;
 bool cargoWrap=cargoWall||doorSkin;
 if(cargoWall){
   vec2 q=vec2(.5+sign(p.x)*(.836-p.z)/3.915,(2.985-p.y)/1.89);
   vec2 scale=vec2(-sign(p.x)/3.915,.46875/1.89);
   diffuseColor.rgb=textureGrad(letterSheet,vec2(q.x,1.-(.19531+q.y*.46875)),dx.zy*scale,dy.zy*scale).rgb;
 }
 if(doorSkin&&abs(p.x)>.28&&abs(p.x)<.858&&p.y>2.24&&p.y<2.46){
   vec2 q=vec2((abs(p.x)-.28)/.578,(2.46-p.y)/.22);
   float x=p.x<0.?(1.-q.x)*.5:.5+q.x*.5;
   diffuseColor.rgb=texture2D(letterSheet,vec2(x,1.-(.674+q.y*.163))).rgb;
 }
 if(!photoReady&&heavy>.5&&p.z< -2.925&&panel&&abs(p.x)<.335&&p.y>1.12&&p.y<1.238){
   vec3 label=texture2D(letterSheet,vec2(.5-p.x/2.99,1.-(.15625+(1.238-p.y)*.331))).rgb;
   diffuseColor.rgb*=.14+.86*smoothstep(.1,.75,label.r);
 }
 if(heavy>.5&&abs(p.x)<.232){
   if(p.y>.617&&p.y<.769&&p.z>2.95)
     diffuseColor.rgb=plateInk(vec2(.5+p.x*2.155,(.769-p.y)*6.58),dx.xy*vec2(2.155,-6.58),dy.xy*vec2(2.155,-6.58));
   if(p.y>.472&&p.y<.624&&p.z< -2.9785)
     diffuseColor.rgb=plateInk(vec2(.5-p.x*2.155,(.624-p.y)*6.58),dx.xy*vec2(-2.155,-6.58),dy.xy*vec2(-2.155,-6.58));
 }
 if(p.z>2.055&&p.z<2.060&&panel&&abs(p.x)<.62&&p.y>1.&&p.y<1.216){
   vec2 scale=vec2(1./1.262,.654);
   vec4 decal=textureGrad(letterSheet,vec2(.5,.01)+vec2(p.x,p.y-1.)*scale,dx.xy*scale,dy.xy*scale);
   diffuseColor.rgb=mix(diffuseColor.rgb,decal.rgb,decal.a);
 }
 if(heavy<.5&&abs(p.x)<.233&&p.y>.475&&p.y<.631&&p.z>2.099){
   diffuseColor.rgb=plateInk(vec2(.5+p.x*2.146,(.631-p.y)*6.41),dx.xy*vec2(2.146,-6.41),dy.xy*vec2(2.146,-6.41));
 }
 // Only print on the plate stock (#353737). The wagon's lower grille
 // blades occupy the same depth as the pickup plate in the shared shader.
 if(heavy<.5&&!blindVan&&p.z< -2.239&&abs(p.x)<.231&&distance(pigment,vec3(.0356,.0382,.0382))<.001){
   float plateTop=p.z< -2.275?.583:.544;
   if(p.y<=plateTop&&p.y>=plateTop-.145)
     diffuseColor.rgb=plateInk(vec2(.5-p.x*2.165,(plateTop-p.y)*6.9),dx.xy*vec2(-2.165,-6.9),dy.xy*vec2(-2.165,-6.9));
 }
 if(blindVan){
   // The 323 mm inner return shares a surface with the dark splash
   // tray. End the painted portion where the tray begins.
   if(panel&&abs(p.x)<.782&&p.y<.625){
     float dz=min(abs(p.z+1.32),abs(p.z-1.33));
     if(length(vec2(dz,max(0.,p.y-.294)))<.324)discard;
   }
   if(abs(p.x)<.232){
     bool hatch=p.z>1.972&&abs(p.y-.845)<.075;
     if(hatch||(p.z< -2.038&&abs(p.y-.58)<.076)){
       vec2 s=vec2(hatch?2.155:-2.155,-6.58);
       diffuseColor.rgb=plateInk(vec2(.5+p.x*s.x,((hatch?.92:.656)-p.y)*6.58),dx.xy*s,dy.xy*s);
     }
   }
   // One word per pressed blank. Both sides read left to right. The
   // chevrons occupy the extra width of the panel nearest the cab.
   bool arrows=p.z>-.345&&p.z<.015;
   bool forward=p.z>.015&&p.z<.715;
   bool rearward=p.z>.911&&p.z<1.611;
   if(panel&&abs(p.x)>.75&&(arrows||forward||rearward)&&p.y>1.235&&p.y<1.675){
     bool first=forward==(p.x<0.);
     float centre=arrows?-.165:forward?.365:1.261;
     float atlasX=arrows?143.:first?438.:786.;
     vec2 scale=vec2(-sign(p.x)*(arrows?244./.36:342./.7),220./.44)/1024.;
     vec2 uv=vec2(atlasX,1024.-389.)/1024.+vec2(p.z-centre,p.y-1.455)*scale;
     vec3 printInk=textureGrad(letterSheet,uv,dx.zy*scale,dy.zy*scale).rgb;
     diffuseColor.rgb*=mix(printInk,vec3(1.),smoothstep(.51,.72,printInk.b)*smoothstep(.42,.69,printInk.r));
   }
 }
 diffuseColor.rgb*=1.-.4*cabDent;
 float ribWidth=(abs(dx.y)+abs(dy.y))/.165;
 if(cargoWrap){
   // Sealing gaskets and dust at each corrugation interrupt the decal.
   float seam=abs(fract((p.y-1.101)/.165)-.317);
   float edge=doorSkin?min(abs(p.x)-.034,.94-abs(p.x)):min(p.z+1.12,2.79-p.z);
   float occlusion=.22*(1.-smoothstep(.005,.042,edge));
   if(cargoWall)occlusion+=.12*(1.-smoothstep(0.,.084,seam))*(1.-smoothstep(.09,.6,ribWidth));
   diffuseColor.rgb*=.92-occlusion;
 }
`
function bodyMaterial(m,uniforms){
 m.material.side=T.DoubleSide
 m.material.userData=uniforms
 m.material.shininess=21
 m.material.specular.setHex(0x24272a)
 m.material.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,uniforms)
   shader.vertexShader=attrs+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     cabPoint=position;
     vec2 ends=mix(crush.xz,crush.yw,smoothstep(-.83,.83,position.x));
     float along=position.z/(1.+.399*heavy);
     cabDent=mix(ends.x,ends.y,smoothstep(-1.65,1.65,along))*
       smoothstep(.81,2.12,abs(along))*(1.-smoothstep(.81,2.2+.88*heavy,position.y));
     transformed.z-=sign(position.z)*cabDent*(.177+.038*sin(position.y*18.+position.x*3.));
     transformed.y+=.015*cabDent*sin(abs(position.x)*8.)*smoothstep(.24,.65,abs(position.x));
   `)
   shader.fragmentShader=attrs+`
     uniform sampler2D letterSheet; uniform bool photoReady;
     uniform vec3 enamel;
     ${plateInk}
   `+shader.fragmentShader.replace('#include <color_fragment>',decorate)
 }
}
export function commercial(index,texture,outing=0){
 makeMaps(texture)
 const wagon=index===2||index===6,box=index===0||index===4,van=index===1
 const spec=commercialBodies[trafficVariant(index,outing).kind]
 const root=new T.Group(),cab=model(spec.cab,null,stock)
 const cargo=van||wagon?null:model(box?'ParcelBox':'MarketBed',null,stock)
 const {paint,flake}=trafficVariant(index,outing)
 const uniforms={
   odometer:{value:0},crush:{value:new T.Vector4(0,0,0,0)},
   enamel:{value:new T.Color(paint)},heavy:{value:box?1:0},blindVan:{value:van},
   letterSheet:{value:signage},flake:{value:flake},
   plateMap:{value:plateSheet()},plateAt:{value:plateCell(cars.length+index)}
 }
 bodyMaterial(cab,uniforms)
 if(cargo){bodyMaterial(cargo,uniforms);root.add(cargo)}
 root.userData.paint=cab.material
 root.name=van?'Gran Max Blind Van 1.3':box?'Canter FE 74 HD':wagon?'Roof wagon':'Market pickup'
 const axles=van?[[.717,-1.32],[.722,1.33]]:box?[[.7,-1.905],[.63,1.445],[.865,1.445]]:[[.815,-1.352],[.815,1.282]]
 const pivots=[],radius=van?.294:box?.403:.336
 for(const side of [-1,1])for(const [offset,z] of axles)
   pivots.push({x:side*offset,y:radius,z,a:-Math.PI/2,turn:side<0?Math.PI:0})
 const wheels=model(box?'DieselWheel':'DeliveryWheel',pivots,stock)
 wheels.material.onBeforeCompile=shader=>{
   shader.uniforms.travel=uniforms.odometer
   shader.uniforms.tyreRadius={value:radius}
   shader.vertexShader=`uniform float travel;
     uniform float tyreRadius;
   `+shader.vertexShader
     .replace('#include <beginnormal_vertex>',`
       #include <beginnormal_vertex>
       float spin=sign(instanceMatrix[3].x)*travel/tyreRadius;
       mat2 roll=mat2(cos(spin),-sin(spin),sin(spin),cos(spin));
       objectNormal.yz=roll*objectNormal.yz;
     `).replace('#include <begin_vertex>',`
       #include <begin_vertex>
       transformed.yz=roll*transformed.yz;
     `)
 }
 const contact=contactPatch(cab.name,box?3.03:van?2.37:2.7,box?7.28:van?5.09:5.57,axles)
 root.userData.contact=contact
 root.add(cab,wheels,contact)
 spec.prepare?.({cab,cargo,wheels,index,uniforms,texture,root})
 return root
}
