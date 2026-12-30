import {radiance} from './skyLight.js'
import {stormFront} from './storm.js'
import * as T from 'three'

// Each exposure is authored alongside its fog and wet-road treatment. The
// weather presets affect only the renderer, keeping input replays identical.
// Key light, sky fill, fog colour / density, horizon tint, reflection, wetness.
const atmosphere={
 midnight:[.32,.54,0x14243a,.0102,0x213663,.33,.96],
 rain:[1.83,2.04,0xbeceda,.0083,0xcadfee,.86,.61],
 gloom:[.79,1.37,0x627282,.0118,0x889aae,.57,.81],
 storm:[.89,1.27,0xb5a18b,.0081,0x617087,.52,1],
 hot:[3.38,1.52,0xf5d7b0,.0074,0xffebc4,1.09,0],
 night:[.87,.93,0x162442,.008,0x1c345f,.29,0],
 'night-rain':[.29,.5,0x162b3b,.012,0x2d4164,.28,.98],
 citylight:[1.04,1.19,0x342850,.0078,0x44366a,.44,.18],
 'night-fog':[.78,1.16,0x4a606d,.0178,0x435664,.29,0],
 'night-fog-rain':[.67,1.18,0x42536c,.019,0x253051,.28,.96],
 horror:[.91,.98,0x412132,.0141,0x5b1a2f,.22,0],
 'horror-rain':[.86,1.01,0x312438,.0156,0x552439,.23,1]
}
export function climate(mode){
 const midnight=mode==='midnight'
 const night=midnight||mode==='citylight'||mode.startsWith('night')||mode.startsWith('horror')
 return {night,midnight,storm:mode==='storm',city:midnight||mode==='citylight',mist:mode.includes('fog'),horror:mode.startsWith('horror'),
   wet:atmosphere[mode]?.[6]||0,beams:new T.Vector4(0,0,0,-1),deckHeight:{value:0}}
}

