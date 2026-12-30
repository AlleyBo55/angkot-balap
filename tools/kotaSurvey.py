"""Build the north portal's sparse background from local, blurred KartaView views.

Run python tools/kotaSurvey.py /tmp with opencv-python-headless, numpy and scipy.
The cache must contain kota-ID.json (KartaView 2.0/photo/ID response) and
kota-ID.jpg from that entry's imageLthUrl. No unprocessed photos are used.
Sequence 2325006 (3 June 2020), Grab and KartaView contributors, CC BY-SA 4.0.
The reconstruction inherits CC BY-SA 4.0, see public/NOTICE.txt.
"""
import argparse
import json
from pathlib import Path

import cv2
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation
from scipy.spatial import cKDTree

IDS = [766637898, 766637902, 766637906, 766637918]
METRES = np.array([2725, 2750, 2775, 2800])
CENTRE = np.array([640., 297.])
# Manual correspondences only initialize the optical flow and camera fit.
# Roof corners, clock face, distant balconies and crown of the smaller office.
LANDMARKS = np.array([
    [[858,246], [900,242], [889,270], [862,327], [790,309], [838,305], [914,276], [970,276], [1014,273], [1026,275], [1077,273], [917,342]],
    [[824,246], [868,242], [857,271], [828,328], [754,309], [804,306], [878,277], [937,278], [981,274], [994,277], [1044,274], [880,344]],
    [[785,247], [832,243], [819,272], [789,329], [714,310], [764,307], [841,278], [899,279], [943,275], [953,278], [1004,276], [843,345]],
    [[736,222], [787,218], [772,249], [739,309], [659,289], [712,285], [793,259], [856,263], [901,258], [913,263], [966,261], [794,323]],
], dtype=np.float64)


def read_sources(directory):
    photos, gps = [], []
    for identity in IDS:
        path = directory / f'kota-{identity}'
        info = json.loads(path.with_suffix('.json').read_text())['result']['data']
        if (int(info['id']) != identity or int(info['sequenceId']) != 2325006 or
                info['autoImgProcessingStatus'] != 'FINISHED' or
                info['autoImgProcessingResult'] != 'BLURRED'):
            raise ValueError(f'Invalid source {identity}')
        photo = cv2.imread(str(path.with_suffix('.jpg')))
        if photo is None or photo.shape != (594, 1280, 3):
            raise ValueError(f'Expected the 1280 px blurred preview of {identity}')
        photos.append(photo)
        gps.append([float(info[k]) for k in ('lng', 'lat', 'heading')])
    return np.array(photos), np.array(gps)


def camera_centres(gps):
    # Local east/north GPS baseline, expressed in the final road tangent.
    en = (gps[:, :2] - gps[-1, :2]) * [111320 * np.cos(np.radians(gps[-1, 1])), 110574]
    heading = np.radians(gps[-1, 2])
    right, forward = np.array([np.cos(heading), -np.sin(heading)]), np.array([np.sin(heading), np.cos(heading)])
    # CV coordinates point down. Use the game's estimated vertical profile
    # and an estimated 1.6 m dashcam height, as altitude was not recorded.
    t = (3120 - METRES) / 460
    return np.column_stack([en @ right, -1.6 - 12 * t*t*(3-2*t), en @ forward])


def triangulate(uv, centres, rot, focal):
    # Least squares ray intersection, followed by actual reprojection.
    rays = np.concatenate([uv - CENTRE, np.full((*uv.shape[:2], 1), focal)], axis=-1) @ rot.transpose(0, 2, 1)
    rays /= np.linalg.norm(rays, axis=-1, keepdims=True)
    normal = np.eye(3) - rays[..., :, None] * rays[..., None, :]
    rhs = np.einsum('vnij,vj->ni', normal, centres)
    points = np.linalg.solve(normal.sum(axis=0), rhs[..., None])[..., 0]
    local = (points[None] - centres[:, None]) @ rot
    error = local[:, :, :2] * (focal/local[:, :, 2:]) + CENTRE - uv
    return points, error, local[:, :, 2], np.linalg.norm(rays[-1]-rays[0], axis=1)


def fit(gps, centres):
    # Focal length and principal point are not in these preview headers.
    # Regularize near the observed vanishing point and vertical edges.
    yaw = np.radians(gps[:, 2] - gps[-1, 2]) - .225
    pose = np.column_stack([yaw, [.054, .054, .054, .034], [.052, .049, .042, .02]])

    def unpack(x):
        return Rotation.from_euler('YXZ', x[:-1].reshape(4, 3)).as_matrix(), x[-1]

    def residual(x):
        rot, focal = unpack(x)
        _, err, z, _ = triangulate(LANDMARKS, centres, rot, focal)
        prior = (x[:-1].reshape(4, 3)-pose) / [.027, .008, .02]
        return np.r_[err.ravel(), prior.ravel(), (focal-1130)/120, np.minimum(z.ravel()-190, 0)/40]

    x0 = np.r_[pose.ravel(), 1130.]
    result = least_squares(residual, x0, loss='soft_l1', max_nfev=60)
    return unpack(result.x)

# Rectangles only include the stationary skyline of the last frame. Split
# along actual facade boundaries to avoid fitting across different depths.
REGIONS = [
    (593, 299, 628, 317),
    (659, 275, 712, 319),
    (737, 221, 787, 314),
    (790, 261, 850, 320),
    (857, 262, 901, 318),
    (913, 264, 960, 315),
]


