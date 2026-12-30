"""Catch unmounted hardware in the two rendered end views at 640 px/m."""
import json
import numpy as np
from PIL import Image
from scipy import ndimage
from generate import FAMILIES, LAB


def check(folder):
    metadata = json.loads((folder/'camera.json').read_text())
    if metadata['ppm'] != 640:
        raise ValueError('Run capture.mjs --contours first')
    faults = []
    for i,name in enumerate(('front','rear')):
        pixels = np.asarray(Image.open(folder/f'{i}-color.png').convert('RGBA'))
        mask = pixels[...,3] > 90
        if not mask.any() or mask[[0,-1]].any() or mask[:,[0,-1]].any():
            raise ValueError(f'{folder.name} {name} empty or clipped')
        groups,_ = ndimage.label(mask, np.ones((3,3)))
        count = np.bincount(groups.ravel())
        # Ignore transparent background, the connected car and isolated
        # edge samples left by multisampling. A detached key slot on JAK06
        # registered as a separate 22-pixel line before it was seated.
        count[0] = 0
        count[count.argmax()] = 0
        for component in np.flatnonzero(count>=4):
            y,x = np.where(groups==component)
            faults.append(f'{folder.name} {name} at ({x.min()}, {y.min()}) '
                          f'has {x.size} separated pixels')
    return faults


if __name__=='__main__':
    faults = [f for key in FAMILIES for f in check(LAB/'contours'/key)]
    if faults:
        raise SystemExit('\n'.join(faults))
    print(f'{2*len(FAMILIES)} fleet end views passed at 640 px/m')
