import fleet from './commute-meshes.json'
import * as T from 'three'
import {geometry,model} from './models.js'
import assets from './civic-meshes.json'
import sites from './landmark-sites.json'
import malls from './mall-meshes.json'
import towers from './civic-towers-meshes.json'
import trees from './corridor-meshes.json'

// One shared sheet for distant interiors, displays and signage. Only the
// much smaller signboard texture differs by name. All surfaces are placed in Blender.
const shades=new Map(),titles=new Map(),surfaces=new Map()
const rects={
 shop0:[0,0,300,240],shop1:[300,0,300,240],shop2:[600,0,300,240],
 ward:[900,0,300,240],lobby:[1200,0,300,240],office:[0,240,900,218],
 atrium:[900,240,300,576],event:[1200,240,336,576],directory:[0,458,188,358],
 admit:[188,458,712,64],emergency:[188,522,712,114],
 tech:[0,816,768,212],computer:[768,816,768,212],
 stores:[0,1028,924,110],bank:[924,1028,612,110],
 parking:[188,636,296,92],pickup:[484,636,416,92],food:[188,728,712,88]
}
function sheet(width,height,paint){
 const c=document.createElement('canvas')
 c.width=width;c.height=height
 paint(c.getContext('2d'),width,height)
 const map=new T.CanvasTexture(c)
 map.colorSpace=T.SRGBColorSpace
 map.anisotropy=4
 return map
}
function text(g,str,x,y,size,w,c,font='bold'){
 g.font=font+' '+size+'px Arial'
 g.fillStyle=c;g.textBaseline='middle';g.textAlign='center'
 g.fillText(str,x,y,w)
}
// Palette and hierarchy of each wayfinding fascia. The same artwork wraps
// both side elevations, so a player can identify a site on the approach.
const signs={
 'Grand Metropolitan':['#613624','#fff3d3','GRAND  METROPOLITAN','#cfa173'],
 'Grand Galaxy Park':['#33482a','#f7f4dd','GRAND   GALAXY   PARK','#9cb858'],
 'Pakuwon Mall':['#e9e2d4','#a11d22','PAKUWON MALL  BEKASI','#963821'],
 'Revo Town':['#712819','#ffe3a3','REVO  TOWN','#f49b28'],
 'Mall Naga Pekayon':['#ffefdc','#c42b23','NAGA   PEKAYON','#d62a23'],
 'GAVEnue':['#3f4345','#ffffef','GAVEnue','#df912a'],
 'Lagoon Avenue':['#164f57','#ebfff6','GRAND   KAMALA   LAGOON','#86c09d'],
 'Amaroossa Grande Bekasi':['#54342a','#f8e4bd','AMAROOSSA  GRANDE','#c39658'],
 'Amaris Hotel Bekasi Barat':['#f7f7f3','#bc3035','amaris   bekasi  barat','#83b839'],
 'Mega Bekasi Hypermall':['#163564','#faf6e6','MEGA   BEKASI   HYPERMALL','#d34d28'],
 'Amaris Hotel Kalimalang Bekasi':['#f5f3ef','#ba272e','amaris   kalimalang','#83b839'],
 'Aston Imperial':['#222c37','#ffedca','ASTON  IMPERIAL','#cda764'],
 'Hotel Horison Bekasi':['#343b48','#ffedbc','HORISON  ULTIMA','#dbab5c'],
 'Hotel Phoenix Diron':['#512a1e','#ffebba','HOTEL  PHOENIX  DIRON','#ca9154'],
 'Grand Center Point':['#383842','#f5f5e6','GRAND  CENTER  POINT','#d79469'],
 'Amor Tower':['#504035','#fff2ce','AMOR   •   PAKUWON','#a9745d'],
 'Bella Tower':['#332727','#fff2ce','BELLA   •   PAKUWON','#a9745d'],
 'Emerald Tower':['#224947','#fffad9','EMERALD   •   GRAND KAMALA','#56ad94'],
 'Barclay Tower':['#224947','#fffad9','BARCLAY   •   GRAND KAMALA','#56ad94'],
 'Rumah Sakit Juwita':['#215445','#f3f7eb','RUMAH SAKIT  JUWITA','#9bbe85'],
 'Rumah Sakit EMC Pekayon':['#f8fcf9','#00777e','EMC   •   RS EMC PEKAYON','#0da7a3'],
 'Rumah Sakit Hermina Galaxy':['#f4f2d8','#156057','HERMINA   GALAXY','#4cac96'],
 'Ruko Galaxy 2':['#f4ead8','#462c26','RUKO  GALAXY  2','#977b55'],
 'RS Mitra Keluarga Bekasi':['#faf8f4','#116e72','MITRA KELUARGA   BEKASI','#ee8133']
}
function nameplate(kind,name){
 const key=kind+':'+name
 if(!titles.has(key))titles.set(key,sheet(1024,128,(g,w,h)=>{
   const m=kind==='mall'
   g.fillStyle=m?(name.toLowerCase().includes('grand')?'#87442b':'#225c69'):'#e0e4db'
   g.fillRect(0,0,w,h)
   if(signs[name]||kind==='stadium'){
     const [bg,fg,title,accent]=signs[name]||['#135135','#fefbe5',name.toUpperCase(),'#daae50']
     g.fillStyle=bg;g.fillRect(0,0,w,h)
     g.fillStyle=accent;g.fillRect(0,0,w,6);g.fillRect(0,121,w,7)
     if(name==='Amaris Hotel Kalimalang Bekasi'){
       for(let i=0;i<4;i++){
         g.fillStyle=['#e55547','#f89b32','#74aa43','#418cb2'][i]
         g.fillRect(256*i,116,256,12)
       }
     }
     if(name==='Lagoon Avenue'){
       text(g,title,512,48,69,976,fg)
       text(g,'L A G O O N    A V E N U E',512,99,32,816,'#d6e8b6')
     }else text(g,title,512,65,90,974,fg)
   }else if(name==='Metropolitan Mall'){
     g.fillStyle='#efeee8';g.fillRect(0,0,w,h)
     g.shadowColor='#1b535a55';g.shadowBlur=2;g.shadowOffsetY=3
     text(g,'METROPOLITAN MALL',512,67,97,997,'#06777b')
   }else if(name==='Bekasi Cyber Park'){
     g.fillStyle='#143648';g.fillRect(0,0,w,h)
     text(g,'BEKASI',197,66,88,320,'#ffffff')
     text(g,'CYBER PARK',662,66,88,578,'#93dcea')
   }else if(m){
     g.shadowColor='#3e211c';g.shadowBlur=5;g.shadowOffsetY=5
     text(g,Array.from(name.toUpperCase()).join(' '),512,65,91,982,'#fff2cf')
   }else{
     for(let i=0;i<4;i++){
       g.fillStyle=['#1883ba','#3fb8a8','#7ebd55','#386fa7'][i]
       g.beginPath();g.ellipse(72+23*Math.cos(i*Math.PI/2),63+23*Math.sin(i*Math.PI/2),23,13,i*Math.PI/2,0,Math.PI*2);g.fill()
     }
     text(g,name,564,66,87,857,'#115889')
   }
 }))
 return titles.get(key)
}
let gallery
function interior(){
 if(gallery)return gallery
 gallery=sheet(1536,1138,g=>{
   let seed=52
   function rnd(){seed=Math.imul(1664525,seed)+1013904223|0;return (seed>>>0)/4294967296}
   for(const [kind,[x,y,w,h]] of Object.entries(rects)){
     g.save();g.translate(x,y)
     g.beginPath();g.rect(0,0,w,h);g.clip()
     function fill(color,x=0,y=0,a=w,b=h){g.fillStyle=color;g.fillRect(x,y,a,b)}
     function label(s,y,size,c='#fff3db',font='bold'){text(g,s,w/2,y,size,w*.91,c,font)}
     if(kind==='tech'){
       const bg=g.createLinearGradient(0,0,w,h)
       bg.addColorStop(0,'#132d51');bg.addColorStop(.55,'#245685');bg.addColorStop(1,'#6ccdd8')
       fill(bg)
       for(let i=0;i<3;i++){
         g.save();g.translate(142+i*45,111-i*6);g.rotate(-.36+i*.23)
         fill('#08131e',-50,-98,100,196)
         fill(['#c0ded1','#d57a44','#7ebbd7'][i],-47,-94,94,188)
         for(let j=0;j<3;j++){
           g.beginPath();g.arc(-27,-74+j*24,10,0,Math.PI*2);g.fillStyle='#1f2b37';g.fill()
         }
         g.restore()
       }
       text(g,'PUSAT PONSEL',510,75,61,430,'#ffffff')
       text(g,'BEKASI CYBER PARK',510,137,30,419,'#c6edee')
     }else if(kind==='computer'){
       fill('#b52621');fill('#efbf23',0,136,w,h-136)
       label('PUSAT KOMPUTER',70,77,'#fff7e6','italic bold')
       label('LAPTOP   •   PC   •   SERVIS   •   AKSESORI',174,31,'#331a18')
     }else if(kind==='parking'||kind==='pickup'){
       fill(kind==='parking'?'#1b426a':'#0a864d')
       label(kind==='parking'?'P   MASUK':'OJEK ONLINE',h*.53,54)
     }else if(kind==='food'||kind==='bank'||kind==='stores'){
       const names=kind==='food'?['PIZZA','SOLARIA','KOPI']:kind==='bank'?['ATM','BCA','BNI','mandiri']:['Gramedia','MATAHARI','XXI','A&W']
       const colors=kind==='food'?['#ca3026','#382352','#345239']:kind==='bank'?['#28354f','#125390','#208582','#12365a']:['#19498b','#ad1727','#38312c','#9c4e20']
       names.forEach((name,i)=>{
         const pitch=w/names.length
         fill(colors[i],i*pitch,0,pitch,h)
         text(g,name,(i+.5)*pitch,h*.53,h*.49,pitch*.86,name==='XXI'?'#eaca83':'#ffffff')
       })
     }else if(kind==='event'){
       const bg=g.createLinearGradient(0,0,0,h)
       bg.addColorStop(0,'#932e1d');bg.addColorStop(.58,'#e35a2c');bg.addColorStop(1,'#81231d')
       fill(bg)
       for(let i=0;i<22;i++)fill('#ffcd6725',rnd()*w,rnd()*h,2+rnd()*9,rnd()*70)
       fill('#fff2cc',27,46,w-54,4)
       label('B E K A S I',91,30);label('MIDNIGHT',180,60)
       label('SALE',261,107,'#ffdf7d','italic bold')
       label('UP TO',344,30);label('70%',419,109,'#fff4cf')
       label('LANTAI DASAR',521,24)
     }else if(kind==='directory'){
       fill('#e1e8e4');fill('#16466d',0,0,w,84)
       label('RUMAH SAKIT',31,19);label('BEKASI',56,19)
       label('IGD',143,67,'#c6332e');label('24 JAM',193,30,'#c6332e')
       fill('#207478',0,227,w,131)
       label('POLIKLINIK',251,22);label('FARMASI',283,22);label('PARKIR   →',327,22)
     }else if(kind==='admit'||kind==='emergency'){
       const urgent=kind==='emergency'
       fill(urgent?'#ad2720':'#1f5973')
       label(urgent?'IGD     •     24 JAM':'LOBI UTAMA       •       PENDAFTARAN',h*.53,urgent?69:34)
     }else{
       const shop=kind.startsWith('shop'),ward=kind==='ward',office=kind==='office'
       const floorCount=kind==='atrium'?3:1,dh=h/floorCount
       for(let n=0;n<floorCount;n++){
         g.save();g.translate(0,n*dh)
         const shade=g.createLinearGradient(0,0,0,dh)
         shade.addColorStop(0,'#1c252e')
         shade.addColorStop(.38,shop?'#71513c':'#4a6269')
         shade.addColorStop(1,'#263546')
         fill(shade,0,0,w,dh)
         // Recessed slab, timber shop shelving or curtained hospital bays.
         const count=office?10:3,dw=w/count
         for(let i=0;i<count;i++){
           const px=i*dw
           fill(rnd()<.58?'#ffedbb':'#aaaca6',px+dw*.34,.21*dh,dw*.28,4)
           fill('#121e28',px+6,dh*.39,dw-10,dh*.47)
           if(shop||kind==='lobby'){
             for(let j=0;j<3;j++){
               for(let k=0;k<6;k++)fill(['#d69b6c','#916457','#a3c0c5','#dcc098'][Math.floor(4*rnd())],px+11+k*12,dh*(.434+.145*j),7,14+rnd()*8)
               fill('#705439',px+8,dh*(.54+.145*j),dw-14,4)
             }
           }else if(ward||rnd()<.42){
             const cloth=ward?'#b8ccbc':'#92adad'
             fill(cloth,px+5,dh*.28,dw*.6,dh*.56)
             for(let j=0;j<6;j++)fill('#35596054',px+6+j*dw*.097,dh*.28,4,dh*.56)
           }
           fill('#222f35',px,0,5,dh)
         }
         if(shop){
           const j=Number(kind[4])
           fill(['#622721','#37333a','#3c5b46'][j],0,0,w,66)
           label(['KOPI','BUSANA','ROTI & KUE'][j],35,35)
         }
         const reflect=g.createLinearGradient(0,0,w*.5,dh)
         reflect.addColorStop(0,'#adcfdc68');reflect.addColorStop(.5,'#44759037');reflect.addColorStop(1,'#59819873')
         fill(reflect,0,0,w,dh)
         for(let j=0;j<3;j++){
           const u=rnd()*w
           g.fillStyle='#c7e0ee1a';g.beginPath();g.moveTo(u,0);g.lineTo(u+48,0);g.lineTo(u-34,dh);g.lineTo(u-61,dh);g.fill()
         }
         fill('#24353b',0,dh-8,w,8);fill('#30414b',0,dh*.28,w,6)
         g.restore()
       }
     }
     g.restore()
   }
 })
 return gallery
}
// The local signs face towards +X. Side elevation lettering is reversed in
// the source coordinates on the negative-Z flank so it reads both ways.
function panels(key,title){
 const id=key+title
 if(surfaces.has(id))return surfaces.get(id)
 const p=[],u=[],indices=[]
 for(const [tag,x1,z1,x2,z2,y,h,left,right] of sites.prints[key]||towers.prints[key]||malls.prints[key]||assets.prints[key]){
   if((tag==='title')!==title)continue
   const [x,t,w,b]=title?[0,0,1024,128]:rects[tag],W=title?1024:1536,H=title?128:1138
   const a=(x+1+left*(w-2))/W,c=(x+1+right*(w-2))/W
   const top=1-(t+1)/H,bottom=1-(t+b-1)/H
   const i=p.length/3
   p.push(x1,y+h,z1,x2,y+h,z2,x2,y,z2,x1,y,z1)
   u.push(a,top,c,top,c,bottom,a,bottom)
   indices.push(i,i+2,i+1,i,i+3,i+2)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(u,2))
 geo.setIndex(indices)
 geo.userData.shared=true
 surfaces.set(id,geo)
 return geo
}
function structure(key,blue){
 const source=geometry(key,sites[key]?sites:towers[key]?towers:malls[key]?malls:assets)
 if(!blue)return source
 if(!shades.has(key)){
   const alt=source.clone()
   const a=alt.attributes.color
   const tint=new T.Color()
   for(let i=0;i<a.count;i++){
     tint.fromBufferAttribute(a,i)
     if(tint.r>tint.b*1.75){
       a.setXYZ(i,tint.b*.82,tint.r*.55,tint.r*.81)
     }
   }
   alt.userData.shared=true
   shades.set(key,alt)
 }
 return shades.get(key)
}
const hospitalsByName={
 'RS Mitra Keluarga Bekasi':'MitraBekasi','Rumah Sakit Juwita':'Juwita',
 'Rumah Sakit EMC Pekayon':'EMCPekayon','Rumah Sakit Hermina Galaxy':'HerminaGalaxy'
}
const mallsByName={
 'GAVEnue':'GAVenueCourt','Lagoon Avenue':'LagoonPodium','Revo Town':'RevoTown',
 'Mall Naga Pekayon':'NagaPekayon','Mega Bekasi Hypermall':'MegaHypermall','Ruko Galaxy 2':'RukoGalaxy',
 'Bekasi Cyber Park':'CyberPark','Metropolitan Mall':'Metropolitan',
 'Grand Galaxy Park':'GalaxyPromenade','Pakuwon Mall':'PakuwonPodium'
}
function assemble(key,kind,name){
 const mall=kind==='mall'
 const building=new T.Group()
 building.name=name
 const body=new T.Mesh(structure(key,key==='GrandMall'&&!name.toLowerCase().includes('grand')),
    new T.MeshPhongMaterial({vertexColors:true,specular:0x202326,shininess:44,side:T.DoubleSide}))
 if(sites[key])body.scale.setScalar(2)
 else if(towers[key])body.scale.setScalar(key==='PatriotBowl'?8:4)
 else body.scale.set(2,1,2)
 body.name=mall?'GrandMall':key
 body.userData.model=key
 body.receiveShadow=true
 building.add(body)
 if(malls[key]||key==='GalaxyPromenade'||key==='PakuwonPodium'){
   const palms=model('Kelapa',[-43,-35,-27,27,35,43].map((z,i)=>({
     x:-2.45,y:.78,z,a:i*2.26,scale:[1.03,1.43+(i%3)*.14,1.03]
   })),trees)
   palms.material.side=T.DoubleSide
   palms.castShadow=false
   building.add(palms)
   if(!towers[key]){
    const bays=[]
    for(const side of [-1,1])for(let j=0;j<6;j++){
     if((j+side)%4===0)continue
     const z=side*(23.72+j*3.49)
     bays.push({x:-6.53,y:.17,z,a:j%3===0?Math.PI:0,
       tint:['#e6e1d6','#737b86','#414550','#ffffff','#c03223','#b9c7d0'][j]})
    }
    const parked=model('Perjalanan',bays,fleet)
    parked.castShadow=true
    building.add(parked)
   }
 }
 for(const title of [false,true]){
   const map=title?nameplate(kind,name):interior()
   const m=new T.Mesh(panels(key,title),new T.MeshBasicMaterial({map,side:T.DoubleSide}))
   m.name=title?'Nameplate':'Glazing'
   building.add(m)
 }
 return building
}
export function civic(group,road,d,x,kind,name){
 name=name||(kind==='mall'?'Grand Metropolitan':'Primaya Hospital')
 const key=kind==='stadium'?'PatriotBowl':kind==='lodging'?'MenaraHotel':
   kind==='apartment'?'MenaraHunian':kind==='mall'?(mallsByName[name]||'GrandMall'):(hospitalsByName[name]||'PrimayaClinic')
 const center=road.at(d,x)
 const building=assemble(key,kind,name)
 building.position.set(center.x,0,center.z)
 building.rotation.y=-center.a-Math.PI/2+(x>0?Math.PI:0)
 // Secondary volumes are relative to the mall anchor. Their grouping,
 // finishes and skyline distinguish these compounds as the road bends.
 function wing(model,name,x,y,z,sy,sx=1,sz=1,turn=0){
   const part=assemble(model,'tower',name)
   part.position.set(x,y,z)
   part.scale.set(sx,sy,sz)
   part.rotation.y=turn
   building.add(part)
 }
 if(name==='Pakuwon Mall'){
   wing('MenaraHunian','Amor Tower',-14,26.86,-21,.94)
   wing('MenaraHunian','Bella Tower',-19,26.86,21,1.07)
 }else if(name==='Lagoon Avenue'){
   wing('MenaraLagoon','Emerald Tower',-17,27.64,-22,1.05,1,.96,-.12)
   wing('MenaraLagoon','Barclay Tower',-13,27.64,22,1.13,1,.96,.12)
 }else if(name==='Metropolitan Mall'&&road.key!=='bekasi-kota'){
   wing('MenaraHotel','Hotel Horison Bekasi',-15,27.18,16,.8,1,1.46)
 }else if(name==='Hotel Phoenix Diron')building.scale.set(.77,.39,.74)
 else if(name==='Hotel Horison Bekasi')building.scale.set(1.16,1.19,1.62)
 else if(name.startsWith('Amaris Hotel'))building.scale.set(.87,.72,.72)
 else if(name==='Grand Center Point')building.scale.set(1,.61,1.63)
 group.add(building)
 return building
}
