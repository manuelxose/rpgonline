"""Editable copy of a finished beast: mesh, skin, skeleton and one action per clip, with the textures packed.

    node tools/compress-character.mjs --decode <in.glb> <plain.glb>
    pnpm blender art/scripts/beast_blend.py -- <plain.glb> <out.blend>

The scripts are the source of what ships (barghest.py, goblin_archer.py); this file is for looking, posing and trying changes by hand.
"""
import os, sys, bpy

src, out = [os.path.abspath(a) for a in sys.argv[-2:]]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src, bone_heuristic='TEMPERANCE')
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); arm.name = os.path.splitext(os.path.basename(out))[0]
for a in bpy.data.actions: a.use_fake_user = True
for o in bpy.data.objects:
    if o.type == 'MESH' and not o.find_armature() and o.name.startswith('Icosphere'): bpy.data.objects.remove(o)   # the importer's bone marker
idle = next((a for a in bpy.data.actions if a.name.startswith('idle')), None)
if idle and arm.animation_data: arm.animation_data.action = idle
bpy.context.scene.render.fps = 30
bpy.ops.file.pack_all()
os.makedirs(os.path.dirname(out), exist_ok=True); bpy.ops.wm.save_as_mainfile(filepath=out, compress=True)
print('BLEND', out, os.path.getsize(out), len(bpy.data.actions), 'actions', len(arm.data.bones), 'bones')
