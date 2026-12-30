import assert from 'node:assert/strict'
import test from 'node:test'
import {statSync} from 'node:fs'
import * as T from 'three'
import {qualityPlan} from '../src/quality.js'
import {raceSky,roadShadows,prepareSkyLighting} from '../src/skyLight.js'
import {climate,weatherRig,sunPosition} from '../src/weather.js'
import {raceLabels} from '../src/forecast.js'

test('selected sky and street panorama stay shared across races, including the unfiltered fallback',t=>{
 const requests=[]
 t.mock.method(T.TextureLoader.prototype,'load',function(url){
   requests.push(url)
   assert.ok(statSync('public'+url).size<190000)
   return new T.Texture({width:2048,height:512})
 })
 const scene=new T.Scene(),first=raceSky(scene,false),second=raceSky(scene,false)
 assert.equal(first.material.map,second.material.map)
 assert.equal(first.material.map.colorSpace,T.NoColorSpace)
 assert.equal(first.material.map.wrapS,T.RepeatWrapping)
 const pano=scene.environment
 assert.equal(pano.colorSpace,T.SRGBColorSpace)
 assert.deepEqual(requests,['/art/awan-hdr.webp','/art/reflection.jpg'])
 const storm=raceSky(scene,true)
 assert.notEqual(storm.material.map,first.material.map)
 assert.equal(requests.at(-1),'/art/badai-hdr.webp')
 const limited={isWebGLRenderer:true,extensions:{has:()=>false}}
 assert.equal(prepareSkyLighting(limited,scene,storm,{}),undefined)
 assert.equal(scene.environment,pano)
 assert.equal(scene.environmentRotation.y,0)
})

test('all forecasts decode the same log range and retain the fog and weather shaders',()=>{
 for(const mode of Object.keys(raceLabels).filter(k=>k!=='random')){
   const scene=new T.Scene(),sun=new T.DirectionalLight(),air=climate(mode)
   const sky=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial())
   scene.fog=new T.FogExp2(0xc6d6e3,.00416)
   scene.add(sun,new T.HemisphereLight())
   weatherRig(scene,new T.PerspectiveCamera(),sun,sky,{climate:air,tier:'low'},mode,true)
   const shader={...T.ShaderLib.basic,uniforms:{}}
   sky.material.onBeforeCompile(shader)
   assert.match(shader.fragmentShader,/exp2\(textureGrad\(map,uv,dx,dy\).rgb\*12\.-6\.\)/,mode)
   assert.equal((shader.uniforms.mistColor||shader.uniforms.haze).value,scene.fog.color)
   assert.equal(shader.uniforms.overcast===undefined,mode==='storm')
   assert.ok(shader.fragmentShader.includes('dx.x-=round(dx.x)'))
 }
})

test('road shadows follow the light grid, grow softer in rain and obey the mobile and GPU caps',()=>{
 function setup(mode,weather,mobile=false,maxTextureSize=4096){
   const renderer={capabilities:{maxTextureSize},shadowMap:{}}
   const quality=qualityPlan(mode,{mobile})
   quality.climate=climate(weather)
   const sun=new T.DirectionalLight()
   sun.castShadow=quality.tier!=='low'
   Object.assign(sun.shadow.camera,{left:-44,right:44})
   roadShadows(renderer,sun,quality,sunPosition)
   return {sun,renderer}
 }
 const {sun,renderer}=setup('high','clear')
 assert.equal(renderer.shadowMap.type,T.PCFShadowMap)
 assert.equal(sun.shadow.mapSize.x,2048)
 assert.ok(setup('high','storm').sun.shadow.radius>sun.shadow.radius)
 assert.equal(setup('ultra','storm',false,2048).sun.shadow.mapSize.y,2048)
 assert.equal(setup('balanced','rain',true).renderer.shadowMap.type,T.PCFSoftShadowMap)
 assert.equal(setup('balanced','rain',true).sun.shadow.mapSize.x,1024)
 assert.equal(setup('low','rain').renderer.shadowMap.enabled,false)
 const axis=new T.Vector3().crossVectors(sun.up,sunPosition).normalize()
 for(const d of [0,.008,.042,.095,18.64,514.127]){
   sun.userData.follow({x:d,y:3.12,z:-d*.71})
   const position=sun.target.position.dot(axis)*2048/88
   assert.ok(Math.abs(position-Math.round(position))<1e-9)
   assert.ok(sun.position.clone().sub(sun.target.position).distanceTo(sunPosition)<1e-10)
 }
})
