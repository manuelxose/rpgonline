"""What the crucible pact adds to the masons' kit: iron on their terraces, round floors, a footbridge and what stands far off in the mist.

Imported by pieces.py, which registers these in the same KIT. The round pieces are laid about their own middle, which is the middle
of a cell; the game (vault.ts, ROUNDS) puts the walls, the arches and the railing round them.
"""
import math

import numpy as np

from crypt_kit import EMBER, GOLD, grid, halo, lathe, lump, tube
import pieces
from machine import BRASS, COPPER, IRON as CAST, STEEL, WINE, band, chain, dial, flange, pipe, rivet, rod, slab, torus, turned
from pieces import E, F, HOLLOW, KIT, MORTAR, PALE, PI, bay, half_wall, piece, timber

IRON, BASALT, COLD = np.array((0.62, 0.60, 0.62)), np.array((0.46, 0.47, 0.51)), np.array((0.86, 0.88, 0.95))


# ================================================================== iron
def bar(p, a, b, w=0.034, tint=IRON): timber(p, 'bar', a, b, w, w, tint=tint)


def railing(p, x0, x1, n, lost=(), bent=()):
    """Bars on a stone kerb between the posts, a ring in every other gap."""
    y, low, top = -0.4, 0.17, 0.60; step = (x1 - x0) / n
    p.row(('slab_1', 'tread_0', 'tread_2'), x0, x1, 0.055, y, 0.24, 0.11, length=0.5, tint=0.92)
    for z, w in ((low, 0.032), (top - 0.13, 0.026), (top, 0.05)): bar(p, (x0, y, z), (x1, y, z), w)
    for i in range(n):
        x = x0 + (i + 0.5) * step
        if i in lost: continue
        k = 0.10 if i in bent else 0.0
        bar(p, (x, y, 0.08), (x + k, y - k * 0.8, top), 0.026)
        if i % 2 == 0: p.put('hoop', (x + step / 2, y, top - 0.066), (0.105, 0.105, 0.022), tilt=(PI / 2, 0), tint=IRON, jitter=0)


@piece
def railing_a(p): railing(p, -0.5, 0.5, 8)


@piece
def railing_b(p): railing(p, -0.5, 0.5, 8, lost=(2, 5), bent=(3, 6))


@piece
def railing_half(p): railing(p, -0.265, 0.265, 4)


@piece
def catwalk(p):
    """A cell of the footbridge, its deck at the origin: planks worn pale down the middle on two riveted girders."""
    for i in range(5):
        y = -0.4 + i * 0.2; t = p.rnd.uniform(0.75, 1.0)
        timber(p, f'plank_{p.rnd.integers(3)}', (-0.5, y, -0.035), (0.5, y, -0.035), 0.06, 0.19, tint=t)
    for y in (-0.3, 0.3):
        for z, w, h in ((-0.10, 0.14, 0.03), (-0.31, 0.14, 0.03), (-0.205, 0.03, 0.19)): p.box((0, y, z), (1.0, w, h), IRON * 0.32, slot='plain')
        for x in (-0.375, -0.125, 0.125, 0.375): p.put('boss', (x, y - 0.018, -0.205), (0.05, 0.05, 0.03), tilt=(PI / 2, 0), tint=IRON, jitter=0)
    for x in (-0.25, 0.25): bar(p, (x, -0.3, -0.28), (x, 0.3, -0.13), 0.035)


@piece
def catwalk_edge(p):
    """The rail along a side of it, on the line y = -0.5."""
    y = -0.45
    p.box((0, y, -0.02), (1.0, 0.07, 0.10), IRON * 0.36, slot='plain')
    for z, w in ((0.30, 0.026), (0.60, 0.05)): bar(p, (-0.5, y, z), (0.5, y, z), w)
    for i in range(4): bar(p, (-0.375 + i * 0.25, y, 0.0), (-0.375 + i * 0.25, y, 0.60), 0.045 if i % 2 else 0.028)
    for x in (-0.25, 0.25): p.put('hoop', (x, y, 0.45), (0.22, 0.22, 0.026), tilt=(PI / 2, 0), tint=IRON, jitter=0)


@piece
def catwalk_leg(p):
    """One unit of a post under it, on a cell's edge y = -0.38; it is stretched to the ground."""
    for a in range(4): s, c = math.sin(a * PI / 2 + PI / 4) * 0.09, math.cos(a * PI / 2 + PI / 4) * 0.09; bar(p, (s, -0.38 + c, 0), (s, -0.38 + c, 1), 0.036)
    for k in range(3): z = k / 3; bar(p, (-0.064, -0.444, z), (0.064, -0.444, z + 0.33), 0.018); bar(p, (0.064, -0.316, z), (-0.064, -0.316, z + 0.33), 0.018)


