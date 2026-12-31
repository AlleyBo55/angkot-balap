import * as T from 'three'
import {geometry} from '../models.js'
import {raceTexture} from '../raceAssets.js'
import meshes from '../commute-meshes.json'

// The underbone retains the MotorBebek axle frame, including the rear
// contact used by tyreSmoke. All dimensions in metres. Front is -Z.
const front=-.633,rear=.626
const rubber=0,enamel=1,steel=2,glass=3,lamp=4,cloth=5,hat=6
const ink=0x191b22,trim=0x30333a,alloy=0xa2a3a9,dark=0x44474d
const sides=[-1,1],tau=2*Math.PI
const cache=new Map()

// Indexed lofts in one draw per existing instanced batch. Retain part
// boundaries without creating a material group (draw call) per fitting.
export function figureParts(fine){
 const positions=[],colours=[],uv=[],attributes=[],indices=[],parts={}
 const vertex=new T.Color()
 let part='',start=0,base=0,axle=0,lastTint
 // Atlas samples are rectified once in authoring. Hard contours stay
 // in the mesh. Cloth, saddle, tyre and casting patches are luminance.
 function surfaceDetail(tile,across,up){
   let a=Infinity,b=-Infinity,c=Infinity,d=-Infinity
   for(let i=3*base;i<positions.length;i+=3){
     a=Math.min(a,positions[i+across]);b=Math.max(b,positions[i+across])
     c=Math.min(c,positions[i+up]);d=Math.max(d,positions[i+up])
   }
   const [x,y,w,h]=tile
   for(let i=base;i<positions.length/3;i++){
     uv[2*i]=(x+3+(w-6)*(positions[3*i+across]-a)/(b-a||1))/512
     uv[2*i+1]=1-(y+3+(h-6)*(d-positions[3*i+up])/(d-c||1))/512
     for(let k=0;k<3;k++)colours[3*i+k]*=1.62
   }
 }
 function mark(name,wheel=0){
   if(part==='saddle')surfaceDetail([16,392,184,104],2,1)
   if(part==='helmet')surfaceDetail([216,392,160,104],2,1)
   if(part==='jacket')surfaceDetail([392,240,104,128],0,1)
   if(part.startsWith('sleeve'))surfaceDetail([272,144,224,72],2,1)
   if(part.startsWith('leg'))surfaceDetail([216,240,160,128],2,1)
   if(part.endsWith('tyre'))surfaceDetail([16,240,184,128],2,1)
   if(part==='crankcase')surfaceDetail([392,392,104,104],2,1)
   if(part)parts[part]={start,count:indices.length-start,first:base,vertices:positions.length/3-base}
   part=name;axle=wheel;start=indices.length;base=positions.length/3
 }
 function add([x,y,z],colour,finish,u=.005,v=.005){
   positions.push(x,y,z)
   if(lastTint!==colour){
     vertex.setHex(colour)
     lastTint=colour
   }
   colours.push(vertex.r,vertex.g,vertex.b)
   attributes.push(finish,axle)
   uv.push(u,1-v)
 }
 function connect(first,n,steps,closed=true){
   for(let i=0;i<steps;i++)for(let k=0;k<n-(closed?0:1);k++){
     const a=first+i*n+k,b=first+i*n+(k+1)%n
     indices.push(a,b,a+n,b,b+n,a+n)
   }
 }
 function sections(rows,n,colour,finish,point,caps=true){
   const first=positions.length/3
   for(const row of rows)for(let k=0;k<n;k++){
     const t=k*tau/n
     add(point(row,Math.cos(t),Math.sin(t)),colour,finish)
   }
   connect(first,n,rows.length-1)
   if(caps){
     // Independent caps keep the cylindrical normals true at a rim.
     const cap=positions.length/3
     for(const row of [rows[0],rows[rows.length-1]])for(let k=0;k<n;k++){
       const t=k*tau/n
       add(point(row,Math.cos(t),Math.sin(t)),colour,finish)
     }
     const end=cap+n
     for(let i=1;i<n-1;i++)indices.push(cap,cap+i+1,cap+i,end,end+i,end+i+1)
   }
 }
 // Fore/aft stations [z, height, half width, half height, lateral shift].
 // Smooth superellipses give the vinyl, fairings and shoes softened edges.
 function hull(rows,colour,finish=rubber,n=fine?12:8,power=.8){
   const f=x=>Math.sign(x)*Math.abs(x)**power
   sections(rows,n,colour,finish,([z,y,w,h,x=0],a,b)=>[x+w*f(a),y+h*f(b),z])
 }
 function shell(rows,colour,finish=rubber,n=fine?14:8,x=0){
   sections(rows,n,colour,finish,([y,z,w,d],a,b)=>[x+w*a,y,z-d*b])
 }
 function tube(a,b,r,colour,finish=rubber,r2=r,n=fine?8:5){
   const d=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize()
   const u=new T.Vector3(Math.abs(d.x)<.85?1:0,Math.abs(d.x)<.85?0:1,0)
   u.addScaledVector(d,-d.dot(u)).normalize()
   const v=new T.Vector3().crossVectors(d,u)
   sections([[a,r],[b,r2]],n,colour,finish,([[x,y,z],radius],cs,sn)=>
     [x+radius*(u.x*cs+v.x*sn),y+radius*(u.y*cs+v.y*sn),z+radius*(u.z*cs+v.z*sn)])
 }
 function patch(points,colour,finish=rubber,flip=false){
   const first=positions.length/3
   for(const p of points)add(p,colour,finish,p[3],p[4])
   for(let j=1;j<points.length-1;j++)indices.push(first,first+j+Number(flip),first+j+Number(!flip))
 }
 function graphic(points,box,s,finish=enamel,start=0,end=1){
   const [x,y,w,h]=box
   const corners=[[start,1],[start,0],[end,0],[end,1]]
   const mapped=points.map((p,i)=>{
     const [a,b]=corners[i]
     return [...p,(x+2+(w-4)*(s>0?1-a:a))/512,(y+2+(h-4)*b)/512]
   })
   patch(mapped,0xffffff,finish,s<0)
 }
 function rim(z,y,profile,colour,finish){
   sections([...profile,profile[0]],fine?36:18,colour,finish,
     ([x,r],a,b)=>[x,y+r*a,z+r*b],false)
 }
 function build(){
   mark('')
   const geo=new T.BufferGeometry()
   for(const [key,array,width] of [['position',positions,3],['color',colours,3],['uv',uv,2],['surface',attributes,2]])
     geo.setAttribute(key,new T.Float32BufferAttribute(array,width))
   geo.setIndex(indices)
   geo.computeVertexNormals()
   geo.userData={shared:true,parts}
   return geo
 }
 return {fine,mark,hull,shell,tube,patch,graphic,rim,build}
}

