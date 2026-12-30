import * as T from 'three'

// Bake the studio into a single filtered environment when the garage opens.
// Long gradient lights sweep over the shoulder and the glass as the camera
// rotates. Black flags separate those highlights from the bounce at the sill.
export function photoBooth(renderer,small){
 const room=new T.Scene()
 const material=new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,
   vertexShader:`
     varying vec3 direction;
     void main(){
       direction=position;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,
   fragmentShader:`
     varying vec3 direction;
     float panel(vec2 p,vec2 size,vec2 feather){
       vec2 m=1.-smoothstep(size-feather,size,abs(p));
       return m.x*m.y;
     }
     void main(){
       vec3 n=normalize(direction);
       // Project onto the four walls of an open cyclorama. Each light
       // fades out before its corners to avoid seams in the reflection.
       bool side=abs(n.x)>abs(n.z);
       vec2 p=vec2(side?n.z:n.x,n.y)/max(.001,max(abs(n.x),abs(n.z)));
       if(side?n.x>0.:n.z<0.)p.x=-p.x;
       vec3 light=vec3(.018,.023,.033);
       light+=vec3(.24,.27,.31)*smoothstep(.01,.49,-n.y);
       float falloff=1.-smoothstep(-.65,1.,p.x);
       vec3 key=side?vec3(.84,.93,1.):vec3(1.,.94,.86);
       light+=key*panel(p-vec2(.0,.32),vec2(.99,.32),vec2(.31,.29))*(.34+2.8*falloff);
       light+=key*panel(p-vec2(-.07,.42),vec2(.88,.071),vec2(.08,.032))*8.;
       light+=key*panel(p-vec2(.0,-.22),vec2(.98,.18),vec2(.27,.16))*(.14+1.62*falloff);
       light+=key*panel(p-vec2(.66,.08),vec2(.084,.58),vec2(.042,.15))*4.6;
       if(n.y>0.){
         vec2 ceiling=n.xz/max(.001,n.y);
         light+=vec3(1.,.98,.94)*panel(ceiling-vec2(.17,.0),vec2(.58,1.38),vec2(.29,.38))*2.55;
         light+=vec3(.79,.91,1.)*panel(ceiling+vec2(.69,.0),vec2(.11,1.08),vec2(.041,.17))*7.;
       }
       gl_FragColor=vec4(light,1.);
     }`
 })
 const box=new T.BoxGeometry(2,2,2)
 room.add(new T.Mesh(box,material))
 const generator=new T.PMREMGenerator(renderer)
 try{return generator.fromScene(room,0,.1,4,{size:small?128:256})}
 finally{generator.dispose();box.dispose();material.dispose()}
}

// Sample the extremities of the assembled coach including mirrored parts,
// roof boards, the rear step and individual wheels. Use support points to
// fit it to the viewport without stretching the body or changing the lens.
export function silhouette(model){
 const points=[],dir=new T.Vector3(),p=new T.Vector3(),basis=new T.Matrix4()
 const cells=new Set()
 model.updateMatrixWorld(true)
 model.traverseVisible(part=>{
   if(!part.isMesh||part.geometry.isInstancedBufferGeometry||part===model.userData.contact)return
   const position=part.geometry.attributes.position
   for(let i=0;i<(part.isInstancedMesh?part.count:1);i++){
     if(part.isInstancedMesh){part.getMatrixAt(i,basis);basis.premultiply(part.matrixWorld)}
     else basis.copy(part.matrixWorld)
     for(let j=0;j<position.count;j++){
       p.fromBufferAttribute(position,j).applyMatrix4(basis)
       const key=Math.round(p.x*20)*65536+Math.round(p.y*20)*256+Math.round(p.z*20)
       if(cells.has(key))continue
       cells.add(key)
       points.push(p.clone())
     }
   }
 })
 const support=new Set()
 for(let i=0;i<144;i++){
   const y=(i+.5)/72-1,a=i*2.39996323,x=Math.sqrt(1-y*y)
   dir.set(x*Math.sin(a),y,x*Math.cos(a))
   let best=-Infinity,winner
   for(const v of points){
     const d=v.dot(dir)
     if(d>best){best=d;winner=v}
   }
   if(winner)support.add(winner)
 }
 return [...support]
}

export function frameVan(camera,points,angle,pitch,magnify=1){
 camera.setFocalLength(51)
 const sx=Math.sin(angle),cx=Math.cos(angle),sy=Math.sin(pitch),cy=Math.cos(pitch)
 const vertical=1/Math.tan(camera.fov*Math.PI/360)/.88,horizontal=vertical/camera.aspect
 let right=-Infinity,left=-Infinity,top=-Infinity,bottom=-Infinity
 for(const point of points){
   const {x,y,z}=point
   const planar=sx*x-cx*z,depth=planar*cy+y*sy
   const u=(-cx*x-sx*z)*horizontal,v=(y*cy-planar*sy)*vertical
   left=Math.max(left,depth-u);right=Math.max(right,depth+u)
   top=Math.max(top,depth+v);bottom=Math.max(bottom,depth-v)
 }
 const d=Math.max(right+left,top+bottom)*.5+.07
 const x=(right-left)/(2*horizontal),y=(top-bottom)/(2*vertical)
 camera.position.set(sx*cy*d-cx*x-sy*sx*y,sy*d+cy*y,-cx*cy*d-sx*x+sy*cx*y)
 camera.lookAt(camera.position.x-sx*cy,camera.position.y-sy,camera.position.z+cx*cy)
 camera.zoom=magnify
 camera.updateProjectionMatrix()
}

// Zoom is optical. The camera never travels through the nose or cabin.
export function orbit(host,camera,render){
 const views={body:[-.91,.134,1],front:[-.19,.065,1.04],side:[-Math.PI/2,.04,1],rear:[-2.84,.092,1.04]}
 // Eye points are in the cabin jig. Apply the same body fit as the
 // cushions so switching chassis never moves a camera through a seat.
 const cabinShots={
   cabin:[0,1.49,1.66,.045,-.23,0],
   seats:[-.058,1.44,-.386,.075,-.24,Math.PI],
   dash:[-.335,1.49,-.687,.475,-.118,0]
 }
 let cabin,inside=null
 const normalNear=camera.near
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
 let [angle,pitch,zoom]=views.body,yaw=angle,tilt=pitch,lens=zoom
 let start,lastX,lastY,points=[],id=0,previous=0
 function update(time){
   const step=reduce?1:1-Math.exp(-Math.min(.06,(time-previous)*.001)*14)
   previous=time
   const error=Math.abs(angle-yaw)+Math.abs(tilt-pitch)+Math.abs(zoom-lens)
   if(error>.00015){
     angle+=(yaw-angle)*step;pitch+=(tilt-pitch)*step;zoom+=(lens-zoom)*step
   }else{angle=yaw;pitch=tilt;zoom=lens}
   if(inside){
     camera.near=.017
     camera.fov=T.MathUtils.clamp(92-camera.aspect*13,inside===cabinShots.dash?73:59,84)
     camera.zoom=zoom
     camera.position.set(inside[0],inside[1],inside[2]).applyMatrix4(cabin.matrixWorld)
     camera.rotation.set(pitch,inside[5]-angle,0,'YXZ')
     camera.updateProjectionMatrix()
   }else{
     camera.near=normalNear
     frameVan(camera,points,angle,pitch,zoom)
   }
   render(!!inside)
   id=error>.00015?requestAnimationFrame(update):0
 }
 function draw(){if(!id)id=requestAnimationFrame(update)}
 function view(key){
   if(key==='in'||key==='out')lens=T.MathUtils.clamp(lens+(key==='in'?.24:-.24),1,2.2)
   else if(cabin&&Object.hasOwn(cabinShots,key)){
     inside=cabinShots[key]
     yaw=angle=inside[3];pitch=tilt=inside[4];lens=zoom=1
   }else{
     if(!views[key])return
     inside=null
     const [a,p,z]=views[key]
     yaw=angle+Math.atan2(Math.sin(a-angle),Math.cos(a-angle));tilt=p;lens=z
   }
   draw()
 }
 host.onpointerdown=e=>{
   if(start!=null)return
   start=e.pointerId;lastX=e.clientX;lastY=e.clientY;host.setPointerCapture(start)
 }
 host.onpointermove=e=>{
   if(start!==e.pointerId)return
   if(inside){
     yaw=T.MathUtils.clamp(yaw-(e.clientX-lastX)*.005,-1.08,1.08)
     tilt=T.MathUtils.clamp(tilt+(e.clientY-lastY)*.004,-.98,.55)
   }else{
     yaw-=(e.clientX-lastX)*.011
     tilt=T.MathUtils.clamp(tilt+(e.clientY-lastY)*.005,-.02,.62)
   }
   lastX=e.clientX;lastY=e.clientY;draw()
 }
 host.onlostpointercapture=e=>{if(start===e.pointerId)start=null}
 host.onwheel=e=>{e.preventDefault();lens=T.MathUtils.clamp(lens*Math.exp(-e.deltaY*.0017),1,2.2);draw()}
 host.ondblclick=()=>view(inside?'cabin':'body')
 const observer=new ResizeObserver(draw)
 observer.observe(host)
 // Loaders can finish after the initial draw, particularly in offline mode.
 const ready=()=>draw()
 host.addEventListener('webglcontextrestored',ready,true)
 return {view,draw,set(model){
    inside=null
    cabin=model.getObjectByName('Cabin')
    points=silhouette(model)
    ;[angle,pitch,zoom]=views.body
    yaw=angle;tilt=pitch;lens=zoom
    draw()
   },close(){
    cancelAnimationFrame(id)
    observer.disconnect()
    host.removeEventListener('webglcontextrestored',ready,true)
    host.onpointerdown=host.onpointermove=host.onlostpointercapture=host.onwheel=host.ondblclick=null
   }}
}
