// A six-car electric set for the crossing below the Summarecon flyover.
// Local X follows the contact wire. Track, ballast and gantries are in
// summarecon.js. Only the rigid consist moves, leaving instance data static.
import * as T from 'three'
import {Batch} from './graphics.js'

const pitch=18.24,half=8.94,rail=.378
const silver='#ccd1d0',steel='#899495',rubber='#232931',red='#d71931',glass='#182f3a'

// Formed shoulders and a shallow crown, extruded along the carriage.
const profile=[[1.22,1.22],[1.4,1.38],[1.4,3.76],[1.35,3.95],[1.17,4.09],[.82,4.19],[0,4.23]]
function coach(low,night){
 const b=new Batch()
 for(const s of [-1,1]){
   for(let i=1;i<profile.length;i++){
     const [z,y]=profile[i-1],[w,h]=profile[i]
     b.quad([-half,y,z*s],[half,y,z*s],[half,h,w*s],[-half,h,w*s],i<4?silver:steel)
     if(w>0)b.quad([half*s,y,-z],[half*s,y,z],[half*s,h,w],[half*s,h,-w],steel)
   }
   b.quad([half*s,4.19,-.82],[half*s,4.19,.82],[half*s,4.23,.12],[half*s,4.23,-.12],steel)
   // Thin, separate gaskets and split door leaves avoid boxes per window.
   function panel(x,y,z,w,h,color){
     b.quad([x-w/2,y-h/2,z*s],[x+w/2,y-h/2,z*s],
       [x+w/2,y+h/2,z*s],[x-w/2,y+h/2,z*s],color)
   }
   panel(0,1.87,1.407,2*half,.34,red)
   panel(0,1.59,1.407,2*half,.098,'#ed7228')
   panel(0,3.68,1.407,2*half,.139,red)
   for(const x of [-8.04,-4.46,0,4.46,8.04]){
     const w=Math.abs(x)>7?.95:2.62
     panel(x,2.87,1.412,w,1.13,rubber)
     panel(x,2.87,1.426,w-.096,1.025,night?'#e3b675':glass)
     if(!low)panel(x,3.19,1.436,w-.112,.207,night?'#846d54':'#456471')
     if(w>1)panel(x,2.87,1.443,.063,1.054,rubber)
   }
   for(const x of [-6.69,-2.23,2.23,6.69]){
     panel(x,2.47,1.419,1.58,2.16,rubber)
     for(const k of [-1,1]){
       panel(x+.38*k,2.466,1.433,.71,2.062,'#bac2c1')
       panel(x+.38*k,2.89,1.446,.454,.837,night?'#c29a6c':glass)
     }
     panel(x,1.395,1.445,1.59,.06,steel)
   }
   // Suspended cabinets, bogie frames and flanged wheels on 1.07 m centres.
   b.box(3.3*s,1.066,0,2.27,.42,1.98,'#555d62')
   b.box(6.5*s,1.056,0,2.72,.33,1.87,rubber)
   for(const k of [-1,1]){
     const x=6.5*s+k*.92,r=.372,y=rail+r
     // Octagonal steel tyres. Inner and outer cheeks are visible past the axles.
     for(const side of [-1,1]){
       const z=.535*side
       const edge=(i,d)=>[x+r*Math.sin(i*Math.PI/4),y-r*Math.cos(i*Math.PI/4),z+d*side]
       for(let i=0;i<8;i++){
         if(!low)b.quad(edge(i,-.069),edge(i+1,-.069),edge(i+1,.069),edge(i,.069),'#535860')
         if(i%2===0)b.quad([x,y,z+.069*side],edge(i,.069),edge(i+1,.069),edge(i+2,.069),rubber)
       }
     }
   }
 }
 b.box(0,1.227,0,2*half,.16,2.44,'#44484a')
 b.box(0,1.051,0,3.93,.469,2.041,'#6b706f')
 // Rooftop cooling packs and inset louvres matter most in the flyover view.
 for(const side of [-1,1]){
   const x=side*2.1
   b.box(x,4.268,0,3.65,.247,1.79,'#bbc1be')
   for(const k of [-1,1]){
     const z=k*.403
     b.quad([x-1.59,4.404,z-.31],[x+1.59,4.404,z-.31],[x+1.59,4.404,z+.31],[x-1.59,4.404,z+.31],'#526069')
     if(!low)for(let i=-5;i<=5;i++){
       const a=x+i*.276
       b.quad([a,4.42,z-.31],[a+.056,4.42,z-.31],[a+.056,4.42,z+.31],[a,4.42,z+.31],steel)
     }
   }
 }
 return b.geometry()
}

