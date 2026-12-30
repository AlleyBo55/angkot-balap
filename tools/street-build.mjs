// Independent offline edition. The ranked client, leaderboard and portable
// race package keep their own entry points and output folders.
import {build} from 'esbuild'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {extname} from 'node:path'
const bundle=await build({entryPoints:['src/street/main.js'],bundle:true,format:'esm',target:'es2022',minify:true,write:false})
let html=await readFile('street.html','utf8')
const js=bundle.outputFiles[0].text.replaceAll('</script','<\\/script')
html=html.replace('<script type="module" src="/src/street/main.js"></script>',()=>'<script type="module">'+js+'</script>')
for(const path of new Set(html.match(/\/art\/[\w-]+\.(?:webp|jpg|png|svg)/g))){
 const type={'.webp':'webp','.jpg':'jpeg','.png':'png','.svg':'svg+xml'}[extname(path)]
 const data=await readFile('public'+path)
 html=html.replaceAll(path,()=> 'data:image/'+type+';base64,'+data.toString('base64'))
}
const theme=await readFile('public/radio/patriot-city.mp3')
html=html.replaceAll('/radio/patriot-city.mp3',()=> 'data:audio/mpeg;base64,'+theme.toString('base64'))
for(const path of ['NOTICE.txt','footprint-license.txt','surface-notices.txt']){
 const credit=await readFile('public/'+path,'utf8').catch(e=>{if(e.code==='ENOENT'&&path==='surface-notices.txt')return '';throw e})
 html=html.replace('</body>',()=>'<!--'+credit.replaceAll('-->','-- >')+'--></body>')
}
html=html.replace('</body>','<!-- Vehicle wear derived from Metal Plate 02, Rob Tuytel, Poly Haven, CC0. https://polyhaven.com/a/metal_plate_02 --></body>')
await mkdir('play',{recursive:true})
await writeFile('play/Ahmad-Yani.html',html)
console.log('play/Ahmad-Yani.html',Buffer.byteLength(html),'bytes')
