"""Light versions of the forest's models: forest/<name>.glb -> <name>_far.glb for the slopes around a board (600-900 triangles)
and <name>_mid.glb for boards with hundreds of plants.

    pnpm blender art/scripts/forest_far.py [name ...]
"""
import subprocess, sys
from pathlib import Path
import bpy

ROOT = Path(__file__).resolve().parents[2]
DIR = ROOT / 'apps/web/public/assets/models/environment/forest'
MID = {'conifer_a': 2600, 'conifer_b': 2600, 'broadleaf_a': 3600, 'broadleaf_b': 3600, 'broadleaf_c': 3600, 'bush_a': 1800, 'bush_b': 1800, **{k: 650 for k in
       ('boulder_a', 'boulder_fern', 'rock_pair', 'rock_tall', 'rock_slab', 'rubble_pile', 'deadwood', 'fern', 'log', 'mushrooms', 'roots', 'stump')}}
JOBS = [(n, 'far', 330, 1000) for n in ('conifer_a', 'conifer_b', 'broadleaf_b')] + [(n, 'mid', k * .62, k * 1.5) for n, k in MID.items()]
for name, kind, aim, most in JOBS:
    if sys.argv[1:] and name not in sys.argv[1:]: continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(DIR / f'{name}.glb'))
    ob = next(o for o in bpy.data.objects if o.type == 'MESH')
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=.004); bpy.ops.object.mode_set(mode='OBJECT')
    tris = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    count = lambda: sum(len(p.vertices) - 2 for p in ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.polygons)
    m = ob.modifiers.new('D', 'DECIMATE'); m.use_collapse_triangulate = True; m.ratio = aim / tris
    while count() > most and m.ratio > .02: m.ratio *= .8  # loose shells keep more than was asked
    # the source's split normals outlive the decimation as facets: drop them, and light the crown as one soft mass
    if ob.data.has_custom_normals: bpy.ops.mesh.customdata_custom_splitnormals_clear()
    ob.data.shade_smooth()
    out = DIR / f'{name}_{kind}.glb'
    bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', use_selection=True, export_apply=True, export_image_format='WEBP', export_image_quality=80)
    subprocess.run(['node', 'node_modules/@gltf-transform/cli/bin/cli.js', 'optimize', str(out), str(out), '--compress', 'meshopt', '--texture-compress', 'webp', '--texture-size', '256' if kind == 'far' else '512', '--simplify', 'false'], cwd=ROOT, check=True, stdout=subprocess.DEVNULL)
    n = count(); assert n < tris * .5, (name, n)
    print('FAR', name, kind, tris, '->', n, out.stat().st_size, 'bytes', flush=True)
