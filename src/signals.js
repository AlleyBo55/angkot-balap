import {cars} from './sim.js'
import * as T from 'three'
import {lights} from './nightTraffic.js'

// Local lamp centres in metres. Attach to the moving tailgate, not the road.
const truck=[.713,.704,2.966],blind=[.738,.834,1.946],mpv=[.698,.86,1.95]
// The wagon has a stepped lens on a sloping pillar. The indicator sits
// below the red lens, farther out and a little closer to the bumper.
const wagon=lights.RoofWagon.slice(3),wagonAmber=[.780,1.371,1.902],pickup=[.681,.583,2.115]
const stock=[truck,blind,wagon,mpv,truck,mpv,wagon,pickup,mpv]
const futura=[.632,.409,2.185]
const city=[.831,.794,2.135],utility=[.875,.744,2.135]

// One camera-facing batch for all stop lamps and amber turn indicators,
// shared by the main camera and both live reflection probes.
export function signals(scene,r,models,traffic){
 const geometry=new T.InstancedBufferGeometry(),quad=new T.PlaneGeometry(1,1)
 geometry.setIndex(quad.index)
 geometry.setAttribute('position',quad.attributes.position)
 const size=3*(traffic.length+models.length)
 const origins=new T.InstancedBufferAttribute(new Float32Array(size*4),4).setUsage(T.DynamicDrawUsage)
 geometry.setAttribute('lamp',origins)
 const mat=new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   vertexShader:`
     attribute vec4 lamp;
     varying vec2 coord;
     varying float intensity;
     varying float amber;
     void main(){
       coord=position.xy*2.;
       amber=step(.5,lamp.w);
       vec4 centre=viewMatrix*vec4(lamp.xyz,1.);
       intensity=1.-smoothstep(36.,160.,-centre.z);
       centre.xy+=position.xy*mix(.54,.41,amber);
       gl_Position=projectionMatrix*centre;
     }`,
   fragmentShader:`
     varying vec2 coord;
     varying float intensity;
     varying float amber;
     void main(){
       float r=length(coord);
       float bloom=.59*pow(max(0.,1.-r),3.);
       float core=1.-smoothstep(.14,.26,length(coord*vec2(.91,1.32)));
       vec3 hue=mix(vec3(1.6,.012,.004),vec3(1.83,.58,.027),amber);
       gl_FragColor=vec4(hue,intensity*(bloom+core));
     }`
 })
 const bank=new T.Mesh(geometry,mat)
 bank.name='Stop lamps and indicators'
 bank.renderOrder=3
 bank.frustumCulled=false
 scene.add(bank)
 const point=new T.Vector3()
 let n
 function render(m,q,centre){
   if(!m.visible||(!q.braking&&!q.signal)||Math.abs(q.d-r.racers[0].d)>162)return
   m.updateMatrix()
   for(let i=0;i<2;i++){
     if(q.crush[i+2]>.58)continue
     const side=i*2-1
     const dz=centre===wagon?-.17*q.crush[i+2]:.053
     if(q.braking){
       point.set(centre[0]*side,centre[1],centre[2]+dz).applyMatrix4(m.matrix)
       origins.setXYZW(n++,point.x,point.y,point.z,0)
     }
     if(q.signal===side&&r.t% .72<.38){
       if(centre===wagon)point.set(wagonAmber[0]*side,wagonAmber[1],wagonAmber[2]+dz)
       else if(centre===futura)point.set(.954*side,.409,2.179)
       else point.set(centre[0]*side,centre[1]+.136,centre[2]+dz)
       point.applyMatrix4(m.matrix)
       origins.setXYZW(n++,point.x,point.y,point.z,1)
     }
   }
 }
 return ()=>{
   n=0
   for(let i=1;i<models.length;i++){
     const q=r.racers[i]
     render(models[i],q,cars[q.car]?.body==='futura'?futura:q.halfLength>2.14?utility:city)
   }
   for(let i=0;i<traffic.length;i++)render(traffic[i],r.traffic[i],stock[i])
   geometry.instanceCount=n
   bank.visible=n>0
   if(n)origins.needsUpdate=true
 }
}
