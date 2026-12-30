// Guide content is generated offline. The race geometry and garage names
// follow the game. Passenger routes are an independent historical reference.
import {presetCourses} from '../server/verify.js'
import {cars} from '../src/sim.js'
import survey from '../src/roadSurvey.json' with {type:'json'}

const courseNotes={
 'kalimalang':[
   'Dari Jatibening, ikuti aliran Kalimalang di sisi kanan angkot. Setelah Jembatan Caman, lintasan menyusuri deretan kampus dan pusat belanja hingga simpang Bekasi Cyber Park (BCP).',
   ['Jembatan Caman','Pura Agung Tirta Bhuana Bekasi','Universitas Gunadarma Kampus J2','Grand Metropolitan','Bekasi Cyber Park']
 ],
 '10073,8202-12224,11301':[
   'Pacu angkot dari Jakasampurna di ruas Tol Jakarta–Cikampek, lalu ambil jalur keluar Bekasi Barat. Selepas Revo Town, arah balapan berbelok ke Pekayon Raya dan melewati Mall Naga Pekayon.',
   ['Grand Metropolitan','Revo Town','Pakuwon Mall','Masjid Raya At Taqwa','Mall Naga Pekayon']
 ],
 '13889,5245-15802,9280':[
   'Mulai di kawasan Balai Kota Bekasi dan lewati Stadion Patriot Candrabhaga. Di dekat Bekasi Cyber Park, belok ke timur menyusuri Jalan Mayor Madmuin Hasibuan hingga melewati Rumah Sakit Juwita.',
   ['Taman Balaikota Bekasi','Kantor Walikota Bekasi','Stadion Patriot Candrabhaga','Bekasi Cyber Park','Rumah Sakit Juwita']
 ],
 'pekayon-circuit':[
   'Satu putaran dimulai dan berakhir di Jalan Pekayon Raya. Selepas kantor kelurahan, ikuti tikungan di Pulau Ribung dan Bacang Raya. Tugu Kemandoran menandai bagian akhir putaran.',
   ['Mall Naga Pekayon','Kantor Kelurahan Pekayon Jaya','Rumah Sakit EMC Pekayon','Polsek Bekasi Selatan','Tugu Kemandoran']
 ],
 'cikunir-crossing':[
   'Tinggalkan Kalimalang lewat Jalan Chandrabaga, lalu susuri kawasan Galaxy. Setelah deretan pohon palem di Jalan Taman Galaksi Raya, ikuti Cikunir Raya melewati kampus Gunadarma J6.',
   ['Primaya Hospital','Lagoon Avenue','Taman Hijau Pekayon','Masjid Jannatul Firdaus','GT Cikunir 2','Universitas Gunadarma J6 Cikunir']
 ],
 'bekasi-kota':[
   'Dari Grand Metropolitan, belok ke utara di simpang BCP. Setelah melewati Stadion Patriot Candrabhaga dan kantor wali kota, angkot menanjak ke Jembatan K.H. Noer Ali Summarecon di atas rel kereta.',
   ['Grand Metropolitan','Bekasi Cyber Park','RS Mitra Keluarga Bekasi','Stadion Patriot Candrabhaga','Jembatan K.H. Noer Ali Summarecon']
 ],
 'galaxy-park':[
   'Mulai di Grand Galaxy Park dan lintasi kawasan pertokoan menuju Jalan Pulau Ribung. Di Pekayon, ambil arah utara melewati Revo Town dan Metropolitan Mall menuju garis finis di simpang BCP.',
   ['Grand Galaxy Park','Rumah Sakit Hermina Galaxy','Rumah Sakit EMC Pekayon','Revo Town','Metropolitan Mall','Bekasi Cyber Park']
 ],
 'jatiwaringin':[
   'Seberangi Kalimalang lalu ikuti Jalan Jatiwaringin ke selatan. Dua kampus menjadi patokan di tengah lintasan. Setelah RSUD Pondok Gede, bersiaplah untuk belokan terakhir menuju Plaza Pondok Gede.',
   ['Naga Swalayan','Universitas Islam As-Syafiiyah','BSI Jatiwaringin','RSUD Pondok Gede','Plaza Pondok Gede']
 ],
 'pondok-gede':[
   'Lintasan terpanjang berangkat dari Bekasi Cyber Park. Lewati Pekayon, Galaxy, dan Cikunir sebelum masuk Jalan Dokter Ratna. Dari Jatikramat, lanjutkan melalui Jatimakmur sampai Plaza Pondok Gede.',
   ['Bekasi Cyber Park','Mall Naga Pekayon','Rumah Sakit EMC Pekayon','Ruko Galaxy 2','Universitas Gunadarma J6 Cikunir','RS Masmitra','Plaza Pondok Gede']
 ],
 'japek-express':[
   'Lintasan arkade ini mengambil inspirasi dari Tol Jakarta–Cikampek antara Jatibening dan Bekasi Timur. Empat terowongan bercahaya di sepanjang lintasan merupakan bagian fiktif yang dibuat khusus untuk balapan.',
   ['Jatibening','Cikunir','Bekasi Barat','Bekasi Timur']
 ]
}

