import * as T from 'three'
import {Batch,texture} from '../graphics.js'
import {commuterRail} from '../commuterRail.js'
import {cars} from '../sim.js'
import {walkers} from './walkers.js'
import {delta,wrap,tuning as C} from './motion.js'

const tau=Math.PI*2
const bridges=[1183,1472,1754,2034]
const stalls=[1138,1267,1394,1510,1574,1642,1805,1874,1953,2053,2110]
function instances(scene,geo,material,count,name){
 const obj=new T.InstancedMesh(geo,material,count)
 obj.name=name;obj.count=0;obj.frustumCulled=false;obj.instanceMatrix.setUsage(T.DynamicDrawUsage)
 scene.add(obj);return obj
}
function commit(...objects){
 for(const m of objects){
   m.visible=m.count>0
   if(m.visible){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}
 }
}
function braking(scene,r,traffic,driver,lights){
 const fixtures=traffic.filter((_,i)=>r.traffic[i].type!=='bike').map((car,i)=>[car,r.traffic[i],lights[car.children.find(c=>c.material===car.userData.paint).name]])
 fixtures.push([driver,r.racers[0],lights[cars[r.racers[0].car].body]])
 const material=new T.MeshBasicMaterial({color:new T.Color(6.2,.075,.018),transparent:true,depthWrite:false,blending:T.AdditiveBlending})
 const bulbs=instances(scene,new T.SphereGeometry(1,8,5),material,fixtures.length*2,'Hydraulic stop lamps')
 const local=new T.Matrix4(),world=new T.Matrix4()
 return ()=>{
   bulbs.count=0
   for(const [m,q,light] of fixtures){
     if(!light||!m.visible||!q.braking)continue
     m.updateMatrix()
     for(const s of [-1,1]){
       local.makeScale(.071,.075,.044).setPosition(s*light[3],light[4],light[5]+.035)
       bulbs.setMatrixAt(bulbs.count++,world.multiplyMatrices(m.matrix,local))
     }
   }
   commit(bulbs)
 }
}
function puffMap(){
 return texture(64,64,g=>{
   const shade=g.createRadialGradient(32,32,0,32,32,32)
   shade.addColorStop(0,'#fff');shade.addColorStop(1,'#fff0')
   g.fillStyle=shade;g.fillRect(0,0,64,64)
 })
}
function outlets(scene,r,space,wet){
 const shutter=new Batch(),blade=new Batch()
 shutter.box(0,1.34,0,2.24,2.58,1.35,'#262b2d')
 shutter.box(0,2.68,0,2.48,.16,1.77,'#617379')
 shutter.box(0,.82,.693,2.14,.98,.043,'#725b36')
 for(let i=0;i<7;i++)shutter.box(-.86+i*.27,.95,.72,.21,.31,.06,i%2?'#f0bf59':'#b55643')
 for(let j=0;j<12;j++)shutter.box(0,1.51+j*.094,.729,2.19,.081,.06,j%2?'#637377':'#778285')
 shutter.box(.614,2.17,.774,.647,.648,.08,'#121b22')
 shutter.box(0,.39,.839,2.24,.77,.22,'#604e3b')
 shutter.box(0,.82,.922,2.41,.067,.38,'#969288')
 for(let i=0;i<4;i++){
   const a=tau*i/4
   blade.quad([0,0,0],[.24*Math.cos(a),.24*Math.sin(a),0],[.281*Math.cos(a+.42),.281*Math.sin(a+.42),0],
     [.07*Math.cos(a+1),.07*Math.sin(a+1),0],'#c1d1d2')
 }
 const sign=texture(256,64,(g,w,h)=>{
   g.fillStyle='#173b35';g.fillRect(0,0,w,h)
   g.strokeStyle='#fff';g.strokeRect(3,3,w-6,h-6)
   g.font='bold 36px sans-serif';g.fillStyle='#ffeaca';g.textAlign='center';g.fillText('SOTO AYAM',128,45)
 })
 const flat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
 const lit=new T.MeshBasicMaterial({map:sign})
 const front=instances(scene,shutter.geometry(),flat,stalls.length,'Half shutters')
 const fans=instances(scene,blade.geometry(),flat,stalls.length,'Kitchen extractors')
 const signs=instances(scene,new T.PlaneGeometry(2.22,.55),lit,stalls.length,'Soto signs')
 const vapour=new T.MeshBasicMaterial({map:puffMap(),transparent:true,opacity:.122,depthWrite:false,blending:T.AdditiveBlending})
 const steam=instances(scene,new T.PlaneGeometry(),vapour,80,'Drain vapour')
 const drops=instances(scene,new T.BoxGeometry(.012,.08,.012),new T.MeshBasicMaterial({color:'#c0ddec'}),80,'Runoff')
 const wireGeo=new T.CylinderGeometry(.017,.017,1,5)
 const wires=instances(scene,wireGeo,new T.MeshLambertMaterial({color:'#14191b'}),96,'Wind on feeder cables')
 const a=new T.Vector3(),b=new T.Vector3(),up=new T.Vector3(0,1,0)
 const obj=new T.Object3D(),base=new T.Matrix4(),axis=new T.Matrix4(),colour=new T.Color(),pos={}
 function mount(m,x,y,z,turn=0){
   axis.makeRotationZ(turn).setPosition(x,y,z)
   m.setMatrixAt(m.count++,axis.premultiply(base))
 }
 return (t,d,outage)=>{
   for(const m of [front,fans,signs,steam,drops,wires])m.count=0
   for(const at of stalls){
     const dist=delta(at,d)
     if(dist< -17||dist>169)continue
     space.at(d+dist,-10.34,pos)
     base.makeRotationY(-pos.a).setPosition(pos.x,.013,pos.z)
     mount(front,0,0,0)
     mount(fans,.614,2.17,.832,t*(4+at%5))
     const unstable=Math.sin(t*17+at)*Math.sin(t*6.7+at*.27)>.89
     const off=outage===at
     const level=off?.049:unstable?.62:1.64
     const col=colour.setRGB(level,level*.94,level*.79)
     signs.setColorAt(signs.count,col);mount(signs,0,3.0,.763)
     if(wet)for(let i=0;i<7;i++){
       const u=wrap(t*.91+i*.619+at*.173,1)
       mount(drops,1.13*Math.sin(i*4.35),2.62-2.47*u*u,.89)
     }
   }
   // Use the same 16 m drain grid as the pavement kit.
   for(let j=-1;j<=6;j++){
     const at=Math.floor((d-2)/16)*16+2+j*16
     if(Math.floor((at-2)/16)%3!==0)continue
     for(let k=0;k<9;k++){
       const age=wrap(t*.36+k/9+at*.154,1)
       space.at(at+.55*age,-7.2+.26*age*Math.sin(k*4+age*8),pos)
       obj.position.set(pos.x,.055+age*1.84,pos.z)
       obj.rotation.set(0,-pos.a-Math.PI/2,Math.sin(k+age*4))
       obj.scale.setScalar((.42+age*1.4)*Math.sin(Math.PI*age));obj.updateMatrix()
       steam.setMatrixAt(steam.count++,obj.matrix)
     }
   }
   // Pinned at pole height. Sag and the gust envelope vanish at both ends.
   for(let i=-1;i<=4;i++){
     const at=Math.floor(d/24)*24+24*i
     for(let j=0;j<=10;j++){
       const u=j/10,sag=Math.sin(Math.PI*u)
       space.at(at+24*u,-8.14+.119*sag*Math.sin(t*1.7+at*.03),pos)
       b.set(pos.x,7.22-sag*.86,pos.z)
       if(j){
         obj.position.lerpVectors(a,b,.5);obj.scale.set(1,a.distanceTo(b)+.008,1)
         obj.quaternion.setFromUnitVectors(up,b.sub(a).normalize())
         obj.updateMatrix();wires.setMatrixAt(wires.count++,obj.matrix)
       }
       a.set(pos.x,7.22-sag*.86,pos.z)
     }
   }
   commit(front,fans,signs,steam,drops,wires)
 }
}
function catMesh(){
 const cat=new T.Group(),orange=new T.MeshLambertMaterial({color:'#dd9048'}),cream=new T.MeshLambertMaterial({color:'#f1e6d8'})
 function ell(x,y,z,w,h,d,mat=orange){
   const m=new T.Mesh(new T.SphereGeometry(1,10,7),mat)
   m.scale.set(w,h,d);m.position.set(x,y,z);cat.add(m);return m
 }
 ell(0,.28,0,.302,.132,.123);ell(.238,.417,0,.148,.136,.129)
 ell(.325,.385,0,.075,.064,.105,cream)
 for(const s of [-1,1]){
   const ear=new T.Mesh(new T.ConeGeometry(.059,.111,5),orange)
   ear.position.set(.226,.545,s*.075);cat.add(ear)
 }
 const tail=ell(-.392,.361,0,.23,.044,.043)
 const feet=[]
 for(const x of [-1,1])for(const z of [-1,1])feet.push(ell(x*.176,.157,z*.071,.057,.156,.043,cream))
 return {cat,run(t){
   tail.rotation.z=-.40+.18*Math.sin(t*11)
   feet.forEach((foot,i)=>{foot.rotation.z=.69*Math.sin(t*19+Math.PI*(i%2)+(i<2?2.81:0))})
 }}
}
function rare(scene,space,quality){
 const {cat,run}=catMesh(),origin=new T.Group(),deck=new Batch()
 // A staged overhead appearance uses the existing six-car KRL model.
 // The real KRL crossing is farther north, below the Summarecon flyover.
 const rail=commuterRail(origin,{x:0,z:2.36},0,quality)
 deck.box(0,0,0,172,.92,4.21,'#5b656a')
 for(const s of [-1,1]){
   deck.box(0,.48,1.98*s,172,.22,.2,'#9c9a90')
   deck.box(0,.65,.54*s,172,.22,.15,'#363b40')
   deck.box(23*s,-5.6,0,1.8,10.4,2.9,'#737774')
 }
 const plinth=deck.mesh();origin.add(plinth)
 origin.children[0].position.y=.4
 scene.add(origin,cat)
 let cycle=-1,kind=0,anchor=0,lead=0
 const pos={}
 return (time,d,v)=>{
   const cycleNow=Math.floor(time/C.eventSeconds),t=wrap(time,C.eventSeconds)
   if(cycleNow!==cycle){
     cycle=cycleNow;kind=cycle%3;anchor=0;lead=0
   }
   cat.visible=false;origin.visible=false
   if(kind===0){
     if(t<8.1||t>10.44)return
     if(!anchor)anchor=d+Math.max(14,11+v*1.29)
     const progress=(t-8.1)/2.34
     const gap=delta(anchor,d)
     if(gap<4)return
     space.at(d+gap,-8.34+progress*16.7,pos)
     cat.visible=true;cat.position.set(pos.x,.024+.045*Math.abs(Math.sin(t*19)),pos.z)
     cat.rotation.y=-pos.a-Math.PI/2;run(t)
   }else if(kind===1){
     if(t<3||t>18)return
     if(!anchor){
       for(const at of bridges){
         const gap=delta(at,d)
         if(gap>53&&gap<151){anchor=at;lead=t+Math.max(.8,(gap-43)/Math.max(v,14));break}
       }
     }
     const gap=delta(anchor,d)
     if(!anchor||gap< -18||gap>157)return
     space.at(d+gap,0,pos)
     origin.visible=true;origin.position.set(pos.x,11.02,pos.z);origin.rotation.y=-pos.a-Math.PI/2
     rail((t-lead)*1.8)
     origin.children[0].position.y=.4;origin.children[0].updateMatrix()
   }else if(t>8.3&&t<10.53){
     if(!anchor)anchor=stalls.find(a=>delta(a,d)>14&&delta(a,d)<160)
     if(t<8.92||t>9.17)return anchor
   }
 }
}
export function streetLife(scene,r,space,quality,reduced,traffic,driver,lights){
 const pedestrians=walkers(scene,space,quality)
 const brake=braking(scene,r,traffic,driver,lights)
 const displays=outlets(scene,r,space,quality.climate.wet>0)
 const event=rare(scene,space,quality)
 return time=>{
   const p=r.racers[0],t=reduced?0:time
   pedestrians(t,p.d);brake()
   displays(t,p.d,event(t,p.d,p.v))
 }
}
