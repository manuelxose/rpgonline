"""Set pieces of the islet of the old camp, under El Paso del Cuervo (packages/game-core/src/content/raven-islets.ts).

    pnpm blender art/scripts/raven_islet_props.py [ruin|camp|wreck|bridge ...] [--no-optimize]

Procedural and deterministic (random.Random per piece). Faceted, vertex-coloured, like the rest of the outdoors (crags,
trees, tents): no textures. One GLB per piece in apps/web/public/assets/models/environment/islet_<piece>.glb, placed by
render/art/islet-props.ts. Units are cells; game axes in this file are (x, up, z) and become Blender (x, -z, up).

  ruin    the half fortress closing the lair: a corner tower and two tall grey ashlar walls, broken, fallen blocks
  camp    the camp round the fire pit: stone ring, charred logs, embers, tripod and pot, log benches, crate, firewood,
          bedroll, stump and axe
  wreck   the broken caravan wagon: collapsed bed, a wheel on its axle, one flat on the ground, one leaning, planks,
          a spilled barrel and crate, the snapped shaft
  bridge  the road in: a rope bridge sagging out of the haze from a rock spire to the islet's west edge
"""
import math
import subprocess
import random
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'apps/web/public/assets/models/environment'


def srgb(h):
    return tuple(((h >> s) & 255) / 255 for s in (16, 8, 0))


GREY = [srgb(0x74787b), srgb(0x676b6f), srgb(0x7e8184), srgb(0x5d6165), srgb(0x707274)]  # cool grey: the warm sun turns it neutral
MOSS = srgb(0x5d6a3a)
WOOD, WOOD_DARK, WOOD_END = srgb(0x6b4c33), srgb(0x3f2c1e), srgb(0x9c7b55)
CHAR, ASH, IRON = srgb(0x1c1714), srgb(0x4a4643), srgb(0x2b2b2d)
ROPE, CLOTH, CLOTH2 = srgb(0x8e7a55), srgb(0x6d2f25), srgb(0x5a5a3c)
EMBER = srgb(0xff7a22)


