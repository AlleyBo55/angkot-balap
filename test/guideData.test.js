import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {guideData} from '../tools/guide-data.mjs'
import {raceRoutes} from '../src/routes.js'
import {presetCourses} from '../server/verify.js'
import {cars} from '../src/sim.js'
import sites from '../src/places.json' with {type:'json'}

test('the guide follows playable courses and keeps passenger route evidence separate',()=>{
 const {courses,angkots,sources}=guideData
 assert.deepEqual(courses.map(c=>c.name),raceRoutes.map(([name])=>name))
 assert.deepEqual(courses.map(c=>c.key),presetCourses.map(c=>c.key))
 assert.equal(new Set(courses.map(c=>c.description)).size,10)
 for(const [i,c] of courses.entries()){
   assert.ok(Math.abs(c.km*1000-presetCourses[i].length)<=5,c.key)
   assert.ok(c.streets.length>0&&c.landmarks.length>0)
   if(c.key==='japek-express')assert.match(c.description,/arkade.*fiktif/)
   else for(const name of c.landmarks)assert.ok(sites[c.key].some(s=>s.name===name),name)
 }
 assert.deepEqual(angkots.map(a=>a.id),cars.map(c=>c.id))
 const notes=readFileSync(new URL('../VEHICLES.md',import.meta.url),'utf8')
 for(const [i,a] of angkots.entries()){
   assert.equal(a.name,cars[i].name)
   assert.equal(a.model,cars[i].model)
   const row=notes.split('\n').find(row=>row.startsWith('| '+a.id+' '))
   assert.ok(row,a.id)
   if(a.id==='M26')assert.equal(a.route,'Perumnas II, Bekasi – Kampung Melayu')
   else assert.equal(a.route,row.split('|')[2].trim(),a.id)
 }
 for(const item of [...courses,...angkots])for(const list of [item.streets,item.landmarks]){
   assert.ok(list.every(s=>typeof s==='string'&&s.trim()===s&&s.length))
   assert.equal(new Set(list).size,list.length,item.name)
 }
 assert.equal(new Set(sources.map(s=>s.url)).size,sources.length)
 for(const {title,url} of sources)assert.ok(title.trim()&&new URL(url).protocol==='https:')
 assert.ok(sources.some(s=>new URL(s.url).hostname==='dishub.bekasikota.go.id'))
 assert.ok(sources.some(s=>new URL(s.url).hostname==='transjakarta.co.id'))
})

test('the static guide and sitemap agree without loading the game or executing scripts',async()=>{
 const {guideFiles,offlineGuide}=await import('../tools/guide.mjs')
 const files=guideFiles()
 const paths=[...files.keys()].filter(k=>k.startsWith('/panduan/'))
 assert.equal(paths.length,guideData.courses.length+2)
 const site=files.get('/sitemap.xml')
 const seen=new Set()
 for(const path of paths){
   const html=files.get(path)
   assert.match(html,/<html lang="id">/)
   assert.doesNotMatch(html,/<script (?!type="application\/ld\+json")|undefined|NaN/)
   const meta=JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1])
   assert.ok(html.includes('rel="canonical" href="'+meta.url+'"'))
   assert.ok(site.includes('<loc>'+meta.url+'</loc>'))
   assert.equal(new URL(meta.url).pathname,path)
   assert.ok(!seen.has(meta.name))
   seen.add(meta.name)
   for(const [,href] of html.matchAll(/href="(\/panduan\/[^"]*)"/g))assert.ok(files.has(href),href)
 }
 assert.ok(files.get('/robots.txt').includes('/sitemap.xml'))
 const standalone=offlineGuide()
 for(const car of guideData.angkots)assert.ok(standalone.includes('./Angkot-Balap.html?garage&amp;car='+car.id+'&amp;cabin'))
 for(const course of guideData.courses)assert.ok(standalone.includes('course='+course.key+'&amp;'))
})
