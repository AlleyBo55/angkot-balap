import survey from './roadSurvey.json' with {type:'json'}
import {rush,rampStart,tollEnd as rampEnd} from './pekayon.js'

// Shared by the road mesh and the tyre contact effects.
const toll=survey.routes[rush].roads

// Interpretations of the KartaView stops recorded in June 2020.
// A shoulder pair gives the approximate asphalt limits in metres left and
// right of the course centre. Zero denotes a raised edge. Earth and shop
// aprons remain traversable up to the same physical limit as before.
const worn={lines:0,left:0,right:0,age:.88,gain:1.11}
const pekayon={...worn,shoulder:[4.28,4.58],warm:true}
const shopRow={...worn,shoulder:[5.32,5.62],warm:true}
const market={...worn,shoulder:[5.93,6.21],warm:true}
const local={...worn,age:.94,gain:1.24,shoulder:[4.82,5.03]}
const galaxy={...worn,age:.61,gain:.89,shoulder:[5.43,0]}
const palm={...worn,age:.73,gain:.98,shoulder:[5.2,0]}
const frontage={...worn,shoulder:[5.06,0],plain:true}
const shaded={...worn,gain:1.06,plain:true}
const boulevard={lines:.72,left:.22,right:.28,age:.41,gain:.96}
const avenue={lines:.56,left:.12,right:.26,age:.56,gain:1.05}
const canal={...worn,right:.9,age:.56,gain:.88,plain:true,shoulder:[5.47,0]}
const underpass={...worn,age:.68,gain:1.54,slab:true,plain:true,shoulder:[5.94,0]}
const lagoon={lines:.83,left:.87,right:0,age:.36,gain:1.96,slab:true,green:true}
const deck={lines:.89,left:.95,right:1,age:.27,gain:.87,yellow:true}
const express={...avenue,lines:1,left:1,right:1,age:.16,gain:.88}
const motorway={...deck,age:.22,toll:true,lanes:toll[0].lanes}
// The real slip roads include short toll-plaza fans and a single-lane exit.
// Hold two traffic lanes through the ramp to keep the race grid legible.
const ramp={...deck,age:.37,toll:true,lanes:2}
export function surfaceAt(key,d){
 switch(key){
   case 'japek-express':return express
   case 'kalimalang':
     // The west has a single white edge line near the Shell forecourt.
     // The kerb returns under the trees near 2.75 km and at the east end.
     if(d<148)return avenue
     if(d<912)return canal
     if(d<2552)return frontage
     if(d<3104)return shaded
     if(d<4272)return underpass
     return d<4640?shaded:frontage
   case rush:
     if(d<rampStart)return motorway
     if(d<rampEnd)return ramp
     // 951756558: wide arrival. 951757190: parking reaches the asphalt.
     // 951757346 is the same road as the start of Pekayon Circuit.
     if(d<2484)return avenue
     if(d<3040)return market
     return d>=3420&&d<3744?pekayon:shopRow
   case '13889,5245-15802,9280': // Hasibuan Run
     return d<1428?boulevard:avenue
   case 'pekayon-circuit':
     if(d<532||d>=3496)return pekayon
     return d<1524?shopRow:local
   case 'cikunir-crossing':
     if(d<584)return frontage
     if(d<1460)return lagoon
     if(d>=3260&&d<3960)return palm
     if(d>=2024&&d<2384||d>=4160&&d<4800)return galaxy
     return d<4056?local:shopRow
   case 'bekasi-kota':
     if(d<1076)return avenue
     return d<2192?boulevard:deck
   case 'pondok-gede':
     if(d<752)return boulevard
     if(d<928)return deck
     if(d<1160)return avenue
     if(d<3236)return d>=2100&&d<2480?pekayon:shopRow
     if(d<4324)return local
     if(d<6232)return d<5128?galaxy:palm
     if(d<7712)return avenue
     if(d<8720)return local
     return d<15720?shopRow:market
   case 'jatiwaringin':
     if(d<330)return avenue
     if(d<1356)return boulevard
     if(d<1520)return deck
     if(d<4340)return shopRow
     return d<4656?avenue:market
   case 'galaxy-park':
     if(d<444)return galaxy
     if(d<832)return local
     return d>=2164&&d<3480?shopRow:avenue
   default:return avenue
 }
}
