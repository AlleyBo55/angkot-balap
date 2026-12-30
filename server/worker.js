import {withStation,radioApi} from './radio.js'
import {verifier} from './verification.js'
import {hostedBoard} from './hosted.js'
import {signalDuel} from './signaling.js'
import bytes from '../public/roads.bin'
import page from '../dist/client/index.html'

let checks
async function serve(request,env){
 const {pathname}=new URL(request.url)
 if(pathname==='/api/radio')return radioApi(request,env)
 if(pathname==='/api/duel')return signalDuel(request,env.DB)
 if(pathname==='/api/leaderboard'||pathname==='/api/start'){
   checks??=verifier(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
   return hostedBoard(request,env.DB,checks)
 }
 if(pathname==='/'||pathname==='/index.html'){
   return new Response(await withStation(page,env.DB),{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-cache'}})
 }
 return env.ASSETS?.fetch(request)??new Response('Not found',{status:404})
}
export default {
 async fetch(request,env){
   const response=await serve(request,env)
   const result=new Response(response.body,response)
   result.headers.set('X-Content-Type-Options','nosniff')
   result.headers.set('Referrer-Policy','strict-origin-when-cross-origin')
   result.headers.set('Permissions-Policy','camera=(), microphone=(), geolocation=()')
   return result
 }
}
