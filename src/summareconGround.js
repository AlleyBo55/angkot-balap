import {deckHeight,ramp,southPier,northPier} from './flyoverProfile.js'

// Inferred ground-level massing. KartaView 766637790, 822, 850, 898,
// 918 and 950 show the tree line, low roofs and bougainvillea across
// the parapet. The centreline comes from the route, not a surveyed lot.
const clay=['#9b5741','#8e5740','#91533a','#72564d','#735043','#96654a']
const plaster=['#d8c9aa','#b1beb7','#b09173','#d5d0b6','#c1ae91']
const blooms=['#ef788c','#de6185','#d43161','#ed979e']

// The railway is oblique. Test each lot, including its eaves or crown,
// against the same axis as the overhead cables in summarecon.js.
const railX=Math.cos(.55),railZ=Math.sin(.55)
function railDistance(p,origin){
 return Math.abs((p.z-origin.z)*railX-(p.x-origin.x)*railZ)
}

// Mid-distance roofs and shop houses. Four walls share the existing
// perkantoran atlas and window lights. Hip roofs and stepped rooftop
// service rooms break the silhouette without another material or draw.
function block(props,facades,p,yaw,w,z,h,rand){
 props.set(p.x,p.z,yaw)
 facades.set(p.x,p.z,yaw)
 const tall=h>13
 const wall=plaster[Math.floor(rand()*plaster.length)]
 const roof=tall?'#908f85':rand()<.26?'#829193':clay[Math.floor(rand()*clay.length)]
 const rise=1.3+1.6*rand(),ridge=w*(.34+.53*rand())
 const u=rand(),v=rand()
 for(const s of [-1,1]){
   facades.quad([-w,h,s*z],[w,h,s*z],[w,-.67,s*z],[-w,-.67,s*z],wall,s>0?1.04:.78,
     [u,v+h/12,u+w/7,v])
   facades.quad([s*w,h,-z],[s*w,h,z],[s*w,-.67,z],[s*w,-.67,-z],wall,s<0?.91:.75,
     [u,v+h/12,u+z/7,v])
   if(!tall){
     props.quad([-w,h,z*s],[w,h,z*s],[ridge,h+rise,.064*s],[-ridge,h+rise,.064*s],roof,s>0?.95:1.15)
     props.quad([w*s,h,-z],[w*s,h,z],[ridge*s,h+rise,.064],[ridge*s,h+rise,-.064],roof,s>0?.73:1.11)
   }
 }
 if(!tall){
   props.quad([-ridge,h+rise,-.064],[-ridge,h+rise,.064],[ridge,h+rise,.064],[ridge,h+rise,-.064],roof,1.28)
   return
 }
 props.box(0,h,0,w*2+.36,.46,z*2+.44,'#bab7ae')
 props.box(w*(u-.5),h+1.29,0,w*(.45+.45*v),2.51,z*(.57+.99*u),roof)
 if(u<.6){
   // Painted stair core and balconies facing the tracks.
   const x=(v<.5?-.55:.55)*w
   for(const s of [-1,1]){
     const depth=(z+.13)*s
     props.quad([x-1.32,h,depth],[x+1.32,h,depth],[x+1.32,0,depth],[x-1.32,0,depth],wall,.93)
     const band=(z+.25)*s
     props.quad([-w,h-2.5,band],[w,h-2.5,band],[w,h-3.3,band],[-w,h-3.3,band],roof)
   }
 }
}

function grove({trees,treeUV},origin,rand,p,size){
 const kind=rand()<.09?1:rand()<.34?3:0
 const width=size*(kind===1?.36:.55)
 if(railDistance(p,origin)<27+width)return
 const tint=rand()<.56?'#c8ddcf':'#e5dfbb',turn=rand()*Math.PI
 trees.set(p.x,p.z,turn)
 for(const a of [-.63,.94]){
   const u=width*Math.cos(a),v=width*Math.sin(a)
   trees.quad([-u,size,-v],[u,size,v],[u,-.51,v],[-u,-.51,-v],
     tint,.7+rand()*.29,treeUV[kind])
 }
}

// The far end of the yard extends beyond the last roadside block.
// Follow the angle of the rails here, leaving both embankments clear.
function railVerge(origin,rand,batches){
 const {props,facades,low}=batches
 const at=(x,z)=>({x:origin.x+x*railX-z*railZ,z:origin.z+x*railZ+z*railX})
 for(const s of [-1,1]){
   // Extend the ground beneath the outermost blocks beyond the track bed.
   props.set(origin.x,origin.z,-.55)
   props.quad([144*s,-.42,-196],[428*s,-.42,-196],[428*s,-.42,196],[144*s,-.42,196],'#77765e')
   // Maintenance access on the land side of the boundary wall.
   props.box(0,-.09,30*s,370,.18,4.06,'#6f6d62')
   props.box(0,.52,27.32*s,370,1.14,.21,'#acaa9c')
   props.box(0,1.12,27.32*s,370,.077,.3,'#777567')
   for(let x=-84;x<=84;x+=low?8:5){
     props.box(x,.55,27.32*s,.21,1.27,.39,'#858579')
   }
   for(const side of [-1,1]){
     for(let j=41;j<238;j+=low?14:9){
       const x=side*(j+rand()*5)
       const size=j<130?6+9*rand():12+10*rand()
       grove(batches,origin,rand,at(x,s*(28+size*.55+4*rand())),size)
     }
     for(let j=191;j<342;j+=21){
       const x=side*(j+4*rand()),z=s*(39+rand()*24)
       block(props,facades,at(x,z),-.55,7+rand()*2,8,6+28*rand(),rand)
     }
   }
   // Shorter vegetation between the piers and the service lane.
   for(let j=0;j<7;j++){
     const size=3.5+2.4*rand()
     grove(batches,origin,rand,at(-s*(7+4*j),s*(36+7*rand())),size)
   }
 }
}

