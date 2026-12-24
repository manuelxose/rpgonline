"""Modular kit of Rellegar: the abbey's archive under the ruins and the loose things of both encounters.

    pnpm blender art/scripts/rellegar_kit.py [piece ...] [--no-optimize] [--blend]

Contract (docs/art/RELLEGAR.md): one GLB per piece, apps/web/public/assets/models/environment/rellegar_<piece>.glb, units are
cells, origin at the middle of the cell's floor unless said, front toward +z. Material slots are names the game knows
(render/art/kit-props.ts): `ashlar` and `oak` take the painted PBR sets of textures/tower, box-projected when
the piece loads; `plain` keeps its colour, `glow` lights itself. The vertex colour is tint times ambient occlusion baked in Cycles, so the
relief is shaded in dark rooms too. Deterministic: every piece has its own seed. --blend also saves
art/blender/environment/rellegar_kit.blend with all the pieces in a row.

  wall       one cell of archive wall, 1.75 tall: plinth, coursed ashlar, a string course and corbels; origin like cave_wall
             (left foot of the wall plane, room toward +z), so render/art/cave.ts swaps one for the other
  buttress   half pier with a springing rib, over the joint of two wall cells
  doorway    dressed jambs and a round arch for a one-cell passage
  crust      the cut through the hill over a wall: soil, roots and bedded rock, one cell long, 1 tall
  pillar_whole, pillar_cracked, pillar_fallen   the structural pillar and what is left of it
  debris     what a collapse leaves in a cell
  coffer_closed, coffer_open, bundle_closed, bundle_open, satchel, tracks, boat, winch, lectern, shelf, table
  portico    the arch over the sunken stair: two cells wide, open below
  rune_circle, standing_stone, rib_arch, lamp   what the abbey was built round: a paved ring three cells wide, menhirs, the ribs of a
             fallen vault over three cells, a stone lantern; the slot `rune` is the cold light in their carving
  hearth, window, newel   the archive's warm lights: a fireplace and a lit lancet against a wall cell, a stair post with a candle
"""
import math
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from raven_islet_props import OUT, ROOT, Piece, export, srgb

LIME = [srgb(0xb9ab92), srgb(0xa99b84), srgb(0xc4b79e), srgb(0x9a8e7a), srgb(0xb0a48e)]
SOIL, CLAY, BED = srgb(0x4a3a2a), srgb(0x6a5440), [srgb(0x7a7468), srgb(0x6a655b), srgb(0x857d6e)]
OAK, OAK2, IRON, BRASS = srgb(0xc0a88a), srgb(0x9a8266), srgb(0x3a3a3e), srgb(0xa8843c)
SACK, SACK2, ROPE, LEATHER = srgb(0x8c7a58), srgb(0x75654a), srgb(0xa8936a), srgb(0x5e3c26)
BOOKS = [srgb(0x5c2a24), srgb(0x2f4038), srgb(0x3a3450), srgb(0x6e5530), srgb(0x44301f), srgb(0x28384a)]
PAGE, MOSS, ROOT_C, MUD = srgb(0xd8caa6), srgb(0x55663a), srgb(0x4c3a28), srgb(0x3b2e22)
SLOTS = {'ashlar': 0.92, 'oak': 0.78, 'plain': 0.86, 'glow': 0.6, 'rune': 0.5}  # a roughness each, or the optimizer merges them into one


class Kit(Piece):
    """A Piece whose faces go to the slot current when they are made."""

    def __init__(self, name, seed):
        super().__init__(f'rellegar_{name}', seed)
        self.slot = 'plain'

    def _finish(self, verts, color, **kw):
        verts = super()._finish(verts, color, **kw)
        for f in {f for v in verts for f in v.link_faces}:
            f.material_index = list(SLOTS).index('glow' if kw.get('glow') else self.slot)
        return verts

    def build(self):
        me = bpy.data.meshes.new(self.name)
        self.bm.normal_update()
        self.bm.to_mesh(me)
        self.bm.free()
        ob = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(ob)
        for name, rough in SLOTS.items():
            mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
            mat.use_nodes = True
            nodes = mat.node_tree.nodes
            if not nodes.get('Col'):
                attr = nodes.new('ShaderNodeVertexColor')
                attr.name, attr.layer_name = 'Col', 'Col'
                b = nodes['Principled BSDF']
                mat.node_tree.links.new(attr.outputs['Color'], b.inputs['Base Color'])
                b.inputs['Roughness'].default_value = rough
                if name == 'glow':
                    b.inputs['Emission Color'].default_value = (1.0, 0.62, 0.25, 1)
                    b.inputs['Emission Strength'].default_value = 2.0
            me.materials.append(mat)
        occlude(ob)
        me.color_attributes.active_color = me.color_attributes['Col']
        me.color_attributes.render_color_index = me.color_attributes.find('Col')
        return ob


def occlude(ob):
    """Bakes ambient occlusion per corner and multiplies it into the tint."""
    me = ob.data
    ao = me.color_attributes.new('AO', 'BYTE_COLOR', 'CORNER')
    me.color_attributes.active_color = ao
    for o in bpy.context.scene.objects:
        o.select_set(o == ob)
        o.hide_render = o != ob
    bpy.context.view_layer.objects.active = ob
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 24
    sc.world = sc.world or bpy.data.worlds.new('w')
    sc.world.light_settings.distance = 0.6
    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
    col = me.color_attributes['Col']
    for c, a in zip(col.data, me.color_attributes['AO'].data):
        k = 0.35 + 0.65 * min(1.0, a.color[0] * 1.15)
        c.color = (c.color[0] * k, c.color[1] * k, c.color[2] * k, 1.0)
    me.color_attributes.remove(me.color_attributes['AO'])


