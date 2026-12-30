// Owners are identified by grid seat, even when several vans look alike.
// Only project rivals in the active camera. Stack nearby labels vertically
// and keep the tip attached to its van as the cars pass each other.
export function driverTags(layer,game,names){
 layer.replaceChildren()
 if(!names)return
 const tags=[]
 for(const q of game.racers.slice(1,game.humanCount)){
   const label=document.createElement('span')
   label.className='driver-tag'
   label.textContent=names[q.seat]
   layer.append(label)
   tags.push({q,label,index:tags.length+1,width:0})
 }
 let viewport
 return (scene,locked)=>{
   const width=innerWidth,height=innerHeight
   if(viewport!==width){
     viewport=width
     for(const tag of tags)tag.width=tag.label.offsetWidth||110
   }
   const shown=[]
   for(const tag of tags){
     const {q,label}=tag
     const point=scene.racerVisible(tag.index)&&!q.autoDriven&&Math.abs(q.d-game.racers[0].d)<125&&scene.project(q.d,q.x,2.48+q.lift)
     label.hidden=!point
     if(!point)continue
     tag.x=Math.max(tag.width/2+4,Math.min(width-tag.width/2-4,point[0]*width/100))
     tag.base=point[1]*height/100
     tag.y=tag.base-(q===locked?38:7)
     shown.push(tag)
   }
   shown.sort((a,b)=>b.y-a.y)
   for(let i=0;i<shown.length;i++){
     const tag=shown[i]
     for(let j=0;j<i;j++){
       const other=shown[j]
       if(Math.abs(tag.x-other.x)<(tag.width+other.width)/2+4)tag.y=Math.min(tag.y,other.y-24)
     }
     tag.y=Math.max(23,tag.y)
     tag.label.style.transform='translate('+tag.x+'px,'+tag.y+'px) translate(-50%,-100%)'
     tag.label.style.setProperty('--stem',Math.max(4,tag.base-tag.y)+'px')
   }
 }
}
