// Jakarta–Cikampek and the Bekasi Barat interchange. The two upper decks
// stay on their own centre lines even as the race bends away on the ramp.
import survey from './roadSurvey.json' with {type:'json'}
import {tollEdge} from './roadSurface.js'
import {rush,tollEnd,tollApproach} from './pekayon.js'
const samples=survey.japek.samples
export const onToll=(road,d)=>tollApproach(road.key,d)

// Interpolate the other carriageway in world space for moving traffic.
export function groundLane(x){
 const j=Math.max(0,Math.min(samples.length-2,Math.floor((x-samples[0][0])/10)))
 const a=samples[j],b=samples[j+1]
 return a[3]+(b[3]-a[3])*(x-a[0])*.1
}

function elevated(road,key,kit,props,stone){
 if(key<0||key>18)return
 const from=key===0?-Infinity:road.at(key*120).x
 const to=key===18?Infinity:road.at((key+1)*120).x
 for(let i=0;i<samples.length-1;i++){
   const [x,inner,outer,z]=samples[i],end=samples[i+1]
   if(x<from||x>=to)continue
   // At the split the OSM centre lines get closer. Reduce the parapet
   // spacing with them. Overlap panels very slightly to hide corner seams.
   const spread=Math.max(6,inner-outer)
   for(const k of [1,2]){
     const dz=end[k]-samples[i][k],a=Math.atan2(dz,10)
     const width=Math.min(10.4,spread*Math.cos(a))
     const length=Math.hypot(10,dz)
     kit.add('Tollway',{x,z:samples[i][k],a},{scale:[width/16.8,1,(length+.15)/4]})
   }
   if(i%4===0){
     const centre=(inner+outer)/2
     const yaw=Math.atan2(end[1]-inner,10)
     // The game road is wider than the mapped carriageway. Keep the
     // footings off its left shoulder without shifting the overhead decks.
     const base=x<1130?Math.min(centre,z+16):centre
     kit.add('Pier',{x,z:base,a:yaw},{scale:[.88,1,1]})
     props.set(x,centre,-yaw-Math.PI/2)
     props.box(0,9,0,spread+8.5,.85,2.96,'#b5ada0')
     props.box(0,9.45,0,spread+8,.13,2.61,'#696457')
   }
   const strip=(batch,left,right,h,c)=>{
     batch.set()
     batch.quad([x,h,z+left],[x,h,z+right],[x+10,h,end[3]+right],[x+10,h,end[3]+left],c,1,[0,0,2,2])
   }
   strip(stone,-10,10,-.064,'#616369')
   for(const j of [-7,7,...(i%2?[0,3.5,-3.5]:[])])strip(props,j-.08,j+.08,-.042,j===7?'#f2bc40':'#f3eed9')
 }
}

export function expressway(road,key,{streetKit,props,stone,plant,place,low,board}){
 if(road.key!==rush||key>=20)return
 elevated(road,key,streetKit,props,stone)
 for(let d=120*key;d<Math.min(tollEnd,120*key+120);d+=4){
   const w=tollEdge(d),next=tollEdge(d+4)
   for(const side of [-1,1]){
     const left=side<0,inner=left&&(d<1220||d>=1780&&d<2210)
     const a=road.at(d,side*w),b=road.at(d+4,side*next)
     const pt=(p,x,y)=>[p.x-side*x*Math.sin(p.a),y,p.z+side*x*Math.cos(p.a)]
     stone.set()
     stone.quad(pt(a,0,-.035),pt(a,14,-.32),pt(b,14,-.32),pt(b,0,-.035),inner?'#948976':'#74924f')
     streetKit.span('Guard',d,side*w,side*next,left)
     if(d%12===0){
       place(props,d,side*(w-.08))
       props.box(0,.72,0,.15,.17,.08,'#3e4443')
       props.box(0,.72,.05,.102,.108,.018,left?'#ffda72':'#fc6545')
     }
     if(d%40===(left?20:0)&&(!left||d>=1160))
       streetKit.add('Lamp',road.at(d,side*(w+.61)),{turn:left?0:Math.PI})
     if(inner&&d%12===0){
       const back=d<1200?48:62
       plant(d,side*(back+4*Math.cos(.07*d)),3,10+4*Math.sin(.19*d))
       if(!low)plant(d+6,side*(back+8),0,14+4*Math.sin(.43*d))
     }
     if(!inner&&!(d>1816&&d<1920)){
       if(d%8===0){
         const thick=d>1140&&d<1780
         plant(d,side*(w+4.8+1.84*Math.sin(d)),d%40===0?1:0,(thick?9:6)+2.1*Math.sin(.052*d))
         if(!low&&d%16===0)plant(d+2,side*(w+13),3,11+5*Math.cos(.074*d))
       }
       if(!low)plant(d+1.2,side*(w+1.6),2,1.9+Math.sin(.08*d))
       if(!left&&d<1056){
         // Ribbed concrete noise screen, offset behind the crash rail.
         const length=Math.hypot(b.x-a.x,b.z-a.z)
         const head=-Math.atan2(b.z-a.z,b.x-a.x)-Math.PI/2
         props.set(a.x,a.z,head)
         props.box(3.15,1.51,0,.28,3.44,.25,'#9b9589')
         for(let j=0;j<4;j++){
           const y=j*.8
           props.quad([3.2,y,-.14],[3.2,y+.77,-.14],[3.2,y+.77,-length-.22],[3.2,y,-length-.22],'#a1a096')
         }
       }
     }
   }
   // These are race wayfinding boards, placed in the direction of play.
   if(d===52||d===960||d===1712){
     place(props,d,0)
     const h=6.1,span=w+.83,steel='#888f89'
     for(const s of [-1,1]){
       props.box(span*s,h*.56,0,.31,h*1.12,.32,steel)
       props.box(span*s,.44,0,.66,.92,.7,'#aba99c')
       props.box(0,h+.44*s,0,span*2+.22,.13,.3,steel)
     }
     for(let i=0;i<22;i++){
       const a=span*(i/11-1),b=a+span/11,y=i%2?.42:-.42
       props.quad([a,h+y,.11],[b,h-y,.11],[b,h-y+.11,.11],[a,h+y+.11,.11],steel)
     }
     board(d,0,d===1712?'city':'east',0,6.22,6.4,2.05,.28)
   }
 }
}
