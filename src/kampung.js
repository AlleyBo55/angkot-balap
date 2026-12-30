import * as T from 'three'
import {model} from './models.js'
import {Batch,texture} from './graphics.js'
import kit from './kampung-meshes.json'

const sheets=new Map()
const meshName={jpo:'Jpo',police:'PosPolisi',warung:'TendaLele',footpath:'Titian'}
const fallback={jpo:'KALIMALANG',police:'BEKASI KOTA',warung:'LAMONGAN'}

// Hand-painted Lamongan stall imagery. Keep the lettering on cloth separate
// from the geometry so a particular vendor or neighbourhood can be named.
function illustrations(g){
 const ink='#182430'
 const oval=(x,y,rx,ry,col,angle=0)=>{
   g.beginPath();g.ellipse(x,y,rx,ry,angle,0,Math.PI*2)
   g.fillStyle=col;g.fill();g.lineWidth=2;g.strokeStyle=ink;g.stroke()
 }
 function curve(a,b,c,d,color,w){
   g.beginPath();g.moveTo(...a);g.bezierCurveTo(...b,...c,...d)
   g.strokeStyle=color;g.lineWidth=w;g.stroke()
 }
 g.lineCap='round'
 // A rooster with arched tail feathers and a vermilion comb.
 for(const x of [93,117]){
   curve([x,219],[x-1,239],[x+4,241],[x+7,247],ink,4)
   curve([x-8,247],[x+3,244],[x+12,245],[x+17,248],ink,3)
 }
 for(let i=0;i<4;i++){
   curve([107,198],[73,117+i*7],[21,138+i*11],[28+i*4,195+i*9],ink,10)
   curve([107,198],[73,117+i*7],[21,138+i*11],[28+i*4,195+i*9],i%2?'#19786b':'#199caf',5)
 }
 oval(107,196,44,31,'#e67821',-.22)
 oval(136,172,18,34,'#fdba29',.28)
 oval(97,198,29,16,'#236955',.25)
 for(let i=0;i<3;i++)oval(132+i*9,132+(i-1)**2*4,7,9,'#ea2927')
 oval(144,164,6,9,'#e22627')
 oval(143,148,17,13,'#ee701a')
 oval(150,146,3,3,ink);oval(162,151,9,3,'#ffc52a',.19)
 // Broad-headed catfish with paired barbels.
 oval(365,172,47,12,'#33505d',.12)
 oval(350,211,20,11,'#4f7270',.68)
 oval(428,201,24,19,'#4f7270',-.44)
 oval(348,193,78,25,'#426a78',.1)
 oval(307,189,38,25,'#83acb4',-.05)
 oval(286,183,6,5,'#fffdd6');oval(284,183,3,3,ink)
 for(let i=0;i<3;i++)curve([279+i*6,199],[249,204],[242+i*4,222],[221+i*15,229+i*4],ink,3)
 curve([287,208],[314,227],[361,218],[399,211],'#28505a',4)
}

