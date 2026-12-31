// Real Van combination lamps run across the loading sill. Keep the stock
// wheel, door and glazing islands, including the lower-detail wheel UVs.
const firstLens=7752,verticesPerLens=88
const bands=[
 // top, bottom on the original sheet, outer/inner distance along bumper
 [307,340,.572,.412], [342,361,.412,.282], [363,429,.282,0]
]
function fitLamps({paint,hardware},body,detailed){
 const {position,uv,color}=paint.attributes
 // Never rewrite unrelated vertices if a later Blender export repacks
 // the lamp grids or trim. Both detail levels share the same prefix.
 const trim=hardware.attributes.position
 if(Math.round(uv.getX(firstLens)*1254)!==45||Math.round(uv.getX(firstLens+264)*1254)!==582||
    trim.getX(1825)>-.80||trim.getX(2662)<.72||Math.abs(trim.getX(2663))>.26)return
 const normals=new Float32Array(6*verticesPerLens*3)
 // Bumper profile follows tools/coachlights.py, in the export's local
 // chassis coordinates. Bolt the mirrored lenses around its 146 mm bend.
 for(let i=0;i<6*verticesPerLens;i++){
   const j=i+firstLens,side=Math.sign(position.getX(j))
   const [top,bottom,outer,inner]=bands[Math.floor(i/verticesPerLens)%3]
   const u=uv.getX(j)*1254,v=(1-uv.getY(j))*1254
   const t=Math.round(10*(side<0?(u-45)/41:(582-u)/42))/10
   const s=outer+(inner-outer)*Math.round(7*(v-top)/(bottom-top))/7
   const arc=detailed?Math.max(0,s-.348)/.146:.08+.24*Math.pow(s/.572,7)
   const nx=Math.sin(arc),nz=Math.cos(arc)
   const edge=Math.min(t,1-t,1.5*s,1.5*(.572-s))
   const lip=Math.min(1,Math.max(0,edge*16))
   const height=detailed?.409+.165*(t-.5):.437+.122*(t-.5)
   const proud=.023*lip+.006*Math.sin(Math.PI*t)-.006
   const x=.49+Math.min(.348,s)+(.146+proud)*nx
   const z=2.041+(.146+proud)*nz+.010*Math.max(0,1-s/.348)
   if(detailed)position.setXYZ(j,side*x,height,z)
   else{
     // The legacy combined mesh has no separate bumper. Recess the same
     // lenses into its pressed tail instead of leaving a gap in profile.
     const along=s/.572,dy=height-.43
     const depth=2.107+.4*dy-3*dy*dy-.03*along-.017*along**9
     position.setXYZ(j,side*(.446+.43*along),height,depth+proud)
   }
   uv.setXY(j,(32+204*s/.572)/1254,1-(550+60*(1-t))/1254)
   const light=.83+.25*lip
   if(i%264<88)color.setXYZ(j,light*1.66,light*.52,light*.07)
   else color.setXYZ(j,light,light,light)
   const slope=.16*(2*t-1),length=Math.hypot(1,slope)
   normals.set([side*nx/length,slope/length,nz/length],3*i)
 }
 // Omit the two old vertical boots and the asymmetrical reveals.
 // A single continuous shut line follows the full hatch on the sheet.
 const index=hardware.index,indices=index.array
 let end=0
 for(let i=0;i<indices.length;i+=3){
   const a=indices[i]
   if(a>=1825&&a<2663)continue
   indices[end++]=a;indices[end++]=indices[i+1];indices[end++]=indices[i+2]
 }
 hardware.setIndex(new index.constructor(indices.subarray(0,end),1))
 // Lift the grip print to its own UV island, so the stamped panel below
 // receives uninterrupted paint on both sides of the handle.
 for(let j=firstLens+6*verticesPerLens;j<firstLens+6*verticesPerLens+45;j++){
   const u=uv.getX(j)*1254,v=(1-uv.getY(j))*1254
   uv.setXY(j,(262+(u-200)*311/228)/1254,1-(552+(v-341)*54/17)/1254)
 }
 paint.userData.lampNormals=normals
}

function finish(mesh){
 // The normal pack is installed after fitting. Correct only the six
 // relocated panes, once per cached geometry and before the first upload.
 const {attributes,userData}=mesh.geometry
 if(!userData.lampNormals)return
 attributes.normal.array.set(userData.lampNormals,firstLens*3)
 delete userData.lampNormals
}

export const futura={atlas:'/art/futura.webp',mirror:[.02,-1.42],prepare:fitLamps,finish}
