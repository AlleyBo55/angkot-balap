import * as T from 'three'
import {model} from './models.js'
import {contactPatch} from './vehicleSurfaces.js'
import {trafficVariant} from './vehicleVariant.js'
import kit from './avanza-meshes.json'
import {cars} from './sim.js'
import {plateInk,plateCell,plateSheet} from './plates.js'

let details
function maps(texture){
 if(details)return
 // Three sets of Indonesian plates, chromed emblems and tailgate lettering.
 details=texture(512,512,g=>{
   g.textAlign='center';g.textBaseline='middle'
   for(let j=0;j<3;j++){
     const y=j*128
     g.fillStyle='#131519';g.fillRect(0,y,512,128)
     g.strokeStyle='#cacdd1';g.lineWidth=3;g.strokeRect(7,y+6,498,116)
     g.fillStyle='#f2f3ef';g.font='bold 83px Arial'
     g.fillText(['B 1386 KFA','B 1725 JRX','B 1657 KTA'][j],256,y+49,468)
     g.font='bold 28px Arial';g.fillText(['07 • 27','08 • 27','02 • 27'][j],256,y+101)
   }
   g.font='italic bold 42px Arial';g.shadowColor='black';g.shadowBlur=4;g.shadowOffsetY=3
   g.fillText('AVANZA',128,448,230)
   g.font='bold 42px Arial';g.fillText('1.3 G',430,448,133)
   g.fillStyle='#232632';g.strokeStyle='#e1e3e6';g.lineWidth=6
   for(const [x,y,rx,ry] of [[301,448,47,31],[301,448,11,29],[301,435,38,11]]){
     g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2)
     if(rx===47)g.fill()
     g.stroke()
   }
 })
 details.anisotropy=4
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
       *smoothstep(.78,1.98,abs(position.z))*(1.-smoothstep(.73,1.64,position.y));
     transformed.z-=sign(position.z)*fold*(.203+.042*sin(32.*position.y+position.x*8.));
     transformed.y+=fold*.053*sin(13.*position.x+12.*position.z);
   `)
   shader.fragmentShader=common+`
     uniform sampler2D names;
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
     if(p.z>1.92&&abs(p.x)<.587&&abs(p.y-.995)<.058){
       // Keep each badge inside its own part of the atlas, with
       // a gutter around the left edge of the centre emblem.
       float u=p.x<-.26?(p.x+.56)/.614:p.x>.34?.70+(p.x-.34)/.82:.588+p.x*1.68;
       if((p.x<-.26&&p.x>-.56)||p.x>.34||abs(p.x)<.062){
         vec2 scale=vec2(p.x<-.26?1.629:p.x>.34?1.22:1.68,1.64);
         vec4 emblem=textureGrad(names,vec2(u,.125+(p.y-.995)*1.64),dx*scale,dy*scale);
         diffuseColor.rgb=mix(diffuseColor.rgb,emblem.rgb,emblem.a);
       }
     }
     diffuseColor.rgb*=1.-fold*.52;
   `)
 }
}

export function avanza(i,texture,outing=0){
 maps(texture)
 const root=new T.Group(),body=model('AvanzaG',null,kit)
 const uniforms={crush:{value:new T.Vector4(0,0,0,0)},odometer:{value:0},
   names:{value:details},flake:{value:trafficVariant(i,outing).flake},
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
 root.userData.contact=contact
 root.userData.paint=body.material
 root.add(body,wheels,contact)
 return root
}
