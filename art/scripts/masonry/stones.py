"""The stone bank: dressed stones sculpted one by one, each with a light copy for the game and one baked atlas for all.

    pnpm blender art/scripts/masonry/stones.py [--timber] [--fast] [--render]

Everything built of stone in the masonry kit (pieces.py) is laid with these, so an arch, a stair and a pillar share a
material and no face is a flat box. For each stone: a dense copy is aged by hand rules (sculpt.py: chips, tooling, pits,
cracks, painted relief for the carved ones), a light copy is cut from it, and colour, normals, occlusion and roughness are
baked from the first onto the second.

  art/blender/masonry/stones.blend            both copies of every stone, laid out as a sample table
  assets/textures/masonry/stone-*.webp        color (limestone), dark (basalt), normal, orm (occlusion, roughness, metal)
--timber does the same for the bank the furniture is made of: old oak and forged iron (timber.blend, wood-*.webp).
"""
import math
import sys
import time
from pathlib import Path

import bmesh
import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from mend import mend
from sculpt import BLENDS, ROOT, SRC, applied, coords, fresh, image_array, load_grey, noise3, sample, save_webp, select, set_coords, smooth, weather

FAST = '--fast' in sys.argv
TEX = 1024 if FAST else 2048
VOXEL = 0.011 if FAST else 0.0058

# name: (kind, size x, y, z, triangles of the light copy, options); front is -y, up is +z
A, B, C, D = 0.26, 0.24, 0.30, 0.36
STONES = {
    **{f'mid_{i}': ('box', (0.50, B, A), 64, dict(chips=15, cracks=i == 2)) for i in range(4)},
    **{f'long_{i}': ('box', (0.74, B, A), 80, dict(chips=20, cracks=i == 1)) for i in range(3)},
    **{f'short_{i}': ('box', (0.31, B, A), 52, dict(chips=12)) for i in range(3)},
    **{f'tread_{i}': ('box', (0.98, D, 0.15), 110, dict(chips=22, wear=0.022, cracks=i == 1)) for i in range(3)},
    **{f'slab_{i}': ('box', (0.62, D, 0.13), 84, dict(chips=16, cracks=i == 0)) for i in range(2)},
    **{f'wedge_{i}': ('box', (0.2, C, 0.32), 56, dict(chips=11, bite=0.022)) for i in range(2)},
    'plinth': ('profile', (0.62, 0.30, 0.30), 110, dict(profile=[(0, -0.15), (0, 0.03), (0.02, 0.055), (0.055, 0.06), (0.075, 0.085), (0.085, 0.12), (0.115, 0.135), (0.13, 0.15)], chips=12)),
    'cornice': ('profile', (0.62, 0.34, 0.26), 120, dict(profile=[(0.15, -0.13), (0.15, -0.105), (0.125, -0.09), (0.115, -0.05), (0.06, 0.0), (0.045, 0.02), (0.045, 0.04), (0, 0.055), (0, 0.13)], chips=14)),
    'string': ('profile', (0.62, 0.26, 0.13), 80, dict(profile=[(0.045, -0.065), (0.03, -0.045), (0.005, -0.02), (0, 0.005), (0.012, 0.03), (0.05, 0.065)], chips=9)),
    'frieze_leaf': ('relief', (0.96, 0.16, 0.24), 160, dict(image='hm_frieze', crop=(0.01, 0.99, 0.015, 0.33), depth=0.05, chips=8)),
    'frieze_arch': ('relief', (0.96, 0.16, 0.24), 160, dict(image='hm_frieze', crop=(0.01, 0.99, 0.375, 0.71), depth=0.05, chips=8)),
    'panel': ('relief', (0.94, 0.16, 0.94), 420, dict(image='hm_relief', crop=(0.01, 0.99, 0.01, 0.99), depth=0.09, chips=8)),
    'capital': ('capital', (0.62, 0.62, 0.42), 430, dict(chips=10)),
    'drum': ('drum', (0.46, 0.46, 0.44), 120, dict(chips=10, sides=8)),
    'ring': ('lathe', (0.60, 0.60, 0.20), 190, dict(profile=[(0.30, -0.1), (0.30, -0.055), (0.285, -0.035), (0.29, -0.01), (0.275, 0.015), (0.24, 0.03), (0.245, 0.055), (0.225, 0.08), (0.22, 0.1)], chips=8)),
    'shaft': ('lathe', (0.17, 0.17, 0.62), 90, dict(profile=[(0.085, -0.31), (0.085, -0.28), (0.062, -0.26), (0.06, 0.25), (0.085, 0.275), (0.085, 0.31)], chips=6, bite=0.012)),
    'finial': ('lathe', (0.26, 0.26, 0.52), 150, dict(profile=[(0.13, -0.26), (0.13, -0.2), (0.07, -0.17), (0.055, -0.13), (0.09, -0.08), (0.115, -0.02), (0.1, 0.05), (0.05, 0.1), (0.06, 0.13), (0.035, 0.17), (0.012, 0.26)], chips=5, bite=0.014)),
    'block': ('box', (0.62, 0.62, 0.34), 120, dict(chips=20, bite=0.04)),
    'cap': ('cap', (0.74, 0.74, 0.24), 110, dict(chips=14)),
    **{f'rubble_{i}': ('rock', (0.34, 0.28, 0.22), 64, dict(chips=20, bite=0.09)) for i in range(3)},
}