def courses(p, x0, x1, y0, y1, z, depth, course=0.25, tint=1.0):
    """Coursed ashlar between two heights, its face near z, staggered joints and worn arrises."""
    r, n = p.rnd, max(1, round((y1 - y0) / course))
    h = (y1 - y0) / n
    for k in range(n):
        x = x0 - (0 if k % 2 else 0.21)
        while x < x1 - 0.01:
            w = r.uniform(0.36, 0.52)
            a, b = max(x, x0), min(x + w, x1)
            if x1 - b < 0.1:
                b = x1
            if b - a > 0.02:
                out = r.uniform(-0.018, 0.018)
                c = [ch * tint * r.uniform(0.92, 1.06) for ch in r.choice(LIME)]
                p.block(((a + b) / 2, y0 + (k + 0.5) * h, z - depth / 2 + out), (b - a - 0.008, h - 0.008, depth), c, bevel=0.014, shade=0.03)
            x = b if b == x1 else x + w


def wall():
    p = Kit('wall', 11)
    p.slot = 'ashlar'
    p.block((0.5, 0.875, 0.01), (1.0, 1.75, 0.04), LIME[3], bevel=0, shade=0.02)  # no light between the stones
    courses(p, 0, 1, 0.22, 1.42, 0.09, 0.08)
    p.block((0.5, 0.11, 0.075), (1.0, 0.22, 0.15), LIME[1], bevel=0.03, shade=0.03)
    p.block((0.5, 1.475, 0.075), (1.0, 0.09, 0.15), LIME[2], bevel=0.02, shade=0.03)
    p.block((0.5, 1.66, 0.06), (1.0, 0.18, 0.12), LIME[0], bevel=0.02, shade=0.03)
    for x in (0.25, 0.75):
        p.block((x, 1.575, 0.12), (0.1, 0.12, 0.12), LIME[1], bevel=0.02)
    p.slot = 'plain'
    if True:  # damp in the lowest joints
        for i in range(3):
            x = 0.15 + i * 0.33 + p.rnd.uniform(-0.05, 0.05)
            p.block((x, 0.235, 0.12), (0.12 + p.rnd.uniform(0, 0.1), 0.02, 0.05), MOSS, bevel=0, shade=0.2)
    return p.build()


def buttress():
    p = Kit('buttress', 12)
    p.slot = 'ashlar'
    p.block((0, 0.14, 0.14), (0.4, 0.28, 0.3), LIME[1], bevel=0.03)
    for k in range(5):
        y = 0.28 + k * 0.21
        p.block((0, y + 0.105, 0.11), (0.28 - (k % 2) * 0.02, 0.202, 0.22), LIME[k % 5], bevel=0.02, shade=0.04)
    p.block((0, 1.38, 0.13), (0.38, 0.1, 0.28), LIME[2], bevel=0.025)
    for i in range(3):  # the rib springs toward the room and is cut with the roof
        a = i * 0.24
        p.block((0, 1.47 + 0.13 * i - 0.015 * i * i, 0.17 + 0.09 * i), (0.17, 0.17, 0.19), LIME[(i + 2) % 5], rot=(a, 0, 0), bevel=0.02)
    return p.build()


def doorway():
    p = Kit('doorway', 13)
    p.slot = 'ashlar'
    for sx in (-1, 1):
        for k in range(5):
            p.block((sx * (0.47 + (k % 2) * 0.02), 0.13 + k * 0.25, 0), (0.17 + (k % 2) * 0.05, 0.24, 0.36), LIME[k % 5], bevel=0.02)
        p.block((sx * 0.46, 1.29, 0), (0.26, 0.07, 0.4), LIME[2], bevel=0.02)
    n = 7
    for i in range(n):
        a = math.pi * (i + 0.5) / n
        p.block((math.cos(a) * 0.45, 1.3 + math.sin(a) * 0.36, 0), (0.16, 0.21, 0.36), LIME[i % 5], rot=(0, 0, a), bevel=0.02)
    return p.build()


def crust():
    p = Kit('crust', 14)
    r = p.rnd
    p.block((0.5, 0.5, 0.01), (1.0, 1.0, 0.04), SOIL, bevel=0, shade=0.03)
    for k, (y, h) in enumerate(((0.1, 0.2), (0.3, 0.18), (0.48, 0.16))):  # bedded rock, tilted a hair
        x = 0.0
        while x < 1:
            w = min(r.uniform(0.3, 0.55), 1 - x)
            if 1 - x - w < 0.12:
                w = 1 - x
            p.block((x + w / 2, y, 0.05 + r.uniform(-0.01, 0.03)), (w - 0.01, h - 0.012, 0.09), r.choice(BED), bevel=0.02, jitter=0.012, shade=0.07)
            x += w
    p.block((0.5, 0.66, 0.045), (1.0, 0.2, 0.07), CLAY, bevel=0, jitter=0.02, shade=0.08)
    for _ in range(4):
        p.rock((r.uniform(0.1, 0.9), r.uniform(0.6, 0.85), 0.09), r.uniform(0.03, 0.06), r.choice(BED))
    for _ in range(4):  # roots hanging out of the cut
        x, y = r.uniform(0.08, 0.92), 0.92
        for _ in range(3):
            nx, ny = x + r.uniform(-0.09, 0.09), y - r.uniform(0.1, 0.2)
            p.log((x, y, 0.1), (nx, ny, 0.1), 0.013, ROOT_C, ROOT_C, segments=5)
            x, y = nx, ny
    return p.build()


def drum(p, y, h, rad, c, dx=0.0, dz=0.0, rot=(0, 0, 0)):
    p.cylinder((dx, y + h / 2, dz), rad, h - 0.012, c, segments=12, rot=rot, shade=0.04)