@piece
def catwalk_head(p):
    """What spreads the load at its top, and the stone it stands on is the ground's own."""
    y = -0.38
    p.put('plate', (0, y, -0.34), (0.42, 0.05, 0.42), tilt=(PI / 2, 0), tint=IRON, jitter=0)
    for s in (-1, 1): tube(p, 'plain', [(s * 0.05, y, -0.78), (s * 0.10, y, -0.55), (s * 0.24, y, -0.41), (s * 0.40, y, -0.36)], (0.022, 0.03), IRON * 0.32, 6)


# ================================================================== round floors
def voussoir(p, stone, r0, r1, a, da, z, h, tint):
    """One slab of a ring, cut to the circle: from r0 to r1, `da` wide about the angle a."""
    rr = (r0 + r1) / 2; w = da * rr
    keep = lambda q: np.column_stack([q[:, 0] * (1 + q[:, 1] / rr), q[:, 1], q[:, 2]])
    p.put(stone, (math.cos(a) * rr, math.sin(a) * rr, z - h / 2 + p.rnd.normal(0, 0.003)), (w - 0.016, r1 - r0 - 0.016, h), turn=a - PI / 2, bend=keep, tint=tint, jitter=0.003)


def ring(p, r0, r1, n, z, tint, stone='block', turn=0.0, h=0.14, skip=lambda a: False):
    for i in range(n):
        a = (i + turn) * 2 * PI / n
        if not skip(a): voussoir(p, stone, r0, r1, a, 2 * PI / n, z, h, tint)


def disc(p, r0, r1, z, col, n=48):
    a = np.linspace(0, 2 * PI, n + 1); P = np.stack([np.column_stack([np.cos(a) * r, np.sin(a) * r, np.full(n + 1, z)]) for r in (r0, r1)], 1); grid(p, 'plain', P, col, flip=False)


def rim(p, apothem, depth, z, h, tint, sides=8, per=3, stone=('tread_0', 'tread_1', 'tread_2')):
    """A coping round an opening of straight sides, mitred at its corners."""
    side = 2 * math.tan(PI / sides) * (apothem + depth / 2)
    for k in range(sides):
        a = k * 2 * PI / sides; c, s = math.cos(a), math.sin(a)
        for i in range(per):
            t = ((i + 0.5) / per - 0.5) * side; w = side / per
            cut = math.tan(PI / sides) if i in (0, per - 1) else 0.0; sg = -1 if i == 0 else 1
            shape = (lambda q, cut=cut, sg=sg, w=w: np.column_stack([q[:, 0] + sg * np.clip(q[:, 0] * sg / w + 0.5, 0, 1) * q[:, 1] * cut, q[:, 1], q[:, 2]]))
            d = apothem + depth / 2  # local +y points out
            p.put(stone[p.rnd.integers(len(stone))], (c * d - s * -t, s * d + c * -t, z - h / 2), (w - 0.008, depth, h), turn=a - PI / 2, bend=shape, tint=tint, jitter=0.003)


@piece
def round_ring(p):
    """The floor about the well: slabs of basalt that run out from it, with the rings of the old measure let into them in brass."""
    disc(p, 2.8, 7.98, 0.012, np.array(MORTAR) * 0.7, 72)
    ring(p, 3.34, 4.42, 22, 0.05, BASALT * 0.95); ring(p, 4.50, 5.62, 28, 0.05, BASALT, turn=0.5); ring(p, 5.70, 6.82, 34, 0.05, BASALT * 0.9)
    ring(p, 6.90, 7.42, 48, 0.05, BASALT * 1.15, 'tread_1', 0.5); ring(p, 7.42, 8.04, 48, 0.065, BASALT * 1.45, 'tread_0', h=0.18)
    rim(p, 2.76, 0.54, 0.08, 0.19, BASALT * 1.6)
    for r in (4.46, 5.66, 6.86): halo(p, (0, 0, 0.056), r, 0.05, GOLD * 0.62, n=96, slot='brass')
    for k in range(16):  # the measure itself: a stroke at every hour, longer at the quarters
        a = k * PI / 8 + PI / 16; l = 0.44 if k % 4 else 0.8; c, s = math.cos(a), math.sin(a); q = lambda r, t: (c * r - s * t, s * r + c * t, 0.057)
        p.sheet((q(5.72, 0.02), q(5.72, -0.02), q(5.72 + l, -0.012), q(5.72 + l, 0.012)), ((0, 0),) * 4, 'brass', col=GOLD * 0.62)


