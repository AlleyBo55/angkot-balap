// node tools/pondok-gede.mjs [Overpass JSON from pondok-gede.ql]
// OSM contributors, ODbL. Store the western extension in signed grid
// coordinates so original course positions, keys and replays stay stable.
import {readFileSync,writeFileSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
const file='tools/survey/pondok-gede.json.gz'
const input=process.argv[2]
const raw=JSON.parse(input?readFileSync(input):gunzipSync(readFileSync(file)))
if(raw.remark)throw Error(raw.remark)
const grid=({lat,lon})=>[Math.round(((lon+180)*16384/360-13058)*4096),
 Math.round(((1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)*8192-8475)*4096)]
const waysById=raw=>new Map(raw.elements.filter(e=>e.type==='way').map(e=>[e.id,e]))
const paths=waysById(raw)
// Follow the southbound carriageway over Kalimalang and the Jakarta–
// Cikampek tollway. Negative IDs traverse two-way roads in reverse.
// The last four ways curve west and then north beside the plaza.
const ways=[768029762,502318755,1286384246,1527864037,1441756653,1456778153,
 1456778154,1232980428,1441756651,754997358,1527661930,686781984,
 1234486703,1234486702,121112202,690368957,-1234486700,-1234486701,
 -540324399,-773010448,-28835433,258859537,1105053580,28163819,
 1105053579,708880525,717140713]
const layers=[[],[],[],[]]
function trace(ids,paths,ends={}){
  const points=[]
  let prev
  for(const id of ids){
   const {nodes,tags,geometry}=paths.get(Math.abs(id))
   if(id<0&&tags.oneway==='yes')throw Error('Wrong direction '+id)
   if(prev&&!nodes.includes(prev))throw Error('Disconnected '+id)
   const line=geometry.map(grid)
   if(id<0)line.reverse()
   if(ends[id]){
     const k=nodes.indexOf(ends[id])
     if(k<0||id<0)throw Error('Missing junction '+ends[id])
     line.length=k+1
   }
   points.push(...line.slice(prev?1+(id<0?nodes.length-1-nodes.indexOf(prev):nodes.indexOf(prev)):0))
   prev=ends[id]??nodes.at(id<0?0:-1)
  }
  // Two OSM nodes can quantise to the same 59 cm cell.
  return points.filter(([x,y],i)=>!i||points[i-1][0]!==x||points[i-1][1]!==y)
}
const points=trace(ways,paths)
const close=(x,y)=>x>=-3650&&x<=3093&&y>=5730&&y<=15600
for(const {id,tags:t,geometry} of paths.values()){
 if(!t.highway&&!t.waterway)continue
 const kind=t.waterway?0:/^(primary|trunk|motorway)/.test(t.highway)?3:/^(secondary|tertiary)/.test(t.highway)?2:1
 // Limit alley detail to the race corridor. Keep through streets linking
 // the two maps at the same Kalimalang vertices (3093,8033 and 3045,8126).
 let part=[]
 const flush=()=>{if(part.length>1)layers[kind].push(part);part=[]}
 for(const p of geometry.map(grid)){
   const [x,y]=p
   if(!close(x,y)||kind===1&&(x>60||x< -3080||y<6830||y>15200)){flush();continue}
   if(!part.length||part.at(-1).join()!==p.join())part.push(p)
 }
 flush()
}
if(input){
 raw.elements=raw.elements.filter(e=>e.type==='node'||e.type==='way'&&
   (e.tags.highway||e.tags.waterway)&&e.geometry.some(p=>close(...grid(p))))
 writeFileSync(file,gzipSync(JSON.stringify(raw),{level:9}))
}
// Bekasi Cyber Park → Pekayon → Taman Galaxy → Cikunir → Jatimakmur.
// Break four ways at the junction where the course turns off.
const connect='tools/survey/pondok-connector.json.gz'
const from=process.argv[3]
const map=JSON.parse(from?readFileSync(from):gunzipSync(readFileSync(connect)))
if(map.remark)throw Error(map.remark)
const via=[
 1105077175,533727641,533727642,386894608,386894610,765908031,544487015,
 1074097801,41378232,41378231,690368733,85527275,590325518,590325519,
 -1090781549,-545983835,-85560040,-197883335,197883336,85225751,85225595,
 857014788,-1241555833,900636824,774880072,1333106917,1205355319,555067495,
 258731575,-555588395,-555588394,-675933364,722107921,123422654,751712661,
 -751712658,-229243369,-749886155,-749886156,-28835240,-1243121826,-562360992,
 562360993,750261343,749928042,749928040,749848103,749928037,749930849,
 13506365,752856520,28163819,1105053579,708880525,717140713]
const all=waysById(map)
const corridor=trace(via,all,{41378231:506083890,197883336:988302464,857014788:11535980262,555067495:2640632834})
// Only include streets near the new course. Where the old city already
// has a street layer, add the surveyed line and keep the existing alleys.
const cells=new Set()
const cell=(x,y)=>Math.floor(x/300)*100+Math.floor(y/300)
for(const [x,y] of corridor)for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)cells.add(cell(x,y)+a*100+b)
const selected=new Set(via.map(Math.abs))
for(const {id,geometry,tags:t} of all.values()){
 if(!t.highway&&!t.waterway)continue
 const race=selected.has(id)
 if(paths.has(id)&&!race&&geometry.every(n=>grid(n)[0]<=60))continue
 const kind=t.waterway?0:/^(primary|trunk|motorway)/.test(t.highway)?3:/^(secondary|tertiary)/.test(t.highway)?2:1
 let segment=[]
 const flush=()=>{if(segment.length>1)layers[kind].push(segment);segment=[]}
 for(const p of geometry.map(grid)){
   const [x,y]=p
   if(!race&&(x>3000&&y<=12200||!cells.has(cell(x,y)))){flush();continue}
   if(!segment.length||segment.at(-1).join()!==p.join())segment.push(p)
 }
 flush()
}
if(from){
 map.elements=map.elements.filter(e=>e.type==='node'||e.type==='way'&&
   (selected.has(e.id)||(e.tags.highway||e.tags.waterway)&&e.geometry.some(p=>cells.has(cell(...grid(p))))))
 writeFileSync(connect,gzipSync(JSON.stringify(map),{level:9}))
}
writeFileSync('src/pondokMap.json',JSON.stringify({points,corridor,layers})+'\n')
console.log(points.length,corridor.length,'race vertices',layers.map(a=>a.length),'map lines')
