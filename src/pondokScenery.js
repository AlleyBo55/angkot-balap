// Jatiwaringin, and the shared approach on Jalan Pondok Gede. Stations
// and sides come from the OSM ways in places.json. A campus polygon can
// contain a whole schoolyard, so use the near building inside each lot.
// Setbacks, heights and details are estimates, not surveyed dimensions.
import places from './places.json' with {type:'json'}
import {roadReserve} from './boulevards.js'

export const pondokCourse=road=>road.key==='jatiwaringin'||road.key==='pondok-gede'
const lots={
 // [sign, street elevation width, depth of building, forecourt setback]
 155950360:['naga',34,34,28],
 500968912:['pilar',31,51,30],
 706554415:['uia',46,77,34],
 706566172:['bsi',51,48,18],
 706566173:['putri',65,88,40],
 1255482580:['shell',22,11,15],
 1236738021:['rsud',39,44,18],
 342033408:['shell',22,11,45],
 1164032128:['bp',22,11,16],
 258738689:['superindo',37,49,25],
 1226866673:['jatibening',18,42,24],
 1189529827:['vivo',22,11,20],
 1255477481:['shell',22,11,33],
 158667930:['tiptop',43,32,17.5],
 1570399308:['poncol',23,24,17],
 721072722:['jati',19,19,17],
 158663685:['ramayana',69,40,65],
 158663679:['plaza',90,76,46]
}
export const pondokLot=site=>lots[site.way]
export function pondokReserves(road,records,reserved){
 if(!pondokCourse(road))return
 for(const site of records){
   const lot=pondokLot(site)
   if(!lot)continue
   const [id,w,depth,x]=lot
   reserved.push([site.d,Math.sign(site.x),w/2+4,0,x+depth+3])
   // A nearest-point projection can jump between perpendicular streets
   // on this bend. Clear both projections of the same shopping complex.
   if(id==='plaza'){
     reserved.push([site.d-103,1,54,0,139],[site.d+92,1,47,0,46])
     reserved.push([site.d-321,-1,24,0,13],[site.d-93,-1,13,0,31])
   }
 }
 if(road.key==='pondok-gede')reserved.push(
   [32,-1,44,0,21],[29,1,42,0,42],[100,1,43,87,120],[855,0,48,0,18],[929,-1,28,0,15],
   [1560,-1,7,0,21],[8682,-1,7,0,21],[4805,-1,12,0,33])
 if(road.key==='jatiwaringin')reserved.push([259,0,54,0,22],[1432,0,94,0,29],[44,-1,42,0,11],[82,1,69,0,21])
}

