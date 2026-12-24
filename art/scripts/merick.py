"""Lord Merick Farrow from his four painted views (art/campaign/prompts.json#ref-merick), on the legacy mage's skeleton and 26 clips.

    pnpm blender art/scripts/merick.py

Same method as splig.py, but the volumes are read from the silhouettes: a part's width from the front view, its depth from the profile.
Every face is then painted by the view it looks at. Output: art/blender/merick/merick.blend and characters/merick.glb (meshopt).
"""
from math import cos, exp, pi, radians, sin
from pathlib import Path
import subprocess
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'art/blender/merick'
GLB = ROOT / 'apps/web/public/assets/models/characters/merick.glb'
COMPRESS = ROOT / 'tools/compress-character.mjs'
SOLE = 926
S = 1.47 / (SOLE - 12)
FRONT, LEFT, BACK, RIGHT = 270, 662, 1054, 1438  # the body's axis in each view, px
ELBOW, WRIST = 325, 440
# the legacy rest pose keeps the forearms raised: arms are modelled hanging, as painted, and bent to it
BEND = {-1: radians(63), 1: radians(88)}


def raw(x, d, row):
    """Sheet pixels to metres: x towards his left, d towards his back, row down from the top of the sheet."""
    return Vector((x * S, d * S, (SOLE - row) * S))


def bent(p, side, w):
    if not w:
        return p
    pivot = raw(side * 134, 6, ELBOW)
    return pivot + Matrix.Rotation(-BEND[side] * w, 3, 'X') @ (p - pivot)


def runs(line):
    edge = np.flatnonzero(np.diff(np.concatenate([[0], line.astype(int), [0]])))
    return list(zip(edge[::2], edge[1::2]))


def lerp(row, table):
    return float(np.interp(row, [t[0] for t in table], [t[1] for t in table]))


