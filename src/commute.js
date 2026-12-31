import {contactPatch} from './vehicleSurfaces.js'
import {bikeFinish} from './vehicles/bikes.js'
import {ramp,deckEnd} from './flyoverProfile.js'
import {onToll,groundLane} from './japek.js'
import * as T from 'three'
import {banks,southBank} from './banks.js'
import {divided,oppositeCentre} from './boulevards.js'
import {model} from './models.js'
import {vehicleHash as hash} from './paintProfile.js'
import meshes from './commute-meshes.json'
import branches from './sideRoads.json' with {type:'json'}
import blocks from './neighbourhood.json' with {type:'json'}

// All distances are absolute along the course. A signed speed, phase and
// pitch define each stream, so neighbours agree when a district reloads.
const cars=[
 ['lane',-1.92,-11.8,41,11],['lane',1.91,-8.7,49,37],
 ['deck1',-3.65,19.1,79,26],['deck1',.18,23.5,94,5],['deck1',3.64,27.8,132,79],
 ['deck2',3.65,-20.9,67,17],['deck2',-.13,-24.6,97,63],['deck2',-3.7,-28.9,131,42]
]
const avenueCars=[['avenue',-1.86,-13.1,39,6],['avenue',1.74,-9.7,32,29]]
const avenueBikes=[['avenue',0,-11.7,22,14],['avenue',3.02,-8.2,36,27]]
const riders=[['lane',.05,-10.6,37,4],['lane',3.78,-8.1,41,24]]
const paint=['#c5e1eb','#ffffff','#565b66','#ffcdb6','#77808b','#d35343','#4a5973','#fffdea']
const hats=['#e2e8ec','#ffcd79','#e8fdcf','#94b9ff','#c1b3b3']
// The low three hash bits still select the original factory colour. Two
// more select a cool, sun-faded or dusty coat. Reuse the same swatches in
// every district so crossing a streaming boundary never changes the car.
const finishes=[[1,1,1],[.77,.81,.87],[1,.92,.80],[.64,.62,.59]]
const trafficPaint=finishes.flatMap(([r,g,b])=>paint.map(c=>new T.Color(c).multiply(new T.Color(r,g,b))))
const helmetPaint=hats.map(c=>new T.Color(c))
const tile=['#d6b39b','#da9d80','#f3eee0','#b4c1c4','#d69276','#d6dcdb']

