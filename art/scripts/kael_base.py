"""Gate B for Kael: anatomical MPFB base, unarmoured, in neutral studio light.

    pnpm blender art/scripts/kael_base.py [out_dir]

Builds the human from MPFB (base mesh and targets CC0, code GPL), adds the game-engine rig,
saves the editable master to art/blender/kael/kael_base.blend and renders clay views
(front, side, back, three-quarter) for the anatomy review.
"""
import sys, math
from pathlib import Path
import addon_utils
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'docs/art/kael/gate-b'
MASTER = ROOT / 'art/blender/kael/kael_base.blend'

# Kael after who-kael: a weathered man near forty, heavy-shouldered campaigner, tall, ideal proportions.
MACROS = {'gender': 1.0, 'age': .66, 'muscle': .85, 'weight': .85, 'proportions': .65, 'height': .55,
          'cupsize': .5, 'firmness': .5, 'race': {'caucasian': .85, 'asian': .05, 'african': .1}}

# Gate B review 1 (FAIL): shallow torso, thin neck and forearms, long thin legs, tilted pelvis, claw-like hands.
# Review 2 (FAIL): legs and lats overcorrected towards a bodybuilder, head small against the traps.
SIDED = {'lowerarm-muscle-incr': .7, 'upperarm-shoulder-muscle-incr': .6, 'upperleg-muscle-incr': .35,
         'lowerleg-muscle-incr': .4, 'hand-fingers-diameter-incr': .6, 'hand-fingers-length-decr': .35,
         'hand-fingers-distance-decr': .4, 'foot-scale-horiz-incr': .35}
TARGETS = {'torso-scale-depth-incr': .7, 'torso-muscle-dorsi-incr': .3, 'head-scale-horiz-incr': .3,
           'head-scale-vert-incr': .3, 'head-scale-depth-incr': .3, 'measure-knee-circ-incr': .35,
           'measure-shoulder-dist-incr': .25, 'measure-neck-circ-incr': .7, 'neck-scale-depth-incr': .5,
           'neck-back-scale-depth-incr': .5, 'measure-wrist-circ-incr': .5, 'measure-waist-circ-incr': .35,
           'measure-calf-circ-incr': .3, 'measure-ankle-circ-incr': .15,  # review 3 (PASS): sturdier shins for the greaves
            'measure-upperleg-height-decr': .3, 'buttocks-volume-decr': .5,
           'hip-trans-forward': .25, **{f'{s}-{k}': v for k, v in SIDED.items() for s in 'lr'}}

bpy.ops.wm.read_factory_settings(use_empty=True)
addon_utils.enable('bl_ext.blender_org.mpfb', default_set=True)
from bl_ext.blender_org.mpfb.services.humanservice import HumanService

human = HumanService.create_human(macro_detail_dict=MACROS)
human.name = 'kael_body'
from bl_ext.blender_org.mpfb.services.targetservice import TargetService
TargetService.bulk_load_targets(human, [{'target': k, 'value': v} for k, v in TARGETS.items()])
HumanService.add_builtin_rig(human, 'game_engine')
rig = human.parent or next(o for o in bpy.data.objects if o.type == 'ARMATURE')
rig.name = 'kael_rig'
# Relaxed hands for the review: a gentle curl instead of the splayed rest pose.
curled = 0
for bone in rig.pose.bones:
    n = bone.name.lower()
    if any(k in n for k in ('finger', 'thumb', 'index', 'middle', 'ring', 'pinky')):
        bone.rotation_mode = 'XYZ'
        bone.rotation_euler.x = math.radians(18)
        curled += 1
print('MEASURE curled finger bones', curled)

# Measure on the evaluated mesh (helpers masked): height and head height from the rig.
dg = bpy.context.evaluated_depsgraph_get()
mesh = human.evaluated_get(dg).to_mesh()
zs = [(human.matrix_world @ v.co).z for v in mesh.vertices]
height = max(zs) - min(zs)
head = rig.pose.bones.get('head') or next(b for b in rig.pose.bones if 'head' in b.name.lower())
neck_z = (rig.matrix_world @ head.head).z
print(f'MEASURE height={height:.3f} m  crown-to-head-bone={max(zs) - neck_z:.3f} m  bones={len(rig.data.bones)}  verts={len(mesh.vertices)}')
human.evaluated_get(dg).to_mesh_clear()

clay = bpy.data.materials.new('Clay')
clay.diffuse_color = (.62, .6, .58, 1)
clay.use_nodes = True
bsdf = clay.node_tree.nodes['Principled BSDF']
bsdf.inputs['Base Color'].default_value = (.62, .6, .58, 1)
bsdf.inputs['Roughness'].default_value = .55
human.data.materials.clear()
human.data.materials.append(clay)

scene = bpy.context.scene
scene.render.engine = 'BLENDER_EEVEE'
scene.render.resolution_x, scene.render.resolution_y = 900, 1400
scene.view_settings.view_transform = 'Standard'
scene.render.image_settings.file_format = 'JPEG'
scene.render.image_settings.quality = 90
scene.world = bpy.data.worlds.new('Neutral')
scene.world.use_nodes = True
scene.world.node_tree.nodes['Background'].inputs['Color'].default_value = (.32, .32, .33, 1)
scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value = .35

def area(name, loc, energy, size):
    data = bpy.data.lights.new(name, 'AREA'); data.energy, data.size = energy, size
    obj = bpy.data.objects.new(name, data); scene.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = (Vector((0, 0, height * .55)) - obj.location).to_track_quat('-Z', 'Y').to_euler()

area('Key', (-2.5, -3, 3), 160, 2)
area('Fill', (3, -2.5, 1.5), 50, 4)
area('Back', (0, 3.5, 2.5), 110, 2)
for name in ('Fill', 'Back'):  # only the key casts shadows, so the hanging hands never shade the hips
    bpy.data.lights[name].use_shadow = False
bpy.ops.mesh.primitive_plane_add(size=20)
floor = bpy.context.object
floor.data.materials.append(clay)

cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); scene.collection.objects.link(cam)
cam.data.type = 'ORTHO'
cam.data.ortho_scale = height * 1.12
scene.camera = cam
target = Vector((0, 0, height * .5))
OUT.mkdir(parents=True, exist_ok=True)
for name, angle in [('front', 0), ('side', 90), ('back', 180), ('three-quarter', 35)]:
    a = math.radians(angle)
    cam.location = target + Vector((math.sin(a) * 8, -math.cos(a) * 8, 0))
    cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = str(OUT / f'{name}.jpg')
    bpy.ops.render.render(write_still=True)

# Diagnostic: the side view with no shadows at all; the hanging hands shade the hips in the lit views.
for light in bpy.data.lights:
    light.use_shadow = False
a = math.radians(90)
cam.location = target + Vector((math.sin(a) * 8, -math.cos(a) * 8, 0))
cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
scene.render.filepath = str(OUT / 'side-no-shadows.jpg')
bpy.ops.render.render(write_still=True)

MASTER.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(MASTER), compress=True)
print('saved', MASTER)
