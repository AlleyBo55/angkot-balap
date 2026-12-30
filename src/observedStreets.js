// Street-level features visible at specific camera stops in streetPhotos.
// The widths, spacing and heights are visual estimates in the racing frame.
// Keep the furniture in existing district buffers, including the alpha-cut
// tree atlas and local shop signs. No photographs are projected on the world.
import {pekayon} from './pekayon.js'
import {pondokScenery,pondokCourse} from './pondokScenery.js'
import branches from './sideRoads.json' with {type:'json'}

const rust='#796958',wire='#2b2826',concrete='#beb7a8'
const atlas=(l,t,r,b)=>[l/1254,1-t/1254,r/1254,1-b/1254]
const laundry=atlas(817,1080,1016,1141)
const food=atlas(925,729,1242,786)
const purple=atlas(394,405,657,473)
const dark=atlas(1030,134,1247,199)
const counters=[
 atlas(5,724,295,913),atlas(385,404,652,638),
 atlas(809,1078,1016,1240),atlas(1023,128,1243,326)
]

// Sagging service drops and the aerial feeder bundle. Endpoints are
// sampled in world coordinates so the cable terminates on the next pole.
function bundle(b,a,c,n,sag){
 b.set()
 for(let i=0;i<n;i++){
   const slack=sag*(.78+.34*Math.sin(i*5.1)+.11*(i%4))
   const pos=t=>[
     a.x+(c.x-a.x)*t+.042*Math.sin(i),
     a.y+(c.y-a.y)*t-4*t*(1-t)*slack+i*.081,
     a.z+(c.z-a.z)*t+.07*Math.cos(i)]
   let p=pos(0)
   for(let j=1;j<=6;j++){
     const q=pos(j/6),w=i%3?.024:.043
     b.quad(p,q,[q[0],q[1]+w,q[2]],[p[0],p[1]+w,p[2]],wire)
     p=q
   }
 }
}
function twig(b,x,y,u,v,w,t,color){
 for(const [a,z] of [[1,0],[0,1]]){
   const edge=(x,y,r)=>[x+a*r,y,z*r]
   b.quad(edge(x,y,w),edge(u,v,t),edge(u,v,-t),edge(x,y,-w),color,a?.86:.68)
 }
}
function pollard(b,lean){
 let x=0,y=-.1,w=.33
 for(const [u,v,r] of [[.22,1.24,.27],[.11,2.3,.25],[.29,3.1,.22],[1.02,3.81,.165],[1.1,3.99,.16]]){
   twig(b,x,y,u*lean,v,w,r,'#654b39')
   x=u*lean;y=v;w=r
 }
 twig(b,.25*lean,2.91,-.49*lean,3.43,.14,.101,'#5f4736')
 twig(b,-.49*lean,3.43,-.85*lean,4.56,.101,.086,'#553f31')
 twig(b,-.85*lean,4.56,-2.07*lean,5.29,.086,.032,'#634836')
 twig(b,-1.38*lean,4.86,-1.71*lean,5.54,.052,.021,'#6b5241')
 twig(b,.61*lean,3.38,.42*lean,4.17,.085,.051,'#533e2e')
}
function gatehouse(b){
 b.box(0,1.17,0,3.4,2.51,3.74,'#daceb2')
 b.box(1.71,1.63,0,.05,1.17,2.46,'#473e33')
 for(const z of [-1.25,-.67,0,.67,1.25])b.box(1.76,1.62,z,.072,1.25,.054,rust)
 b.box(0,2.51,0,4.36,.22,4.43,'#75503a')
 // Overlapping rows converge on the small hipped roof.
 for(let k=0;k<6;k++){
   const r=2.27-k*.372,t=r-.396,y=2.57+k*.182
   const point=(i,r,y)=>[i%4<2?r:-r,y,i%4===1||i%4===2?r:-r]
   for(let i=0;i<4;i++){
     b.quad(point(i,r,y),point(i+1,r,y),point(i+1,t,y+.2),point(i,t,y+.2),'#af5139',.8+.16*i)
     b.quad(point(i,r,y),point(i+1,r,y),point(i+1,r,y-.048),point(i,r,y-.048),'#77382a')
   }
 }
 b.box(0,3.68,0,.23,.12,.23,'#bb684b')
}

