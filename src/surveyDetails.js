import survey from './roadSurvey.json' with {type:'json'}
import places from './places.json' with {type:'json'}
import {Batch,texture} from './graphics.js'
import {roadReserve} from './boulevards.js'
import {shelterAt} from './halte.js'
import {onToll} from './japek.js'
import {observedShop,paintShop,marketGlow} from './nightMarket.js'

// Sign faces are baked once and shared by every district. Names, stations
// and sides come from OSM. The support type and setback are art direction.
const entries=new Map()
function register(id,title,sub,colour){
 if(!entries.has(id))entries.set(id,{title,sub,colour,i:entries.size})
}
register('east','Bekasi Barat','PEKAYON    ↗','#14664e')
register('city','Bekasi Kota','AHMAD YANI   ↑','#1a5286')
for(const {roads,sites} of Object.values(survey.routes)){
 for(const {name} of roads)if(name)register(name,name.replace(/^Jalan /,'Jl. '),'KOTA BEKASI','#116648')
 for(const {kind,name} of sites)if(name){
   const bus=kind==='bus_stop'
   const colour=bus?'#134c83':kind==='pharmacy'?'#327356':kind==='bank'?'#174b78':
     kind==='restaurant'?'#942d24':name.startsWith('Indomaret')?'#235684':'#b83922'
   register(name,name.replace(/^Transjakarta /,''),bus?'HALTE  •  BUS':kind==='restaurant'?'RUMAH MAKAN':kind==='bank'?'ATM':'BEKASI',colour)
 }
}
for(const title of ['Indomaret','Alfamart','Kimia Farma'])
 register('panel:'+title,title,null,null)
const columns=4,rows=Math.ceil(entries.size/columns)
let atlas
function paint(ctx){
 for(const {i,title,sub,colour} of entries.values()){
   ctx.save()
   ctx.translate((i%columns)*512,Math.floor(i/columns)*160)
   if(!colour){
     paintShop(ctx,title)
     ctx.restore()
     continue
   }
   ctx.fillStyle=colour
   ctx.fillRect(0,0,512,160)
   ctx.strokeStyle='#faf7e6'
   ctx.lineWidth=4
   ctx.strokeRect(8,8,496,144)
   ctx.fillStyle='#fdfbed'
   ctx.textAlign='center'
   ctx.font='bold 65px Arial'
   ctx.fillText(title,256,84,458)
   ctx.font='bold 35px Arial'
   ctx.fillText(sub,256,130,456)
   if(/Indomaret|Alfamart/.test(title)){
     ctx.fillStyle='#ffcf37'
     ctx.fillRect(0,132,512,17)
     ctx.fillStyle='#ce3924'
     ctx.fillRect(0,149,512,11)
   }
   ctx.restore()
 }
}
const zinc='#858787'
function lattice(b){
 const post='#636762'
 for(let r=0;r<9;r++){
   const y=r*3.6,h=y+3.6,w=3.3-.31*r,v=w-.31
   for(const s of [-1,1]){
     for(const t of [-1,1])
       b.quad([w*s,y,w*t],[v*s,h,v*t],[v*s+.16,h,v*t],[w*s+.16,y,w*t],post)
     b.quad([-w*s,y,w],[v*s,h,v],[v*s,h+.12,v],[-w*s,y+.12,w],post)
     b.quad([w,y,-w*s],[v,h,v*s],[v,h+.12,v*s],[w,y+.12,-w*s],post)
   }
   b.box(0,h,0,2*v,.12,2*v,post)
 }
 for(let level=0;level<3;level++){
   const y=21+level*4
   b.box(0,y,0,13,.29,.36,zinc)
   for(const x of [-6,6]){
     b.box(x,y-.76,0,.22,1.52,.22,'#464443')
     b.quad([0,y-2,0],[x,y,0],[x,y+.16,0],[0,y-1.84,0],post)
   }
 }
}

