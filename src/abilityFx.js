import * as T from 'three'
import {abilities,skill} from './abilities.js'

// A stroke is a world-space segment extruded on the GPU normal to the
// projected line. This keeps the hot core legible at grazing angles, e.g.
// when a field runs parallel to the road. All skills use one draw.
const vertexShader=`
 attribute vec4 startWidth;
 attribute vec3 finishPoint;
 attribute vec3 radiance;
 varying vec3 glow;
 varying float edge;
 void main(){
   vec4 a=viewMatrix*vec4(startWidth.xyz,1.);
   vec4 b=viewMatrix*vec4(finishPoint,1.);
   vec2 axis=a.xy*b.z-b.xy*a.z;
   axis=dot(axis,axis)>.000001?normalize(axis):vec2(1.,0.);
   vec4 p=mix(a,b,position.x);
   edge=position.y;
   p.xy+=startWidth.w*(vec2(-axis.y,axis.x)*edge+axis*(position.x-.5)*.24);
   glow=radiance*smoothstep(.65,1.65,-p.z);
   gl_Position=projectionMatrix*p;
 }
`
const fragmentShader=`
 varying vec3 glow;
 varying float edge;
 void main(){
   float u=1.-abs(edge);
   float core=smoothstep(.74,.99,u);
   vec3 color=glow*(.55*u*u+.88*core)+.12*core*glow.gbr;
   gl_FragColor=vec4(color,1.);
   #include <colorspace_fragment>
 }
`
const tau=Math.PI*2,fract=v=>v-Math.floor(v)
const sides=[-1,1]
const palette=abilities.map(a=>new T.Color(a.color))