function pekayonGate({road,here,at,props:b,streetKit,shops,plant,leaves,parked,low},[base,dir]){
 const m=u=>base+dir*u
 const pos=(u,x,y)=>({...road.at(m(u),x*dir),y})
 const stand=(u,x)=>{
   if(!here(m(u)))return false
   at(m(u),x*dir,dir===1?0:Math.PI)
   return true
 }
 // 951757346 looking south. Open drainage verge, wire mesh, vine drapes
 // and the hipped guard house. Keep the first junction on the right clear.
 for(let i=0;i<6;i++)if(stand(1.5+3*i,-8.57)){
   const color=i%2?rust:'#6a6659'
   b.box(0,.11,0,.27,.29,3.04,'#776f61')
   b.box(0,1.11,1.49,.084,2.25,.082,color)
   for(const y of [.31,1.84,2.09])b.box(0,y,0,.068,.059,3.05,color)
   const n=low?9:19
   for(let k=0;k<n;k++){
     const z=3*k/n-1.49
     b.quad([0,.19,z],[0,2.15,z],[0,2.15,z+.019],[0,.19,z+.019],color)
   }
   if(!low)for(let k=0;k<7;k++){
     const y=.41+k*.211
     b.quad([0,y,-1.5],[0,y,1.5],[0,y+.012,1.5],[0,y+.012,-1.5],rust)
   }
   for(let j=0;j<5;j++){
     const h=.49+Math.sin(i*1321+j*73)*.26+(j===2&&i%2?.64:0),z=-1.25+.6*j
     leaves(.16,2.14-h,z,1.02+h,h+.29+.15*Math.cos(j+i*3),1.08+j*.081,true)
     if(!low)leaves(.24,.02,z,.83,.21+h*.21,.8)
   }
 }
 if(stand(14.7,-11.14))gatehouse(b)
 if(stand(18.12,-8.56)){
   b.box(0,1.13,0,.49,2.43,.61,'#ddd0b4')
   b.box(0,2.4,0,.57,.11,.69,concrete)
   b.box(0,.29,0,.54,.65,.64,'#776b56')
 }
 for(const [u,x,lean] of [[12,-9.25,1],[34,-8.38,-.66]])if(stand(u,x)){
   pollard(b,lean)
   leaves(-1.41*lean,4.04,0,1.27,1.05,.74)
   leaves(.56*lean,3.33,.11,.79,.91,.98)
 }
 if(stand(16.71,-7.93)){
   streetKit.add('Lamp',pos(16.71,-7.93),{turn:dir>0?0:Math.PI})
   for(let k=0;k<14;k++)leaves(.13*Math.cos(k),k*.361,.05,1.83-k*.122,1.15,.87,true)
   bundle(b,pos(16.71,-7.93,6.66),pos(15,8.52,6.21),1,.27)
   bundle(b,pos(16.71,-7.93,6.66),pos(39,-8.49,6.5),2,.58)
 }
 // A cloth sign hung by its two corners against the gateway.
 if(stand(19.15,-8.13)){
   b.box(-.43,1.59,0,.049,3.23,.053,rust)
   b.box(0,3.09,0,.97,.054,.053,rust)
   b.quad([-.46,3.09,0],[.48,3.09,0],[.35,.67,.14],[-.34,.76,.14],'#392d68')
   for(let j=0;j<6;j++){
     const y=2.81-j*.35
     b.box(.025,y,.044+j*.022,.16+.04*(j%2),.097,.015,'#e4d6a7')
   }
   shops.quad([-.45,3.08,.02],[.47,3.08,.02],[.46,2.91,.04],[-.44,2.91,.04],'#ede5ce',1,laundry)
 }
 if(stand(26.3,-9.85)){
   for(const z of [-3.67,3.67])b.box(1.46,1.53,z,.087,3.14,.079,'#655343')
   b.quad([-2.94,3.62,-3.94],[1.77,3,-3.94],[1.77,3,3.94],[-2.94,3.62,3.94],'#ada28f')
   b.box(1.77,2.94,0,.07,.16,7.89,'#696660')
   shops.quad([1.48,2.86,3.67],[1.48,2.86,-3.67],[1.48,1.42,-3.55],[1.48,1.55,3.64],'#d8bba0',.85,laundry)
   parked.push({...pos(26,-9.36,0),turn:.91,tint:'#927c6d'})
 }
 for(let i=0;i<9;i++)if(stand(5+3*i,8.75)){
   b.box(0,.65,0,.28,1.43,3.05,'#9c9281')
   b.box(0,.76,1.47,.51,1.57,.29,'#c2b9a5')
   b.box(0,1.32,0,.36,.107,3.07,'#ddd0ae')
   for(let j=0;j<6;j++)b.box(-.151,.74,.405*j-1,.061,.65,.33,concrete)
   leaves(.73,.39,0,4.33,2.8+.86*Math.sin(i*5),.79)
 }
 for(const [d,x,h] of [[5,-12,6.1],[19,-12,7.4],[17,10.78,6.5],[28,12,7.5],[44,-10,8.3],[51,10.6,6.7]])
   if(here(m(d)))plant(m(d),x*dir,3,h)
 // The prominent low utility bundle is on the west verge only.
 for(const u of [15,39,63])if(stand(u,8.52)){
   streetKit.add('Kabel',pos(u,8.52))
   if(u<63){
     bundle(b,pos(u,8.52,5.51),pos(u+24,8.52,5.51),low?3:8,.96)
     bundle(b,pos(u,8.52,8.84),pos(u+24,8.52,8.84),3,.41)
   }
   bundle(b,pos(u,8.52,5.5),pos(u-9,13.91,3.3),low?1:4,.41)
   at(m(u-9),dir*13.91)
   b.box(0,1.89,0,.091,3.89,.091,'#59524a')
 }
 if(stand(39,-8.49)){
   b.box(0,3.42,0,.15,6.94,.15,'#665951')
   bundle(b,pos(39,-8.49,6.53),pos(39,8.52,6.56),3,.54)
 }
 if(stand(63,-8.52)){
   b.box(0,3.54,0,.14,7.15,.14,'#6f6154')
   const vertex=(x,y,z=0)=>[x,y+.0034*x*x,z]
   for(const [x,uv] of [[.18,dark],[8.49,food]]){
     for(let k=0;k<4;k++){
       const s=x+.11+k*2,t=s+1.99
       const [l,v,r,bottom]=uv
       shops.quad(vertex(s,6.82),vertex(t,6.82),vertex(t,5.56),vertex(s,5.56),'#ffe9c6',1,[l+(r-l)*k/4,v,l+(r-l)*(k+1)/4,bottom])
       shops.quad(vertex(t,6.82,-.03),vertex(s,6.82,-.03),vertex(s,5.56,-.03),vertex(t,5.56,-.03),'#fff8e1',.89,[r-(r-l)*(k+1)/4,v,r-(r-l)*k/4,bottom])
     }
   }
   bundle(b,pos(63,-8.52,7.13),pos(63,8.52,7.13),1,.27)
 }
}

