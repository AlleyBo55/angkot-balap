import * as T from 'three'
import survey from './kotaSurvey.json' with {type:'json'}
import {vehicleHash} from './paintProfile.js'

// The skyline has measured image correspondences. The vehicle layer is
// seeded from the actual Blender shells, with no inference of hidden
// surfaces from unrelated photos. Both use one ellipse draw per batch.
function gaussianCloud(count,sky,air,damage){
 const g=new T.InstancedBufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
 g.setIndex([0,1,2,0,2,3])
 for(const [name,size] of [['centre',3],['axis',3],['sigma',3],['tint',4]]){
   g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(count*size),size))
 }
 g.instanceCount=count
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false,
   defines:sky?{SKYLINE:1}:{},uniforms:{
     strength:{value:1},dusk:{value:air?.night?1:0},rain:{value:air?.wet||0},
     damage:damage||{value:new T.Vector4()},fogTint:{value:new T.Color(0x96abbe)}},
   vertexShader:`
    attribute vec3 centre,axis,sigma;
    attribute vec4 tint;
    uniform float strength,dusk,rain;
    uniform vec4 damage;
    uniform vec3 fogTint;
    varying vec2 radius;
    varying vec4 rgba;
    // Project the three principal axes through the perspective Jacobian.
    // Cholesky factors of the resulting 2D covariance orient each quad.
    void main(){
      vec4 v=modelViewMatrix*vec4(centre,1.);
      if(v.z>-.14){gl_Position=vec4(2.,2.,2.,1.);return;}
      vec3 t=normalize(cross(abs(axis.y)<.94?vec3(0.,1.,0.):vec3(1.,0.,0.),axis));
      mat3 basis=mat3(modelViewMatrix)*mat3(t*sigma.x,cross(axis,t)*sigma.y,axis*sigma.z);
      vec3 a=vec3(1.,0.,-v.x/v.z)*basis;
      vec3 b=vec3(0.,1.,-v.y/v.z)*basis;
      float xx=sqrt(max(1.e-12,dot(a,a))),xy=dot(a,b)/xx;
      float yy=sqrt(max(1.e-12,dot(b,b)-xy*xy));
      radius=position.xy*2.65;
      v.xy+=mat2(xx,xy,0.,yy)*radius;
      rgba=tint;
      #ifdef SKYLINE
        // Preserve angular size and parallax at the real survey range.
        // The depth lies just inside the far plane, behind all road meshes.
        gl_Position=projectionMatrix*v;
        gl_Position.z=gl_Position.w*.9999994;
        vec3 facade=mix(tint.rgb*.81,tint.rgb*vec3(.037,.068,.12),dusk);
        rgba.rgb=mix(facade,fogTint,.30+.26*rain);
      #else
        vec3 n=normalize(normalMatrix*axis);
        float facing=dot(normalize(-v.xyz),n);
        vec2 ends=mix(damage.xz,damage.yw,smoothstep(-.92,.92,centre.x));
        float dent=mix(ends.x,ends.y,smoothstep(-1.7,1.7,centre.z));
        rgba.a*=smoothstep(.075,.44,facing)*(1.-smoothstep(.015,.23,dent));
        rgba.rgb*=1.-.66*dusk;
        rgba.rgb+=rain*pow(1.-abs(facing),3.)*vec3(.17,.26,.37);
        v.z+=.004;
        gl_Position=projectionMatrix*v;
      #endif
      rgba.a*=strength;
    }`,
   fragmentShader:`
     varying vec2 radius;
     varying vec4 rgba;
     void main(){
       float r2=dot(radius,radius);
       if(r2>7.||rgba.a<.002)discard;
       gl_FragColor=vec4(rgba.rgb,rgba.a*exp(-.5*r2));
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`})
 const cloud=new T.Mesh(g,m)
 cloud.name=sky?'Summarecon · KartaView':'Surface deposits'
 cloud.renderOrder=sky?-4:1
 cloud.frustumCulled=false
 cloud.layers.set(1)
 return cloud
}

