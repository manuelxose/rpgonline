"""What Arrizon's archive adds to the masons' kit: the rock of a caldera, what a quarry left in it, and the furniture of a reading room that burns.

Imported by pieces.py, which registers these in the same KIT.
"""
import math

import numpy as np

from crypt_kit import lump, tube
from furniture import boards, candle, pile
from machine import BRASS, COPPER, IRON as CAST, STEEL, chain, handwheel, pipe, rivet, rod, slab, torus, turned
from pieces import PAGE, PALE, PI, books, piece, plank, timber

BASALT, CHAR, EMBER = np.array((0.84, 0.87, 0.92)), np.array((0.030, 0.026, 0.024)), (1.5, 0.52, 0.10)


# ================================================================== the rock
def column(p, x, y, z0, z1, r, turn, tilt=(0.0, 0.0), broken=0.0):
    """One hexagonal column of basalt: chamfered edges, joints across it every so often, a top that is flat or snapped."""
    n = 6; a = np.arange(n) * 2 * PI / n + turn; k = 1 + p.rnd.uniform(-0.10, 0.10, n); joints = [z0]
    while joints[-1] < z1 - 0.30: joints.append(min(z1, joints[-1] + p.rnd.uniform(0.34, 0.75)))
    if joints[-1] < z1: joints[-1] = z1
    off = lambda z: np.array((x + tilt[0] * (z - z0), y + tilt[1] * (z - z0)))
    for za, zb in zip(joints, joints[1:]):
        t = BASALT * p.rnd.uniform(0.78, 1.28); rr = r * p.rnd.uniform(0.965, 1.02); b = min(0.022, r * 0.12); top = zb == z1
        rim = lambda z, s: np.array([(*(off(z) + (rr * s - 0.0) * k[i] * np.array((math.cos(a[i] + e), math.sin(a[i] + e)))), z) for i in range(n) for e in (-0.09, 0.09)])
        lift = np.array([broken * (math.cos(a[i] - turn - 1.0) + p.rnd.uniform(-0.25, 0.25)) for i in range(n) for _ in (0, 1)]) * r if top else np.zeros(2 * n)
        rings = [rim(za, 1 - b / r), rim(za + b, 1), rim(zb - b, 1), rim(zb, 1 - b / r)]
        for q in rings[2:]: q[:, 2] += lift
        for lo, hi in zip(rings, rings[1:]):
            for i in range(2 * n):
                j = (i + 1) % (2 * n); p.sheet((lo[i], lo[j], hi[j], hi[i]), ((0, 0),) * 4, 'cave', col=t * (0.62 if lo is not rings[1] else 1.0))
        if top:
            c = rings[3].mean(0)
            for i in range(0, 2 * n): p.sheet((rings[3][i], rings[3][(i + 1) % (2 * n)], c, c), ((0, 0),) * 4, 'cave', col=t * 1.22)


def columns(p, seed, n, w, d, high, r=0.17, back=1.0):
    """A stand of them, packed as they set: highest at the back, stepping down to the front."""
    rnd = np.random.default_rng(seed); s3 = math.sqrt(3) * r * 1.015; i = 0
    for row in range(-6, 7):
        for c in range(-8, 9):
            x, y = (c + (row % 2) * 0.5) * s3, row * r * 1.53; e = (x / w) ** 2 + (y / d) ** 2
            if e > 1 - rnd.uniform(0, 0.25) or i >= n: continue
            h = high * (0.42 + 0.58 * np.clip((y / d + 1) / 2, 0, 1) ** back) * (1 - 0.45 * e) * rnd.uniform(0.72, 1.12); i += 1
            column(p, x, y, -0.12, max(0.10, h), r * rnd.uniform(0.93, 1.0), PI / 6 + rnd.normal(0, 0.03), broken=rnd.choice((0, 0, 0.35, 0.7)))
    for _ in range(9): a = rnd.uniform(PI, 2 * PI); k = rnd.uniform(0.07, 0.17); lump(p, (math.cos(a) * w * rnd.uniform(0.8, 1.15), math.sin(a) * d * rnd.uniform(0.9, 1.3), k * 0.3), (k * 1.4, k, k * 0.8), rnd.integers(99), (8, 6), 0.3, slot='cave', col=BASALT * 1.1)


@piece
def basalt_a(p): columns(p, 3, 40, 0.86, 0.52, 2.5)


