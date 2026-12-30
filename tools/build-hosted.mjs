import {build} from 'esbuild'
import {cp,mkdir,readFile,writeFile,rm} from 'node:fs/promises'
// Sites can serve index.html directly from its asset cache. Both the
// cached page and the Worker's embedded copy must expose direct play.
const index='dist/client/index.html'
const page=await readFile(index,'utf8')
// Save only the static solo menu for offline use. Never cache a response
// containing live radio configuration, credentials or browser challenges.
// JSON also keeps the host from rewriting .html to a different URL.
const html=page.replace('</head>','<meta name="offline-menu" content="1"></head>')
await writeFile('dist/client/offline.json',JSON.stringify({html}))
if(!page.includes('name="race-direct"'))
 await writeFile(index,page.replace('</head>','<meta name="race-direct" content="1"></head>'))
await build({
 entryPoints:['server/worker.js'],
 outfile:'dist/server/index.js',format:'esm',target:'es2022',
 bundle:true,minify:true,loader:{'.bin':'binary','.html':'text'}
})
// GitHub checkouts have no Sites identity. Never carry one over from a prior build.
await rm('dist/.openai',{recursive:true,force:true})
await mkdir('dist/.openai',{recursive:true})
try{
 await cp('.openai/hosting.json','dist/.openai/hosting.json')
}catch(error){
 if(error.code!=='ENOENT')throw error
}
await cp('drizzle','dist/.openai/drizzle',{recursive:true})
