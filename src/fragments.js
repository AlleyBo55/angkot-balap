import * as T from 'three'
import {cars} from './sim.js'
import {debrisPaint} from './vehicleVariant.js'

// Track the support below a moving shard, including through the crest of
// the flyover. Reuse the particle's station and a single road sample per
// step. Flat courses don't provide Y and incur no extra track lookups.
export function launchFloor(piece,p,d){
 piece.station=p.y==null?null:d
 piece.floor=p.y??0
 piece.tangent=p.a
}
export function slideFloor(piece,road,vx,vz,dt,scratch){
 if(piece.station===null)return 0
 piece.station+=(Math.cos(piece.tangent)*vx+Math.sin(piece.tangent)*vz)*dt
 const p=road.at(piece.station,0,scratch)
 const delta=(p.y??0)-piece.floor
 piece.tangent=p.a
 piece.floor=p.y??0
 return delta
}

// Each piece is modelled in a one metre box. A folded lip and a torn edge
// catch narrow moving highlights as the sheet tumbles through sunlight.
function fragmentShape(glass){
 const outline=glass?
   [[-.47,0,-.38],[.29,0,-.47],[.5,0,-.13],[-.18,0,.48]]:
   [[-.5,0,-.43],[-.28,.14,-.35],[-.12,.01,-.45],[.08,.1,-.37],[.49,-.02,-.43],
    [.42,.12,.26],[.31,.43,.47],[-.26,.41,.41],[-.43,.07,.28]]
 const centre=[.025,glass?.48:-.22,-.03],vertices=[]
 for(let i=0;i<outline.length;i++){
   const a=outline[i],b=outline[(i+1)%outline.length]
   vertices.push(...a,...centre,...b)
   if(glass)vertices.push(...a,...b,0,-.48,0)
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 geometry.computeVertexNormals()
 return geometry
}

function batch(scene,glass,capacity){
 const material=glass?
   new T.MeshPhongMaterial({shininess:95,specular:0xf2fcff,transparent:true,opacity:.77,depthWrite:false}):
   new T.MeshStandardMaterial({roughness:.32,metalness:.35,side:T.DoubleSide})
 const mesh=new T.InstancedMesh(fragmentShape(glass),material,capacity)
 mesh.name=glass?'Lens fragments':'Torn panels'
 mesh.frustumCulled=false
 mesh.visible=false
 mesh.count=0
 // Tiny airborne fragments do not participate in the shadow pass.
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 mesh.setColorAt(0,new T.Color())
 mesh.instanceColor.setUsage(T.DynamicDrawUsage)
 scene.add(mesh)
 const pieces=Array.from({length:capacity},()=>({
   life:0,heat:0,tint:new T.Color(),position:new T.Vector3(),velocity:new T.Vector3(),
   size:new T.Vector3(),spin:new T.Vector3(),angle:new T.Euler()
 }))
 return {mesh,pieces,glass,cursor:0}
}

// The render clock and random stream are separate from the deterministic
// vehicle simulation. Repeated impacts recycle the oldest pieces in place.
export function fragments(scene,r,rivalSparks,quality={}){
 const pools=[batch(scene,false,32),batch(scene,true,96)]
 const dummy=new T.Object3D()
 const embers=[]
 const traffic=r.traffic??[]
 const fleet=[...r.racers,...traffic]
 const previous=fleet.map(q=>({time:q.lastHit,damage:q.damage,crush:q.crush.slice()}))
 const paint=fleet.map((q,i)=>new T.Color(cars[q.car]?.color??debrisPaint(i-r.racers.length,quality.outing)))
 const panel=new T.Color(0x797e80),trimColor=new T.Color(0x25272a)
 const windowTint=new T.Color(0x9fc8ce),lensTint=new T.Color(0xd3e5e9)
 const amber=new T.Color(0xffb442),red=new T.Color(0xed2613)
 const point={x:0,z:0,a:0}
 const impact={type:'RIVAL',d:0,xRoad:0,v:0,x:0,end:0,force:0}
 let seed=1827,last=null,busy=false
 const random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
 function eject(hit,index=0){
   const vehicle=fleet[index]
   const metal=hit.type==='BARRIER'||hit.type==='ROADWORKS'
   if(hit.force<(metal?.74:.49))return
   busy=true
   const f=hit.force
   const p=r.track.at(hit.d,hit.xRoad,point)
   const heading=p.a+vehicle.lean+vehicle.yaw+(vehicle.spin||0)
   const c=Math.cos(heading),s=Math.sin(heading)
   const side=Math.sign(hit.x)||1,front=hit.end>0
   const corner=(front?0:2)+(side>0?1:0)
   const damaged=vehicle.crush[corner]>.28
   const body=paint[index]
   if(vehicle!==r.racers[0])rivalSparks?.(hit.d+hit.end*vehicle.halfLength,
     hit.xRoad+hit.x*vehicle.halfWidth,hit.v,f,Math.ceil(22*f))
   // Include chips from the other vehicle when it took the same impulse.
   let second=panel
   if(!metal)for(let k=0;k<fleet.length;k++){
     const q=fleet[k]
     if(k===index||q.lastHit!==vehicle.lastHit||Math.abs(q.d-hit.d)>=6.15||Math.abs(q.x-hit.xRoad)>=2.4)continue
     second=paint[k]
     break
   }
   const budget=quality.tier==='low'?.37:quality.tier==='balanced'?.69:1
   for(let j=0;j<pools.length;j++){
     const pool=pools[j]
     const glass=pool.glass
     const quantity=glass?(f>.63||damaged?Math.ceil(18*f*budget):0):Math.max(2,Math.ceil(f*(damaged?7:4)*budget))
     for(let i=0;i<quantity;i++){
       const b=pool.pieces[pool.cursor++%pool.pieces.length]
       const trim=!glass&&i%3===2,lamp=glass&&Math.abs(hit.end)>.66&&i%3===0
       const fromWindow=glass&&!lamp&&damaged
       const length=glass?.035+random()*.102:trim?.27+random()*.27:(.153+random()*.34)*f
       b.size.set(length,glass?.009:.044+length*.13,length*(trim?.22:.42+random()*.46))
       const tint=lamp?(front?amber:red):glass?(fromWindow?windowTint:lensTint):
         trim?trimColor:i%3===1?second:body
       b.tint.copy(tint)
       const across=vehicle.halfWidth*(lamp?side:hit.x)+(random()-.5)*.26
       const along=vehicle.halfLength*hit.end*(fromWindow?.82:1)
       launchFloor(b,p,hit.d+along)
       b.floor+=(p.grade??0)*along
       b.position.set(p.x+c*along-s*across,b.floor+(fromWindow?1.33:trim?.36:.61)+random()*.32,p.z+s*along+c*across)
       // A glancing hit throws pieces tangentially. Debris striking a
       // concrete barrier is deflected back into the road.
       const outward=metal?-side:Math.abs(hit.x)>.6?side:i%2?1:-1
       const lateral=outward*f*(2+random()*7)+.28*(vehicle.lat+vehicle.slide)
       const forward=hit.v*(.63+random()*.36)+f*(hit.end*4+random()*7-3.5)
       b.velocity.set(c*forward-s*lateral,(1.6+random()*(glass?5.6:4.7))*f,s*forward+c*lateral)
       b.angle.set(random()*3,heading,random()*3)
       b.spin.set(12-random()*24,20-random()*40,26-random()*52).multiplyScalar(f)
       b.life=1.33+random()*.89
       b.heat=!glass&&!trim&&f>.67?f:0
     }
   }
 }
 return function step(dt){
   embers.length=0
   const low=quality.tier==='low',balanced=quality.tier==='balanced'
   if(r.hit&&last!==r.hit){last=r.hit;eject(last)}
   // CPU rivals also collide out of contact with the player. Derive the
   // struck corner from this impulse, ignoring earlier accumulated dents.
   for(let i=1;i<fleet.length;i++){
     const q=fleet[i],prior=previous[i]
     if(q.lastHit===prior.time)continue
     let corner=0,loss=0
     for(let j=0;j<4;j++){
       const change=q.crush[j]-prior.crush[j]
       if(change>loss){corner=j;loss=change}
       prior.crush[j]=q.crush[j]
     }
     const force=Math.min(1,Math.sqrt(Math.max(loss,q.damage-prior.damage)*3.25))
     prior.damage=q.damage;prior.time=q.lastHit
     if(q.finish||q.lastHit<0||force<.49||Math.abs(r.racers[0].d-q.d)>(low?38:balanced?73:115))continue
     if(q.car===undefined&&q.d>=r.track.length-40)continue
     if(q.lastHit===r.racers[0].lastHit&&Math.abs(q.d-r.racers[0].d)<6.15)continue
     if(r.blast?.target===i&&r.t-r.blast.time<1.2)continue
     impact.d=q.d;impact.xRoad=q.x;impact.v=q.v
     impact.x=corner%2?1:-1;impact.end=corner<2?1:-1;impact.force=force
     eject(impact,i)
   }
   if(!busy)return embers
   busy=false
   const friction=Math.exp(-7.8*dt),damping=Math.exp(-13*dt)
   for(let j=0;j<pools.length;j++){
     const {pieces,mesh,glass,cursor}=pools[j]
     mesh.count=0
     const drag=Math.exp(-dt*(glass?1.04:.53))
     const limit=low?(glass?24:10):balanced?(glass?54:19):pieces.length
     for(let i=0;i<pieces.length;i++){
       const b=pieces[i]
       if(b.life<=0||(b.life-=dt)<=0)continue
       // On a quality change retire older pieces, keeping fresh impacts.
       if((cursor-1-i+pieces.length)%pieces.length>=limit){b.life=0;continue}
       const {position,velocity,size,angle,spin}=b
       velocity.multiplyScalar(drag)
       velocity.y-=9.81*dt
       position.addScaledVector(velocity,dt)
       position.y+=slideFloor(b,r.track,velocity.x,velocity.z,dt,point)
       angle.set(angle.x+spin.x*dt,angle.y+spin.y*dt,angle.z+spin.z*dt)
       dummy.rotation.copy(angle)
       dummy.scale.copy(size).multiplyScalar(Math.min(1,b.life*5))
       dummy.position.copy(position)
       dummy.updateMatrix()
       // Support distance of the rotating fragment above the road plane.
       const m=dummy.matrix.elements
       const ground=b.floor+.016+.48*(Math.abs(m[1])+Math.abs(m[5])+Math.abs(m[9]))
       if(position.y<ground){
         m[13]=position.y=ground
         if(velocity.y<0){
           const bounce=velocity.y<-.74
           velocity.y=bounce?-velocity.y*(glass?.44:.29):0
           const traction=bounce?.64:friction
           velocity.x*=traction;velocity.z*=traction
           spin.multiplyScalar(bounce?-.61:damping)
         }
       }
       mesh.setColorAt(mesh.count,b.tint)
       mesh.setMatrixAt(mesh.count++,dummy.matrix)
       if(b.heat>0){
         b.heat=Math.max(0,b.heat-dt*1.23)
         if(b.heat>.07)embers.push(b)
       }
     }
     mesh.visible=mesh.count>0
     if(mesh.visible){
       busy=true
       mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
     }
   }
   return embers
 }
}
