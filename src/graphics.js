import {fitCabin} from './cabin.js'
import {stockRim} from './stockRims.js'
import {curvedNormals} from './vehicleNormals.js'
import {raceTexture} from './raceAssets.js'
import {brightwork,bumperFinish} from './coachfinish.js'
import {contactPatch,roadFilm} from './vehicleSurfaces.js'
import {paintProfile} from './paintProfile.js'
import {doorEdges} from './doorGlass.js'
import {paintTexture} from './paintFinish.js'
import {plateInk,plateUniforms} from './plates.js'
import {avanza} from './avanza.js'
import {fit,buildFleet} from './fleet.js'
import * as T from 'three'
import {geometry,model} from './models.js'
import {prepareDetail} from './vehicleDetail.js'
export {vehicleDetail} from './vehicleDetail.js'
import {commercial} from './traffic.js'
import {civilian} from './civilian.js'
import rolling from './rolling.json'
import stock from './traffic-meshes.json'
import cabinKit from './interior-meshes.json'
import lightKit from './fascia-meshes.json'
import optics from './optics-meshes.json'
import coachlights from './coachlights.json'
import {deform,deformBody,wearMap,surface,finish} from './wear.js'
import {cars} from './sim.js'
const colors=new Map()
function rgb(c){
 if(c.isColor)return c
 if(!colors.has(c))colors.set(c,new T.Color(c))
 return colors.get(c)
}
// Static shapes share buffers and a small type atlas. The body, mechanical parts and labels are batched separately.
export class Batch{
 constructor(){this.pos=[];this.uv=[];this.tint=[];this.idx=[];this.set()}
 set(x=0,z=0,yaw=0){this.x=x;this.z=z;this.cos=Math.cos(yaw);this.sin=Math.sin(yaw);return this}
 quad(a,b,c,d,color,light=1,uv=[0,0,1,1]){
   const ix=this.pos.length/3,co=rgb(color)
   for(let [x,y,z] of [a,b,c,d]){
     this.pos.push(this.x+x*this.cos+z*this.sin,y,this.z+z*this.cos-x*this.sin)
     this.tint.push(co.r*light,co.g*light,co.b*light)
   }
   const [l,t,r,h]=uv
   this.uv.push(l,t,r,t,r,h,l,h)
   this.idx.push(ix,ix+1,ix+2,ix,ix+2,ix+3)
 }
 box(x,y,z,w,h,d,c,lit=1){
   const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,f=z-d/2,a=z+d/2
   const p=[l,t,f],q=[r,t,f],s=[r,t,a],u=[l,t,a],v=[l,b,f],m=[r,b,f],n=[r,b,a],o=[l,b,a]
   this.quad(p,q,m,v,c,lit*.9);this.quad(u,s,n,o,c,lit*.76);this.quad(p,u,o,v,c,lit*.62)
   this.quad(q,s,n,m,c,lit*.45);this.quad(p,q,s,u,c,lit*1.35);this.quad(v,m,n,o,c,lit*.28)
 }
 geometry(){
   const geo=new T.BufferGeometry()
   for(let [key,arr,size] of [['position',this.pos,3],['uv',this.uv,2],['color',this.tint,3]])geo.setAttribute(key,new T.Float32BufferAttribute(arr,size))
   geo.setIndex(this.idx)
   return geo
 }
 mesh(texture,fog=true){
   return new T.Mesh(this.geometry(),new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,map:texture||null,fog}))
 }
}
// The large neighbourhood batches contain tens of thousands of vertices.
// Reuse the build scratch space between synchronous district calls, copying
// only the used prefix to each immutable, separately disposable GPU buffer.
export class BlockBatch extends Batch{
 constructor(){
   super()
   this.reserve(512)
   this.reset()
 }
 reset(){
   this.vertices=0;this.elements=0
   return this.set()
 }
 reserve(n){
   const capacity=Math.max(n,this.pos.length/3*2)
   function grow(old,size,Type=Float32Array){
     const next=new Type(size)
     next.set(old)
     return next
   }
   this.pos=grow(this.pos,capacity*3)
   this.tint=grow(this.tint,capacity*3)
   this.uv=grow(this.uv,capacity*2)
   this.idx=grow(this.idx,capacity*1.5,Uint32Array)
 }
 quad(a,b,c,d,color,light=1,uv){
   const i=this.vertices,j=this.elements
   if((i+4)*3>this.pos.length)this.reserve(i+4)
   const co=rgb(color),r=co.r*light,g=co.g*light,blue=co.b*light
   for(let k=0;k<4;k++){
     const p=k===0?a:k===1?b:k===2?c:d,h=(i+k)*3
     this.pos[h]=this.x+p[0]*this.cos+p[2]*this.sin
     this.pos[h+1]=p[1]
     this.pos[h+2]=this.z+p[2]*this.cos-p[0]*this.sin
     this.tint[h]=r;this.tint[h+1]=g;this.tint[h+2]=blue
   }
   const m=i*2
   this.uv[m]=this.uv[m+6]=uv?uv[0]:0
   this.uv[m+1]=this.uv[m+3]=uv?uv[1]:0
   this.uv[m+2]=this.uv[m+4]=uv?uv[2]:1
   this.uv[m+5]=this.uv[m+7]=uv?uv[3]:1
   this.idx[j]=this.idx[j+3]=i
   this.idx[j+1]=i+1
   this.idx[j+2]=this.idx[j+4]=i+2
   this.idx[j+5]=i+3
   this.vertices+=4;this.elements+=6
 }
 geometry(){
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.BufferAttribute(this.pos.slice(0,this.vertices*3),3))
   geo.setAttribute('color',new T.BufferAttribute(this.tint.slice(0,this.vertices*3),3))
   geo.setAttribute('uv',new T.BufferAttribute(this.uv.slice(0,this.vertices*2),2))
   const indices=this.idx.subarray(0,this.elements)
   geo.setIndex(new T.BufferAttribute(this.vertices>=65535?indices.slice():new Uint16Array(indices),1))
   return geo
 }
}

