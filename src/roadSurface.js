import {Uint8BufferAttribute} from 'three'
import {deckHeight,ramp as flyoverStart} from './flyoverProfile.js'
import {geometry} from './models.js'
import kit from './corridor-meshes.json' with {type:'json'}
import {pave} from './corridor.js'
import survey from './roadSurvey.json' with {type:'json'}

import {rush,rampStart} from './pekayon.js'
import {surfaceAt} from './roadProfile.js'
export {surfaceAt}
const toll=survey.routes[rush].roads
const motorwayHalf=toll[0].width*.5-.1
const clamp=x=>Math.max(0,Math.min(1,x))
// Keep both the extra asphalt and the barrier on the same smooth taper.
function taper(d){
 const u=clamp((rampStart-d)/70)
 return u*u*(3-2*u)
}
export const tollEdge=d=>7.38+(motorwayHalf-7.38)*taper(d)
const tollPaint=d=>4.95+2.09*taper(d)

// Read the actual signed cross-section once. A constant decal height can
// leave paint floating 25 mm above the outer gutter at a zebra crossing.
let profile
function paintY(x){
 if(!profile){
   const points=geometry('Jalan',kit).attributes.position
   const heights=new Map()
   for(let i=0;i<points.count;i++)heights.set(points.getX(i),points.getY(i))
   profile=[...heights].sort((a,b)=>a[0]-b[0])
 }
 const lift=.003
 for(let i=1;i<profile.length;i++){
   const [right,h]=profile[i]
   if(x>right)continue
   const [left,y]=profile[i-1]
   return y+(h-y)*Math.max(0,(x-left)/(right-left))+lift
 }
 return profile.at(-1)[1]+lift
}
const dividers=[[],[],[0],[-2.46,2.46],[-3.48,0,3.48]]
// Keep raised reflectors in the actual gaps between stripes. The broadest
// roads have four through lanes; omit short, additional turning pockets.
export function laneMarkers(key,d,course){
 if(!course.lines||course.toll)return dividers[0]
 if(course.green||course.yellow)return dividers[2]
 const lanes=survey.routes[key]?.roads.find(row=>d>=row.start&&d<row.end)?.lanes
 return dividers[Math.max(2,Math.min(4,lanes??3))]
}
const pale='#f3f1e6',amber='#ffc33b',teal='#37b5a3'
const stopOffset=.54,stopWidth=.22
function overhead(bank,s,x){
 if(!bank)return 1
 // Ambient occlusion from the two surveyed spans. Direct sunlight and
 // moving traffic shadows remain the responsibility of the actual lights.
 const gap=Math.min(Math.abs(bank.deck1-s*x),Math.abs(bank.deck2-s*x))
 return .71+.29*clamp((gap-4.8)/5.7)
}

