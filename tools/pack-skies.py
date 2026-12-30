"""Pack the CC0 Radiance inputs listed in public/NOTICE.txt for the sky shader.

Run python tools/pack-skies.py after placing the 2k .hdr files in .tools/sky.
Requires NumPy and OpenCV with Radiance and WebP support.
"""
from pathlib import Path
import cv2
import numpy as np

root = Path(__file__).resolve().parents[1]
for source, name, gain in [('sunflowers_puresky', 'awan', .68), ('approaching_storm', 'badai', 1)]:
    field = cv2.imread(str(root / '.tools/sky' / (source + '.hdr')), cv2.IMREAD_UNCHANGED)
    if field is None or field.shape != (1024, 2048, 3) or field.dtype != np.float32:
        raise ValueError(f'Expected a linear 2K Radiance map for {source}')
    # Log radiance, twelve stops around linear white. Only the upper hemisphere
    # is needed. The lower hemisphere uses the street panorama at probe time.
    sky = np.clip(field[:512] * gain, 1/64, 64)
    code = np.rint((np.log2(sky) + 6) * (255/12)).astype(np.uint8)
    path = root / 'public/art' / (name + '-hdr.webp')
    if not cv2.imwrite(str(path), code, [cv2.IMWRITE_WEBP_QUALITY, 97]):
        raise OSError(path)
    stored = cv2.imread(str(path), cv2.IMREAD_UNCHANGED).astype(np.float32)
    decoded = np.exp2(stored * (12/255) - 6)
    ev = np.abs(np.log2(decoded / sky))
    error = np.percentile(ev, 95)
    print(f'{name}: {path.stat().st_size} bytes, peak {decoded.max():.1f}, p95 {error:.3f} EV')
    if error > .16 or decoded.max() < 32:
        raise ValueError(f'Invalid HDR data in {path}')