function sheet(kind,name){
 const key=kind+' '+name
 if(sheets.has(key))return sheets.get(key)
 const w=kind==='jpo'?1024:512,h=kind==='warung'?288:128
 const tex=texture(w,h,g=>{
   function rect(c,x,y,a,b){g.fillStyle=c;g.fillRect(x,y,a,b)}
   function text(s,x,y,size,color,max,stroke='',style='900'){
     g.textAlign='center';g.textBaseline='middle'
     g.font=style+' '+size+'px Arial'
     if(stroke){
       g.lineWidth=6;g.lineJoin='round';g.strokeStyle=stroke;g.strokeText(s,x,y,max)
     }
     g.fillStyle=color;g.fillText(s,x,y,max)
   }
   if(kind==='warung'){
     rect('#eadcb7',0,0,w,h)
     rect('#9c2916',4,4,w-8,h-8);rect('#fff4d4',9,9,w-18,h-18)
     const ink=g.createLinearGradient(0,19,0,76)
     ink.addColorStop(0,'#ffe414');ink.addColorStop(.54,'#ff5826');ink.addColorStop(1,'#da2022')
     text('PECEL LELE',256,52,77,ink,459,'#132735')
     text(name,256,106,36,'#e13327',434,'#1a3b47')
     illustrations(g)
     text('SOTO AYAM  •  BEBEK GORENG',256,263,21,'#16593d',447)
     for(let x=0;x<w;x++){
       const a=.066+.046*Math.sin(.104*x)+.027*Math.cos(.297*x)
       rect('rgba(72,40,18,'+a+')',x,0,1,h)
     }
   }else if(kind==='police'){
     rect('#123761',0,0,w,h);rect('#db3326',0,5,w,6)
     text('POS POLISI',256,53,78,'#fffff1',464)
     text(name,256,105,29,'#ffe079',439)
     for(let i=0;i<8;i++)for(let y=0;y<2;y++)if((i+y)%2===0){
       rect('#fffced',5+i*8,95+8*y,8,8)
       rect('#fffced',442+i*8,95+8*y,8,8)
     }
   }else{
     const grad=g.createLinearGradient(0,0,w,h)
     grad.addColorStop(0,'#1e3e61');grad.addColorStop(.72,'#157981');grad.addColorStop(1,'#115d73')
     rect(grad,0,0,w,h);rect('#fac233',0,h-8,w,8)
     for(let i=0;i<4;i++){
       g.fillStyle=i<3?'#f1b128':'#ffe7a6'
       g.beginPath();g.moveTo(35+i*17,29);g.lineTo(57+i*17,29)
       g.lineTo(27+i*17,92);g.lineTo(5+i*17,92);g.fill()
     }
     text('JELAJAHI',225,41,33,'#ffe7b4',204)
     text('BEKASI',225,81,45,'white',203)
     rect('#a7e1d6',361,26,3,68)
     text(name,683,48,48,'#fffcec',575,'','italic 900')
     text('K U L I N E R     /     B U D A Y A     /     W I S A T A',682,92,18,'#ffd978',571)
   }
 })
 tex.anisotropy=4
 sheets.set(key,tex)
 return tex
}

function signs(kind,name){
 const b=new Batch()
 function face(x,y,z,dx,dz,h,sag=0){
   const n=sag?18:1
   function edge(i,v){
     const u=i/n,t=u-.5
     const drop=sag*Math.sin(Math.PI*u)
     return [x+t*dx,y+v*h-drop,z+t*dz+drop*(.45+.18*Math.sin(35*u))]
   }
   for(let i=0;i<n;i++)b.quad(edge(i,.5),edge(i+1,.5),edge(i+1,-.5),edge(i,-.5),
     'white',1,[.002+.996*i/n,.995,.002+.996*(i+1)/n,.005])
 }
 if(kind==='jpo')for(const s of [-1,1])face(0,6.447,1.145*s,13.44*s,0,1.384)
 if(kind==='police'){
   face(0,2.926,-.065,4.973,0,.604)
   for(const s of [-1,1])face(2.549*s,2.926,-1.825,0,-3.163*s,.598)
 }
 if(kind==='warung'){
   face(1.108,1.352,-.162,2.844,0,1.344,.084)
   for(const s of [-1,1])face(2.58*s,1.258,-1.609,0,-2.735*s,1.493)
 }
 const print=b.mesh(sheet(kind,name))
 print.name=kind+' lettering'
 return print
}

// Local +Z looks onto the street. x is the nearest pavement edge, or
// the near bank on a canal crossing. All placements follow route heading.
export function kampung(group,road,d,x,kind,name){
 const point=road.at(d,x)
 const mesh=model(meshName[kind],null,kit)
 const side=kind==='police'||kind==='warung'
 mesh.position.set(point.x,0,point.z)
 mesh.rotation.y=-point.a-Math.PI/2-(side?Math.sign(x)*Math.PI/2:0)
 mesh.material.side=T.DoubleSide
 mesh.material.shininess=10
 mesh.material.specular.setHex(0x121416)
 if(kind==='footpath'){
   mesh.scale.x=d>4000?33/25:1
 }else{
   mesh.add(signs(kind,(name||fallback[kind]).toUpperCase()))
 }
 group.add(mesh)
 return mesh
}