// The survey splits each road into multiple ways. Collapse changes of
// spelling at way boundaries and keep the first occurrence in race order.
function streetsOnCourse(key){
 if(key==='japek-express')return ['Jalan Tol Jakarta–Cikampek']
 const names=new Set()
 for(const {name} of survey.routes[key].roads){
   if(!name)continue
   const street=name.replace(/^Jalan /,'').replace('K. H.','K.H.')
     .replace('Jati Waringin','Jatiwaringin').replace(/^(Raya )?Jati Makmur$/,'Raya Jatimakmur')
   names.add('Jalan '+street)
 }
 return [...names]
}
const courses=presetCourses.map(({key,name,length})=>{
 const [description,landmarks]=courseNotes[key]
 return {key,name,km:Number((length/1000).toFixed(2)),description,streets:streetsOnCourse(key),landmarks}
})

// Route boards follow VEHICLES.md. Streets and landmarks are selected
// references along a corridor, not timetables or complete stop lists.
// No transfer of streets from a different route using the same code.
const passengerRoutes={
 K01:['Perumnas III – Pulo Gadung',
   ['Jalan Ir. H. Juanda','Jalan Raya Bekasi'],['Bulak Kapal','Terminal Bekasi','Stasiun Kranji','Cakung']],
 K03:['Pasar Kranji – Pondok Gede – Kampung Rambutan',[],['Pasar Kranji']],
 K06A:['Pondok Gede – Kampung Rambutan – Kranggan',[],[]],
 K40:['Pekayon – Pondok Gede – Kampung Rambutan',
   ['Jalan Raya Jatiasih','Jalan Jatikramat','Jalan Jatimakmur','Jalan Hankam Raya'],
   ['Komsen','Pasar Pondok Gede','RS Haji Jakarta','Terminal Pinang Ranti']],
 K02:['Terminal Bekasi – Pondok Gede',
   ['Jalan Raya Jatiasih'],['Bekasi Junction','Revo Town','Pasar Jatiasih','Pasar Pondok Gede']],
 K05:['Terminal Bekasi – Cikunir',
   ['Jalan Chairil Anwar','Jalan R.A. Kartini','Jalan Burangrang Raya','Jalan Lele Raya','Jalan Taman Galaxi Raya','Jalan Nakula Raya'],
   ['Ruko Grand Center','GOR Betos Cut Mutia','Unisma']],
 K05A:['Terminal Bekasi – Galaxi',
   ['Jalan Cut Mutia','Jalan Chairil Anwar','Jalan Jenderal Sudirman','Jalan Raya Patriot','Jalan Boulevard Raya'],
   ['Ruko Grand Center','Ruko Sentra Niaga','Jaka Permai']],
 K25:['Sumber Arta – Terminal Bekasi',[],[]],
 K22A:['Pondok Gede – Kalimalang – Wali Kota',[],[]],
 JAK06:['Kampung Rambutan – Pondok Gede',
   ['Jalan Gempol Raya','Jalan Bambu Hubung','Jalan Panti Sosial TKI','Jalan Perdagangan','Jalan Kramat Lubang Buaya'],
   ['RS Adhyaksa','RSUD Cipayung','Kantor Kelurahan Bambu Apus','Taman Bambu']],
 JAK22:['Dwikora – Penas Kalimalang',
   ['Jalan Pontian','Jalan Dwikora','Jalan Mandala','Jalan Trikora','Jalan Kalimalang'],
   ['Lapangan Bola Danu Setiawan','Kantor Pos Halim','Pasar Mini Halim']],
 JAK39:['Kalimalang – Duren Sawit',
   ['Jalan Haji Naman','Jalan Raya Pondok Kopi','Jalan I Gusti Ngurah Rai','Jalan Buaran Raya','Jalan Serdang','Jalan Swadaya Raya'],
   ['TPU Pondok Kelapa','RS Islam Pondok Kopi','Masjid Baiturrahman Duren Sawit']],
 M26:['Perumnas II, Bekasi – Kampung Melayu',
   ['Jalan Setra Niaga Kalimalang','Jalan Lele Raya','Jalan Gurame Raya','Jalan Raya Kalimalang','Jalan Cawang Baru','Jalan Otista Raya'],
   ['Pasar Ciplak','GOR Otista','Terminal Kampung Melayu']]
}
const angkots=cars.map(({id,name,model})=>{
 const [route,streets,landmarks]=passengerRoutes[id]
 return {id,name,model,route,streets,landmarks}
})

