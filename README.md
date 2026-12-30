# Angkot Balap · Kalimalang

[Play in your browser](https://angkot-balap-kalimalang.airyoasis16384.chatgpt.site/) · [Explore Bekasi and the routes](https://angkot-balap-kalimalang.airyoasis16384.chatgpt.site/panduan/) · [Player guide](GUIDE.md) · [Security](SECURITY.md)

Race a Bekasi angkot along Kalimalang, across the Summarecon flyover or through the streets of Pondok Gede. Choose from 13 angkots and ten preset courses, or draw your own route. Race five AI drivers in solo mode or invite up to five friends. The game runs on Three.js and WebGL 2 with keyboard, touch and optional tilt steering.

## Run locally

Use Node.js 22.13 or newer with npm, Git and a WebGL 2 browser. Development and release checks have been run on Node.js 22.22. The ordinary build needs no Blender installation, account, database or API key.

```sh
git clone --branch master https://github.com/AlleyBo55/angkot-balap.git
cd angkot-balap
npm ci
npm run assets
npm run dev
```

Open [the game](http://127.0.0.1:5173/) or [the Indonesian route guide](http://127.0.0.1:5173/panduan/). Use the address Vite prints if the default port is busy. Select **Garage**, choose an angkot, then choose **Start race**. Saved settings and local bests belong to the current browser.

## Runtime assets

Git contains the game code, text data, tests, license notices and tools. The map binary, images, original race music, Blender scenes, model weights, survey archives and generated builds stay outside Git. The compact JSON geometry in `src/` is a required input shared by the renderer and tests. The web build only reads it.

`npm run assets` restores 105 runtime files (about 31 MB) from the published game into `public/`. It checks each file against [assets.lock.json](assets.lock.json), skips verified copies and refuses redirects or changed local files. It does not need credentials. To use an existing matching asset set instead, pass its `public` directory, containing `roads.bin`, `art/`, the PNG icons and `radio/`.

```sh
npm run assets -- /path/to/existing/public
npm run check:assets
```

If a transfer is interrupted, rerun the command. For a hash mismatch, keep a backup of the changed file and restore a matching copy. The live site can advance beyond an old checkout. Keep a local copy of the assets for releases you need to reproduce. When deliberately changing a runtime file, review its rights and metadata, update its SHA-256 entry and make the matching file available on the game host.

## Controls

| Action | Keyboard |
| --- | --- |
| Accelerate or brake | W / S or ↑ / ↓ |
| Steer | A / D or ← / → |
| Drift | Space while steering |
| Nitro | Shift |
| Fire a pickup or rocket | Q |
| Horn pulse or vehicle skill | E / X |
| Change camera or look back | C / hold R |
| Pause | Escape or P |
| Sound, next track, fullscreen | M / N / F |

On phones, hold the arrows at the screen edges to steer. Automatic throttle starts on green. Use **Settings** to switch to manual throttle or to calibrate tilt steering. The [guide](GUIDE.md) covers vehicle skills, weather, boost timing, multiplayer and offline installation.

## Build and test

Run these from the repository root after restoring the assets.

| Command | Purpose |
| --- | --- |
| `npm test` | Run the Node test suite. The two PostgreSQL integration tests are opt-in. |
| `npm run test:postgres` | Exercise solo and multiplayer scores against the configured test database. |
| `npm run build` | Build the browser client, route guide, Worker and SQL migration bundle under `dist/`. |
| `npm run check:site` | Exercise the built Worker with a temporary in-memory SQLite database. Run after the build. |
| `npm start` | Preview the production client at [localhost](http://127.0.0.1:4173/) using Vite and the local APIs. |
| `npm run portable` | Create `play/Angkot-Balap.html` and `play/Panduan.html` for offline play. |
| `npm run street` | Create the separate `play/Ahmad-Yani.html` street drive. |
| `npm run check:repo` | Inspect the Git index for ignored files, binaries, private paths and common credential patterns. |
| `npm audit` | Check locked dependencies for known advisories. |

For browser checks, install Google Chrome, leave `npm start` running and run `node tools/touch-check.mjs` in another terminal. The project includes Playwright as a development dependency. `node tools/frame-check.mjs 4173` checks desktop and mobile racing. `node tools/render-budget.mjs` estimates rendering costs without a browser.

## Optional services

Copy [the empty template](.env.example) to `.env` only if configuring a service. Restart Vite after changes. Keep the original template blank.

| Setting | Where it runs | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Local server | PostgreSQL connection for leaderboard persistence. With no URL, the PostgreSQL client uses its environment defaults. |
| `VITE_COLYSEUS_URL` | Browser | Separate matchmaking and WebSocket host. Leave blank for built-in local rooms or hosted direct rooms. |
| `VITE_GOOGLE_MAPS_API_KEY` | Browser | Optional map, satellite and 3D views. |
| `VITE_GOOGLE_EMBED_API_KEY` | Browser | Optional embedded map views. |

**Leaderboard.** Create a dedicated database with `createdb angkot_balap` and set `DATABASE_URL` in your local `.env` to its connection URI. The role needs permission to create `angkot_scores` on first use. The integration tests use temporary tables. If PostgreSQL is unavailable you can still play and save personal times locally.

**Multiplayer.** Vite starts a local Colyseus server automatically. For a standalone host run `npm run multiplayer` or build [Dockerfile.multiplayer](Dockerfile.multiplayer) after restoring the assets. The default listener is `127.0.0.1:2567`. Production mode binds to all interfaces. See [room setup and networking](GUIDE.md#multiplayer) before exposing a server.

**Hosted game.** The deployed version uses a Worker with `ASSETS` and a D1 binding named `DB`. Apply [the SQL migrations](drizzle/) in filename order. A separate Sites project needs its own private `.openai/hosting.json`. The build copies this file only when present. The public checkout contains no hosting identity. A static-only upload cannot run hosted scores, room signaling or station updates. Review canonical and sitemap URLs in `index.html` and `tools/guide.mjs` before hosting a fork.

**Radio.** The default playlist works without an owner key. [Radio administration](RADIO.md) explains the separate `.env.radio`, approved destination and Worker secret. Every `VITE_` value is browser-visible. See [security and release checks](SECURITY.md) before publishing.

## Project map

| Path | Contents |
| --- | --- |
| [src/main.js](src/main.js), [src/sim.js](src/sim.js), [src/scene.js](src/scene.js) | Game flow, fixed 120 Hz simulation and Three.js rendering |
| [src/routes.js](src/routes.js), [src/street](src/street/) | Route selection and the standalone street drive |
| [server](server/) | Replay validation, scores, multiplayer, radio and Worker entry point |
| [tools](tools/) | Asset restoration, route processing, Blender scripts, music tools and release checks |
| [test](test/) | Simulation, browser logic, rendering data and server regression tests |
| [public](public/) | Static text files, notices and the local runtime asset directory |

Explore [vehicle construction](VEHICLES.md), [buildings](BUILDINGS.md), [landmarks](PLACES.md), [rain and lighting](HUJAN.md), [street reconstruction](tools/bekasi-survey.md), [reference photos](tools/street-references.md), [the Ahmad Yani drive](STREET-DRIVE.md) and [optional local vehicle experiments](tools/hunyuan/README.md). Art authoring and comparison tools may need separate local inputs described in those guides. Run exporters in a working copy because some replace source data.

## Contributing and licensing

Keep gameplay changes covered by regression tests. Before submitting a change, run the tests and build, inspect `git status --short`, stage only the intended source files, then run `npm run check:repo` and `git diff --cached --check`. Report security issues [privately](SECURITY.md).

The project code uses the [MIT license](LICENSE). The map, photographs, fonts, scans and other third-party material have their own terms. Retain the [credits and licenses](public/NOTICE.txt), [surface notices](public/surface-notices.txt) and [footprint license](public/footprint-license.txt) when redistributing the relevant materials. Routes are adapted for arcade play and are unsuitable for navigation.