def pillar(state):
    p = Kit(f'pillar_{state}', 21)
    r = p.rnd
    p.slot = 'ashlar'
    p.block((0, 0.07, 0), (0.8, 0.14, 0.8), LIME[1], bevel=0.03)
    p.block((0, 0.19, 0), (0.66, 0.1, 0.66), LIME[0], bevel=0.03)
    if state == 'fallen':
        drum(p, 0.24, 0.3, 0.27, LIME[2])
        p.cylinder((0.22, 0.24, 0.18), 0.26, 0.42, LIME[3], rot=(1.45, 0.5, 0.1), segments=12)
        p.cylinder((-0.26, 0.22, -0.12), 0.25, 0.34, LIME[0], rot=(1.3, -0.9, 0.3), segments=12)
        for _ in range(16):
            a, d = r.uniform(0, math.tau), r.uniform(0.15, 0.55)
            s = r.uniform(0.07, 0.2)
            p.block((math.cos(a) * d, s * 0.4, math.sin(a) * d), (s, s * 0.8, s * r.uniform(0.7, 1.4)), r.choice(LIME), rot=(r.uniform(-0.6, 0.6), a, r.uniform(-0.6, 0.6)), bevel=0.02)
        return p.build()
    hurt = state == 'cracked'
    for k in range(5):
        off = (0.035 * (-1) ** k, 0.025 * (k % 3 - 1)) if hurt and k > 0 else (0, 0)
        drum(p, 0.24 + k * 0.23, 0.23, 0.27 - k * 0.006, [c * (0.86 if hurt and k in (1, 2) else 1) for c in LIME[k % 5]], *off, rot=(0.02 * (k % 2) if hurt else 0, k * 0.4, 0))
    p.block((0, 1.44, 0), (0.62, 0.1, 0.62), LIME[2], bevel=0.03)
    p.block((0, 1.56, 0), (0.78, 0.14, 0.78), LIME[0], bevel=0.035)
    for sx, sz in ((1, 0), (-1, 0), (0, 1), (0, -1)):  # the four ribs leaving the capital
        p.block((sx * 0.4, 1.68, sz * 0.4), (0.3 if sx else 0.18, 0.15, 0.3 if sz else 0.18), LIME[3], rot=(-0.4 * sz, 0, 0.4 * sx), bevel=0.02)
    if hurt:
        p.slot = 'plain'
        dark = srgb(0x17120e)
        for a0 in (0.4, 2.3, 4.4):  # open cracks climbing the shaft
            a, y = a0, 0.3
            for _ in range(6):
                na, ny = a + r.uniform(-0.28, 0.28), y + r.uniform(0.1, 0.17)
                q = lambda a, y: (math.cos(a) * 0.275, y, math.sin(a) * 0.275)
                p.log(q(a, y), q(na, ny), 0.014, dark, dark, segments=5)
                a, y = na, ny
        p.slot = 'ashlar'
        for _ in range(7):
            a, d, s = r.uniform(0, math.tau), r.uniform(0.38, 0.5), r.uniform(0.05, 0.12)
            p.block((math.cos(a) * d, s * 0.4, math.sin(a) * d), (s, s * 0.8, s), r.choice(LIME), rot=(0.2, a, 0.3), bevel=0.012)
    return p.build()


def debris():
    p = Kit('debris', 31)
    r = p.rnd
    p.slot = 'ashlar'
    for i in range(20):
        ring = i / 20
        a, d = i * 2.4, 0.08 + ring * 0.36
        s = r.uniform(0.16, 0.32) * (1.15 - ring * 0.5)
        p.block((math.cos(a) * d, (1 - ring) * 0.62 + s * 0.3, math.sin(a) * d), (s, s * 0.75, s * r.uniform(0.8, 1.5)), r.choice(LIME), rot=(r.uniform(-0.8, 0.8), a, r.uniform(-0.8, 0.8)), bevel=0.02)
    p.block((0.05, 0.55, 0.1), (0.2, 0.7, 0.18), LIME[3], rot=(0.5, 0.4, 0.7), bevel=0.02)
    p.slot = 'plain'
    for _ in range(8):
        a, d = r.uniform(0, math.tau), r.uniform(0.3, 0.48)
        p.rock((math.cos(a) * d, 0.03, math.sin(a) * d), r.uniform(0.03, 0.07), r.choice(BED))
    return p.build()


def coffer(opened):
    p = Kit('coffer_open' if opened else 'coffer_closed', 41)
    p.slot = 'oak'
    for k in range(3):
        p.block((0, 0.12 + k * 0.12, 0), (0.7, 0.114, 0.44), OAK if k % 2 else OAK2, bevel=0.012)
    lid = (0.5, -0.33) if opened else (0.44, 0.0)
    rx = -1.25 if opened else 0
    for i in range(5):  # a round lid of staves
        a = math.pi * (i + 0.5) / 5
        y, z = math.sin(a) * 0.17, math.cos(a) * 0.2
        cy, cz = y * math.cos(rx) - z * math.sin(rx), y * math.sin(rx) + z * math.cos(rx)
        p.block((0, lid[0] + cy, lid[1] + cz), (0.7, 0.05, 0.15), OAK2 if i % 2 else OAK, rot=(rx + math.pi / 2 - a, 0, 0), bevel=0.01)
    p.slot = 'plain'
    for x in (-0.27, 0, 0.27):
        p.block((x, 0.24, 0.225), (0.06, 0.4, 0.02), IRON, bevel=0.005)
        p.block((x, 0.24, -0.225), (0.06, 0.4, 0.02), IRON, bevel=0.005)
        if not opened:
            for i in range(5):
                a = math.pi * (i + 0.5) / 5
                p.block((x, 0.445 + math.sin(a) * 0.195, math.cos(a) * 0.225), (0.06, 0.02, 0.15), IRON, rot=(math.pi / 2 - a, 0, 0), bevel=0.004)
    if opened:
        p.block((0, 0.425, 0), (0.6, 0.02, 0.34), srgb(0x120d09), bevel=0)
        for i in range(4):
            p.block((-0.2 + i * 0.13, 0.44, 0.02), (0.1, 0.05, 0.22), PAGE if i % 2 else BOOKS[i], rot=(0, 0.2 * (i - 1), 0.05), bevel=0.008)
    else:
        p.block((0, 0.4, 0.245), (0.13, 0.15, 0.03), BRASS, bevel=0.01)
        p.block((0, 0.385, 0.262), (0.02, 0.05, 0.01), srgb(0x120d09), bevel=0)
    return p.build()


