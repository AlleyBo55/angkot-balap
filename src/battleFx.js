import * as T from 'three'

const colors={
 vortex:new T.Color(0x42edff),mines:new T.Color(0xff426a),ram:new T.Color(0xffcc32),
 attack:new T.Color(0xff572f),sling:new T.Color(0x51baff)
}
const symbols={vortex:0,mines:1,ram:2}
const tau=2*Math.PI,fract=x=>x-Math.floor(x),clamp=x=>Math.max(0,Math.min(1,x))
const sides=[-1,1],empty=[]

// Symbols face the driver in both the chase camera and the mirror. A single
// instanced plane also paints the approach arrows and hazard circles on the
// road. Only the brackets turn, so a power-up is readable at any clock phase.
function markers(){
 const geometry=new T.PlaneGeometry(2,2)
 geometry.setAttribute('beacon',new T.InstancedBufferAttribute(new Float32Array(64*2),2).setUsage(T.DynamicDrawUsage))
 const material=new T.ShaderMaterial({
   transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
   vertexShader:`
    attribute vec2 beacon;
    varying vec2 point,mode;
    varying vec3 ink;
    varying float visible;
    void main(){
      point=position.xy;
      mode=beacon;
      ink=instanceColor;
      vec4 center=modelViewMatrix*instanceMatrix[3];
      visible=smoothstep(.75,2.7,-center.z);
      vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
      if(mode.x<2.5){
        // Keep the core above the lane at range. Shrink it away as the
        // hood passes the pickup instead of covering the windscreen.
        p=center;
        p.xy+=point*instanceMatrix[0].x*visible;
      }
      gl_Position=projectionMatrix*p;
    }`,
   fragmentShader:`
    varying vec2 point,mode;
    varying vec3 ink;
    varying float visible;
    float fill(float distanceToEdge,float aa){
      return 1.-smoothstep(-aa,aa,distanceToEdge);
    }
    float band(float d,float w,float aa){return fill(abs(d)-w,aa);}
    void main(){
      vec2 p=point;
      float r=length(p),aa=clamp(.55*fwidth(r),.002,.06);
      float a=atan(p.y,p.x+.00001),t=mode.y;
      float alpha;
      vec3 color;
      if(mode.x<2.5){
        vec2 q=abs(p);
        float hull=max(max(q.x,q.y),.7071*(q.x+q.y));
        float core=fill(hull-.57,aa);
        float rim=band(hull-.552,.021,aa);
        float arc=band(r-.704,.029,aa)*smoothstep(-.25,.05,cos(4.*a-2.*t));
        float tabs=band(r-.772,.016,aa)*smoothstep(.79,.9,cos(4.*a-2.*t));
        float glow=exp(-7.*abs(r-.625));
        float icon;
        if(mode.x<.5){
          // Two spiral arms tighten into a hollow eye.
          float curl=cos(2.*a-17.*r);
          icon=fill(.12+3.7*(r-.29)-curl,aa*10.)*fill(r-.461,aa);
          icon=max(icon,band(r-.12,.041,aa))*smoothstep(.05,.09,r);
        }else if(mode.x<1.5){
          float ray=max(max(q.x,q.y),.7071*(q.x+q.y));
          float spoke=min(min(q.x,q.y),.7071*abs(q.x-q.y));
          icon=max(fill(r-.293,aa),fill(max(spoke+.47*ray-.231,ray-.46),aa));
          icon-=band(r-.151,.045,aa);
        }else{
          float v=p.y+.64*q.x;
          icon=max(band(v-.29,.092,aa),band(v+.022,.092,aa))*fill(q.x-.341,aa);
        }
        color=mix(ink,vec3(.004,.008,.024)+ink*(.035+.046*p.y),core);
        color+=ink*(.09*glow+rim+arc+tabs);
        color=mix(color,ink*1.35+.10,icon);
        alpha=max(core,max(glow*.48,max(rim,max(arc,tabs))));
      }else if(mode.x<3.5){
        // A ring at the pickup and two chevrons running up the lane.
        vec2 road=vec2(p.x,(p.y-.32)*2.14);
        float d=length(road);
        float w=clamp(fwidth(d)*.54,.008,.13);
        float ring=band(d-.61,.044,w);
        float chevron=p.y+.216*abs(p.x)-.035*sin(t*4.);
        float arrows=max(band(chevron+.22,.047,w*.5),band(chevron+.49,.047,w*.5));
        arrows*=fill(abs(p.x)-.79,w);
        color=ink*1.16+.08*ring;
        alpha=max(max(arrows*.90,ring),.48*exp(-3.*d));
      }else{
        float pulse=.5+.5*sin(t*5.);
        float wave=band(r-.61-.24*pulse,.032,aa)*(1.-pulse);
        float teeth=band(r-.74,.097,aa)*smoothstep(.08,.21,cos(12.*a));
        float ring=band(r-.548,.044,aa);
        alpha=max(max(wave,teeth),max(.38*fill(r-.54,aa),ring));
        color=ink*1.45+.12*ring;
      }
      gl_FragColor=vec4(color,alpha*visible);
      #include <colorspace_fragment>
    }`
 })
 const mesh=new T.InstancedMesh(geometry,material,64)
 mesh.name='Power-up beacons'
 mesh.renderOrder=3
 return mesh
}

