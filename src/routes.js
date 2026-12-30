import pondok from './pondokMap.json' with {type:'json'}
import bekasiKota from './bekasiKota.js'
import kalimalang from "./kalimalang.js"
import {pekayonCircuit,cikunirCrossing,galaxyPark} from './courses.js'
// OpenFreeMap zoom 14 tile coordinates. All planar distances are in metres.
export const scale = 0.5936
export const presets = [
  ['Kalimalang Sprint', [4640,8166], [13701,7637], 'Jatibening', 'Simpang BCP'],
  ['Pekayon Rush', [10100,8200], [12210,11278], 'Jakasampurna', 'Pekayon'],
  ['Hasibuan Run', [13900,5250], [15802,9280], 'Ahmad Yani', 'Hasibuan'],
  ['Pekayon Circuit', pekayonCircuit[0], pekayonCircuit.at(-1), 'Pekayon Raya', '1 lap'],
  ['Cikunir Crossing', cikunirCrossing[0], cikunirCrossing.at(-1), 'K.H. Noer Ali', 'Cikunir Raya'],
  ['Bekasi Kota',bekasiKota[0],bekasiKota.at(-1),'Grand Metropolitan','Summarecon Bridge'],
  ['Galaxy Park Run',galaxyPark[0],galaxyPark.at(-1),'Grand Galaxy Park','Simpang BCP'],
  ['Jatiwaringin',pondok.points[0],pondok.points.at(-1),'Kalimalang','Plaza Pondok Gede'],
  ['Pondok Gede',pondok.corridor[0],pondok.corridor.at(-1),'Bekasi Cyber Park','Plaza Pondok Gede']
]
// An arcade build of the Jakarta–Cikampek corridor, distinct from the
// nine surveyed street routes. Fixed points from the bundled road network.
const express=[
 [4088,9596],[5438,9525],[6007,9497],[6311,9477],[6788,9456],[6991,9443],[7121,9434],
 [7234,9418],[7277,9404],[7325,9392],[7574,9339],[7798,9292],[7960,9252],[8143,9197],
 [8333,9126],[8499,9062],[8566,9032],[8630,9002],[8786,8921],[9042,8765],[9295,8601],
 [9667,8364],[9809,8286],[9903,8240],[9983,8205],[10158,8132],[10248,8102],[10325,8079],
 [10434,8053],[10518,8035],[10594,8022],[10679,8011],[10782,8001],[10869,7995],[10958,7993],
 [11089,7996],[11181,8002],[11349,8023],[11479,8045],[11544,8058],[11706,8102],[11787,8127],
 [11963,8191],[12112,8252],[12281,8327],[12826,8603],[13210,8785],[13608,8950],[13849,9039],
 [14063,9114],[14351,9210],[14932,9421],[16448,9954]
]
export const raceRoutes=[...presets,['Japek Express',express[0],express.at(-1),'Jatibening','Bekasi Timur']]
// Always start in Kalimalang. A previously drawn line remains selectable,
// but never replaces the starting course or its leaderboard on a fresh load.
export function menuRoutes(net,saved){
  const route=net.route(presets[0])
  let data
  try{data=JSON.parse(saved)}catch{return {route}}
  if(!Array.isArray(data)||data[0]!=='Custom route')return {route}
  const [,from,to]=data
  if(![from,to].every(p=>Array.isArray(p)&&p.length===2&&p.every((n,i)=>Number.isFinite(n)&&n>=(i===0?-3650:0)&&n<65536)))return {route}
  const custom=net.route(['Custom route',from,to,'Start','Finish'])
  return custom.length>=500?{route,custom}:{route}
}
const courses=new Map([
  ['Japek Express',{key:'japek-express',points:express}],
  ['Pondok Gede',{key:'pondok-gede',points:pondok.corridor}],
  ['Jatiwaringin',{key:'jatiwaringin',points:pondok.points}],
  ['Galaxy Park Run',{key:'galaxy-park',points:galaxyPark}],
  ['Bekasi Kota',{key:'bekasi-kota',points:bekasiKota}],
  ['Kalimalang Sprint',{key:'kalimalang',points:kalimalang}],
  ['Pekayon Circuit',{key:'pekayon-circuit',points:pekayonCircuit,closed:true}],
  ['Cikunir Crossing',{key:'cikunir-crossing',points:cikunirCrossing}]
])
export function coordinates([x,y]) {
  const lon=(13058+x/4096)/16384*360-180
  const lat=Math.atan(Math.sinh(Math.PI*(1-2*(8475+y/4096)/16384)))*180/Math.PI
  return [lat.toFixed(6),lon.toFixed(6)].join(',')
}
export function distance(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1])*scale}
export function network(buffer) {
  const raw=new Uint16Array(buffer), nodes=new Map(), layers=[[],[],[],[]]
  for(let i=0;i<raw.length;){
    const kind=raw[i++], n=raw[i++], line=[]
    for(let j=0;j<n;j++)line.push([raw[i++],raw[i++]])
    layers[kind].push(line)
  }
  for(const [kind,lines] of pondok.layers.entries())layers[kind].push(...lines)
  for(let kind=1;kind<layers.length;kind++)for(const line of layers[kind]){
    let last
    for(const [x,y] of line){
      const key=x*20000+y
      if(!nodes.has(key))nodes.set(key,{p:[x,y],edges:[]})
      const v=nodes.get(key)
      if(last){
        const w=distance(v.p,last.p)*(kind===1?1.45:kind===2?1.15:1)
        v.edges.push([last,w]);last.edges.push([v,w])
      }
      last=v
    }
  }
  // Keep routes on the largest connected street network.
  let main=[]
  const visited=new Set()
  for(let n of nodes.values())if(!visited.has(n)){
    const group=[n];visited.add(n)
    for(let v of group)for(let [to] of v.edges)if(!visited.has(to)){visited.add(to);group.push(to)}
    if(group.length>main.length)main=group
  }
  function snap(p){
    let best=Infinity,node
    for(let v of main){
      const d=(v.p[0]-p[0])**2+(v.p[1]-p[1])**2
      if(d<best){best=d;node=v}
    }
    return node
  }
  function route([name,from,to,start,end]){
    const course=courses.get(name)
    if(course){
      let length=0
      for(let i=1;i<course.points.length;i++)length+=distance(course.points[i-1],course.points[i])
      return {name,start,end,length,...course}
    }
    const a=snap(from), b=snap(to), cost=new Map([[a,0]]), back=new Map(), open=new Set([a])
    while(open.size){
      let v, low=Infinity
      for(const n of open){
        const priority=cost.get(n)+distance(n.p,b.p)
        if(priority<low){low=priority;v=n}
      }
      if(v===b)break
      open.delete(v)
      for(const [u,w] of v.edges){
        const next=cost.get(v)+w
        if(next<(cost.get(u)??Infinity)){back.set(u,v);cost.set(u,next);open.add(u)}
      }
    }
    const points=[]
    let length=0
    for(let v=b;v;v=back.get(v)){
      if(points.length)length+=distance(points.at(-1),v.p)
      points.push(v.p)
    }
    points.reverse()
    return {name,points,length,start,end,key:points[0]+'-'+points.at(-1)}
  }
  return {layers,snap,route,size:main.length}
}
