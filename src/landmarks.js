import {model} from './models.js'
import {texture} from './graphics.js'
import collection from './landmarks.json'

let posters
export function ads(){
 if(!posters)posters=texture(1024,1024,g=>{
   for(const [i,[a,b,headline,sub,price]] of [
     ['#b22722','#59120c','KOPI','KALIMALANG','24 JAM'],
     ['#174a98','#09a8b4','PULSA','PAKET HEMAT','50 GB'],
     ['#445128','#142b1b','SOTO','AYAM KAMPUNG','15 RIBU'],
     ['#9d2923','#390d21','GANTI','OLI & BAN','BUKA']
   ].entries()){
     const x=i%2*512,y=Math.floor(i/2)*512
     g.save();g.translate(x,y)
     const gradient=g.createLinearGradient(0,0,270,512)
     gradient.addColorStop(0,a);gradient.addColorStop(1,b)
     g.fillStyle=gradient;g.fillRect(0,0,512,512)
     g.fillStyle='#f9ce71';g.fillRect(26,42,460,5)
     g.textAlign='center';g.font='bold 20px Arial'
     g.fillText('★    B E K A S I    ★',256,32)
     g.fillStyle='#fff3d7';g.font='italic 900 129px Arial'
     g.fillText(headline,256,180,455)
     g.font='bold 50px Arial';g.fillText(sub,256,241,454)
     g.beginPath();g.ellipse(256,357,192,79,-.14,0,Math.PI*2)
     g.fillStyle='#ffcc57';g.fill()
     g.fillStyle=b;g.font='italic 900 82px Arial';g.fillText(price,256,382,334)
     g.fillStyle='#f7f6ea';g.fillRect(0,471,512,42)
     g.fillStyle=b;g.font='bold 24px Arial';g.fillText('JL. RAYA KALIMALANG',256,501)
     g.restore()
   }
 })
 return posters
}
// Approximate offsets in metres sampled from mapped Becakayu carriageways.
// Smooth transitions leave space for the widened racing surface and piers.
const piers=[[0,12,59],[270,18,60],[730,18,53],[980,11.3,50],[1200,11.5,59],[1428,18,58],[1660,11,39],[1900,11,41],[2150,11,37],[2586,11,39],[2817,11,37],[3049,11,28],[3280,10.9,27],[3975,11.5,27],[4669,11,27],[5150,10.9,28],[5280,14,31]]
export function deckOffset(d,i){
 let k=1
 while(k<piers.length-1&&piers[k][0]<d)k++
 const a=piers[k-1],b=piers[k],t=Math.max(0,Math.min(1,(d-a[0])/(b[0]-a[0])))
 const offset=a[i]+(b[i]-a[i])*t
 return i===2?Math.max(offset,deckOffset(d,1)+17.13):offset
}
export function landmarks(group,road){
 const list=new Map()
 function add(name,d,x,turn=0,scale){
    if(!list.has(name))list.set(name,[])
    list.get(name).push({...road.at(d,x),turn,scale,y:0})
 }
 function finish(){
   for(const [name,items] of list)group.add(model(name,items,collection))
 }
 return {add,finish}
}
