import {skill,abilities} from './abilities.js'

// One silhouette per power, shared by Garage, loading card and race HUD.
const glyphs={
 [skill.ghost]:'M4 21V10a8 8 0 0 1 16 0v11l-4-3-4 3-4-3-4 3ZM9 9v2m6-2v2',
 [skill.redline]:'M3 18a10 10 0 1 1 18 0M12 5v2M5 8l2 2m5 5 7-8M10 15a2 2 0 1 1 4 0 2 2 0 1 1-4 0ZM5 20h14',
 [skill.roadblock]:'M2 7h20v8H2zM5 15v5m14-5v5M4 15l5-8m1 8 5-8m1 8 5-8M5 4v-1m14 1v-1',
 [skill.shell]:'M12 2 3 6c0 9 4 13 9 16 5-3 9-7 9-16L12 2ZM8 11l3 3 5-6',
 [skill.shock]:'M2 10l5-5 10 0 5 5M4 14l5-5h6l5 5M8 19l4-5 4 5m-4-5v8',
 [skill.turbo]:'M3 4l8 8-8 8M12 4l8 8-8 8',
 [skill.emp]:'M14 2 6 13h6l-2 9 8-12h-6l2-8ZM5 5q-6 7 0 14M19 5q6 7 0 14',
 [skill.repair]:'M21 6a6 6 0 0 1-7 8l-7 7a3 3 0 0 1-4-4l7-7a6 6 0 0 1 8-7l-4 4 3 3 4-4ZM6 18h.1',
 [skill.apex]:'M3 21v-5A13 13 0 0 1 16 3h5M10 21v-5a6 6 0 0 1 6-6h5m-7 7h7m-3-3 3 3-3 3',
 [skill.magnet]:'M3 4h6v9a3 3 0 0 0 6 0V4h6v9a9 9 0 0 1-18 0V4ZM3 9h6m6 0h6',
 [skill.drift]:'M3 13h14l3-4-3-3h-2l-2-3H7L4 8l-1 5ZM6 9h1m6 0h1M6 16c6 2-7 3-1 6m10-6c6 2-7 3-1 6',
 [skill.arus]:'M2 9q3-4 6 0t6 0 6 0M2 14q3-4 6 0t6 0 6 0M2 19q3-4 6 0t6 0 6 0M3 3h14l-2-2m2 2-2 2',
 [skill.wind]:'M3 8h9a3 3 0 1 0-3-3M1 12h18a3 3 0 1 0-3-3M4 16h9a3 3 0 1 1-3 3'
}
export function skillIcon(i){
 return '<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.1" fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="'+glyphs[i]+'"/></svg>'
}
export function skillGuide(i,touch){
 const a=abilities[i]
 return '<section class="ability-info" style="--skill-color:'+a.color+'"><div>'+skillIcon(i)+'<b>'+a.name+'</b><span>'+a.duration+'s active · '+a.cooldown+'s cooldown</span></div><p><strong>'+(touch?'Tap '+a.name:'Press X')+' after GO.</strong> '+a.description+'</p></section>'
}
// Show the remaining charge even between uses. The meter counts down
// during activation, then fills as the skill recharges.
export function skillStatus(r,i){
 const spec=abilities[i],cooling=Math.max(0,r.nextAbility-r.t)
 if(r.t<0)return {label:'On GO',fill:100,ready:false}
 const fill=r.ability?1-(r.t-r.ability.time)/spec.duration:1-cooling/spec.cooldown
 const label=r.ability?'Active':cooling>0?Math.ceil(cooling)+' s':'Ready'
 return {label,fill:Math.max(0,Math.min(100,Math.round(fill*100))),ready:!cooling}
}
