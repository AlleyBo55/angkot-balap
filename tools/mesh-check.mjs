// Validate the actual stream of mobile meshes offline. UV decals and wear masks
// are produced by WebGL at race time, so the geometry pass skips rasterization.
import {readFileSync,writeFileSync} from 'node:fs'
import {build} from 'esbuild'
import assert from 'node:assert/strict'
const src=['city','routes','sim','graphics','worksite','crash','tour','inspection']
const {outputFiles}=await build({stdin:{
 contents:src.map(k=>"export * from './src/"+k+".js'").join('\n')+"\nexport * from 'three'",
 resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false})
const ctx=new Proxy({
 getImageData(x,y,w,h){return this.createImageData(w,h)},measureText(){return {width:411}},
 createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},
 createLinearGradient(){return ctx},createRadialGradient(){return ctx}
},{get:(t,p)=>t[p]||(()=>{})})
globalThis.document??={createElement(){return {getContext(){return ctx}}}}
try {
 const engine=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))
 const {network,presets,newRace,track,district,van,sedan,cars,dispose,worksite,Group,Matrix4,Texture,TextureLoader,pose}=engine
 TextureLoader.prototype.load=path=>{const tex=new Texture();tex.name=path;return tex}
 const buf=readFileSync('./public/roads.bin')
 const net=network(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.length))
 function check(obj){
   obj.updateMatrixWorld(true)
   obj.traverse(child=>{
    if(child.geometry){
     const g=child.geometry
     assert.ok(!child.matrixWorld.elements.some(v=>!Number.isFinite(v)))
     g.computeBoundingSphere()
     assert.ok(Number.isFinite(g.boundingSphere.radius))
     assert.ok(!g.index?.array.some(v=>v>=g.attributes.position.count))
     assert.ok(!g.attributes.uv?.array.some(v=>!Number.isFinite(v)))
     assert.ok(!child.instanceMatrix?.array.some(v=>!Number.isFinite(v)))
    }
   })
   dispose(obj)
 }
 for(const car of cars){
   const body=van(car,true)
   assert.ok(body.getObjectByName('Cabin'))
   if(car.body==='van')assert.ok(body.getObjectByName('Fascia01')&&body.getObjectByName('Hatch01'))
   if(car.body==='long')for(const name of ['Fascia02','Hatch02','Bumper02'])assert.ok(body.getObjectByName(name))
   assert.ok(body.userData.nose,car.name+' needs fitted optics')
   const normals=body.children.find(q=>q.material===body.userData.paint).geometry.attributes.normal
   for(let i=0;i<normals.count;i++){
     assert.ok(Math.abs(Math.hypot(normals.getX(i),normals.getY(i),normals.getZ(i))-1)<1e-4,car.name+' invalid body normal')
   }
   const points=engine.silhouette(body)
   assert.ok(points.length>8)
   for(const aspect of [.66,1,1.75,2.6,4]){
     const cam=new engine.PerspectiveCamera(50,aspect,.09,490)
     for(const yaw of [-.91,0,Math.PI/2,Math.PI]){
       engine.frameVan(cam,points,yaw,.134)
       cam.updateMatrixWorld()
       const extent=points.map(v=>v.clone().project(cam))
       const coverage=Math.max(...extent.flatMap(v=>[Math.abs(v.x),Math.abs(v.y)]))
       assert.ok(coverage>.8&&coverage<.94&&extent.every(v=>v.z>0&&v.z<1),car.name+' framing at '+aspect)
     }
   }
   check(body)
   const rival=van(car,true)
   assert.ok(rival.getObjectByName('Cabin')&&rival.userData.nose)
   assert.equal(rival.userData.wheels.mesh.count,4)
   assert.equal(rival.userData.paint.isMeshPhysicalMaterial,true)
   check(rival)
 }
 for(let i=0;i<9;i++){
   const m=sedan(i),w=m.userData.wheels,heavy=i===0||i===4
   const cloud=engine.silhouette(m)
   for(const aspect of [.75,1.7,3]){
     const camera=new engine.PerspectiveCamera(50,aspect,.09,490)
     engine.frameVan(camera,cloud,-.91,.134)
     camera.updateMatrixWorld()
     const limits=cloud.map(v=>v.clone().project(camera))
     const extent=Math.max(...limits.map(p=>Math.max(Math.abs(p.x),Math.abs(p.y))))
     assert.ok(extent>.8&&extent<.94,'Garage traffic fit '+i+' at '+aspect)
   }
   assert.equal(w.mesh.count,heavy?6:4)
   assert.equal(w.pivots.length,w.mesh.count)
   assert.equal(!!m.getObjectByName('Hatch spare'),i===2||i===6)
   pose(m,{d:30,crush:[0,.8,.1,.92],pitch:-.07,roll:.03,lift:.004,yaw:.01})
   m.updateMatrixWorld(true)
   let axles=0
   m.traverse(obj=>{
     assert.ok(!obj.isLOD,'traffic must retain full detail at every distance')
     if(obj.isInstancedMesh)axles++
     assert.ok(!['AvanzaAlloy','DeliveryWheel','DieselWheel'].includes(obj.name))
   })
   assert.equal(axles,1)
   assert.equal(w.mesh.parent,m)
   assert.ok(w.mesh.visible&&w.mesh.geometry.index.count>3*13000)
   const matrix=new Matrix4()
   for(let j=0;j<w.pivots.length;j++){
     w.mesh.getMatrixAt(j,matrix)
     matrix.premultiply(w.mesh.matrixWorld)
     assert.ok(Math.abs(matrix.elements[13]-w.radius)<1e-6,'wheel centre stays at ride height')
   }
   if(heavy){
     w.mesh.geometry.computeBoundingBox()
     const {min,max}=w.mesh.geometry.boundingBox
     const tyres=w.pivots.filter(p=>p.x>0&&p.z>0)
     assert.equal(tyres.length,2)
     assert.ok(Math.abs(tyres[1].x-tyres[0].x)>(max.x-min.x)*w.radius/.336,'dual tyres clear')
   }
   check(m)
 }
 console.log('Verified '+cars.length+' detailed angkots, '+cars.length+' rivals and 9 traffic vehicles')
 const routes=presets.map(net.route)
 const study=process.argv.find(arg=>arg.startsWith('--route='))?.slice(8)
 const course=study?routes.find(r=>r.key===study||r.name.toLowerCase().replaceAll(' ','-')===study):routes[0]
 assert.ok(course,'unknown route')
 if(study)assert.ok(process.argv.some(arg=>arg.startsWith('--street=')),'--route requires --street in metres')
 for(const r of study?[course]:routes){
    const road=track(r),count=Math.ceil(road.length/120)
    // Verify that texture right on an approach-facing board is world-space driver right.
    for(let d=0;d<road.length;d+=120){
      const q=road.at(d),board=new engine.Batch().set(q.x,q.z,-q.a-Math.PI/2)
      board.quad([-7,7,.295],[-1,7,.295],[-1,5,.295],[-7,5,.295],'#ffffff')
      const dx=board.pos[3]-board.pos[0],dz=board.pos[5]-board.pos[2]
      assert.ok(board.uv[2]>board.uv[0]&&dz*Math.cos(q.a)-dx*Math.sin(q.a)>5.99)
    }
    for(let i=-1;i<count+4;i++)check(district(road,i,r.key==='kalimalang'))
    const game=newRace(r,0),group=new Group(),update=worksite(group,game)
    for(const zone of game.zones){
      game.racers[0].d=zone.d
      update()
      for(const item of zone.items)item.hit={speed:34,side:zone.side,t:-4}
      update()
    }
    check(group)
    console.log(r.name,count+5,'road sections and',game.zones.length,'work zones')
 }
 if(process.argv[2]){
   // Assemble a short art-direction scene. Its geometry and UVs come from
   // the same mesh source and placements as the race.
   const race=newRace(course,0),road=race.track
   const library=[],instances=[]
   let geos=new WeakMap(),nextId=0
   // An optional Node canvas implementation can attach texture files to a
   // native study. The standard CI pass requires no graphics dependencies.
   const exportImages=process.argv.includes('--textures')
   const exportFinish=process.argv.includes('--road-finish')
   const images=[],imageIds=new Map()
   function imageId(texture){
     let canvas=texture?.image
     if(exportImages&&texture?.isDataTexture){
       // Contact patches use unflipped RGBA bytes. Store a conventional
       // top-down image so it shares the native atlas UV convention.
       const {width,height,data}=canvas
       canvas=document.createElement('canvas')
       canvas.width=width;canvas.height=height
       const ctx=canvas.getContext('2d'),rgba=ctx.createImageData(width,height)
       for(let row=0;row<height;row++){
         const i=row*width*4
         rgba.data.set(data.subarray(i,i+width*4),(height-1-row)*width*4)
       }
       ctx.putImageData(rgba,0,0)
     }
     if(!exportImages||!canvas?.toBuffer)return
     if(!imageIds.has(canvas)){
       imageIds.set(canvas,images.length)
       images.push(canvas)
     }
     return imageIds.get(canvas)
   }
   function capture(group,category){
     group.updateMatrixWorld(true)
     group.traverseVisible(o=>{
       const contact=exportImages&&o===group.userData.contact
       if(!o.isMesh||(o.material.transparent&&!o.material.map?.name&&!contact))return
       const texture=o.material.map
       const file=texture?.name||''
       const g=o.geometry
       let id=geos.get(g)
       if(id===undefined){
         const {position,uv,color}=g.attributes
         const pack=a=>a?Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64'):null
         id=nextId++
         const key=contact?'contact':file||({128:'river',2048:'letters',1024:'advert'}[texture?.image?.width])||''
         const decals=o.material.userData
         const markings=o.name==='AvanzaG'?decals.names:decals.letterSheet
         library.push({name:o.name||key||category,pos:pack(position.array),uv:pack(uv?.array),uv16:uv?.normalized||false,
            color:pack(color?.array),idx:pack(new Uint32Array(g.index.array)),key,
            roadFinish:exportFinish&&g.attributes.roadFinish?pack(g.attributes.roadFinish.array):undefined,
            normal:exportImages?pack(g.attributes.normal?.array):undefined,atlas:imageId(texture??markings?.value)})
         geos.set(g,id)
       }
       for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
         const m=new Matrix4()
         if(o.isInstancedMesh)o.getMatrixAt(i,m)
         m.premultiply(o.matrixWorld)
         const instance=[category,id,m.elements]
         if(exportImages&&o.instanceColor)instance.push(Array.from(o.instanceColor.array.subarray(i*3,i*3+3)))
         instances.push(instance)
       }
     })
   }
   if(process.argv.includes('--fleet')){
     const views=['long','classic','van','futura','modern','apv','kapsul'].map((name,i)=>{
       const model=van(cars.find(c=>c.body===name),true)
       model.position.x=13*i
       capture(model,name)
       return {name}
     })
     writeFileSync(process.argv[2],JSON.stringify({library,instances,views,
       jingga:true,eye:[-4.86,-4.31,1.76],aim:[-.06,0,1.04]}))
     console.log('Exported',views.length,'body families for matched renders')
     process.exit(0)
   }
   const focus=process.argv.find(arg=>arg.startsWith('--tour='))
   const street=process.argv.find(arg=>arg.startsWith('--street='))
   const shot=street?{d:Number(street.split('=')[1])}:focus?engine.take(+focus.split('=')[1],road.length):null
   if(street)assert.ok(Number.isFinite(shot.d)&&shot.d>=0&&shot.d<=road.length,'street distance outside '+course.name)
   const offset=shot?Math.floor(shot.d/120):0
   // A longer native camera tour needs scenery for the entire convoy.
   // Keep the standard five districts for other comparison exports.
   const span=street&&process.argv.find(arg=>arg.startsWith('--street-span='))
   const metres=span?Number(span.split('=')[1]):0
   if(span)assert.ok(Number.isInteger(metres)&&metres>0&&shot.d+metres<=road.length,'street span outside '+course.name)
   const endDistrict=span?Math.ceil((shot.d+metres)/120):offset+4
   // The optional native full tour consumes one file per district. Keep
   // shared mesh IDs stable but release unique geometry as we go.
   const full=process.argv.includes('--full-street')
   if(full)assert.ok(street&&shot.d===0&&!span,'--full-street requires --street=0')
   const end=full?Math.ceil(road.length/120)+2:endDistrict
   const common=new Set()
   for(let i=offset-1;i<end;i++){
     const first=nextId
     const group=district(road,i,course.key==='kalimalang')
     if(street)group.userData.commute?.(shot.d/24)
     capture(group,course.name+' '+(i+1))
     if(full){
       for(const [,id] of instances)if(id<first)common.add(id)
       writeFileSync(process.argv[2]+'.'+i+'.district',JSON.stringify({library,instances,first}))
       library.length=instances.length=0
     }
   }
   if(full){geos=new WeakMap();nextId=0}
   function place(model,d,x,group){
     const loc=road.at(shot?shot.d+d-22:d,x)
     model.position.set(loc.x,.008,loc.z)
     model.rotation.y=-loc.a-Math.PI/2
     capture(model,group)
   }
   const jingga=process.argv.includes('--k02')
   const grid=[[jingga?4:0,22,1.2],[1,33,-3.83],[jingga?0:3,44,2.9],[10,54,-.7],[7,75,3.7]]
   for(const [i,d,x] of grid){
     if(street&&d===22)continue
     const m=van(cars[i],true)
     pose(m,{...race.racers[0],d})
     place(m,d,x,cars[i].name)
   }
   for(const [i,d,x] of [[3,37,.48],[0,62,-3.89],[1,98,3.7],[5,115,-3.8]])place(sedan(i),d,x,'Traffic')
   if(!street){
     const works=new Group()
     const zone=race.zones[0]
     // Bring the first roadworks forward into the 240 m artist's sample.
     for(const part of zone.items)part.d+=91-zone.d
     zone.d=91
     worksite(works,race)()
     capture(works,'Roadworks')
   }
   const point=(d,x,h)=>{const o=road.at(d,x);return [o.z,o.x,h]}
   let tour
   if(street){
     tour={eye:point(shot.d,0,1.6),aim:point(shot.d+22,0,1.42),fov:55,street:shot.d}
     if(span)tour.span=metres
     if(full){tour.end=end;tour.common=Array.from(common)}
   }else if(shot){
     const {from,target,height,aimHeight,fov}=engine.flightPath(road,shot,16/9)
     tour={eye:[from.z,from.x,height],aim:[target.z,target.x,aimHeight],fov,id:shot.i}
   }
   images.forEach((image,i)=>writeFileSync(process.argv[2]+'.'+i+'.png',image.toBuffer('image/png')))
   writeFileSync(process.argv[2],JSON.stringify({library,instances,jingga,tour,eye:point(16.75,-1.18,1.59),aim:point(24,1.38,1.24)}))
   console.log('Exported',library.length,'mesh groups in',instances.length,'placements')
 }
}catch(e){
 console.error(e.message,e.stack.split('\n').slice(1,5).map(line=>line.slice(0,60)+' … '+line.slice(-22)))
 process.exitCode=1
}
