# Angkot Balap · Jalan Ahmad Yani

> Paths under `art/` refer to local authoring and review files outside the Git checkout. See [setup and assets](README.md#runtime-assets).

Open the offline drive (`play/Ahmad-Yani.html`) in Chrome. Watch a 12-second run (`art/ahmad-yani/test-drive.mp4`) or see the touch layout (`art/ahmad-yani/phone.jpg`). The clip is a silent capture with scripted controls at 30 FPS. The interactive build uses the existing Patriot City theme and the game’s engine and impact audio.

The drive loops the 1,080–2,160 m section of the existing Bekasi Kota route. It has its own entry point, so it does not affect ranked replays, the deployed site or the race package. Select an angkot in the top bar to start a new drive. WASD and the arrow keys control steering, throttle and brakes. Use E for the horn, M for sound, P to pause and F for the frame breakdown (`art/ahmad-yani/timings.jpg`). Touch controls appear on coarse pointers. A clean close pass builds a multiplier. Contact costs speed and clears it.

## Vehicle correction

Front comparison (`art/ahmad-yani/K02-front.jpg`) and rear comparison (`art/ahmad-yani/K02-profile.jpg`) show the previous K02, the rejected trial and the correction, in that order. The trial widened and lifted the greenhouse and tipped the bonnet. With the original fitted camera and 26 photo landmarks in [coachfit.py](tools/coachfit.py), RMS reprojection error rose from **7.61 to 12.52 pixels**. The original fitted geometry is restored. The older saved camera gives 7.67 pixels for the original and 12.19 for the trial. The rear glass measures 57.6 pixels against 57 in the reference. These are one-view measurements at 739 × 415. The original photo is absent. The project retains its manually marked points.

All 22 variants from the front (`art/ahmad-yani/fronts.jpg`) · Rear views (`art/ahmad-yani/cars.jpg`) · Layer checks (`art/ahmad-yani/fleet.json`)

All seven passenger and five traffic bodies retain their source positions, original panel UVs, track, trim and cabin layout. Blender projects narrow wheel arch returns against the exterior triangles. The trucks and pickup receive a second deposit layer for cargo. Wetness, age, height and tyre position affect the distribution. High detail uses 2,600 Gaussian ellipses on the chosen angkot and 520 on each nearby traffic shell, plus a further 520 for separate beds and boxes. The close detail fades with distance. Disabling just these deposits changed pixels on every variant.

The exterior uses Rob Tuytel’s [Metal Plate 02](https://polyhaven.com/a/metal_plate_02) under [CC0](https://polyhaven.com/license). The 1K colour sheet is sRGB. A second WebP stores normal X and Y, roughness and occlusion. Both use two-metre tiles and vehicle-specific offsets. The procedural Gaussian centres and axes are sampled from the fitted meshes. There was no suitable verified overlapping photo set of the same stationary vehicle for a learned 3D Gaussian reconstruction. No external vehicle model was substituted.

### Vehicle references

The route numbers refer to the game fleet. These model-family examples illustrate structure and materials. A livery or a model year can differ from the exact photographed vehicle. [Project dimensions, source photos and handling assumptions](VEHICLES.md) give the underlying reference choices.

| In-game vehicles | Body and photographic comparison |
| --- | --- |
| K01 | [Daihatsu Espass angkot](https://commons.wikimedia.org/wiki/File%3ADaihatsu_Espass_angkot.jpg) |
| K03, K06A, K05A, K22A | [Carry ST100](https://www.mobilmotorlama.com/2016/02/suzuki-carry-1000-st100.html) and [local Bekasi angkot](https://commons.wikimedia.org/wiki/File%3ARed_Angkot_in_Jatiwaringin_Bekasi_19092026.jpg) |
| K02, K25, M26 | [Kijang Super long body](https://www.mobilmotorlama.com/2015/03/toyota-kijang-super-kf40kf50.html) and [rear elevation](https://commons.wikimedia.org/wiki/File%3AToyota_Super_Kijang_%28rear%29%2C_Denpasar.jpg) |
| K40 | [Kijang Kapsul F80](https://www.mobilmotorlama.com/2015/06/toyota-kijang-kapsul-kf-lf-rzf-607080.html) |
| K05 | [Carry Futura in passenger service](https://commons.wikimedia.org/wiki/File%3AMikrotrans_JAK.06_Suzuki_Carry_1.5_Futura.jpg) |
| JAK06 | [APV](https://ecommerce.umcsuzuki.com/penjualan-unit-detail/102) and [JAK.06 livery on a Carry](https://commons.wikimedia.org/wiki/File%3AMikrotrans_JAK.06_Suzuki_New_Carry.jpg) |
| JAK22, JAK39 | [Gran Max in Mikrotrans trim](https://commons.wikimedia.org/wiki/File%3AMikrotrans_JAK.01_Daihatsu_Gran_Max.jpg) and [JAK.39 on a Mega Carry](https://commons.wikimedia.org/wiki/File%3AMikrotrans_JAK.39_Suzuki_Mega_Carry.jpg) |
| T0, T4 | [Canter FE 74 HD](https://www.ktbfuso.co.id/product-detail/canter-fe-74-hd/) and [related cargo box](https://commons.wikimedia.org/wiki/File%3AFusoCanterFE71Box.jpg) |
| T1 | [Gran Max Blind Van](https://commons.wikimedia.org/wiki/File%3A2024_Daihatsu_Gran_Max_blind_van.jpg) |
| T2, T6 | Generic roof wagon with [Taruna comparison](https://www.mobil123.com/dijual/daihatsu-taruna-fgx-jawa-barat-bekasi-jaya/4607923) |
| T3, T5, T8 | [Avanza 1.3 G](https://commons.wikimedia.org/wiki/File%3A2013_Toyota_Avanza_1.3_G%2C_Kuta.jpg) and [first-generation brochure](https://autocatalogarchive.com/wp-content/uploads/2022/01/Toyota-Avanza-2004-ID.pdf) |
| T7 | Market pickup with [Colt cab and bed comparison](https://commons.wikimedia.org/wiki/File%3AColt_T120SS_pickup.jpg) |

## Fixed street comparison

KartaView on left, final daytime comparison on right (`art/ahmad-yani/street-check.jpg`)

The left image and each round’s reference are [KartaView 766637622](https://api.kartaview.org/2.0/photo/766637622) from June 3, 2020. © Grab and KartaView Contributors, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The paired images resize this reference alongside the game frame. Reference adaptations retain that license. [The BCP approach](https://api.kartaview.org/2.0/photo/766637458), [northern approach](https://api.kartaview.org/2.0/photo/766637766) and [Jalan Ahmad Yani at night](https://www.riderstreetview.com/blog/ahmad-yani-street-living-plaza-night/) give additional context.

The right image uses the daytime survey camera at 1,650 m, eye height 1.61 m, vertical FOV 35°, 1,280 × 594, seed 766637622, time zero. The normal chase camera starts at 55°. The survey checks the physical street in comparable daylight. It cannot establish a rain or night match.

Five largest visible differences, by approximate screen area

1. The near vehicles occupy less of the frame. The dark market pickup has a different bed, load and cab from the yellow flatbed. The centre MPV is a different generation.
2. The cloudy sky has less white glare and less variation in brightness near the horizon.
3. The left hospital has less continuous pink wall area, smaller windows and a different street setback. The foreground building overlaps it.
4. The crowns are regularly spaced, with weaker branch and shadow detail. The shopfronts under them are too uniform.
5. The bridge sign, curved lamps and motorcycle differ in scale and finish. The rider has a simplified helmet, jacket and pose.

The frame score is mean absolute RGB channel error on an 8-bit scale. Smaller is closer. It is sensitive to traffic placement, so a small improvement alone is weak evidence.

| Round | Single target and verdict | Error |
| --- | --- | ---: |
| Start (`art/ahmad-yani/rounds/0.jpg`) | Same location and lens | 46.55 |
| 1 (`art/ahmad-yani/rounds/1.jpg`) | Place the pickup and MPV convoy in the camera’s sightline | 45.12 |
| 2 (`art/ahmad-yani/rounds/2.jpg`) | Diffuse daylight and flatten overcast cloud contrast | 42.23 |
| 3 (`art/ahmad-yani/rounds/3.jpg`) | Calibrate hospital wall and glass colours | 41.92 |
| 4 (`art/ahmad-yani/rounds/4r.jpg`) | Reduce the height after the first crowns hid the hospital | 40.18 |
| 5 (`art/ahmad-yani/rounds/5r.jpg`) | Reject the larger board that obscured the game sign | 40.28 |
| 6 (`art/ahmad-yani/rounds/6r.jpg`) | Bring the filtering scooter nearer | 40.03 |
| 7 (`art/ahmad-yani/rounds/7.jpg`) | Add the missing near-side curved light using the existing fixture. Overall score tied | 40.03 |
| 8 (`art/ahmad-yani/rounds/8.jpg`) | Trim the nearest canopy at the hospital entrance | 39.76 |
| Delivered build (`art/ahmad-yani/street-check.jpg`) | Recheck with the restored fleet and new finishes | 39.64 |

The eight-round review stopped here. The timed KRL above a footbridge is staged for the driving loop. The actual railway crosses beneath the flyover farther north. The pavement walkers use rigid instanced coats, independent strides and analytic leg joints. They are simplified background figures. The loop has no pedestrian collisions or ragdolls.

## Performance and verification

A [14.2-inch MacBook Pro with M5](https://support.apple.com/en-al/125405), 16 GB, ran the offline file in headless Chrome on ANGLE Metal at a 1,512 × 982 CSS viewport, DPR 2. The adaptive starting buffer measured 1,798 × 1,167 pixels. Three separate 180-frame drives per variant used the same 1/60 s input sequence after warmup. Wall-clock presentation intervals came from requestAnimationFrame, separately from simulation steps. The table gives medians of the three run averages.

| Trial | Frame ms | CPU ms | GPU frame ms | Result |
| --- | ---: | ---: | ---: | --- |
| Baseline | 16.666 | 1.707 | 6.787 | Already capped at about 60 FPS |
| Skip transform traversals (`art/ahmad-yani/performance.jpg`) | 16.851 | 1.753 | 6.442 | Reverted after slower frame pacing |
| Skip hidden traffic updates (`art/ahmad-yani/hidden-traffic.jpg`) | 16.666 | 1.594 | 6.552 | Retained. CPU difference about 0.11 ms |

Each comparison shows baseline, trial and the absolute pixel difference multiplied by eight. Both stills had zero differing pixels. The retained version averaged about 261 draws and 1.217 million triangles per frame with a median p95 interval of 16.7 ms. CPU submission medians per active pass were street plus shadows 1.033 ms, reflection 0.680 ms, extraction 0.015 ms, horizontal bloom 0.006 ms, vertical bloom 0.003 ms and grade 0.009 ms. These are submission times. GPU queries cover the whole frame because individual render passes can overlap. Haze shares the street and grade work. The road mirror has an independent update cadence. No further cuts in resolution, fog, light density or shadows were required on this machine. The controller allows 70–100% of the initial buffer while avoiding reductions during CPU stalls.

An accelerated seven-loop check kept 62 scene children and 58 textures. Resident geometries went from 289 to 295 by the second loop and stayed at 295. These are resource counts, not a full heap profile. Desktop input and an emulated 852 × 393 touch viewport both worked. No physical phone or 144 Hz display was tested. Timing is representative of this short run, not a guarantee for every event or device.

## Reproduction

- Build the standalone file with `node tools/street-build.mjs`. Main tuning lives in [motion.js](src/street/motion.js).
- Use `node --test test/streetDrive.test.js` and `node tools/street-check.mjs`. The browser check uses the local Playwright dependency and Chrome. It toggles the deposit meshes separately from the street and checks the original angkot positions.
- Use `.venv-art/bin/python -B tools/coachfit.py` for landmark registration and wheel contact. The source photo is not included. Use `?inspect&day&survey&m=1650` on the offline file for the survey.
- [Blender geometry script](tools/street-coachwork.py) rebuilds the separate arch mesh pack. The optional YANI_PREVIEW path saves a local geometry study.

## 3D toolkit review

| Tools | Status and role |
| --- | --- |
| 05 Manifold 4.0.0 and 20 trimesh 5.2.5 | Used in the project fit check. Constructed the four tyre envelopes, checked separate watertight components and ground height, then measured the K02 shell and photo fit. |
| 11 Three.js r180 | Used for the standalone WebGL2 renderer and the vehicle and street captures. Verified in Chrome with Playwright 1.56.1. |
| 01 Blender MCP | No bridge was available. Blender 5.1.0 ran locally in background mode. The script used the existing twelve families and ray-projected the additional arch sections. |
| 06 Graphdeco, 09 Nerfstudio, 12 SuperSplat, 14 gsplat, 17 Open3D, 18 MeshLab | No verified multi-view vehicle captures or fitted radiance field to register, train, clean or export. The browser uses the project’s own seeded ellipse renderer. The M5 has Metal, without CUDA. |
| 02 FreeCAD, 03 OpenSCAD, 04 CadQuery | Outside scope. The retained stock meshes provide the axle and surface references. No manufacturing drawings or STEP assemblies were needed. |
| 07 Hunyuan3D, 08 TRELLIS, 10 TripoSR, 19 InstantMesh | Outside scope. Inferred replacement bodies would discard the calibrated silhouettes. |
| 13 model-viewer, 15 LYGIA, 16 LivePortrait | Outside scope. The build uses its existing Three.js mesh packs and shaders. No standalone AR preview or facial animation was requested. |

Rigid wheel pivots and instanced limb transforms require no replacement skeleton. The private scan library did not provide a matching cleared animated pedestrian or vehicle. No private person scan, paid service, external upload or third-party mesh was used.