def bundle(opened):
    p = Kit('bundle_open' if opened else 'bundle_closed', 51)
    r = p.rnd
    if opened:
        p.rock((0, 0.05, 0), 0.34, SACK, squash=(1.2, 0.22, 1), subdiv=2)
        p.rock((-0.12, 0.12, 0.05), 0.16, SACK2, squash=(1, 0.5, 1), subdiv=2)
        for i in range(5):
            p.block((-0.2 + i * 0.1, 0.13, 0.12 * (-1) ** i), (0.12, 0.05, 0.16), [SACK2, LEATHER, PAGE][i % 3], rot=(0.1, i, 0.2), bevel=0.012)
        return p.build()
    p.rock((0, 0.2, 0), 0.3, SACK, squash=(1.15, 0.72, 0.85), subdiv=2)
    p.rock((0.16, 0.36, -0.03), 0.17, SACK2, squash=(1, 0.75, 0.9), subdiv=2)
    p.rock((-0.18, 0.33, 0.04), 0.13, LEATHER, squash=(1.3, 0.7, 0.8), subdiv=2)
    for x, tilt in ((-0.1, 0.1), (0.12, -0.12)):  # two turns of rope round it
        for i in range(12):
            a0, a1 = i / 12 * math.tau, (i + 1) / 12 * math.tau
            q = lambda a: (x + tilt * math.sin(a), 0.21 + math.cos(a) * 0.235, math.sin(a) * 0.275)
            p.log(q(a0), q(a1), 0.018, ROPE, ROPE, segments=5)
    p.log((0.3, 0.05, 0.2), (0.45, 0.02, 0.28), 0.016, ROPE, ROPE, segments=5)
    del r
    return p.build()


def satchel():
    p = Kit('satchel', 52)
    p.block((0, 0.13, 0), (0.36, 0.24, 0.16), LEATHER, bevel=0.03, jitter=0.01)
    p.block((0, 0.2, 0.085), (0.34, 0.14, 0.025), srgb(0x74502f), bevel=0.01, rot=(0.12, 0, 0))
    p.block((0, 0.14, 0.105), (0.05, 0.06, 0.02), BRASS, bevel=0.005)
    p.block((0.08, 0.27, 0), (0.2, 0.05, 0.12), PAGE, rot=(0, 0.2, 0.1), bevel=0.006)
    for s in (-1, 1):
        p.log((s * 0.17, 0.2, 0), (s * 0.1, 0.36, -0.03), 0.014, LEATHER, LEATHER, segments=5)
    p.log((-0.1, 0.36, -0.03), (0.1, 0.36, -0.03), 0.014, LEATHER, LEATHER, segments=5)
    return p.build()


def tracks():
    p = Kit('tracks', 53)
    r = p.rnd
    for i in range(6):  # bare three-toed feet and the heavier boots over them
        z, s = 0.42 - i * 0.16, 1 if i % 2 else -1
        x = s * 0.12 + r.uniform(-0.03, 0.03)
        p.cylinder((x, 0.012, z), 0.055, 0.016, MUD, segments=9)
        for t in (-1, 0, 1):
            p.rock((x + t * 0.034, 0.014, z - 0.075), 0.02, MUD, squash=(0.8, 0.5, 1.3))
    for x in (-0.3, 0.3):
        p.block((x, 0.008, 0), (0.05, 0.012, 0.9), srgb(0x453627), bevel=0.004, jitter=0.012)
    return p.build()


def boat():
    """Two cells long, along x, half under water: sunk by the stern."""
    p = Kit('boat', 54)
    p.slot = 'oak'
    n = 10
    for side in (-1, 1):
        for k in range(3):
            for i in range(n):
                t0, t1 = i / n, (i + 1) / n
                q = lambda t: (-0.95 + 1.9 * t, 0.02 + k * 0.13 + 0.16 * abs(2 * t - 1) ** 2, side * (0.2 + k * 0.07) * (1 - abs(2 * t - 1) ** 2.4))
                a, b = q(t0), q(t1)
                if side == 1 and k == 2 and i in (4, 5, 6):
                    continue  # stove in
                mid = [(u + v) / 2 for u, v in zip(a, b)]
                p.block(mid, (math.dist(a, b) + 0.01, 0.13, 0.03), OAK2 if (i + k) % 3 else OAK, rot=(side * 0.35, -math.atan2(b[2] - a[2], b[0] - a[0]), math.atan2(b[1] - a[1], b[0] - a[0])), bevel=0.006)
    p.block((0, 0.03, 0), (1.5, 0.04, 0.3), OAK2, bevel=0.01)
    for x in (-0.45, 0.35):
        p.block((x, 0.26, 0), (0.12, 0.03, 0.56), OAK, bevel=0.008)
    p.slot = 'plain'
    p.log((-0.2, 0.3, 0.3), (0.75, 0.12, 0.62), 0.022, srgb(0x6b4c33))
    p.block((0.86, 0.08, 0.66), (0.22, 0.02, 0.1), srgb(0x6b4c33), rot=(0, -0.3, 0), bevel=0.006)
    return p.build()


