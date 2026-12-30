import {tracks,playlistId,validOrder} from '../src/playlist.js'

const fallback={order:tracks.map((_,i)=>i+1),youtube:''}
const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store'}})

export async function currentStation(db){
 const row=await db.prepare('SELECT song_order, playlist FROM angkot_radio WHERE id=?').bind(1).first()
 if(!row)return fallback
 const order=row.song_order.split(',').map(Number)
 return {order:validOrder(order)?order:fallback.order,youtube:playlistId(row.playlist)}
}

export async function withStation(page,db){
 // The player never contacts the owner API to start a race. Only numeric
 // indices and the validated YouTube ID may appear in the public markup.
 try{
   const {order,youtube}=await currentStation(db)
   return page.replace('</head>','<meta name="race-radio" content="'+order.join(',')+'|'+youtube+'"></head>')
 }catch{return page}
}

export async function radioApi(request,env){
 if(request.method==='GET')return json(await currentStation(env.DB))
 if(request.method!=='PUT')return json({error:'Use GET or PUT.'},405)
 const origin=request.headers.get('origin')
 if(origin&&origin!==new URL(request.url).origin)return json({error:'Invalid origin.'},403)
 const key=request.headers.get('authorization')?.match(/^Bearer ([0-9a-f]{64})$/)?.[1]
 if(!key||!env.RADIO_KEY_HASH)return json({error:'Owner key required.'},403)
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key))
 const fingerprint=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')
 if(fingerprint!==env.RADIO_KEY_HASH)return json({error:'Owner key required.'},403)
 if(!request.headers.get('content-type')?.startsWith('application/json')||
    !(Number(request.headers.get('content-length'))>0)||Number(request.headers.get('content-length'))>1024)return json({error:'Invalid station request.'},400)
 const body=await request.json().catch(()=>null)
 const {order,youtube}=body??{}
 if(!validOrder(order)||typeof youtube!=='string'||playlistId(youtube)!==youtube)return json({error:'Invalid order or playlist.'},400)
 await env.DB.prepare('INSERT INTO angkot_radio (id,song_order,playlist) VALUES (1,?,?) ON CONFLICT(id) DO UPDATE SET song_order=excluded.song_order,playlist=excluded.playlist')
   .bind(order.join(','),youtube).run()
 return json({order,youtube})
}
