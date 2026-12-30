import * as T from 'three'
import {WRECK_TIME} from './battle.js'
import {DODGE_WIDTH} from './combat.js'
import {puffGeometry,smokeTile} from './fire.js'

const tau=2*Math.PI
const noise=i=>{const f=Math.sin(i*23.413+1.6)*57842.172;return f-Math.floor(f)}
const fade=t=>Math.max(0,1-t)
const random=new Float32Array(160),cos=new Float32Array(64),sin=new Float32Array(64)
for(let i=0;i<random.length;i++)random[i]=noise(i)
for(let i=0;i<cos.length;i++){cos[i]=Math.cos(i*2.4);sin[i]=Math.sin(i*2.4)}

// One draw for drifting smoke, one for hot particles. Particle age is taken
// from the race clock, so pause, frame rate and replays all use the same wake.
function layer(group,hot){
 const geo=puffGeometry()
 function buffer(name,n){
   const a=new T.InstancedBufferAttribute(new Float32Array((hot?120:56)*n),n)
   a.setUsage(T.DynamicDrawUsage)
   geo.setAttribute(name,a)
   return a
 }
 const origin=buffer('origin',4),shape=buffer('shape',3),tint=buffer('tint',4)
 const flow=hot?buffer('flow',4):null
 const material=new T.ShaderMaterial({
   transparent:true,depthWrite:false,
   defines:hot?{HOT:1}:{},
   uniforms:{puff:{value:smokeTile()}},
   blending:hot?T.AdditiveBlending:T.NormalBlending,
   vertexShader:`
    attribute vec3 shape;
    attribute vec4 origin,tint;
    varying float vHeight;
    varying vec2 vLocal;
    varying vec4 vTint;
    #ifdef HOT
      attribute vec4 flow;
      varying float vBurn;
    #endif
    void main(){
      vLocal=uv; vTint=tint;
      float s=sin(shape.z),c=cos(shape.z);
      vec4 center=modelViewMatrix*vec4(origin.xyz,1.);
      // An incoming wake can cross the chase camera. Fade the closest
      // particles before they cover the windscreen.
      float width=max(shape.x,shape.y);
      vTint.a*=smoothstep(.48+.22*width,2.36+.69*width,-center.z);
      // Large billows just behind the player must not fill the whole
      // mirror. Never rasterize fully transparent, near-camera quads.
      float scale=min(1.,-.53*center.z/max(.001,width));
      vec2 span=shape.xy;
      #ifdef HOT
        vBurn=flow.w;
        // Project the spark's velocity into the current camera. A spark
        // headed straight at the lens should read as a dot, not a slash.
        if(dot(flow.xyz,flow.xyz)>.0001){
          vec3 velocity=mat3(modelViewMatrix)*flow.xyz;
          vec2 projected=velocity.xy+center.xy*velocity.z/max(.1,-center.z);
          float speed=length(projected);
          span.x=min(span.x,span.y+speed*.018);
          if(speed>.001){c=projected.x/speed;s=projected.y/speed;}
        }
      #endif
      vec2 offset=mat2(c,s,-s,c)*(position.xy*span)*scale;
      // The expanding billboards cross the asphalt. Feather their last
      // few centimetres in world space to avoid a hard horizontal cut.
      vHeight=(origin.w+dot(offset,modelViewMatrix[1].xy))/max(.11,.22*width);
      center.xy+=offset;
      gl_Position=vTint.a<.009?vec4(2.,2.,2.,1.):projectionMatrix*center;
    }`,
   fragmentShader:`
    varying float vHeight;
    varying vec2 vLocal;
    varying vec4 vTint;
    uniform sampler2D puff;
    #ifdef HOT
      varying float vBurn;
    #endif
    void main(){
      vec3 cloud=texture2D(puff,vLocal).rgb;
      vec3 tint=vTint.rgb;
      #ifdef HOT
        // Dense hot pockets burn through an uneven soot shell. The
        // initial core and the finest sparks retain a soft glow kernel.
        float heat=.37*cloud.r+.63*cloud.g;
        float a=mix(cloud.b,cloud.r*smoothstep(.28,.72,heat),vBurn);
        vec3 coals=vec3(.58,.073,.02),white=vec3(1.23,1.72,2.4);
        tint*=mix(vec3(1.),mix(coals,white,smoothstep(.45,.9,heat)),vBurn);
      #else
        float a=cloud.r;
        tint*=.52+.97*cloud.g;
      #endif
      gl_FragColor=vec4(tint,vTint.a*a*smoothstep(.0,1.,vHeight));
      #include <colorspace_fragment>
    }`
 })
 const mesh=new T.Mesh(geo,material)
 mesh.name=hot?'Rocket flash':'Rocket smoke'
 mesh.visible=false
 mesh.frustumCulled=false
 mesh.renderOrder=hot?6:5
 group.add(mesh)
 let n=0
 function add(x,y,z,w,h,turn,r,g,b,a,floor=0,burn=0,vx=0,vy=0,vz=0){
   if(a<.009||n>=origin.count)return
   origin.setXYZW(n,x,y,z,y-floor)
   shape.setXYZ(n,w,h,turn)
   if(flow)flow.setXYZW(n,vx,vy,vz,burn)
   tint.setXYZW(n++,r,g,b,a)
 }
 add.flush=()=>{
   mesh.visible=n>0
   geo.instanceCount=n
   if(n)origin.needsUpdate=shape.needsUpdate=tint.needsUpdate=true
   if(n&&flow)flow.needsUpdate=true
   n=0
 }
 return add
}

