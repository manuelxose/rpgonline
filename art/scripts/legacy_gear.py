"""Class gear (weapons, shields, relics) from the legacy procedural figure, grafted onto a new body mesh.

The game shows or hides every triangle skinned under WeaponR / WeaponL as the hero equips or drops the class item
(apps/web/src/app/render/art/loadout.ts), so the gear must stay in the mesh but apart from the body.
    gear = take(arm)            # right after importing the legacy GLB, instead of deleting its meshes
    heads = rest_heads(arm)     # before the rig is moved onto the new joints
    attach(gear, arm, heads, t) # after skinning the new body t
"""
import bpy, bmesh, numpy as np, mathutils


def _gear_bones(arm):
    return {b.name for b in arm.data.bones if any(p.name in ('WeaponR', 'WeaponL') for p in [b, *b.parent_recursive])}


def take(arm):
    """Keep only the legacy faces led by gear bones; drop every other legacy mesh."""
    gear_bones, keep = _gear_bones(arm), None
    for o in [o for o in bpy.context.scene.objects if o.type == 'MESH']:
        lead = np.array([bool(v.groups) and o.vertex_groups[max(v.groups, key=lambda g: g.weight).group].name in gear_bones
                         for v in o.data.vertices])
        if keep or not lead.any():
            bpy.data.objects.remove(o); continue
        bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table()
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if not all(lead[v.index] for v in f.verts)], context='FACES')
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
        bm.to_mesh(o.data); bm.free()
        mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
        for m in list(o.modifiers): o.modifiers.remove(m)
        o.data.transform(o.matrix_world); o.matrix_world = mathutils.Matrix()
        o.name = 'legacy_gear'; keep = o
    assert keep and len(keep.data.polygons), 'legacy figure has no gear under WeaponR/WeaponL'
    return keep


def rest_heads(arm):
    return {b.name: arm.matrix_world @ b.head_local for b in arm.data.bones}


def attach(gear, arm, heads, t):
    """Move the gear with the bones it hangs from (fit only translates bones), then join it into t."""
    names = [g.name for g in gear.vertex_groups]
    new = rest_heads(arm)
    for v in gear.data.vertices:
        off = mathutils.Vector()
        for g in v.groups: off += g.weight * (new[names[g.group]] - heads[names[g.group]])
        v.co += off
    print('GEAR', len(gear.data.vertices), 'verts')
    for o in bpy.context.scene.objects: o.select_set(o in (gear, t))
    bpy.context.view_layer.objects.active = t
    bpy.ops.object.join()  # vertex groups merge by bone name; gear keeps its own materials


def prop(path, bone, kind, centre, size, faces=4000):
    """A Tripo prop (tripo-multi.mjs, one view) rigid on a gear bone, placed in the legacy rest pose before attach():
    kind 'haft' stands its long axis up, head on top, butt at centre, size long; kind 'shield' faces its convex side to -y
    (front), size across, centred at centre."""
    before = set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    ms = [o for o in bpy.context.scene.objects if o.type == 'MESH' and o not in before]
    for o in bpy.context.scene.objects: o.select_set(o in ms)
    bpy.context.view_layer.objects.active = ms[0]
    if len(ms) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM'); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, faces / len(o.data.polygons)); bpy.ops.object.modifier_apply(modifier=m.name)
    co = np.array([v.co for v in o.data.vertices]); c = co.mean(0); p = co - c
    u = np.linalg.svd(p, full_matrices=False)[2]  # rows: longest, middle, shortest axis
    if kind == 'haft':
        a = u[0]; t = p @ a; r = np.linalg.norm(p - np.outer(t, a), axis=1)
        if r[t > np.quantile(t, .8)].mean() < r[t < np.quantile(t, .2)].mean(): a = -a  # the wider end is the head
        R = mathutils.Vector(a).rotation_difference(mathutils.Vector((0, 0, 1))).to_matrix()
        q = np.array([R @ mathutils.Vector(x) for x in p]); q *= size / np.ptp(q[:, 2])
        q += np.array(centre) - np.array([0, 0, q[:, 2].min()])
    else:
        n = u[2]; t = p @ n; r = np.linalg.norm(p - np.outer(t, n), axis=1)
        if t[r < .2 * r.max()].mean() < t[r > .9 * r.max()].mean(): n = -n  # the boss bulges out of the face
        R = mathutils.Vector(n).rotation_difference(mathutils.Vector((0, -1, 0))).to_matrix()
        q = np.array([R @ mathutils.Vector(x) for x in p]); q *= size / max(np.ptp(q[:, 0]), np.ptp(q[:, 2]))
        q += np.array(centre) - (q.max(0) + q.min(0)) / 2
    for v, x in zip(o.data.vertices, q): v.co = x
    o.vertex_groups.new(name=bone).add(list(range(len(q))), 1.0, 'REPLACE')
    for n_ in o.data.materials[0].node_tree.nodes if o.data.materials else []:
        if n_.type == 'TEX_IMAGE' and n_.image.size[0] > 1024: n_.image.scale(1024, 1024)
    print('PROP', path.split('/')[-1], len(o.data.polygons), 'faces on', bone)
    return o