const sources=[
 ['Dinas Perhubungan Kota Bekasi · Daftar trayek angkutan kota dan lintas wilayah','https://dishub.bekasikota.go.id/id/trayek'],
 ['Pemerintah Kota Bekasi · Data armada 2021, tabel 6.50 dan 6.51','https://portalsatudata.bekasikota.go.id/upload/file/6850abe6175927268086a35431f41e84.pdf#page=134'],
 ['Transjakarta · Daftar rute Mikrotrans','https://transjakarta.co.id/layanan/mikrotrans'],
 ['Transjakarta · Perubahan titik pemberhentian JAK06, 2 Mei 2026','https://transjakarta.co.id/berita/transjakarta-menambah-titik-pemberhentian-rute-jak06-kampung-rambutan-pondok-gede-perluas-akses-layanan-masyarakat'],
 ['TransportUmum · K01 Perumnas III hingga Pulo Gadung','https://www.transportumum.com/jakarta/koasi-k-01/'],
 ['Samsat.co · Ruas K01 dari Terminal Bekasi ke Pulo Gadung','https://www.samsat.co/artikel/rute-angkot-k01-bekasi-pulogadung/'],
 ['Moovit · K02 Pondok Gede ke Terminal Bekasi','https://moovitapp.com/index/id/Tranportasi_Umum-line-K02-Jakarta-2044-900329-507214-1'],
 ['Moovit · K05 Terminal Bekasi ke Cikunir','https://moovitapp.com/index/id/Tranportasi_Umum-line-K05-Jakarta-2044-900329-507217-0'],
 ['Moovit · K05A Terminal Bekasi ke Taman Galaxy','https://moovitapp.com/index/id/Tranportasi_Umum-line-k05a-Jakarta-2044-900329-507259-0'],
 ['Moovit · Segmen K40 dari Komsen ke Kampung Rambutan','https://moovitapp.com/index/id/Tranportasi_Umum-line-K40-Jakarta-2044-900329-675463-1'],
 ['Moovit · M26 Kampung Melayu ke Perumnas II Bekasi','https://moovitapp.com/index/id/Tranportasi_Umum-line-M26-Jakarta-2044-851783-675390-1'],
 ['BusMaps · JAK22 di kawasan Dwikora dan Halim','https://busmaps.com/id/indonesia/public_transit-line-JAK-22-1789397523-1439398303'],
 ['BusMaps · JAK39 Kalimalang dan Duren Sawit','https://busmaps.com/id/indonesia/public_transit-line-JAK-39-2251157377-355149737'],
 ['© Kontributor OpenStreetMap · Nama jalan dan tempat di lintasan balap','https://www.openstreetmap.org/copyright']
].map(([title,url])=>({title,url}))

export const guideData={courses,angkots,sources}
