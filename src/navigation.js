import {scale} from './routes.js'

// Distance in metres along each course, matched to OpenFreeMap street
// centre lines. © OpenStreetMap contributors, ODbL 1.0 (public/NOTICE.txt).
const sections={
 'japek-express':[[0,'Tol Jakarta–Cikampek'],[2000,'Cikunir'],[3900,'Bekasi Barat'],[5700,'Bekasi Timur']],
 'pondok-gede':[
   [0,'Jl. Ahmad Yani'],[1160,'Jl. Pekayon Raya'],[3236,'Jl. Pulau Ribung'],
   [4324,'Jl. Pulo Sirih Utama'],[5128,'Jl. Taman Aster'],[5580,'Jl. Taman Galaksi Raya'],
   [6240,'Jl. Cikunir Raya'],[7704,'Jl. Suluki Cempaka'],[8076,'Jl. Cempaka Raya'],
   [8720,'Jl. Dr. Ratna'],[12040,'Jl. Raya Jatikramat'],[12944,'Jl. Raya Jatimakmur'],
   [16268,'Jl. Pondok Gede']
 ],
 'jatiwaringin':[[0,'Jl. Jatiwaringin'],[4568,'Jl. Pondok Gede']],
 'bekasi-kota':[[0,'Jl. K.H. Noer Ali'],[1011,'Jl. Ahmad Yani'],[2114,'Jl. Bulevar Ahmad Yani'],[2253,'Flyover Summarecon']],
 'galaxy-park':[[0,'Jl. Boulevard Raya Barat'],[304,'Jl. Pulo Sirih Utama'],[456,'Jl. Pulau Ribung'],[1552,'Jl. Pekayon Raya'],[3616,'Jl. Ahmad Yani']],
 'kalimalang':[[0,'Jl. Raya Kalimalang'],[2772,'Jl. K.H. Noer Ali']],
 '10073,8202-12224,11301':[[0,'Jl. Tol Jakarta–Cikampek'],[1212,'Bekasi Barat'],[2328,'Jl. Ahmad Yani'],[2496,'Jl. Pekayon Raya']],
 '13889,5245-15802,9280':[[0,'Jl. Ahmad Yani'],[1428,'Jl. Mayor Madmuin Hasibuan']],
 'pekayon-circuit':[[0,'Jl. Pekayon Raya'],[1104,'Jl. Pulau Ribung'],[1524,'Jl. Bacang Raya'],[2388,'Jl. Kemandoran'],[3384,'Jl. Pekayon Raya']],
 'cikunir-crossing':[[0,'Jl. K.H. Noer Ali'],[576,'Jl. Chandrabaga'],[1572,'Jl. Sedap Malam'],[2040,'Jl. Pulo Permatasari Raya'],[2364,'Jl. Boulevard Raya Barat'],[2712,'Jl. Pulo Sirih Utama'],[2820,'Jl. Taman Aster'],[3276,'Jl. Taman Galaksi Raya'],[3936,'Jl. Cikunir Raya']]
}

// Custom courses can go through unsigned alleys. Only label nearby map
// features as landmarks, never assert the player is on the street itself.
function landmarks(track,labels){
 const result=[]
 for(let i=0;i<track.raw.length;i+=24){
   const [x,y]=track.raw[i]
   let best=175,name='Bekasi'
   for(const [label,u,v] of labels){
     const distance=Math.hypot(x-u*scale,y-v*scale)
     if(distance<best){best=distance;name='Near '+label}
   }
   if(result.at(-1)?.[1]!==name)result.push([i*4,name])
 }
 return result
}

// Scan the same smoothed heading as the car once per race. Positive
// rotation on the south-positive map is a right turn.
export function directionsFor(track,zones){
 const turns=[]
 for(let d=28;d<track.length-20;d+=4){
   const angle=track.curve(d-32,64)*64
   const side=Math.sign(angle),amount=Math.abs(angle)
   if(amount<.135)continue
   let turn=turns.at(-1)
   if(turn?.side!==side||d-turn.last>32){
     turn={d,side,last:d,amount:0,peak:0}
     turns.push(turn)
   }
   turn.last=d
   turn.peak=Math.max(turn.peak,Math.abs(track.curve(d-12,24)))
   if(amount>turn.amount){turn.amount=amount;turn.d=d}
 }
 // A closure takes priority over gentle bends throughout the taper.
 const cues=turns.filter(turn=>!zones.some(z=>turn.d>z.d-78&&turn.d<z.d+50))
 for(const turn of cues){
   turn.kind=turn.amount>.73?'turn':'bend'
   turn.limit=Math.sqrt(19/turn.peak)
   turn.end=turn.d+8
 }
 for(const z of zones){
   cues.push({kind:'merge',side:-z.side,d:z.items[0].d,end:z.items.at(-1).d+3})
 }
 return cues.sort((a,b)=>a.d-b.d)
}

const arrows={
 turn:'M9 34V16Q9 11 14 11H33M25 3L33 11L25 19',
 bend:'M10 34V27Q10 21 15 16L28 4M16 4H28V16',
 merge:'M7 35V29Q7 24 14 21L23 17Q28 15 28 10V4M20 12L28 4L36 12'
}
export function navigation(game,labels){
 const {track,zones}=game
 const streets=sections[track.key]||landmarks(track,labels)
 const cues=directionsFor(track,zones)
 const host=document.querySelector('#hud .raceTop')
 let root=host.querySelector('.navigation')
 if(!root){
   root=document.createElement('div')
   root.className='navigation'
   root.innerHTML=`<div class="street"><svg viewBox="0 0 20 20" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" d="M10 18Q3 12 3 8A7 7 0 0 1 17 8Q17 12 10 18Z"/><circle cx="10" cy="8" r="2.5" fill="currentColor"/></svg><span></span></div>
     <div class="maneuver" hidden><svg viewBox="0 0 40 40" aria-hidden="true"><path stroke="currentColor" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg><div><b></b><span></span></div></div>`
   host.append(root)
 }
 const street=root.querySelector('.street span'),cue=root.querySelector('.maneuver')
 const arrow=cue.querySelector('path'),instruction=cue.querySelector('b'),range=cue.querySelector('span')
 let streetIndex=0,next=0,shown=null
 street.textContent=streets[0][1]
 cue.hidden=true
 return p=>{
   while(streets[streetIndex+1]?.[0]<=p.d)street.textContent=streets[++streetIndex][1]
   while(cues[next]?.end<p.d)next++
   const event=cues[next]
   if(!event||game.over){cue.hidden=true;return}
   const remaining=event.d-p.d
   if(shown!==event){
     if(remaining>Math.max(100,p.v*3.1)){
       cue.hidden=true
       return
     }
     shown=event
     cue.hidden=false
     cue.dataset.kind=event.kind
     arrow.setAttribute('d',arrows[event.kind])
     arrow.setAttribute('transform',event.side<0?'translate(40 0) scale(-1 1)':'')
     const direction=event.side>0?'right':'left'
     instruction.textContent=event.kind==='merge'?'Keep '+direction:event.kind+' '+direction
   }
   const merge=event.kind==='merge'
   const danger=merge?p.x*event.side< -1.9:p.v>event.limit*1.04
   const urgent=danger&&remaining<Math.max(45,p.v*1.7)
   cue.classList.toggle('urgent',urgent)
   const text=urgent&&!merge?'Brake':remaining>5?Math.ceil(remaining/5)*5+' m':merge?'Roadworks':'Now'
   if(range.textContent!==text)range.textContent=text
 }
}
