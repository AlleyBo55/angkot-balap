import test from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {network,presets} from '../src/routes.js'
import {viewpoint} from '../src/geography.js'

const route=network(new ArrayBuffer(0)).route(presets[0])
// Replace the SDK loader at build time. No scripts, credentials or networking.
async function compile(configured=true){
 const {outputFiles}=await build({entryPoints:['src/cityView.js'],bundle:true,format:'esm',write:false,
   define:{'import.meta.env.VITE_GOOGLE_MAPS_API_KEY':String(configured)},
   plugins:[{name:'stub-loader',setup(b){
     b.onLoad({filter:/[\\/]src[\\/]map\.js$/},()=>({contents:'export const loadGoogle=()=>window.loadMaps()'}))
   }}]})
 return (await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))).cityView
}
const view=await compile()
function fixture(t){
 const host=new EventTarget()
 host.isConnected=true
 host.append=element=>{
   host.map=element
   element.dispatchEvent(Object.assign(new Event('gmp-steadychange'),{isSteady:false}))
   queueMicrotask(()=>host.render())
 }
 host.render=()=>host.map.dispatchEvent(Object.assign(new Event('gmp-steadychange'),{isSteady:true}))
 const sdk={
   MapMode:{HYBRID:'HYBRID'},
   Map3DElement:class extends EventTarget{
     style={};flights=[];stops=0
     constructor(options){super();Object.assign(this,options)}
     setAttribute(k,v){this[k]=v}
     append(p){this.route=p}
     flyCameraTo(options){this.flights.push(options)}
     stopCameraAnimation(){this.stops++}
     remove(){this.removed=true}
   },
   Polyline3DElement:class{constructor(options){Object.assign(this,options)}}
 }
 globalThis.window=new EventTarget()
 window.loadMaps=async()=>({importLibrary:async key=>{assert.equal(key,'maps3d');return sdk}})
 t.after(()=>{delete globalThis.window})
 return host
}
function check(point,d){
 const [lat,lng]=viewpoint(route,d).point.split(',').map(Number)
 assert.deepEqual(point,{lat,lng})
}

test('without configuration the viewer never starts loading Google',async()=>{
 const noKey=await compile(false)
 await assert.rejects(noKey({},route,0),/not configured/)
})
test('3D map follows the game route and supports free tilt, camera jumps and interruptions',async t=>{
 const host=fixture(t)
 const city=await view(host,route,0),map=host.map
 assert.equal(map.mode,'HYBRID')
 assert.equal(map.heading,94)
 assert.equal(map.route.path.length,route.points.length)
 check(map.center,0)
 check(map.route.path.at(-1),route.length)
 map.tilt=33;map.range=690
 city.move(9)
 check(map.center,9)
 city.move(480)
 const end=map.flights.at(-1).endCamera
 check(end.center,480)
 assert.equal(end.tilt,33)
 assert.equal(end.range,690)
 map.dispatchEvent(new Event('pointerdown'))
 assert.equal(map.stops,1)
 window.matchMedia=()=>({matches:true})
 city.move(1600)
 check(map.center,1600)
 assert.equal(map.flights.length,1)
 city.close();city.close()
 assert.ok(map.removed)
 city.move(0)
 check(map.center,1600)
})
test('a 3D initialization failure removes the map and rejects the mount',async t=>{
 const host=fixture(t)
 host.render=()=>host.map.dispatchEvent(new Event('gmp-error'))
 await assert.rejects(view(host,route,200),/failed/)
 assert.ok(host.map.removed)
})
test('late SDK errors stop active flights and signal fallback only once',async t=>{
 const host=fixture(t)
 let failures=0
 host.addEventListener('city-view-failed',()=>failures++)
 const city=await view(host,route,200)
 city.move(2000)
 host.map.dispatchEvent(new Event('gmp-error'))
 host.map.dispatchEvent(new Event('gmp-error'))
 assert.equal(failures,1)
 assert.equal(host.map.stops,1)
 assert.ok(host.map.removed)
})
test('a late library load cannot mount into a detached host',async t=>{
 const host=fixture(t)
 window.loadMaps=()=>({importLibrary:async()=>{host.isConnected=false}})
 await assert.rejects(view(host,route,0),/disconnected/)
 assert.equal(host.map,undefined)
})
test('authorization failure while importing cancels the mount',async t=>{
 const host=fixture(t)
 window.loadMaps=()=>new Promise(()=>{})
 const request=view(host,route,0)
 window.dispatchEvent(new Event('maps-auth-failed'))
 await assert.rejects(request,/failed/)
 assert.equal(host.map,undefined)
})
test('an unresponsive SDK cannot leave a pending view indefinitely',async t=>{
 const host=fixture(t)
 t.mock.timers.enable({apis:['setTimeout']})
 window.loadMaps=()=>new Promise(()=>{})
 const request=view(host,route,0)
 t.mock.timers.tick(16001)
 await assert.rejects(request,/timed out/)
 assert.equal(host.map,undefined)
})