export function observedStreets(road,key,detail){
 const {props,trees,treeUV,shops}=detail
 const id=road.key,here=d=>Math.floor(d/120)===key
 const at=(d,x,turn=0)=>{
   const p=road.at(d,x)
   for(const batch of [props,trees,shops])batch.set(p.x,p.z,-p.a-Math.PI/2+turn)
 }
 // Crop the rounded crown of a mango tree just above its trunk. Flip
 // vertically for the trailing foliage, crossing two cuts for oblique views.
 const leaves=(x,y,z,w,h,light,hang=false)=>{
   const [l,t,r,b]=treeUV[3],v=b+(t-b)*.245
   const uv=hang?[l,v,r,t]:[l,t,r,v]
   for(const angle of [.17+.15*Math.sin(z),1.49+.12*Math.cos(y)]){
     const dx=Math.cos(angle)*w/2,dz=Math.sin(angle)*w/2
     trees.quad([x-dx,y+h,z-dz],[x+dx,y+h,z+dz],[x+dx,y,z+dz],[x-dx,y,z-dz],'#d2dfba',light,uv)
   }
 }
 const scene={...detail,at,here,road,leaves}
 if(pondokCourse(road))pondokScenery(scene)
 if(id==='pondok-gede'){
   if(key>=36&&key<=42)island(scene,4348,5088,false)
   if(key>=46&&key<=51)island(scene,5592,6152,false)
 }
 const frame=pekayon[id]
 if(frame&&Math.abs(key*120+60-frame[0])<132)pekayonGate(scene,frame)
 if(id==='galaxy-park'&&key<=3){
   if(key===0)galaxyArcade(scene)
   island(scene,-120,444,true)
 }
 if(id==='galaxy-park'&&here(4241)){
   // Gold piers on the Tol Barat footbridge visible from 950267326.
   // Keep the existing stop lettering and the stairways on both sides.
   for(const x of [-9.38,8.36]){
     at(4241,x)
     props.box(0,2.67,0,1.29,5.22,1.28,'#b58b63')
     props.box(0,2.76,.655,1.03,3.91,.076,'#906444')
     for(const dx of [-.41,.41])props.box(dx,2.76,.716,.043,3.62,.049,'#d5b27d')
     for(const y of [.45,.63,4.86,5.14])props.box(0,y,0,1.49,.096,1.49,'#725138')
     props.box(0,.243,0,1.58,.481,1.58,'#787669')
   }
 }
 if(id==='cikunir-crossing'){
   if(key===5)coveredWalk(scene)
   if(key===9){
     // Printed vinyl stretched over the first four precast panels.
     const colors=['#9b7461','#608da0','#9e8078','#7296a8']
     for(let i=0;i<4;i++){
       at(1104+i*6,-10.23)
       for(let j=0;j<12;j++){
         const corner=(n,y)=>[.041*Math.sin(n*4+i),y,3-.5*n]
         const y=.035*Math.sin(j*.54+i)
         props.quad(corner(j,2.23+y),corner(j+1,2.23+y),corner(j+1,.21+y),corner(j,.21+y),colors[i],1.06+.047*Math.sin(4*j))
         props.quad(corner(j,.23+y),corner(j+1,.23+y),corner(j+1,.14+y),corner(j,.14+y),'#d1c8aa')
       }
       props.box(.065,2.23,0,.047,.052,6.021,'#cdc4b3')
       if(i%2===0)leaves(-1.12,1.77,-2.61,5.18,2.26,.97)
     }
     for(const d of [1139,1162,1187])detail.plant(d,-12.32,3,7.64+Math.cos(d))
   }
   if(key>=6&&key<=11)island(scene,720,1388,false)
   if(key>=27&&key<=32)island(scene,3260,3960,false)
 }
 if(id==='13889,5245-15802,9280'&&key===0)fence(scene,2,86,'#ca9a43','#494437',true)
 if(id==='kalimalang'&&key===27)fence(scene,3282,3358,'#ebe2c2','#3c7561',false)
 if(id==='10073,8202-12224,11301'&&(key===22||key===23))slots(scene)
 // 766637622: clipped hedge by Mitra Keluarga, with a gap for the driveway.
 if(id==='bekasi-kota'&&(key===13||key===14)){
   for(let d=1640;d<1722;d+=2){
     if(!here(d)||d>=1672&&d<=1684||d>=1706&&d<=1712)continue
     at(d,-9.38,Math.PI/2)
     leaves(0,.08,0,3.13,1.65+.13*Math.cos(d),.72)
     if(d%14===0)detail.plant(d,-10.47,3,7.24)
   }
 }
 props.set()
}

