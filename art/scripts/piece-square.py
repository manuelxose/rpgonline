# Squares a Trellis terrain piece: turns the slab so its sides run along X/Y, scales its top to exactly 1 x 1 centred on the
# origin with the ground surface at z 0, and exports it for the game.
#   pnpm blender art/scripts/piece-square.py -- <in.glb> <out.glb> [tall]
# tall: a piece that rises (waterfall cliff): its ground is the foot of the slab, a tenth of its width over the bottom.
import sys, bpy, mathutils
from mathutils import Matrix, Vector

args = sys.argv[sys.argv.index('--') + 1:]
src, out, tall = args[0], args[1], 'tall' in args[2:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
for o in bpy.context.scene.objects: o.select_set(o in meshes)
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1: bpy.ops.object.join()
ob = bpy.context.view_layer.objects.active
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
me = ob.data
pts = [v.co.copy() for v in me.vertices]

# the slab's footprint: the minimum-area rectangle round the plan view of its bottom half (vegetation and props stay out)
zs = sorted(p.z for p in pts)
lowz = zs[len(zs) // 3]
angle = mathutils.geometry.box_fit_2d([(p.x, p.y) for p in pts if p.z <= lowz] or [(p.x, p.y) for p in pts])
me.transform(Matrix.Rotation(angle, 4, 'Z'))
pts = [v.co for v in me.vertices]
xs, ys = sorted(p.x for p in pts), sorted(p.y for p in pts)
q = len(xs) // 200  # trim stray crumbs
x0, x1, y0, y1 = xs[q], xs[-1 - q], ys[q], ys[-1 - q]
# ground surface: the median height of the middle of the top
mid = sorted(p.z for p in pts if abs(p.x - (x0 + x1) / 2) < (x1 - x0) * 0.3 and abs(p.y - (y0 + y1) / 2) < (y1 - y0) * 0.3)
top = mid[len(mid) // 2] if mid else zs[-1]
if tall: top = zs[len(zs) // 200] + 0.1 * (x1 - x0)
sx, sy = 1 / (x1 - x0), 1 / (y1 - y0)
me.transform(Matrix.Translation(Vector((-(x0 + x1) / 2, -(y0 + y1) / 2, -top))))
me.transform(Matrix.Diagonal(Vector((sx, sy, (sx + sy) / 2, 1))))
for v in me.vertices:  # clamp crumbs outside the square onto its edge
    v.co.x = max(-0.5, min(0.5, v.co.x)); v.co.y = max(-0.5, min(0.5, v.co.y))
me.update()
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=False)
print('PIECE', out, round(x1 - x0, 3), round(y1 - y0, 3), round(top, 3))
