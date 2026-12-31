import * as T from 'three'
import {roadFilm} from './vehicleSurfaces.js'

// Dimensions in the original Cabin jig. The cowl stops at the inside of
// the glass, before the shell and cabin get their separate family scales.
// Centre depth, corner setback, height, vinyl colour, edge wear.
const trim={
 van:     [2.133,.097,1.26,0x4b5c61,.73],
 classic: [1.950,.034,1.27,0x814739,.91],
 futura:  [1.934,.043,1.27,0x615754,.82],
 long:    [2.036,.098,1.24,0x884c34,.79],
 kapsul:  [2.168,.116,1.26,0x64645b,.65],
 apv:     [2.025,.082,1.30,0x334c65,.28],
 modern:  [1.889,.082,1.27,0x324963,.32]
}
const VINYL=1,RUBBER=2,METAL=3,PLASTIC=4,CARD=5,SCREEN=6,CASH=7,GLASS=8
const fittingCache=new Map()

// The illumination pass scales each swatch uniformly. Channel ratios
// distinguish brown vinyl from the surrounding seat trim after that pass.
function cabinSurfaces(g){
 if(g.attributes.cabinPart)return
 const {position:p,color:c}=g.attributes
 const kind=new Uint8Array(p.count)
 for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i),side=Math.abs(x)
   const r=c.getX(i),b=c.getZ(i)
   const bench=side>.374&&side<.853&&z<1.78&&z>(x>0?-.35:.51)
   if(bench&&y>.65&&y<1.205&&r>b*1.26&&r<.31)kind[i]=VINYL
   else if(y<.389&&z>-.399&&side<.38)kind[i]=RUBBER
   else if(y>1.693&&y<1.774&&z< -1.212&&z> -1.236&&side<.115)kind[i]=GLASS
   else if(r>.113&&Math.abs(r-b)<.079)kind[i]=METAL
   else if((z< -1.304&&y>.84&&y<1.25)||(y<1.24&&z>1.747))kind[i]=PLASTIC
 }
 g.setAttribute('cabinPart',new T.BufferAttribute(kind,1))
}

