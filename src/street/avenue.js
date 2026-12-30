import * as T from 'three'
// Source frame 766637622, photographed northbound near RS Mitra Keluarga.
// Use the existing panorama. A thin overcast veil flattens cloud contrast.
export function daylight(air,horizon,sun,scene){
 if(air.night)return
 const compile=horizon.material.onBeforeCompile
 horizon.material.customProgramCacheKey=()=>'yani-day-sky'
 horizon.material.onBeforeCompile=shader=>{
   compile(shader)
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     outgoingLight=mix(outgoingLight,vec3(.814,.936,1.12),.74)*1.23;
     #include <opaque_fragment>
   `)
 }
 scene.fog.density=.00289
 scene.fog.color.setHex(0xdbe5eb)
 const fill=scene.children.find(o=>o.isHemisphereLight)
 fill.color.setHex(0xdeeeff);fill.intensity=1.85
 sun.intensity=1.48
}

// Photo 766637622 shows dusty rose end walls and almost white ward bays.
// Work on a private copy of this hospital's swatches only.
export function hospital(group){
 const wing=group.getObjectByName('MitraBekasi')
 if(!wing)return
 wing.geometry=wing.geometry.clone()
 const c=wing.geometry.attributes.color
 for(let i=0;i<c.count;i++){
   const r=c.getX(i),g=c.getY(i),b=c.getZ(i)
   if(r>g*1.47&&r>.28){
     if(g<.12)c.setXYZ(i,.376,.203,.213)
     else c.setXYZ(i,.551,.43,.416)
   }else if(r>.66&&g>.53)c.setXYZ(i,.783,.751,.726)
   else if(b>r*1.4&&g>r*1.3)c.setXYZ(i,.131,.33,.35)
 }
 const panes=wing.parent.getObjectByName('Glazing')
 if(panes)panes.material.color.multiplyScalar(1.14)
}

// Broader crowns by the hospital dropoff and over the opposite pavement.
// Reuse the same Mahoni geometry, leaf atlas and tint as the race street.
export function planting(group,road,start){
 const trees=[[1682,-10.45,1.23,.66],[1690,-10.65,1.25,.71],[1702,-11.12,1.19,.77],
              [1676,19.66,1.31,1.06],[1691,19.38,1.21,.89],[1720,19.78,1.41,1.12]]
 const sites=trees.filter(([d])=>d>=start&&d<start+120)
 if(!sites.length)return
 const matrix=new T.Matrix4()
 // Near-side curved lights between the hospital entrance and the footbridge.
 if(start===1680){
   const lamp=group.getObjectByName('Lamp')
   if(lamp){
     const extra=new T.InstancedMesh(lamp.geometry,lamp.material,2)
     extra.name='Mitra lighting'
     for(const [i,s] of [1684,1706].entries()){
       const p=road.at(s,-7.88)
       matrix.makeRotationY(-p.a-Math.PI/2).setPosition(p.x,.045,p.z)
       extra.setMatrixAt(i,matrix)
     }
     group.add(extra)
   }
 }
 for(const name of ['Mahoni','Rimbun']){
   const base=group.getObjectByName(name)
   if(!base)continue
   if(start===1560&&base.isInstancedMesh){
     const kerb=road.at(1668,-10.8)
     for(let i=0;i<base.count;i++){
       base.getMatrixAt(i,matrix)
       const d=Math.hypot(matrix.elements[12]-kerb.x,matrix.elements[14]-kerb.z)
       if(d<9.7){
         matrix.scale(new T.Vector3(1.12,.54,1.12))
         base.setMatrixAt(i,matrix)
       }
     }
     base.instanceMatrix.needsUpdate=true
     base.computeBoundingSphere()
   }
   const m=new T.InstancedMesh(base.geometry,base.material,sites.length)
   m.name='Mitra '+name
   for(const [i,[d,x,w,h]] of sites.entries()){
     const point=road.at(d,x)
     matrix.makeRotationY(i*2.43).scale(new T.Vector3(w,h,w)).setPosition(point.x,0,point.z)
     m.setMatrixAt(i,matrix)
     m.setColorAt(i,new T.Color(i%2?'#b2c6bc':'#a4b9b3'))
   }
   group.add(m)
 }
}
