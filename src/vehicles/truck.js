import {BufferAttribute,Color} from 'three'

// Work on a copy of the Blender jig. Keep the factory normals on untouched
// panels and one index buffer so the race can still select a distant skin.
export function refitCab(source,shape){
 const {position,normal,color}=source.attributes
 const n=position.count,paint=new Color()
 const points=Array.from(position.array),colors=Array.from(color.array),uv=Array(3*n).fill(0)
 const remove=new Uint8Array(n),faces=[],parts=new Uint8Array(n),labels=['chassis']
 function id(name){
   const i=labels.indexOf(name)
   return i<0?labels.push(name)-1:i
 }
 function tag(start,end,name){
   if(name)parts.fill(id(name),start,end+1)
   else remove.fill(1,start,end+1)
 }
 const extra=[]
 function panel(name,c,point,loops,texture){
   const k=id(name),first=points.length/3,L=loops[0].length
   paint.setHex(c)
   for(let j=0;j<loops.length;j++){
     const ring=loops[j]
     for(let i=0;i<ring.length;i++){
       const [a,b,d]=ring[i]
       points.push(...point(a,b,d))
       colors.push(paint.r,paint.g,paint.b)
       uv.push(...(texture?texture(a,b):[0,0,0]))
       extra.push(k)
       if(j){
         const u=first+L*(j-1)+i,v=first+L*(j-1)+(i+1)%L
         if(ring.length===1){
           for(let h=0;h<L;h++)faces.push(u+h,u+(h+1)%L,u+L)
         }else faces.push(u,v,u+L,v,v+L,u+L)
       }
     }
   }
 }
 shape({tag,panel,points,uv})
 const stock=source.index.array
 for(let i=0;i<stock.length;i+=3)if(!remove[stock[i]])faces.push(stock[i],stock[i+1],stock[i+2])
 const g=source.clone()
 for(const [name,array] of [['position',points],['color',colors],['photoUV',uv]]){
   g.setAttribute(name,new BufferAttribute(new Float32Array(array),3))
 }
 g.deleteAttribute('normal')
 g.setIndex(faces).computeVertexNormals()
 g.attributes.normal.array.set(normal.array)
 // Glass is a shallow crown. Analytic normals avoid a star-shaped
 // reflection at the fan centre, visible when orbiting the garage.
 for(let i=0;i<extra.length;i++){
   if(!labels[extra[i]].startsWith('glass '))continue
   const j=(i+n)*3
   const mirror=Math.sign(points[j])
   g.attributes.normal.setXYZ(i+n,-1,-mirror*(.06+.04*(points[j+1]-1.7)),-mirror*.047*(points[j+2]+2.1))
 }
 g.userData={shared:true,partNames:labels,partIds:Uint8Array.from([...parts,...extra])}
 return g
}

// A die is shared by the gasket and its inset lens. Round each corner
// between straight tangent runs, with the inset specified in metres.
export function die(corners,segments=1){
 const x=corners.reduce((s,p)=>s+p[0],0)/corners.length
 const y=corners.reduce((s,p)=>s+p[1],0)/corners.length
 const w=Math.max(...corners.map(p=>p[0]))-Math.min(...corners.map(p=>p[0]))
 const h=Math.max(...corners.map(p=>p[1]))-Math.min(...corners.map(p=>p[1]))
 return (inset,depth)=>{
   if(inset===null)return [[x,y,depth]]
   const loop=[]
   for(let j=0;j<corners.length;j++){
     const [a,b,r]=corners[j]
     function tangent(offset){
       const [u,v]=corners[(j+offset+corners.length)%corners.length]
       const s=Math.min(.47,r/Math.hypot(u-a,v-b))
       return [s*(u-a),s*(v-b)]
     }
     const [ax,ay]=tangent(-1),[bx,by]=tangent(1)
     for(let i=0;i<=4;i++){
       const t=i/4,q=(1-t)**2
       loop.push([x+(a+ax*q+bx*t*t-x)*(1-2*inset/w),y+(b+ay*q+by*t*t-y)*(1-2*inset/h),depth])
     }
   }
   // Subdivide long straight runs to follow the curved stamping beneath.
   if(segments===1)return loop
   const contour=[]
   for(let i=0;i<loop.length;i++){
     const a=loop[i],b=loop[(i+1)%loop.length]
     contour.push(a)
     if(i%5===4)for(let j=1;j<segments;j++){
       const t=j/segments
       contour.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),depth])
     }
   }
   return contour
 }
}

