import {build} from 'vite'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {extname} from 'node:path'
import {offlineGuide} from './guide.mjs'
// Bundle the race and assets in one document. File URLs need no dev server.
const bundle=await build({configFile:false,mode:'portable',define:{'import.meta.env.VITE_GOOGLE_MAPS_API_KEY':'undefined','import.meta.env.VITE_GOOGLE_EMBED_API_KEY':'undefined'},build:{
 write:false,assetsInlineLimit:100000,cssCodeSplit:false,modulePreload:false,rollupOptions:{output:{inlineDynamicImports:true}}
}})
const js=bundle.output.find(f=>f.type==='chunk').code
const css=bundle.output.find(f=>f.fileName.endsWith('.css')).source
let html=bundle.output.find(f=>f.fileName==='index.html').source.toString()
html=html.replace('href="/panduan/"','href="./Panduan.html"')
 .replace(/<meta property="og:image"[^>]*>/,'')
 .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/,'')
html=html.replace(/<link rel="(?:manifest|apple-touch-icon)"[^>]*>/g,'')
html=html.replace(/<script type="module"[^>]*><\/script>/,'').replace(/<link rel="stylesheet"[^>]*>/,'').replace(/<link rel="preload"[^>]*>/,'')
html=html.replace('</head>',()=>'<style>'+css+'</style></head>').replace('</body>',()=>'<script type="module">'+js.replaceAll('</script','<\\/script')+'</script></body>')
for(const url of new Set(html.match(/\/(?:art\/[\w-]+\.(?:webp|svg|jpg|png)|radio\/[\w-]+\.mp3|icon\.svg|roads\.bin)/g))){
 const mime={'.mp3':'audio/mpeg','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.bin':'application/octet-stream'}[extname(url)]
 const buf=await readFile('public'+url)
 html=html.replaceAll(url,()=>'data:'+mime+';base64,'+buf.toString('base64'))
}
const notice=await readFile('public/NOTICE.txt','utf8')
html=html.replace('</body>',()=>'<!--'+notice.replaceAll('-->','-- >')+'--></body>')
if(/\/radio\/[\w-]+\.mp3/.test(html))throw Error('Missing race music')
if(/\/art\/[\w-]+\.\w+/.test(html))throw Error('Missing local artwork')
if(/(?:src|href)="\/(?:assets|art)\//.test(html))throw Error('Unbundled media')
await mkdir('play',{recursive:true})
await writeFile('play/Panduan.html',offlineGuide().replaceAll("url('/art/midnight.jpg')",'none'))
await writeFile('play/Angkot-Balap.html',html)
console.log('Playable offline document',html.length,'bytes')