@piece
def round_pit(p):
    """The furnace pit of the court, eight sided and a unit and a half deep: fire behind an arch in every side, embers below."""
    a0, deep, side = 2.12, 1.5, 2 * math.tan(PI / 8) * 2.12
    rim(p, a0, 0.5, 0.07, 0.2, COLD * 1.05); rim(p, a0 + 0.5, 0.62, 0.028, 0.14, COLD * 0.82, per=4)
    disc(p, 0.0005, 2.3, -deep + 0.06, (0.03, 0.022, 0.02), 32)
    for k in range(8):
        a = k * PI / 4; q = type(p)('side', seed=40 + k); r, spring = 0.46, 0.52
        q.leaf(-side / 2, side / 2, -deep, -0.12, 0.0, depth=0.22, hole=lambda z0, z1: (0.0, r + 0.15 if (z0 + z1) / 2 + deep < spring else (math.sqrt(max(0.0, (r + 0.15) ** 2 - ((z0 + z1) / 2 + deep - spring) ** 2)))), course=0.23, tooth=0, flush=True, tint=0.62)
        q.arch(0, -deep + spring, r, 0.15, -0.03, 0.26, tint=0.8)
        for sg in (-1, 1): q.shaftwork(sg * (r + 0.075), 0.1, -deep, -deep + spring, 0.16, tint=0.8, course=0.26)
        # the fire is a slope of coals behind bars, brightest at its foot
        P = np.array([[(x, 0.30 + 0.30 * v, -deep + 0.02 + v * (spring + r)) for x in np.linspace(-0.56, 0.56, 9)] for v in np.linspace(0, 1, 7)])
        heat = np.array([[max(0.10, 1.15 - v * 1.05) * q.rnd.uniform(0.55, 1.25) for _ in range(9)] for v in np.linspace(0, 1, 7)])
        grid(q, 'glow', P, np.array(EMBER)[None, None] * heat[..., None])
        for x in (-0.27, 0.0, 0.27): bar(q, (x, 0.02, -deep), (x, 0.02, -deep + spring + math.sqrt(max(0.01, r * r - x * x))), 0.036, IRON * 0.7)
        bar(q, (-r, 0.02, -deep + spring), (r, 0.02, -deep + spring), 0.036, IRON * 0.7)
        # laid in the side's own frame (front to -y), then swung round the pit: its front looks at the middle
        th = a - PI / 2; c, s = math.cos(th), math.sin(th)
        for slot, ps in q.parts.items():
            for pos, nrm, uv, tri, col in ps:
                y = pos[:, 1] + a0; P2 = np.column_stack([pos[:, 0] * c - y * s, pos[:, 0] * s + y * c, pos[:, 2]]); N2 = np.column_stack([nrm[:, 0] * c - nrm[:, 1] * s, nrm[:, 0] * s + nrm[:, 1] * c, nrm[:, 2]])
                p.add(slot, P2, N2, uv, tri, col)
        b = a + PI / 8; d = (a0 + 0.25) / math.cos(PI / 8)  # the posts at its corners
        p.shaftwork(math.cos(b) * d, math.sin(b) * d, 0.05, 0.42, 0.30, tint=COLD * 0.95, course=0.19); p.put('cap', (math.cos(b) * d, math.sin(b) * d, 0.49), (0.40, 0.40, 0.15), turn=b, tint=COLD * 1.15)
    for i in range(70):  # embers
        t, r = p.rnd.uniform(0, 2 * PI), 1.95 * math.sqrt(p.rnd.uniform(0.05, 1)); k = p.rnd.uniform(0.06, 0.17); hot = p.rnd.random() < 0.55
        lump(p, (math.cos(t) * r, math.sin(t) * r, -deep + 0.05 + k * 0.25), (k * 1.4, k, k), i, (7, 5), 0.25, 'glow' if hot else 'plain', np.array(EMBER) * p.rnd.uniform(0.35, 0.9) if hot else (0.035, 0.03, 0.03))
    for k in range(4):  # four gratings, on the diagonals, from the rim to what stands in the middle
        a = k * PI / 2 + PI / 4; c, s = math.cos(a), math.sin(a); q = lambda r, t: (c * r - s * t, s * r + c * t, -0.10)
        for t in (-0.34, 0.34): bar(p, q(1.5, t), q(2.25, t), 0.07, IRON * 0.8)
        for i in range(5): bar(p, q(1.53 + i * 0.16, -0.34), q(1.53 + i * 0.16, 0.34), 0.03, IRON * 0.8)
        for t in (-0.17, 0, 0.17): bar(p, q(1.5, t), q(2.25, t), 0.03, IRON * 0.8)
        for t in (-0.34, 0.34): bar(p, q(1.52, t), tuple(np.array(q(2.12, t)) - (0, 0, 0.55)), 0.045, IRON * 0.8)  # its brackets


