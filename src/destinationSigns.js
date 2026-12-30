import {directionsFor} from './navigation.js'
import {streetSides} from './streetSide.js'
import places from './places.json' with {type:'json'}

// Chainages in metres on the named OpenFreeMap centre lines. The first
// destination always follows the race. Remaining labels describe real exits
// or the side of a mapped landmark, never the player's next manoeuvre.
// Columns: junction, lead distance, course, optional side destination, source.
// Unspecified exit sources are keyed by the surveyed junction in streetBlades.
const corridors={
 'pondok-gede':[
   [524,99,'Pekayon'],
   [1164,93,'Pekayon Raya'],
   [1596,90,'Pekayon Raya'],
   [2720,92,'Pekayon Raya'],
   [3236,108,'Pulau Ribung'],
   [4324,108,'Pulo Sirih Utama','Grand Galaxy Park',[9881,11395,9814,12162]],
   [5128,96,'Taman Aster'],
   [5580,95,'Taman Galaxy'],
   [6356,90,'Cikunir Raya'],
   [7704,98,'Suluki Cempaka'],
   [8472,98,'Cempaka Raya'],
   [8720,104,'Dr. Ratna'],
   [10736,98,'Jatikramat'],
   [12040,114,'Jatikramat'],
   [13480,112,'Jatimakmur'],
   [14836,102,'Pondok Gede'],
   [16232,104,'Plaza Pondok Gede'],
   [16564,92,'Plaza Pondok Gede']
 ],
 'jatiwaringin':[
   [180,94,'Jatiwaringin'],
   [1364,110,'Pondok Gede'],
   [2450,102,'Jatiwaringin'],
   [4336,115,'Pondok Gede'],
   [4552,90,'Plaza Pondok Gede'],
   [4868,94,'Plaza Pondok Gede']
 ],
 kalimalang:[
   [202,100,'Kalimalang','Bintara Jaya'],
   [1032,100,'Bekasi Kota','Caman Raya'],
   [2760,100,'K.H. Noer Ali','Jakasampurna'],
   [2986,101,'K.H. Noer Ali','Univ. Gunadarma J1','Universitas Gunadarma Kampus J1'],
   [3246,100,'Bekasi Kota','Al-Azhar Jakapermai','Masjid Jami Al-Azhar Jakapermai'],
   [3559,98,'Bekasi Kota','Univ. Gunadarma J2','Universitas Gunadarma Kampus J2'],
   [3893,105,'Bekasi Kota','Grand Galaxy'],
   [5446,150,'Simpang BCP']
 ],
 '10073,8202-12224,11301':[
   [2204,93,'Bekasi Barat'],
   [2485,70,'Pekayon Raya'],
   [2918,92,'Pekayon Raya','Kemandoran'],
   [3924,104,'Pekayon Raya','Kemang Pratama']
 ],
 '13889,5245-15802,9280':[
   [483,104,'Ahmad Yani','Stadion Patriot','Stadion Patriot Candrabhaga'],
   [1427,100,'M. M. Hasibuan'],
   [1983,98,'M. M. Hasibuan','Veteran'],
   [3044,96,'M. M. Hasibuan']
 ],
 'pekayon-circuit':[
   [475,106,'Pekayon Raya','Kemang Pratama'],
   [584,44,'Pekayon Raya'],
   [1104,104,'Pulau Ribung'],
   [1524,88,'Bacang Raya','Grand Galaxy Park',[10954,11675,10911,11655]],
   [2180,84,'Bacang Raya'],
   [2244,31,'Bacang Raya'],
   [2308,32,'Bacang Raya'],
   [3016,86,'Kemandoran'],
   [3184,82,'Kemandoran'],
   [3288,42,'Kemandoran'],
   [3384,44,'Pekayon Raya']
 ],
 'galaxy-park':[
   [457,106,'Pulau Ribung'],
   [1120,104,'Pulau Ribung','Bacang Raya',[10954,11675,10964,11641]],
   [1552,100,'Pekayon Raya'],
   [2052,84,'Pekayon Raya'],
   [2164,68,'Pekayon Raya','Kemang Pratama'],
   [3170,46,'Pekayon Raya','Kemandoran'],
   [3616,79,'Ahmad Yani'],
   [4671,116,'Simpang BCP']
 ],
 'bekasi-kota':[
   [938,114,'Bekasi Cyber Park'],
   [1011,34,'Ahmad Yani'],
   [1076,30,'Stadion Patriot'],
   [2019,112,'Summarecon','Stadion Patriot','Stadion Patriot Candrabhaga'],
   [2252,38,'Flyover Summarecon']
 ],
 'cikunir-crossing':[
   [571,95,'Grand Galaxy','Jakarta',[11125,7869,11059,7862]],
   [1072,42,'Chandrabaga'],
   [1180,45,'Chandrabaga'],
   [1452,46,'Chandrabaga'],
   [1572,31,'Sedap Malam'],
   [2040,86,'Pulo Permatasari'],
   [2128,45,'Pulo Permatasari'],
   [2364,96,'Boulevard Raya'],
   [2820,98,'Taman Aster'],
   [3276,98,'Taman Galaksi'],
   [4040,86,'Cikunir Raya'],
   [5390,96,'Cikunir Raya','Suluki Cempaka']
 ]
}