// Stepped steel pressure plate, alternating warning blocks and a lit cap.
// The metal writes depth so the warning painted beneath it cannot bleed through.
function mines(){
 const profile=[[.56,.018],[.56,.095],[.49,.16],[.42,.16],[.42,.22],[.31,.27],[.23,.27],[.18,.311],[0,.311]]
 const geometry=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),24).toNonIndexed()
 const tint=[],c=new T.Color()
 const panels=[0x171429,0x4a475f,0xff2259,0x2a1c33,0x191326,0xff4166,0x861035,0xffc4cb]
 for(let i=0;i<24;i++)for(let j=0;j<panels.length;j++){
   c.setHex(j===1&&i%2?0xff3861:panels[j])
   for(let k=0;k<6;k++)tint.push(c.r,c.g,c.b)
 }
 geometry.setAttribute('color',new T.Float32BufferAttribute(tint,3))
 const mesh=new T.InstancedMesh(geometry,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),24)
 mesh.name='Pressure mines'
 return mesh
}

function upload(attribute,count){
 attribute.clearUpdateRanges()
 attribute.addUpdateRange(0,count*attribute.itemSize)
 attribute.needsUpdate=true
}

// Additive strips share a fixed triangle buffer. Position and tint are
// rebuilt from race time, so paused races and replays leave no stale wakes.
function ribbons(){
 const g=new T.BufferGeometry(),capacity=2048
 const pos=new T.BufferAttribute(new Float32Array(capacity*12),3).setUsage(T.DynamicDrawUsage)
 const color=new T.BufferAttribute(new Float32Array(capacity*16),4).setUsage(T.DynamicDrawUsage)
 const indices=[]
 for(let k=0;k<capacity*4;k+=4)indices.push(k,k+1,k+2,k+2,k+1,k+3)
 g.setAttribute('position',pos);g.setAttribute('color',color);g.setIndex(indices)
 const mesh=new T.Mesh(g,new T.MeshBasicMaterial({
   vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,
   forceSinglePass:true,blending:T.AdditiveBlending,toneMapped:false,fog:false
 }))
 mesh.name='Battle trails'
 mesh.renderOrder=5
 g.boundingSphere=new T.Sphere()
 const box=new T.Box3(),pt=new T.Vector3()
 let n=0,c,s,x,z,ink,y,grade
 function anchor(loc,tint,angle=loc.a){
   x=loc.x;z=loc.z;y=loc.y||0;grade=loc.grade||0;c=Math.cos(angle);s=Math.sin(angle);ink=tint
 }
 function point(i,l,h,d,alpha){
   pt.set(x+c*d-s*l,y+h+d*grade,z+s*d+c*l)
   box.expandByPoint(pt)
   pos.setXYZ(i,pt.x,pt.y,pt.z)
   color.setXYZW(i,ink.r,ink.g,ink.b,alpha)
 }
 function strip(l,h,d,w,v,k,f,b,a,fade=a){
   if(n>=pos.count)return
   point(n++,l,h-w,d,a);point(n++,l,h+w,d,a)
   point(n++,v,k-b,f,fade);point(n++,v,k+b,f,fade)
 }
 function ring(radius,height,width,power,steps){
   for(let i=0;i<steps;i++){
     const a=i*tau/steps,b=(i+1)*tau/steps
     strip(radius*Math.cos(a),height,radius*Math.sin(a),width,
           radius*Math.cos(b),height,radius*Math.sin(b),width,power)
   }
 }
 function flush(){
   mesh.visible=n>0
   g.setDrawRange(0,n/4*6)
   if(n){
     box.getBoundingSphere(g.boundingSphere)
     upload(pos,n);upload(color,n)
   }
   n=0;box.makeEmpty()
 }
 return {mesh,anchor,strip,ring,flush}
}