# ================================================================== far off
@piece
def viaduct(p):
    """A span of six cells, out from the origin to +x, its road at the origin's height and its piers down into the mist."""
    n, r, z0 = 6.0, 2.2, -3.2
    for sg in (-1, 1):
        y = sg * 1.1
        for i in range(10):
            x = (i + 0.5) * n / 10; low = z0 + math.sqrt(max(0.0, r * r - (x - n / 2) ** 2)) if abs(x - n / 2) < r else -7.5
            k = max(1, round((-0.2 - low) / 0.62)); h = (-0.2 - low) / k
            if low < -7: continue
            for j in range(k): p.put('block', (x + p.rnd.uniform(-0.02, 0.02), y, low + (j + 0.5) * h), (n / 10 - 0.02, 0.36, h - 0.02), tint=COLD * 0.6)
        m = 15
        for i in range(m):
            a = (i + 0.5) * PI / m; w = PI * (r + 0.2) / m
            basis = np.array(((math.sin(a), 0, math.cos(a)), (0, 1, 0), (-math.cos(a), 0, math.sin(a))))
            p.put(f'wedge_{i % 2}', (n / 2 + math.cos(a) * (r + 0.18), y - sg * -0.04, z0 + math.sin(a) * (r + 0.18)), (w - 0.015, 0.46, 0.40), basis=basis, tint=COLD * 0.78)
        p.row('cornice' if sg < 0 else 'tread_1', 0, n, -0.12, y + sg * 0.2 if sg < 0 else y + 0.2, 0.4, 0.22, length=1.0, tint=COLD * 0.8)
        for i in range(7): p.put('block', (i * n / 6, y, 0.25), (0.3, 0.3, 0.5), tint=COLD * 0.75) if i % 2 == 0 else None
        for z in (0.18, 0.44): bar(p, (0, y, z), (n, y, z), 0.045)
    p.box((n / 2, 0, -0.32), (n, 2.1, 0.5), np.array(MORTAR) * 0.8); p.row(('tread_0', 'tread_1', 'tread_2'), 0, n, -0.03, 0, 1.9, 0.1, length=0.75, tint=COLD * 0.6)
    for y in (-0.55, 0.55):  # the soffit, seen through the next arch
        P = np.array([[(n / 2 + math.cos(a) * r, y * 2.0 * t, z0 + math.sin(a) * r) for a in np.linspace(0, PI, 13)] for t in (0, 1)]); grid(p, 'plain', P, (0.05, 0.05, 0.06), flip=y > 0)
    for x in (0.0,):  # one pier to a span
        for i in range(11): z = -0.6 - i * 0.66; p.put('block', (x, 0, z - 0.33), (1.6 + i * 0.02, 2.5 + i * 0.03, 0.64), tint=COLD * 0.6)


@piece
def viaduct_end(p):
    """Where it fell: the stump of the next span."""
    for i in range(11): z = -0.5 - i * 0.66; p.put('block', (0, 0, z - 0.33), (1.6, 2.5, 0.64), tint=COLD * 0.6)
    for i, (x, y, z, w) in enumerate(((0.9, -0.6, -0.5, 0.9), (1.2, 0.5, -0.35, 1.0), (0.8, 0.0, -0.2, 1.2), (1.6, 0.9, -0.55, 0.7), (1.5, -0.2, -0.75, 0.8))): p.put('block', (x, y, z), (w, w * 0.8, 0.5), turn=i, tilt=(p.rnd.normal(0, 0.1), 0.1), tint=COLD * 0.6, jitter=0.05)


@piece
def spire(p):
    """A tooth of the range, ten units from foot to tip."""
    u, z = np.meshgrid(np.linspace(0, 2 * PI, 26, endpoint=False), np.linspace(0, 1, 26))
    from sculpt import noise3
    q = np.column_stack([np.cos(u).ravel() * 1.3, np.sin(u).ravel() * 1.3, z.ravel() * 5]); n = noise3(q, 1.0, 4).reshape(u.shape); g = noise3(q * 2.7, 1.0, 9).reshape(u.shape)
    r = (3.6 * (1 - z) ** 1.25 + 0.05) * (1 + 0.42 * n + 0.22 * g)
    grid(p, 'cave', np.dstack([np.cos(u) * r, np.sin(u) * r, z * 10 + 0.4 * n * (1 - z)]), np.array((0.5, 0.52, 0.62)) * (np.clip(0.9 + 0.5 * n + 0.4 * g, 0.4, 1.5))[..., None], closed=True)