// Layer inexpensive crossed silhouettes behind the near 3D tree line.
// Two independent strips of lots frame the exposed rail approaches.
function outskirts(road,start,end,origin,batches){
 const {props,facades,low}=batches
 const facing=(p,s)=>-p.a-Math.PI/2-s*Math.PI/2
 for(let d=start+8;d<end;d+=16){
   if(d<2400||d>2870)continue
   for(const s of [-1,1]){
     let seed=Math.imul(d+197*s,354059)
     const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
     const cluster=(m,x,h)=>grove(batches,origin,rand,road.at(m,x),h)
     // A broad crown above the parapet at the crest and smaller clumps
     // along the tracks. Leave a view through the 3D inspection camera.
     const atSpan=d>=2570&&d<2725
     const verge=s<0?24:31
     if(atSpan||rand()<.36){
       const x=s*(verge+5*rand()),m=d+rand()*8-4
       const h=(m<2600&&s<0||m>2670&&s>0?14:9)+rand()*7
       cluster(m,x,h)
       if(!low)cluster(m+3,x+3*s,h*.73)
     }
     for(const offset of [42,70,99,131,168]){
       if(offset===42&&!atSpan||low&&offset===131)continue
       const x=s*(offset+9*rand()),m=d+4*rand()-2
       const lot=road.at(m,x)
       const tall=offset>=99&&rand()<.22
       const w=4.5+2.5*rand(),z=4.1+4.67*rand()
       if(railDistance(lot,origin)>27+Math.hypot(w,z)+.45&&rand()>.18){
         const h=tall?16+rand()*19:3.6+Math.floor(rand()*3)*3.25
         block(props,facades,lot,facing(lot,s)+.19*(rand()-.5),w,z,h,rand)
       }
       // Narrow lanes between lots carry foliage of varying heights.
       const l=x-s*(10.4+2*rand())
       const size=8+rand()*(offset===42&&s<0&&m<2630?4:11)
       cluster(m+4*rand(),l,size)
       if(!low&&rand()<.74)cluster(m-4-rand()*4,l-3*s,size*(.46+rand()*.44))
     }
   }
 }
}

// Four pitched faces meeting a capped ridge, with an overhanging eave.
// Local +Z faces the flyover. Walls start at street level on both ramps.
function house(b,facades,rand,low){
 const wall=plaster[Math.floor(rand()*plaster.length)],roof=clay[Math.floor(rand()*clay.length)]
 const w=3.74+1.53*rand(),z=3.12+rand(),h=(rand()<.38?6.12:3.14)+rand()*.85
 const rise=1.44+rand()*.68,ridge=w*(.35+rand()*.45),top=h+rise
 b.box(0,h*.5-.14,0,2*w-.69,h+.27,2*z-.65,wall)
 b.box(0,h-.058,0,2*w,.131,2*z,'#63564a')
 for(const s of [-1,1]){
   b.quad([-w,h,z*s],[w,h,z*s],[ridge,top,.084*s],[-ridge,top,.084*s],roof,s>0?.94:1.15)
   b.quad([w*s,h,-z],[w*s,h,z],[ridge*s,top,.084],[ridge*s,top,-.084],roof,s>0?.82:1.06)
   // Upper storey casement and louvers. Reuse the window sheet for
   // both the daytime tint and the existing night occupancy treatment.
   const x=w*.48*s,a=z-.312
   facades.quad([x-1.21,h-.52,a],[x+1.21,h-.52,a],[x+1.21,h-2.17,a],[x-1.21,h-2.17,a],
     '#c3ced0',.86,[0,1,.316,.76])
 }
 if(low){
   b.quad([-ridge,top,-.084],[-ridge,top,.084],[ridge,top,.084],[ridge,top,-.084],roof,1.28)
   return
 }
 b.box(0,top+.032,0,ridge*2+.114,.162,.179,roof,1.37)
 // Only the exposed fascia and street-facing courses are visible
 // over the foliage and the parapet from either driving direction.
 b.quad([-w,h,z+.021],[w,h,z+.021],[w,h-.17,z+.021],[-w,h-.17,z+.021],'#d0bfa3')
 for(let j=1;j<=5;j++){
   const k=j/6,e=w+(ridge-w)*k,y=h+rise*k+.018,p=z+(.084-z)*k
   b.quad([-e,y,p],[e,y,p],[e-.042,y+.019,p-.041],[-e+.042,y+.019,p-.041],roof,.68)
 }
}

