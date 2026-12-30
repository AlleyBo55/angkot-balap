"""Run after fleet.py with blender -b --factory-startup -P tools/fleet_normals.py.

Recover smooth normals from the original, unrounded quads. The paint and
wheel packs retain the loop order of the Blender export, including UV splits.
"""
import base64
import json
from pathlib import Path

import bpy
import numpy as np

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.open_mainfile(filepath=str(root / 'art/FleetRefined.blend'), load_ui=False)


def attribute(items, key, width, dtype=np.float32):
    data = np.empty(len(items) * width, dtype=dtype)
    items.foreach_get(key, data)
    return data.reshape((-1, width))


def arch_tangents(p, n, exposure, source, family):
    # Where the concentric arch loops join the straight door, successive
    # columns can be under 1 mm apart but staggered by over 60 mm. Fit a
    # local tangent to the surrounding painted metal instead of trusting
    # those narrow faces. Keep the rolled lip and the recessed tub separate.
    x, y, z = p.T
    # fleet.py assigns a uniform exposure to the flank and grades the lip.
    base = exposure == np.median(exposure)
    _, sy, sz = source['scale']
    y_scale, z_scale = sy / .015, sz / .035
    outer = .042 if family in ('long', 'kapsul') else .052
    for hub in source['hubs']:
        edge = np.abs(z - hub)*sz - source['radius'] - outer
        samples = np.flatnonzero(base & (edge < .28) & (y < 1.2))
        for i in np.flatnonzero(base & (edge < .13) & (y < 1.07)):
            dy = (y[samples] - y[i])*y_scale
            dz = (z[samples] - z[i])*z_scale
            distance = dy*dy + dz*dz
            near = distance < 9
            u, v = dy[near], dz[near]
            # The short vertical radius follows the horizontal body beads.
            # A quadratic fit preserves curvature at the arch shoulder.
            a = np.column_stack((u, v, u*u, v*v, u*v, np.ones_like(u)))
            weight = np.exp(-.25*distance[near])
            b = (x[samples[near]] - x[i])*weight
            coeff, _, rank, _ = np.linalg.lstsq(a*weight[:, None], b, rcond=.01)
            if rank < 6:
                continue
            tangent = np.array([1, -coeff[0]*y_scale, -coeff[1]*z_scale])
            tangent *= np.sign(x[i])/np.linalg.norm(tangent)
            t = min(1., (.13-edge[i])/.09, (1.07-y[i])/.08)
            n[i] += t*t*(3-2*t)*(tangent - n[i])


def normals(collection, source, channel):
    data = base64.b64decode(source[channel])
    size = int.from_bytes(data[:2], 'little')
    vertices = np.frombuffer(data, dtype=[('pos', '<i2', 3), ('uv', '<i2', 2),
                                         ('tint', 'u1')], count=size, offset=2)
    indices = np.frombuffer(data, dtype='<H', offset=2 + 11 * size)
    result = np.zeros((size, 3))
    offset = 0
    for obj in collection.objects:
        if obj.get('channel') not in (('paint', 'roof') if channel == 'paint' else ('wheel',)):
            continue
        mesh = obj.data
        mesh.calc_loop_triangles()
        corners = attribute(mesh.loop_triangles, 'vertices', 3, np.int32).ravel()
        loops = attribute(mesh.loop_triangles, 'loops', 3, np.int32).ravel()
        dest = indices[offset:offset + len(corners)]
        offset += len(corners)
        # Check the match before writing. Subtracting the rig offset during
        # export can put a coordinate on the other side of a 1 mm rounding.
        p = attribute(mesh.vertices, 'co', 3)[:, [0, 2, 1]] * [1000, 1000, -1000]
        uv = attribute(mesh.uv_layers.active.data, 'uv', 2).astype(float) * 10032
        tint = attribute(mesh.attributes['Exposure'].data, 'value', 1)[:, 0].astype(float) * 200
        if (len(dest) != len(corners)
                or np.any(np.abs(vertices['pos'][dest] - np.rint(p[corners])) > 1)
                or np.any(vertices['uv'][dest] != np.rint(uv[loops]))
                or np.any(vertices['tint'][dest] != np.rint(tint[corners]))):
            raise ValueError(f'{collection.name}: {obj.name} does not match the mesh pack')
        # Use jig space. The renderer applies the final scale to both
        # positions and normals when it places the vehicle in the world.
        n = attribute(mesh.vertices, 'normal', 3)[:, [0, 2, 1]] * [1, 1, -1]
        if obj.name.startswith(('Passenger panels', 'Driver panels')):
            arch_tangents(p/1000, n, tint, source, collection.name)
        np.add.at(result, dest, n[corners])

    length = np.linalg.norm(result, axis=1, keepdims=True)
    if offset != len(indices) or np.any(length < .01):
        raise ValueError(f'{collection.name}: invalid {channel} normals')
    result /= length
    if channel == 'paint':
        # Correct only folded side skins. A centre-facing test across the
        # entire body reverses correctly wound lips and recessed jambs.
        u, v = vertices['uv'].T
        result[(u >= 0) & (v < 5016) & (result[:, 0] * vertices['pos'][:, 0] < 0)] *= -1
        # Match adjacent UV charts at their shared positions. The cutoff
        # keeps a folded edge distinct from its opposite face.
        _, ids, counts = np.unique(vertices['pos'], axis=0, return_inverse=True, return_counts=True)
        ids = ids.ravel()
        seams = {}
        for i in np.flatnonzero(counts[ids] > 1):
            seams.setdefault(ids[i], []).append(i)
        for group in seams.values():
            vectors = result[group]
            if np.min(vectors @ vectors.T) > np.cos(np.radians(30)):
                shared = vectors.sum(axis=0)
                result[group] = shared / np.linalg.norm(shared)
    return result


def encode(vectors):
    # Signed octahedral coordinates, 12 bits per axis. Store deltas per
    # component so repeated slopes on the doors and roof compress together.
    unit = vectors / np.abs(vectors).sum(axis=1, keepdims=True)
    xy = unit[:, :2]
    folded = (1 - np.abs(xy[:, ::-1])) * np.where(xy >= 0, 1, -1)
    octa = np.rint(np.where(unit[:, 2:] < 0, folded, xy) * 2047).astype(np.int32)
    x, y = np.diff(octa, axis=0, prepend=[[0, 0]]).T % 4096
    packed = np.array([x, y, (x >> 8) | ((y >> 8) << 4)]).astype('uint8')
    return base64.b64encode(packed.tobytes()).decode('ascii')


output = {}
for pack in ('fleet', 'kijang', 'transit'):
    for name, source in json.loads((root / f'src/{pack}-meshes.json').read_text()).items():
        body = bpy.data.collections[name]
        data = [normals(body, source, channel) for channel in ('paint', 'wheel')]
        output[name] = encode(np.concatenate(data))
        print(name, len(data[0]), 'paint normals,', len(data[1]), 'wheel normals')
(root / 'src/fleet-normals.json').write_text(json.dumps(output, separators=(',', ':')))
