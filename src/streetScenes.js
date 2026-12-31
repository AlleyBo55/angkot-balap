// Street details from the mapped POIs and dated KartaView stops. Distances
// follow the same route origin as places.json. Shapes and sizes are estimates.
// All the paint and steel go into the district's existing opaque prop batch.
import {photoPanel} from './structureFinish.js'
import {pekayon} from './pekayon.js'
import {roadReserve} from './boulevards.js'
import {shelterAt,shelter} from './halte.js'
import branches from './sideRoads.json' with {type:'json'}

const hasibuan='13889,5245-15802,9280',rush='10073,8202-12224,11301'
const steel='#64737b',cream='#edead7',glass='#2b4553',burgundy='#853635'
const bay=8.38
const halfTurn=Math.PI/2
const approach=(road,d,x,props,turn=0)=>{
 const p=road.at(d,x)
 props.set(p.x,p.z,-p.a-halfTurn+turn)
}
const nearBranch=(road,d,side,room)=>(branches[road.key]||[]).some(([m,s,w,dz,dx])=>
 side===s&&Math.abs(m-d)<room+w*.5*Math.hypot(dz,dx)/Math.abs(dx))

// Extrude an oblique or upright bar in the local elevation plane.
function stroke(b,x,y,u,v,z,width,depth,color){
 const len=Math.hypot(x-u,y-v),a=(v-y)*width/(2*len),h=(x-u)*width/(2*len)
 const p=[x+a,y+h,z],q=[u+a,v+h,z],r=[u-a,v-h,z],s=[x-a,y-h,z]
 const back=([x,y])=>[x,y,z-depth]
 b.quad(p,q,r,s,color)
 b.quad(back(p),back(s),back(r),back(q),color,.72)
 b.quad(p,back(p),back(q),q,color,.66)
 b.quad(r,back(r),back(s),s,color,.55)
 b.quad(q,back(q),back(r),r,color,.76)
 b.quad(s,back(s),back(p),p,color,.72)
}
const glyphs={
 M:[[[0,0],[0,1],[.4,.47],[.8,1],[.8,0]]],
 K:[[[0,0],[0,1]],[[0,.4],[.69,1]],[[.21,.57],[.73,0]]],
 O:[[[.21,0],[.08,.05],[0,.22],[0,.78],[.08,.95],[.21,1],[.5,1],[.63,.95],[.71,.78],[.71,.22],[.63,.05],[.5,0],[.21,0]]],
 T:[[[0,1],[.75,1]],[[.375,0],[.375,1]]],
 A:[[[0,0],[.35,1],[.39,1],[.74,0]],[[.11,.32],[.62,.32]]],
 B:[[[0,0],[0,1],[.45,1],[.6,.93],[.64,.81],[.64,.67],[.57,.56],[.41,.51],[0,.51]],[[.41,.51],[.59,.45],[.69,.34],[.69,.17],[.58,.04],[.45,0],[0,0]]],
 E:[[[.68,1],[0,1],[0,0],[.68,0]],[[0,.5],[.57,.5]]],
 S:[[[.68,.82],[.6,.96],[.47,1],[.18,1],[.04,.91],[0,.74],[.07,.62],[.56,.43],[.68,.32],[.66,.13],[.53,.02],[.21,0],[.08,.04],[0,.18]]],
 I:[[[.22,0],[.22,1]]],
 N:[[[0,0],[0,1],[.69,0],[.69,1]]],
}
function letter(b,key,x,y,z,height,color,depth){
 for(const line of glyphs[key])for(let i=1;i<line.length;i++){
   const [a,h]=line[i-1],[u,v]=line[i],overlap=.04*height/Math.hypot(u-a,v-h)
   const dx=(u-a)*overlap,dy=(v-h)*overlap
   stroke(b,x+a*height-dx,y+h*height-dy,x+u*height+dx,y+v*height+dy,z,.156*height,depth,color)
 }
}