// Planted troughs outside the barrier. Only the flowering sprays follow
// the elevated deck. Trees in the valley always use the base at Y = 0.
function flowers(props,trees,uv,p,y,rand,low){
 const a=-p.a-Math.PI/2
 props.set(p.x,p.z,a)
 props.box(0,y+.63,0,.74,.53,3.92,'#89847a')
 props.box(0,y+.89,0,.77,.077,3.96,'#aea99a')
 for(const z of [-1.39,1.39]){
   props.box(.413,y+.323,z,1.47,.124,.14,'#535753')
   props.box(1.08,y+.11,z,.14,.56,.14,'#6b7374')
 }
 trees.set(p.x,p.z,a)
 for(let j=0;j<3;j++){
   const z=j*1.22-1.2,x=.07+rand()*.17,h=1.83+rand()*.66
   for(const tilt of [-.51,.36]){
     trees.quad([x+tilt,y+h,z-.96],[x-tilt,y+h,z+.96],[x-tilt,y+.83,z+.96],[x+tilt,y+.83,z-.96],
       '#ced6b0',.89,uv)
   }
   const stem=h*.75
   for(let k=0;k<(low?1:4);k++){
     const l=z+rand()*.94-.47,t=y+stem+rand()*.31
     const u=x+.082+rand()*.25,r=.046+rand()*.056
     const c=blooms[Math.floor(rand()*blooms.length)]
     for(let j=0;j<3;j++){
       const theta=2.09*j+k,q=t+r*.54*Math.cos(theta),v=l+r*.61*Math.sin(theta)
       props.quad([u,q-.73*r,v],[u+.043,q,v-r],[u+.027,q+r,v-.41*r],[u-.016,q,v+r],c,1-.12*j)
     }
   }
 }
}

export function flyoverGround(road,key,batches){
 const start=Math.max(ramp,key*120),end=Math.min((key+1)*120,3120)
 if(start>=end)return
 const {props,trees,treeUV,facades,plant,low}=batches
 const origin=road.at(2645,4.25)
 let seed=Math.imul(key+1,197609)
 const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
 const pos=(p,x,y)=>[p.x-x*Math.sin(p.a),y,p.z+x*Math.cos(p.a)]
 for(let d=start;d<end;d+=4){
   if(d>=southPier&&d<northPier)continue
   const p=road.at(d),q=road.at(Math.min(end,d+4))
   props.set()
   for(const s of [-1,1]){
     // Ground and narrow service lanes. Avoid bridging the rail corridor.
     const edge=s<0?8.6:17.2
     for(const [l,r,y,color] of [[edge,edge+7,-.055,'#77765e'],
       [edge+7,edge+12,-.055,'#62605b'],[edge+12,84,-.055,'#797657']]){
       props.quad(pos(p,s*l,y),pos(p,s*r,y),pos(q,s*r,y),pos(q,s*l,y),color,1+.045*Math.sin(.23*d))
     }
   }
   if(d<southPier&&d+12>=southPier||d>=northPier&&d<northPier+12)continue
   if(d%12===0){
     for(const s of [-1,1]){
       const x=s*((s<0?18:25)+rand()*4.8)
       // Near the climbing ramp the crowns occasionally rise above
       // traffic. The middle stays open to the railway and upper skyline.
       const h=(d<2430?9.5:d>2770?7.4:8.5)+rand()*6.2
       plant(d+rand()*7-3,x,rand()<.13?1:0,h)
       if(!low){
         plant(d-3,s*(s<0?12.3:20),2,1.2+rand()*1.64)
         const j=s*(44+rand()*13)
         const f=road.at(d+rand()*8-4,j)
         trees.set(f.x,f.z,-f.a-Math.PI/2)
         const high=8.56+rand()*7.9,w=high*.61
         for(const dx of [-.5,.5])trees.quad([-w*dx,high,-w],[w*dx,high,w],[w*dx,-.1,w],[-w*dx,-.1,-w],
           '#deeed5',.75,treeUV[0])
       }
       if(d%24===0||!low&&rand()>.21){
         const f=road.at(d+rand()*1.6-.8,s*((s<0?29:36)+rand()*8))
         const turn=-f.a-Math.PI/2-s*Math.PI/2+(rand()-.5)*.19
         props.set(f.x,f.z,turn)
         facades.set(f.x,f.z,turn)
         house(props,facades,rand,low)
       }
     }
   }
   if(d>=2380&&d<3020&&d%12===4&&Math.cos(d*.077)<.77){
     flowers(props,trees,treeUV[2],road.at(d,-9.05),deckHeight(d),rand,low)
   }
 }
 outskirts(road,start,end,origin,batches)
 if(start<=2645&&2645<end)railVerge(origin,rand,batches)
 for(const b of [props,trees,facades])b.set()
}