// One object-space texture lookup, shared with the exterior trim. The
// contact wear is bound to the cushions and ribs, never to screen pixels.
function upholstery(material,car,profile,card,crush){
 const existing=material.onBeforeCompile,key=material.customProgramCacheKey()
 const tint=new T.Color(card?0x286692:profile[3])
 const seed=car.id.charCodeAt(car.id.length-1)*.53
 material.customProgramCacheKey=()=>key+'-cabin-surfaces'
 material.onBeforeCompile=function(shader,renderer){
   existing.call(this,shader,renderer)
   shader.uniforms.cabinCrush=crush??{value:new T.Vector4(0,0,0,0)}
   shader.uniforms.cabinFilm={value:roadFilm()}
   shader.uniforms.seatColour={value:tint}
   shader.uniforms.patina={value:new T.Vector3(profile[4],card?1:0,seed)}
   const varying='varying vec3 cabPos; flat varying float cabKind;\n'
   shader.vertexShader=varying+'uniform vec4 cabinCrush;attribute float cabinPart;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     cabPos=position;
     cabKind=cabinPart;
     // Keep the scuttle and its vertical return just inside the crumpling
     // bonnet. Taper the movement to zero before it reaches the driver.
     if(position.z< -1.37&&position.y<1.33){
       float impact=mix(cabinCrush.x,cabinCrush.y,smoothstep(-.89,.89,position.x));
       float fold=impact*clamp((-position.z-1.37)*1.95,0.,1.);
       transformed+=vec3(-.173*position.x,-.081,.39)*fold;
     }
   `)
   shader.fragmentShader=varying+'uniform sampler2D cabinFilm;uniform vec3 seatColour,patina;\n'+shader.fragmentShader
     .replace('#include <color_fragment>',`
       #include <color_fragment>
       vec3 v=cabPos;
       vec2 sheet=vec2(v.x+.636*v.y,v.z+.883*v.y);
       vec4 grain=texture2D(cabinFilm,2.43*sheet+patina.z);
       float scuff=grain.b*.45+grain.g*.22+grain.a;
       float gloss=0.,relief=0.,cavity=0.;
       float leather=grain.r-.5;
       float side=abs(v.x);
       if(cabKind==1.){
         float luma=dot(diffuseColor.rgb,vec3(.41,.44,.15));
         float bevel=1.-smoothstep(.006,.07,abs(abs(v.x)-.415));
         float worn=patina.x*scuff*(.21+.87*bevel);
         vec2 cut=vec2((abs(v.x)-v.y)*.84,v.z);
         vec2 tile=vec2(cut.x+cut.y,cut.x-cut.y)*7.45;
         vec2 aa=max(vec2(.012),fwidth(tile));
         vec2 seam=1.-smoothstep(vec2(.0),.018+aa,abs(fract(tile)-.5));
         float stitch=patina.y*max(seam.x,seam.y)*(1.-smoothstep(.08,.32,max(aa.x,aa.y)));
         vec3 cover=seatColour*(luma*14.2)*(.88+.24*grain.r-.48*stitch);
         diffuseColor.rgb=mix(cover,vec3(.268,.185,.113),min(.77,worn));
         // Match the five long-side and three door-side pads, including
         // the depressions around the buttons and the horizontal crease.
         vec2 row=v.x>0.?vec2(-.344,5./2.113):vec2(.516,3./1.253);
         float u=fract((v.z-row.x)*row.y);
         float gap=1.-smoothstep(.004,.041,min(u,1.-u));
         float recess=1.-smoothstep(.011,.068,length(vec2((u-.5)/row.y,v.y-.974)));
         float joint=(1.-smoothstep(.0,.097,abs(side-.727)))*(1.-smoothstep(.0,.105,abs(v.y-.81)));
         cavity=clamp(.23*gap+.46*recess+.57*joint+.22*stitch,.0,.79);
         relief=.00066*leather-.00079*stitch-.0018*gap-.0064*recess-.004*joint;
         gloss=clamp(.51+.39*bevel+.17*leather-.29*stitch+.18*worn,.12,1.);
         diffuseColor.rgb*=1.-.48*cavity;
       }else if(cabKind==2.){
         float tread=abs(fract(v.x/.053+.5)-.5);
         float ridges=1.-smoothstep(.104,.16+fwidth(tread),tread);
         float traffic=1.-smoothstep(.19,.42,abs(v.x));
         diffuseColor.rgb*=.72+.31*grain.r+.24*ridges;
         diffuseColor.rgb+=traffic*vec3(.044,.038,.031)*scuff;
         cavity=.47*smoothstep(.21,.389,side)+.22*(1.-ridges);
         relief=.0012*ridges+.00041*leather;
         gloss=.1+.23*traffic;
       }else if(cabKind==3.){
         diffuseColor.rgb*=.72+.43*grain.r-.27*grain.a;
         gloss=1.;
       }else if(cabKind==4.){
         diffuseColor.rgb*=.77+.47*grain.r;
         diffuseColor.rgb+=vec3(.019,.016,.014)*scuff;
         relief=.00031*leather;
         gloss=.22+.15*leather;
       }else if(cabKind==7.){
         diffuseColor.rgb*=.75+.41*grain.r;
       }else if(cabKind==8.){
         gloss=1.;
       }
     `)
     .replace('#include <normal_fragment_maps>',`
       #include <normal_fragment_maps>
       // Height gradients in metres. Use the already filtered film sample
       // and attenuate below a pixel, especially through distant windows.
       vec3 dpdx=-dFdx(vViewPosition),dpdy=-dFdy(vViewPosition);
       vec3 across=cross(dpdy,normal),along=cross(normal,dpdx);
       float area=dot(dpdx,across);
       vec3 slope=across*dFdx(relief)+along*dFdy(relief);
       float closeUp=1.-smoothstep(.005,.021,max(length(dpdx),length(dpdy)));
       normal=normalize(normal-sign(area)*slope*(closeUp/max(1.e-9,abs(area))));
     `)
     .replace('#include <aomap_fragment>',`
       #include <aomap_fragment>
       reflectedLight.indirectDiffuse*=1.-cavity;
     `)
     .replace('#include <lights_phong_fragment>',`
       #include <lights_phong_fragment>
       material.specularColor+=vec3(gloss*(cabKind==3.? .39:.062));
       material.specularShininess+=gloss*36.;
       material.specularStrength*=1.-cavity*.88;
     `)
     .replace('#include <opaque_fragment>',`
       if(cabKind==6.)outgoingLight+=diffuseColor.rgb*.88;
       if(cabKind==8.)outgoingLight+=vec3(.12,.157,.18)*smoothstep(1.69,1.775,cabPos.y);
       #include <opaque_fragment>
     `)
 }
}

function fittings(profile,card){
 const pos=[],col=[],kinds=[],indices=[],ink=new T.Color()
 const dark=0x15191d,mould=0x34383d,steel=0x9e9c8f
 function quad(a,b,c,d,paint,kind=PLASTIC){
   const start=pos.length/3
   ink.setHex(paint)
   for(const p of d?[a,b,c,d]:[a,b,c]){
     pos.push(...p);col.push(ink.r,ink.g,ink.b);kinds.push(kind)
   }
   indices.push(start,start+1,start+2)
   if(d)indices.push(start,start+2,start+3)
 }
 // Moulded housings: rectangular X/Y section with clipped corners.
 function box(x,y,z,w,h,d,paint,kind=PLASTIC,r=0){
   const l=x-w/2,b=y-h/2,t=y+h/2,a=x+w/2
   const edge=r?[[l+r,b],[a-r,b],[a,b+r],[a,t-r],[a-r,t],[l+r,t],[l,t-r],[l,b+r]]:[[l,b],[a,b],[a,t],[l,t]]
   const back=edge.map(([u,v])=>[u,v,z-d/2]),front=edge.map(([u,v])=>[u,v,z+d/2])
   for(let i=0;i<edge.length;i++){
     const j=(i+1)%edge.length
     quad(back[i],back[j],front[j],front[i],paint,kind)
     if(i<2)continue
     quad(front[0],front[i-1],front[i],null,paint,kind)
     quad(back[0],back[i],back[i-1],null,paint,kind)
   }
 }
 // A curved scuttle fills the gap from the shared dashboard to each
 // windscreen rake. The vertical return prevents a view into the engine bay.
 const [depth,corner,height]=profile
 const nose=x=>[x,height,-depth+corner*(x/.835)**2]
 // The pedals sit immediately in front of the firewall, which meets
 // the original floor pan under the glove compartment.
 quad([-.835,.359,-1.576],[.835,.359,-1.576],[.835,.884,-1.549],[-.835,.884,-1.549],dark)
 for(let j=0;j<14;j++){
   const x=(j/7-1)*.835,u=((j+1)/7-1)*.835
   const a=nose(x),b=nose(u)
   quad([x,1.17,-1.547],[u,1.17,-1.547],b,a,0x333941)
   quad(a,b,[u,.697,b[2]],[x,.697,a[2]],dark)
   // Rubber return at the foot of the windshield.
   quad(a,b,[u,height+.008,b[2]+.036],[x,height+.008,a[2]+.036],dark)
 }
 for(const side of [-1,1]){
   const x=side*.835,a=nose(x)
   quad([x,1.17,-1.547],a,[x,.697,a[2]],[x,.697,-1.547],dark)
   const slope=(height-1.17)/(depth-1.547)
   const y=z=>1.174+(z-1.547)*slope
   for(let i=0;i<5;i++){
     const z=1.754+i*.017
     const left=side*.414-.23,right=left+.46
     quad([left,y(z),-z],[right,y(z),-z],[right,y(z+.01),-z-.01],[left,y(z+.01),-z-.01],0x0d1014)
   }
 }
 // Tick marks behind the stock pointers. Nothing replaces the column,
 // mirror, charm, driver's arms or hands.
 for(const [x,r] of [[.303,.045],[.45,.062],[.591,.045]]){
   const onDial=(t,f)=>[x+Math.sin(t)*r*f,1.176+Math.cos(t)*r*f,-1.330]
   for(let j=0;j<=24;j++){
     const a=(j-12)*.194,k=j%3?.766:.653
     quad(onDial(a-.025,k),onDial(a+.025,k),onDial(a+.025,.87),onDial(a-.025,.87),
       j>=21?0xe47748:0xe9ddc4,SCREEN)
   }
 }
 // Printed scale on the original radio face, with one amber tuning mark.
 for(let j=0;j<19;j++){
   const x=(j-9)*.0068
   const h=j%3===0?.014:.007
   quad([x,1.013,-1.313],[x+.002,1.013,-1.313],[x+.002,1.013+h,-1.313],[x,1.013+h,-1.313],dark)
 }
 box(.018,1.023,-1.312,.003,.021,.001,0xf3b148,SCREEN)
 if(card){
   // Tap-on-bus reader fixed to the partition rail, facing the riders.
   const x=.197
   for(const side of [-1,1])box(x+side*.064,1.225,-.393,.029,.079,.078,steel,METAL,.005)
   box(x,1.187,-.341,.219,.345,.095,dark,CARD,.03)
   box(x,1.19,-.289,.212,.334,.022,0x2672a0,CARD,.029)
   box(x,1.194,-.274,.187,.306,.013,0x151d26,CARD,.023)
   box(x,1.261,-.266,.159,.102,.006,0x0e535a,SCREEN,.006)
   box(x,1.259,-.261,.061,.043,.005,0x93eae5,SCREEN,.004)
   box(x,1.266,-.257,.059,.009,.004,0x0e535a,SCREEN)
   box(x,1.327,-.265,.056,.008,.005,0x4af795,SCREEN)
   box(x,1.127,-.265,.142,.11,.009,0x36454b,CARD,.013)
   for(let j=1;j<=3;j++)for(let k=-4;k<4;k++){
     const point=(i,r)=>[x-.022+Math.cos(i*.225)*r,1.126+Math.sin(i*.225)*r,-.258]
     const r=.014*j
     quad(point(k,r),point(k+1,r),point(k+1,r+.005),point(k,r+.005),0xf0d484,SCREEN)
   }
 }else{
   // Conventional routes take cash. The tray fits between the louvres
   // and speedometer, with two wells, loose change and worn folded slips.
   const x=-.086,z=-1.477
   box(x,1.189,z,.332,.014,.159,dark,CASH,.005)
   for(const side of [-1,1]){
     box(x,1.203,z+side*.075,.33,.024,.009,mould,CASH,.005)
     box(x+side*.161,1.203,z,.01,.024,.144,mould,CASH)
   }
   box(x+.019,1.201,z,.007,.018,.144,mould,CASH)
   const notes=[0x8b9b95,0xb1a88c,0x9b9981,0xa7aaba,0x7c9b98]
   for(let i=0;i<5;i++){
     const a=(i-2)*.067,y=1.197+i*.0019
     const p=(u,v)=>[x-.072+u*Math.cos(a)-v*Math.sin(a),y,z+i*.006+u*Math.sin(a)+v*Math.cos(a)]
     quad(p(-.075,-.044),p(-.075,.031),p(.075,.031),p(.075,-.044),notes[i],CASH)
   }
   // Broad ink fields only, no facsimile currency texture.
   const mark=(u,v)=>[x-.072+u*.991-v*.134,1.2053,z+.024+u*.134+v*.991]
   for(const u of [-.068,-.062,.042,.047,.052])
     quad(mark(u,-.039),mark(u,.025),mark(u+.003,.025),mark(u+.003,-.039),0x3c6763,CASH)
   for(let i=0;i<8;i++){
     const seal=j=>mark(-.031+.017*Math.cos(j*Math.PI/4),-.006+.024*Math.sin(j*Math.PI/4))
     quad(mark(-.031,-.006),seal(i),seal(i+1),null,0x49625e,CASH)
   }
   box(x-.07,1.207,z+.01,.011,.003,.087,0xc5ab61,CASH)
   for(let j=0;j<6;j++){
     const cx=x+.049+(j%3)*.039,cz=z-.03+Math.floor(j/3)*.054+.008*Math.sin(j*2)
     const point=(i,y)=>[cx+.016*Math.sin(i*Math.PI/5),y,cz+.016*Math.cos(i*Math.PI/5)]
     const top=1.198+(j%3)*.003
     for(let i=0;i<10;i++){
       quad(point(i,top),point(i+1,top),[cx,top+.001,cz],null,j%2?steel:0xc6ad6f,METAL)
       quad(point(i,top),point(i,1.196),point(i+1,1.196),point(i+1,top),0x666359,METAL)
     }
   }
 }
 const geo=new T.BufferGeometry()
 geo.setIndex(indices)
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(col,3))
 geo.setAttribute('cabinPart',new T.Uint8BufferAttribute(kinds,1))
 geo.computeVertexNormals()
 geo.userData.shared=true
 return geo
}

export function fitCabin(cabin,car,quality={},crush){
 const profile=trim[car.body]
 if(!profile||cabin.userData.fitted)return cabin
 const card=car.id.startsWith('JAK')
 cabinSurfaces(cabin.geometry)
 upholstery(cabin.material,car,profile,card,crush)
 // Rivals use the shared fabric shader. The selectable vehicles keep
 // close-up fixtures in one indexed batch, even on lower quality tiers.
 if(quality.player!==false){
   const key=car.body+(card?' reader':' tray')
   if(!fittingCache.has(key))fittingCache.set(key,fittings(profile,card))
   const mesh=new T.Mesh(fittingCache.get(key),cabin.material)
   mesh.name=card?'Cabin • Tap reader':'Cabin • Change tray'
   cabin.add(mesh)
 }
 cabin.userData.fitted=true
 return cabin
}
