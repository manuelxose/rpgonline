"""Far versions of the forest's plants, for the woods beyond the board (render/art/outdoors.ts): the same texture at half its size on
about a sixth of the triangles.

    pnpm blender art/scripts/forest_lod.py   -> apps/web/public/assets/models/environment/forest/far_<name>.glb
"""
import subprocess
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
DIR = ROOT / 'apps/web/public/assets/models/environment/forest'
RATIO = {'conifer_a': 0.2, 'conifer_b': 0.15, 'broadleaf_b': 0.34}

for name, ratio in RATIO.items():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    plain = Path(bpy.app.tempdir) / f'{name}.glb'  # Blender reads no meshopt: unpack it first
    cli = ['node', 'node_modules/@gltf-transform/cli/bin/cli.js']
    subprocess.run([*cli, 'dequantize', str(DIR / f'{name}.glb'), str(plain)], cwd=ROOT, check=True, capture_output=True)
    bpy.ops.import_scene.gltf(filepath=str(plain))
    ob = next(o for o in bpy.context.scene.objects if o.type == 'MESH')
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=0.004)
    bpy.ops.object.mode_set(mode='OBJECT')
    ob.modifiers.new('far', 'DECIMATE').ratio = ratio
    bpy.ops.object.modifier_apply(modifier='far')
    # leaves are loose blades lying every way: light the crown as the round mass it is from afar
    top = max(v.co.z for v in ob.data.vertices)
    ob.data.normals_split_custom_set_from_vertices([(v.co - Vector((0, 0, top * 0.3))).normalized() for v in ob.data.vertices])
    out = DIR / f'far_{name}.glb'
    bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', use_selection=True, export_apply=True)
    subprocess.run([*cli, 'optimize', str(out), str(out), '--compress', 'meshopt', '--texture-compress', 'webp', '--texture-size', '512',
                    '--simplify', 'false', '--join', 'false', '--flatten', 'false', '--palette', 'false'], cwd=ROOT, check=True, capture_output=True)
    tris = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    print(f'[forest] {out.name}: {tris} triangles, {out.stat().st_size // 1024} KiB')
