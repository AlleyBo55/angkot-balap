// Drive the same Three scene graph and audio graph without a display or GPU.
// The renderer counts submissions. This is a logic test, not a frame benchmark.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'

const {outputFiles}=await build({stdin:{resolveDir:process.cwd(),contents:
  ['scene','sim','routes','audio','routePreview','motion'].map(k=>"export * from './src/"+k+".js'").join('\n')+"\nexport * from 'three'"},
  bundle:true,platform:'node',format:'esm',write:false,loader:{'.css':'empty'},plugins:[{
    name:'test-renderer',
    setup(api){
      api.onLoad({filter:/[/]src[/]scene\.js$/},({path})=>({
        contents:readFileSync(path,'utf8').replace('new T.WebGLRenderer(','new globalThis.CountRenderer(')
      }))
    }
  }]})
const ctx=new Proxy({
  measureText(){return {width:310}},
  createLinearGradient(){return ctx},createRadialGradient(){return ctx},
  getImageData(x,y,w,h){return this.createImageData(w,h)},
  createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}}
},{get:(target,key)=>target[key]||(()=>{})})
globalThis.document={createElement(){return {getContext:()=>ctx}}}
globalThis.matchMedia=()=>({matches:false})
globalThis.devicePixelRatio=2
globalThis.ResizeObserver=class{observe(){} disconnect(){}}
let grid,atLights=false,fired=false,exploded=false,lockProjected=false
let submissions=0,seen=0,launch=false,hit=false,noise=0,panned=0
globalThis.CountRenderer=class {
  shadowMap={}
  domElement={remove(){}}
  capabilities={maxTextureSize:8192}
  setClearColor(){} setPixelRatio(){} setRenderTarget(){}
  setSize(x,y){this.w=x;this.h=y}
  getDrawingBufferSize(v){return v.set(this.w,this.h)}
  render(root,cam){
    if(!root.isScene)return
    submissions++
    root.updateMatrixWorld()
    cam.updateMatrixWorld()
    assert.ok(cam.matrixWorld.elements.every(Number.isFinite))
    if(cam.far===490&&atLights){
      const frame=[...cam.matrixWorld.elements,cam.fov]
      grid??=frame
      assert.deepEqual(frame,grid,'camera drift before green')
    }
    let count=0
    root.traverseVisible(o=>{
      assert.ok(!o.isLOD)
      if(o.name==='Roket')fired=true
      if(o.name==='Rocket FX'&&!o.getObjectByName('Roket').visible)exploded=true
      if(o.name==='RollingWheel'){
        count++
        assert.ok(o.instanceMatrix.array.every(Number.isFinite))
      }
    })
    seen=Math.max(count,seen)
  }
}
const node=()=>{
  const param={setValueAtTime(){},setTargetAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}}
  return {frequency:param,gain:param,pan:param,Q:param,connect(){},start(){noise++},stop(){}}
}
globalThis.AudioContext=class {
  currentTime=0
  sampleRate=44100
  createOscillator=node
  createBufferSource=node
  createBiquadFilter=node
  createGain=node
  createStereoPanner(){panned++;return node()}
  createBuffer(_,n){return {getChannelData:()=>new Float32Array(n)}}
}
globalThis.window={AudioContext:globalThis.AudioContext}
try{
  const game=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))
  game.TextureLoader.prototype.load=()=>new game.Texture({width:512,height:256})
  const b=readFileSync('./public/roads.bin')
  const streets=game.network(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))
  const race=game.newRace(streets.route(game.presets[0]),4)
  const host={clientWidth:1400,clientHeight:860,append(){}}
  const view=game.motion(race)
  const scene=game.drive(host,view.render,true)
  const stages=[]
  const beforeLoad=race.t
  await scene.prepare(n=>stages.push(n))
  assert.equal(race.t,beforeLoad,'preparing the grid must not start the timer')
  assert.ok(stages.length>=6&&stages.every((n,i)=>i===0||n>=stages[i-1]))
  game.wake()
  for(let i=0;i<1820;i++){
    const key={gas:i>=330,pulse:i===445,fire:i===493,right:i>840&&i<924,left:i>=924&&i<1010,hand:i>930&&i<1005,nitro:i>=500&&i<805}
    view.capture()
    game.tick(race,key,game.STEP)
    if(i%10===0){
      atLights=race.t<0
      view.sample(.5)
      scene.draw(1/12,i>615&&i<680,i>1030&&i<1075)
      if(race.rocket){
        const q=view.render.racers[race.rocket.target]
        lockProjected||=!!scene.project(q.d,q.x,2.48+q.lift)
      }
      game.sound(race,key.gas)
      if(race.launch>0)launch=true
      if(race.hit)hit=true
    }
  }
  assert.ok(grid&&fired&&exploded&&lockProjected,'check launch camera and rocket sequence')
  assert.ok(launch&&hit&&race.pulse===null&&race.nextPulse>0)
  assert.ok(submissions>=182&&seen>=6)
  assert.ok(noise>10&&panned>0)
  game.sound(null)
  scene.close()
  // Cancel mid-compile, launch a replacement on the shared canvas, and
  // ensure disposal happens only after Three has finished polling materials.
  let compiled,release
  globalThis.CountRenderer.prototype.compileAsync=root=>{
    compiled=root
    return new Promise(resolve=>{release=resolve})
  }
  const aborted=game.drive(host,game.newRace(streets.route(game.presets[0]),4),true)
  await assert.rejects(aborted.prepare(undefined,async task=>{
    if(compiled)throw new Error('cancelled')
    await task
  }),/cancelled/)
  aborted.close()
  assert.ok(compiled.children.length)
  delete globalThis.CountRenderer.prototype.compileAsync
  const replacement=game.drive(host,game.newRace(streets.route(game.presets[0]),4),true)
  release()
  await replacement.prepare()
  assert.equal(compiled.children.length,0)
  replacement.draw(1/60,false)
  replacement.close()
  const courses=[...game.presets.map(streets.route),streets.route(['Custom route',[6100,7850],[8420,8180],'Start','Finish'])]
  for(const [i,course] of courses.entries()){
    const preview=game.previewModel(course,(i*2)%game.cars.length)
    const view=game.drive(host,preview.race,course.key==='kalimalang')
    for(const at of [0,.34,.81,.22,1]){
      preview.seek(at*course.length)
      view.draw(1/60,false,false,'street')
    }
    view.close()
  }
  console.log({submissions,seen,noise,panned,launch,hit,steadyGrid:!!grid,fired,exploded,lockProjected,previews:courses.length})
}catch(e){
  console.error(e.stack.split('\n').slice(0,8).map(s=>s.replace(/data:text[^)]+:(\d+):(\d+)/,'bundle:$1:$2').slice(0,180)).join('\n'))
  process.exitCode=1
}