def correspondences(photos):
    gray = [cv2.cvtColor(p, cv2.COLOR_BGR2GRAY) for p in photos]
    gray = [cv2.addWeighted(p, 1.0, cv2.GaussianBlur(p, (0, 0), 3), -1., 128) for p in gray]
    mask = np.zeros_like(gray[-1])
    for i, (l, t, r, b) in enumerate(REGIONS, 1):
        mask[t:b, l:r] = i
    # Exclude the streetlight and the foreground decorative fins.
    cv2.line(mask, (751, 212), (764, 320), 0, 10)
    cv2.line(mask, (816, 225), (804, 326), 0, 8)
    cv2.line(mask, (947, 300), (954, 330), 0, 12)
    y, x = np.nonzero(mask)
    src = np.column_stack([x, y]).astype(np.float32)
    groups = mask[y, x]
    # Use the measured motion of the skyline as a coarse initial warp.
    # Refine each point independently, including a reverse consistency test.
    options = dict(winSize=(19, 19), maxLevel=0, flags=cv2.OPTFLOW_USE_INITIAL_FLOW,
                   minEigThreshold=.000001)
    tracked, ok = [], np.ones(len(src), bool)
    for j in range(3):
        seed, _ = cv2.estimateAffinePartial2D(LANDMARKS[-1], LANDMARKS[j])
        guess = cv2.transform(src[:, None, :], seed)[:, 0]
        dest, seen, err = cv2.calcOpticalFlowPyrLK(gray[-1], gray[j], src, guess.copy(), **options)
        back, found, _ = cv2.calcOpticalFlowPyrLK(gray[j], gray[-1], dest, src.copy(), **options)
        ok &= (seen.ravel() == 1) & (found.ravel() == 1) & (err.ravel() < 23)
        ok &= (np.linalg.norm(back-src, axis=1) < 1.3) & (np.linalg.norm(dest-guess, axis=1) < 10)
        ok &= (dest[:, 1] < 375) & (dest[:, 0] > [716, 570, 535][j])
        tracked.append(dest)
    return np.array([*tracked, src], float)[:, ok], groups[ok]


def reconstruct(photos, gps):
    centres = camera_centres(gps)
    rot, focal = fit(gps, centres)
    uv, groups = correspondences(photos)
    xyz, error, depth, spread = triangulate(uv, centres, rot, focal)
    valid = ((np.max(np.linalg.norm(error, axis=2), axis=0) < 2.1) &
             (depth.min(axis=0) > 280) & (depth.max(axis=0) < 1950) &
             (spread > np.radians(.15)))
    # Far facades have weak parallax. Fit a robust vertical plane to the
    # independent triangulations on each face. Keep only supported tracks,
    # rechecking the smoothed position against all four original images.
    points, residuals = [], []
    for group in np.unique(groups):
        ix = np.where((groups == group) & valid)[0]
        if len(ix) < 40:
            continue
        x, _, z = xyz[ix].T
        z0 = np.median(z)
        model = least_squares(lambda p: np.r_[(z-p[0]-p[1]*(x-x.mean()))/(z0*.045), p[1]],
                              [z0, 0.], bounds=([z0*.8, -.85], [z0*1.2, .85]), loss='soft_l1')
        offset, slope = model.x
        ray = np.column_stack((uv[-1, ix] - CENTRE, np.full(len(ix), focal))) @ rot[-1].T
        scale = (offset-slope*x.mean()) / (ray[:, 2]-slope*ray[:, 0])
        pos = centres[-1] + ray * scale[:, None]
        local = (pos[None] - centres[:, None]) @ rot
        delta = local[:, :, :2] * (focal/local[:, :, 2:]) + CENTRE - uv[:, ix]
        err = np.linalg.norm(delta, axis=2)
        agree = ((err.max(axis=0) < 2.5) & (np.abs(pos[:, 2]-z) < .23*z) &
                 (pos[:, 1] < -8))
        ix, pos, err, scale = ix[agree], pos[agree], err[:, agree], scale[agree]
        if len(ix) < 9:
            continue
        tree = cKDTree(uv[-1, ix])
        support = tree.query(uv[-1, ix], k=9)[0][:, -1]
        # Per-point colour uses the registered median, rejecting isolated
        # sky pixels and differences due to a lamp crossing a distant facade.
        cols = []
        for image, pixels in zip(photos, uv[:, ix]):
            u, v = np.rint(pixels).astype(int).T
            cols.append(image[v, u, ::-1])
        rgb = np.median(cols, axis=0).astype(int)
        for j, (r, g, b) in enumerate(rgb):
            if support[j] > 5 or min(r, g, b) > 201:
                continue
            xx, yy, zz = pos[j]
            radius = scale[j] * np.clip(.62*support[j], 1.15, 2.25)
            points.append([round(float(xx), 2), round(float(-yy), 2), round(float(zz), 2),
                           int(r*65536+g*256+b), round(float(radius), 2)])
            residuals.append(err[:, j])
    if len(points) < 1500:
        raise ValueError('Insufficient four-view support')
    print(len(points), 'points. Reprojection error p50/p95/max (px)',
          np.percentile(np.array(residuals)[:, :3], [50, 95, 100]).round(3))
    print('GPS baseline (m)', round(np.linalg.norm(centres[-1]-centres[0]), 2),
          'estimated focal length (px)', round(focal, 2))
    return dict(origin=int(METRES[-1]), sources=IDS, points=points)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache', type=Path)
    parser.add_argument('--out', type=Path, default=Path(__file__).resolve().parents[1]/'src/kotaSurvey.json')
    args = parser.parse_args()
    cv2.setNumThreads(1)
    cv2.setRNGSeed(2325006)
    args.out.write_text(json.dumps(reconstruct(*read_sources(args.cache)), separators=(',', ':'))+'\n')
