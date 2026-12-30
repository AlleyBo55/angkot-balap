import * as T from 'three'
import {cars} from './sim.js'
import {lights} from './nightTraffic.js'

const {smoothstep,clamp}=T.MathUtils
const samples=16
// Linear colours at the core and at the two shoulders of a light streak.
const ruby=[2.3,.116,.055, 1.33,.004,.023]
const ice=[.46,1.71,2.55, .012,.31,1.42]
const gold=[2.6,1.42,.42, 1.58,.14,.015]
const violet=[1.52,.35,1.81, .49,.014,.9]

// Store the lamps' real paths in world space, including body roll and
// damage to the hatch. A short shutter catches changes of line. The
// player's trails are shorter because the camera sits only 4 m behind.
export function afterglow(scene,models,game,reduced,quality={}){
 if(reduced)return ()=>{}
 const midnight=game.midnight||quality.climate?.midnight
 const units=models.slice(0,midnight?models.length:1).map((model,i)=>({
   model,fixture:lights[cars[game.racers[i].car].body],head:0,count:0,
   path:Array.from({length:samples},()=>({
     axis:new T.Vector3(),points:Array.from({length:i?2:4},()=>new T.Vector3())
   }))
 }))
 // Two ribbons per van and four extra for the player's turbo and slide.
 // The whole fleet shares a single draw and no extra textures.
 const capacity=(units.length*2+4)*samples
 const dynamic=array=>new T.BufferAttribute(array,3).setUsage(T.DynamicDrawUsage)
 const position=dynamic(new Float32Array(capacity*5*3))
 const color=dynamic(new Float32Array(capacity*5*3))
 const index=new T.BufferAttribute(new Uint16Array(capacity*24),1).setUsage(T.DynamicDrawUsage)
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',position);geometry.setAttribute('color',color);geometry.setIndex(index)
 const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({
   vertexColors:true,side:T.DoubleSide,blending:T.AdditiveBlending,transparent:true,
   depthWrite:false,forceSinglePass:true,fog:false,toneMapped:false
 }))
 mesh.name='Lamp trails'
 mesh.frustumCulled=false;mesh.visible=false
 mesh.renderOrder=3
 scene.add(mesh)
 const point=new T.Vector3()
 let cursor,count
 function capture(unit,q,t){
   const {model,fixture,path}=unit,prev=path[unit.head]
   if(t<prev.time||t-prev.time>.14||Math.abs(q.d-prev.d)>10)unit.count=0
   // Don't age a trail while paused. Cap history sampling at 120 Hz
   // independently of display refresh, keeping the newest pose exact.
   if(!unit.count||t>prev.time&&(unit.count===1||prev.time-path[(unit.head+samples-1)%samples].time>=1/120-1e-6)){
     unit.head=(unit.head+1)%samples
     unit.count=Math.min(samples,unit.count+1)
   }
   const sample=path[unit.head],hatch=model.userData.hatch
   sample.time=t;sample.d=q.d
   model.updateMatrix()
   hatch?.updateMatrix()
   sample.axis.setFromMatrixColumn(model.matrix,0).normalize()
   for(let i=0;i<2;i++){
     const sign=2*i-1,lamp=sample.points[i]
     lamp.set(sign*fixture[3],fixture[4],fixture[5])
     if(hatch)lamp.applyMatrix4(hatch.matrix)
     else lamp.z-=q.crush[i+2]*.12
     lamp.applyMatrix4(model.matrix)
     sample.points[i+2]?.set(sign*.72,.28,2.19).applyMatrix4(model.matrix)
   }
 }
 function ribbon(unit,lane,duration,width,energy,tint,slope,flare=0){
   if(energy<.008)return
   const {head,path}=unit
   for(let j=0;j<unit.count;j++){
     const item=path[(head-j+samples)%samples],axis=item.axis
     const age=game.t-item.time,u=Math.min(1,age/duration)
     point.copy(item.points[lane])
     // Trim the last segment even on a slow frame. Letting it run to
     // the previous frame would make the ribbons longer at lower FPS.
     if(age>duration){
       const newer=path[(head-j+samples+1)%samples]
       point.lerp(newer.points[lane],(age-duration)/(newer.time-item.time))
     }
     point.addScaledVector(axis,flare*u*u)
     const half=width*(1-.86*u),gain=energy*(1-u)
     const start=cursor
     for(let k=-2;k<=2;k++){
       const offset=(Math.abs(k)===2?k*.5:k*.19)*half
       const h=k?3:0,power=Math.abs(k)===2?0:gain
       position.setXYZ(cursor,point.x+axis.x*offset,point.y+(axis.y+slope)*offset,point.z+axis.z*offset)
       color.setXYZ(cursor++,power*tint[h],power*tint[h+1],power*tint[h+2])
     }
     if(j)for(let v=start;v<start+4;v++){
       const out=index.array
       out[count++]=v-5;out[count++]=v-4;out[count++]=v
       out[count++]=v;out[count++]=v-4;out[count++]=v+1
     }
     if(u===1)break
   }
 }
 return function update(hide){
   cursor=count=0
   const p=game.racers[0],t=game.t
   const reach=quality.pressure===2?0:quality.tier==='low'?24:quality.tier==='balanced'?40:62
   for(let i=0;i<units.length;i++){
     const unit=units[i],q=game.racers[i],gap=q.d-p.d
     if(hide||t<0||!unit.model.visible||q.v<6||q.wreckUntil>t||i&&(gap<=1||gap>=reach)){
       unit.count=0;continue
     }
     const pace=smoothstep(q.v,midnight?17:35,midnight?41:51)
     const braking=q.braking||!i&&(game.braking||game.drift)
     const slide=!i&&game.drift,burn=!i&&game.burst>0
     const turbo=midnight?smoothstep(q.turbo??0,.38,1)*pace:0
     const wake=i?0:burn?1.45:game.boost?1:turbo*.63
     const gain=Math.max(pace*(midnight?.81:.32),braking?smoothstep(q.v,6,21):0,wake*.58)
     if(gain<.008){unit.count=0;continue}
     capture(unit,q,t)
     if(unit.count<2)continue
     const light=i?gain*.68*smoothstep(gap,1,5)*(1-smoothstep(gap,.57*reach,reach)):gain
     const length=i?3.8+1.7*pace:.77+.7*gain+(braking?.56:0)
     for(let side=0;side<2;side++){
       const sign=2*side-1,damage=q.crush[side+2]
       const slope=clamp(.55*(q.x-p.x+sign*.8),-1.4,1.4)
       if(damage<.58)ribbon(unit,side,Math.min(.114,length/q.v),braking?.125:.085,light*(1-.78*damage),ruby,slope)
       if(i)continue
       ribbon(unit,side+2,Math.min(.084,(.68+wake*.96)/q.v),.094,wake,ice,slope,sign*.27)
       if(slide||burn)ribbon(unit,side+2,Math.min(.13,2.3/q.v),.051,.86,burn?gold:violet,slope,sign*.98)
     }
   }
   mesh.visible=count>0
   geometry.setDrawRange(0,count)
   if(!count)return
   for(const attr of [position,color,index]){
     attr.clearUpdateRanges()
     attr.addUpdateRange(0,attr===index?count:cursor*3)
     attr.needsUpdate=true
   }
 }
}
