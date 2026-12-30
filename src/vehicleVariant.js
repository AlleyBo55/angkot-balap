import {vehicleHash} from './paintProfile.js'
import {cars} from './sim.js'

// Everything that distinguishes one vehicle from the next of its type is
// drawn from a hash of its slot. The simulation never reads these values, so
// a replay or another player's screen can show the same race in any colour.
const solid=['#e9ebea','#d7d9d6','#22262b','#5b6168','#7d1f24','#1f3350','#b4a68d','#475d53']
const fleet={
 box:['#ffc316','#f1ac15','#e6e7e3','#1d4f8f','#b3251f','#2f6d4a'],
 van:['#e9ebea','#e9ebea','#b9bdc0','#33383e','#d8cfb8'],
 wagon:['#475d53','#b4a68d','#6d1d22','#20344f','#25292d','#8d9296','#6c5a45'],
 pickup:['#434641','#e4e4de','#23303f','#7c2622','#9b9d9a','#2f3437']
}
// Linear multiplier on the silver factory swatch, so white can exceed one.
const metallic=[
 [1,1,1],[1.62,1.61,1.56],[.075,.08,.09],[.33,.35,.38],[.43,.055,.06],
 [.10,.17,.34],[1.19,1.0,.73],[.21,.29,.24],[.55,.58,.62]
]
const kinds=['box','van','wagon','mpv','box','mpv','wagon','pickup','mpv']
const stock=['#ffc316','#e9ebea','#475d53',null,'#f1ac15',null,'#b4a68d','#434641',null]
const stockMetal={3:[1,1,1],5:[.216,.254,.305],8:[.956,.783,.565]}

// Outing zero is the catalogue vehicle shown in the garage.
export function trafficVariant(slot,outing=0){
 const kind=kinds[slot%kinds.length],h=vehicleHash(slot*7919+outing*104729+13)
 if(!outing)return {kind,paint:stock[slot]??'#ffffff',metal:stockMetal[slot]??[1,1,1],flake:kind==='mpv'?1:.35}
 if(kind==='mpv'){
   const metal=metallic[h%metallic.length]
   return {kind,paint:'#ffffff',metal,flake:metal[0]>1.5?.12:1}
 }
 const list=fleet[kind]
 return {kind,paint:list[(h>>>4)%list.length]??solid[h%solid.length],metal:[1,1,1],flake:(h>>>9)%3?.5:.1}
}
// Flying body panels match the paint they were torn from.
export function debrisPaint(slot,outing=0){
 const {kind,paint,metal}=trafficVariant(slot,outing)
 if(kind!=='mpv')return paint
 const srgb=c=>Math.round(255*Math.min(1,c*.53)**(1/2.2)).toString(16).padStart(2,'0')
 return '#'+metal.map(srgb).join('')
}

const letters='ABCDEFGHJKLMNPRSTUVWXYZ'
// Bekasi and Jakarta share the B prefix. Public transport carries a yellow
// plate. Private cars mix the older black issue with the current white one.
export function registration(index,outing=0){
 const angkot=index<cars.length
 let h=vehicleHash(index*2654435+outing*40503+77)
 const take=n=>{const v=h%n;h=vehicleHash(h+n);return v}
 const number=angkot?7000+take(990):1000+take(8900)
 const suffix=(angkot?'KTFU':'KFS')[take(angkot?4:3)]+letters[take(letters.length)]+
   (angkot||index%3===0?'':letters[take(letters.length)])
 const month=1+take(12),year=27+take(4)
 const slot=index-cars.length,cargo=slot===0||slot===4||slot===7
 return {text:'B '+number+' '+suffix,date:String(month).padStart(2,'0')+'·'+year,
   style:angkot||cargo?'public':take(5)<3?'white':'black'}
}
