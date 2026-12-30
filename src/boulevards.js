// Divided sections in the OpenFreeMap network. Distances are in course
// metres. Widths are artistic to make room for the widened race lane.
// Each range is [start, end, verge style]. The start at Galaxy is also
// visible in KartaView frame 951761766. Do not infer turn permissions.
const sections={
 'pondok-gede':[[-120,748,'arterial'],[4348,5088,'park'],[5592,6152,'palm']],
 'jatiwaringin':[[-120,180,'avenue'],[344,1352,'arterial']],
 '13889,5245-15802,9280':[[316,1492,'arterial']],
 'bekasi-kota':[[1036,2240,'arterial']],
 'cikunir-crossing':[[584,1388,'park'],[2024,2384,'park'],[3260,3960,'palm'],[4160,4800,'park']],
 'galaxy-park':[[-120,444,'avenue'],[3480,4800,'arterial']]
}
export function divided(road,d,pad=0){
 const rows=sections[road.key]
 if(!rows)return null
 for(const row of rows)if(d>=row[0]-pad&&d<row[1]+pad)return row
 return null
}
export function roadReserve(road,d){
 const row=divided(road,d,12)
 return !row?0:row[2]==='arterial'?19.6:18.5
}

// The median, outer curb, far lane, traffic and wires use the same profile.
// arc sections in the world builder are 4 m long.
export function oppositeCentre(row){return row[2]==='arterial'?13.2:12.8}
export function boulevard(row,d,street,stone,props,ribbon,entry,junction,plant){
 const medianEdge=9.25
 const mid=oppositeCentre(row),far=mid*2-medianEdge
 const planted=row[2]==='palm'||row[2]==='avenue'
 const ink=planted?(row[2]==='palm'&&d%8?'#b69357':'#66604c'):(d%8?'#383530':'#cfcabd')
 const opening=entry(d+2,1,2)||junction
 ribbon(street,7.36,far+2.8,-.035,-.035,'#d7cac1',1.39,2.6,5.6)
 if(opening)return
 // Drainage, bed, black and white dividers, edge paint and paving.
 const bed=planted?.091:.115
 ribbon(stone,7.63,medianEdge-.22,bed,bed,planted?'#758849':'#837856',planted?1.06:.81,1,6)
 ribbon(props,medianEdge-.22,medianEdge,.141,.141,ink,1.1)
 ribbon(props,medianEdge,medianEdge,.141,-.04,ink,.79)
 if(!planted){
   ribbon(props,medianEdge+.18,medianEdge+.295,-.023,-.023,'#d9d7c3')
   if(d%12===0)ribbon(props,mid-.07,mid+.07,-.023,-.023,'#ddd9c6')
 }
 // Oblique branches need a wider gap at the opposite sidewalk.
 if(!entry(d+2,1,11)){
   ribbon(props,far,far,-.043,.155,ink,.75)
   ribbon(props,far,far+.22,.155,.155,ink)
   ribbon(stone,far+.22,far+1.95,.15,.06,'#aba49a',.93,1.25,5.6)
   ribbon(stone,far+1.95,far+2.38,.06,-.033,'#958c7d',.96,1,6)
 }
 const nearEnd=Math.min(d-row[0],row[1]-d)
 if(nearEnd<12||d%24===0)return
 // Gaps give a clear view of oncoming vehicles under the tree crowns.
 if(row[2]==='arterial'){
   if(d%40===16)plant(d+2,8.34,0,8.9+Math.sin(d)*1.2)
   else if(d%8===0)plant(d+2,8.38,2,.98+Math.sin(d)*.14)
 }else if(row[2]==='park'){
   if(d%24===12)plant(d+2,8.36,1,6.7+Math.cos(d))
   else if(d%8===0)plant(d+2,8.36,2,.75)
 }
}