export function skylineSplats(scene,track,quality){
 if(track.key!=='bekasi-kota')return
 const {origin,points}=survey,base=track.at(origin),air=quality.climate
 const half=quality.tier==='low'||quality.mobile
 const step=half?2:1
 const cloud=gaussianCloud(Math.ceil(points.length/step),true,air)
 const {centre,sigma,tint,axis}=cloud.geometry.attributes
 const rgb=new T.Color()
 // Stable far-to-near order for the northbound corridor. Individual
 // buildings are hundreds of metres farther apart than the lane width.
 const order=points.slice().sort((a,b)=>b[2]-a[2])
 for(let j=0;j<order.length;j+=step){
   const [x,y,z,color,r]=order[j],i=j/step,s=r*(half?1.12:.83)
   centre.setXYZ(i,base.x-x*Math.sin(base.a)+z*Math.cos(base.a),y,base.z+x*Math.cos(base.a)+z*Math.sin(base.a))
   sigma.setXYZ(i,s,s*1.08,s*.17)
   axis.setXYZ(i,-Math.cos(base.a),0,-Math.sin(base.a))
   rgb.setHex(color)
   tint.setXYZW(i,rgb.r,rgb.g,rgb.b,.88)
 }
 cloud.material.uniforms.fogTint.value=scene.fog.color
 scene.add(cloud)
 return d=>{
   cloud.visible=d>2460
   cloud.material.uniforms.strength.value=T.MathUtils.smoothstep(d,2460,2700)*(air.mist?.15:1)
 }
}

// Sample triangles directly instead of vertices to avoid highlighting
// dense bevels. Prefer larger faces and reject cabin interiors. Deposits
// are fixed to each panel, biased down toward the wheel spray line.
export function coatSplats(model,number,quality,hero=false){
 const shell=model.children.find(o=>o.material===model.userData.paint)
 const count=hero?(quality.tier==='low'?700:quality.mobile?1200:2600):quality.tier==='low'?180:520
 const cloud=gaussianCloud(count,false,quality.climate,model.userData.paint.userData.crush)
 const {centre,sigma,tint,axis}=cloud.geometry.attributes
 const source=shell.geometry,p=source.attributes.position,ids=source.index.array
 const a=new T.Vector3(),ab=a.clone(),ac=a.clone(),n=a.clone()
 let seed=vehicleHash(7936+number)
 const rand=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
 let k=0
 for(let j=0;j<count*28&&k<count;j++){
   const i=Math.floor(rand()*(ids.length/3))*3
   a.fromBufferAttribute(p,ids[i])
   ab.fromBufferAttribute(p,ids[i+1]).sub(a)
   ac.fromBufferAttribute(p,ids[i+2]).sub(a)
   n.crossVectors(ab,ac)
   if(n.lengthSq()<1.e-5*rand()**2)continue
   const u=Math.sqrt(rand()),v=rand()
   a.addScaledVector(ab,u*(1-v)).addScaledVector(ac,u*v)
   n.normalize()
   if(n.x*a.x+n.z*a.z*.39+n.y*(a.y-1)<0)n.negate()
   if(a.y<.225||n.y<-.46)continue
   const mud=1-T.MathUtils.smoothstep(a.y,.52,1.24)
   const grain=rand(),spot=.0026+rand()**3*.012
   const splash=rand()<mud*.63
   a.addScaledVector(n,.001)
   centre.setXYZ(k,a.x,a.y,a.z)
   axis.setXYZ(k,n.x,n.y,n.z)
   sigma.setXYZ(k,spot*(splash?1.65:1),spot*(splash?.76:1.+rand()**4*3.),spot*.18)
   const oxidized=splash?.39:.12
   tint.setXYZW(k,.016+grain*.23,.014+grain*.155,.013+grain*.094,oxidized*(.46+grain))
   k++
 }
 cloud.geometry.instanceCount=k
 shell.add(cloud)
 return gap=>{
   const max=(hero?32:quality.tier==='low'?7:16)/(1+.31*(quality.pressure||0))
   cloud.visible=Math.abs(gap)<max
   cloud.material.uniforms.strength.value=1-T.MathUtils.smoothstep(Math.abs(gap),max*.58,max)
 }
}