function runningGear(g,step=false){
 const {fine,mark,tube,rim,hull,shell}=g
 for(const z of [front,rear]){
   const fore=z===front,id=fore?'front':'rear'
   const r=step?(fore?.25:.259):(fore?.279:.288),w=fore?.035:.041
   const lip=step?.18:.222
   const pivot=step?0:z
   mark(id+' tyre',pivot)
   rim(z,r,[[-w,lip],[-w,r-.028],[-w*.63,r-.005],[0,r],[w*.63,r-.005],[w,r-.028],[w,lip]],0x1c1c21,rubber)
   mark(id+' rim',pivot)
   rim(z,r,[[-.031,lip-.019],[-.037,lip-.003],[-.037,lip+.004],[.037,lip+.004],[.037,lip-.007],[.031,lip-.019]],0x474950,steel)
   for(let i=0;i<5;i++){
     const a=i*tau/5
     const spoke=(radius,bend)=>[0,r+radius*Math.cos(a+bend),z+radius*Math.sin(a+bend)]
     if(step)tube(spoke(.037,.11),spoke(lip-.01,.32),.009,dark,steel,.007,4)
     tube(spoke(.026,0),spoke(lip-.01,.136),.019,0x454853,steel,.012,fine?6:4)
   }
   tube([-.051,r,z],[.051,r,z],fore?.045:.076,dark,steel,fore?.045:.076,fine?16:9)
   if(fine){
     mark(id+' disc',pivot)
     rim(z,r,[[.035,.048],[.035,.113],[.042,.113],[.042,.048]],0xb1b0ac,steel)
     for(let i=0;i<16;i++){
       const a=i*tau/16
       const p=b=>[.0427,r+.096*Math.cos(a+b),z+.096*Math.sin(a+b)]
       const [x,y,d]=p(0)
       g.patch([[x,y-.005,d],[x,y,d+.005],[x,y+.005,d],[x,y,d-.005]],trim,rubber,true)
     }
   }
   mark(id+' axle')
   tube([-.096,r,z],[.096,r,z],.021,alloy,steel)
 }
 mark('contact')
 for(const z of [front,rear])shell([[.002,z,.05,.128],[.003,z,.057,.142]],0x151616,rubber,14)
 mark('front fender')
 if(step)hull([[-.904,.412,.034,.011],[-.832,.494,.059,.016],[-.707,.547,.088,.023],[-.555,.538,.094,.025],[-.459,.436,.062,.031]],0xe8e8ed,hat)
 else hull([[-.934,.465,.026,.006],[-.89,.515,.061,.012],[-.755,.579,.073,.015],
   [-.65,.594,.079,.012],[-.56,.578,.081,.017],[-.485,.531,.078,.018],[-.39,.405,.06,.014]],0x2c303a,enamel)
 for(const s of sides){
   mark('fork '+s)
   tube([s*.074,step?.234:.259,front-.007],[s*.074,.535,-.571],.025,alloy,steel)
   tube([s*.074,.536,-.571],[s*.074,.815,-.499],.019,0xc6c7c7,steel)
   tube([s*.074,.507,-.577],[s*.074,.547,-.568],.027,ink)
   mark('swingarm '+s)
   tube([s*.077,step?.258:.271,.646],[s*.094,.286,.08],.034,dark,steel)
   tube([s*.083,.288,.58],[s*.103,.67,.47],.027,alloy,steel)
   if(fine)for(let i=0;i<9;i++){
     const p=h=>[s*.095,.404+h,.548-h*.29]
     tube(p(i*.023),p(i*.023+.01),.036,trim,steel)
   }
 }
 mark('exhaust')
 tube([.091,step?.162:.244,step?.066:-.13],[.145,.165,.23],.019,dark,steel)
 tube([.145,.165,.23],[.158,.218,.32],.019,dark,steel)
 tube([.158,.218,.32],[.169,.372,.82],.042,trim,steel,.071)
 tube([.169,.372,.82],[.17,.39,.87],.071,alloy,steel,.055)
 tube([.17,.39,.87],[.17,.393,.877],.03,ink)
 hull([[.368,.238,.006,.016,.201],[.462,.272,.019,.048,.206],[.765,.366,.019,.049,.215],[.799,.39,.008,.032,.215]],alloy,steel)
}