@piece
def basalt_b(p): columns(p, 11, 26, 0.58, 0.46, 1.35)


@piece
def basalt_c(p):
    """Fallen: three lengths of column lying where they broke off."""
    columns(p, 23, 7, 0.36, 0.30, 0.42)
    for x, y, t, l, r in ((-0.42, -0.10, 0.4, 0.62, 0.15), (0.40, -0.22, -0.7, 0.46, 0.14), (0.05, -0.42, 1.5, 0.34, 0.13)):
        turned(p, 'cave', (x - math.cos(t) * l / 2, y - math.sin(t) * l / 2, r * 0.82), [(0.001, 0), (r * 0.88, 0), (r, 0.02), (r, l - 0.02), (r * 0.88, l), (0.001, l + 0.03)], BASALT * p.rnd.uniform(0.9, 1.3), 6, (math.cos(t), math.sin(t), 0))


# ================================================================== the quarry
@piece
def mine_rails(p):
    """A cell of track along y: sleepers sunk in ash, two worn rails."""
    for i in range(3): y = -0.36 + i * 0.35; timber(p, 'beam_1', (-0.40 + p.rnd.uniform(-0.03, 0.03), y, 0.012), (0.40, y + p.rnd.uniform(-0.02, 0.02), 0.012), 0.12, 0.07, tint=0.62)
    for x in (-0.26, 0.26):
        slab(p, (x, 0, 0.055), (0.075, 1.0, 0.018), CAST * 1.2, bevel=0.004); slab(p, (x, 0, 0.082), (0.030, 1.0, 0.040), STEEL * 0.62, bevel=0.008)
        for i in range(3): y = -0.36 + i * 0.35; rivet(p, (x - 0.05, y, 0.055), (0, 0, 1), 0.014); rivet(p, (x + 0.05, y, 0.055), (0, 0, 1), 0.014)


@piece
def mine_cart(p):
    """A quarry tub on its four wheels, half full of what they took out last."""
    for sx in (-1, 1):
        for sy in (-1, 1): turned(p, 'iron', (sx * 0.225, sy * 0.27, 0.21), [(0.001, 0), (0.125, 0), (0.135, 0.012), (0.115, 0.018), (0.115, 0.045), (0.05, 0.05), (0.045, 0.075), (0.001, 0.08)], CAST * 1.5, 16, (sx, 0, 0))
    for y in (-0.27, 0.27): rod(p, (-0.28, y, 0.21), (0.28, y, 0.21), 0.022, STEEL * 0.7)
    slab(p, (0, 0, 0.32), (0.46, 0.86, 0.06), CAST * 1.3, bevel=0.012)
    for z in range(3):
        k = 0.30 + z * 0.032; zz = 0.42 + z * 0.135
        for s in (-1, 1): timber(p, plank(p), (s * k, -0.42, zz), (s * k, 0.42, zz), 0.035, 0.128, roll=PI / 2 + s * 0.23, tint=0.7); timber(p, plank(p), (-k, s * (0.40 + z * 0.02), zz), (k, s * (0.40 + z * 0.02), zz), 0.128, 0.035, tint=0.7)
    for s in (-1, 1):
        for x in (-0.30, 0.30): slab(p, (x + math.copysign(0.035, x), s * 0.42, 0.57), (0.05, 0.05, 0.44), CAST * 1.4, bevel=0.008)
    slab(p, (0, -0.455, 0.80), (0.80, 0.03, 0.035), CAST * 1.5, bevel=0.006); slab(p, (0, 0.455, 0.80), (0.80, 0.03, 0.035), CAST * 1.5, bevel=0.006)
    for s in (-1, 1): slab(p, (s * 0.385, 0, 0.80), (0.03, 0.92, 0.035), CAST * 1.5, bevel=0.006)
    torus(p, 'iron', (0, -0.49, 0.36), 0.05, 0.012, STEEL * 0.8, (1, 0, 0), 14, 6)
    for i in range(26): a, r = p.rnd.uniform(0, 2 * PI), math.sqrt(p.rnd.uniform(0, 1)); k = p.rnd.uniform(0.10, 0.19); lump(p, (math.cos(a) * r * 0.27, math.sin(a) * r * 0.34, 0.66 + 0.14 * (1 - r)), (k, k * 0.9, k * 0.75), i, (8, 6), 0.3, slot='cave', col=BASALT * p.rnd.uniform(0.9, 1.7))