// The oncoming stream shares one compact mesh. Project the existing MPV
// sheet per panel so the front, rear and side never sample across a seam.
// Bake the UVs once for both the race and the native mesh export.
let roadCar
function dressTraffic(mesh,finish,night,compact){
 if(!roadCar){
   roadCar=mesh.geometry.toNonIndexed()
   const {position:p,color:c}=roadCar.attributes
   const uv=new T.BufferAttribute(new Float32Array(2*p.count),2)
   const swatch=new T.Color(),surface=[]
   for(let i=0;i<p.count;i+=3){
     const code=swatch.fromBufferAttribute(c,i).getHex()
     // The export includes a solid 18 mm box for the contact patch.
     // Omit all six faces. The fleet footprint below follows the tyres.
     if(code===0x262429)continue
     surface.push(i,i+1,i+2)
     const panel=code===0xdcd9d0,glass=code===0x27333d
     const hub=code===0xafaead
     const centre=Math.abs(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3
     const side=centre>(glass?.747:.787)
     for(let j=i;j<i+3;j++){
       const x=p.getX(j),y=p.getY(j),z=p.getZ(j)
       let u=35,v=20 // Neutral corner for trim.
       if(hub){
         u=95+155*(z-(z<0?-1.266:1.312))
         v=547-155*(y-.32)
         c.setXYZ(j,.9,.9,.9)
       }else if((panel&&Math.abs(x)<.89||glass)&&centre<.898){
         if(side){
           u=T.MathUtils.clamp(299+z*133,37,566)
           v=glass?420-(y-1.038)*131:552-(y-.23)*153
         }else{
           u=z<0?448-x*135:151+x*132
           v=glass?111-(y-1.038)*125:(z<0?248:242)-(y-.23)*153
         }
         const brightness=glass?.72:.78+.22*y
         c.setXYZ(j,brightness,brightness,brightness)
       }
       uv.setXY(j,u/600,1-v/600)
     }
   }
   roadCar.setIndex(new T.BufferAttribute(Uint16Array.from(surface),1))
   roadCar.setAttribute('uv',uv)
   roadCar.userData.shared=true
 }
 mesh.geometry=roadCar
 if(!compact){
   mesh.material.dispose()
   mesh.material=new T.MeshStandardMaterial({vertexColors:true,metalness:.22,roughness:.32})
 }
 const m=mesh.material
 m.map=finish
 m.customProgramCacheKey=()=>night?'commute-night':'commute-day'
 m.onBeforeCompile=shader=>{
   // Only the enamel changes between instances. Keep plated wheels,
   // glass and headlamps neutral and let the optics emit after dark.
   shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',`
     #include <color_vertex>
     if(color.g<.76||abs(position.x)>.9||color.b<.68)vColor.rgb=color;
   `)
   if(night)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     if(vMapUv.y>.95&&vMapUv.x<.07&&vColor.r>.98)
       outgoingLight+=vColor.rgb*1.85;
     #include <opaque_fragment>
   `)
 }
}
// The three lamp paints share a full red channel, unlike the bodywork.
// Use the same shoulder intersections as sideRoads and neighbourhood.
// Park back from the lip, facing the actual tangent of the approach.
export function waitingRiders(road,key){
 const start=key*120,kota=road.key==='bekasi-kota',queue=[]
 function approach(d,side,p,along,across,y){
   if(onToll(road,d)||d<start||d>=start+120||d<2||kota&&d>=2250)return
   if(across*side<3.2||Math.abs(along)>1.4*Math.abs(across))return
   if(side>0&&(divided(road,d,6)||banks(road,d))||side<0&&kota&&southBank(d))return
   const h=hash(Math.round(d*10)+side)
   if(h%5>2||queue.some(q=>Math.abs(q.d-d)<22))return
   const u=Math.cos(p.a),v=Math.sin(p.a)
   const b=side*(1.93+h%9*.08),a=b*along/across
   queue.push({d,x:p.x+a*u-b*v,z:p.z+a*v+b*u,y,a:p.a+Math.atan2(-across,-along),
      turn:(h%11-5)*.044,tint:hats[h%hats.length]})
 }
 for(const [d,side,,u,w] of branches[road.key]||[]){
   if(d<start||d>=start+120)continue
   approach(d,side,road.at(d,side*7.36),u,w,.008+(d%5)*.00076)
 }
 if(road.key==='kalimalang'){
   for(let i=key-1;i<=key+1;i++)for(const [d,x,e,z] of blocks.roads[i]||[]){
     if(x!==-7.3&&z!==-7.3)continue
     const from=x===-7.3?d:e
     if(from<start||from>=start+120)continue
     const p=road.at(from,-7.3),q=x===-7.3?road.at(e,z):road.at(d,x)
     const u=Math.cos(p.a),v=Math.sin(p.a),dx=q.x-p.x,dz=q.z-p.z
     approach(from,-1,p,u*dx+v*dz,u*dz-v*dx,.009+(Math.abs(d)%7)*.00046)
   }
 }
 return queue
}