def winch():
    p = Kit('winch', 55)
    p.slot = 'oak'
    for x in (-0.3, 0.3):
        p.block((x, 0.32, 0), (0.09, 0.64, 0.12), OAK, bevel=0.012)
        p.block((x, 0.05, 0), (0.12, 0.09, 0.5), OAK2, bevel=0.012)
        for s in (-1, 1):
            p.log((x, 0.42, 0), (x, 0.08, s * 0.2), 0.03, OAK2, OAK)
    p.log((-0.36, 0.5, 0), (0.42, 0.5, 0), 0.075, OAK2, OAK, segments=10)
    p.slot = 'plain'
    for i in range(7):  # the chain wound on the drum
        p.cylinder((-0.18 + i * 0.055, 0.5, 0), 0.098, 0.03, IRON, rot=(0, 0, math.pi / 2), segments=10)
    p.block((0.43, 0.5, 0), (0.03, 0.5, 0.05), IRON, rot=(0.6, 0, 0), bevel=0.006)
    for s in (-1, 1):
        p.log((0.42, 0.5 + s * 0.2, s * 0.14), (0.56, 0.5 + s * 0.2, s * 0.14), 0.02, OAK, OAK, segments=6)
    for i in range(6):
        p.block((0, 0.42 - i * 0.07, 0.1), (0.03 if i % 2 else 0.05, 0.07, 0.05 if i % 2 else 0.03), IRON, bevel=0.006)
    return p.build()


def lectern():
    p = Kit('lectern', 56)
    p.slot = 'ashlar'
    p.block((0, 0.05, 0), (0.46, 0.1, 0.4), LIME[1], bevel=0.02)
    p.block((0, 0.38, 0), (0.16, 0.6, 0.16), LIME[0], bevel=0.025)
    p.block((0, 0.7, 0), (0.26, 0.07, 0.22), LIME[2], bevel=0.015)
    p.slot = 'oak'
    p.block((0, 0.79, 0.02), (0.54, 0.04, 0.42), OAK, rot=(0.42, 0, 0), bevel=0.01)
    p.slot = 'plain'
    for s in (-1, 1):
        p.block((s * 0.115, 0.83, 0.02), (0.22, 0.035, 0.31), PAGE, rot=(0.42, 0, s * 0.1), bevel=0.008)
        for k in range(5):
            p.block((s * 0.115, 0.89 - k * 0.022, -0.07 + k * 0.045), (0.15, 0.004, 0.012), srgb(0x3a2a1c), rot=(0.42, 0, s * 0.1), bevel=0)
    p.block((0, 0.815, 0.02), (0.5, 0.02, 0.34), BOOKS[0], rot=(0.42, 0, 0), bevel=0.006)
    p.cylinder((0.3, 0.86, -0.13), 0.025, 0.12, srgb(0xe6d8b0), segments=7)
    p.rock((0.3, 0.945, -0.13), 0.02, srgb(0xffb45a), squash=(0.7, 1.6, 0.7), glow=True)
    return p.build()


def shelf():
    """Against the wall behind it (-z), 1.62 tall: five boards of books, scrolls and gaps."""
    p = Kit('shelf', 57)
    r = p.rnd
    p.slot = 'oak'
    p.block((0, 0.81, -0.42), (0.94, 1.62, 0.03), OAK2, bevel=0.006)
    for x in (-0.46, 0.46):
        p.block((x, 0.81, -0.28), (0.055, 1.62, 0.3), OAK, bevel=0.012)
    for k in range(6):
        p.block((0, 0.06 + k * 0.305, -0.28), (0.9, 0.035, 0.29), OAK, bevel=0.006)
    p.block((0, 1.65, -0.27), (1.02, 0.07, 0.35), OAK2, bevel=0.015)
    p.slot = 'plain'
    for k in range(5):
        x, y = -0.42, 0.08 + k * 0.305
        while x < 0.4:
            if r.random() < 0.14:
                x += r.uniform(0.05, 0.14)
                continue
            if r.random() < 0.12:
                p.log((x + 0.05, y + 0.035, -0.4), (x + 0.05, y + 0.035, -0.18), 0.032, PAGE, srgb(0xb8a67c), segments=7)
                p.log((x + 0.05, y + 0.095, -0.4), (x + 0.05, y + 0.095, -0.19), 0.03, PAGE, srgb(0xb8a67c), segments=7)
                x += 0.1
                continue
            w, h = r.uniform(0.032, 0.07), r.uniform(0.16, 0.245)
            p.block((x + w / 2, y + h / 2, -0.27 + r.uniform(-0.02, 0.02)), (w - 0.004, h, 0.2), r.choice(BOOKS), rot=(0, 0, r.choice((0, 0, 0, 0.12))), bevel=0.006, shade=0.18)
            x += w
    return p.build()


def table():
    p = Kit('table', 58)
    r = p.rnd
    p.slot = 'oak'
    for i in range(3):
        p.block((0, 0.5, -0.2 + i * 0.2), (0.92, 0.05, 0.19), OAK if i % 2 else OAK2, bevel=0.01)
    for x in (-0.36, 0.36):
        p.block((x, 0.24, 0), (0.08, 0.48, 0.44), OAK2, bevel=0.015)
    p.block((0, 0.16, 0), (0.7, 0.05, 0.06), OAK, bevel=0.01)
    p.slot = 'plain'
    for i in range(4):
        p.block((-0.28 + r.uniform(-0.02, 0.02), 0.55 + i * 0.045, -0.08), (0.2, 0.042, 0.26), BOOKS[i], rot=(0, r.uniform(-0.3, 0.3), 0), bevel=0.008)
    for i in range(3):
        p.block((0.08 + i * 0.08, 0.53 + i * 0.004, 0.06 - i * 0.05), (0.2, 0.004, 0.26), PAGE, rot=(0, 0.3 * i - 0.2, 0), bevel=0)
    p.cylinder((0.34, 0.58, -0.16), 0.028, 0.1, srgb(0xe6d8b0), segments=7)
    p.rock((0.34, 0.655, -0.16), 0.02, srgb(0xffb45a), squash=(0.7, 1.6, 0.7), glow=True)
    p.cylinder((0.02, 0.56, -0.18), 0.035, 0.06, srgb(0x14181c), segments=8)
    return p.build()