def weight(p, down):
    """A counterweight in its gallows: a block of the quarry's own stone in an iron cradle, wound up by the wheel at its side."""
    top = 2.55; z = 0.16 if down else 1.12
    for x in (-0.40, 0.40):
        p.put('block', (x, 0, 0.09), (0.30, 0.50, 0.18), tint=PALE * 0.7); timber(p, 'beam_0', (x, 0, 0.16), (x, 0, top), 0.13, 0.15, tint=0.7)
        for s in (-1, 1): timber(p, 'beam_1', (x, s * 0.36, 0.16), (x, s * 0.04, 1.15), 0.08, 0.09, tint=0.65)
        for zz in (0.42, 1.45, 2.40): slab(p, (x, 0, zz), (0.165, 0.185, 0.055), CAST * 1.6, bevel=0.01)
    timber(p, 'beam_0', (-0.62, 0, top + 0.02), (0.62, 0, top + 0.02), 0.17, 0.16, tint=0.72)
    turned(p, 'iron', (0, -0.06, top - 0.16), [(0.001, 0), (0.13, 0), (0.15, 0.012), (0.12, 0.05), (0.15, 0.10), (0.13, 0.12), (0.001, 0.12)], CAST * 1.9, 20, (0, 1, 0))
    for x in (-0.135, 0.135): chain(p, (x, 0, top - 0.16), (x * 0.9, 0, z + 0.70), 0.07, CAST * 1.7)
    slab(p, (0, 0, z + 0.30), (0.46, 0.40, 0.58), BASALT * 1.5, slot='cave', bevel=0.05)
    for zz in (0.10, 0.50): slab(p, (0, 0, z + zz), (0.50, 0.44, 0.055), CAST * 1.7, bevel=0.01)
    for x in (-0.18, 0.18): slab(p, (x, -0.215, z + 0.30), (0.055, 0.03, 0.62), CAST * 1.6, bevel=0.008); slab(p, (x, 0.215, z + 0.30), (0.055, 0.03, 0.62), CAST * 1.6, bevel=0.008)
    for x in (-0.18, 0.18):
        for zz in (0.10, 0.50): rivet(p, (x, -0.232, z + zz), (0, -1, 0), 0.018)
    slab(p, (0, 0, z + 0.62), (0.44, 0.10, 0.06), CAST * 1.8, bevel=0.012)
    handwheel(p, (0.52, -0.02, 0.98), 0.21, (1, 0, 0), CAST * 2.0, 6); turned(p, 'iron', (0.40, -0.02, 0.98), [(0.001, 0), (0.06, 0), (0.06, 0.12), (0.001, 0.12)], STEEL * 0.8, 12, (1, 0, 0)); chain(p, (0.50, 0, 1.05), (0.42, 0, top - 0.06), 0.045, CAST * 1.7)


@piece
def weight_up(p): weight(p, False)


@piece
def weight_down(p): weight(p, True)


@piece
def bridge_chains(p):
    """What the suspended bridge hangs from: two pairs of pylons nine cells apart, chains between them and hangers to the deck.
    Laid from the middle of the near end's left cell; the deck is two cells wide and runs away from the front."""
    L = 9.0; low, high = 0.30, 2.15
    for x in (-0.62, 1.62):
        for y in (-0.25, L + 1.25):
            p.put('block', (x, y, 0.13), (0.52, 0.56, 0.26), tint=PALE * 0.8); p.shaftwork(x, y, 0.24, high, 0.34, tint=0.9); p.put('block', (x, y, high + 0.07), (0.48, 0.48, 0.15), tint=PALE * 0.85)
            turned(p, 'iron', (x - 0.09, y, high + 0.24), [(0.001, 0), (0.12, 0), (0.09, 0.05), (0.09, 0.13), (0.12, 0.18), (0.001, 0.18)], CAST * 1.9, 14, (1, 0, 0))
            chain(p, (x, y + (-0.05 if y < 1 else 0.05), high + 0.26), (x, y + (-0.95 if y < 1 else 0.95), 0.06), 0.10, CAST * 1.7); slab(p, (x, y + (-0.98 if y < 1 else 0.98), 0.05), (0.26, 0.26, 0.10), CAST * 1.5)
        for s in (0.0, 0.10): chain(p, (x, -0.15, high + 0.30 - s), (x, L + 1.15, high + 0.30 - s), 0.11, CAST * (1.8 - s * 3), sag=high - low - 0.05)
        for i in range(1, 10):
            t = i / 10; z = high + 0.26 - (high - low - 0.05) * 4 * t * (1 - t); rod(p, (x, -0.15 + (L + 1.3) * t, z), (x - math.copysign(0.10, x - 0.5), -0.15 + (L + 1.3) * t, -0.16), 0.014, STEEL * 0.7, n=6); slab(p, (x - math.copysign(0.10, x - 0.5), -0.15 + (L + 1.3) * t, -0.16), (0.09, 0.09, 0.10), CAST * 1.7)


