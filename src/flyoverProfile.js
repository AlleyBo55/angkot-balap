// Northbound race distances, in metres. OSM 320998581 starts near 2250.
// The screen and the structural span have different endpoints. Frames
// 766637850/858 bracket the first rib, 766637898/902 the last.
// The estimated vertical curve supplies grade and tyre load. Race progress
// and finish timing still use the original mapped distance.
export const ramp=2252,screenStart=2560,screenEnd=2740,deckEnd=3120
export const southPier=2580,northPier=2710

// Smooth zero-grade joins, including at the crest. The race finishes
// before the ramps meet the boulevard so the deck continues past the line.
const climb=2630-ramp,descent=deckEnd-2660
const fraction=d=>d<2630?(d-ramp)/climb:(deckEnd-d)/descent
export function deckHeight(d){
 const t=fraction(d)
 return t<=0?0:t>=1?12:12*t*t*(3-2*t)
}
export function deckGrade(d){
 const t=fraction(d)
 return t<=0||t>=1?0:72*t*(1-t)/(d<2630?climb:-descent)
}

// An open steel screen returns a softer echo than the concrete tunnels.
// Give the joint under each axle a separate transient.
export function bridgeResponse(d){
 const echo=.46*Math.max(0,Math.min(1,(d-screenStart+6)/12,(screenEnd+6-d)/12))
 const gap=Math.abs(d-Math.round(d/40)*40)
 return {echo,thump:d>=2360&&d<=3000?Math.max(0,1-gap/1.18):0}
}