# ================================================================== the order's own things
def emblem(p, at, w, u=(1, 0, 0), v=(0, 0, 1), col=GOLD, thick=0.030):
    """Its sign, in brass laid on a face: the crucible on its chains, a flame over it, inside the ring of the measure."""
    at, u, v = (np.array(q, float) for q in (at, u, v)); k = np.cross(u, v); q = lambda x, z, y=0.0: at + (u * x + v * z) * w + k * y
    ring_ = [q(math.cos(a), math.sin(a)) for a in np.linspace(0, 2 * PI, 49)]; tube(p, 'brass', ring_, thick * w, col, 7); tube(p, 'brass', [q(math.cos(a) * 0.88, math.sin(a) * 0.88) for a in np.linspace(0, 2 * PI, 49)], thick * w * 0.45, col, 6)
    for i in range(16): a = i * PI / 8; l = 0.13 if i % 4 else 0.24; tube(p, 'brass', [q(math.cos(a) * (0.88 - r), math.sin(a) * (0.88 - r)) for r in (0, l)], thick * w * 0.5, col, 5)
    cup = [(0.40, 0.02), (0.37, -0.20), (0.24, -0.42), (0.08, -0.50), (-0.08, -0.50), (-0.24, -0.42), (-0.37, -0.20), (-0.40, 0.02)]; P = np.array([[q(x * s, 0.02 + (z - 0.02) * s, 0.05 * w * (1 - s * s) + 0.01) for x, z in cup] for s in np.linspace(1, 0.02, 6)]); grid(p, 'brass', P, col * 0.9)
    tube(p, 'brass', [q(x, 0.02) for x in (-0.48, 0.48)], thick * w * 1.2, col, 7)
    for s in (-1, 1): tube(p, 'brass', [q(s * 0.42, 0.04), q(s * 0.30, 0.38), q(s * 0.10, 0.70)], thick * w * 0.6, col, 5)
    for x, h, b in ((0, 0.46, 0.10), (-0.17, 0.28, 0.07), (0.17, 0.28, 0.07)):  # tongues
        t = np.linspace(0, 1, 7); m = b * np.sin(t * PI) ** 0.8 * (1 - t * 0.55); c = x + 0.05 * np.sin(t * 5 + x * 9); P = np.array([[q(c[i] + m[i] * s, 0.08 + h * t[i], 0.03 * w * (1 - s * s) + 0.004) for s in np.linspace(-1, 1, 5)] for i in range(7)]); grid(p, 'brass', P, col * 1.1)


def drape(p, x0, x1, z0, z1, y, col, folds=4, cut=0.22, wave=0.035, n=(26, 18)):
    """A hanging, gathered on its rod and swallow-tailed, with a border of gold."""
    u, v = np.meshgrid(np.linspace(0, 1, n[0]), np.linspace(0, 1, n[1])); tail = cut * (1 - np.abs(u * 2 - 1)) * (1 - v) ** 3; X = x0 + (x1 - x0) * u; Z = z0 + tail + (z1 - z0 - tail) * v
    d = wave * (np.sin(u * folds * 2 * PI + 0.6) + 0.4 * np.sin(u * folds * 4.3 * PI + v * 2)) * (0.45 + 0.55 * v) + 0.02 * np.sin(v * 5 + u * 3); Y = y - 0.03 - d; tone = np.clip(0.95 - d * 9, 0.45, 1.5) * (0.8 + 0.25 * v)
    edge = (np.minimum(u, 1 - u) * (x1 - x0) < 0.045) | (Z - (z0 + cut * (1 - np.abs(u * 2 - 1))) < 0.05); c = np.where(edge[..., None], GOLD * 0.75, col) * tone[..., None]
    P = np.dstack([X, Y, Z]); grid(p, 'plain', P, c); grid(p, 'plain', P + (0, 0.008, 0), c * 0.5, flip=True)


CLOTH = np.array((0.34, 0.045, 0.085))


