import * as T from 'three'

// Distances along the road, in metres. Smaller render targets resolve less
// tread and glass detail. Keep a short overlap so tight packs don't oscillate
// between index buffers as the drivers trade places.
const ranges={
 low:      {wheel:0, trim:14, skin:17},
 balanced: {wheel:0, trim:21, skin:27},
 high:     {wheel:14,trim:31, skin:45},
 ultra:    {wheel:30,trim:50, skin:72}
}
const cars=new WeakMap(),skins=new WeakMap()

// Reduce the tessellation of broad panels without duplicating positions,
// normals, plate coordinates or the paint atlas. Each model family gets
// one smaller index buffer, built on load and shared across races.
function distantSkin(source){
 if(skins.has(source))return skins.get(source)
 const {position:p,normal,color,uv}=source.attributes,faces=source.index.array
 const swatch=new T.Color()
 const border=new Uint32Array(p.count)
 // Interior edges appear twice around a vertex, cancelling their other
 // endpoint. Keep open edges (including UV and paint seams) in place.
 for(let i=0;i<faces.length;i+=3){
   const a=faces[i],b=faces[i+1],c=faces[i+2]
   border[a]^=b^c;border[b]^=a^c;border[c]^=a^b
 }
 const cells=new Map(),remap=new Uint32Array(p.count)
 for(let i=0;i<p.count;i++){
   remap[i]=i
   if(border[i])continue
   // Preserve opposing surfaces on the two sides of a folded lip.
   const x=normal.getX(i),y=normal.getY(i),z=normal.getZ(i)
   const axis=Math.max(Math.abs(x),Math.abs(y),Math.abs(z))
   const face=axis===Math.abs(x)?(x>0?0:1):axis===Math.abs(y)?(y>0?2:3):(z>0?4:5)
   const u=Math.round(p.getX(i)*15),v=Math.round(p.getY(i)*15),w=Math.round(p.getZ(i)*15)
   let key=((u*256+v)*256+w)*6+face
   // The civilian shader identifies glass, lenses and badges by exact
   // Blender swatches. Do not collapse a window onto a coincident panel.
   if(!uv)key=key*16777216+swatch.fromBufferAttribute(color,i).getHex()
   // Shared positions at a paint or glazing island must keep their own
   // coordinates. A second bucket preserves the seam at low detail.
   let hit=cells.get(key)
   while(uv && hit!==undefined && (Math.abs(uv.getX(hit)-uv.getX(i))>.035 ||
          Math.abs(uv.getY(hit)-uv.getY(i))>.035)){
     key+=1e9
     hit=cells.get(key)
   }
   if(hit===undefined)cells.set(key,i)
   else remap[i]=hit
 }
 const indices=new faces.constructor(faces.length)
 let n=0
 for(let i=0;i<faces.length;i+=3){
   const a=remap[faces[i]],b=remap[faces[i+1]],c=remap[faces[i+2]]
   if(a===b||b===c||a===c)continue
   indices[n++]=a;indices[n++]=b;indices[n++]=c
 }
 const skin=new T.BufferGeometry()
 for(const [name,attr] of Object.entries(source.attributes))skin.setAttribute(name,attr)
 skin.setIndex(new T.BufferAttribute(indices.slice(0,n),1))
 // Both index buffers use the same positions. Compute the shared bounds
 // during loading so the first overtake doesn't scan the body vertices.
 if(!source.boundingSphere)source.computeBoundingSphere()
 skin.boundingSphere=source.boundingSphere.clone()
 skin.userData.shared=true
 skins.set(source,skin)
 return skin
}

// Register race opponents only. The garage and local player use their
// original meshes and materials unconditionally.
export function prepareDetail(model,stock){
 const {wheels,paint,nose}=model.userData
 const shell=model.children.find(o=>o.material===paint)
 const cabin=model.getObjectByName('Cabin'),mirror=model.getObjectByName('WingMirror')
 const cast=[],lamps=[]
 model.traverse(o=>{
   if(o.isSprite)lamps.push(o)
   if(o.castShadow&&o!==shell&&o.material?.userData!==paint.userData)cast.push(o)
 })
 cars.set(model,{
   wheels,full:wheels.mesh.geometry,basis:wheels.basis,stock:stock||wheels.stock,
   spare:model.getObjectByName('Hatch spare'),shell,near:shell.geometry,far:distantSkin(shell.geometry),
   // Preserve the rear registration and the Espass light assembly. Their
   // silhouettes are absent from the underlying body textures.
   trim:[cabin,mirror,['Fascia01','Fascia-apv'].includes(nose?.name)?null:nose].filter(Boolean),cast,lamps
 })
}

export function vehicleDetail(model,distance,quality){
 const car=cars.get(model)
 if(!car)return
 const level=ranges[quality.tier]||ranges.high
 const d=Math.abs(distance)*(quality.climate?.storm?1.22:1)*(quality.mobile?1.18:1)*(1+.25*(quality.pressure||0))
 const stock=d>level.wheel-(car.compact?2:0)&&d>0
 const stripped=d>level.trim-(car.stripped?2:0)
 const far=d>level.skin-(car.distant?3:0)
 const cast=d===0||level===ranges.ultra&&!stock
 if(car.compact!==stock){
   const {wheels,spare}=car
   wheels.mesh.geometry=stock?car.stock:car.full
   wheels.basis=stock&&wheels.stockBasis?wheels.stockBasis:car.basis
   if(spare)spare.geometry=wheels.mesh.geometry
   car.compact=stock
 }
 if(car.stripped!==stripped){
   for(const part of car.trim)part.visible=!stripped
   // Pose and night lighting own the damaged lamp visibility flags.
   // Suppress only their individual showroom halos, not the shared signals.
   for(const light of car.lamps){
     if(stripped)light.layers.disable(0)
     else light.layers.enable(0)
   }
   car.stripped=stripped
 }
 if(car.distant!==far){
   car.shell.geometry=far?car.far:car.near
   car.distant=far
 }
 if(car.casting!==cast){
   // The body and truck cargo box still cast the vehicle silhouette.
   // Contact shadows remain under every visible vehicle in all tiers.
   for(const part of car.cast)part.castShadow=cast
   car.casting=cast
 }
}