# ================================================================== the archive
def basin(p, lit):
    """The brazier he reads by: a basin on three claws, a lid with a ring, and the chair with the page he had got to."""
    for i in range(3):
        a = i * 2 * PI / 3 + PI / 2; c, s = math.cos(a), math.sin(a); pipe(p, [(c * 0.30, s * 0.30, 0.03), (c * 0.24, s * 0.24, 0.10), (c * 0.10, s * 0.10, 0.36), (c * 0.20, s * 0.20, 0.60)], 0.024, CAST * 1.7, bend=0.08, n=8, collars=()); slab(p, (c * 0.31, s * 0.31, 0.025), (0.10, 0.10, 0.05), CAST * 1.7, turn=a)
    torus(p, 'iron', (0, 0, 0.36), 0.115, 0.016, BRASS * 0.8, n=20, m=6)
    turned(p, 'iron', (0, 0, 0.56), [(0.001, 0), (0.13, 0.01), (0.25, 0.09), (0.30, 0.20), (0.335, 0.235), (0.335, 0.265), (0.285, 0.265), (0.255, 0.20), (0.18, 0.13), (0.001, 0.11)], CAST * 1.9, 28)
    torus(p, 'iron', (0, 0, 0.80), 0.325, 0.014, BRASS, n=32, m=6)
    for i in range(8): a = i * PI / 4 + 0.2; c, s = math.cos(a), math.sin(a); slab(p, (c * 0.262, s * 0.262, 0.685), (0.05, 0.05, 0.05), EMBER if lit else CHAR, slot='glow' if lit else 'plain', turn=a)
    if lit:
        for i in range(24): a, r = i * 2.4, 0.235 * math.sqrt((i + 0.5) / 24); k = p.rnd.uniform(0.08, 0.13); hot = p.rnd.random() < 0.55; lump(p, (math.cos(a) * r, math.sin(a) * r, 0.77 + 0.07 * (1 - r / 0.24)), (k, k * 0.8, k * 0.7), i, (7, 5), 0.3, slot='glow' if hot else 'plain', col=np.array((1.5, 0.45 + 0.25 * p.rnd.random(), 0.09)) if hot else CHAR)
        for i in range(4): a = i * 1.7 + 0.5; b = np.array((math.cos(a) * 0.13, math.sin(a) * 0.13, 0.86)); p.box(b, (0.17, 0.12, 0.03), CHAR * 1.6, turn=a); p.box(b + (0, 0, 0.018), (0.15, 0.10, 0.008), (1.3, 0.42, 0.08), slot='glow', turn=a)
        turned(p, 'iron', (0.44, 0.24, 0.30), [(0.001, -0.02), (0.30, 0), (0.31, 0.02), (0.22, 0.07), (0.05, 0.10), (0.001, 0.10)], CAST * 2.0, 26, (-0.75, -0.40, 0.50)); torus(p, 'iron', (0.35, 0.19, 0.36), 0.045, 0.011, BRASS, (0.5, -0.8, 0), 14, 6)
    else:
        turned(p, 'iron', (0, 0, 0.82), [(0.31, 0), (0.32, 0.015), (0.23, 0.07), (0.06, 0.11), (0.001, 0.11)], CAST * 2.0, 28); torus(p, 'iron', (0, 0, 0.975), 0.05, 0.012, BRASS, (0, 1, 0), 16, 6)
        for i in range(7): a = i * 0.9; lump(p, (math.cos(a) * 0.36, math.sin(a) * 0.36, 0.02), (0.13, 0.10, 0.04), i, (7, 5), 0.3, slot='plain', col=(0.16, 0.155, 0.15))


@piece
def reading_brazier(p): basin(p, True)


@piece
def reading_brazier_out(p): basin(p, False)


