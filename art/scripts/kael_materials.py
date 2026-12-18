"""Gate E for Kael: PBR materials from the art library over the Gate D master, in neutral studio light.

    pnpm blender art/scripts/kael_materials.py [--fast] [--nohair]

Opens art/blender/kael/kael_gear.blend, unwraps every gear piece at world scale (one UV unit = one metre, so
the CC0 textures keep their physical size on every piece), replaces the Gate D placeholders with library
PBR sets tinted to the reference palette (docs/art/kael/REFERENCIA.md), tans the MakeHuman skin, renders the
review views to docs/art/kael/gate-e/ and saves art/blender/kael/kael_pbr.blend.
"""
import math, subprocess, sys
from pathlib import Path
import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).parent))
import library

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'docs/art/kael/gate-e'
SRC = ROOT / 'art/blender/kael/kael_gear.blend'
MASTER = ROOT / 'art/blender/kael/kael_pbr.blend'
ARGS = sys.argv[1:]

bpy.ops.wm.open_mainfile(filepath=str(SRC))
rig = bpy.data.objects['kael_rig']

# Library sets per placeholder material. Tints multiply the albedo towards the reference swatches
# (blackened steel, dark leather, burgundy wool); scale is the metres one texture tile covers.
SETS = {
    'steel':       dict(asset='acg-metal038', tint=(.36, .31, .27), scale=.55, rough=(1., .18), metal=1.),  # warm blackened base (REFERENCIA #2b1e17)
    'blade':       dict(asset='acg-metal054a', tint=(.78, .78, .78), scale=.35, rough=(.75, 0.), metal=1.),
    'brass':       dict(asset='acg-metal008', tint=(.62, .45, .22), scale=.12, rough=(1., .30), metal=1.),  # desaturated, like the brooch
    'leather':     dict(asset='acg-leather014', tint=(.50, .40, .33), scale=.45, rough=(1., .05)),
    'strap':       dict(asset='acg-leather030', tint=(.6, .5, .42), scale=.3, rough=(1., .05)),  # the stitched set read as quilting at belt scale
    'scabbard':    dict(asset='acg-leather030', tint=(.55, .45, .38), scale=.4, rough=(1., .05)),
    'mail':        dict(asset='acg-chainmail004', tint=(.48, .47, .45), scale=.07, rough=(1., .25), normal=1.2),  # ~6 mm rings
    'wool_hose':   dict(asset='acg-fabric031', tint=(.32, .30, .28), scale=.45, rough=(1., .1)),
    'gambeson':    dict(asset='acg-fabric061', tint=(.14, .135, .13), scale=.06, rough=(1., .1), normal=.5),  # weave <2 mm so it reads as cloth, not carbon fibre
    'cloak_wool':  dict(asset='acg-fabric061', tint=(.14, .028, .012), scale=.075, rough=(1., .15), normal=.35, alpha=False),  # review 2: was pink and burlap-coarse  # fabric016 is a chunky knit: it read as a scarf
    'shield_wood': dict(asset='acg-planks020', tint=(.55, .42, .32), scale=1., rough=(1., .25)),
    'shield_paint': dict(asset='acg-planks020', tint=(.36, .06, .05), scale=1., rough=(1., .40), metal=0.),  # matte, beaten paint, not varnish
}
# Belts and straps get the stitched leather; the rest of the leather is the scuffed hide.
STRAPS = ('kael_belt', 'kael_baldric', 'kael_pouch_strap', 'kael_pouch_loop', 'kael_sword_hanger', 'kael_shield_strap', 'kael_scabbard_band')

mats = {}
for name, spec in SETS.items():
    spec = dict(spec); asset = spec.pop('asset')
    mats[name] = library.pbr_material('pbr_' + name, asset, **spec)
mats['wool_hose'].node_tree.nodes['Principled BSDF'].inputs['Sheen Weight'].default_value = .3
mats['gambeson'].node_tree.nodes['Principled BSDF'].inputs['Sheen Weight'].default_value = .1

gear = [o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('kael_') and not o.data.uv_layers]
scales = {}
for o in gear:
    scales[o.name] = library.unwrap_world(o)
    for i, slot in enumerate(o.material_slots):
        key = slot.material.name if slot.material else None
        if key == 'leather' and o.name.startswith(STRAPS):
            key = 'strap'
        if key in mats:
            slot.material = mats[key]
# Rolled rims are curve objects: no UVs to unwrap, but they must not keep the flat gate-D steel (review 2: chrome ribbon).
for o in bpy.data.objects:
    if o.type == 'CURVE' and o.name.startswith('kael_'):
        for slot in o.material_slots:
            if slot.material and slot.material.name in mats:
                slot.material = mats[slot.material.name]
