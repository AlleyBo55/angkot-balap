import * as T from 'three'

// Soft forward scatter in wet air. One instanced draw per district with
// depth testing against the actual scene. Derive positions from the lamp
// hardware so the glow cannot detach on the sloping approaches.
export function lampHaze(group,air){
 const frame=new T.Matrix4(),lens=new T.Vector3()
 const bulbs=group.userData.ceiling||[],tones=[]
 for(let i=0;i<bulbs.length;i+=4)tones.push(.61,.78,.89)
 for(const o of group.children){
   const curved=o.name==='SummareconLamp'
   if(!curved&&o.name!=='Lamp')continue
   for(let i=0;i<o.count;i++){
     o.getMatrixAt(i,frame)
     lens.set(curved?1.53:2.19,curved?9.87:7.93,0).applyMatrix4(frame)
     bulbs.push(lens.x,lens.y,lens.z,curved?10.96:7.93)
     if(air.horror)tones.push(.73,.19,.08)
     else if(curved)tones.push(.64,.86,1)
     else tones.push(1,.59,.26)
   }
 }
 if(!bulbs.length)return
 const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
 g.setAttribute('bulb',new T.InstancedBufferAttribute(new Float32Array(bulbs),4))
 g.setAttribute('tone',new T.InstancedBufferAttribute(new Float32Array(tones),3))
 g.instanceCount=bulbs.length/4
 g.boundingSphere=new T.Box3().setFromBufferAttribute(g.attributes.bulb).getBoundingSphere(new T.Sphere())
 g.boundingSphere.radius+=12
 const material=new T.ShaderMaterial({
   depthWrite:false,transparent:true,blending:T.AdditiveBlending,
   uniforms:{amount:{value:air.mist?1.12:.44+.56*(air.wet||0)},
     rainTime:air.rainClock??{value:0},rain:{value:air.rainClock?air.wet:0}},
   vertexShader:`
     attribute vec4 bulb;
     attribute vec3 tone;
     varying vec2 offset;
     varying vec3 tint;
     varying float height,phase;
     void main(){
       height=bulb.w;
       phase=fract(dot(bulb.xz,vec2(.123,.281)));
       offset=vec2(position.x*7.4,2.5+(position.y-.5)*(height+2.5));
       // Keep the shaft aligned with gravity as the chase camera pitches.
       vec3 right=normalize(vec3(viewMatrix[0].x,0.,viewMatrix[2].x));
       vec3 pos=bulb.xyz+offset.x*right+vec3(0.,offset.y,0.);
       vec4 pt=modelViewMatrix*vec4(pos,1.);
       tint=tone*(.87+.22*phase)*(1.-smoothstep(38.,160.,-pt.z));
       gl_Position=projectionMatrix*pt;
     }`,
   fragmentShader:`
     uniform float amount,rainTime,rain;
     varying vec2 offset;
     varying vec3 tint;
     varying float height,phase;
     void main(){
       float d=dot(offset,offset);
       float r=clamp(-offset.y/height,0.,1.);
       float scatter=(1.-smoothstep(.16,5.7,d))*(.053+1.7/(1.+27.*d));
       float edge=abs(offset.x)/(.21+3.45*r);
       float cone=.148*(1.-smoothstep(.21,1.,edge))*smoothstep(.0,.04,r)*
                   (1.-.72*r)*(1.-smoothstep(.73,1.,r));
       float coverage=1.-smoothstep(.018,.105,fwidth(offset.x));
       if(rain>0.&&cone>.001){
         // Only droplets inside the illuminated volume catch the fixture.
         vec2 cells=vec2(6.9*offset.x+.81*offset.y+phase,2.15*offset.y+rainTime*19.);
         vec2 local=fract(cells)-.5;
         vec2 n=fract(floor(cells)*vec2(.5731,.1337));
         float hit=step(.87,fract(n.x*7.73+n.y*13.9));
         float drop=(1.-smoothstep(.0,.14,abs(local.x)))*(1.-smoothstep(.0,.36,abs(local.y)));
         cone*=1.+rain*coverage*hit*drop*5.;
       }
       gl_FragColor=vec4(tint*amount*(scatter+cone),1.);
     }`
 })
 group.userData.streetBulbs=g.attributes
 const mist=new T.Mesh(g,material)
 mist.name='Lamp haze'
 group.add(mist)
}