// KOTA BEKASI beside Hutan Kota, northbound at the split for Summarecon.
// 2020 frame 766637766 shows the white finish before the red/white repaint.
function cityLetters(b){
 b.box(0,.31,-.19,30.6,.65,1.68,'#615547')
 b.box(0,.67,-.18,30.9,.12,1.77,'#c2b8a2')
 for(let i=0;i<10;i++){
   const x=i*2.93-14.57+(i>=4?1.24:0)
   letter(b,'KOTABEKASI'[i],x,.91,.32,2.68,i<4?'#db3634':'#fff8ef',.55)
   b.box(x+.92,.75,.05,2.34,.2,.84,'#86817c')
   b.box(x+.82,.35,.71,.52,.14,.19,'#ded2b2')
 }
}

// Above the maroon Pekayon shophouse, the stepped Dutch gable and four
// open vanes are visible before its storefront comes into view (951757190).
function bakery(b){
 b.box(0,5.28,-4.26,7.66,10.56,8.35,'#c9b89e')
 b.box(0,3.42,-.1,7.78,.42,1.6,burgundy)
 b.box(0,3.83,-.11,7.7,.43,1.22,'#ebe1c7')
 for(const x of [-2.55,0,2.55]){
   b.box(x,1.57,-.046,2.26,2.88,.12,glass)
   // Individual recessed panes and a raised sill inside each jamb.
   // The glass sample is from the facing shop in the same street view.
   for(const offset of [-.55,.55])
     inset(b,'pane',x+offset,1.35,.02,1.055,2.17)
   b.box(x,1.56,.04,.056,2.82,.082,'#695d51')
   b.box(x,2.48,.03,2.27,.088,.1,'#987d57')
   b.box(x,1.57,.074,2.27,.051,.067,'#8d7f6f')
   b.box(x,.117,.114,2.3,.204,.39,'#e2d5bd')
   if(!x)for(const s of [-1,1])b.box(.116*s,1.18,.095,.034,.48,.062,'#c7b286')
   for(const y of [5.52,8.19]){
     b.box(x,y,-.044,1.93,2.31,.14,burgundy)
     for(const k of [-1,0,1]){
       b.box(x+k*.56,y,.035,.43,1.88,.055,'#493e45')
       b.box(x+k*.56,y-.13,.083,.43,.073,.086,'#bc897a')
     }
     b.box(x,y-1.11,.018,2.12,.12,.29,'#e7e0d3')
   }
 }
 for(const x of [-3.71,-1.28,1.28,3.71]){
   b.box(x,6.91,.11,.24,6.2,.31,cream)
   b.box(x,1.61,.18,.26,3.19,.57,burgundy)
 }
 b.box(0,.056,.444,7.68,.149,.874,'#987f68')
 b.box(0,10.46,-4.22,7.81,.27,8.59,cream)
 for(const side of [-1,1]){
   b.box(side*3.81,7.43,-1.36,.16,6.16,2.47,burgundy)
   // Carry the plinth around exposed returns and ground the drainpipe.
   b.box(side*3.85,.29,-4.25,.08,.58,8.35,'#866e58')
   b.box(side*3.91,5.22,-7.91,.106,10.4,.106,'#957f6a')
   for(const z of [-3.74,-5.74,-7.42]){
     const slot=(u,y,h,c)=>{
       const p=side*u,l=z-.56,r=z+.56
       b.quad([p,y+h,l],[p,y+h,r],[p,y,r],[p,y,l],c,.68)
     }
     slot(3.842,8.24,.67,'#4b4c42')
     b.box(side*3.89,8.18,z,.23,.084,1.27,cream)
     for(const y of [8.5,8.72])slot(3.86,y,.068,'#b8a88e')
   }
   for(const y of [5.73,8.31])for(const z of [-2.11,-1.41,-.71]){
     b.box(side*3.88,y,z,.084,1.87,.51,'#58494d')
     b.box(side*3.94,y+.11,z,.13,.092,.55,'#b98d7a')
   }
 }
}
function disc(b,y,z,r,c,n=16){
 const point=i=>[Math.cos(i*Math.PI/n)*r,y+Math.sin(i*Math.PI/n)*r,z]
 for(let i=0;i<n;i++)b.quad(point(i),point(i+1),point(-i-1),point(-i),c)
}
function inset(b,name,x,y,z,w,h){
 const l=x-w*.5,r=x+w*.5,t=y+h*.5,s=y-h*.5
 photoPanel(b,[[l,t,z],[r,t,z],[r,s,z],[l,s,z]],name)
}
// The gable faces southbound traffic. Keep that orientation even when
// driving past it in the opposite direction on the Galaxy course.
function windmill(b){
 b.box(0,11.43,0,4.38,2.18,4.38,cream)
 for(const x of [-2,2])for(const z of [-2,2]){
   b.box(x,11.41,z,.62,2.04,.62,burgundy)
   b.box(x,12.48,z,.78,.19,.78,'#a05248')
   b.box(x,12.61,z,.88,.12,.88,cream)
 }
 for(const [i,w] of [4.46,3.93,3.56,3.42,3.31].entries()){
   b.box(0,12.72+.39*i,0,w,.41,w,cream)
   b.box(0,12.91+.39*i,0,w+.15,.094,w+.15,'#dfd2c0')
 }
 for(const side of [-1,1]){
   stroke(b,0,15.06,side*1.87,14.42,1.93,.23,.44,cream)
   b.box(side*1.67,13.62,1.81,.14,1.86,.16,'#d6c5b5')
   disc(b,13.57,side*2.034,.69,'#d6c5b5')
   disc(b,13.57,side*2.044,.56,'#965345')
 }
 b.box(0,15.72,0,2.11,1.8,2.11,'#38745b')
 b.box(0,16.58,0,2.39,.22,2.39,'#215d48')
 const hub=16.94
 for(let i=0;i<4;i++){
   const a=Math.PI*.19+i*halfTurn,u=Math.cos(a),v=Math.sin(a)
   const beam=(t,w)=>[u*t-v*w,hub+v*t+u*w]
   stroke(b,0,hub,...beam(2.73,0),1.58,.09,.15,'#5a3825')
   stroke(b,...beam(.81,.39),...beam(2.73,.39),1.58,.055,.087,'#7e6254')
   for(let j=0;j<=5;j++){
     const t=.81+.384*j
     stroke(b,...beam(t,0),...beam(t,.41),1.588,.058,.079,'#9f7c62')
   }
 }
 b.box(0,hub,1.07,.43,.43,1.43,'#733733')
 b.box(0,hub,1.83,.19,.19,.22,'#ecc29b')
}

