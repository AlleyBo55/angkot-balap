import survey from './roadSurvey.json' with {type:'json'}

// Shared Pekayon Raya alignment. The side street by the wire gate is at
// 0.3 / 3449.4 / 2638.9 m on the three route centrelines, respectively.
export const pekayon={
 'pekayon-circuit':[0,1],
 '10073,8202-12224,11301':[3449.1,1],
 'galaxy-park':[2639.2,-1],
 'pondok-gede':[2136,1]
}
export function gateDistance(key,d){
 const frame=pekayon[key]
 return frame?(d-frame[0])*frame[1]:Infinity
}

// Jakarta–Cikampek and its ramp end where the surveyed route enters
// Jalan Ahmad Yani. There is no direct shop access along this section.
export const rush='10073,8202-12224,11301'
const toll=survey.routes[rush].roads
export const rampStart=toll.find(r=>r.type==='motorway_link').start
export const tollEnd=toll.find(r=>r.type!=='motorway'&&r.type!=='motorway_link').start
export const tollApproach=(key,d)=>key===rush&&d<tollEnd
