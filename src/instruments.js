import {scale} from './routes.js'
import {clamp,mix} from './sim.js'
import labels from './streets.json'
import {navigation} from './navigation.js'
import './navigation.css'
const rim=Math.PI*2
// Index by the centre of the 820 m chart. Expand the street's bounds by
// the chart radius so each refresh needs one lookup per layer and retains
// the original stroke order, including streets crossing a cell boundary.
const streetIndex=new WeakMap()
const cell=x=>Math.floor(x/820)
const cellKey=(x,y)=>x*1024+y
function streetsFor(net){
 if(streetIndex.has(net))return streetIndex.get(net)
 const layers=net.layers.map(lines=>{
   const cells=new Map()
   for(const line of lines){
     let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity
     for(const point of line){
       minX=Math.min(minX,point[0]);minY=Math.min(minY,point[1])
       maxX=Math.max(maxX,point[0]);maxY=Math.max(maxY,point[1])
     }
     const right=cell(maxX*scale+412),bottom=cell(maxY*scale+412)
     for(let x=cell(minX*scale-412);x<=right;x++)for(let y=cell(minY*scale-412);y<=bottom;y++){
       const key=cellKey(x,y)
       let group=cells.get(key)
       if(!group)cells.set(key,group=[])
       group.push(line)
     }
   }
   return cells
 })
 streetIndex.set(net,layers)
 return layers
}
function arc(g,r,s,e,color,width){
 g.beginPath();g.arc(0,0,r,s,e);g.strokeStyle=color;g.lineWidth=width;g.stroke()
}
function circle(g,x,y,r,color){
 g.beginPath();g.arc(x,y,r,0,rim);g.fillStyle=color;g.fill()
}
function ticks(g,start,end,count,r,red){
 for(let j=0;j<=count;j++){
   const a=mix(start,end,j/count)
   g.save();g.rotate(a)
   g.fillStyle=j>=red?'#ff644b':j%5?'#ffffff8e':'#fff'
   g.fillRect(r,j%5?-1:-2,j%5?-7:-15,j%5?2:4)
   g.restore()
 }
}
// The ticks and numbers sit above the moving arc and below the
// needle. Keep a native-size transparent overlay only when the dial is shown.
function dialFace(start,end){
 const face=document.createElement('canvas')
 face.width=face.height=360
 const g=face.getContext('2d')
 g.translate(180,180)
 ticks(g,start,end,40,153,34)
 g.fillStyle='#fff';g.font='bold 18px Barlow';g.textAlign='center'
 for(let i=0;i<=8;i++){
   const a=mix(start,end,i/8)
   g.fillText(i,121*Math.cos(a),121*Math.sin(a)+7)
 }
 return face
}
export function instruments(net,game,quality={}){
 const interval=quality.tier==='low'?1/18:quality.tier==='balanced'?1/24:.033
 const guide=navigation(game,labels)
 const small=document.querySelector('#minimap').getContext('2d')
 const hud=document.querySelector('#hud')
 const dial=document.querySelector('#dial').getContext('2d')
 const gear=document.querySelector('#gear'),damage=document.querySelector('#damage')
 const base=document.createElement('canvas')
 base.width=base.height=820
 const map=base.getContext('2d')
 const trace=game.track.raw
 const streets=streetsFor(net)
 const route=new Path2D()
 for(const point of trace)route.lineTo(point[0],point[1])
 let mx=Infinity,my=Infinity,last=-10
 function chart(x,y){
   mx=x;my=y
   map.setTransform(1,0,0,1,410-x,410-y)
   map.clearRect(x-410,y-410,820,820)
   map.lineJoin='round';map.lineCap='round'
   const left=x-412,right=x+412,top=y-412,bottom=y+412
   const key=cellKey(cell(x),cell(y))
   streets.forEach((layer,i)=>{
     const lines=layer.get(key)
     if(!lines)return
     map.beginPath()
     for(const line of lines){
       let cx=line[0][0]*scale,cy=line[0][1]*scale
       for(let j=1;j<line.length;j++){
         const a=line[j][0]*scale,b=line[j][1]*scale
         if(!(Math.min(a,cx)>right||Math.max(a,cx)<left||Math.min(b,cy)>bottom||Math.max(b,cy)<top)){
           map.moveTo(cx,cy);map.lineTo(a,b)
         }
         cx=a;cy=b
       }
     }
     map.strokeStyle=['#327689','#586574','#8791a1','#adb7ba'][i];map.lineWidth=[20,2,4,6][i];map.stroke()
   })
   map.strokeStyle='#14222e';map.lineWidth=17;map.stroke(route)
   map.strokeStyle='#ffc940';map.lineWidth=10;map.stroke(route)
 }
 function point(d,out){
   const i=clamp(Math.floor(d/4),0,trace.length-2),f=clamp(d/4-i,0,1)
   out.x=mix(trace[i][0],trace[i+1][0],f)
   out.y=mix(trace[i][1],trace[i+1][1],f)
   return out
 }
 const centre={},ahead={},behind={},pin={}
 function drawMap(p){
   const {x,y}=point(p.d,centre)
   point(p.d+23,ahead);point(p.d-9,behind)
   const a=Math.atan2(ahead.y-behind.y,ahead.x-behind.x),sin=Math.sin(a),cos=Math.cos(a)
   if(Math.abs(x-mx)>150||Math.abs(y-my)>150)chart(x,y)
   const g=small
   g.clearRect(0,0,360,360);g.save();g.translate(180,180)
   circle(g,0,0,162,'#09151dd4');g.save();g.clip()
   g.translate(0,28);g.rotate(-a-Math.PI/2);g.scale(.79,.79)
   g.drawImage(base,mx-x-410,my-y-410)
   for(const zone of game.zones){
     if(zone.d-p.d>248||zone.d-p.d< -43)continue
     point(zone.d,pin)
     g.save();g.translate(pin.x-x,pin.y-y);g.rotate(a+Math.PI/2)
     g.translate(zone.side*14,0)
     g.beginPath();g.moveTo(0,-15);g.lineTo(14,11);g.lineTo(-14,11);g.closePath()
     g.strokeStyle='#182133';g.lineWidth=4;g.stroke();g.fillStyle='#ffb640';g.fill()
     g.fillStyle='#182133';g.fillRect(-2,-6,4,9);g.fillRect(-2,5,4,4)
     g.restore()
   }
   for(let i=1;i<game.racers.length;i++){
     const q=game.racers[i]
     if(Math.abs(q.d-p.d)>245)continue
     point(q.d,pin)
     const u=pin.x-x-q.x*sin,v=pin.y-y+q.x*cos
     const friend=q.seat!==undefined&&!q.autoDriven
     circle(g,u,v,friend?13:9,'#15132c')
     circle(g,u,v,friend?10:6,friend?'#54f4ff':'#fc4e74')
   }
   const end=trace.at(-1)
   if(game.track.length-p.d<243){circle(g,end[0]-x,end[1]-y,13,'white');circle(g,end[0]-x,end[1]-y,8,'#fb3560')}
   g.restore();arc(g,162,0,rim,'#f9faff91',2)
   const nx=-cos*162,ny=sin*162
   circle(g,nx,ny,17,'#0b1723');g.fillStyle='white';g.font='bold 23px Barlow';g.textAlign='center';g.fillText('N',nx,ny+8)
   g.beginPath();g.moveTo(0,5);g.lineTo(16,47);g.lineTo(0,39);g.lineTo(-16,47);g.closePath()
   g.strokeStyle='#142333';g.lineWidth=6;g.stroke();g.fill();g.restore()
 }
 let previousSpeed=-1,previousDamage=-1,face
 return function draw(){
   if(game.t-last<interval&&!game.over)return
   last=game.t
   const p=game.racers[0],g=dial
   guide(p)
   drawMap(p)
   if(previousDamage!==p.damage){
     previousDamage=p.damage
     const hide=p.damage<.005,text=Math.round(p.damage*100)+'% DAMAGE'
     if(damage.hidden!==hide)damage.hidden=hide
     if(damage.textContent!==text)damage.textContent=text
     damage.classList.toggle('heavy',p.damage>.6)
   }
   if(previousSpeed===p.v||hud.classList.contains('mobile-controls'))return
   previousSpeed=p.v
   g.clearRect(0,0,360,360);g.save();g.translate(180,180)
   const start=2.55,end=rim+.59
   const n=p.gear||Math.min(5,1+Math.floor(p.v/10.5))
   const label=p.v<.4?'N':String(n)
   if(gear.textContent!==label)gear.textContent=label
   const rpm=clamp(.12+p.v*.052-(n-1)*.432,0,1)
   const angle=mix(start,end,rpm)
   arc(g,159,start,end,'#f5f8ff88',4)
   arc(g,159,start,angle,'#fff',6);arc(g,159,mix(start,end,.84),end,'#ff614d',6)
   if(!face){
     face=dialFace(start,end)
     if(document.fonts?.status==='loading')document.fonts.ready.then(()=>{face=null;previousSpeed=-1})
   }
   g.drawImage(face,-180,-180)
   g.rotate(angle);g.fillStyle='#ffd13a';g.fillRect(131,-4,38,8);g.restore()
 }
}
