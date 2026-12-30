// One pair per input change. Every tick is 1/120 second, including the countdown.
const keys=['gas','brake','left','right','hand','nitro','pulse','fire','ability']
export const inputMask=(1<<keys.length)-1
export function encode(input){
 let mask=0
 for(let i=0;i<keys.length;i++)if(input[keys[i]])mask|=1<<i
 return mask
}
export function record(run,input){
 const mask=encode(input)
 if(run.at(-2)===mask)run[run.length-1]++
 else run.push(mask,1)
}
export function decode(mask){
 return Object.fromEntries(keys.map((key,i)=>[key,!!(mask&(1<<i))]))
}