function underbone(g){
 const {mark,hull,tube,shell}=g
 const paint=0x292f39
 mark('crankcase')
 hull([[-.244,.265,.078,.054],[-.142,.256,.12,.087],[.043,.279,.14,.113],[.154,.271,.113,.074]],dark,steel)
 tube([-.143,.28,.041],[.147,.28,.041],.092,0x696a6b,steel,.092,12)
 mark('spine')
 hull([[-.519,.626,.098,.112],[-.422,.516,.12,.147],[-.278,.397,.109,.146],
   [-.129,.365,.112,.129],[.043,.461,.111,.203],[.165,.536,.138,.17],[.326,.624,.127,.11]],ink)
 mark('nose')
 shell([[.34,-.35,.074,.064],[.524,-.445,.117,.103],[.616,-.492,.134,.113],
   [.693,-.544,.183,.131],[.792,-.516,.194,.128],[.867,-.483,.173,.117],[.902,-.466,.117,.077]],paint,enamel)
 mark('side covers')
 const covers=[[-.125,.568,.089,.06],[-.045,.549,.118,.149],[.081,.545,.134,.181],[.26,.617,.16,.141],
  [.51,.692,.154,.102],[.679,.763,.129,.093],[.81,.791,.099,.064],[.816,.813,.063,.023]]
 hull(covers,paint,enamel,12)
 for(const s of sides){
   const point=(x,y,z)=>[s*x,y,z]
   mark('front shroud '+s)
   hull([[-.57,.721,.043,.061,s*.102],[-.465,.679,.054,.111,s*.134],
     [-.367,.559,.048,.135,s*.128],[-.256,.429,.041,.135,s*.114],[-.185,.353,.032,.081,s*.09]],paint,enamel)
   const shroud=(x,y,w,h,z,k)=>point(x+.002+w*Math.cos(tau/12)**.8,y+k*h*.5**.8,z)
   const a=k=>shroud(.134,.679,.054,.111,-.465,k)
   const b=k=>shroud(.128,.559,.048,.135,-.367,k)
   const center=[point(.19,.679,-.465),point(.178,.559,-.367)]
   g.graphic([a(-1),center[0],center[1],b(-1)],[352,68,144,52],s)
   g.graphic([center[0],a(1),b(1),center[1]],[352,16,144,52],s)
   mark('front lens '+s)
   g.graphic([point(.012,.702,-.682),point(.045,.744,-.686),point(.177,.798,-.602),
     point(.137,.704,-.666)],[16,144,240,72],-1,lamp)
   tube(point(.145,.719,-.659),point(.18,.794,-.6),.009,0xff8d15,lamp,.012)
   mark('footrest '+s)
   tube(point(.087,.211,-.109),point(.253,.211,-.109),.02,ink)
   tube(point(.144,.404,.195),point(.15,.364,.406),.021,alloy,steel)
   tube(point(.15,.364,.406),point(.147,.464,.419),.021,alloy,steel)
   tube(point(.15,.424,.408),point(.118,.565,.352),.024,alloy,steel)
   mark('flank inlay '+s)
   // Use the actual hull meridians. The decal follows the rolled
   // shoulder without crossing the turn or mirroring the 125 mark.
   function panel(i,k){
     const [z,y,w,h]=covers[i],t=k*tau/12
     return point(.0015+w*Math.cos(t)**.8,y+Math.sign(k)*h*Math.abs(Math.sin(t))**.8,z)
   }
   for(let i=2;i<5;i++)for(let j=-1;j<1;j++){
     const u0=(covers[i][0]-.081)/.598,u1=(covers[i+1][0]-.081)/.598
     g.graphic([panel(i,j),panel(i,j+1),panel(i+1,j+1),panel(i+1,j)],
       [16,16-52*j,320,52],s,enamel,u0,u1)
   }
 }
 mark('saddle')
 hull([[-.121,.741,.084,.019],[-.065,.752,.123,.037],[.044,.75,.143,.048],[.174,.765,.153,.047],
  [.337,.814,.164,.047],[.546,.854,.168,.046],[.681,.87,.146,.036],[.721,.867,.101,.022]],0x1e2025)
 mark('tail lamp')
 hull([[.774,.785,.129,.04],[.813,.795,.123,.041],[.839,.811,.109,.036],[.858,.825,.074,.017]],0xe31d0c,lamp)
 for(const s of sides){
   mark('rear signal '+s)
   tube([.102*s,.791,.811],[.122*s,.793,.837],.017,0xff801c,lamp)
 }
 mark('rear shield')
 hull([[.741,.715,.043,.026],[.832,.68,.076,.032],[.938,.53,.074,.027],[.975,.454,.046,.012]],ink)
 hull([[.904,.592,.101,.05],[.931,.583,.101,.047]],trim)
 mark('grab rail')
 for(const s of sides){
   tube([s*.126,.766,.493],[s*.164,.801,.584],.018,trim)
   tube([s*.164,.801,.584],[s*.164,.889,.701],.018,trim)
   tube([s*.164,.889,.701],[s*.116,.898,.81],.018,trim)
 }
 tube([-.116,.898,.81],[.116,.898,.81],.019,trim)
 mark('instruments')
 tube([0,.828,-.47],[0,1.054,-.424],.064,ink)
 shell([[.918,-.49,.088,.093],[.988,-.487,.169,.122],[1.047,-.467,.19,.117],[1.093,-.473,.126,.093]],paint,enamel)
 g.graphic([[-.055,.954,-.61],[-.119,1.06,-.607],[.119,1.06,-.607],[.055,.954,-.61]],
   [16,144,240,72],1,lamp)
}

