import {die,refitCab} from './truck.js'

// The market chassis keeps its 2.634 m axle jig, open tray and moving wheel
// pivots. The photographed Gran Max supplies the cab and nose proportions.
const lamp=die([[.413,.703,.034],[.867,.715,.035],[.845,.979,.033],[.49,.924,.038]],5)
const intake=die([[-.352,.616,.036],[.352,.616,.036],[.406,.751,.018],[-.406,.751,.018]],4)
const windowEdge=die([[-1.956,1.178,.078],[-.783,1.203,.097],[-.783,1.81,.109],[-1.464,1.81,.078],[-1.92,1.29,.021]],4)
const rubber=0x18191d
const photo=(x,y,mix)=>[x/512,1-y/384,mix]
function cabPress({tag,panel,points,uv}){
 tag(56,358,'bumper')
 tag(359,414,'rear step')
 tag(415,908,'cab')
 tag(909,1598,'roof')
 tag(1599,2087,'windscreen')
 tag(2088,2413,'rear glass')
 tag(2414,2633)
 tag(2634,2721,'front plate')
 tag(2722,3659)
 tag(3684,3731,'rear plate')
 tag(6932,6995,'exhaust')
 // Lower the header, glazing, wipers and mirrors in one transform.
 for(let i=0;i<points.length;i+=3){
   const y=points[i+1]
   if(i>=3*415&&i<3*909){
     uv[i]=(304+110*(points[i+2]+2.18))/512
     uv[i+1]=1-(265+Math.max(0,1.25-y)*114)/384
     uv[i+2]=.043
   }
   if(y>.93)points[i+1]=.93+.88*(y-.93)
   if(i>=3*56&&i<3*359){
     // The pickup's unpainted valance carries a broad, cool grey wash.
     points[i+1]=.307+(y-.378)*2.09
     uv[i]=(398+100*points[i])/512
     uv[i+1]=1-(272+145*(.577-y))/384
     uv[i+2]=.37
   }
 }
 for(const side of [-1,1]){
   const suffix=side<0?' left':' right',s=side<0?0:1566,t=side<0?0:1570
   const head='headlamp'+suffix,door='door'+suffix
   tag(3796+s,3999+s)
   tag(4000+s,4079+s,door)
   tag(4080+s,4095+s)
   tag(4096+s,4119+s,'indicator'+suffix)
   tag(4120+s,4391+s,'mirror'+suffix)
   tag(4392+s,4555+t,'wiper'+suffix)
   tag(4556+t,4637+t,door)
   tag(4638+t,4661+t)
   tag(4662+t,4935+t,'front arch'+suffix)
   tag(4936+t,5185+t,'rear arch'+suffix)
   tag(5186+t,5361+t,'tail lamp'+suffix)
   const flank=(z,y,d)=>[side*(.885-.098*(y-1.17)+d),y,z]
   // Continue each jamb over the header. Reuse the position at the
   // top of the two sill uprights and roll the corners into the roof.
   const seam=[[-1.924,1.17],[-1.97,1.194],[-1.981,1.222],[-1.97,1.282],
     [-1.525,1.806],[-1.501,1.829],[-1.469,1.843],[-1.436,1.847],[-.827,1.847],
     [-.793,1.841],[-.77,1.823],[-.755,1.801],[-.751,1.773],[-.751,1.17]]
   panel(door,rubber,flank,seam.map(([z,y],j)=>{
     const a=seam[Math.max(j-1,0)],b=seam[Math.min(j+1,seam.length-1)]
     const dz=b[0]-a[0],dy=b[1]-a[1],s=.003/Math.hypot(dy,dz)
     return [[z-dy*s,y+dz*s,-.008],[z-dy*s,y+dz*s,.005],[z+dy*s,y-dz*s,.005],[z+dy*s,y-dz*s,-.008]]
   }))
   panel('seal'+suffix,rubber,flank,[windowEdge(0,-.038),windowEdge(0,.011),windowEdge(.012,.018),windowEdge(.025,.017)])
   panel('glass'+suffix,0x23394b,flank,[windowEdge(.025,.017),windowEdge(.045,.018),windowEdge(null,.028)])
   // Tapered lamp, returning into the wing along the same arc as the nose.
   const face=(x,y,d)=>{
     const edge=Math.max(0,x-.752)
     return [side*x,y,-2.182+.041*x*x-.15*Math.max(0,.79-y)+.147-Math.sqrt(.147**2-edge*edge)-d]
   }
   panel(head,rubber,face,[lamp(0,-.044),lamp(0,.017),lamp(.012,.021)])
   panel(head,0x90999e,face,[lamp(.012,.021),lamp(.019,.023)])
   panel(head,0xe2f1fc,face,[lamp(.019,.023),lamp(.043,.029),lamp(.086,.032),lamp(null,.036)],
     (x,y)=>photo(21+623*(x-.433),171-645*(y-.723),.94))
 }
 const recess=(x,y,d)=>[x,y,-2.225+.038*x*x+.202*Math.max(0,y-.678)-d]
 panel('grille',0x282c30,recess,[intake(0,-.048),intake(0,.001),intake(.009,.006),intake(.019,.003),intake(null,.004)],
   (x,y)=>photo(178-390*x,201+(.751-y)*375,.96))
 // Small oval badge on the crowned bonnet.
 const ellipse=(r,d)=>r?Array.from({length:28},(_,j)=>{
   const a=j*Math.PI/14
   return [.072*r*Math.cos(a),.905+.047*r*Math.sin(a),d]
 }):[[0,.905,d]]
 panel('badge',0xc4cbca,(x,y,d)=>[x,y,-2.169-d],[ellipse(1,-.014),ellipse(1,.005),ellipse(.945,.009),ellipse(0,.011)],
   (x,y)=>photo(407-1150*x,71-1160*(y-.905),.94))
 for(const side of [-1,1]){
   const bar=die([[.244,.403,.01],[.631,.403,.018],[.666,.541,.027],[.244,.541,.01]],2)
   panel('lower grille',rubber,(x,y,d)=>recess(side*x,y,d),[bar(0,-.03),bar(0,.004),bar(.008,.008),bar(null,.007)],
     (x,y)=>photo(239-(x-.244)*523,274+(.541-y)*610,.98))
 }
}
function tray({tag,panel,points}){
 tag(0,55,'tray')
 tag(56,307,'dropside left')
 tag(308,403,'headboard')
 tag(404,655,'dropside right')
 tag(656,679,'headboard')
 tag(680,879,'tailgate')
 tag(880,3783,'crates')
 tag(3784,3951,'canvas')
 tag(3952,3999)
 for(let i=308;i<680;i++)if(points[3*i+1]>1.95)points[3*i+1]-=.116
 const xyz=(x,y,z)=>[x,y,z]
 // Bridge the old gap from the frame to the bed with two rails.
 for(const x of [-.54,.54]){
   const rail=[-.382,1.965].map(z=>[[x-.042,.585,z],[x+.042,.585,z],[x+.042,.733,z],[x-.042,.733,z]])
   panel('frame',0x303438,xyz,rail)
 }
 // Each tie runs from the folded rim over the nearest crate posts.
 function strap(z,path){
   panel('tie',0xc18737,xyz,path.map(([x,y])=>[[x,y,z-.019],[x,y,z+.019],[x,y+.005,z+.019],[x,y+.005,z-.019]]))
 }
 strap(.13,[[-.89,1.367],[-.76,1.817],[.754,1.817],[.89,1.367]])
 strap(1.512,[[-.89,1.367],[-.754,1.817],[-.032,1.817],[.89,1.367]])
}
let cabMesh,bedMesh
export const pickup={
 photo:'/art/market.webp',cab:'LightCab',glass:[1.197,1.81,-2.08,-.522],
 prepare({cab,cargo}){
   if(cab.geometry.attributes.position.count!==6996||cargo.geometry.attributes.position.count!==4000)return
   cab.geometry=cabMesh??=refitCab(cab.geometry,cabPress)
   cargo.geometry=bedMesh??=refitCab(cargo.geometry,tray)
 }
}
