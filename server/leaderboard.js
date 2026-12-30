import pg from 'pg'
import {verify,Invalid,course,presetCourses} from './verify.js'
import {scoreKey,gridEntry,gridTicks} from './verification.js'

export const ddl=`CREATE TABLE IF NOT EXISTS angkot_scores (
 route text NOT NULL, name varchar(20) NOT NULL, driver_key text NOT NULL,
 car smallint NOT NULL CONSTRAINT angkot_vehicle_check CHECK (car BETWEEN 0 AND 12),
 ms integer NOT NULL CHECK (ms>0), place smallint NOT NULL CHECK (place BETWEEN 1 AND 6),
 finished_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(route,driver_key)
);
DO $$
BEGIN
 IF EXISTS (SELECT FROM pg_constraint WHERE conrelid='angkot_scores'::regclass
            AND conname='angkot_scores_car_check') THEN
   ALTER TABLE angkot_scores DROP CONSTRAINT angkot_scores_car_check,
     ADD CONSTRAINT angkot_vehicle_check CHECK (car BETWEEN 0 AND 12);
 END IF;
END $$`
export function leaderboard(connectionString,pool=new pg.Pool({connectionString,max:4,connectionTimeoutMillis:3000,idleTimeoutMillis:10000})){
 pool.on('error',error=>console.error('Leaderboard connection lost',error.code))
 let ready
 const prepare=()=>ready??=pool.query(ddl).catch(e=>{ready=null;throw e})
 // Vite owns a single server process. Keep multiplayer tickets short-lived
 // and bounded here, leaving existing local score tables and solo runs alone.
 const tickets=new Map(),lifetime=35*60000
 function ticketFor(body,start){
   const entry=gridEntry(body,presetCourses),binding=JSON.stringify(entry),now=Date.now()
   if(start){
     for(const [id,issued] of tickets){
       if(tickets.size<512&&now-issued.time<=lifetime)break
       tickets.delete(id)
     }
     const ticket=crypto.randomUUID()
     tickets.set(ticket,{time:now,binding})
     return ticket
   }
   const issued=tickets.get(body.ticket)
   const elapsed=gridTicks(body.run,entry.cars.length)*1000/120
   if(!issued||issued.binding!==binding||now-issued.time>lifetime||now-issued.time+2000<elapsed)
     throw new Invalid('Invalid or expired race ticket. Start a new race.')
   tickets.delete(body.ticket)
 }
 async function board(route,driver=''){
   const {rows}=await pool.query(`WITH ranked AS (
     SELECT name,car,ms,place,driver_key,rank() OVER (ORDER BY ms)::int AS rank,finished_at
     FROM angkot_scores WHERE route=$1)
     SELECT name,car,ms,place,rank,driver_key=$2 AS mine FROM ranked
     WHERE rank<=50 OR driver_key=$2 ORDER BY ms,finished_at,driver_key`,[route,driver])
   return rows
 }
 async function handle(req,res){
   const reply=(status,json)=>{
     res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'})
     res.end(JSON.stringify(json))
   }
   try{
     const url=new URL(req.url,'http://localhost')
     const start=url.pathname==='/api/start'
     if(!start&&url.pathname!=='/api/leaderboard')return reply(404,{error:'Unknown endpoint.'})
     if(req.method==='GET'&&!start){
       const route=course(url.searchParams.get('route'))
       await prepare()
       return reply(200,{rows:await board(scoreKey(route.key,url.searchParams.get('mode'),url.searchParams.get('midnight')==='1'))})
     }
     if(req.method!=='POST')return reply(405,{error:'Use GET or POST.'})
     if(req.headers['content-type']?.split(';')[0]!=='application/json')return reply(415,{error:'Expected JSON.'})
     const chunks=[]
     let size=0
     for await(const chunk of req){
       if((size+=chunk.length)>(start?1024:196608))return reply(413,{error:'Race recording is too large.'})
       chunks.push(chunk)
     }
     let input
     try{input=JSON.parse(Buffer.concat(chunks).toString())}
     catch{throw new Invalid('Invalid recording.')}
     if(input?.mode==='multiplayer'){
       const ticket=ticketFor(input,start)
       if(start)return reply(200,{ticket})
     }else if(start)return reply(404,{error:'Unknown endpoint.'})
     const {name,route:key,car,ms,place}=verify(input)
     const route=scoreKey(key,input.mode,input.midnight)
     const driver=name.toLowerCase()
     await prepare()
     const result=await pool.query(`INSERT INTO angkot_scores (route,name,driver_key,car,ms,place)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (route,driver_key) DO UPDATE SET name=EXCLUDED.name,car=EXCLUDED.car,
         ms=EXCLUDED.ms,place=EXCLUDED.place,finished_at=now()
       WHERE EXCLUDED.ms<angkot_scores.ms`,[route,name,driver,car,ms,place])
     return reply(200,{saved:!!result.rowCount,rows:await board(route,driver)})
   }catch(e){
     if(e instanceof Invalid)return reply(400,{error:e.message})
     console.error('Leaderboard unavailable',e.code||e.name)
     reply(503,{error:'Leaderboard unavailable. Check the database and try again.'})
   }
 }
 return {handle,close:()=>pool.end()}
}