@piece
def bay_banner(p):
    """The order's colours between two pilasters, on an iron rod."""
    half_wall(p, -1, 1, frieze='frieze_arch'); y = F - 0.10
    rod(p, (-0.66, y, 2.50), (0.66, y, 2.50), 0.022, CAST * 1.6)
    for x in (-0.66, 0.66): turned(p, 'iron', (x, y, 2.50), [(0.022, 0), (0.045, 0.02), (0.03, 0.06), (0.0005, 0.10)], BRASS, 10, (math.copysign(1, x), 0, 0)); rod(p, (x * 0.88, F + 0.02, 2.44), (x * 0.88, y, 2.50), 0.016, CAST * 1.5)
    drape(p, -0.56, 0.56, 0.52, 2.49, y, CLOTH); emblem(p, (0, y - 0.085, 1.72), 0.34)


@piece
def standard(p):
    """The same colours on a pole of their own, for where there is no wall."""
    turned(p, 'iron', (0, 0, 0), [(0.0005, 0), (0.26, 0), (0.26, 0.05), (0.08, 0.10), (0.05, 0.22), (0.028, 0.26)], CAST * 1.4, 18); rod(p, (0, 0, 0.2), (0, 0, 2.72), 0.026, CAST * 1.6); turned(p, 'iron', (0, 0, 2.70), [(0.03, 0), (0.06, 0.04), (0.03, 0.10), (0.0005, 0.22)], BRASS, 12)
    rod(p, (-0.44, 0, 2.56), (0.44, 0, 2.56), 0.018, CAST * 1.6); drape(p, -0.40, 0.40, 0.75, 2.55, 0.0, CLOTH, folds=3); emblem(p, (0, -0.075, 1.85), 0.25)


@piece
def bay_pipes(p):
    """A stretch of wall the pipes have taken: three risers, a main across them, a gauge and a valve."""
    half_wall(p, -1, 1); y = F - 0.12
    pipe(p, [(-1.0, y, 0.72), (1.0, y, 0.72)], 0.085, COPPER, 'copper', n=14, age=0.5, collars=()); pipe(p, [(-1.0, y - 0.02, 2.30), (1.0, y - 0.02, 2.30)], 0.060, COPPER * 0.9, 'copper', n=12, age=0.65, collars=())
    for x in (-0.55, 0.62): flange(p, (x, y, 0.72), (1, 0, 0), 0.085)
    for x, r, a in ((-0.62, 0.055, 0.6), (-0.05, 0.045, 0.35), (0.40, 0.055, 0.5)): pipe(p, [(x, y, 0.72), (x, y, 2.30)], r, COPPER * (0.85 + 0.3 * r * 5), 'copper', n=12, age=a, collars=(0, -1))
    pipe(p, [(0.80, y, 0.72), (0.80, y, 1.30), (0.80, F + 0.10, 1.30)], 0.040, COPPER, 'copper', 0.08, age=0.4, collars=(0,)); pipe(p, [(-0.05, y, 1.5), (-0.05, y - 0.16, 1.5)], 0.03, BRASS * 0.8, collars=())
    torus(p, 'iron', (-0.05, y - 0.19, 1.5), 0.13, 0.015, WINE * 1.4, (0, -1, 0), 22, 7)
    for i in range(4): a = i * PI / 2 + 0.4; rod(p, (-0.05, y - 0.19, 1.5), (-0.05 + math.cos(a) * 0.13, y - 0.19, 1.5 + math.sin(a) * 0.13), 0.009, WINE * 1.4, n=6)
    dial(p, (0.40, y - 0.085, 1.62), 0.10); p.add('plain', [(0.392, y - 0.093, 1.60), (0.408, y - 0.093, 1.60), (0.345, y - 0.093, 1.685)], [(0, -1, 0)] * 3, np.zeros((3, 2)), [(0, 1, 2)], [(0.02, 0.02, 0.02)] * 3)
    for z in (1.05, 1.95):
        for x in (-0.62, 0.40): p.put('hoop', (x, y + 0.03, z), (0.16, 0.16, 0.05), tint=IRON, jitter=0)


