import * as T from 'three'
import {bikeDistances,parkedFinish,figureParts,bikeTexture} from './vehicles/bikes.js'
import {onToll} from "./japek.js"
import {model} from './models.js'
import characters from './people-meshes.json'

// Eight-metre storefront bays. Keep the curb, poles, adjacent traffic and
// cross streets clear, including space taken by the tea stall's parasol.
const crossings=[200,1032,1428,2144,2616,3776,4560]
const bridgeFeet=[3892,4208,5112]
function freeBay(d,road,canal){
 if(road.key==='bekasi-kota'&&(d>=2240||d<928))return false
 if(d<0||d>road.length-12||Math.abs(road.curve(d-5,10))>.013)return false
 if(d%24===0||d%40===16||d%64===8||d%104===24||d%312===104)return false
 if(!canal)return true
 if(crossings.some(v=>Math.abs(d-v)<15)||bridgeFeet.some(v=>Math.abs(d-v)<6))return false
 return !(d>270&&d<680||d>2450&&d<3020||d>4860&&d<5050)
}

export function populate(group,road,key,canal,local){
 for(const mesh of group.children)if(mesh.name==='Scooter')parkedFinish(mesh)
 const placements={}
 let lastTea=-1000,lastBike=-1000
 let seed=(key+1)*1480261
 const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
 function add(name,d,x,turn=0,height=1,tint='#ffffff'){
   const instance={...road.at(d,x),turn,y:road.key==='kalimalang'&&d<148||road.key==='cikunir-crossing'&&d<540||road.key==='bekasi-kota'&&d>2160?-.031:.104,scale:[1,height,1],tint}
   ;(placements[name]??=[]).push(instance)
 }
 function pedestrian(name,d,x,turn){
   const tint=['#ffe4d6','#dacbca','#f2e4bf','#e1edff','#fffaf1'][Math.floor(rand()*5)]
   add(name,d,x,turn,.94+rand()*.13,tint)
 }
 for(let d=key*120;d<(key+1)*120;d+=8){
   if(onToll(road,d)||!local.clear(d,-1)||local.entry(d,-1,2)||local.junctions.some(n=>Math.abs(n-d)<11)||!freeBay(d,road,canal))continue
   const choice=rand()
   if((choice<.13&&d-lastTea>=56)||d===32){
     lastTea=d
     add('EsTeh',d+.27,-9.42)
     const canopy=['#ffe8b1','#ffffff','#b5d8ff','#f9d6eb'][Math.floor(rand()*4)]
     add('Payung',d+1,-8.99,rand(),1,canopy)
     if(rand()<.67)pedestrian('Penjemput',d-.92,-8.47,1.91)
   }else if(choice<.32&&d-lastBike>=24){
     lastBike=d
     const angle=rand()>.5?3.46:-.29
     add('Scooter',d+.51,-8.92,angle,1,rand()<.45?'#ddfaff':'#9ea5b0')
   }else if(choice<.86){
     const phone=rand()>.49
     pedestrian(phone?'Penumpang':'Penjemput',d+.04,-8.46,-.12-rand()*.81)
     if(rand()<.66)pedestrian(phone?'Penjemput':'Penumpang',d+1.01,-8.63,.28-rand()*1.55)
   }
 }
 for(const [name,items] of Object.entries(placements)){
   const mesh=model(name,items,name==='Scooter'?undefined:characters)
   if(name==='Scooter')parkedFinish(mesh,true)
   else{
     if(name!=='Payung'){
       clothe(mesh)
       mesh.material.map=bikeTexture()
       mesh.material.side=T.DoubleSide
     }
     mesh.material.specular.setHex(0x161616)
   }
   group.add(mesh)
 }
 bikeDistances(group,local.raceCamera)
}

