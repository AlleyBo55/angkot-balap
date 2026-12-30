import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {highwayCamera} from '../src/highwayCamera.js'
import bodies from '../src/bodies.json' with {type:'json'}

function setup({body='van',midnight=true,reduced=false,aspect=16/9}={}){
 const [,length,,height]=bodies[body]
 const p={v:48,d:0,x:0,lean:0,roll:0,turbo:1}
 const r={t:1,racers:[p],midnight,track:{
   at(d,x,out){out.x=d;out.z=x;out.a=0;return out}
 }}
 const follow=highwayCamera(length,height,reduced)
 const frame=(dt=1/60,heading=0)=>({...follow(dt,r,{x:p.d,z:p.x,a:heading},aspect)})
 return {p,r,frame}
}

test('the highway camera drops and opens on power, dips into a gear change, and rises on the brakes',()=>{
 const {p,r,frame}=setup()
 const classic=setup({midnight:false}).frame()
 const cruise=frame()
 assert.ok(cruise.lift<classic.lift-.15&&cruise.fov>classic.fov+5)
 p.shift=.08
 const cut=frame(.08)
 assert.ok(cut.back<cruise.back&&cut.fov<cruise.fov)
 p.shift=0
 r.boost=true
 const boost=frame(.2)
 assert.ok(boost.fov>cruise.fov+3&&boost.back>cruise.back)
 r.boost=false;p.turbo=0;r.braking=true
 const brake=frame(.3)
 assert.ok(brake.lift>cruise.lift&&brake.back<cruise.back&&brake.fov<cruise.fov)
})

test('on every chassis the rear contact stays in frame, with more asphalt than sky even in portrait boost',()=>{
 for(const [body,[,length,width,height]] of Object.entries(bodies)){
   for(const aspect of [320/740,.75,1,16/9,2.37]){
     const {p,r,frame}=setup({body,aspect})
     for(const v of [0,28,48,80]){
       p.v=v;p.turbo=v?1:0
       r.t=v?1:-2
       r.boost=v>50;r.burst=r.boost?1:0
       const shot=frame(1)
       const {pitch,lift,back,fov}=shot,c=back-length/2
       const span=2*Math.tan(fov*Math.PI/360)
       const y=h=>.5+Math.tan(Math.atan2(lift-h,c)-pitch)/span
       const w=width/((c*Math.cos(pitch)+(lift-height)*Math.sin(pitch))*span*aspect)
       assert.ok(y(0)>.68&&y(0)<.97&&y(height)>.49&&w<.73,body+' '+aspect+' '+v)
       assert.ok(y(lift)<.5&&lift-height>.43)
       if(!v)assert.deepEqual(frame(),shot)
     }
   }
 }
})

test('a flick leaves the camera trailing, then recentres at the same rate across refresh rates',()=>{
 const run=hz=>{
   const {frame,p,r}=setup()
   frame()
   p.x=.95;p.lean=.27;r.drift=true
   const first=frame(1/hz)
   assert.ok(first.side<-.6&&first.z>p.x)
   p.lean=0;r.drift=false
   let settled
   for(let i=0;i<hz;i++)settled=frame(1/hz)
   assert.ok(Math.abs(settled.side)<.001)
   return settled
 }
 const low=run(30),high=run(144)
 for(const key of Object.keys(low))assert.ok(Math.abs(low[key]-high[key])<.001,key)
})

test('a bend is visible before turn-in and crossing the heading seam never swings the boom around',()=>{
 const {r,frame}=setup()
 const straight=frame()
 r.track.at=(d,x)=>({x:d,z:.22*d,a:.42})
 const bend=frame(.3)
 assert.ok(bend.lift>straight.lift&&bend.z>3)
 const reverse=setup()
 reverse.r.track.at=(d,x)=>({x:-d,z:0,a:-Math.PI})
 reverse.frame(.1,Math.PI-.004)
 const next=reverse.frame(.016,-Math.PI+.004)
 assert.ok(Math.abs(next.side)<.1&&Math.abs(next.z)<.2&&next.x<0)
})

test('a long angkot in a slow slide keeps both rear corners inside a narrow phone view',()=>{
 const aspect=320/740
 const [,length,width,height]=bodies.kapsul
 const camera=new PerspectiveCamera(),corner=new Vector3()
 camera.aspect=aspect
 for(const reduced of [false,true])for(const direction of [-1,1]){
   const {p,frame}=setup({body:'kapsul',aspect,reduced})
   p.v=12;p.turbo=0;p.x=-4*direction
   for(let i=0;i<60;i++){
     p.lean=direction*Math.min(.61,i/54)
     p.x+=Math.sin(p.lean)*p.v/60
     const s=frame()
     camera.fov=s.fov;camera.updateProjectionMatrix()
     camera.position.set(-s.back,s.lift,p.x+s.side)
     const dist=Math.hypot(s.x-camera.position.x,s.z-camera.position.z)
     camera.lookAt(s.x,s.lift-Math.tan(s.pitch)*dist,s.z)
     camera.rotateZ(s.roll);camera.updateMatrixWorld()
     for(const edge of [-width/2,width/2]){
       const c=Math.cos(p.lean),a=Math.sin(p.lean)
       corner.set(-length*c/2-edge*a,height,p.x-length*a/2+edge*c).project(camera)
       assert.ok(Math.abs(corner.x)<1,'corner at '+corner.x+' on frame '+i)
     }
   }
 }
})

test('reduced motion disables roll, swing, shift, boost zoom and braking effects',()=>{
 for(const aspect of [320/740,16/9]){
   const {r,p,frame}=setup({reduced:true,aspect})
   const base=frame()
   Object.assign(r,{braking:true,boost:true,drift:true,burst:1})
   Object.assign(p,{roll:.095,lean:.37,shift:.1,turbo:0})
   assert.deepEqual(frame(.1),base)
 }
})
