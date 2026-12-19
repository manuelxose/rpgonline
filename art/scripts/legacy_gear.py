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