// Retain the sidewalk poses and stall from the Blender pack. The same
// fittings follow every instance, including the original height variants.
const wardrobe=new Map()
// Indexed by original Blender swatch. The final four entries in each
// row are the pixel bounds on the shared, face-free fabric sheet.
const shirt=[.92,.6,272,144,224,72],trousers=[.11,.85,216,240,160,128]
const garment=new Map([
 [0x7399b1,shirt],[0xe5c683,shirt],[0xcb7450,[.8,.57,272,144,224,72]],
 [0xe0b190,[1.23,.45,272,144,224,72]],[0x1e5b66,[.14,.9,216,240,160,128]],
 [0x313848,trousers],[0x35333a,trousers],[0x773d2e,[.78,.69,392,240,104,128]],
 [0x584439,[.82,.3,392,240,104,128]],[0xdeb971,[.41,.36,392,240,104,128]]
])
function clothe(mesh){
 const name=mesh.name
 if(wardrobe.has(name)){
   mesh.geometry=wardrobe.get(name)
   return
 }
 const {position:p,normal:n,color:c}=mesh.geometry.attributes
 const vendor=name==='EsTeh',scarf=name==='Penjemput'
 const extras=figureParts(true)
 const {tube,shell,mark}=extras
 const skin=scarf?0xbb744f:0xb9744c
 const position=Array.from(p.array),normal=Array.from(n.array),color=Array.from(c.array)
 const index=[],replace=new Set()
 const uv=new Float32Array(p.count*2).fill(.005)
 const dye=new T.Color()
 for(let i=0;i<p.count;i++){
   const code=dye.fromBufferAttribute(c,i).getHex()
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
   // The brows and eyelids used to project past the cheeks in profile.
   if((code===0x1b1921&&x>.156&&Math.abs(y-(scarf?1.506:1.58))<.006)||code===0x492c26){
     const edge=Math.abs(z)-.037
     const brow=code===0x492c26
     const centre=(scarf?.069:.064)+(brow?.102:.105)
     position[i*3]=centre-.011-.68*edge+(x-centre)*.68
     position[i*3+1]=y-edge*(brow?.13:.04)
   }
   // The bag is slung diagonally. Bring the ends of the strap around
   // the ribcage, retaining the original clearance at the sternum.
   if(!vendor&&!scarf){
     if(code===0x1b1921&&x>.102&&x<.23&&y>.94&&y<1.43){
       replace.add(i)
     }
     if(code===0xf3eada&&y>1&&y<1.08)position[i*3]-=.019
     if(code===0x584439||code===0x70594a)position[i*3]-=.042
   }
   const tile=garment.get(code)
   if(tile){
     const [bottom,height,u,v,w,h]=tile
     const across=T.MathUtils.clamp(.5+z*1.51,.02,.98)
     const up=T.MathUtils.clamp((y-bottom)/height,.03,.97)
     uv[2*i]=(u+across*w)/512
     uv[2*i+1]=1-(v+h*(1-up))/512
     for(let k=0;k<3;k++)color[i*3+k]*=1.46
   }
   // Tuck the skirt into the tunic wherever their rings overlap.
   if(code===0x1e5b66&&y>.79){
     const k=y>.9?.82:.96
     position[i*3]=x*k
     position[i*3+2]=z*k
   }
   if(code===0xcb7450&&y<1.09&&Math.abs(z)<.215){
     position[i*3]=x*1.06
     position[i*3+2]=z*1.05
   }
   if(code===0xcb7450&&x<.14&&y>1.271){
     const k=y>1.332?.86:.938
     position[i*3]=x*k
     position[i*3+2]=z*k
   }
   // Rest the vendor's open palm on the counter, bring the other to
   // the urn tap. The elbow stays planted in its original sleeve.
   if(vendor&&code===0xb9744c&&x>.16&&y<1.2){
     const t=T.MathUtils.smoothstep(x,.16,.306)
     position[3*i]+=t*(z>0?-.058:.042)
     position[3*i+1]+=t*(z>0?.025:-.05)
     position[3*i+2]+=t*(z>0?.133:0)
   }
   if(!vendor&&!scarf&&code===skin&&z>.04&&y>1.16&&y<1.31&&x>.245){
     position[3*i]=Math.min(.318,x)
     position[3*i+1]=1.236+(y-1.23)*.78
   }
 }
 const source=mesh.geometry.index.array
 for(let i=0;i<source.length;i+=3){
   if(!replace.has(source[i]))index.push(source[i],source[i+1],source[i+2])
 }
 // Lightweight fabric coverings follow the jaw. Only the original
 // drawn eyes remain exposed. No photographed skin or facial features.
 mark('mask')
 const eye=scarf?1.504:1.578,offset=scarf?.005:0
 const seam=(s,h)=>[.164+offset,.001+eye+h,.079*s]
 const band=(s,h)=>[.09+offset,eye+h,.092*s]
 for(const s of [-1,1]){
   const mid=h=>[(h<-.075?.172:.201)+offset,eye+h,0]
   extras.patch([seam(s,-.013),mid(-.007),mid(-.069),seam(s,-.071)],0xa6bdc4,5,s<0)
   extras.patch([seam(s,-.071),mid(-.069),mid(-.121),[.126+offset,eye-.1,s*.058]],0x829ca6,5,s<0)
   extras.patch([band(s,-.027),seam(s,-.013),seam(s,-.071),band(s,-.075)],0x8ca7ad,5,s<0)
   tube(band(s,-.035),[.047+offset,eye-.011,s*.092],.0038,0xdddcd5,5,.0035,5)
   tube(band(s,-.07),[.047+offset,eye-.011,s*.092],.0038,0xdddcd5,5,.0035,5)
   tube([.165+offset,eye-.034,s*.078],[.2+offset,eye-.028,0],.002,0x8099a1,5,.002,4)
 }
 mark('grip')
 if(scarf){
   for(let j=0;j<4;j++){
     // The raised hand lifts toward the scarf.
     const z=.121+j*.018
     tube([.236,1.375,z],[.2,1.394,z],.009,skin,5,.009,6)
     tube([.2,1.394,z],[.172,1.383,z-.007],.009,skin,5,.008,6)
     const x=.083+j*.019
     tube([x,.859,-.264],[x,.825,-.273],.012,skin,5,.009,6)
     tube([x,.825,-.273],[x,.821,-.247],.009,skin,5,.009,6)
   }
   tube([.249,1.357,.128],[.218,1.376,.092],.015,skin,5,.01,7)
   tube([.149,.862,-.248],[.143,.835,-.265],.014,skin,5,.01,7)
 }else if(!vendor){
   for(let j=0;j<4;j++){
     const y=1.214+j*.016
     tube([.296,y,.114],[.321,y,.14],.009,skin,5,.009,6)
     tube([.321,y,.14],[.34,y,.126],.009,skin,5,.008,6)
     tube([.34,y,.126],[.341,y,.107],.008,skin,5,.007,6)
   }
   tube([.283,1.231,.065],[.314,1.253,.048],.015,skin,5,.011,7)
   tube([.314,1.253,.048],[.31,1.272,.072],.011,skin,5,.009,7)
 }else{
   for(let j=0;j<4;j++){
     const x=.263+j*.017
     tube([x,1.083,.328],[x,1.049,.348],.009,skin,5,.008,6)
     tube([.413,.993,-.2+j*.018],[.472,.964,-.2+j*.017],.011,skin,5,.009,6)
   }
 }
 if(!vendor&&!scarf){
   mark('sling')
   const loop=[[.105,1.01,-.166],[.05,1.051,-.229],[-.152,1.066,-.236],[-.167,1.113,-.144],
     [-.155,1.19,-.058],[-.14,1.29,.042],[-.093,1.414,.125],
     [.007,1.462,.137],[.089,1.436,.138],[.134,1.364,.135],[.157,1.292,.077],
     [.172,1.21,.004],[.154,1.134,-.064],[.127,1.062,-.125],[.105,1.01,-.166]]
   // A continuous flat canvas band round the shoulder, with the seam
   // tucked in at the bag. Offset the two edges along the chest.
   const edge=(i,s)=>{
     const [x,y,z]=loop[i]
     return [x,y+s*.014,z-s*.018]
   }
   for(let i=1;i<loop.length;i++)extras.patch([edge(i-1,-1),edge(i,-1),edge(i,1),edge(i-1,1)],0x1b1921,5)
   for(let j=0;j<4;j++){
     const x=.067+j*.02
     tube([x,.835,-.292],[x,.78,-.277],.011,skin,5,.008,6)
   }
 }
 mark('collar')
 if(!scarf)shell([[1.415,0,.081,.082],[1.451,0,.091,.087],[1.464,0,.073,.07]],vendor?0xc6a577:0x628097,5,12,.024)
 const fittings=extras.build()
 for(const [arr,label] of [[position,'position'],[normal,'normal'],[color,'color']])arr.push(...fittings.attributes[label].array)
 for(const vertex of fittings.index.array)index.push(p.count+vertex)
 const dressed=new T.BufferGeometry()
 dressed.setIndex(index)
 for(const [arr,label] of [[position,'position'],[normal,'normal'],[color,'color']])dressed.setAttribute(label,new T.Float32BufferAttribute(arr,3))
 const tex=new Float32Array(position.length/3*2).fill(.005)
 tex.set(uv)
 dressed.setAttribute('uv',new T.BufferAttribute(tex,2))
 dressed.userData.shared=true
 wardrobe.set(name,dressed)
 mesh.geometry=dressed
}
