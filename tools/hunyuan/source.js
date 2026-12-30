// Local-only image source. Use the game's original meshes and material logic.
// Only the transparent 3/4 view goes to the single-image shape model.
// The six axis projections transfer the actual game livery after inference.
import * as T from 'three'
import {cars} from '../../src/sim.js'
import {van,sedan,dispose} from '../../src/graphics.js'
import {finishTextures} from '../../src/raceAssets.js'
import {photoBooth,frameVan,silhouette} from '../../src/inspection.js'
import {paintTexture} from '../../src/paintFinish.js'

const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
renderer.setClearColor(0,0)
const scene=new T.Scene()
scene.environment=photoBooth(renderer,false).texture
scene.environmentIntensity=.48
const key=new T.DirectionalLight(0xfff5eb,1.9),rim=new T.DirectionalLight(0xe8efff,1.18)
key.position.set(39,48,-32)
rim.position.set(-3,3,5)
scene.add(new T.HemisphereLight(0xf7f9ff,0xc5bfb6,.64),key,rim)
const traffic={'gran-max':1,canter:0,wagon:2,pickup:7,avanza:3}
const axes=[[-1,0,0],[1,0,0],[0,0,-1],[0,0,1],[0,1,0],[0,-1,0]]
const render=(camera,w,h)=>{
 renderer.setSize(w,h,false)
 renderer.render(scene,camera)
 return renderer.domElement.toDataURL('image/png').split(',')[1]
}

// Garage framing keeps one representative per 5 cm cell. For an offline
// comparison use exact extrema, independent of the exported vertex order.
function panelBounds(group){
 const bounds=new T.Box3(),p=new T.Vector3(),m=new T.Matrix4()
 group.traverseVisible(o=>{
   if(!o.isMesh||o.geometry.isInstancedBufferGeometry)return
   const a=o.geometry.attributes.position
   for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
     if(o.isInstancedMesh){o.getMatrixAt(i,m);m.premultiply(o.matrixWorld)}
     else m.copy(o.matrixWorld)
     for(let j=0;j<a.count;j++)bounds.expandByPoint(p.fromBufferAttribute(a,j).applyMatrix4(m))
   }
 })
 return bounds
}

window.capture=async(id,contours=false)=>{
 const angle=-.92,ppm=contours?640:192
 const car=cars.find(c=>c.id===id)
 if(!car&&!Object.hasOwn(traffic,id))throw Error('Unknown model '+id)
 const group=car?van(car,true):sedan(traffic[id],{tier:'high'})
 await finishTextures()
 scene.add(group)
 try{
   group.traverse(o=>{if(o.isSprite||o===group.userData.contact)o.visible=false})
   if(group.userData.paint.map?.userData.loadFailed)throw Error('Missing paint for '+id)
   const points=silhouette(group)
   const perspective=new T.PerspectiveCamera(45,1,.04,75)
   perspective.layers.enable(1)
   frameVan(perspective,points,angle,.19)
   renderer.toneMapping=T.ACESFilmicToneMapping
   renderer.toneMappingExposure=.93
   const input=render(perspective,1024,1024)
   const box=panelBounds(group)
   const ctr=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3())
   const panels=[],mode={value:0}
   const mats=new Map()
   // Keep the standard shader's material evaluation (incl. the game-specific
   // atlas, markings, badges, dirt and wear) but filter out the studio lights.
   group.traverseVisible(o=>{
     if(!o.isMesh||!o.material||o.material.isShaderMaterial||mats.has(o.material))return
     const mat=o.material,original=mat.onBeforeCompile,cache=mat.customProgramCacheKey()
     mats.set(mat,[original,mat.customProgramCacheKey])
     mat.customProgramCacheKey=()=>cache+'::project'
     mat.onBeforeCompile=function(shader,renderer){
       original.call(this,shader,renderer)
       const rm=this.isMeshStandardMaterial?'vec2(roughnessFactor,metalnessFactor)':'vec2(.54,.05)'
       shader.uniforms.transferPass=mode
       shader.fragmentShader='uniform float transferPass;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
          outgoingLight=transferPass<.5?diffuseColor.rgb:vec3(1.,${rm});
          #include <opaque_fragment>
       `)
     }
     mat.needsUpdate=true
   })
   renderer.toneMapping=T.NoToneMapping
   for(const axis of contours?axes.slice(2,4):axes){
     const normal=new T.Vector3(...axis),up=normal.y?new T.Vector3(0,0,-normal.y):new T.Vector3(0,1,0)
     const right=new T.Vector3().crossVectors(up,normal)
     const w=Math.ceil(Math.abs(right.dot(size))*ppm)+16
     const h=Math.ceil(Math.abs(up.dot(size))*ppm)+16
     const camera=new T.OrthographicCamera(-w/(2*ppm),w/(2*ppm),h/(2*ppm),-h/(2*ppm),.1,30)
     camera.layers.enable(1)
     camera.up.copy(up)
     camera.position.copy(ctr).addScaledVector(normal,12)
     camera.lookAt(ctr)
     renderer.outputColorSpace=T.SRGBColorSpace
     mode.value=0
     const color=render(camera,w,h)
     renderer.outputColorSpace=T.LinearSRGBColorSpace
     mode.value=1
     const orm=contours?null:render(camera,w,h)
     panels.push({normal:axis,up:up.toArray(),right:right.toArray(),w,h,color,orm})
   }
   for(const [mat,[compile,key]] of mats){
     mat.onBeforeCompile=compile;mat.customProgramCacheKey=key;mat.needsUpdate=true
   }
   return {id,input,panels,centre:ctr.toArray(),size:size.toArray(),ppm,angle,
     body:car?.body??id,finish:Array.from(paintTexture().image.data)}
 }finally{
   renderer.outputColorSpace=T.SRGBColorSpace
   scene.remove(group)
   dispose(group)
 }
}
