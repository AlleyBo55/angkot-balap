import * as T from 'three'

// Two instanced batches share a tile of smooth, independent noise channels.
// The sprites rotate toward each rendering camera, so they also work in
// reflections and the rear view. Their axes and positions stay in world space.
let turbulence
function noise(){
 if(turbulence)return turbulence
 const cells=new Uint8Array(64*64*4)
 let seed=701
 for(let i=0;i<cells.length;i++)cells[i]=(seed=Math.imul(seed,1664525)+1013904223>>>0)>>>24
 turbulence=new T.DataTexture(cells,64,64)
 turbulence.wrapS=turbulence.wrapT=T.RepeatWrapping
 turbulence.magFilter=T.LinearFilter
 turbulence.minFilter=T.LinearMipmapLinearFilter
 turbulence.generateMipmaps=true
 turbulence.userData.prewarm=true
 turbulence.needsUpdate=true
 return turbulence
}

// One small, mipmapped tile shared by rocket wakes, blasts and engine smoke.
// Bake the rolling edges and shadows once instead of evaluating several
// octaves of noise per fragment on every overlaid puff. The blue channel
// carries a narrower kernel for hot sparks. Alpha stores water droplets,
// keeping tyre spray in this same single filtered lookup.
let puff
export function smokeTile(){
 if(puff)return puff
 const size=128,pixels=new Uint8Array(size*size*4),cells=noise().image.data
 const smooth=t=>t*t*(3-2*t)
 const field=(x,y,k)=>{
   const i=Math.floor(x),j=Math.floor(y),u=smooth(x-i),v=smooth(y-j)
   const a=(i&63)*4+k,b=((i+1)&63)*4+k,c=(j&63)*256,d=((j+1)&63)*256
   return ((1-v)*((1-u)*cells[c+a]+u*cells[c+b])+v*((1-u)*cells[d+a]+u*cells[d+b]))/255-.5
 }
 // Distort the ridges before adding finer eddies. Use the gradient along
 // the upper left edge to suggest self-shadowing as the billows turn.
 const height=(u,v)=>{
   const x=u+.145*field(4*u,4*v,1),y=v+.145*field(4*u,4*v,3)
   return .88-Math.sqrt(u*u+v*v)+.56*field(3*x,3*y,0)+.32*field(7*x,7*y,1)
     +.182*field(16*x,16*y,2)+.096*field(33*x,33*y,3)
 }
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const i=(y*size+x)*4,u=(2*x+1)/size-1,v=(2*y+1)/size-1
   const r=Math.sqrt(u*u+v*v)
   const h=height(u,v),slope=h-height(u-.036,v+.046)
   const rim=1-smooth(sat((r-.68)/.31))
   pixels[i]=255*smooth(sat((h+.054)/.69))*rim
   pixels[i+1]=255*sat(.42+.17*h+1.78*slope+.27*field(u*48,v*48,0))
   pixels[i+2]=255*(1-smooth(sat(r)))**1.55
 }
 // A few heavy drops pull a trail of finer ones out of the mist. Their
 // radial streaks stay aligned as a puff spins and expands. On a dry
 // shoulder the same alpha channel picks out flecks of loose aggregate.
 for(let j=0;j<228;j++){
   const u=cells[4*j]*.43-55,v=cells[4*j+1]*.43-55
   const r=Math.hypot(u,v)
   if(r<2||r>53)continue
   const c=u/r,s=v/r,weight=cells[4*j+2]/255
   const radius=.69+1.18*weight*weight,streak=1+r*.027
   const n=cells[4*j+3]>173?3:1
   for(let k=0;k<n;k++){
     const d=r-4.4*k,drift=k*field(j,k+.37,1)*3
     const x=63.5+c*d-s*drift,y=63.5+s*d+c*drift
     const w=radius*(1-.22*k),reach=Math.ceil(w*streak)
     for(let a=Math.floor(y)-reach;a<=y+reach;a++)for(let b=Math.floor(x)-reach;b<=x+reach;b++){
       const along=((x-b)*c+(y-a)*s)/streak,across=(y-a)*c-(x-b)*s
       const opacity=sat(1-(along*along+across*across)/(w*w))
       const index=(a*size+b)*4+3
       pixels[index]=Math.max(pixels[index],255*opacity)
     }
   }
 }
 puff=new T.DataTexture(pixels,size,size)
 puff.magFilter=T.LinearFilter
 puff.minFilter=T.LinearMipmapLinearFilter
 puff.generateMipmaps=true
 puff.userData.prewarm=true
 puff.needsUpdate=true
 return puff
}