def portico():
    """Over the two-cell stair: piers at x -1.25 and 1.25, arch 2 cells wide, gable, a closed eye on the keystone."""
    p = Kit('portico', 61)
    r = p.rnd
    p.slot = 'ashlar'
    for sx in (-1, 1):
        p.block((sx * 1.28, 0.12, 0), (0.62, 0.24, 0.72), LIME[1], bevel=0.04, moss=0.3)
        for k in range(8):
            p.block((sx * 1.27, 0.36 + k * 0.25, 0), (0.5 - 0.03 * (k % 2), 0.24, 0.56 - 0.03 * (k % 2)), r.choice(LIME), bevel=0.025, jitter=0.006, moss=0.08)
        p.block((sx * 1.25, 2.3, 0), (0.66, 0.12, 0.68), LIME[2], bevel=0.03, moss=0.4)
    n = 11
    for i in range(n):
        a = math.pi * (i + 0.5) / n
        key = i == n // 2
        p.block((math.cos(a) * 1.13, 2.32 + math.sin(a) * 1.05, 0), (0.34 if not key else 0.46, 0.33, 0.52 if not key else 0.62), LIME[i % 5], rot=(0, 0, a), bevel=0.03, jitter=0.006, moss=0.15)
    for i, (x, y) in enumerate(((-1.42, 2.62), (-1.36, 2.95), (1.42, 2.62), (-1.05, 3.3), (1.4, 2.95))):  # what is left of the gable
        p.block((x, y, 0), (0.42, 0.3, 0.42), r.choice(LIME), rot=(0, r.uniform(-0.08, 0.08), r.uniform(-0.05, 0.05)), bevel=0.03, moss=0.6)
    p.slot = 'plain'
    dark = srgb(0x2a2018)
    for i in range(8):  # the closed eye
        t0, t1 = i / 8, (i + 1) / 8
        q = lambda t: (-0.17 + 0.34 * t, 3.38 - math.sin(math.pi * t) * 0.09, 0.325)
        p.log(q(t0), q(t1), 0.016, dark, dark, segments=5)
        if i % 2:
            x, y, z = q(t0)
            p.log((x, y, z), (x * 1.2, y - 0.07, z), 0.01, dark, dark, segments=4)
    leaf = [srgb(0x4a6a32), srgb(0x3c5a2c), srgb(0x5f7a3a)]
    for sx, h in ((-1, 2.6), (1, 1.5)):  # ivy up both piers and hanging from the arch
        x, y, z = sx * 1.4, 0.1, 0.3
        while y < h:
            nx, ny = x + r.uniform(-0.1, 0.1), y + 0.17
            p.log((x, y, z), (nx, ny, z), 0.016, ROOT_C, ROOT_C, segments=5)
            for _ in range(5):
                p.block((nx + r.uniform(-0.16, 0.16), ny + r.uniform(-0.1, 0.1), z + r.uniform(0, 0.06)), (0.09, 0.09, 0.012), r.choice(leaf), rot=(r.uniform(-0.6, 0.6), r.uniform(-0.6, 0.6), r.uniform(0, 3)), bevel=0)
            x, y = nx, ny
    for i in range(6):
        a = 0.5 + i * 0.4
        x, y = math.cos(a) * 1.0, 2.3 + math.sin(a) * 0.95
        for k in range(r.randint(2, 5)):
            p.block((x + r.uniform(-0.03, 0.03), y - k * 0.1, 0.28), (0.08, 0.1, 0.012), r.choice(leaf), rot=(0.2, r.uniform(-0.5, 0.5), r.uniform(-0.4, 0.4)), bevel=0)
    return p.build()


STONE = [srgb(0x9aa39c), srgb(0x8a958f), srgb(0xa9b0a4), srgb(0x7d8884), srgb(0x949c90)]
RUNE = (0.75, 1.0, 1.0)


def glyph(p, at, right, up, size):
    """A carved sign: a stem and two or three strokes off it, in the light of the slot `rune`."""
    r = p.rnd
    P = lambda u, v: tuple(a + b * u * size + c * v * size for a, b, c in zip(at, right, up))
    p.slot = 'rune'
    p.log(P(0, -.5), P(0, .5), size * .055, RUNE, RUNE, segments=4)
    for v in r.sample([-.35, -.1, .15, .4], r.randint(2, 3)):
        s = r.choice((-1, 1))
        p.log(P(0, v), P(s * .34, v + r.choice((-.2, .2))), size * .05, RUNE, RUNE, segments=4)
    p.slot = 'ashlar'