@piece
def ark(p):
    """The evacuation ark: an ironbound chest on a hoist platform, its chains gathered to a ring that goes up into the dark."""
    boards(p, -0.46, 0.46, -0.36, 0.36, 0.10, 0.05, n=4, tint=0.7)
    for s in (-1, 1): slab(p, (0, s * 0.35, 0.06), (0.96, 0.06, 0.08), CAST * 1.6); slab(p, (s * 0.46, 0, 0.06), (0.06, 0.72, 0.08), CAST * 1.6)
    for z in range(3): 
        for s in (-1, 1): timber(p, plank(p), (-0.36, s * 0.235, 0.19 + z * 0.125), (0.36, s * 0.235, 0.19 + z * 0.125), 0.12, 0.035, roll=0, tint=0.85); timber(p, plank(p), (s * 0.355, -0.23, 0.19 + z * 0.125), (s * 0.355, 0.23, 0.19 + z * 0.125), 0.035, 0.12, tint=0.85)
    p.box((0, 0, 0.15), (0.68, 0.44, 0.02), (0.05, 0.035, 0.025))
    for x in (-0.26, 0.26):
        for s in (-1, 1): slab(p, (x, s * 0.262, 0.32), (0.07, 0.02, 0.42), BRASS * 0.75, bevel=0.006); [rivet(p, (x, s * 0.274, z), (0, s, 0), 0.013, BRASS * 1.2) for z in (0.18, 0.32, 0.46)]
    for x in (-0.36, 0.36): 
        for y in (-0.245, 0.245): slab(p, (x, y, 0.32), (0.06, 0.05, 0.44), CAST * 1.8, bevel=0.01)
    timber(p, 'board', (-0.37, 0.29, 0.56), (0.37, 0.29, 0.56), 0.05, 0.05, tint=0.8)  # its lid, thrown back
    for i in range(3): timber(p, plank(p), (-0.37, 0.33 + i * 0.05, 0.62 + i * 0.135), (0.37, 0.33 + i * 0.05, 0.62 + i * 0.135), 0.035, 0.135, roll=PI / 2 - 0.35, tint=0.85)
    for x in (-0.26, 0.26): slab(p, (x, 0.345, 0.76), (0.07, 0.03, 0.40), BRASS * 0.75, bevel=0.006)
    # straw, and the first of what must not burn
    for i in range(30): a = p.rnd.uniform(0, PI); x, y = p.rnd.uniform(-0.28, 0.28), p.rnd.uniform(-0.18, 0.18); tube(p, 'plain', [(x, y, 0.44), (x + math.cos(a) * 0.09, y + math.sin(a) * 0.05, 0.475 + p.rnd.uniform(0, 0.03))], 0.006, np.array((0.36, 0.28, 0.13)) * p.rnd.uniform(0.7, 1.2), 4)
    for sx in (-1, 1):
        for sy in (-1, 1): chain(p, (sx * 0.44, sy * 0.33, 0.12), (sx * 0.03, sy * 0.03, 1.72), 0.045, CAST * 1.9)
    torus(p, 'iron', (0, 0, 1.78), 0.075, 0.017, BRASS, (0, 1, 0), 18, 7); chain(p, (0, 0, 1.84), (0, 0, 3.10), 0.075, CAST * 1.8)


def tome(p, at, w, d, h, col, turn=0.0, burnt=False):
    x, y, z = at; c, s = math.cos(turn), math.sin(turn); o = lambda u, v, k: (x + u * c - v * s, y + u * s + v * c, z + k)
    p.box(o(0, 0, h * 0.06), (w, d, h * 0.12), col, turn=turn); p.box(o(0, 0, h * 0.94), (w, d, h * 0.12), col, turn=turn); p.box(o(-w * 0.48, 0, h * 0.5), (w * 0.05, d, h), np.array(col) * 1.1, turn=turn)
    p.box(o(w * 0.02, 0, h * 0.5), (w * 0.92, d * 0.95, h * 0.78), CHAR if burnt else PAGE, turn=turn)
    return o


def clasped(p, o, w, d, h, metal, turn):
    for u in (-w * 0.41, w * 0.41):
        for v in (-d * 0.40, d * 0.40): slab(p, o(u, v, h + 0.002), (0.075, 0.065, 0.012), metal, bevel=0.004, turn=turn); rivet(p, o(u, v, h + 0.008), (0, 0, 1), 0.014, metal * 1.3)


