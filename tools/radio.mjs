// Owner-only utility. Never package the local .env.radio file with the site.
import {createInterface} from 'node:readline/promises'
import {stdin,stdout} from 'node:process'
import {tracks,playlistId,validOrder} from '../src/playlist.js'

function stationEndpoint(value){
 const url=URL.parse(value)
 if(!url||url.protocol!=='https:'||url.origin!==value)
   throw Error('Set RADIO_ORIGIN in .env.radio to the exact HTTPS origin without a trailing slash.')
 return new URL('/api/radio',url)
}
async function request(endpoint,options={}){
 const response=await fetch(endpoint,{...options,redirect:'error',signal:AbortSignal.timeout(15000)})
 if(!response.ok)throw Error('Station returned HTTP '+response.status)
 return response.json()
}
function show({order,youtube}){
 console.log('Race order  '+order.map(n=>tracks[n-1].title).join(' → '))
 console.log('YouTube     '+(youtube?'https://www.youtube.com/playlist?list='+youtube:'No featured playlist'))
}
async function run(){
 const endpoint=stationEndpoint(process.env.RADIO_ORIGIN)
 console.log('Station     '+endpoint.origin)
 const current=await request(endpoint)
 show(current)
 if(process.argv.includes('--show'))return
 const key=process.env.RADIO_KEY
 if(!/^[a-f0-9]{64}$/.test(key||''))throw Error('Missing owner key in .env.radio')
 const ui=createInterface({input:stdin,output:stdout})
 try{
   tracks.forEach((s,i)=>console.log((i+1)+'  '+s.title))
   const answer=(await ui.question('Race order, e.g. 3,1,2 (Enter keeps current)  ')).trim()
   const order=answer?answer.split(',').map(Number):current.order
   if(!validOrder(order))throw Error('Choose at least one track, with no duplicates.')
   const link=(await ui.question('Featured YouTube playlist URL (Enter keeps current, - clears)  ')).trim()
   const youtube=link==='-'?'':link?playlistId(link):current.youtube
   if(link&&link!=='-'&&!youtube)throw Error('Paste a public YouTube playlist URL with a list ID.')
   show({order,youtube})
   if((await ui.question('Apply these defaults to '+endpoint.origin+'? [y/N]  ')).trim().toLowerCase()!=='y')return
   const result=await request(endpoint,{method:'PUT',headers:{'content-type':'application/json',authorization:'Bearer '+key},body:JSON.stringify({order,youtube})})
   console.log('Saved for everyone on the next page load.')
   show(result)
 }finally{ui.close()}
}
run().catch(error=>{console.error(error.message);process.exitCode=1})