// The upper hemisphere of the panorama spans a full turn. Its sun sits
// at u=.600 and 43 degrees above the horizon. Orient the sky and shadows
// once in world space, including when seen in a car's rear window.
export const sunPosition=new T.Vector3(-33,50.5,-43)
const turn=.6-Math.atan2(sunPosition.z,sunPosition.x)/(2*Math.PI)
function skyline(sky,scene,air,cloud){
 sky.frustumCulled=false
 sky.material.onBeforeCompile=shader=>{
   shader.uniforms.mistColor={value:scene.fog.color}
   shader.uniforms.overcast={value:cloud}
   shader.uniforms.moonlight={value:new T.Color(air.horror?0xff5035:air.city?0xffc779:0xcfe6ff)}
   shader.vertexShader='varying vec3 skyRay;\n'+shader.vertexShader.replace('#include <project_vertex>',`
     skyRay=position;
     vec4 mvPosition=vec4(mat3(viewMatrix)*skyRay,1.);
     vec4 clip=projectionMatrix*mvPosition;
     gl_Position=clip.xyww;
   `)
   shader.fragmentShader='varying vec3 skyRay; uniform vec3 mistColor, moonlight; uniform float overcast;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
     vec3 ray=normalize(skyRay);
     vec2 uv=vec2(atan(ray.z,ray.x)/6.2831853+${turn},asin(clamp(ray.y,0.,1.))*.63661977);
     // A branch cut in atan must not select a coarse mip at the seam.
     vec2 dx=dFdx(uv),dy=dFdy(uv);
     dx.x-=round(dx.x);
     dy.x-=round(dy.x);
     vec3 cloudBank=${radiance};
     float height=smoothstep(.002,.19,ray.y);
     ${air.night?`
       vec3 offset=ray-normalize(vec3(.91,.282,.31));
       float halo=dot(offset,offset);
       float moon=1.25*(1.-smoothstep(.00012,.00018,halo))+.12/(1.+halo*315.);
       vec3 clouds=diffuseColor.rgb*min(1.,cloudBank.g)*.48;
       diffuseColor.rgb=mix(mistColor,clouds,height*(1.-overcast*.81));
       diffuseColor.rgb+=moonlight*moon*(1.-overcast);
     `:`
       // The wet presets have a diffuse ceiling, even around the solar disc.
       cloudBank=min(cloudBank,vec3(mix(32.,1.12,smoothstep(.0,.56,overcast))));
       vec3 clouds=cloudBank*diffuseColor.rgb*vec3(1.39,1.68,2.04);
       clouds=mix(clouds,diffuseColor.rgb*cloudBank.g,overcast);
       diffuseColor.rgb=mix(mistColor,clouds,height*(1.-overcast*.69));
     `}
   `)
 }
 sky.material.customProgramCacheKey=()=>air.night?'night-cloud':'day-cloud'
}

// One camera-local volume. Each seed recycles in a world-aligned 24 m
// cell, with the same wind and no CPU particle updates. Depth testing
// stops rain from showing through the van, buildings and asphalt.
function shower(tier,heavy,air){
 const low=tier==='low'
 const count=heavy?(low?620:tier==='balanced'?1220:2160):(low?520:tier==='balanced'?1100:1900)
 const seeds=new Float32Array(count*3)
 let n=2194
 for(let i=0;i<seeds.length;i++)seeds[i]=(n=Math.imul(n,1664525)+1013904223>>>0)/4294967296
 const g=new T.InstancedBufferGeometry()
 g.setIndex([0,1,2,0,2,3])
 g.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,1,1,0,-1,1,0],3))
 g.setAttribute('seed',new T.InstancedBufferAttribute(seeds,3))
 g.instanceCount=count
 const uniforms={clock:{value:0},speed:{value:0},gust:{value:heavy?1.73:1},visibility:{value:air.night?.72:1},
   deckHeight:air.deckHeight,headlamps:{value:air.beams},resolution:{value:new T.Vector2(1280,720)}}
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,uniforms,
   vertexShader:`
    attribute vec3 seed;
    uniform float clock,speed,gust,visibility,deckHeight;
    uniform vec4 headlamps;
    uniform vec2 resolution;
    varying float strength,edge,axial,litDrop;
    void main(){
     float layer=mod(float(gl_InstanceID),4.);
     float spread=layer<1.?14.:layer<3.?28.:53.;
     vec3 cell=vec3(spread,9.+.12*spread,spread);
     vec3 wind=vec3(1.6*gust+max(0.,gust-1.)*3.7,-12.-4.*seed.z,-.6)*gust;
     // Recycle horizontally around the eye, but let each drop reach
     // the street even when the chase camera lifts under braking.
     vec3 corner=vec3(cameraPosition.x-.5*spread,deckHeight-.05,cameraPosition.z-.5*spread);
     vec3 drop=corner+mod(seed*cell+wind*clock-corner,cell);
     vec3 offset=drop-cameraPosition;
     vec3 eye=(viewMatrix*vec4(drop,1.)).xyz;
     float z=-eye.z;
     vec2 delta=drop.xz-headlamps.xy;
     float ahead=dot(delta,headlamps.zw);
     float across=abs(dot(delta,vec2(-headlamps.w,headlamps.z)));
     float lit=smoothstep(1.9,3.1,ahead)*(1.-smoothstep(1.,2.5,across));
     lit*=1.-smoothstep(.75,1.78,drop.y-deckHeight);
     strength=(.13+.31*seed.x+.24*lit)*smoothstep(.85,3.2,z)*(1.-smoothstep(.28*spread,.5*spread,length(offset)));
     axial=position.y;
     litDrop=lit;
     strength*=visibility*(.58+.42*seed.z);
     eye-=position.y*(mat3(viewMatrix)*wind*(.011+seed.x*.007)+vec3(0.,0.,speed*.012));
     edge=position.x;
     // Preserve the projected energy of subpixel drops. Two covered pixels
     // keep fine streaks from turning into dotted lines at lower resolution.
     float radius=.004+.00072*max(z,0.);
     float width=max(radius,-2.*eye.z/(projectionMatrix[0][0]*resolution.x));
     strength*=radius/width;
     eye.x+=edge*width;
     gl_Position=projectionMatrix*vec4(eye,1.);
    }`,
   fragmentShader:`
    varying float strength,edge,axial,litDrop;
    void main(){
      // A refractive head catches the lamps. Its shutter trail narrows
      // towards the tail instead of ending in a square cap.
      float head=1.-smoothstep(0.,.24,abs(axial-.16));
      float width=.62+.35*head-.23*axial;
      float rim=(1.-smoothstep(.0,width,abs(edge)))*smoothstep(.0,.09,axial);
      float energy=(1.32+.67*head)*(1.-smoothstep(.23,1.,axial));
      vec3 light=mix(vec3(.65,.8,.95),vec3(1.,.88,.67),litDrop);
      gl_FragColor=vec4(light,strength*energy*rim);
    }
   `})
 const rain=new T.Mesh(g,m)
 rain.name='Hujan'
 rain.frustumCulled=false
 rain.renderOrder=5
 rain.onBeforeRender=renderer=>renderer.getDrawingBufferSize(uniforms.resolution.value)
 // The live body reflection cameras keep their default layer mask.
 rain.layers.set(1)
 rain.userData.maxDrops=count
 return rain
}

export function weatherRig(scene,camera,sun,sky,quality,mode,reduce){
 const spec=atmosphere[mode]
 const hot=mode==='hot',air=quality.climate??climate(mode)
 if(mode!=='storm')skyline(sky,scene,air,air.mist?.94:air.wet>.5?(mode==='rain'?.57:.84):air.night?.09:0)
 if(!spec)return null
 const [power,ambient,color,density,tint,env]=spec
 sun.intensity=power
 sun.color.setHex(air.horror?0xff674e:air.midnight?0x9fcfff:air.night?0x93bbff:hot?0xffdab0:0xeaf3ff)
 sun.shadow.intensity=hot?.96:air.wet?.34:.52
 const fill=scene.children.find(o=>o.isHemisphereLight)
 if(fill){
   fill.intensity=ambient
   fill.color.setHex(air.horror?0x87c7ce:air.midnight?0xa7cbff:air.city?0xd6bcff:air.night?0x93b6e6:hot?0xfff4d7:0xd7e5ef)
   if(air.night)fill.groundColor.setHex(air.midnight?0xb47675:air.city?0xe58c63:0x574a5a)
 }
 scene.fog.color.setHex(color)
 scene.fog.density=Math.max(density,scene.fog.density)
 scene.environmentIntensity=env
 sky.material.color.setHex(tint)
 if(mode==='storm'){
   sun.color.setHex(0xffd1a4)
   if(fill)fill.color.setHex(0xb3cce0)
   air.stormUpdate=stormFront(scene,sky,air,quality,sun,fill,reduce)
 }
 if(air.wet<.5||reduce)return null
 const rain=shower(quality.tier,mode==='storm',air)
 // Streamed districts share this race clock. Scrubbing the route restores
 // the exact same rain and puddle state, including after reversing a seek.
 air.rainClock=rain.material.uniforms.clock
 scene.add(rain)
 camera.layers.enable(1)
 return (t,v)=>{
   rain.material.uniforms.clock.value=t
   rain.material.uniforms.speed.value=v
   rain.geometry.instanceCount=Math.ceil(rain.userData.maxDrops*(quality.scale??1))
 }
}