export function abilityFx(scene,r,quality={},reduced=false){
 const g=new T.InstancedBufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute([0,-1,0,1,-1,0,1,1,0,0,1,0],3))
 g.setIndex([0,1,2,0,2,3])
 const capacity=256
 const buffer=(name,size)=>{
   const arr=new T.InstancedBufferAttribute(new Float32Array(capacity*size),size)
   g.setAttribute(name,arr.setUsage(T.DynamicDrawUsage))
   return arr
 }
 const start=buffer('startWidth',4),end=buffer('finishPoint',3),rgb=buffer('radiance',3)
 const fields=[start,end,rgb]
 const mesh=new T.Mesh(g,new T.ShaderMaterial({
   vertexShader,fragmentShader,transparent:true,depthWrite:false,
   side:T.DoubleSide,forceSinglePass:true,blending:T.AdditiveBlending
 }))
 mesh.name='Angkot ability'
 mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=4
 g.instanceCount=0
 scene.add(mesh)
 const at={},other={}
 let x,z,c,s,lift,grade,ink,gain,steps
 function anchor(q,d=q.d,l=q.x){
   const pos=r.track.at(d,l,at),a=pos.a+(q.lean||0)
   c=Math.cos(a);s=Math.sin(a);x=pos.x;z=pos.z;lift=(pos.y||0)+(q.lift||0);grade=pos.grade||0
 }
 function stroke(ax,ay,az,bx,by,bz,w,light){
   if(g.instanceCount===capacity||light<.005)return
   const i=g.instanceCount++,f=gain*light
   start.setXYZW(i,ax,ay,az,w)
   end.setXYZ(i,bx,by,bz)
   rgb.setXYZ(i,ink.r*f,ink.g*f,ink.b*f)
 }
 // Lateral offset, height and distance along the vehicle. The road basis
 // includes the current steering angle so jets follow the rear axle.
 function line(u,h,d,v,k,f,w=.078,intensity=.7){
   stroke(x+c*d-s*u,h+lift+d*grade,z+s*d+c*u,x+c*f-s*v,k+lift+f*grade,z+s*f+c*v,w,intensity)
 }
 function ring(rx,rz,h,w,power,offset=0,count=steps){
   let px=rx*Math.cos(offset),pd=rz*Math.sin(offset)
   for(let i=1;i<=count;i++){
     const a=offset+tau*i/count,nx=rx*Math.cos(a),nd=rz*Math.sin(a)
     line(px,h,pd,nx,h,nd,w,power)
     px=nx;pd=nd
   }
 }
 function arrow(d,span,h,width,light){
   for(const side of sides)line(0,h,d,span*side,h,d-.6*span,width,light)
 }
 function hit(q,kind,t){
   anchor(q)
   const emp=kind===skill.emp
   ring(1.41,2.66,.18,.15,.62,0,steps/2)
   for(let i=0;i<steps;i++){
     const a=tau*i/steps
     const dx=Math.cos(a),dd=Math.sin(a)
     const distance=emp?1.33:1.7+.37*Math.sin(a*5+t*9)
     const y=emp?2.22+.34*Math.sin(5*a+9*t):.72+.52*Math.cos(a*4+t*3)
     line(dx,.34,dd*1.7,dx*distance,y,dd*2.6,.09,.76)
   }
 }
 // A curved magnetic filament, or an electric arc between moving endpoints.
 function link(q,t,electric,seed){
   const target=r.track.at(q.d,q.x,other)
   const dx=target.x-x,dz=target.z-z
   const pieces=electric?steps:steps/2
   let px=x,py=1.24+lift,pz=z
   for(let i=1;i<=pieces;i++){
     const f=i/pieces,bow=4*f*(1-f),a=seed+f*4+t*6
     const jitter=electric?Math.sin(17*i+Math.floor(t*14)*2.33):Math.cos(a)
     const lateral=bow*jitter*(electric?.81:1.46)
     const nx=x+f*dx-s*lateral,nz=z+f*dz+c*lateral
     const ny=1.24+lift*(1-f)+(target.y||0)*f+f*(electric?.65:0)+bow*(electric?1.6+.68*Math.sin(jitter*4):.42+.55*Math.sin(a))
     stroke(px,py,pz,nx,ny,nz,electric?.135:.11,electric?1.4:.42+.68*Math.max(0,Math.sin(9*f+t*15)))
     px=nx;py=ny;pz=nz
   }
 }
 return function update(hide=false){
   const e=r.ability,p=r.racers[0]
   mesh.visible=false;g.instanceCount=0
   if(hide||!e)return
   const id=e.car??p.car,spec=abilities[id],age=r.t-e.time
   if(!spec||age<0||age>=spec.duration)return
   const low=quality.tier==='low'
   ink=palette[id];steps=low?12:quality.tier==='balanced'?16:24
   const t=reduced?0:age
   gain=Math.min(1,(spec.duration-age)*4)*(reduced?.52:1)
   anchor(p)
   if(reduced){
     // Stationary contact halo retains colour and active duration without
     // strobing arcs, camera-facing particles or sweeping road markings.
     ring(1.19,2.61,.085,.085,1)
   }else{
     const passes=low?2:3
     switch(id){
       case skill.ghost: // Ghost Lane — receding silhouettes of the van's roofline.
         for(let i=0;i<=passes;i++){
           const u=fract(t*1.1+i/(passes+1)),d=.8-u*5.1,w=1.06+.64*u
           for(const side of sides){
             const l=side*w
             line(l,.13,d,l,1.7,d,.065,1-u)
             line(l,1.7,d,l*.69,2.21,d,.065,1-u)
             line(l*.69,2.21,d,0,2.32,d,.065,1-u)
             line(l,.18,d,l*1.25,.18,d-1.05,.11,1-u)
           }
         }
         break
       case skill.redline: // Redline — three tachometer rails with running red ticks.
         for(const side of sides){
           for(let j=0;j<3;j++){
             const h=.21+j*.31,l=side*(1.07+.135*j)
             line(l,h,2,l*1.32,h*.72,-4.9+j*.78,.095-j*.016,1-j*.26)
           }
           for(let j=0;j<steps/2;j++){
             const u=fract(2.6*t+j*2/steps),d=3-u*8
             line(1.2*side,.08,d,side*(1.5+.47*u),.21,d+.12,.053,1-u*.56)
           }
         }
         break
       case skill.roadblock: // Roadblock — the barricade stays behind at activation.
         for(const side of sides)for(let i=0;i<3;i++){
           const l=(1.05+i*.36)*side
           line(l,.16,-2.15,l+.28*side,.58,-2.15,.09,.72+.24*Math.sin(i-t*8))
         }
         for(let i=0;i<3;i++){
           anchor(e,e.d-i*15,0)
           const d=0
           line(-6,.1,d,6,.1,d,.19,.8)
           for(let j=-6;j<6;j++)line(j,.13,d,j+.6,.88,d,.133,.69)
         }
         break
       case skill.shell: // Iron Shell — interlocking, angled armour plates.
         for(let y=0;y<=2;y++){
           const width=y===1?1.47:1.18
           ring(width,width*1.85,.14+y*.9,.063,.54,y*Math.PI/8,8)
           if(y===2)break
           for(let i=0;i<8;i++){
             const a=i*tau/8+y*Math.PI/8
             for(const side of sides){
               const b=a+side*Math.PI/8,next=y===0?1.47:1.18
               line(width*Math.cos(a),.14+y*.9,width*1.85*Math.sin(a),
                 next*Math.cos(b),1.04+y*.9,next*1.85*Math.sin(b),.048,.38)
             }
           }
         }
         ring(1.49,2.76,.24+1.73*fract(t*.83),.11,.59)
         break
       case skill.shock: // Shock Front — successive fans roll past the front axle.
         for(let i=0;i<passes;i++){
           const u=fract(t*1.42+i/passes)
           arrow(1.2+u*16,1.12+4*u,.17+u*.41,.19+.31*u,1.54*(1-u))
         }
         for(const side of sides)line(side,.1,0,side*2,.2,7,.109,.53)
         break
       case skill.turbo: // Turbo Start — hot launch pads running under the chassis.
         for(let i=0;i<4;i++){
           const u=fract(i*.25+t*1.92)
           arrow(7-11*u,1.46+u*.32,.096,.145,1.2-u*.57)
         }
         for(const side of sides)for(let j=0;j<steps/2;j++){
           const u=fract(j*.418+t*2.31),l=side*(.71+.31*u)
           line(l,.39,-1.7-u*1.95,l*1.15,.48+.49*u,-2.24-u*1.9,.066,1.31-u)
         }
         break

       case skill.emp: // EMP — jagged discharge to the current rival position.
         ring(1.45,2.7,.32,.107,.78)
         for(let i=0;i<steps;i++){
           const a=i*tau/steps,h=.72+.42*Math.sin(17*a+6*t)
           line(Math.cos(a)*1.1,h,Math.sin(a)*2.3,Math.cos(a+.34)*1.32,
             h+.44,Math.sin(a+.34)*2.53,.063,.77)
         }
         if(e.hits?.length&&t<.85)link(r.racers[e.hits[0].i]||e.hits[0],t,true,0)
         break
       case skill.repair: // Pit Crew — lifting scanner and floating repair marks.
         for(let i=0;i<passes;i++){
           const v=fract(t*.61+i/passes)
           ring(1.3,2.91,.11+v*1.87,.056,.73*(1-v*v))
         }
         for(const side of sides)for(let i=0;i<passes;i++){
           const u=fract(.81*t+.38*i),y=.39+2*u,l=side*(1.18+.42*i)
           line(l-.16,y,-1.4,l+.16,y,-1.4,.094,1.12-u)
           line(l,y-.16,-1.4,l,y+.16,-1.4,.094,1.12-u)
         }
         break
       case skill.apex: // Apex Grip — lateral tread blocks around each contact patch.
         for(const side of sides)for(const axle of sides){
           const d=axle*1.19
           for(let i=0;i<5;i++){
             const u=fract(i*.2+2*t),f=d+.53-u*1.17
             line(side*.72,.091,f,1.27*side,.091,f-.15,.069,.97-u*.68)
           }
           line(side*1.32,.082,d-.7,side*1.32,.082,d+.56,.087,.77)
           for(let i=0;i<steps/2;i++){
             const a=i*tau/steps,b=(i+1)*tau/steps
             line(side*.97,.32+.44*Math.sin(a),d+.44*Math.cos(a),
                side*.97,.32+.44*Math.sin(b),d+.44*Math.cos(b),.062,.62)
           }
         }
         break
       case skill.magnet: // Magnet — contracting field lines pull in nearby nitro.
         for(let j=0;j<passes;j++){
           const u=fract(j/passes+t*.89)
           ring(1.14+4*(1-u),2.64+(1-u)*2.6,.11+.38*u,.105,.13+.76*u)
         }
         for(const bolt of r.pickups||[]){
           const gap=bolt.d-p.d
           if(bolt.taken||gap<0||gap>43)continue
           for(const side of sides)link(bolt,t,false,side*1.57)
           break
         }
         break
       case skill.drift: // Drift Jet — tightly coiled plumes that open up under slip.
         for(const side of sides){
           const thrust=r.drift?1:.36
           for(let i=0;i<steps;i++){
             const u=i/steps,l=side*(.78+.67*u),a=3*tau*u-19*t
             const d=-1.69-u*thrust*3.8
             line(l+.24*Math.cos(a),.41+.25*Math.sin(a),d,
               l+.24*Math.cos(a+.56),.41+.25*Math.sin(a+.56),d-.31,
               .093+.048*thrust,(1-u)*thrust*1.24)
           }
           line(side*.73,.35,-1.86,side*1.18,.42,-2.7-thrust*2.06,.17,.8*thrust)
         }
         break
       case skill.arus: // Paired breaking waves travel out from the M26.
         for(const side of sides)for(let j=0;j<passes;j++){
           const d=side*(36*t/spec.duration-j*.55)
           for(let i=0;i<steps;i++){
             const x=i/steps,v=(i+1)/steps
             const phase=t*7+j*.65
             line(14*x-7,.29+.19*Math.sin(x*13+phase),d+side*Math.sin(x*Math.PI),
               14*v-7,.29+.19*Math.sin(v*13+phase),d+side*Math.sin(v*Math.PI),
               .115-j*.021,1.35-.35*j)
           }
         }
         break
       case skill.wind: // Tailwind — a pair of swept, feathered slipstream wings.
         for(const side of sides)for(let j=0;j<passes;j++){
           for(let i=0;i<steps;i++){
             const u=i/steps,v=(i+1)/steps,phase=t*5+j*1.12
             const a=u*6+phase,b=v*6+phase,h=.21+.49*j
             line(side*(1+1.58*u*u),h+.17*Math.sin(a),3-u*7.54,
               side*(1+1.58*v*v),h+.17*Math.sin(b),3-v*7.54,
               .055+.041*u,.78*Math.sin(Math.PI*u))
             if(i%4===2)line(side*(1+1.58*u*u),h+.17*Math.sin(a),3-u*7.54,
               side*(1.56+1.58*v*v),h+.38*Math.sin(b),1.83-v*7.54,.068,.51)
           }
         }
         break
     }
     if(e.hits?.length){
       for(const target of e.hits){
         const q=r.racers[target.i]||target
         if(!q.finish&&Math.abs(q.d-p.d)<114)hit(q,id,t)
       }
     }
   }
   mesh.visible=g.instanceCount>0
   for(const b of fields){
     b.clearUpdateRanges()
     b.addUpdateRange(0,g.instanceCount*b.itemSize)
     b.needsUpdate=true
   }
 }
}
