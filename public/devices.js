const sizes={phone:['Phone',390,844],ipad:['iPad',820,1180],desktop:['Desktop',1440,900]}
const main=document.querySelector('main'),view=document.querySelector('#view')
const rotate=document.querySelector('#rotate'),note=document.querySelector('#note')
const buttons=[...document.querySelectorAll('[data-device]')]
const params=new URLSearchParams(location.search)
let device=Object.hasOwn(sizes,params.get('device'))?params.get('device'):'all'
let rotated=params.has('landscape')
if([...view.options].some(o=>o.value===params.get('view')))view.value=params.get('view')

function fit(){
 const top=main.getBoundingClientRect().top+window.scrollY
 const maxHeight=Math.max(320,window.innerHeight-top-54)
 for(const figure of main.children){
   const box=figure.querySelector('.wrap'),frame=box.firstElementChild
   const scale=Math.min(1,figure.clientWidth/frame.width,maxHeight/frame.height)
   frame.style.transform='scale('+scale+')'
   box.style.width=frame.width*scale+'px'
   box.style.height=frame.height*scale+'px'
   const caption=figure.querySelector('figcaption')
   caption.style.maxWidth=box.style.width
   caption.style.marginInline='auto'
   caption.lastElementChild.textContent=frame.width+' × '+frame.height+' · '+Math.round(scale*100)+'%'
 }
}
function draw(){
 const all=device==='all',sample=['hud','alert'].includes(view.value)
 // A garage starts a 3D renderer. Keep just one live game in memory.
 if(!sample&&all)device='phone'
 const compare=device==='all'
 buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.device===device)))
 rotate.disabled=device==='desktop'
 rotate.textContent=rotated&&!rotate.disabled?'Portrait ↻':'Rotate ↻'
 main.classList.toggle('compare',compare)
 main.classList.toggle('rotated',rotated)
 note.textContent=sample?'Still HUD with sample race data over cover art. Choose Home & play to start a live race on one screen.':
   'Interactive game at the selected viewport size. Phone and iPad use touch controls. Changing screens reloads the game.'
 const url=new URL(location.href)
 url.search='';url.searchParams.set('device',device);url.searchParams.set('view',view.value)
 if(rotated&&device!=='desktop')url.searchParams.set('landscape','1')
 history.replaceState(null,'',url)
 main.replaceChildren()
 for(const id of compare?Object.keys(sizes):[device]){
   const [name,w,h]=sizes[id],turn=id!=='desktop'&&rotated
   const figure=document.createElement('figure')
   figure.innerHTML='<figcaption>'+name+'<span></span></figcaption><div class="wrap"><iframe></iframe></div>'
   const frame=figure.querySelector('iframe')
   frame.width=turn?h:w;frame.height=turn?w:h
   frame.title=name+' · '+view.selectedOptions[0].textContent
   const search=new URLSearchParams({device:id,v:'5'})
   if(sample){
     search.set('course','cikunir-crossing')
     search.set('car','jingga')
     search.set('sample',view.value)
   }else if(view.value!=='home')search.set(view.value,'1')
   frame.src='/?'+search
   main.append(figure)
 }
 fit()
}
buttons.forEach(b=>b.onclick=()=>{
 device=b.dataset.device
 if(device==='all'&&!['hud','alert'].includes(view.value))view.value='hud'
 draw()
})
view.onchange=draw
rotate.onclick=()=>{rotated=!rotated;draw()}
window.addEventListener('resize',fit)
draw()