const rubber=0x18191d,glass=0x23394b,alloy=0xaeb5b5
const windowEdge=die([[-2.725,1.301,.125],[-1.55,1.607,.126],[-1.55,2.083,.118],[-2.559,2.083,.14],[-2.726,1.533,.083]],4)
const lensEdge=die([[.434,.693,.035],[.843,.693,.038],[.845,1.165,.034],[.533,1.064,.058]],4)
const grilleEdge=die([[-.44,.686,.064],[.44,.686,.064],[.536,1.054,.035],[-.536,1.054,.035]])
const scuttle=die([[-.756,1.256,.18],[.756,1.256,.18],[.822,1.403,.036],[-.822,1.403,.036]])
const wing=die([[-2.784,1.152,.091],[-1.449,1.152,.071],[-1.449,2.133,.116],[-2.618,2.133,.118],[-2.784,1.515,.088]],6)
const doorBadge=die([[-2.54,1.209,.017],[-2.11,1.209,.017],[-2.11,1.269,.017],[-2.54,1.269,.017]])
const photo=(x,y,strength)=>[x/512,1-y/512,strength]
function canter({tag,panel,points,uv}){
 tag(1288,2275,'cab')
 tag(2276,2535,'bumper')
 tag(2536,3015,'roof')
 tag(3016,3430,'windscreen')
 tag(3431,3486,'visor')
 tag(3487,3754)
 tag(10187,10451,'fairing')
 tag(9916,10186,'kerb mirror')
 // Smooth paint values only. Keep outgoing paint colours, including depot
 // variants, and mask out the reference's own side shadows and shut lines.
 for(let i=1288;i<=2275;i++){
   const t=3*i
   uv[t]=(232+64*Math.abs(points[t])+67*(points[t+2]+3))/512
   uv[t+1]=1-(275+(points[t+1]-.385)*37)/512
   uv[t+2]=.018
 }
 for(const side of [-1,1]){
   const suffix=side<0?' left':' right'
   const door='door'+suffix,lamp='headlamp'+suffix,mirror='mirror'+suffix
   const s=side<0?0:2520,d=side<0?0:2521,r=side<0?0:560
   tag(3755+s,4399+s,'wing'+suffix)
   tag(4400+s,4678+d)
   tag(4679+d,4791+s,door)
   tag(4792+s,4893+s)
   tag(4894+s,5227+s,mirror)
   tag(5228+s,5393+d,'wiper'+suffix)
   tag(5394+d,6026+d)
   tag(6027+d,6098+d,'fog lamp'+suffix)
   tag(6099+d,6274+d,'rear lamp'+suffix)
   tag(8868+r,8963+r)
   tag(8964+r,9019+r,'clearance lamp'+suffix)
   tag(9020+r,9283+r)
   tag(9284+r,9355+r,'rear lamp'+suffix)
   // Put the latch into the sheet directly below the sloped sill.
   for(let i=4679+d;i<=4734+d;i++)points[3*i+1]-=.102

   const flank=(z,y,offset)=>[side*(.879-.063*Math.max(0,y-1.367)+offset),y,z]
   panel(door,0x222321,flank,[wing(0,.002),wing(.007,.002)])
   panel('seal'+suffix,rubber,flank,[windowEdge(0,-.023),windowEdge(0,.012),windowEdge(.009,.019),windowEdge(.029,.016)])
   panel('glass'+suffix,glass,flank,[windowEdge(.029,.016),windowEdge(.053,.018),windowEdge(null,.029)])
   panel(door,rubber,flank,[doorBadge(0,.005),doorBadge(.004,.009),doorBadge(null,.009)],
     (z,y)=>photo(157-side*(z+2.325)*700,413-(y-1.239)*440,1))
   // Rolled, chassis-mounted mudguard over the pair of rear tyres.
   const guard=[]
   for(let j=0;j<=24;j++){
     const a=j*Math.PI/24
     guard.push([[.59,.44],[.963,.44],[.994,.451],[1.001,.478],[.99,.488],[.59,.459]]
       .map(([x,r])=>[side*x,.403+r*Math.sin(a),1.445-r*Math.cos(a)]))
   }
   panel('rear arch'+suffix,alloy,(x,y,z)=>[x,y,z],guard)
   // A pressed lamp sits astride the bend from front to side.
   const face=(u,y,d)=>{
     const wrap=Math.max(0,u-.713)
     const turn=.152-Math.sqrt(.152**2-wrap**2)
     return [side*u,y,-2.936+.022*(u/.72)**2+turn-d]
   }
   panel(lamp,rubber,face,[lensEdge(0,-.028),lensEdge(0,.019),lensEdge(.012,.026)])
   panel(lamp,alloy,face,[lensEdge(.012,.026),lensEdge(.022,.029)])
   panel(lamp,0xe2f1fc,face,[lensEdge(.022,.029),lensEdge(.046,.038),lensEdge(.117,.048),lensEdge(null,.051)],
     (x,y)=>photo(12+(x-.455)*512,374-(y-.716)*471,.93))
   for(let i=6063+d;i<=6098+d;i++){
     const j=3*i
     uv[j]=(225+(Math.abs(points[j])-.59)*746)/512
     uv[j+1]=1-(171+(.588-points[j+1])*785)/512
     uv[j+2]=.92
   }
 }
 const front=(x,y,d)=>[x,y,-2.935+.024*x*x-d]
 panel('radiator',rubber,front,[grilleEdge(0,-.037),grilleEdge(0,.018),grilleEdge(.014,.025),grilleEdge(.027,.022),grilleEdge(null,.02)],
   (x,y)=>photo(204-383*x,14+(1.034-y)*393,1))
 panel('scuttle',rubber,(x,y,d)=>[x,y,-3.008+.103*x*x-d],[scuttle(0,-.14),scuttle(0,.008),scuttle(.017,.017),scuttle(null,.021)])
}
// Shallow pressed ridges leave the wrap readable at an oblique angle.
// Eleven-millimetre peaks made the letters zigzag in the chase camera.
function parcel({tag,points}){
 tag(0,55,'box')
 tag(56,79,'sill')
 tag(80,527,'roof')
 tag(528,975,'corner guards')
 for(const offset of [0,1268]){
   const suffix=offset?' right':' left'
   tag(1168+offset,1755+offset,'wall'+suffix)
   tag(1756+offset,2435+offset,'tail door'+suffix)
   tag(2340+offset,2363+offset,'marker'+suffix)
   for(let i=1280+offset;i<=1467+offset;i++){
     const x=3*i
     if(Math.abs(points[x])>1)points[x]=Math.sign(points[x])*.993
   }
 }
}
let fitted,box
export const truck={
 photo:'/art/canter.webp',cab:'DieselCab',glass:[1.36,2.096,-2.998,-1.494],
 prepare({cab,cargo}){
   if(cab.geometry.attributes.position.count!==10452||cargo.geometry.attributes.position.count!==3704)return
   cab.geometry=fitted??=refitCab(cab.geometry,canter)
   cargo.geometry=box??=refitCab(cargo.geometry,parcel)
 }
}
