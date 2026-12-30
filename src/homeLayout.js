// Actual route bearings, scaled uniformly to preserve the turn geometry.
// One SVG is cheaper than loading a map or a Three.js scene on the menu.
export function updateHomeLayout(route){
 const trace=document.querySelector('#course-trace')
 const points=route.points
 let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity
 for(const [x,y] of points){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)}
 const scale=Math.min(68/Math.max(1,r-l),34/Math.max(1,b-t))
 const line=points.map(([x,y])=>[40+(x-(l+r)/2)*scale,23+(y-(t+b)/2)*scale].map(n=>n.toFixed(1)))
 trace.firstElementChild.setAttribute('points',line.join(' '))
 trace.querySelectorAll('circle').forEach((dot,i)=>{
   const [x,y]=line.at(-i)
   dot.setAttribute('cx',x);dot.setAttribute('cy',y)
 })
}

export function initHomeLayout(){
 const toggle=document.querySelector('#home-more')
 const panel=document.querySelector('#home-tools')
 // In portrait the install actions live alongside the rest of the tools.
 const install=document.querySelector('#install-offer'),dock=install.parentElement
 const portrait=matchMedia('(orientation: portrait)')
 const moveInstall=()=>{(portrait.matches?panel:dock).append(install)}
 moveInstall()
 portrait.addEventListener('change',moveInstall)
 const open=()=>toggle.getAttribute('aria-expanded')==='true'
 function close(restore=false){
   if(!open())return
   toggle.setAttribute('aria-expanded','false')
   if(restore)toggle.focus()
 }
 toggle.addEventListener('click',()=>toggle.setAttribute('aria-expanded',String(!open())))
 // Hand focus back before a dialog opens so its close action can restore it.
 panel.addEventListener('click',e=>{if(e.target.closest('button'))close(true)},true)
 function outside(e){
   if(open()&&!toggle.contains(e.target)&&!panel.contains(e.target))close()
 }
 document.addEventListener('pointerdown',outside)
 document.addEventListener('focusin',outside)
 toggle.parentElement.addEventListener('keydown',e=>{
   // Keep Space and arrows local instead of triggering the race shortcuts.
   if(e.code==='Space')e.stopPropagation()
   if(!open())return
   if(e.code==='Escape'){
     e.stopPropagation()
     close(true)
   }else if(e.code==='ArrowUp'||e.code==='ArrowDown'){
     e.stopPropagation()
     e.preventDefault()
     const options=[...panel.querySelectorAll('button:not([hidden])')]
     const i=options.indexOf(document.activeElement),step=e.code==='ArrowDown'?1:-1
     options[i<0?(step>0?0:options.length-1):(i+step+options.length)%options.length].focus()
   }
 })
}
