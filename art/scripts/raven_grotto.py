"""The cave under the crag of the islet of hanging water (packages/game-core/src/content/raven-islets.ts, MapDef.roof).

    pnpm blender art/scripts/raven_grotto.py [wall|stalagmites|arch ...] [--no-optimize]

Same faceted, vertex-coloured style and helpers as raven_islet_props.py. One GLB per piece in
apps/web/public/assets/models/environment/cave_<piece>.glb, placed by render/art/cave.ts. Units are cells; game axes
here are (x, up, z).

  wall         one cell of cave wall: three courses of damp boulders and two calcite drips, 1 wide and 1 tall (stacked up to
               the cave's ceiling in the game), standing on z 0 and bulging at most 0.22 into the cave (+z)
  stalagmites  a cluster of four stalagmites with a stub and loose rubble, within 0.32 of its origin (a cell corner)
  arch         the tunnel mouth: two mossy jambs and a cracked lintel round a one-cell opening 1.75 tall, origin at the middle
               of the opening's sill, the cave toward +z
"""
import math
import sys

import bpy

from raven_islet_props import OUT, Piece, export, srgb

DAMP = [srgb(0x4d4944), srgb(0x57524b), srgb(0x45413d), srgb(0x5e5851)]  # wet limestone in torchlight: warm, dark
STRATA = srgb(0x6e665a)
DRIP = srgb(0x8c857a)  # calcite, paler than the walls
MOSS = srgb(0x55663a)


def wall():
    p = Piece('cave_wall', 61)
    r = p.rnd
    # a back plate the boulders sit on, so no light leaks between them
    p.block((0.5, 0.5, 0.03), (1.0, 1.0, 0.06), DAMP[2], bevel=0, shade=0.04)
    # three courses of flattened boulders, smaller toward the top, staggered
    for row, (y, rad, n) in enumerate(((0.16, 0.2, 3), (0.48, 0.17, 4), (0.8, 0.14, 4))):
        off = (row % 2) * 0.5 / n
        for i in range(n):
            x = (i + 0.5) / n + off + r.uniform(-0.04, 0.04)
            if x > 1.02:
                x -= 1
            p.rock((x, y + r.uniform(-0.04, 0.04), 0.09), rad * r.uniform(0.9, 1.15), r.choice(DAMP),
                   squash=(1.25, 0.85, 0.55), subdiv=1, moss=0.15 if row == 0 else 0.0)
    # calcite drips hanging from the top course (the pieces stack, so they hang between courses too)
    for i in range(2):
        x = 0.3 + i * 0.4 + r.uniform(-0.06, 0.06)
        p.cylinder((x, 0.9, 0.16), 0.02, 0.12, DRIP, segments=5, radius2=0.004)
    return p.build()


def stalagmites():
    p = Piece('cave_stalagmites', 73)
    r = p.rnd
    for i, (x, z, h, rad) in enumerate(((0.0, 0.0, 0.68, 0.09), (0.16, 0.1, 0.42, 0.07), (-0.12, 0.14, 0.3, 0.06), (0.1, -0.15, 0.22, 0.05))):
        p.cylinder((x, h / 2, z), rad, h, DRIP if i else STRATA, segments=7, radius2=rad * 0.18, shade=0.12, jitter=0.008)
        p.rock((x, 0.02, z), rad * 1.5, r.choice(DAMP), squash=(1, 0.35, 1))  # its foot spreading on the floor
    p.cylinder((-0.2, 0.06, -0.12), 0.07, 0.12, DRIP, segments=6, radius2=0.05)  # a broken stub
    for _ in range(5):
        a, d = r.uniform(0, math.tau), r.uniform(0.15, 0.3)
        p.rock((math.cos(a) * d, 0.02, math.sin(a) * d), r.uniform(0.03, 0.06), r.choice(DAMP))
    return p.build()


def arch():
    p = Piece('cave_arch', 89)
    r = p.rnd
    h = 1.75
    for sx in (-1, 1):
        # a jamb: stacked boulders narrowing upward, its face a little proud of the crag
        for k in range(4):
            y = 0.2 + k * 0.42
            p.rock((sx * (0.47 - k * 0.02), y, -0.04 + r.uniform(-0.03, 0.03)), 0.2 - k * 0.015, r.choice(DAMP),
                   squash=(0.8, 1.1, 0.9), subdiv=1, moss=0.35)
    # the lintel: two slabs, the front one cracked and sagging a little
    p.block((-0.24, h + 0.08, -0.02), (0.58, 0.2, 0.32), DAMP[1], rot=(0, 0, 0.05), bevel=0.03, moss=0.6, jitter=0.01)
    p.block((0.27, h + 0.07, -0.02), (0.52, 0.18, 0.3), DAMP[3], rot=(0, 0, -0.07), bevel=0.03, moss=0.6, jitter=0.01)
    # moss and ferns hanging over the lip, wet from the spray
    for i in range(7):
        x = -0.45 + i * 0.15 + r.uniform(-0.03, 0.03)
        p.block((x, h - 0.04 - r.uniform(0, 0.1), -0.16), (0.06, 0.12 + r.uniform(0, 0.14), 0.02), MOSS, bevel=0, shade=0.15)
    # a step of worn stone on the sill
    p.block((0, 0.03, -0.05), (0.8, 0.06, 0.3), DAMP[0], bevel=0.02)
    return p.build()


PIECES = {'wall': wall, 'stalagmites': stalagmites, 'arch': arch}
if __name__ == '__main__':
    want = [a for a in sys.argv[1:] if a in PIECES] or list(PIECES)
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    OUT.mkdir(parents=True, exist_ok=True)
    for name in want:
        export(PIECES[name]())
