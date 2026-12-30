// Shelters are inferred set dressing at mapped bus stops. The pad is
// offset from the existing flag to clear utilities and footbridge stairs.
// Site, centre relative to flag, fascia and stop title.
const stops=[
 ['Metropolitan Mall Bekasi',4,'#237586','MAL METROPOLITAN'],
 ['Kayuringin 2',-4,'#15627a','KAYURINGIN 2'],
 ['RS Mitra Keluarga 2',-4,'#266a63','RS MITRA KELUARGA'],
 ['Trans Galaxi',-4,'#226376','TRANS GALAXI'],
 ['Mall Metropolitan',-4,'#245c80','MAL METROPOLITAN'],
 ['Transjakarta Seberang Hasibuan',-4,'#275477','SEBERANG HASIBUAN'],
 ['Simpang Kayuringin 1',8,'#216781','SIMPANG KAYURINGIN'],
 ['HALTE TJ BEKASI BARAT',8,'#255077','BEKASI BARAT']
]
export function shelterAt(site){
 const index=stops.findIndex(([name])=>name===site.name)
 if(index===-1||Math.abs(site.x)>18)return null
 const [,offset,paint]=stops[index]
 return {index,d:site.d+offset,x:Math.sign(site.x)*9.42,paint}
}

// Use the empty corner of the city lettering atlas, leaving the two
// direction caps and all the shop labels intact. Coordinates in texels.
const board=i=>[512+i%3*312,1856+Math.floor(i/3)*64,312,64]
const bulb=[1960,1856,88,32]
export function printShelters(g){
 const ink='#1c3448',paper='#f5edcf',gold='#fec343'
 function print([x,y,w,h],draw){
   g.save();g.translate(x,y)
   const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)}
   const text=(s,x,y,n,c,max=w-8)=>{
     g.fillStyle=c;g.font='bold '+n+'px Arial';g.textAlign='center';g.fillText(s,x,y,max)
   }
   draw(rect,text)
   g.restore()
 }
 stops.forEach(([,,paint,label],i)=>print(board(i),(r,t)=>{
   r(0,0,312,64,paint);r(0,52,312,12,gold)
   r(7,6,51,42,paper);t('H',32,44,44,ink)
   t(label,183,38,29,'#f3f7e6',234)
   // Abraded attachment points and rain tracks below the return lip.
   for(let k=1;k<49;k++){
     const x=(k*103+i*79)%306
     r(x,2,1+k%3,5+(k*17+i)%36,'#36211220')
     r(x,53+k%5,2+k%4,2,'#6246344f')
   }
   for(const x of [4,305])for(const y of [5,49])r(x,y,3,3,'#754832')
 }))
 print(bulb,r=>r(0,0,88,32,'#e2fbff'))
}