// Crop the transparent corners on the GPU before the fragment shader runs.
export function puffGeometry(){
 const g=new T.InstancedBufferGeometry(),k=Math.SQRT2-1
 const p=[-k,-1,0,k,-1,0,1,-k,0,1,k,0,k,1,0,-k,1,0,-1,k,0,-1,-k,0]
 const uv=[]
 for(let j=0;j<p.length;j+=3)uv.push(.5+.5*p[j],.5+.5*p[j+1])
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex([0,1,2,0,2,3,0,3,4,0,4,5,0,5,6,0,6,7])
 g.instanceCount=0
 return g
}
const vertexShader=`
 attribute vec4 origin;
 attribute vec4 axis;
 attribute vec4 pulse;
 varying vec2 st;
 varying vec4 info;
 varying float visibility;
 #ifdef SOOT
   varying float clearance;
   varying vec2 wheel;
 #endif
 void main(){
   vec4 at=viewMatrix*vec4(origin.xyz,1.);
   float depth=-at.z;
   st=uv;
   info=pulse;
   #ifdef SOOT
     float angle=pulse.z+pulse.x*(fract(pulse.z)*2.-1.);
     float s=sin(angle),c=cos(angle);
     vec2 off=mat2(c,s,-s,c)*(uv-.5)*origin.w;
     // Tyre mist expands across the road. Keep the lower edge soft and
     // close to the contact patch, including while climbing a flyover.
     float spray=max(0.,-pulse.w);
     wheel=vec2(axis.x,spray>0.?0.:axis.z); // rear lamp, loose grit
     float fan=max(spray,.72*wheel.y);
     off*=vec2(1.+.26*fan,1.-.37*fan);
     // Lean the water sheet back along its road tangent. This carries
     // the lower droplets down the wake in both chase and side views.
     if(spray>0.)at.xyz+=mat3(viewMatrix)*vec3(axis.z,0.,axis.w)*(off.y*1.69*spray);
     at.xy+=off;
     clearance=axis.y>0.?axis.y+dot(off,viewMatrix[1].xy):1.;
     visibility=smoothstep(1.35,3.8+origin.w*.26,depth);
   #else
     vec3 stream=mat3(viewMatrix)*axis.xyz;
     if(pulse.w>1.5){
       // Flat pool of reflected firelight on the asphalt.
       vec3 normalToPath=vec3(axis.z,0.,-axis.x);
       at.xyz+=stream*(uv.y-.5)+mat3(viewMatrix)*normalize(normalToPath)*origin.w*(uv.x-.5);
     }else{
       vec2 across=vec2(-stream.y,stream.x);
       across=dot(across,across)>.0001?normalize(across):vec2(1.,0.);
       at.xyz+=stream*uv.y;
       at.xy+=across*origin.w*(uv.x*2.-1.);
     }
     visibility=smoothstep(.38,1.7,depth);
   #endif
   visibility*=1.-smoothstep(70.,154.,depth);
   gl_Position=visibility*pulse.y<.008?vec4(2.,2.,2.,1.):projectionMatrix*at;
 }
`
const common=`
 uniform sampler2D grain;
 uniform float clock;
 varying vec2 st;
 varying vec4 info;
 varying float visibility;
 vec3 eddy(vec2 q){
   return texture2D(grain,q/64.).rgb-.5;
 }
`
const smokeShader=`
 varying vec2 st;
 varying vec4 info;
 varying float visibility,clearance;
 varying vec2 wheel;
 uniform float darkness;
 uniform sampler2D grain;
 void main(){
   vec4 grainSample=texture2D(grain,st);
   float age=info.x,lit=grainSample.g;
   float heat=max(0.,info.w),spray=max(0.,-info.w);
   vec3 dark=mix(vec3(.009,.008,.008),vec3(.162,.146,.127),lit);
   vec3 steam=mix(vec3(.31,.328,.33),vec3(.68,.698,.68),lit);
   vec3 tint=mix(steam,dark,heat);
   tint+=heat*vec3(.55,.119,.01)*max(0.,1.-age*3.4)*(.44+lit);
   float density=grainSample.r*(.72+.52*lit);
   if(spray>0.||wheel.y>0.){
     float grains=grainSample.a*(1.-age);
     if(spray>0.){
       float drops=grains*spray*(.53+.64*grainSample.r);
       tint=steam*vec3(.69,.8,.94)+drops*vec3(.41,.5,.65);
       density=density*.69+drops*1.83;
     }else{
       vec3 silt=mix(vec3(.136,.077,.041),vec3(.74,.503,.277),lit);
       tint=mix(tint,silt*(1.-.66*grains),wheel.y);
       density+=grains*wheel.y*1.6;
     }
   }
   tint*=1.-darkness;
   tint=mix(tint,tint*vec3(1.22,.31,.17)+vec3(.43,.015,.005),wheel.x);
   gl_FragColor=vec4(tint,min(1.,density*visibility*info.y)*smoothstep(-.01,.135,clearance));
   #include <colorspace_fragment>
 }
`
const flameShader=common+`
 void main(){
   float seed=info.z,y=st.y;
   bool blue=info.w>.5&&info.w<1.5;
   vec3 color;
   float alpha;
   if(info.w>1.5){
     float r=length(st*2.-1.);
     float wet=info.z;
     float streak=eddy(st*vec2(7.,38.)).x;
     alpha=(1.-smoothstep(.08,1.,r))*(.67+wet*(.51+.64*streak));
     color=info.w>2.5?vec3(.034,.26,1.):vec3(1.,.182,.013);
   }else{
     float t=clock*info.x;
     vec2 p=vec2(st.x*5.+seed,y*4.8-t);
     vec3 curl=eddy(p);
     p+=curl.xy*.54;
     curl+=.61*eddy(p*2.11+seed)+.36*eddy(p*5.82);
     float v=y+.41*curl.z*(.28+y);
     float x=abs(st.x*2.-1.+curl.x*(blue?.26:.64)*(.12+y)+.096*sin(y*8.-t+seed)*y);
     // Pressure cells in the narrow jet, breaking up into cooler blue
     // filaments. The damage plume curls freely toward the top instead.
     float cell=blue?cos(y*32.+.73*curl.z+.5*sin(t))*(1.-y):0.;
     float radius=(blue?.44:.64)*(1.-.71*y)+.24*curl.y-.11*cell;
     float core=1.-smoothstep(.0,max(.025,radius),x);
     float halo=1.-smoothstep(.0,.99,x);
     float burn=clamp((1.-v)*.42+core*.61+.41*curl.y+.17*cell,0.,1.);
     vec3 hot=blue?vec3(.74,1.73,3.32):vec3(3.4,1.94,.48);
     vec3 mid=blue?vec3(.009,.42,2.82):vec3(2.45,.262,.009);
     vec3 edge=blue?vec3(.069,.011,1.05):vec3(1.17,.023,.001);
     color=mix(mix(edge,mid,smoothstep(.19,.73,burn)),hot,smoothstep(.74,.99,burn));
     alpha=core*(.85+.14*cell)+.185*halo*halo;
     alpha*=smoothstep(0.,.074,y)*(1.-smoothstep(.53,.98,v))*(1.-smoothstep(.81,1.,y));
   }
   gl_FragColor=vec4(color,alpha*info.y*visibility);
   #include <colorspace_fragment>
 }
`