// One road-conforming strip. Its borders coincide with the dodge test in
// combat.js. Only paint an escape arrow where the driver can clear the lock.
function hazard(group,r,reduced){
 const point={x:0,z:0,a:0}
 const rows=23
 const geometry=new T.BufferGeometry(),indices=[]
 const points=new T.BufferAttribute(new Float32Array(rows*6),3).setUsage(T.DynamicDrawUsage)
 const uv=new T.BufferAttribute(new Float32Array(rows*4),2).setUsage(T.DynamicDrawUsage)
 for(let i=2;i<rows*2;i+=2)indices.push(i-2,i-1,i,i,i-1,i+1)
 geometry.setIndex(indices)
 geometry.setAttribute('position',points)
 geometry.setAttribute('uv',uv)
 const uniforms={edge:{value:DODGE_WIDTH},exits:{value:new T.Vector2()},urgency:{value:0},phase:{value:0}}
 const material=new T.ShaderMaterial({
   uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
   vertexShader:`
     varying vec2 road;
     void main(){
       road=uv;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,
   fragmentShader:`
     varying vec2 road;
     uniform vec2 exits;
     uniform float edge,urgency,phase;
     void main(){
       float x=abs(road.x)-edge;
       float aa=max(.012,fwidth(road.x)*.72);
       float stripe=1.-smoothstep(.039,.083+aa,abs(x));
       float red=1.-smoothstep(-aa,aa,x);
       float margin=1.-smoothstep(.0,.45,abs(x));
       float band=abs(fract((road.y+.64*abs(road.x))/4.)-.5);
       float hatching=1.-smoothstep(.07,.132,band);
       float lane=red*(.19+.11*urgency+.12*hatching)+margin*.19;
       // Double chevrons point away from the locked lane, not down it.
       float across=abs(mod(road.y+4.,8.)-4.);
       float tip=x+.49*across-.86-.11*phase;
       float distanceToV=min(abs(tip),abs(tip-.49));
       float arrow=(1.-smoothstep(.065,.121+aa,distanceToV))*(1.-smoothstep(1.24,1.6,across));
       arrow*=road.x<0.?exits.x:exits.y;
       vec3 color=mix(vec3(.78,.006,.014),vec3(1.72,.042,.014),stripe);
       color=mix(color,vec3(1.55,.76,.28),arrow);
       float alpha=max(arrow,max(lane,stripe*.93));
       alpha*=smoothstep(-6.,-3.,road.y)*(1.-smoothstep(26.,38.,road.y));
       gl_FragColor=vec4(color,alpha);
       #include <colorspace_fragment>
     }`
 })
 const mesh=new T.Mesh(geometry,material)
 mesh.name='Klakson dodge lane'
 mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=1
 group.add(mesh)
 return incoming=>{
   mesh.visible=!!incoming
   if(!incoming)return
   const p=r.racers[0],bound=p.bound??6.2,x=incoming.x
   const low=Math.max(-7.15,x-DODGE_WIDTH-1.72),high=Math.min(7.15,x+DODGE_WIDTH+1.72)
   const progress=T.MathUtils.clamp((r.t-incoming.time)/incoming.duration,0,1)
   uniforms.urgency.value=progress
   uniforms.phase.value=reduced?0:Math.sin(progress*16)
   uniforms.exits.value.set(+(x-DODGE_WIDTH>=-bound),+(x+DODGE_WIDTH<=bound))
   for(let i=0;i<rows;i++){
     const forward=i*2-6,loc=r.track.at(p.d+forward,0,point)
     const dx=-Math.sin(loc.a),dz=Math.cos(loc.a)
     const y=(loc.y??0)+.041
     points.setXYZ(2*i,loc.x+low*dx,y,loc.z+low*dz)
     points.setXYZ(2*i+1,loc.x+high*dx,y,loc.z+high*dz)
     uv.setXY(2*i,low-x,forward)
     uv.setXY(2*i+1,high-x,forward)
   }
   points.needsUpdate=uv.needsUpdate=true
 }
}

function projectile(){
 // One vertex-painted rigid body, including both fins and the exhaust.
 const pos=[],norm=[],tint=[],indices=[],color=new T.Color()
 function part(geo,hex,y){
   const offset=pos.length/3
   color.setHex(hex)
   geo.translate(0,y,0)
   pos.push(...geo.attributes.position.array)
   norm.push(...geo.attributes.normal.array)
   for(let i=0;i<geo.attributes.position.count;i++)tint.push(color.r,color.g,color.b)
   for(let i=0;i<geo.index.count;i++)indices.push(offset+geo.index.array[i])
   geo.dispose()
 }
 part(new T.CylinderGeometry(.13,.14,1,12),0xeeeeea,0)
 part(new T.ConeGeometry(.13,.37,12),0xe32e0a,.685)
 part(new T.CylinderGeometry(.117,.16,.17,12),0x262732,-.58)
 part(new T.CylinderGeometry(.166,.159,.033,12),0x929392,-.663)
 part(new T.CylinderGeometry(.124,.124,.017,12),0x571c0d,-.684)
 part(new T.CylinderGeometry(.138,.138,.093,12),0xffad19,.29)
 part(new T.CylinderGeometry(.14,.14,.026,12),0x292c2c,.206)
 for(let i=0;i<2;i++){
   const fin=new T.BoxGeometry(.63,.33,.026)
   const p=fin.attributes.position
   for(let j=0;j<p.count;j++)if(p.getY(j)>0)p.setX(j,p.getX(j)*.51)
   fin.computeVertexNormals()
   part(fin.rotateY(i*Math.PI/2),0xeb4111,-.366)
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geometry.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(tint,3))
 geometry.setIndex(indices)
 geometry.computeBoundingSphere()
 const body=new T.Mesh(geometry,new T.MeshPhongMaterial({vertexColors:true,shininess:43,specular:0x515359}))
 body.name='Roket'
 return body
}

// A feathered, broken pressure front. Fade in the existing vertex colours
// to avoid a texture fetch and an extra pass over the road.
function pressureRing(){
 const geo=new T.RingGeometry(.888,1,56,3),points=geo.attributes.position
 const rgba=new T.BufferAttribute(new Float32Array(points.count*4),4)
 const fade=[0,.37,1,0]
 for(let i=0;i<points.count;i++){
   const j=i%57%56,k=Math.floor(i/57)
   const strength=.35+.65*random[j],radius=.986+.028*random[j+42]
   points.setXY(i,radius*points.getX(i),radius*points.getY(i))
   rgba.setXYZW(i,1,k===2?1:.59,.81,fade[k]*strength)
 }
 geo.setAttribute('color',rgba)
 return new T.Mesh(geo,new T.MeshBasicMaterial({
   color:0xffae4e,vertexColors:true,blending:T.AdditiveBlending,transparent:true,
   depthWrite:false,side:T.DoubleSide,forceSinglePass:true
 }))
}

export function combatFx(scene,r,models,reduced=false,quality={}){
 const group=new T.Group()
 group.name='Rocket FX'
 group.visible=false
 const rocket=projectile(),smoke=layer(group,false),fire=layer(group,true)
 const warn=hazard(group,r,reduced)
 const wave=pressureRing()
 wave.rotation.x=-Math.PI/2
 const chips=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshPhongMaterial({color:0x392b23}),18)
 chips.instanceMatrix.setUsage(T.DynamicDrawUsage)
 chips.frustumCulled=false
 group.add(rocket,wave,chips)
 scene.add(group)
 const chip=new T.Object3D(),axis=new T.Vector3(0,1,0),direction=new T.Vector3()
 const origin={x:0,z:0,a:0},moving={x:0,z:0,a:0}
 const ringAxis=new T.Vector3(0,0,1),normal=new T.Vector3()
 function groundRing(p,offset){
   const grade=p.grade??0
   normal.set(-grade*Math.cos(p.a),1,-grade*Math.sin(p.a)).normalize()
   wave.quaternion.setFromUnitVectors(ringAxis,normal)
   wave.position.set(p.x,(p.y??0)+offset,p.z)
 }
 let low,balanced
 // Fixed-clock samples are immutable and kept for only .36s (44 ticks).
 // Reuse their world coordinates and drift phase across render frames.
 const samples=Array.from({length:64},()=>({time:-Infinity,loc:{x:0,z:0,a:0},phase:0,d:0,l:0}))
 function sample(t,d,x){
   const slot=samples[Math.round(t*120)&63]
   if(slot.time!==t||slot.d!==d||slot.l!==x){
     slot.time=t;slot.d=d;slot.l=x
     slot.loc=r.track.at(d,x,slot.loc)
     slot.phase=noise(t*120)
   }
   return slot
 }
 function fly(shot,incoming){
   const p=r.track.at(shot.d,shot.x,origin)
   const height=(p.y??0)+shot.y
   const prev=shot.trail.at(-2)
   if(prev){
     const u=sample(prev[0],prev[1],prev[2]).loc
     direction.set(p.x-u.x,height-(u.y??0)-prev[3],p.z-u.z).normalize()
   }else direction.set(Math.cos(p.a),p.grade??0,Math.sin(p.a)).normalize()
   rocket.position.set(p.x,height,p.z)
   const near=incoming?Math.min(1,Math.abs(r.racers[0].d-shot.d-6)/4):1
   const size=incoming?.33+.58*near:1
   rocket.scale.setScalar(size)
   rocket.quaternion.setFromUnitVectors(axis,direction)
   if(!reduced)rocket.rotateY((r.t-shot.time)*9)
   const tail=size*.74
   const x=p.x-direction.x*tail,y=height-direction.y*tail,z=p.z-direction.z*tail
   const phase=reduced?0:(r.t-shot.time)*24
   fire(x,y,z,.61*size,.61*size,phase*.32,1.56,incoming?.039:.22,.025,.53,p.y,.32)
   fire(x,y,z,.265*size,.265*size,0,2.5,1.56,.49,1,p.y)
   if(!reduced){
     const reach=size*(.51+.072*Math.sin(phase))
     fire(x-direction.x*reach,y-direction.y*reach,z-direction.z*reach,
       reach*1.4,.236*size,0,2.8,incoming?.14:.54,.061,.88,p.y,.82,
       direction.x*48,direction.y*48,direction.z*48)
   }
 }
 function wake(trail,counter){
   if(!trail||counter&&reduced)return
   const stride=reduced?6:low?5:balanced?3:2
   for(let i=0;i<trail.length;i++){
     const row=trail[i],t=row[0]
     // Keep the same points as the window slides. Re-indexing every
     // frame would make the smoke flicker at low frame rates.
     if(i!==trail.length-1&&Math.round(t*120)%stride)continue
     const s=(r.t-t)/.36
     if(s>=1||s<0)continue
     const entry=sample(t,row[1],row[2]),p=entry.loc,a=entry.phase,y=(p.y??0)+row[3]
     const w=(.22+s*(.52+.48*a))*(counter?.46:1)
     const dy=s*(.22+a*.4),dx=s*(a-.5)*.56
     const heat=fade(s*3.6)
     smoke(p.x+dx,y+dy,p.z-dx,w,w*1.08,a*tau+s,
       .215+.41*heat,.216+.076*heat,.21,fade(s)*(counter?.18:reduced?.24:.64),p.y)
     if(s<.4&&!reduced)fire(p.x,y+.35*dy,p.z,w*1.38,w*1.29,a*tau,
       2.03,(counter?.105:.36)*heat,.025,fade(s*2.5)*.68,p.y,.88)
   }
 }
 // Rotate about the body centre, compensating for the axle-height
 // origin. The centre follows a ballistic arc, then a short rebound.
 function tumble(q,model,t){
   if(reduced||t<0||t>=WRECK_TIME)return
   const u=Math.min(1,t/1.16),side=q.gridId%2?1:-1
   const spin=side*tau*u,height=4*u*(1-u)*1.82
   const rebound=Math.max(0,t-1.16)
   const offset=Math.sin(spin)*.92
   model.position.x+=offset*Math.cos(model.rotation.y)
   model.position.z-=offset*Math.sin(model.rotation.y)
   model.position.y+=height+.92*(1-Math.cos(spin))+Math.max(0,rebound*(2.8-8*rebound))
   model.rotation.z+=spin
   model.rotation.x+=.28*Math.sin(tau*u)
   if(model.userData.contact)model.userData.contact.visible=u===1
 }
 function explosion(b,destruction=false){
   const t=Math.max(0,r.t-b.time),loc=r.track.at(b.d,b.x,origin)
   const i=destruction?r.racers.findIndex(q=>q.gridId===b.target):b.target
   const q=r.racers[i],model=models[i]
   const car=q&&r.track.at(q.d,q.x,moving),heading=q?car.a+q.lean+q.yaw+(reduced?0:q.spin||0):loc.a
   if(model?.visible){
     if(destruction)tumble(q,model,t)
     else model.rotation.y=-heading-Math.PI/2
   }
   const {x,z}=loc,y=b.y??.84,floor=loc.y??0
   const gx=(loc.grade??0)*Math.cos(loc.a),gz=(loc.grade??0)*Math.sin(loc.a)
   const sizeGain=destruction?(q?1.42:1.16):1
   wave.visible=!reduced&&t<.41
   if(wave.visible){
     wave.material.color.setHex(0xffae4e)
     groundRing(loc,.065)
     wave.scale.setScalar(.8+8.6*sizeGain*(1-fade(t/.41)**2))
     wave.material.opacity=.82*fade(t/.41)
   }
   // Analytic bounce on the asphalt. Deriving flight from age avoids
   // additional particle state or a catch-up loop after a slow frame.
   chips.visible=!reduced&&t<1.2
   if(chips.visible){
     chips.count=low?5:balanced?10:18
     for(let i=0;i<chips.count;i++){
       const vy=1.9+random[i+41]*4.5,impactSpeed=Math.sqrt(vy*vy+29*(y-.052))
       const bounce=Math.max(0,t-(vy+impactSpeed)/14.5)
       const v=(3+random[i]*8)*(t-.54*bounce)
       const h=bounce>0?.052+Math.max(0,bounce*(.31*impactSpeed-7.25*bounce)):y+t*(vy-7.25*t)
       chip.position.set(x+cos[i]*v,floor+h+v*(gx*cos[i]+gz*sin[i]),z+sin[i]*v)
       const spin=t-.63*bounce,shrink=Math.min(1,(1.2-t)*6)
       chip.rotation.set(spin*17+i,spin*(8+random[i+6]*16),i)
       chip.scale.set((.09+.20*random[i+12])*shrink*sizeGain,.038*shrink,.11*shrink*sizeGain)
       chip.updateMatrix();chips.setMatrixAt(i,chip.matrix)
     }
     chips.instanceMatrix.needsUpdate=true
   }
   // Several billows rise through the initial flash with dark outer edges.
   const swell=1-fade(t/.53)**3
   const clouds=reduced?3:low?5:balanced?8:12
   for(let i=0;i<clouds;i++){
     const a=i*2.4,w=random[i],h=random[i+92]
     const radius=swell*(.34+w*2.21),size=sizeGain*(.57+h*.74)*(.47+1.14*swell+.26*t)
     const px=x+cos[i]*radius,pz=z+sin[i]*radius,py=floor+y+(.41+h)*t*2.5
     const shade=.034+.053*w
     const ground=floor+radius*(gx*cos[i]+gz*sin[i])
     smoke(px,py,pz,size,size*1.12,a+t,shade,shade*.9,shade*.86,(reduced?.48:.87)*fade(t/1.85),ground)
     const burn=fade(t/(.42+h*.52))
     if(burn>0)fire(px,py,pz,size,size*1.065,a+2*t,1.53,.117+.48*fade(t*3.7),.025,
       burn*(reduced?.21:.71),ground,.97)
   }
   if(!reduced&&t<.185)fire(x,floor+y,z,2.83,2.83,0,2.61,1.6,.57,fade(t/.185),floor,.45)
   if(!reduced&&t<1)for(let i=0;i<(low?17:balanced?32:54);i++){
     const s=random[i+80],speed=4+s*17,drag=1/(1+.71*t)
     const v=speed*t*drag,vertical=random[i+32]*9-1.35
     const py=y+t*(vertical-4.905*t),rise=gx*cos[i]+gz*sin[i]
     const ground=floor+v*rise,velocity=speed*drag*drag
     if(py>.06)fire(x+cos[i]*v,ground+py,z+sin[i]*v,.12+s*.35,.031,0,
       2.76,.82*fade(t),.069,fade(t),ground,0,cos[i]*velocity,vertical-9.81*t+rise*velocity,sin[i]*velocity)
   }
   // Short flame clinging to the struck rear corner during the spin. The
   // regular, damage-driven engine smoke takes over at the end of recovery.
   if(t<1.2&&model?.visible&&!reduced){
     const cx=car.x-Math.cos(heading)*q.halfLength+Math.sin(heading)*(b.side||1)*.43
     const cz=car.z-Math.sin(heading)*q.halfLength-Math.cos(heading)*(b.side||1)*.43
     const sparks=low?4:balanced?7:11
     for(let i=0;i<sparks;i++){
       const s=(t*2.8+i/sparks)%1,radius=.28+s*.31
       fire(cx+sin[i]*.32,(car.y??0)+.74+s*1.63,cz+cos[i]*.32,radius,radius*1.8,.15*Math.sin(i+t*9),
         1.6,.41*fade(s),.02,fade(s)*fade((t/1.2)**5),car.y,.83)
     }
   }
 }
 function counter(b){
   const t=Math.max(0,r.t-b.time),ice=b.blocked,miss=b.miss
   if(t>=1.2)return
   const loc=r.track.at(b.d,b.x,origin),{x,z}=loc,floor=loc.y??0
   const y=b.y,radius=miss?.48:ice?1.1:.89
   const red=ice?.075:2.36,green=ice?1.31:.45,blue=ice?2.69:.032
   // Keep the flash at the strike, below the driver's line of sight.
   const flash=fade(t/(miss?.18:.33))
   fire(x,floor+y,z,radius,radius*.78,0,red,green,blue,flash*(reduced?.32:.95),floor)
   if(!reduced){
     wave.visible=t<.38
     if(wave.visible){
       wave.material.color.setHex(ice?0x45dcff:0xff7b1d)
       wave.material.opacity=fade(t/.38)*.77
       groundRing(loc,.06)
       wave.scale.setScalar(radius*(.44+4.7*(1-fade(t/.38)**2)))
     }
     const amount=miss?8:low?12:balanced?22:32
     for(let i=0;i<amount;i++){
       const a=i*2.4,s=random[i+29],v=(1.1+s*7)*t*radius
       const h=y+t*(random[i+50]*4.3-8.9*t)
       const life=fade(t/(.28+s*.51))
       const ground=floor+(loc.grade??0)*v*Math.cos(a-loc.a)
       if(h>.04&&life>0)fire(x+cos[i]*v,ground+h,z+sin[i]*v,
          radius*(.16+.19*s),.034,a,red,green+.49*life,blue,life,ground,0,
          cos[i]*(1.1+s*7)*radius,random[i+50]*4.3-17.8*t,sin[i]*(1.1+s*7)*radius)
     }
     if(!ice)for(let i=0;i<(miss||low?3:7);i++){
       const a=i*2.4,k=random[i+34],v=radius*(.34+1.76*t)
       const w=radius*(.31+.71*t+.27*k)
       smoke(x+cos[i]*v,floor+.44+t*(.41+.89*k),z+sin[i]*v,
         w,w,a+t,.125,.098,.08,.48*fade(t/(miss?.48:1.2)),floor)
     }
   }
   // An early interception can be well behind the chase camera. Echo
   // it as two short blue arcs outside the rear quarters. A hit instead
   // lights only the struck rear corner. Neither changes the vehicle pose.
   if(miss||t>.55||!models[0]?.visible)return
   const p=r.racers[0],rear=r.track.at(p.d-p.halfLength-.08,p.x,moving)
   const c=Math.cos(rear.a),s=Math.sin(rear.a),side=b.side||1
   const power=fade(t/.55)
   if(ice){
     for(let sign=-1;sign<=1;sign+=2){
       for(let j=0;j<10;j++){
         const u=j/9,d=sign*(p.halfWidth+.12+.34*Math.sin(u*Math.PI)+(reduced?0:t*.89))
         fire(rear.x-s*d,(rear.y??0)+.32+1.45*u,rear.z+c*d,.167,.215,0,.065,1.14,2.75,power*(reduced?.23:.65),rear.y)
       }
     }
   }else{
     const d=-side*p.halfWidth*.88
     const px=rear.x-s*d,pz=rear.z+c*d
     fire(px,(rear.y??0)+.71,pz,.74,.62,0,2.2,.24,.01,power*(reduced?.25:.86),rear.y)
     if(!reduced)fire(px,(rear.y??0)+.68,pz,.27,.32,0,3.16,1.62,.46,fade(t/.28),rear.y)
   }
 }
 return function draw(){
   const {incoming,counterShot,counterBlast,blast}=r
   const shot=r.rocket||counterShot
   group.visible=!!(shot||blast||incoming||counterBlast||r.wrecks?.length)
   rocket.visible=!!shot
   wave.visible=chips.visible=false
   warn(incoming)
   if(!group.visible){smoke.flush();fire.flush();return}
   low=quality.tier==='low'
   balanced=quality.tier==='balanced'
   if(shot)fly(shot,!!counterShot)
   wake((shot||blast||counterBlast)?.trail,!!(counterShot||counterBlast))
   if(blast)explosion(blast)
   if(counterBlast)counter(counterBlast)
   // Existing smoke, fire and chip pools are shared by simultaneous blasts.
   // Newer explosions take precedence for the expanding ring and shrapnel.
   if(r.wrecks)for(const b of r.wrecks)if(Math.abs(b.d-r.racers[0].d)<152)explosion(b,true)
   smoke.flush();fire.flush()
 }
}
