import test from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {network,presets} from '../src/routes.js'
import {viewpoint,stops} from '../src/geography.js'

// Isolate the actual viewer from Vite's env object and from the remote SDK.
const {outputFiles}=await build({entryPoints:['src/satellite.js'],format:'esm',bundle:true,write:false,
 plugins:[{name:'mock-maps',setup(b){
   b.onLoad({filter:/[\\/]src[\\/]map\.js$/},()=>({contents:'export const loadGoogle=()=>window.loadMaps()'}))
 }}]})
const {satellite}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))
const route=network(new ArrayBuffer(0)).route(presets[0])

class Element{
 style={};children=[];isConnected=true
 setAttribute(k,v){this[k]=v}
 append(...items){for(const item of items){this.children.push(item);item.parent=this}}
 remove(){this.parent.children=this.parent.children.filter(child=>child!==this)}
}
function mock(t){
 const host=new Element(),layer=new Element(),controls=[],lines=[],listeners={}
 const maps={
   ControlPosition:{TOP_RIGHT:0},
   LatLng:class{constructor(lat,lng){this.lat=lat;this.lng=lng}},
   Map:class{
     constructor(slot,options){this.options=options;maps.map=this}
     setCenter(point){this.center=point}
     controls=[{push:b=>controls.push(b),getArray:()=>controls,removeAt:i=>controls.splice(i,1)}]
     addListener(type,cb){
       listeners[type]=cb
       if(type==='tilesloaded')queueMicrotask(()=>maps.loaded?.())
       return {remove(){delete listeners[type]}}
     }
   },
   Polyline:class{
     constructor(opts){Object.assign(this,opts);lines.push(this)}
     setMap(map){this.map=map}
   },
   OverlayView:class{
     getPanes(){return {markerLayer:layer}}
     getProjection(){return {fromLatLngToDivPixel:p=>({x:p.lat,y:p.lng})}}
     setMap(map){if(map){this.onAdd();this.draw()}else this.onRemove()}
   }
 }
 maps.loaded=()=>listeners.tilesloaded()
 globalThis.window=new EventTarget()
 globalThis.document={createElement:()=>new Element()}
 window.loadMaps=async()=>maps
 t.after(()=>{delete globalThis.window;delete globalThis.document})
 return {host,maps,lines,controls,listeners,layer}
}
test('satellite plots the raw course, follows heading and permits manual panning',async t=>{
 const {host,maps,lines,controls,listeners,layer}=mock(t)
 const view=await satellite(host,route,0)
 assert.equal(maps.map.options.mapTypeId,'hybrid')
 assert.equal(maps.map.options.tilt,0)
 assert.equal(lines[0].path.length,route.points.length)
 const markers=layer.children[0].children
 assert.equal(markers.length,stops.length+1)
 assert.match(markers.at(-1).style.transform,/rotate\(94deg\)/)
 view.move(500)
 const loc=maps.map.center
 assert.equal([loc.lat,loc.lng].join(','),viewpoint(route,500).point)
 listeners.dragstart()
 view.move(route.length)
 assert.equal(maps.map.center,loc)
 assert.equal(controls[0].hidden,false)
 assert.match(markers.at(-1).style.transform,/rotate\(66deg\)/)
 controls[0].onclick()
 const end=maps.map.center
 assert.equal([end.lat,end.lng].join(','),viewpoint(route,route.length).point)
 view.close();view.close();view.move(0)
 assert.equal(maps.map.center,end)
 assert.equal(layer.children.length+controls.length+host.children.length,0)
 assert.deepEqual(listeners,{})
 assert.ok(lines.every(line=>!line.map))
})
test('authorization failure before first tiles rejects and removes partial map',async t=>{
 const {host,maps,controls,layer}=mock(t)
 maps.loaded=()=>window.dispatchEvent(new Event('maps-auth-failed'))
 await assert.rejects(satellite(host,route,0),/authorization/)
 assert.equal(layer.children.length+controls.length+host.children.length,0)
})
test('an unresponsive maps loader times out without mounting a late map',async t=>{
 const {host,maps}=mock(t)
 t.mock.timers.enable({apis:['setTimeout']})
 let respond
 window.loadMaps=()=>new Promise(resolve=>{respond=resolve})
 const pending=assert.rejects(satellite(host,route,0),/timed out/)
 t.mock.timers.tick(12001)
 await pending
 respond(maps)
 await Promise.resolve()
 assert.equal(host.children.length,0)
})
