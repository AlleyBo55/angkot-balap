# Bekasi street reconstruction

The nine courses cover 52.75 km of racing. The local map, course lengths and geographic links use the existing `roads.bin` coordinate system. `src/roadSurvey.json` adds road tags, selected places and three independent expressway axes from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The OSM-derived data is available under ODbL 1.0. See [NOTICE](../public/NOTICE.txt). These are fictional races. Several stretches run against mapped traffic, bends are smoothed and lanes are widened for the cars.

## What the measurements mean

Run `node tools/route-check.mjs` from `kalimalang`. A road match means a compatible way was found at a 10 m sample, within 5 m and with absolute direction cosine of at least 0.93. The match can be ambiguous at slip roads and junctions. The lane count is the mapped tag, which may include both directions. `reversed` refers to way orientation. The audit counts reversed distance only for mapped one-way roads. The race uses simplified shoulders and keeps two lanes through the toll approach.

The canal check compares the rendered axis every four metres with the nearest line in the bundled water layer. Across 1,736 samples the mean distance changed from 1.291 m with fixed width to 0.417 m with variable width. The current 17–24 m width range is a visual estimate constrained by the adjacent roads. This comparison measures consistency with the source map and cannot establish survey accuracy.

| Course | Key observations | Rendering choices |
| --- | --- | --- |
| Kalimalang Sprint | Canal axis and deck locations, 2020 roadside works | Vary both banks and water shading, retain short stretches of wall and hoarding |
| Pekayon Rush | Jakarta–Cikampek, MBZ and the Bekasi Barat ramp | Four-lane expressway merges at 1,130 m, local streets resume at 2,370 m |
| Hasibuan Run | Ahmad Yani, Kayuringin, parks and bus stops | Greenery, overhead walkways, road guidance and shelters |
| Pekayon Circuit | Residential walls, setback and overhead service lines | Modelled gate also aligned on the two other courses that pass it |
| Cikunir Crossing | Canal, enclosed pedestrian side and palms | Arched fence, planted median, local shop signs |
| Bekasi Kota | Metropolitan, Mitra Keluarga, stadium and flyover | Bus stops and boulevard markings with fewer large posters |
| Galaxy Park Run | Mall approach, palm median and Tol Barat bridge | Local storefronts and painted footbridge supports |
| Jatiwaringin | Southbound from Kalimalang, over Jakarta–Cikampek | Twin Becakayu decks, LRT viaduct, bridge screens, campuses and market |
| Pondok Gede | Bekasi Cyber Park to the plaza via Pekayon, Taman Galaxy, Cikunir and Jatimakmur | Road signs, school fronts, interchange structures and plaza entrance |

See [the KartaView index](street-references.md) for dates and gaps. The playable game includes 59 unmodified dated photographs at 61 preview stops. The full 25 m index contains metadata. Photographs and metadata are credited to Grab and KartaView Contributors under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The reference photographs stay separate from textures.

## Reuse a local survey cache

Compressed survey files are excluded from Git. For map authoring, supply a local cache or use [Refresh the extracts](#refresh-the-extracts). The ordinary game build needs only the [runtime assets](../README.md#runtime-assets).
The compressed Overpass extracts in `tools/survey/` are © OpenStreetMap contributors under ODbL 1.0. Run from the game directory to recreate the survey and prepare the Blender inputs offline.

```sh
work=$(mktemp -d)
gzip -dc tools/survey/streets.json.gz > "$work/streets"
gzip -dc tools/survey/bekasi.osm.gz > "$work/bekasi.osm"
node tools/roadSurvey.mjs "$work/streets" "$work/routes.json"
```

## Western extension

The race graph adds signed coordinates in `src/pondokMap.json`. Keep the original origin so saved times and earlier routes remain valid. Run `node tools/pondok-gede.mjs` before generating the survey to replay both western extracts offline. The course scripts check OSM node connectivity and direction before quantizing at 0.5936 m per grid cell. To refresh them, use the same Overpass command below for `pondok-gede.ql` and `pondok-connector.ql`, then pass the two JSON files in that order to `node tools/pondok-gede.mjs`. The generator caches the relevant ways and roadside nodes. Run `node tools/sideRoads.mjs` after a route change. To update only the western outlines use `node tools/footprints.mjs TILE_DIR buildings.gz --pondok` with the earlier tiles plus z14 column 13057, rows 8476–8478. The results combine 1,526 OSM and 4,625 Microsoft outlines. Landmark reservations and kerb clearances can hide or move walls.

Jatiwaringin crosses Becakayu ways 484135653 and 1227519387 around 251 and 290 m, Kali Malang way 258732183 at 265 m and LRT ways 499760768 and 508883080 around 1,389 m. Pondok Gede passes the Bekasi Barat rail and MBZ structures at 818–880 m and beneath the JORR ramps near 7,800 m. Pillar spacing, heights and the background skyline are estimates. Pondok Gede has 950 m without lane tags. Streets are widened and the camera rounds bends. These are racing courses, with no claim to reproduce a specific angkot service.

## Refresh the extracts

Use the two small-area queries once and cache their results. The existing game runs without these requests. The imported snapshot is from December 2026. Keep the previous inputs for reproducibility. OSM way IDs can change, so review the named axis IDs, missing tags and deltas before accepting an update. The generator writes `src/roadSurvey.json`.

```sh
work=$(mktemp -d)
for query in streets building; do
  curl --fail --silent --show-error --location --max-time 110 \
    -A 'AngkotBalap/1.0 (Bekasi reconstruction)' -G \
    --data-urlencode "data@tools/$query.ql" https://overpass-api.de/api/interpreter \
    -o "$work/$query"
done
mv "$work/building" "$work/bekasi.osm"
node tools/roadSurvey.mjs "$work/streets" "$work/routes.json"
node tools/route-check.mjs
```

## Inspect the map in Blender

Open `art/Bekasi-osm.blend` to inspect 6,063 imported buildings, transport and water features and the original seven individually toggleable course curves. Building heights include procedural estimates. This is an editable map reference. The game streams a smaller, hand-detailed scene. Blosm is local to the project. The importer enables it only inside a background Blender session. To reproduce with [Blosm](https://github.com/vvoovv/blosm) 2.9.0 and Blender 5.1, use the same shell as above.

```sh
if [ ! -d .tools/blosm ]; then
  git clone https://github.com/vvoovv/blosm.git .tools/blosm
  git -C .tools/blosm checkout 152cdd27128672ed4a6f45a32f25cf7122cc98df
fi
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
  --python-exit-code 1 --python tools/osmReference.py -- \
  "$work/bekasi.osm" "$work/routes.json" "$work/inspection.blend"
```

## Validate and compare

Run `npm test`, `node tools/render-budget.mjs`, `node tools/race-check.mjs` and `node tools/mesh-check.mjs`. Run `node tools/shaders.mjs` with glslangValidator available. Then run `npm run build` and `npm run portable`. For a paired check open `play/Angkot-Balap.html?preview&course=pekayon-rush&m=1600&photos` and select **Game view**. The preview pauses at the corresponding survey camera. Check the actual race from the grid, hood view, rain and mobile quality before accepting the edit.