def rune_circle():
    p = Kit('rune_circle', 71)
    r = p.rnd
    p.slot = 'ashlar'
    p.cylinder((0, 0.01, 0), 0.42, 0.07, STONE[2], segments=14)
    for ring, (r0, r1, n) in enumerate(((0.45, 0.82, 9), (0.98, 1.4, 16))):
        for i in range(n):
            if ring and r.random() < 0.12:
                continue  # stones the grass has taken back
            a = 2 * math.pi * i / n
            m, w = (r0 + r1) / 2, 2 * math.pi * (r0 + r1) / 2 / n - 0.03
            p.block((math.cos(a) * m, 0.012 + r.uniform(-0.012, 0.012), math.sin(a) * m), (w, 0.08, r1 - r0), r.choice(STONE), rot=(0, math.pi / 2 - a, 0), bevel=0.022, moss=0.25)
    p.slot = 'rune'
    for i in range(40):  # the ring of light between the two courses
        a0, a1 = 2 * math.pi * i / 40, 2 * math.pi * (i + 0.86) / 40
        p.log((math.cos(a0) * 0.9, 0.045, math.sin(a0) * 0.9), (math.cos(a1) * 0.9, 0.045, math.sin(a1) * 0.9), 0.016, RUNE, RUNE, segments=4)
    for i in range(8):
        a = 2 * math.pi * (i + 0.5) / 8
        c, s = math.cos(a), math.sin(a)
        glyph(p, (c * 1.2, 0.062, s * 1.2), (-s, 0, c), (c, 0, s), 0.24)
    glyph(p, (0, 0.05, 0), (1, 0, 0), (0, 0, -1), 0.42)
    return p.build()


def standing_stone():
    p = Kit('standing_stone', 72)
    p.slot = 'ashlar'
    for k, (y, w, d, c) in enumerate(((0.3, 0.52, 0.34, 1), (0.88, 0.47, 0.31, 0), (1.42, 0.4, 0.28, 2), (1.84, 0.27, 0.22, 4))):
        p.block((0.02 * (k % 2), y, 0), (w, 0.6 if k < 3 else 0.36, d), STONE[c], rot=(0.02 * k, 0.05 * (-1) ** k, 0.03 * k), bevel=0.07, jitter=0.02, moss=0.5)
    for i in range(5):
        a = i * 1.3
        p.rock((math.cos(a) * 0.34, 0.03, math.sin(a) * 0.28), 0.12, STONE[i % 5], moss=0.6)
    for side in (1, -1):
        for y in (0.55, 0.92, 1.29):
            glyph(p, (0, y, side * 0.185), (side, 0, 0), (0, 1, 0), 0.25)
    return p.build()


def rib_arch():
    """Two ribs of a pointed vault over three cells, along x; one of them has lost its crown."""
    p = Kit('rib_arch', 73)
    r = p.rnd
    p.slot = 'ashlar'
    for sx, last in ((-1, 11), (1, 8)):
        p.block((sx * 1.5, 0.14, 0), (0.52, 0.28, 0.52), STONE[3], bevel=0.05, moss=0.5)
        for i in range(last):
            # a pointed arch: each side is part of a circle centred past the other foot
            a = 0.12 + i * 0.105
            x, y = -0.75 + math.cos(a) * 2.25, 0.1 + math.sin(a) * 2.55
            p.block((sx * x, y, 0), (0.3 - i * 0.008, 0.29, 0.34 - i * 0.008), r.choice(STONE), rot=(0, 0, sx * a), bevel=0.03, jitter=0.008, moss=0.35)
            if i % 3 == 1:
                p.slot = 'plain'
                for k in range(r.randint(2, 5)):
                    p.block((sx * x + r.uniform(-0.1, 0.1), y - 0.12 - k * 0.1, 0.19), (0.09, 0.11, 0.012), r.choice([srgb(0x3f7a4a), srgb(0x2f6a50), srgb(0x5b8a3f)]), rot=(0.2, r.uniform(-0.5, 0.5), r.uniform(-0.4, 0.4)), bevel=0)
                p.slot = 'ashlar'
        glyph(p, (sx * 1.5, 0.62, 0.2), (1, 0, 0), (0, 1, 0), 0.26)
    for x, z, k in ((0.5, 0.5, 0.17), (0.85, -0.45, 0.14), (0.2, -0.3, 0.1)):  # what fell from it
        p.block((x, k * 0.8, z), (k * 2, k * 1.6, k * 1.8), r.choice(STONE), rot=(r.uniform(-0.3, 0.3), r.uniform(0, 3), r.uniform(-0.3, 0.3)), bevel=0.03, moss=0.6)
    return p.build()


def lamp():
    p = Kit('lamp', 74)
    p.slot = 'ashlar'
    p.block((0, 0.06, 0), (0.36, 0.12, 0.36), STONE[3], bevel=0.03, moss=0.4)
    p.block((0, 0.42, 0), (0.17, 0.62, 0.17), STONE[0], bevel=0.03, jitter=0.006)
    p.block((0, 0.76, 0), (0.34, 0.07, 0.34), STONE[2], bevel=0.02)
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.block((sx * 0.12, 0.92, sz * 0.12), (0.05, 0.25, 0.05), STONE[1], bevel=0.01)
    p.block((0, 1.08, 0), (0.42, 0.07, 0.42), STONE[2], bevel=0.02, moss=0.6)
    p.block((0, 1.16, 0), (0.25, 0.1, 0.25), STONE[1], bevel=0.04, moss=0.6)
    p.slot = 'rune'
    p.rock((0, 0.9, 0), 0.085, RUNE, squash=(1, 1.3, 1))
    return p.build()


