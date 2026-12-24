"""The card picture of an object that already has its 3D piece: the piece itself, lit like the painted ones, on their dark blue ground.

    pnpm blender art/scripts/item_card.py mason_key bronze_key      piece in assets/models/environment, picture in assets/illustrations
"""
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
piece, name = [a for a in sys.argv if not a.startswith('-')][-2:]
S = 512

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=str(ROOT / f'apps/web/public/assets/models/environment/{piece}.glb'))
parts = [o for o in scene.objects if o.type == 'MESH']

metal = bpy.data.materials.new('metal')
metal.use_nodes = True
nt = metal.node_tree
bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
wear = nt.nodes.new('ShaderNodeTexNoise'); wear.inputs['Scale'].default_value = 34; wear.inputs['Detail'].default_value = 8
ramp = nt.nodes.new('ShaderNodeValToRGB')
ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = .38, .62
ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = (.11, .045, .014, 1), (.72, .37, .11, 1)
rough = nt.nodes.new('ShaderNodeMapRange'); rough.inputs['To Min'].default_value, rough.inputs['To Max'].default_value = .62, .24
bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = .35; bump.inputs['Distance'].default_value = .004
nt.links.new(wear.outputs[0], ramp.inputs[0]); nt.links.new(ramp.outputs[0], bsdf.inputs['Base Color'])
nt.links.new(wear.outputs[0], rough.inputs[0]); nt.links.new(rough.outputs[0], bsdf.inputs['Roughness'])
nt.links.new(wear.outputs[0], bump.inputs['Height']); nt.links.new(bump.outputs[0], bsdf.inputs['Normal'])
bsdf.inputs['Metallic'].default_value = 1
for o in parts:
    o.data.materials.clear(); o.data.materials.append(metal)

bpy.context.view_layer.update()
corners = [o.matrix_world @ Vector(c) for o in parts for c in o.bound_box]
lo, hi = (Vector(f(c[i] for c in corners) for i in range(3)) for f in (min, max))
mid, size = (lo + hi) / 2, (hi - lo).length

cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); scene.collection.objects.link(cam); scene.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = size * 1.02
eye = Vector((.45, -1, .3)).normalized()
cam.location = mid + eye * size * 3
cam.rotation_euler = eye.to_track_quat('Z', 'Y').to_euler()
cam.rotation_euler.rotate_axis('Z', math.radians(-42))
for at, color, power, wide in (((-1.2, -1.4, 1.6), (1, .78, .5), 95, .7), ((1.6, .7, .9), (.35, .55, 1), 60, .5), ((.9, -1.3, -1.1), (1, .5, .2), 34, .5), ((0, -2.2, .2), (1, .9, .8), 26, 1.6)):
    lamp = bpy.data.lights.new('l', 'AREA'); lamp.color, lamp.energy, lamp.size = color, power * size * size, wide * size
    o = bpy.data.objects.new('l', lamp); scene.collection.objects.link(o)
    o.location = mid + Vector(at) * size; o.rotation_euler = (o.location - mid).to_track_quat('Z', 'Y').to_euler()

scene.render.engine = 'CYCLES'; scene.cycles.samples = 96; scene.cycles.use_denoising = True
scene.render.film_transparent = True; scene.render.resolution_x = scene.render.resolution_y = S
scene.view_settings.view_transform = 'Standard'
scene.render.image_settings.file_format = 'PNG'; scene.render.image_settings.color_mode = 'RGBA'
shot = Path(bpy.app.tempdir) / 'item.png'; scene.render.filepath = str(shot); bpy.ops.render.render(write_still=True)

im = bpy.data.images.load(str(shot)); a = np.array(im.pixels[:], np.float32).reshape(S, S, 4)
r = np.random.default_rng(7); y, x = np.mgrid[0:S, 0:S] / S
cloud = sum(np.kron(r.random((2 ** k + 1, 2 ** k + 1)), np.ones((S // 2 ** k + 1,) * 2))[:S, :S] / 2 ** (k - 1) for k in range(2, 6))
for _ in range(24): cloud = (cloud + np.roll(cloud, 7, 0) + np.roll(cloud, -7, 0) + np.roll(cloud, 7, 1) + np.roll(cloud, -7, 1)) / 5
glow = np.exp(-((x - .5) ** 2 + (y - .5) ** 2) * 5) * (cloud / cloud.max())
back = np.stack([.018 + .035 * glow, .022 + .05 * glow, .045 + .1 * glow], -1)
for _ in range(26):  # embers
    ex, ey, k = r.random(), r.random(), r.uniform(.0012, .0034)
    back += np.exp(-((x - ex) ** 2 + (y - ey) ** 2) / k ** 2)[..., None] * np.array((1, .42, .1)) * r.uniform(.3, .9)
out = np.ones_like(a); out[..., :3] = a[..., :3] * a[..., 3:] + back * (1 - a[..., 3:])
new = bpy.data.images.new('card', S, S); new.pixels = out.clip(0, 1).ravel(); new.scale(256, 256)
new.file_format = 'WEBP'; new.filepath_raw = str(ROOT / f'apps/web/public/assets/illustrations/{name}.webp'); new.save(quality=88)
print('[carta]', name)
