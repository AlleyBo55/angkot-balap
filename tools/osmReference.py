"""Make an editable Blosm study. Run in a fresh background Blender session."""
from pathlib import Path
import sys, json, math
import bpy, addon_utils

if not bpy.app.background or bpy.data.filepath:
    raise RuntimeError("Use --background --factory-startup")
src, routes, out = (Path(p).resolve() for p in sys.argv[sys.argv.index("--")+1:])
if not src.exists() or b"<remark>" in src.read_bytes():
    raise ValueError("Incomplete map response")
tools = Path(__file__).resolve().parents[1] / ".tools"
sys.path.insert(0, str(tools))
bpy.ops.wm.read_factory_settings(use_empty=True)
addon_utils.enable("blosm", default_set=True)
bpy.context.preferences.addons["blosm"].preferences.dataDir = str(tools)
scene = bpy.context.scene
settings = scene.blosm
settings.dataType = "osm"
settings.osmSource = "file"
settings.osmFilepath = str(src)
settings.mode = "3Dsimple"
settings.singleObject = False
settings.loadMissingMembers = False
settings.progressiveImport = False
for k in ["buildings","water","highways","railways","vegetation","forests"]:
    setattr(settings, k, k in ("buildings","water","highways","railways"))
if 'FINISHED' not in bpy.ops.blosm.import_data() or len(scene.objects)<100:
    raise RuntimeError("Check the input map and Blosm version")
lat0,lon0 = map(math.radians, (scene["lat"],scene["lon"]))
def local(point):
    lat,lon = map(math.radians,point)
    b = math.cos(lat)*math.sin(lon-lon0)
    x = 3189068.5*math.log((1+b)/(1-b))
    y = 6378137*(math.atan2(math.tan(lat),math.cos(lon-lon0))-lat0)
    return (x,y,1.2,1.0)
colours=[(1,.43,.02),(.02,.47,1),(.71,.05,.21),(.2,.82,.12),(.92,.1,.67),(.02,.8,.76),(.62,.14,1)]
centres=[]
for i,course in enumerate(json.loads(routes.read_text())):
    name=course["name"]
    col=bpy.data.collections.new(name)
    scene.collection.children.link(col)
    path=bpy.data.curves.new(name,'CURVE')
    path.dimensions='3D'
    path.bevel_depth=2.25
    path.bevel_resolution=1
    line=path.splines.new('POLY')
    line.points.add(len(course['points'])-1)
    for p,q in zip(line.points,course['points']):
        p.co=local(q)
        centres.append(p.co.copy())
    ob=bpy.data.objects.new(name,path)
    col.objects.link(ob)
    ob.show_in_front=True
    mat=bpy.data.materials.new(name)
    ob.color=mat.diffuse_color=(*colours[i],1)
    path.materials.append(mat)
    ob.select_set(False)
for area in bpy.context.screen.areas:
    if area.type!='VIEW_3D': continue
    space=area.spaces.active
    space.clip_end=50000
    space.clip_start=.5
    space.overlay.show_floor=False
    space.shading.color_type='MATERIAL'
    space.shading.show_cavity=True
    space.region_3d.view_perspective='ORTHO'
    space.region_3d.view_rotation=(1,0,0,0)
    space.region_3d.view_distance=4800
    space.region_3d.view_location=tuple((min(p[j] for p in centres)+max(p[j] for p in centres))*.5 for j in range(3))
bpy.ops.object.select_all(action='DESELECT')
scene['Source']='© OpenStreetMap contributors, ODbL https://www.openstreetmap.org/copyright'
scene['Use']='Toggle route collections to compare overlapping courses. Building heights include Blosm estimates.'
bpy.context.preferences.filepaths.save_version=0
print('STUDY',len(scene.objects),'objects at',scene['lat'],scene['lon'])
bpy.ops.wm.save_as_mainfile(filepath=str(out),compress=True)