# long side up, along the grain
TIMBERS = {
    **{f'plank_{i}': ('box', (0.2, 0.045, 1.0), 90, dict(chips=12, bite=0.02, cracks=1)) for i in range(3)},
    'board': ('box', (0.34, 0.04, 1.0), 90, dict(chips=12, bite=0.018, cracks=1)),
    **{f'beam_{i}': ('box', (0.12, 0.12, 1.0), 80, dict(chips=12, bite=0.026, cracks=1)) for i in range(2)},
    'post': ('lathe', (0.13, 0.13, 0.7), 150, dict(profile=[(0.055, -0.35), (0.055, -0.27), (0.03, -0.25), (0.05, -0.2), (0.06, -0.12), (0.038, 0.02), (0.033, 0.14), (0.05, 0.17), (0.033, 0.2), (0.058, 0.235), (0.058, 0.35)], chips=5, bite=0.01)),
    'staves': ('lathe', (0.52, 0.52, 0.7), 260, dict(profile=[(0.2, -0.35), (0.215, -0.33), (0.245, -0.16), (0.255, 0), (0.245, 0.16), (0.215, 0.33), (0.2, 0.35)], chips=8, bite=0.012, sides=18)),
    'bar': ('box', (0.035, 0.035, 0.7), 40, dict(mat='iron', chips=6, bite=0.006)),
    'strap': ('box', (0.07, 0.016, 0.6), 48, dict(mat='iron', chips=8, bite=0.007)),
    'plate': ('box', (0.36, 0.03, 0.36), 60, dict(mat='iron', chips=8, bite=0.012)),
    'bowl': ('lathe', (0.46, 0.46, 0.2), 240, dict(mat='iron', profile=[(0.05, -0.1), (0.14, -0.08), (0.21, -0.01), (0.225, 0.07), (0.225, 0.1), (0.195, 0.1), (0.17, 0.03), (0.06, -0.02)], chips=6, bite=0.01)),
    'boss': ('lathe', (0.16, 0.16, 0.08), 90, dict(mat='iron', profile=[(0.08, -0.04), (0.08, -0.025), (0.055, 0.0), (0.03, 0.03), (0.006, 0.04)], chips=3, bite=0.006)),
    'blade': ('profile', (0.6, 0.012, 0.07), 40, dict(mat='iron', profile=[(0.005, -0.035), (0, 0), (0.005, 0.035)], chips=6, bite=0.006)),
    'hoop': ('lathe', (0.56, 0.56, 0.05), 130, dict(mat='iron', profile=[(0.25, -0.025), (0.265, -0.025), (0.265, 0.025), (0.25, 0.025)], ring=True, chips=4, bite=0.006)),
}
TIMBER = '--timber' in sys.argv
BANK, FILE, MASTER = (TIMBERS, 'wood', 'timber') if TIMBER else (STONES, 'stone', 'stones')


