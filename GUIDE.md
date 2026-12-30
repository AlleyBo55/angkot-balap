# Angkot Balap · Player and developer guide

See [the setup guide](README.md#run-locally) for installation and asset restoration. The localhost links below assume the development server is running.

## Install the game

Open [Angkot Balap](https://angkot-balap-kalimalang.airyoasis16384.chatgpt.site/) in your device’s browser and choose **Install** on the main menu. On iPhone or iPad, open Safari and use **Share → Add to Home Screen**. Leave **Open as Web App** enabled if offered.

Closing the install bar dismisses it for the current visit. It returns when you revisit the menu unless the game detects an installation. Some browsers keep the installed app and the browser tab separate. If the bar still appears in a tab, choose **Install → Already installed** there.

The production service worker saves the menu and map, then caches game assets as you use them. Open a race online once before trying to play it offline. Multiplayer, live radio and leaderboard updates need a connection. The standalone HTML file has its own bundled assets and does not register a service worker.

Press W or ↑ to accelerate, S or ↓ to brake and A/D or ←/→ to steer. Shift boosts, Space plus steer drifts, C switches camera and holding R looks back. M toggles audio, F requests fullscreen and Escape pauses. Scrapes and collisions reduce performance. Starting a new run repairs the vehicle. Enter a name on the finish screen to submit, or skip it to keep a local personal best.

## Multiplayer

Open [the public game](https://angkot-balap-kalimalang.airyoasis16384.chatgpt.site/) in a separate browser on each device. Keep the race in the foreground.

1. Choose an angkot in **Garage**. The host picks a preset course and the weather. Custom routes default to Kalimalang Sprint in multiplayer.
2. Open **Multiplayer** and enter a driver name. Use a nickname of up to 20 characters. The game remembers it separately from your solo name.
3. The host selects **Create room** and shares the six-character code. Guests enter the code and select **Join room**.
4. The host selects **Start race** with two to six players. The lobby shows who has joined and how many AI drivers will fill the grid. Six players means no AI. The countdown waits for everyone to load.

Your camera follows your own angkot. The other players have name tags and cyan minimap markers. The top readout shows the nearest player. Everyone shares traffic, roadworks, pickups, vehicle collisions and weapons. Escape opens a menu while racing continues. Guests who leave the lobby free a seat. During the race a departing guest's van continues on automatic throttle and drops out of the player rankings.

Results show your place among players and overall. **Post time as …** uses your room name without another prompt. The multiplayer leaderboard is separate from solo bests. The server checks a single-use ticket and replays the full grid's controls to determine the result. Only your own name goes with your submission. Solo races keep their existing name field.

### Direct rooms on ChatGPT Sites

With no external Colyseus URL the hosted Worker handles room codes in D1 at `/api/duel`. Each guest connects directly to the host via WebRTC. The server discards connection descriptions after pairing and closes the invite on start, cancellation or five-minute expiry. New rooms clean up expired records. A direct connection may expose network addresses between peers, so share the code only with trusted players.

The host orders inputs at 60 Hz. Every browser runs the same 120 Hz simulation. A finished host can return to the menu while other players race. Keep the host tab open until the others finish, since closing it can end their session. The final remaining driver can continue independently. The game uses Cloudflare STUN without a TURN relay. If a network blocks direct play, try another network or the same Wi-Fi.

### Local Colyseus

Follow [local setup](README.md#run-locally), then run `npm run dev`. Vite starts the Colyseus server automatically. PostgreSQL stores leaderboard times. All players must open the same game server. For a phone or second computer on the same trusted Wi-Fi, run the following in the project root and open the **Network** URL printed by Vite on both devices.

```sh
npm run build
npm exec -- vite preview --host 0.0.0.0
```

### Separate Colyseus host

For a separate Node process, run `npm run multiplayer`. It listens on `127.0.0.1:2567` by default and binds to all interfaces when `NODE_ENV=production`. Set `HOST` and `PORT` to override those defaults. Build a dedicated container with `docker build -f Dockerfile.multiplayer -t angkot-multiplayer .`. Use one instance and check `GET /__healthcheck`.

Set `VITE_COLYSEUS_URL` to the browser-accessible server URL before starting Vite or building the client. For an HTTPS site, use an HTTPS endpoint that forwards both HTTP matchmaking and WebSocket upgrades to the same process. With this setting the hosted game uses Colyseus for all rooms. The portable file remains solo.

Rooms live in memory on one server. Anyone with a code can take an open seat before the host starts the race. Empty rooms are disposed, and waiting, loading and racing time out after 5, 2 and 10 minutes respectively. Clients send controls only. The room simulates physics at 120 Hz and sends each player 30 snapshots per second. Network latency affects steering response. Run `node --test test/duel.test.js test/raceFrame.test.js test/multiplayer.test.js test/peerRace.test.js test/signaling.test.js test/gridReplay.test.js` for physics, frame and WebSocket checks.

## Touch controls and loading

On compact screens the main actions include the current angkot and route. Open **Menu** for Leaderboard, Controls, Settings, Radio and Fullscreen (when supported). The touch HUD keeps the centre clear. The map and speed appear at the top. The two lower corners steer. Brake and Drift sit inside the left arrow, with the vehicle skill above. NOS and optional Gas sit inside the right arrow, with Rocket and Klakson above. The cyan strip at the bottom of NOS shows fuel and the gold strip above it shows Burst. Hold NOS for regular nitro or tap when charged. Open **Pause → Driving controls and skill** to change throttle and tilt during solo play.

With the production preview running locally, use `node tools/touch-check.mjs http://127.0.0.1:4173/` to check both throttle modes, the steering edges, simultaneous presses, sliding and cancellation in Chrome. It uses the Playwright dependency installed by `npm ci`.

[Compare phone, iPad and desktop layouts](https://angkot-balap-kalimalang.airyoasis16384.chatgpt.site/devices.html) or open `/devices.html` on the development server. Rotate the phone and iPad to check landscape. **Race HUD** and **Rocket warning** show still samples with the game's actual controls and instruments over cover art. **Home & play** starts an interactive session in the selected frame. To keep GPU usage down only one interactive frame runs at a time. The frame changes CSS viewport size and input profile. Device performance, sensors, cutouts and browser chrome depend on the actual hardware.

On phones and tablets, automatic throttle starts on green. Hold Brake to slow down or stop. Hold either corner arrow and slide across the centre to switch direction. Each finger can hold a separate control. Turn off **Auto throttle** in Settings, Controls or Pause to restore a manual gas pedal.

For motion steering, enable **Tilt steering** in one of those menus, allow motion access if prompted and hold the device steady. Use **Centre** to recalibrate. Turning the screen resets the neutral angle. Arrows override tilt. This requires a supported sensor and a secure connection. Replays contain steering inputs only.

**Start race** shows the selected route, preparation progress and elapsed time until the first frame is drawn. The public build uses completed resource timings weighted by module size for a rough download estimate. Subsequent runs also use a local timing sample for the same quality mode and module cache state. Time spent loading is excluded from the race. Cancel or press Escape to return to the menu.

## Midnight Race

**Midnight Race** starts on by default. Turn it off on the home screen to use your normal weather settings. The switch is saved on the device. The room host chooses the mode for multiplayer. It keeps the regular start, traffic, weapons, skills and pickups. Regular weather returns when the switch is off.

Build turbo pressure on the throttle. Lift or tap the brake while turning in, then accelerate as you straighten out. The chase camera looks into the bend and pulls back under boost. Midnight has separate best times and leaderboards because the five-speed turbo tune changes acceleration.

[Start on Japek Express](https://angkot-balap-kalimalang.airyoasis16384.chatgpt.site/?midnight=1&course=japek-express) to try the 7.74 km Jakarta–Cikampek sprint. The centerline comes from the bundled road map. Its four lit tunnels and roadside scenery are fictional racing features. A link with `midnight=1` or `midnight=0` overrides the saved switch for that visit.

## Weather and previews

**Settings → Weather** starts on **Broad daylight**. A manual choice is saved on this device. Random draws from twelve conditions and skips the previous race's weather. Daylight, heat haze, daylight rain, dark rain and a heavier storm sit alongside normal night, city lights, night rain, foggy night, foggy night rain and two horror nights. Rain is a single instanced draw. Reduced motion removes falling streaks and heat distortion. Weather leaves grip, timers and recorded inputs unchanged.

Choose **Select route → Preview route → Jump to landmark** for a paused view across the street. Press Play or drag the distance slider to resume the road camera. A URL can set the starting course with `course=bekasi-kota`. Preview links also accept a distance in metres and a weather identifier, such as [Summarecon at night](https://angkot-balap-kalimalang.airyoasis16384.chatgpt.site/?preview&course=bekasi-kota&m=2590&weather=citylight&v=4). These preview options do not overwrite saved settings.

## Race Radio

[Add, change or remove playlists and shared tracks](RADIO.md) · [In-game guide](https://angkot-balap-kalimalang.airyoasis16384.chatgpt.site/?radio&v=4)

Music is on by default. The first menu tap, click or keypress starts the route theme. It continues into the race. Pick another song to play the full mix. Changing routes restores the corresponding theme when it is available. **N** skips to the next track during a race. **Radio** on the home screen and in Pause provides song selection, play, pause, seek and music volume. Pausing the music stops automatic starts until you play a track again. The master mute controls both sound effects and music. Changing tabs suspends playback.

The eleven original instrumentals are rendered ahead of time with the scripts in `tools/music/`. The site uses a single streaming player. The portable file instead embeds the music so it can play offline.

| Number | Song | Style | Time | Route |
| --- | --- | --- | --- | --- |
| 1 | Kalimalang Express | Dangdut EDM | 2:17 | Kalimalang Sprint |
| 2 | Jatibening Rush | Drum & bass | 2:16 | Custom route |
| 3 | Neon Bekasi | Synthwave | 2:19 | Bonus track |
| 4 | Tol Barat | Big beat | 2:00 | Pekayon Rush |
| 5 | Kayuringin | UK garage | 2:04 | Hasibuan Run |
| 6 | Gang Pekayon | Koplo funk | 2:00 | Pekayon Circuit |
| 7 | Simpang Cikunir | Gamelan drum & bass | 2:01 | Cikunir Crossing |
| 8 | Patriot City | Disco house | 2:04 | Bekasi Kota |
| 9 | Orbit Galaxy | Progressive trance | 2:00 | Galaxy Park Run |
| 10 | Jatiwaringin Sore | City pop | 2:00 | Jatiwaringin |
| 11 | Lintas Pondok Gede | Angklung house | 2:00 | Pondok Gede |

### Set music for everyone

After configuring [the owner CLI](RADIO.md#for-the-game-owner), run `npm run radio` from the repository root. Enter a comma-separated order such as `3,1,2` to start with Neon Bekasi. Enter a subset such as `2,1` to loop only those tracks. Paste an optional public YouTube playlist URL or enter a dash to remove it. Enter preserves a setting. Confirm with **y**. The live site reads the station on the next page load. A race already in progress continues uninterrupted. Use `npm run radio -- --show` to inspect the saved order.

To add a new song, put an MP3 you can distribute with the game under `public/radio/`. Use a short lowercase filename with hyphens. Append its title, genre, duration in seconds and path to `tracks` in `src/playlist.js` without reordering the existing entries. Publish the new assets, then select their numbers with the same command.

The `Radio → YouTube` menu offers the featured playlist, accepts personal public playlist links and can copy a game link with a playlist preselected. The player loads only on request. Video availability and sign-in depend on YouTube. Closing the menu unloads the video and restores the race soundtrack. [YouTube requires a visible player](https://developers.google.com/youtube/terms/developer-policies). [Spotify widget terms](https://developer.spotify.com/personal/documentation/embeds/terms) require written approval to integrate Spotify content into game functionality.

The public default is stored in D1. The owner command uses a private, git-ignored `.env.radio` with mode 0600 and the server checks the corresponding SHA-256 digest in the Sites secret `RADIO_KEY_HASH`. Keep the key private. A missing key disables changes while guest playback remains available. Do not expose either value in client code. Local Vite and standalone builds use the built-in order.

## Inspect and preview

- Open **Garage → Traffic** to inspect the five traffic bodies, including the [Avanza G](https://angkot-balap-kalimalang.airyoasis16384.chatgpt.site/?garage&traffic=avanza&v=4). Choose **Angkots** to return to your race selection. Traffic models are view-only.
- In [Garage](http://127.0.0.1:5173/?garage&car=jingga), drag horizontally to orbit and vertically to change camera height. Use the wheel or + and − to zoom. Choose Full, Front, Side or Rear. Double-click to reset.
- In [Select route](http://127.0.0.1:5173/?routes&car=jingga), pick a course or draw one, then choose **Preview route**. Follow the selected angkot through the course, scrub to a bend, or switch between 1×, 2× and 4×. Escape or Back to map returns to selection. **Kalimalang · Default** resets the active course immediately and preserves the last saved custom route. [Preview Kalimalang](http://127.0.0.1:5173/?preview&car=jingga).
- The preview is a guided drive with light traffic. It does not consume nitro, alter race results or post times. Reduced-motion playback begins paused. If the renderer is unavailable the trace and distance controls still work.
- Open [Settings](http://127.0.0.1:5173/?settings) for a WebGL 2 check, browser instructions and a sound check. The game uses [the browser's WebGL 2 context](https://developer.mozilla.org/en-US/docs/Web/API/WebGL2RenderingContext) and reports supported HDR and anti-aliasing options. Changing browser acceleration requires action in the browser itself. See [Chrome](https://support.google.com/meet/answer/9302964?hl=en), [Firefox](https://support.mozilla.org/en-US/kb/performance-settings) and [Edge](https://learn.microsoft.com/en-us/deployedge/microsoft-edge-browser-policies/HardwareAccelerationModeEnabled). If an embedded preview limits 3D, open the game directly in a supported browser.
- Choose **Test horn** to listen to the synthesized ten-note telolet without entering a race. It respects mute and uses the same audio buffer as the E key.

## Vehicle skills

Each Garage tile lists its ability and cooldown. Select an angkot to read its effect, active duration and controls before confirming. After GO, press **X** or tap the named skill beside the minimap. Each skill has its own icon and cooldown, and uses no nitro. The bar drains while active and fills again during the cooldown. NOS, Rocket and Klakson are shared. The Pause screen repeats the instructions for the current vehicle.

| Angkot | Skill | Effect |
| --- | --- | --- |
| K01 Pulo Gadung | Ghost Lane | Phase through civilian vehicles |
| K03 Kranji | Redline | Increase acceleration and top speed |
| K06A Kranggan | Roadblock | Drop a braking strip behind the van |
| K40 Pekayon | Iron Shell | Intercept rockets and prevent body damage |
| K02 Pondok Gede | Shock Front | Shove rivals up to 45 m ahead |
| K05 Cikunir | Turbo Start | Accelerate hard at low speed |
| K05A Galaxi | EMP | Cut power to the nearest rival within 100 m |
| K25 Sumber Arta | Pit Crew | Repair damage and straighten body panels |
| K22A Kalimalang | Apex Grip | Increase cornering grip |
| JAK06 Kp. Rambutan | Magnet | Collect nitro across lanes |
| JAK22 Penas | Drift Jet | Gain thrust during a powered drift |
| JAK39 Duren Sawit | Tailwind | Increase power while chasing a rival |
| M26 Perumnas II | Arus Balik | A wave slows rivals up to 36 m ahead or behind. Each hit adds 12% Burst |

See [vehicle references](VEHICLES.md) for the documented local and Jakarta routes behind these game names. Each skill is fictional.

## Race tactics

- For a perfect launch, press the accelerator when the countdown 1 turns green and hold through GO. The timing window is the final 0.36 seconds. Holding the throttle from the start gives a regular launch. Release, brake or hit an obstacle to cancel the extra acceleration.
- Hold NOS or Shift for nitro. Collect the blue pickups, slipstream behind rivals and drift to recover charge.
- Clean overtakes give 25 burst points. Close passes through traffic give 50. Fast drifts on bends can add up to 60 points per second. When the gauge reaches 100, release and tap NOS or Shift for a 1.35 s burst. Contact can cut it short.
- Follow a rival closely at over 47 km/h for about a second. When the draft bar fills, steer out within 1.9 seconds to unleash a 1.55-second Slingshot. Braking, drifting or taking a hit breaks the draft.
- Collect a glowing weapon by driving through it. The Q button and its touch equivalent show the held weapon until you use it. Cyan Vortex tears through multiple rivals ahead, pink Mines drop three charges behind you and gold Ram gives 3.35 seconds of armor and forward thrust. Your rocket reload continues in the background.
- With no pickup held, press Q or tap Rocket to lock the closest rival within 180 m ahead. Reload takes nine seconds. A hit can spin the other angkot, eject panels and light the damaged corner. The rival can fire back once after recovering if still close behind.
- On an incoming warning, steer 1.5 m clear of the red lane and stay clear until impact, or fire a charged horn during the 1.8-second warning. Time the horn within the last 0.35 seconds for a perfect block that fills Burst. Rivals can initiate a rocket attack even when you hold fire. They can also drop a mine on your line. Change lanes or use the horn within 20 m to clear it.
- Press E or tap the horn to spend 32 nitro on a pulse. Rivals within 20 m lose speed and slide according to mass and proximity. The horn takes eight seconds to recharge. Civilian vehicles are unaffected.
- Red fuel drums can set off a chain reaction. An armored charge can set them off and scatter the roadworks without damaging your van. Full damage wrecks an angkot. It coasts for 1.65 seconds before its body is repaired. Earn a takedown on another racer to fill Burst and gain 35 nitro.
- Bumps load the suspension and can dent individual corners. A hard impact can knock the nose or bumper out of alignment, disable a lamp or bend a wheel.

The physics simulation advances at 120 Hz. Rendering interpolates poses for all vehicles. Steering, braking and corner contact use a road-relative arcade model with suspension, tyre grip and mass-dependent angular impulse. Roadwork props topple under gravity and respond to road contact. Five rival driving profiles and civilian traffic signal and check for passing vehicles.

Front runners can answer a rapid launch with NOS. AI pursuit continues beyond rocket range. The extra pace ramps up smoothly as the gap to the leading active human grows from 26 to 84 m, with up to 18% additional cruising speed. Rivals can hold an overtaking boost for up to 3.7 seconds, capped at the same 129% of damage-adjusted top speed as regular player NOS. The driving model still applies braking, grip and collision penalties. When leading solo, watch the gap on the race clock. It turns orange when a rival is gaining quickly within 100 m.

## ChatGPT Sites

The deployed edition serves the Vite client in `dist/client` and an ES module Worker in `dist/server`. The hosted leaderboard uses a separate D1 database, with ordered migrations in `drizzle/`. No local database contents or credentials are uploaded. Build with `npm run build` and run `node tools/site-check.mjs` to test the packaged Worker against a temporary in-memory SQLite database.

Anyone with the link can play. Public times require an anonymous secure browser cookie and one single-use race ticket from POST /api/start. A ticket lasts 35 minutes. The Worker verifies the route, car, elapsed time and input sequence before storing the result. Both posting and ticket issuance are rate limited. Publicly visible fields are nickname, car, time, place and rank. One best result is kept per browser and route. Nicknames can repeat. Clearing browser data loses access to that record. These checks cannot establish who was driving or exclude automated runs.

## Local PostgreSQL score rules

GET /api/leaderboard?route=kalimalang lists the top 50 ranks. POST /api/leaderboard accepts a name, course key, vehicle index and a compact input recording. The server reconstructs the same course and simulates the run at 120 Hz. PostgreSQL stores name, case-insensitive name key, route, car, finish time in milliseconds, place and submission timestamp. The recording is discarded. Equal times share a rank. A run is limited to 30 minutes and 24,000 input changes for submission. Display names are shared, with no login or identity protection. Replays check completion but cannot distinguish human play from automated inputs. This is intended for trusted local use. For a public service, add accounts, throttling and isolated replay workers before exposing it.

`npm test` runs offline checks. `npm run test:postgres` tests against the configured PostgreSQL with a connection-local temporary score table. `npm run portable` makes play/Angkot-Balap.html, a self-contained offline game with browser-local records only.

Run `node tools/mesh-check.mjs` to inspect the assets and road sections. `node tools/race-check.mjs` exercises the race, cameras, sound, steering, contact and boost with test doubles for rendering and audio output. `node tools/render-budget.mjs` simulates 360 frames per quality level and includes a rocket launch and impact. It checks shader and texture preparation and counts visible scene and reflection geometry separately from the shadow and screen passes. These checks cannot measure real GPU performance. `node tools/shaders.mjs` checks the generated shader programs with glslangValidator, which can also be specified via `GLSLANG_VALIDATOR`.

## City and artwork

The graph is an OpenFreeMap extract around Kalimalang drawn from OpenStreetMap. Races widen and smooth streets. Use the route picker to select two points at least 500 m of driving distance apart. The Google Maps link opens directions with waypoints, which can differ from the race line. An optional browser-restricted Maps JavaScript API key in VITE_GOOGLE_MAPS_API_KEY adds the Google basemap to the local picker. The offline edition always uses the bundled map.

Open the [Jingga garage](http://127.0.0.1:5173/?garage&car=jingga), [Caman aerial camera](http://127.0.0.1:5173/?explore=kalimalang&m=1022&car=jingga) or the [90-second Kalimalang tour](http://127.0.0.1:5173/?tour&car=jingga) while the local server is running. The tour travels between 15 stops. Press play if reduced motion is enabled.

[Pondok Gede](https://angkot-balap-kalimalang.airyoasis16384.chatgpt.site/?course=pondok-gede) covers 16.77 km from Bekasi Cyber Park through Pekayon, Taman Galaxy, Cikunir, Dr. Ratna, Jatikramat and Jatimakmur to Plaza Pondok Gede. [Jatiwaringin](https://angkot-balap-kalimalang.airyoasis16384.chatgpt.site/?course=jatiwaringin) runs 5.07 km south from Kalimalang past the campuses to the same plaza. Each race has its own verified times and soundtrack.

Nine built-in routes use mapped roadside outlines with separate landmark models. Bekasi Kota starts beside Grand Metropolitan and heads up Ahmad Yani to the Summarecon flyover. Galaxy Park Run links Grand Galaxy Park to Simpang BCP. The Kalimalang Sprint route goes from Jatibening to Simpang BCP. It uses 101 mapped building outlines for the Blender skyline and 81 additional mapped footprints. The 1,455 side-road segments and 126 candidate entrances add scenery alongside the course. Some outlines are hidden to accommodate the racing line. Building facades, houses between mapped sites, bridges, street furniture and vegetation are artistic reconstructions. See [building data](BUILDINGS.md), [place checks](PLACES.md), [vehicle references](VEHICLES.md) and [credits](public/NOTICE.txt).

Optional Google Maps views are separate from the reconstructed driving scene. The JavaScript API key enables the map, satellite and Google 3D viewers where [coverage](https://developers.google.com/maps/documentation/javascript/3d/coverage) allows. A separate `VITE_GOOGLE_EMBED_API_KEY` enables Street View in the explorer. Without keys the game provides links. These browser keys are visible to clients. [Restrict each key](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys) to the relevant API and site origins. Check billing and [platform terms](https://cloud.google.com/maps-platform/terms) before enabling either service. Restart Vite after editing .env. Rebuild for production.

## Art pipeline

See [the vehicle build](VEHICLES.md) for the current playable fleet and [art notes](ART-PROMPTS.md) for textures. The following command regenerates the base asset library only.

The optional Blender 5.1 scene in `art/Bekasi.blend` contains separate collections for street and angkot parts. To re-generate the file and game mesh data from the procedural source, run the command below. It replaces the Blender file, so preserve any hand edits separately.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python-exit-code 1 --python tools/bekasi.py
```

Each Blender export uses indexed triangles, millimetre positions, compact normals and vertex colours. Meshes are decoded once and shared across the scene. The player keeps full vehicle geometry at every quality level. City sections stream in 120 m increments. The decorative traffic on the elevated roadway and opposite bank uses instanced models.

**Settings → Race quality** defaults to Auto. It uses local device hints to choose a starting level, then adjusts resolution and effects as frame times change. Ultra is available by manual selection. Manual settings keep their chosen resolution budget. Changing the setting applies to the next scene.

| Mode | Desktop limit | Phone and tablet limit | Rendering changes |
| --- | --- | --- | --- |
| Performance | 0.64 MP | 0.46 MP | Contact shadows, a static environment map, reduced wet-road reflections, compact wheels on other vehicles and one post-processing pass |
| Balanced | 1.25 MP | 0.90 MP | Reduced reflections, compact wheels on other vehicles and a 1536 px shadow map (1024 px on mobile) |
| High | 2.10 MP in Auto, 3.69 MP manually | 1.60 MP | Detailed nearby vehicles, up to 2048 px shadows and up to 4× MSAA on desktop |
| Ultra | 8.29 MP (4K) | 2.10 MP | Longer detail range and more frequent reflections, with up to 4096 px shadows on desktop and 2048 px on mobile |

The limits apply to the 3D surface. The HUD and touch controls keep their layout when the surface changes resolution. The game prepares the next road section in advance and simplifies distant traffic. All modes reduce shadow and reflection updates during sustained slowdowns. Under heavier load the game also skips glare and ambient occlusion until frame times recover.

On wet roads the mirrored camera refreshes separately from the environment probe. The mirror omits small trim and uses simpler rolling wheels. To check the rendering workload, run `RACE_WEATHER=night-rain node tools/render-budget.mjs low balanced high`. To measure browser presentation, start the built game with `npm run start -- --port 4173`, then run `node tools/frame-check.mjs 4173` from another terminal. This uses Chrome and the Playwright dependency installed by `npm ci`. An optional second argument specifies a screenshot directory. Compare each moving run against the reported blank page cadence. Touch emulation still uses the host GPU.

All modes use fixed 120 Hz physics and the same leaderboard verification. Rocket, smoke and fire programs are prepared before the countdown. Effect counts and minimap refresh cadence scale with the mode.

Strada (https://github.com/Leonxlnx/Strada) informed the reference study. Vehicle models, effects and surroundings here were built for Angkot Balap.

### Street comparisons

Use the photo preview links below to compare the route with dated street photography. Run `npm run portable` to generate `play/Angkot-Balap.html` for an offline drive.

The daylight panorama follows the world heading and the direction of the sun. Street sections share concrete stains, layered tree crowns, bark, weathered masonry, and repaired asphalt with tyre wear and faded paint. Wet reflections use the existing vehicle probes on Balanced and High. The Performance tier uses a lower-cost sheen. Road material and camera changes leave the driving simulation unchanged.

Open [the Summarecon flyover at 2.55 km](http://127.0.0.1:5173/?course=bekasi-kota&preview&photos&m=2550) or [Kalimalang at 3.30 km](http://127.0.0.1:5173/?course=kalimalang&preview&photos&m=3300). In the game, use **Select route → Preview route → Street photos** on any of the nine surveyed courses. The images are dated KartaView photos. Use **Game view** to see the paused reconstruction at the selected distance. **Street View ↗** launches Google Maps separately at the preview position and heading, including for custom routes. See [street sources and limitations](BUILDINGS.md).

### Bekasi map study

The [street reconstruction guide](tools/bekasi-survey.md) covers the editable Blender map (`art/Bekasi-osm.blend`), cached OSM extracts, mapped road survey, 59 dated photos and the [camera reference index](tools/street-references.md). Run `node tools/route-check.mjs` for the current geometry audit.
