import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {photoBooth,frameVan} from '../../src/inspection.js'

const $=query=>document.querySelector(query)
const canvas=$('canvas'),selector=$('#vehicle'),message=$('#message')
const names={
 JAK06:'Suzuki APV',JAK22:'Gran Max',JAK39:'Gran Max',
 K01:'Zebra Espass',K02:'Kijang Super',K25:'Kijang Super',M26:'Kijang Super',
 K03:'Carry ST100',K06A:'Carry ST100',K05A:'Carry ST100',K22A:'Carry ST100',
 K05:'Carry Futura',K40:'Kijang Kapsul',
 avanza:'Toyota Avanza','gran-max':'Gran Max van',canter:'Fuso Canter',wagon:'Roof wagon',pickup:'Market pickup'
}
const entries=[...document.querySelectorAll('[data-car]')].map(script=>{
 const id=decodeURIComponent(script.dataset.car)
 const code=/^(K|JAK|M)\d/.test(id)?id:''
 const name=Object.hasOwn(names,id)?names[id]:id.replaceAll('-',' ')
 selector.add(new Option(code?code+' · '+name:name,id))
 return {script,id,code,name}
})
if(entries.length===1){
 selector.disabled=true
 $('.select svg').style.display='none'
}
const loader=new GLTFLoader()
const clay=new T.MeshStandardMaterial({color:0xc8c8be,roughness:.65})
const small=matchMedia('(pointer:coarse)').matches||navigator.hardwareConcurrency<=4
const reduced=matchMedia('(prefers-reduced-motion:reduce)')
const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.04,180)
let renderer,model,paint,triangles,loading=false,fleet=false,points=[],composition=''
let yaw=-.91,pitch=.19,zoom=1,goalYaw=yaw,goalPitch=pitch,goalZoom=zoom
let width=0,height=0,viewport,frame=0,last=0