export function roadSurface(street,road,junctions,entry,quality){
 // These two surveyed crossings are independent of signal records. Give
 // them the same approach and stop-line clearance as mapped junctions.
 if(road.key==='jatiwaringin')junctions=[...junctions,24,2212]
 const spans=[]
 // Sample both ends of each four-metre panel on the shared course grid.
 // Short transitions avoid conspicuous steps at district boundaries.
 const sections=new Map()
 function widths(d){
   if(sections.has(d))return sections.get(d)
   function edge(s){
     const at=m=>surfaceAt(road.key,m).shoulder?.[s<0?0:1]||8
     const half=(at(d-8)+2*at(d-4)+2*at(d)+2*at(d+4)+at(d+8))*.125
     if(half===8)return 255
     const drift=.143*Math.sin(d*.158+2.8*s)+.066*Math.cos(d*.383+s)
     const flare=entry(d,s,0)?.73:entry(d,s,4)?.29:0
     return Math.round(clamp((half+drift+flare)/8)*255)
   }
   const result=[edge(-1),edge(1)]
   sections.set(d,result)
   return result
 }
 function shoulder(d,p,q,s){
   street.set()
   const point=(t,u)=>[t.x-u*Math.sin(t.a),-.035,t.z+u*Math.cos(t.a)]
   const l=s*7.36,r=s*16,start=street.pos.length/3
   street.quad(point(p,l),point(p,r),point(q,r),point(q,l),'#ffe2b7',1.67,
     [l/4.92+.5,d/5.6,r/4.92+.5,(d+4)/5.6])
   // Exclude everything beyond the playing surface from the headlight mask.
   spans.push([start,start+4,0,0,0,d])
 }
 // Keep every painted face in the paving batch. Carry the same continuous
 // metric UVs as the asphalt, so fractures extend through the pigment.
 function stripe(d,p,q,x,width,strength,color=pale,length=4,x2=x){
   if(!strength)return
   const l=x-width*.5,r=x+width*.5
   // The single transverse stop bar spans the whole crown.
   const at=width>10?()=>paintY(0):paintY
   const point=(t,u)=>[t.x-u*Math.sin(t.a),at(u),t.z+u*Math.cos(t.a)]
   // Offline previews multiply the base texture by vertex RGB.
   const tint=1+strength*7.2
   const shift=x2-x
   street.quad(point(p,l),point(p,r),point(q,r+shift),point(q,l+shift),color,tint,
     [l/4.92+.5,d/5.6,r/4.92+.5,(d+length)/5.6])
   street.uv[street.uv.length-4]+=shift/4.92
   street.uv[street.uv.length-2]+=shift/4.92
   const stop=street.pos.length/3,course=surfaceAt(road.key,d)
   spans.push([stop-4,stop,Math.round(course.age*255),course.slab?255:0,Math.round(strength*255),d])
 }
 function crosswalk(d,p,q){
   const section=surfaceAt(road.key,d)
   if(section.shoulder||section.toll)return
   street.set()
   const strength=.83-.24*section.age
   for(let j=-7;j<7;j++)stripe(d,p,q,j+.5,.49,strength)
   const stop=d-stopOffset
   const a=road.at(stop),b=road.at(stop+stopWidth)
   // Offline four-argument callers use one flat stop-mark quad. All
   // game detail levels, including phones, use the same crown profile.
   if(!quality){
     stripe(stop,a,b,0,13.94,strength,pale,stopWidth)
     return
   }
   // Follow every change of slope in the crown, including the gutter.
   // Profile is populated by the crossing stripes just above.
   let left=-6.97
   for(const [x] of profile){
     const right=Math.min(6.97,x)
     if(right<=left)continue
     stripe(stop,a,b,(left+right)/2,right-left,strength,pale,stopWidth)
     left=right
   }
 }
 function expressway(course,d,p,q){
   street.set()
   const from=tollEdge(d),to=tollEdge(d+4)
   const a=tollPaint(d),b=tollPaint(d+4)
   for(const side of [-1,1]){
     if(from>7.38){
       // Continue the outer crown tangent to the crash barrier. Both UV
       // corners follow the taper to avoid shearing aggregate across it.
       const point=(t,u)=>[t.x-side*u*Math.sin(t.a),-.043,t.z+side*u*Math.cos(t.a)]
       const start=street.pos.length/3
       street.quad(point(p,7.38),point(p,from),point(q,to),point(q,7.38),'#f3eee6',.79,
         [side*7.38/4.92+.5,d/5.6,side*from/4.92+.5,(d+4)/5.6])
       street.uv[street.uv.length-4]=side*to/4.92+.5
       spans.push([start,start+4,Math.round(course.age*255),0,0,d])
     }
     stripe(d,p,q,side*a,.151,.98,side>0?amber:pale,4,side*b)
   }
   if(d%12!==0)return
   stripe(d,p,q,0,.143,course.lines)
   if(course.lanes===4&&d<rampStart-12){
     for(const side of [-1,1])
       stripe(d,p,q,side*(4.95-1.43*taper(d)),.143,course.lines,pale,4,
         side*(4.95-1.43*taper(d+4)))
   }
 }
 function lay(d,p,q,bank,next,bankSide,crossing){
   const course=surfaceAt(road.key,d)
   const age=course.age
   const gain=m=>course.gain*(1+.067*Math.sin(m*.108)+.036*Math.cos(m*.036))
   const from=gain(d),to=gain(d+4)
   const start=street.pos.length/3
   pave(street,d,p,q,course.warm?[1.32,1.045,.77]:[1.05+age*.085,1,.87-age*.09],
     (x,back)=>(back?to:from)*overhead(back?next:bank,bankSide,x))
   const end=street.pos.length/3
   // Distinguish the running lanes from side streets, bridge aprons, and
   // toll decks that share this batch. Their heights can overlap the crown.
   const nearJunction=junctions.some(j=>Math.abs(d+2-j)<14)
   const approach=junctions.some(j=>j-d>=16&&j-d<=32)
   const wear=Math.round(age*255),concrete=course.slab?255:0
   spans.push([start,end,wear,concrete,0,d])
   if(course.toll){
     expressway(course,d,p,q)
     return course
   }
   if(!nearJunction){
     street.set()
     // Cut the final approach ribbons at the stop bar. In a bend their
     // endpoints need the same orientation as that transverse marking.
     const length=!course.shoulder&&approach&&junctions.includes(d+16)?4-stopOffset:4
     const tip=length===4?q:road.at(d+length)
     const line=(x,width,strength,color)=>stripe(d,p,tip,x,width,strength,color,length)
     if(!entry(d+2,-1)&&!(bankSide<0&&crossing)){
       if(course.green)line(-5.78,.121,course.left,teal)
       else line(-6.95,.131,course.left)
     }
     if(!entry(d+2,1)&&!(bankSide>0&&crossing))
       line(6.95,.14,course.right,course.yellow?amber:pale)
     // The Hutan Kota slip lane splits off on the left before the
     // ramp. Taper its painted gore inside the existing shoulder.
     if(road.key==='bekasi-kota'&&d>=2216&&d<flyoverStart){
       const edge=t=>-6.91+1.82*(t-2216)/(flyoverStart-2216)
       const top=edge(d+4)
       stripe(d,p,q,edge(d),.124,.81,pale,4,top)
       stripe(d,p,road.at(d+2),-6.91,.242,.74,pale,2,edge(d+2))
     }
     if(d%12===0||approach){
       for(const x of laneMarkers(road.key,d,course))line(x,.139,course.lines)
     }
   }
   return course
 }
 function attach(geo){
   // The fourth byte stores the distance to the broken edge, interpolated
   // separately on each half of the crown. Auxiliary streets remain zero.
   const {position,uv}=geo.attributes
   const data=new Uint8Array(position.count*4)
   for(const [start,end,age,slab,paint,d] of spans){
     const near=widths(d),far=widths(d+4)
     // Codes 0, 1 and 2 carry the regular road layout (two to four
     // lanes). Higher codes retain the toll stripe offset in 5 cm units
     // and 255 identifies the two-lane concrete apron. Reuse the marker
     // survey even between dashes, where there is no paint geometry.
     const course=surfaceAt(road.key,d)
     const layout=slab||Math.max(0,laneMarkers(road.key,d,course).length-1)
     const front=course.toll?Math.round(tollPaint(d)*20):layout
     const rear=course.toll?Math.round(tollPaint(d+4)*20):layout
     for(let i=start;i<end;i++){
       const metres=uv.getY(i)*5.6
       const back=metres>d+2
       // The running surface and its markings share the same UV station.
       if(road.key==='bekasi-kota'&&d>=flyoverStart)
         position.setY(i,position.getY(i)+deckHeight(metres))
       const half=back?far:near
       data[i*4]=age
       data[i*4+1]=back?rear:front
       data[i*4+2]=paint
       data[i*4+3]=half[uv.getX(i)<.5?0:1]
     }
   }
   geo.setAttribute('roadFinish',new Uint8BufferAttribute(data,4,true))
 }
 return {lay,shoulder,crosswalk,attach}
}