export function texture(w,h,draw){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
 draw(canvas.getContext('2d'),w,h)
 const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace
 return t
}
const labels=['BEKASI','ANGKUTAN KOTA','KALIMALANG','B 7016 KZ','Mikrotrans','KWK','ANGKOT BALAP','FINISH','KALIMALANG    ↑','BEKASI KOTA    ↑','PEKAYON    ↑','KOPI  24 JAM','WARTEG','BENGKEL','NASI GORENG','APOTEK','CUCI MOBIL','SOTO AYAM','BAKSO','MART 88','MIE AYAM','PULSA','★  ★  ★','❯ ❯ ❯','❮ ❮ ❮','CAMAN    ↗','BINTARA    ↖','BECAKAYU    ↑','K.H. NOER ALI    ↑','CIKUNIR    ↑','KOTA BEKASI',...cars.map(c=>c.id)]
const destination=car=>car.id+'   '+car.name.toUpperCase()
const firstBoard=labels.length
// Keep the number's natural aspect. Squeezing a full-width road sign
// onto a small roof box used to smear the digits into a single grey mip.
function signWidth(i){
 if(i<firstBoard-cars.length||i>=firstBoard)return 496
 return labels[i].startsWith('JAK')?288:labels[i].length===4?201:146
}
labels.push(...cars.filter(car=>car.body==='modern').map(destination))
let atlas,glowMap
export function lettering(){
 if(!atlas)atlas=texture(2048,2048,(g)=>{
   labels.forEach((s,i)=>{
     const x=i%4*512,y=Math.floor(i/4)*100
     const road=/[↑↖↗]/.test(s)
     // The local roof boxes and window cards use the number, as on
     // the 01 and 05A reference photos. Mikrotrans retains its JAK prefix.
     const face=s.replace(/^[KM](?=\d)/,'')
     const display=i>=firstBoard
     g.fillStyle=display?'#111519':road?'#00684d':'white';g.fillRect(x,y,512,100)
     g.font='italic 1000 80px Arial';g.textAlign='center';g.textBaseline='middle'
     if(road)g.font='bold 66px Arial'
     if(display)g.font='bold 73px monospace'
     g.fillStyle=display?'#ffab43':road?'white':'black';g.save();g.translate(x+256,y+53);g.scale((signWidth(i)-23)/g.measureText(face).width,1);g.fillText(face,0,0);g.restore()
   })
 })
 atlas.anisotropy=4
 return atlas
}
export function label(batch,s,x,y,z,w,h,bg,side=0){
 const i=labels.indexOf(s),u=i%4*.25,v=1-Math.floor(i/4)*100/2048
 const a=Math.cos(side),b=Math.sin(side),r=w/2,t=h/2
 const centre=u+.125,half=signWidth(i)/4096
 batch.quad([x-a*r,y+t,z-b*r],[x+a*r,y+t,z+b*r],[x+a*r,y-t,z+b*r],[x-a*r,y-t,z-b*r],bg,1,[centre-half,v-.0015,centre+half,v-.0475])
}
export function glow(color,size,alpha=.6){
 if(!glowMap)glowMap=texture(64,64,(g)=>{
   const grad=g.createRadialGradient(32,32,0,32,32,32)
   grad.addColorStop(0,'white');grad.addColorStop(.17,'#ffffff99');grad.addColorStop(.52,'#ffffff22');grad.addColorStop(1,'#ffffff00')
   g.fillStyle=grad;g.fillRect(0,0,64,64)
 })
 const sprite=new T.Sprite(new T.SpriteMaterial({map:glowMap,color,blending:T.AdditiveBlending,depthWrite:false,opacity:alpha}))
 sprite.scale.setScalar(size)
 return sprite
}
const paintMaps=new Map()
const nomor=new Map()
// Hand-painted route board and enamel door plate. Re-use a single sheet for
// both sides, evaluated in body space so it stays on the door during a hit.
function coachSigns(mikrolet){
 if(!nomor.has(mikrolet))nomor.set(mikrolet,texture(1024,512,(g,w,h)=>{
   g.fillStyle='#f1edcf';g.fillRect(0,0,384,384)
   g.fillStyle='#2987aa';g.fillRect(4,4,376,376)
   g.fillStyle='#e3f4ee';g.textAlign='center'
   g.font='italic 314px Georgia,serif'
   g.fillText(mikrolet?'26':'02',183,297,312)
   g.fillStyle='#d6e9df';g.font='bold 34px Arial'
   g.fillText(mikrolet?'MIKROLET':'KOASI',192,358,312)
   g.fillStyle='#141921';g.fillRect(0,384,1024,128)
   g.font='italic bold 89px Arial';g.fillStyle='#f8efdf'
   g.fillText(mikrolet?'26   KP. MELAYU  –  BEKASI':'BEKASI   –   PONDOK GEDE',510,477,964)
 }))
 const map=nomor.get(mikrolet)
 map.anisotropy=4
 return map
}
// Wear state belongs to the material. The vertex buffers can stay resident
// while a player changes colours or restarts a race.
const fleetBuffers=new Map()
function bodyBuffers(car,detailed){
 const key=car.body+(detailed?'player':'traffic')
 if(!fleetBuffers.has(key)){
   const {paint,hardware}=buildFleet(car,detailed)
   curvedNormals(paint,car.body)
   paint.userData.shared=hardware.userData.shared=true
   fleetBuffers.set(key,{paint,hardware})
 }
 return fleetBuffers.get(key)
}
function fleetPaint(car){
 const red=car.body==='classic'||car.body==='futura'
 const path=['long','kapsul'].includes(car.body)?'/art/kijang.webp':['modern','apv'].includes(car.body)?'/art/mikro.webp':red?'/art/carry.webp':'/art/angkot.webp'
 if(!paintMaps.has(path)){
  const map=raceTexture(path,loaded=>loaded.dispatchEvent({type:'ready'}),()=>{
    // Let the garage finish this attempt and retry on the next selection.
    paintMaps.delete(path)
    map.userData.loadFailed=true
    map.dispatchEvent({type:'ready'})
  })
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=12;paintMaps.set(path,map)
 }
 return paintMaps.get(path)
}

