import {Batch,texture} from './graphics.js'
import {model} from './models.js'
import parts from './campus-meshes.json'

// POI origins are taken directly from places.json. Move the street facade
// ahead of the mapped centre, keeping the approach and side of the road.
const sites=new Map([
 ['Universitas Gunadarma Kampus J1',{mesh:'GunadarmaJ1',depth:32,clear:45}],
 ['Masjid Jami Al-Azhar Jakapermai',{mesh:'MasjidAlAzhar',depth:21,clear:36}],
 ['Universitas Gunadarma Kampus J2',{mesh:'GunadarmaJ2',depth:26,clear:28}]
])
export const campusSite=name=>sites.get(name)
let atlas
function signage(){
 if(atlas)return atlas
 atlas=texture(1024,512,g=>{
   // The two fascia boards share one texture with their entrance plaques.
   for(let i=0;i<2;i++){
     const tag='J'+(i+1),y=i*128
     g.fillStyle='#d5d0c5';g.fillRect(0,y,1024,128)
     g.fillStyle='#483468';g.beginPath();g.arc(84,y+63,55,0,2*Math.PI);g.fill()
     g.lineWidth=3;g.strokeStyle='#eab051';g.beginPath();g.arc(84,y+63,49,0,2*Math.PI);g.stroke()
     g.font='bold 47px Georgia';g.textAlign='center';g.fillStyle='#f6c764'
     g.fillText('UG',84,y+78,86)
     g.fillStyle='#302a4a';g.font='900 65px Arial';g.fillText('UNIVERSITAS GUNADARMA',566,y+64,810)
     g.font='bold 43px Arial';g.fillText('K A M P U S   '+tag,566,y+111,486)
     g.fillStyle='#463661';g.fillRect(i*512,256,512,128)
     g.fillStyle='#f5e9ce';g.font='bold 74px Arial';g.fillText('KAMPUS  '+tag,i*512+256,341,455)
     g.fillStyle='#ce9a46';g.fillRect(i*512+10,364,492,4)
   }
   g.fillStyle='#192f62';g.fillRect(0,384,1024,128)
   g.fillStyle='#d5ab50';g.fillRect(4,390,1016,3);g.fillRect(4,503,1016,3)
   g.fillStyle='#fff0bf';g.font='bold 62px Georgia';g.fillText("MASJID JAMI AL-AZHAR",512,450,985)
   g.font='bold 36px Arial';g.fillText('J A K A P E R M A I     •     B E K A S I',512,491,831)
 })
 atlas.anisotropy=8
 return atlas
}

export function campus(group,road,d,x,name){
 const {mesh}=campusSite(name)
 const building=model(mesh,null,parts),p=road.at(d,x)
 building.position.set(p.x,0,p.z)
 building.rotation.y=-p.a-Math.PI/2+(x>0?Math.PI:0)
 building.material.shininess=21
 building.material.specular.setHex(0x1d2225)
 const signs=new Batch()
 function front(at,height,z,width,h,uv){
   signs.quad([at,height+h/2,z+width/2],[at,height+h/2,z-width/2],
     [at,height-h/2,z-width/2],[at,height-h/2,z+width/2],'white',1,uv)
 }
 if(mesh==='MasjidAlAzhar'){
   front(8.47,6.905,0,12.816,1.697,[.003,.246,.997,.004])
 }else{
   const j=mesh==='GunadarmaJ1'?0:1
   const uv=[.003,.996-j*.25,.997,.754-j*.25]
   front(2.557,(j?7.64:22.92)-.575,0,j?10.625:16.485,3.701,uv)
   front(11.541,1.659,j?9.83:14,10.14,1.836,uv)
   const z=(j?4.55:7.48)+.515
   signs.quad([.918,6.309,z],[4.092,6.309,z],[4.092,4.819,z],[.918,4.819,z],
     'white',1,[.003+j*.5,.496,.497+j*.5,.254])
 }
 const print=signs.mesh(signage())
 print.name=mesh+' signage'
 building.add(print)
 group.add(building)
}
