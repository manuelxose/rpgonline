"""Before/after sheet: the legacy procedural Kael (apps/web/public/assets/models/characters/kael.glb) rendered
in the Gate E studio (same lights, camera and scale) next to the Gate E front view.

    pnpm blender art/scripts/kael_compare.py
"""
import math, subprocess, sys
from pathlib import Path
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'docs/art/kael/compare'
OUT.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(ROOT / 'apps/web/public/assets/models/characters/kael.glb'))
scene = bpy.context.scene
meshes = [o for o in bpy.data.objects if o.type == 'MESH']
zmax = max((o.matrix_world @ Vector(c)).z for o in meshes for c in o.bound_box)
zmin = min((o.matrix_world @ Vector(c)).z for o in meshes for c in o.bound_box)
root = [o for o in bpy.data.objects if o.parent is None]
for o in root:  # same 1.77 m stature as the MPFB master, feet on the floor
    o.scale *= 1.77 / (zmax - zmin); o.location.z -= zmin * 1.77 / (zmax - zmin)
scene.render.engine = 'BLENDER_EEVEE'
world = bpy.data.worlds.new('Neutral'); scene.world = world; world.use_nodes = True
bg = world.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (.32, .32, .33, 1); bg.inputs['Strength'].default_value = .35
target = Vector((0, 0, .9))
for name, (off, energy) in {'Key': ((-3, -3.4, 1.2), 300), 'Fill': ((3.4, -2.6, .4), 100), 'Back': ((.8, 3.8, 1.6), 220)}.items():
    ld = bpy.data.lights.new(name, 'AREA'); ld.energy, ld.size = energy, 2
    lo = bpy.data.objects.new(name, ld); scene.collection.objects.link(lo)
    lo.location = target + Vector(off); lo.rotation_euler = (target - lo.location).to_track_quat('-Z', 'Y').to_euler()
cd = bpy.data.cameras.new('Cam'); cd.lens = 85
cam = bpy.data.objects.new('Cam', cd); scene.collection.objects.link(cam); scene.camera = cam
scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = 1000, 1500, 200
scene.eevee.taa_render_samples = 48
scene.render.image_settings.file_format, scene.render.image_settings.quality = 'JPEG', 90
for name, angle in [('front', 0), ('three-quarter-right', -35)]:
    a = math.radians(angle)
    cam.location = target + Vector((math.sin(a) * 5.2, -math.cos(a) * 5.2, .15))
    cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = str(OUT / f'legacy-{name}.jpg')
    bpy.ops.render.render(write_still=True)
subprocess.run(['python', '-B', str(ROOT / 'art/scripts/contact_sheet.py'), str(OUT / 'antes-despues.jpg'),
                str(OUT / 'legacy-front.jpg'), str(ROOT / 'docs/art/kael/gate-e/front.jpg'),
                str(OUT / 'legacy-three-quarter-right.jpg'), str(ROOT / 'docs/art/kael/gate-e/three-quarter-right.jpg')], check=False)
print('COMPARE in', OUT)
