import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {build} from 'esbuild'
import photos from '../src/streetPhotos.json' with {type:'json'}

// Exercise the actual Blender crown and the same vertex packing as the race.
const {outputFiles}=await build({stdin:{
 contents:`export * from './src/roadSurface.js'
 export {Batch} from './src/graphics.js'
 export {canalProbe,streetReflection} from './src/corridor.js'
 export {finishPavement} from './src/pavement.js'
 export {Mesh,PerspectiveCamera,ShaderLib} from 'three'`,
 resolveDir:process.cwd()},bundle:true,platform:'node',format:'cjs',write:false})
const compiled={exports:{}}
Function('module','exports','require',outputFiles[0].text)(compiled,compiled.exports,createRequire(import.meta.url))
const {roadSurface,surfaceAt,tollEdge,Batch,canalProbe,streetReflection,finishPavement,Mesh,PerspectiveCamera,ShaderLib}=compiled.exports
function sample(key,d,{entry=()=>false,junctions=[],bank=null}={}){
 const street=new Batch(),surface=roadSurface(street,{key},junctions,entry)
 const point=x=>({x,z:0,a:0})
 const auxiliary=()=>street.quad([0,0,9],[0,0,12],[4,0,12],[4,0,9],'white')
 auxiliary()
 surface.lay(d,point(d),point(d+4),bank,bank,1,false)
 auxiliary()
 const geo=street.geometry()
 surface.attach(geo)
 const {roadFinish:finish,position:pos,color}=geo.attributes
 assert.equal(pos.count,finish.count)
 assert.ok(color.array.every(Number.isFinite))
 for(let i=0;i<4;i++){
   assert.equal(finish.getX(i),0)
   assert.equal(finish.getX(finish.count-1-i),0)
 }
 const paint=[]
 for(let i=4;i<pos.count-4;i++){
   assert.ok(finish.getX(i)>0)
   if(finish.getZ(i)){
     paint.push({x:pos.getZ(i),red:color.getX(i),green:color.getY(i)})
   }
 }
 return {finish,paint,color}
}

test('main road only gets the finish mask, including where secondary roads share its elevation',()=>{
 for(const [key,stops] of Object.entries(photos)){
   for(const {d} of stops)sample(key,Math.round(d/4)*4)
 }
 const open=sample('kalimalang',548)
 assert.ok(open.paint.some(p=>p.x>6))
 assert.ok(!sample('kalimalang',548,{entry:(_d,s)=>s===1}).paint.some(p=>p.x>6))
 assert.equal(sample('kalimalang',548,{junctions:[560]}).paint.length,0)
})

test('the Lagoon slab, flyover, urban boulevard and residential streets have distinct markings',()=>{
 const lagoon=sample('cikunir-crossing',1104)
 assert.equal(lagoon.finish.getY(4),1)
 assert.ok(lagoon.paint.some(p=>p.x< -5&&p.green>p.red))
 assert.ok(lagoon.paint.some(p=>Math.abs(p.x)<.1))
 const bridge=sample('bekasi-kota',2748)
 assert.ok(bridge.paint.some(p=>p.x>6&&p.red>p.green*1.5))
 assert.equal(bridge.finish.getY(4),0)
 const boulevard=sample('13889,5245-15802,9280',552)
 // Ahmad Yani has four lanes at the BNI stop, with three dividers.
 for(const divider of [-3.48,0,3.48])assert.ok(boulevard.paint.some(p=>Math.abs(p.x-divider)<.08))
 assert.equal(bridge.paint.filter(p=>Math.abs(p.x)<5).length,4)
 assert.equal(sample('pekayon-circuit',2400).paint.length,0)
 assert.equal(sample('galaxy-park',0).paint.length,0)
})

test('wheel polish follows the lane dividers through gaps in the paint',()=>{
 for(const [key,d,lanes] of [['bekasi-kota',2748,2],['kalimalang',48,3],['13889,5245-15802,9280',552,4]]){
   const painted=sample(key,d)
   assert.equal(painted.paint.filter(v=>Math.abs(v.x)<4).length/4,lanes-1)
   for(const {finish} of [painted,sample(key,d+4),sample(key,d,{junctions:[d]})]){
     for(let i=0;i<finish.count;i++)if(finish.getX(i))
       assert.equal(Math.round(finish.getY(i)*255),lanes-2,key)
   }
 }
})