def register(p, n, burnt=False):
    """One of the five, each its own shape so that it is known at a glance; it lies on the cloth it was carried in, with the archive's seal on it."""
    cloth = ((0.16, 0.022, 0.026), (0.05, 0.075, 0.09), (0.17, 0.12, 0.05), (0.07, 0.085, 0.045), (0.12, 0.05, 0.10))[n - 1]
    p.sheet(((-0.34, -0.27, 0.012), (0.34, -0.29, 0.012), (0.33, 0.28, 0.012), (-0.35, 0.26, 0.012)), ((0, 0),) * 4, 'plain', col=cloth, n=8, shape=lambda u, v: 0.012 * np.sin(u * 13) * np.cos(v * 11))
    top = 0.17; turn = 0.22
    if n == 1:  # the great register: ribbed, a round boss, a chain
        o = tome(p, (0, 0, 0.02), 0.46, 0.34, 0.15, (0.115, 0.036, 0.024), turn); clasped(p, o, 0.46, 0.34, 0.15, BRASS, turn)
        for v in (-0.11, -0.04, 0.04, 0.11): slab(p, o(-0.232, v, 0.075), (0.03, 0.022, 0.165), (0.09, 0.03, 0.02), slot='plain', bevel=0.006, turn=turn)
        turned(p, 'iron', o(0, 0, 0.150), [(0.001, 0), (0.062, 0), (0.066, 0.008), (0.05, 0.014), (0.03, 0.012), (0.001, 0.020)], BRASS, 20)
        for v in (-0.08, 0.08): slab(p, o(0.225, v, 0.075), (0.03, 0.038, 0.15), BRASS * 0.95, bevel=0.005, turn=turn)
        chain(p, o(-0.20, -0.16, 0.10), o(0.24, -0.20, 0.02), 0.030, CAST * 2, sag=0.04)
    elif n == 2:  # tall and thin, in an iron frame with a lock
        o = tome(p, (0, 0, 0.02), 0.52, 0.30, 0.095, (0.030, 0.045, 0.075), turn); top = 0.115; clasped(p, o, 0.52, 0.30, 0.095, CAST * 2.2, turn)
        for v in (-0.135, 0.135): slab(p, o(0, v, 0.099), (0.50, 0.022, 0.012), CAST * 2, bevel=0.003, turn=turn)
        for u in (-0.245, 0, 0.245): slab(p, o(u, 0, 0.099), (0.024, 0.28, 0.012), CAST * 2, bevel=0.003, turn=turn)
        slab(p, o(0.262, 0, 0.05), (0.035, 0.085, 0.085), BRASS, bevel=0.008, turn=turn); turned(p, 'plain', o(0.281, 0, 0.055), [(0.001, 0), (0.010, 0), (0.001, 0.003)], CHAR, 8, (1, 0.2, 0))
    elif n == 3:  # three rolls of plans in a strap
        for i, (v, z, l) in enumerate(((-0.075, 0.075, 0.56), (0.075, 0.075, 0.50), (0.0, 0.195, 0.53))):
            c, s = math.cos(turn), math.sin(turn); at = np.array((-c * l / 2 - s * v, -s * l / 2 + c * v, z))
            turned(p, 'plain', at, [(0.052, 0.006), (0.066, 0), (0.068, l * 0.5), (0.066, l), (0.052, l - 0.006), (0.030, l - 0.004), (0.026, l - 0.03), (0.001, l - 0.03)], np.array(PAGE) * (1.1 - i * 0.12), 16, (c, s, 0)); turned(p, 'plain', at, [(0.001, 0.03), (0.026, 0.03), (0.030, 0.004), (0.052, 0.006)], np.array(PAGE) * 0.7, 16, (c, s, 0))
            for k in (0.25, 0.75): torus(p, 'plain', at + np.array((c, s, 0)) * l * k, 0.069, 0.008, (0.12, 0.045, 0.025), (c, s, 0), 18, 6)
        top = 0.262
    elif n == 4:  # two ledgers strapped together
        o = tome(p, (0, 0, 0.02), 0.42, 0.31, 0.105, (0.050, 0.075, 0.035), turn); q = tome(p, (0.01, 0.01, 0.127), 0.36, 0.27, 0.085, (0.15, 0.095, 0.045), turn + 0.12); top = 0.212
        for u in (-0.09, 0.09): slab(p, o(u, 0, 0.196), (0.032, 0.30, 0.010), (0.07, 0.030, 0.016), slot='plain', bevel=0.003, turn=turn); [slab(p, o(u, v, 0.10), (0.032, 0.010, 0.20), (0.07, 0.030, 0.016), slot='plain', bevel=0.003, turn=turn) for v in (-0.158, 0.158)]; torus(p, 'iron', o(u, -0.05, 0.204), 0.022, 0.005, BRASS, n=12, m=5)
    else:  # a squat one bound in vellum, its lozenge and its ribbon
        o = tome(p, (0, 0, 0.02), 0.38, 0.38, 0.19, (0.42, 0.34, 0.21), turn); top = 0.21; clasped(p, o, 0.38, 0.38, 0.19, COPPER, turn)
        slab(p, o(0, 0, 0.192), (0.12, 0.12, 0.014), COPPER * 1.2, bevel=0.005, turn=turn + PI / 4); lump(p, o(0, 0, 0.205), (0.05, 0.05, 0.03), 3, (8, 6), 0.05, slot='plain', col=(0.05, 0.10, 0.16))
        p.sheet((o(0.02, -0.19, 0.10), o(0.06, -0.19, 0.10), o(0.09, -0.29, 0.004), o(0.05, -0.29, 0.004)), ((0, 0),) * 4, 'plain', col=(0.30, 0.03, 0.03))
    turned(p, 'plain', (0.17, -0.235, 0.035), [(0.001, 0), (0.042, 0), (0.046, 0.008), (0.036, 0.016), (0.001, 0.013)], (0.34, 0.025, 0.022), 14, (0.1, -1, 0.5))
    if burnt:  # fire has reached it once: a black corner that still glows
        for i in range(11): u, v = p.rnd.uniform(0.02, 0.20), p.rnd.uniform(0.0, 0.15); lump(p, (u, v, top), (0.10, 0.08, 0.022), i, (7, 5), 0.35, slot='plain', col=CHAR)
        for i in range(9): u, v = p.rnd.uniform(0.0, 0.20), p.rnd.uniform(-0.02, 0.16); lump(p, (u, v, top + 0.008), (0.040, 0.012, 0.012), i + 20, (6, 4), 0.4, slot='glow', col=(1.5, 0.45, 0.08))


