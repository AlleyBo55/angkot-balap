// Race dressing follows the actual road spline. The covered sections,
// lamps and safety rails are fictional additions to the Japek route.
export const tunnels=[[184,588],[2104,2424],[3768,4104],[6288,6856]]
export function insideTunnel(d){
 for(const [start,end] of tunnels)if(d>=start&&d<end)return true
 return false
}
export function tunnelEcho(d){
 for(const [start,end] of tunnels)if(d>start-18&&d<end+18)
   return Math.max(0,Math.min(1,(d-start+18)/30,(end+18-d)/30))
 return 0
}

// One unlit, vertex-coloured batch per 120 m of road. All geometry is
// cut on the same four-metre knots as the pavement including district seams.
export function dressHighway(road,key,batch,midnight){
 const express=road.key==='japek-express'
 const modern=midnight||express
 if(!modern)return
 for(let d=key*120;d<(key+1)*120;d+=4){
   const p=road.at(d),q=road.at(d+4)
   const tunnel=express&&insideTunnel(d)
   const bend=road.curve(d-12,40)
   const warm=tunnel&&(d<1700||d>6000)
   const tone=warm?'#ffb342':'#60dcff'
   const trim=warm?'#ff7526':'#2565da'
   const light=midnight?1.9:1.1
   const line=(u,x,y)=>{
     const a=x*Math.sin(p.a),b=x*Math.cos(p.a)
     return [p.x-a+u*(q.x-p.x+a-x*Math.sin(q.a)),y,p.z+b+u*(q.z-p.z-b+x*Math.cos(q.a))]
   }
   function band(x,y,l,h,c,intensity=1,start=0,end=1){
     batch.quad(line(start,x,y),line(start,l,h),line(end,l,h),line(end,x,y),c,intensity)
   }
   if(tunnel){
     band(-6.15,6.9,6.15,6.9,d%8?'#1a2030':'#1d2433')
     for(const x of [-5.35,-1.65,1.65,5.35]){
       band(x-.22,6.88,x+.22,6.88,'#050919')
       band(x-.115,6.865,x+.115,6.865,Math.abs(x)>4?tone:'#eff7ff',2.2,.06,.88)
     }
     if(d%12===0)band(-6.18,6.79,6.18,6.79,'#081225',1,0,.07)
   }
   for(const s of [-1,1]){
     const x=s*7.27
     if(express){
       band(x,-.045,x,.76,midnight?'#263548':'#888784')
       band(x,.76,s*7.69,.81,midnight?'#627585':'#acacaa')
       band(x*.997,.61,x*.997,.713,d%8?trim:'#ffedc0',light)
     }
     if(tunnel){
       const wall=7.52*s
       band(wall,.75,wall,5.47,d%8?'#435164':'#3b495c')
       band(wall,5.47,s*6.14,6.91,'#273142')
       band(s*7.505,.86,s*7.505,1.17,trim,.88)
       band(s*7.49,1.18,s*7.49,1.29,tone,light)
       band(s*7.49,3.69,s*7.49,3.99,'#132336')
       band(s*7.475,3.74,s*7.475,3.85,tone,light)
       band(s*7.46,1.33,s*7.46,5.49,'#17243d',1,0,.025)
       if(d%12===0)band(s*7.45,1.34,s*7.45,3.69,'#8da9ba',1,0,.05)
     }
     // The continuous edge studs pick up the outside of tighter bends.
     if(midnight){
       const hot=s*bend<-.0017
       band(6.84*s,.012,6.94*s,.012,hot?'#ff702c':tone,2.45,0,hot?.55:.16)
       band(6.54*s,.009,6.86*s,.009,hot?'#cd371e':trim,.42,0,.18)
     }
     if(tunnel&&d%12===4){
       for(const u of [0,.235,.47]){
         const at=(t,h)=>line(u+t,s*7.41,h)
         batch.quad(at(0,1.79),at(.08,1.79),at(.2,2.46),at(.12,2.46),tone,light)
         batch.quad(at(.12,2.46),at(.2,2.46),at(.08,3.13),at(0,3.13),tone,light)
       }
     }
   }
 }
}

// Windows and gantries share a single static atlas. Each bay has a fixed
// occupant and curtain height so its light stays put as districts stream.
export function expressAtlas(g){
 let seed=7087
 const random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
 for(let style=0;style<4;style++){
   const start=style*256
   g.fillStyle=['#192137','#273249','#202338','#2e3342'][style]
   g.fillRect(start,0,256,640)
   for(let row=0;row<20;row++){
     const top=row*32,occupied=random()*.42+.19
     g.fillStyle='#151c30'
     g.fillRect(start,top+4,256,22)
     g.fillStyle='#3d465a'
     g.fillRect(start,top+29,256,2)
     for(let bay=0;bay<8;bay++){
       const left=start+bay*32,lit=random()<occupied
       const warm=random()<(style%2?.72:.32)
       g.fillStyle=lit?(warm?'#c38e61':'#739ac3'):'#24324b'
       g.fillRect(left+3,top+5,style<2?27:21,19)
       if(!lit)continue
       g.fillStyle=warm?'#ffdea4':'#b5e3ff'
       g.fillRect(left+3,top+5,style<2?27:21,5+random()*10)
       g.fillStyle='#273348'
       g.fillRect(left+15,top+5,2,19)
     }
   }
 }
 const names=['BEKASI BARAT','BEKASI TIMUR','CIKAMPEK']
 g.textAlign='center';g.textBaseline='middle'
 for(let i=0;i<3;i++){
   const top=640+i*128
   g.fillStyle='#006049';g.fillRect(0,top,1024,128)
   g.strokeStyle='#e1fff2';g.lineWidth=5
   g.strokeRect(9,top+8,1006,112)
   g.fillStyle='#ffffff';g.font='bold 88px Arial'
   g.fillText(names[i],512,top+69,742)
   for(const x of [79,945]){
     g.lineWidth=11;g.beginPath()
     g.moveTo(x,top+99);g.lineTo(x,top+33)
     g.moveTo(x-25,top+59);g.lineTo(x,top+32);g.lineTo(x+25,top+59)
     g.stroke()
   }
 }
}

