// Surveyed crossings, in course metres. The underpass roads and railway line
// meet the course obliquely. Keep the caps, parapets and shade on one axis.
// Pier spacing and structure heights are estimates from KartaView 891315826,
// 891315838, 806720850 and 806720870. OSM ways are listed in the survey guide.
export const bridgeVerge=(key,d)=>key==='jatiwaringin'
 ? d>=211&&d<320||d>=1336&&d<1520
 : key==='pondok-gede'&&(d>=78&&d<193||d>=775&&d<905||d>=7730&&d<7860)

export function westCrossings(road,key,props,shade,plant,low){
 if(road.key!=='jatiwaringin'&&road.key!=='pondok-gede')return
 const inside=d=>Math.floor(d/120)===key
 function local(batch,d,side=0,turn=0){
   const p=road.at(d,side)
   return batch.set(p.x,p.z,-p.a-Math.PI/2-turn)
 }
 const concrete='#b8b5a9',soot='#787870',steel='#616666'
 function overpass(d,skew,rail=false,height){
   if(!inside(d))return
   const b=local(props,d,0,skew),z=height??(rail?10.3:9),w=rail?11.6:13.6
   // Exposed prestressed beams, dark bearings, expansion joints, and
   // deep pier caps. Span the widened race road without a central post.
   b.box(0,z,0,340,.66,w,concrete)
   for(let j=-2;j<=2;j++){
     b.box(0,z-.96,j*w/5,339,1.31,1.06,'#878379')
     b.box(0,z-1.58,j*w/5,339,.22,1.76,soot)
   }
   for(const x of [-159,-124,-89,-54,-19,19,54,89,124,159]){
     b.box(x,z/2-1.63,0,2.72,z-2.1,3.9,'#a9a59c')
     b.box(x,z-2.56,0,3.44,1.12,w-.92,'#9e9b92')
     b.box(x,z-1.86,0,2.77,.27,w-2.2,'#4a4741')
     for(const s of [-1,1])b.box(x,z/2-1.82,1.94*s,1.92,z-2.9,.09,'#908d86')
   }
   for(const s of [-1,1]){
     const edge=s*(w/2-.19)
     b.box(0,z+.49,edge,340,rail?1.45:.98,.42,'#b9b4a9')
     b.box(0,z+.92,edge,340,.1,.53,'#d7d2c5')
     for(let x=-160;x<=160;x+=8)b.box(x,z+.32,edge,.042,1.27,.46,'#817e77')
     if(rail){
       for(let x=-159;x<=159;x+=3)b.box(x,z+1.62,edge,.074,.92,.076,steel)
       for(const h of [1.45,1.76,2.06])b.box(0,z+h,edge,318,.052,.058,steel)
     }
   }
   local(shade,d,0,skew).quad([-20,.032,-w*.74],[20,.032,-w*.74],[20,.032,w*.74],[-20,.032,w*.74],'white')
 }
 if(road.key==='pondok-gede'){
   // Measured perpendicular intersections at Simpang BCP, Bekasi Barat
   // and the clustered JORR crossings on Suluki Cempaka. The lower Japek
   // carriageways and canal pass beneath the bridge, outside the view.
   overpass(104,-.46,false,14.5)
   overpass(118,-.46,false,14.5)
   overpass(176,.05)
   overpass(818,.12,true,11)
   overpass(845,.17)
   overpass(857,.17)
   overpass(880,.11,true,13.5)
   for(const [d,angle] of [[7736,.17],[7772,-.02],[7793,.08],[7809,.08],[7835,.26],[7849,.30]]){
     overpass(d,angle)
   }
   return
 }
 overpass(251,.62,false)
 overpass(290,.56,false)
 overpass(1389,.53,true)
 if(inside(265))for(const s of [-1,1]){
   local(props,265,0,.61).quad([s*9,-.28,-9],[s*95,-.28,-9],[s*95,-.28,9],[s*9,-.28,9],'#536e69')
 }
 for(let d=key*120;d<(key+1)*120;d+=4){
   if(d>=-12&&d<168&&d%12===0)plant(d,d<69?-11:8.54,0,d<69?13.3:8.6)
   const tall=d>=1360&&d<1504
   if(!tall&&(d<240||d>=284))continue
   for(const s of [-1,1]){
     const b=local(props,d+2,7.67*s)
     b.box(0,.265,0,.48,.7,4.07,concrete)
     b.box(0,.64,0,.39,.12,4.07,d%8?'#ccc9bb':'#464441')
     for(const h of [.87,1.39])b.box(0,h,0,.096,.079,4.08,steel)
     for(let j=-2;j<2;j+=low?1:.4)b.box(0,1.04,j,.046,.76,.048,steel)
     if(!tall)continue
     // Inward return at the top of the bridge screen.
     b.box(0,1.89,0,.087,2.68,.088,steel)
     b.box(-s*.23,3.46,0,.54,.095,.084,steel)
     b.box(-s*.49,3.49,0,.083,.082,4.1,steel)
     b.box(-s*.04,3.13,0,.091,.68,.088,steel)
     if(!low)for(let j=0;j<8;j++){
       const z=j*.5-2
       b.quad([0,1.4,z],[0,1.4,z+.019],[0,3.44,z+.49],[0,3.44,z+.47],steel)
       b.quad([0,1.4,z+.49],[0,1.4,z+.47],[0,3.44,z],[0,3.44,z+.019],steel)
     }
   }
 }
 // Blue arch and yellow gantry above the south end of the Japek bridge.
 if(inside(1475)){
   const b=local(props,1475)
   b.box(0,6.6,0,18.9,.46,.56,'#ce9f34')
   for(const s of [-1,1]){
     b.box(8.54*s,3.29,0,.52,6.85,.55,'#d1a235')
     b.box(8.54*s,.53,0,.87,1.06,.86,soot)
     for(let x=0;x<9;x++){
       const y=8.55-.049*x*x,h=8.55-.049*(x+1)**2
       b.quad([x*s,y,.32],[(x+1)*s,h,.32],[(x+1)*s,h-.19,.32],[x*s,y-.19,.32],'#215988')
       if(x<6)b.box(x*s,(y+6.6)*.5,0,.047,y-6.6,.08,steel)
     }
   }
 }
}

