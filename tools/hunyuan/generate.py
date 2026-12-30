"""Offline Hunyuan3D-2mini geometry inference. No network or public-build inputs."""
import argparse
import hashlib
import json
from pathlib import Path
import sys
import time

ROOT = Path(__file__).resolve().parents[2]
LAB = ROOT / '.tools/hy3d'
FAMILIES = ('JAK06', 'JAK22', 'K02', 'avanza', 'gran-max', 'K01', 'K03', 'K40',
            'K05', 'canter', 'wagon', 'pickup')
VARIANTS = {'K03': ['K06A', 'K05A', 'K22A'], 'JAK22': ['JAK39'], 'K02': ['K25', 'M26']}
CHECKPOINT = 'tencent/Hunyuan3D-2mini/hunyuan3d-dit-v2-mini-turbo'
SHA = 'bdbcef30dd0149a281e17d5b5b1fdad1122c904e098a42f3100e04e03c247bc4'


def digest(p):
    with open(p, 'rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('vehicles', nargs='*')
    parser.add_argument('--seed', type=int, default=42)
    parser.add_argument('--steps', type=int, default=8)
    parser.add_argument('--grid', type=int, default=256)
    parser.add_argument('--bits', type=int, choices=(4, 8), default=8)
    args = parser.parse_args()
    ids = args.vehicles or FAMILIES
    if any(k not in FAMILIES for k in ids):
        parser.error('Choose a body family from ' + ', '.join(FAMILIES))
    weights = LAB / 'weights'
    if digest(weights / 'model.fp16.safetensors') != SHA:
        raise ValueError('Incomplete or wrong Mini Turbo checkpoint')
    if digest(weights / 'config.yaml') != 'be28205844da01bd5d3c5ba5160f5886fb9765d542483f9d12bda8f17324db5e':
        raise ValueError('Unexpected Mini Turbo configuration')
    sys.path.insert(0, str(LAB / 'native/python/shape'))
    import mlx.core as mx
    from hy3dmlx.pipeline import Hunyuan3DShapePipeline
    import numpy as np
    raw = LAB / 'raw'
    raw.mkdir(parents=True, exist_ok=True)
    mx.set_cache_limit(256 * 1024**2)
    print('Loading', CHECKPOINT, mx.device_info()['device_name'], flush=True)
    pipe = Hunyuan3DShapePipeline.from_pretrained(str(weights), dtype=mx.float16, quantize=args.bits)
    for key in ids:
        path = LAB / 'input' / key / 'input.png'
        params = dict(checkpoint=CHECKPOINT, sha256=SHA, input_sha256=digest(path),
                      seed=args.seed, steps=args.steps, grid=args.grid, bits=args.bits)
        meta, target = raw / (key+'.json'), raw / (key+'.glb')
        if meta.exists() and target.exists():
            saved = json.loads(meta.read_text())
            if saved['params'] == params and saved['output_sha256'] == digest(target):
                print('Reusing', key, flush=True)
                continue
        t = time.monotonic()
        print('Generating', key, flush=True)
        mesh = pipe.generate(str(path), seed=args.seed, num_inference_steps=args.steps,
                             guidance_scale=5., octree_resolution=args.grid, num_chunks=8192,
                             octree_decode=True)
        if len(mesh.faces) < 500 or not np.isfinite(mesh.vertices).all():
            raise ValueError(f'Invalid mesh for {key}')
        mesh.export(target)
        result = dict(params=params, output_sha256=digest(target), faces=len(mesh.faces),
                      seconds=round(time.monotonic()-t, 2), bounds=mesh.bounds.tolist())
        meta.write_text(json.dumps(result, indent=2)+'\n')
        print('Saved', key, result['faces'], 'triangles,', result['seconds'], 's', flush=True)
        del mesh
        mx.clear_cache()


if __name__ == '__main__':
    main()