export function commute(group,road,key,local){
 const start=key*120,stop=start+120
 const kota=road.key==='bekasi-kota',east=road.key==='kalimalang'||kota
 const profile=kota?southBank:d=>banks(road,d),side=kota?-1:1
 const bank=profile(start)
 const dual=divided(road,start+60,60)
 const waiting=waitingRiders(road,key)
 if(waiting.length){
   const bikes=model('MotorBebek',waiting,meshes)
   bikes.name='Ojek'
   bikeFinish(bikes,true)
   group.add(bikes)
 }
 const japek=onToll(road,start)&&start<1200
 const flyover=kota&&stop>ramp&&start<deckEnd
 if(!bank&&!dual&&!japek&&!flyover)return
 // A pair of pitched roof rows fills the gaps behind street facades. Avoid
 // placing them across the access streets or on mapped landmark premises.
 if(east&&!kota){
   const houses=[]
   for(let d=start;d<stop;d+=10){
     if(local.junctions.some(j=>Math.abs(j-d)<10))continue
     for(const s of [-1,1]){
       if(!local.clear(d,s))continue
       const base=s<0?27:banks(road,d).lane+24
       for(let k=0;k<2;k++){
         const h=hash(d*39+k*5+s*4199)
         if(h%6===1||s>0&&k===0&&local.bridges.some(t=>Math.abs(t-d)<10))continue
         const x=(base+12*k+h%17*.075)*s
         if(local.settled&&!local.settled(d+3.5,x))continue
         if(local.vacant&&!local.vacant(d+3.5,x,4.6))continue
         houses.push({...road.at(d+3.5,x),turn:(h%11-5)*.024,
            scale:[.89+(h>>>13)%5*.052,.84+(h>>>8)%5*.16,.92+(h>>>19)%5*.049],tint:tile[h%tile.length]})
         local.front(houses.at(-1),h)
       }
     }
   }
   if(houses.length){
     const roofs=model('AtapKampung',houses,meshes)
     roofs.castShadow=false
     roofs.material.specular.setHex(0x110b09)
     group.add(roofs)
   }
 }
 const transform=new T.Matrix4()
 function stream(name,lanes,palette){
   const bike=name==='MotorBebek',max=bike?24:48
   const mesh=model(name,Array.from({length:max},()=>({x:0,a:0,z:0})),meshes)
   if(bike)bikeFinish(mesh)
   else if(local.mpv)dressTraffic(mesh,local.mpv,local.night,compact)
   const swatches=new Int8Array(max).fill(-1)
   mesh.material.side=T.DoubleSide
   mesh.castShadow=!!dual&&!compact
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
   const centre=road.at(start+60,japek?-30:bank?32*side:13)
   mesh.boundingSphere=new T.Sphere(new T.Vector3(centre.x,6,centre.z),104)
   group.add(mesh)
   let contact
   if(!bike&&mesh.geometry===roadCar){
     const pad=contactPatch('commute',2.34,4.96,[[.811,-1.266],[.811,1.312]])
     pad.geometry.rotateX(-Math.PI/2).translate(0,.021,0)
     contact=new T.InstancedMesh(pad.geometry,pad.material,max)
     contact.name='Perjalanan contact'
     contact.boundingSphere=mesh.boundingSphere
     contact.instanceMatrix=mesh.instanceMatrix
     group.add(contact)
   }
   return t=>{
     let count=0,paintChanged=false
     for(const [field,laneShift,speed,pitch,phase] of lanes){
       const bridge=field==='bridge',crossing=field==='avenue',floor=crossing||field==='lane'||japek,shift=phase+t*speed
       const first=Math.floor((start-shift)/pitch),last=Math.ceil((stop-shift)/pitch)
       for(let i=first;i<=last;i++){
         const h=hash(i+phase*79)
         const d=i*pitch+shift+(h%127-63)*.0032*pitch
         if(d<start||d>=stop)continue
         let offset,next
         if(bridge){
           if(d<ramp||d>=deckEnd)continue
           offset=next=12.25
         }else if(japek){
           offset=next=0
         }else if(crossing){
           const range=divided(road,d)
           if(!range||d<range[0]+4||d>range[1]-4)continue
           offset=next=oppositeCentre(range)
         }else{
           if(kota&&d>=920||!east&&d>=(floor?510:493)||d>5380)continue
           offset=side*profile(d)[field]
           next=side*profile(d+1)[field]
         }
         const x=offset+laneShift+(h%7-3)*(crossing?.025:.049)
         const a=road.at(d,x),b=road.at(d+1,x+next-offset)
         if(japek){
           a.z=groundLane(a.x)+x
           b.z=groundLane(b.x)+x
         }
         // Build the axle frame from the normalized segment direction.
         // The translation and yaw move each frame, the tint does not.
         const dx=b.x-a.x,dz=b.z-a.z,length=Math.sqrt(dx*dx+dz*dz)
         const inv=(speed>0?-1:1)/(length||1)
         const c=dz*inv,s=length?dx*inv:inv
         const sx=bike?1:.97,sy=bike?1:.83+(h>>>8)%4*.081,sz=bike?1:.91+(h>>>12)%5*.052
         const tangent=bridge?(b.y-a.y)*inv:0
         const cos=1/Math.sqrt(1+tangent*tangent),sin=tangent*cos
         transform.set(c*sx,-s*sin*sy,s*cos*sz,a.x,
                       0,cos*sy,sin*sz,bridge?a.y:japek?-.061:crossing?-.032:floor?-.007:11.221,
                       -s*sx,-c*sin*sy,c*cos*sz,a.z, 0,0,0,1)
         mesh.setMatrixAt(count,transform)
         if(bike)mesh.userData.roll?.(count,-d)
         const slot=(h>>>16)%palette.length
         if(swatches[count]!==slot){
           swatches[count]=slot
           mesh.setColorAt(count,palette[slot])
           paintChanged=true
         }
         count++
       }
     }
     if(contact)contact.count=count
     mesh.count=count
     if(count)mesh.instanceMatrix.needsUpdate=true
     if(paintChanged)mesh.instanceColor.needsUpdate=true
   }
 }
 const compact=local.tier==='low'
 const laneCars=japek?[['japek',-5.3,17.3,51,1],['japek',-1.75,21.4,70,28],['japek',1.75,24.6,86,61]]:bank?(compact?[cars[0],cars[1],cars[3],cars[6]]:cars):[]
 const laneBikes=bank&&!compact?[...riders]:[]
 if(flyover){
   laneCars.push(['bridge',-1.85,-13,72,24],['bridge',1.85,-16,89,61])
   if(!compact)laneBikes.push(['bridge',3.1,-10,53,8])
 }
 const roadCars=stream('Perjalanan',dual?laneCars.concat(avenueCars):laneCars,trafficPaint)
 if(dual)laneBikes.push(...(compact?[avenueBikes[0]]:avenueBikes))
 const motorcycles=laneBikes.length?stream('MotorBebek',laneBikes,helmetPaint):null
 let last
 group.userData.commute=t=>{
   if(t===last)return
   last=t
   roadCars(t)
   motorcycles?.(t)
 }
 group.userData.commute(0)
}