def volumes():
    for n in range(1, 6):
        for burnt in (False, True):
            f = lambda p, n=n, burnt=burnt: register(p, n, burnt); f.__name__ = f'register_{n}' + ('_burnt' if burnt else ''); piece(f)


volumes()


@piece
def stacks_curve(p):
    """A length of the reading room's round shelves: five bays on an arc whose middle lies 4.6 cells in front."""
    R, half = 4.6, 0.345; n = 5; W = 2 * half * R / n; core = (0.028, 0.019, 0.013)
    from lay import Piece
    for i in range(n):
        t = -half + (i + 0.5) * 2 * half / n; q = Piece('bay', seed=40 + i)
        for x in (-W / 2 + 0.02, W / 2 - 0.02): timber(q, plank(q), (x, 0, 0.06), (x, 0, 1.94), 0.05, 0.36, tint=0.62)
        for z in (0.10, 0.47, 0.83, 1.18, 1.52, 1.88): timber(q, 'board', (-W / 2, 0, z), (W / 2, 0, z), 0.040, 0.40, tint=0.66)
        q.box((0, 0.165, 1.0), (W * 0.98, 0.02, 1.80), core); slab(q, (0, 0, 0.05), (W * 1.02, 0.46, 0.10), CAST * 1.2)
        for z in (0.12, 0.49, 0.85, 1.20, 1.54): books(q, -W / 2 + 0.05, W / 2 - 0.05, z, -0.17, 0.30, full=0.90)
        slab(q, (0, -0.01, 1.96), (W * 1.04, 0.47, 0.07), CAST * 1.35, bevel=0.015); slab(q, (-W / 2, -0.20, 1.0), (0.045, 0.03, 1.86), BRASS * 0.62, bevel=0.008)
        for z in (0.3, 1.0, 1.7): rivet(q, (-W / 2, -0.217, z), (0, -1, 0), 0.015, BRASS)
        q.box((0, -0.215, 1.95), (0.16, 0.01, 0.05), PAGE)
        c, s = math.cos(-t), math.sin(-t); M = np.array(((c, -s, 0), (s, c, 0), (0, 0, 1.0))); at = np.array((math.sin(t) * R, math.cos(t) * R - R, 0))
        for slot, ps in q.parts.items():
            for a in ps: p.add(slot, a[0] @ M.T + at, a[1] @ M.T, a[2], a[3], a[4])
    pile(p, 0.25, 0.02, 2.0, 4); pile(p, -0.75, -0.06, 2.0, 2)


