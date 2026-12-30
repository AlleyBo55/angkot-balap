import test from 'node:test'
import assert from 'node:assert/strict'
import {chassis,contact,strikeWorks,suspension} from '../src/contact.js'

const van=(x,mass=1)=>chassis({x,d:4,v:30,halfWidth:.8,halfLength:2,mass})
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,`${actual} != ${expected}`)

test('a shallow sideswipe corrects only overlap and conserves centre of mass',()=>{
 const a=van(0),b=van(1.58,4)
 a.lat=3
 b.v=24
 const sim={t:5,racers:[a,b]}
 const centre=a.x+4*b.x,forward=a.v+4*b.v
 assert.ok(contact(sim,a,b))
 close(b.x-a.x,1.602)
 close(a.x+4*b.x,centre)
 close(a.v+4*b.v,forward)
 close(a.slide+4*b.slide,0)
 assert.ok(Math.abs(a.x)<.022&&a.damage>b.damage)
 assert.equal(contact(sim,a,b),false)
})

test('a vehicle against either rail cannot be pushed through it',()=>{
 for(const side of [-1,1]){
   const a=van(0),b=van(0)
   a.x=side*a.bound
   b.x=a.x-side*1.47
   contact({t:4,racers:[a,b]},a,b)
   close(a.x,side*a.bound)
   close(Math.abs(a.x-b.x),1.602)
 }
})

test('cones do not move at rest or produce a sideways roll on a centre hit',()=>{
 const p=van(0),r={t:2,racers:[p]}
 const cone={name:'Cone',x:0,d:p.d+2,width:.23,weight:.027}
 const zone={d:30,side:1,items:[cone]}
 p.v=0
 strikeWorks(r,p,zone)
 assert.equal(cone.hit,undefined)
 p.v=36
 strikeWorks(r,p,zone)
 assert.ok(cone.hit&&p.pitchV<0&&p.liftV>0)
 close(p.rollV,0)
 assert.equal(p.damage,0)
})

test('a hard corner impact compresses, rebounds and settles at rest',()=>{
 const a=van(0),b=van(.7,2)
 a.v=45;b.v=8;b.d=7.9
 contact({t:3,racers:[a,b]},a,b)
 assert.ok(a.pitchV<0&&a.rollV>0)
 a.v=0
 let dive=0,rebound=0
 for(let i=0;i<240;i++){
   suspension(a,1/120)
   dive=Math.min(dive,a.pitch)
   rebound=Math.max(rebound,a.pitch)
   assert.ok(Math.abs(a.roll)<.1&&Math.abs(a.lift)<.065)
 }
 assert.ok(dive<-.04&&dive>-.1&&rebound>0)
 for(const axis of ['pitch','roll','yaw','lift'])assert.ok(Math.abs(a[axis])<.001)
})

test('off-centre normal impulses exchange angular momentum and dissipate energy',()=>{
 const solve=x=>{
   const a=van(0),b=van(x)
   a.v=24;b.v=16;b.d=7.94
   const energy=q=>q.mass*(q.v*q.v+q.slide*q.slide)+q.headingRate**2/q.invI
   const angular=q=>q.headingRate/q.invI+q.mass*(q.d*q.slide-q.x*q.v)
   const e=energy(a)+energy(b),moment=angular(a)+angular(b)
   assert.ok(contact({t:10,racers:[a,b]},a,b))
   close(a.v+b.v,40)
   close(angular(a)+angular(b),moment)
   assert.ok(energy(a)+energy(b)<e)
   return a.headingRate
 }
 close(solve(0),0)
 const left=solve(-.77),right=solve(.77)
 assert.ok(left<0&&right>0)
 close(left,-right)
})
