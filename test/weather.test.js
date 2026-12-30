import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {storage} from '../src/storage.js'
import {forecast,weatherMode,weatherLabels} from '../src/forecast.js'
import {climate,weatherRig} from '../src/weather.js'
import {runningLights} from '../src/nightTraffic.js'

const modes=Object.keys(weatherLabels).filter(k=>k!=='random')

test('broad daylight is the fallback for a fresh player or a retired fog setting',()=>{
 assert.equal(weatherMode(),'clear')
 assert.equal(forecast(),'clear')
 assert.equal(weatherLabels.clear,'Broad daylight')
 assert.equal(weatherLabels.fog,undefined)
 storage.setItem('weather','fog')
 assert.equal(forecast(),'clear')
 storage.setItem('weather','night-fog-rain')
 assert.equal(forecast(),'night-fog-rain')
 storage.removeItem('weather')
 assert.equal(forecast(),'clear')
})
test('all 12 forecasts are selectable and random always avoids the last start',()=>{
 assert.equal(modes.length,12)
 for(const previous of modes){
   assert.equal(forecast(previous,previous),previous)
   const seen=new Set(Array.from({length:120},(_,i)=>forecast('random',previous,i/120)))
   assert.deepEqual(seen,new Set(modes.filter(k=>k!==previous)))
 }
})
test('all tiers share a single rain draw, respect motion preference and leave daylight alone',()=>{
 for(const tier of ['low','balanced','high'])for(const mode of modes)for(const reduce of [false,true]){
   const scene=new T.Scene(),sun=new T.DirectionalLight(),cam=new T.PerspectiveCamera()
   scene.fog=new T.FogExp2(0xd6d6d1,.00515)
   scene.add(sun,new T.HemisphereLight())
   const sky=new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial())
   const air=climate(mode)
   const update=weatherRig(scene,cam,sun,sky,{climate:air,tier,scale:.8},mode,reduce)
   const rain=scene.children.filter(o=>o.name==='Hujan')
   const wet=mode.includes('rain')||['gloom','storm'].includes(mode)
   assert.equal(!!update,wet&&!reduce,mode)
   assert.equal(rain.length,Number(wet&&!reduce))
   assert.ok(scene.fog.density<.02)
   assert.equal(air.night,/^(night|horror|citylight)/.test(mode))
   assert.equal(!!air.rainClock,!!update)
   if(update){
     const uniforms=rain[0].material.uniforms
     assert.equal(uniforms.clock,air.rainClock)
     assert.equal(uniforms.deckHeight,air.deckHeight)
     assert.equal(uniforms.headlamps.value,air.beams)
     air.deckHeight.value=6.3
     update(14,41)
     assert.equal(uniforms.deckHeight.value,6.3)
     assert.equal(air.rainClock.value,14)
     update(3.5,0)
     assert.equal(air.rainClock.value,3.5)
     assert.equal(uniforms.speed.value,0)
     assert.ok(rain[0].geometry.instanceCount<=Math.ceil(.8*({low:780,balanced:1650,high:2800}[tier])))
     assert.ok(cam.layers.test(rain[0].layers))
   }
 }
})
test('night headlights and taillights share one draw and react to corner damage',()=>{
 const scene=new T.Scene(),m=new T.Group()
 const p={car:0,d:80,crush:[0,0,0,0]},r={racers:[p]}
 runningLights(scene,r,[m],[],{tier:'low',climate:climate('clear')})()
 assert.equal(scene.children.length,0)
 const update=runningLights(scene,r,[m],[],{tier:'low',climate:climate('night')})
 update()
 const batch=scene.children[0]
 assert.equal(batch.geometry.instanceCount,4)
 p.crush[1]=.8;p.crush[2]=1
 update()
 assert.equal(batch.geometry.instanceCount,2)
 m.visible=false
 update()
 assert.equal(batch.visible,false)
})
