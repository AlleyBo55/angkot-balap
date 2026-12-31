# Angkot body and reference guide

> Paths under `art/` refer to local authoring and review files outside the Git checkout. See [setup and assets](README.md#runtime-assets).

## Route boards

The garage shows each route code and one recognizable place on that line. Bekasi codes omit the directory’s punctuation to fit the display. Local roof signs use the shorter number found on vehicles, such as 02 and 05A. Mikrotrans window signs keep the JAK prefix.

The nine K routes appear in the [Bekasi transport directory](https://dishub.bekasikota.go.id/id/trayek) and [Bekasi’s 2021 fleet tables 6.50 and 6.51](https://portalsatudata.bekasikota.go.id/upload/file/6850abe6175927268086a35431f41e84.pdf#page=134). Those historical records include both local and cross-boundary services. The three JAK entries follow the [Transjakarta Mikrotrans directory](https://transjakarta.co.id/layanan/mikrotrans).

| Garage | Documented route or corridor |
|---|---|
| K01 Pulo Gadung | Perumnas III – Pulo Gadung |
| K03 Kranji | Pasar Kranji – Pondok Gede – Kampung Rambutan |
| K06A Kranggan | Pondok Gede – Kampung Rambutan – Kranggan |
| K40 Pekayon | Pekayon – Pondok Gede – Kampung Rambutan |
| K02 Pondok Gede | Terminal Bekasi – Pondok Gede |
| K05 Cikunir | Terminal Bekasi – Cikunir |
| K05A Galaxi | Terminal Bekasi – Galaxi |
| K25 Sumber Arta | Sumber Arta – Terminal Bekasi |
| K22A Kalimalang | Pondok Gede – Kalimalang – Wali Kota |
| JAK06 Kp. Rambutan | Kampung Rambutan – Pondok Gede |
| JAK22 Penas | Dwikora – Penas Kalimalang |
| JAK39 Duren Sawit | Kalimalang – Duren Sawit |
| M26 Perumnas II | [Mikrolet M26](https://www.transportumum.com/jakarta/mikrolet-/) · Bekasi – Kampung Melayu |

Bekasi lists two K-22.A services. The green angkot references the Kalimalang variant in table 6.51. The other is Sumber Arta – Pondok Gede in table 6.50. Race courses are independent of these passenger routes. The directory entries establish the names and codes only. Present-day timetables, exact stops and individual vehicle assignments can change.

## Body and paint references

The 13 liveries share seven body families. The supplied photos guide silhouettes, door configurations and trim. Matching a particular paint scheme and body to a route is an artistic choice, as are the driving characteristics and damage behavior. A [K-02 survey](https://ejournal3.undip.ac.id/index.php/jkm/article/download/11833/11488#page=3) describes Kijang and APV vehicles. [Suzuki's account of Carry conversions](https://www.suzuki.co.id/news/peringati-hari-angkutan-nasional-intip-karoseri-suzuki-carry-yang-warnai-angkot-jakarta?page=0) illustrates how coachbuilders adapt a base vehicle.

| Photo | Garage selection | Shape reference |
|---|---|---|
| 1 | K01 | [Zebra Espass](https://www.mobilmotorlama.com/2015/09/daihatsu-zebra-espass-s91-s92.html), approximate identification |
| 2, 3, 7, 9 | K03, K06A, K05A, K22A | Short cab-over [Carry ST100](https://digilib.ptdisttd.ac.id/2868/1/DRAFT%20KKW%20FINAL%20M%20ALFIAN%20IQBAL%20DZULFIKRI.pdf#page=47) |
| 4 | K40 | [Kijang Kapsul F80](https://www.mobilmotorlama.com/2015/06/toyota-kijang-kapsul-kf-lf-rzf-607080.html) |
| 5, 8 | K02, K25 | [Kijang Super KF50](https://www.mobilmotorlama.com/2015/03/toyota-kijang-super-kf40kf50.html) |
| 6 | K05 | [Carry Futura](https://suzukimarket.wordpress.com/products/suzuki-carry-real-van/) |
| 10 | JAK06 | [APV Blind Van](https://ecommerce.umcsuzuki.com/penjualan-unit-detail/102) |
| 11, 12 | JAK22, JAK39 | [Gran Max](https://daihatsu.co.id/product/granmax-mb/) |

Traffic references include the [first-generation Avanza](https://autocatalogarchive.com/wp-content/uploads/2022/01/Toyota-Avanza-2004-ID.pdf) and [Fuso FE 74 HD](https://www.ktbfuso.co.id/wp-content/uploads/2023/02/Flyer-Colt-FE-74-HD-Feb-25-Website.pdf#page=2). Game dimensions in `src/bodies.json` give length, width, height, wheelbase and rolling radius in metres. These dimensions and the locations of trims and hardware are approximations.

Civilian traffic now includes a [Daihatsu Gran Max Blind Van](https://daihatsu.co.id/en/tips-and-event/tips-sahabat/detail-content/harga-gran-max-blind-van/). The Avanza has reworked shoulders, lamp clusters and wheels. The box truck adds a cab fairing, convex mirror and revised front optics. Drivers signal and brake using lamps mounted at model-specific points.

## Mass, wheels and photo references

The links below show comparable bodies, equipment and variants. They are external references. The game uses its own meshes and paint. A photo cannot establish the weight, passenger load or exact trim of an individual angkot.

**Game mass** adds the estimated driver or payload to the mass used to tune engine and brake force in [vehicleDynamics.js](src/vehicleDynamics.js). **WB** is the simulated wheelbase in millimetres. Tyres are the sizes shown by the linked sources. Rolling radii follow the game's hub and fender geometry. A gross vehicle weight (GVW) includes the allowable load and cannot substitute for an empty weight.

| Body and visual reference | WB | Reference tyre | Game mass, kg | Weight evidence and assumptions |
|---|---:|---|---:|---|
| [Zebra Espass 1995](https://cintamobil.com/review-mobil/review-daihatsu-zebra-espass-1995-aid906) | 2,080 | 175/70 R13 | 1,170 + 75 | A [1995 1.3 listing](https://www.mobil123.com/dijual/daihatsu-espass-jawa-timur-kademangan/3363943) gives 990 kg empty. The simulation allows extra mass for the converted body and seating. |
| [Carry 1000 ST100](https://www.mobilmotorlama.com/2016/02/suzuki-carry-1000-st100.html) | 1,940 | Unverified | 1,020 + 75 | [Transport study, p. 47](https://digilib.ptdisttd.ac.id/2868/1/DRAFT%20KKW%20FINAL%20M%20ALFIAN%20IQBAL%20DZULFIKRI.pdf#page=47) supports the wheelbase. The enclosed minibus mass is estimated from the smaller body and the Futura comparison. |
| [Carry Futura Real Van](https://suzukimarket.wordpress.com/products/suzuki-carry-real-van/) | 1,970 | 175/70 R13 | 1,070 + 75 | Real Van specifications give 1,050 kg empty. [Carmudi](https://www.carmudi.co.id/journal/review-suzuki-carry-futura-spesifikasi-dan-harga/) lists 1,070 kg for the Futura. |
| [Kijang Super KF50 long](https://www.mobilmotorlama.com/2015/03/toyota-kijang-super-kf40kf50.html) | 2,500 | [185/70 R14 replacement](https://www.dlaiqa.com/2017/05/tekanan-angin-ban-toyota-kijang-super.html) | 1,260 + 90 | A related [1995 Grand Extra long-body listing](https://www.mobil123.com/dijual/toyota-kijang-grand-extra-lgx-jawa-tengah-ngawen/19436602) gives 1,285 kg empty. The tyre is an owner's fitment. |
| [Kijang Kapsul F80, long LGX](https://cintamobil.com/review-mobil/review-toyota-kijang-lgx-diesel-2003-kijang-kapsul-facelift-generasi-terakhir-aid1156) | 2,650 | 195/70 R14 | 1,430 + 90 | A [2001 LGX 1.8 listing](https://www.mobil123.com/dijual/toyota-kijang-lgx-dki-jakarta-joglo/7838002) gives 1,440 kg empty. The body reference shows the diesel facelift. |
| [Suzuki APV Blind Van](https://ecommerce.umcsuzuki.com/penjualan-unit-detail/102) | 2,625 | 185/80 R14 | 1,280 + 90 | [UMC APV Arena](https://suzukiumc.co.id/soengkono/mobil/apv-arena/10) reports 1,160–1,325 kg empty across passenger trims. This bounds an estimate for the conversion. |
| [Gran Max 1.3 minibus](https://daihatsu.co.id/product/granmax-mb/) | 2,650 | 165 R13C | 1,220 + 90 | [Daihatsu's 2022 brochure](https://cms-2023.daihatsu.co.id/assets/3ccfe451-09a4-4315-b2fc-49c2ba339a6e#page=1) gives 1,840 kg total for the 1.3 MB. Empty mass is estimated. |
| [Fuso Canter FE 74 HD](https://www.ktbfuso.co.id/product-detail/canter-fe-74-hd/) | 3,350 | 7.50-16-14PR | 3,750 + 1,050 | Fuso gives 2,530 kg for the bare chassis and cab, 8,250 kg GVW. The game adds a cargo box, fairing and partial load. |
| [Gran Max 1.3 Blind Van](https://daihatsu.co.id/en/tips-and-event/tips-sahabat/detail-content/harga-gran-max-blind-van/) | 2,650 | 165 R13C | 1,190 + 360 | [Daihatsu](https://cms-2023.daihatsu.co.id/assets/3ccfe451-09a4-4315-b2fc-49c2ba339a6e#page=1) gives 2,000 kg GVW. The van carries a partial delivery load. |
| [Avanza 1.3 G](https://autocatalogarchive.com/wp-content/uploads/2022/01/Toyota-Avanza-2004-ID.pdf#page=1) | 2,655 | [185/70 R14](https://www.toyota.astra.co.id/corporate-information/news-promo/read/panduan-ukuran-ban-toyota-avanza-dari-generasi-ke-generasi) | 1,090 + 120 | The 2004 brochure gives 1,005 and 1,085 kg empty for two trims. The simulation uses the heavier end as a reference. |
| Roof wagon, [Taruna FGX comparison](https://www.mobil123.com/dijual/daihatsu-taruna-fgx-jawa-barat-bekasi-jaya/4607923) | 2,625 | 205/70 R15 | 1,440 + 150 | The 2002 Bekasi listing gives 1,240 kg empty. The game's generic wagon uses a heavier body with roof gear and a hatch spare. |
| Market pickup, [Colt L300 comparison](https://www.mobil123.com/dijual/mitsubishi-colt-l300-l300-dki-jakarta-sunter/6627257) | 2,625 | [185R14C 8PR](https://microsite.mitsubishi-motors.co.id/owner-manual/media/file/originals/post/2021/08/31/owners-manual-l300-07-model-year.pdf#page=26) | 1,160 + 420 | The 2016 flatbed listing gives 1,165 kg empty. The generic pickup keeps the wagon's longer axle spacing and carries market freight. |

The simulation uses fixed 120 Hz steps. Tyre force is limited by axle load and cornering demand. The Bekasi Kota flyover changes speed through gravity and lightens the suspension over the crest. Centre-of-gravity heights, load distribution, brake force and grip are handling estimates. Launch, nitro and abilities keep their arcade tuning. Weather affects presentation and leaves recorded race inputs reproducible.

## Checking the shape

Use the garage camera buttons to compare the front, side and rear of each family. For offline studies, use the matched Blender render commands below. The reference photos have their own camera angles and lighting.

`tools/coachfit.py` fits a perspective camera to 26 manually chosen points in photo 5 (739 × 415). The K02 mesh, named Jingga in the Blender files, now projects with 7.67 px root mean square error on these points. This measures alignment from one camera. It cannot establish an overall percentage match. The same script checks the geometry with Trimesh and Manifold. Compare the earlier fitted angle (`art/JinggaFit.jpg`) with the rear (`art/JinggaRear.jpg`). These Blender renders use different lighting and materials from WebGL.

The 02 trim revision adds recessed grille vanes, fluted lamps, bumper returns and window channels. All seven body types use the existing fitted paint surfaces. In the garage, light strips reflect along the beltline. Rubber, painted panels, glazed areas, metal and lens components use separate shading responses. The game uses these changes at all visible distances.

For a repeatable color check, `tools/panel-check.py` compares six marked areas against the supplied photo using ImageMagick and NumPy. Mean absolute per-channel error on a 0–255 scale changed from 48.11 to 13.95 across those samples. See the earlier (`art/validation/jingga-before.json`) and original calibration (`art/validation/jingga-after.json`) measurements. These are patch averages for this fitted Blender angle only. The rear panel and roof still differ from the reference.

An earlier geometry adjustment reduced the landmark error from 10.56 to 9.14 px. The previous (`art/validation/before-body.json`) and updated (`art/validation/after-body.json`) Blender samples show a mean channel error of 14.61 and 13.68 respectively. The rear quarter and roof still differ from the reference. Compare Kijang 02 (`art/validation/jingga-proof.jpg`), Carry 05A (`art/validation/classic.jpg`), TR (`art/validation/futura.jpg`) and the rear (`art/validation/classic-rear.jpg`). Game shading, lens effects and the interactive camera are separate from these renders.

## Vehicle finishes

The [garage](https://angkot-balap-kalimalang.airyoasis16384.chatgpt.site/?garage&car=k02) lets you inspect every angkot and all five civilian bodies. Drag to move the studio reflections across the panels. The renderer separates lacquer, trim, rubber, glass and ribbed lenses. The paint keeps its chipped edges, rubbed door panels and road grime. Collisions can dent the metal, scuff the paint and crack the glass further.

The lamps and fittings share a draw call per assembly. Blender marks the glass on each lens, including the amber indicators mounted low in the bumpers. `tools/lamp_pack.py` writes those vertex ranges alongside the geometry. This confines the reflector pattern to the glass and lets the grille, bezels and plates keep their own finish. The editable assemblies are `FasciaStock.blend`, `KijangLightsStock.blend` and `CoachLightsStock.blend` in `art/`.

The garage generates one filtered lighting map per visit at 128 pixels per cube face on phones and Performance, or 256 elsewhere. The race reuses the street reflections and quality settings. On targets without multisampling, the final colour pass softens high-contrast edges. This filter switches off at the first level of sustained frame pressure. Shadow resolution and the race pixel budgets are unchanged.

Angkots retain their modeled cabins. For traffic vehicles, the window shader approximates seats and headrests as the camera moves. The smaller oncoming cars share one mesh with separate texture coordinates for the front, sides, hatch and wheels. Their paint varies per instance while glass, wheels and lamps stay neutral.

## Current body revisions

The windscreen and side glass now meet the roof along a continuous curve. The Espass has a rounded nose, swept headlamps and a narrow grille. The ST100 and Futura have different windscreen slopes and rear quarter windows. The Kijang Super has squarer arches than the Kapsul. The APV has an open sliding door and the Gran Max has a recessed two-leaf entrance and a roof display. The models keep the wheelbase for each chassis, so the Mikrotrans conversions can differ from the photos in door width and rear overhang.

Each family has its own beltline, recessed lower door and rolled wheel opening. The stock profiles keep their wheelbases. The revised body packs include new contours at the doors, wheel wells and lamp housings. The detailed and distant wheels use the same rolling radius in metres. Run `node --test test/renderBudget.test.js test/vehicleNormals.test.js` to check the wheel geometry, axle spacing, windscreen profile and shading across all seven bodies.

M26 uses a blue long-wheelbase Kijang interpretation. It is a historical route reference. Its ability, colour and specific coachwork are game choices. All seven family shells now use rounded noses, bowed glazing and contoured mirrors. The first curved-nose pass measured 9.32 px RMS. The earlier reshaped fender and recessed grille pass measured 9.01 px on the same landmarks. The change prioritizes three-dimensional corner shape over this single-view score.

The silver traffic MPV takes its swept headlamps, curved hood, wheel arches and greenhouse from the supplied silver Avanza photos. The grille combines cues from both generations, including [Avanza G references](https://www.mobil123.com/dijual/toyota-avanza-g-dki-jakarta-tanjung-duren/8334708). Other shape references include the [Daihatsu Taruna](https://lacakharga.com/kendaraan/daihatsu-taruna-oxxy-fgx-2006), [Colt T120SS](https://www.carmudi.co.id/dijual/mitsubishi-colt-t120ss-flat-bed-jawa-barat/7528798), [Fuso FE 74 HD](https://srikandi.com/cars/series/fe-74-hd) and [Gran Max](https://cintamobil.com/mobil-daihatsu-gran-max-blind-van-dijual-dki-jakarta/2023-minivan-aid47441842). The other traffic models use the curved glazing and mirror helpers in `tools/traffic.py`. The bald driver is a fictional, shared cabin model in `tools/interior.py`. The packed game renders a separate lighting and damage pass over this geometry. Distant scenery traffic uses simplified assets.

## Checking panel lines and surface finish

The [door glass profiles](src/door-glass.json) align the Blender window openings, interior door cards and exterior rubber. The body shader clips the livery at the arches and panels. [Door tests](test/doorGlass.test.js), [coachwork tests](test/coachAlignment.test.js) and [traffic panel tests](test/trafficPanels.test.js) cover the seven angkot chassis and five traffic bodies. Check both sides and inspect the Carry front corners at high magnification. A small amount of texture stretching remains there.

The [paint tile](src/paintFinish.js) stores two normal components, roughness variation and flake in one 256 × 256 linear texture. It repeats over 512 mm and stays attached to the moving panel. Broader wear and dirt come from a separate surface field. In the K02 aisle (`art/validation/fleet/K02-cabin.jpg`) and JAK06 seating (`art/validation/fleet/JAK06-seats.jpg`), seat seams and buttons shade the vinyl. The rubber mat catches the light on its ribs. Bench positions and entry widths follow the existing body fits.

The [race renderer](src/raceInstances.js) combines rolling wheels with matching geometry and materials, and collects the different chassis contact masks into one texture array. Steering, wheel rotation, suspension and damage remain independent. The [tyre effects](src/tyreSmoke.js) read the rear axle centres from the same wheel pivots. These captures (`art/validation/fleet/tyre-wakes.jpg`) show shoulder dust, sliding tyres and wet spray under braking.

## Race sound

The exhaust in `src/roadAudio.js` is synthesized in the browser. The firing pattern, wheelbase-based pitch and resonances are artistic approximations. Throttle, automatic shifts, boost and damage affect the sound as you drive. The nearest vehicle is audible on its side of the road. Tyre rumble follows speed, rain adds spray, and the mapped toll decks produce a short reflection. The hood camera softens exterior noise.

To hear these layers clearly, pause the music in Race Radio, leave game audio enabled and start a race. Press **C** to switch cameras and **M** to toggle all sound. Run `node --test test/roadAudio.test.js test/abilityFx.test.js test/telolet.test.js` to check the engine, mix and tactical sounds.

## Building the assets

The game uses the checked-in mesh exports directly. To regenerate, preserve any hand edits to the corresponding Blender scenes and JSON files first. Run the following in the game directory on a Mac with Blender 5.1 and the Node dependencies installed. The Python environment is only for checking geometry and solving the reference camera.

```sh
python3 -m venv .venv-art
.venv-art/bin/python -m pip install -r tools/art-requirements.txt
BLENDER=/Applications/Blender.app/Contents/MacOS/Blender
for part in interior fleet fleet_normals fascia kijang_lamps coachlights rolling
do
  "$BLENDER" --background --factory-startup --python-exit-code 1 --python "tools/$part.py" || break
done
.venv-art/bin/python tools/coachfit.py /private/tmp/angkot-camera.json
node tools/mesh-check.mjs /private/tmp/angkot-k02.json --k02
"$BLENDER" --background --factory-startup --python-exit-code 1 --python tools/grid.py -- /private/tmp/angkot-k02.json /private/tmp/angkot-camera.json
"$BLENDER" --background --factory-startup --python-exit-code 1 --python tools/keyart.py
```

`tools/fleet.py` writes the editable scene to `art/FleetRefined.blend` and keeps the earlier `art/Fleet.blend` for comparison. Regenerate `src/fleet-normals.json` with `tools/fleet_normals.py` whenever the fleet meshes change. The script matches the original Blender quads to the exported triangle corners and joins smooth UV seams. It fits a curved surface to the metal surrounding each wheel arch, where narrow triangles can twist reflections. It stores each normal as two 12-bit octahedral coordinates, with distant wheels after the painted body. This keeps reflections smooth even though the game rounds vertex positions to millimetres.

To inspect a location on the tour, export the chosen second and pass the output to the grid renderer. This example uses Caman. Replace 18.8 with 77.8 for the BCP area.

```sh
node tools/mesh-check.mjs /private/tmp/bekasi-tour.json --tour=18.8
"$BLENDER" --background --factory-startup --python-exit-code 1 --python tools/grid.py -- /private/tmp/bekasi-tour.json
```

The exported scene captures geometry and selected textures. WebGL adds the game HUD, live reflections, dynamic signs, effects and moving traffic.

### Comparing the seven body families

The current shell, glazing, trim and light modules share a forming pass in `tools/coachwork.py`. Sills and side windows have separate profiles for the two Carry bodies, Espass, Kijang, Kapsul, APV and Gran Max. Steel wheels have shallow street tread. Run the Blender exporters for Fleet, Fascia, KijangLights, CoachLights and Rolling after changes.

Run `.venv-art/bin/python tools/coachfit.py` for the K02 alignment check. With the reference camera fixed in `art/validation/coach-camera.json`, the error over 26 landmarks went from 7.92 to 7.67 px in this revision. Across six vertical samples of the rear passenger window including the seal, the mean projected height changed from 58.5 to 57.6 px. The corresponding hand measurements in photo 5 average 57 px. The edge samples use interpolation with clamping at the ends. These are estimates from one view of one vehicle.

To render the exported meshes for all families in Blender, run the following commands from the game directory.

```sh
node tools/mesh-check.mjs /private/tmp/angkot-six.json --fleet
mkdir -p /private/tmp/studio
"$BLENDER" --background --factory-startup --python-exit-code 1 --python tools/grid.py -- /private/tmp/angkot-six.json /private/tmp/studio
```

## Photo textures and vehicle details · 31 December 2026

These revisions supersede the earlier descriptions of skin reuse and registration lettering. Keep the baked Blender packs and their wheel, wear and lighting pivots. The per-family files in `src/vehicles/` fit cached surfaces and optics to the body before rendering. The mounted shared shaders retain steering, four-corner crush, lights and instancing. Severe crush can separate rigid fittings from the sheet metal. Individual door loss is outside the current AB damage model.

| Fleet | Local fit | Limits |
|---|---|---|
| K01, ST100 routes | Straightened seals, dividers, service lettering, hinges and lamps on the existing painted sheets | Drawn surfaces. Reference photos used for shape only |
| K02, K25, M26 and K40 | Kijang family paint, quarter glass, bonnet and seals | Drawn, partial single-view KF50 fit. Exact F80 view unavailable |
| K05 and JAK06 | Futura rear optics and APV service marks, lighting and retained distant fascia | Donor lamps and livery. APV striping is a composite |
| JAK22 and JAK39 | Gran Max light, door graphics, stripe and route-board fit | JAK.33 photo donors. Right and rear inferred |
| Civilian cars | Avanza optics and grille, fitted blind van and generic wagon, anonymized MPV sheet | Different Avanza year. Wagon and van use Gran Max light samples |
| Delivery | Canter cab and market pickup, corrugation, rails and badges | FE71 donors on FE74 shape. Cargo and rear fittings drawn |
| Two-wheel traffic | Underbone, scooter, helmet, jacket, courier and waiting poses | Simplified at distance. Bike variants combine local samples |

Nearby and distant mesh reductions now preserve separate paint islands. Generated number plates are blank, including those on the other carriageway. The road and podium shaders also use a Bekasi frontage sheet. All new texture sources, modifications and licence links are listed separately from MIT code in `public/NOTICE.txt`. The [image pack](https://github.com/AlleyBo55/angkot-balap/releases/tag/images-v2) contains the runtime sheets. Check their hashes against `assets.lock.json`. The photo licenses do not establish permission to use operator names, manufacturer logos or vehicle likenesses.
