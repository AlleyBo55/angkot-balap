"""Pack Poly Haven Bark Brown 01 NormalGL and ARM 1k maps into one WebP.
Keep the linear data separate from the game's sRGB bark albedo.
"""
from pathlib import Path
import cv2
import numpy as np

base = Path(__file__).resolve().parents[1]
def channels(key):
    name = base / '.tools/sky' / f'bark_{key}.jpg'
    image = cv2.imread(str(name), cv2.IMREAD_COLOR)
    if image is None or image.shape != (1024, 1024, 3):
        raise ValueError(f'Missing 1k source {name}')
    return cv2.resize(image, (320,320), interpolation=cv2.INTER_AREA)[:,:,::-1]

normal = channels('nor_gl')
arm = channels('arm')
# cv2 writes BGRA. Quantise the nearly uniform dry roughness channel to
# keep the lossless alpha block small. No colour conversion on GPU upload.
rgba = np.dstack((arm[:,:,0],normal[:,:,1],normal[:,:,0],arm[:,:,1] & 248))
path = base / 'public/art/bark-surface.webp'
if not cv2.imwrite(str(path),rgba,[cv2.IMWRITE_WEBP_QUALITY,85]):
    raise OSError(path)
decoded = cv2.imread(str(path),cv2.IMREAD_UNCHANGED)
assert decoded.shape == rgba.shape
print(path.name, path.stat().st_size, 'bytes, sampled range', decoded.min((0,1)), decoded.max((0,1)))