// Gold fins, sunshades and projecting round signs along the retail strip
// opposite Grand Galaxy Park (951761766).
function galaxyArcade({road,at,here,props:b,shops,parked,plant,streetKit}){
 const pale='#e9d8b8',gold='#b89360'
 for(let i=0;i<10;i++){
   const d=5.21*i+1
   if(!here(d))continue
   at(d,-12.62)
   const h=i<5?14.78:i===5?12.85:10.95
   const col=i===0?'#8c3430':i===6?'#526168':gold
   b.box(-3.68,h*.5-.21,0,7.27,h+.58,5.28,col)
   b.box(.02,h-.17,0,.88,.31,5.35,pale)
   b.box(.151,2.04,2.5,.99,4.2,.3,'#615447')
   b.box(.148,4,0,1.78,.24,5.25,'#585556')
   b.box(.17,h*.5+1.9,2.46,.69,h-4.11,.44,col)
   b.box(.53,h*.5+1.98,2.51,.092,h-4.12,.13,pale)
   for(let j=-1;j<=1;j++){
     const z=j*1.48
     const glass=['#81a79a','#a6b79f','#a0b4aa','#759496']
     b.box(.045,h-1.53,z,.077,2.46,1.49,'#735c40')
     for(let k=0;k<3;k++){
       const height=(h-6.84)/3,y=4.02+height*(k+.5)
       b.box(.023,y,z,.047,height-.051,1.451,glass[(k+i+j+5)%4])
     }
   }
   for(let n=0;n<12;n++)b.box(.132,h-.38-n*.194,0,.072,.092,4.46,col)
   const shop=counters[(i*3+2)%4]
   shops.quad([.061,3.91,2.33],[.061,3.91,-2.33],[.061,.14,-2.33],[.061,.14,2.33],'#ffebd0',.96,shop)
   b.box(.81,.085,0,1.74,.174,5.36,'#a8a49d')
   if(i%3!==0){
     // Blade signs on slim brackets, layered face and rim.
     const y=i%2?4.39:5.56,r=i%2?.926:1.071
     b.box(1.67,y+.26,0,3.08,.071,.076,'#343432')
     const disc=(radius,z,c)=>{
       const p=k=>[3+radius*Math.cos(k*Math.PI/9),y+radius*(i%2?.94:.6)*Math.sin(k*Math.PI/9),z]
       for(let j=0;j<18;j+=2)b.quad([3,y,z],p(j),p(j+1),p(j+2),c)
     }
     disc(r,0,'#47413f')
     disc(r-.074,.027,i%2?'#dfb97a':'#76482d')
     disc(r-.113,.03,i%2?'#e6deca':'#ebdfc3')
     const uv=[laundry,food,dark,purple][i%4],w=r*.836
     shops.quad([3-w,y+.21,.04],[3+w,y+.21,.04],[3+w,y-.21,.04],[3-w,y-.21,.04],'#fff5dc',.88,uv)
   }
 }
 for(const d of [16,31,51])if(here(d))plant(d,-9.54,d===16?3:0,10+(d%3))
 for(const d of [3,37])if(here(d))streetKit.add('Lamp',road.at(d,-8.47))
 for(const d of [6,11,12.29,32,39,40.31,47])if(here(d))
   parked.push({...road.at(d,-9.137),turn:.82+Math.sin(d)*.67,tint:d>35?'#cac6bd':'#743935'})
}

