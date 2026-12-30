import {DoubleSide} from 'three'
import sites from './places.json' with {type:'json'}
import {streetSides} from './streetSide.js'
import {banks} from './banks.js'
import {roadReserve} from './boulevards.js'
import {streetScenes,sceneReserves,parkBoards} from './streetScenes.js'
import {printShelters} from './halte.js'
import {marketGlow} from './nightMarket.js'
import {bridgeSpan} from './bridgeSpan.js'
import {nearby,civicLot} from './sitePlan.js'
import {kampung} from './kampung.js'
import {campus,campusSite} from './campus.js'
import {pondokReserves,pondokLot} from './pondokScenery.js'
import {civic} from './civic.js'
import {model} from './models.js'
import canal from './canal-meshes.json'
import local from './local-sites.json'
import {Batch,texture} from './graphics.js'

const hotels=new Set(['Amaris Hotel Kalimalang Bekasi','Hotel Horison Bekasi','Hotel Phoenix Diron','Aston Imperial','Amaris Hotel Bekasi Barat','Amaroossa Grande Bekasi'])
const hotel=site=>site.kind==='lodging'&&hotels.has(site.name)
// Each local Blender asset starts at its street edge. Shift the mapped
// centre by the depth of its forecourt and reserve the entire frontage.
const publicSites=new Map([
 ['Pura Agung Tirta Bhuana Bekasi',{mesh:'PuraAgung',depth:39,clear:24,color:'#693529',title:'PURA AGUNG TIRTA BHUANA'}],
 ['Universitas Gunadarma J6 Cikunir',{mesh:'GunadarmaJ6',depth:17,clear:23,color:'#462e63',title:'UNIVERSITAS GUNADARMA   •   J6'}],
 ['Bekasi Barat',{mesh:'LRTBekasiBarat',depth:19,clear:55,color:'#127455',title:'LRT   •   BEKASI BARAT'}],
 ['Gedung 10 Lantai Pemerintah Kota Bekasi',{mesh:'PemkotBekasi',depth:42,clear:28,color:'#19466c',title:'PEMERINTAH KOTA BEKASI'}],
 ['Kantor Walikota Bekasi',{mesh:'BalaiKota',depth:35,clear:29,color:'#285744',title:'KANTOR WALI KOTA BEKASI'}],
 ['Kantor Kelurahan Pekayon Jaya',{mesh:'KelurahanPekayon',depth:37,clear:18,color:'#245339',title:'KELURAHAN PEKAYON JAYA'}],
 ...[['Toll Gate Bintara Jaya','BINTARA JAYA'],['GT Cikunir 2','CIKUNIR 2'],['Cikunir 4','CIKUNIR 4']]
   .map(([name,destination])=>[name,{mesh:'GerbangTol',clear:15,color:'#164471',title:'GERBANG TOL  '+destination}])
])
const z14=new Map()
function layout(road){
 if(z14.has(road.key))return z14.get(road.key)
 const records=sites[road.key]||[]
 const junctions=[],reserved=[],points=[],bridges=[],walks=[],spans=[]
 pondokReserves(road,records,reserved)
 const add=(point,x,radius,depth)=>{
   points.push({...point,x})
   if(radius)reserved.push([point.d,Math.sign(x),radius,0,Math.abs(x)+depth+4])
 }
 const added=(nearby[road.key]||[]).filter(row=>!records.some(p=>p.name===row[3]))
   .map(([d,x,kind,name])=>({d,x,kind,name}))
 for(const site of records.concat(added)){
   if(pondokLot(site))continue
   const {kind,d,x,name}=site
   const s=x>0?1:-1
   const bank=banks(road,d)
   const nearest=bank&&s>0?bank.lane+6.1:s>0?Math.max(10,roadReserve(road,d)):10
   const at=depth=>s*Math.max(nearest,Math.abs(x)-depth)
   const frontage=campusSite(name)
   const monument=publicSites.get(name)
   if(monument?.mesh==='GerbangTol'){
     // Over Kalimalang the gate sits on the existing 10.65 m toll deck.
     // At Cikunir allow 8 m to the edge of the road for the outer booth.
     add(site,bank?bank.deck1:s*Math.max(18,Math.min(45,Math.abs(x))),bank?0:monument.clear,10)
   }else if(monument)add(site,at(monument.depth),monument.clear,40)
   else if(frontage)add(site,at(frontage.depth),frontage.clear,31)
   else if(kind==='bridge'){
     const span=bridgeSpan(road,site)
     spans.push(span)
     bridges.push(d)
     reserved.push([span.far,s,8,0,nearest+4])
   }else if(kind==='footpath'){
     reserved.push([d,s,5,0,nearest+4])
     walks.push(d)
   }
   else if(kind==='footbridge')reserved.push([d-5,0,12,0,18])
   // A distant tower occupies its own lot, not every house and shop
   // between it and the driver. Preserve the surveyed setback on each route.
   else if(['mall','hospital','apartment'].includes(kind)||kind==='stadium'&&name.includes('Patriot')||hotel(site)){
     const lot=civicLot(road,site)
     add(site,lot.x)
     reserved.push([d,s,lot.reach,lot.near,lot.far])
   }else if(kind==='fuel')add(site,at(10),18,18)
   else if(kind==='place_of_worship'&&/m[ae]sjid/i.test(name))add(site,at(9),14,24)
   else if(kind==='police'&&site.approximate)add({...site,d:d-22},-9.4,8,5)
   else if(kind==='restaurant'){
     // The first mapped kiosk lies on the widened starting grid. Place
     // its tent outside the mall frontage on the same side of the road.
     const kiosk=road.key==='galaxy-park'&&d===13&&x===1
     add(kiosk?{...site,d:85}:site,s*Math.max(nearest,Math.min(15,Math.abs(x)-3)),6,6)
   }
 }
 for(const site of records.filter(t=>t.kind==='signal'||t.kind==='junction')){
   const {d,kind}=site
   const position=Math.round(d/4)*4
   if(kind==='signal'&&Math.abs(site.x)>30)continue
   if(!junctions.some(p=>Math.abs(position-p)<10))junctions.push(position)
 }
 // Retail stalls come only from mapped premises. The Kota route runs
 // along the south bank, then crosses the elevated Summarecon approach.
 if(road.key==='bekasi-kota')reserved.push([464,-1,464],[road.length,0,road.length-2252])
 sceneReserves(road,records,reserved)
 const result={junctions,records,points,reserved,bridges,walks,spans}
 if(sites[road.key])z14.set(road.key,result)
 return result
}
let sheet
const labels=[...new Set(Object.values(sites).flat().filter(p=>!pondokLot(p)).filter(p=>publicSites.has(p.name)||(['shop','fast_food','bakery','grocery','clinic','college','pharmacy','cafe','junction','fuel','office','school','lodging','restaurant'].includes(p.kind)&&!p.name.includes('Entrance'))).map(p=>p.name))]
// Park notices share the existing sign atlas. Its final row is reserved
// for branch arrows and must stay clear.
labels.push(...parkBoards.map(board=>board.title))
function lettering(){
 if(!sheet)sheet=texture(2048,2048,g=>{
   labels.forEach((s,i)=>{
      const x=i%4*512,y=Math.floor(i/4)*64,street=s.startsWith('Jalan')
      const board=parkBoards.find(b=>b.title===s)
      if(board){
        g.fillStyle=board.color;g.fillRect(x,y,512,64)
        g.save();g.translate(x+256,y+32);g.scale(4,1)
        g.font='bold 12px Arial';g.textAlign='center';g.fillStyle='#fffde3'
        board.lines.forEach((line,j)=>g.fillText(line,0,4+17*(j-(board.lines.length-1)*.5),113))
        g.restore()
        return
      }
      const local=publicSites.get(s)
      if(local){
        g.fillStyle=local.color;g.fillRect(x,y,512,64)
        g.fillStyle='#fff8e8';g.textAlign='center';g.font='bold 40px Arial'
        g.fillText(local.title,x+256,y+46,492)
        g.fillStyle='#dfb64d';g.fillRect(x+4,y+57,504,3)
        return
      }
      const coffee=/Coffee|Caffee|Starbucks|Jasmine|Samedja/.test(s)
      const shell=s==='Shell Noer Ali-1 Bekasi'
      const pharmacy=/Kimia Farma|Apotek/.test(s)
      const mart=/Alfamart|Indomaret|Super Indo/.test(s)
      const [bg,fg]=street?['#126149','#ffffff']:coffee?['#143e38','#f4eacd']:pharmacy?['#fffcf2','#124578']:mart||/Pertamina|Shell|VIVO/.test(s)?['#fff6e4','#174385']:[['#811421','#ffda76'],['#164257','#f7f4de'],['#f6d487','#6a2c22'],['#15574d','#fffce1']][i%4]
      g.fillStyle=bg;g.fillRect(x,y,512,64)
      g.fillStyle=shell?'#b52f1a':fg;g.textAlign='center';g.font=coffee?'bold 38px Georgia':mart?'italic bold 43px Arial':'bold 42px Arial'
      g.fillText(s.replace(/^Jalan /,'Jl. ').replace(/-\d Bekasi/,'').toUpperCase(),x+256,y+48,492)
      if(!street){
        g.fillStyle=coffee?'#b49868':pharmacy?'#e57224':'#f9b933'
        g.fillRect(x+3,y+55,506,5)
        if(mart||coffee||pharmacy){
          g.fillStyle=mart?'#c1282c':coffee?'#b49868':'#195d9c'
          g.fillRect(x+3,y+2,506,5)
        }
      }
   })
   printShelters(g)
   // Two small direction caps at the bottom of the atlas. Both face
   // the driver. Avoid mirroring text to change an arrow.
   for(const side of [-1,1]){
     g.save()
     g.translate(side<0?32:96,2016)
     g.fillStyle='#126149';g.fillRect(-32,-32,64,64)
     g.fillStyle='white';g.scale(side,1)
     g.beginPath()
     for(const [x,y] of [[-23,-4],[5,-4],[-6,-15],[0,-21],[22,0],[0,21],[-6,15],[5,4],[-23,4]])g.lineTo(x,y)
     g.fill();g.restore()
   }
 })
 return sheet
}
export function locations(group,road,key,landmark,streetKit,props,quality){
 const {junctions,points,records,reserved,bridges,walks,spans}=layout(road)
 const here=d=>Math.floor(d/120)===key
 const signs=new Batch()
 function sign(d,x,y,name,w,h,side=0,z=0,gain=1){
   const n=labels.indexOf(name)
   if(n<0)return
   const pos=road.at(d,x),u=n%4*.25,v=1-Math.floor(n/4)/32
   signs.set(pos.x,pos.z,-pos.a-Math.PI/2+side)
   signs.quad([-w/2,y+h/2,z],[w/2,y+h/2,z],[w/2,y-h/2,z],[-w/2,y-h/2,z],'white',gain,[u+.001,v-.001,u+.249,v-.03025])
 }
 function prop(name,d,x,turn=0,scale,y=0){
   const mesh=model(name,[{...road.at(d,x),y,turn,scale}],canal)
   mesh.material.shininess=11;group.add(mesh)
 }
 for(const {d,x,kind,name} of records){
    if(!here(d))continue
    const bank=banks(road,d)
    if(kind==='bridge'){
      const span=spans.find(item=>item.d===d)
      const mesh=model('Jembatan',[road.at(d)],canal)
      mesh.setMatrixAt(0,span.matrix)
      mesh.material.shininess=11
      group.add(mesh)
    }
    if(bank&&kind==='footpath'){
      const walkway=kampung(group,road,d,bank.near-1.12,'footpath')
      walkway.scale.x=(bank.far-bank.near+2.24)/25
    }
    if(kind==='footbridge'){
      // Advertise the nearby stop on the bridge instead of using the
      // same district at every crossing. Both directions share labels.
      const stop=records.find(p=>p.kind==='bus'&&Math.abs(p.d-d)<40&&
        /Patriot Chandrabaga|RS Mitra Keluarga|Kayuringin|Mall Metropolitan|Tol Barat/.test(p.name))
      const fallback=road.key.startsWith('13889')||road.key==='bekasi-kota'?'AHMAD YANI':'BEKASI BARAT'
      kampung(group,road,d,0,'jpo',stop?stop.name.replace(/ [12]$/,'').toUpperCase():fallback)
    }
    if(kind==='signal'){
       const across=Math.abs(x)>30
       streetKit.add('Sinyal',road.at(d,across&&bank?bank.lane-5.4:-7.85),{turn:across?Math.PI/2:0})
    }
    if(kind==='junction'){
      const sides=streetSides(road,d)
      // A parallel section has a road name, but no turn to indicate.
      for(const side of sides.length?sides:[-1]){
        const approach=Math.max(0,d-6),offset=side*8.25
        sign(approach,offset,3.68,name,3.92,.58)
        if(sides.length){
          const mid=side*2.24,u=side>0?1/32:0
          signs.quad([mid-.29,3.97,0],[mid+.29,3.97,0],[mid+.29,3.39,0],[mid-.29,3.39,0],
            'white',1,[u+.001,.03025,u+.03025,.001])
        }
        if(props){
          const p=road.at(approach,offset)
          props.set(p.x,p.z,-p.a-Math.PI/2)
          props.box(side*.45,1.91,-.104,.09,3.82,.09,'#767b78')
          props.box(sides.length?side*.29:0,3.68,-.052,sides.length?4.54:3.97,.632,.085,'#d8e1dc')
          props.set()
        }
      }
    }
 }
 for(const {d,x,kind,name} of points){
   if(!here(d))continue
   const site=publicSites.get(name)
   if(site){
     const p=road.at(d,x),isGate=site.mesh==='GerbangTol'
     const yaw=-p.a-Math.PI/2+(x>0&&!isGate?Math.PI:0)
     const height=isGate&&banks(road,d)?10.65:0
     const building=model(site.mesh,null,local)
     building.scale.setScalar(2)
     building.position.set(p.x,height,p.z)
     building.rotation.y=yaw
     building.userData.site=name
     building.material.shininess=21
     building.material.side=DoubleSide
     group.add(building)
     // Nameplates share the district's existing shop draw and UV sheet.
     const n=labels.indexOf(name),u=n%4*.25,v=1-Math.floor(n/4)/32
     signs.set(p.x,p.z,yaw)
     for(const [x0,z0,x1,z1,y,h] of local.prints[site.mesh]){
       const top=height+y+h/2,bottom=top-h
       signs.quad([x0,top,z0],[x1,top,z1],[x1,bottom,z1],[x0,bottom,z0],
         'white',1,[u+.001,v-.001,u+.249,v-.03025])
     }
   }
   else if(campusSite(name))campus(group,road,d,x,name)
   else if(['mall','hospital','lodging','stadium','apartment'].includes(kind))civic(group,road,d,x,kind,name)
   else if(kind==='place_of_worship')landmark.add('Masjid',d,x+Math.sign(x)*7,x>0?-.58:.58)
   else if(kind==='fuel'){
      const s=Math.sign(x)
      prop('Spbu',d,x,x>0?Math.PI:0)
      // KartaView 785146162. The left pylon has four narrow red panels.
      // Fit the yellow and red edging to the existing Spbu canopy.
      let gain=1
      if(road.key==='kalimalang'&&d===582&&s<0&&name==='Shell Noer Ali-1 Bekasi'){
        gain=marketGlow(group,road,quality?.climate,d-10.83,x-2,6.78,785146162,'#ffd883')
        if(props){
          const p=road.at(d,x)
          props.set(p.x,p.z,-p.a-Math.PI/2)
          props.box(-2,3.99,10.818,2.86,4.45,.041,'#ece7d6')
          for(let i=0;i<4;i++)props.box(-1.53,5.64-1.015*i,10.85,1.62,.592,.04,'#af2424')
          for(const side of [-1,1]){
            props.box(-8.72,5.84,8.84*side,11.37,.59,.055,'#f7b923')
            props.box(-8.72,5.44,8.84*side,11.37,.19,.055,'#bb231f')
          }
          props.box(-2.95,6.084,0,.088,.141,17.66,'#ffbf15')
          props.set()
        }
      }
      sign(d-10.83,x+2*s,6.78,name,2.7,.93,0,0,gain)
      sign(d,x+2.93*s,5.65,name,9.92,.78,-s*Math.PI/2,0,gain)
   }else kampung(group,road,d,x,kind==='restaurant'?'warung':kind,kind==='police'?'BCP':name)
 }
 if(props)streetScenes(road,key,records,props,streetKit,sign,quality,signs)
 const shops=records.filter(p=>p.name!=='Holland Bakery Pekayon'&&!hotel(p)&&!publicSites.has(p.name)&&!campusSite(p.name)&&labels.includes(p.name)&&!['fuel','junction','restaurant'].includes(p.kind))
 return {
   junctions,bridges,walks,spans,
   clear(d,side,near=0,far=24+(side>0?banks(road,d)?.lane||0:0),reach=0){
     return !reserved.some(([n,s,r,start=0,end=Infinity])=>
       (!s||side===s)&&Math.abs(n-d)<=r+reach&&near<=end&&far>=start)
   },
   shopAt(d,side){
     return shops.find(p=>Math.sign(p.x)===side&&Math.round(p.d/8)*8===d)
   },
   shop(d,x,target,h,height,depth){
     sign(d,x-Math.sign(x)*depth,h,target.name,7.47,height,-Math.sign(x)*Math.PI/2)
   },
   finish(){if(signs.pos.length)group.add(signs.mesh(lettering()))}
 }
}
