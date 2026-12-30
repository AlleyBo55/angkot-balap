# Kalimalang buildings and connecting streets

The derived data in `src/neighbourhood.json`, `src/blocks.json` and `public/roads.bin` is © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The game loads its copy locally. It makes no requests to the map data services while driving.

The existing Blender skyline uses 101 outlines from [OpenFreeMap](https://openfreemap.org/) vector tiles. The supplementary file adds 81 polygons and brings the count in the opening 2 km from 13 to 42. These counts describe the source inventory. Buildings overlapping selected landmarks or the widened roads may be hidden. The inventory does not cover every structure in Bekasi. Some areas have few mapped footprints.

The generator first incorporates 13 additional outlines from an [Overpass API](https://wiki.openstreetmap.org/wiki/Overpass_API) snapshot for the opening section dated 2026-12-18 08:51:50 UTC. It supplements those with 68 additional outlines from the local z14 OpenFreeMap tiles. Most of these additional buildings are small or set back from the street, within 250 m of the race line. Centroids less than 3 m apart on both axes are treated as duplicates. The footprints are projected in the local road frame, rounded to 0.1 m, and follow the smoothed course in the game. Heights use available height or level tags, then a 5 m fallback, or the vector tile's display height. Roof finishes, windows, shopfronts and unrecorded houses are artistic approximations.

The same file contains 1,455 minor, secondary and tertiary road segments clipped to the outside edges of the two carriageways, with 126 candidate side entrances. These are extracted from the game's bundled road graph, preserving the existing race path and timing. The rendered widths of 4.2 or 7.6 m are estimates. These side roads are scenery.

## Rebuilding

The original `tools/buildings.mjs` and `tools/skyline.py` continue to generate the Blender skyline separately. For the supplemental layer use the same directory of local z14 tiles described in [PLACES.md](PLACES.md). Save the following Overpass QL result as JSON. It uses the original bounding box and snapshot date. The generator only needs building ways from this response. Street geometry comes from the local graph.

```
[out:json][timeout:60][date:"2026-12-18T08:51:50Z"];
(way[building](-6.2512,106.9436,-6.2479,106.9626);
 way[highway](-6.2512,106.9436,-6.2479,106.9626););
out geom;
```

From the game directory run the generator and verify the district meshes.

```
node tools/neighbourhood.mjs /path/to/z14-tiles /path/to/kalimalang.json
node tools/mesh-check.mjs
```

## Street frontage and landmarks

The original Blender models cover selected malls, hospitals, civic and religious buildings, campuses, towers and transport structures. The reviewed views include [Bekasi Barat station](https://commons.wikimedia.org/wiki/File:Stasiun_LRT_Bekasi_Barat_(Oktober_2024)_02.jpg) and [Gunadarma J6](https://pendaftaran.gunadarma.ac.id/2025/home/infoug). See PLACES.md for more reference links.

To rebuild the outline data, run `node tools/footprints.mjs /path/to/bekasi-extract /path/to/310013000.csv.gz`. The source files are OpenFreeMap tiles from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) and [Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints), Indonesia quadkey 310013000, February 2026. The data provides 5,978 potential course placements, including 5,496 Microsoft and 482 OSM outlines. A building seen on multiple routes can count more than once. See public/NOTICE.txt and public/footprint-license.txt.

The model origins of civic landmarks sit at their front edges. `src/sitePlan.js` subtracts the distance from the front edge to the centre of each Blender model from the mapped lateral offset, allowing clearance for the widened roadway. The placement filter checks both frontage and depth, so a distant mall no longer removes an entire strip of mapped shops beside the road. The route preview moves its camera to distant landmarks. During races, visibility depends on weather, terrain, viewing angle and draw distance.

### Street detail

The nine preset routes retain their mapped footprints and landmarks. Where the source data leaves gaps, `streetLots` in `src/footprints.js` fits small, unnamed shops and houses into available space. It checks adjoining districts, side streets, the road reserve and protected sites. On bends, the shorter inside edge determines the maximum frontage. Custom routes keep the procedural shop kit. These additions illustrate the neighbourhood and make no claims about the owners or businesses on individual lots.

Two original [facade texture sheets](ART-PROMPTS.md#residential-walls) supply the office glass, shutters, grilles and doors. The side elevations use sections of the same textures. The material batches are shared with the rest of the district. Selected flat roofs have raised water tanks, inspired by the Pekayon view in frame 951757190. Pole-mounted splice boxes, service loops and differently tensioned cable spans run alongside the existing power lines.

On Kalimalang the browser renderer aligns the formwork seams and tie holes with the concrete piers. It darkens the recesses under the precast girders. The geometry for conduit hangers and inspection fittings also carries through to the native study. Building heights, frontage designs, unrecorded houses and parts of the toll structure remain approximations.

Run `node --test test/footprints.test.js test/shopfronts.test.js` to check lot placement, texture coordinates and the orientation of signs on both sides of the road.

## Checking the street against photographs

**Select route → Preview route → Street photos** opens the nearest available historic camera stop. Use the arrows to change stops. **Game view** returns to the corresponding distance and leaves the preview paused. **Street View ↗** opens the nearest available Google panorama to the current course position in a separate tab. Google may return a parallel lane or a different capture date. The race consumes no Google imagery.

The 59 photographs, taken from April to June 2020, are unmodified public community previews from [KartaView](https://kartaview.org/terms), © Grab and KartaView Contributors, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). See public/NOTICE.txt for individual sources. The served game requests each JPEG on opening it. The portable build embeds all 59 for offline use.

Each camera location is within 20 m of the position in `src/streetPhotos.json`. The first three eastbound photographs on Kalimalang lack a recorded heading. Sequence 2354246 progresses east with frame numbers 1422, 1449 and 1486. The Cikunir photo at 2,050 m also lacks a recorded heading. Frames 1359 and 1361 of sequence 2384218 indicate a southwesterly bearing of roughly 208°. Construction and buildings may have changed since these photographs were taken.

[Street reference metadata](tools/street-references.json) records 1,604 forward matches and 194 reverse-only matches on a 25 m sampling grid for the nine surveyed courses. [Rebuilding the index and checking the gaps](tools/street-references.md) explains how to review an individual frame. The game does not download this index.

The additional 367 branch traces in src/sideRoads.json are derived from the bundled OpenStreetMap network. These are junction approaches in the scenery, not playable shortcuts.
