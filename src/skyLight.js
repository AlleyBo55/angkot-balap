import * as T from 'three'
import {raceTexture} from './raceAssets.js'

const skies=new Map()
let street
export function raceSky(scene,storm){
 // Fetch just the selected hemisphere. Its RGB bytes encode log radiance,
 // so a browser sRGB transform would destroy both exposure and colour.
 const url=storm?'/art/badai-hdr.webp':'/art/awan-hdr.webp'
 if(!skies.has(url)){
   const texture=raceTexture(url)
   texture.colorSpace=T.NoColorSpace
   texture.wrapS=T.RepeatWrapping
   skies.set(url,texture)
 }
 if(!street){
   street=raceTexture('/art/reflection.jpg')
   street.mapping=T.EquirectangularReflectionMapping
   street.colorSpace=T.SRGBColorSpace
   street.wrapS=T.RepeatWrapping
 }
 scene.environment=street
 const map=skies.get(url)
 const sky=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial({side:T.BackSide,map,fog:false,depthWrite:false}))
 sky.visible=!!map.image
 sky.renderOrder=99
 scene.add(sky)
 return sky
}

// Keep the ray derivatives from the unwrapped panorama across the atan seam.
export const radiance='exp2(textureGrad(map,uv,dx,dy).rgb*12.-6.)'

export function prepareSkyLighting(renderer,scene,horizon,quality){
 horizon.visible=!!horizon.material.map?.image
 if(!renderer.isWebGLRenderer||!horizon.visible||!renderer.extensions.has('EXT_color_buffer_float'))return
 // Filter once before the race, in world space. Capture the weather shader
 // above the skyline and the same street panorama below it. Only this
 // temporary material samples the second map. No added race draw or sampler.
 const outside=new T.Scene(),cloud=horizon.clone()
 const source=horizon.material,air=quality.climate
 cloud.material=source.clone()
 if(street?.image){
   cloud.material.customProgramCacheKey=()=>source.customProgramCacheKey()+'-street'
   cloud.material.onBeforeCompile=(shader,renderer)=>{
     source.onBeforeCompile(shader,renderer)
     shader.uniforms.street={value:street}
     shader.uniforms.bounce={value:new T.Color().setRGB(...(air.night?[.075,.105,.15]:air.storm?[.58,.5,.46]:[.88,.91,.96]))}
     shader.fragmentShader='uniform sampler2D street; uniform vec3 bounce;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
       vec2 groundUV=vec2(atan(ray.z,ray.x)*.15915494+.5,asin(clamp(ray.y,-1.,1.))*.31830989+.5);
       vec3 ground=textureLod(street,groundUV,1.).rgb*bounce;
       outgoingLight=mix(ground,outgoingLight,smoothstep(-.065,.115,ray.y));
       #include <opaque_fragment>
     `)
   }
 }else{
   cloud.material.onBeforeCompile=source.onBeforeCompile
   cloud.material.customProgramCacheKey=source.customProgramCacheKey
 }
 outside.add(cloud)
 const filter=new T.PMREMGenerator(renderer)
 try{
   const result=filter.fromScene(outside,.014,.1,100,{size:quality.tier==='low'||quality.mobile?64:128})
   scene.environment=result.texture
   scene.environmentIntensity*=air.night?2.2:air.storm?1.38:1
   return result
 }finally{
   cloud.material.dispose()
   filter.dispose()
 }
}

// Three's 9-tap PCFSoft has a fixed kernel. Use the radius-aware filter on
// larger desktop targets, with the penumbra specified in road metres.
export function roadShadows(renderer,sun,quality,direction){
 const shadow=sun.shadow
 const size=Math.min(renderer.capabilities.maxTextureSize,quality.shadowSize||1)
 const wide=!quality.mobile&&(quality.tier==='high'||quality.tier==='ultra')
 renderer.shadowMap.enabled=sun.castShadow
 renderer.shadowMap.type=wide?T.PCFShadowMap:T.PCFSoftShadowMap
 shadow.mapSize.set(size,size)
 shadow.normalBias=.012
 shadow.bias=-.00013
 const scale=(shadow.camera.right-shadow.camera.left)/size
 const penumbra=quality.climate?.wet>.5?.121:quality.climate?.night?.096:.075
 shadow.radius=wide?T.MathUtils.clamp(penumbra/scale,1,3.2):1
 // Lock the moving sun frustum to its own texels, including street mode.
 const right=new T.Vector3().crossVectors(sun.up,direction).normalize()
 const up=new T.Vector3().crossVectors(direction,right).normalize()
 const snap=x=>Math.round(x/scale)*scale-x
 sun.userData.follow=({x,z,y=0})=>{
   const target=sun.target.position.set(x,y,z)
   target.addScaledVector(right,snap(target.dot(right)))
   target.addScaledVector(up,snap(target.dot(up)))
   sun.position.copy(target).add(direction)
 }
}
