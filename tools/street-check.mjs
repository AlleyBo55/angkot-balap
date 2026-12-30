// From kalimalang, after running node tools/street-build.mjs. Use the
// project's existing Playwright installation. No server or live API.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--use-angle=metal','--mute-audio']})
try{
 const page=await browser.newPage({viewport:{width:1104,height:632},deviceScaleFactor:1})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))})
 const url=pathToFileURL('play/Ahmad-Yani.html').href
 await page.goto(url+'?inspect&day&m=1494')
 await page.waitForFunction(()=>!!window.streetTest)
 const rows=await page.evaluate(async()=>{
   const {scene,renderer,camera,lensFX,driver,traffic,T,streetFinish,quality,cars,van,r,prepareFleet,finishTextures}=streetTest
   await prepareFleet(cars.map((_,car)=>({car})),async()=>{})
   const fleet=cars.map((car,i)=>[car.id,van(car,true,{tier:quality.tier,player:true,climate:quality.climate}),i])
   const shell=m=>m.children.find(o=>o.material===m.userData.paint)
   const originals=fleet.map(([,m])=>shell(m).geometry.attributes.position.array.slice())
   for(const [,m,i] of fleet){
     m.userData.surface=streetFinish(m,i,quality,true)
     m.visible=false;scene.add(m)
   }
   for(let i=0;i<9;i++)fleet.push(['T'+i,traffic[r.traffic.findIndex(q=>q.type===i)]])
   await finishTextures(()=>{})
   driver.visible=false
   for(const m of traffic)m.visible=false
   const canvas=document.createElement('canvas')
   canvas.width=renderer.domElement.width;canvas.height=renderer.domElement.height
   const ctx=canvas.getContext('2d',{willReadFrequently:true})
   function capture(){
     lensFX.draw(scene,camera)
     ctx.drawImage(renderer.domElement,0,0)
     return ctx.getImageData(0,0,canvas.width,canvas.height).data
   }
   return fleet.map(([id,m,index])=>{
     m.visible=true
     const data=shell(m).geometry.attributes.position.array
     const unchanged=index==null||data.every((v,j)=>v===originals[index][j])
     const clouds=[]
     m.traverse(o=>{if(o.name==='Surface deposits')clouds.push(o)})
     m.userData.surface(0)
     m.position.copy(driver.position);m.rotation.copy(driver.rotation)
     camera.position.copy(m.position).add(new T.Vector3(-4.43,2.07,5.24).multiplyScalar(m.name.includes('Canter')?1.37:1).applyQuaternion(m.quaternion))
     camera.fov=26;camera.lookAt(m.position.x,.93,m.position.z);camera.updateProjectionMatrix();camera.updateMatrixWorld()
     for(const c of clouds)c.visible=false
     const a=capture()
     for(const c of clouds)c.visible=true
     const b=capture()
     let changed=0
     for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])changed++
     m.visible=false
     return {id,unchanged,changed,clouds:clouds.length,trim:!!m.getObjectByName('Rolled arch returns')}
   })
 })
 assert.equal(rows.length,22)
 for(const row of rows)assert.ok(row.unchanged&&row.changed>0&&row.clouds>0&&row.trim,JSON.stringify(row))
 console.table(rows)
 await page.goto(url+'?stats')
 await page.waitForSelector('#status',{state:'hidden'})
 await page.keyboard.down('w')
 await page.waitForFunction(()=>+document.getElementById('speed').textContent>=32)
 await page.keyboard.up('w')
 await page.keyboard.down('ArrowDown')
 await page.waitForFunction(()=>+document.getElementById('speed').textContent===0)
 await page.keyboard.up('ArrowDown')
 await page.keyboard.press('p')
 assert.equal(await page.locator('#hold').textContent(),'Resume')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
