// A race clock drives the cell, cloud motion and the delayed pressure wave.
// No additional simulation state, network events or random per-frame work.
export function thunder(t){
 if(!Number.isFinite(t)||t<0)return 0
 const cycle=Math.floor(t/13)
 const pulse=t-13*cycle-2.65-1.57*Math.sin(7.78*cycle)
 return pulse<0||pulse>1.45?0:Math.min(1,pulse*8)*Math.exp(-3.8*Math.max(0,pulse-.125))
}