test('planar receivers use the scan without binding the two vehicle probes',()=>{
 const planar={sheet:{value:{}},sheetGain:{value:1},sheetMatrix:{value:{}}}
 const grit={},asphalt={}
 for(const tier of ['low','balanced','high','ultra']){
   const mesh=new Mesh(),shader={...ShaderLib.lambert,uniforms:{}}
   finishPavement(mesh,{}, {asphalt,grit},{tier,climate:{wet:.61,planar}},0)
   mesh.material.onBeforeCompile(shader)
   const {uniforms,fragmentShader}=shader
   assert.equal(uniforms.gritMap.value,grit)
   assert.equal(uniforms.sheet,planar.sheet)
   assert.equal(uniforms.ahead,undefined)
   assert.equal(uniforms.behind,undefined)
   assert.equal(fragmentShader.match(/texture2D\(gritMap,/g).length,1)
   assert.equal(fragmentShader.match(/texture2D\(map,/g).length,2)
   assert.equal(fragmentShader.includes('dFdx(scanUV)'),tier!=='low')
   assert.equal(fragmentShader.match(/textureLod\(sheet,/g).length,tier==='low'?2:3)
 }
})

test('the Pekayon Rush toll apron follows the barrier and merges from four lanes to two',()=>{
 const key='10073,8202-12224,11301'
 assert.equal(tollEdge(0),9.9)
 assert.equal(tollEdge(1130),7.38)
 assert.equal(surfaceAt(key,2368).toll,true)
 assert.ok(!surfaceAt(key,2372).toll)
 for(let d=1040;d<=1140;d+=4){
   const street=new Batch(),panel=roadSurface(street,{key},[],()=>false)
   panel.lay(d,{x:d,z:0,a:0},{x:d+4,z:0,a:0},null,null,1,false)
   const geo=street.geometry()
   panel.attach(geo)
   const {position,uv,roadFinish}=geo.attributes
   let edge=0
   for(let i=0;i<position.count;i++){
     const x=position.getZ(i)
     assert.ok(Math.abs((uv.getX(i)-.5)*4.92-x)<.0001)
     if(!roadFinish.getZ(i))edge=Math.max(edge,x)
   }
   assert.ok(Math.abs(tollEdge(d)-edge)<.0001)
   assert.ok(tollEdge(d)>=tollEdge(d+4))
 }
 const lines=d=>sample(key,d).paint.filter(v=>Math.abs(v.x)<4).length/4
 assert.equal(lines(120),3)
 assert.equal(lines(1608),1)
})

test('Pekayon has two open, irregular shoulders, no lane paint or kerbs, and continuous material across districts',()=>{
 const key='pekayon-circuit'
 const road={key,at:x=>({x,z:0,a:0})}
 function edge(d){
   const street=new Batch(),panel=roadSurface(street,road,[],()=>false)
   const section=panel.lay(d,road.at(d),road.at(d+4),null,null,1,false)
   assert.ok(section.shoulder.every(w=>w>4&&w<6))
   panel.crosswalk(d,road.at(d),road.at(d+4))
   for(const s of [-1,1])panel.shoulder(d,road.at(d),road.at(d+4),s)
   const geo=street.geometry()
   panel.attach(geo)
   const {roadFinish,position}=geo.attributes
   const limits=[[],[]]
   for(let i=0;i<position.count;i++){
     assert.equal(roadFinish.getZ(i),0)
     if(Math.abs(position.getZ(i))<7)continue
     const width=roadFinish.getW(i)*8
     assert.ok(width>4&&width<6)
     limits[Number(position.getX(i)>d)].push(width)
   }
   return limits
 }
 for(const d of [120,240,840,1800,2760,3600]){
   assert.deepEqual(edge(d-4)[1],edge(d)[0])
 }
 assert.notDeepEqual(edge(0)[0],edge(40)[0])
})

test('the tollway shades only the portion of asphalt beneath its mapped footprint',()=>{
 const direct=sample('kalimalang',3300)
 const cast=sample('kalimalang',3300,{bank:{deck1:6,deck2:19}})
 const pairs=[]
 for(let i=4;i<cast.color.count-4;i++){
   if(!cast.finish.getZ(i))pairs.push(cast.color.getX(i)/direct.color.getX(i))
 }
 assert.ok(Math.min(...pairs)<.75)
 assert.equal(Math.max(...pairs),1)
})

test('the lane paint ends at the stop bar and all fourteen crossings use the continuous pavement UVs',()=>{
 const road={key:'kalimalang',at:x=>({x,z:0,a:0})}
 const street=new Batch(),surface=roadSurface(street,road,[132],()=>false)
 surface.lay(116,road.at(116),road.at(120),null,null,1,false)
 const first=street.pos.length/3
 surface.crosswalk(120,road.at(120),road.at(124))
 const geo=street.geometry()
 surface.attach(geo)
 const {roadFinish,position,uv}=geo.attributes
 const stop=position.count-4
 assert.equal(stop-first,14*4)
 let approachEnd=0
 for(let i=0;i<position.count;i++){
   assert.ok(Math.abs(uv.getY(i)*5.6-position.getX(i))<.0001)
   assert.ok(Math.abs((uv.getX(i)-.5)*4.92-position.getZ(i))<.0001)
   if(i>=first)assert.ok(roadFinish.getZ(i)>0)
   else if(roadFinish.getZ(i))approachEnd=Math.max(approachEnd,position.getX(i))
 }
 assert.equal(approachEnd,position.getX(stop))
 assert.ok(position.getX(stop+2)<120)
})

test('storm beams follow steering without night lamps or additional asphalt samples',()=>{
 const beams={}
 for(const tier of ['low','high']){
   function compile(mode){
     const mesh=new Mesh(),shader={...ShaderLib.lambert,uniforms:{}}
     const climate={wet:1,beams,storm:mode==='storm',night:mode==='night'}
     finishPavement(mesh,{}, {asphalt:{}},{tier,climate},0)
     mesh.material.onBeforeCompile(shader)
     assert.equal(shader.fragmentShader.match(/texture2D\(map,/g).length,2)
     return {key:mesh.material.customProgramCacheKey(),...shader.uniforms}
   }
   const rain=compile('rain'),storm=compile('storm'),night=compile('night')
   assert.equal(new Set([rain.key,storm.key,night.key]).size,3)
   assert.equal(rain.headlamps,undefined)
   assert.equal(storm.headlamps.value,beams)
   assert.equal(storm.lampTone,undefined)
   assert.ok(storm.beamRange.value>0&&storm.beamRange.value<night.beamRange.value)
   assert.ok(night.lampTone)
 }
})

test('wet streets and canal water share the same exposures and unbind both samplers while capturing',()=>{
 const road={},river=new Mesh(),probe=new PerspectiveCamera(),camera=new PerspectiveCamera()
 const water=streetReflection(road,river)
 function compile(tier,wet,rainClock){
   const mesh=new Mesh(),shader={...ShaderLib.lambert,uniforms:{}}
   finishPavement(mesh,road,{},{tier,climate:{wet,rainClock}},0)
   mesh.material.onBeforeCompile(shader)
   return {mesh,uniforms:shader.uniforms}
 }
 assert.equal(compile('low',1).uniforms.ahead,undefined)
 assert.equal(compile('high',0).uniforms.ahead,undefined)
 const {mesh,uniforms}=compile('balanced',.82)
 // A wet surface without active rain (reduced motion or midnight) keeps
 // its static reflections and must never share a ripple shader by mistake.
 const clock={value:1}
 const rain=compile('balanced',.82,clock)
 assert.equal(compile('low',1,clock).uniforms.rainClock,undefined)
 assert.equal(uniforms.rainClock,undefined)
 assert.equal(rain.uniforms.rainClock,clock)
 assert.notEqual(rain.mesh.material.customProgramCacheKey(),mesh.material.customProgramCacheKey())
 const front={},rear={}
 canalProbe(road,probe,{texture:front},true)
 mesh.onBeforeRender(null,null,camera)
 assert.equal(uniforms.live.value,0)
 canalProbe(road,probe,{texture:rear},false)
 for(const [object,u] of [[mesh,uniforms],[river,water]]){
   object.onBeforeRender(null,null,camera)
   assert.equal(u.live.value,1)
   assert.equal(u.ahead.value,front)
   assert.equal(u.behind.value,rear)
   object.onBeforeRender(null,null,probe)
   assert.equal(u.live.value,0)
   assert.equal(u.ahead.value,null)
   assert.equal(u.behind.value,null)
 }
 camera.position.y=48
 mesh.onBeforeRender(null,null,camera)
 assert.equal(uniforms.live.value,0)
})
