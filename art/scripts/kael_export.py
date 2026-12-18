"""Gate G probe for Kael: runtime glTF export of the PBR master and its budget.

    pnpm blender art/scripts/kael_export.py [out.glb] [--decimate 0.5]

Exports every mesh of art/blender/kael/kael_pbr.blend (modifiers applied, hair strands left out: they become
cards in Gate G) with the library textures embedded as JPEG, and prints the triangle count, texture count and
file size so the game budget (docs/art/PERFORMANCE.md) can be compared. Not yet loadable by the game: the
runtime needs the ASHES clip set and the WeaponL/WeaponR/Head/Chest sockets (Gate H).
"""
import os, sys
from pathlib import Path
import bpy

ROOT = Path(__file__).resolve().parents[2]
ARGS = [a for a in sys.argv[1:] if not a.startswith('--')]
OUT = Path(ARGS[0]) if ARGS else ROOT / 'test-results/kael/kael_pbr.glb'
ratio = float(sys.argv[sys.argv.index('--decimate') + 1]) if '--decimate' in sys.argv else 0

bpy.ops.wm.open_mainfile(filepath=str(ROOT / 'art/blender/kael/kael_pbr.blend'))
for o in list(bpy.data.objects):
    if o.type == 'CURVES' or o.name == 'Plane':
        bpy.data.objects.remove(o)
    elif o.type == 'MESH' and ratio:
        d = o.modifiers.new('lod', 'DECIMATE'); d.ratio = ratio
OUT.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(OUT), export_format='GLB', export_apply=True, export_yup=True,
                          export_image_format='JPEG', export_jpeg_quality=80, export_texcoords=True, export_normals=True,
                          export_materials='EXPORT', export_animations=False, export_skins=True, use_visible=False)
dg = bpy.context.evaluated_depsgraph_get()
tris = sum(sum(len(p.vertices) - 2 for p in o.evaluated_get(dg).to_mesh().polygons) for o in bpy.data.objects if o.type == 'MESH')
print(f'GLB {OUT} {os.path.getsize(OUT) / 1e6:.1f} MB, {tris} triangles, {len(bpy.data.images)} images, '
      f'{len([o for o in bpy.data.objects if o.type == "MESH"])} meshes')