// A metric grid and a thin gauge on the turntable fade out before the horizon.
const floor=new T.Mesh(new T.PlaneGeometry(100,100),new T.ShaderMaterial({
 transparent:true,depthWrite:false,uniforms:{radius:{value:2.7}},
 vertexShader:`
   varying vec2 metres;
   void main(){
     metres=position.xy;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
 fragmentShader:`
   varying vec2 metres;
   uniform float radius;
   void main(){
     float r=length(metres);
     float ring=abs(r-radius);
     float pix=max(fwidth(r),.001);
     float fade=1.-smoothstep(radius*.6,radius*2.5,r);
     vec2 cell=abs(fract(metres+.5)-.5)/max(fwidth(metres),vec2(.0001));
     float grid=clamp(1.-min(cell.x,cell.y),0.,1.)*fade*.09;
     float edge=.28*(1.-smoothstep(.0,pix*1.3,ring));
     float tick=abs(fract(atan(metres.y,metres.x)*15.278875+.5)-.5);
     float mark=(1.-smoothstep(.03,.055,tick))*(1.-smoothstep(.019,.022,ring/radius));
     float base=.22*(1.-smoothstep(0.,radius*1.6,r));
     gl_FragColor=vec4(mix(vec3(.04,.07,.11),vec3(.81,.9,1.),step(base,edge+grid+mark)),max(base,edge+grid+mark*.35));
   }`
}))
floor.rotation.x=-Math.PI/2
floor.renderOrder=-3
scene.add(floor)
const shadow=new T.Mesh(floor.geometry,new T.ShadowMaterial({opacity:.42,depthWrite:false}))
shadow.rotation.copy(floor.rotation)
shadow.receiveShadow=true
shadow.renderOrder=-2
scene.add(shadow)
// One additional instanced contact pass anchors the tyres in diffuse light.
const footprints=new T.InstancedMesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
 transparent:true,depthWrite:false,
 vertexShader:`
   varying vec2 p;
   void main(){
     p=position.xy;
     gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
   }`,
 fragmentShader:`
   varying vec2 p;
   void main(){
     vec2 q=p*p;
     gl_FragColor=vec4(.009,.014,.023,.79*(1.-smoothstep(.09,1.,length(q))));
   }`
}),5)
footprints.frustumCulled=false
footprints.renderOrder=-1
footprints.count=0
scene.add(footprints)
const sun=new T.DirectionalLight(0xfff4df,1.9)
sun.position.set(-6,11,-7)
sun.castShadow=true
sun.shadow.mapSize.setScalar(small?1024:2048)
sun.shadow.normalBias=.006
sun.shadow.bias=-.00015
const rim=new T.DirectionalLight(0xdeedff,1.2)
rim.position.set(1,2,4)
scene.add(sun,rim,new T.HemisphereLight(0xf7f9ff,0xbabec8,.64))

// Retain a single GLB in GPU memory. GLTFLoader may share one decoded image
// among multiple maps, so release each texture and bitmap only once.
function release(){
 if(!model)return
 scene.remove(model)
 model.dispose()
 model.geometry.dispose()
 const images=new Set()
 for(const map of new Set(Object.values(paint))){
   if(!map?.isTexture)continue
   images.add(map.image)
   map.dispose()
 }
 for(const image of images)image?.close?.()
 paint.dispose()
 model=paint=null
 footprints.count=0
 points=[]
 renderer.renderLists.dispose()
}
function bytes(script){
 const data=script.textContent
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(data)
 const binary=atob(data),buffer=new Uint8Array(binary.length)
 for(let i=0;i<buffer.length;i++)buffer[i]=binary.charCodeAt(i)
 return buffer
}
async function choose(){
 if(loading)return
 loading=true
 // Queue only the most recent request when stepping quickly through the list.
 let current
 do{
   current=selector.selectedIndex
   const {id,script,code,name}=entries[current]
   const badge=document.createElement('span')
   badge.textContent=code
   $('h1').replaceChildren(...(code?[badge]:[]),name)
   message.textContent='Loading '+id+'…'
   release()
   try{
     const gltf=await loader.parseAsync(bytes(script).buffer,'')
     gltf.scene.updateMatrixWorld(true)
     const source=gltf.scene.getObjectByProperty('isMesh',true)
     if(!source)throw Error('Missing mesh')
     const geo=source.geometry.applyMatrix4(source.matrixWorld)
     if(!geo.attributes.normal)geo.computeVertexNormals()
     geo.computeBoundingBox()
     const centre=geo.boundingBox.getCenter(new T.Vector3())
     geo.translate(-centre.x,-geo.boundingBox.min.y,-centre.z)
     triangles=(geo.index?.count??geo.attributes.position.count)/3
     paint=source.material
     for(const map of Object.values(paint)){
       if(map?.isTexture)map.anisotropy=Math.min(small?2:4,renderer.capabilities.getMaxAnisotropy())
     }
     model=new T.InstancedMesh(geo,paint,5)
     model.castShadow=model.receiveShadow=true
     scene.add(model)
     compose()
     message.textContent=''
   }catch(error){
     console.error(error)
     message.textContent='Could not open '+id+'. Verify the local GLB.'
     $('#copies').textContent=$('#tris').textContent='–'
     renderer.clear()
   }
 }while(current!==selector.selectedIndex)
 loading=false
}
function mode(group,index){
 document.querySelectorAll(group+' button').forEach((b,i)=>b.setAttribute('aria-pressed',String(index===i)))
}
function finish(){
 if(!model)return
 const useClay=$('#finish button:last-child').getAttribute('aria-pressed')==='true'
 model.material=useClay?clay:paint
 // Clay stays neutral so that lighting differences reveal surface contours.
 for(let i=0;i<model.count;i++){
   const tint=useClay?0xffffff:[0xffffff,0xe1eaf9,0xffead4,0xe5edf0,0xf9ece8][i]
   model.setColorAt(i,new T.Color(tint))
 }
 model.instanceColor.needsUpdate=true
 draw()
}
function compose(){
 if(!model||!viewport)return
 const count=fleet?(viewport.width<viewport.height?3:5):1
 const bounds=model.geometry.boundingBox,size=bounds.getSize(new T.Vector3())
 const stride=size.x+size.z*.11+.38
 const transform=new T.Matrix4(),base=new T.Matrix4().makeRotationX(-Math.PI/2)
 base.scale(new T.Vector3(size.x*.68,size.z*.61,1))
 points=[]
 let seed=0x9531
 for(const c of selector.value)seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5
 for(let i=0;i<count;i++){
   const slot=Math.ceil(i/2)*(i%2?1:-1)
   transform.makeRotationY(i?random()*.126:0)
   transform.setPosition(slot*stride,0,i ? .18*Math.abs(slot)+random()*.35 : 0)
   model.setMatrixAt(i,transform)
   for(const x of [bounds.min.x,bounds.max.x])for(const y of [0,size.y])for(const z of [bounds.min.z,bounds.max.z]){
     points.push(new T.Vector3(x,y,z).applyMatrix4(transform))
   }
   footprints.setMatrixAt(i,transform.multiply(base))
 }
 model.count=footprints.count=count
 model.instanceMatrix.needsUpdate=footprints.instanceMatrix.needsUpdate=true
 model.computeBoundingSphere()
 const radius=Math.max(...points.map(p=>Math.hypot(p.x,p.z)))*1.04
 floor.material.uniforms.radius.value=radius
 Object.assign(sun.shadow.camera,{near:1,far:42,left:-radius,right:radius,top:radius,bottom:-radius})
 sun.shadow.camera.updateProjectionMatrix()
 renderer.shadowMap.needsUpdate=true
 $('#copies').textContent=String(count)
 $('#tris').textContent=(triangles*count).toLocaleString('en-US')
 finish()
}

function draw(){
 if(!frame&&model&&viewport)frame=requestAnimationFrame(render)
}
function render(now){
 frame=0
 if(!model||!viewport)return
 const dt=T.MathUtils.clamp((now-last)/1000,.008,.033)
 last=now
 const error=Math.abs(goalYaw-yaw)+Math.abs(goalPitch-pitch)+Math.abs(goalZoom-zoom)
 const step=error<.0002||reduced.matches?1:1-Math.exp(-dt*24)
 yaw=T.MathUtils.lerp(yaw,goalYaw,step)
 pitch=T.MathUtils.lerp(pitch,goalPitch,step)
 zoom=T.MathUtils.lerp(zoom,goalZoom,step)
 camera.clearViewOffset()
 camera.aspect=viewport.width/viewport.height
 frameVan(camera,points,yaw,pitch,zoom)
 // Fit the vehicle between menus but let the studio continue to the glass.
 camera.setViewOffset(viewport.width,viewport.height,-viewport.left,-viewport.top,width,height)
 renderer.render(scene,camera)
 if(step!==1)draw()
}
function resize(){
 width=canvas.clientWidth
 height=canvas.clientHeight
 viewport=$('#frame').getBoundingClientRect()
 if(!viewport.width||!viewport.height){viewport=null;return}
 const ratio=Math.min(devicePixelRatio,small?1.5:2,Math.sqrt((small?1200000:2900000)/(width*height)))
 renderer.setSize(Math.max(1,Math.floor(width*ratio)),Math.max(1,Math.floor(height*ratio)),false)
 const layout=viewport.width<viewport.height?'portrait':'landscape'
 if(layout!==composition){composition=layout;compose()}
 draw()
}

function view(index){
 mode('#angles',index)
 const [a,p]=[fleet?[-.32,.26]:[-.91,.19],[0,.08],[-Math.PI/2,.065],[-Math.PI,.09]][index]
 goalYaw=yaw+Math.atan2(Math.sin(a-yaw),Math.cos(a-yaw))
 goalPitch=p
 goalZoom=1
 draw()
}
function rotate(dx,dy){
 goalYaw-=dx*.01
 goalPitch=T.MathUtils.clamp(goalPitch+dy*.006,.018,1.48)
 mode('#angles',-1)
 draw()
}
function magnify(factor){
 goalZoom=T.MathUtils.clamp(goalZoom*factor,.66,2.8)
 draw()
}
const fingers=new Map()
const spread=()=>{
 const [a,b]=fingers.values()
 return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))
}
function listen(group,fn){
 document.querySelectorAll(group+' button').forEach((b,i)=>b.onclick=()=>fn(i))
}
function setup(){
 renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
 renderer.setClearColor(0,0)
 renderer.shadowMap.enabled=true
 renderer.shadowMap.autoUpdate=false
 renderer.shadowMap.type=T.PCFSoftShadowMap
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=.93
 scene.environment=photoBooth(renderer,small).texture
 scene.environmentIntensity=.48
 selector.onchange=choose
 listen('#angles',view)
 listen('#zoom',i=>i===1?view(0):magnify(i?1.18:1/1.18))
 listen('#layout',i=>{
   if(fleet===!!i)return
   mode('#layout',i)
   fleet=!!i
   compose()
   view(0)
 })
 listen('#finish',i=>{mode('#finish',i);finish()})
 canvas.onpointerdown=e=>{
   if(e.button!==0||fingers.size>=2)return
   canvas.setPointerCapture(e.pointerId)
   fingers.set(e.pointerId,e)
 }
 canvas.onpointermove=e=>{
   const last=fingers.get(e.pointerId)
   if(!last)return
   const span=fingers.size===2?spread():0
   fingers.set(e.pointerId,e)
   if(span)magnify(spread()/span)
   else rotate(e.x-last.x,e.y-last.y)
 }
 canvas.onlostpointercapture=e=>fingers.delete(e.pointerId)
 canvas.onwheel=e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.0018))}
 canvas.ondblclick=()=>view(0)
 canvas.onkeydown=e=>{
   const move={ArrowLeft:[-8,0],ArrowRight:[8,0],ArrowUp:[0,10],ArrowDown:[0,-10]}[e.key]
   if(move)rotate(...move)
   else if(e.key==='Home')view(0)
   else if(['=','+','-'].includes(e.key))magnify(e.key==='-'?1/1.15:1.15)
   else return
   e.preventDefault()
 }
 canvas.addEventListener('webglcontextlost',()=>message.textContent='Restoring graphics…')
 canvas.addEventListener('webglcontextrestored',()=>location.reload())
 new ResizeObserver(resize).observe($('#frame'))
 resize()
 choose()
}
try{setup()}catch(error){
 message.textContent='The 3D garage requires WebGL 2. Try a hardware-accelerated browser.'
 console.error(error)
}
