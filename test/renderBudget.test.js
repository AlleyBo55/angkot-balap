import assert from 'node:assert/strict'
import test from 'node:test'
import {createRequire} from 'node:module'
import {build} from 'esbuild'
import {course} from '../server/verify.js'
import specs from '../src/bodies.json' with {type:'json'}

// Use the real bundled JSON geometry and a stub canvas for texture creation.
// No network requests or GPU are required to check the submitted geometry.
const {outputFiles}=await build({stdin:{
 contents:['city','sim','graphics','crash'].map(k=>"export * from './src/"+k+".js'").join('\n')+"\nexport * from 'three'",
 resolveDir:process.cwd()},bundle:true,platform:'node',format:'cjs',write:false})
const bundled={exports:{}}
Function('module','exports','require',outputFiles[0].text)(bundled,bundled.exports,createRequire(import.meta.url))
const T=bundled.exports
const ctx=new Proxy({
 createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},
 getImageData(x,y,w,h){return this.createImageData(w,h)},
 measureText(){return {width:411}},createLinearGradient(){return ctx},createRadialGradient(){return ctx}
},{get:(t,p)=>t[p]||(()=>{})})
globalThis.document={createElement(){return {getContext:()=>ctx}}}
T.TextureLoader.prototype.load=()=>new T.Texture()
const road=T.track(course('kalimalang'))
function count(group){
 let calls=0,triangles=0
 group.traverseVisible(m=>{
   if(!m.isMesh&&!m.isSprite)return
   calls++
   triangles+=m.geometry.index.count/3*(m.count??1)
 })
 return {calls,triangles}
}

test('streaming reuses only scratch buffers and preserves mapped race features in every tier',()=>{
 const first=T.district(road,0,true)
 const counts=count(first)
 // Removing invented skyline rows can put every individual batch below
 // 10k vertices. Check every static batch rather than a density threshold.
 const panels=first.children.filter(o=>o.isMesh&&!o.isInstancedMesh)
 assert.ok(panels.length>0)
 const original=panels.map(o=>o.geometry.attributes.position.array.slice())
 for(const tier of ['high','balanced','low']){
   const section=T.district(road,0,true,{tier})
   const load=count(section)
   if(tier==='high')assert.deepEqual(load,counts)
   else assert.ok(load.calls<counts.calls&&load.triangles<counts.triangles)
   for(const name of ['Guard','Pier','Tollway','Kalimalang','BecakayuSign','PagarAir']){
     assert.ok(section.getObjectByName(name),name)
   }
   for(const t of [.24,10,36]){
     section.userData.commute(t)
     const cars=section.getObjectByName('Perjalanan')
     assert.ok(cars.count>0&&cars.instanceMatrix.array.every(Number.isFinite))
   }
   const finish=T.district(road,Math.floor(road.length/120),true,{tier})
   assert.ok(finish.getObjectByName('FinishTruss'))
   T.dispose(section);T.dispose(finish)
 }
 panels.forEach((o,i)=>assert.deepEqual(o.geometry.attributes.position.array,original[i]))
 T.dispose(first)
})

test('street culling uses the nearest edge in fog and restores on a paused camera seek',()=>{
 const camera=new T.PerspectiveCamera(),scene=new T.Scene()
 camera.layers.enable(1)
 scene.fog=new T.FogExp2(0x162b3b,.012)
 const section=T.district(road,0,true,{tier:'low',raceCamera:camera,climate:{night:true,wet:1}})
 scene.add(section)
 const pier=section.getObjectByName('Pier'),small=section.getObjectByName('Scooter')
 const lamp=section.getObjectByName('Lamp'),guard=section.getObjectByName('Guard')
 assert.ok(camera.layers.test(small.layers)&&!small.layers.isEnabled(0))
 for(const mesh of [lamp,guard,pier])assert.ok(mesh.layers.isEnabled(0))
 pier.computeBoundingSphere()
 const {center,radius}=pier.boundingSphere
 const seek=z=>{
   camera.position.copy(center)
   camera.position.z+=z+radius
   camera.lookAt(center)
   section.userData.commute(0)
 }
 seek(220)
 assert.equal(pier.visible,false)
 assert.equal(lamp.visible,true)
 seek(180)
 assert.equal(pier.visible,true)
 scene.fog=null
 seek(220)
 assert.equal(pier.visible,true)
 T.dispose(section)
})