@piece
def pyre(p):
    """Where the furniture has caught: a shelf come down on its own books, all of it black and most of it still burning."""
    for i, (a, b) in enumerate((((-0.42, -0.25, 0.05), (0.38, 0.12, 0.30)), ((-0.35, 0.30, 0.04), (0.30, -0.22, 0.22)), ((0.05, -0.40, 0.05), (0.12, 0.38, 0.34)))): timber(p, plank(p), a, b, 0.16, 0.035, roll=0.3 * i, tint=0.16)
    for i in range(15):
        a, r = i * 2.4, 0.40 * math.sqrt((i + 0.5) / 15); at = np.array((math.cos(a) * r, math.sin(a) * r, 0.02 + 0.20 * (1 - r / 0.42))); t = p.rnd.uniform(0, PI)
        tome(p, at, 0.22, 0.16, 0.055, CHAR * p.rnd.uniform(0.8, 2.4), t, True); p.box(at + (0, 0, 0.030), (0.215, 0.158, 0.010), (1.4, 0.36 + 0.2 * p.rnd.random(), 0.06), slot='glow', turn=t)
    for i in range(16): a, r = p.rnd.uniform(0, 2 * PI), p.rnd.uniform(0.1, 0.46); k = p.rnd.uniform(0.04, 0.10); hot = i % 2; lump(p, (math.cos(a) * r, math.sin(a) * r, 0.02), (k, k * 0.8, k * 0.5), i, (6, 5), 0.3, slot='glow' if hot else 'plain', col=(1.4, 0.42, 0.07) if hot else CHAR)


@piece
def copy_press(p):
    """The copying press: a screw between two posts, and under the platen the last sheet, still blank."""
    boards(p, -0.42, 0.42, -0.30, 0.30, 0.62, n=3, tint=0.75)
    for sx in (-1, 1):
        for sy in (-1, 1): timber(p, 'beam_0', (sx * 0.34, sy * 0.22, 0), (sx * 0.34, sy * 0.22, 0.60), 0.09, 0.09, tint=0.7)
        slab(p, (sx * 0.32, 0, 1.00), (0.07, 0.10, 0.74), CAST * 1.9)
    slab(p, (0, 0, 1.38), (0.74, 0.14, 0.10), CAST * 2.0); slab(p, (0, 0, 0.69), (0.52, 0.42, 0.05), CAST * 1.7); p.box((0, 0, 0.72), (0.36, 0.28, 0.01), (0.60, 0.54, 0.40)); slab(p, (0, 0, 0.80), (0.48, 0.38, 0.05), CAST * 1.9)
    turned(p, 'iron', (0, 0, 0.82), [(r, z) for i in range(15) for r, z in ((0.036, i * 0.045), (0.050, i * 0.045 + 0.022))] + [(0.03, 0.70)], STEEL * 0.9, 14); handwheel(p, (0, 0, 1.55), 0.24, (0, 0, 1), BRASS * 0.8, 4)
    candle(p, 0.34, -0.22, 0.65, 0.12); pile(p, -0.33, 0.2, 0.65, 3, 0.18)


@piece
def loose_leaves(p):
    """Pages on the floor, as they fell: some curled, some trodden on."""
    for i in range(13):
        a, r, t = i * 2.4 + p.rnd.uniform(-0.5, 0.5), 0.62 * math.sqrt((i + 0.5) / 13), p.rnd.uniform(0, 2 * PI); x, y = math.cos(a) * r, math.sin(a) * r; c, s = math.cos(t), math.sin(t); w, h = 0.085, 0.115; z = 0.006 + i * 0.0012; k = p.rnd.uniform(0, 0.035)
        q = [(x + u * c - v * s, y + u * s + v * c, z) for u, v in ((-w, -h), (w, -h), (w, h), (-w, h))]; p.sheet(q, ((0, 0),) * 4, 'plain', col=np.array(PAGE) * p.rnd.uniform(0.30, 0.72), n=3, shape=lambda u, v, k=k: k * (u * u + (1 - v) ** 2 * 0.5))


