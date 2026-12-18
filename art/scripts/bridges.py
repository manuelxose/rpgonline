"""Timber trestle bridges for the outdoor maps: pieces render/art/bridges.ts lays on every run of deck one cell wide.

    pnpm blender art/scripts/bridges.py [span|trestle|newel|broken|debris ...] [--no-optimize]

Same faceted, vertex-coloured kit as raven_islet_props.py (whose Piece it reuses). One GLB per piece in
apps/web/public/assets/models/environment/bridge_<piece>.glb. Units are cells; game axes (x, up, z). Every piece runs
along game +x, spans x -0.5..0.5 and z -0.5..0.5, with the walking surface at y 0.

  span     one cell of whole bridge: six weathered planks nailed across two stringers, a floor beam, a hand rail each side
           (posts on the cell's -x edge only, so cells chain)
  trestle  the bent under a span: two splayed legs, cap, X braces and a waling, from y 0 down to y -1 (scaled to the bed)
  newel    the thick end post where a bridge lands on the bank, capped and banded
  broken   the last cell before the gap of a broken bridge, broken towards +x: snapped stringers, one hanging, planks gone
           or dangling, a rail snapped and sagging, the other's post leaning
  debris   what the river kept of the missing cells: planks and a beam stub afloat, origin at the water's surface
"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402
from raven_islet_props import IRON, OUT, Piece, export, srgb  # noqa: E402

PLANK = [srgb(0x6e5038), srgb(0x5f4430), srgb(0x77654f), srgb(0x6a5a48), srgb(0x5a3f2b)]  # brown, some silvered by weather
BEAM, POST, SPLINTER = srgb(0x4a3424), srgb(0x3f2c1e), srgb(0xa58660)
TH = 0.055  # plank thickness


def planks(p, x0=-0.5, n=6, skip=(), short=None):
    """n planks across the bridge from x0, each ~0.155 wide; `short` maps index -> (length, z offset)."""
    r, w = p.rnd, 1.0 / n
    for i in range(n):
        if i in skip:
            continue
        L, dz = (short or {}).get(i, (1.0 + r.uniform(-0.05, 0.03), r.uniform(-0.03, 0.03)))
        x = x0 + w * (i + 0.5)
        p.block((x, -TH / 2 + r.uniform(-0.006, 0.004), dz), (w - 0.014, TH, L), r.choice(PLANK),
                rot=(r.uniform(-0.03, 0.03), r.uniform(-0.04, 0.04), 0), bevel=0.01, shade=0.1)
        for z in (-0.36, 0.36):  # nail heads over the stringers
            if abs(z - dz) < L / 2 - 0.03:
                p.block((x, 0.002, z), (0.022, 0.012, 0.022), IRON, bevel=0)


def rail_posts(p, z, xs=(-0.5,)):
    for x in xs:
        p.block((x, 0.22, z), (0.085, 0.78, 0.085), POST, bevel=0.012, jitter=0.004)


def span():
    p = Piece('bridge_span', 101)
    r = p.rnd
    planks(p)
    for z in (-0.36, 0.36):
        p.block((0, -TH - 0.07, z), (1.02, 0.14, 0.12), BEAM, bevel=0.015)
    p.block((0.0, -TH - 0.19, 0), (0.12, 0.1, 1.12), BEAM, bevel=0.015)
    for z in (-0.47, 0.47):
        rail_posts(p, z)
        p.block((0, 0.6, z), (1.02, 0.07, 0.06), PLANK[1], rot=(r.uniform(-0.02, 0.02), 0, r.uniform(-0.015, 0.015)), bevel=0.012)
        p.block((0, 0.31, z), (1.0, 0.05, 0.045), PLANK[4], rot=(0, 0, r.uniform(-0.02, 0.02)), bevel=0.01)
        # a short knee brace from the post down to the stringer
        p.block((-0.42, 0.02, z * 0.94), (0.2, 0.045, 0.045), POST, rot=(0, 0, -0.75), bevel=0.008)
    return p.build()


def trestle():
    p = Piece('bridge_trestle', 102)
    for s in (-1, 1):
        top, bot = 0.36 * s, 0.46 * s
        lean = math.atan2(bot - top, 1.0)
        p.block((0, -0.5, (top + bot) / 2), (0.13, 1.02, 0.13), POST, rot=(lean * -1, 0, 0), bevel=0.015, jitter=0.003)
    p.block((0, -0.04, 0), (0.15, 0.1, 1.0), BEAM, bevel=0.015)
    for dx, a in ((-0.075, 1), (0.075, -1)):
        p.block((dx, -0.48, 0), (0.05, 0.07, 1.12), BEAM, rot=(a * 0.82, 0, 0), bevel=0.01)
    p.block((0, -0.62, 0), (0.17, 0.06, 0.98), BEAM, bevel=0.01)
    return p.build()


def newel():
    p = Piece('bridge_newel', 103)
    p.block((0, 0.2, 0), (0.17, 1.2, 0.17), POST, bevel=0.02, jitter=0.004)
    p.block((0, 0.83, 0), (0.2, 0.05, 0.2), POST, bevel=0.012)
    p.cylinder((0, 0.9, 0), 0.13, 0.12, POST, segments=4, radius2=0.01, rot=(0, math.pi / 4, 0))
    p.block((0, 0.55, 0), (0.185, 0.04, 0.185), IRON, bevel=0)
    return p.build()


def broken():
    p = Piece('bridge_broken', 104)
    r = p.rnd
    # planks: three whole, a short one, one torn loose and hanging off the edge, the last gone
    planks(p, n=6, skip=(4, 5), short={3: (0.62, -0.17)})
    p.block((0.24, -0.2, 0.2), (0.15, TH, 0.9), PLANK[2], rot=(0.15, 0.1, -1.05), bevel=0.01)
    p.block((0.36, -0.55, -0.05), (0.14, TH, 0.8), PLANK[0], rot=(-0.2, 0.3, 1.35), bevel=0.01)
    # stringers: one runs on to a splintered end, the other snapped at mid cell and hangs into the gap
    p.block((-0.1, -TH - 0.07, -0.36), (0.8, 0.14, 0.12), BEAM, bevel=0.015)
    for i in range(4):
        p.block((0.32 + r.uniform(0, 0.08), -TH - 0.07 + r.uniform(-0.04, 0.04), -0.36 + r.uniform(-0.04, 0.04)),
                (0.12 + r.uniform(0, 0.08), 0.035, 0.03), SPLINTER, rot=(0, r.uniform(-0.3, 0.3), r.uniform(-0.3, 0.3)), bevel=0)
    p.block((-0.25, -TH - 0.07, 0.36), (0.5, 0.14, 0.12), BEAM, bevel=0.015)
    p.block((0.16, -0.34, 0.37), (0.62, 0.13, 0.11), BEAM, rot=(0.05, 0, -0.62), bevel=0.015)
    for i in range(3):
        p.block((0.02 + r.uniform(-0.02, 0.03), -TH - 0.07 + r.uniform(-0.04, 0.04), 0.36 + r.uniform(-0.04, 0.04)),
                (0.1, 0.03, 0.03), SPLINTER, rot=(0, r.uniform(-0.4, 0.4), r.uniform(-0.4, 0.4)), bevel=0)
    p.block((-0.1, -TH - 0.19, 0.12), (0.12, 0.1, 0.8), BEAM, rot=(0.12, 0, 0), bevel=0.015)  # floor beam, cracked loose
    # rail on -z: the post at the cell's mid leans out, the top rail broke and sags into the gap
    rail_posts(p, -0.47)
    p.block((0.02, 0.18, -0.55), (0.085, 0.74, 0.085), POST, rot=(0.32, 0, -0.1), bevel=0.012)
    p.block((-0.22, 0.6, -0.47), (0.56, 0.07, 0.06), PLANK[1], bevel=0.012)
    p.block((0.2, 0.42, -0.53), (0.5, 0.07, 0.06), PLANK[1], rot=(0.1, 0.2, -0.75), bevel=0.012)
    p.block((-0.12, 0.31, -0.47), (0.76, 0.05, 0.045), PLANK[4], bevel=0.01)
    # rail on +z: snapped short, one length hanging from its last nail
    rail_posts(p, 0.47)
    p.block((-0.32, 0.6, 0.47), (0.36, 0.07, 0.06), PLANK[1], bevel=0.012)
    p.block((-0.12, 0.2, 0.5), (0.07, 0.8, 0.06), PLANK[1], rot=(0, 0, 0.22), bevel=0.012)
    return p.build()


def debris():
    p = Piece('bridge_debris', 105)
    r = p.rnd
    for i in range(4):
        p.block((r.uniform(-0.3, 0.3), r.uniform(-0.03, 0.01), r.uniform(-0.3, 0.3)), (0.15, TH, 0.7 + r.uniform(0, 0.3)), r.choice(PLANK),
                rot=(r.uniform(-0.12, 0.12), r.uniform(0, math.tau), r.uniform(-0.1, 0.1)), bevel=0.01)
    p.block((0.15, -0.04, -0.1), (0.7, 0.13, 0.12), BEAM, rot=(0.05, 0.9, 0.08), bevel=0.015)
    p.block((-0.2, 0.03, 0.25), (0.5, 0.06, 0.05), PLANK[4], rot=(0, -0.5, 0.06), bevel=0.01)
    return p.build()


PIECES = {'span': span, 'trestle': trestle, 'newel': newel, 'broken': broken, 'debris': debris}
if __name__ == '__main__':
    want = [a for a in sys.argv[1:] if a in PIECES] or list(PIECES)
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    OUT.mkdir(parents=True, exist_ok=True)
    for name in want:
        export(PIECES[name]())
