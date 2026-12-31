import {photoPanel} from './structureFinish.js'

// Street character is an estimate, not a business directory. Work in the
// shared OpenFreeMap metre grid, so a block on Pekayon Raya keeps the same
// frontage style when approached from another course. The boundaries follow
// the bundled road graph and the earlier KartaView frames in streetPhotos.
export function streetCharacter(east,south){
 if(east<0)return south>8500?'market':south<5200?'arcade':'workshop'
 if(east>7950&&south<4770)return 'civic'             // Ahmad Yani
 if(east>7270&&south<5550)return 'arcade'           // malls, Hasibuan
 if(south<4980)return 'workshop'                    // north of the canal
 if(east>7260&&south<6700)return 'market'           // Pekayon Raya
 if(east>5370&&east<6210&&south>5640)return 'arcade' // Galaxy
 return 'kampung'
}

// Crop the shared shop atlas below the roofline. Retain service signs
// (bakso, bengkel, etc.) without assigning chain stores to unknown lots.
// [left, right, sign top, sign bottom, shop bottom] in 1254 px artwork.
const motor=[311,576,133,197,330],pharmacy=[584,820,134,196,331]
const coffee=[1028,1248,135,196,331]
const soto=[4,298,728,791,915],bakso=[304,588,728,791,915]
const rice=[927,1249,728,791,915],copy=[288,544,1080,1142,1243]
const repair=[553,810,1080,1142,1243],laundry=[818,1014,1080,1142,1243]
const counters={
 workshop:[motor,copy,repair,coffee,pharmacy,rice,laundry],
 market:[bakso,rice,coffee,pharmacy,soto,laundry,motor],
 arcade:[coffee,pharmacy,laundry,copy,repair],
 kampung:[soto,coffee,motor,rice,bakso],
 civic:[pharmacy,coffee,copy]
}
const fabric=['#207580','#a13a30','#7c5034','#284565','#4a7051','#b3884b']
// Weathered second-storey plaster, timber shutters and boxed condensers.
// Crop above the signs so these elevations can also surround houses.
const shutters=[
 [6,947,273,1064],[283,947,539,1064],[553,946,803,1064],[816,946,1010,1064],
 [1029,27,1248,124],[310,24,574,123],[828,23,1019,126]
].map(([l,t,r,b])=>[l/1254,1-t/1254,r/1254,1-b/1254])
const glazing=['#c7dfe4','#cce4d6','#d7e2e7','#d6d7d3']
// One complete shutter / iron gate / entrance per 2:1 cell. Guard the
// adjoining threshold and cornice when the material goes into the mips.
export function doorway(n){
 const u=(n%2)*.5,t=1-Math.floor(n/2)*.25
 return [u+.004,t-.004,u+.496,t-.246]
}
const wood=[
 [655,372,840,525],[1063,372,1232,525],[62,638,371,845],
 [917,639,1209,852],[92,976,355,1156],[664,961,953,1166]
].map(([l,t,r,b])=>[l/1254,1-t/1254,r/1254,1-b/1254])

