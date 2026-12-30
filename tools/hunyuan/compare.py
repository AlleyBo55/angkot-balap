"""Plot actual GLB silhouettes against the authored vehicles, in game metres."""
import base64
from html import escape
from io import BytesIO
import json
from PIL import Image
import numpy as np
import trimesh
from bake import LAB, ROOT, Views, FAMILIES, digest

report = ROOT/'play/Hunyuan'
labels = {'side':'Side', 'front':'Front', 'top':'Roof'}
entries = []
family_stats = []
glbs = sorted(report.glob('*.glb'),key=lambda path:(path.stem not in FAMILIES,path.stem))
for path in glbs:
    identity = path.stem
    info = json.loads(path.with_suffix('.json').read_text())
    if digest(path)!=info['baked_sha256']:
        raise RuntimeError(f'Changed GLB {identity}')
    reference = Views(LAB/'input'/identity,masks_only=True)
    mesh = trimesh.load(path,force='mesh',process=False)
    # bake() seats the mesh on y=0. Put it back into the capture frame.
    mesh.apply_translation([0,info['source_floor_m'],0])
    plots = {}
    def plot(angle, source, fit):
        # Categorical plot. Each sample is outside, game only, AI only or both.
        data = source.astype('uint8')+2*fit.astype('uint8')
        graph = Image.fromarray(data)
        graph.putpalette([18,29,43,39,224,224,255,170,39,87,109,133])
        buffer = BytesIO()
        graph.save(buffer,format='PNG',bits=2)
        plots[angle] = base64.b64encode(buffer.getvalue()).decode()
    stats = reference.comparison(mesh,plot=plot)
    if identity == info['source_body']:
        family_stats.append(stats)
    fields = []
    for angle,name in labels.items():
        shared = 100*stats[angle]['silhouette_iou']
        mm = stats[angle]['edge_p95_mm']
        fields.append(f'<td><button title="Enlarge {name}" aria-label="Enlarge {identity} {name}">'
                      f'<img src="data:image/png;base64,{plots[angle]}" alt="{escape(identity)} {name}"><span>{shared:.1f}%</span> · {mm:g} mm</button></td>')
    entries.append(f'<tr><th scope="row">{escape(identity)}<small>{info["triangles"]:,} tris</small></th>{"".join(fields)}</tr>')
    print(identity, ' '.join(f'{k} {v["silhouette_iou"]:.3f} / {v["edge_p95_mm"]}mm' for k,v in stats.items()), flush=True)

if not entries:
    raise SystemExit('No GLBs')
summary = {a:np.median([x[a]['silhouette_iou'] for x in family_stats]) for a in labels}
print('Median shared silhouette area per body', summary)
font = base64.b64encode((ROOT/'node_modules/@fontsource/barlow/files/barlow-latin-700-normal.woff2').read_bytes()).decode()
page = """<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Angkot Balap · Body outlines</title>
<style>
@font-face{font-family:Barlow;src:url(data:font/woff2;base64,FONTDATA);font-weight:700}
*{box-sizing:border-box}body{background:#0a1019;color:#e8f1fd;margin:0 auto;padding:30px clamp(10px,3vw,40px);max-width:1280px;font:700 16px/1.45 Barlow,sans-serif}
h1{font-size:clamp(28px,4.6vw,55px);margin:3px 0;letter-spacing:-.02em;line-height:1.1}p{max-width:820px;color:#bbcbdb}a,b{color:#ffd022;text-decoration:none}
header,section{display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px}header{margin:0 0 18px;letter-spacing:.04em}
section{justify-content:start;gap:clamp(10px,2vw,26px);font-size:clamp(13px,1.7vw,16px)}i{width:12px;height:12px;background:#576d85;display:inline-block;margin-right:6px}
table{width:100%;table-layout:fixed;border-spacing:0;margin-top:16px}th,td{text-align:center;padding:8px 3px;border-bottom:1px solid #22364c}
th:first-child{width:15%;text-align:left}thead{position:sticky;top:0;background:#0a1019;color:#d5e3ed}
small{display:block;font-size:13px;color:#9daec2}button{color:#acbccd;border:0;width:100%;background:#121d2b;padding:9px 2px;cursor:zoom-in;font:inherit;font-size:clamp(13px,1.7vw,16px)}
button span{color:white}button:hover,button:focus-visible{outline:2px solid #ffce21}img{display:block;width:100%;height:clamp(90px,13vw,190px);object-fit:contain;margin:0 auto 6px}
dialog{background:#121d2b;border:1px solid #40556d;color:white;cursor:zoom-out;width:min(96vw,1100px);text-align:center}
dialog img{height:min(70vh,740px);margin-bottom:15px}dialog::backdrop{background:#050b14d9}
@media(max-width:640px){th:first-child{width:19%;font-size:14px}small{display:none}button span{display:block}header{font-size:14px}td,th{padding:6px 2px}}
</style>
<header><b>ANGKOT BALAP &nbsp; / &nbsp; LOCAL STUDY</b><a href="Fleet.html">Open 3D fleet</a></header>
<h1>Where the body lines differ</h1>
<p>COUNT finishes on BODIES inferred bodies. Each view compares a Hunyuan GLB with the matching game vehicle at the same scale. The percentage shows how much of their combined silhouette overlaps. The distance covers 95% of the nearest outline matches in both directions. Smaller distances mean closer outlines.</p>
<p>These values measure agreement with game geometry. The original dimensions come from the game, so this comparison cannot validate real vehicle dimensions. Select any view to enlarge it.</p>
<section><span><i style="background:#27e0e0"></i>Game only</span><span><i style="background:#ffaa27"></i>Hunyuan only</span><span><i></i>Shared</span></section>
<table><thead><tr><th>Vehicle</th><th>Side</th><th>Front</th><th>Roof</th></tr></thead><tbody>ROWS</tbody></table>
<dialog><img alt=""><div></div></dialog>
<script>
const zoom=document.querySelector('dialog')
for(const button of document.querySelectorAll('button'))button.onclick=()=>{
 const chart=button.querySelector('img')
 zoom.firstElementChild.src=chart.src
 zoom.firstElementChild.alt=chart.alt
 zoom.lastElementChild.textContent=chart.alt+' · '+button.innerText.replace(/\\s+/g,' ')
 zoom.showModal()
}
zoom.onclick=()=>zoom.close()
</script></html>"""
(report/'Contours.html').write_text(page.replace('COUNT',str(len(entries))).replace('BODIES',str(len(family_stats))).replace('FONTDATA',font).replace('ROWS',''.join(entries)))