// Batch the two driving ends, five rubber gangways and three current collectors
// into a second draw. Only the front carries white lamps.
function fittings(){
 const b=new Batch()
 for(const s of [-1,1]){
   const x=s*(pitch*2.5+half)
   const face=(y,z,d=0)=>[x+s*(.227-(y-2.3)*.099+d),y,z]
   function end(y,h,w,depth,color,offset=0){
     const lower=y-h/2,upper=y+h/2,left=offset-w/2,right=offset+w/2
     b.quad(face(lower,left,depth),face(lower,right,depth),face(upper,right,depth),face(upper,left,depth),color)
   }
   end(2.61,2.66,2.53,0,red)
   b.quad([x,3.95,-1.35],[x,3.95,1.35],face(3.94,1.265),face(3.94,-1.265),steel)
   b.box(x+s*.072,1.153,0,.483,.32,2.38,'#585b5d')
   b.box(x+s*.369,1.211,0,.257,.18,.34,rubber)
   end(3.11,1.41,2.48,.014,rubber)
   end(1.84,.24,2.53,.014,silver)
   end(3.664,.105,.88,.025,'#e5a23d')
   for(const k of [-1,1]){
     b.quad([x,1.28,1.39*k],face(1.28,1.265*k),face(3.94,1.265*k),[x,3.94,1.35*k],red)
     end(3.015,1.02,1.107,.029,'#27424e',.581*k)
     end(3.392,.217,1.107,.04,'#3f5962',.581*k)
     b.quad(face(2.51,k*.283,.049),face(2.51,k*.356,.049),
       face(2.952,k*.863,.049),face(2.952,k*.79,.049),rubber)
     end(2.177,.249,.527,.014,rubber,.864*k)
     end(2.177,.14,.373,.028,s>0?'#fff5b6':'#ff3425',.864*k)
   }
 }
 for(let i=-2;i<=2;i++)b.box(pitch*i,2.64,0,.401,2.84,2.675,'#44494d')
 for(const i of [-2.5,-.5,1.5]){
   const x=i*pitch+5.98
   b.box(x,4.265,0,2.46,.14,1.09,'#535963')
   for(const s of [-1,1]){
     const z=s*.363
     b.quad([x-.92,4.303,z],[x-.79,4.303,z],[x+.91,4.83,z],[x+.78,4.83,z],rubber)
     b.quad([x+.78,4.83,z],[x+.91,4.83,z],[x+.02,5.392,z],[x-.11,5.392,z],rubber)
   }
   // Top face touches the underside of the 35 mm contact wire.
   b.box(x,5.379,0,.237,.067,1.82,'#47392e')
 }
 return b.geometry()
}

export function commuterRail(group,origin,angle,quality={}){
 const low=quality.tier==='low',night=!!quality.climate?.night
 const train=new T.Group()
 train.name='Bekasi commuter'
 train.rotation.y=-angle
 group.add(train)
 function finish(g){
   g.computeVertexNormals()
   const m=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:34,specular:0x303438})
   if(night){
     m.customProgramCacheKey=()=>'commuter-rail-lamps'
     m.onBeforeCompile=shader=>{
       shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
         if(vColor.r>.49 && vColor.g>.27 && vColor.b<.5)outgoingLight+=vColor.rgb*.85;
         #include <opaque_fragment>
       `)
     }
   }
   return m
 }
 const shell=coach(low,night),ends=fittings()
 const cars=new T.InstancedMesh(shell,finish(shell),6)
 const detail=new T.Mesh(ends,finish(ends))
 cars.name='KRL coaches'
 detail.name='KRL cab and overhead collectors'
 const transform=new T.Matrix4()
 for(let i=0;i<6;i++)cars.setMatrixAt(i,transform.makeTranslation((i-2.5)*pitch,0,0))
 cars.receiveShadow=detail.receiveShadow=!low
 train.add(cars,detail)
 const c=Math.cos(angle),s=Math.sin(angle)
 function update(t){
   // Use the scene clock so seeking or rebuilding the district preserves
   // phase. Reset only after the rear cab clears the 440 m crossing.
   const x=(T.MathUtils.euclideanModulo(t+27.5,55)-27.5)*13+5
   train.visible=Math.abs(x)<276
   train.position.set(origin.x+c*x+s*2.36,0,origin.z+s*x-c*2.36)
   // District nodes have matrixAutoUpdate disabled by city.js.
   train.updateMatrix()
 }
 update(0)
 return update
}
