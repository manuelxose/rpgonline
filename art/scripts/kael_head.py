"""Gate C for Kael: face, eyes, brows, lashes, teeth and skin on the approved Gate B body.

    pnpm blender art/scripts/kael_head.py [out_dir]

Opens art/blender/kael/kael_base.blend (run kael_base.py first), shapes the face with MPFB targets
after docs/art/kael/gate-a (portrait, ref-head), adds the CC0 MakeHuman body parts and skin, saves
art/blender/kael/kael_head.blend and renders neutral head close-ups for the review.
"""
import sys, math
from pathlib import Path
import addon_utils
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'docs/art/kael/gate-c'
BASE = ROOT / 'art/blender/kael/kael_base.blend'
MASTER = ROOT / 'art/blender/kael/kael_head.blend'

# who-kael + ref-head: broad square jaw, strong cheekbones over lean cheeks, straight broad nose with a small
# hump, deep-set heavy-lidded eyes under a heavy brow, thin hard mouth, near forty. His right brow sits lower.
# Pass 1: the body weight puffed the face (generic, round); lean it out and harden the jaw.
FACE = {'head-square': .45, 'head-age-incr': .5, 'head-fat-decr': .7, 'neck-double-decr': .6, 'chin-width-incr': .35, 'chin-bones-incr': .7,
        'chin-prominent-incr': .25, 'chin-height-incr': .15, 'forehead-trans-forward': .3, 'forehead-temple-decr': .3,
        'eyebrows-trans-forward': .55, 'eyebrows-trans-down': .3, 'eyebrows-angle-down': .25,
        # Review 1: nose small and soft with a bulbous tip; it is straight, slightly broad, with a strong bridge.
        'nose-scale-horiz-incr': .15, 'nose-hump-incr': .3, 'nose-width1-incr': .35, 'nose-width2-incr': .2,
        'nose-point-width-decr': .35, 'nose-scale-vert-incr': .15, 'mouth-upperlip-volume-decr': .5, 'mouth-lowerlip-volume-decr': .4, 'mouth-lowerlip-middle-up': .3,  # review 2: thin, closed
        'mouth-scale-horiz-incr': .1, 'mouth-angles-down': .2,
        'asym-brown-1-r': .35, 'asym-eye-2-r': .2, 'asym-jaw-1-l': .15, 'asym-nose-1-l': .2,
        **{f'{s}-{k}': v for s in 'lr' for k, v in {
            'cheek-bones-incr': .5, 'cheek-volume-decr': .6, 'cheek-inner-decr': .2,
            'eye-eyefold-down': .45, 'eye-height2-decr': .3, 'eye-push1-in': .25, 'eye-push2-in': .25,
            'eye-bag-incr': .3, 'eye-corner1-down': .15}.items()}}
PARTS = [('eyes', 'high-poly/high-poly.mhclo'), ('eyebrows', 'eyebrow004/eyebrow004.mhclo'),
         ('eyelashes', 'eyelashes02/eyelashes02.mhclo'), ('teeth', 'teeth_base/teeth_base.mhclo'),
         ('tongue', 'tongue01/tongue01.mhclo')]
SKIN = 'middleage_caucasian_male/middleage_caucasian_male.mhmat'

bpy.ops.wm.open_mainfile(filepath=str(BASE))
addon_utils.enable('bl_ext.blender_org.mpfb', default_set=True)
from bl_ext.blender_org.mpfb.services.humanservice import HumanService
from bl_ext.blender_org.mpfb.services.targetservice import TargetService
from bl_ext.blender_org.mpfb.services.assetservice import AssetService

body = bpy.data.objects['kael_body']
TargetService.bulk_load_targets(body, [{'target': k, 'value': v} for k, v in FACE.items()])
sys.path.insert(0, str(Path(__file__).parent))
import kael_sculpt, kael_hair
print('MATRIX', [list(map(lambda x: round(x, 3), r)) for r in body.matrix_world])
kael_sculpt.sculpt(body)
for part, name in PARTS:
    path = AssetService.find_asset_absolute_path(name, asset_subdir=part)
    assert path, f'missing MakeHuman asset {part}/{name}: install makehuman_system_assets_cc0'
    HumanService.add_mhclo_asset(path, body, asset_type='Eyes' if part == 'eyes' else part.capitalize(), material_type='MAKESKIN')
HumanService.set_character_skin(AssetService.find_asset_absolute_path(SKIN, asset_subdir='skins'), body, skin_type='ENHANCED_SSS')
bpy.data.objects['Plane'].hide_render = True
kael_sculpt.lashes(bpy.data.objects['kael_body.eyelashes02'], bpy.data.objects['kael_body.high-poly'])
kael_sculpt.scar(body, bpy.data.objects['kael_body.high-poly'])
kael_hair.grow(body)

scene = bpy.context.scene
scene.render.resolution_x, scene.render.resolution_y = 1000, 1200
scene.eevee.taa_render_samples = 32  # 115k strands made each close-up take minutes
scene.render.resolution_percentage = 200  # EEVEE draws strands at least a pixel wide: supersample, then halve
dg = bpy.context.evaluated_depsgraph_get()
crown = max((body.matrix_world @ v.co).z for v in body.evaluated_get(dg).to_mesh().vertices)
target = Vector((0, 0, crown - .13))  # about the eyes
for light in bpy.data.objects:
    if light.type == 'LIGHT':
        light.data.use_shadow = True
spots = {'Key': ((-1.4, -1.6, .5), 60), 'Fill': ((1.6, -1.2, 0), 20), 'Back': ((.3, 1.8, .6), 45)}
for name, (offset, energy) in spots.items():
    light = bpy.data.objects[name]
    light.location = target + Vector(offset)
    light.data.energy, light.data.size = energy, 1
    # Review 5: strands cast hard grey blotches on the forehead; jittered shadows soften them over the light's area.
    light.data.use_shadow_jitter, light.data.shadow_jitter_overblur = True, 30
    light.rotation_euler = (target - light.location).to_track_quat('-Z', 'Y').to_euler()

cam = scene.camera
cam.data.type, cam.data.lens = 'PERSP', 85
OUT.mkdir(parents=True, exist_ok=True)
# Angles are the camera's position around him: 0 front, +90 his left side, -90 his right side (the scar).
for name, angle in [('front', 0), ('three-quarter-right', -35), ('profile-right', -90), ('profile-left', 90), ('back', 180)]:
    a = math.radians(angle)
    cam.location = target + Vector((math.sin(a) * 1.05, -math.cos(a) * 1.05, .02))
    cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = str(OUT / f'{name}.jpg')
    bpy.ops.render.render(write_still=True)

bpy.ops.wm.save_as_mainfile(filepath=str(MASTER), compress=True)
print('saved', MASTER, [o.name for o in bpy.data.objects if o.type == 'MESH'])
