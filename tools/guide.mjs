import {readFileSync} from 'node:fs'
import {guideData} from './guide-data.mjs'
import {presetCourses} from '../server/verify.js'
import places from '../src/places.json' with {type:'json'}

const {angkots,courses,sources}=guideData
const css=readFileSync(new URL('./guide.css',import.meta.url),'utf8')
const origin=new URL(JSON.parse(readFileSync(new URL('../public/manifest.webmanifest',import.meta.url))).related_applications[0].id).origin
const esc=value=>String(value).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const data=value=>JSON.stringify(value).replaceAll('<','\\u003c')
const slug=c=>c.name.toLowerCase().replaceAll(' ','-')
const race=c=>'/panduan/'+slug(c)+'/'
const fleet='/panduan/angkot-bekasi/'
const distance=km=>km.toFixed(2).replace('.',',')+' km'
const tagline='Pilih angkot, kenali jalur balap di Bekasi, lalu coba langsung di Angkot Balap.'
const intro=`<p>Mulai dari Jatibening, lewati Jembatan Caman dan ikuti kanal sampai simpang BCP. Di <strong>Kalimalang Sprint</strong>, kamu bisa mencoba balapan Kalimalang malam hari dengan pantulan lampu di aspal basah.</p>`
const note='Nama dan kode trayek mengacu pada catatan angkutan umum. Jalan dan tempat yang tercantum hanya mencakup bagian yang dapat ditelusuri. Jalur, pemberhentian, dan armada bisa berubah. Cek kembali ke operator sebelum bepergian.'
function layout(path,title,description,content,list,offline=false){
 const url=origin+path
 const game=offline?'./Angkot-Balap.html':'/'
 const metadata=offline?'<meta name="robots" content="noindex">':`<link rel="canonical" href="${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:locale" content="id_ID"><meta property="og:type" content="website">
<meta property="og:url" content="${url}"><meta property="og:site_name" content="Angkot Balap">
<meta property="og:image" content="${origin}/art/midnight.jpg"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/icon.svg">
<script type="application/ld+json">${data({
  '@context':'https://schema.org','@type':list?'CollectionPage':'WebPage',
  name:title,description,url,inLanguage:'id',about:{'@type':'VideoGame',name:'Angkot Balap',url:origin+'/'},
  ...(list?{mainEntity:{'@type':'ItemList',itemListElement:list.map(([name,href],i)=>({'@type':'ListItem',position:i+1,name,url:origin+href}))}}:{}),
  breadcrumb:{'@type':'BreadcrumbList',itemListElement:[['Angkot Balap','/'],['Panduan','/panduan/'],...(path==='/panduan/'?[]:[[title,path]])].map(([name,href],i)=>({'@type':'ListItem',position:i+1,name,item:origin+href}))}
})}</script>`
 return `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title><meta name="description" content="${esc(description)}">${metadata}
<style>${css}</style></head><body>
<header><a class="brand" href="${game}">Angkot <span>Balap</span></a><nav><a href="${offline?'#lintasan':'/panduan/'}">Lintasan</a><a href="${offline?'#angkot':fleet}">Trayek</a><a class="cta" href="${game}">Main ↗</a></nav></header>
<main>${content}</main>
<footer>Angkot Balap · Bekasi &nbsp; / &nbsp; <a href="https://www.openstreetmap.org/copyright">© Kontributor OpenStreetMap</a></footer></body></html>`
}
function lineArt(index){
 const {points}=presetCourses[index]
 const x=points.map(p=>p[0]),y=points.map(p=>p[1])
 const l=Math.min(...x),r=Math.max(...x),t=Math.min(...y),b=Math.max(...y)
 const scale=Math.min(286/(r-l),116/(b-t))
 const line=points.map(([x,y])=>[160+(x-(l+r)*.5)*scale,75+(y-(t+b)*.5)*scale].map(v=>v.toFixed(1)))
 const dot=([u,v],color)=>`<circle cx="${u}" cy="${v}" fill="${color}" r="5.4"/>`
 return `<svg class="trace" viewBox="0 0 320 150" aria-label="Lintasan ${esc(courses[index].name)}" role="img"><polyline points="${line.join(' ')}"/>${dot(line[0],'#fff')}${dot(line.at(-1),'#ff6533')}</svg>`
}
const cards=offline=>courses.map((c,i)=>`<a href="${offline?'#'+slug(c):race(c)}">${lineArt(i)}<span>${distance(c.km)}</span><b>${esc(c.name)} ↗</b></a>`).join('')
const angkotList=game=>`<section id="angkot"><small>Garasi / 13 pilihan</small><h2>Angkot Bekasi dan sekitarnya</h2>
<p>Pilih kode untuk membuka detail trayek. Di dalam game, setiap angkot bisa digunakan di semua lintasan, terlepas dari rute angkutan umumnya.</p>
<nav class="jump">${angkots.map(a=>`<a href="#${a.id}">${a.id}</a>`).join('')}</nav>
${angkots.map(a=>`<article id="${a.id}"><div><small>${esc(a.model)}</small><h3><span>${a.id}</span> · ${esc(a.name)}</h3>
<p>${esc(a.route)}</p>
${a.streets.length?`<p><strong>Jalan yang dilalui</strong> &nbsp; ${esc(a.streets.join(', '))}</p>`:'<p>Rincian jalan untuk kedua ujung trayek ini belum terverifikasi.</p>'}
${a.landmarks.length?`<p><strong>Patokan</strong> &nbsp; ${esc(a.landmarks.join(', '))}</p>`:''}</div>
<a class="link" href="${game}?garage&amp;car=${a.id}&amp;cabin">Lihat kabin ${a.id} ↗</a></article>`).join('')}
<p>${note}</p><details><summary>Sumber trayek dan peta</summary><ul>${sources.map(s=>`<li><a href="${esc(s.url)}">${esc(s.title)}</a></li>`).join('')}</ul></details></section>`

