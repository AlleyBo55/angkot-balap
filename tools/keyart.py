"""Photograph the built game vehicle in its original Blender street scene."""
from pathlib import Path
from mathutils import Vector
import bpy,math,sys
root=Path(__file__).resolve().parents[1]
bpy.ops.wm.open_mainfile(filepath=str(root/'art'/'Jingga.blend'),load_ui=False,use_scripts=False)
scene=bpy.context.scene
scene.cycles.samples=36
scene.cycles.adaptive_threshold=.057
scene.render.resolution_x=1920
scene.render.resolution_y=1080
scene.render.image_settings.quality=91
scene.render.filepath=str(root/'public/art/sprint.jpg')
scene.view_settings.exposure=-.45
scene.view_settings.look='AgX - Medium High Contrast'
camera=bpy.data.objects['On the grid']
scene.camera=camera
camera.location=(-3.5,27.34,1.01)
aim=Vector((2.60,21.90,.99))
camera.rotation_euler=(aim-camera.location).to_track_quat('-Z','Y').to_euler()
camera.rotation_euler.rotate_axis('Z',-.039)
camera.data.lens=39
camera.data.shift_x=-.175
camera.data.shift_y=.009
camera.data.dof.use_dof=True
camera.data.dof.focus_distance=(aim-camera.location).length-.65
camera.data.dof.aperture_fstop=2.5
sky=next(n for n in scene.world.node_tree.nodes if n.type=='TEX_SKY')
sky.sun_elevation=.24
sky.sun_rotation=2.57
scene.world.node_tree.nodes.get('Background').inputs[1].default_value=.42
sun=bpy.data.objects['Sunlight']
sun.rotation_euler=Vector((-.58,.49,-.31)).to_track_quat('-Z','Y').to_euler()
sun.data.energy=9.
sun.data.color=(1.,.63,.31)
bounce=bpy.data.objects['Verge bounce']
bounce.data.color=(.88,.91,1)
bounce.data.energy=1120
# The plate and paint sit on the vehicle in the same coordinate system
# as the gameplay mesh, with halogen lighting for the late-afternoon shot.
car=bpy.data.objects['kijang']
for sign in (-1,1):
    light=bpy.data.lights.new('Halogen reflector','POINT')
    light.color=(1,.73,.326)
    light.energy=10
    light.shadow_soft_size=.11
    lamp=bpy.data.objects.new('Low beam',light)
    scene.collection.objects.link(lamp)
    lamp.location=car.matrix_world@Vector((-2.255,sign*.662,.778))
# Track the van over a short exposure. Keep the road, rival vehicles and
# planted verges in place, rotate the hubs and follow the body with the lens.
scene.render.use_motion_blur=True
scene.render.motion_blur_shutter=.31
scene.frame_set(2)
hero=list(bpy.data.collections['Jingga'].objects)
hero.extend(o for o in scene.objects if o.name.startswith(('GEO-','Low beam','K O A S I','02')))
hero.append(camera)
for obj in hero:
    start=obj.location.copy()
    wheel=obj.name.startswith('RollingWheel')
    # Roll around the local hub axle while retaining the wheel's steering
    # and mirrored transform. Keep rotations continuous around the shutter.
    initial=obj.rotation_euler.copy()
    for frame in (1,3):
        delta=(frame-2)*.965
        obj.location=start+Vector((.0648,.9979,0))*delta
        obj.keyframe_insert(data_path='location',frame=frame)
        if wheel:
            obj.rotation_euler=initial.copy()
            obj.rotation_euler.rotate_axis('Y',delta*1.05*(-1 if start.x<2.6 else 1))
            obj.keyframe_insert(data_path='rotation_euler',frame=frame)
scene.frame_set(2)
# Keep local .blend paths out of public JPEG comments.
scene.render.use_stamp_filename=False
bpy.ops.render.render(write_still=True)