// Planted centres, with gaps retained at mapped turns. Cikunir uses low
// island planting around the palms, Galaxy punctuates it with round topiary.
function island({road,here,at,leaves},start,end,galaxy){
 const arms=branches[road.key]||[]
 for(let d=start+1;d<end-1;d+=2){
   if(!here(d)||arms.some(([n,s,w])=>s>0&&Math.abs(n-d)<w*.5+5))continue
   at(d,8.334,Math.PI/2)
   const h=galaxy?.61:.84
   for(const s of [-1,1])leaves(s*.49,.092,s*.207,1.42,h+.106*Math.cos(d+s),.88+.19*Math.sin(d+s))
   if(galaxy&&(d-1)%8===0)leaves(0,.408,0,1.54,1.63,1.08)
 }
}

// Yellow-painted park wall in 951753734 and the lower green railings
// beside the canal in 950262682.
function fence({at,here,props:b,leaves,plant},start,end,color,dark,high){
 for(let d=start;d<=end;d+=4){
   if(!here(d))continue
   at(d,-9.7)
   b.box(0,.228,0,.28,.654,4.13,dark)
   b.box(0,.592,0,.348,.123,4.12,color)
   const h=high?1.943:1.38
   b.box(0,h/2,1.973,.412,h+.16,.398,color)
   b.box(0,h+.122,1.973,.488,.164,.485,'#dbd4ba')
   b.box(0,h-.047,0,.078,.088,4.19,dark)
   for(let k=0;k<17;k++){
     const z=1.73-k*.216
     b.quad([0,.639,z],[0,h+.03,z],[0,h+.03,z+.044],[0,.639,z+.044],dark)
   }
   leaves(-.75,.156,0,4.21,1.75+.87*Math.sin(d),.91)
   if(high){
     if((d-start)%12===0)plant(d,-11.92,d%8===2?0:3,10.4+2.11*Math.cos(d))
     if((d-start)%8===0)plant(d+2,-16.32+1.7*Math.sin(d),0,11.06+Math.cos(d)*2.42)
     if((d-start)%16===0)plant(d,-19.4,3,8.5+Math.sin(d))
   }
 }
}
function slots({at,here,props:b,leaves,road,shops}){
 // Concrete balustrade with rectangular openings and notices, 951756558.
 for(let d=2746;d<2774;d+=3){
   if(!here(d))continue
   at(d,-8.61)
   b.box(0,.33,0,.384,.893,3.21,'#958e7b')
   b.box(0,1.54,0,.386,.346,3.19,concrete)
   b.box(0,1.08,1.37,.399,.64,.834,'#aea995')
   b.box(0,.078,0,.427,.36,3.23,'#716960')
   if(d%2)leaves(-1.04,.67,0,4.28,2.76,.97)
   if(d%4===0){
     b.box(0,1.911,0,.049,.568,.09,wire)
     shops.quad([.12,2.436,.64],[.12,2.436,-.64],[.12,2.166,-.64],[.12,2.166,.64],'#f4d4ba',1,food)
   }
 }
 if(here(2760)){
   const pole=x=>({...road.at(2760,x),y:6.31})
   bundle(b,pole(-9.9),pole(9.9),6,.89)
 }
}

