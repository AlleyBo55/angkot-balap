import {encode} from './replay.js'

// One run per change in the entire grid. Counts are 120 Hz simulation
// ticks, with one control mask per human in the original seating order.
export function recordGrid(run,inputs,subSteps=2){
 const masks=inputs.map(encode)
 const last=run.length-masks.length-1
 if(last>=0&&masks.every((mask,i)=>mask===run[last+1+i]))run[last]+=subSteps
 else run.push(subSteps,...masks)
}