// The front wall stays on its mapped edge. Only the columns, eaves and
// threshold project toward the road. All parts use existing district batches.
export function shopfront({props,facades,housing,shops},point,plot,w,light,style,color){
 const {h,seed}=plot
 const levels=Math.max(1,Math.round(h/3.52)),floor=h/levels
 const office=!plot.compound&&(style==='civic'||h>=18||w>=38)
 const home=plot.compound||!office&&levels<4&&(
   style==='kampung'?seed%4!==1:style==='market'?seed%5===0:seed%9===1)
 const arcade=office||!home&&style==='arcade'
 const count=Math.max(1,Math.round(w/(office?6.4:home?6.1:4.4+(seed%5)*.45)))
 const span=w/count,steel='#404443'
 const paint=office?'#d1d7d3':color
 const sash=glazing[(seed>>>3)%4]
 const trim=arcade?'#405665':fabric[(seed>>>7)%fabric.length]
 // s runs from the viewer's right to left, so reverse the texture
 // endpoints for shop lettering on either side of the carriageway.
 function face(l,r,lo,hi,z,c,lit=1,batch=props,uv){
   batch.quad(point(r,hi,z),point(l,hi,z),point(l,lo,z),point(r,lo,z),c,light*lit,uv)
 }
 function photograph(name,l,r,lo,hi,z){
   photoPanel(props,[point(r,hi,z),point(l,hi,z),point(l,lo,z),point(r,lo,z)],name)
 }
 function deck(l,r,back,front,y,c,lit=1,drop=0){
   props.quad(point(l,y,back),point(r,y,back),point(r,y-drop,front),point(l,y-drop,front),c,light*lit)
 }
 function end(u,back,front,lo,hi,c,lit=.63){
   props.quad(point(u,lo,back),point(u,lo,front),point(u,hi,front),point(u,hi,back),c,light*lit)
 }
 function pier(at,width,z,lo,hi,c){
   face(at,at+width,lo,hi,z,c)
   end(at,0,z,lo,hi,c)
   end(at+width,0,z,lo,hi,c)
 }
 // Tile apron meets the back of the shadowed porch. A raised kerb keeps
 // the slab readable in the shallow angle of the chase camera.
 // Palms occupy the 10 m planting strip. Retract shop canopies and
 // their brackets on narrow pavements, leaving room for a display rack.
 const projection=.97+seed%5*.11
 const setback=plot.near<10.24+projection?Math.max(.6,plot.near-10.24):projection
 const run=arcade?1.32:home?.78:setback
 deck(0,w,0,run,.15,'#9d9181',.67,.052)
 face(0,w,-.16,.098,run,'#665e53',.69)
 deck(0,w,0,.29,.182,'#726a61',.58)
 if(levels>1){
   // Limit detail to lower storeys. The top storeys reuse tiled windows.
   const cols=Math.max(1,Math.round(w/(arcade?2.57:2.21)))
   const offset=(seed%4)*.25
   if(arcade||!shops){
     face(0,w,floor,h,0,arcade?sash:color,.96,facades,
       [offset,1,offset+cols*.25,1-(levels-1)*.25])
   }else{
     for(let k=1;k<levels;k++)for(let j=0;j<count;j++){
       const tex=shutters[((seed>>>9)+k*2+j)%shutters.length]
       if((home||k>1)&&(seed+j+k)%3===1){
         const offset=(seed+j)%4*.25
         face(j*span,(j+1)*span,k*floor,(k+1)*floor,0,color,.97,facades,[offset,.75,offset+.5,.5])
       }else face(j*span,(j+1)*span,k*floor,(k+1)*floor,0,color,.99,shops,tex)
     }
     // Weathered band of overlapping clay pantiles above the last floor.
     const depth=.48+(seed%5)*.095
     shops.quad(point(w,h),point(0,h),point(0,h-.32,depth),point(w,h-.32,depth),
       '#f6ccb0',light,[.225,.999,.461,.978])
     face(0,w,h-.43,h-.32,depth,'#5c4033')
   }
   const top=Math.min(h,floor*4)
   for(let y=floor;y<top-.3;y+=floor){
     deck(0,w,0,.38,y,paint,.54)
     face(0,w,y,y+.19,.38,arcade?trim:paint,.96)
     deck(0,w,0,.38,y+.19,paint,1.27)
   }
   if(arcade){
     for(let col=1;col<cols;col++){
       const s=col*w/cols
       if(col%2||office)end(s,0,.48,floor,top,paint,.94)
     }
     // A roof sign surround breaks the silhouette of flat roof blocks.
     if(seed%5===0||h>=13){
       face(0,w,h-.06,h+.78,.18,trim)
       deck(0,w,-.31,.23,h+.78,paint,1.21)
       for(const edge of [0,w])end(edge,-.31,.18,h,h+.78,trim)
     }
   }
 }
 for(let n=0;n<count;n++){
   const l=n*span,r=l+span
   const hash=Math.imul((seed+n*73)^(seed>>>14),0x9e3779b1)>>>0
   const fabricColor=fabric[(hash>>>4)%fabric.length]
   const closed=!home&&!arcade&&(hash>>>6)%5===0
   const sill=.14,crown=floor
   const header=Math.min(floor*.29,span*.24,1.09)
   const lintel=crown-header
   if(office){
     // Full-width shaded lobby windows behind a colonnade.
     const cols=Math.max(2,Math.round(span/1.65))
     face(l,r,sill,crown,0,sash,.73,facades,[0,.966,cols*.25,.781])
     face(l,r,crown-.41,crown,.1,trim)
   }else if(!shops||home||closed){
     const variant=home?3+(hash>>>7)%5:(hash>>>7)%3
     face(l,r,sill,crown,0,color,.92,housing,doorway(variant))
     if(closed){
       // Rain strip over the top track and a recessed sill.
       face(l,r,crown-.16,crown-.07,.08,steel)
       deck(l+.13,r-.13,.03,.23,.165,'#9f9789')
     }
   }else{
     const list=counters[style],pick=((seed>>>5)+n*11)%list.length
     const [x,x2,y,y2,bottom]=list[pick]
     const uv=(a,b)=>[x/1254,1-a/1254,x2/1254,1-b/1254]
     const motorBay=list[pick]===motor
     if(motorBay){
       // A dark workshop behind the rack. The shop atlas contains a
       // parked bike on this bay, so use the clear glazed leaf instead.
       const width=span-.32,panes=Math.max(3,Math.round(width/1.07))
       face(l,r,sill,lintel,0,'#49494b')
       for(let j=0;j<panes;j++){
         const a=l+.16+width*j/panes,b=l+.16+width*(j+1)/panes
         photograph('pane',a+.022,b-.022,sill+.13,lintel-.1,.015)
         face(a-.022,a+.022,sill,lintel,.032,'#686765')
       }
       face(l+.15,r-.15,sill,sill+.14,.047,'#62594b')
       face(l+.15,r-.15,sill+.47,sill+.52,.037,steel)
       face(l+.15,r-.15,lintel-.38,lintel-.3,.04,steel)
       for(let i=1;i<3;i++){
         const s=r-.16-width/panes+(i===1?-.098:.073)
         face(s,s+.025,sill+.74,sill+1.2,.051,'#bbb1a7')
       }
       if(span>4&&plot.near<23){
         // Rims in the roadside display, as in 969362250. Register the
         // tread and the photographed faces to the same hub and radius.
         const start=l+.32,back=.36,front=.55,radius=.284
         for(const s of [start,start+1.92])pier(s,.051,.44,.14,1.04,steel)
         for(const y of [.31,.92])face(start,start+1.97,y,y+.062,.45,steel)
         for(const [k,name] of ['alloy','wheel','spoke'].entries()){
           const s=start+.365+k*.62,y=.645
           const rim=(i,z)=>{
             const a=i*Math.PI/8
             return point(s+radius*Math.cos(a),y+radius*Math.sin(a),z)
           }
           for(let i=0;i<16;i++)props.quad(rim(i,back),rim(i+1,back),rim(i+1,front),rim(i,front),'#252526',light)
           photograph(name,s-.298,s+.298,y-.298,y+.298,front+.003)
         }
       }
     }else face(l,r,sill,lintel,0,'#eee7db',.84,shops,uv(y2,bottom))
     // The sign box overhangs the entrance, including the shaded reveals.
     const depth=.26+(hash%4)*.07
     const sign=(hash>>>5)%3===0&&!arcade
     const edge=sign?run-.02:depth
     // Preserve the original letter proportions on a variable-width
     // building. The solid lightbox takes up the unused margin.
     const ratio=(x2-x)/(y2-y)
     const width=Math.min(header*ratio,span-.12),height=width/ratio
     const pad=(span-width)*.5,band=(header-height)*.5
     face(l,r,lintel,crown,edge-.024,trim)
     face(l+pad,r-pad,lintel+band,crown-band,edge,'#fffaf0',1.07,shops,uv(y,y2))
     deck(l,r,0,edge,crown,steel)
     for(const s of [l,r])end(s,0,edge,lintel,crown,steel)
     deck(l,r,0,edge,lintel,steel,.57)
     face(l,r,lintel-.065,lintel,edge,'#372e29')
     if(!arcade&&levels>1&&hash%3===0){
       // Projecting sign perpendicular to the street on a short bracket.
       const arm=l+.34,near=.15,far=run+.83,low=floor+1.16,high=low+(far-near)/ratio
       end(arm,0,far,high,high+.08,steel)
       for(const dir of [plot.side,-plot.side]){
         const [left,right]=dir<0?[near,far]:[far,near]
         const s=arm-dir*.042
         shops.quad(point(s,high,left),point(s,high,right),point(s,low,right),point(s,low,left),
           dir===plot.side?'#f7f3e4':'#e6e1d3',light,uv(y,y2))
       }
       for(const z of [near,far])face(arm-.045,arm+.045,low-.052,high+.08,z,steel)
       deck(arm-.045,arm+.045,near,far,high+.08,steel)
       deck(arm-.045,arm+.045,near,far,low,steel,.64)
     }
     if(!sign&&!arcade){
       // Lean-to awning, steel brackets and a weather-facing valance.
       const drop=.19+(hash>>>9)%4*.065
       deck(l,r,.03,run,lintel-.07,fabricColor,1.22,drop)
       face(l,r,lintel-drop-.24,lintel-drop-.07,run,fabricColor,.87)
       face(l,r,lintel-drop-.24,lintel-drop-.196,run+.014,'#cbb88d')
       for(const s of [l+.14,r-.14])
         end(s,.05,run,lintel-drop-.195,lintel-drop-.13,steel)
     }
   }
   // Deep party-wall returns and raised cornice. All widths follow the
   // individual skewed plot, including narrow end bays on curved streets.
   pier(l,.14,.24,sill,floor,paint)
   if(n===count-1)pier(r-.14,.14,.24,sill,floor,paint)
   if(home||arcade||closed){
     const hood=arcade?floor-.05:floor*.83
     deck(l,r,0,run,hood,home?'#885840':paint,1.02,home?.2:0)
     const y=hood-(home?.2:0)
     face(l,r,y-.21,y,run,home?'#683e2d':trim,.89)
     if(arcade){
       pier(l+.14,.19,run-.06,sill,y-.025,paint)
       if(n===count-1)pier(r-.33,.19,run-.06,sill,y-.025,paint)
     }
   }
   if(home){
     // Garden wall and iron wicket shelter the domestic entrance.
     const gap=l+span*.61
     face(l,gap,.08,.68,run,paint,.8)
     if(plot.near<22&&hash%3!==1){
       const width=gap-l-.32,blocks=Math.max(1,Math.round(width/1.09))
       for(let i=0;i<blocks;i++){
         const start=l+.16+i*width/blocks
         photograph('stone',start+.012,start+width/blocks-.012,.115,.649,run+.009)
       }
     }
     deck(l,gap,run-.19,run+.02,.68,'#846c59')
     for(const s of [l,gap-.16])pier(s,.16,run+.02,.1,1.27,'#937762')
     for(const y of [.82,1.12])face(l,gap,y,y+.046,run,steel)
     for(let i=1;i<6;i++){
       const s=l+(gap-l)*i/6
       face(s,s+.045,.68,1.13,run,steel)
     }
   }
   if(levels>1&&!arcade){
     if(hash%3===0){
       // Ventilated service balcony with steel handrail.
       deck(l+.1,r-.1,.32,1,floor,paint,.72)
       face(l+.1,r-.1,floor-.18,floor,1,paint)
       for(const y of [.36,.75,1])face(l+.1,r-.1,floor+y,floor+y+.05,1,steel)
       for(const s of [l+.13,l+span*.5,r-.19])face(s,s+.05,floor,floor+1.04,1,steel)
     }else{
       pier(l,.21,.43,floor+.19,Math.min(h,floor*3),hash%3===1?trim:paint)
       if(hash%3===1){
         // Condenser grille, casing and drainpipe below the window sill.
         const s=l+span*.64,y=floor+.36
         face(s-.52,s+.52,y,y+.55,.32,'#b9bcb1')
         end(s-.52,0,.32,y,y+.55,'#999b91')
         end(s+.52,0,.32,y,y+.55,'#999b91')
         deck(s-.52,s+.52,0,.32,y+.55,'#d1d3cc')
         if(plot.near<26)photograph('vent',s-.49,s+.47,y+.027,y+.524,.331)
         else face(s-.52,s+.52,y,y+.55,.333,'#edeade',1,facades,[.674,.587,.736,.539])
         face(s+.41,s+.47,floor,y,.24,'#827e6b')
       }
     }
   }
 }
}

