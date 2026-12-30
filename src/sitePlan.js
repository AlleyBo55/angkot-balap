import {banks} from './banks.js'
import {roadReserve} from './boulevards.js'

// Other approaches to the Lagoon / Amaris points in the Cikunir extract.
// Grand Center Point on Ahmad Yani is at -6.244453,106.993790.
// https://www.hotelsekitar.com/hotel/42521446
// d = metres along the route, x = signed offset to the site's centre.
export const nearby={
 kalimalang:[[3957,450,'mall','Lagoon Avenue'],[4402,89,'lodging','Amaris Hotel Kalimalang Bekasi']],
 '10073,8202-12224,11301':[[671,310,'mall','Lagoon Avenue'],[1108,-102,'lodging','Amaris Hotel Kalimalang Bekasi']],
 'bekasi-kota':[[1348,122,'apartment','Grand Center Point']],
 '13889,5245-15802,9280':[[1154,-105,'apartment','Grand Center Point']]
}

// The packed civic models have their origin at the front of the plot.
// Distances here are model measurements (origin to centre, half frontage)
// rounded to metres. Include the grouped wings and the custom hotel scaling.
const sizes={
 'Stadion Patriot Candrabhaga':[99,119],
 'Grand Metropolitan':[27,48],
 'Grand Galaxy Park':[26,49],
 'Metropolitan Mall':[26,48],
 'Bekasi Cyber Park':[26,48],
 'Mega Bekasi Hypermall':[28,51],
 'Pakuwon Mall':[26,48],
 'GAVEnue':[12,19],
 'Lagoon Avenue':[27,51],
 'Revo Town':[26,49],
 'Mall Naga Pekayon':[20,32],
 'Ruko Galaxy 2':[11,24],
 'RS Mitra Keluarga Bekasi':[23,31],
 'Rumah Sakit EMC Pekayon':[22,23],
 'Rumah Sakit Hermina Galaxy':[16,22],
 'Hotel Horison Bekasi':[18,28],
 'Hotel Phoenix Diron':[12,13],
 'Amaris Hotel Kalimalang Bekasi':[13,12],
 'Amaris Hotel Bekasi Barat':[13,12],
 'Grand Center Point':[15,28]
}
export function civicLot(road,{name,d,x}){
 const [depth,width]=sizes[name]||[15,19]
 const lane=x>0?banks(road,d)?.lane:0
 const offset=Math.max(lane?lane+6.1:10,x>0?roadReserve(road,d):0,Math.abs(x)-depth)
 return {x:Math.sign(x)*offset,reach:width+2,near:offset-3,far:offset+2*depth+3}
}
