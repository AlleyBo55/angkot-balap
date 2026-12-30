# Bekasi course landmarks

The records in `src/places.json` are game placement references derived from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). They cover selected features on the nine preset courses. A marker may describe a building centre, entrance, or adjacent carriageway. Recording a point does not establish the exact shape, height or orientation of a building. No percentage of visual similarity has been measured.

## Placement

For each route key, the array follows the race direction. Distances are in metres. `d` follows the original route polyline to the closest point. `x` gives signed distance from there, negative on the driver's left, positive on the right. In Kalimalang, positive offsets of roughly 40–50 m often indicate the opposite bank. `lat` and `lon` are WGS84 degrees. `facing` estimates a road-facing facade bearing clockwise from north. The game rounds corners and widens the road so rendered offsets may vary.

- `bridge` and `footpath` mark transverse road and pedestrian spans across the Kalimalang canal. Generic descriptions stand in for missing names. `footbridge` marks a pedestrian overpass across the course. `lo` and `hi` are the mapped span's endpoint offsets. Where lanes have separate geometries the wider trace represents the crossing.
- `junction` marks selected connecting streets. `signal` identifies a mapped traffic light node, one per selected intersection. A node across the canal does not imply a second light on the race lane. Some junction names describe the connecting road.
- The BCP police post uses the intersection as a location reference, flagged `approximate`. Its side and building footprint are uncertain. The map also shows an unnamed police amenity west of Pekayon Raya, and Polsek Bekasi Selatan farther from the circuit.
- The same place can have a different distance and side on another course. The entries are a reference inventory. The renderer can select a subset to suit visibility and performance.

## Source checks

