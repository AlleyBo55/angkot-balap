"""Bake a small 360° image of the Blender scene for chrome and bodywork."""
from pathlib import Path
import bpy
from mathutils import Vector
root=Path(__file__).resolve().parents[1]
bpy.ops.wm.open_mainfile(filepath=str(root/'art'/'StartingGrid.blend'))
scene=bpy.context.scene
cam=scene.camera
scene.cycles.samples=8
scene.render.resolution_x=1536
scene.render.resolution_y=768
for name in ('Biru Langit','Merah KWK','Merah Putih','Biru Muda','Biru Trans'):
    bpy.data.collections[name].hide_render=True
cam.location=(2.6,21.9,1.54)
cam.rotation_euler=(1.5707963,0,0)
cam.data.type='PANO'
cam.data.panorama_type='EQUIRECTANGULAR'
scene.render.image_settings.file_format='JPEG'
scene.render.image_settings.quality=86
scene.render.filepath=str(root/'public'/'art'/'reflection.jpg')
# Keep local .blend paths out of public JPEG comments.
scene.render.use_stamp_filename=False
bpy.ops.render.render(write_still=True)
# Frame the silver Avanza and the truck as they appear in the race.
cam.data.type='PERSP';cam.data.lens=32
cam.location=(-2.31,32.46,1.12)
cam.rotation_euler=(Vector((2.8,38.2,1.28))-cam.location).to_track_quat('-Z','Y').to_euler()
scene.render.resolution_x=1280;scene.render.resolution_y=720
scene.render.image_settings.quality=93
scene.render.filepath=str(root/'art'/'Traffic.jpg')
bpy.ops.render.render(write_still=True)
