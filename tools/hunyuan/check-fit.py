"""Check offline fit, axle registration and PBR export for the entire fleet."""
import json
import numpy as np
import trimesh
from bake import ROOT, LAB, FAMILIES, VARIANTS, SHA, digest

fleet = ROOT/'play/Hunyuan'
vehicles = set(FAMILIES).union(*VARIANTS.values())
assert {file.stem for file in fleet.glob('*.glb')} == vehicles
for identity in sorted(vehicles):
    file = fleet/(identity+'.glb')
    meta = json.loads(file.with_suffix('.json').read_text())
    key = meta['source_body']
    assert meta['params']['sha256'] == SHA
    assert digest(file) == meta['baked_sha256']
    assert digest(LAB/'input'/key/'input.png') == meta['params']['input_sha256']
    assert identity in [key]+VARIANTS.get(key, [])
    # Regression. A free rotation originally rolled the APV by 13 degrees
    # and left the tyres on the other side suspended above the turntable.
    rotation = np.array(meta['rotation'])
    assert np.allclose(rotation[1],[0,1,0]) and np.isclose(np.linalg.det(rotation),1)
    mesh = trimesh.load(file,force='mesh',process=False)
    assert np.isfinite(mesh.vertices).all() and np.isfinite(mesh.visual.uv).all()
    assert np.isfinite(mesh.vertex_normals).all()
    assert len(mesh.faces) == meta['triangles'] <= 18000
    assert abs(mesh.bounds[0,1]) < 1e-4
    original = np.array(json.loads((LAB/'input'/key/'camera.json').read_text())['size'])
    assert np.allclose(mesh.extents,original,rtol=.015)
    mat = mesh.visual.material
    for channel in (mat.normalTexture,mat.baseColorTexture,mat.metallicRoughnessTexture):
        assert channel.size == (1024,1024)
        assert np.asarray(channel).std() > 1
    for axle in meta['axle_fit']:
        before = axle['generated_m']-axle['target_m']
        assert abs(before+axle['shift_m'])<=abs(before)+1.e-5
    pts = mesh.vertices
    edges = []
    for x in (-1,1):
        for z in (-1,1):
            quad = pts[(x*pts[:,0]>.25)&(z*pts[:,2]>.4)]
            edges.append(float(quad[:,1].min()))
    assert max(edges)<.010, (identity,edges)
    if identity == 'JAK06':
        assert meta['comparison_to_source_body']['side']['silhouette_iou']>.94
    print(identity, len(meta['axle_fit']), 'registered axles, maximum quadrant clearance', round(1000*max(edges),1),'mm')
