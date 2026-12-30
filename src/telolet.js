// Original short call and answer. Each entry opens the air valve at a
// sample-accurate offset, independent of the game frame rate.
export const notes=[
 // start (ms), hold (ms), horn (Hz), air pressure
 [0,84,392,1], [115,71,494,.89], [211,174,440,1],
 [445,61,587,.94], [532,63,587,.93], [621,121,494,.97],
 [792,68,392,.85], [884,74,440,.94], [985,74,494,.88],
 [1086,290,392,1]
]
export const rate=24000

// Brass has a strong second harmonic and a bright band around 1–2 kHz.
// The highest partial stays below Nyquist even on the shortest trumpet.
function reed(){
 const table=new Float32Array(2048)
 const weights=[1,.94,.68,.53,.29,.24,.18,.09,.056,.03,.012]
 for(let i=0;i<table.length;i++){
   const phase=i*2*Math.PI/table.length
   let value=0
   for(let h=0;h<weights.length;h++)
     value+=weights[h]*Math.sin(phase*(h+1)+h*h*.082)
   table[i]=value*.39
 }
 return table
}

// Bake once to a compact mono buffer. The lead horn, slightly sharp
// second trumpet and longer bell share a short valve and pressure tail.
export function renderTelolet(){
 const table=reed(),samples=new Float32Array(Math.round(1.57*rate))
 let seed=913,previous=0
 for(const [start,ms,freq,pressure] of notes){
   const offset=start*24
   let lead=0,double=0,low=0
   for(let i=0;i<(ms+49)*24;i++){
     const t=i/24
     const attack=Math.min(1,t/11)
     const release=Math.max(0,(t-ms)/49)
     const opening=1-Math.min(1,t/25)
     const bend=1-.113*opening*opening-.086*release*release+.003*Math.sin(.036*t)
     const step=freq*2048/rate*bend
     lead+=step;double+=step*1.0078;low+=step*.667
     const bells=table[lead&2047]+.53*table[double&2047]+.49*table[low&2047]
     const wind=attack*(1-release)**2*(1-.16*Math.min(t/60,1))
     // Air escapes at both edges of each valve movement.
     const noise=(seed=Math.imul(1664525,seed)+1013904223>>>0)/2147483648-1
     const hiss=(noise-previous)*(.018+.24*opening+.16*release)
     previous=noise
     samples[offset+i]+=pressure*wind*(bells+hiss)
   }
 }
 let bassPhase=0
 for(let i=0;i<samples.length;i++){
   const t=i/rate
   // A brief pressure kick under the first note and two quiet early
   // reflections from the street. No convolution or extra playback voices.
   let x=samples[i]
   if(t<.28){
     bassPhase+=2*Math.PI*(47+99*(1-t/.28)**4)/rate
     x+=.81*Math.sin(bassPhase)*Math.min(1,t*120)*(1-t/.28)**2
   }
   if(i>=744)x+=.134*samples[i-744]
   if(i>=1584)x+=.079*samples[i-1584]
   const fade=Math.min(1,(samples.length-i-1)/480)
   samples[i]=.90*Math.tanh(1.13*x)*fade
 }
 return samples
}