export function expressSign(batch,d){
 const row=d<3150?0:d<6040?1:2,v=(384-128*row)/1024
 batch.quad([-5,7.52,.118],[5,7.52,.118],[5,6,.118],[-5,6,.118],
   '#ffffff',1,[.002,v-.002,.998,v-.123])
}

// Fictional skyline, staggered behind a belt of low-rise buildings.
// Roof details, window lights and bridge edges use the same district
// batches as the pavement. No per-tower meshes or dynamic lights.
export function expressDistrict(road,key,{props,facades,panels,guide,trees,treeUV,streetKit,place,night,low}){
 const start=key*120
 if(tunnels.some(([a,b])=>start>=a&&start+120<=b))return
 let seed=Math.imul(key+1009,0x9e3779b1)
 const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
 const tone=['#b6a496','#b3c1c7','#c4c6bc','#92a0ab']
 const trim=['#67cfff','#ff9b60','#80fff0','#ee577c']
 function block(d,side,far){
   const style=Math.floor(rand()*4),x=side*(far?68+rand()*37:34+rand()*8)
   const w=far?10+rand()*5:7+rand()*3,l=far?10+rand()*6:7+rand()*4
   const floors=far?7+Math.floor(13*rand()):2+Math.floor(5*rand())
   const h=floors*3.23,paint=tone[style]
   const b=place(props,d,x),windows=place(night?panels:facades,d,x)
   b.box(0,h/2-.54,0,w*2,h+1,l*2,paint)
   b.box(0,h+.18,0,w*2+.55,.45,l*2+.55,paint)
   b.box(w*.24,h+1.5,0,w*.68,2.9,l*.95,'#828d99')
   // Cover all four faces for rear view and the reverse slope of a bend.
   const u=style*.25
   function face(ax,az,bx,bz,span,light){
     windows.quad([ax,h,az],[bx,h,bz],[bx,0,bz],[ax,0,az],night?'#ffffff':paint,light,
       night?[u+.003,.998,u+.246,1-floors/32+.002]:[0,0,span/10,h/13])
   }
   for(const s of [-1,1]){
     const z=s*(l+.10),edge=s*(w+.10)
     face(-w,z,w,z,2*w,.82)
     face(edge,-l,edge,l,2*l,.63)
   }
   if(far){
     const sign=place(guide,d,x)
     b.box(0,h+4.5,0,.19,4.6,.19,'#626780')
     if(night){
       sign.box(0,h+6.87,0,.48,.55,.48,'#ff383a',2.6)
       sign.box(0,h-.28,0,w*2+.44,.39,l*2+.44,trim[style],1.08)
     }
     for(const s of [-1,1])b.box(s*(w-.35),h/2,l+.22,.85,h,.71,paint)
   }
 }
 for(const side of [-1,1]){
   for(let i=0;i<3;i++)block(start+i*40+10+rand()*15,side,true)
   for(let i=0;i<4;i++)block(start+i*30+9+rand()*11,side,false)
   // Crossed tree cards conceal the base of the blocks without adding
   // the close-range branch meshes to every kilometre of the tollway.
   for(let d=start;d<start+120;d+=8){
     const b=place(trees,d,side*(19+rand()*4)),h=5+rand()*7
     const uv=treeUV[rand()<.3?3:0]
     if(low&&d%24===0)continue
     for(const s of [-1,1]){
       const x=h*.34*s,z=h*.49
       b.quad([-x,h,-z],[x,h,z],[x,-1,z],[-x,-1,-z],'#d2dfd1',.87,uv)
     }
   }
 }
 // Shift the parallel elevated deck to the other shoulder out of view
 // of the driver, inside the longer covered sections.
 for(let d=start;d<start+120;d+=4){
   const side=d<400||d>=2250&&d<3900||d>=6510?-1:1
   const x=side*16
   streetKit.span('Tollway',d,x,x,false,{width:.59})
   if(d%40===0)streetKit.add('Pier',road.at(d,x),{scale:[.65,1,1]})
   if(insideTunnel(d)||d<0)continue
   if(d%600===132){
     const p=road.at(d)
     const yaw=-p.a-Math.PI/2+side*.19
     const b=props.set(p.x,p.z,yaw)
     guide.set(p.x,p.z,yaw)
     b.box(0,15.4,0,162,.9,10,'#a7abae')
     for(const s of [-1,1]){
       b.box(0,16.34,s*4.75,162,1.06,.48,'#c4c5bf')
       b.box(0,14.35,s*3.6,162,1.31,1.18,'#868788')
       if(night)guide.box(0,16.38,s*5.01,162,.14,.1,'#89cdff',1.45)
       for(const x of [24,55]){
         b.box(x*s,6.44,0,2.16,15.4,3.4,'#a1a099')
         b.box(x*s,13.3,0,3.56,1,9.61,'#82878b')
       }
     }
   }
 }
}