print('UNWRAPPED', len(gear), 'pieces; uv scale min/max', round(min(scales.values()), 2), round(max(scales.values()), 2))

# Skin: the MakeHuman set is pale and smooth. Tan it towards the portrait, add pores and a little dirt contrast.
skin = bpy.data.materials['kael_body.body']
grp = next(n for n in skin.node_tree.nodes if n.bl_idname == 'ShaderNodeGroup')
for k, v in {'colorMixIn': (.40, .22, .13, 1), 'colorMixInStrength': .45, 'Brightness': -.12, 'Contrast': .14,
             'Roughness': .55, 'Pore strength': .55, 'Pore scale': 1800., 'SSS strength': .25, 'Clearcoat': .04}.items():
    grp.inputs[k].default_value = v

MASTER.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(MASTER), compress=True)

# ---------------------------------------------------------------- review renders (same studio as Gate D)
scene = bpy.context.scene
if '--nohair' in ARGS:
    for o in bpy.data.objects:
        if o.type == 'CURVES':
            o.hide_render = True
scene.render.resolution_x, scene.render.resolution_y = 1000, 1500
scene.render.resolution_percentage = 100 if '--fast' in ARGS else 200
scene.eevee.taa_render_samples = 16 if '--fast' in ARGS else 48
target = Vector((0, 0, .9))
spots = {'Key': ((-3, -3.4, 1.2), 300), 'Fill': ((3.4, -2.6, .4), 100), 'Back': ((.8, 3.8, 1.6), 220)}


def place_lights(tgt, az=0.):
    from mathutils import Matrix
    R = Matrix.Rotation(az, 3, 'Z')
    for name, (off, energy) in spots.items():
        light = bpy.data.objects[name]
        light.location = tgt + R @ Vector(off)
        light.data.energy, light.data.size = energy, 2
        light.rotation_euler = (tgt - light.location).to_track_quat('-Z', 'Y').to_euler()


cam = scene.camera
cam.data.type, cam.data.lens = 'PERSP', 85
shield = [o for o in bpy.data.objects if o.name.startswith('kael_shield')]
for o in shield:
    o.hide_render = True
OUT.mkdir(parents=True, exist_ok=True)


def shoot(path, tgt, offset, az=0., lens=85, res=(1000, 1500)):
    scene.render.resolution_x, scene.render.resolution_y = res
    cam.data.lens = lens
    cam.location = tgt + offset
    cam.rotation_euler = (tgt - cam.location).to_track_quat('-Z', 'Y').to_euler()
    place_lights(tgt, az)
    scene.render.filepath = str(OUT / path)
    bpy.ops.render.render(write_still=True)


for name, angle in [('front', 0), ('three-quarter-right', -35), ('profile-left', 90), ('back', 180)]:
    a = math.radians(angle)
    shoot(f'{name}.jpg', target, Vector((math.sin(a) * 5.2, -math.cos(a) * 5.2, .15)))
shoot('torso.jpg', Vector((0, 0, 1.25)), Vector((-.9, -2.3, .1)), res=(1200, 1000))
shoot('hands.jpg', Vector((0, 0, .95)), Vector((-.3, -2.2, .05)), res=(1200, 1000))
head = Vector(rig.matrix_world @ rig.pose.bones['head'].tail)
shoot('face.jpg', head - Vector((0, 0, .04)), Vector((-.35, -1.0, .05)), res=(1000, 1200))
shoot('boots.jpg', Vector((0, 0, .22)), Vector((-.6, -1.6, .35)), res=(1200, 1000))
shoot('pauldron.jpg', Vector(rig.matrix_world @ rig.pose.bones['upperarm_l'].head) + Vector((.02, 0, .02)), Vector((.5, -.75, .25)), res=(1200, 1000))
for o in shield:
    o.hide_render = False
a = math.radians(60)
was = {o.name: o.hide_render for o in bpy.data.objects}
for o in bpy.data.objects:
    if o.name.startswith(('kael_cloak', 'kael_brooch')):
        o.hide_render = True
shoot('shield-carried.jpg', target, Vector((math.sin(a) * 5.2, -math.cos(a) * 5.2, .15)), a)
for o in bpy.data.objects:
    o.hide_render = was.get(o.name, o.hide_render)
subprocess.run(['python', '-B', str(ROOT / 'art/scripts/contact_sheet.py'), str(OUT / 'sheet.jpg'),
                *[str(OUT / f'{n}.jpg') for n in ('front', 'three-quarter-right', 'profile-left', 'back')]], check=False)
print('GATE E renders in', OUT)
