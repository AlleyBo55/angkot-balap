// From kalimalang: node tools/hunyuan/bundle-viewer.mjs play/Hunyuan
// This inspection page is a local deliverable, outside the public build.
import {build} from 'esbuild'
import {open,readFile,readdir,rename,rm} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {dirname,join,resolve} from 'node:path'

const dir=dirname(fileURLToPath(import.meta.url))
const root=resolve(dir,'../..')
const input=resolve(process.argv[2]||join(root,'play/Hunyuan'))
const output=join(input,'Fleet.html')
const priority=['JAK06','JAK22','K02']
const rank=id=>priority.includes(id)?priority.indexOf(id):priority.length
const assets=(await readdir(input)).filter(n=>n.toLowerCase().endsWith('.glb'))
  .map(file=>({file,id:file.slice(0,-4)})).sort((a,b)=>rank(a.id)-rank(b.id)||a.id.localeCompare(b.id,'en',{numeric:true}))
if(!assets.length)throw Error('No GLB files in '+input)

const js=await build({entryPoints:[join(dir,'viewer.js')],write:false,platform:'browser',target:'es2022',bundle:true,minify:true,format:'iife'})
let html=await readFile(join(dir,'viewer.html'),'utf8')
for(const [key,file] of Object.entries({
  'BODY':'node_modules/@fontsource/barlow/files/barlow-latin-700-normal.woff2',
  'DISPLAY':'node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-800-italic.woff2',
  'LOGO':'public/art/logo.svg'
}))html=html.replace('@'+key+'@',(await readFile(join(root,file))).toString('base64'))

const tmp=output+'.tmp'
const page=await open(tmp,'w')
try{
 await page.writeFile(html)
 for(const {id,file} of assets){
   const glb=await readFile(join(input,file))
   const check=(ok,reason)=>{if(!ok)throw new Error(file+' — '+reason)}
   check(glb.length>20&&glb.toString('ascii',0,4)==='glTF'&&glb.readUInt32LE(4)===2&&glb.readUInt32LE(8)===glb.length,'Invalid GLB 2.0 header')
   const json=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)))
   check([...(json.buffers||[]),...(json.images||[])].every(a=>!a.uri||a.uri.startsWith('data:')),'Use embedded buffers and textures for offline viewing')
   check(json.meshes?.length===1&&json.meshes[0].primitives?.length===1&&(json.meshes[0].primitives[0].mode??4)===4,'Expected one triangle mesh with one material')
   const mat=json.materials[json.meshes[0].primitives[0].material],pbr=mat.pbrMetallicRoughness
   const layers=[pbr?.baseColorTexture,mat.normalTexture,pbr?.metallicRoughnessTexture]
   check(layers.every(t=>json.images[json.textures[t?.index]?.source]?.bufferView!=null),'Missing embedded PBR image')
   check(new Set(layers.map(t=>t.index)).size===3&&mat.occlusionTexture?.index===layers[2].index,'Expected a shared ORM texture')
   // Only the selected vehicle is decoded in the browser. Stream each
   // asset into the page separately to bound peak packaging memory.
   await page.writeFile('<script type="application/octet-stream" data-car="'+encodeURIComponent(id)+'">'+glb.toString('base64')+'</script>\n')
 }
 for(const file of ['three/LICENSE','@fontsource/barlow/LICENSE','@fontsource/barlow-condensed/LICENSE']){
   const notice=await readFile(join(root,'node_modules',file),'utf8')
   await page.writeFile('<!-- '+file+'\n'+notice.replaceAll('-->','-- >')+' -->\n')
 }
 await page.writeFile('<script>'+js.outputFiles[0].text.replace(/<\/script/ig,'<\\/script')+'</script>\n</body></html>\n')
 await page.close()
 await rename(tmp,output)
 console.log('Built '+output+' with '+assets.length+' vehicles')
}catch(e){
 await page.close()
 await rm(tmp,{force:true})
 throw e
}