The [Bekasi city traffic notice](https://www.bekasikota.go.id/detail/dishub-lakukan-rekayasa-lalu-lintas-pengalihan-arus-dari-jembatan-6-hingga-simpang-caman) identifies Jembatan Caman, its junction and traffic management toward Jembatan 6. The [mapped Caman light](https://www.openstreetmap.org/node/9742871826) sits at the south approach. Bridge numbers are omitted where the sources do not establish a unique match.

The [Primaya Hospital address](https://primayahospital.com/rumah-sakit/bekasi-barat/) and [Grand Metropolitan contact page](https://grandmetropolitan.co.id/contact/) place both along the Noer Ali corridor. [Metropolitan Mall](https://malmetropolitan.com/directory) is a separate complex farther east. [Detik's report on the BCP intersection](https://news.detik.com/berita/d-4652521/traffic-light-di-simpang-bcp-bekasi-belum-menyala-sejak-kemarin) connects the lights and local police post with the Noer Ali, Ahmad Yani and Hasibuan approaches.

The city identifies [Stadion Patriot Candrabhaga](https://bekasikota.go.id/detail/stadion-patriot-candrabhaga-kota-bekasi-siap-dijadikan-venue-ajang-nasional-dan-internasional) on Ahmad Yani. [Bekasi's transport directory](https://dishub.bekasikota.go.id/id/lokasi/100) lists Mitra Keluarga on that road. [EMC Pekayon](https://www.emc.id/id/hospitals/pekayon) gives its address on Pulo Ribung.

## Rebuilding

Run `node tools/places.mjs /path/to/tiles` from the game directory with the original [OpenFreeMap](https://openfreemap.org/) zoom 14 vector tiles named `X-Y.pbf` for X 13058–13063 and Y 8475–8478. The tile directory should have `@mapbox/vector-tile` and `pbf` installed. The generator reads the local road graph and the POI, transportation and transportation name layers. No network service is required to play.

Signal nodes were selected from the OpenStreetMap Overpass snapshot dated 2026-05-31 UTC via [Overpass](https://overpass.kumi.systems/). The generator embeds the selected nodes to keep builds reproducible. To recheck an intersection, append its record's `node` number to `https://www.openstreetmap.org/node/`. The source search used the following Overpass QL query.

```
[out:json][timeout:15];
(
  node["highway"="traffic_signals"](-6.275,106.94,-6.231,107.008);
  nwr["amenity"="police"](-6.275,106.94,-6.231,107.008);
);
out center;
```

## Kalimalang cross sections

Run `node tools/banks.mjs /path/to/tiles` with the same tiles as above to rebuild `src/banks.json`. Every 20 m along Kalimalang Sprint and the initial westbound part of Cikunir Crossing, the extractor intersects a perpendicular to the course with mapped centre lines. The four numbers give the offsets of the waterway, opposite road, and both through carriageways of the elevated toll road. Parallel slip roads are excluded. A local weighted average smooths transitions at tile and road joins.

These tiles contain a canal centre line without a continuous bank polygon. The modeled width ranges from 17 m to 24 m. The 24 m maximum draws on [a Bekasi planning study](https://journals.unisba.ac.id/index.php/planologi/article/download/274/158/446#page=2) and [a study of Kalimalang](https://jim.unisma.ac.id/index.php/rpp/article/download/8140/6715#page=4). The nearer bank is constrained by the widened race lane and the far bank by opposite traffic. Comparing the rendered centre after corner smoothing with the nearest bundled water line every four metres, Kalimalang Sprint averages 0.26 m of separation with a 2.83 m peak. The short Cikunir stretch averages 2.14 m and peaks at 4.74 m. The south bank on Bekasi Kota averages 0.30 m and peaks at 2.73 m. These are differences from the source map. See [the survey guide](tools/bekasi-survey.md) for the method and limitations. The visible bridges scale to connect the widened road surfaces. Their piers, structure, road widths and heights are artistic approximations.

## Reading the route

Kalimalang Sprint, Cikunir Crossing, Pekayon Circuit, Pekayon Rush, Hasibuan Run, Galaxy Park Run, Bekasi Kota, Jatiwaringin and Pondok Gede have their own directional boards. The yellow destination and pavement arrows follow the same upcoming bend as the HUD. The secondary white row points toward a mapped branch or the side of an adjacent landmark. Signs are racing aids. Board wording, lead distances, lane markings and the available turns in this game are approximations.

The named branches in `src/streetBlades.json` come from OpenFreeMap street segments. Rebuild with `node tools/streetBlades.mjs /path/to/z14-tiles`. The approach and outgoing vectors determine left and right in the south-positive grid. A parallel named street alone supplies no evidence of a turn. Compare Kemang Pratama on Pekayon Circuit and Galaxy Park Run. See also [Bekasi's transport department on the K.H. Noer Ali corridor](https://dishub.bekasikota.go.id/id/detail/koferensipers-rekayasa-lalulintas-jalan-kh-noer-ali-imbas-dari-tol-becakayu-bekasi-kota).

Bekasi Kota runs from Grand Metropolitan past Bekasi Cyber Park, [Mitra Keluarga](https://www.mitrakeluarga.com/cabang/mitra-keluarga-bekasi-17ewhay) and [Patriot Candrabhaga](https://www.bekasikota.go.id/detail/stadion-patriot-candrabhaga-kota-bekasi-siap-dijadikan-venue-ajang-nasional-dan-internasional) onto the [Summarecon flyover](https://www.summareconbekasi.com/concept/flyover). Other landmarks include [Grand Galaxy Park](https://www.agungsedayu.com/en/cluster/grand-galaxy-park), [Pakuwon Mall](https://www.pakuwonmallbekasi.com/), [Lagoon Avenue](https://pp-properti.com/en/product/commercial/lagoon-avenue-bekasi), [Gunadarma](https://pasca.gunadarma.ac.id/magister/msi/?page_id=2380) and [Al-Azhar](https://travel.detik.com/fototravel/d-5539985/megahnya-masjid-al-azhar-di-kalimalang).

## Street cross sections

The nine presets use the same course coordinates for driving, the race timer and scenery. The side roads, building plots and canal profiles come from the map data listed above. Parallel roads in that data informed the ranges in `src/boulevards.js`. The widened race lane, median widths, pavement, greenery, shop interiors and parked riders are interpretations. The reference stops are dated photos, not a current street survey. They can be compared with the game in Route Preview.

- `boulevards.js` sets the far carriageway and plot setback. Keep skewed side streets clear at both curbs. The test projects the side-road quads across the full width.
- `commute.js` places stopped riders at selected mapped intersections and moves traffic on the far side of medians, the canal and the flyover. These are scenery. The racing lane still uses the physics simulation.
- `streetScenes.js`, `shopfronts.js` and `utilities.js` build street details into the existing district geometry. `roadSurface.js` packs the surface age, concrete and paint into vertex attributes for the day and night shaders.

For a camera check, run `node tools/mesh-check.mjs /tmp/galaxy.json --street=0 --route=galaxy-park` and then `blender --background --factory-startup --python tools/grid.py -- /tmp/galaxy.json --review`. The still uses Blender lighting, a fixed vehicle lineup and the game meshes. For a draw estimate, use `RACE_COURSE=5 RACE_METRES=1650 node tools/render-budget.mjs low`. This counts submissions without measuring GPU time.