// Markers at bus stop records that lie on or beside the route, including
// the Ahmad Yani pedestrian bridges. Keep the stairs and side streets free.
function stopPlacement(road,records,site){
 if(Math.abs(site.x)>30)return null
 const side=Math.sign(site.x)||-1
 const x=side*Math.max(8.86,side>0?roadReserve(road,site.d)-1:0)
 for(const offset of [0,4,-4,8,-8,12,-12]){
   const d=site.d+offset
   if(records.some(p=>p.kind==='footbridge'&&d>=p.d-15&&d<=p.d+3))continue
   if(nearBranch(road,d,side,2))continue
   return [d,x]
 }
 return null
}
function busStop(b){
 // Blue bus pictogram on the two-sided flag, striped steel support.
 b.box(0,1.75,0,.085,3.5,.085,steel)
 b.box(0,.32,0,.21,.58,.21,'#767574')
 for(const y of [.85,1.26])b.box(0,y,0,.096,.17,.096,'#ffb937')
 b.box(0,3.13,0,.88,1.06,.13,cream)
 b.box(0,3.21,0,.813,.81,.16,'#225993')
 b.box(0,2.72,0,.82,.067,.166,'#e3be52')
 b.box(0,3.235,0,.51,.521,.17,cream)
 b.box(0,3.283,0,.423,.223,.178,'#1a4567')
 for(const x of [-.16,.16]){
   b.box(x,2.938,0,.105,.114,.175,cream)
   b.box(x,3.075,0,.069,.067,.183,'#21476b')
 }
}
function speedLimit(b){
 // Cikunir, 892820766. The back is the galvanized blank, with two
 // saddle clamps. Keep the photographed 20 inside a true circular rim.
 b.box(0,1.68,0,.068,3.36,.068,steel)
 for(const y of [2.87,3.28])b.box(0,y,.035,.39,.058,.078,'#92938e')
 // Fold the aluminum rim around the edge so the two faces meet.
 const rim=(i,z)=>[.51*Math.cos(i*Math.PI/32),3.09+.51*Math.sin(i*Math.PI/32),z]
 for(let i=0;i<64;i++)
   b.quad(rim(i,.075),rim(i+1,.075),rim(i+1,.085),rim(i,.085),steel)
 disc(b,3.09,.075,.51,'#9b9e9d',32)
 disc(b,3.09,.085,.51,'#ca2733',32)
 disc(b,3.09,.09,.434,'#fff8e9',32)
 inset(b,'limit',-.003,3.09,.094,.599,.57)
 // The source has only seven pixels across the small unit label.
 for(const [i,k] of ['K','M'].entries())
   letter(b,k,.087+i*.094,3.242,.097,.094,'#29282c',.006)
}
function bankSign(b){
 // Hasibuan, 951754234. A single off-centre column continues up the
 // side of both lightboxes. Split the source at the overhead wires.
 b.box(-.92,4.24,0,.74,8.48,.39,'#bdbbb2')
 b.box(-.92,8.47,0,.78,.102,.43,'#999b96')
 b.box(.18,6.66,0,1.86,3.33,.52,cream)
 b.box(.18,3.44,0,1.86,3.12,.51,'#155376')
 inset(b,'bni',.18,6.975,.268,1.76,2.67)
 inset(b,'branch',.18,2.55,.268,1.76,1.21)
 // The crossing cables hide part of this line in the source.
 for(const [i,k] of ['A','T','M'].entries())
   letter(b,k,-.31+i*.353,4.45,.279,.327,'#e4f1ed',.02)
 b.box(.18,3.93,.253,1.76,.62,.042,cream)
 for(const x of [-.727,1.087])b.box(x,5.08,.242,.055,6.44,.086,'#b2b5a9')
 for(const y of [1.87,3.23,4.99,8.33])b.box(.18,y,0,1.9,.064,.56,steel)
 for(const y of [3.54,4.35,7.95])b.box(.18,y,-.29,1.79,.096,.12,steel)
}
function galaxyStandard(b){
 // Tall suspended strips and squared arms in frame 951761766.
 b.box(0,4.88,0,.13,9.76,.13,steel)
 b.box(0,.44,0,.36,.87,.36,'#87837b')
 for(const z of [-.78,.78]){
   b.box(0,7.24,z,.084,3.41,.067,'#cbd0ca')
   b.box(0,8.91,z*.5,.111,.108,.84,steel)
   b.box(0,7.27,z,.094,3.17,.04,'#fff7d4')
 }
 b.box(0,9.41,0,.37,.26,1.12,steel)
 b.box(0,9.65,0,.094,.06,1.66,'#bfc3be')
}
// Precast wall panels below the clay roofs at Cikunir (892820766).
function panelWall(b){
 b.box(0,1.09,0,6.09,2.31,.225,'#c6c2b6')
 for(const y of [.44,.89,1.34,1.79,2.24])
   b.box(0,y,.118,6.07,.028,.018,'#938c7e')
 for(const x of [-1.5,1.5])b.box(x,1.15,0,.149,2.38,.322,'#c3bfb4')
 b.box(0,.08,.148,6.1,.21,.072,'#8b8275')
}
// Right-hand ramp seen from the southbound starting straight (951753734).
// Follow successive samples so the wall stays outside the curved shoulder.
function ramp(road,key,b){
 for(let d=Math.max(0,key*120);d<Math.min(284,(key+1)*120);d+=4){
   const p=road.at(d),q=road.at(d+4)
   const h=at=>Math.max(0,1-at/284)*6.3
   const v=(p,x,y)=>[p.x-x*Math.sin(p.a),y,p.z+x*Math.cos(p.a)]
   b.set()
   for(const [x,y,u,t,c] of [
     [8.59,-.28,8.59,.21,'#62625c'],[8.59,.21,8.92,.67,'#b3b1a4'],
     [8.92,.67,8.95,.98,'#bab4a6'],[8.95,.98,9.48,.98,'#dbd2bd'],
     [9.48,.98,9.48,0,'#9b978d'],[9.48,0,18.96,0,'#575651']
   ])b.quad(v(p,x,h(d)+y),v(p,u,h(d)+t),v(q,u,h(d+4)+t),v(q,x,h(d+4)+y),c)
   b.quad(v(p,8.74,-.18),v(p,8.74,h(d)),v(q,8.74,h(d+4)),v(q,8.74,-.18),d%16?'#858278':'#928d81')
   approach(road,d,8.66,b)
   b.box(0,h(d)*.5,0,.098,h(d)+.17,.134,'#79766f')
   if(d%32===8){
     const y=h(d)+.78
     stroke(b,0,y,-.7,y+4.82,0,.13,.13,steel)
     stroke(b,-.7,y+4.82,-.22,y+8.32,0,.13,.13,steel)
     b.box(.74,y+7.4,0,2.38,.091,.18,steel)
     b.box(1.85,y+7.3,0,.72,.086,.27,cream)
   }
 }
}