function track(c,i,game='/'){
 const name=esc(c.name),course=esc(c.key),route=presetCourses[i]
 const mapped=places[c.key]||[]
 const stops=c.landmarks.map(name=>({name,d:mapped.find(p=>p.name===name)?.d})).sort((a,b)=>a.d-b.d)
 const mode=c.key==='japek-express'?'1':'0'
 const seen=new Set(c.landmarks)
 const more=mapped.filter(p=>{
   if(!p.name||seen.has(p.name)||p.d<0||p.d>route.length)return false
   seen.add(p.name)
   return true
 }).sort((a,b)=>a.d-b.d)
 const stop=({name,d})=>Number.isFinite(d)?
 `<li><span>${distance(d/1000)}</span><a href="${game}?preview&amp;midnight=0&amp;course=${course}&amp;m=${Math.max(0,Math.round(d-30))}">${esc(name)} ↗</a></li>`:
 `<li>${esc(name)}</li>`
 return `<section id="${slug(c)}"><div class="grid">
 <div><small>Lintasan ${String(i+1).padStart(2,'0')} / ${distance(c.km)}</small>
 <h2>${name}</h2><p>${esc(c.description)}</p>
 <a class="cta" href="${game}?course=${course}&amp;midnight=${mode}">Pilih lintasan ↗</a> <a class="link" href="${game}?preview&amp;course=${course}&amp;midnight=0&amp;weather=night-rain">Lihat saat hujan ↗</a></div>
 <figure>${lineArt(i)}<figcaption>${esc(route.start)} → ${route.closed?'Satu putaran':esc(route.end)}</figcaption></figure></div>
 <h3>Jalan di lintasan</h3><p>${esc(c.streets.join(' · '))}</p>
 <h3>Patokan sepanjang rute</h3>
 <ul class="stops">${stops.map(stop).join('')}</ul>
 ${more.length?`<details><summary>${more.length} titik lain di peta lintasan</summary><ul class="stops">${more.map(stop).join('')}</ul></details>`:''}
 ${mapped.length?'<p>Jarak dihitung dari garis start dalam game. Pilih patokan untuk melihat jalannya dari sekitar 30 meter sebelum titik itu.</p>':''}
 ${c.key==='kalimalang'?`<h3>Balapan di Kalimalang malam hari</h3><p>Aktifkan Midnight Race di menu utama untuk bermain dengan turbo. Untuk melihat lampu jalan di permukaan basah, matikan Midnight Race dan pilih Night rain di Settings.</p><a class="link" href="${game}?course=kalimalang&amp;midnight=1">Main Kalimalang malam ↗</a>`:''}
 ${c.key==='bekasi-kota'?`<h3>Flyover K.H. Noer Ali</h3><p>Setelah Stadion Patriot, tanjakan mengarah ke jembatan Summarecon di atas jalur kereta. Coba cuaca Tornado storm untuk melihat pusaran dari dek.</p><a class="link" href="${game}?preview&amp;midnight=0&amp;course=bekasi-kota&amp;m=2340&amp;weather=storm">Lihat tanjakan ↗</a>`:''}
 </section>`
}
export function guideFiles(){
 const pages=new Map()
 const add=(path,...args)=>pages.set(path,layout(path,...args))
 add('/panduan/','Panduan Angkot Balap | Rute Balapan Kalimalang dan Bekasi',tagline,
 `<section class="hero"><small>Angkot Balap / Panduan</small><h1>Balapan di <span>Bekasi</span></h1>${intro}
 <a class="cta" href="/?course=kalimalang&amp;midnight=1">Main Kalimalang malam ↗</a>
 <a class="link" href="${fleet}">13 angkot dan trayeknya ↗</a></section>
 <section id="lintasan"><h2>10 lintasan balap</h2><p>Pilih peta untuk melihat jalan, patokan, dan titik pratinjau di sepanjang lintasan.</p><div class="cards">${cards(false)}</div></section>`,courses.map(c=>[c.name,race(c)]))
 add(fleet,'13 Angkot Bekasi dan Sekitarnya | Trayek, Jalan dan Model di Angkot Balap','Cari trayek angkot Bekasi K01 sampai K40, Mikrotrans JAK06, JAK22, JAK39 dan M26. Kenali model angkot, jalan, dan patokan untuk tiap koridor.',
 `<h1>Trayek <span>angkot</span></h1>${angkotList('/')}`,angkots.map(a=>[a.id+' '+a.name,fleet+'#'+a.id]))
 courses.forEach((c,i)=>{
   const next=courses[(i+1)%courses.length]
   add(race(c),c.name+' | Rute Balapan '+(i?'Bekasi':'Kalimalang Malam')+' di Angkot Balap',c.description,
     `<h1 class="eyebrow"><a href="/panduan/">Panduan</a> / ${esc(c.name)}</h1>${track(c,i)}
     <a class="link" href="${race(next)}">Berikutnya · ${esc(next.name)} →</a>`)
 })
 const urls=['/',...pages.keys()].map(path=>`<url><loc>${origin}${path}</loc></url>`)
 pages.set('/sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`)
 pages.set('/robots.txt',`User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${origin}/sitemap.xml\n`)
 return pages
}
export function offlineGuide(){
 const game='./Angkot-Balap.html'
 return layout('/panduan/','Angkot Balap | Panduan offline',tagline,`<h1>Angkot Balap</h1>${intro}
 <section id="lintasan"><h2>10 lintasan balap</h2><div class="cards">${cards(true)}</div></section>
 ${courses.map((c,i)=>track(c,i,game)).join('')}${angkotList(game)}`,null,true)
}