function batch(scene,smoke,capacity,name,darkness=0){
 const geometry=smoke?puffGeometry():new T.InstancedBufferGeometry()
 if(!smoke){
   const quad=new T.PlaneGeometry(1,1)
   geometry.setIndex(quad.index)
   geometry.setAttribute('position',quad.attributes.position)
   geometry.setAttribute('uv',quad.attributes.uv)
   geometry.instanceCount=0
 }
 function attribute(name){
   const a=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
   geometry.setAttribute(name,a)
   return a
 }
 const origin=attribute('origin'),axis=attribute('axis'),pulse=attribute('pulse')
 const material=new T.ShaderMaterial({
   defines:smoke?{SOOT:1}:{},vertexShader,fragmentShader:smoke?smokeShader:flameShader,
   uniforms:{grain:{value:smoke?smokeTile():noise()},clock:{value:0},darkness:{value:darkness}},
   transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
   blending:smoke?T.NormalBlending:T.AdditiveBlending
 })
 const mesh=new T.Mesh(geometry,material)
 mesh.name=name||(smoke?'Engine smoke':'Fire and exhaust')
 mesh.frustumCulled=false;mesh.visible=false
 mesh.renderOrder=smoke?1:2
 scene.add(mesh)
 let count=0
 return {
   add(x,y,z,w,dx,dy,dz,rate,intensity,seed,type,headingZ=0){
     if(count>=capacity||intensity<.008)return
     origin.setXYZW(count,x,y,z,w)
     axis.setXYZW(count,dx,dy,dz,headingZ)
     pulse.setXYZW(count++,rate,intensity,seed,type)
   },
   flush(time){
     geometry.instanceCount=count
     mesh.visible=count>0
     material.uniforms.clock.value=time
     if(count)origin.needsUpdate=axis.needsUpdate=pulse.needsUpdate=true
     count=0
   }
 }
}