// Approximate the tower group visible through the north end of the
// Summarecon screen (766637902). Depth is compressed for the game fog.
function skyline(b,night){
 for(const [x,z,width,h,color] of [
   [-51,-5,21,26,'#557785'],[-24,-11,21,45,'#476e82'],
   [4,-2,23,35,'#dcc9ae'],[31,-9,22,34,'#c5b599'],[57,0,22,36,'#d3c6ae']
 ]){
   const half=width*.5,face=z+8,office=x<0
   b.box(x,h*.5-.19,z,width,h+.38,16,color)
   // Fenestration on the west return and the front elevation. The
   // apartment towers have deep slot windows and pale projecting fins.
   for(let i=0;i<7;i++){
     const u=x+width*(i-3)/7.52
     b.box(u,h/2,face+.097,width*(office?.121:.087),h,.24,office?(i%3?'#286483':'#335f79'):'#554f4b')
     if(!office&&i%2===1)b.box(u+width*.065,h*.5,face+.18,.41,h,.75,cream)
     if(office){
       const v=u-width*.066
       b.quad([v-.08,0,face+.249],[v+.08,0,face+.249],[v+.08,h,face+.249],[v-.08,h,face+.249],'#bdd1ce')
     }
   }
   for(let y=2.7;y<h-.4;y+=2.72){
     const edge=x-half-.045,tone=office?'#37718a':'#6c6860'
     b.quad([edge,y-2,z-7],[edge,y,z-7],[edge,y,face-1],[edge,y-2,face-1],tone)
     b.box(x,y,face+.281,width+.12,office?.105:.4,.52,office?'#86a5aa':color)
     if(night)for(let i=0;i<7;i++)if(Math.sin(x*13+i*4+y*21)>.34){
       const u=x+width*(i-3)/7.52,v=face+.232
       b.quad([u-1,y-2,v],[u+1,y-2,v],[u+1,y-.42,v],[u-1,y-.42,v],'#ffb766',6)
     }
   }
   for(const u of [-6,-2,2,6])b.box(x-half-.092,h*.5,z+u,.31,h,.53,color)
   b.box(x,h,z,width+.62,.72,16.5,cream)
   b.box(x,h+1.42,z,width*.74,2.18,10,'#a89e93')
   if(x===-24){
     b.box(x+3,h-10,face+.29,3.6,2.7,.14,'#24384b')
     for(const u of [-8,8])b.box(x+u,h+1.81,z,.54,3.61,10,'#739397')
     b.box(x,h+3.52,z,width+4,.89,18,'#849696')
     b.box(x,h+3.91,z,width+5,.35,19.2,cream)
   }
 }
}

