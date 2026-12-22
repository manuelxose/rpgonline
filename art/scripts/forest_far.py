"""Light versions of the board's trees for the slopes around it: forest/<name>.glb -> forest/<name>_far.glb, 600-900 triangles.

    pnpm blender art/scripts/forest_far.py
"""
import subprocess
from pathlib import Path
import bpy

ROOT = Path(__file__).resolve().parents[2]
DIR = ROOT / 'apps/web/public/assets/models/environment/forest'
for name in ('conifer_a', 'conifer_b', 'broadleaf_b'):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(DIR / f'{name}.glb'))
    ob = next(o for o in bpy.data.objects if o.type == 'MESH')
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=.004); bpy.ops.object.mode_set(mode='OBJECT')
    tris = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    m = ob.modifiers.new('D', 'DECIMATE'); m.ratio = 330 / tris; m.use_collapse_triangulate = True
    ob.data.shade_smooth()
    out = DIR / f'{name}_far.glb'
    bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', use_selection=True, export_apply=True, export_image_format='WEBP', export_image_quality=80)
    subprocess.run(['node', 'node_modules/@gltf-transform/cli/bin/cli.js', 'optimize', str(out), str(out), '--compress', 'meshopt', '--texture-compress', 'webp', '--texture-size', '256', '--simplify', 'false'], cwd=ROOT, check=True, stdout=subprocess.DEVNULL)
    n = sum(len(p.vertices) - 2 for p in ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.polygons)
    assert n < 1000, (name, n)
    print('FAR', name, tris, '->', n, out.stat().st_size, 'bytes')
