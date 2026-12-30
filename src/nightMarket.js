import * as T from 'three'
import {Batch} from './graphics.js'

// OSM node in roadSurvey -> approach side, KartaView frame and visible
// fascia. The same node can appear on two routes. Opposite approaches
// need independent evidence. No matching entry means no extra lighting.
const signs={
 7428917570:[-1,950264770,'Kimia Farma'],
 12251598701:[1,806643534,'Indomaret'],
 9671484931:[-1,951764142,'Indomaret'],
 9787482277:[1,951764274,'Alfamart'],
 9742871832:[-1,951764858,'Indomaret'],
 9742871833:[1,951765402,'Alfamart'],
 9671527964:[-1,827237338,'Kimia Farma'],
 9742871825:[-1,951762838,'Indomaret'],
 9742871830:[1,951763814,'Indomaret'],
 9052450765:[-1,813201590,'Alfamart']
}
export function observedShop({id,x,name}){
 const record=signs[id]
 if(!record||record[0]!==Math.sign(x)||!name.includes(record[2]))return
 return {photo:record[1],title:record[2]}
}

// Redraw the observed bands and plain lettering in the existing road
// sign atlas. No photographed pixels, logos, prices or guessed services.
export function paintShop(g,title){
 const blue='#1b4184',red='#b82f27',paper='#ede9d9',gold='#f1be35'
 const bar=(y,h,c)=>{g.fillStyle=c;g.fillRect(0,y,512,h)}
 if(title==='Indomaret'){
   bar(0,60,red);bar(60,50,blue);bar(110,50,gold)
   g.fillStyle=paper;g.fillRect(49,24,414,110)
 }else if(title==='Alfamart'){
   bar(0,160,red);g.fillStyle=paper;g.fillRect(12,11,488,137)
   g.fillStyle=gold;g.fillRect(12,117,488,31)
 }else{
   bar(0,160,blue);bar(121,26,'#de672a')
 }
 g.font='italic 900 86px Arial'
 g.textAlign='center'
 g.fillStyle=title==='Kimia Farma'?paper:'#0a2358'
 g.fillText(title,256,title==='Indomaret'?109:94,title==='Indomaret'?390:429)
}

// These daylight observations establish a sign's location and colours.
// Intensity and soft scattering on wet surfaces are night approximations.
export function marketGlow(group,road,air,d,offset,y,photo,tone){
 if(!air?.night)return 1
 const {x,z,a}=road.at(d,offset),side=Math.sign(offset)
 const color=new T.Color(tone)
 if(air.horror)color.multiplyScalar(.31)
 const beams=group.userData.shopBeams??=[]
 beams.push({x,y,z,color,photo,yaw:-a+(side>0?Math.PI:0)})
 return air.horror?.7:air.city?2.6:2.18
}

// Additive, depth-tested light footprints. One transparent draw for all
// lit panels in a district. No runtime lights.
function lightMesh(batch,air){
 const material=new T.ShaderMaterial({
   vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   side:T.DoubleSide,forceSinglePass:true,
   uniforms:{rainTime:air.rainClock??{value:0},wet:{value:air.rainClock?air.wet:0}},
   vertexShader:`
     varying vec2 mark;
     varying vec3 lightColor;
     void main(){
       vec4 pt=modelViewMatrix*vec4(position,1.);
       lightColor=color*(1.-smoothstep(36.,139.,-pt.z));
       mark=uv;
       gl_Position=projectionMatrix*pt;
     }`,
   fragmentShader:`
     uniform float rainTime,wet;
     varying vec2 mark;
     varying vec3 lightColor;
     void main(){
       float x=fract(mark.x)*2.-1.,t=mark.y;
       float a=1.-smoothstep(.0,1.,abs(x));
       float mask=a*(1.-t)*(1.-t);
       if(mark.x>2.){
         float sparkle=0.;
         if(wet>.0){
           vec2 cell=vec2(27.*x,10.*t-6.*rainTime);
           vec2 local=fract(cell)-.5;
           vec2 n=fract(floor(cell)*vec2(.1437,.8632));
           float rare=step(.94,fract(32.*n.x+n.y));
           sparkle=rare*(1.-smoothstep(.01,.14,abs(local.x)))*(1.-smoothstep(.05,.41,abs(local.y)));
         }
         mask*=smoothstep(.0,.08,t)*(1.+sparkle*wet*6.);
       }
       gl_FragColor=vec4(lightColor,mask);
     }`
 })
 const m=new T.Mesh(batch.geometry(),material)
 m.name='Market light'
 return m
}
export function nightMarket(group,air){
 const beams=group.userData.shopBeams??=[]
 if(!air?.night||!beams.length)return
 const light=new Batch(),wash=[1.001,0,1.999,1],shaft=[2.001,0,2.999,1]
 for(const {x,y,z,yaw,color} of beams){
   light.set(x,z,yaw)
   const w=2.1,far=3.4,length=y*1.75
   // Soft spill from each raised roadside panel towards the carriageway.
   light.quad([-w,.165,0],[w,.165,0],[far,.021,length],[-far,.021,length],color,.146,wash)
   light.quad([-1.18,y,0],[1.18,y,0],[far,.06,length],[-far,.06,length],color,.041,shaft)
 }
 group.add(lightMesh(light,air))
}
