// Fixed-step automatic shared by racers. Wheel speed selects one of five
// ratios. Leave enough downshift hysteresis for a loaded corner or a scrape.
export function gearbox(q,dt,throttle){
 q.onThrottle=!!throttle
 const previous=q.gear
 const next=Math.min(5,1+Math.floor(q.v/10.5))
 const gear=next<previous&&q.v>(previous-1)*10.5-1.15?previous:next
 if(gear>previous)q.shift=.117
 q.gear=gear
 q.shift=Math.max(0,q.shift-dt)

 // Boost follows exhaust flow. The compressor keeps turning during the
 // short shift cut. Closing the throttle vents pressure much faster.
 const rev=.12+q.v*.052-(gear-1)*.432
 const flow=Math.min(1,Math.max(0,(rev-.21)*1.85))
 const target=throttle&&!q.shift?flow:0
 const rate=!throttle?9:q.shift?4.6:2.6+flow*1.2
 q.turbo+=(target-q.turbo)*(1-Math.exp(-dt*rate))
}

// In the highway tune the extra torque helps pull out of a bend. The
// transmission cut affects the engine only, independent of NOS.
export function highwayTorque(q){
 return (1+.44*q.turbo)*(q.shift?.16:1)
}
