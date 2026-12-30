import {test} from 'node:test'
import assert from 'node:assert/strict'
import {checkGraphics,gameCanvas,graphicsOptions} from '../src/webgl.js'

function surface({lost=false,hdr=true}={}){
 return {getContext(kind,options){
  assert.equal(kind,'webgl2')
  assert.equal(options,graphicsOptions)
  return {isContextLost:()=>lost,
    getExtension:key=>key==='EXT_color_buffer_float'&&hdr,
    RGBA16F:1,SRGB8_ALPHA8:2,DEPTH_COMPONENT24:3,
    getInternalformatParameter(_,format){return new Int32Array(format===1?[8,4,2]:format===2?[4,1]:[8,2])}}
 }}
}
test('graphics diagnostics distinguish unsupported, restricted and lost contexts',()=>{
 assert.equal(checkGraphics({getContext(){return null}}).state,'blocked')
 assert.equal(checkGraphics({getContext(){throw Error('restricted')}}).state,'blocked')
 assert.equal(checkGraphics(surface({lost:true})).state,'lost')
})
test('diagnostics use supported color/depth pairs and the same 4x MSAA ceiling as the renderer',()=>{
 assert.deepEqual(checkGraphics(surface()),{state:'ready',samples:2,hdr:true})
 assert.deepEqual(checkGraphics(surface({hdr:false})),{state:'ready',samples:0,hdr:false})
})
test('the settings check and game share one canvas, including the reset handler',t=>{
 let created=0,handler
 const canvas=surface()
 canvas.addEventListener=(kind,fn)=>{assert.equal(kind,'webglcontextlost');handler=fn}
 globalThis.document={createElement(type){assert.equal(type,'canvas');created++;return canvas}}
 globalThis.window=new EventTarget()
 t.after(()=>{delete globalThis.window;delete globalThis.document})
 assert.equal(checkGraphics().state,'ready')
 assert.equal(gameCanvas(),canvas)
 assert.equal(created,1)
 let notify
 window.addEventListener('angkot-graphics-error',e=>{notify=e.detail})
 const e=new Event('webglcontextlost',{cancelable:true})
 handler(e)
 assert.ok(e.defaultPrevented)
 assert.equal(notify,'lost')
})