export function battleFx(scene,r,quality={},reduced=false){
 const signs=markers(),plates=mines(),trail=ribbons()
 const layers=[signs,plates],matrix=new T.Matrix4(),at={}
 const sign=signs.geometry.attributes.beacon
 const {anchor,strip,ring}=trail
 for(const mesh of layers){
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
   mesh.count=0;mesh.visible=false
 }
 signs.setColorAt(0,colors.vortex)
 signs.instanceColor.setUsage(T.DynamicDrawUsage)
 trail.mesh.visible=false
 scene.add(signs,plates,trail.mesh)
 let t,steps,low
 function marker(loc,mode,ink,size,h,depth=0,offset=0){
   if(signs.count>=sign.count)return
   h+=(loc.y||0)+offset*(loc.grade||0)
   const i=signs.count++
   if(depth){
     const c=Math.cos(loc.a),s=Math.sin(loc.a)
     matrix.set(-s*size,c*depth,0,loc.x+c*offset, 0,(loc.grade||0)*depth,1,h, c*size,s*depth,0,loc.z+s*offset, 0,0,0,1)
   }else matrix.makeScale(size,size,size).setPosition(loc.x,h,loc.z)
   signs.setMatrixAt(i,matrix)
   signs.setColorAt(i,ink)
   sign.setXY(i,mode,t)
 }
 function cache(q,gap){
   const loc=r.track.at(q.d,q.x,at),ink=colors[q.kind]
   const size=1.37+.76*clamp((gap-24)/65)
   marker(loc,3,ink,1.63,.057,3.48,-1.11)
   marker(loc,symbols[q.kind],ink,size,1.75+.54*(size-1.37)+(reduced?0:.105*Math.sin(3*t+q.d)))
 }
 function mine(q){
   const loc=r.track.at(q.d,q.x,at)
   marker(loc,4,colors.mines,2.08,.062,2.08)
   plates.setMatrixAt(plates.count++,matrix.makeRotationY(-loc.a).setPosition(loc.x,loc.y||0,loc.z))
 }
 // Two streams converge in the wake. Follow the road through each
 // section so the guide stays attached to the drafting line in a bend.
 function draft(p){
   const q=r.racers.find(q=>q.gridId===r.draftTarget)
   if(!q||q.finish||q.d-p.d<4||q.d-p.d>32)return
   const gap=q.d-p.d,fill=r.draftCharge
   for(let i=0;i<8;i++){
     const u=(i/8+(reduced?0:t*.75))%1
     const x=p.x+(q.x-p.x)*u
     anchor(r.track.at(p.d+u*gap,x,at),fill===1?colors.vortex:colors.sling)
     const intensity=(.38+.62*fill)*Math.sin(Math.PI*u)
     for(const side of sides){
       const edge=side*(1.61-.67*u)
       strip(edge,.4,.02,.025,edge+side*.09,.28,-1.48,.041,intensity,0)
       strip(edge,.25,.03,.05,edge+side*.16,.13,-2,.1,.36*intensity,0)
     }
   }
 }
 function tornado(q){
   const loc=r.track.at(q.d,q.x,at)
   anchor(loc,colors.vortex)
   const phase=reduced?0:(r.t-q.time)*7.4
   ring(.94,.12,.06,.86,steps)
   const turns=steps*2
   const strands=low||reduced||r.vortices.length>3?2:4
   for(let j=0;j<strands;j++){
     const start=phase+j*2.4
     let x=.22*Math.cos(start),z=.22*Math.sin(start),y=.12,width=0
     for(let i=1;i<=turns;i++){
       const u=i/turns,angle=start+u*11.2
       const radius=.22+1.37*u*u+.07*Math.sin(angle*2)*u
       const a=radius*Math.cos(angle)+.29*u*Math.sin(phase*.55+2*u)
       const b=radius*Math.sin(angle),h=.12+u*3.28
       const w=(.07+.14*u)*Math.sin(Math.PI*u)**.5
       strip(x,y,z,width,a,h,b,w,.17)
       strip(x,y,z,width*.24,a,h,b,w*.24,.85)
       x=a;y=h;z=b;width=w
     }
   }
 }
 function impact(q,age){
   const f=age/.65
   anchor(r.track.at(q.d,q.x,at),colors[q.kind]||colors.mines)
   ring(reduced?1.4:.56+3.4*f*(2-f),.18,.094,reduced?.41:1-f,steps)
   if(reduced)return
   for(let i=0;i<steps;i++){
     const a=i*2.4,v=(2.6+4*fract(i*.618))*age
     const h=.51+age*(1.8+6*fract(i*.31)-9*age)
     if(h<.08)continue
     const x=Math.cos(a),z=Math.sin(a)
     strip(x*v,h,z*v,.053,x*(v+.46),h+.36-.61*f,z*(v+.46),.006,1-f,0)
   }
 }
 function boost(q,guard,attack){
   const loc=r.track.at(q.d,q.x,at)
   const width=(q.halfWidth||.8)+.24,length=q.halfLength||2,base=q.lift||0
   anchor(loc,guard?colors.ram:attack?colors.attack:colors.sling,loc.a+(q.lean||0)+(q.yaw||0))
   if(guard){
     const pieces=steps/2
     for(let i=0;i<pieces;i++){
       const u=2*i/pieces-1,v=2*(i+1)/pieces-1
       const d=length+.71-u*u*.85,f=length+.71-v*v*.85
       const y=base+.98-.21*Math.abs(u),h=base+.98-.21*Math.abs(v)
       strip(width*u,y,d,.53,width*v,h,f,.53,.18)
       for(const side of sides)strip(width*u,y+.51*side,d,.049,width*v,h+.51*side,f,.049,.96)
     }
   }
   for(const side of sides){
     const l=side*width,h=base+.51
     if(guard){
       strip(l,h+.76,length-.14,.07,l,h+.47,-length,.023,.94,.24)
       strip(l,h+.04,length-.14,.043,l,h-.22,-length,.022,.86,.32)
     }
     const speed=reduced?1.5:3.6+.52*Math.sin(12*t)
     strip(.76*l,h,-length,.16,l,h-.18,-length-speed,.032,.88,0)
     if(!reduced)for(let i=0;i<(low?2:5);i++){
       const u=fract(t*2.1+i*.382),d=1.25-5.4*u
       const y=h-.28+.19*i,b=l*(1+.22*u)
       strip(b,y,d,.038,b*1.12,y-.11,d-1.35,.01,.87-.52*u,0)
     }
   }
 }
 return function draw(hidePlayer=false,survey=false){
   signs.count=plates.count=0
   const player=r.racers[0]
   low=quality.tier==='low'
   steps=low||reduced?12:quality.tier==='balanced'?18:24
   t=reduced?0:r.t
   if(!survey){
     if(r.draftCharge>0&&!hidePlayer)draft(player)
     for(const q of r.crates||empty){
       const gap=q.d-player.d
       if(!q.taken&&gap>-2&&gap<(low?148:214)&&Object.hasOwn(symbols,q.kind))cache(q,gap)
     }
     for(const q of r.mines||empty){
       if(plates.count>=plates.instanceMatrix.count)break
       if(!q.taken&&r.t>=q.time&&Math.abs(q.d-player.d)<105)mine(q)
     }
     for(const q of r.vortices||empty){
       const gap=q.d-player.d
       if(r.t>=q.time&&Math.abs(gap)<125&&(!hidePlayer||Math.abs(gap)>3.8))tornado(q)
     }
     for(const q of r.battleHits||empty){
       const age=r.t-q.time
       if(age>=0&&age<.65&&Math.abs(q.d-player.d)<100)impact(q,age)
     }
     for(const q of r.racers){
       if(q.finish||q===player&&hidePlayer||Math.abs(q.d-player.d)>105)continue
       const guard=q.guardUntil>r.t,attack=q.attackUntil>r.t
       if(guard||attack||q.slingUntil>r.t)boost(q,guard,attack)
     }
   }
   for(const mesh of layers){
     mesh.visible=mesh.count>0
     if(!mesh.visible)continue
     mesh.computeBoundingSphere()
     upload(mesh.instanceMatrix,mesh.count)
   }
   if(signs.visible){
     upload(sign,signs.count)
     upload(signs.instanceColor,signs.count)
   }
   trail.flush()
 }
}