class Piece:
    """One mesh: blocks, rocks and cylinders in game coordinates, each face coloured; material 1 glows (embers)."""

    def __init__(self, name, seed):
        self.name, self.rnd, self.bm = name, random.Random(seed), bmesh.new()
        self.col = self.bm.loops.layers.color.new('Col')

    def _finish(self, verts, color, glow=False, shade=0.08, moss=0.0, jitter=0.0):
        verts = list(set(verts))
        r = self.rnd
        for v in verts:
            if jitter:
                v.co += Vector((r.uniform(-jitter, jitter), r.uniform(-jitter, jitter), r.uniform(-jitter, jitter)))
        faces = {f for v in verts for f in v.link_faces}
        for f in faces:
            f.material_index = 1 if glow else 0
            k = 1 + r.uniform(-shade, shade)
            c = [min(1.0, ch * k) for ch in color]
            if moss and f.normal.z > 0.6 and r.random() < moss:
                c = [a * 0.4 + b * 0.6 for a, b in zip(c, MOSS)]
            for loop in f.loops:
                dark = 0.82 + 0.18 * min(1.0, max(0.0, loop.vert.co.z / 0.6))  # a little darker at the foot
                loop[self.col] = (*[ch * (1 if glow else dark) for ch in c], 1.0)
        return verts

    @staticmethod
    def _m(pos, rot=(0, 0, 0), scale=(1, 1, 1)):
        """Game position (x, up, z), rotation about game x, up, z (radians), scale along game x, up, z."""
        x, y, z = pos
        rx, ry, rz = rot
        sx, sy, sz = scale
        r = Matrix.Rotation(ry, 4, 'Z') @ Matrix.Rotation(-rz, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X')
        return Matrix.Translation((x, -z, y)) @ r @ Matrix.Diagonal((sx, sz, sy, 1))

    def block(self, pos, size, color, rot=(0, 0, 0), bevel=0.025, **kw):
        m = self._m(pos, rot, size)
        verts = bmesh.ops.create_cube(self.bm, size=1.0, matrix=m)['verts']
        if bevel:
            edges = list({e for v in verts for e in v.link_edges})
            res = bmesh.ops.bevel(self.bm, geom=verts + edges, offset=bevel, segments=1, affect='EDGES', clamp_overlap=True)
            verts = [v for v in verts if v.is_valid] + list(res['verts']) + [v for f in res['faces'] for v in f.verts]
        return self._finish(verts, color, **kw)

    def rock(self, pos, radius, color, squash=(1, 0.7, 1), subdiv=1, **kw):
        r = self.rnd
        m = self._m(pos, (r.uniform(0, 6.3), r.uniform(0, 6.3), r.uniform(0, 6.3)), [radius * s for s in squash])
        verts = bmesh.ops.create_icosphere(self.bm, subdivisions=subdiv, radius=1.0, matrix=m)['verts']
        kw.setdefault('jitter', radius * 0.18)
        return self._finish(verts, color, **kw)

    def cylinder(self, pos, radius, length, color, rot=(0, 0, 0), segments=8, radius2=None, **kw):
        """Axis along game up before rotation; centred on pos."""
        m = self._m(pos, rot)
        verts = bmesh.ops.create_cone(self.bm, cap_ends=True, segments=segments, radius1=radius,
                                      radius2=radius if radius2 is None else radius2, depth=length, matrix=m)['verts']
        return self._finish(verts, color, **kw)

    def log(self, a, b, radius, color=WOOD, ends=WOOD_END, segments=7, **kw):
        """A log from game point a to b, bark sides, pale cut ends."""
        a, b = Vector(a), Vector(b)
        d = b - a
        length = d.length
        mid = (a + b) / 2
        # game direction -> Blender direction, then rotate the cone's Blender +Z onto it
        bd = Vector((d.x, -d.z, d.y)).normalized()
        rot = Vector((0, 0, 1)).rotation_difference(bd).to_matrix().to_4x4()
        m = Matrix.Translation((mid.x, -mid.z, mid.y)) @ rot
        verts = bmesh.ops.create_cone(self.bm, cap_ends=True, segments=segments, radius1=radius, radius2=radius * 0.92,
                                      depth=length, matrix=m)['verts']
        self._finish(verts, color, **kw)
        for f in {f for v in verts for f in v.link_faces}:
            if abs(f.normal.dot(bd)) > 0.9:
                for loop in f.loops:
                    loop[self.col] = (*ends, 1.0)
        return verts

    def wheel(self, pos, rot, radius=0.34, broken=0):
        """Rim of segments, spokes and hub; `broken` rim segments and spokes missing."""
        r = self.rnd
        n, parts = 12, []
        gone = set(r.sample(range(n), broken)) if broken else set()
        for i in range(n):
            if i in gone:
                continue
            a = (i + 0.5) / n * math.tau
            seg = 2 * radius * math.sin(math.pi / n) * 1.08
            parts.append(((math.cos(a) * radius, math.sin(a) * radius, 0), (0.07, seg, 0.07), a))
        for i in range(8):
            if i in gone:
                continue
            a = i / 8 * math.tau
            parts.append(((math.cos(a) * radius / 2, math.sin(a) * radius / 2, 0), (radius, 0.035, 0.035), a))
        base = self._m(pos, rot)
        for (x, y, z), (sx, sy, sz), a in parts:
            m = base @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Diagonal((sx, sy, sz, 1))
            self._finish(bmesh.ops.create_cube(self.bm, size=1.0, matrix=m)['verts'], WOOD_DARK)
        hub = base @ Matrix.Diagonal((1, 1, 1, 1))
        self._finish(bmesh.ops.create_cone(self.bm, cap_ends=True, segments=8, radius1=0.07, radius2=0.07, depth=0.16,
                                           matrix=hub)['verts'], IRON)

    def build(self):
        me = bpy.data.meshes.new(self.name)
        self.bm.normal_update()
        self.bm.to_mesh(me)
        self.bm.free()
        ob = bpy.data.objects.new(self.name, me)
        me.color_attributes.active_color = me.color_attributes['Col']  # else the exporter adds a white COLOR_0 first
        me.color_attributes.render_color_index = 0
        bpy.context.scene.collection.objects.link(ob)
        for name, glow in (('stone', False), ('ember', True)):
            mat = bpy.data.materials.new(f'{self.name}_{name}')
            mat.use_nodes = True
            bsdf = mat.node_tree.nodes['Principled BSDF']
            attr = mat.node_tree.nodes.new('ShaderNodeVertexColor')
            attr.layer_name = 'Col'
            mat.node_tree.links.new(attr.outputs['Color'], bsdf.inputs['Base Color'])
            bsdf.inputs['Roughness'].default_value = 0.92
            if glow:
                bsdf.inputs['Emission Color'].default_value = (*EMBER, 1)
                bsdf.inputs['Emission Strength'].default_value = 2.5
            me.materials.append(mat)
        for p in me.polygons:
            p.use_smooth = False
        return ob


# ---------------------------------------------------------------------------------------------------------------- ruin
def ruin():
    """Origin: north-west corner of the wall's first cell (game 41, 37). Walls fill their cells: x 0..3 at z 0..1, and
    x 2..3 at z 0..7. Fallen blocks lie on the rubble cells west of it."""
    p = Piece('islet_ruin', 41)
    r = p.rnd
    course = 0.3

    def wall(run, fixed, along_x, length, height_at, t0=-0.03, t1=1.03):  # a little over the cell: the board's own wall box hides inside
        """Ashlar courses along one cell row/column; height_at(s) is the broken top at s along the run."""
        thick = t1 - t0
        for k in range(int(4.2 / course)):
            y0 = k * course
            s = run - (0.0 if k % 2 else r.uniform(0.15, 0.35))
            while s < run + length:
                ln = r.uniform(0.42, 0.78)
                s1 = min(s + ln, run + length)
                top = height_at((s + s1) / 2 - run) + r.uniform(-0.25, 0.1)
                if s1 > run and y0 + course <= top:
                    a = max(s, run)
                    inset = r.uniform(0, 0.035)
                    plinth = k == 0
                    th = thick + (0.06 if plinth else -2 * inset)
                    c = [ch * (0.82 if plinth else 1) for ch in r.choice(GREY)]
                    mid, ln2 = (a + s1) / 2, (s1 - a) - 0.012
                    pos = (mid, y0 + course / 2, fixed) if along_x else (fixed, y0 + course / 2, mid)
                    size = (ln2, course - 0.012, th) if along_x else (th, course - 0.012, ln2)
                    p.block(pos, size, c, bevel=0.03, moss=0.35 if y0 + 2 * course > top else 0.05, jitter=0.012)
                s = s1

    # north wall, cells x 0..2 (the tower takes the east end): a broken stub at the west, rising to the tower
    wall(-0.03, 0.5, True, 2.03, lambda s: 1.0 + s * 1.05 + (0.4 if s > 1.2 else 0))
    # east wall, cells z 1..7: tall by the tower, a breach, tall again, then stepping down to its broken south end
    def east(s):
        if s < 2.2:
            return 3.4 - s * 0.15
        if s < 3.6:
            return 1.5 + abs(s - 2.9) * 0.9
        if s < 5.0:
            return 3.0
        return 3.0 - (s - 5.0) * 1.0

    wall(1.0, 2.5, False, 6.0, east)
    # the corner tower: wider, taller, merlons on its crown, one fallen
    tx, tz, tw, th = 2.5, 0.5, 1.22, 4.9
    for k in range(int(th / course)):
        y0 = k * course
        for side in range(4):
            for j in range(3):
                ln = tw / 3
                o = -tw / 2 + ln * (j + 0.5) + (0.12 if k % 2 else 0)
                o = max(-tw / 2 + ln / 2, min(tw / 2 - ln / 2, o))
                d = tw / 2 - 0.09
                pos = [(tx + o, tz - d), (tx + d, tz + o), (tx - o, tz + d), (tx - d, tz - o)][side]
                size = (ln - 0.012, course - 0.012, 0.18) if side % 2 == 0 else (0.18, course - 0.012, ln - 0.012)
                p.block((pos[0], y0 + course / 2, pos[1]), size, r.choice(GREY), bevel=0.025, jitter=0.01, moss=0.04)
    p.block((tx, th - 0.05, tz), (tw - 0.2, 0.1, tw - 0.2), GREY[3], bevel=0.02)  # floor of the crown
    for i in range(8):
        if i == 5:
            continue
        a = i / 8 * math.tau
        p.block((tx + math.cos(a) * 0.52, th + 0.2, tz + math.sin(a) * 0.52), (0.28, 0.4, 0.28), r.choice(GREY),
                rot=(0, a, 0), bevel=0.03, moss=0.4, jitter=0.015)
    # a string course and an arrow slit on the tower's two outer faces
    for side in (0, 1):
        for y in (1.8, 3.5):
            pos = (tx, y, tz - tw / 2 - 0.02) if side == 0 else (tx + tw / 2 + 0.02, y, tz)
            size = (tw + 0.06, 0.08, 0.08) if side == 0 else (0.08, 0.08, tw + 0.06)
            p.block(pos, size, GREY[2], bevel=0.015)
        slit = (tx, 2.6, tz - tw / 2 - 0.03) if side == 0 else (tx + tw / 2 + 0.03, 2.6, tz)
        p.block(slit, (0.09, 0.55, 0.05) if side == 0 else (0.05, 0.55, 0.09), CHAR, bevel=0)
    # fallen blocks: on the rubble cells (game 39,40 40,40 38,41 39,41 38,42 37,43) and under the breach
    cells = [(-2, 3), (-1, 3), (-3, 4), (-2, 4), (-3, 5), (-4, 6), (1, 3), (1, 4)]
    for cx, cz in cells:
        n = r.randint(3, 5)
        for i in range(n):
            big = i == 0
            sx, sy, sz = (r.uniform(0.45, 0.7), 0.3, r.uniform(0.3, 0.45)) if big else (r.uniform(0.25, 0.5), 0.28, r.uniform(0.22, 0.35))
            x, z = cx + r.uniform(0.2, 0.8), cz + r.uniform(0.2, 0.8)
            tilt = (r.uniform(-0.5, 0.5), r.uniform(0, 6.3), r.uniform(-0.5, 0.5))
            p.block((x, sy / 2 - 0.02 + (0.12 if not big and r.random() < 0.4 else 0), z), (sx, sy, sz), r.choice(GREY),
                    rot=tilt, bevel=0.035, moss=0.5, jitter=0.02)
        for i in range(r.randint(3, 6)):  # chips and gravel
            p.rock((cx + r.uniform(0.05, 0.95), 0.03, cz + r.uniform(0.05, 0.95)), r.uniform(0.04, 0.09), r.choice(GREY), subdiv=1)
    return p.build()


# ---------------------------------------------------------------------------------------------------------------- camp
def camp():
    """Origin: centre of the fire pit's cell (game 41.5, 58.5). Everything within about 1.3 cells of it."""
    p = Piece('islet_camp', 58)
    r = p.rnd
    # the ring of fire stones
    n = 11
    for i in range(n):
        a = i / n * math.tau + r.uniform(-0.1, 0.1)
        p.rock((math.cos(a) * 0.4, 0.06, math.sin(a) * 0.4), r.uniform(0.1, 0.14), r.choice(GREY), squash=(1, 0.75, 0.9))
    p.cylinder((0, 0.012, 0), 0.34, 0.025, ASH, segments=12, shade=0.15)
    # charred logs burning into a teepee, glowing at the core, embers in the ash
    for i in range(5):
        a = i / 5 * math.tau + 0.3
        p.log((math.cos(a) * 0.3, 0.03, math.sin(a) * 0.3), (math.cos(a) * 0.04, 0.32, math.sin(a) * 0.04), 0.04,
              color=CHAR, ends=EMBER)
    for i in range(14):
        a, d = r.uniform(0, 6.3), r.uniform(0, 0.26)
        p.rock((math.cos(a) * d, 0.03, math.sin(a) * d), r.uniform(0.025, 0.05), EMBER, glow=True, subdiv=1)
    # the cooking tripod and its pot
    for i in range(3):
        a = i / 3 * math.tau + 0.5
        p.log((math.cos(a) * 0.55, 0.0, math.sin(a) * 0.55), (0, 1.0, 0), 0.022, color=WOOD_DARK, segments=5)
    p.cylinder((0, 0.62, 0), 0.006, 0.36, IRON, segments=4)
    p.cylinder((0, 0.38, 0), 0.13, 0.17, IRON, segments=10, radius2=0.11)
    p.cylinder((0, 0.47, 0), 0.115, 0.012, srgb(0x3a3430), segments=10)  # stew
    # log benches on two sides
    p.log((-0.95, 0.12, 0.45), (-0.75, 0.12, -0.6), 0.13)
    p.log((0.35, 0.12, 0.95), (-0.55, 0.12, 0.85), 0.12)
    # a crate, its boards and frame
    cx, cz = 0.95, 0.85
    p.block((cx, 0.21, cz), (0.42, 0.42, 0.42), WOOD, rot=(0, 0.3, 0), bevel=0.02)
    for dy in (0.04, 0.38):
        for dz in (-0.2, 0.2):
            p.block((cx, dy, cz), (0.46, 0.05, 0.05), WOOD_DARK, rot=(0, 0.3, 0), bevel=0)
    # firewood stacked between two stakes
    for row in range(3):
        for i in range(4 - row):
            x = -0.95 + (i - (3 - row) / 2) * 0.13
            p.log((x, 0.06 + row * 0.11, -0.75), (x + 0.02, 0.06 + row * 0.11, -1.2), 0.055)
    for x in (-1.22, -0.68):
        p.cylinder((x, 0.22, -0.97), 0.025, 0.45, WOOD_DARK, segments=5)
    # a bedroll and its blanket
    p.block((0.35, 0.025, -0.95), (0.42, 0.05, 0.8), CLOTH2, rot=(0, 0.2, 0), bevel=0.02, shade=0.15)
    p.log((0.25, 0.09, -1.32), (0.55, 0.09, -1.26), 0.08, color=CLOTH, ends=srgb(0x8a4a36), segments=8)
    # a stump with an axe in it
    p.cylinder((1.05, 0.13, -0.35), 0.17, 0.26, WOOD, segments=9, radius2=0.15)
    p.cylinder((1.05, 0.265, -0.35), 0.15, 0.01, WOOD_END, segments=9)
    p.block((1.05, 0.33, -0.35), (0.04, 0.2, 0.17), IRON, rot=(0, 0.6, 0.2), bevel=0.01)
    p.log((1.05, 0.33, -0.35), (1.2, 0.72, -0.5), 0.018, color=WOOD_DARK, segments=5)
    # kindling and a dropped cup
    for i in range(6):
        a = r.uniform(0, 6.3)
        x, z = -0.55 + r.uniform(-0.2, 0.2), -0.25 + r.uniform(-0.2, 0.2)
        p.log((x, 0.015, z), (x + math.cos(a) * 0.25, 0.015, z + math.sin(a) * 0.25), 0.012, color=WOOD_DARK, segments=4)
    p.cylinder((0.62, 0.035, 0.32), 0.035, 0.07, IRON, segments=8)
    return p.build()


# --------------------------------------------------------------------------------------------------------------- wreck
def wreck():
    """Origin: north-west corner of the wreck's first cell (game 33, 59). Spread over cells x 0..2, z 0..2."""
    p = Piece('islet_wreck', 59)
    r = p.rnd
    # the bed, its near side collapsed onto the ground where the wheel broke off
    bed_tilt, cx, cz, cy = 0.32, 1.2, 0.9, 0.28
    rot = (0.0, 0.25, bed_tilt)
    p.block((cx, cy, cz), (2.0, 0.07, 1.0), WOOD, rot=rot, bevel=0.015)
    for i in range(7):  # floor boards
        z = cz - 0.43 + i * 0.145
        if i == 3:
            continue  # a board stove in
        p.block((cx, cy + 0.045 - (z - cz) * math.tan(bed_tilt) * 0, z), (1.98, 0.02, 0.12), WOOD_END if i % 2 else WOOD,
                rot=rot, bevel=0.005)
    # side boards: the far one still on, the near one split, the tailboard hanging
    p.block((cx, cy + 0.28, cz - 0.5), (2.0, 0.3, 0.05), WOOD, rot=rot, bevel=0.01)
    p.block((cx - 0.45, cy + 0.05, cz + 0.62), (1.0, 0.28, 0.05), WOOD, rot=(0.25, 0.25, bed_tilt + 0.4), bevel=0.01)
    p.block((cx + 1.08, cy - 0.05, cz), (0.05, 0.32, 0.9), WOOD_DARK, rot=(0.0, 0.25, 0.9), bevel=0.01)
    for i in range(4):  # stakes of the far side
        p.block((cx - 0.9 + i * 0.6, cy + 0.3, cz - 0.52), (0.06, 0.42, 0.06), WOOD_DARK, rot=rot, bevel=0.005)
    # the far wheel still on its axle; the near one lying flat, another leaning on a rock
    p.cylinder((cx - 0.2, 0.33, cz - 0.62), 0.04, 1.4, IRON, rot=(math.pi / 2, 0.25, 0), segments=6)
    p.wheel((cx + 0.35, 0.36, cz - 0.7), (math.pi / 2, 0.25, 0), broken=0)
    p.wheel((0.45, 0.04, 1.75), (0, 0.7, 0), broken=2)
    p.wheel((2.4, 0.33, 1.55), (math.pi / 2 - 0.35, -0.9, 0), broken=1)
    p.rock((2.55, 0.08, 1.7), 0.16, GREY[1])
    # the snapped shaft, pointing out west
    p.log((0.2, 0.18, 0.55), (-0.55, 0.04, 0.25), 0.04, color=WOOD_DARK, segments=6)
    p.log((0.2, 0.18, 0.75), (-0.2, 0.08, 0.95), 0.04, color=WOOD_DARK, segments=6)
    # spilled cargo: a barrel on its side, a cracked crate, sacks, loose planks
    p.cylinder((1.75, 0.17, 1.6), 0.17, 0.42, WOOD, rot=(math.pi / 2, 1.1, 0), segments=10, radius2=0.15)
    for d in (-0.13, 0.13):
        p.cylinder((1.75 + math.sin(1.1) * d, 0.17, 1.6 + math.cos(1.1) * d), 0.178, 0.03, IRON, rot=(math.pi / 2, 1.1, 0), segments=10)
    p.block((0.55, 0.18, 0.15), (0.36, 0.36, 0.36), WOOD, rot=(0.15, 0.6, 0.1), bevel=0.02)
    for (x, z) in ((0.95, 1.35), (1.15, 1.5)):
        p.rock((x, 0.1, z), 0.14, srgb(0x8b7b5a), squash=(1.3, 0.6, 0.9), jitter=0.02)
    for i in range(6):
        x, z, a = r.uniform(0.1, 2.6), r.uniform(1.05, 1.8), r.uniform(0, 6.3)
        p.block((x, 0.02, z), (r.uniform(0.4, 0.8), 0.03, 0.11), WOOD if i % 2 else WOOD_DARK, rot=(0, a, r.uniform(-0.1, 0.1)), bevel=0.005)
    return p.build()


# -------------------------------------------------------------------------------------------------------------- bridge
def bridge():
    """Origin: the islet's west edge on the road in (game 28, 59.5); the bridge runs out along -x, sagging down and
    away to a rock spire in the haze."""
    p = Piece('islet_bridge', 28)
    r = p.rnd
    L, drop, sag, half = 11.0, 3.2, 0.9, 0.55

    def deck(t):  # t 0 at the islet, 1 at the spire
        return -drop * t - sag * math.sin(math.pi * t)

    # planks, more of them gone towards the far end
    s = 0.15
    while s < L:
        t = s / L
        if r.random() > 0.12 + 0.25 * t:
            y = deck(t)
            slope = (deck(min(1, t + 0.01)) - y) / (0.01 * L)
            p.block((-s, y, r.uniform(-0.04, 0.04)), (0.2, 0.04, 2 * half + r.uniform(-0.1, 0.1)), WOOD if r.random() < 0.6 else WOOD_DARK,
                    rot=(0, r.uniform(-0.08, 0.08), -math.atan(slope)), bevel=0.008)
        s += 0.27
    # two ropes under the planks and two hand ropes, hangers between them
    for z, lift in ((-half + 0.05, -0.03), (half - 0.05, -0.03), (-half - 0.02, 0.75), (half + 0.02, 0.75)):
        steps = 24
        for i in range(steps):
            t0, t1 = i / steps, (i + 1) / steps
            sagh = 0.12 * math.sin(math.pi * ((i + 0.5) / steps * 4 % 1)) if lift > 0 else 0
            a = (-t0 * L, deck(t0) + lift - (0.12 * math.sin(math.pi * (t0 * 4 % 1)) if lift > 0 else 0), z)
            b = (-t1 * L, deck(t1) + lift - (0.12 * math.sin(math.pi * (t1 * 4 % 1)) if lift > 0 else 0), z)
            p.log(a, b, 0.018, color=ROPE, ends=ROPE, segments=5)
    for k in range(1, 12):
        t = k / 12
        for z in (-half, half):
            p.log((-t * L, deck(t), z), (-t * L, deck(t) + 0.75 - 0.12 * math.sin(math.pi * (t * 4 % 1)), z), 0.012,
                  color=ROPE, ends=ROPE, segments=4)
    # the posts at both ends
    for x, y in ((-0.12, 0.0), (-L - 0.1, -drop)):
        for z in (-half - 0.06, half + 0.06):
            p.cylinder((x, y + 0.45, z), 0.06, 1.0, WOOD_DARK, segments=7, radius2=0.05)
            p.cylinder((x, y + 0.97, z), 0.07, 0.06, IRON, segments=7)
    # the spire the bridge hangs from: stacked crag, narrowing downwards
    sx, sy = -L - 0.6, -drop
    p.block((sx, sy - 0.15, 0), (1.7, 0.3, 1.9), GREY[3], rot=(0, 0.2, 0), bevel=0.06, jitter=0.06, moss=0.5)
    for i in range(7):
        w = 1.8 - i * 0.2
        p.rock((sx + r.uniform(-0.2, 0.2), sy - 0.5 - i * 0.75, r.uniform(-0.2, 0.2)), w * 0.62, r.choice(GREY[1:4]),
               squash=(1, 0.8, 1.1), subdiv=1, moss=0.3)
    p.rock((sx - 0.5, sy + 0.05, 0.6), 0.25, GREY[0], moss=0.6)
    return p.build()


def export(ob):
    for o in bpy.context.scene.objects:
        o.select_set(o == ob)
    bpy.context.view_layer.objects.active = ob
    path = OUT / f'{ob.name}.glb'
    bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', use_selection=True, export_yup=True, export_apply=True,
                              export_tangents=False, export_cameras=False, export_lights=False, export_vertex_color='ACTIVE')
    tris = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    if '--no-optimize' not in sys.argv:  # meshopt geometry (no textures to compress)
        subprocess.run(['node', 'tools/optimize-glb.mjs', str(path)], cwd=ROOT, check=True, capture_output=True)
    print(f'[islet] {path.name}: {tris} triangles, {path.stat().st_size / 1024:.0f} KiB')


PIECES = {'ruin': ruin, 'camp': camp, 'wreck': wreck, 'bridge': bridge}
if __name__ == '__main__':
    want = [a for a in sys.argv[1:] if a in PIECES] or list(PIECES)
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    OUT.mkdir(parents=True, exist_ok=True)
    for name in want:
        export(PIECES[name]())
