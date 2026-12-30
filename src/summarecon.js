import * as T from 'three'
import {model} from './models.js'
import {Batch,texture} from './graphics.js'
import {commuterRail} from './commuterRail.js'
import kit from './summarecon-meshes.json'

import {ramp,screenStart as entry,screenEnd as exit,deckEnd as end,southPier,northPier} from './flyoverProfile.js'

// Keep the existing playable width. Stretch the barrel over the opposing
// lanes as well. The centre of the arch differs from the centre of the race.
const centre=4.25,stretch=1.53
const palette=['#ff693d','#ffaf38','#ffe7a0','#63edcb','#49cbff','#657aff','#c18aff','#ff6dba']
const profile=[[-8.12,.78],[-8.12,3.28]]
for(let i=1;i<=10;i++){
 const a=i*(Math.PI/2-.235)/10
 profile.push([-4.74-3.38*Math.cos(a),3.28+3.38*Math.sin(a)])
}
for(let i=1;i<=6;i++){
 const x=profile[11][0]*(1-i/6)
 profile.push([x,7.23-.02167*x*x])
}
profile.push(...profile.slice(0,-1).reverse().map(([x,y])=>[-x,y]))

let wire,rambu
function wireTexture(){
 if(!wire){
   // Two bands of one repeating sheet. Use actual holes on the lower panels
   // and filtered wire coverage above so distant fencing doesn't shimmer.
   wire=texture(256,512,g=>{
     g.fillStyle='#3d4a5310'
     g.fillRect(0,0,256,256)
     g.fillStyle='#455560'
     for(let i=0;i<=256;i+=16){
       g.fillRect(i-1,0,2,256);g.fillRect(0,i-1,256,2)
     }
     g.fillStyle='#56636b';g.fillRect(0,256,256,256)
     g.globalCompositeOperation='destination-out'
     for(let j=264;j<512;j+=16)for(let i=8;i<256;i+=16){
       g.beginPath();g.arc(i,j,5.6,0,2*Math.PI);g.fill()
     }
   })
   wire.wrapS=T.RepeatWrapping
   wire.anisotropy=4
 }
 return wire
}
function point(p,x,y){return [p.x-x*Math.sin(p.a),y+p.y,p.z+x*Math.cos(p.a)]}
function strip(batch,p,q,x,y,u,w,col){
 batch.quad(point(p,x,y),point(p,u,w),point(q,u,w),point(q,x,y),col)
}
function shell(batch,metal,p,q){
 for(let i=1;i<profile.length;i++){
   const [a,y]=profile[i-1],[b,w]=profile[i]
   const x=centre+stretch*a,u=centre+stretch*b
   const height=Math.hypot(w-y,u-x)
   // The atlas repeats lengthwise. Split across the profile in metre-wide bands.
   const steps=Math.ceil(height/.96)
   for(let j=0;j<steps;j++){
     const l=j/steps,r=(j+1)/steps
     const ax=x+(u-x)*l,ay=y+(w-y)*l,bx=x+(u-x)*r,by=y+(w-y)*r
     batch.quad(point(p,ax,ay),point(q,ax,ay),point(q,bx,by),point(p,bx,by),'white',1,[0,.508,5,.992])
   }
   if(i%2===0||i===1){
     const nx=(y-w)/height*.037,ny=(u-x)/height*.037
     strip(metal,p,q,u-nx,w-ny,u+nx,w+ny,'#56636a')
     strip(metal,p,q,u-ny,w+nx,u+ny,w-nx,'#aeb6b6')
   }
 }
 for(const s of [-1,1]){
   const x=centre+s*12.34
   batch.quad(point(p,x,1.35),point(q,x,1.35),point(q,x,2.39),point(p,x,2.39),'white',1,[0,.006,5,.494])
   for(const y of [1.14,1.24,1.35,1.87,2.39,2.96])strip(metal,p,q,x,y,x,y+.047,'#58636a')
   for(let j=1;j<5;j++){
     const a=point(p,x,1.35),b=point(q,x,1.35)
     metal.box(a[0]+(b[0]-a[0])*j/5,a[1]+(b[1]-a[1])*j/5+.53,a[2]+(b[2]-a[2])*j/5,.055,1.06,.055,'#414f56')
   }
 }
}
function carriageways(batch,p,q,d,low){
 const band=(...args)=>strip(batch,p,q,...args)
 // Cornice and tapered box girder, with a deepened haunch at each main pier.
 const depth=h=>1.49+1.8*Math.max(0,1-Math.min(Math.abs(h-southPier),Math.abs(h-northPier))/45)**2
 const h=depth(d),k=depth(d+4)
 for(const s of [-1,1]){
   const outer=centre+12.78*s
   band(outer,-.48,centre+9.4*s,-.86,'#88837b')
   batch.quad(point(p,centre+9.4*s,-.86),point(p,centre+8.9*s,-h),point(q,centre+8.9*s,-k),point(q,centre+9.4*s,-.86),'#a6a297')
 }
 batch.quad(point(p,-4.65,-h),point(p,13.15,-h),point(q,13.15,-k),point(q,-4.65,-k),'#747069')
 band(8.28,0,16.71,0,'#505153')
 for(const x of [8.68,15.99,...(d%12===0?[12.27]:[])])band(x,.008,x+.116,.008,'#dcd7cc')
 // Kerbs and shoulder paving. Leave every centimetre of the existing
 // driving surface clear. Reflectors sit on the inward faces.
 band(-8.04,.177,-7.42,.177,'#a79e91')
 band(-7.42,.177,-7.38,-.15,d%8?'#484746':'#d1cbbc')
 band(-7.46,-.095,-7.18,-.095,'#4a4740')
 band(7.2,-.095,7.61,-.095,'#4a4740')
 for(const [x,s] of [[-7.9,-1],[7.47,1],[8.48,-1],[16.32,1]]){
   const inner=x+s*.17
   band(x,-.16,x,.29,'#8f8983')
   band(x,.29,inner,.54,'#aea798')
   band(inner,.54,inner+s*.025,1.04,'#b1aea6')
   band(inner+s*.025,1.04,inner+s*.075,1.09,'#d5d1c4')
   const outside=x<0?-8.53:x>15?17.03:7.975
   band(inner+s*.075,1.09,outside,1.09,'#d6d2c6')
   if(x<0||x>15)band(outside,1.09,outside,-.48,'#aaa69f')
   batch.set(p.x,p.z,-p.a-Math.PI/2)
   batch.box(inner,p.y+.64,0,.05,.142,.238,s>0?'#f2dba2':'#be3935')
   if(!low){
     batch.box(inner+s*.014,p.y+.79,.334,.042,.495,.023,'#62605d')
     if(d%16===0&&x<0){
       batch.box(-7.667,p.y+.183,0,.38,.016,.54,'#29282a')
       for(let j=-3;j<=3;j++)batch.box(-7.667,p.y+.194,j*.068,.365,.018,.023,'#817c71')
     }
   }
   batch.set()
 }
 if(d%40===0&&d>=2360&&d<=3000){
   batch.set(p.x,p.z,-p.a-Math.PI/2)
   batch.box(0,p.y+.001,0,14.68,.017,.064,'#39393a')
   batch.set()
 }
}
function supports(batch,road,d){
 const p=road.at(d,centre)
 if(p.y<2.5)return
 const main=d===southPier||d===northPier
 const top=p.y-(main?3.24:1.44)
 batch.set(p.x,p.z,-p.a-Math.PI/2)
 for(const s of [-1,1]){
   const x=5.6*s
   batch.box(x,top*.5-.42,0,main?3.6:2.15,top+.35,main?3.7:1.88,'#98958e')
   batch.box(x,.26,0,4.42,1.03,4.2,'#777772')
   batch.box(x,top-.33,0,6.49,.75,3.85,'#a7a399')
 }
 batch.set()
}
// The existing OSM corridor crosses at a slight skew to the deck.
// Keep contact wire and gantries well below the underside of the girder.
const railAngle=.55
function railway(batch,road,low){
 const p=road.at(2645,centre)
 batch.set(p.x,p.z,-railAngle)
 batch.box(0,-.24,0,460,.29,76,'#737459')
 for(let j=0;j<10;j++){
   const z=(j-4.5)*4.72
   batch.box(0,.007,z,464,.31,3.94,j%2?'#756959':'#696052')
   if(!low)for(let x=-79;x<=79;x+=.82)batch.box(x,.207,z,.192,.12,2.15,'#ada596')
   for(const s of [-1,1])batch.box(0,.305,z+.535*s,464,.146,.08,'#a69c90')
   batch.box(0,5.43,z,464,.035,.035,'#474443')
 }
 for(let x=-194;x<220;x+=32){
   for(const z of [-25.1,0,25.1]){
     batch.box(x,3.48,z,.27,7.33,.34,'#535756')
     batch.box(x,.37,z,.79,.91,.79,'#888579')
   }
   for(const h of [6.18,6.91])batch.box(x,h,0,.27,.164,51,'#747675')
   for(let j=-12;j<=12;j++)batch.box(x,6.53,j*2,.135,.8,.125,'#5b5d5b')
 }
 for(const x of [-33,33]){
   const z=x<0?25.3:-25.3
   batch.box(x,2.2,z,.17,4.4,.19,'#aca99f')
   batch.box(x,3.8,z,.38,1.69,.73,'#222321')
   batch.box(x,4.18,z,.5,.3,.31,'#ff2813')
 }
 batch.set()
}
// KartaView 766637850 shows small single arrows and a parking
// prohibition on the outside of the bend. Keep posts behind the barrier.
function approachSigns(group,batch,road,a,b){
 const faces=new Batch()
 for(const d of [2364,2396,2490,2519,2528,2548,2776,2808,2864,2896,2928]){
   if(d<a||d>=b)continue
   const parking=d===2528,left=d<2560
   const p=road.at(d,left?-8.216:7.96),yaw=-p.a-Math.PI/2
   batch.set(p.x,p.z,yaw)
   faces.set(p.x,p.z,yaw)
   const x=parking?-.485:0,y=p.y+(parking?3.38:2.17)
   if(!parking){
     batch.box(0,p.y+1.74,0,.078,1.46,.081,'#656d67')
     batch.box(0,y,0,.633,.941,.066,'#353a40')
   }
   for(const v of [-.252,.252])batch.box(x,y+v,.031,.22,.05,.049,'#7b8684')
   const w=parking?.435:.32,h=parking?.435:.47
   faces.quad([x-w,y-h,.092],[x+w,y-h,.092],[x+w,y+h,.092],[x-w,y+h,.092],
     'white',1,parking?[.501,0,1,1]:left?[0,0,.498,1]:[.498,0,0,1])
 }
 batch.set()
 if(!faces.pos.length)return
 rambu??=texture(512,256,g=>{
   g.fillStyle='#242830';g.fillRect(0,0,256,256)
   g.fillStyle='#f5c437';g.fillRect(6,5,244,246)
   g.fillStyle='#181c23'
   g.beginPath()
   for(const [x,y] of [[8,6],[98,6],[244,128],[98,250],[8,250],[151,128]])g.lineTo(x,y)
   g.fill()
   g.beginPath();g.arc(384,128,119,0,Math.PI*2)
   g.fillStyle='#eae8db';g.fill()
   g.strokeStyle='#bb241b';g.lineWidth=17;g.stroke()
   g.font='bold 192px sans-serif';g.fillStyle='#171b22';g.textAlign='center';g.fillText('P',384,198)
   g.beginPath();g.moveTo(300,43);g.lineTo(468,213);g.stroke()
 })
 const mesh=faces.mesh(rambu)
 mesh.material.alphaTest=.45
 mesh.name='Rambu Summarecon'
 group.add(mesh)
}
function fan(group,road,a,b){
 const fins=[]
 for(const mid of [2324,2472,2840,2964])for(let i=-7;i<=7;i++){
   const d=mid+i*3.38
   if(d<a||d>=b)continue
   const p=road.at(d,7.98)
   const lean=i*.038
   fins.push({...p,y:p.y+1.08,scale:[1,(10.25-.156*i*i)/9,1],lean})
 }
 if(!fins.length)return
 const mesh=model('SummareconFin',fins,kit)
 const frame=new T.Matrix4(),rotation=new T.Matrix4(),scale=new T.Vector3()
 fins.forEach(({lean},i)=>{
   mesh.getMatrixAt(i,frame)
   scale.fromArray(fins[i].scale)
   frame.scale(new T.Vector3(1,1/scale.y,1)).multiply(rotation.makeRotationX(-lean))
   mesh.setMatrixAt(i,frame.scale(scale))
 })
 group.add(mesh)
}
function lit(mesh,strength=1){
 mesh.material.dispose()
 mesh.material=new T.MeshBasicMaterial({vertexColors:true,color:new T.Color().setScalar(strength)})
 mesh.castShadow=mesh.receiveShadow=false
 return mesh
}
export function summarecon(group,road,key,quality={}){
 const a=Math.max(key*120,ramp),b=Math.min(key*120+120,end)
 if(road.key!=='bekasi-kota'||a>=b)return
 const metal=new Batch(),screen=new Batch(),ribs=[],leds=[],portals=[],lamps=[]
 const low=quality.tier==='low',night=!!quality.climate?.night
 for(let d=a;d<b;d+=4){
   carriageways(metal,road.at(d),road.at(d+4),d,low)
   if(d%32===0&&(d<entry-10||d>exit+10)){
     for(const x of [-8.23,16.75]){
       const p=road.at(d,x)
       lamps.push({...p,y:p.y+1.09,turn:x>0?Math.PI:0})
     }
   }
 }
 for(const [origin,sign] of [[southPier,-1],[northPier,1]]){
   for(let d=origin;d>=ramp&&d<end;d+=sign*36)if(d>=a&&d<b)supports(metal,road,d)
 }
 if(a<=2645&&2645<b){
   railway(metal,road,low)
   const update=commuterRail(group,road.at(2645,centre),railAngle,quality)
   const traffic=group.userData.commute
   // Keep the consist in view when scrubbing to the flyover landmark.
   group.userData.commute=t=>{traffic?.(t);update(t-112)}
 }
 approachSigns(group,metal,road,a,b)
 fan(group,road,a,b)
 for(let d=Math.max(entry,a);d<=exit&&d<b;d+=5){
   const p=road.at(d,centre),pose={...p,scale:[stretch,1,1]}
   if(d<exit)shell(screen,metal,road.at(d),road.at(d+5))
   if(d>entry&&d<exit&&d%10===0){
     metal.set(p.x,p.z,-p.a-Math.PI/2)
     for(const x of [-5.4,5.4]){
       const y=p.y+6.68
       if(night)(group.userData.ceiling??=[]).push(p.x-x*Math.sin(p.a),y-.062,p.z+x*Math.cos(p.a),6.618)
       metal.box(x,y+.08,0,.20,.23,.27,'#42484d')
       metal.box(x,y,0,.63,.105,.37,'#4e5658')
       metal.box(x,y-.062,0,.54,.024,.30,night?'#edfcff':'#ced6d9',night?8:1)
     }
     metal.set()
   }
   if(d===entry||d===exit){
     portals.push({...pose,turn:d===exit?Math.PI:0})
   }else{
     ribs.push(pose)
     leds.push({...pose,tint:night?palette[Math.floor((d-entry)/10)%palette.length]:'#97a5a5'})
   }
 }
 const deck=metal.mesh()
 deck.name='SummareconDeck'
 deck.material.dispose()
 deck.material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 deck.geometry.computeVertexNormals()
 deck.castShadow=deck.receiveShadow=true
 group.add(deck)
 if(lamps.length)group.add(model('SummareconLamp',lamps,kit))
 if(ribs.length)group.add(model('SummareconRib',ribs,kit),lit(model('SummareconLED',leds,kit),night?1.39:1))
 if(portals.length){
   group.add(model('SummareconPortal',portals,kit))
   const letters=model('SummareconLetters',portals,kit)
   letters.material.emissive.set(night?0xcb6a13:0x2d1707)
   letters.material.shininess=62
   group.add(letters)
 }
 if(screen.pos.length){
   const mesh=screen.mesh(wireTexture())
   mesh.name='SummareconWire'
   mesh.material.transparent=true
   mesh.material.depthWrite=false
   group.add(mesh)
 }
}