// Tyre smoke shares the engine plume shader, noise tile and render pass.
export function tyreLayer(scene,capacity,darkness){
 return batch(scene,true,capacity,'Tyre smoke',darkness)
}

const sat=n=>Math.max(0,Math.min(1,n))
export function combustion(scene,r,quality={}){
 const fleetSize=r.racers.length+(r.traffic?.length??0)
 const wet=quality.climate?.wet??0
 const fire=batch(scene,false,11*fleetSize+35),smoke=batch(scene,true,160)
 const puffs=Array.from({length:160},()=>({life:0,heat:0,x:0,y:0,z:0,vx:0,vy:0,vz:0,climb:0,
   size:0,seed:0,duration:0,player:false,dust:false}))
 const point={x:0,z:0,a:0}
 const next=new Float32Array(fleetSize)
 let head=0,seed=69,clock=0,smokeUntil=0,lastHit,impactTime=-1,low,balanced,range
 const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
 function emit(x,y,z,vx,vz,heat,player,dust=false,climb=0){
   const s=puffs[head++%puffs.length]
   s.x=x;s.y=y;s.z=z
   s.vx=vx*.77+(rand()-.5)*1.8;s.vz=vz*.77+(rand()-.5)*1.8
   s.vy=(dust?.35:1.5)+heat*1.41+rand()
   s.climb=.77*climb
   s.size=(.68+.44*rand())*(dust?.52:1)
   s.seed=rand()*57
   s.life=s.duration=dust?.29+rand()*.18:(player?.61:.85)+rand()*.31
   smokeUntil=Math.max(smokeUntil,clock+s.duration)
   s.heat=heat
   s.player=player
   s.dust=dust
 }
 function vehicle(q,i,hood){
   const gap=q.d-r.racers[0].d
   if(q.finish||(!i&&hood)||gap< -range*.8||gap>range)return
   if(q.car===undefined&&q.d>=r.track.length-40)return
   if(i&&r.blast?.target===i&&r.t-r.blast.time<1.2)return
   let corner=0
   for(let j=1;j<4;j++)if(q.crush[j]>q.crush[corner])corner=j
   const damage=Math.max(q.damage,q.crush[corner]*.85)
   const fresh=q.lastHit<0?0:sat(1-(r.t-q.lastHit)/.85)
   // A later rocket counter changes lastHit, but must not replay the
   // fireball from an earlier vehicle collision stored in r.hit.
   const flash=i||impactTime!==q.lastHit?0:sat(((r.hit?.force??0)-.62)*3.4)*fresh
   const burning=damage>=.31||flash>0||damage>.15&&fresh>.4
   if(!burning&&(i||!r.boost))return
   const p=r.track.at(q.d,q.x,point),angle=p.a+q.lean+q.yaw+(q.spin||0)
   const c=Math.cos(angle),s=Math.sin(angle)
   const forward=Math.cos(p.a),right=Math.sin(p.a),slide=(q.lat??0)+(q.slide??0)
   // The van's facing and its momentum diverge during a spin.
   const vx=forward*q.v-right*slide,vz=right*q.v+forward*slide
   const h=q.halfLength,w=q.halfWidth,ground=p.y??0
   const grade=(p.grade??0)*Math.cos(angle-p.a),bank=-(p.grade??0)*Math.sin(angle-p.a)
   const flicker=.95+.065*Math.sin(clock*38+i)+.084*Math.sin(clock*63+i*15)
   if(!i&&r.boost){
     // Mouth of the rolled exhaust tip on the right of the rear bumper.
     const x=p.x-c*h-s*w*.65,z=p.z-s*h+c*w*.65
     const floor=ground-grade*h+bank*w*.65
     const y=floor+.208+q.lift-q.pitch*h+q.roll*w*.65
     const burst=r.burst>0,flow=sat(.66*q.v/48+.34*(q.turbo??0))
     const length=(burst?1.55:1.04)*(.84+.42*flow)*flicker
     const rise=(.146-.049*flow-grade-q.pitch)*length
     const width=(burst?.31:.249)*(.86+.34*flow)
     fire.add(x,y,z,width,-c*length,rise,-s*length,17,1.08,21,1)
     if(!low||burst)fire.add(x,y,z,width*.65,-c*length*.81,rise*.34,-s*length*.81,21,.61,3,burst?0:1)
     const pool=1.1+length*(.89+.51*wet)
     fire.add(x-c*.42,floor+.023-grade*.42,z-s*.42,.87,c*pool,grade*pool,s*pool,0,.42*flicker,wet,burst?2:3)
   }
   if(!burning)return
   const heat=sat((damage-.32)*2.7)
   const burn=Math.max(flash,sat((damage-.48)*2.16+fresh*.59))
   const side=corner%2?1:-1,front=corner<2
   const along=h*(front?.76:-.92),across=side*w*1.03
   const x=p.x+c*along-s*across,z=p.z+s*along+c*across
   const truck=h>2.65
   const floor=ground+grade*along+bank*across
   const y=floor+(truck?1.12:front?1.02:.76)+q.lift+q.pitch*along+q.roll*across
   const trail=sat(q.v/48)
   const far=Math.abs(gap)>(low?19:balanced?36:58)
   if(clock>=next[i]){
     emit(x-s*side*.13,y+.16,z+c*side*.13,vx,vz,heat,!i,false,(p.grade??0)*q.v)
     const period=(.096-.042*heat+sat((Math.abs(gap)-18)/70)*.11)*(low?2.35:balanced?1.44:1)
     next[i]=clock+period
   }
   if(burn<.01)return
   const height=(.29+1.23*burn+.53*fresh)*flicker*(1-.27*trail)
   const wind=.046*burn
   const tailX=vx*wind,tailZ=vz*wind
   const tongues=far?1:low?2:balanced?3:4
   for(let j=0;j<tongues;j++){
     const sign=j%2?1:-1
     const width=.22+burn*(far?.54:.34)
     const heightScale=1-j*.146+.09*Math.sin(29*clock+j*8+i)
     const d=sign*.13*j
     const out=side*(.16+burn*.28)+.21*Math.sin(14*clock+j*3)
     fire.add(x+c*d,y-.09*j,z+s*d,width,-tailX-s*out,height*heightScale,-tailZ+c*out,
       7.8+j*1.44,burn*(far?1.18:.78),13*i+j*21,0)
   }
   if(!far&&(!low||!i))fire.add(x,floor+.029,z,2.48,3*c,3*grade,3*s,0,burn*.46*flicker,wet,2)
   if(damage>.82&&!far){
     // At severe damage the fire crosses the panel seam. Keep the second
     // plume low to avoid obscuring the roadway above the windscreen.
     const spread=sat((damage-.82)/.18)
     const bx=x+s*across*1.91,bz=z-c*across*1.91
     fire.add(bx,y-bank*across*1.91,bz,.56,-tailX+s*side*.46,height*.76,-tailZ-c*side*.46,9,spread,5+i,0)
     if(!low)fire.add(bx,floor-bank*across*1.91+.034,bz,2.1,2.46*c,2.46*grade,2.46*s,0,spread*.32,wet,2)
     for(let j=0;j<(low?1:balanced?2:4);j++){
       const u=(clock*(1.81+.19*j)+j*.389+i*.321)%1
       const arc=u*(1-u)*1.86
       const d=(.67+trail*4.6)*u
       const off=side*arc*(1+.5*Math.sin(j*8))
       fire.add(x-c*d-s*off,y+arc+.19*j-grade*d,z-s*d+c*off,.038,
         -c*.24,.07-.21*u,-s*.24,11,spread*(1-u)*2.4,i+j,0)
     }
   }
 }
 return function update(dt,hood,embers){
   low=quality.tier==='low'
   balanced=quality.tier==='balanced'
   range=low?64:balanced?101:150
   clock+=dt
   // Brittle paint dust is a short, low puff at the actual impact point.
   // A medium bump alone should not leave a permanent engine fire.
   if(r.hit&&r.hit!==lastHit){
     const impact=lastHit=r.hit,q=r.racers[0]
     impactTime=q.lastHit
     if(!hood&&impact.force>.33){
       const p=r.track.at(impact.d+impact.end*q.halfLength,impact.xRoad+impact.x*q.halfWidth,point)
       const c=Math.cos(p.a),s=Math.sin(p.a)
       for(let i=0;i<(low?1:balanced?2:3);i++){
         const speed=impact.v*(.69-i*.15),out=impact.x*(1.6+i*.83)
         emit(p.x,(p.y??0)+.42+.1*i,p.z,c*speed-s*out,s*speed+c*out,.08,true,true,(p.grade??0)*speed)
       }
     }
   }
   for(let i=0;i<r.racers.length;i++)vehicle(r.racers[i],i,hood)
   if(r.traffic)for(let i=0;i<r.traffic.length;i++)vehicle(r.traffic[i],i+r.racers.length,hood)
   const emberCount=Math.min(embers.length,low?4:balanced?12:32)
   for(let i=0;i<emberCount;i++){
     const b=embers[i]
     const {position:p,velocity:v,heat}=b
     fire.add(p.x,p.y,p.z,.15,-v.x*.039,.53*heat,-v.z*.039,13,heat,b.life*4,0)
   }
   fire.flush(clock)
   if(clock>=smokeUntil){smoke.flush(clock);return}
   const drag=Math.exp(-dt*2.3),travel=(1-drag)/2.3
   // Oldest to newest keeps overlapping plumes dark at their source.
   const limit=low?40:balanced?88:puffs.length
   for(let i=0;i<puffs.length;i++){
     const s=puffs[(head+i)%puffs.length]
     if(s.life<=0||(s.life-=dt)<=0)continue
     if(s.player&&hood||i<puffs.length-limit){s.life=0;continue}
     const t=1-s.life/s.duration
     s.x+=s.vx*travel;s.y+=s.vy*dt+s.climb*travel;s.z+=s.vz*travel
     s.vx*=drag;s.vz*=drag;s.climb*=drag
     const density=(1-t*t)*(s.dust?.69:s.player?.29:.56)*(.53+.47*s.heat)*(low?1.23:1)
     smoke.add(s.x,s.y,s.z,s.size*(.67+(low?2.22:2.72)*t),0,0,0,t,density,s.seed,s.heat)
   }
   smoke.flush(clock)
 }
}
