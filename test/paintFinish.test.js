import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {paintTexture} from '../src/paintFinish.js'

test('a single linear RGBA tile packs small-scale lacquer relief, polish and flakes',()=>{
 const tile=paintTexture()
 assert.equal(tile,paintTexture())
 assert.equal(tile.colorSpace,T.NoColorSpace)
 assert.equal(tile.generateMipmaps,true)
 assert.equal(tile.wrapS,T.RepeatWrapping)
 assert.equal(tile.wrapT,T.RepeatWrapping)
 assert.equal(tile.minFilter,T.LinearMipmapLinearFilter)
 const {width,height,data}=tile.image
 assert.equal(width,256)
 assert.equal(height,width)
 assert.equal(data.byteLength,256*256*4)
 // At the last mip the slope and flake channels should return to neutral.
 for(let c=0;c<4;c++){
   let sum=0,squares=0
   for(let i=c;i<data.length;i+=4){
     const v=data[i]-127.5
     sum+=v
     squares+=v*v
   }
   const n=width*height
   assert.ok(Math.abs(sum/n)<(c===2?8:1),'channel '+c+' bias')
   assert.ok(Math.sqrt(squares/n)>18,'channel '+c+' contrast')
 }
})