test('only signed, photo-matched premises light the road and reuse the road sign sheet',()=>{
 const crossing=T.track(course('cikunir-crossing'))
 let sheet
 for(const tier of ['low','balanced','high','ultra']){
   const clock={value:3.5},climate={night:true,wet:.92,rainClock:clock}
   // OSM 9742871832 on the left at 3325 m, photographed at 3300 m.
   const district=T.district(crossing,27,false,{tier,mobile:tier==='balanced',climate})
   const signs=district.getObjectByName('Road signs')
   const spill=district.getObjectByName('Market light')
   const cones=district.getObjectByName('Lamp haze')
   for(const m of [signs,spill,cones]){
     assert.equal(district.children.filter(o=>o.name===m.name).length,1)
     assert.ok(m.geometry.attributes.position.count<1024)
     for(const a of Object.values(m.geometry.attributes))assert.ok(a.array.every(Number.isFinite))
   }
   sheet??=signs.material.map
   assert.equal(signs.material.map,sheet)
   assert.ok(signs.geometry.attributes.color.array.some(c=>c>2))
   assert.ok(!spill.material.depthWrite&&spill.material.forceSinglePass)
   assert.equal(spill.material.uniforms.rainTime,clock)
   assert.equal(cones.geometry.instanceCount,district.getObjectByName('Lamp').count)
   assert.equal(cones.material.uniforms.rainTime,clock)
   assert.deepEqual(district.userData.shopBeams.map(b=>b.photo),[951764858])
   const [beam]=district.userData.shopBeams,p=crossing.at(3325,-10.02)
   assert.ok(beam.color.isColor&&Math.hypot(p.x-beam.x,p.z-beam.z)<.001)
   assert.equal(district.getObjectByName('Market signs'),undefined)
   T.dispose(district)
 }
 const day=T.district(crossing,27,false,{tier:'low',climate:{night:false}})
 assert.equal(day.getObjectByName('Market light'),undefined)
 assert.equal(day.getObjectByName('Lamp haze'),undefined)
 assert.equal(day.getObjectByName('Road signs').material.map,sheet)
 T.dispose(day)
})

test('shared nodes use the observed approach only and no extra props appear at unrelated shops',()=>{
 const settings={tier:'low',climate:{night:true,wet:.94}}
 const routes={}
 for(const [key,d,photos] of [
   ['kalimalang',582,[785146162]],['kalimalang',690,[]],['kalimalang',4822,[950264770]],
   ['cikunir-crossing',2231,[806643534]],['cikunir-crossing',2803,[]],
   ['cikunir-crossing',2977,[951764142]],['cikunir-crossing',3028,[951764274]],
   ['cikunir-crossing',3651,[951765402]],['cikunir-crossing',3742,[827237338]],
   ['pondok-gede',4562,[951762838]],['pondok-gede',5128,[951763814]],
   ['pondok-gede',5289,[951764142,951764274]],['pondok-gede',5637,[951764858]],
   ['pondok-gede',5963,[951765402]],
   ['jatiwaringin',424,[]],['jatiwaringin',1694,[813201590]]
 ]){
   const route=routes[key]??=T.track(course(key))
   const district=T.district(route,Math.floor(d/120),key==='kalimalang',settings)
   assert.deepEqual(district.userData.shopBeams.map(b=>b.photo),photos,key+' '+d)
   assert.equal(!!district.getObjectByName('Market light'),!!photos.length)
   assert.equal(district.getObjectByName('Market signs'),undefined)
   T.dispose(district)
 }
})