// Screen the far edge of the city behind the measured plots, especially
// across the open rail approaches. Roofs, water tanks and canopy heights
// are approximate. No POIs or sign names are assigned to these silhouettes.
export function westSkyline(road,key,props,facades,trees,treeUV,low,available){
 if(road.key!=='jatiwaringin'&&road.key!=='pondok-gede')return
 const tones=['#d6c5a2','#b1ac9d','#c9ccc0','#b2bfb9','#cba891','#c3beb3']
 const start=key*120
 for(const s of [-1,1])for(let j=0;j<8;j++){
   const d=start+j*15+6
   const h=Math.imul((d+217)*s,0x9e3779b1)>>>0
   const side=s*(82+(h>>>5)%26)
   if(!available(d,s,Math.abs(side)-15,Math.abs(side)+7,13))continue
   const p=road.at(d,side)
   // A street can fold behind its neighbour at the larger junctions.
   // Use the same smoothed geometry as the road, including district seams.
   let clear=true
   for(let k=d-205;k<=d+205;k+=10){
     const u=road.at(k)
     if((u.x-p.x)**2+(u.z-p.z)**2<42**2){clear=false;break}
   }
   if(!clear)continue
   const yaw=-p.a-Math.PI/2
   const w=6+(h>>>8)%8,height=5.3+((h>>>14)%4)*3.25
   const tone=tones[(h>>>11)%tones.length]
   const b=props.set(p.x,p.z,yaw),f=facades.set(p.x,p.z,yaw)
   b.box(0,height/2-.61,0,13,height+1.2,2*w,tone)
   b.box(0,height+.13,0,13.9,.43,2*w+.75,h%2?'#874b38':'#74584e')
   if(!low&&h%5===2){
     b.box(0,height+.85,0,2.3,1.3,2.4,'#9b9489')
     b.box(0,height+2.34,0,1.4,1.9,1.41,'#a95b2e')
   }
   const l=-6.54*s
   f.quad([l,height,w],[l,height,-w],[l,0,-w],[l,0,w],tone,.88,[0,0,w/5,height/11])
   for(const a of [-1,1]){
     const z=a*(w+.03)
     f.quad([-6.5,height,z],[6.5,height,z],[6.5,0,z],[-6.5,0,z],tone,.72,[0,0,1.5,height/11])
   }
   const crown=trees.set(p.x,p.z,yaw)
   for(let i=0;i<(low?1:3);i++){
     const size=9+(h>>>(2+i*4))%9,u=-s*(11+i*1.32),v=(i-1)*7
     const uv=treeUV[h%5===1?3:0]
     for(const turn of [.59,2.14]){
       const x=.58*size*Math.cos(turn),z=.58*size*Math.sin(turn)
       crown.quad([u-x,size,v-z],[u+x,size,v+z],[u+x,0,v+z],[u-x,0,v-z],'#c0cebc',.86,uv)
     }
   }
 }
}