export const parkBoards=[
 {title:'KAWASAN TERTIB',lines:['ANDA MEMASUKI','KAWASAN TERTIB','LALU LINTAS'],color:'#126b4f'},
 {title:'JALUR KIRI',lines:['KENDARAAN RODA DUA','GUNAKAN JALUR KIRI'],color:'#174b91'}
]
const isBakery=site=>site.name==='Holland Bakery Pekayon'
export function sceneReserves(road,records,areas){
 // Keep random stands out of the gate, park fence and arcade. The
 // smaller offsets retain mapped buildings behind those fences.
 const frame=pekayon[road.key]
 if(frame)areas.push([frame[0]+frame[1]*27,0,37,0,8.1])
 if(road.key==='galaxy-park')areas.push([23,-1,32,0,18])
 if(road.key==='cikunir-crossing')areas.push([1147,-1,52,0,10.55],[665,-1,65,0,41],[665,1,65,0,22])
 // Clear the footprint of the parallel Jakarta–Cikampek carriageways.
 if(road.key===rush)areas.push([660,-1,660,0,43],[2020,-1,160,0,43])
 if(road.key==='bekasi-kota')areas.push([1681,-1,47,0,8])
 if(road.key===rush)areas.push([2761,-1,15,0,8])
 if(road.key===hasibuan)areas.push([41,-1,48,0,10])
 if(road.key===hasibuan)areas.push([142,1,142,0,19.6],[566,-1,5,0,13])
 if(road.key==='bekasi-kota')areas.push([2236,-1,27,0,22])
 for(const p of records){
   if(isBakery(p))areas.push([p.d,Math.sign(p.x),5,0,21])
   const stop=p.kind==='bus'&&shelterAt(p)
   if(stop)areas.push([stop.d,Math.sign(stop.x),5,7.8,10.95])
 }
}

