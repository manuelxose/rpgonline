"""Game mesh and UVs of a sculpted beast, in Blender: collapse with more triangles where the weight says so, then a smart unwrap.

    pnpm blender art/scripts/beast_retopo.py -- <in.npz: P, Q, W> <out.npz: P, T, UV (T,3,2)> <triangles> [strip]

`strip`: height of the band at the top of the atlas kept free for teeth, claws, horns and eyes.
"""
import bpy, sys, numpy as np
src, dst, tris, *rest = sys.argv[sys.argv.index('--') + 1:]
d = np.load(src); strip = float(rest[0]) if rest else 0
bpy.ops.wm.read_factory_settings(use_empty=True)
me = bpy.data.meshes.new('beast'); me.from_pydata(d['P'].tolist(), [], d['Q'].tolist()); me.update()
o = bpy.data.objects.new('beast', me); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active = o; o.select_set(True)
g = o.vertex_groups.new(name='keep'); w = np.round(1 - .85 * d['W'], 2)  # the modifier collapses where the weight is high
for v in np.unique(w): g.add(np.flatnonzero(w == v).tolist(), float(v), 'REPLACE')
m = o.modifiers.new('d', 'DECIMATE'); m.vertex_group = 'keep'; m.vertex_group_factor = 1.; m.use_collapse_triangulate = True; m.use_symmetry = True
m.ratio = float(tris) / (2 * len(d['Q'])); bpy.ops.object.modifier_apply(modifier=m.name)
print('TRIS', len(me.polygons), [len(p.vertices) for p in me.polygons].count(3))
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent()
bpy.ops.uv.smart_project(angle_limit=np.radians(62), island_margin=.0, area_weight=.3)
bpy.ops.object.mode_set(mode='OBJECT')
# the head is looked at from close by: its islands get a third more texels
uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
if 'zoom' in d:
    lo = d['zoom']; co = np.array([v.co for v in me.vertices]); vi = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', vi); vi = vi.reshape(-1, 3)
    big = co[vi][:, :, 2].mean(1) > lo[0]
    uv = uv.reshape(-1, 3, 2); uv[big] *= lo[1]; me.uv_layers[0].data.foreach_set('uv', uv.ravel())
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
bpy.ops.uv.pack_islands(rotate=True, margin=.0022, margin_method='FRACTION', shape_method='CONCAVE')
bpy.ops.object.mode_set(mode='OBJECT')
me.uv_layers[0].data.foreach_get('uv', uv := np.empty(len(me.loops) * 2, np.float32)); uv = uv.reshape(-1, 3, 2)
print('UV', uv.min((0, 1)), uv.max((0, 1)))
uv = uv / uv.max() ; uv[..., 1] *= 1 - strip; uv[..., 0] *= 1 - 0 * strip
P = np.array([v.co for v in me.vertices], np.float32); T = np.array([p.vertices[:] for p in me.polygons], np.int32)
np.savez(dst, P=P, T=T, UV=uv)
