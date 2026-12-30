import {Vector3,Quaternion} from 'three'

// Small compound hulls in road coordinates. Local +z points back toward the
// approaching driver. Each body rotates about its own centre of mass.
const shapes={
 Cone:{cy:.17,inertia:.056,rebound:.38,drive:.81,up:.176,sections:[[0,.225,.225],[.72,.049,.049]]},
 Drum:{cy:.31,inertia:.11,rebound:.29,drive:.61,up:.123,sections:[[0,.275,.275],[.81,.205,.205],[.9,.11,.03]]},
 Barricade:{cy:.345,inertia:.24,rebound:.17,drive:.38,up:.065,sections:[[0,.79,.28],[.21,.79,.28],[.85,.78,.14]]},
 RoadArrow:{cy:.82,inertia:.96,rebound:.12,drive:.29,up:.041,sections:[[0,.69,.395],[.46,.7,.38],[1.35,.74,.12],[2.5,.74,.12],[2.61,.605,.066]]}
}
const dt=1/120
const down=new Vector3(),lever=new Vector3(),velocity=new Vector3(),delta=new Vector3(),turn=new Quaternion()
const clamp=(x,n)=>Math.max(-n,Math.min(n,x))

export function tumble(part){
 const spec=shapes[part.name],{side,speed}=part.hit
 const v=Math.min(speed,58),cy=spec.cy
 const pos=new Vector3(0,cy,0),rate=new Vector3(side*v*spec.drive*.27,v*spec.up,-v*spec.drive)
 const rotation=new Quaternion()
 const spin=new Vector3(-Math.min(23,v*.124/spec.inertia**.6),side*v*.173,-side*v*.119)
 const corners=[]
 for(const [y,w,d] of spec.sections)for(const i of [-1,1])for(const j of [-1,1]){
   corners.push(new Vector3(w*i,y-cy,d*j))
 }
 const restOffset=new Vector3()
 const body={pos,rotation,restOffset,stopped:false,advance}
 let frame=0,rest=0
 function advance(age){
   const to=Math.min(540,Math.floor(age*120))
   while(frame<to&&!body.stopped){
     frame++
     rate.y-=9.81*dt
     pos.addScaledVector(rate,dt)
     const omega=spin.length()
     if(omega>1e-6){
       turn.setFromAxisAngle(delta.copy(spin).normalize(),omega*dt)
       rotation.premultiply(turn).normalize()
     }
     // Resolve the lowest corner against the road. The contact impulse
     // changes both linear and angular velocity, then ground friction
     // bleeds off the remaining skid. No looping flip or scripted bounce.
     down.set(0,-1,0).applyQuaternion(turn.copy(rotation).invert())
     let depth=0
     for(const corner of corners){
       const gap=down.dot(corner)-pos.y
       if(gap>depth){depth=gap;lever.copy(corner)}
     }
     if(depth>0){
       lever.applyQuaternion(rotation)
       pos.y+=depth
       velocity.crossVectors(spin,lever).add(rate)
       const effective=1+(lever.x**2+lever.z**2)/spec.inertia
       const kick=Math.max(0,-velocity.y)*(velocity.y< -1?1+spec.rebound:1)/effective
       const friction=kick*.52/Math.max(.1,Math.hypot(velocity.x,velocity.z))
       const impulse=delta.set(clamp(-friction*velocity.x,Math.abs(rate.x)),kick,clamp(-friction*velocity.z,Math.abs(rate.z)))
       rate.add(impulse)
       spin.addScaledVector(velocity.crossVectors(lever,impulse),1/spec.inertia).multiplyScalar(.937)
       if(spin.lengthSq()<.17&&rate.lengthSq()<.17)rest++
       else rest=0
     }
     const wall=7.08-part.width
     if(Math.abs(pos.x+part.x)>wall){
       pos.x=clamp(pos.x+part.x,wall)-part.x
       rate.x*=-.26;spin.y*=.68
     }
     rate.multiplyScalar(.997)
     body.stopped=rest>14||frame>=540
   }
   restOffset.set(0,-cy,0).applyQuaternion(rotation)
   return body
 }
 return body
}