def arched(p, half, y0, spring, z, depth, stones=9):
    """Jambs and a pointed head round an opening of `half` width."""
    r = p.rnd
    for sx in (-1, 1):
        n = round((spring - y0) / 0.2)
        for k in range(n):
            p.block((sx * (half + 0.07), y0 + (k + 0.5) * (spring - y0) / n, z), (0.15, (spring - y0) / n - 0.01, depth), r.choice(LIME), bevel=0.018)
        for i in range(stones // 2 + 1):
            a = (i + 0.4) / (stones // 2 + 1) * 1.05
            p.block((sx * (-half * 0.95 + math.cos(a) * half * 2.05), spring + math.sin(a) * half * 2.05, z), (0.14, 0.17, depth), r.choice(LIME), rot=(0, 0, sx * a), bevel=0.018)


def window():
    """A lancet with the light of the next room behind it. Back to the wall at z -0.5."""
    p = Kit('window', 75)
    p.slot = 'ashlar'
    arched(p, 0.22, 0.55, 1.05, -0.42, 0.13)
    p.block((0, 0.5, -0.4), (0.72, 0.09, 0.2), LIME[2], bevel=0.02)
    p.slot = 'glow'
    p.block((0, 0.94, -0.475), (0.43, 0.8, 0.02), (1.0, 0.72, 0.4), bevel=0, glow=True)
    p.block((0, 1.38, -0.475), (0.24, 0.14, 0.02), (1.0, 0.72, 0.4), bevel=0, glow=True)
    p.slot = 'plain'
    for x in (-0.11, 0.0, 0.11):
        p.block((x, 0.97, -0.455), (0.016, 0.9, 0.016), IRON, bevel=0)
    for y in (0.72, 0.94, 1.16):
        p.block((0, y, -0.455), (0.44, 0.016, 0.016), IRON, bevel=0)
    return p.build()


def hearth():
    """A fireplace a cell wide, its back to the wall at z -0.5, its fire set by the game."""
    p = Kit('hearth', 76)
    r = p.rnd
    p.slot = 'ashlar'
    p.block((0, 0.05, -0.12), (1.06, 0.1, 0.76), LIME[3], bevel=0.02)
    for sx in (-1, 1):
        for k in range(5):
            p.block((sx * 0.42, 0.2 + k * 0.17, -0.24), (0.2, 0.165, 0.46 - 0.02 * (k % 2)), r.choice(LIME), bevel=0.02)
    for i in range(7):
        a = math.pi * (i + 0.5) / 7
        p.block((math.cos(a) * 0.38, 0.98 + math.sin(a) * 0.2, -0.22), (0.15, 0.16, 0.48), r.choice(LIME), rot=(0, 0, a), bevel=0.018)
    p.block((0, 1.29, -0.2), (1.16, 0.1, 0.58), LIME[2], bevel=0.025)
    p.block((0, 1.5, -0.3), (0.86, 0.34, 0.34), LIME[0], bevel=0.03)
    p.slot = 'plain'
    p.block((0, 0.55, -0.45), (0.66, 0.9, 0.04), srgb(0x1a120e), bevel=0)
    for i in range(4):
        p.log((-0.24 + 0.02 * i, 0.14 + 0.05 * (i % 2), -0.3 + 0.07 * i), (0.24 - 0.03 * i, 0.15 + 0.05 * ((i + 1) % 2), -0.22 + 0.05 * i), 0.045, srgb(0x2a1a12), srgb(0xb0501c))
    p.slot = 'glow'
    for i in range(8):
        p.rock((r.uniform(-0.24, 0.24), 0.115, r.uniform(-0.32, -0.08)), 0.04, (1.0, 0.45, 0.15), glow=True)
    return p.build()


def newel():
    p = Kit('newel', 77)
    p.slot = 'ashlar'
    p.block((0, 0.32, 0), (0.3, 0.64, 0.3), LIME[1], bevel=0.03)
    p.block((0, 0.68, 0), (0.38, 0.09, 0.38), LIME[2], bevel=0.025)
    p.block((0, 0.78, 0), (0.22, 0.12, 0.22), LIME[0], bevel=0.04)
    p.slot = 'plain'
    p.cylinder((0, 0.92, 0), 0.045, 0.17, srgb(0xe8dcc0), segments=8)
    return p.build()


PIECES = {
    'wall': wall, 'buttress': buttress, 'doorway': doorway, 'crust': crust, 'pillar_whole': lambda: pillar('whole'), 'pillar_cracked': lambda: pillar('cracked'),
    'pillar_fallen': lambda: pillar('fallen'), 'debris': debris, 'coffer_closed': lambda: coffer(False), 'coffer_open': lambda: coffer(True),
    'bundle_closed': lambda: bundle(False), 'bundle_open': lambda: bundle(True), 'satchel': satchel, 'tracks': tracks, 'boat': boat, 'winch': winch,
    'lectern': lectern, 'shelf': shelf, 'table': table, 'portico': portico,
    'rune_circle': rune_circle, 'standing_stone': standing_stone, 'rib_arch': rib_arch, 'lamp': lamp, 'hearth': hearth, 'window': window, 'newel': newel,
}
if __name__ == '__main__':
    want = [a for a in sys.argv[1:] if a in PIECES] or list(PIECES)
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    OUT.mkdir(parents=True, exist_ok=True)
    made = []
    for name in want:
        made.append(PIECES[name]())
    optimize = '--no-optimize' not in sys.argv
    sys.argv.append('--no-optimize')  # export() would compress them one by one
    for ob in made:
        export(ob)
    if optimize:  # meshopt only: the pieces carry no textures of their own
        def pack(ob):
            subprocess.run(['node', 'tools/optimize-glb.mjs', str(OUT / f'{ob.name}.glb'), '--webp'], cwd=ROOT, check=True, capture_output=True)
        with ThreadPoolExecutor(4) as pool:
            list(pool.map(pack, made))
        print('[rellegar]', sum((OUT / f'{ob.name}.glb').stat().st_size for ob in made) // 1024, 'KiB')
    if '--blend' in sys.argv:
        for i, ob in enumerate(made):
            ob.location.x = (i % 7) * 2.6
            ob.location.y = (i // 7) * 3
            ob.hide_render = False
        bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'art/blender/environment/rellegar_kit.blend'))
