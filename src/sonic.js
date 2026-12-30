import * as T from 'three'

const sat=v=>Math.max(0,Math.min(1,v))
const tau=2*Math.PI
const ice=[.14,1.38,2.45],white=[1.48,2.17,2.56],gold=[2.8,1.23,.18]

// Four vertices across each ribbon give the discharge a hot core and
// tapered light spill. The road wave, bolts and sparks share one draw.
export function sonic(scene,game,reduced){
 if(reduced)return ()=>{}
 const capacity=420+112*game.racers.length
 const geometry=new T.BufferGeometry()
 const attr=(n,size)=>new T.BufferAttribute(n,size).setUsage(T.DynamicDrawUsage)
 const points=attr(new Float32Array(capacity*12),3)
 const colors=attr(new Float32Array(capacity*12),3)
 const indices=attr(new Uint16Array(capacity*18),1)
 geometry.setAttribute('position',points)
 geometry.setAttribute('color',colors)
 geometry.setIndex(indices)
 const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({
   vertexColors:true,blending:T.AdditiveBlending,side:T.DoubleSide,
   transparent:true,forceSinglePass:true,depthWrite:false,fog:false
 }))
 mesh.visible=false
 mesh.frustumCulled=false
 mesh.renderOrder=3
 scene.add(mesh)
 let cursor,count
 function strip(first,x,y,z,dx,dy,dz,color,energy){
   for(let j=0;j<4;j++){
     const offset=j===0?-1:j===3?1:j===1?-.115:.115
     const value=j===0||j===3?0:energy
     const k=cursor++
     points.setXYZ(k,x+dx*offset,y+dy*offset,z+dz*offset)
     colors.setXYZ(k,color[0]*value,color[1]*value,color[2]*value)
     if(!first&&j){
       const out=indices.array
       out[count++]=k-5;out[count++]=k-4;out[count++]=k
       out[count++]=k-5;out[count++]=k;out[count++]=k-1
     }
   }
 }
 return function update(){
   const event=game.pulse
   mesh.visible=false
   if(!event)return
   const age=game.t-event.time
   if(age<0||age>=.65)return
   cursor=count=0
   const player=game.racers[0],track=game.track
   // Centre the first wave on the horn activation. Successive pressure
   // fronts follow the moving chassis and bend around the road centreline.
   for(let j=0;j<4;j++){
     const t=(age-j*.071)/.43
     if(t<0||t>=1)continue
     const r=.76+(19.24-j*2.16)*(1-(1-t)**2)
     const power=(1-t*t)*(j===0?1.53:j===1?.85:.55)
     const width=.29+.54*t
     for(let i=0;i<=96;i++){
       const a=tau*i/96,c=Math.cos(a),s=Math.sin(a)
       const d=(j===0?event.d:player.d)+r*c
       const x=(j===0?event.x:player.x)+r*s
       const p=track.at(d,x),v=p.a+a
       const fade=sat((7.32-Math.abs(x))*1.5)
       const crest=j===0?.28*(1-t):.05
       strip(i===0,p.x,(p.y||0)+.055+crest,p.z,width*Math.cos(v),-crest,width*Math.sin(v),
         j===1?white:ice,power*fade*(.88+.12*Math.cos(23*a+age*34)))
     }
   }
   const source=track.at(player.d+1.32,player.x)
   const frame=Math.floor(age*27)
   for(let k=0;k<event.hits.length;k++){
     const hit=event.hits[k],body=game.racers[hit.i]??hit
     const delay=.011*Math.hypot(hit.d-event.d,hit.x-event.x)
     const t=age-delay
     const intensity=sat(1-t/.40)*sat((.65-age)*10)
     if(t<0||intensity<=0)continue
     const p=track.at(body.d,body.x),a=p.a
     const sx=-Math.sin(a),sz=Math.cos(a)
     const jitter=i=>Math.sin(i*65.17+k*734.4+frame*26.67)
     if(t<.134){
       for(let i=0;i<=20;i++){
         const u=i/20,h=4*u*(1-u)
         const x=source.x+(p.x-source.x)*u+sx*jitter(i)*.19*h
         const z=source.z+(p.z-source.z)*u+sz*jitter(i)*.19*h
         strip(!i,x,(source.y||0)*(1-u)+(p.y||0)*u+.93+u*1.13+h*(.72+.39*jitter(i+32)),z,
           sx*.035,.137,sz*.035,ice,1.48*(1-t/.134))
       }
     }
     // Jagged arcs crawl across the roof and earth at opposite wheels.
     for(let j=0;j<3;j++){
       const along=(j-1)*1.32+.31*jitter(j)
       for(let i=0;i<=16;i++){
         const u=i/16
         const lateral=2.56*(u-.5)+.11*jitter(i+27*j)
         const y=.088+2.04*(1-(u*2-1)**4)+.16*jitter(i+14*j)
         strip(!i,p.x+sz*along+sx*lateral,(p.y||0)+y,p.z-sx*along+sz*lateral,
           sx*.076,.12,sz*.076,j===1?white:ice,intensity)
       }
     }
     for(let j=0;j<14;j++){
       const dir=j*2.399+k,fromRoof=j%3===0
       for(let i=0;i<2;i++){
         const u=Math.max(0,t-i*.037)
         const span=(fromRoof?.51:1.01)+u*(2+j%6)
         const h=(fromRoof?1.92:.14)+u*(2+j%4)-12*u*u
         strip(!i,p.x+span*Math.cos(dir),(p.y||0)+h,p.z+span*Math.sin(dir),
           sx*.036,.045,sz*.036,j%2?ice:gold,intensity*1.6)
       }
     }
   }
   geometry.setDrawRange(0,count)
   for(const attr of [points,colors,indices]){
     attr.clearUpdateRanges()
     attr.addUpdateRange(0,attr===indices?count:cursor*3)
     attr.needsUpdate=true
   }
   mesh.visible=count>0
 }
}