// The fenced crossing approaching Grand Kamala Lagoon (892820222).
// Each transverse hoop covers the path outside the tree planter. Connect
// neighbouring ribs in world coordinates as the roadway curves toward it.
function coveredWalk({props:b,at,road,leaves,low}){
 const grey='#c3bfb1',steel='#454748'
 let last
 for(let d=604;d<=718;d+=2){
   at(d,-7.97)
   b.box(0,.51,0,.72,1.16,2.09,grey)
   b.box(0,.19,0,.91,.51,2.11,'#9d998f')
   b.box(-2.27,.77,0,3.87,.23,2.11,'#8c8d83')
   leaves(-.028,.956,0,2.52,.51,.91)
   // Coat the traffic side of the planter in alternating sun and shade.
   at(d,8.36)
   b.box(0,.522,0,1.32,1.106,2.1,'#c8c4b5',d%6?.91:.99)
   leaves(.022,.889,0,2.55,.874,1.34)
   if(d%4===0)leaves(.14,1.038,.62,1.26,.52,.89)
   if(low&&d%4)continue
   const p=road.at(d,-8.17)
   const point=(x,y,z)=>[p.x-x*Math.sin(p.a)-z*Math.cos(p.a),y,p.z+x*Math.cos(p.a)-z*Math.sin(p.a)]
   const hoop=[[0,1.04]]
   for(let k=0;k<=10;k++){
     const a=k*Math.PI/10
     hoop.push([1.74*(Math.cos(a)-1),2.57+1.74*Math.sin(a)])
   }
   hoop.push([-3.48,.89])
   b.set()
   for(let i=0;i<hoop.length-1;i++){
     const [x,y]=hoop[i],[u,v]=hoop[i+1]
     b.quad(point(x,y,-.041),point(u,v,-.041),point(u,v,.041),point(x,y,.041),steel)
     const a=Math.atan2(v-y,u-x),dx=.039*Math.sin(a),dy=-.039*Math.cos(a)
     b.quad(point(x-dx,y-dy,0),point(u-dx,v-dy,0),point(u+dx,v+dy,0),point(x+dx,y+dy,0),steel)
   }
   if(last)for(const i of [0,1,4,7,10,11]){
     const [x,y]=hoop[i]
     b.quad(point(x,y,0),last(x,y,0),last(x,y+.068,0),point(x,y+.068,0),steel)
   }
   last=point
 }
}