// Use exactly the same smoothed approach and departure as the HUD. A
// side-street's centre can be a few metres away from the bend's peak.
// A mild curve on the through road still receives a straight-ahead arrow.
function exitDirection(road,d,source){
 if(typeof source==='string'){
   const site=places[road.key]?.find(p=>p.name===source&&p.d===d)
   return site?.x ? Math.sign(site.x) : null
 }
 if(source){
   // Unlabelled crossings in places.json: actual outbound segments from
   // roads.bin at Pulau Ribung/Bacang Raya and Simpang Chandrabaga.
   const [x,y,u,v]=source,i=Math.round(d/4)
   const [a,b]=road.raw[i],[p,q]=road.raw[i-7]
   const along=(a-p)*(u-x)+(b-q)*(v-y)
   const across=(a-p)*(v-y)-(b-q)*(u-x)
   return Math.abs(Math.atan2(across,along))<.42?0:Math.sign(across)
 }
 const sides=streetSides(road,d)
 return sides.length===1?sides[0]:null
}

const plans=new WeakMap()
export function routeBoards(road){
 if(plans.has(road))return plans.get(road)
 const rows=corridors[road.key]
 if(!rows)return []
 const turns=directionsFor(road,[]).filter(c=>c.amount>=.42)
 const boards=rows.map(([d,lead,name,other,source])=>{
   const cue=turns.find(t=>Math.abs(t.d-d)<=32)
   const branch=other?exitDirection(road,d,source):null
   const names=[name]
   const arrows=[cue?.side??0]
   if(branch!==null){names.push(other);arrows.push(branch)}
   return {d:d-lead,junction:d,paint:d-Math.min(44,Math.round(lead/2)),names,arrows}
 })
 plans.set(road,boards)
 return boards
}

const labels=[...new Set(Object.values(corridors).flat().flatMap(([, ,name,other])=>other?[name,other]:[name]))]
const columns=2,lines=Math.ceil(labels.length/columns)
export const destinationSize=[columns*384,(lines+1)*48]
export function drawDestinations(g){
 // Keep lettering and arrows on separate tiles of the same atlas. A
 // streamed board picks its arrow UVs from the road, without repainting.
 g.save()
 g.scale(.75,.75)
 g.fillStyle='#03613e'
 g.fillRect(0,0,512*columns,64*(lines+1))
 for(const [i,name] of labels.entries()){
   const x=i%columns*512,y=Math.floor(i/columns)*64
   g.fillStyle='#fffef1'
   g.textBaseline='middle'
   g.textAlign='center'
   g.font='bold 47px Arial, sans-serif'
   g.fillText(name,x+251,y+34,484)
   g.fillRect(x+500,y+3,3,58)
   g.fillRect(x+1,y+3,501,2)
   g.fillRect(x+1,y+59,501,2)
 }
 for(let i=0;i<6;i++){
   g.save()
   g.translate(i*64+32,lines*64+32)
   const route=i<3
   if(route){
     g.fillStyle='#ffcf30'
     g.fillRect(-30,-29,60,58)
   }else{
     g.fillStyle='#fffef1'
     g.strokeStyle='#fffef1'
     g.lineWidth=2
     g.strokeRect(-29,-28,58,56)
   }
   g.rotate((i%3-1)*Math.PI/2)
   g.fillStyle=route?'#123b32':'#fffef1'
   g.beginPath()
   g.moveTo(0,-21)
   for(const [x,y] of [[19,-3],[12,3],[5,-5],[5,20],[-5,20],[-5,-5],[-12,3],[-19,-3]])g.lineTo(x,y)
   g.fill()
   g.restore()
 }
 g.restore()
}

// Reuse the furniture batch for thermoplastic arrows. Local -Z points down
// the approach. Only mark the indicated outer lane for a turning branch.
function laneArrow(props,road,d,dir){
 const p=road.at(d,dir*4.92)
 props.set(p.x,p.z,-p.a-Math.PI/2)
 const y=dir ? .005 : .012
 function mark(a,b,c,e=c){
   const point=([x,z])=>[x*(dir||1),y,z]
   props.quad(point(a),point(b),point(c),point(e),'#dedbc9')
 }
 const shaft=dir?-1.04:-.72
 mark([-.16,shaft],[.16,shaft],[.16,2.24],[-.16,2.24])
 if(dir){
   mark([-.16,-1.04],[.3,-1.71],[.58,-1.37],[.16,-1.04])
   mark([.3,-1.71],[.71,-1.71],[.71,-1.37],[.58,-1.37])
   mark([.63,-2.24],[1.4,-1.54],[.63,-.84])
 }else mark([-.68,-.72],[0,-2.36],[.68,-.72])
}

export function destinationSigns(road,key,landmark,signs,props){
 for(const {d,paint,names,arrows} of routeBoards(road)){
   if(Math.floor(d/120)===key){
     landmark.add('BecakayuSign',d,0)
     const p=road.at(d)
     signs.set(p.x,p.z,-p.a-Math.PI/2)
     const width=512*columns,height=64*(lines+1)
     const rowHeight=1.68/names.length
     for(const [row,name] of names.entries()){
       const top=7.49-row*rowHeight,bottom=top-rowHeight
       function tile(l,r,x,y,w){
         signs.quad([l,top,.295],[r,top,.295],[r,bottom,.295],[l,bottom,.295],
           'white',1,[(x+1)/width,1-(y+1)/height,(x+w-1)/width,1-(y+63)/height])
       }
       const i=labels.indexOf(name)
       const split=-7.555+rowHeight
       tile(-7.555,split,(arrows[row]+1+3*row)*64,lines*64,64)
       tile(split,-.985,i%columns*512,Math.floor(i/columns)*64,512)
     }
   }
   // Road paint is route guidance. Never send racers toward a side street.
   if(Math.floor(paint/120)===key)laneArrow(props,road,paint,arrows[0])
 }
}