export function streetScenes(road,key,records,b,kit,sign,quality,signs){
 const here=d=>Math.floor(d/120)===key
 const at=(d,x,turn=0)=>approach(road,d,x,b,turn)
 // 806720462 / 806720490. Green pedestrian barrier below the large
 // roadside trees. Keep the approach to the flyover completely open.
 if(road.key==='pondok-gede'){
   for(const [start,end] of [[4358,5082],[5602,6144]]){
     for(let d=start;d<end;d+=18){
       if(!here(d)||nearBranch(road,d,1,5))continue
       kit.add('Kelapa',road.at(d,bay),{turn:d*1.07,scale:[.93,1.08+.17*Math.sin(d),.93]})
     }
   }
 }
 if(road.key==='jatiwaringin'){
   for(let d=1;d<145;d+=3){
     if(!here(d)||d>=34&&d<=50||d>=73&&d<=112)continue
     at(d,-8.44,halfTurn)
     b.box(-1.5,.57,0,.076,1.16,.074,'#415f52')
     for(const y of [.18,1.08])b.box(0,y,0,3.03,.054,.056,'#537563')
     for(let i=0;i<10;i++){
       const x=i*.3-1.36
       b.quad([x,.18,0],[x+.032,.18,0],[x+.032,1.08,0],[x,1.08,0],'#365344')
     }
   }
 }
 // The shared Plaza approach in 813202578, 813202610 and 813202642.
 // Yellow coping on the stone wall, with blue ironwork between piers.
 const plaza=records.find(p=>p.way===158663679)
 if(plaza){
   for(let i=-28;i<31;i++){
     const d=plaza.d+i*4
     if(!here(d)||i>=-8&&i<=-5||i>=14&&i<=16||nearBranch(road,d,1,3))continue
     at(d,Math.max(8.95,roadReserve(road,d)+.35),-halfTurn)
     b.quad([-2.03,0,.14],[2.03,0,.14],[2.03,.82,.14],[-2.03,.82,.14],'#837f71')
     b.box(0,.84,.02,4.07,.16,.32,'#dea257')
     b.box(2,1.73,0,.33,1.85,.33,'#e9e8da')
     b.quad([1.79,2.65,.22],[2.21,2.65,.22],[2.21,2.77,.22],[1.79,2.77,.22],'#aaa797')
     for(const y of [1.02,2.36])b.quad([-2,y,0],[2,y,0],[2,y+.066,0],[-2,y+.066,0],'#2f4a61')
     for(let j=0;j<12;j++){
       const x=j*.31-1.74
       b.quad([x,1,0],[x+.039,1,0],[x+.039,2.49,0],[x,2.49,0],'#273847')
       // Two irregular courses of light fieldstone.
       const u=(j%6)*.66-1.97,v=.058+Math.floor(j/6)*.36
       b.quad([u,v+.08,.145],[u+.55,v,.145],[u+.62,v+.29,.145],[u+.07,v+.32,.145],j%3?'#c8c9b8':'#acb5ad')
     }
   }
 }
 for(const p of records){
   if(p.kind==='bus'){
     if(Math.abs(key*120+60-p.d)>72)continue
     const stop=stopPlacement(road,records,p)
     if(stop&&here(stop[0])){
       at(...stop);busStop(b)
     }
     const site=shelterAt(p)
     if(site&&here(site.d)){
       const turn=-Math.sign(site.x)*halfTurn
       at(site.d,site.x,turn)
       if(signs)approach(road,site.d,site.x,signs,turn)
       shelter(b,signs,site,quality)
     }
   }
   if(isBakery(p)&&here(p.d)){
     const s=Math.sign(p.x)
     at(p.d,11*s,-s*halfTurn)
     bakery(b)
     sign(p.d,10.28*s,3.45,p.name,5.13,.4,-s*halfTurn)
     at(p.d,14.74*s,s>0?0:Math.PI)
     windmill(b)
     sign(p.d,14.74*s,11.6,p.name,3.22,.56,0,2.22)
   }
 }
 if(road.key==='bekasi-kota'){
   if(here(2232)){at(2232,-12.7,halfTurn);cityLetters(b)}
   // Anchor to the last bend instead of the tangent after the finish.
   if(here(2980)){
     const p=road.at(2980,73)
     b.set(p.x+96*Math.cos(p.a),p.z+96*Math.sin(p.a),-p.a-halfTurn-.39)
     skyline(b,quality?.climate?.night)
   }
 }
 if(road.key===hasibuan){
   // Two traffic-control signs on the city park side in frame 951753734.
   for(const [d,index] of [[16,0],[35,1]])if(here(d)){
     at(d,-8.58)
     const h=index?1.45:1.77
     b.box(0,3.285,0,.134,6.61,.134,steel)
     for(const y of [5.48,6.23]){
       b.box(1.205,y,.045,2.58,.092,.12,steel)
       b.box(0,y,0,.166,.157,.176,'#99998e')
     }
     b.box(1.65,5.96,.16,2.48,h,.105,cream)
     if(index)sign(d,-6.93,5.96,parkBoards[index].title,2.42,h-.061,0,.226)
     else inset(b,'park',1.65,5.96,.219,2.42,h-.061)
   }
   ramp(road,key,b)
   if(here(566)){at(566,-10.65);bankSign(b)}
 }
 if(road.key==='galaxy-park'){
   for(let d=22;d<442;d+=28)if(here(d)&&!nearBranch(road,d,1,6)){
     at(d,bay);galaxyStandard(b)
   }
 }
 if(road.key==='cikunir-crossing'){
   if(here(1112)){at(1112,-8.54);speedLimit(b)}
   for(let d=1104;d<1196;d+=6)if(here(d)){
     at(d,-10.48,halfTurn);panelWall(b)
   }
   for(let d=3271;d<3948;d+=17)if(here(d)&&!nearBranch(road,d,1,6)){
     const k=1.18+.091*Math.sin(d)
     kit.add('Kelapa',road.at(d,bay),{turn:d*1.07,scale:[1.14,k,1.14]})
     at(d,bay)
     b.box(0,.24,0,1.22,.35,1.31,'#7e7962')
     b.box(0,.42,0,1.11,.09,1.19,'#484532')
     for(const y of [.96,1.29,1.62])b.box(.023,y,0,.421,.331,.421,y===1.29?'#28745e':cream)
   }
 }
 b.set()
}
