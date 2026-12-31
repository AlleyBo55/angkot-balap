import {rush} from './pekayon.js'
import * as streetArt from './structureFinish.js'
import {dressHighway,insideTunnel,expressAtlas,expressSign,expressDistrict} from './expressway.js'
import {westCrossings,westSkyline} from './westCrossings.js'
import {expressway} from './japek.js'
import {roadSigns,bankWorks} from './surveyDetails.js'
import {observedStreets} from "./observedStreets.js"
import {drawPondokSigns,pondokCourse,pondokSignSize} from './pondokScenery.js'
import {raceTexture} from './raceAssets.js'
import {structureFinish,surfaceMaps} from './structureFinish.js'
import {customVerge,utilities,soffit} from './utilities.js'
import {commute} from './commute.js'
import trafficMeshes from './commute-meshes.json'
import {divided,roadReserve,boulevard} from './boulevards.js'
import {footprintLayer,hasFootprints} from './footprints.js'
import {neighbourhood} from './neighbourhood.js'
import {locations} from './locations.js'
import {destinationSigns,destinationSize,drawDestinations} from './destinationSigns.js'
import {flyoverGround} from './summareconGround.js'
import {ramp} from './flyoverProfile.js'
import {observedLights} from './streetLights.js'
import {lampHaze} from './lampHaze.js'
import {nightMarket} from './nightMarket.js'
import {summarecon} from './summarecon.js'
import {banks,southBank} from './banks.js'
import {canopy,bark} from './canopy.js'
import {architecture} from './architecture.js'
import {FacadeBatch} from './facadeLots.js'
import {populate} from './people.js'
import {ads,landmarks} from './landmarks.js'
import {corridor} from './corridor.js'
import {repairs,finishPavement} from './pavement.js'
import {laneMarkers,roadSurface,vergeDetails} from './roadSurface.js'
import * as T from 'three'
import {model} from './models.js'
import skyline from './skyline.json'
import ruko from './ruko-meshes.json'
import {Batch,BlockBatch,texture,label,lettering} from './graphics.js'

let assets
// One small, periodic texture for the entire course. Bake the broad patches,
// narrow rain tracks and fine aggregate once instead of evaluating noise at
// every fragment. Channels are independent linear masks, not painted colour.
function weatherMap(){
 const size=256,texels=new Uint8Array(size*size*4)
 let seed=5336
 const random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
 const field=Float32Array.from({length:size*size},random)
 function sample(x,y,w,h){
   const u=x*w/size,v=y*h/size,i=u|0,j=v|0
   const a=u-i,b=v-j,s=a*a*(3-2*a),t=b*b*(3-2*b)
   const k=(i+1)%w,p=j*size,q=((j+1)%h)*size
   return (field[p+i]*(1-s)+field[p+k]*s)*(1-t)+(field[q+i]*(1-s)+field[q+k]*s)*t
 }
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const i=y*size+x,j=i*4
   const patches=.53*sample(x,y,5,5)+.27*sample(x,y,11,11)+.14*sample(x,y,26,26)+.06*field[i]
   const runs=.55*sample(x,y,41,4)+.29*sample(x,y,96,8)+.16*sample(x,y,187,9)
   texels[j]=255*patches
   texels[j+1]=255*runs
   texels[j+2]=255*field[i]
   texels[j+3]=255*(.62*sample(x,y,16,16)+.38*sample(x,y,51,51))
 }
 const t=new T.DataTexture(texels,size,size)
 t.wrapS=t.wrapT=T.RepeatWrapping
 t.generateMipmaps=true
 t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter
 t.needsUpdate=true
 return t
}