@piece
def bay_twilight(p):
    """A tall window of the observatory with the last of the day in its leads."""
    r, z = 0.60, 1.90; bay(p, r, z, sill=0.62); keep = p.parts.pop('glow', None); pieces.glazing(p, r, z, 0.62)
    cold = np.array(((0.30, 0.46, 0.66), (0.38, 0.52, 0.70), (0.26, 0.38, 0.60), (0.52, 0.46, 0.52), (0.62, 0.48, 0.40)))  # the sky low down still has some red in it
    p.parts['glow'] = [(q[0], q[1], q[2], q[3], np.float32(np.tile(cold[p.rnd.choice(5, p=(0.32, 0.28, 0.24, 0.10, 0.06))] * p.rnd.uniform(0.75, 1.1) * 0.62 * (1.15 - 0.22 * q[0][0][2] / 2), (len(q[4]), 1)))) for q in p.parts['glow']] + (keep or [])
    y, m = F + 0.02, z - 0.06; p.put('shaft', (0, y + 0.03, (0.62 + m) / 2), (0.11, 0.11, m - 0.62), tint=PALE)
    for sg in (-1, 1): p.arch(sg * r / 2, m, r / 2 - 0.05, 0.07, y - 0.01, 0.1, tint=PALE, count=7)
    p.arch(0, z + r * 0.5, 0.12, 0.06, y - 0.01, 0.1, tint=PALE, end=2 * PI, count=11)
    for zz in (0.95, 1.28, 1.61): timber(p, 'bar', (-r, -0.115, zz), (r, -0.115, zz), 0.022, 0.022)
    p.row(('tread_0', 'tread_2'), -r - 0.12, r + 0.12, 0.57, F, 0.40, 0.12, length=0.7, tint=PALE)


@piece
def bay_emblem(p):
    """The great sign over the dais."""
    half_wall(p, -1, 1, frieze='frieze_arch'); y = F - 0.02; turned(p, 'iron', (0, y, 1.62), [(0.98, 0), (0.98, 0.05), (0.90, 0.08), (0.0005, 0.08)], CAST * 1.1, 48, (0, -1, 0))
    for i in range(24): a = i * PI / 12; rivet(p, (math.cos(a) * 0.94, y - 0.065, 1.62 + math.sin(a) * 0.94), (0, -1, 0), 0.022, BRASS)
    emblem(p, (0, y - 0.095, 1.62), 0.84, thick=0.034)
    for sg in (-1, 1): pieces.candle(p, sg * 0.86, F - 0.1, 0.32, 0.14)


@piece
def crane(p):
    """The timber crane of the loading bay, a crate on its hook."""
    p.put('block', (0, 0, 0.12), (0.66, 0.66, 0.24), tint=COLD * 0.8); top = 3.05
    timber(p, 'beam_0', (0, 0, 0.2), (0, 0, top), 0.19, 0.19); timber(p, 'beam_1', (-0.75, 0, top - 0.05), (1.95, 0, top + 0.22), 0.16, 0.18)
    for a, b in (((0, 0, 1.75), (1.05, 0, top + 0.06)), ((0, 0, 2.1), (-0.62, 0, top - 0.08))): timber(p, 'beam_2' if 'beam_2' in _bank_names() else 'beam_0', a, b, 0.11, 0.12)
    for s in (-1, 1): timber(p, 'beam_1', (0, s * 0.42, 0.24), (0, s * 0.05, 1.15), 0.10, 0.10)
    for z in (0.55, 1.65, 2.85): slab(p, (0, 0, z), (0.23, 0.23, 0.07), CAST * 1.5, bevel=0.012)
    turned(p, 'iron', (1.80, -0.06, top + 0.08), [(0.0005, 0), (0.12, 0), (0.14, 0.01), (0.115, 0.06), (0.14, 0.11), (0.12, 0.12), (0.0005, 0.12)], BRASS * 0.8, 20, (0, 1, 0)); chain(p, (1.90, 0, top + 0.05), (1.90, 0, 1.42), 0.075, CAST * 2)
    turned(p, 'iron', (0, 0.10, 1.02), [(0.0005, -0.02), (0.15, -0.02), (0.15, 0), (0.10, 0.01), (0.10, 0.22), (0.15, 0.23), (0.15, 0.25), (0.0005, 0.25)], CAST * 1.6, 18, (0, 1, 0)); chain(p, (0.02, 0.22, 1.12), (1.68, 0, top + 0.18), 0.06, CAST * 1.9, sag=0.05)
    for s in (-1, 1):
        for q in (-1, 1): tube(p, 'plain', [(1.90, 0, 1.40), (1.90 + s * 0.30, q * 0.27, 1.02)], 0.012, (0.20, 0.15, 0.09), 5)
    for i in range(3):
        z = 0.62 + i * 0.135
        for s in (-1, 1): timber(p, f'plank_{i}', (1.90 - 0.32, s * 0.27, z), (1.90 + 0.32, s * 0.27, z), 0.035, 0.125, roll=PI / 2); timber(p, f'plank_{(i + 1) % 3}', (1.90 + s * 0.31, -0.27, z), (1.90 + s * 0.31, 0.27, z), 0.035, 0.125, roll=PI / 2)
    for s in (-1, 1): timber(p, 'plank_0', (1.58, s * 0.14, 0.99), (2.22, s * 0.14, 0.99), 0.035, 0.26)
    p.box((1.90, 0, 0.56), (0.62, 0.54, 0.03), (0.10, 0.07, 0.045))