function bars(g){
 const {mark,tube,hull}=g
 for(const s of sides){
   mark('bars '+s)
   tube([0,1.016,-.461],[s*.232,1.008,-.434],.021,trim,steel)
   tube([s*.224,1.008,-.434],[s*.343,1.008,-.434],.017,ink)
   tube([s*.34,1.008,-.434],[s*.349,1.008,-.434],.018,alloy,steel)
   tube([s*.219,1.009,-.45],[s*.254,1,-.501],.013,trim)
   tube([s*.254,1,-.501],[s*.342,.996,-.502],.006,alloy,steel)
   mark('mirror '+s)
   tube([s*.205,1.005,-.449],[s*.215,1.147,-.465],.01,ink)
   tube([s*.215,1.147,-.465],[s*.311,1.193,-.49],.009,trim)
   hull([[-.521,1.2,.037,.021,s*.337],[-.509,1.204,.067,.039,s*.34],
     [-.475,1.206,.071,.041,s*.341],[-.468,1.206,.069,.039,s*.341]],ink)
   hull([[-.469,1.206,.061,.034,s*.341],[-.465,1.206,.061,.034,s*.341]],0x8297a2,glass)
 }
}

function rider(g,stopped){
 const {fine,mark,hull,shell,tube}=g
 const green=0x099b78,denim=0x242c35
 mark('jeans')
 shell([[.775,.082,.113,.074],[.827,.095,.178,.138],[.916,.091,.158,.11]],denim,cloth)
 mark('jacket')
 shell([[.852,.089,.167,.124],[.881,.082,.182,.132],[.913,.076,.192,.141],
   [.953,.071,.184,.14],[1.063,.036,.172,.141],[1.155,-.009,.195,.148],
   [1.229,-.038,.214,.137],[1.282,-.058,.211,.113],[1.319,-.071,.106,.084]],ink,cloth)
 shell([[.852,.089,.173,.131],[.892,.08,.188,.139]],trim,cloth)
 tube([0,1.287,-.059],[0,1.407,-.085],.091,trim,cloth)
 for(const s of sides){
   const p=(x,y,z)=>[s*x,y,z]
   mark('sleeve '+s)
   const shoulder=p(.192,1.244,-.04),elbow=p(.269,1.058,-.184)
   tube(shoulder,elbow,.073,green,cloth,.065)
   shell([[1.185,-.082,.079,.08],[1.239,-.054,.089,.083],[1.281,-.051,.069,.066],[1.305,-.049,.037,.042]],green,cloth,10,s*.194)
   tube(p(.22,1.185,-.085),p(.236,1.147,-.113),.082,0xb4d3cd,cloth,.079)
   hull([[-.36,1.016,.046,.046,.28*s],[-.332,1.021,.054,.054,.28*s],[-.301,1.027,.059,.057,.28*s],[-.247,1.04,.062,.063,.275*s],
     [-.184,1.055,.071,.071,.27*s],[-.154,1.067,.067,.066,.26*s],[-.128,1.078,.052,.054,.253*s]],green,cloth)
   mark('cuff '+s)
   hull([[-.395,1.012,.043,.041,.28*s],[-.388,1.013,.05,.049,.28*s],
     [-.351,1.017,.055,.055,.28*s],[-.343,1.018,.054,.054,.28*s]],ink,cloth)
   mark('glove '+s)
   hull([[-.464,1.028,.037,.015,s*.282],[-.437,1.041,.047,.017,s*.282],[-.405,1.031,.046,.023,s*.28],
     [-.379,1.02,.04,.033,s*.28],[-.371,1.017,.031,.031,s*.28]],0x272a31,cloth)
   tube(p(.252,1.015,-.39),p(.253,.982,-.424),.016,ink,cloth,.014)
   const n=fine?4:1
   for(let i=0;i<n;i++){
     const x=n===1?.282:.25+i*.021,r=n===1?.023:.011
     tube(p(x,1.034,-.452),p(x,1.003,-.461),r,0x353742,cloth,r*.91,6)
     tube(p(x,1.003,-.461),p(x,.984,-.44),r*.91,ink,cloth,r*.84,6)
   }
 }
 mark('helmet')
 const shade=stopped?0x24ad64:0xf38c3c
 shell([[1.333,-.11,.104,.105],[1.356,-.117,.133,.138],[1.439,-.119,.149,.163],
   [1.523,-.119,.153,.168],[1.577,-.112,.142,.151],[1.621,-.106,.107,.118],
   [1.643,-.101,.063,.071],[1.651,-.1,.023,.023]],shade,hat,fine?20:10)
 shell([[1.331,-.11,.104,.11],[1.354,-.117,.136,.14]],ink)
 mark('visor')
 const steps=fine?16:8
 for(let i=0;i<steps;i++){
   const edge=(j,h)=>{
     const a=(j/steps-.5)*2.91
     return [Math.sin(a)*(.16-h*.006),1.399+h*.143+.048*(1-Math.cos(a))*(1-h),-.131-Math.cos(a)*(.167-h*.004)]
   }
   g.patch([edge(i,0),edge(i,1),edge(i+1,1),edge(i+1,0)],0x172732,glass)
   if(fine)tube(edge(i,1),edge(i+1,1),.005,ink,rubber,.005,5)
 }
 for(const s of sides){
   tube([s*.143,1.491,-.158],[s*.163,1.491,-.158],.027,ink)
   tube([s*.162,1.491,-.158],[s*.166,1.491,-.158],.013,dark,steel)
 }
 for(const s of [1,-1]){
   const down=stopped&&s===-1
   const x=s*(down?.256:.211),y=down?0:.231,z=down?-.005:-.09
   const knee=down?[s*.221,.469,-.041]:[s*.211,.637,-.232]
   mark('leg '+s)
   tube([s*.102,.841,.106],knee,.104,denim,cloth,.078)
   shell([[knee[1]-.05,knee[2]+.005,.073,.068],[knee[1],knee[2],.081,.082],
     [knee[1]+.051,knee[2]+.019,.079,.08],[knee[1]+.092,knee[2]+.057,.058,.058]],denim,cloth,10,knee[0])
   tube(knee,[x,y+.105,z+.027],.074,denim,cloth,.049)
   shell([[y+.083,z+.022,.053,.056],[y+.093,z+.021,.058,.058],[y+.12,z+.019,.059,.06]],0x343b42,cloth,12,x)
   mark('shoe '+s)
   hull([[z-.173,y+.037,.033,.023,x],[z-.141,y+.046,.056,.032,x],[z-.063,y+.049,.059,.034,x],
    [z+.034,y+.062,.056,.052,x],[z+.086,y+.06,.043,.046,x]],0x383638,cloth)
   mark('sole '+s)
   hull([[z-.174,y+.015,.036,.011,x],[z-.138,y+.011,.059,.011,x],[z+.052,y+.011,.059,.011,x],[z+.086,y+.011,.047,.011,x]],0xb3ab94,rubber,8,.49)
 }
}