def raw(kind, size, o):
    """The stone before its age, as a closed mesh."""
    bm = bmesh.new()
    x, y, z = (v / 2 for v in size)
    def ring_mesh(rings):
        loops = [[bm.verts.new(v) for v in r] for r in rings]
        for a, b in zip(loops, loops[1:]):
            for i in range(len(a)): bm.faces.new((a[i], a[(i + 1) % len(a)], b[(i + 1) % len(b)], b[i]))
        if o.get('ring'):
            a, b = loops[-1], loops[0]
            for i in range(len(a)): bm.faces.new((a[i], a[(i + 1) % len(a)], b[(i + 1) % len(b)], b[i]))
        else: bm.faces.new(loops[0][::-1]); bm.faces.new(loops[-1])
    if kind == 'profile':  # (set back from the front, height), run along x
        pts = [(-y + b, h) for b, h in o['profile']]
        outline = pts + [(y, pts[-1][1]), (y, pts[0][1])]
        ring_mesh([[(s * x, py, pz) for py, pz in outline] for s in (-1, 1)])
    elif kind in ('lathe', 'drum', 'capital'):
        n = o.get('sides', 40)
        prof = o.get('profile') or ([(x / math.cos(math.pi / n), -z), (x / math.cos(math.pi / n), z)] if kind == 'drum' else [(x * 0.71, -z), (x * 0.71, -z * 0.8), (x * 0.66, -z * 0.7), (x * 0.7, -z * 0.1), (x * 0.9, z * 0.62)])
        off = math.pi / n if kind == 'drum' else 0
        ring_mesh([[(r * math.cos(off + 2 * math.pi * i / n), r * math.sin(off + 2 * math.pi * i / n), h) for i in range(n)] for r, h in prof])
        if kind == 'capital':  # the square abacus the leaves carry
            geom = bmesh.ops.create_cube(bm, size=1)['verts']
            bmesh.ops.scale(bm, verts=geom, vec=(size[0], size[1], z * 0.42))
            bmesh.ops.translate(bm, verts=geom, vec=(0, 0, z * 0.79))
    elif kind == 'cap':  # a weathered coping: a low pyramid over a drip edge
        ring_mesh([[(sx * a * x, sy * a * y, h) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for a, h in ((0.8, -z), (0.84, -z * 0.7), (1, -z * 0.5), (1, 0.1 * z), (0.3, z))])
    else:
        bmesh.ops.create_cube(bm, size=1)
        bmesh.ops.scale(bm, verts=bm.verts, vec=size)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('raw')
    bm.to_mesh(me); bm.free()
    return me


def dense(name, spec, seed):
    kind, size, _, o = spec
    ob = bpy.data.objects.new(f'HI-{name}', raw(kind, size, o))
    bpy.context.scene.collection.objects.link(ob)
    m = ob.modifiers.new('voxel', 'REMESH')
    m.mode, m.voxel_size = 'VOXEL', max(min(VOXEL * (1.0 if min(size) < 0.5 else 1.35), min(size) / 3.2), 0.0035)
    s = ob.modifiers.new('soft', 'SMOOTH')
    s.factor, s.iterations = 0.5, 1 if min(size) < 0.05 else 3 if kind in ('relief', 'lathe', 'profile', 'capital') else 5
    applied(ob)
    me, rnd = ob.data, np.random.default_rng(seed)
    p, n = coords(me), coords(me, 'vector')
    x, y, z = (v / 2 for v in size)
    if kind == 'relief':
        img = load_grey(o['image'])
        u0, u1, v0, v1 = o['crop']
        h = sample(img, u0 + (p[:, 0] / x * 0.5 + 0.5) * (u1 - u0), v0 + (0.5 - p[:, 2] / z * 0.5) * (v1 - v0))
        lo, hi = np.percentile(h, 3), np.percentile(h, 97)
        front = smooth(0.4, 0.8, -n[:, 1]) * smooth(0, 0.012, x - np.abs(p[:, 0])) * smooth(0, 0.012, z - np.abs(p[:, 2]))
        p[:, 1] += front * (1 - np.clip((h - lo) / (hi - lo), 0, 1)) * o['depth']
    if kind == 'capital':
        img = load_grey('hm_capital')
        a = np.arctan2(p[:, 1], p[:, 0]) / (2 * math.pi) + 0.5
        v = 1 - (p[:, 2] + z) / (z * 1.6)
        h = sample(img, a, np.clip(v, 0.02, 0.98))
        r = np.hypot(p[:, 0], p[:, 1])
        body = smooth(0.62 * z, 0.5 * z, p[:, 2]) * smooth(0.3, 0.7, 1 - np.abs(n[:, 2]))
        push = body * ((h - 0.45) * 0.085 + 0.03 * smooth(-z, 0.6 * z, p[:, 2]))
        p[:, 0] += p[:, 0] / np.maximum(r, 1e-4) * push
        p[:, 1] += p[:, 1] / np.maximum(r, 1e-4) * push
    if kind == 'rock':
        p *= (1 + noise3(p, 5, seed) * 0.13)[:, None]
    if o.get('wear'):  # feet have hollowed the middle of the tread and rounded its nose
        p[:, 2] -= smooth(-0.03, 0.07, p[:, 2]) * o['wear'] * np.exp(-((p[:, 0] - rnd.uniform(-0.12, 0.12)) / 0.26) ** 2) * (0.6 + 0.5 * smooth(0.1, -0.18, p[:, 1]))
    fine = kind in ('relief', 'lathe', 'capital')
    set_coords(me, p)
    n = coords(me, 'vector')
    p = weather(p, n, size, rnd, chips=o.get('chips', 12), bite=o.get('bite', 0.016 if fine else 0.042), wave=0.0015 if min(size) < 0.05 else 0.0025 if fine else 0.008, tool=0 if fine or TIMBER else 110, pits=0 if TIMBER else 14 if fine else 46, cracks=int(o.get('cracks', 0)))
    set_coords(me, p)
    me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    return ob


def light(name, spec, hi):
    ob = bpy.data.objects.new(f'LO-{name}', hi.data.copy())
    bpy.context.scene.collection.objects.link(ob)
    d = ob.modifiers.new('light', 'DECIMATE')
    d.use_collapse_triangulate = True
    d.ratio = min(1, spec[2] / (len(hi.data.polygons) * 2))
    applied(ob)
    return ob


def material(source, tone, dirt, name):
    """Painted stone by box projection, turned and shifted per stone; dirt in the hollows, paler worn arrises."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    n, l = mat.node_tree.nodes, mat.node_tree.links
    n.clear()
    new = lambda t, **kw: [(node := n.new(t)), [setattr(node, k, v) for k, v in kw.items()]][0]
    tc, info = new('ShaderNodeTexCoord'), new('ShaderNodeObjectInfo')
    at = new('ShaderNodeAttribute', attribute_name='shift')
    add = new('ShaderNodeVectorMath', operation='ADD')
    geo = new('ShaderNodeNewGeometry')
    l.new(geo.outputs['Position'], add.inputs[0]); l.new(at.outputs['Vector'], add.inputs[1])
    mp = new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.35,) * 3
    l.new(add.outputs[0], mp.inputs[0])
    tex = new('ShaderNodeTexImage', projection='BOX', projection_blend=0.25)
    tex.image = bpy.data.images.load(str(SRC / f'{source}.png'), check_existing=True)
    l.new(mp.outputs[0], tex.inputs[0])
    tint = new('ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY'); tint.inputs[0].default_value = 1
    l.new(tex.outputs['Color'], tint.inputs[6]); tint.inputs[7].default_value = (*tone, 1)
    ao = new('ShaderNodeAmbientOcclusion', samples=8); ao.inputs['Distance'].default_value = 0.07
    hollow = new('ShaderNodeMapRange'); hollow.inputs[1].default_value, hollow.inputs[2].default_value = 0.4, 0.97
    l.new(ao.outputs['AO'], hollow.inputs[0])
    grime = new('ShaderNodeMix', data_type='RGBA')
    l.new(hollow.outputs[0], grime.inputs[0]); grime.inputs[6].default_value = (*dirt, 1); l.new(tint.outputs[2], grime.inputs[7])
    edge = new('ShaderNodeMapRange'); edge.inputs[1].default_value, edge.inputs[2].default_value = 0.515, 0.60
    l.new(geo.outputs['Pointiness'], edge.inputs[0])
    wear = new('ShaderNodeMix', data_type='RGBA', blend_type='SCREEN')
    k = new('ShaderNodeMath', operation='MULTIPLY'); k.inputs[1].default_value = 0.42
    l.new(edge.outputs[0], k.inputs[0]); l.new(k.outputs[0], wear.inputs[0])
    l.new(grime.outputs[2], wear.inputs[6]); l.new(grime.outputs[2], wear.inputs[7])
    em, out = new('ShaderNodeEmission'), new('ShaderNodeOutputMaterial')
    l.new(wear.outputs[2], em.inputs[0]); l.new(em.outputs[0], out.inputs[0])
    bump = new('ShaderNodeBump'); bump.inputs['Strength'].default_value, bump.inputs['Distance'].default_value = 0.22, 0.012
    l.new(tex.outputs['Color'], bump.inputs['Height'])
    bsdf = new('ShaderNodeBsdfPrincipled'); bsdf.inputs['Roughness'].default_value = 0.85
    l.new(wear.outputs[2], bsdf.inputs['Base Color']); l.new(bump.outputs[0], bsdf.inputs['Normal'])
    return mat, em, bsdf, out


def main():
    print('device', fresh(), flush=True)
    names = list(BANK)
    his, los = [], []
    for i, name in enumerate(names):
        hi = dense(name, BANK[name], 100 + i)
        lo = light(name, BANK[name], hi)
        at = (i % 7 * 1.3, -(i // 7) * 1.2, 0)
        shift = np.tile(np.random.default_rng(i).uniform(0, 9, 3), (len(hi.data.vertices), 1)).astype(np.float32)
        hi.data.attributes.new('shift', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', shift.ravel())
        for o in (hi, lo): o.location = at
        his.append(hi); los.append(lo)
        print(name, len(hi.data.polygons), '->', len(lo.data.polygons), flush=True)
    # one unwrapping for all: even texel density, islands split where the stone turns a corner
    for o in los:
        select(o)
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(48))
    select(*los)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(48), island_margin=0.0)
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(rotate=True, margin=0.0022, shape_method='CONVEX')
    bpy.ops.object.mode_set(mode='OBJECT')
    lime = material('src_wood' if TIMBER else 'src_limestone', (0.9, 0.86, 0.8) if TIMBER else (0.80, 0.74, 0.66), (0.018, 0.012, 0.008) if TIMBER else (0.045, 0.036, 0.028), 'MAT-main')
    other = material('src_iron' if TIMBER else 'src_darkstone', (1.1, 1.06, 1.0) if TIMBER else (1.25, 1.2, 1.15), (0.02, 0.019, 0.02), 'MAT-other')
    iron = [BANK[n][3].get('mat') == 'iron' for n in names]
    target = bpy.data.materials.new('MAT-stone-game')
    target.use_nodes = True
    for o in los: o.data.materials.clear(); o.data.materials.append(target)
    node = target.node_tree.nodes.new('ShaderNodeTexImage')
    target.node_tree.nodes.active = node
    sc = bpy.context.scene
    sc.render.bake.use_selected_to_active = True
    sc.render.bake.cage_extrusion, sc.render.bake.max_ray_distance = 0.045, 0.1
    sc.render.bake.margin = 8
    sc.world.light_settings.distance = 0.12

    # one object each way: a bake costs the whole scene's set-up, whatever its size
    def joined(objs, tag):
        copies = []
        for o in objs:
            c = o.copy(); c.data = o.data.copy()
            sc.collection.objects.link(c); copies.append(c)
        select(*copies)
        bpy.ops.object.join()
        copies[0].name = tag
        return copies[0]
    dress = lambda mats: [(o.data.materials.clear(), o.data.materials.append(mats[k])) for o, k in zip(his, iron)]
    flat = [bpy.data.materials.new(f'flat{i}') for i in (0, 1)]
    for i, m in enumerate(flat):
        m.use_nodes = True; e = m.node_tree.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (i, i, i, 1)
        m.node_tree.links.new(e.outputs[0], m.node_tree.nodes['Material Output'].inputs[0])
    lo = joined(los, 'BAKE-lo')
    for o in his + los: o.hide_render = True

    def bake(kind, mats, samples, **kw):
        t = time.time()
        dress(mats)
        hi = joined(his, 'BAKE-hi'); hi.hide_render = False
        img = bpy.data.images.new(f'bake-{kind}', TEX, TEX, float_buffer=True)
        img.colorspace_settings.name = 'Non-Color'
        node.image = img
        sc.cycles.samples = samples
        select(hi, lo, active=lo)
        bpy.ops.object.bake(type=kind, **kw)
        bpy.data.objects.remove(hi)
        print('baked', kind, f'{time.time() - t:.0f} s', flush=True)
        return image_array(img)
    srgb = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - 0.055)
    lit = lambda m, on: m[0].node_tree.links.new((m[2] if on else m[1]).outputs[0], m[3].inputs[0])
    pair = [lime[0], (other if TIMBER else lime)[0]]
    color = bake('EMIT', pair, 4)[..., :3]
    second = None if TIMBER else bake('EMIT', [other[0]] * 2, 4)[..., :3]
    metal = bake('EMIT', flat, 1)[..., 0] if TIMBER else np.zeros(color.shape[:2], np.float32)
    for m in (lime, other): lit(m, True)
    normal = bake('NORMAL', pair, 4, normal_space='TANGENT')[..., :3]
    ao = bake('AO', pair, 16 if FAST else 48)[..., 0]
    used = color.sum(-1) > 0
    grey = color.mean(-1)
    # worn faces shine a little, grime does not
    rough = np.clip((0.78 if TIMBER else 0.9) - (grey - grey[used].mean()) * (1.6 if TIMBER else 0.5) - metal * 0.26, 0.38, 1)
    (normal, color, second, orm), _ = mend(normal, color, color if second is None else second, np.dstack([ao, rough, metal]))
    save_webp(f'{FILE}-color', srgb(color), quality=90)
    if not TIMBER: save_webp('stone-dark', srgb(second), quality=90)
    save_webp(f'{FILE}-normal', normal, quality=92)
    save_webp(f'{FILE}-orm', orm, quality=88)
    print('mean sRGB', srgb(color)[used].mean(0).round(3), 'cover', used.mean().round(3))
    # the light copies keep the baked look in the master file
    bpy.data.objects.remove(lo)
    for o in his + los: o.hide_render = False
    from_maps(target, FILE)
    dress(pair)
    for o in his: o.location.y -= 8
    BLENDS.mkdir(parents=True, exist_ok=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(BLENDS / f'{MASTER}.blend'), compress=True)
    if '--render' in sys.argv: render()


def from_maps(mat, bank='stone', color='color'):
    n, l = mat.node_tree.nodes, mat.node_tree.links
    n.clear()
    out, b = n.new('ShaderNodeOutputMaterial'), n.new('ShaderNodeBsdfPrincipled')
    l.new(b.outputs[0], out.inputs[0])
    def tex(name, space):
        t = n.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(str(ROOT / f'apps/web/public/assets/textures/masonry/{name}.webp'), check_existing=True)
        t.image.colorspace_settings.name = space
        return t.outputs['Color']
    col, orm = tex(f'{bank}-{color}', 'sRGB'), n.new('ShaderNodeSeparateColor')
    l.new(tex(f'{bank}-orm', 'Non-Color'), orm.inputs[0])
    vc = n.new('ShaderNodeVertexColor'); vc.layer_name = 'Color'
    mix = n.new('ShaderNodeMix'); mix.data_type, mix.blend_type = 'RGBA', 'MULTIPLY'; mix.inputs[0].default_value = 1
    ao = n.new('ShaderNodeMix'); ao.data_type, ao.blend_type = 'RGBA', 'MULTIPLY'; ao.inputs[0].default_value = 0.8
    l.new(col, ao.inputs[6]); l.new(orm.outputs[0], ao.inputs[7])
    l.new(ao.outputs[2], mix.inputs[6]); l.new(vc.outputs[0], mix.inputs[7])
    l.new((mix if mat.get('tinted') else ao).outputs[2], b.inputs['Base Color']); l.new(orm.outputs[1], b.inputs['Roughness']); l.new(orm.outputs[2], b.inputs['Metallic'])
    nm = n.new('ShaderNodeNormalMap'); l.new(tex(f'{bank}-normal', 'Non-Color'), nm.inputs['Color']); l.new(nm.outputs[0], b.inputs['Normal'])


def render():
    sc = bpy.context.scene
    cam = bpy.data.objects.new('CAM', bpy.data.cameras.new('CAM')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type, cam.data.ortho_scale = 'ORTHO', 9.4
    cam.location, cam.rotation_euler = (3.9, -9.6, 7), (math.radians(48), 0, 0)
    sun = bpy.data.objects.new('SUN', bpy.data.lights.new('SUN', 'SUN')); sc.collection.objects.link(sun)
    sun.data.energy, sun.data.angle, sun.rotation_euler = 3.2, 0.15, (math.radians(50), 0, math.radians(38))
    sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (0.6, 0.7, 0.8, 1); sc.world.node_tree.nodes['Background'].inputs[1].default_value = 0.35
    sc.render.resolution_x, sc.render.resolution_y, sc.cycles.samples = 1800, 1100, 32
    sc.cycles.use_denoising = True
    for tag, y in (('light', 0), ('dense', -8)):
        cam.location.y = -9.6 + y
        sc.render.filepath = str(ROOT / f'test-results/masonry/{MASTER}-{tag}.png')
        bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    main()
