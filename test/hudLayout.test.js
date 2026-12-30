import test from 'node:test'
import assert from 'node:assert/strict'
import {fitTouchHud,hudLayout} from '../src/hudLayout.js'

// Width, height and any cutouts in CSS pixels. Test the actual usable
// rectangle after CSS applies its edge padding, in both orientations.
const sizes=[
 [320,568],[568,320],[360,640],[640,360],[375,667],[667,375],[375,440],
 [390,844,0,47,0,34],[844,390,47,0,47,21],
 [430,932,0,59,0,34],[932,430,59,0,59,21],
 [480,320],[568,320,32,0,32,12],[600,960],
 [768,1024,0,24,0,20],[1024,768,0,24,0,20],
 [820,1180],[1180,820],[1024,1366],[1366,1024],[1440,900]
]
for(const auto of [true,false]){
 test('touch HUD fits '+sizes.length+' display sizes with '+(auto?'automatic':'manual')+' throttle',()=>{
   for(const [width,height,l=0,t=0,r=0,b=0] of sizes){
     const edge=Math.min(22,Math.max(8,Math.min(width,height)*.024))
     const w=Math.floor(width-Math.max(l,edge)-Math.max(r,edge))
     const h=Math.floor(height-Math.max(t,edge)-Math.max(b,edge))
     const {key,gap,pedal,aux,top,map,speed,nav,alert}=hudLayout(w,h,auto)
     const dims=width+'×'+height
     assert.ok(Math.min(key,pedal,aux,top)>=44,dims+' touch targets')
     const count=auto?5:6
     assert.ok(count*key+count*gap<=w,dims+' room to separate steering and pedals')
     assert.ok(4*key+3*gap<=w,dims+' skill and weapon rows fit')
     assert.ok(nav>=64&&map+6+nav+speed<=w,dims+' turn guidance fits')
     assert.ok(alert>top+map||map+6+nav<w/2-80,dims+' rocket warning clears navigation')
     const lastReadout=Math.max(top+map,alert+48)
     assert.ok(lastReadout+pedal+aux+gap<=h-50,dims+' unobstructed road between HUD and buttons')
   }
 })
}

test('viewport changes and toggling auto throttle apply sizes without a per-frame layout read',()=>{
 let observer,auto=true,writes=0
 const values={}
 const safe={style:{setProperty(k,v){values[k]=v;writes++}}}
 const hud={querySelector:()=>safe,classList:{contains:k=>k==='mobile-controls'||auto}}
 const prev=globalThis.ResizeObserver
 globalThis.ResizeObserver=class{
   constructor(fn){observer=fn}
   observe(el){assert.equal(el,safe)}
 }
 try{
   const sync=fitTouchHud(hud)
   observer([{contentRect:{width:304,height:552}}])
   assert.equal(values['--key'],'56px')
   const n=writes
   sync()
   assert.equal(writes,n)
   auto=false
   sync()
   assert.equal(values['--key'],'46px')
   observer([{contentRect:{width:552,height:304}}])
   assert.equal(values['--key'],'70px')
   assert.equal(values['--map'],'54px')
 }finally{globalThis.ResizeObserver=prev}
})
