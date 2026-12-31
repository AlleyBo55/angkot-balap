import * as T from 'three'
import {cars} from './sim.js'

// Front and rear optical centres on the Blender body jigs, plus a few
// centimetres of clearance over each lens. The chassis supplies scale.
export const lights={
 van:     [.669,.859,-2.170, .892,.812,2.103],
 classic: [.684,.783,-2.194, .847,.792,2.076],
 futura:  [.686,.783,-2.162, .632,.409,2.238],
 long:    [.682,.758,-2.190, .887,.735,2.141],
 kapsul:  [.682,.783,-2.214, .856,.759,2.095],
 modern:  [.669,.827,-2.202, .854,.818,2.107],
 apv:     [.669,.827,-2.169, .852,.819,2.084],
 DieselCab:[.692,.881,-3.015, .713,.704,2.996],
 GranMax:  [.536,.806,-2.028, .734,.810,2.004],
 RoofWagon:[.642,.901,-2.236, .757,1.575,1.838],
 AvanzaG:  [.552,.784,-2.018, .698,.835,2.041],
 LightCab: [.654,.802,-2.258, .681,.583,2.154]
}

// One additive batch for the whole moving fleet. A facing test in the
// vertex shader keeps foreground lamps out of both rear-view probes.
export function runningLights(scene,r,models,traffic,quality){
 if(!quality.climate?.night&&!quality.climate?.storm)return ()=>{}
 const units=[...models,...traffic].map((m,i)=>{
   const racer=i<models.length
   const q=racer?r.racers[i]:r.traffic[i-models.length]
   const body=racer?cars[q.car].body:m.children.find(c=>c.material===m.userData.paint)?.name
   // Replace the showroom halos, including the white pair which would
   // otherwise remain on after a head-on collision.
   if(racer)for(const child of m.children)if(child.isSprite&&child.position.z<0)child.visible=false
   return {m,q,centres:lights[body],racer}
 })
 const reach=quality.tier==='low'?125:198
 const geometry=new T.InstancedBufferGeometry(),quad=new T.PlaneGeometry()
 geometry.setIndex(quad.index)
 geometry.setAttribute('position',quad.attributes.position)
 const attr=()=>new T.InstancedBufferAttribute(new Float32Array(units.length*16),4).setUsage(T.DynamicDrawUsage)
 const lamp=attr(),aim=attr()
 geometry.setAttribute('lamp',lamp)
 geometry.setAttribute('aim',aim)
 const material=new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   uniforms:{reach:{value:reach}},
   vertexShader:`
     attribute vec4 lamp,aim;
     uniform float reach;
     varying vec2 coord;
     varying float gain,front;
     void main(){
       vec4 eye=viewMatrix*vec4(lamp.xyz,1.);
       float dist=max(.01,-eye.z);
       float facing=dot(aim.xyz,normalize(cameraPosition-lamp.xyz));
       front=lamp.w;
       gain=aim.w*smoothstep(.035,.60,facing)*(1.-smoothstep(.61*reach,reach,dist));
       coord=position.xy*2.;
       // A modest minimum angular size keeps distant pairs legible.
       float size=mix(.47,1.12,front)+dist*.004;
       eye.xy+=position.xy*size*step(.001,gain);
       gl_Position=projectionMatrix*eye;
     }`,
   fragmentShader:`
     varying vec2 coord;
     varying float gain,front;
     void main(){
       float radius=length(coord);
       float bloom=max(0.,1.-radius);
       // A rear combination lens is a tall fluted strip. Keep the
       // neighbouring sheet metal out of its core, particularly in chase.
       float lens=1.-smoothstep(.032,.241,length(coord*mix(vec2(1.33,.78),vec2(.85,1.2),front)));
       float glint=front*max(0.,1.-13.*abs(coord.y))*(1.-smoothstep(.14,.92,abs(coord.x)));
       vec3 tint=mix(vec3(4.6,.078,.011),vec3(5.1,4.1,3.24),front);
       gl_FragColor=vec4(tint,gain*(lens+.49*bloom*bloom*bloom+.13*glint));
     }`
 })
 const bank=new T.Mesh(geometry,material)
 bank.name='Night running lights'
 bank.visible=false
 bank.renderOrder=2
 bank.frustumCulled=false
 scene.add(bank)
 const point=new T.Vector3(),normal=new T.Vector3()
 return ()=>{
   let n=0
   for(const {m,q,centres,racer} of units){
     if(!m.visible||!centres)continue
     // pose() switches the daytime stop bulbs back on every frame.
     if(m.userData.lamps)for(const bulb of m.userData.lamps)bulb.visible=false
     if(Math.abs(q.d-r.racers[0].d)>reach)continue
     m.updateMatrix()
     for(let end=0;end<2;end++){
       const fixture=end?m.userData.hatch:m.userData.nose
       fixture?.updateMatrix()
       const k=end*3,dir=end?1:-1
       normal.set(0,0,dir)
       if(fixture)normal.transformDirection(fixture.matrix)
       normal.transformDirection(m.matrix)
       for(let i=0;i<2;i++){
         const damage=q.crush[2*end+i]
         if(damage>=.58)continue
         point.set((2*i-1)*centres[k],centres[k+1],centres[k+2])
         if(fixture)point.applyMatrix4(fixture.matrix)
         else point.z-=dir*damage*(racer?.12:.17)
         point.applyMatrix4(m.matrix)
         lamp.setXYZW(n,point.x,point.y,point.z,1-end)
         aim.setXYZW(n++,normal.x,normal.y,normal.z,(end?.64:1)*(1.-damage*.78))
       }
     }
   }
   geometry.instanceCount=n
   bank.visible=n>0
   if(n)lamp.needsUpdate=aim.needsUpdate=true
 }
}
