import routes from './sideRoads.json' with {type:'json'}

// d is the intersection with the shoulder, not the centre of the road.
// Subsequent pairs are offsets along and across the approach in metres.
export function sideRoads(road,key,street,props){
 const mouths=[]
 const start=key*120
 for(const path of routes[road.key]||[]){
   const [d,side,width]=path
   if(d<start-30)continue
   if(d>start+150)break
   const half=width/2
   // An oblique branch cuts a wider opening in the guardrail.
   const radius=half*Math.hypot(path[3],path[4])/Math.abs(path[4])
   mouths.push([d,side,radius])
   if(d<start||d>=start+120)continue
   const p=road.at(d,side*7.36),u=Math.cos(p.a),v=Math.sin(p.a)
   const y=.008+(d%5)*.00076
   street.set()
   props.set()
   let a=0,b=0
   const mouth=(k,h)=>{const m=road.at(d-k*side*radius,side*7.36);return [m.x,h,m.z]}
   let left=mouth(-1,y),right=mouth(1,y)
   for(let j=3;j<path.length;j+=2){
     const c=path[j],e=path[j+1],len=Math.hypot(c-a,e-b)
     const dx=(c-a)/len,dz=(e-b)/len
     const point=(k,t=1,h=y)=>{
       const i=a+(c-a)*t-dz*k,r=b+(e-b)*t+dx*k
       return [p.x+u*i-v*r,h,p.z+v*i+u*r]
     }
     const endLeft=point(-half),endRight=point(half)
     street.quad(left,right,endRight,endLeft,'#d2c7b6',1.26,[0,0,width/5,len/5])
     for(const [m,n] of [[left,endLeft],[right,endRight]]){
       props.quad(m,n,[n[0],-1.1,n[2]],[m[0],-1.1,m[2]],'#706554')
     }
     // Only the wider two-way approaches get a dashed centre line.
     if(width>=7)for(let i=2;i+2.8<len;i+=9){
       const mark=(w,l)=>point(w,l/len,y+.009)
       props.quad(mark(-.07,i),mark(.07,i),mark(.07,i+2.8),mark(-.07,i+2.8),'#dfdcc9',.94)
     }
     left=endLeft;right=endRight;a=c;b=e
   }
 }
 return (d,s,pad=2)=>mouths.some(([m,side,r])=>side===s&&Math.abs(d-m)<r+pad)
}
