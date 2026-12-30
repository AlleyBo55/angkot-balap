// Original repeating wall materials for the offline city and the renderer.
// Build with Node 22 or newer. No photos or external dependencies.
import {deflateSync,crc32} from 'node:zlib'
import {writeFileSync} from 'node:fs'
const size=512,stride=size*3+1,pixels=Buffer.alloc(stride*size)
let seed=83
const rnd=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
function rect(x,y,w,h,hex,alpha=1){
 const rgb=[hex>>16,hex>>8&255,hex&255]
 for(let v=y;v<y+h;v++)for(let u=x;u<x+w;u++)for(let c=0;c<3;c++){
   const i=stride*v+u*3+1+c
   pixels[i]=pixels[i]*(1-alpha)+rgb[c]*alpha
 }
}
function save(name){
 const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b}
 const chunk=(tag,data)=>{
   const bytes=Buffer.concat([Buffer.from(tag),data])
   return Buffer.concat([u32(data.length),bytes,u32(crc32(bytes))])
 }
 const header=Buffer.concat([u32(size),u32(size),Buffer.from([8,2,0,0,0])])
 writeFileSync('public/art/'+name+'.png',Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
   chunk('IHDR',header),chunk('IDAT',deflateSync(pixels,{level:9})),chunk('IEND',Buffer.alloc(0))]))
}
function glass(x,y,w,h){
 rect(x-3,y-4,w+6,h+8,0x766658)
 rect(x,y,w,h,0x21282a)
 for(let side=0;side<2;side++){
   const a=x+3+w/2*side
   rect(a,y+3,w/2-5,h-6,[0x334248,0x465761,0x627177,0x384449][Math.floor(rnd()*4)])
   rect(a,y+4,w/2-5,Math.floor(h*.22),0x96afa9,.35)
   rect(a,y+5,4,h-11,0xad9e8b,.17)
   if(rnd()<.24)for(let j=0;j<6;j++)rect(a,y+3+j*4,w/2-5,3,0xb2afa1,.65)
 }
 rect(x,y+Math.floor(h/4),w,3,0x242520)
 rect(x-5,y+h+3,w+10,4,0xc5bda9)
 rect(x-5,y+h+7,w+10,4,0x232322,.28)
}
for(let j=0;j<4;j++)for(let i=0;i<4;i++){
 const x=i*128,y=j*128
 rect(x,y,128,128,0xcebfa5)
 rect(x,y,128,4,0x817969)
 rect(x,y+4,128,6,0xe4ded0)
 rect(x,y+10,128,7,0x958a7d)
 glass(x+11,y+23,106,79)
 rect(x+1,y,3,128,0x655f54,.28)
 if(rnd()<.19){
   rect(x+37,y+73,63,33,0x30312b,.6)
   rect(x+34,y+69,60,32,0xa8a699)
   for(let k=0;k<9;k++)rect(x+39,y+73+k*3,29,1,0x545553)
 }
}
save('perkantoran')
const paint=[0xc2ae96,0xcfd0c2,0xc8bf9f,0xe2cfb8,0xa7b4a5,0xc9b3aa,0xbbb5a8,0xd8d3bc]
for(let n=0;n<8;n++){
 const x=(n%2)*256,y=Math.floor(n/2)*128
 rect(x,y,256,128,paint[n])
 rect(x,y+100,256,28,0x5a5042,.38)
 rect(x,y+115,256,13,0x2a2b25,.48)
 for(let k=0;k<180;k++)rect(x+Math.floor(rnd()*255),y,2,Math.ceil(rnd()**4*96),0x685846,rnd()*.18)
 for(const u of [6,240]){
   rect(x+u,y,10,124,0x423633,.19)
   rect(x+u,y,5,124,0xf9edcd,.34)
 }
 if(n<3){
   for(const u of [22,134]){
     rect(x+u,y+28,99,97,0x332c26)
     rect(x+u+3,y+32,93,88,[0x668787,0x8e887c,0x8d5439][n])
     for(let k=0;k<22;k++){
       rect(x+u+3,y+32+k*4,93,1,0xc6baaa,.5)
       rect(x+u+3,y+33+k*4,93,1,0x10110e,.4)
     }
     rect(x+u+40,y+106,20,4,0x252827)
   }
   rect(x+14,y+10,228,19,0x494742)
   for(let k=0;k<45;k++)rect(x+17+k*5,y+13,3,12,0xa29e8e)
 }else{
   const door=47+Math.floor(rnd()*24)
   for(const u of [22,163])glass(x+u,y+34,66,55)
   rect(x+99,y+28,56,97,0x47372b)
   rect(x+104,y+34,46,87,n%2?0x694532:0x38504c)
   rect(x+109,y+38,36,door,0x364043)
   rect(x+143,y+79,4,9,0xcbbd96)
   for(let k=0;k<18;k++)rect(x+25+k*12,y+17,8,7,0x575246)
 }
 for(let k=0;k<18;k++)rect(x,y+k,256,1,0x211e1e,.5-k*.025)
}
save('permukiman')