// One lazily allocated sheet for every campus, shop pylon
// and mall tenant. Lettering on the oblique surfaces is drawn only once.
const red='#b6291e',blue='#12447d',teal='#1f604b',white='#f8f1dd',smoke='#364249'
const signs={
 naga:['NAGA','SWALAYAN',red],
 pilar:['PILAR BANGSA','JATIWARINGIN',blue],
 uia:['UNIVERSITAS ISLAM AS-SYAFI’IYAH','',teal],
 bsi:['UNIVERSITAS BINA SARANA INFORMATIKA','',blue],
 kampus:['BSI','JATIWARINGIN',blue],
 putri:['PESANTREN PUTRI AS-SYAFI’IYAH','',teal],
 shell:['Shell','', '#ffce3b',red],
 rsud:['RSUD PONDOK GEDE','',teal],
 igd:['IGD   •   24 JAM','',red],
 ramayana:['RAMAYANA','',red],
 plaza:['PLAZA PONDOK GEDE','',red],
 masuk:['MASUK   ↗','PARKIR',blue],
 cinema:['CINEMA XXI','','#48362d','#f6d883'],
 buku:['Gramedia','',blue],
 pasar:['PASAR PONDOK GEDE','',teal],
 toko:['PUSAT GROSIR','PONDOK GEDE',blue],
 bp:['bp','GRAND GALAXY','#148649'],
 vivo:['VIVO','JATIKRAMAT','#286aab'],
 superindo:['SUPER INDO','',red],
 jatibening:['SDN JATIBENING II','',red],
 tiptop:['TIP TOP','PONDOK GEDE','#cb1f20'],
 poncol:['SDN PONCOL','',red],
 jati:['SD NEGERI JATIWARINGIN 1','',red],
 ban:['BAN   •   VELG','SPOORING     BALANCING','#dfa424','#2a2722']
}
const ids=Object.keys(signs),rows=Math.ceil(ids.length/2)
export const pondokSignSize=[1024,128*rows]
export function drawPondokSigns(g){
 g.textAlign='center'
 ids.forEach((id,i)=>{
   const [title,sub,bg,ink=white]=signs[id]
   g.save()
   g.translate(i%2*512,Math.floor(i/2)*128)
   g.fillStyle=bg
   g.fillRect(0,0,512,128)
   g.strokeStyle=ink
   g.lineWidth=2.5
   g.strokeRect(10,10,492,108)
   g.fillStyle=ink
   g.font=(id==='cinema'?'bold 82px Georgia':'900 78px Arial')
   g.fillText(title,256,sub?74:92,462)
   g.font='bold 34px Arial'
   g.fillText(sub,256,108,456)
   g.restore()
 })
}
function plate({props:b,placards},id,x,y,z,w,h){
 const i=ids.indexOf(id),u=i%2*.5,v=1-Math.floor(i/2)/rows
 b.box(x,y,z-.09,w+.06,h+.06,.18,smoke)
 placards?.quad([x-w/2,y+h/2,z+.012],[x+w/2,y+h/2,z+.012],[x+w/2,y-h/2,z+.012],[x-w/2,y-h/2,z+.012],
  'white',1,[u+.004,v-.004,u+.496,v-1/rows+.004])
}
function anchor({road,at,facades,placards},d,x,yaw=0){
 const p=road.at(d,x)
 at(d,x,yaw)
 for(const batch of [facades,placards])batch?.set(p.x,p.z,-p.a-Math.PI/2+yaw)
}
function pylon(scene,d,x,id,w,h,y){
 anchor(scene,d,x)
 const b=scene.props
 b.box(0,y*.5,0,.27,y,.27,smoke)
 b.box(0,.62,0,.49,1.31,.48,'#929083')
 for(const dy of [-.38,.38])b.box(0,y+h*dy,.03,w*.94,.083,.21,'#262f34')
 plate(scene,id,0,y,.26,w,h)
}
// Horizontal courses and projecting bays leave a real reveal between
// plaster and glass. Return the glazing along the visible flank.
function block({props:b,facades},w,depth,n,color,trim){
 const height=4.2*n
 b.box(0,height/2-.18,-depth/2,w,height+.36,depth,color)
 b.box(0,height+.35,-depth/2,w+1.4,.7,depth+1.4,trim)
 b.box(0,height+.84,-depth/2,w-.6,.38,depth-.6,'#959387')
 for(let i=0;i<n;i++){
   const y=4.2*i
   b.box(0,y+2,.04,w-.63,2.78,.16,'#374f57')
   b.box(0,y+3.51,.26,w+.5,.25,.96,trim)
   if(i)b.box(0,y+.52,.29,w+.17,.15,.8,'#e7e3d1')
   for(const s of [-1,1]){
     const x=s*(w/2+.04)
     b.box(x,y+2,-depth/2,.12,2.52,depth-1,'#455760')
     b.box(x,y+3.4,-depth/2,.92,.19,depth+.52,trim)
   }
 }
 if(facades){
   facades.quad([-w*.49,.05,.13],[w*.49,.05,.13],[w*.49,height,.13],[-w*.49,height,.13],white,.93,[0,0,w/11,n/3])
   for(const s of [-1,1]){
     const x=s*(w/2+.11)
     facades.quad([x,0,-.35],[x,0,-depth+.35],[x,height,-depth+.35],[x,height,-.35],white,.82,[0,0,depth/10,n/3])
   }
 }
 const count=Math.round(w/4)
 for(let i=0;i<=count;i++){
   const x=(i/count-.5)*w
   b.box(x,height/2,.54,.54,height,.86,color)
 }
}
// Cream pointed arches at UIA (KartaView 813201658).
function arcade(b,w){
 const span=w/9
 for(let i=0;i<9;i++){
   const l=i*span-w/2,r=l+span
   b.box(l,8.3,1.06,.59,16.6,1.15,'#ebdfbf')
   for(let j=0;j<4;j++){
     const y=4.16*j
     for(const x of [l,r]){
       const u=(l+r)/2
       b.quad([x,y+3.92,1.61],[u,y+3.92,1.61],[u,y+3.66,1.61],[x,y+2.19,1.61],'#f1ead8')
       b.quad([x,y+2.24,1.64],[u,y+3.7,1.64],[u,y+3.52,1.64],[x,y+2.07,1.64],'#a96640')
     }
     if(j)b.box((l+r)*.5,y+.47,1.15,span,.94,.24,'#b2653f')
   }
 }
 b.box(w/2,8.3,1.06,.59,16.6,1.15,'#ebdfbf')
}
function rooftop(b,w,depth,h){
 // Roof access, ventilator banks and raised parapets break up the
 // silhouette in the elevated landmark camera.
 for(const s of [-1,1]){
   b.box(s*(w/2-.27),h+.31,-depth/2,.22,.81,depth,'#b4a99b')
   b.box(0,h+.31,depth*(s-1)/2,w,.81,.24,'#c6b6a4')
 }
 const y=h+1.32,z=-depth*.68
 b.box(-w*.27,y,z,6.63,2.91,6.09,'#ab9a87')
 b.box(-w*.27,y+1.47,z,7.24,.16,6.51,'#8e857a')
 b.box(-w*.27,h+1.06,z+3.11,1.6,2.26,.16,smoke)
 for(let i=-1;i<=1;i++){
   const x=i*3.53+w*.21
   b.box(x,h+.88,z,2.84,2.07,4.71,'#bab7a8')
   for(let j=0;j<5;j++)b.box(x,h+.34+j*.26,z+2.36,2.54,.12,.13,'#636862')
   for(const u of [-1.05,1.05])b.box(x,h+1.97,z+u,1.71,.16,1.67,'#6b6c61')
 }
}
const station={shell:[red,'#ffcd35'],vivo:['#15507a','#55b4d7'],bp:['#399648','#cadd42']}
function fuelStation(scene,id){
 const b=scene.props,[base,cap]=station[id]
 b.box(0,5.84,-5.5,22.5,.84,12.9,'#efe8ce')
 b.box(0,5.6,-5.5,22.57,.17,12.96,base)
 b.box(0,6.17,-5.5,22.61,.28,13,cap)
 for(const x of [-7,0,7]){
   b.box(x,2.82,-5.98,.93,5.68,.85,white)
   b.box(x,.14,-4.3,2.2,.28,5.8,'#746b61')
   b.box(x,1.47,-3.81,1.21,2.43,.83,'#dadbdd')
   b.box(x,1.65,-3.35,.96,.64,.11,'#232d2c')
   b.box(x,.71,-3.33,1.24,.88,.096,base)
   b.box(x,2.54,-3.36,1.31,.36,.17,cap)
 }
 plate(scene,id,0,5.91,1.24,4.19,.98)
}
// A convex, ribbed red entrance projects from the stone-and-cream mall.
// All surfaces are quads in the same batches as the rest of the block.
function shoppingCentre(scene,w,depth,plaza){
 const b=scene.props,h=plaza?20.6:16.8
 b.box(0,h*.5,-depth/2,w,h,depth,'#d6bea0')
 b.box(0,h+.31,-depth/2,w+1,.62,depth+1,'#ede2c9')
 b.box(0,h+1.76,-depth*.63,w*.74,3.1,depth*.54,'#ac9986')
 rooftop(b,w,depth,h+.64)
 for(let j=-1;j<=1;j++){
   const x=j*w*.213
   b.box(x,h+3.34,-depth*.64,w*.19,.35,depth*.39,'#868989')
   for(let u=-3;u<=3;u++)b.box(x+u*w*.026,h+3.58,-depth*.64,.18,.16,depth*.39,'#b3b1a5')
 }
 b.box(0,3,.15,w,6.1,.7,'#674937')
 for(const s of [-1,1]){
   const x=s*w/2
   b.box(x,3,-depth/2,.7,6.1,depth,'#625042')
   for(let k=2;k<depth;k+=7)b.box(x,h/2,-k,1.3,h,1.38,k%2?red:'#e5dcc6')
   for(const y of [5.91,6.7,h-.52])b.box(x,y,-depth/2,1.76,.48,depth+1,red)
 }
 for(let x=-w/2+3;x<w/2-1;x+=5.96){
   b.box(x,11.3,.13,5.84,8.36,.39,'#ece1c9')
   b.box(x,2.84,.47,5.56,4.79,.13,'#263d43')
   for(const u of [-1,1])b.box(x+u,2.75,.58,.096,4.78,.12,'#99968a')
   b.box(x-2.96,3,.91,.66,5.99,.87,'#a78a69')
   if(Math.abs(x)>13)b.box(x-2.96,11.48,.71,.68,10.26,1.47,red)
 }
 for(const y of [5.68,6.41,h-.76])b.box(0,y,.57,w+.75,.38,2.97,red)
 const arc=t=>[(t-.5)*27,1.28+6.74*Math.sin(t*Math.PI)]
 for(let i=0;i<20;i++){
   const [x,z]=arc(i/20),[u,v]=arc((i+1)/20)
   for(const [y,t,c] of [[0,5.52,'#263e49'],[5.52,6.17,'#e7d5b3'],[6.17,h+1.62,i%2?'#aa231b':'#b82c24'],[h+1.62,h+2.2,'#eadabf']]){
     b.quad([x,y,z],[u,y,v],[u,t,v],[x,t,z],c,.9+i*.009)
   }
   b.quad([x,h+2.2,z],[u,h+2.2,v],[u,h+2.2,0],[x,h+2.2,0],'#968778')
   b.box(x,2.76,z,.17,5.51,.16,'#c2c3b4')
   if(!(i%4))b.box(x,(h+8)*.5,z,.11,h-4.39,.13,'#df6654')
 }
 b.box(0,5.16,7.37,28,.57,9.04,white)
 b.box(0,5.05,11.84,28.05,.48,.24,red)
 for(const x of [-12.3,-6.8,6.8,12.3])b.box(x,2.48,10.76,.52,5.05,.52,'#a72720')
 plate(scene,plaza?'plaza':'ramayana',0,h-.93,8.37,24.5,4.1)
 if(plaza){
   plate(scene,'cinema',29,14.89,1.95,16.18,3.82)
   plate(scene,'buku',-29,14.89,1.95,15.71,3.72)
 }
}
function institution(scene,id,w,depth){
 const b=scene.props
 if(station[id])return fuelStation(scene,id)
 if(id==='plaza'||id==='ramayana')return shoppingCentre(scene,w,depth,id==='plaza')
 const campus=id==='uia',clinic=id==='rsud',college=id==='bsi'
 const school=['poncol','jati','jatibening'].includes(id)
 const shop=['naga','superindo','tiptop'].includes(id)
 const n=campus?4:shop||school?2:3
 const trim=campus?'#b06943':clinic?'#348473':college?'#346b90':id==='putri'||school?'#956445':red
 block(scene,w,depth,n,college?'#d5c8be':'#e5deca',trim)
 const h=4.2*n
 if(id!=='putri'&&!school)rooftop(b,w,depth,h+1.04)
 if(campus)arcade(b,w)
 if(college||clinic){
   // Central stair tower and repeated shaded window strips.
   const x=w*.27
   b.box(x,h*.55,-3.5,9.28,h*1.15,12.47,trim)
   for(let j=0;j<3;j++){
     b.box(x+(j-1)*2.74,h*.56,2.83,2.41,h, .22,j===1?'#8babb8':'#476275')
   }
   for(let j=0;j<=7;j++)b.box(x,1.78*j+.93,3.01,9.74,.092,.31,white)
 }
 b.box(0,4,3.87,16.42,.49,7.78,trim)
 b.box(0,4.39,3.91,16.86,.32,8.02,white)
 for(const x of [-7.2,7.2])b.box(x,1.99,6.56,.5,4,.49,'#c9c5b4')
 const short=shop||id==='pilar'
 const tower=clinic||college
 plate(scene,id,tower?-w*.15:0,h+.57,2.17,short?12.81:w*(tower?.56:.69),short?3.8:2.3)
 if(clinic)plate(scene,'igd',0,4.18,8.01,7.48,1.31)
 if(college)plate(scene,'kampus',w*.27,10.8,3.36,7.6,3.24)
 if(id==='putri'||school){
   // Pitched clay tile roof above the warm plaster, visible over the gate.
   const l=-w/2-1,r=w/2+1
   for(const z of [1,-depth-1]){
     b.quad([l,h+.86,z],[r,h+.86,z],[r-6,h+6,-depth/2],[l+6,h+6,-depth/2],'#9a4930')
   }
   for(const x of [l,r])b.quad([x,h+.86,1],[x,h+.86,-depth-1],[x-Math.sign(x)*6,h+6,-depth/2],[x-Math.sign(x)*6,h+6,-depth/2],'#763524')
 }
}
function boundary(scene,id,d,s,w){
 const b=scene.props
 const orange=id==='rsud',campus=id==='uia'
 // KartaView 813201674 and 813202362. Painted piers, open rails and
 // street trees behind a low wall. Leave the gate and driveway open.
 for(let i=-Math.floor(w/8);i<=Math.floor(w/8);i++){
   if(Math.abs(i)<2)continue
   anchor(scene,d+i*4,10.56*s,-s*Math.PI/2)
   b.box(0,.36,0,4.08,.93,.34,campus?'#444445':'#c6c1a7')
   b.box(1.96,1.27,0,.47,2.65,.49,orange?'#d8703c':campus?'#514743':'#6f9271')
   b.box(1.96,2.61,0,.62,.16,.64,'#ddcfbc')
   for(const y of [.85,2.12])b.box(0,y,0,4,.094,.09,campus?smoke:white)
   for(let k=0;k<18;k++){
     const x=k*.21-1.83
     b.quad([x,.74,0],[x+.045,.74,0],[x+.045,2.21,0],[x,2.21,0],campus?'#272731':white)
   }
   if(i%2===0)scene.plant(d+i*4,13.75*s,3,8.48+2*Math.sin(d+i))
 }
 anchor(scene,d,11.64*s,-s*Math.PI/2)
 for(const x of [-5.91,5.91]){
   b.box(x,2.49,0,.85,5.14,1.63,campus?smoke:teal)
   b.box(x,.41,0,1.26,.99,1.99,'#706556')
 }
 b.box(0,5.26,0,13.71,.32,2.68,campus?'#a96e42':'#3d6350')
 plate(scene,id,0,5.36,1.45,11.68,1.48)
}
function property(scene,site){
 const {props:b,road,plant,parked}=scene
 const {d}=site,s=Math.sign(site.x)
 const [id,w,depth,front]=pondokLot(site)
 const mall=id==='plaza'||id==='ramayana'
 const edge=s>0?Math.max(9.2,roadReserve(road,d)+.76):9.2
 anchor(scene,d,front*s,-s*Math.PI/2)
 institution(scene,id,w,depth)
 // The bend cuts across the access road. Pave the forecourt in strips
 // aligned with the local tangent, so the concrete never covers asphalt.
 const reach=mall?w/2+3:w/2
 for(let u=2-reach;u<reach;u+=4){
   const at=d+u
   const start=mall?9.8:edge
   anchor(scene,at,start*s,-s*Math.PI/2)
   const end=front-start+3
   b.quad([-2.07,.035,0],[2.07,.035,0],[2.07,.035,-end],[-2.07,.035,-end],mall?'#77766b':'#92897d')
   if(Math.abs(u)>9&&front>17){
     const row=mall?10.67:6.62
     b.box(0,.056,-row,.094,.018,4.64,'#e6d8a1')
     if(!station[id]&&Math.cos(u*3.2+d)>.04)scene.parking?.push({
       ...road.at(at+1.76,(start+row)*s),turn:s*Math.PI/2,
       tint:[white,'#796458','#6b7175','#ad402c'][Math.floor(Math.abs(u/4))%4]})
   }
 }
 if(['uia','rsud','putri','poncol','jati','jatibening'].includes(id))boundary(scene,id,d,s,w)
 if(mall){
   for(let i=-3;i<=3;i++){
     if(!i)continue
     plant(d+11*i,14.9,1,10.77+1.29*Math.cos(i+d))
   }
   pylon(scene,d-w/2+7,14.16,id,9.04,2.86,12.73)
   if(id==='plaza'){
     // Entry tower at the car access, legible after rounding the bend.
     pylon(scene,d+27,13.8,id,9.74,2.53,9.45)
     plate(scene,'cinema',0,7.21,.28,6.44,1.43)
     plate(scene,'buku',0,5.67,.28,6.44,1.46)
   }
   pylon(scene,d-4,11.73,'masuk',3.87,1.68,4.87)
 }else if(station[id]||['naga','bsi','pilar','tiptop','superindo'].includes(id)){
   pylon(scene,d-w/2+4,(edge+2.8)*s,id==='bsi'?'kampus':id,4.32,2.24,6.49)
   if(!station[id])for(const i of [-1,1])plant(d+i*w*.37,(edge+4.7)*s,1,9.35)
 }
 if(!station[id])for(let i=0;i<8;i++){
   parked.push({...road.at(d+8.1+i*1.03,(edge+3.04)*s),turn:.92+i*.06,tint:[white,'#5d6364','#a3432c'][i%3]})
 }
}
// Fruit and vegetable pitches along the south curb (806722130,
// 813202486). Awnings angle toward the road above painted handcarts.
function market(scene,d,i){
 const {props:b,shops,low}=scene
 anchor(scene,d,-10.31,Math.PI/2)
 const cloth=['#b43625','#628449','#254969','#ad693b'][i%4]
 for(const x of [-1.91,1.91]){
   b.box(x,1.4,1.11,.077,2.85,.081,'#725845')
   b.box(x,1.64,-2,.092,3.31,.092,'#797569')
 }
 b.quad([-2.1,3.38,-2.49],[2.1,3.38,-2.49],[2.1,2.68,1.75],[-2.1,2.68,1.75],cloth)
 b.quad([-2.1,2.68,1.75],[2.1,2.68,1.75],[2.1,2.42,1.69],[-2.1,2.23,1.65],cloth,.8)
 b.box(0,.44,.31,3.7,.86,1.32,'#875939')
 shops.quad([-1.83,.86,.99],[1.83,.86,.99],[1.83,.18,.99],[-1.83,.18,.99],white,.92,[.008,.41,.22,.31])
 for(let j=0;j<4;j++){
   const x=j*.89-1.35
   b.box(x,.95,.31,.84,.27,1.23,'#bc8f5c')
   for(let k=0;k<(low?2:5);k++)b.box(x+Math.sin(k*13)*.23,1.09+.09*Math.cos(k),.6-k*.16,.31,.25,.33,['#b0aa40','#ac4230','#678346','#db963f'][(i+j)%4])
 }
 if(i%2)scene.parked.push({...scene.road.at(d+2.35,-8.86),turn:.83,tint:'#484649'})
}
// Bare sign backs around BCP, 951754890. Frame the tall lattice bays
// in green painted steel over the planted verge, with the hotel opposite.
function cyberPark(scene){
 const {props:b,plant,road}=scene
 for(const d of [16,51]){
   anchor(scene,d,-13.86,-.21)
   b.box(0,5.1,0,.89,10.31,.88,'#615e57')
   b.box(0,.83,0,1.76,1.87,1.75,'#908579')
   b.box(0,12.9,-.49,6.91,9.42,.18,'#3e6a62')
   for(let i=0;i<=6;i++){
     const x=i*1.12-3.36
     b.box(x,12.9,0,.083,9.48,.18,'#284d47')
     if(i===6)continue
     for(let j=0;j<6;j++){
       const y=8.31+j*1.55
       b.quad([x,y,.11],[x+.084,y,.11],[x+1.19,y+1.55,.11],[x+1.12,y+1.55,.11],smoke)
     }
   }
   for(let j=0;j<=6;j++)b.box(0,8.27+j*1.55,0,6.92,.097,.17,smoke)
   for(const s of [-1,1])b.box(3.39*s,13,-.14,.11,9.67,1.14,'#68836f')
 }
 for(let i=0;i<13;i++){
   const d=i*5.4
   plant(d,-9.74,2,1.19+.44*Math.sin(d))
   if(i%3===0){
     plant(d,-18.48,3,6.36+1.75*Math.cos(d))
     plant(d,23.06,1,9.6+.83*Math.sin(d))
   }
 }
 anchor(scene,29,32,-Math.PI/2)
 b.box(0,.01,0,56,.068,24,'#978d7f')
 for(const x of [-18,18]){
   b.box(x,.29,2.7,11,.58,6.64,'#80765e')
   b.box(x,.59,2.7,10.73,.12,6.36,'#5b6c34')
 }
 // Keep the forecourt of BCP open under the overpass. Its canopies
 // are well beyond the road edge, visible mainly on a landmark visit.
 anchor(scene,100,104,-Math.PI/2)
 b.box(0,0,0,81,.094,31,'#716f68')
 for(const s of [-1,1]){
   for(let i=0;i<=8;i++){
     const u=s*(7.4+i*3.5)
     b.box(u,.078,0,.092,.04,5.64,'#eddec1')
     if(i===8||i%4===1)continue
     const x=u+s*1.72
     scene.parking?.push({...road.at(100-x,104),turn:s*Math.PI/2,
       tint:[white,'#988c80','#50636f','#a2402c'][i%4]})
   }
 }
 for(const i of [-3,-2,-1,1,2,3]){
   plant(100+i*11.2,94.86,1,8.61+1.06*Math.sin(i))
   plant(100+i*11.2,113.84,3,6.74+1.32*Math.sin(i))
 }
}
// Retail workshops at 951756702 and 969362250. Stacked tyres with
// silver wheel centres, striped fascia, roller-door recess and compressor.
function workshop(scene,d){
 const {props:b,shops,parked}=scene
 anchor(scene,d,-11.3,Math.PI/2)
 b.box(0,2.37,-4.5,10.61,4.94,9.31,'#72675c')
 b.box(0,2.29,.27,9.91,4.67,.21,'#242423')
 shops.quad([-4.84,3.91,.39],[4.84,3.91,.39],[4.84,.22,.39],[-4.84,.22,.39],white,.7,[.66,.092,.82,.008])
 b.box(0,4.62,.98,11.22,.32,2.09,'#a99986')
 plate(scene,'ban',0,4.73,2.09,10.29,1.46)
 for(const x of [-4.79,4.79])b.box(x,2.2,.92,.31,4.41,.69,red)
 for(let i=0;i<7;i++){
   const x=i%4*1.03-4.1,y=.52+Math.floor(i/4)*.94
   const edge=(k,r,z)=>[x+Math.cos(k*Math.PI/6)*r,y+Math.sin(k*Math.PI/6)*r,z]
   for(let k=0;k<12;k++){
     b.quad(edge(k,.49,1.39),edge(k+1,.49,1.39),edge(k+1,.49,1.78),edge(k,.49,1.78),'#181b1d')
     b.quad(edge(k,.49,1.78),edge(k+1,.49,1.78),edge(k+1,.34,1.78),edge(k,.34,1.78),'#252625')
     b.quad(edge(k,.34,1.76),edge(k+1,.34,1.76),edge(k+1,.057,1.76),edge(k,.057,1.76),k%2?'#e3e1d9':smoke)
   }
 }
 b.box(4,.43,1.82,1.25,.48,.46,'#bb4422')
 b.box(4.14,.82,1.81,.66,.34,.33,smoke)
 parked.push({...scene.road.at(d+1,-9.28),turn:1.03,tint:'#b9c7d0'})
}
// The faceted blue-green dome and pale pink porch at 951763282.
// Preserve this observed shape without assigning an unverified name.
function dome(scene){
 const {props:b,plant}=scene
 anchor(scene,4805,-14.98,Math.PI/2)
 block(scene,16.87,15.53,2,'#e5b9a1','#ccb19d')
 b.box(0,4.62,1.19,17.8,.54,4.23,'#e6c4ab')
 for(const x of [-7.44,-3.75,3.75,7.44]){
   b.box(x,2.28,2.68,.58,4.59,.59,'#d4ad92')
   b.box(x,4.32,2.68,.94,.37,.97,'#dac2a9')
 }
 b.box(0,9.32,-5.31,11.53,.92,10.67,'#e5c8ad')
 const ring=(i,r,y)=>[r*Math.cos(i*Math.PI/12),y,r*Math.sin(i*Math.PI/12)-5.32]
 const profile=[[5.12,9.64],[5.33,10.24],[5.13,11.63],[4.32,13.07],[3.09,14.33],[.24,16.08]]
 for(let j=1;j<profile.length;j++)for(let i=0;i<24;i++){
   const lo=n=>ring(n,...profile[j-1]),hi=n=>ring(n,...profile[j])
   b.quad(lo(i),lo(i+1),hi(i+1),hi(i),j===1?'#a97946':(i+j)%2?'#789ba1':'#64878f')
   b.quad(lo(i),lo(i+.076),hi(i+.076),hi(i),'#394f58')
 }
 b.box(0,16.61,-5.32,.092,1.37,.091,'#b88436')
 for(const sign of [-1,1]){
   plant(4805+sign*8,-11.17,1,7.83)
   for(let j=0;j<4;j++)plant(4805+sign*(3+j*1.53),-9.86,2,1.88)
 }
}
function southernApproach(scene){
 const {here,props:b,plant}=scene
 if(here(29))cyberPark(scene)
 for(let d=819;d<901;d+=3){
   if(!here(d))continue
   anchor(scene,d,-8.65,Math.PI/2)
   b.box(0,.24,0,3.08,.54,.43,d%2?'#d4cebc':'#534f41')
   b.box(-1.49,1.79,0,.091,3.24,.085,'#c48c30')
   for(const y of [.63,1.42,3.38])b.box(0,y,0,3.08,.097,.092,y>2?'#b98337':'#b7372a')
   for(let i=0;i<9;i++){
     const x=i/3-1.44
     b.quad([x,.5,0],[x+.036,.5,0],[x+.036,1.45,0],[x,1.45,0],'#342d29')
     b.quad([x,1.47,0],[x+.02,1.47,0],[x+.29,3.33,0],[x+.27,3.33,0],'#665d4d')
   }
 }
 for(const d of [909,916,924,937,948])if(here(d))plant(d,-11.43,0,14.05+2.72*Math.cos(d))
 if(here(4805))dome(scene)
 for(const d of [1560,8682])if(here(d))workshop(scene,d)
}
export function pondokScenery(scene){
 const {road,here,plant}=scene
 const records=places[road.key]||[]
 if(road.key==='pondok-gede')southernApproach(scene)
 for(const site of records){
   if(pondokLot(site)&&here(site.d))property(scene,site)
 }
 if(road.key==='jatiwaringin'){
   for(let d=3;d<140;d+=10){
     if(!here(d))continue
     if(d<76||d>109)plant(d,-10.54,0,12.61+2.4*Math.sin(d))
     plant(d,19.56,d%3?0:1,11.79+2.61*Math.cos(d))
     plant(d,26.81,0,9.76+3*Math.sin(d))
     plant(d-3,31.98,3,7.02+2*Math.sin(d))
   }
 }
 const plaza=records.find(p=>p.way===158663679)
 if(!plaza)return
 // A line of shaded car bays and recessed shops continues past the
 // main entrance (813202642). The driveway between them stays open.
 const row=plaza.d+86
 if(here(row)){
   anchor(scene,row,27.71,-Math.PI/2)
   block(scene,66,16,2,'#d6c59c','#c58e43')
   const b=scene.props
   b.box(0,4.34,2.19,67,.46,5.79,'#b2a38b')
   for(let i=-5;i<=5;i++){
     b.box(i*6,2.04,4.09,.4,4.29,.4,'#bc965f')
     if(i%3!==0)scene.parking?.push({...road.at(row+i*6,18.79),turn:1.42,tint:[white,'#6f7692','#ad533d'][Math.abs(i)%3]})
   }
 }
 for(let i=-12;i<=12;i++){
   const d=plaza.d+i*9
   if(!here(d)||Math.abs(i)<5)continue
   const x=i>0?48:21
   plant(d,x,0,13.7+3.25*Math.sin(i))
 }
 for(let i=0;i<9;i++){
   const d=plaza.d-339+i*4.61
   if(here(d))market(scene,d,i)
 }
 const bazaar=plaza.d-93
 if(here(bazaar)){
   anchor(scene,bazaar,-13.15,Math.PI/2)
   block(scene,18.86,16.34,3,'#30609d','#2e6397')
   for(const x of [-6,0,6])scene.props.box(x,7.21,1.15,.83,11.51,.71,'#e6ba44')
   plate(scene,'pasar',0,4.01,1.83,13.51,1.46)
   pylon(scene,bazaar-6,-10.09,'toko',3.56,1.84,7.6)
 }
 for(let i=-11;i<12;i++){
   const d=plaza.d+i*10.14
   if(here(d)&&Math.abs(i)>4)plant(d,11.83,i<0?0:1,10+2*Math.sin(d))
 }
}