// All structural surfaces use the district's weathered masonry batch.
// Only stop names and the two overhead diffusers use the
// existing unlit sign batch, so there are no additional material passes.
export function shelter(b,signs,site,quality={}){
 const {index,paint}=site
 const compact=quality.tier==='low'||quality.mobile,night=quality.climate?.night
 const wet=quality.climate?.wet>.5
 const frame='#526166',metal='#adb8b4',shadow='#26333c',cream='#e8e2cb',ochre='#dda238'
 const led=night?2.4:.85,lit=night?2.1:1
 function face(x,y,z,w,h,c,l=1){
   b.quad([x-w/2,y+h/2,z],[x+w/2,y+h/2,z],[x+w/2,y-h/2,z],[x-w/2,y-h/2,z],c,l)
 }
 function panel([u,v,w,h],x,y,z,width,height,light=1){
   signs?.quad([x-width/2,y+height/2,z],[x+width/2,y+height/2,z],
     [x+width/2,y-height/2,z],[x-width/2,y-height/2,z],'white',light,
     [(u+2)/2048,1-(v+2)/2048,(u+w-2)/2048,1-(v+h-2)/2048])
 }
 function plate(x,z,w,h,y,c,l=1){
   b.quad([x-w/2,y,z-h/2],[x-w/2,y,z+h/2],[x+w/2,y,z+h/2],[x+w/2,y,z-h/2],c,l)
 }
 // Drain cover, tiled pad and expansion joints.
 b.box(0,.04,0,6.65,.32,2.66,'#928977')
 plate(0,0,6.58,2.61,.203,wet?'#696b68':'#c0b59f',lit)
 b.box(0,.14,1.334,6.67,.119,.026,frame)
 for(const s of [-1,1]){
   plate(s*2.74,1.132,.82,.292,.208,shadow)
   for(let k=-5;k<=5;k++)plate(s*2.74+k*.07,1.132,.035,.294,.212,metal)
 }
 if(!compact){
   for(let i=-5;i<=5;i++)plate(.56*i,0,.012,2.59,.206,frame)
   for(const z of [-.66,0,.66])plate(0,z,6.51,.012,.207,frame)
   for(let i=0;i<10;i++)plate(.46*i-2.07,1.13,.446,.21,.21,ochre)
 }
 // Folded roof with separate drip edge, return, gutter and corbels.
 b.box(0,2.975,0,6.46,.104,2.34,'#879698')
 b.box(0,2.9,-1.16,6.51,.19,.16,frame)
 b.box(0,2.903,1.15,6.5,.226,.13,paint,lit)
 b.box(0,2.784,1.152,6.51,.031,.143,ochre,lit)
 for(const x of [-2.94,0,2.94]){
   b.box(x,1.525,-.86,.127,2.65,.131,paint,lit)
   b.box(x,.254,-.86,.247,.096,.236,frame)
   b.box(x,2.83,0,.132,.184,2.22,frame)
   b.quad([x,2.06,-.804],[x,2.22,-.804],[x,2.755,.52],[x,2.755,.256],metal)
   b.quad([x-.038,2.06,-.804],[x+.038,2.06,-.804],[x+.038,2.755,.256],[x-.038,2.755,.256],frame)
   if(!compact){
     for(const u of [-.08,.08])plate(x+u,-.785,.044,.045,.307,metal)
     for(const y of [2.11,2.24])face(x,y,-.787,.047,.043,metal,1.25)
   }
 }
 b.box(-3.105,1.55,-1.164,.092,2.72,.091,'#8d9590')
 for(const y of [.61,2.41])b.box(-3.035,y,-1.103,.296,.059,.246,frame)
 for(const s of [-1,1]){
   b.box(s*3.18,2.88,0,.125,.256,2.41,paint,lit)
   b.box(s*3.184,2.747,0,.134,.038,2.405,ochre)
   b.box(s*1.53,2.865,0,1.57,.112,.23,metal,lit)
   panel(bulb,s*1.53,2.816,.121,1.46,.066,led)
   if(!compact)for(let k=1;k<=5;k++)b.box(s*k*.515,3.04,0,.025,.037,2.31,metal)
 }
 // Both suspension tabs remain visible from the side of the road.
 for(const x of [-1.07,1.07])b.box(x,2.76,.91,.055,.38,.053,frame)
 b.box(0,2.566,.93,3.03,.542,.102,shadow)
 panel(board(index),0,2.569,.988,2.976,.495,night?1.28:.94)
 b.box(0,1.48,-.951,5.85,1.765,.078,'#a8b4ad',lit*.84)
 for(const y of [.57,2.381])b.box(0,y,-.917,5.96,.076,.135,frame)
 if(!compact){
   // Narrow painted joints, dark contact under the seat, conduit from
   // both light fittings to the rear junction box and its cover screws.
   for(let i=-3;i<=3;i++)face(.74*i,1.48,-.908,.014,1.74,'#747877',lit)
   plate(0,-.437,2.73,.465,.204,wet?'#4c5353':'#918d7c',lit)
   for(const s of [-1,1]){
     b.box(s*1.56,2.88,-.457,.036,.036,.876,'#373a39')
     b.box(s*.78,2.873,-.844,1.56,.028,.037,'#373a39')
   }
   b.box(0,2.502,-.776,.254,.208,.12,metal,lit)
   for(const x of [-.093,.093])face(x,2.499,-.709,.024,.022,shadow)
 }
 // Slatted bench with three supports and two separate back rails.
 for(const x of [-1.16,0,1.16]){
   b.box(x,.415,-.384,.078,.422,.106,frame)
   b.box(x,.59,-.384,.071,.073,.52,metal)
   b.box(x,.24,-.384,.084,.071,.438,frame)
 }
 for(const z of [-.57,-.384,-.2])b.box(0,.654,z,2.85,.064,.164,'#b17a48',lit)
 for(const y of [.877,1.04])b.box(0,y,-.701,2.83,.14,.06,'#af7649',lit)
 for(const x of [-1.16,1.16]){
   b.box(x,.803,-.74,.078,.546,.074,frame)
   b.box(x,.586,-.674,.078,.077,.184,frame)
   if(!compact)for(const y of [.877,1.04])face(x,y,-.669,.021,.021,metal)
 }
 if(compact)return
 // Two discarded paper chits and damp tread impressions below the dripline.
 for(const s of [-1,1]){
   const x=1.38*s+.35*Math.sin(index),z=.285+.18*s
   b.quad([x,.218,z],[x+.102,.218,z+.056],[x+.15,.228,z-.008],[x+.04,.223,z-.062],cream)
   plate(x+.071,z,.054,.012,.232,'#346780')
 }
 if(wet)for(let i=0;i<7;i++){
   const x=.29*i-1.042,z=.49+.125*(i%2)+.106*Math.cos(i+index)
   for(let k=-2;k<=2;k++){
     const u=x+.026*k,v=z+(i%2?1:-1)*k*.005,w=.092-.008*k*k
     plate(u,v,.024,w,.211,'#505658')
   }
   plate(x-.108,z,.056,.073,.211,'#575d5f')
 }
}