export function roadSigns(road,key,group,props,place,air){
 const batch=new Batch()
 function board(d,x,id,dx,y,w,h,z=.09,gain=1){
   const {i}=entries.get(id)
   const u=(i%columns)/columns,v=1-Math.floor(i/columns)/rows
   place(props,d,x)
   props.box(dx,y,z-.08,w+.054,h+.054,.13,'#605f58')
   const l=dx-w/2,r=l+w,t=y+h/2,b=t-h
   place(batch,d,x).quad([l,t,z],[r,t,z],[r,b,z],[l,b,z],'#fffef8',gain,
     [u+.001,v-.002,u+1/columns-.001,v-1/rows+.002])
 }
 const section=survey.routes[road.key]
 if(!section)return {board,finish(){}}
 const inside=d=>Math.floor(d/120)===key&&!onToll(road,d)
 const seen=new Set()
 for(const {name,start,end} of section.roads){
   if(!name||end-start<70||seen.has(name)||onToll(road,start))continue
   seen.add(name)
   const d=start+33
   if(!inside(d)||d>=road.length-20||road.key==='bekasi-kota'&&d>=2252)continue
   // Retain a nearby mapped junction plate in preference to a second
   // post in the same sightline (e.g. the covered Chandrabaga walk).
   if(places[road.key]?.some(p=>p.kind==='junction'&&p.name===name&&Math.abs(p.d-d)<45))continue
   place(props,d,-8.12).box(0,1.8,0,.1,3.6,.1,zinc)
   board(d,-8.12,name,-.79,3.26,2.56,.74)
 }
 let last
 for(const site of section.sites){
   const {name,kind,d,x}=site
   if(!inside(d))continue
   if(kind==='tower'){
     lattice(place(props,d,x))
     continue
   }
   if(!name||kind==='atm'||last?.name===name&&d-last.d<30)continue
   last=site
   const side=x>0?1:-1,stop=kind==='bus_stop'
   // The stop is already built from the corresponding places record.
   // Preserve the roadside name plate, but never stack two benches.
   const furnished=stop&&shelterAt(site)
   // Keep the edge of the panel outside the widened lane even for a
   // stop mapped directly on its centre. Keep distant shops at the verge.
   const post=side*((stop?8.22:9.42)+(side>0?Math.max(0,roadReserve(road,d)-9):0))
   const observed=observedShop(site)
   if(observed){
     // The projecting panels hang on the road side of the post. On
     // divided sections the opposite carriageway stays clear beneath.
     const {title,photo}=observed,edge=post+side*2.05,center=post+side*.6
     const width=2.64,height=title==='Alfamart'?1.42:1.04,y=4.68
     const top=y+height*.5+.116
     place(props,d,edge)
     props.box(0,top*.5,0,.135,top+.083,.147,zinc)
     props.box(0,.295,0,.321,.59,.32,'#92908b')
     props.box(-side*1.38,top,0,2.87,.082,.106,'#585f62')
     for(const dx of [.34,2.54])props.box(-side*dx,top-.075,0,.064,.15,.069,zinc)
     if(title==='Indomaret'){
       const y2=y-height*.5-.346
       props.box(-side*1.45,y2,0,width,.463,.162,'#274783')
       for(const dx of [.34,2.54])props.box(-side*dx,y2+.282,0,.059,.126,.064,zinc)
     }
     const tone=title==='Kimia Farma'?'#a7ceff':title==='Indomaret'?'#f6eace':'#ffcf9e'
     const gain=marketGlow(group,road,air,d,center,y,photo,tone)
     board(d,center,'panel:'+title,0,y,width,height,.09,gain)
     continue
   }
   place(props,d,post)
   const height=stop?3.03:4.55
   props.box(0,height/2,0,.143,height,.143,zinc)
   props.box(0,.31,0,.35,.62,.35,'#9b9890')
   if(stop&&!furnished){
     for(const u of [-1.6,1.6]){
       props.box(side*1.37,1.52,-2.12+u,.1,2.91,.1,zinc)
       props.box(side*1.04,.33,-2.12+u*.75,.52,.64,.12,zinc)
     }
     props.box(side*1.05,2.97,-2.12,1.94,.14,3.96,'#275b82')
     props.box(side*1.04,.68,-2.12,.49,.083,3.13,'#70878a')
     props.box(side*1.25,1.07,-2.12,.09,.43,3.13,'#426987')
   }
   board(d,post,name,side*.6,height,stop?2.19:2.64,stop?.69:.87)
 }
 return {board,finish(){
   if(!batch.pos.length)return
   atlas??=texture(columns*512,rows*160,paint)
   const mesh=batch.mesh(atlas)
   mesh.name='Road signs'
   group.add(mesh)
 }}
}

// Short stretches of hoarding visible beside the 2020 canal works. Leave
// bridge approaches and the gaps between work sites open to the water.
export function bankWorks(d,road,stone,props,low){
 if(road.key!=='kalimalang')return false
 const wall=d>=424&&d<680
 if(!wall&&!(d>=1060&&d<1224||d>=1608&&d<1812||d>=2160&&d<2308||d>=4368&&d<4512||d>=4912&&d<5040))return false
 const a=road.at(d,7.92),b=road.at(d+4,7.92)
 const l=Math.hypot(a.x-b.x,a.z-b.z),angle=-Math.atan2(b.z-a.z,b.x-a.x)-Math.PI/2
 props.set(a.x,a.z,angle)
 stone.set(a.x,a.z,angle)
 const strip=(x,y,h,col,batch=props)=>batch.quad([x,y+h,0],[x,y+h,-l],[x,y,-l],[x,y,0],col,1,[0,0,1,h*.4])
 if(wall){
   strip(0,0,1.05,'#928779',stone)
   strip(0,1.05,1.62,'#c5bdac',stone)
   props.box(-.02,1.31,0,.096,2.7,.088,'#958e81')
   props.box(0,2.7,-l/2,.28,.11,l+.04,'#9c998d')
 }else{
   strip(0,.12,2.19,'#e7e1d2')
   strip(-.01,.85,.12,'#bc3d2e')
   strip(-.01,1.88,.13,'#be4735')
   strip(-.01,2.01,.29,'#305286')
   props.box(.01,1.17,0,.14,2.33,.11,zinc)
   if(!low)for(let k=0;k<16;k++){
     const z=-k*l/16
     props.quad([-.017,.12,z],[0,.12,z-.046],[0,2.31,z-.046],[-.017,2.31,z],'#817666',.79)
   }
 }
 return true
}
