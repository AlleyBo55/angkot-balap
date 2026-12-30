import * as T from 'three'

// Reuse the fixture and headlight centres in the rendered scene. Keep
// the two closest visible sources of each kind in fixed uniform arrays.
export function mistLights(uniforms){
 const source=Array.from({length:6},()=>new T.Vector4())
 const tone=source.map(()=>new T.Vector3())
 const rank=new Float32Array(6)
 const eye=new T.Vector3(),forward=new T.Vector3()
 const world=new T.Matrix3(),frustum=new T.Vector2()
 Object.assign(uniforms,{bulbs:{value:source},tints:{value:tone},world:{value:world},frustum:{value:frustum}})
 function accept(i,x,y,z,w,r,g,b){
   x-=eye.x;y-=eye.y;z-=eye.z
   const along=forward.x*x+forward.z*z
   const score=x*x+y*y+z*z
   if(along< -5||score>=rank[i+1])return
   if(score<rank[i]){
     source[i+1].copy(source[i]);tone[i+1].copy(tone[i]);rank[i+1]=rank[i]
   }else i++
   source[i].set(x,y,z,w)
   tone[i].set(r,g,b)
   rank[i]=score
 }
 return (scene,camera)=>{
   eye.copy(camera.position)
   camera.getWorldDirection(forward)
   world.setFromMatrix4(camera.matrixWorld)
   const p=camera.projectionMatrix.elements
   frustum.set(1/p[0],1/p[5])
   for(let i=0;i<6;i++){rank[i]=75*75;tone[i].setScalar(0);source[i].w=0}
   for(const group of scene.children){
     const bulbs=group.userData.streetBulbs
     if(bulbs){
       const {bulb,tone}=bulbs
       for(let i=0;i<bulb.count;i++)accept(0,bulb.getX(i),bulb.getY(i),bulb.getZ(i),bulb.getW(i),tone.getX(i),tone.getY(i),tone.getZ(i))
     }
     for(const shop of group.userData.shopBeams||[]){
       const {x,y,z,color}=shop
       accept(2,x,y,z,1,color.r,color.g,color.b)
     }
     if(group.name==='Night running lights'&&group.visible){
       const {lamp,aim}=group.geometry.attributes
       for(let i=0;i<group.geometry.instanceCount;i++){
         if(!lamp.getW(i))continue
         accept(4,lamp.getX(i),lamp.getY(i),lamp.getZ(i),aim.getW(i),aim.getX(i),aim.getY(i),aim.getZ(i))
       }
     }
   }
 }
}

// Integrate only as far as the first opaque surface. The half-size pass
// also extracts bloom. The two separable filters remove the spatial dither.
export const airLight=`
 uniform float humidity;
 uniform mat3 world;
 uniform vec2 frustum;
 uniform vec4 bulbs[6];
 uniform vec3 tints[6];
 vec3 integrate(vec2 uv,float jitter){
   float limit=min(63.,44.1/(490.-texture2D(zBuffer,uv).r*489.91));
   if(limit<=2.)return vec3(0.);
   vec3 direction=world*vec3((uv*2.-1.)*frustum,-1.);
   vec3 scatter=vec3(0.);
   float ds=limit/float(FOG_STEPS);
   for(int s=0;s<FOG_STEPS;s++){
     float d=(float(s)+jitter)*ds;
     vec3 pos=direction*d;
     float density=exp2(-.12*max(.0,pos.y+1.8)-.018*d)*smoothstep(2.,8.,d);
     vec3 sum=vec3(.0);
     for(int i=0;i<2;i++){
       if(bulbs[i].w>0.){
       vec3 delta=pos-bulbs[i].xyz;
       float spread=clamp(-delta.y,.0,12.);
       float radius=.76+spread*.44;
       float beam=1.-smoothstep(.03,1.,dot(delta.xz,delta.xz)/(radius*radius));
       sum+=tints[i]*beam*smoothstep(.0,.8,spread)*.076/(1.+spread*.23);
       }
       if(bulbs[i+2].w>0.){
       vec3 store=pos-bulbs[i+2].xyz;
       sum+=tints[i+2]*(.135/(1.+.28*dot(store,store)));
       }
       if(bulbs[i+4].w<=0.)continue;
       vec3 head=pos-bulbs[i+4].xyz;
       float reach=dot(head,tints[i+4]);
       vec3 axis=head-tints[i+4]*reach;
       float w=.27+.118*max(.0,reach);
       float focus=(1.-smoothstep(.0,1.,dot(axis,axis)/(w*w)))*smoothstep(.0,1.7,reach);
       sum+=vec3(.055,.046,.033)*focus*(1.-smoothstep(3.,29.,reach))*bulbs[i+4].w;
     }
     scatter+=sum*density;
   }
   return min(vec3(.36),humidity*ds*scatter);
 }
`