// Start the paint requests together, then let the loader paint between
// expensive body conversions. Retries reuse these buffers and skip the waits.
export async function prepareFleet(racers,progress){
 for(const q of racers)fleetPaint(cars[q.car])
 let start=performance.now()
 for(let i=0;i<racers.length;i++){
   const {hardware}=bodyBuffers(cars[racers[i].car],true)
   if(!hardware.attributes.normal)hardware.computeVertexNormals()
   if(performance.now()-start>=10){
     await progress(45+Math.floor(6*(i+1)/racers.length),'Preparing angkots · '+(i+1)+' / '+racers.length)
     start=performance.now()
   }
 }
}
// Printed registration on each paint sheet, in atlas pixels. The Kijang has
// a modelled plate in front of its own, handled with the lamp assembly.
const printedPlate={kijang:[231,386,410,442],mikro:[237,376,405,432],carry:[229,363,399,421],angkot:[240,362,403,418]}
function plateBounds(car){
 if(car.body==='long')return [0,0,1,1]
 return car.body==='kapsul'?printedPlate.kijang:['modern','apv'].includes(car.body)?printedPlate.mikro:
   ['classic','futura'].includes(car.body)?printedPlate.carry:printedPlate.angkot
}
// Keep the original blue and vermilion reference vehicles.
const enamelOf=car=>car.id==='K01'?'#77c1dc':car.id==='K02'&&car.body==='long'?'#d82c1e':null
function bodyPaint(geometry,car,red,detailed,climate){
 const layer={side:T.DoubleSide,vertexColors:true,map:fleetPaint(car)}
 const coat=detailed?new T.MeshPhysicalMaterial({...layer,transparent:true,forceSinglePass:true,depthWrite:true,metalness:0,roughness:.31,
   ior:1.47,specularIntensity:.36,clearcoat:.86,clearcoatRoughness:.12,envMapIntensity:1.06}):
   new T.MeshPhongMaterial({...layer,shininess:64,specular:0x393d40})
 const mesh=new T.Mesh(geometry,coat)
 // Draw the interior and fittings first. The paint itself stays opaque.
 if(detailed)mesh.renderOrder=-1
 mesh.receiveShadow=true
 // Reuse the reflected sky, trim and lamps while changing only painted panels.
 const odometer={value:0}
 const uniforms={odometer,insideCoach:{value:0},crush:{value:new T.Vector4(0,0,0,0)},paintProfile:{value:paintProfile(car.id||car.body)},
   wear:{value:wearMap()},roadFilm:{value:roadFilm()},frontView:{value:null},rearView:{value:null},mirrorActive:{value:0}}
 mesh.material.userData=uniforms
 mesh.castShadow=true
 mesh.material.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,uniforms)
   shader.uniforms.bodyWet={value:climate?.wet||0}
   shader.uniforms.streetNight={value:climate?.night?1:climate?.storm?.28:0}
   shader.uniforms.civilian={value:car.body==='traffic'?1:0}
   shader.uniforms.longNose={value:['long','kapsul'].includes(car.body)?1:0}
   shader.vertexShader=deform+'uniform float odometer;\n'+shader.vertexShader.replace('#include <begin_vertex>',deformBody).replace('#include <uv_vertex>',`
     #include <uv_vertex>
     // Wheel islands store their centre as an offset in the UVs.
     if(uv.x>1.5){
       vec2 center=floor(uv/2.)/1254.;
       vec2 spoke=mod(uv,2.)-center;
       float t=odometer/.336;
       vMapUv=center+mat2(cos(t),-sin(t),sin(t),cos(t))*spoke;
     }
   `)
   // The race sun covers 88 metres. At a low sun angle one filtered
   // shadow texel can reach through the top of the thin double-sided
   // shell. Offset just this receiver, preserving tyre contact shadows.
   shader.vertexShader=shader.vertexShader.replace('#include <shadowmap_vertex>',`
     #include <shadowmap_vertex>
     #if NUM_DIR_LIGHT_SHADOWS > 0 && (defined(SHADOWMAP_TYPE_PCF_SOFT) || defined(SHADOWMAP_TYPE_PCF))
       float kernel=directionalLightShadows[0].shadowRadius;
       if(kernel<4.)vDirectionalShadowCoord[0].z-=.82*kernel/directionalLightShadows[0].shadowMapSize.x;
     #endif
   `)
   const form=fit(car)
   shader.uniforms.doorEdges={value:doorEdges(car.body)}
   if(detailed){
     shader.uniforms.finishMap={value:paintTexture()}
     shader.uniforms.finishScale={value:new T.Vector3().fromArray(form.scale)}
   }
   shader.uniforms.wheelWell={value:new T.Vector3(...form.hubs.slice(0,2),form.radius/form.scale[1])}
   const blue01=car.id==='K01',koasi=car.id==='K02'&&car.body==='long'
   const enamel=enamelOf(car)
   shader.uniforms.paintColor={value:new T.Color(enamel||car.color)}
   shader.uniforms.roofColor={value:new T.Color(enamel||car.roof)}
   shader.uniforms.kapsul={value:car.body==='kapsul'?1:0}
   shader.uniforms.koasi={value:koasi?1:car.id==='M26'?2:0}
   shader.uniforms.routeSigns={value:coachSigns(car.id==='M26')}
   plateUniforms(shader,Math.max(0,cars.findIndex(c=>c.id===car.id)))
   shader.uniforms.plateBox={value:new T.Vector4(...plateBounds(car))}
   const tile=labels.indexOf(car.id)
   shader.uniforms.serviceTile={value:new T.Vector3((tile%4)*.25+.125,1-Math.floor(tile/4)*100/2048,signWidth(tile)/2048)}
   shader.uniforms.services={value:lettering()}
   shader.uniforms.carry={value:red?1:0}
   shader.uniforms.one={value:blue01?1:0}
   shader.uniforms.transit={value:car.body==='modern'?2:car.body==='apv'?1:0}
   shader.fragmentShader=surface+plateInk+'uniform vec4 plateBox;uniform sampler2D routeSigns,services;uniform vec3 serviceTile;uniform float kapsul,koasi,odometer,civilian,longNose,bodyWet,streetNight,insideCoach;uniform vec3 paintColor,roofColor,wheelWell;uniform float carry,one,transit;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
    vec2 pos=vec2(vMapUv.x,1.-vMapUv.y)*1254.;
    vec2 source=vMapUv;
    if(one<.5&&carry<.5&&transit<.5&&civilian<.5){
      if(pos.x>454.&&pos.x<510.&&pos.y>83.&&pos.y<137.)source.x-=.046;
      if(pos.x>810.&&pos.x<880.&&pos.y>723.&&pos.y<782.)source.x+=.059;
    }
    // Never show a backwards route sticker through the opposite window.
    if(pos.y>715.&&pos.y<782.&&pos.x>811.&&pos.x<881.&&one>.5&&
       (vPanel.x*vEye.x<0.||vPanel.x>0.))source.x+=.058;
    if(one>.5&&vPanel.x>0.&&pos.x>850.&&pos.x<1056.&&pos.y>913.&&pos.y<954.)
      source.x=(1906.-pos.x)/1254.;
    if(transit>.5&&vPanel.x>0.&&pos.x>218.&&pos.x<431.&&pos.y>928.&&pos.y<977.)
      source.x=(648.-pos.x)/1254.;
    // The APV passenger slider has its own recessed forward pull.
    // Follow the diagonal livery above the original printed latch.
    if(transit==1.&&vPanel.x<0.&&pos.x>706.&&pos.x<756.&&pos.y>907.&&pos.y<966.){
      source.x=min(758.,pos.x+.695*(pos.y-899.))/1254.;
      source.y=1.-899./1254.;
    }
    #ifdef PHYSICAL
      // The Espass uses swept lenses and a small grille. Continue paint
      // behind them without exposing the old rectangular printed lamps.
      if(one>.5&&pos.x>655.&&pos.y>347.&&pos.y<427.)source.y=1.-340./1254.;
      // The Gran Max and the APV carry a slim slot. Bring the clean
      // bonnet down over the tall photographed grille behind it.
      if(transit>.5&&pos.x>655.&&pos.y>343.&&pos.y<437.)source.y=1.-(301.+(pos.y-343.)*.4)/1254.;
      // The Gran Max uses a colour-matched bumper. Two thin returns of
      // the photographed black bumper peek out behind its shorter ends.
      if(transit>1.5&&pos.x>655.&&abs(pos.x-938.)>248.&&pos.y>=437.&&pos.y<542.)
        source=vec2(938.+(pos.x-938.)*.65,1254.-310.-.23*(pos.y-437.))/1254.;
      // Outside the windscreen rubber the Kijang sheet still shows glass.
      // Those pillars are pressed steel, so finish them in bonnet enamel.
      if(longNose>.5&&pos.x>650.&&pos.y>60.&&pos.y<264.){
        float slope=clamp((pos.y-67.)/187.,0.,1.);
        float beyond=abs(pos.x-938.)-mix(188.,234.,slope);
        if(beyond>1.)source=vec2(938.+sign(pos.x-938.)*(96.+beyond),1254.-300.-(pos.y-60.)*.16)/1254.;
      }
      // The KF50 has a protruding steel number plate. Continue the shadow
      // inside the recess behind it so a second plate cannot peek through.
      if(longNose>.5&&kapsul<.5&&pos.x>226.&&pos.x<414.&&pos.y>382.&&pos.y<446.)
         source.x=(217.+(pos.x-320.)*.059)/1254.;
    #endif
    vec4 painted=texture2D(map,source);
    // Only the Espass has a painted front plate behind an open frame.
    // Use the same registration as its hatch on both detail levels.
    bool frontPlate=one>.5&&pos.x>630.;
    vec4 bounds=frontPlate?vec4(860.,475.,1022.,531.):plateBox;
    vec2 plateUv=(pos-bounds.xy)/(bounds.zw-bounds.xy);
    vec2 plateDx=dFdx(plateUv),plateDy=dFdy(plateUv);
    float enamelMask=0.;
    vec3 m=painted.rgb;
    bool lower=pos.y>630.;
    float zone=lower?pos.y-630.:pos.y;
    vec3 tint=zone<258.?roofColor:paintColor;
    if(longNose>.5&&lower)tint=pos.y<914.?roofColor:paintColor;
    float hoodEdge=longNose>.5?366.:337.;
    if(kapsul>.5&&!lower&&pos.x>650.&&zone<hoodEdge)tint=roofColor;
    // Preserve the exposed primer and worn grain on the working vehicles.
    // Estimate the neutral part of each photographed colour separately so
    // chips and bare metal stay visible on every route's paint.
    if(civilian>.5){
      float silver=smoothstep(.06,.34,m.r)*(1.-smoothstep(.11,.29,abs(m.b-m.r)+abs(m.g-m.r)));
      if(lower&&zone>380.)silver=0.;
      painted.rgb=mix(m,m*paintColor,silver);
    }else if(transit>.5&&vWear.z<.5){
      float panel=smoothstep(.012,.083,m.b-max(m.g,m.r)*1.32);
      // Protect the blue Mikrotrans wordmark on the pale JAK39 doors.
      if(lower&&pos.x>218.&&pos.x<431.&&pos.y>928.&&pos.y<977.)panel=0.;
      enamelMask=panel;
      painted.rgb=mix(m,paintColor*(.17+1.58*m.b)+m.r*.72,panel);
      if(m.r>.55&&m.g>.56)painted.rgb*=mix(vec3(1.),roofColor,.66);
    }else if(vWear.z<.5){
      bool redAtlas=carry>.5;
      float pigment=redAtlas?m.r-max(m.g,m.b):min(m.g,m.b)-m.r;
      float bodyMask=smoothstep(.009,.052,pigment);
      float level=redAtlas?m.r:m.b;
      if(redAtlas)bodyMask*=smoothstep(.10,.41,pigment/max(.067,level));
      // The Espass carries the original printed side and rear number.
      if(one>.5&&((lower&&pos.x>810.&&pos.x<881.&&pos.y>724.&&pos.y<785.)||
          (!lower&&zone>68.&&zone<145.)))bodyMask=0.;
      if(!lower&&zone>298.){
        // Match the seal edges of the Carry's wrapped tail lamps and
        // alloy headlight frames. The narrow returns are painted steel.
        bool shortCab=redAtlas&&longNose<.5;
        bool tailLamp=pos.x<610.&&(pos.x<91.||pos.x>(longNose>.5?545.:535.))&&
          (shortCab?(zone>305.&&zone<431.):zone<440.);
        bool headLamp=pos.x>630.&&zone>(shortCab?345.:hoodEdge)&&zone<(shortCab?433.:443.);
        if(tailLamp||headLamp)bodyMask=0.;
        if(kapsul>.5&&abs(pos.x-320.)<23.&&abs(zone-324.)<16.)
          bodyMask*=smoothstep(.1,.26,pigment);
        if((abs(pos.x-319.)<94.&&zone>355.&&zone<(shortCab?422.:446.))||(redAtlas&&pos.x>630.&&zone>470.))
          bodyMask*=1.-smoothstep(.129,.27,m.g/max(m.r,.01));
      }
      float primer=redAtlas?min(m.g,m.b):m.r;
      vec3 aged=tint*(level-primer)*(redAtlas?1.47:1.14)+primer*.82;
      if(koasi>.5&&koasi<1.5)aged=m+max(0.,m.r-m.g)*vec3(-.29,.02,.013);
      if(one>.5)aged=m;
      enamelMask=bodyMask;
      painted.rgb=mix(m,mix(aged,tint*.69,.14),bodyMask);
    }
    if(kapsul>.5&&vPanel.z< -1.2&&!lower&&pos.x>650.&&zone<hoodEdge){
       float stripe=abs(abs(vPanel.x-.174)-.055);
       painted.rgb=mix(painted.rgb,vec3(.43,.308,.095),1.-smoothstep(.027,.033,stripe));
    }
    if(koasi>.5&&vMapUv.x>0.&&vWear.z<.5){
      // The two front door panels share their atlas. Mirror the lettering
      // on the driver's side only, leaving the hardware unaltered.
      // The fender folds back onto this door's UV island. Locate the
      // decal in chassis coordinates so the arch cannot split the "02".
      vec2 badge=vec2((vPanel.z+.766)/.344,(.930-vPanel.y)/.341);
      if(lower&&abs(vPanel.x)>.83&&all(greaterThan(badge,vec2(0.)))&&all(lessThan(badge,vec2(1.)))){
         if(vPanel.x>0.)badge.x=1.-badge.x;
         painted.rgb=texture2D(routeSigns,vec2(.002+.370*badge.x,.995-badge.y*.737)).rgb;
      }else if(!lower&&zone>72.&&zone<113.){
         float startX=pos.x>600.?747.:130.;
         float u=(pos.x-startX)/374.;
         if(u>=0.&&u<=1.)painted.rgb=texture2D(routeSigns,vec2(.015+.97*u,.246-.241*(zone-72.)/41.)).rgb;
      }
    }
    // Project lettering directly onto the curved glass. The back face of
    // the window, the air in the aisle and the driver's seat stay clear.
    bool routeCard=false;
    if(vWear.z<.5&&vMapUv.x>0.&&civilian<.5){
      bool sidePane=lower&&vPanel.x*vEye.x>0.&&(koasi<.5||koasi>1.5)&&(one<.5||vPanel.x>0.);
      bool backPane=!lower&&vPanel.z>1.7&&vEye.z>0.&&one<.5;
      vec2 sticker=sidePane?(pos-(longNose>.5?vec2(932.,779.):vec2(819.,739.)))/vec2(69.,43.)
                             :(pos-vec2(450.,koasi>.5?121.:91.))/vec2(59.,42.);
      // Five characters on Mikrotrans need a wider card inside the glass.
      if(transit>.5)sticker=sidePane?(pos-vec2(803.,739.))/vec2(121.,39.)
                                     :(pos-vec2(398.,91.))/vec2(105.,34.);
      if(transit==1.&&sidePane&&vPanel.x<0.)sticker=(pos-vec2(574.,739.))/vec2(104.,34.);
      if(sidePane&&vPanel.x>0.)sticker.x=1.-sticker.x;
      if((sidePane||backPane)&&all(greaterThan(sticker,vec2(0.)))&&all(lessThan(sticker,vec2(1.)))){
        routeCard=true;
        vec2 number=serviceTile.xy+vec2((sticker.x-.5)*serviceTile.z,-.003-sticker.y*.042);
        float ink=smoothstep(.12,.79,texture2D(services,number).r);
        float border=min(.5-abs(sticker.x-.5),.5-abs(sticker.y-.5));
        ink*=smoothstep(.004,.027,border);
        m=painted.rgb=mix(vec3(.87,.84,.67),vec3(.013,.018,.026),ink);
      }
    }
    // Follow the fleet's pigment, not the faded print. Sun bleaches the roof
    // and shoulders first, so upright panels hold a deeper colour.
    if(enamelMask>0.){
      float body=dot(painted.rgb,vec3(.2126,.7152,.0722));
      float bleached=smoothstep(.35,.95,vBodyNormal.y);
      painted.rgb=mix(painted.rgb,max(vec3(0.),mix(vec3(body),painted.rgb,mix(1.24,1.04,bleached)))*mix(.90,1.,bleached),enamelMask);
    }
    bool stamped=!lower&&vMapUv.x>0.&&vWear.z<.5&&(pos.x<630.||frontPlate)&&all(greaterThan(plateUv,vec2(0.)))&&all(lessThan(plateUv,vec2(1.)));
    if(stamped){painted.rgb=plateInk(plateUv,plateDx,plateDy)*.9;enamelMask=0.;}
    ${finish}
    #ifdef PHYSICAL
    // The far door is visible through the open entrance. Use the same
    // lining as the cabin camera, even with the camera on the pavement.
    // Check the actual panel normal so curved front corners stay painted.
    bool reverseDoor=lower&&vMapUv.x>=0.&&vWear.z<.5&&pane.x<.5&&
      vPanel.x*vEye.x<0.&&abs(vPanel.x)>.60&&dot(vBodyNormal,vEye)<0.;
    bool doorCard=insideCoach>.5||reverseDoor;
    if(doorCard){
      vec2 uv=vec2(lower?vPanel.z:vPanel.x,vPanel.y);
      vec3 grain=texture2D(roadFilm,uv*vec2(1.7,2.1)).rgb;
      float sill=smoothstep(1.082,1.105,vPanel.y);
      float welt=1.-smoothstep(.005,.014,abs(vPanel.y-1.082));
      float rib=abs(fract(vPanel.y*10.)-.5);
      float pleat=(1.-smoothstep(.012,.046,rib))*(1.-sill);
      vec3 trim=mix(vec3(.065,.058,.051),vec3(.145,.135,.115),sill);
      trim*=.86+.26*grain.r-.16*grain.g-.37*pleat-.72*welt;
      trim*=.64+.36*smoothstep(.49,1.29,vPanel.y);
      float bead=1.-smoothstep(.5,1.65,abs(sealDistance-3.8));
      vec3 gasket=vec3(.011,.013,.015)*(.74+.42*grain.r+2.45*bead);
      trim*=.65+.35*smoothstep(6.,14.,sealDistance);
      diffuseColor.rgb=mix(gasket,trim,smoothstep(5.2,6.8,sealDistance));
      coatNormal=faceforward(coatNormal,-vViewPosition,coatNormal);
    }
    #endif
    if(streetNight>0.){
      // Warm spill on horizontal panels and intermittent pools of light
      // as the driver crosses the 24 m lamp spacing. Keep tyres black.
      float top=smoothstep(.0,.76,vBodyNormal.y);
      float rim=pow(1.-clamp(abs(dot(eye,normalize(vBodyNormal))),0.,1.),2.8);
      float pass=.5+.5*cos((odometer-vPanel.z)*.261799);
      float crown=top*.33+smoothstep(.34,1.15,vPanel.y)*.67;
      vec3 key=mix(vec3(.36,.52,.67),vec3(1.14,.82,.51),.28+.61*pass*pass);
      vec3 edge=mix(vec3(.075,.34,.43),vec3(.57,.094,.104),smoothstep(-.9,.9,vPanel.x));
      vec3 bounce=diffuseColor.rgb*key*(.32+.36*crown);
      totalEmissiveRadiance+=streetNight*(bounce*(1.-pane.x)+edge*rim*(.18+.47*crown));
    }
      `).replace('#include <normal_fragment_begin>',`
     #include <normal_fragment_begin>
     // Keep the same exterior normal on both sides of transparent panes.
     normal=normalize(coatNormal);
     nonPerturbedNormal=normalize(vNormal);
     if(vWear.x>.01)normal=normalize(normal+.18*vWear.x*vec3(sin(vPanel.y*23.),cos(vPanel.x*19.),0.));
   `).replace('#include <clearcoat_normal_fragment_begin>',`
     #include <clearcoat_normal_fragment_begin>
     #ifdef USE_CLEARCOAT
       clearcoatNormal=normal;
     #endif
   `).replace('#include <roughnessmap_fragment>',`
     #include <roughnessmap_fragment>
     if(pane.x>0.){
          float fringe=1.-abs(dot(eye,normalize(vBodyNormal)));
          diffuseColor.a=mix(1.,min(1.,pane.y+.04+.19*vWear.y+.32*fringe*fringe),pane.x);
          // Smoke tint absorbs diffuse sky in the atlas. Clearcoat and
          // moving street reflections remain in the linear light pass.
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.005,.014,.020),pane.x*(1.-.21*vWear.y));
     }
     roughnessFactor=mix(roughness,.115,pane.x)+vWear.y*.32+coatRoughness;
     if(doorCard){
       roughnessFactor=mix(.73,.24,pane.x);
       diffuseColor.a=mix(1.,.235,pane.x);
     }
   `).replace('#include <lights_physical_fragment>',`
     #include <lights_physical_fragment>
     // Preserve Three's normal-derivative filtering on highlights smaller
     // than a pixel, especially along pillars and distant wheel arches.
     material.clearcoatRoughness=min(1.,mix(clearcoatRoughness,.086,pane.x)+geometryRoughness+coatRoughness+vWear.y*.28);
     material.clearcoat=mix(clearcoat-.46*vWear.y,.96,pane.x);
     if(doorCard)material.clearcoat=.12*pane.x;
     if(stamped){material.clearcoat=.18;material.clearcoatRoughness=.4;}
   `).replace('#include <lights_fragment_maps>',`
     #include <lights_fragment_maps>
     // The filtered sky has no street in it. A panel facing down the road
     // reflects asphalt and shaded shopfronts below the horizon, which is
     // what keeps red paint red instead of washing it with skylight.
     #if defined(RE_IndirectSpecular)
       float open=mix(.16,1.,smoothstep(-.12,.55,skyRay.y));
       radiance*=open;
       #ifdef USE_CLEARCOAT
         clearcoatRadiance*=open;
       #endif
     #endif
   `)
 }
 return mesh
}
const mirrorMount={van:[.03,-1.2],classic:[.02,-1.5],futura:[.02,-1.42],long:[-.0862,-.684],kapsul:[-.056,-.725],modern:[.03,-1.17],apv:[.03,-.96]}
function fitRollingStock(root,shell,front,extra,detailed,form,compact,climate,body){
 const kijang=form===fit({body:'long'}),wide=[fit({body:'kapsul'}),fit({body:'modern'}),fit({body:'apv'})].includes(form)
 const mirrors=model(kijang?'WingMirrorKijang':wide?'WingMirrorAPV':'WingMirror',null,rolling)
 mirrors.name='WingMirror'
 // Each pair bolts to the door skin at the foot of its own A-pillar.
 mirrors.position.set(0,...mirrorMount[body])
 mirrors.castShadow=detailed
 mirrors.receiveShadow=detailed
 if(detailed){
   // The glass and bezel are one exported mesh. Only the glass vertices are
   // blue, keeping the reflection in the same draw as the black housings.
   mirrors.material.onBeforeCompile=shader=>{
     const {rearView,mirrorActive}=shell.material.userData
     Object.assign(shader.uniforms,{rearView,mirrorActive})
     shader.uniforms.mirrorSize={value:kijang?new T.Vector2(.129,.096):wide?new T.Vector2(.125,.116):new T.Vector2(.102,.136)}
     shader.vertexShader='varying vec3 housing;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
       #include <begin_vertex>
       housing=position;
     `)
     shader.fragmentShader='varying vec3 housing;uniform sampler2D rearView;uniform float mirrorActive;uniform vec2 mirrorSize;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
       if(mirrorActive>.5&&vColor.b-vColor.r>.08){
         float side=sign(housing.x);
         // A convex plate compresses the whole rear view into the outer
         // strip. Reuse the street probe instead of adding two cameras.
         vec2 pane=vec2(housing.x-1.057*side,housing.y-1.434)/mirrorSize;
         vec2 glassUv=vec2(.5+.298*side,.52)+vec2(.169,.297)*pane*(.96+.14*dot(pane,pane));
         glassUv=clamp(glassUv,.005,.995);
         outgoingLight=mix(outgoingLight,texture2D(rearView,glassUv).rgb,.72);
       }
       #include <opaque_fragment>
     `)
   }
   const pivots=[]
   // Set the wheel centre from the outer sidewall, not the rim.
   // Keep the rubber tucked under the arch across different tyre sizes.
   const track=.956-.113*form.radius/(.336*form.scale[0])
   for(const side of [-1,1])for(const z of form.hubs){
     pivots.push({x:side*track,y:form.radius/form.scale[1],z,a:-Math.PI/2,turn:side===-1?Math.PI:0})
   }
   // The steel stock wheel and the engraved wheel share the 336 mm jig.
   const wheels=compact?model('DeliveryWheel',pivots,stock):model('RollingWheel',pivots,rolling)
   if(!compact)wheels.geometry=stockRim(wheels.geometry,body,form.radius)
   wheels.name='RollingWheel'
   wheels.instanceMatrix.setUsage(T.DynamicDrawUsage)
   brightwork(wheels,true,climate)
   if(form===fit({body:'van'}))wheels.material.color.setHex(0xb3b1a9)
   root.add(wheels)
   const [sx,sy,sz]=form.scale
   const basis=new T.Matrix4().makeScale(form.radius/(.336*sx),form.radius/(.336*sy),form.radius/(.336*sz))
   const matrix=new T.Matrix4()
   for(const [i,p] of pivots.entries()){
     matrix.makeRotationY(p.turn).multiply(basis)
     matrix.setPosition(p.x,form.radius/sy,p.z);wheels.setMatrixAt(i,matrix)
   }
   root.userData.wheels={mesh:wheels,pivots,matrix,radius:form.radius,basis,y:form.radius/sy}
   if(!compact&&climate?.wet)root.userData.wheels.proxy=geometry('DeliveryWheel',stock)
 }
 root.add(mirrors)
}
export function van(car,detailed=false,quality={}){
 const compact=quality.player===false&&['low','balanced'].includes(quality.tier)
 const root=new T.Group(),signs=new Batch()
 const classic=['classic','futura'].includes(car.body),long=['long','kapsul'].includes(car.body),modern=['modern','apv'].includes(car.body),traffic=car.body==='traffic'
 const form=fit(car)
 root.scale.fromArray(form.scale)
 const red=classic||long
 const extra=long?-.08:0,front=classic?-.19:long?.48:car.body==='apv'?.15:0
 const plate=cars.findIndex(c=>c.id===car.id)
 const {paint,hardware}=bodyBuffers(car,detailed)
 if(!traffic){
   for(const s of [-1,1]){
     const rear=glow('#ff3818',.34,.14)
     ;(root.userData.lamps??=[]).push(rear)
     rear.position.set(s*(long?.875:.831),long?.744:.794,2.135);root.add(rear)
     if(!compact||quality.tier!=='low'){
       const head=glow('#ffedba',.59,.19)
       head.position.set(s*(long?.675:.71),long?.788:.82,-2.23)
       root.add(head)
     }
   }
   if(car.body==='long')for(const s of [-1,1]){
     label(signs,car.id,0,form.height+.122,.014+s*.126,.241,.126,'#faf4dc',s<0?Math.PI:0)
   }
   if(car.body==='modern'){
     label(signs,destination(car),0,form.height+.086,-.681,1.065,.119,'#ffffff',Math.PI)
   }
   if(car.body==='classic'||car.body==='van')for(const s of [-1,1]){
     const blue=car.body==='van'
     label(signs,car.id,0,form.height+(blue?.118:.143),blue?-.23+s*.109:-.68+s*.142,blue?.177:.272,blue?.09:.158,'#fff4ca',s<0?Math.PI:0)
   }
 }
 const shell=bodyPaint(paint,car,red,detailed,quality.climate)
 if(!hardware.attributes.normal)hardware.computeVertexNormals()
 const panels=new T.Mesh(hardware,new T.MeshPhongMaterial({side:T.DoubleSide,vertexColors:true,shininess:18,specular:0x202328}))
 panels.castShadow=panels.receiveShadow=detailed
 root.add(shell,panels)
 fitRollingStock(root,shell,front,extra,detailed,form,compact,quality.climate,car.body)
 if(detailed){
   const k02=car.body==='long'
   const bumper=k02?model('Bumper02',null,optics):model('Bumper-'+car.body,null,coachlights)
   bumperFinish(bumper,enamelOf(car)||car.color)
   root.add(bumper)
   root.userData.bumper=bumper
   const cabin=model('Cabin',null,cabinKit)
   cabin.material.side=T.DoubleSide
   cabin.material.specular.setHex(0x101010)
   // Daylight reaches the cabin from the windows and open step. Keep the
   // floor, inner roof and recesses off the exterior exposure.
   if(!cabin.geometry.userData.shaded){
     const {position,color}=cabin.geometry.attributes
     for(let i=0;i<position.count;i++){
       const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
       const window=T.MathUtils.smoothstep(y,.57,1.26)*(1-T.MathUtils.smoothstep(y,1.55,1.96))
       const doorway=Math.max(0,1-Math.abs(z-.07)*1.49)*Math.max(0,-x)
       const exposure=.31+.45*window+.23*doorway
       color.setXYZ(i,color.getX(i)*exposure,color.getY(i)*exposure,color.getZ(i)*exposure)
     }
     cabin.geometry.userData.shaded=true
   }
   // Approximate one warm dome light in cabin space. This reaches the
   // inner rails and backs of the seats without lighting the road or
   // introducing a set of moving point lights for each vehicle.
   if(quality.climate?.night){
     cabin.material.customProgramCacheKey=()=>'cabin-lamp'
     cabin.material.onBeforeCompile=shader=>{
       shader.vertexShader='varying vec3 toDome;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
         #include <begin_vertex>
         toDome=vec3(0.,1.88,.39)-position;
       `)
       shader.fragmentShader='varying vec3 toDome;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
         float bulb=1./(.37+dot(toDome,toDome));
         float lit=smoothstep(-.18,.27,toDome.y);
         outgoingLight+=vec3(1.,.486,.17)*lit*bulb*(diffuseColor.rgb*3.8+.012);
         #include <opaque_fragment>
       `)
     }
   }
   cabin.castShadow=false
   if(form.cabin){cabin.scale.fromArray(form.cabin);cabin.position.fromArray(form.cabin,3)}
   fitCabin(cabin,car,quality)
   root.add(cabin)
   if(car.body==='van'||k02){
     const kit=k02?optics:lightKit,suffix=k02?'02':'01'
     const hatch=model('Hatch'+suffix,null,kit),nose=model('Fascia'+suffix,null,kit)
     for(const assembly of [hatch,nose]){
       brightwork(assembly,false,quality.climate,plate)
     }
     root.add(hatch,nose);root.userData.hatch=hatch;root.userData.nose=nose
   }else{
     const nose=model(car.body,null,coachlights)
     nose.name='Fascia-'+car.body
     brightwork(nose,false,quality.climate,plate,modern?car.roof:car.color)
     root.add(nose)
     root.userData.nose=nose
     if(!classic){
       const hatch=model('Hatch-'+car.body,null,coachlights)
       brightwork(hatch,false,quality.climate,plate)
       root.add(hatch)
       root.userData.hatch=hatch
     }
   }
 }
 if(signs.pos.length)root.add(signs.mesh(lettering()))
 const track=.956-.113*form.radius/(.336*form.scale[0])
 const shadow=contactPatch(car.body,2.85,5.52,form.hubs.map(z=>[track,z]))
 root.add(shadow);root.userData.contact=shadow
 root.userData.paint=shell.material
 if(detailed&&quality.player===false)prepareDetail(root,geometry('DeliveryWheel',stock))
 return root
}
export function dispose(group){
 group.traverse(o=>{if(o.isMesh||o.isSprite){if(!o.isSprite&&!o.geometry.userData.shared)o.geometry.dispose();if(o.isInstancedMesh)o.dispose();o.material.dispose()}})
 group.clear()
}
export function sedan(i,quality={}){
 const tier=typeof quality==='string'?quality:quality.tier
 const car=civilian([3,5,8].includes(i)?avanza(i,texture,quality.outing):commercial(i,texture,quality.outing),i,tier==='low'||tier==='balanced',quality.climate,quality)
 if(tier)prepareDetail(car)
 return car
}
export function pickup(){
 const group=new T.Group(),b=new Batch()
 const a=[.15,2.64,0],c=[-.67,1.42,0],d=[-.07,1.42,0],e=[-.24,.61,0],f=[.7,1.89,0],g=[-.03,1.89,0]
 b.quad(a,c,d,g,'#52efff',2);b.quad(e,f,g,d,'#27cdff',2)
 const aura=glow('#00daff',4.7,.92);aura.position.y=1.6
 const ring=new T.Mesh(new T.TorusGeometry(1.23,.056,5,28),new T.MeshBasicMaterial({color:0x52efff}))
 ring.position.y=1.62;group.add(ring,b.mesh(),aura)
 return group
}
