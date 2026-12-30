# Local vehicle comparison

The race loads the Blender vehicle packs in `src`. These tools use the game as an offline reference. They never upload a vehicle or put a model checkpoint, comparison image or generated GLB into the game. Keep the Hunyuan results local. Sections 1(l) and 5(c) of [Tencent's licence](https://huggingface.co/tencent/Hunyuan3D-2mini/blob/f90a0f7df7d5e6f71109cf333f6a95a0ae3194a6/LICENSE) restrict where the outputs can be used and displayed.

## Inputs

From the project root, `node tools/hunyuan/capture.mjs` uses local Chrome and the Playwright dependency installed by `npm ci`. Give it space-separated IDs to recapture a subset. It records all 13 route liveries and five representative civilian bodies by default. The game has nine moving traffic slots with repeated body types.

Each vehicle gets a transparent 1024 px studio render, six orthographic colour views and six linear material views at 192 pixels per metre. The studio render is the sole shape input. The orthographic views supply the liveries and roughness/metalness. Everything goes under `.tools/hy3d/input`. On another camera or GPU tiny rendering differences may invalidate the input checksum.

To compare two revisions of the **playable** meshes, keep an earlier copy of the entire input directory and run this after capturing the new build.

```sh
node tools/hunyuan/body-review.mjs .tools/hy3d/line-before/input .tools/hy3d/input play/Bodywork
```

Open `play/Bodywork/index.html` locally. The four axis views show paint without studio lighting. Choose Studio for the three-quarter view. Click either frame to magnify both at the same location.

## Inference and baking on Apple silicon

The development Mac already uses the following local paths. Check them before downloading anything.

- `.tools/hy3d/native` holds [Hunyuan3D-Swift](https://github.com/ZimengXiong/Hunyuan3D-Swift/tree/292331f4d26ddb80b9dcea6bcb5629ff82f12b82/python/shape) at `292331f4d26ddb80b9dcea6bcb5629ff82f12b82`. Use its `python/shape` environment with `uv sync --no-dev --frozen --python 3.12`.
- `.tools/hy3d/weights` contains `config.yaml`, `model.fp16.safetensors` from the [Mini Turbo shape directory](https://huggingface.co/tencent/Hunyuan3D-2mini/tree/f90a0f7df7d5e6f71109cf333f6a95a0ae3194a6/hunyuan3d-dit-v2-mini-turbo) and the repository's `LICENSE`. `generate.py` verifies the weights and configuration against pinned SHA-256 values. Keep the 3,822,584,202-byte weight file for future runs.
- `.tools/hy3d/.pack-venv` uses Python 3.12 with `fast-simplification==0.2.0 numpy==2.6.0 pillow==13.0.0 scipy==1.18.1 trimesh==5.2.6 xatlas==0.0.11`.

```sh
D=.tools/hy3d
"$D/native/python/shape/.venv/bin/python" -u tools/hunyuan/generate.py
"$D/.pack-venv/bin/python" -u tools/hunyuan/bake.py --variants
"$D/.pack-venv/bin/python" tools/hunyuan/check-fit.py
"$D/.pack-venv/bin/python" tools/hunyuan/compare.py
cp "$D/weights/LICENSE" play/Hunyuan/LICENSE
node tools/hunyuan/bundle-viewer.mjs play/Hunyuan
node tools/hunyuan/check-viewer.mjs play/Hunyuan "$D/previews"
```

Supply the same body IDs after `generate.py` and `bake.py --variants` to update individual families. The default generates 12 shapes. K03 supplies K06A, K05A and K22A, K02 supplies K25 and M26, and JAK22 supplies JAK39. Each livery uses its own sources. A matching seed, checkpoint, input image, inference settings and output checksum allow an existing shape to be reused.

## Reading the result

`play/Hunyuan/Fleet.html` embeds the GLBs for offline inspection in Chrome. Orbit, change the vehicle, switch to clay to see the actual mesh, or switch to Fleet to see procedural instancing. Idle scenes stop rendering.

Hunyuan estimates a single rigid mesh. It can fuse wheels, close a doorway, round the body or miss a mirror. Baking preserves the model's vertical axis and chooses a heading by measuring side, front and roof silhouette overlap. It fits the game bounds, estimates tyre centres from the lowest 75–87 mm of the silhouettes, then adjusts each axle region locally with a smooth falloff below the beltline. The correction is capped at 230 mm. The result is simplified to 18,000 triangles and unwrapped with xatlas. The JSON sidecars record the axle shifts in metres. It combines the game paint and finish with normals from the dense geometry and a local occlusion estimate. The three embedded 1024² maps are sRGB base colour, linear tangent-space normal and linear occlusion/roughness/metalness. These are projected materials. No multi-view scan or Hunyuan paint model is involved.

Each JSON sidecar identifies the source family and includes side, front and top silhouette intersection-over-union and a symmetric 95th-percentile contour distance in millimetres. Both compare the generated geometry with our authored game meshes after fitting the overall scale. They do not establish real-world accuracy. The playable versions retain articulated steering and suspension, the fitted cabin and the corrected door geometry.


Open `play/Hunyuan/Contours.html` to compare the final GLBs with the game from the side, front and above. Cyan marks areas occupied only by the game mesh. Amber marks areas occupied only by the inference. The report reads each GLB again after export and restores the original camera coordinates for the overlay.

The first APV and Gran Max trial freely rotated and rescaled points to fit three sparse masks. Rotation made one rear wheel hover. Side silhouette overlap was 87.49% and 83.04% respectively. Keeping the wheel plane horizontal and fitting the lower arcs increased those figures to 95.64% and 93.41%. The regression in `check-fit.py` compares the APV wheel regions with the floor and checks the vertical axis of each export. These scores are measured after fitting against the same game views.
