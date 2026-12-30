# Hujan · Bekasi in the rain

> Paths under `art/` refer to local authoring and review files outside the Git checkout. See [setup and assets](README.md#runtime-assets).

The most revealing change is where the light comes from. Under the Summarecon screen, you can follow the white road lamps and coloured ribs down to their broken reflections beside K02. On Kalimalang, the same wet surface picks up warm light from a pharmacy and street lamps, then falls into the shadow of the elevated road.

## Compare the game frames

These are Three.js captures at the same course distances and weather settings in each pair. There was no single target still for this review. The earlier game frames establish what changed. Local street photographs establish which features belong to the place. Camera framing and the bridge geometry changed between versions, so a pixel difference would mix those changes with the lighting work.

| Course and conditions | Earlier frame | Revised frame |
|---|---|---|
| Bekasi Kota · 2,400 m · clear | Open horizon beside the old deck (`art/hujan/review/before-2400-clear.jpg`) | Trees, curved poles, median fins and opposing traffic (`art/hujan/review/after-2400-clear.jpg`) |
| Bekasi Kota · 2,590 m · night rain | Illuminated arch still ahead (`art/hujan/review/before-2590-night-rain.jpg`) | K02 beneath the steel screen with ripples in the road reflections (`art/hujan/review/after-2590-night-rain.jpg`) |
| Kalimalang · 4,800 m · night rain | Long amber bands beneath the elevated road (`art/hujan/review/before-4800-night-rain.jpg`) | Local lamp haze and shop reflections across wet asphalt (`art/hujan/review/after-4800-night-rain.jpg`) |

Watch the Summarecon sequence (`art/Summarecon.mp4`) to judge the spacing of the poles and ribs in motion. The storm approach at 2,340 m (`art/hujan/review/after-2340-storm.jpg`) shows how the wet surface reads under a bright horizon. The funnel is a game effect.

## Ten corrections

| | What looked artificial | What changed and where to look |
|---|---|---|
| 1 | **Empty horizon.** Low roof blocks ended abruptly in a band of fog, leaving the flyover apparently suspended above empty ground. | At 2,400 m, overlapping crowns, palms and lower planting break the skyline at different distances. Towers reappear beyond the north exit (`art/hujan/review/after-2800-clear.jpg`). |
| 2 | **Flat approach.** The long level sightline exposed too much of the road ahead, hiding the sense of climbing over the railway. | A smooth [vertical profile](src/flyoverProfile.js) raises the road, vehicles and chase view together. Watch the crest reveal the portal. The 12 m rise is an estimate. |
| 3 | **Generic road silhouette.** Repeated hooked lamp posts gave few clues about which bridge this was. | Bowed poles with short lamp arms and a rising and falling row of median fins mark the approach and exit. |
| 4 | **Uniform barriers.** Bright, clean rails and repeating stripes looked freshly stamped along both edges. | Weathered concrete, joints, recessed edges and small reflectors break up the sides. The median separates the motorcycles and cars travelling in the opposite direction. |
| 5 | **Misplaced entrance.** At 2,590 m the earlier camera still saw a distant rainbow, making the crossing feel too far away. | The [screen](src/summarecon.js) now runs from 2,560 to 2,740 m in the game. The camera is about 30 m inside it in the revised frame. |
| 6 | **Unsupported light arcs.** Thin isolated bands gave little indication of how the roof was built. | Steel ribs, longitudinal members, a wire canopy, perforated lower screens and mounted lights give the arch depth. Look along the left wall and the unlit spaces between strips. |
| 7 | **Uniform wet sheen.** Long smooth smears of colour made the whole road look polished. | The [pavement shader](src/pavement.js) varies roughness and water coverage. Bright reflections break into islands across the aggregate, particularly to the right of K02. |
| 8 | **Rain without contact.** Bright streaks crossed the view while the ground and traffic showed little response. | Expanding rings interrupt the reflections. Spray trails moving tyres, and fine drops catch light on the rear glass. The storm frame shows this against daylight. |
| 9 | **Flat night air.** Lamps had similar contrast at every distance, making the street hard to read in depth. | Local haze catches the light below individual fixtures. At 4,800 m the nearest amber pool, pharmacy sign and distant tail lamps now sit at distinct depths. |
| 10 | **Opaque rear cabin.** Two red dots and a dark window made the angkot look hollow after dark. | Separate lens highlights, wet bodywork and warm interior lighting reveal the rear bench edges through the glass. The original route lettering, roof board, bumper and exhaust remain visible. |

## Five differences that matter most

The local comparisons use the June 2020 KartaView photographs by Grab and KartaView contributors. See the [photo credits and licences](public/NOTICE.txt). The street camera is lower and farther to one side than the game camera.

1. **The entrance arrives earlier.** The [approach photograph](https://angkot-balap-kalimalang.airyoasis16384.chatgpt.site/art/kv-766637850.jpg) shows the letters seated on the first rib. Moving the portal changed much more of the night frame than a lighting adjustment alone could.
2. **The bridge has a recognisable profile.** The [median photograph](https://angkot-balap-kalimalang.airyoasis16384.chatgpt.site/art/kv-766637822.jpg) shows blade-like fins, bowed poles and trees below deck level. The game keeps a wider playable carriageway and denser planting. [Summarecon’s bridge description](https://www.summareconbekasi.com/concept/flyover) distinguishes the railway span from the full approach.
3. **The arch reads as a screen.** The [interior photograph](https://angkot-balap-kalimalang.airyoasis16384.chatgpt.site/art/kv-766637866.jpg) shows sky through the upper mesh and a heavier lower guard. The game filters the finer wires at distance. Night colours and brightness are artistic choices.
4. **The exit has depth.** Compare the [street photograph](https://angkot-balap-kalimalang.airyoasis16384.chatgpt.site/art/kv-766637898.jpg) with the game skyline (`art/hujan/review/after-2800-clear.jpg`). The tower group now sits beyond the trees. Distance haze still softens the façade detail, and the silhouettes are approximate.
5. **Wetness responds to the surroundings.** The Kalimalang pair isolates this best because the overhead beams and pharmacy stay in place. The revised image has a darker lane under the deck and smaller, brighter reflected patches near the shops. Daytime street photos cannot establish the exact night exposure or water depth.

## Inside the angkot

| K02 · aisle (`art/hujan/review/K02-cabin.jpg`) | JAK22 · aisle (`art/hujan/review/JAK22-cabin.jpg`) |
|---|---|
| Brown cushions, hand loops and ribbed aisle (`art/hujan/review/K02-cabin.jpg`) | Blue quilted cushions with a forward tap reader (`art/hujan/review/JAK22-cabin.jpg`) |

The [Bekasi K-02 photograph and seating chart](https://bennypadang.com/en/travels/public-transport-in-jatiasih-bekasi) informed the facing benches and side entry. The K02 seats view (`art/hujan/review/K02-seats.jpg`) shows wear along the cushion fronts and the ribbed rubber aisle. In the K02 dash view (`art/hujan/review/K02-dash.jpg`), a fitted panel closes the gap below the windscreen. A divided tray holds loose coins and folded notes. JAK vehicles replace the tray with a passenger-facing reader, informed by [Mikrotrans cabin photographs](https://eprints2.undip.ac.id/id/eprint/10761/3/BAB%202.pdf#page=10) and [ITDP’s reader photograph](https://transportweek.org/wp-content/uploads/2023/09/Paratransit_Jakarta-Indonesia_Public-transport-integration.pdf#page=13). The fixture shapes, colours and wear are interpretations.

The [stock wheel models](src/stockRims.js) keep the original rolling radius and vary the pressed dish, fasteners and oxide around the seats. The game uses four studs on a 110 mm circle for the Espass, four on 114.3 mm for Carry and Kijang, and five on 114.3 mm for APV and Gran Max. The [HSR fitment list](https://hsrwheel.com/daftar-ukuran-pcd-dan-mobilnya-3/), [Carry comparison](https://cintamobil.com/perawatan-dan-service/modifikasi-suzuki-carry-10-minibus-aid14768) and [Gran Max comparison](https://cintamobil.com/perawatan-dan-service/modifikasi-mobil-gran-max-aid14408) guide these visual choices. Individual conversions vary.

The [vehicle guide](VEHICLES.md) records the K02 fit against 26 landmarks in one photograph, plus wheelbases, tyre references and estimated game masses. That fit describes one camera angle. Photographs cannot establish payload or axle weights. The [surface credits](public/surface-notices.txt) identify the six architectural material samples and how the game packs their colour, normal, roughness and occlusion data. These materials represent surface types. The street geometry and interiors are reconstructions.

## Materials and light in motion

| Kalimalang in daylight (`art/validation/light/kalimalang-clear.jpg`) | Tornado storm (`art/validation/light/kalimalang-storm.jpg`) | Summarecon in rain (`art/validation/light/bekasi-kota-night-rain.jpg`) |
|---|---|---|
| Daylight on the bridge and the angkot (`art/validation/light/kalimalang-clear.jpg`) | Storm clouds above the wet road (`art/validation/light/kalimalang-storm.jpg`) | Reflected lights beneath the arch (`art/validation/light/bekasi-kota-night-rain.jpg`) |

[Poly Haven sky data](public/NOTICE.txt) is [packed](tools/pack-skies.py) as log radiance over twelve stops. The race loads one 2048 × 512 hemisphere, 90 KiB for clear conditions or 85 KiB for the storm. The [sky probe](src/skyLight.js) captures the active weather shader above the horizon and the street panorama below it once at startup. The sky and daylight shadows use the same world direction. The street panorama alone remains available when the GPU cannot render floating-point targets.

The [road](src/pavement.js) uses the scanned asphalt and route-specific wear. Wet sections reflect the scene with a mirrored camera aligned to the road grade. A roughness mask, normal variation, ripples and Fresnel control the reflection. The reflection target follows the screen aspect within the preset's pixel budget. Performance uses two reflection samples, while Balanced and higher also light the aggregate with its scanned normals. Sustained frame pressure can suspend the mirror. The canal retains its own bank, pier and two-direction reflection model.

[Building finishes](src/structureFinish.js) combine six material scans with seeded noise, local dampness and occlusion along joints. The [bark map](tools/pack-bark.py) stores normal slopes, ambient occlusion and roughness in one extra 53 KiB download. Lamp posts and tree trunks share the canopy shade draw. High and Ultra on desktop widen the shadow filter in rain. Balanced and mobile use a smaller fixed filter. Performance keeps contact masks and material occlusion and skips dynamic shadow maps and screen-space occlusion. Other tiers project the occlusion radius through the current lens, fading near the frame edges and protecting bright light sources.

[Lighting checks](tools/lighting-check.mjs) render 15 moving views across all ten tracks, 13 weather conditions and four quality tiers. They read the filtered environment back from WebGL, verify that it was captured once, and check that the road mirror activates on wet surfaces. The clear sky's peak green channel measured 29.03 in linear light on the development Mac.

## Release checks

Menu (`art/hujan/review/guide-home.jpg`) · Phone (`art/hujan/review/guide-390-844.jpg`) · Cabin (`art/hujan/review/guide-K02.jpg`) · Course guide (`art/hujan/review/guide-course.jpg`) · Flyover preview (`art/hujan/review/guide-preview.jpg`) · Race in Auto (`art/hujan/review/race-1366-auto.jpg`) · Phone race (`art/hujan/review/controls-drive-auto.jpg`) · Manual throttle (`art/hujan/review/controls-drive-manual.jpg`) · Portrait controls (`art/hujan/review/controls-320-manual.jpg`)

In a 360-frame Kalimalang night-rain [workload check](tools/render-budget.mjs), average draw submissions fell from 188 to 179 on Performance, 241 to 232 on Balanced and 275 to 268 on High. High submitted about 1.71 million triangles per frame.

[Chrome measurements](tools/frame-check.mjs) on the Apple M5 used 240 moving frames per run. At 1366 × 768, Auto presented 60.0 fps. The 844 × 390 emulated touch viewport measured 59.5 fps on Auto and 60.0 fps on Performance. Two Auto touch intervals exceeded 25 ms. These are browser presentation intervals on a Mac. Physical phone thermal performance and battery use remain unverified.

## Reconstruction and tool review

Four [KartaView](public/NOTICE.txt) views provide a sparse reconstruction for the skyline. [The survey](tools/kotaSurvey.py) uses OpenCV and SciPy. The camera baseline is about 92 m. The fitted façade projects with a median error of 0.84 px and a 95th percentile error of 1.48 px in those views. That measures agreement in the photos, not survey accuracy in metres. [The renderer](src/splats.js) projects anisotropic Gaussian splats. Vehicle wear samples the existing model surfaces procedurally. No calibrated multi-view capture exists for each of the vehicles in this project. No Google Street View frames or restricted human scans ship with the game.

| Toolkit entry | Decision for this build |
|---|---|
| 01 Blender MCP | No live MCP endpoint. Blender 5.1 ran locally through its command line for mesh and Cycles work. |
| 02 FreeCAD, 03 OpenSCAD, 04 CadQuery, 05 Manifold | The existing Blender meshes and rigid pivots needed no CAD or new solid boolean pipeline. |
| 06 3D Gaussian Splatting, 09 Nerfstudio, 14 gsplat | The reference CUDA training path was unavailable on this Mac. Vehicle capture coverage and rights for public redistribution also limit training. The game uses its own projection shaders and the sparse street survey. |
| 07 Hunyuan3D | A separate local Mini Turbo study compares inferred vehicle shapes with the game meshes. No checkpoint or inferred vehicle enters the hosted source or build. The [model terms](https://huggingface.co/tencent/Hunyuan3D-2mini/blob/main/LICENSE) restrict output distribution. |
| 08 TRELLIS, 10 TripoSR, 19 InstantMesh | Additional single-image generators cannot establish independent camera or survey measurements. The game uses its fitted Blender geometry. |
| 11 Three.js | Three.js 0.180.0 decodes the compact meshes and runs the full game. Checked in Chrome WebGL 2 with ANGLE Metal on an Apple M5 with 16 GB. |
| 12 SuperSplat, 17 Open3D, 18 MeshLab | No external PLY editing, dense cloud registration or scan repair was needed for the sparse survey. |
| 13 model-viewer | The vehicle packs are compact game JSON with separate rolling parts. The garage uses the race renderer. A local GLB comparison needs control of wheel silhouettes, instancing and materials, so it uses Three.js too. |
| 15 LYGIA | Shared game shaders already handle wet materials, fog and grading. |
| 16 LivePortrait | No portrait animation. |
| 20 trimesh | Checked six decoded Blender parts in the art environment with trimesh 5.2.5. After welding, all six were watertight with zero degenerate faces. Model heights measured 10.738 m for the lamp and 9 m for the fin. Local GLB tooling also uses trimesh 5.2.6 to simplify geometry and check silhouettes. |

The vehicles and props use rigid motion, existing wheel pivots and a static driver. They required no new UniRig skeleton, deformation library or skeletal takes. The live game stays in Three.js. The 28 mm Cycles shot is an offline lighting study.