def smooth(rows, values, k=9):
    v = np.pad(np.asarray(values, float), k // 2, mode='edge')
    return dict(zip(rows, np.convolve(v, np.ones(k) / k, 'valid')))


def skeleton():
    tmp = OUT / 'skeleton.glb'
    subprocess.run(['node', COMPRESS, '--decode', ROOT / 'art/legacy/eldric-procedural.glb', tmp], check=True)
    bpy.ops.import_scene.gltf(filepath=str(tmp))
    tmp.unlink()
    rig = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
    for o in list(bpy.context.scene.objects):
        if o.type == 'MESH':
            bpy.data.objects.remove(o, do_unlink=True)
    joints = {k: raw(*v) for k, v in dict(
        Pelvis=(0, 5, 430), Spine=(0, 5, 375), Chest=(0, 5, 268), Neck=(0, 8, 150), Head=(0, 4, 118),
        Cape=(0, 62, 165), Hem=(0, 85, 330), Skirt=(0, 5, 445)).items()}
    for k, end in [(-1, 'R'), (1, 'L')]:
        for name, x, d, row in [('Thigh', 38, 5, 440), ('Shin', 48, 0, 660), ('Foot', 56, 5, 868), ('Toes', 60, -45, 910),
                                ('Clavicle', 30, 8, 168), ('Arm', 104, 8, 192), ('Forearm', 134, 6, ELBOW)]:
            joints[name + end] = raw(k * x, d, row)
        joints['Hand' + end] = bent(raw(k * 147, -22, WRIST), k, 1)
        joints['Weapon' + end] = bent(raw(k * 149, -34, 500), k, 1)
    joints['Orrery'] = joints['WeaponR']  # spells leave from the burnt hand
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    delta = {}
    for b in sorted(rig.data.edit_bones, key=lambda b: len(b.parent_recursive)):
        delta[b.name] = (rig.matrix_world.inverted() @ joints[b.name] - b.head
                         if b.name in joints else delta.get(b.parent.name if b.parent else '', Vector()))
    for b in rig.data.edit_bones:
        b.head += delta[b.name]
        b.tail += delta[b.name]
    bpy.ops.object.mode_set(mode='OBJECT')
    rig.animation_data.action = None
    for bone in rig.pose.bones:
        bone.matrix_basis.identity()
    rig.name = 'MerickRig'
    return rig


def chain(row, table):
    for (a, first), (b, last) in zip(table, table[1:]):
        if row <= b:
            w = min(1, max(0, (row - a) / (b - a)))
            return {first: 1} if first == last else {first: 1 - w, last: w}
    return {table[-1][1]: 1}


def paint(x, y):
    """Keeps a sample inside the figure, with a margin for the mip levels."""
    a, b = min(W - 1, max(0, int(x))), min(H - 1, max(0, int(y)))
    if not interior[b, a]:
        i, j = max(0, b - 60), max(0, a - 60)
        ys, xs = np.nonzero(interior[i:b + 61, j:a + 61])
        k = ((xs + j - x) ** 2 + (ys + i - y) ** 2).argmin()
        x, y = xs[k] + j + .5, ys[k] + i + .5
    return x / W, 1 - y / H


def view(chart, x, d, y):
    if chart == 'side':
        return (LEFT + d, y) if x > 0 else (RIGHT - d, y)
    return (FRONT + x, y) if chart == 'front' else (BACK - x, y)


def loft(name, rows, weigh, n=48, shape=None, span=.42, uv=view, side=0, bend=None):
    """rows: (row, centre x, half width, front depth, back depth). shape moves a point; span is how much of the turn the profile paints."""
    coords, faces, loops, weights = [], [], [], []
    for row, cx, half, front, back in rows:
        for i in range(n):
            a = 2 * pi * i / n
            s, c = sin(a), cos(a)
            p = (cx + half * s, (front + back - (back - front) * c) / 2, row)
            coords.append(shape(*p, s, c) if shape else p)
            weights.append(weigh(coords[-1][0], coords[-1][1], row))
    def face(ids, chart):
        faces.append(ids)
        loops.append([uv(chart, *coords[j]) for j in ids])
    for k in range(len(rows) - 1):
        for i in range(n):
            a, b, m = k * n + i, k * n + (i + 1) % n, 2 * pi * (i + .5) / n
            profile = -.42 < cos(m) < span and (not side or sin(m) * side > 0)  # the inner side of an arm is in no profile
            face([a, a + n, b + n, b], 'side' if profile else 'front' if cos(m) > 0 else 'back')
    face(list(range(n)), 'front')
    face(list(range(len(coords) - 1, len(coords) - n - 1, -1)), 'back')
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([bent(raw(*p), side, bend(p[2])) if bend else raw(*p) for p in coords], [], faces)
    mesh.materials.append(cloth)
    layer = mesh.uv_layers.new(name='Atlas')
    for f, l in zip(mesh.polygons, loops):
        f.use_smooth = True
        for i, xy in zip(f.loop_indices, l):
            layer.data[i].uv = paint(*xy)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    for i, skin in enumerate(weights):
        for bone, w in skin.items():
            if w > .001:
                (obj.vertex_groups.get(bone) or obj.vertex_groups.new(name=bone)).add([i], w, 'REPLACE')
    parts.append(obj)


def across(row, axis):
    """The silhouette's run through the axis on this row, measured from it."""
    a, b = next((r for r in runs(solid[row]) if r[0] <= axis < r[1]), (axis - 1, axis + 1))
    return a - axis, b - axis


def head():
    ys = list(range(13, 128, 3))
    wide = smooth(ys, [min(54, (across(y, FRONT)[1] - across(y, FRONT)[0]) / 2) if y < 100 else lerp(y, [(100, 44), (112, 34), (124, 20), (128, 12)]) for y in ys], 3)
    front = {y: across(y, LEFT)[0] if y < 122 else -44 + (y - 122) * 2 for y in ys}
    back = smooth(ys, [min(52, across(y, LEFT)[1]) if y < 104 else 36 for y in ys], 5)
    flat = smooth(ys, [front[y] for y in ys], 13)  # the face without its nose
    def relief(x, d, y, s, c):
        if c > 0 and y > 52:
            row = min(ys, key=lambda r: abs(r - y))
            g = lambda x0, y0, w, h: exp(-((abs(x) - x0) / w) ** 2 - ((y - y0) / h) ** 2)
            d += c * (4.5 * g(16, 76, 8, 5) - 2.5 * g(15, 69, 12, 3.5) - 3 * g(24, 88, 8, 7) + 3 * g(26, 102, 8, 9))  # sockets, brow, cheekbones, hollow cheeks
            d += (front[row] - flat[row] - 2) * exp(-(x / 7.5) ** 2)
        return x, d, y
    loft('Head', [(y, 0, max(2, wide[y]), min(flat[y] + 2, -3), max(3, back[y])) for y in ys], lambda *_: {'Head': 1}, 72, relief, .26)
    loft('Neck', [(108, 0, 24, -24, 26), (128, 0, 25, -26, 28), (150, 0, 34, -36, 40), (176, 0, 46, -44, 48)], lambda x, d, y: chain(y, [(120, 'Head'), (150, 'Neck'), (172, 'Chest')]), 32,
         uv=lambda chart, x, d, y: (FRONT + x * .7, max(133, y)))
    # the stiff collar: open and low in front, high behind; its lining is the red of the front view
    dip = lambda x, d, y, s, c: (x, d, y + 46 * max(0, c) ** 1.6 * (1 if y < 150 else .2))
    loft('Collar', [(172, 0, 46, -46, 50), (150, 0, 49, -47, 52), (124, 0, 54, -50, 55), (105, 0, 57, -52, 56), (107, 0, 52, -47, 51), (140, 0, 42, -38, 44), (160, 0, 36, -30, 38)],
         lambda x, d, y: {'Chest': .6, 'Neck': .4}, 56, dip, .4)


def trunk():
    spine = [(230, 'Chest'), (312, 'Spine'), (365, 'Pelvis')]
    half = [(148, 40), (160, 62), (180, 84), (215, 88), (260, 82), (300, 77), (318, 74), (345, 74), (372, 80)]
    ahead = lambda y: across(y, LEFT)[0]
    behind = [(148, 40), (165, 60), (210, 66), (300, 56), (345, 54), (372, 58)]
    ys = list(range(148, 373, 7))
    fronts = smooth(ys, [min(-34, ahead(y)) if y > 175 else lerp(y, [(148, -30), (175, ahead(176))]) for y in ys], 3)
    def buckle(x, d, y, s, c):
        return x, d - (4 if 318 < y < 358 else 0) * max(0, c) ** .5, y
    loft('Trunk', [(y, 0, lerp(y, half), fronts[y], lerp(y, behind)) for y in ys], lambda x, d, y: chain(y, spine), 56, buckle, .4)

    ys = list(range(356, SOLE - 4, 12)) + [SOLE - 5]
    flare = [(356, 75), (450, 97), (560, 121), (700, 151), (850, 185), (900, 199), (921, 197)]  # the hands touch it in the front view
    front = {y: lerp(y, [(356, -82), (450, -98), (620, -118), (800, -136), (900, -147), (921, -145)]) for y in ys}
    rear = {y: lerp(y, [(356, 60), (450, 72), (620, 92), (800, 118), (900, 142), (921, 144)]) for y in ys}
    def folds(x, d, y, s, c):
        k = 3.2 * min(1, max(0, (y - 380) / 300)) * cos(22 * np.arctan2(s, c))
        return x + k * s, d - k * c, y
    line = lambda t: (ys, [t[y] for y in ys])
    def clear(chart, x, d, y):
        if chart != 'side':
            return view(chart, x, d, y)
        low = 618 + (y - 356) * (SOLE - 8 - 618) / (SOLE - 356)  # below the hand and the cape's tail
        f, b, f2, b2 = (float(np.interp(q, *line(t))) for q in (y, low) for t in (front, rear))
        return view(chart, x, f2 + (d - f) / (b - f) * (b2 - f2), low)
    def legs(x, d, y):
        # the skirts follow the stride a little: the legs are never seen
        w = .42 * min(1, max(0, (y - 430) / 260))
        t = min(1, max(0, .5 + x / 90))
        base = chain(y, [(370, 'Pelvis'), (470, 'Skirt')])
        return {**{b: v * (1 - w) for b, v in base.items()}, 'ThighL': w * t, 'ThighR': w * (1 - t)}
    loft('Robe', [(y, 0, lerp(y, flare), front[y], rear[y]) for y in ys], legs, 88, folds, .4, clear)

    # the half-cape hangs from the shoulders; the torn hem is the back view's
    hem = [(-162, 300), (-128, 322), (-100, 352), (-84, 412), (-62, 424), (-34, 384), (0, 386), (22, 372), (44, 414), (74, 424), (88, 366), (112, 352), (140, 318), (162, 300)]
    rows = [(150, 0, 44, 8, 54), (166, 0, 84, 6, 70), (190, 0, 122, 4, 80), (230, 0, 140, 8, 88), (270, 0, 148, 16, 94), (300, 0, 152, 26, 98), (301, 0, 150, 30, 92)]
    def tear(x, d, y, s, c):
        low = lerp(-x, hem) if c < 0 else 292
        t = max(0, (y - 190) / 111)
        return x * (1 - .18 * t * max(0, -c)), d + 3 * cos(26 * np.arctan2(s, c)) * t, y + (low - 300) * t if y > 190 else y
    loft('Cape', rows, lambda x, d, y: {'Chest': .35, 'Cape': .65} if y < 230 else {'Cape': .75, 'Hem': .25}, 120, tear, .3)


def arm(k, end):
    sleeve = lambda y: sorted(((a, b) for a, b in runs(solid[y]) if b - a > 3 and (b < FRONT - 40 if k < 0 else FRONT + 40 < a < 460)), key=lambda r: abs((r[0] + r[1]) / 2 - FRONT))
    def span(y):
        r = sleeve(y)
        if r:
            a, b = r[0]
            return sorted((abs(a - FRONT), abs(b - FRONT)))
        a, b = across(y, FRONT)
        return [lerp(y, [(170, 62), (230, 74), (300, 82)]), abs(a if k < 0 else b)]
    weigh = lambda x, d, y: chain(y, [(ELBOW - 28, 'Arm' + end), (ELBOW + 26, 'Forearm' + end), (WRIST - 14, 'Forearm' + end), (WRIST + 14, 'Hand' + end)])
    raise_ = lambda y: min(1, max(0, (y - ELBOW + 28) / 54))
    ys = list(range(178, 464, 9))
    lo, hi = smooth(ys, [span(y)[0] for y in ys], 3), smooth(ys, [span(y)[1] for y in ys], 3)
    front = [(178, -34), (240, -40), (330, -42), (395, -44), (462, -18)]
    back = [(178, 46), (240, 50), (330, 44), (395, 44), (462, 44)]
    loft('Sleeve' + end, [(y, k * (lo[y] + hi[y]) / 2, (hi[y] - lo[y]) / 2, lerp(y, front), lerp(y, back)) for y in ys]
         + [(456, k * (lo[ys[-1]] + hi[ys[-1]]) / 2, (hi[ys[-1]] - lo[ys[-1]]) / 2 - 4, -12, 36),
            (420, k * (lo[ys[-1]] + hi[ys[-1]]) / 2, 15, -14, 22)], lambda x, d, y: weigh(x, d, min(y, WRIST - 14)), 40, None, .5, side=k, bend=raise_)
    skin = lambda chart, x, d, y: (LEFT + d, y) if k > 0 else (FRONT - 148 - (d + 30) * .4, y)
    loft('Palm' + end, [(400, k * 138, 13, -20, 14), (436, k * 145, 13, -30, 6), (456, k * 149, 12, -44, 2), (476, k * 151, 11, -54, -4), (494, k * 151, 9, -56, -8), (499, k * 151, 6, -53, -11)],
         weigh, 24, None, .5, skin, k, raise_)
    for i, (d, tip) in enumerate([(-50, 534), (-38, 543), (-26, 541), (-14, 531)]):
        rows = [(490 + (tip - 490) * t, k * (151 - 9 * t * t), 5.6 - 1.6 * t, d - 6 + 2 * t, d + 6 - 1.5 * t) for t in (0, .3, .6, .9, 1)]
        loft(f'Finger{i}{end}', rows, weigh, 10, None, .5, skin, k, raise_)
    loft('Thumb' + end, [(452, k * 143, 6, -46, -32), (474, k * 138, 6, -62, -48), (494, k * 135, 5, -68, -57), (506, k * 134, 3, -68, -61)], weigh, 10, None, .5, skin, k, raise_)
    # three lames over the shoulder, each standing off the one below
    for i, (top, low, out) in enumerate([(143, 200, 0), (172, 226, 5), (200, 250, 8)]):
        edge = lambda y: lerp(y, [(143, 98), (155, 116), (175, 130), (200, 138), (226, 139), (250, 146)])
        rows = []
        for t in (0, .25, .55, .85, 1, 1.02):
            y = top + (low - top) * t
            o = max(92 + i * 12, edge(int(y))) + (0 if t < 1.01 else -6)
            inner = lerp(t, [(0, 70 + i * 16), (1, 58 + i * 20)])
            r = (.55 + .45 * min(1, t * 1.6) - (.08 if t > 1.01 else 0))
            rows.append((y, k * (o + inner) / 2, (o - inner) / 2, 14 - (62 - i * 3) * r, 14 + (62 - i * 3) * r))
        loft(f'Pauldron{i}{end}', rows, lambda x, d, y: {'Clavicle' + end: .45, 'Arm' + end: .55}, 36, lambda x, d, y, s, c: (x, d, y - 7 * abs(c)), .55, side=k)


def export():
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    body = bpy.context.object
    body.name = body.data.name = 'Merick'
    body.parent = rig
    body.modifiers.new('Armature', 'ARMATURE').object = rig
    print('TRIS', sum(len(p.vertices) - 2 for p in body.data.polygons))
    rig.select_set(True)
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT / 'merick.blend'))
    bpy.ops.export_scene.gltf(filepath=str(GLB), use_selection=True, export_format='GLB', export_image_format='WEBP',
                              export_animations=True, export_animation_mode='ACTIONS', export_optimize_animation_size=False,
                              export_force_sampling=True, export_frame_step=1, export_skins=True, export_yup=True)
    subprocess.run(['node', COMPRESS, GLB], check=True)