const weathering={
 masonry:`
    vec4 dust=texture2D(surfaceWear,streetCoord.xy*vec2(.113,.093));
    float upright=1.-smoothstep(.32,.89,wallUV.w);
    float height=streetCoord.z+.083*(dust.a-.5);
    float contact=1.-smoothstep(.015,.13+.16*dust.r,height);
    float splash=1.-smoothstep(.08,.59+.75*dust.g+.4*dust.r,height);
    float drip=smoothstep(.48,.79,dust.g)*smoothstep(.14,.52,dust.r);
    float reveal=0.;
    // Only the office sheet has four regular storeys. Protect glazing
    // from mineral grain and let streaks start at the outer sill corners.
    #ifdef USE_MAP
      vec2 bayAA=min(.5*fwidth(vMapUv*4.),vec2(.14));
      if(wallResponse.w>.5){
        vec2 bayEdge=fract(vMapUv*4.);
        vec2 inset=.5-abs(bayEdge-.5);
        vec2 frame=smoothstep(vec2(.092,.155),vec2(.124,.202)+bayAA,inset);
        wallPane=frame.x*frame.y*(1.-smoothstep(.14,.3,dot(diffuseColor.rgb,vec3(.25,.63,.12))));
        float fall=fract(.163-bayEdge.y);
        float corner=1.-smoothstep(.016,.105+bayAA.x,abs(inset.x-.115));
        float runoff=(.25+.75*corner)*(1.-smoothstep(.02,.33,fall));
        drip+=runoff*smoothstep(.3,.69,dust.g);
        reveal=wallPane*(1.-smoothstep(.16,.31+bayAA.y,inset.y));
      }
    #endif
    float age=wallResponse.z*(1.-.91*wallPane);
    // The merged furniture batch also closes the gaps behind lots with
    // bare soil below street level. Keep concrete courses off that plane.
    float soil=wallUV.w*smoothstep(.25,.52,-streetCoord.z);
    wallSkin=(1.-.94*wallPane)*(1.-soil);
    float damp=upright*age*splash*(1.-.34*dust.a);
    float trails=upright*age*drip;
    float soak=clamp(damp+trails+.53*dust.r+.47*wallUV.w,0.,1.);
    wallWear=vec4(max(contact*upright*age,reveal),soak,dust.ba-.5);
    float shade=1.+age*(.49*(dust.r-.5)+.14*(dust.b-.5))-.29*trails;
    shade*=1.+soil*(.31*(dust.a-.5)-.11);
    vec3 wall=diffuseColor.rgb;
    wall=mix(wall,vec3(dot(wall,vec3(.26,.66,.08))),.12*age);
    // Salt deposits break up the tide line at the top of the splash band.
    float bloom=smoothstep(.44,.71,.58*dust.a+.42*dust.g)*damp*(1.-splash);
    wall=wall*mix(vec3(1.),vec3(.43,.48,.36),damp)+vec3(.086,.067,.043)*bloom;
    wall*=1.-.21*wallWear.x;
    diffuseColor.rgb=wall*shade;
 `,
 foliage:`
    vec4 leaf=texture2D(surfaceWear,streetCoord.xy*.31);
    float lower=1.-smoothstep(.28,6.45,streetCoord.z);
    vec3 green=diffuseColor.rgb;
    float gray=dot(green,vec3(.26,.64,.1));
    green=mix(green,vec3(gray),.17);
    green*=mix(vec3(.62,.91,.88),vec3(1.04,1.12,.86),leaf.r);
    diffuseColor.rgb=green*(.86+.43*leaf.a-.12*lower);
 `,
 kerb:`
    // Fade paint into exposed aggregate where floodwater lifts the
    // coating. Project in world space so adjacent casts age differently.
    vec4 stain=texture2D(surfaceWear,streetCoord.xy*vec2(.46,.61));
    float damp=1.-smoothstep(-.05,.125,streetCoord.z+.12*(stain.r-.5));
    float chips=smoothstep(.63,.82,.52*stain.b+.34*stain.r+.14*stain.g+.19*damp);
    vec3 cement=vec3(.206,.176,.14)*(.55+.79*stain.a);
    diffuseColor.rgb=mix(diffuseColor.rgb,cement,chips);
    diffuseColor.rgb*=.56+.53*stain.r+.34*(stain.g-.5)-.27*damp;
    wallWear=vec4(.64*damp,max(damp,stain.r),stain.b-.5+.25*chips,stain.a-.5);
 `,
 paving:`
    vec4 grit=texture2D(surfaceWear,streetCoord.xy*vec2(.098,.119));
    float irregular=.67+.51*grit.r+.17*(grit.a-.5)+.14*(grit.b-.5);
    float waterline=1.-smoothstep(-.24,.06,streetCoord.z+.041*grit.a);
    diffuseColor.rgb*=irregular*mix(vec3(1.),vec3(.50,.60,.49),waterline);
    wallWear=vec4(.51*waterline,max(waterline,grit.r),grit.ba-.5);
 `
}
function surface(material,kind,wear,finish,wet){
 const casting=kind==='viaduct'?material.onBeforeCompile:null
 material.customProgramCacheKey=()=>'bekasi-'+kind
 material.onBeforeCompile=(shader,renderer)=>{
   // Preserve the Blender casting seams on the shared pier and deck kit.
   if(casting)casting.call(material,shader,renderer)
   if(kind!=='foliage')structureFinish(shader,finish,wet)
   shader.uniforms.surfaceWear={value:wear}
   shader.vertexShader='varying vec3 streetCoord;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     vec4 placed=vec4(position,1.);
     vec3 faceDir=normal;
     #ifdef USE_INSTANCING
       placed=instanceMatrix*placed;
       faceDir=mat3(instanceMatrix)*faceDir;
     #endif
     vec3 xyz=(modelMatrix*placed).xyz;
     vec3 axis=abs(mat3(modelMatrix)*faceDir);
     vec2 projection=axis.x>axis.z?xyz.zy:xyz.xy;
     streetCoord=vec3(axis.y>max(axis.x,axis.z)?xyz.xz:projection,xyz.y);
   `)
   shader.fragmentShader='uniform sampler2D surfaceWear; varying vec3 streetCoord;\n'+shader.fragmentShader
     .replace('#include <alphatest_fragment>','#include <alphatest_fragment>\n'+weathering[casting?'masonry':kind])
   // The Hasibuan and Lagoon photos show individually painted metre-long
   // blocks. Keep the dark drain slits on the original four-block casts.
   if(kind==='kerb')shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',`
     #include <color_vertex>
     if(color.r>.019)vColor.rgb=mix(vec3(.044,.042,.04),vec3(.69,.67,.62),mod(floor(abs(position.z)),2.));
   `)
   if(kind==='foliage'&&material.isMeshLambertMaterial)
     shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
       // Sun penetrates the thin leaves, especially at the top of a
       // roadside tree. Scale the transmission with the actual key light.
       #if NUM_DIR_LIGHTS > 0
         float backLight=max(0.,-dot(normal,directionalLights[0].direction));
         float scatter=(.044+.083*backLight)*smoothstep(.21,7.5,streetCoord.z);
         outgoingLight+=diffuseColor.rgb*directionalLights[0].color*scatter;
       #endif
       #include <opaque_fragment>
     `)
   // At roof level the line of sight quickly rises out of ground haze.
   // Keep the texture and lighting of distant towers visible against sky.
   if(kind==='masonry')shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',`
     #if defined(USE_FOG) && defined(FOG_EXP2)
       float heightMix=smoothstep(6.,74.,streetCoord.z);
       float above=min(fogDensity*.55,.0028+max(0.,fogDensity-.009)*.31);
       float haze=mix(fogDensity,above,heightMix)*vFogDepth;
       float air=1.-exp(-haze*haze);
       gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,air);
     #else
       #include <fog_fragment>
     #endif
   `)
 }
}

// Let the existing facade atlas carry the room lights. Quantising in
// facade space pins a stable warm/cool pattern to individual windows.
function lightFrontage(material,kind,climate){
 const previous=material.onBeforeCompile
 const key=material.customProgramCacheKey()
 material.customProgramCacheKey=()=>key+'-night-'+kind
 material.onBeforeCompile=(shader,renderer)=>{
   previous.call(material,shader,renderer)
   shader.uniforms.litRooms={value:climate.horror ? .12 : climate.city ? .69 : .43}
   shader.fragmentShader='uniform float litRooms;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
     (kind==='shops'?`
       float neon=clamp(max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b)*2.,0.,1.);
       outgoingLight+=diffuseColor.rgb*litRooms*(.49+.88*neon);
     `:`
       // Four bays by four floors on the atlas. Keep each room behind
       // its own frame, even on skewed lots and clipped side elevations.
       vec2 bay=vMapUv*4.;
       vec2 windowId=floor(bay);
       vec3 seedRoom=fract(windowId.xyx*vec3(.1031,.1030,.0973));
       seedRoom+=dot(seedRoom,seedRoom.yzx+33.33);
       float occupancy=fract((seedRoom.x+seedRoom.y)*seedRoom.z);
       float shadeRoom=dot(diffuseColor.rgb,vec3(.25,.63,.12));
       float lit=wallPane*step(occupancy,litRooms)*smoothstep(.7,2.,streetCoord.z);
       vec3 glow=mix(vec3(1.,.54,.20),vec3(.54,.78,1.),step(.58,fract(occupancy*7.)));
       // A curtain partway across the window and an occasional bright
       // ceiling fixture give adjacent rooms different silhouettes.
       vec2 roomUV=fract(bay);
       float curtain=smoothstep(.18,.24,roomUV.x-.35*fract(occupancy*29.));
       float lamp=1.-smoothstep(.025,.125,abs(roomUV.y-.69));
       float bright=step(.81,fract(occupancy*53.));
       float interior=.12+1.23*shadeRoom+bright*(.41+.78*lamp);
       outgoingLight+=glow*lit*interior*(.43+.57*curtain);
     `)+'\n#include <opaque_fragment>')
 }
}
function photo(path,repeat=false){
 const t=raceTexture(path)
 t.colorSpace=T.SRGBColorSpace
 t.anisotropy=4
 if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping
 return t
}

function materials(){
 if(assets)return assets
 surfaceMaps()
 const grit=Object.assign(photo('/art/grit.webp',true),{colorSpace:T.NoColorSpace})
 const asphalt=Object.assign(photo('/art/asphalt033.webp',true),{colorSpace:T.NoColorSpace})
 const foliage=photo('/art/trees.webp')
 let shops,housing,branches,trunk
 // Share identical surface detail on reload and across native exports.
 let seed=5832
 const random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
 const concrete=texture(512,512,g=>{
   g.fillStyle='#c1bbac';g.fillRect(0,0,512,512)
   for(let i=0;i<25000;i++){
     g.fillStyle=i%3?'#312e2914':'#fffde522'
     g.fillRect(random()*512,random()*512,1+random()*3,1+random()**5*60)
   }
   for(let x=0;x<512;x+=128){
    g.fillStyle='#625d5640';g.fillRect(x,0,2,512)
    for(let y=0;y<512;y+=128)g.fillRect(x+7,y+7,4,4)
   }
   // Drainage stains, formwork joints and weathering collect at the upper lip.
   for(let i=0;i<75;i++){
     const x=random()*512,w=3+random()*7
     const stain=g.createLinearGradient(0,0,0,60+random()*260)
     stain.addColorStop(0,'#33221152');stain.addColorStop(1,'#29291e00')
     g.fillStyle=stain;g.fillRect(x,0,w,340)
   }
   const grad=g.createLinearGradient(0,0,0,512)
   grad.addColorStop(0,'#221c1780');grad.addColorStop(.25,'#58452b00');grad.addColorStop(.84,'#463a2510');grad.addColorStop(1,'#18171270')
   g.fillStyle=grad;g.fillRect(0,0,512,512)
 })
 concrete.wrapS=concrete.wrapT=T.RepeatWrapping
 // Tileable noise supplies two channels of independent ripples. The road's
 // longitudinal UV runs toward the horizon, so avoid long streaks across it.
 const water=texture(128,128,g=>{
   const image=g.createImageData(128,128)
   for(let i=0;i<image.data.length;i+=4){
     image.data[i]=random()*255;image.data[i+1]=random()*255
     image.data[i+2]=random()*255;image.data[i+3]=255
   }
   g.putImageData(image,0,0)
 })
 water.colorSpace=T.NoColorSpace;water.wrapS=water.wrapT=T.RepeatWrapping
 water.anisotropy=2
 const shade=texture(512,256,g=>{
  // A single atlas holds the dappled canopy and a circular contact falloff.
  g.clearRect(0,0,512,256)
  g.save()
  g.scale(.75,1)
  for(let i=0;i<1800;i++){
   const t=random()*Math.PI*2,r=Math.sqrt(random())
   g.fillStyle='#12162430';g.beginPath()
   g.ellipse(256+205*Math.cos(t)*r,128+90*Math.sin(t)*r,random()*25+5,random()*13+3,t,0,Math.PI*2);g.fill()
  }
  g.restore()
  const contact=g.createRadialGradient(448,128,0,448,128,60)
  contact.addColorStop(0,'#050708ff')
  contact.addColorStop(.26,'#090a0cfa')
  contact.addColorStop(.56,'#0a0c1172')
  contact.addColorStop(1,'#0b101400')
  g.fillStyle=contact
  g.fillRect(384,64,128,128)
 })
 // The expressway and low-detail routes need only part of the city
 // atlas. Share each sheet when a later route actually requests it.
 assets={glass:photo('/art/perkantoran.webp',true),asphalt,grit,concrete,foliage,water,shade,
   wear:weatherMap(),repairs:repairs(),mpv:photo('/art/mpv.webp'),
   get shops(){return shops??=photo('/art/shops.webp')},
   get housing(){return housing??=photo('/art/permukiman.webp')},
   get branches(){return branches??=photo('/art/mahoni.webp')},
   get trunk(){return trunk??=photo('/art/bark.webp',true)}
 }
 return assets
}
const treeUV=[[.005,.996,.545,.512],[.563,.996,.978,.515],[.004,.48,.503,.015],[.527,.497,.998,.008]]
const rows=[[4,340,[0,308,580,824,1024,1253]],[351,649,[0,382,656,963,1254]],[660,922,[0,300,592,922,1254]],[934,1247,[0,280,547,815,1019,1254]]]
// The facade atlas has distinct sign bands. Recess the shops below them,
// keep the upper floor behind the eaves and wrap the canvas over a real
// frame. Splitting the UVs here reuses the existing texture and batches.
const boards=[[129,204],[404,477],[721,798],[1076,1146]]
function frontage(shops,box,side,row,col,sy,niaga,closed,mapped){
 const [top,bottom,cuts]=rows[row],left=cuts[col]+2,right=cuts[col+1]-2
 const [a,b]=boards[row],brightness=side===-1?.89:1.12
 const H=(niaga?4.28:[5.8,5.6,4.2,8][row])*sy
 const height=v=>.03+(H-.03)*(bottom-v)/(bottom-top)
 const hi=niaga?4.015*sy:height(a),lo=niaga?2.73*sy:height(b)
 function panel(y1,y2,v1,v2,depth,half,lit=1){
   const z=side*half,x=-side*depth
   shops.quad([x,y1,-z],[x,y1,z],[x,y2,z],[x,y2,-z],'#fffaff',brightness*lit,
     [left/1254,1-v1/1254,right/1254,1-v2/1254])
 }
 if(closed){
   panel(H,.03,top,bottom,0,4.05)
   return
 }
 if(!niaga)panel(H,hi,top,a,.024,4.05)
 panel(lo,.03,b,bottom,0,4.05,.87)
 const depth=niaga?.435:row===2?.6:.34
 const y=(hi+lo)/2
 box(-side*(depth-.024)*.5,y,0,depth-.024,hi-lo,7.82,niaga?'#4d4439':'#44382e')
 box(-side*depth,lo-.015,0,.104,.073,7.78,niaga?'#ad8b61':'#746556')
 box(-side*depth,hi+.013,0,.115,.064,7.79,'#77766f')
 if(mapped)mapped(y,hi-lo-.047,depth)
 else panel(hi,lo,a,b,depth,3.848,1.14)
 // A tiled stoop and dark door returns give the window a reveal at
 // shallow angles. Leave the food stalls open between their posts.
 if(row!==2){
   for(const s of [-1,1]){
     box(-side*.108,lo*.5,s*3.742,.269,lo,.135,'#6a6257')
     box(-side*.266,lo*.5,s*3.742,.037,lo,.05,'#bfb6a3')
   }
 }
}
let directionAtlas,pondokAtlas,highwayAtlas
const blocks=new BlockBatch(),fronts=new FacadeBatch(),houses=new BlockBatch()
// Layer 1 stays in the player's view and out of the small car and puddle
// captures. Keep the large silhouettes (decks, piers, trees, traffic),
// illuminated panels, signals, street lamps and landmark text in both.
const vergeDetail=/^(?:KisiSaluran|PakuJalan|KanstinHitam|KanstinPutih|Titian|Kabel|Tunas|Lili|Pisang|Pucuk|PilarUtilitas|Penumpang|Penjemput|Ojek|Scooter|Gerobak|EsTeh|Payung|Market light)$/
// Only world-space instance batches attached directly to this district
// are eligible. Their ordinary Three bounds include all scales and bends.
// Leave landmarks, signs, light sources and animated effects untouched.
const streetBatch=/^(?:Perjalanan|MotorBebek|Tollway|Pier|PagarAir|Guard|Mahoni|Kelapa|Rimbun|AtapKampung|Pasangan)$/
function distantStreet(group,camera){
 if(!camera)return
 const batches=group.children.filter(m=>m.isInstancedMesh&&m.visible&&m.material.fog&&
   (streetBatch.test(m.name)||vergeDetail.test(m.name)))
 if(!batches.length)return
 const commute=group.userData.commute,forward=new T.Vector3()
 group.userData.commute=t=>{
   commute?.(t)
   // FogExp2 uses view depth, not radial distance. Keep the entire
   // batch until its nearest edge has less than 0.6% contrast. The car
   // probes cover 137 m, including in the opposite direction.
   const limit=Math.max(150,2.28/(group.parent?.fog?.density||0))
   forward.set(0,0,-1).applyQuaternion(camera.quaternion)
   const origin=camera.position.dot(forward)
   for(const mesh of batches){
     const sphere=mesh.boundingSphere
     mesh.visible=!sphere||sphere.center.dot(forward)-origin<=limit+sphere.radius
   }
 }
}
// Share a draw with the existing canopy shade. Place each contact on its
// receiver, including the raised root pits and the sunken drainage strip.
const crownUV=[0,0,.75,1],contactUV=[.75,.25,1,.75]
class StreetShade extends Batch{
 quad(a,b,c,d,color,light=1,uv=crownUV){
   super.quad(a,b,c,d,color,light,uv)
 }
 foot(point,radius,height){
   const a=radius,b=radius*1.12,y=height+.009
   this.set(point.x,point.z,-point.a-Math.PI/2)
   this.quad([-a,y,-b],[a,y,-b],[a,y,b],[-a,y,b],'white',1,contactUV)
 }
}

export function district(road,key,canal,quality={}){
 const tier=typeof quality==='string'?quality:quality.tier
 const low=tier==='low',balanced=tier==='balanced'
 const japek=road.key==='japek-express'
 const panels=japek?new Batch():null
 const kota=road.key==='bekasi-kota'
 const bankSide=kota?-1:1
 const profile=kota?southBank:d=>banks(road,d)
 const primary=canal
 const a=materials()
 // The first Pekayon sector is an elevated stretch without storefronts.
 // Warm the facade maps there so fast jumps land on a dressed block.
 if(key===0&&road.key===rush){void a.shops;void a.housing}
 const props=blocks.reset(),street=new Batch(),signs=new Batch(),water=new Batch(),stone=new Batch(),shops=new Batch(),trees=new Batch(),shadows=new StreetShade(),group=new T.Group()
 const landmark=landmarks(group,road),posters=new Batch()
 const streetKit=corridor(road,group,a.concrete,quality.climate)
 const local=locations(group,road,key,landmark,streetKit,props,quality)
 const {junctions}=local
 const facades=fronts.reset(),housing=houses.reset(),parked=[],carts=[]
 const buildings=architecture(group,road,key,facades,housing),plants=canopy(group,road,key,low||japek?null:a.branches,tier,props)
 const detailMap=neighbourhood(road,key,street,props,facades,trees,treeUV,housing,tier,local.clear)
 const measured=footprintLayer(road,key,local,props,facades,housing,shops,detailMap)
 const mapped=hasFootprints(road)
 if(canal){
   const paint=['#fff8f0','#b9ab96','#8c8378','#aab0ae','#777f73','#d8d6c6','#565a60']
   for(const [d,l,panels] of skyline[key]||[]){
     if(detailMap.blocked?.has(d+'/'+l))continue
     if(l>0&&l<banks(road,d).lane+5.25)continue
     place(facades,d,l);place(props,d,l)
     for(let k=0;k<panels.length;k+=13){
       const material=panels[k]
       const point=i=>[panels[k+i]*.01,panels[k+i+2]*.01,panels[k+i+1]*-.01]
       const a=point(1),b=point(4),c=point(7),f=point(10)
       const span=Math.hypot(b[0]-a[0],b[2]-a[2])
       if(span<.03)continue
       const lit=.58+.47*Math.abs((b[0]-a[0])/span)
       if(!material)facades.quad(a,b,c,f,paint[0],lit,[0,0,span/10,(f[1]-a[1])/13])
       else props.quad(a,b,c,f,paint[material],lit)
     }
   }
 }
 let seed=key+2104
 const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
 function place(batch,d,x){
  const p=road.at(d,x)
  return batch.set(p.x,p.z,-p.a-Math.PI/2)
 }
 const box=props.box.bind(props)
 // Sections overlap at bends. Stagger the hidden subgrade under the
 // blocks so neither the depth buffer nor secondary rays hit coplanar faces.
 place(props,key*120+60,0)
 const soil=-.58-((key%13+13)%13)*.036
 props.quad([-272,soil,-146],[-272,soil,146],[272,soil,146],[272,soil,-146],'#807865')
 function plant(d,x,type,h){
   if(road.key==='galaxy-park'&&d>=2700&&d<=2733&&x<0&&x>-18&&h>2)return
   // Include the broad crown and the neighbouring deck sections at bends.
   // Mahoni reaches 10.65 m per 10 m of nominal height, the soffit is 9.56.
   if(h>8.65){
     for(const n of [-6,0,6]){
       const b=banks(road,d+n)
       if(b&&Math.min(Math.abs(b.deck1-x),Math.abs(b.deck2-x))<6.6+h*.6){
         h=8.65
         break
       }
     }
   }
   const w=h*[1.04,.74,.91,.8][type],b=place(trees,d,x),uv=treeUV[type]
   const rotation=rand()*.71-.32
   plants.plant(d,x,type,h,rotation)
   const solid=Math.abs(x)<17&&type!==2
   if(solid){
     const factor=h/10
     const trunk=road.at(d,x),offset=Math.abs(x)
     const pit=!low&&offset>=9.45&&offset<11
     const base=pit?.138:offset<9.46?.127:.0
     shadows.foot(trunk,Math.max(.46,factor*(type===1?.71:1.24)),base)
     streetKit.add(type===1?'Kelapa':'Mahoni',trunk,{
       turn:rotation*4,scale:[factor*(type===3?.66:1),factor,factor*(type===3?.66:1)]
     })
   }
   const tone=['#f4f0dc','#dce6d4','#f5efde','#cedbd3'][Math.floor(rand()*4)]
   const tilt=(rand()-.5)*h*.12
   const brightness=.78+rand()*.35
   // Keep a distant silhouette behind the modelled canopy and cast its shadow.
   const base=solid?(type===1?.58:.37):0
   for(let i=0;i<2;i++){
     const angle=.38+rotation+i*1.579
     const l=w*.5*Math.cos(angle),z=w*.5*Math.sin(angle),bottom=h*base-.14
     const lower=uv[3]+(solid?(type===1?.304:.145):0)*(uv[1]-uv[3])
     const map=rand()<.5?[uv[0],uv[1],uv[2],lower]:[uv[2],uv[1],uv[0],lower]
     b.quad([-l+tilt,h,-z],[l+tilt,h,z],[l,bottom,z],[-l,bottom,-z],tone,brightness,map)
     for(let j=b.tint.length-6;j<b.tint.length;j++)b.tint[j]*=.48
   }
   if(Math.abs(x)<16&&type!==2){
     const k=place(shadows,d-2,x+3)
     k.quad([-w*.66,.018,-w*.3],[w*.72,.018,-w*.3],[w*.72,.018,w*.31],[-w*.66,.018,w*.31],'white')
   }
 }
 const shopInstances=Object.fromEntries(Object.keys(ruko).map(name=>[name,[]]))
 function store(d,x,target){
   let row=Math.floor(rand()*4),col=Math.floor(rand()*(rows[row][2].length-1))
   const side=Math.sign(x),sy=.96+rand()*.16,W=8.1
   // Assign each mapped business an appropriate ground floor. Infill
   // cafes and retail blocks are scenery, never additional map records.
   const cafe=target?.kind==='cafe'
   if(target){
     if(cafe){row=0;col=4}
     else if(target.kind==='pharmacy'){row=0;col=2}
     else if(['bakery','fast_food'].includes(target.kind)){row=0;col=0}
     else if(/Indomaret|Alfamart|Super Indo/.test(target.name)){row=1;col=0}
     else {row=1;col=2}
   }
   const closed=(row<=1&&col===3)||(row===3&&col===4)
   const niaga=!!target||(!closed&&row!==2&&Math.abs(Math.floor(d/8)+side*3)%6===1)
   const H=(niaga?10.94:[5.8,5.6,4.2,8][row])*sy
   buildings.shell(d,x,side,H,W)
   place(shops,d,x)
   place(props,d,x)
   frontage(shops,box,side,row,col,sy,niaga,closed,
     target?(y,height,depth)=>local.shop(d,x,target,y,height,depth):null)
   const kind=niaga?'RukoNiaga':['RukoGenteng','RukoToko','RukoWarung','RukoTingkat'][row]
   const sx=.87+rand()*.22
   const tint=['#fff3e4','#d2d3bc','#f7ddc4','#e5edfb','#fdf8ec'][Math.floor(rand()*5)]
   const instance={...road.at(d,x),y:0,turn:side===1?Math.PI:0,scale:[sx,sy,1],tint}
   shopInstances[kind].push(instance)
   if(row===0&&col===4)shopInstances.RukoKopi.push({...instance,scale:[1,1,1]})
   if(closed){
     shopInstances.RukoShutter.push({...instance,scale:[1,sy*[.99,1.14,1,1.07][row],1]})
   }
   const item=[[null,'BENGKEL','APOTEK',null,'KOPI  24 JAM'],[null,'PULSA'],['SOTO AYAM','BAKSO',null,'NASI GORENG'],[]][row][col]
   if(!target&&item&&rand()<.62){
     const lip=-side*(niaga?1.58:[1.68,1.29,1.702][row])*sx,y=(niaga?4.23:[3.75,4.517,3.182][row])*sy
     const bg=['#edc344','#d0e7a1','#ead8c5','#ffd892'][Math.floor(rand()*4)]
     box(lip,y+.55,3.73,2.34,1.12,.12,'#822e20')
     box(lip-.86*side,y+.53,3.65,.06,1.37,.06,'#362a25')
     label(place(signs,d,x),item,lip,y+.57,3.8,2.26,.84,bg)
   }
   place(shadows,d,x-side*.44)
   shadows.quad([-3,.182,-5.65],[3,.182,-5.65],[3,.182,5.65],[-3,.182,5.65],'white')
   box(side*.6,.075,0,5,.17,W,'#958a78')
 }
 // Hutan Kota behind the free-standing letters, at the foot of the ramp.
 if(kota)for(let tree=2211;tree<=2262;tree+=7){
   if(Math.floor(tree/120)!==key)continue
   plant(tree,-16.5,0,11+2.25*Math.cos(tree))
   plant(tree,-14.05,2,1.7)
 }
 const power=utilities(road,profile,bankSide,junctions,detailMap.entry,streetKit,props,place,low)
 const pavement=roadSurface(street,road,junctions,detailMap.entry,quality)
 for(let d=key*120;d<key*120+120;d+=4){
   const p=road.at(d),q=road.at(d+4)
   const pt=(p,x,y)=>[p.x-x*Math.sin(p.a),y,p.z+x*Math.cos(p.a)]
   function ribbon(batch,l,r,y,h,color,light=1,u=1,t=8,l2=l,r2=r){
     batch.set()
     batch.quad(pt(p,l,y),pt(p,r,h),pt(q,r2,h),pt(q,l2,y),color,light,[0,d/t,u,(d+4)/t])
   }
   const bank=profile(d),after=profile(d+4)??bank
   const dual=divided(road,d)
   const canal=!!bank,fly=primary||canal&&(kota||d<520)
   const junction=junctions.some(j=>Math.abs(j-d-2)<10)
   const crossing=canal&&local.spans.some(span=>Math.abs(span.near-d-2)<6.25)
   const opposite=canal&&local.spans.some(span=>Math.abs(span.far-d-2)<6.25)
   const underBridge=canal&&local.spans.some(span=>d+2>=span.low-6.25&&d+2<=span.high+6.25)
   if(kota&&canal&&local.walks.some(v=>Math.abs(v-d)<2||v-d===2)){
     const length=bank.lane-11.85
     place(props,d,-(bank.lane+2.95)/2)
     box(0,-.215,0,length,.406,2.6,'#77797a')
     for(const edge of [-1,1]){
       box(0,.08,edge*1.3,length,.22,.25,'#b6ada2')
       box(0,.92,edge*1.3,length,.094,.09,'#d9964c')
       for(let x=-length*.5;x<=length*.5;x+=2.3)box(x,.5,edge*1.3,.09,.86,.09,'#747677')
     }
   }
   const walkway=local.walks.some(j=>Math.abs(j-d-2)<4)
   const path=canal&&!kota&&Math.abs(road.curve(d,8))<.012
   const open=!crossing&&!walkway&&!junctions.some(j=>Math.abs(j-d-2)<16)
   const section=pavement.lay(d,p,q,fly?bank:null,fly?after:null,bankSide,crossing)
   if(japek){
     if(!insideTunnel(d)){
       if(d%24===0)for(const s of [-1,1])streetKit.add('Lamp',road.at(d,7.87*s),{turn:s<0?0:Math.PI})
       if(d%288===64&&d<road.length-40){
         place(props,d,0)
         for(const s of [-1,1])box(7.78*s,3.85,0,.32,7.7,.34,'#798997')
         box(0,7.64,0,15.9,.45,.53,'#7894aa')
         box(0,6.76,0,10.3,1.66,.17,'#006359')
         expressSign(place(panels,d,0),d)
       }
     }
     continue
   }
   if(kota&&d>=ramp){
     // Both shoulders, the opposite deck and joints follow the grade
     // in summarecon(). Ground scenery stays at the foot of the piers.
     continue
   }
   for(const s of [-1,1]){
     if(section.toll)continue
     const shoulder=section.shoulder?.[s<0?0:1]
     if(shoulder&&!(canal&&s===bankSide)&&!(dual&&s>0)){
       pavement.shoulder(d,p,q,s)
       if(!detailMap.entry(d+2,s)&&!junction)
         vergeDetails(d,s,shoulder,road,stone,props,ribbon,low,balanced)
       continue
     }
     if(dual&&s>0)boulevard(dual,d,street,stone,props,ribbon,detailMap.entry,junction,plant)
     else ribbon(street,7.36*s,(canal&&s===bankSide?8.2:16)*s,-.035,-.035,'#ffebd0',1.6,1,7)
     if((s!==bankSide||!canal)&&detailMap.entry(d+2,s))continue
     const x=s*7.39
     if(open&&!low){
       // Set the reflector in the gap between two dashes, and the grate
       // 16 cm in from each kerb where the last asphalt panel banks down.
       if(section.lines&&(d-4)%12===0){
         for(const offset of laneMarkers(road.key,d,section)){
           if(s===(offset>0?1:-1))streetKit.add('PakuJalan',road.at(d+2,offset),{y:.001})
         }
       }
       if(d%16===0)streetKit.add('KisiSaluran',road.at(d+2,s*7.208),{turn:s<0?Math.PI:0,y:-.0326})
     }
     if((!crossing||s!==bankSide)&&!(dual&&s>0&&junction)){
       const planted=dual&&s>0&&(dual[2]==='palm'||dual[2]==='avenue')
       if(section.plain||planted||low||balanced){
         // Earth-coloured edges at planted medians and unfinished banks.
         const medianInk=dual?.[2]==='palm'&&d%8?'#b19051':'#67614e'
         const ink=section.plain?'#928577':planted?medianInk:d%8?'#423f3a':'#bbb7ac'
         const height=planted?.105:.141
         ribbon(props,x,x+.27*s,height,height,ink)
         ribbon(props,x,x,-.046,height,ink,.77)
       }else streetKit.span(d%8?'KanstinHitam':'KanstinPutih',d,x,x,s<0,{width:.54,height:.72,y:-.014})
     }
     if(dual&&s>0)continue
     if(s!==bankSide||!canal){
       // A motorway barrier was blocking every urban storefront. Keep
       // protected approaches, but open the pavement along local blocks.
       const protectedEdge=primary&&d<148||kota&&d>2160||road.key==='cikunir-crossing'&&d<540
       if(protectedEdge)streetKit.span('Guard',d,s*7.36,s*7.36,s<0)
       else{
         ribbon(stone,s*7.63,s*9.03,.128,.094,d%12?'#c3b8a6':'#b9aea0',1.04,1,6)
         ribbon(stone,s*9.03,s*9.46,.094,-.029,'#988e7d',.95,1,6)
         if(!low)ribbon(stone,s*7.67,s*7.73,.132,.132,'#625950',.95,1,6)
       }
     }
     if(canal&&s===bankSide){
       // Cross-sections are distances away from the race lane. From Grand
       // Metropolitan, both the water and the expressway are on the left.
       const strip=(batch,l,r,y,h,c,b,u,t,L=l,R=r)=>ribbon(batch,l*s,r*s,y,h,c,b,u,t,L*s,R*s)
       const {near:n,far:f,lane:l}=bank,{near:N,far:F,lane:L}=after
       const top=underBridge?-.044:.056
       // The surveyed channel shifts independently of both roads.
       strip(water,n-.42,f+.42,-.236,-.236,'white',1,1,12,N-.42,F+.42)
       strip(stone,7.43,n-.84,top,top,'#827d69',1.1,2,6,7.43,N-.84)
       strip(stone,n-.84,n+.17,top,-.48,'#837d6f',1.13,1,6,N-.84,N+.17)
       strip(stone,f-.17,f+1,-.48,top,'#80795f',1.04,1,6,F-.17,F+1)
       strip(stone,f+1,l-4.65,top,top,'#697446',1.14,2,8,F+1,L-4.65)
       if(!underBridge){
         strip(stone,n-1.08,n-.83,.074,.074,'#bcb7a6',1.04,.27,3,N-1.08,N-.83)
         strip(stone,f+.97,f+1.23,.075,.075,'#cabbac',1.1,.29,3,F+.97,F+1.23)
         // Footpath along the wide south verge. Follow the bank even
         // where its separation from the carriageway changes rapidly.
         if(Math.min(l-f,L-F)>9.7){
           strip(stone,f+1.24,f+3.64,.064,.064,'#b07358',1.08,1,4,F+1.24,F+3.64)
           strip(stone,f+2.66,f+2.89,.078,.078,'#d2aa68',1,.15,1,F+2.66,F+2.89)
           strip(stone,f+3.64,f+3.92,.091,.091,'#b7b3a4',1,.2,4,F+3.64,F+3.92)
         }
         if(!walkway)streetKit.span('PagarAir',d,(f+1.1)*s,(F+1.1)*s)
       }
       if(!walkway&&!crossing&&!bankWorks(d,road,stone,props,low)){
         const a=road.at(d,7.93*s),b=road.at(d+4,7.93*s)
         streetKit.add('PagarAir',a,{a:Math.atan2(b.z-a.z,b.x-a.x),scale:[1,.84,(Math.hypot(b.x-a.x,b.z-a.z)+.024)/4]})
       }
       // Opposite carriageway and pavement. Markings stop at the bridges.
       strip(street,l-4.72,l+4.72,-.011,-.011,'#ece3d8',1.18,2,5.6,L-4.72,L+4.72)
       strip(stone,l+4.72,l+16,.028,.028,'#b9aba0',1.1,2,8,L+4.72,L+16)
       if(!opposite){
         for(const o of [-4.36,4.36,...(d%12===0?[0]:[])])
           strip(props,l+o-.072,l+o+.072,-.002,-.002,'#ddd6b6',.88,1,8,L+o-.072,L+o+.072)
         streetKit.span('TepiSeberang',d,(l-4.74)*s,(L-4.74)*s)
       }
       if(d%32===16&&!opposite)streetKit.add('Lamp',road.at(d,(l+5.36)*s),{turn:s>0?Math.PI:0})
     }
   }
   if(section.toll){
     if(d>=1130&&d%16===0&&Math.abs(road.curve(d,32))>.006){
       const side=road.curve(d,32)>0?-1:1
       place(props,d,side*7.88)
       props.box(0,1.09,0,.09,2.23,.09,'#656662')
       props.box(0,1.89,0,.86,1.16,.08,'#141515')
       props.quad([-.396,2.44,.046],[.396,2.44,.046],[.396,1.34,.046],[-.396,1.34,.046],'#ffbf18')
       for(const s of [-1,1])
         props.quad([-.34*side,1.89,.052],[.07*side,1.89+s*.54,.052],[.35*side,1.89+s*.54,.052],[-.06*side,1.89,.052],'#111715')
     }
     continue
   }
   if(fly){
     // Each raised carriageway follows its own mapped centre. In the east,
     // both decks converge over the north road and share a support.
     for(const side of ['deck1','deck2']){
       const start=bankSide*bank[side],end=bankSide*after[side]
       if(!low)soffit(d,place,props,start)
       const a=road.at(d,start),b=road.at(d+4,end),dx=b.x-a.x,dz=b.z-a.z
       // The guard wall runs 6.3 m away from the centre. Overlap the
       // outer parapet at a curve, without opening a slit on the inside.
       const overlap=.064+Math.abs(q.a-p.a)*6.5
       streetKit.add('Tollway',a,{a:Math.atan2(dz,dx),scale:[.75,1,(Math.hypot(dx,dz)+overlap)/4]})
       ribbon(street,start-6.31,start+6.31,11.21,11.21,'#f3efeb',1.4,2.6,5.6,end-6.31,end+6.31)
       for(const o of [-5.64,5.64,...(d%12===0?[-1.89,1.89]:[])])
         ribbon(props,start+o-.073,start+o+.073,11.236,11.236,'#f4ecd2',.94,1,8,end+o-.073,end+o+.073)
     }
     if(d%36===0&&!local.spans.some(span=>d>span.low-7&&d<span.high+7)&&!local.walks.some(j=>Math.abs(d-j)<5)){
       const {deck1,deck2,lane}=bank
       const support=(l,r)=>{
         const centre=(l+r)*.5
         const x=Math.max(10.55,Math.min(lane-7.85,centre))
         const base=road.at(d,x*bankSide),size={scale:[.86,1,1]}
         streetKit.add('Pier',base,size)
         if(l===deck1)streetKit.add('PilarUtilitas',base,size)
         if(l!==r||Math.abs(x-centre)>.46){
           place(props,d,centre*bankSide)
           box(0,8.99,0,r-l+12.03,.84,3.2,'#a99986')
           box(0,9.445,0,r-l+11.59,.113,2.65,'#5a5651')
         }
       }
       if(deck2-deck1<19.8)support(deck1,deck2)
       else {support(deck1,deck1);support(deck2,deck2)}
     }
   }
   if(primary&&d>1670&&d<2400&&d%12===0&&!local.bridges.some(j=>Math.abs(j-d)<11)){
     landmark.add('Taman',d,bank.far+3.35,0,[1,1,2.02])
   }
   // A signal or name plate alone is no evidence for a cross street.
   // Leave the geometry and kerb openings to the actual mapped branches.
   if(junctions.some(j=>j===d+12)||road.key==='jatiwaringin'&&[12,2200].includes(d))pavement.crosswalk(d,p,q)
   if(primary&&d===1416)buildings.overpass(d,true)
   if(d%8===0){
    for(let s of [-1,1]){
     if(!local.clear(d,s)||detailMap.entry(d,s,4))continue
     const offset=canal&&s===bankSide?bank.lane-2.33:s>0?Math.max(0,roadReserve(road,d)-9):0
     // West of Caman the north verge is mostly open shop fronts. The
     // trees become a canopy beside the converging decks. Keep the gap
     // beneath the main span and the shop signs around 3.85 km visible.
     const frontage=primary&&s<0
     const open=frontage&&((d>=410&&d<1830)||(d>=2070&&d<2310)||(d>=3770&&d<3920))
     const lush=frontage&&((d>2510&&d<2930)||(d>3160&&d<3470)||(d>4270&&d<4590))
     if(((lush&&rand()<.57)||d%(open?144:64)===8)&&s<0)plant(d+rand()*3,-9.8,rand()>.72?3:0,11+rand()*5)
     if(lush){
       plant(d+rand()*4,s*(10.6+offset),2,2+rand()*2)
       plant(d+rand()*5,s*(16+offset),rand()>.5?1:3,8+rand()*9)
     }
     if(!lush&&s<0&&d%40===16&&d%64!==8){
       const n=rand()>.48?2:1
       for(let i=0;i<n;i++)parked.push({...road.at(d+1.25*i,-9.1),turn:.62+i*.16,tint:['#f0f8ff','#666672','#94bfd4'][i]})
     }
     if(d%104===24&&!lush&&s<0&&d%64!==8)carts.push({...road.at(d,-9.4),turn:.05})
     const target=local.shopAt(d,s)
     if(target||(!mapped&&!lush&&rand()>.15))store(d,s*(12+offset+rand()*2.4),target)
     else if(!open&&!measured.occupied(d,s)&&rand()>(lush?.42:.68))plant(d,s*(12.7+offset),rand()>.4?0:3,8+rand()*6)
     if(rand()>(open?.93:.48))plant(d+3.5,s*(10+offset),rand()>.56?3:1,5+rand()*7)
     if(rand()>(open?.87:.42))plant(d-2,s*(9.1+offset),2,1.2+rand()*1.8)
     if(!mapped&&!canal&&d%112===0&&rand()>.4) buildings.tower(d,s*(42+offset+rand()*27),20+rand()*41)
    }
    if(path&&!underBridge&&local.clear(d,1)&&!local.walks.some(j=>Math.abs(j-d)<5)){
     // Leave long views of the canal through the rail and between the piers.
     if(d%40===8&&bank.near>11)plant(d,8.91,2,.58+rand()*.36)
     if(d%56===16&&bank.near>14&&Math.abs(bank.deck1-10.1)>2.4)
       plant(d,10.1,1,5+rand()*2)
     const verge=bank.lane-bank.far
     if(verge>11.8){
       const away=bank.far+4.83
       if(d%24===8&&Math.abs(bank.deck2-away)>2.9)
         plant(d,away+.4,rand()>.48?3:1,6+rand()*4.4)
       if(d%16===0)plant(d,away,2,1.27+rand()*.97)
       if(verge>16&&d%32!==0){
         const x=bank.far+7.3+rand()*1.7
         if(Math.abs(bank.deck2-x)>3.03)plant(d+1.75,x,rand()>.38?3:0,7.42+rand()*4.63)
       }
     }
    }
   }
   const row=observedLights(road.key,d)
   const station=d%(row?.[3]||24)===0
   if(d%24===0||station){
    for(const s of [-1,1]){
     if(detailMap.entry(d,s,1)||customVerge(road.key,d,s))continue
     if(d%24===0)power(d,s)
     if(junction||!station)continue
     if(row){
       if(row[2]!==2&&s!==row[2])continue
     }else if((s===bankSide&&fly)||s>0&&dual&&(dual[2]==='avenue'||dual[2]==='palm'))continue
     const median=s>0&&row?.[2]===2
     const x=median?8.32:7.87*s
     const pole=road.at(d,x)
     streetKit.add('Lamp',pole,{turn:s<0?0:Math.PI})
     const platform=median?.11:canal&&s===bankSide?.056:.128
     shadows.foot(pole,.49,platform)
     if(median)streetKit.add('Lamp',pole,{turn:0})
     if(d%96===0&&!median)streetKit.add('MerahPutih',pole,{turn:s<0?0:Math.PI})
    }
   }
   if(d%12===0&&Math.abs(road.curve(d-12,24))>.0055){
     const s=road.curve(d-12,24)>0?-1:1
     if(!detailMap.entry(d,s,2)){
       streetKit.add('Chevron',road.at(d,7.28*s))
       label(place(signs,d,7.28*s),s<0?'❯ ❯ ❯':'❮ ❮ ❮',0,2,.061,2.39,1,'#ffcf12')
     }
   }
   if(!kota&&!pondokCourse(road)&&(d+208)%624===0&&local.clear(d,-1)&&!detailMap.entry(d,-1,3)){
     landmark.add('Reklame',d,-10.6)
     place(posters,d,-10.6)
     const tile=Math.abs((d-104)/312)%4,u=tile%2*.5,v=1-Math.floor(tile/2)*.5
     posters.quad([-2.57,16.586,.26],[2.57,16.586,.26],[2.57,7.112,.26],[-2.57,7.112,.26],'#f9eee3',1,[u+.002,v-.002,u+.498,v-.498])
   }
   if(primary&&d===5344){
     const sy=.77
     landmark.add('Gapura',d,0,0,[1,sy,1])
     label(place(signs,d,0),'KOTA BEKASI',0,6.1*sy,.707,5.8,.606*sy,'#f8db84')
   }
 }
 westSkyline(road,key,props,facades,trees,treeUV,low,local.clear)
 westCrossings(road,key,props,shadows,plant,low)
 const furnitureSigns=roadSigns(road,key,group,props,place,quality.climate)
 expressway(road,key,{streetKit,props,stone,plant,place,low,board:furnitureSigns.board})
 furnitureSigns.finish()
 const placards=pondokCourse(road)?new Batch():null
 const parking=[]
 observedStreets(road,key,{props,trees,treeUV,shops,facades,housing,signs,plant,parked,streetKit,low,placards,parking})
 if(kota&&(key+1)*120>ramp)flyoverGround(road,key,{props,trees,treeUV,shops,facades,plant,low,night:!!quality.climate?.night})
 if(parking.length)group.add(model('Perjalanan',parking,trafficMeshes))
 if(placards?.pos.length){
   pondokAtlas??=texture(...pondokSignSize,drawPondokSigns)
   const mesh=placards.mesh(pondokAtlas)
   mesh.name='Nameplate'
   group.add(mesh)
 }
 if(road.length>=key*120&&road.length<(key+1)*120){
  place(props,road.length,0);place(signs,road.length,0)
  const finish=road.at(road.length)
  streetKit.add('FinishTruss',finish,{y:finish.y||0})
  label(signs,'FINISH',0,(finish.y||0)+6.51,.615,7,1.69,'#ffca1a')
  for(let i=0;i<28;i++)for(let j=0;j<3;j++)box(i*.5-6.75,(finish.y||0)-j*.5*(finish.grade||0)+.009,j*.5,.505,.018,.505,(i+j)%2?'white':'#101126')
 }
 if(water.pos.length)streetKit.water(water.mesh(a.water),key,local.bridges)
 const climate=quality.climate
 const night=!!climate?.night
 if(climate?.midnight||japek){
   const guide=new Batch()
   dressHighway(road,key,guide,climate?.midnight)
   if(japek)expressDistrict(road,key,{props,facades,panels,guide,trees,treeUV,streetKit,place,night,low})
   if(guide.pos.length)group.add(guide.mesh())
   if(panels?.pos.length){
     highwayAtlas??=texture(1024,1024,expressAtlas)
     group.add(panels.mesh(highwayAtlas))
   }
 }
 const greenery=trees.pos.length?trees.mesh(a.foliage):null
 if(greenery)greenery.material.alphaTest=.45
 const shade=shadows.pos.length?shadows.mesh(a.shade):null
 if(shade){
   shade.name='Verge shade'
   shade.material.transparent=true
   shade.material.depthWrite=false
   shade.material.forceSinglePass=true
   shade.material.opacity=.48
 }
 const paving=street.mesh(a.asphalt)
 pavement.attach(paving.geometry)
 paving.geometry.computeVertexNormals()
 finishPavement(paving,road,a,quality,night&&profile(key*120+60)?bankSide:0)
 commute(group,road,key,{...local,tier,night,mpv:a.mpv,clear:(d,s)=>local.clear(d,s)&&detailMap.infill(d,s)&&!measured.occupied(d,s),vacant:detailMap.vacant,settled:detailMap.settled,front:detailMap.front})
 const directions=new Batch()
 destinationSigns(road,key,landmark,directions,props)
 if(directions.pos.length){
   directionAtlas??=texture(...destinationSize,drawDestinations)
   group.add(directions.mesh(directionAtlas))
 }
 if(night)nightMarket(group,climate)
 streetArt.addPhotoCards?.(group,props,quality,road.key===rush)
 const furniture=props.mesh()
 const concrete=stone.pos.length?stone.mesh(a.concrete):null
 const shopsMesh=shops.pos.length?shops.mesh(a.shops):null
 const walls=[]
 if(housing.vertices)walls.push(housing.mesh(a.housing))
 if(facades.vertices)walls.push(facades.mesh(a.glass))
 for(const mesh of [greenery,concrete,shopsMesh,furniture,...walls]){
   if(!mesh)continue
   mesh.castShadow=!low||mesh===furniture||mesh===greenery
   const {map,alphaTest}=mesh.material
   mesh.material.dispose()
   mesh.geometry.computeVertexNormals()
   mesh.material=new T.MeshLambertMaterial({vertexColors:true,map,alphaTest,side:T.DoubleSide})
   mesh.receiveShadow=true
   const finish=mesh===concrete?'tile':mesh===furniture?'painted':mesh===shopsMesh?'shop':
     housing.vertices&&map===a.housing?'brick':'glass'
   surface(mesh.material,mesh===greenery?'foliage':mesh===concrete?'paving':'masonry',a.wear,finish,climate?.wet)
   if(night&&(mesh===shopsMesh||map===a.glass))
     lightFrontage(mesh.material,mesh===shopsMesh?'shops':'rooms',climate)
 }
 group.add(furniture,paving)
 for(const mesh of [concrete,shopsMesh,greenery,shade])if(mesh)group.add(mesh)
 if(signs.pos.length){
   const labels=signs.mesh(lettering())
   if(night)labels.material.color.multiplyScalar(climate.horror?.75:1.62)
   group.add(labels)
 }
 if(walls.length)group.add(...walls)
 for(const [name,instances] of Object.entries(shopInstances)){
   if(instances.length)group.add(model(name,instances,ruko))
 }
 for(let [name,instances] of [['Scooter',parked],['Gerobak',carts]])if(instances.length)group.add(model(name,instances))
 streetKit.attach()
 buildings.finish()
 plants.finish()
 landmark.finish()
 if(posters.pos.length){
   const billboards=posters.mesh(ads())
   if(night)billboards.material.color.multiplyScalar(climate.horror?.65:1.79)
   group.add(billboards)
 }
 local.finish()
 if(!japek)populate(group,road,key,canal,{...local,tier,raceCamera:quality.raceCamera,entry:detailMap.entry})
 summarecon(group,road,key,quality)
 if(night)lampHaze(group,climate)
 // Infill, overpasses and traffic are separate Blender meshes. Weather
 // only architectural surfaces, preserving vehicle paint and sign text.
 group.traverse(o=>{
   // District placement is static. Commuters update their instance arrays
   // directly. Avoid recomposing every prop on each camera and shadow pass.
   o.updateMatrix()
   o.matrixAutoUpdate=false
   if(!o.isMesh)return
   if(tier!=='ultra'&&(o===shade||vergeDetail.test(o.name)))o.layers.set(1)
   if(night){
     if(o.name==='Lamp'||o.name==='SummareconLamp'){
       const viaduct=o.name==='SummareconLamp'
       o.material.customProgramCacheKey=()=>'bekasi-luminaire'
       o.material.onBeforeCompile=shader=>{
         shader.uniforms.bulbColor={value:climate.horror?new T.Vector3(.85,.26,.11):viaduct?new T.Vector3(2.1,2.75,3.25):new T.Vector3(2.8,1.56,.69)}
         shader.fragmentShader='uniform vec3 bulbColor;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
           outgoingLight+=bulbColor*smoothstep(.51,.89,vColor.g);
           #include <opaque_fragment>
         `)
       }
     }
     if(o.name==='Nameplate')o.material.color.multiplyScalar(climate.horror ? .62 : 1.39)
     if(o.name==='Glazing')o.material.color.multiplyScalar(climate.horror ? .22 : .63)
   }
   // On smaller devices the first toll gate or civic building can
   // otherwise require a new lighting program in the middle of a race.
   // Its sign is a separate mesh. Keep vertex paint and the wear map.
   if((low||quality.mobile)&&o.userData.site&&!o.material.map){
     o.material.dispose()
     o.material=furniture.material
     return
   }
   if(o.name==='Pier'||o.name==='Tollway'||o.name==='SummareconDeck')surface(o.material,'viaduct',a.wear,'concrete',climate?.wet)
   if(o.name==='KanstinHitam'||o.name==='KanstinPutih')surface(o.material,'kerb',a.wear,'concrete',climate?.wet)
   if(/^(?:PagarAir|KisiSaluran|Titian)$/.test(o.name))
     surface(o.material,'masonry',a.wear,'iron',climate?.wet)
   if(/^(?:Guard|Jpo|SummareconRib|SummareconFin|SummareconPortal)$/.test(o.name))
     surface(o.material,'masonry',a.wear,'shutter',climate?.wet)
   if(!o.material.isMeshBasicMaterial&&/^(?:Ruko|Pasangan|AtapKampung|Menara|Mahkota|GrandMall|PuraAgung|Gunadarma|LRTBekasiBarat|PemkotBekasi|BalaiKota|KelurahanPekayon|GerbangTol|PrimayaClinic|MitraBekasi|EMCPekayon|Juwita|HerminaGalaxy|Masjid|Jembatan|Lintas|Spbu|PilarUtilitas|TepiSeberang|Gapura|PosPolisi|PatriotBowl)/.test(o.name)){
     const finish=o.name==='AtapKampung'?'clay':o.name==='RukoShutter'?'shutter':
       o.name==='Pasangan'||o.name==='RukoToko'?'brick':o.name.startsWith('Ruko')?'painted':'concrete'
     surface(o.material,'masonry',a.wear,finish,climate?.wet)
   }
   if(o.name==='Mahoni')bark(o,a.trunk,climate?.wet)
   if(o.name==='Rimbun'&&(tier==='high'||tier==='ultra'))o.material.alphaToCoverage=true
   if(/^(?:Rimbun|Pucuk|Pisang|Tunas|Lili|Kelapa)$/.test(o.name))
     surface(o.material,'foliage',a.wear)
 })
 if(tier!=='ultra')distantStreet(group,quality.raceCamera)
 return group
}