test('the low tier shares metric colour and relief sheets across castings, rail paint and oxidised metal',()=>{
 const scene=T.district(road,0,true,{tier:'low'})
 const maps=new Set(),channels=new Set()
 for(const [name,size] of [['Pier',1.55],['Guard',2],['PagarAir',1]]){
   const mesh=scene.getObjectByName(name)
   assert.ok(mesh?.isInstancedMesh,name)
   const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <normal_fragment_maps>'}
   mesh.material.onBeforeCompile(shader)
   const {wallColour,wallRelief,wallCell}=shader.uniforms
   maps.add(wallColour.value)
   channels.add(wallRelief.value)
   assert.equal(wallColour.value.colorSpace,T.SRGBColorSpace)
   assert.equal(wallRelief.value.colorSpace,T.NoColorSpace)
   assert.equal(wallCell.value.z,1/size)
   assert.match(shader.fragmentShader,/textureGrad\(wallRelief/)
 }
 assert.equal(maps.size,1)
 assert.equal(channels.size,1)
 T.dispose(scene)
})

test('the first toll gate reuses the street shader on mobile and Performance',()=>{
 for(const quality of [{tier:'low'},{tier:'balanced',mobile:true},{tier:'high'}]){
   const section=T.district(road,5,true,quality)
   const gate=section.getObjectByName('GerbangTol')
   assert.ok(gate?.material.vertexColors)
   assert.equal(gate.material.customProgramCacheKey(),'bekasi-masonry')
   if(quality.tier==='high')assert.ok(gate.material.isMeshPhongMaterial)
   else assert.ok(section.children.some(o=>o!==gate&&o.material===gate.material))
   T.dispose(section)
 }
})

test('each windscreen rolls smoothly into its roof and both wheel meshes match the chassis',()=>{
 for(const [body,[name,,,,wheelbase,radius]] of Object.entries(specs)){
   const car=T.cars.find(c=>c.body===body)
   const model=T.van(car,true)
   const wheel=model.userData.wheels
   assert.equal(wheel.radius,radius)
   const hubs=wheel.pivots.slice(0,2).map(p=>p.z*model.scale.z)
   assert.ok(Math.abs(hubs[1]-hubs[0]-wheelbase)<.001,name)
   const simplified=T.van(car,false)
   const {position,uv}=simplified.children.find(m=>m.material===simplified.userData.paint).geometry.attributes
   const profile=[],tyres=[[],[]]
   for(let i=0;i<position.count;i++){
     const z=position.getZ(i)*model.scale.z,y=position.getY(i)
     if(uv.getX(i)>1.5)tyres[Number(z>0)].push(y*model.scale.y)
     // Sample only the front atlas at the centreline, above the cowl.
     else if(uv.getX(i)>0&&z<0&&position.getX(i)===0&&y>1.28)profile.push([y*model.scale.y,z])
   }
   for(const ys of tyres){
     assert.ok(Math.abs(Math.min(...ys))<.001&&Math.abs(Math.max(...ys)-2*radius)<.001,name)
   }
   profile.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
   assert.ok(profile.length>10,name)
   let last=0
   for(let i=1;i<profile.length;i++){
     const [y,z]=profile[i],[py,pz]=profile[i-1]
     const rake=Math.atan2(z-pz,y-py)*180/Math.PI
     // Allow millimetre rounding. A backwards jump in rake is the
     // visible ledge that used to occur at the top of the windscreen.
     assert.ok(rake>=last-5,name+' windscreen at '+y.toFixed(3)+' m')
     last=rake
   }
   T.dispose(model)
   T.dispose(simplified)
 }
})

test('each route and civilian keeps its finish across tiers with shared film and enamel maps',()=>{
 const entries=[...T.cars.map(car=>tier=>T.van(car,true,{player:false,tier})),
   ...T.newRace(course('kalimalang'),0).traffic.map((_,i)=>tier=>T.sedan(i,{tier}))]
 const profiles=new Set(),programs=new Set(),maps=new Set(),tiles=new Set()
 for(const make of entries){
   const near=make('high'),low=make('low')
   const paint=near.userData.paint
   const profile=paint.userData.paintProfile.value
   profiles.add(profile.toArray().join(','))
   assert.deepEqual(profile,low.userData.paint.userData.paintProfile.value)
   assert.ok(profile.z>=.56&&profile.z<1.56)
   assert.ok([profile.x,profile.y,profile.w].every(v=>v>=0&&v<1))
   for(const mesh of near.children){
     if(!['ParcelBox','MarketBed'].includes(mesh.name))continue
     assert.equal(mesh.material.userData.paintProfile.value,profile)
   }
   for(const model of [low,near]){
     const shader={uniforms:{},vertexShader:T.ShaderLib.physical.vertexShader,fragmentShader:T.ShaderLib.physical.fragmentShader}
     const mat=model.userData.paint
     mat.onBeforeCompile(shader)
     assert.equal(shader.uniforms.paintProfile.value,mat.userData.paintProfile.value)
     maps.add(shader.uniforms.roadFilm.value)
     tiles.add(shader.uniforms.finishMap.value)
     if(mat.map)assert.deepEqual(shader.uniforms.finishScale.value,model.scale)
     assert.match(shader.fragmentShader,/finishSlope\(relief\.xy\)/)
     assert.match(shader.fragmentShader,/textureGrad\(finishMap,/)
   }
   programs.add(paint.customProgramCacheKey())
   T.dispose(near);T.dispose(low)
 }
 assert.equal(profiles.size,entries.length)
 assert.equal(maps.size,1)
 assert.equal(tiles.size,1)
 assert.equal(programs.size,3) // Coach, commercial and passenger body shaders
})

test('compact wheels preserve axle motion and keep complete player geometry',()=>{
 const q=T.newRace(course('kalimalang'),0)
 const hero=T.van(T.cars[0],true)
 for(const tier of ['low','balanced']){
   const player=T.van(T.cars[0],true,{tier,player:true})
   assert.deepEqual(count(player),count(hero))
   T.dispose(player)
   const rival=T.van(T.cars[0],true,{tier,player:false})
   assert.ok(count(rival).triangles<count(hero).triangles)
   const bodies=[rival,...q.traffic.map((_,i)=>T.sedan(i,{tier}))]
   for(const [i,car] of bodies.entries()){
     T.pose(car,i?q.traffic[i-1]:q.racers[0])
     car.updateMatrixWorld(true)
     const wheel=car.userData.wheels
     assert.ok(wheel.mesh.geometry.index.count/3<1000)
     const matrix=new T.Matrix4()
     for(let j=0;j<wheel.mesh.count;j++){
       wheel.mesh.getMatrixAt(j,matrix)
       matrix.premultiply(wheel.mesh.matrixWorld)
       assert.ok(Math.abs(matrix.elements[13]-wheel.radius)<1e-6)
     }
     T.dispose(car)
   }
 }
 T.dispose(hero)
})

test('opponent detail follows distance without changing the player, garage or wheel contact',()=>{
 const q=T.newRace(course('kalimalang'),0)
 const car=T.cars[0],player=T.van(car,true,{tier:'low',player:true})
 for(const m of [player,T.van(car,true),T.sedan(0)]){
   const original=count(m)
   T.vehicleDetail(m,120,{tier:'low'})
   assert.deepEqual(count(m),original)
   T.dispose(m)
 }
 for(const tier of ['low','balanced','high','ultra']){
   const quality={tier,player:false}
   const models=[T.van(car,true,quality),...q.traffic.map((_,i)=>T.sedan(i,quality))]
   for(const [i,m] of models.entries()){
     const body=m.children.find(o=>o.material===m.userData.paint)
     const wheel=m.userData.wheels,spare=m.getObjectByName('Hatch spare')
     const material=body.material,near=body.geometry,full=wheel.mesh.geometry
     const cost=count(m).triangles
     T.vehicleDetail(m,-132,quality)
     T.pose(m,i?q.traffic[i-1]:q.racers[0])
     assert.ok(count(m).triangles<cost)
     assert.notEqual(body.geometry,near)
     assert.equal(body.geometry.attributes.position,near.attributes.position)
     assert.ok(near.boundingSphere?.radius>0)
     assert.deepEqual(body.geometry.boundingSphere,near.boundingSphere)
     assert.equal(body.material,material)
     assert.equal(body.castShadow,true)
     assert.equal(wheel.mesh.castShadow,false)
     assert.ok(wheel.mesh.geometry.index.count<3000)
     if(spare)assert.equal(spare.geometry,wheel.mesh.geometry)
     // Axle travel, the compact tyre jig and the non-uniform chassis
     // scale must still place the tread at road height after a swap.
     const wheelMatrix=new T.Matrix4(),pt=new T.Vector3()
     m.updateMatrixWorld(true)
     wheel.mesh.getMatrixAt(0,wheelMatrix)
     wheelMatrix.premultiply(wheel.mesh.matrixWorld)
     const pos=wheel.mesh.geometry.attributes.position
     let bottom=Infinity
     for(let j=0;j<pos.count;j++)bottom=Math.min(bottom,pt.fromBufferAttribute(pos,j).applyMatrix4(wheelMatrix).y)
     assert.ok(Math.abs(bottom)<.006,tier+' '+i+' tyre height '+bottom)
     T.vehicleDetail(m,0,quality)
     assert.equal(body.geometry,near)
     assert.equal(wheel.mesh.geometry,full)
     if(spare)assert.equal(spare.geometry,full)
     assert.equal(wheel.mesh.castShadow,true)
     assert.equal(count(m).triangles,cost)
     T.dispose(m)
   }
 }
})

test('a shared distant shell survives disposal, and detail has a stable crossover',()=>{
 const settings={tier:'high',player:false}
 const a=T.van(T.cars[1],true,settings),b=T.van(T.cars[1],true,settings)
 const skin=m=>m.children.find(o=>o.material===m.userData.paint).geometry
 const original=skin(a)
 T.vehicleDetail(a,46,settings)
 const distant=skin(a)
 assert.notEqual(original,distant)
 T.vehicleDetail(a,44,settings)
 assert.equal(skin(a),distant)
 T.vehicleDetail(b,40,settings)
 assert.equal(skin(b),original)
 T.vehicleDetail(b,40,{...settings,pressure:1})
 assert.equal(skin(b),distant)
 let released=false
 const flag=()=>{released=true}
 distant.addEventListener('dispose',flag)
 T.dispose(a)
 distant.removeEventListener('dispose',flag)
 assert.equal(released,false)
 T.vehicleDetail(b,5,settings)
 assert.equal(skin(b),original)
 assert.ok(b.getObjectByName('Cabin').visible)
 T.dispose(b)
})

test('opposite traffic shares mapped panels and folded branches keep alpha cutouts',()=>{
 const next=T.district(road,0,true,{tier:'high'})
 const compact=T.district(road,0,true,{tier:'low'})
 const car=next.getObjectByName('Perjalanan'),other=compact.getObjectByName('Perjalanan')
 assert.equal(car.geometry,other.geometry)
 assert.equal(car.material.map,other.material.map)
 assert.equal(car.material.map.colorSpace,T.SRGBColorSpace)
 const {position,uv}=car.geometry.attributes
 assert.equal(uv.count,position.count)
 assert.ok(uv.array.every(n=>n>=0&&n<=1))
 const colors=new Set(),sample=()=>{
   const field=[]
   for(let i=0;i<car.count;i++){
     const color=new T.Color()
     car.getColorAt(i,color)
     field.push(color.getHex())
     colors.add(color.getHex())
   }
   return field
 }
 const first=sample()
 for(let t=1;t<=30;t++){next.userData.commute(t);sample()}
 next.userData.commute(0)
 assert.deepEqual(sample(),first)
 assert.ok(colors.size>8)
 const crown=next.getObjectByName('Rimbun')
 assert.ok(crown.material.alphaTest>.3&&crown.material.alphaTest<.65)
 assert.ok(crown.geometry.attributes.uv.normalized)
 assert.equal(crown.material.map.colorSpace,T.SRGBColorSpace)
 T.dispose(next)
 T.dispose(compact)
})

test('Pekayon Rush streams both MBZ decks and keeps traffic outside the racing lanes',()=>{
 const road=T.track(course('10073,8202-12224,11301'))
 const station=new T.Matrix4()
 const decks=[]
 for(let key=0;key<19;key++){
   const section=T.district(road,key,false,{tier:'low'})
   const spans=section.getObjectByName('Tollway')
   assert.ok(spans?.count>0)
   for(let i=0;i<spans.count;i++){
     spans.getMatrixAt(i,station)
     decks.push([station.elements[12],station.elements[14]])
   }
   assert.ok(section.getObjectByName('Guard')?.count>=60)
   for(const name of ['EsTeh','Penjemput','Gerobak','Ojek'])assert.ok(!section.getObjectByName(name),name)
   if(key<10){
     const stream=section.getObjectByName('Perjalanan')
     for(const t of [0,4.5,15.7]){
       section.userData.commute(t)
       assert.ok(stream.count>0)
       for(let i=0;i<stream.count;i++){
         stream.getMatrixAt(i,station)
         const p=station.elements
         let separation=Infinity
         for(let d=key*120-28;d<key*120+148;d+=4){
           const point=road.at(d)
           separation=Math.min(separation,Math.hypot(p[12]-point.x,p[14]-point.z))
         }
         assert.ok(separation>14,'parallel traffic too close to course at tile '+key)
       }
     }
   }
   T.dispose(section)
 }
 // Each ten-metre station belongs to one district even at the ramp split.
 assert.equal(decks.length,540)
 for(let i=0;i<decks.length;i+=2){
   assert.equal(decks[i][0],i*5-120)
   assert.equal(decks[i+1][0],decks[i][0])
   assert.ok(decks[i][1]>decks[i+1][1])
 }
})

test('both carriageways follow the same grade at district seams, with full coverage above the railway',()=>{
 const kota=T.track(course('bekasi-kota'))
 const matrix=new T.Matrix4(),origin=new T.Vector3()
 const stations=[],near=(x,y)=>assert.ok(Math.abs(x-y)<.0005,x+' ≠ '+y)
 let fins=0,coaches=0
 for(let key=18;key<=25;key++){
   const section=T.district(kota,key,false,{tier:'high'})
   const deck=section.getObjectByName('SummareconDeck')
   const pavement=section.children.find(c=>c.geometry?.attributes.roadFinish)
   const {position,roadFinish,uv}=pavement.geometry.attributes
   const skyway=deck.geometry.attributes.position
   assert.ok(skyway.array.every(Number.isFinite))
   // Inspect exact vertices. A fallen district, edge strip or single
   // flat paint face can be invisible when testing only the spline.
   for(let i=0;i<position.count;i++){
     if(!roadFinish.getX(i))continue
     const d=uv.getY(i)*5.6
     if(d<2252)continue
     assert.ok(Math.abs(position.getY(i)-kota.at(d).y)<(roadFinish.getZ(i)?.025:.15),d)
   }
   for(const d of [Math.max(2252,key*120),key*120+120]){
     const p=kota.at(d,8.28)
     let found=false
     for(let i=0;i<skyway.count;i++){
       if(Math.hypot(skyway.getX(i)-p.x,skyway.getZ(i)-p.z)<.001&&Math.abs(skyway.getY(i)-p.y)<.001){found=true;break}
     }
     assert.ok(found,'opposite lane at '+d)
   }
   for(const name of ['SummareconPortal','SummareconRib']){
     const ribs=section.getObjectByName(name)
     if(!ribs)continue
     for(let i=0;i<ribs.count;i++){
       ribs.getMatrixAt(i,matrix)
       origin.setFromMatrixPosition(matrix)
       stations.push(origin.clone())
     }
   }
   fins+=section.getObjectByName('SummareconFin')?.count||0
   const train=section.getObjectByName('KRL coaches')
   if(train){
     coaches+=train.count
     section.userData.commute(112)
     const p=train.parent.position.clone()
     section.userData.commute(112.25)
     near(train.parent.position.distanceTo(p),3.25)
     const mpvs=section.getObjectByName('Perjalanan')
     assert.ok(mpvs.count>0)
     for(let i=0;i<mpvs.count;i++){
       mpvs.getMatrixAt(i,matrix)
       assert.ok(matrix.elements[13]>10,'oncoming traffic crossed at ground level')
     }
   }
   const truss=section.getObjectByName('FinishTruss')
   if(truss){
     truss.getMatrixAt(0,matrix)
     near(matrix.elements[13],kota.at(kota.length).y)
   }
   T.dispose(section)
 }
 assert.equal(fins,60)
 assert.equal(coaches,6)
 assert.equal(stations.length,37)
 for(let d=2560;d<=2740;d+=5){
   const {x,y,z}=kota.at(d,4.25)
   assert.ok(stations.some(p=>p.distanceTo(origin.set(x,y,z))<.001),'missing rib at '+d)
 }
})

test('all angkot wheel centres stay one radius above the local road plane on the ramps and crest',()=>{
 const r=T.newRace(course('bekasi-kota'),4),q=r.racers[0]
 const hub=new T.Matrix4()
 for(const spec of T.cars){
   const car=T.van(spec,true)
   const wheels=car.userData.wheels
   for(const d of [2251.9,2252.125,2399.87,2400.55,2549,2630.2,2645,2867.25,3029]){
     const p=r.track.at(d,2.8)
     Object.assign(q,{d,roll:.023,pitch:-.017,steer:.12,lean:.12})
     car.position.set(p.x,.014,p.z)
     car.rotation.set(0,-p.a-Math.PI/2-q.lean,0,'YXZ')
     T.pose(car,q,p.a)
     T.seatOnRoad(car,p)
     car.updateMatrixWorld(true)
     for(let i=0;i<wheels.mesh.count;i++){
       wheels.mesh.getMatrixAt(i,hub)
       hub.premultiply(wheels.mesh.matrixWorld)
       const e=hub.elements
       const run=(e[12]-p.x)*Math.cos(p.a)+(e[14]-p.z)*Math.sin(p.a)
       const normalHeight=(e[13]-p.y-run*p.grade)/Math.hypot(1,p.grade)
       assert.ok(Math.abs(normalHeight-wheels.radius)<.0002,spec.id+' at '+d+' wheel '+i+' gap '+(normalHeight-wheels.radius))
     }
   }
   T.dispose(car)
 }
})
