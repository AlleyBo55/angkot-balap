// Count main, directional probe, fullscreen and shadow submissions with the
// same geometry and camera as gameplay. An estimate, not a GPU benchmark.
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'
import assert from 'node:assert/strict'
const pack=await build({stdin:{resolveDir:process.cwd(),contents:
 ["scene","routes","sim","storage"].map(s=>"export * from './src/"+s+".js'").join('\n')+"\nexport * from 'three'"},
 bundle:true,platform:'node',format:'esm',write:false,plugins:[{name:'trace',setup(api){
 api.onLoad({filter:/[/]src[/]scene\.js$/},({path})=>({contents:readFileSync(path,'utf8').replace('new T.WebGLRenderer(','new globalThis.TraceRenderer(')}))
 }}]})
const ctx=new Proxy({measureText:()=>({width:260}),createLinearGradient:()=>ctx,createRadialGradient:()=>ctx,
 createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),getImageData:(a,b,w,h)=>ctx.createImageData(w,h)
},{get:(t,p)=>t[p]||(()=>{})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
globalThis.matchMedia=()=>({matches:false})
globalThis.ResizeObserver=class{observe(){} disconnect(){}}
globalThis.devicePixelRatio=2
let game,stats
globalThis.TraceRenderer=class{
 domElement={remove(){}}
 capabilities={maxTextureSize:8192}
 shadowMap={}
 setPixelRatio(){} setClearColor(){} setRenderTarget(t){this.target=t}
 setSize(w,h){this.w=w;this.h=h}
 getDrawingBufferSize(v){return v.set(this.w,this.h)}
 initTexture(t){if(t.userData.prewarm)stats.textures++}
 compile(root){root.traverse(o=>{if(o.name==='Roket')stats.warmed=true})}
 render(root,cam){
   if(!root.isScene){stats.fx++;return}
   root.updateMatrixWorld()
   cam.updateMatrixWorld()
   const box=new game.Frustum().setFromProjectionMatrix(new game.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
   if(cam.far===490){
     stats.frames++
     stats.maxPixels=Math.max(stats.maxPixels,this.w*this.h)
     stats.minPixels=Math.min(stats.minPixels,this.w*this.h)
     const sun=root.children.find(o=>o.isDirectionalLight)
     if(sun?.castShadow&&this.shadowMap.autoUpdate!==false)stats.shadow+=sun.shadow.mapSize.width**2
   }else if(cam.name==='Puddle camera')stats.planar=(stats.planar||0)+1
   else stats.probes++
   root.traverseVisible(o=>{
     if(!o.layers.test(cam.layers)||!o.isMesh&&!o.isSprite)return
     if(o.frustumCulled&&!(o.isSprite?box.intersectsSprite(o):box.intersectsObject(o)))return
     const g=o.geometry
     const count=o.isInstancedMesh?o.count:g.instanceCount??1
     if(!count)return
     stats.calls++
     stats.triangles+=count*Math.min(g.drawRange.count,g.index?.count??g.attributes.position.count)/3
   })
 }
}
try{
 game=await import('data:text/javascript;base64,'+Buffer.from(pack.outputFiles[0].text+'\n//# sourceURL=render-budget-bundle.mjs').toString('base64'))
 game.TextureLoader.prototype.load=()=>new game.Texture({width:512,height:256})
 const b=readFileSync('public/roads.bin')
 const net=game.network(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))
 // Optional course and grid offset, e.g. RACE_COURSE=5 RACE_METRES=1650.
 const index=Number(process.env.RACE_COURSE??0)
 assert.ok(Number.isInteger(index)&&game.presets[index],'RACE_COURSE must be an integer from 0 to '+(game.presets.length-1))
 const course=net.route(game.presets[index])
 const metres=Number(process.env.RACE_METRES??0)
 assert.ok(Number.isFinite(metres)&&metres>=0&&metres<course.length,'RACE_METRES must be in [0, '+course.length+')')
 for(const mode of process.argv.slice(2).length?process.argv.slice(2):['low','balanced','high','ultra']){
  game.storage.setItem('quality',mode)
  stats={calls:0,triangles:0,frames:0,fx:0,probes:0,minPixels:Infinity,maxPixels:0,shadow:0,warmed:false,textures:0}
  const weather=process.env.RACE_WEATHER||"clear"
  const race=game.newRace(course,4)
  // Move the grid together. Pickups and roadworks stay at their mapped sites.
  for(const vehicle of [...race.racers,...race.traffic])vehicle.d+=metres
  const scene=game.drive({clientWidth:1400,clientHeight:860,append(){}},race,course.key==='kalimalang',weather)
  await scene.prepare?.()
  let shot=false,hit=false
  for(let i=0;i<720;i++){
    game.tick(race,{gas:i>=330,fire:i===562},1/120)
    if(i%2===0)scene.draw(1/60,false)
    shot||=!!race.rocket;hit||=!!race.blast
  }
  // A sample starting right before the finish may end before the rocket can fire.
  assert.ok((shot&&hit||metres>0&&race.over)&&stats.frames>=360)
  const {frames}=stats
  const result={mode,weather,frames,probes:stats.probes,planar:stats.planar||0,postPasses:stats.fx/frames,pixels:stats.maxPixels,shadowPixels:Math.round(stats.shadow/frames),draws:Math.round(stats.calls/frames),triangles:Math.round(stats.triangles/frames),warmed:stats.warmed}
  if(process.env.RACE_COURSE!==undefined||process.env.RACE_METRES!==undefined)Object.assign(result,{course:course.key,metres})
  if(mode!=='baseline'){
    assert.ok(stats.warmed&&stats.textures>=2,'warm fire, rocket and smoke before the race')
    if(mode==='low'){
      assert.equal(stats.probes,0)
      assert.equal(result.postPasses,1)
      assert.ok(result.pixels<=780000&&result.triangles<1250000)
    }
    if(mode==='balanced')assert.ok(stats.probes<frames/4&&result.pixels<=1450000&&result.shadowPixels<=1536**2/1.8)
    if(mode==='high')assert.ok(stats.probes<frames*.4&&result.pixels<=3686400&&result.shadowPixels<=2048**2)
    if(mode==='ultra')assert.ok(stats.probes<frames*.6&&result.pixels<=8294400&&result.shadowPixels<=4096**2)
  }
  console.log(JSON.stringify(result))
  scene.close()
 }
}catch(error){
 console.error(error.message,error.stack.split('\n').slice(1,4).map(s=>s.slice(0,130)))
 process.exitCode=1
}