function fitted(stopped,fine){
 const key=Number(stopped)+Number(fine)*2
 if(cache.has(key))return cache.get(key)
 const g=figureParts(fine)
 runningGear(g);underbone(g);bars(g);rider(g,stopped)
 const geo=g.build()
 cache.set(key,geo)
 return geo
}

// One odometer per existing traffic instance. The lit surface and the
// depth pass use identical tyre rotations and the same simulation clock.
function rolling(material,odometer,depth=false){
 material.customProgramCacheKey=()=>depth?'bebek-depth':'bebek-road'
 material.onBeforeCompile=shader=>{
   shader.uniforms.distanceDriven={value:odometer}
   const head=`
     attribute vec2 surface;
     uniform float distanceDriven[24];
     varying float vFinish;
     mat2 tyreTurn(){
       float radius=surface.y<0.0?.279:.288;
       #ifdef USE_INSTANCING
         float angle=-distanceDriven[gl_InstanceID]/radius;
       #else
         float angle=-distanceDriven[0]/radius;
       #endif
       float c=cos(angle),s=sin(angle);
       return mat2(c,s,-s,c);
     }
   `
   shader.vertexShader=head+shader.vertexShader
    .replace('#include <beginnormal_vertex>',`
      #include <beginnormal_vertex>
      if(surface.y!=0.0)objectNormal.yz=tyreTurn()*objectNormal.yz;
    `)
    .replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vFinish=surface.x;
      if(surface.y!=0.0){
        vec2 hub=vec2(surface.y<0.0?.279:.288,surface.y);
        transformed.yz=hub+tyreTurn()*(position.yz-hub);
      }
    `)
   if(depth)return
   shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',`
     #include <color_vertex>
     if(surface.x<5.5)vColor.rgb=color;
   `)
   shader.fragmentShader='varying float vFinish;\n'+shader.fragmentShader
    .replace('#include <map_fragment>',`
      #ifdef USE_MAP
        vec3 detail=texture2D(map,vMapUv).rgb;
        if(vMapUv.x>.02){
          if((vFinish>5.5&&vMapUv.y<.74)||(vFinish>1.5&&vFinish<2.5))detail=mix(vec3(.59),detail,.34);
          diffuseColor.rgb*=detail;
        }
      #endif
    `)
    .replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=vFinish<.5?.77:vFinish<1.5?.28:vFinish<2.5?.36:vFinish<3.5?.09:vFinish<4.5?.24:vFinish<5.5?.87:.22;
    `)
    .replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      metalnessFactor=(vFinish>1.5&&vFinish<2.5)?.7:0.;
    `)
    .replace('#include <opaque_fragment>',`
      if(vFinish>3.5&&vFinish<4.5)outgoingLight+=diffuseColor.rgb*.76;
      #include <opaque_fragment>
    `)
 }
}
// Preserve the distant Blender pack. Match the close colour groups and
// the two axle heights so a cut never produces an extra moving light.
function distant(stopped){
 const key=stopped?'parked':'stream'
 if(cache.has(key))return cache.get(key)
 const geo=geometry('MotorBebek',meshes).clone()
 if(stopped){
   const leg=geometry('Tumpuan',meshes)
   for(const key of ['position','normal']){
     const target=geo.attributes[key].array,src=leg.attributes[key].array
     target.set(src,target.length-src.length)
   }
 }
 const {position:p,color:c}=geo.attributes
 const surface=new T.Float32BufferAttribute(new Float32Array(p.count*2),2)
 const uv=new T.Float32BufferAttribute(new Float32Array(p.count*2).fill(.005),2)
 const swatch=new T.Color()
 for(let i=0;i<p.count;i++){
   const code=swatch.fromBufferAttribute(c,i).getHex()
   const wheel=i<252?front:i<464?rear:0
   if(wheel){
     const r=wheel===front?.279:.288
     p.setY(i,p.getY(i)*r/.275)
     p.setZ(i,wheel+(p.getZ(i)-wheel)*r/.275)
   }
   let mat=wheel?steel:rubber
   if(c.getX(i)===1)mat=lamp
   else if(code===0x19bd58){
     mat=hat
     swatch.setHex(stopped?0x24ad64:0xf38c3c)
   }else if(code===0x079546)swatch.setHex(i<1582?ink:0x099b78)
   else if(code===0x89c0c9)swatch.setHex(0xc32528)
   else if(code===0x995e42)swatch.setHex(trim)
   c.setXYZ(i,swatch.r,swatch.g,swatch.b)
   surface.setXY(i,mat,wheel)
 }
 geo.setAttribute('surface',surface)
 geo.setAttribute('uv',uv)
 geo.userData.shared=true
 cache.set(key,geo)
 return geo
}

let sheet
export function bikeTexture(){
 if(!sheet&&typeof window!=='undefined'){
   sheet=raceTexture('/art/angkot-bike.webp')
   sheet.colorSpace=T.SRGBColorSpace
   sheet.anisotropy=4
 }
 return sheet||null
}
export function bikeFinish(mesh,stopped=false){
 const odometer=new Float32Array(24)
 mesh.userData.roll=(i,d)=>{odometer[i]=d}
 const setDetail=d=>{
   const next=d<20?fitted(stopped,true):d<54?fitted(stopped,false):distant(stopped)
   if(mesh.geometry!==next)mesh.geometry=next
 }
 mesh.userData.bikeDetail=setDetail
 mesh.userData.surface=(gap,v,d)=>{
   odometer[0]=d
   setDetail(Math.abs(gap))
 }
 setDetail(0)
 mesh.material.dispose()
 const paint=mesh.material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,map:bikeTexture()})
 rolling(paint,odometer)
 if(!stopped){
   const shadow=mesh.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
   rolling(shadow,odometer,true)
   paint.addEventListener('dispose',()=>shadow.dispose())
 }
}

// Keep the call count stable. A commuter batch is 120 metres long, so
// choose its resolution by the closest rider, not the district origin.
export function bikeDistances(group,camera){
 if(!camera)return
 const bikes=group.children.filter(m=>m.userData.bikeDetail)
 if(!bikes.length)return
 const update=group.userData.commute
 group.userData.commute=t=>{
   update?.(t)
   const p=camera.position
   for(const mesh of bikes){
     const a=mesh.instanceMatrix.array
     let d2=Infinity
     for(let i=0;i<mesh.count;i++){
       const offset=i*16+12,dx=a[offset]-p.x,dz=a[offset+2]-p.z
       d2=Math.min(d2,dx*dx+dz*dz)
     }
     mesh.userData.bikeDetail(Math.sqrt(d2))
   }
 }
}


// White step-through in the shop forecourts. Keep both the parked and
// occupied version in the same reference frame as the traffic rig.
function stepThrough(g,occupied){
 const {mark,hull,tube,shell,patch}=g
 const white=0xececea,blue=0x307db4
 mark('floor')
 hull([[-.479,.313,.115,.078],[-.388,.25,.189,.102],[-.295,.196,.234,.035],
   [.014,.196,.239,.035],[.173,.228,.195,.059],[.345,.371,.157,.063]],ink)
 mark('inner cover')
 hull([[-.091,.666,.088,.065],[-.017,.549,.143,.167],[.04,.46,.147,.222],[.091,.48,.167,.232],
   [.238,.512,.185,.233],[.442,.648,.154,.125],[.62,.706,.125,.089]],trim)
 mark('transmission')
 hull([[.078,.267,.093,.078],[.2,.27,.152,.114],[.361,.262,.137,.097]],dark,steel)
 hull([[.158,.262,.027,.054,-.132],[.276,.276,.062,.094,-.133],
   [.473,.268,.059,.067,-.132],[.666,.263,.055,.084,-.115],[.728,.26,.03,.052,-.113]],dark,steel)
 hull([[.249,.341,.028,.035,-.136],[.374,.411,.052,.071,-.127],[.564,.433,.053,.059,-.121],[.688,.416,.036,.037,-.121]],ink)
 mark('saddle')
 hull([[-.108,.733,.058,.027],[-.065,.742,.13,.047],[.046,.748,.153,.052],
   [.205,.772,.17,.056],[.393,.817,.18,.052],[.608,.862,.151,.048],[.683,.856,.112,.037]],0x232328)
 mark('undertray')
 hull([[-.071,.65,.114,.051],[.043,.615,.15,.07],[.19,.62,.162,.087],
   [.441,.687,.171,.078],[.68,.768,.133,.068],[.813,.823,.071,.031]],trim)
 mark('tail lens')
 hull([[.678,.766,.148,.031],[.759,.778,.101,.042],[.816,.791,.062,.032]],0xb82412,glass)
 mark('rear fender')
 hull([[.651,.699,.076,.078],[.792,.626,.073,.065],[.958,.389,.046,.024]],ink)
 hull([[.87,.565,.113,.058],[.895,.555,.115,.059]],trim)
 mark('steering')
 shell([[.218,-.416,.126,.102],[.389,-.446,.128,.106],[.576,-.485,.157,.129],
   [.753,-.509,.171,.141],[.834,-.527,.154,.128],[.902,-.506,.107,.084]],ink)
 tube([0,.784,-.505],[0,1.01,-.449],.052,trim)
 mark('fairing')
 // The headlamps share the actual lower edge of the fairing. The
 // trailing apex joins the handlebar cowl either side of the steering tube.
 const nose=[[0,.678,-.815],[.102,.749,-.764],[.153,.814,-.678],[.18,.873,-.533],[.141,.862,-.397]]
 const ridge=[[0,.69,-.811],[0,.799,-.754],[0,.872,-.658],[0,.9,-.538],[0,.864,-.403]]
 const led=[[0,.67,-.813],[.103,.713,-.76],[.151,.774,-.668],[.185,.847,-.535],[.143,.846,-.403]]
 const under=[[0,.632,-.756],[.091,.642,-.713],[.137,.669,-.628],[.152,.747,-.512],[.135,.727,-.404]]
 for(const s of sides){
   const p=(x,y,z)=>[s*x,y,z]
   const at=(row,i)=>p(...row[i])
   const join=(a,b,i,c,m)=>patch([at(a,i),at(a,i+1),at(b,i+1),at(b,i)],c,m,s<0)
   mark('front fairing '+s)
   for(let i=0;i<4;i++){
     join(ridge,nose,i,white,hat)
     join(nose,led,i,0x41637a,glass)
     join(led,under,i,white,hat)
     const a=at(under,i),b=at(under,i+1)
     patch([a,b,[0,b[1]-.019,b[2]+.029],[0,a[1]-.019,a[2]+.029]],ink)
   }
   patch([at(under,4),at(led,4),at(nose,4),at(ridge,4),[0,.727,-.404]],trim)
   mark('lens '+s)
   g.graphic([p(.005,.629,-.786),p(.005,.663,-.814),p(.139,.712,-.742),p(.089,.645,-.745)],
     [16,144,240,72],s,glass)
   tube(p(.012,.664,-.814),p(.133,.708,-.744),.003,0xb9d5e0,glass,.005,6)
   patch([p(.005,.629,-.786),p(.089,.645,-.745),p(.092,.632,-.728),p(.012,.62,-.747)],ink,rubber,s<0)
   mark('leg shield '+s)
   hull([[-.657,.609,.018,.033,s*.114],[-.535,.606,.049,.099,s*.148],[-.457,.565,.049,.163,s*.15],
     [-.395,.57,.043,.188,s*.149],[-.328,.626,.032,.133,s*.139]],white,hat)
   mark('front trim '+s)
   patch([p(.165,.628,-.611),p(.203,.656,-.527),p(.195,.704,-.4),p(.199,.669,-.467)],blue,enamel,s<0)
   mark('maker '+s)
   g.graphic([p(.204,.57,-.501),p(.204,.601,-.501),p(.198,.635,-.381),p(.198,.604,-.381)],
     [352,16,144,104],s,hat)
   mark('tail panel '+s)
   const tail=[[.086,.461,.528,.16],[.219,.537,.674,.19],[.429,.639,.766,.193],[.604,.726,.819,.171],[.766,.815,.868,.098]]
   function atTail(i,h){
     const [z,y,top,x]=tail[i]
     return p(x,h?top:y,z)
   }
   for(let i=0;i<tail.length-1;i++){
     const a=atTail(i,0),b=atTail(i,1),c=atTail(i+1,1),e=atTail(i+1,0)
     patch([a,b,c,e],white,hat,s<0)
     patch([b,p(.06,b[1]-.008,b[2]),p(.06,c[1]-.008,c[2]),c],trim,rubber,s<0)
     patch([a,e,p(.063,e[1]-.009,e[2]),p(.063,a[1]-.009,a[2])],ink,rubber,s<0)
   }
   patch([p(.161,.488,.086),p(.193,.62,.219),p(.193,.674,.219)],blue,enamel,s<0)
   patch([p(.193,.62,.219),p(.193,.674,.219),p(.196,.766,.429),p(.196,.745,.429)],blue,enamel,s<0)
   patch([p(.196,.745,.429),p(.196,.766,.429),p(.174,.815,.604)],blue,enamel,s<0)
   patch([atTail(4,0),atTail(4,1),p(.015,.851,.788),p(.015,.804,.788)],trim,rubber,s<0)
   patch([atTail(0,0),atTail(0,1),p(.111,.524,.069),p(.111,.451,.069)],ink,rubber,s>0)
   mark('wordmark '+s)
   g.graphic([p(.194,.583,.232),p(.194,.63,.232),p(.197,.722,.424),p(.197,.675,.424)],
     [16,16,320,104],s,hat)
   tube(p(.153,.771,.521),p(.158,.883,.702),.017,trim)
   tube(p(.158,.883,.702),p(.095,.911,.788),.017,trim)
   mark('sill '+s)
   tube(p(.219,.211,-.282),p(.224,.211,.061),.016,trim)
 }
 tube([-.095,.911,.788],[.095,.911,.788],.016,trim)
 mark('dash')
 shell([[.921,-.467,.089,.079],[.982,-.466,.179,.105],[1.043,-.455,.174,.105],[1.086,-.462,.109,.069]],white,hat)
 patch([[-.111,1.049,-.573],[0,.934,-.577],[.111,1.049,-.573],[0,1.086,-.55]],trim,enamel)
 if(!occupied){
   mark('stand')
   for(const s of sides)tube([s*.099,.196,.195],[s*.137,.011,.281],.014,dark,steel)
   tube([-.201,.013,.284],[.144,.013,.284],.013,dark,steel)
 }
}

function parkedGeometry(occupied,fine){
 const key='scooter'+occupied+fine
 if(cache.has(key))return cache.get(key)
 const g=figureParts(fine)
 runningGear(g,true)
 stepThrough(g,occupied)
 bars(g)
 if(occupied){
   rider(g,true)
   for(const s of sides){
     g.mark('strap '+s)
     g.tube([s*.122,1.228,.188],[s*.147,1.293,-.038],.023,ink,cloth)
     g.tube([s*.147,1.293,-.038],[s*.124,1.245,-.151],.021,ink,cloth)
     g.tube([s*.124,1.245,-.151],[s*.159,1.088,-.07],.021,ink,cloth)
   }
   g.mark('courier bag')
   g.shell([[.938,.236,.133,.069],[.982,.236,.172,.098],
     [1.234,.143,.18,.096],[1.279,.124,.145,.076]],trim,cloth)
   g.shell([[1.118,.187,.183,.1],[1.158,.17,.183,.1]],0x55ab7d,cloth)
 }
 const geo=g.build()
 cache.set(key,geo)
 return geo
}

let scooterSheet
export function parkedFinish(mesh,occupied=false){
 mesh.userData.bikeDetail=d=>{
   mesh.geometry=parkedGeometry(occupied,d<16)
 }
 mesh.userData.bikeDetail(24)
 if(!scooterSheet&&typeof window!=='undefined'){
   scooterSheet=raceTexture('/art/angkot-scooter.webp')
   scooterSheet.colorSpace=T.SRGBColorSpace
   scooterSheet.anisotropy=4
 }
 mesh.material.dispose()
 const paint=mesh.material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,map:scooterSheet||null})
 rolling(paint,new Float32Array(24))
}