// Open drains have short concrete covers in front of individual plots.
// Only a few low sprigs reach inside the racing surface. Everything solid
// sits beyond the old kerb, and no geometry covers a mapped side street.
export function vergeDetails(d,s,width,road,stone,props,ribbon,low,balanced){
 let state=Math.imul(d+3943*s,1823)
 const rnd=()=> (state=Math.imul(state,1664525)+1013904223>>>0)/4294967296
 const access=width>5.15?rnd()<.57:rnd()<.17
 if(access){
   const l=7.46+rnd()*.48
   ribbon(stone,s*l,s*9.95,-.028,.075,'#c3b7a2',1.2,.75,5)
   if(!low)ribbon(stone,s*(l+.31),s*(l+.356),-.011,-.009,'#776d61',.9,.12,4)
 }else if(rnd()<.38){
   ribbon(stone,s*7.46,s*7.55,-.031,.039,'#918474',1.16,.2,4)
   ribbon(stone,s*7.55,s*7.88,.039,.038,'#3a352e',.57,.29,4)
   ribbon(stone,s*7.88,s*8.01,.038,.069,'#a59b88',1.14,.2,4)
 }
 if(low)return
 const count=balanced?2:4
 for(let i=0;i<count;i++){
   const x=s*(6.88+rnd()*.7),p=road.at(d+.23+rnd()*3.54,x)
   props.set(p.x,p.z,-p.a-Math.PI/2)
   if(i===0||access){
     const size=.035+.08*rnd()
     props.box(0,-.025,0,size,.025+rnd()*.027,size*.75,rnd()<.6?'#94816b':'#635446')
     continue
   }
   const h=.065+rnd()*.15
   for(let j=0;j<8;j++){
     const u=(rnd()-.5)*.31,v=(rnd()-.5)*.43
     const tip=u+(rnd()-.5)*.26,top=h*(.38+.62*rnd()),z=v+(rnd()-.5)*.35
     props.quad([u-.017,-.035,v],[u+.023,-.035,v],[tip+.004,top,z],[tip-.003,top,z],
       ['#736734','#777640','#48531e','#52622f'][j%4])
   }
 }
}
