"""The two scenes as files to open and edit in Blender: every part apart by its material, the painted stone laid on from three sides.
    python art/scripts/caldera/caldera.py; python art/scripts/caldera/archive.py      (they leave the raw meshes in test-results/sculpt)
    pnpm blender art/scripts/caldera/blend.py
Writes art/blender/caldera/<name>.blend, which stays out of git like the project's others."""
import os

import bpy

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../..')); TEX = os.path.join(ROOT, 'apps/web/public/assets/textures/caldera')
SIZE = dict(basalt=3.6, scoria=2.4, obsidian=2.6, ash=3, dressed=2.7, ashlar=2.5, worn=2.7, iron=1.3, bronze=1.6, lava=6.5)  # as in sculpted.ts
GLOW = dict(lava=(1, .25, .03), ember=(1, .2, .02), glow=(1, .5, .16), glass=(1, .5, .2))
for name in ('caldera_threshold', 'caldera_archive'):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, f'test-results/sculpt/{name}.glb'))
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        bpy.context.view_layer.objects.active = o; o.select_set(True)
        if len(o.data.materials) > 1: bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.separate(type='MATERIAL'); bpy.ops.object.mode_set(mode='OBJECT')
        o.select_set(False)
    for o in [o for o in bpy.data.objects if o.type == 'MESH']: o.name = o.data.materials[0].name.replace('@', ' (upper storey)').replace('^', ' (lift deck)').replace('~', ' (lift wheel)')
    for m in bpy.data.materials:
        slot = m.name.split('.')[0].rstrip('@^~'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; n.clear(); b, out, col, mul = n.new('ShaderNodeBsdfPrincipled'), n.new('ShaderNodeOutputMaterial'), n.new('ShaderNodeVertexColor'), n.new('ShaderNodeVectorMath'); l.new(b.outputs[0], out.inputs[0]); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = (3, 3, 3); col.layer_name = next((a.name for o in bpy.data.objects if o.type == 'MESH' and o.data.materials[0] == m for a in o.data.color_attributes), 'Color'); l.new(col.outputs[0], mul.inputs[0]); base = mul.outputs[0]
        if os.path.exists(f'{TEX}/{slot}-c.webp'):
            t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{TEX}/{slot}-c.webp', check_existing=True); c = n.new('ShaderNodeTexCoord'); x = n.new('ShaderNodeVectorMath'); x.operation = 'MULTIPLY'; y = n.new('ShaderNodeVectorMath'); y.operation = 'MULTIPLY'
            if slot in SIZE: t.projection = 'BOX'; t.projection_blend = .2; x.inputs[1].default_value = (1 / SIZE[slot],) * 3; l.new(c.outputs['Object'], x.inputs[0]); l.new(x.outputs[0], t.inputs[0])
            else: l.new(c.outputs['UV'], t.inputs[0])
            l.new(t.outputs[0], y.inputs[0]); l.new(base, y.inputs[1]); base = y.outputs[0]
            if slot == 'lava': l.new(t.outputs['Alpha'], b.inputs['Emission Strength'])
        l.new(base, b.inputs['Base Color']); b.inputs['Roughness'].default_value = .85
        if slot in GLOW: b.inputs['Emission Color'].default_value = (*GLOW[slot], 1); slot == 'lava' or setattr(b.inputs['Emission Strength'], 'default_value', 3.)
        if slot in ('iron', 'bronze'): b.inputs['Metallic'].default_value = .5
    path = os.path.join(ROOT, f'art/blender/caldera/{name}.blend'); os.makedirs(os.path.dirname(path), exist_ok=True); bpy.ops.wm.save_as_mainfile(filepath=path, compress=True); print('saved', path, len(bpy.data.objects), 'objects')