bpy.ops.wm.read_factory_settings(use_empty=True)
rig = skeleton()
sheet = bpy.data.images.load(str(OUT / 'views.png'))
W, H = sheet.size
px = np.empty(W * H * 4, dtype=np.float32)
sheet.pixels.foreach_get(px)
solid = px.reshape(H, W, 4)[::-1, :, :3].min(axis=2) < .88
interior = solid.copy()
for _ in range(3):
    interior &= np.roll(interior, 1, 0) & np.roll(interior, -1, 0) & np.roll(interior, 1, 1) & np.roll(interior, -1, 1)
rgb = px.reshape(H, W, 4)[::-1].copy()
known = interior.copy()
for _ in range(48):
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        near = np.roll(known, (dy, dx), (0, 1)) & ~known
        rgb[near] = np.roll(rgb, (dy, dx), (0, 1))[near]
        known |= near
atlas = bpy.data.images.new('MerickAtlas', W, H)
atlas.pixels.foreach_set(rgb[::-1].ravel())
atlas.pack()
cloth = bpy.data.materials.new('Merick')
cloth.use_nodes = True
shader = cloth.node_tree.nodes['Principled BSDF']
shader.inputs['Roughness'].default_value = .72
texture = cloth.node_tree.nodes.new('ShaderNodeTexImage')
texture.image = atlas
cloth.node_tree.links.new(texture.outputs['Color'], shader.inputs['Base Color'])
parts = []
head()
trunk()
arm(-1, 'R')
arm(1, 'L')
export()
