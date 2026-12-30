import {onToll} from "./japek.js"
import {model} from './models.js'
import characters from './people-meshes.json'

// Eight-metre storefront bays. Keep the curb, poles, adjacent traffic and
// cross streets clear, including space taken by the tea stall's parasol.
const crossings=[200,1032,1428,2144,2616,3776,4560]
const bridgeFeet=[3892,4208,5112]
function freeBay(d,road,canal){
 if(road.key==='bekasi-kota'&&(d>=2240||d<928))return false
 if(d<0||d>road.length-12||Math.abs(road.curve(d-5,10))>.013)return false
 if(d%24===0||d%40===16||d%64===8||d%104===24||d%312===104)return false
 if(!canal)return true
 if(crossings.some(v=>Math.abs(d-v)<15)||bridgeFeet.some(v=>Math.abs(d-v)<6))return false
 return !(d>270&&d<680||d>2450&&d<3020||d>4860&&d<5050)
}

export function populate(group,road,key,canal,local){
 const placements={}
 let lastTea=-1000,lastBike=-1000
 let seed=(key+1)*1480261
 const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
 function add(name,d,x,turn=0,height=1,tint='#ffffff'){
   const instance={...road.at(d,x),turn,y:road.key==='kalimalang'&&d<148||road.key==='cikunir-crossing'&&d<540||road.key==='bekasi-kota'&&d>2160?-.031:.104,scale:[1,height,1],tint}
   ;(placements[name]??=[]).push(instance)
 }
 function pedestrian(name,d,x,turn){
   const tint=['#ffe4d6','#dacbca','#f2e4bf','#e1edff','#fffaf1'][Math.floor(rand()*5)]
   add(name,d,x,turn,.94+rand()*.13,tint)
 }
 for(let d=key*120;d<(key+1)*120;d+=8){
   if(onToll(road,d)||!local.clear(d,-1)||local.entry(d,-1,2)||local.junctions.some(n=>Math.abs(n-d)<11)||!freeBay(d,road,canal))continue
   const choice=rand()
   if((choice<.13&&d-lastTea>=56)||d===32){
     lastTea=d
     add('EsTeh',d+.27,-9.42)
     const canopy=['#ffe8b1','#ffffff','#b5d8ff','#f9d6eb'][Math.floor(rand()*4)]
     add('Payung',d+1,-8.99,rand(),1,canopy)
     if(rand()<.67)pedestrian('Penjemput',d-.92,-8.47,1.91)
   }else if(choice<.32&&d-lastBike>=24){
     lastBike=d
     const angle=rand()>.5?3.46:-.29
     add('Ojek',d+.51,-8.92,angle)
     add('Scooter',d+.51,-8.92,angle,1,rand()<.45?'#ddfaff':'#9ea5b0')
   }else if(choice<.86){
     const phone=rand()>.49
     pedestrian(phone?'Penumpang':'Penjemput',d+.04,-8.46,-.12-rand()*.81)
     if(rand()<.66)pedestrian(phone?'Penjemput':'Penumpang',d+1.01,-8.63,.28-rand()*1.55)
   }
 }
 if(!Object.keys(placements).length)return
 for(const [name,items] of Object.entries(placements)){
   const mesh=model(name,items,name==='Scooter'?undefined:characters)
   if(name!=='Scooter')mesh.material.specular.setHex(0x161616)
   group.add(mesh)
 }
}
