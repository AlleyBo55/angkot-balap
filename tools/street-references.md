# Street reference photos

[The reference index](street-references.json) contains selected [KartaView](https://kartaview.org/terms) camera metadata from April through June 2020. The metadata, filtered and matched to routes with some bearings estimated, is © Grab and KartaView Contributors under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The game carries a [smaller set of dated previews](../src/streetPhotos.json) with [individual credits](../public/NOTICE.txt).

## Reading the index

Look up a course by its key, then find the distance `d` in metres in its `forward` array. Use the photo ID in the [public photo API](https://kartaview.org/doc/photos). For example, [895189318](https://api.kartaview.org/2.0/photo/895189318) shows the bend on Pekayon Rush at 1,600 m. The response's `imageLthUrl` links to a preview. Check that the road, direction and landmarks agree before using a photo. Some previews may no longer be available.

| Route | Forward | Reverse only | Limits of the forward matches |
| --- | ---: | ---: | --- |
| Kalimalang Sprint | 218 | 0 | Every 25 m through 5,425 m |
| Pekayon Rush | 87 | 53 | First match at 950 m. Gap between 1,650 and 2,300 m |
| Hasibuan Run | 58 | 63 | Last match at 1,425 m |
| Pekayon Circuit | 67 | 0 | Gap between 1,075 and 3,350 m |
| Cikunir Crossing | 175 | 0 | Gaps from 4,000 to 4,700 m and 4,700 to 5,225 m. Last match at 6,050 m |
| Bekasi Kota | 77 | 41 | First match at 1,025 m |
| Galaxy Park Run | 140 | 21 | Gap between 450 and 1,550 m |
| Jatiwaringin | 203 | 0 | Every 25 m through 5,050 m |
| Pondok Gede | 579 | 16 | Largest gaps from 3,225 to 3,900 m and 6,325 to 7,000 m. Last match at 16,750 m |

At each 25 m sample the script compares the preview camera position and bearing against the route preview's `viewpoint`. It accepts a position difference under 20 m and an angular difference under 20°. It prefers forward views and gives extra weight to recorded headings. A reverse-only match is within 20° of the opposite direction. Reverse the sides of the street when reading these views. An empty interval means this selection of sequences yielded no qualifying match. Roads beside or above each other can still produce ambiguous matches.

On Bekasi Kota, [the first ramp view](https://api.kartaview.org/2.0/photo/766637790) at 2,300 m and [the skyline](https://api.kartaview.org/2.0/photo/766637918) at 2,800 m bracket the Summarecon crossing. Use the gallery arrows to compare the approach, steel screen, and descent in sequence 2325006 from 3 June 2020. The camera distances use the route centreline and the deck elevation is an estimate.

For two Jatiwaringin stops the script prefers clear daytime views among qualifying forward matches. [Frame 806720558](https://api.kartaview.org/2.0/photo/806720558) shows both elevated decks at 225 m. [Frame 806720850](https://api.kartaview.org/2.0/photo/806720850) shows the bridge fencing and overhead crossing at 1,375 m. The final approach to Plaza Pondok Gede comes from sequence 2394110, captured on 14 June 2020.

The Pondok Gede course starts at Bekasi Cyber Park. Its ten offline stops share [the Pekayon storefronts](https://api.kartaview.org/2.0/photo/951758598) with Pekayon Circuit and [the plaza approach](https://api.kartaview.org/2.0/photo/813202578) with Jatiwaringin. The script selects that same approach at 16,525 m on Pondok Gede and 4,825 m on Jatiwaringin. The photo gallery jumps from 8,675 to 14,900 m because the selected April and May previews in this stretch were unavailable when the gallery was assembled. The index retains the qualifying camera metadata.

For sequences with all bearings reported as zero the script writes `heading: null`. It records `inferred` from the GPS locations of the immediately preceding and following frames only if they are between 2 and 120 m apart. All bearings are degrees clockwise from north. The index omits private, inactive and unprocessed frames and selects only public community entries marked blurred with a preview URL. Photo IDs are used once per route. Different routes can share a camera location.

## Rebuilding

Run from the Kalimalang project directory. Choose a cache outside the served files.

```sh
cache=$(mktemp -d)
node tools/street-references.mjs "$cache" --fetch > "$cache/index.json" &&
  diff -u tools/street-references.json "$cache/index.json"
```

The script reads selected sequence pages in order, pauses between requests, and downloads metadata only. Reuse the same directory and omit `--fetch` to reproduce the result offline. The public records can change. Review differences before replacing the committed index. For any new offline stop, check the preview visually, preserve the original JPEG, and record its ID, capture date and API source in `public/NOTICE.txt`.

```sh
node --test test/streetReferences.test.js test/routePreview.test.js test/roadSurface.test.js
```
