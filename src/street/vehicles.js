import * as T from 'three'
import {coatSplats} from '../splats.js'
import {cars} from '../sim.js'
import {formBody} from './coachwork.js'
import {Batch} from '../graphics.js'
import {vehicleHash} from '../paintProfile.js'

// The authored rim, glass, livery, bumper and track are left in place.
// Form the guard at the back of each actual rear tyre, including twin rears.
// The strip, captive fasteners and ribbed rubber share a single draw.
function guards(m,seed){
 const {radius,pivots}=m.userData.wheels,scale=m.scale
 const rear=pivots.filter(p=>p.x>0&&p.z>0)
 if(!rear.length)return
 const axle=rear[0].z,r=radius/scale.y
 const centre=rear.reduce((s,p)=>s+p.x,0)/rear.length
 const width=(rear.length===2?.427:radius*.685)/scale.x
 const b=new Batch()
 for(const side of [-1,1]){
   const x=side*centre,z=axle+(radius+.041)/scale.z
   const length=(.57+(vehicleHash(seed+13+side)%31)/1000)*r
   b.box(x,0,z,width,.039,.023,'#363734')
   for(const u of [-.345,0,.345])b.box(x+u*width,0,z+.014,.014,.015,.013,'#afb1a5')
   // Narrow the bottom edge, bend backwards and roll the outer corners.
   function pt(u,t){
     return [x+u*width*(1-.091*t*t),-t*length+.017*t*t*Math.abs(2*u)**6,z+.017*t*t]
   }
   for(let j=0;j<3;j++)for(let i=0;i<12;i++){
     const l=i/12-.5,h=(i+1)/12-.5
     b.quad(pt(l,j/3),pt(l,(j+1)/3),pt(h,(j+1)/3),pt(h,j/3),
       j===2?'#423d36':i%2?'#232425':'#2e2e2c')
   }
 }
 const g=b.geometry();g.computeVertexNormals()
 const rubber=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.76}))
 rubber.position.y=r*1.091
 // Pivot at the retaining strip so wind can lift only the free edge.
 rubber.position.z=axle+(radius+.041)/scale.z
 g.translate(0,0,-rubber.position.z)
 rubber.name='Rear splash guards';rubber.receiveShadow=true
 m.add(rubber)
 return rubber
}

export function streetFinish(m,seed,quality,driver=false){
 const updates=[]
 const shell=m.children.find(o=>o.material===m.userData.paint)
 const trim=formBody(m,driver?cars[seed].body:shell.name,seed,driver)
 // Passenger bodies include their own factory rear aprons.
 const skirt=driver?null:guards(m,seed)
 const cargo=m.children.find(o=>o.name==='ParcelBox'||o.name==='MarketBed')
 for(const part of [shell,cargo]){
   if(!part)continue
   // Sample each separate cargo surface in its own local coordinates.
   const root=part===shell?m:{children:[part],userData:{paint:part.material}}
   updates.push(coatSplats(root,seed+(part===shell?0:487),quality,driver))
   const cloud=part.getObjectByName('Surface deposits')
   const {centre,sigma,tint}=cloud.geometry.attributes
   const {pivots,radius}=m.userData.wheels
   for(let i=0;i<cloud.geometry.instanceCount;i++){
     const h=centre.getY(i)*m.scale.y
     const z=centre.getZ(i)
     let spray=0
     for(const hub of pivots){
       const behind=(z-hub.z)*m.scale.z
       spray=Math.max(spray,(1-T.MathUtils.smoothstep(Math.abs(behind-radius-.08),.07,.61))*
         (1-T.MathUtils.smoothstep(h,.28,.87)))
     }
     // Trailing mud fans at the wheels. Thin vertical runoff on the cargo doors.
     const size=1+.34*(1-T.MathUtils.smoothstep(h,.49,.82))+spray
     sigma.setX(i,sigma.getX(i)*size)
     sigma.setY(i,sigma.getY(i)*(part===cargo?2.6:1+spray))
     tint.setW(i,Math.min(.72,tint.getW(i)*(1+.58*spray)))
   }
 }
 return (gap,v=0,dist=0)=>{
   trim.visible=driver||Math.abs(gap)<(quality.mobile?24:42)
   for(const update of updates)update(gap)
   if(skirt){
     skirt.visible=Math.abs(gap)<(quality.mobile?19:32)
     if(skirt.visible)skirt.rotation.x=-1*Math.min(1,v/40)**2*(.34+.039*Math.sin(dist*1.61+seed))
   }
 }
}
