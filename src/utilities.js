import {bridgeVerge} from './westCrossings.js'
import {gateDistance,tollApproach} from './pekayon.js'
import {roadReserve} from './boulevards.js'

// Leave room for the phone pylons, palms, suspended lights and city lettering
// in the surveyed street scenes. Distances use the route's metre grid.
export function customVerge(key,d,side){
 if(bridgeVerge(key,d))return true
 const gate=gateDistance(key,d)
 if(key==='cikunir-crossing'&&d>=600&&d<730)return true
 if(key==='galaxy-park'&&d>=4176&&d<=4260)return true
 if(tollApproach(key,d)||gate>=-10&&gate<=63)return true
 if(side<0&&key==='cikunir-crossing'&&d>=1096&&d<1194)return true
 if(side<0&&((key==='galaxy-park'&&d<65)||(key==='13889,5245-15802,9280'&&d<90)))return true
 if(side<0)return key==='bekasi-kota'&&(d>=2214&&d<=2250||d>=1636&&d<=1760)
 return key==='13889,5245-15802,9280'&&d<284||
   key==='cikunir-crossing'&&d>=3260&&d<3960||
   key==='galaxy-park'&&d<444
}

// The Blender pole has three cross bars with porcelain insulators at these
// heights. Feeder cables sit lower and sag more than distribution lines.
const conductors=[
 [-.76,9.03,.34,.031], [.76,9.03,.34,.031],
 [-.36,7.94,.48,.032],[.36,7.94,.47,.038],
 [-.76,6.85,.78,.052],[-.36,6.85,.87,.062],
 [.36,6.85,.71,.045],[.76,6.85,.79,.06]
]
export function utilities(road,profile,bankSide,junctions,entry,kit,props,place,low){
 const key=road.key
 const dense=key==='pekayon-circuit'||key==='10073,8202-12224,11301'||key==='kalimalang'
 const count=low?3:5
 function pole(d,s){
   if(s===bankSide&&profile(d)||customVerge(key,d,s)||key==='bekasi-kota'&&d>=2252)return
   if(entry(d,s,1)||junctions.some(j=>Math.abs(j-d-2)<10))return
   return s<0?-9.9:Math.max(9.9,roadReserve(road,d)+.45)
 }
 function span(a,b,sag,w){
   let p=[a.x,a.y,a.z]
   for(let n=1;n<=count;n++){
     const t=n/count
     const q=[a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t-4*t*(1-t)*sag,a.z+(b.z-a.z)*t]
     props.quad(p,q,[q[0],q[1]+w,q[2]],[p[0],p[1]+w,p[2]],'#292828')
     p=q
   }
 }
 return (d,s)=>{
   const x=pole(d,s)
   if(x==null)return
   const base=road.at(d,x)
   kit.add('Kabel',base)
   const end=pole(d+24,s)
   props.set()
   // Do not run through a viaduct, float above an omitted pole, or cross
   // behind a shop where a separated carriageway starts.
   if(end!=null&&Math.abs(end-x)<1){
     const far=road.at(d+24,end)
     const L=Math.hypot(base.x-far.x,base.z-far.z)
     const offset=(p,k,y)=>({x:p.x-k*Math.sin(p.a),y,z:p.z+k*Math.cos(p.a)})
     if(L>=12&&L<=35){
       for(let i=0;i<conductors.length;i++){
         if(!dense&&(i===2||i===5))continue
         const [k,y,sag,w]=conductors[i]
         span(offset(base,k,y),offset(far,k,y),sag*L/24,w)
       }
       if(!low){
         // The lower telecom bundle hangs on the pole itself. Adjacent
         // spans share the same clamp, with slack varying down the block.
         const slack=.59+.29*Math.cos(d*.51+s)
         span(offset(base,.14,5.25),offset(far,.14,5.25),slack,.068)
         if(dense){
           span(offset(base,.09,5.18),offset(far,.09,5.18),slack+.11,.045)
           span(offset(base,-.11,5.47),offset(far,-.11,5.47),.36+.08*Math.sin(d),.035)
         }
       }
     }
   }
   if(dense&&s<0&&d%120===48){
     const cross=pole(d,1)
     if(cross!=null&&cross<11){
       const far=road.at(d,cross)
       for(const y of [6.72,6.83])span({...base,y},{...far,y},y===6.72?.64:.71,.052)
     }
   }
   if(low)return
   place(props,d,x)
   if(d%96!==24){
     if((d/24+s)%3===0){
       // Service loop and splice closure below the feeder lines.
       const at=(n,r)=>[s*.36+Math.sin(n*Math.PI/6)*r,4.98+Math.cos(n*Math.PI/6)*r,.09]
       for(let i=0;i<12;i++)props.quad(at(i,.36),at(i+1,.36),at(i+1,.304),at(i,.304),'#272829')
       props.box(s*.19,5.25,.05,.44,.13,.19,'#414443')
       props.box(s*.31,5.23,.16,.16,.074,.02,'#cdc3a9')
     }
     return
   }
   // Metal cradle, finned transformer, cutouts and cable drops.
   props.box(0,5.05,0,1.6,.105,.81,'#575553')
   props.box(-.42,5.53,0,.65,.9,.61,'#79776c')
   for(let i=-2;i<=2;i++)
     props.box(-.42+i*.125,5.49,0,.051,.74,.75,'#807c73')
   for(let i=-1;i<=1;i++){
     props.box(-.42+i*.19,6.07,0,.095,.2,.092,'#4c372e')
     props.box(-.42+i*.19,6.42,0,.034,.51,.035,'#343334')
   }
 }
}

// Cross diaphragms between the precast I girders. Keep the under-deck
// service drain out of the pier caps and use the existing opaque batch.
export function soffit(d,place,props,centre){
 if(d%12)return
 place(props,d,centre)
 props.box(0,10.14,0,10.03,1.06,.32,'#847b70',.64)
 // Rail hangers, conduit straps and a recessed inspection strip.
 for(const x of [-5.89,5.89]){
   props.box(x,10.37,0,.254,.27,.14,'#554b40')
   props.box(x,10.525,0,.39,.07,.23,'#776b59')
 }
 props.box(.78,9.73,.2,.31,.18,.13,'#47413c')
 props.box(.78,9.708,.27,.245,.084,.02,'#e0d6bb')
 if(d%36!==0)return
 props.box(0,9.551,0,10.37,.04,.092,'#534e48')
 for(const x of [-5.89,5.89]){
   props.box(x,10.38,0,.29,.29,.28,'#726657')
   props.box(x,10.05,0,.078,1.14,.09,'#9d917e')
   props.box(x,9.56,0,.19,.11,.19,'#5d5552')
 }
}
