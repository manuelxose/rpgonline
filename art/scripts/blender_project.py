"""Build art/blender/ashes.blend: every game figure (GLB) in one editable Blender project.

    pnpm blender art/scripts/blender_project.py

One collection per group (Héroes, Enemigos, Jefes), one per figure, with its rig, its 26 clips
renamed <figura>_<clip>, a name label, studio lights and a camera. Regenerable from the GLB.
"""
from pathlib import Path
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'apps/web/public/assets/models/characters'
DEST = ROOT / 'art/blender/ashes.blend'
GROUPS = {  # front to back: the bosses are twice as tall and would hide the rest
    'Héroes': ('kael', 'eldric', 'sylra', 'maelis', 'silvia'),
    'Enemigos': ('hollow_guard', 'grave_archer', 'ashen_cultist', 'crypt_brute'),
    'Jefes': ('varkhul', 'brannoc', 'seradyn'),
}
SPACING = 2.2


def import_figure(name, parent, x, y):
    before = set(bpy.data.objects), set(bpy.data.actions)
    assert bpy.ops.import_scene.gltf(filepath=str(SRC / f'{name}.glb'), bone_heuristic='BLENDER') == {'FINISHED'}
    objs = set(bpy.data.objects) - before[0]
    col = bpy.data.collections.new(name)
    parent.children.link(col)
    for o in objs:
        for c in o.users_collection: c.objects.unlink(o)
        col.objects.link(o)
    rig = next(o for o in objs if o.type == 'ARMATURE')
    for bone in rig.pose.bones:  # import widgets are not part of the figure
        if bone.custom_shape:
            w = bone.custom_shape
            w.name, w.hide_render, w.hide_viewport = f'{name}_widget', True, True
    # Meshes first: the importer names the mesh after the file, which would push the rig to "<name>.001".
    for o in objs:
        if o.type == 'MESH' and o.find_armature() == rig: o.name = o.data.name = f'{name}_mesh'
    rig.name = rig.data.name = name
    for a in set(bpy.data.actions) - before[1]:
        a.name = f'{name}_{a.name.split(".")[0]}'
        a.use_fake_user = True  # keep every clip, not only the active one
    idle = bpy.data.actions.get(f'{name}_idle')
    if idle:
        rig.animation_data_create(); rig.animation_data.action = idle
        if getattr(idle, 'slots', None): rig.animation_data.action_slot = idle.slots[0]
    rig.location = (x, y, 0)
    bpy.ops.object.text_add(location=(x, y - .9, 0))
    label = bpy.context.object
    label.name, label.data.body, label.data.align_x, label.data.size = f'{name}_label', name, 'CENTER', .22
    for c in label.users_collection: c.objects.unlink(label)
    col.objects.link(label)


def add_light(name, energy, loc, color, size):
    data = bpy.data.lights.new(name, 'AREA'); data.energy, data.color, data.size = energy, color, size
    obj = bpy.data.objects.new(name, data); bpy.context.scene.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = (Vector((0, 0, 1)) - obj.location).to_track_quat('-Z', 'Y').to_euler()


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
for row, (group, names) in enumerate(GROUPS.items()):
    col = bpy.data.collections.new(group); scene.collection.children.link(col)
    for i, name in enumerate(names):
        import_figure(name, col, (i - (len(names) - 1) / 2) * SPACING * (1.5 if group == 'Jefes' else 1), row * SPACING * 1.4)

add_light('Key', 3000, (-6, -8, 7), (1, .9, .78), 6)
add_light('Fill', 800, (8, -6, 2), (.7, .78, 1), 8)
add_light('Rim', 2500, (2, 12, 6), (1, .75, .5), 4)
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); scene.collection.objects.link(cam)
cam.data.lens = 50
cam.location = (0, -13, 7)
cam.rotation_euler = (Vector((0, 3, 1.2)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
scene.camera = cam
scene.world = bpy.data.worlds.new('Estudio')
scene.world.use_nodes = True
scene.world.node_tree.nodes['Background'].inputs['Color'].default_value = (.012, .01, .014, 1)
# The importer parks bone widgets in this collection; the bones keep them, the outliner does not need it.
for c in [c for c in bpy.data.collections if c.name.startswith('glTF_not_exported')]:
    bpy.data.collections.remove(c)
scene.view_settings.view_transform = 'Standard'  # AgX washes the crimson out to pink
scene.render.resolution_x, scene.render.resolution_y = 1920, 1080
scene.frame_set(10)

# Viewport in Material Preview so the vertex-colour palette shows on open.
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            area.spaces.active.shading.type = 'MATERIAL'

assert len([o for o in bpy.data.objects if o.type == 'ARMATURE']) == 11
DEST.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(DEST), compress=True)
print('saved', DEST, len(bpy.data.actions), 'actions')
