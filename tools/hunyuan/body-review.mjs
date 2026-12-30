// A local two-up proof. Keep plate numbers, wear seeds, camera framing and
// pixel scale fixed across the snapshots. These are unmodified game frames.
import {copyFile,readFile,mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {cars} from '../../src/sim.js'
import bodies from '../../src/bodies.json' with {type:'json'}
const [oldDir='.tools/hy3d/line-before/input',newDir='.tools/hy3d/input',dest='play/Bodywork']=process.argv.slice(2)
const views={'0-color':'Left','1-color':'Right','2-color':'Front','3-color':'Rear','input':'Studio'}
const fleet=Object.fromEntries(cars.map(({id,name})=>[id,id+' · '+name]))
const titles=Object.fromEntries(cars.map(({id,body})=>[id,bodies[body][0]]))
Object.assign(titles,{avanza:'Passenger MPV','gran-max':'Delivery van',canter:'Box truck',pickup:'Produce delivery',wagon:'Passenger wagon'})
const traffic={avanza:'Toyota Avanza','gran-max':'Gran Max van',canter:'Fuso Canter',pickup:'Market pickup',wagon:'Roof wagon'}
const files=join(dest,'views')
await mkdir(files,{recursive:true})
for(const id of Object.keys({...fleet,...traffic})){
 const [a,b]=await Promise.all([oldDir,newDir].map(dir=>readFile(join(dir,id,'camera.json'),'utf8').then(JSON.parse)))
 if(a.id!==b.id||a.ppm!==b.ppm||a.angle!==b.angle||a.body!==b.body)throw Error('Inconsistent cameras for '+id)
 for(const view of Object.keys(views)){
   for(const [i,folder] of [oldDir,newDir].entries()){
     await copyFile(join(folder,id,view+'.png'),join(files,id+'-'+view+'-'+i+'.png'))
   }
 }
}
await copyFile('public/art/logo.svg',join(files,'logo.svg'))
for(const [file,font] of [['barlow','700-normal'],['barlow-condensed','800-italic']]){
 const dir='node_modules/@fontsource/'+file
 await copyFile(dir+'/files/'+file+'-latin-'+font+'.woff2',join(files,file+'.woff2'))
 await copyFile(dir+'/LICENSE',join(files,file+'.txt'))
}
const choices=list=>Object.entries(list).map(([id,name])=>`<option value="${id}">${name}</option>`).join('')
await writeFile(join(dest,'index.html'),`<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Fleet comparison · Angkot Balap</title>
<style>
@font-face{font-family:Body;src:url(views/barlow.woff2)}
@font-face{font-family:Display;src:url(views/barlow-condensed.woff2)}
*{box-sizing:border-box}
body{margin:0;background:#091117;color:#f3f7f6;font:16px Body,sans-serif;color-scheme:dark}
main{max-width:1700px;margin:auto;padding:clamp(14px,3.7vw,54px)}
header,nav,footer,.pages{display:flex;align-items:center;justify-content:space-between;gap:9px}
header{border-bottom:1px solid #35434c;padding-bottom:14px}
header img{height:53px;max-width:38vw}
header span,figcaption,output,footer span{letter-spacing:.14em;text-transform:uppercase;font-size:12px}
header span{color:#a2b7be}
h1{font:clamp(36px,5.5vw,78px)/1 Display,sans-serif;text-transform:uppercase;margin:.4em 0}
nav{flex-wrap:wrap;margin:0 0 16px}
button,select{font:inherit;padding:0 14px;color:inherit;border:1px solid #3a4953;border-radius:5px;background:#141f28;min-width:44px;height:46px;cursor:pointer;touch-action:manipulation}
button:hover,select:hover{background:#30404c}
button:focus-visible,select:focus-visible{outline:3px solid #8dd8ff}
button[aria-pressed=true]{color:#10171b;background:#f9c247;border-color:#f9c247}
.pages select{min-width:0;font-size:17px}
.angles{display:flex;gap:4px}
.panels{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
figure{margin:0;aspect-ratio:1.54;position:relative;overflow:hidden;border-radius:5px;background:radial-gradient(ellipse at center,#697887 0,#42515d 55%,#26323c 100%)}
figure img{display:block;height:83%;width:96%;position:absolute;left:2%;bottom:6%;object-fit:contain;transition:transform .17s ease-out}
figcaption{position:absolute;top:12px;left:12px;background:#101921e6;color:white;padding:6px 10px;border-radius:3px}
figure+figure figcaption{background:#f9c247;color:#101921}
footer{margin-top:16px}
footer span{color:#a2b7be}
output{font-variant-numeric:tabular-nums}
@media(max-width:840px){
 .panels{grid-template-columns:1fr}
 figure{aspect-ratio:auto;height:clamp(180px,31svh,52vw)}
 .pages,.angles{width:100%;gap:4px}
 .pages select{flex:1;padding:0 5px}
 .angles button{flex:1;padding:0 4px}
 header img{height:35px}
 h1{font-size:clamp(20px,6.8vw,42px)}
 figcaption{padding:3px 6px;top:6px;left:6px;font-size:10px}
 footer span{display:none}
}
@media(min-width:640px) and (max-height:520px){
 main{padding:6px 10px}
 header,h1{display:none}
 nav,footer{margin:0}
 nav{margin-bottom:6px;gap:4px}
 .pages,.angles{width:auto;gap:4px}
 .pages select{max-width:28vw;font-size:15px}
 button,select{padding:0 6px;height:44px;font-size:14px}
 .panels{grid-template-columns:1fr 1fr;gap:5px}
 figure{height:calc(100svh - 112px);aspect-ratio:auto}
 figcaption{padding:3px 7px;top:6px;left:6px;font-size:10px}
 footer{margin-top:4px}
}
@media(prefers-reduced-motion:reduce){figure img{transition:none}}
</style>
<main>
<header><img alt="Angkot Balap" src="views/logo.svg"><span>Fleet comparison</span></header>
<h1></h1>
<nav>
<div class="pages">
<button id="prev" aria-label="Previous vehicle">←</button>
<select aria-label="Vehicle"><optgroup label="Angkot">${choices(fleet)}</optgroup><optgroup label="Traffic">${choices(traffic)}</optgroup></select>
<button id="next" aria-label="Next vehicle">→</button>
</div>
<div class="angles">${Object.entries(views).map(([key,label])=>'<button data-view="'+key+'">'+label+'</button>').join('')}</div>
</nav>
<section class="panels">
<figure><img alt="Before corrections"><figcaption>Before</figcaption></figure>
<figure><img alt="Corrected vehicle"><figcaption>After</figcaption></figure>
</section>
<footer><output></output><span></span><button id="zoom">Zoom in</button></footer>
</main>
<script>
const pick=document.querySelector('select'),buttons=document.querySelectorAll('[data-view]'),images=document.querySelectorAll('figure img')
const zoom=document.querySelector('#zoom')
const titles=${JSON.stringify(titles)}
let view='0-color',close=false
function show(){
 const id=pick.value
 for(const b of buttons)b.setAttribute('aria-pressed',b.dataset.view===view)
 document.querySelector('h1').textContent=titles[id]
 document.querySelector('output').textContent=String(pick.selectedIndex+1).padStart(2,'0')+' / '+pick.options.length
 document.querySelector('footer span').textContent=view==='input'?'Studio lighting':'Unlit paint · 192 pixels per metre'
 images.forEach((img,i)=>img.src='views/'+id+'-'+view+'-'+i+'.png')
 setZoom(false)
}
function step(by){pick.selectedIndex=(pick.selectedIndex+by+pick.options.length)%pick.options.length;show()}
function setZoom(on,x=.5,y=.5){
 close=on
 for(const el of images){
   el.style.transformOrigin=(100*x)+'% '+(100*y)+'%'
   el.style.transform=on?'scale(2.1)':''
   el.style.cursor=on?'zoom-out':'zoom-in'
 }
 zoom.textContent=on?'Zoom out':'Zoom in'
}
zoom.onclick=()=>setZoom(!close,view==='0-color'?.21:view==='1-color'?.79:.5,.52)
for(const img of images)img.onclick=e=>{
 const rect=img.getBoundingClientRect()
 setZoom(!close,(e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height)
}
document.querySelector('#prev').onclick=()=>step(-1)
document.querySelector('#next').onclick=()=>step(1)
pick.onchange=show
for(const b of buttons)b.onclick=()=>{view=b.dataset.view;show()}
pick.value='JAK06'
show()
</script>
</html>`)
console.log('Wrote',join(dest,'index.html'))