// Side elevations facing the approach dominate the view down a street.
// Keep the office atlas on actual glazed blocks. Lower buildings have a
// shaded service wall with a plinth, high transoms and a rainwater pipe.
export function returnWall(props,facades,point,plot,w,light,style,color,housing){
 const {h,seed}=plot
 const levels=Math.max(1,Math.round(h/3.52)),floor=h/levels
 const glass=style==='civic'||style==='arcade'||h>=18
 const near=!!style&&w>2.4
 function panel(l,r,lo,hi,z,c,lit=1,batch=props,uv){
   batch.quad(point(l,hi,z),point(r,hi,z),point(r,lo,z),point(l,lo,z),c,light*lit,uv)
 }
 const offset=(seed%4)*.25
 if(glass){
   const cols=Math.max(1,Math.round(w/(1.52+(seed%9)*.15)))
   const end=near?Math.min(w*.31,.91+seed%8*.15):0
   panel(end,w,.14,h,0,glazing[seed%4],1,facades,[offset,1,offset+cols*.25,1-levels*.25])
   if(!near)return
   panel(0,end,.14,h,0,color)
   panel(end-.13,end,.14,h,.034,'#596875')
   for(let f=1;f<Math.min(5,levels);f++)panel(0,w,f*floor,f*floor+.23,.05,color)
   panel(0,w,.14,.64,.055,'#515454')
   return
 }
 if(!near&&(h>6||w>3)){
   panel(0,w,.14,h,0,color,.87,facades,[offset,1,offset+.25*Math.max(1,Math.round(w/2.9)),1-levels*.25])
   return
 }
 panel(0,w,.14,h,0,color,.79)
 if(!near)return
 panel(0,w,.14,.57,.022,'#77695b')
 panel(0,w,h-.27,h,.032,'#685a49')
 const count=Math.max(1,Math.round(w/4.46))
 for(let i=0;i<count;i++){
   const center=w*(i+.5)/count,half=Math.min(1.35,w/count*.32)
   const a=center-half,b=center+half
   for(let f=0;f<Math.min(levels,3);f++){
     const y=(f+1)*floor
     const hash=(seed>>>3)+i+f
     if(!f&&hash%3===1){
       panel(a-.17,b+.17,.12,Math.min(3.03,y-.42),.087,'#fff8e7',.96,housing,doorway(hash%3))
     }else if(!f&&hash%3===2){
       // Perforated concrete breeze blocks high in the service wall.
       panel(a,b,y-1.04,y-.68,.03,'#c3c0b6',1,housing,[.062,.74,.445,.7])
     }else{
       const u=hash%4*.25,v=1-(hash>>>3)%4*.25
       if(style==='kampung'||hash%2)
         panel(a,b,y-floor*.74,y-.6,.021,'#f2e8d4',1,housing,wood[hash%wood.length])
       else panel(a,b,y-floor*.74,y-.6,.021,'#eef2f4',1,facades,[u+.018,v-.042,u+.234,v-.218])
       panel(a-.09,b+.09,y-.57,y-.45,.23,color)
       props.quad(point(a-.09,y-.57,.23),point(b+.09,y-.57,.23),
         point(b+.09,y-.57),point(a-.09,y-.57),color,.47)
     }
   }
 }
 const u=w-.21
 panel(u,u+.111,.17,h,.092,'#78756a')
 panel(u+.03,u+.068,.17,h,.104,'#c4beb0')
 for(let f=1;f<levels;f++)panel(0,w,f*floor,f*floor+.106,.033,'#a69683')
}