def _bank_names():
    from lay import _bank
    return _bank


@piece
def glass_dome(p):
    """Half of the observatory's dome over its gallery, open to the south: ribs of iron, rings, and what glass is left. The origin is the middle of its floor."""
    R, z0, n = 3.35, 2.95, 9; T = np.linspace(0, PI, n); K = [0, 0.32, 0.62, 0.92, 1.20, 1.42]; at = lambda a, k: np.array((math.cos(a) * math.cos(k) * R, math.sin(a) * math.cos(k) * R, z0 + math.sin(k) * R * 0.92))
    for a in T: tube(p, 'iron', [at(a, k) for k in np.linspace(0, 1.42, 12)], (0.075, 0.045), CAST * 1.5, 7)
    for i, k in enumerate(K): tube(p, 'iron', [at(a, k) for a in np.linspace(0, PI, 33)], 0.085 if i in (0, 5) else 0.034, CAST * (1.7 if i in (0, 5) else 1.4), 7)
    turned(p, 'iron', (0, 0, z0 + R * 0.905), [(0.52, 0), (0.55, 0.10), (0.40, 0.22), (0.16, 0.34), (0.05, 0.40), (0.04, 0.70), (0.0005, 0.78)], BRASS * 0.8, 24)
    for j in range(n - 1):
        for i in range(5):
            h = p.rnd.random()
            if h < 0.20: continue
            q = [at(T[j] + 0.02, K[i] + 0.02), at(T[j + 1] - 0.02, K[i] + 0.02), at(T[j + 1] - 0.02, K[i + 1] - 0.02), at(T[j] + 0.02, K[i + 1] - 0.02)]
            if h < 0.36: q = q[:2] + [at(T[j] + 0.18, K[i] + 0.20)] if h < 0.28 else [q[0], q[1], (q[1] + q[2]) / 2, (q[0] + q[3]) / 2 + (q[1] - q[0]) * 0.1]
            q = np.array(q); k = np.cross(q[1] - q[0], q[-1] - q[0]); k /= np.linalg.norm(k); c = np.array((0.34, 0.50, 0.62)) * p.rnd.uniform(0.75, 1.15); p.add('glass', q, np.tile(k, (len(q), 1)), np.zeros((len(q), 2)), [(0, i_, i_ + 1) for i_ in range(1, len(q) - 1)], np.tile(c, (len(q), 1)))
    for a in (T[0], T[-1]): x = math.cos(a) * R; pipe(p, [(x, 0, z0), (x, 0, 0.0)], 0.07, CAST * 1.5, n=10, collars=(0, -1))
    for a in T[1:-1]: e = at(a, 0); tube(p, 'iron', [e, e * (0.97, 0.97, 1) - (0, 0, 0.5), e * (0.93, 0.93, 1) - (0, 0, 0.62)], (0.06, 0.03), CAST * 1.5, 7)


@piece
def floor_pipes(p):
    """A main that crosses a cell from side to side on its cradles, at knee height."""
    pipe(p, [(-0.5, 0, 0.26), (0.5, 0, 0.26)], 0.13, COPPER, 'copper', n=16, age=0.65, collars=()); pipe(p, [(-0.5, 0.25, 0.17), (0.5, 0.25, 0.17)], 0.065, COPPER * 0.85, 'copper', n=12, age=0.5, collars=()); band(p, (0.0, 0, 0.26), 0.13, 0.07, BRASS * 0.8, (1, 0, 0), rivet_n=10)
    for x in (-0.3, 0.3): p.put('block', (x, 0.06, 0.06), (0.16, 0.52, 0.12), tint=COLD * 0.75)


@piece
def coal_heap(p):
    """Fuel for the furnace, and the shovel left in it."""
    for i in range(46): a, r = p.rnd.uniform(0, 2 * PI), 0.44 * math.sqrt(p.rnd.uniform(0, 1)); k = p.rnd.uniform(0.09, 0.19); lump(p, (math.cos(a) * r, math.sin(a) * r, 0.03 + 0.36 * max(0.0, 1 - (r / 0.46) ** 1.3)), (k * 1.2, k, k * 0.9), i, (7, 5), 0.3, 'plain', (0.045, 0.042, 0.046))
    timber(p, 'beam_0', (0.30, -0.28, 0.12), (0.02, 0.22, 0.95), 0.035, 0.035); slab(p, (0.33, -0.33, 0.10), (0.19, 0.17, 0.02), STEEL * 0.8, bevel=0.004, turn=0.5)
