// Use Three's own program expansion to validate the real GLSL ES source.
import {WebGLPrograms} from 'three/src/renderers/webgl/WebGLPrograms.js'
import {WebGLProgram} from 'three/src/renderers/webgl/WebGLProgram.js'
import {build} from 'esbuild'
import {writeFileSync,readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const out=await build({stdin:{resolveDir:process.cwd(),contents:
 ['city','routes','sim','graphics','lens','abilityFx','combatFx','battleFx','drums','fire','signals','weather','nightTraffic'].map(s=>"export * from './src/"+s+".js'").join('\n')+"\nexport * from 'three'"},bundle:true,platform:'node',format:'esm',write:false})
const ctx=new Proxy({
 createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},
 getImageData(x,y,w,h){return this.createImageData(w,h)},measureText(){return {width:70}},
 createLinearGradient(){return ctx},createRadialGradient(){return ctx}
},{get:(t,p)=>t[p]||(()=>{})})
globalThis.document={createElement(){return {getContext:()=>ctx}}}
const temp=mkdtempSync(join(tmpdir(),'angkot-shaders-'))
try{
 const T=await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].contents).toString('base64'))
 T.TextureLoader.prototype.load=()=>new T.Texture()
 const shader={}
 const gl={VERTEX_SHADER:'vert',FRAGMENT_SHADER:'frag',createProgram(){},createShader:t=>t,
   // glslang 16 adds "average" as an extension built-in, shadowing the
   // same-named three.js common helper even under #version 300 es.
   shaderSource(t,s){shader[t]=s.replace(/\baverage\b/g,'threeAverage')},compileShader(){},attachShader(){},linkProgram(){},deleteShader(){},bindAttribLocation(){}}
 const render={getContext:()=>gl,getRenderTarget:()=>null,outputColorSpace:T.SRGBColorSpace,toneMapping:T.NoToneMapping,
   shadowMap:{enabled:true,type:T.PCFSoftShadowMap},state:{buffers:{depth:{getReversed:()=>false}}}}
 const probe=new T.Texture({height:512})
 probe.mapping=T.CubeUVReflectionMapping
 const scene=new T.Scene();scene.fog=new T.FogExp2();scene.environment=probe
 const maps={get:m=>m}
 const lib=WebGLPrograms(render,maps,maps,{has:()=>false},{precision:'highp',vertexTextures:true},{},{numPlanes:0,numIntersection:0})
 const lights={directional:[1],point:[],spot:[],spotLightMap:[],rectArea:[],hemi:[1],directionalShadowMap:[1],pointShadowMap:[],spotShadowMap:[],numSpotLightShadowsWithMaps:0,numLightProbes:0}
 const checked=new Set()
 function validate(o){
   if(!o.isMesh)return
   const mat=o.material
   if(!mat.isShaderMaterial&&mat.onBeforeCompile===T.Material.prototype.onBeforeCompile)return
   const p=lib.getParameters(mat,lights,[1],scene,o)
   p.uniforms=lib.getUniforms(mat);mat.onBeforeCompile(p,render)
   new WebGLProgram(render,'',p,{})
   const key=shader.vert+shader.frag
   if(checked.has(key))return
   checked.add(key)
   const files=['vert','frag'].map(k=>{const filename=join(temp,'stage.'+k);writeFileSync(filename,shader[k]);return filename})
   const cmd=spawnSync(process.env.GLSLANG_VALIDATOR||'glslangValidator',['-l',...files],{encoding:'utf8'})
   if(cmd.error)throw cmd.error
   if(cmd.status!==0){
     console.error(o.name||mat.type,cmd.stdout,cmd.stderr)
     for(const [,stage,num] of cmd.stdout.matchAll(/stage\.(\w+):(\d+)/g))console.error(shader[stage]?.split('\n')[+num-1])
     process.exitCode=1
   }
 }
 const bytes=readFileSync('public/roads.bin')
 const route=T.network(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)).route(T.presets[0])
 for(const o of [T.van(T.cars[4],true),T.van(T.cars[0]),T.sedan(0),T.sedan(3),T.district(T.track(route),0,true)])o.traverse(validate)
 const race=T.newRace(route,0)
 T.abilityFx(scene,race)
 T.combatFx(scene,race,[])
 T.battleFx(scene,race)
 T.fuelDrums(scene,race)
 T.combustion(scene,race)
 T.signals(scene,race,[],[])
 const sky=new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:new T.Texture()}))
 scene.add(sky)
 T.weatherRig(scene,new T.PerspectiveCamera(),new T.DirectionalLight(),sky,{tier:'high'},'clear',false)
 validate(sky)
 T.weatherRig(scene,new T.PerspectiveCamera(),new T.DirectionalLight(),sky,{tier:'high'},'rain',false)
 scene.traverse(validate)
 const dusk={tier:'balanced',weather:'night-fog-rain',climate:T.climate('night-fog-rain')}
 T.weatherRig(scene,new T.PerspectiveCamera(),new T.DirectionalLight(),sky,dusk,dusk.weather,false)
 const cars=race.racers.map(q=>T.van(T.cars[q.car],true,dusk))
 T.runningLights(scene,race,cars,race.traffic.map((q,i)=>T.sedan(i,dusk)),dusk)
 T.district(T.track(route),0,true,dusk).traverse(validate)
 scene.traverse(validate)
 for(const tier of ['low','balanced','high','ultra']){
 const fx=T.lens({getDrawingBufferSize:p=>p.set(640,320),setRenderTarget(){},render(o){if(o.isMesh)validate(o)}},{tier})
 fx.draw(scene,{},1);fx.close()
 }
 console.log(checked.size,'distinct custom shaders checked')
} catch(err){console.error(err.message,err.stack.split('\n').slice(1,4).map(l=>l.slice(0,90)));process.exitCode=1}
finally{rmSync(temp,{recursive:true,force:true})}
