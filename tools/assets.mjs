// Restore the published runtime files only. No authentication or build step required.
import {createHash} from 'node:crypto'
import {mkdir,lstat,open,readFile,unlink} from 'node:fs/promises'
import {dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import assets from '../assets.lock.json' with {type:'json'}

const base=fileURLToPath(new URL('../public/',import.meta.url))
const origin='https://angkot-balap-kalimalang.airyoasis16384.chatgpt.site/'
const [source,...extra]=process.argv.slice(2)
const check=source==='--check'
if(extra.length||(!check&&source?.startsWith('-')))throw Error('Usage: npm run assets [-- /path/to/public | --check]')
const sha256=data=>createHash('sha256').update(data).digest('hex')
const queue=Object.entries(assets)
const count=queue.length
let added=0,failed=0

async function stat(path){
 try{return await lstat(path)}catch(error){if(error.code!=='ENOENT')throw error}
}
async function download(name){
 for(let attempt=0;;attempt++){
  try{
   const res=await fetch(new URL(name,origin),{redirect:'error',credentials:'omit',signal:AbortSignal.timeout(30000)})
   if(!res.ok){
    await res.body?.cancel()
    throw Error('HTTP '+res.status)
   }
   const chunks=[]
   let size=0
   for await(const chunk of res.body){
    size+=chunk.length
    if(size>16*1024*1024)throw Error('File exceeds 16 MiB')
    chunks.push(chunk)
   }
   return Buffer.concat(chunks)
  }catch(error){
   if(attempt===2)throw error
   await new Promise(done=>setTimeout(done,500*(attempt+1)))
  }
 }
}
async function restore(name,digest){
 if(!/^(?:roads\.bin|[\w-]+\.png|art\/[\w-]+\.(?:jpg|webp|png)|radio\/[\w-]+\.mp3)$/.test(name)||
    !/^[\da-f]{64}$/.test(digest))throw Error('Invalid asset lock entry')
 const path=resolve(base,name)
 for(const dir of new Set([resolve(base),dirname(path)])){
  const info=await stat(dir)
  if(info&&!info.isDirectory())throw Error('Unsafe asset directory')
  if(!check&&!info)await mkdir(dir,{recursive:true})
 }
 const info=await stat(path)
 if(info){
  if(!info.isFile()||sha256(await readFile(path))!==digest)throw Error('Local file differs. Move it aside before restoring.')
  return
 }
 if(check)throw Error('Missing')
 const bytes=source?await readFile(resolve(source,name)):await download(name)
 if(sha256(bytes)!==digest)throw Error('SHA-256 mismatch. Check the source version.')
 const file=await open(path,'wx')
 try{await file.writeFile(bytes)}
 catch(error){await unlink(path).catch(()=>{});throw error}
 finally{await file.close()}
 added++
}
async function worker(){
 while(queue.length){
  const [name,digest]=queue.shift()
  try{await restore(name,digest)}
  catch(error){failed++;console.error(name+' — '+error.message)}
 }
}
await Promise.all(Array.from({length:4},worker))
console.log((count-failed)+'/'+count+' verified, '+added+' restored')
if(failed)process.exitCode=1
