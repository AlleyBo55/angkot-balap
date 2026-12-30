import {Vector4} from 'three'

export function vehicleHash(n){
 n=Math.imul(n^n>>>16,0x7feb352d)
 n=Math.imul(n^n>>>15,0x846ca68b)
 return (n^n>>>16)>>>0
}

// Build one uniform when a vehicle enters the fleet. Route codes survive
// garage reordering and the traffic slots are stable for the whole race.
// The four bytes drive the road-film origin, weathering and reflector size.
export function paintProfile(code){
 let n=0x811c9dc5
 for(const letter of code)n=Math.imul(n^letter.charCodeAt(0),0x01000193)
 n=vehicleHash(n)
 return new Vector4((n&255)/256,(n>>>8&255)/256,.56+(n>>>16&255)/256,(n>>>24)/256)
}
