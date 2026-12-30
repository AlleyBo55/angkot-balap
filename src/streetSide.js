import branches from './streetBlades.json' with {type:'json'}

// A positive cross product is right on the south-positive map grid.
// Use the direction approaching the junction, before any turn into it.
export function streetSides(road,d){
 const edges=branches[road.key]?.[d]
 if(!edges?.length)return []
 const i=Math.round(d/4),[x,y]=road.raw[i],[u,v]=road.raw[Math.max(0,i-7)]
 const sides=edges.map(([a,b,c,e])=>Math.sign((x-u)*(e-b)-(y-v)*(c-a)))
 return [...new Set(sides.filter(Boolean))]
}
