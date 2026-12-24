"""What lies under the hill: the living rock the caves were hollowed in, and what the liturgy left in them: tombs, seals, altar, door.

Imported by pieces.py, which registers these in the same KIT. Rock faces carry no texture coordinates of their own: the game
lays the rock on them from three sides (masonry.ts, slot 'cave').
"""
import math

import numpy as np

from pieces import E, F, MORTAR, PALE, PI, candle, half_wall, piece, plank, timber
from sculpt import noise3, smooth

VIOLET, CRIMSON, EMBER = np.array((0.40, 0.25, 1.05)), np.array((1.35, 0.16, 0.30)), (1.6, 0.6, 0.14)
BONE, LINEN, GOLD, GORE = np.array((0.50, 0.44, 0.33)), np.array((0.34, 0.29, 0.24)), np.array((0.66, 0.42, 0.15)), np.array((0.20, 0.010, 0.022))
ROCK = np.array((1.10, 1.0, 0.90))  # warmer than the masons' stone


# ================================================================== surfaces
def grid(p, slot, P, col, closed=False, flip=False):
    """A sheet of points (rows, columns, 3) with normals taken from its own shape. `closed`: its columns run round."""
    r, c = P.shape[:2]
    du = np.roll(P, -1, 1) - np.roll(P, 1, 1) if closed else np.gradient(P, axis=1)
    dv = np.gradient(P, axis=0)
    n = np.cross(du, dv); n /= np.linalg.norm(n, axis=2)[..., None] + 1e-9
    i = np.arange(r * c).reshape(r, c); j = np.roll(i, -1, 1) if closed else i[:, 1:]
    a = i if closed else i[:, :-1]
    q = np.stack([a[:-1], j[:-1], j[1:], a[1:]], -1).reshape(-1, 4)
    t = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
    if flip: t, n = t[:, ::-1], -n
    p.add(slot, P.reshape(-1, 3), n.reshape(-1, 3), np.zeros((r * c, 2)), t, np.broadcast_to(col, (r, c, 3)).reshape(-1, 3))


def rough(x, z, seed):
    """How far split rock stands out at a point of a face: beds of uneven thickness, upright joints, and its grain."""
    q = lambda a, b, s: noise3(np.column_stack([np.ravel(x) * a, np.ravel(z) * b, np.full(x.size, seed * 3.7 + s)]), 1.0, s).reshape(x.shape)
    # plates: every point belongs to the nearest of a jittered lattice of blocks, each split along a plane of its own
    u, v = x / 0.36 + q(2.1, 1.4, 1) * 0.22, z / 0.44 + x * 0.35 + q(1.2, 1.6, 2) * 0.22
    best, plate = np.full(x.shape, 9.0), np.zeros(x.shape)
    key = lambda i, j, k: noise3(np.column_stack([i.ravel() * 7.13 + 0.5, j.ravel() * 5.71 + 0.5, np.full(i.size, seed * 3.3 + k * 11.7)]), 1.0, k).reshape(i.shape)
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1):
            i, j = np.floor(u) + di, np.floor(v) + dj; a, b = u - i - 0.5 - key(i, j, 1) * 0.26, v - j - 0.5 - key(i, j, 2) * 0.26
            d = np.abs(a) + np.abs(b) * 1.15; near = d < best
            plate = np.where(near, key(i, j, 3) * 0.075 + a * key(i, j, 4) * 0.07 + b * (key(i, j, 5) * 0.05 - 0.055), plate); best = np.where(near, d, best)
    return plate + q(0.9, 0.7, 5) * 0.07 + q(6.5, 8, 6) * 0.012 + q(15, 17, 7) * 0.006


def joined(x, z, seed, half=0.5, ends=None):
    """The same rock on every piece at its two ends (and at `ends` in height), so that a face runs on from cell to cell with no seam."""
    e = np.where(x > 0, x - half - 0.5, x + half - 0.5)  # both ends read the same stretch, which begins and ends at -0.5
    w = smooth(half - 0.30, half, np.abs(x)); d = rough(x, z, seed) * (1 - w) + rough(e, z, 0) * w
    if ends is None: return d
    z0, z1 = ends; v = smooth(0.32, 0.5, np.abs((z - z0) / (z1 - z0) - 0.5))
    zz = np.where(z > (z0 + z1) / 2, z - z1, z - z0)
    return d * (1 - v) + (rough(x, zz, 9) * (1 - w) + rough(e, zz, 9) * w) * v


def face(p, path, seed, cols=17, rows=46, half=0.5, relief=1.0, ends=None, cut=None, tone=1.0, foot=0.0, crest=0.0):
    """The line `path` of (y, z) drawn across `half` cells either way and broken into rock along its normal. `cut(x, z)` hollows it."""
    path = np.array(path, float); seg = np.hypot(*np.diff(path, axis=0).T); s = np.r_[0, np.cumsum(seg)]
    t = np.linspace(0, s[-1], rows); y, z = np.interp(t, s, path[:, 0]), np.interp(t, s, path[:, 1])
    ny, nz = -np.gradient(z), np.gradient(y); l = np.hypot(ny, nz) + 1e-9; ny, nz = ny / l, nz / l
    x = np.linspace(-half, half, cols); X, Z = np.meshgrid(x, z); S = np.meshgrid(x, t)[1]
    d = joined(X, Z * np.abs(ny)[:, None] + S * (1 - np.abs(ny))[:, None], seed, half, ends) * relief
    hollow = np.zeros_like(X) if cut is None else cut(X, Z)
    e = d - hollow
    up = crest * smooth(1.5, 2.9, Z) * (1 - smooth(half - 0.34, half - 0.02, np.abs(X))) * (1 + 0.5 * np.sin(X * 9 + seed * 2))  # how far this one breaks off above or below its neighbours
    P = np.dstack([X, y[:, None] + ny[:, None] * e, z[:, None] + nz[:, None] * e + up])
    tone = np.clip(0.95 + d * 3.2 / max(relief, 0.3), 0.35, 1.5) * (1 - 0.75 * smooth(0.02, 0.2, hollow)) * (0.62 + 0.38 * smooth(foot, foot + 0.9, Z)) * tone
    grid(p, 'cave', P, ROCK * 1.5 * tone[..., None])


def lump(p, at, size, seed, n=(16, 11), rough_=0.16, slot='cave', col=None, sharp=1.0, flat=0.0):
    """A boulder or, `sharp` over 1, a tooth of dripstone: a ball drawn out and broken. `flat`: how much of its foot is cut."""
    u, v = np.meshgrid(np.linspace(0, 2 * PI, n[0], endpoint=False), np.linspace(0.02, PI - 0.02, n[1])); v = v[::-1]
    d = np.dstack([np.sin(v) * np.cos(u), np.sin(v) * np.sin(u), np.cos(v)])
    k = 1 + rough_ * (noise3(d.reshape(-1, 3) * 1.6 + seed * 9.1, 1.0, 1) + 0.45 * noise3(d.reshape(-1, 3) * 4.3 + seed, 1.0, 2)).reshape(u.shape)
    q = d * k[..., None] * 0.5; h = q[..., 2] + 0.5
    if sharp != 1: r = np.clip(1 - h, 0.03, 1) ** (1 / sharp) * 1.5 + 0.06; q[..., :2] = d[..., :2] / (np.sin(v)[..., None] + 0.05) * 0.5 * (r * k)[..., None]
    q[..., 2] = np.maximum(q[..., 2], -0.5 + flat)
    shade = np.clip(0.75 + (k - 1) * 1.6, 0.4, 1.4) * (0.6 + 0.5 * np.clip(h, 0, 1))
    grid(p, slot, q * np.array(size) + np.array(at), (ROCK * 1.5 if col is None else np.array(col)) * shade[..., None], closed=True)


def lathe(p, slot, at, profile, col, n=20, turn=0.0):
    """Turned about the vertical: profile of (radius, height), from the foot up."""
    a = np.linspace(0, 2 * PI, n, endpoint=False) + turn; pr = np.array(profile, float)
    P = np.dstack([pr[:, :1] * np.cos(a), pr[:, :1] * np.sin(a), np.repeat(pr[:, 1:2], n, 1)]) + np.array(at)
    grid(p, slot, P, col, closed=True)


def tube(p, slot, pts, radius, col, n=6):
    """A cord along points, its radius running from first to last of `radius`."""
    pts = np.array(pts, float); r = np.interp(np.linspace(0, 1, len(pts)), np.linspace(0, 1, len(np.atleast_1d(radius))), np.atleast_1d(radius))
    d = np.gradient(pts, axis=0); d /= np.linalg.norm(d, axis=1)[:, None] + 1e-9
    a = np.cross(d, np.where(np.abs(d[:, 2:3]) < 0.9, (0, 0, 1.0), (1.0, 0, 0))); a /= np.linalg.norm(a, axis=1)[:, None]; b = np.cross(d, a)
    t = np.linspace(0, 2 * PI, n, endpoint=False)
    P = pts[:, None] + r[:, None, None] * (a[:, None] * np.cos(t)[None, :, None] + b[:, None] * np.sin(t)[None, :, None])
    grid(p, slot, P, col, closed=True)


def halo(p, at, r, w, col, u=(1, 0, 0), v=(0, 1, 0), start=0.0, end=2 * PI, n=28, slot='glow'):
    """A flat ring let into a face: `u` and `v` span it, counter-clockwise from its front."""
    a = np.linspace(start, end, n + 1); u, v = np.array(u, float), np.array(v, float)
    P = np.stack([np.array(at) + (np.cos(a)[:, None] * u + np.sin(a)[:, None] * v) * k for k in (r - w / 2, r + w / 2)], 1)
    grid(p, slot, P, col)


def stroke(p, a, b, w, col, out=(0, 0, 1), slot='glow'):
    """A straight cut of light between two points of a face whose front is `out`."""
    a, b, out = (np.array(v, float) for v in (a, b, out)); s = np.cross(out, b - a); s *= w / 2 / np.linalg.norm(s)
    p.sheet((a - s, b - s, b + s, a + s), ((0, 0),) * 4, slot, col=col)


def skull(p, at, w, turn=0.0, tilt=0.0):
    """A skull a hand wide: vault, face and the dark of its sockets."""
    x, y, z = at; c, s = math.cos(turn), math.sin(turn); to = lambda a, b, h: (x + (a * c - b * s) * w, y + (a * s + b * c) * w, z + h * w)
    lump(p, to(0, 0.10, 0.52), (w * 0.82, w * 1.02, w * 0.80), 1, (12, 8), 0.03, 'plain', BONE); lump(p, to(0, -0.26, 0.26), (w * 0.52, w * 0.42, w * 0.52), 2, (10, 7), 0.05, 'plain', BONE * 0.9)
    for m in (-1, 1): lump(p, to(0.17 * m, -0.38, 0.42), (w * 0.24, w * 0.16, w * 0.24), 3, (8, 6), 0.0, 'plain', (0.015, 0.011, 0.010))
    lump(p, to(0, -0.46, 0.24), (w * 0.10, w * 0.08, w * 0.14), 4, (6, 5), 0.0, 'plain', (0.02, 0.014, 0.012))


# ================================================================== the caves: the same places the masons' walls take
TOP = [(F - 0.03, -0.35), (F, 1.2), (F + 0.02, 2.55), (F + 0.10, 2.92), (-0.02, 3.02), (0.03, 2.8), (0.03, 0.0)]


@piece
def cave_a(p): face(p, TOP, 1, crest=0.30)


@piece
def cave_b(p): face(p, TOP, 2, crest=-0.42)


@piece
def cave_c(p): face(p, TOP, 3, crest=0.62)


@piece
def cave_d(p): face(p, TOP, 4, crest=-0.14)


@piece
def cave_cliff_a(p): face(p, [(E - 0.10, -0.02), (E - 0.10, 1.02)], 5, rows=14, ends=(0, 1), foot=-0.9)


@piece
def cave_cliff_b(p): face(p, [(E - 0.10, -0.02), (E - 0.10, 1.02)], 6, rows=14, ends=(0, 1), foot=-0.9)


@piece
def cave_pier(p):
    """Where faces of rock meet, a column of dripstone and rock closes the corner."""
    u, z = np.meshgrid(np.linspace(0, 2 * PI, 22, endpoint=False), np.r_[np.linspace(-0.3, 2.35, 24), 2.52, 2.6])
    r = np.interp(z, (-0.3, 0.3, 1.4, 2.0, 2.35, 2.52, 2.6), (0.52, 0.43, 0.33, 0.32, 0.27, 0.17, 0.01))
    n = noise3(np.column_stack([np.cos(u).ravel() * 1.6, np.sin(u).ravel() * 1.6, z.ravel() * 0.8]), 1.0, 3).reshape(u.shape); g = noise3(np.column_stack([np.cos(u).ravel() * 6, np.sin(u).ravel() * 6, z.ravel() * 1.3]), 1.0, 5).reshape(u.shape)
    r = r * (1 + 0.16 * n + 0.10 * g)
    grid(p, 'cave', np.dstack([np.cos(u) * r, np.sin(u) * r, z]), ROCK * 1.5 * (np.clip(0.85 + 0.25 * n + 0.3 * g, 0.4, 1.4) * (0.65 + 0.35 * smooth(0, 0.9, z)))[..., None], closed=True)


@piece
def cave_stump(p):
    """One unit of the same below the floor above."""
    u, z = np.meshgrid(np.linspace(0, 2 * PI, 22, endpoint=False), np.linspace(-0.05, 1.05, 9))
    g = noise3(np.column_stack([np.cos(u).ravel() * 3, np.sin(u).ravel() * 3, np.full(u.size, 1.0)]), 1.0, 5).reshape(u.shape)
    r = 0.46 * (1 + 0.14 * g); grid(p, 'cave', np.dstack([np.cos(u) * r, np.sin(u) * r, z]), ROCK * 1.5 * np.clip(0.7 + 0.3 * g, 0.4, 1.2)[..., None], closed=True)


@piece
def cave_lip(p):
    """The broken edge of a ledge, on the line y = -0.5."""
    face(p, [(-0.60, -0.42), (-0.62, -0.10), (-0.52, 0.045), (-0.30, 0.05), (-0.10, 0.012), (0.0, -0.06)], 7, rows=16, relief=0.42, foot=-0.8)
    for x, y, k in ((-0.31, -0.44, 0.2), (0.22, -0.5, 0.15), (0.40, -0.36, 0.1)): lump(p, (x, y, 0.05 + k * 0.2), (k * 1.3, k, k * 0.8), x * 9, (10, 7), 0.22)


@piece
def cave_shore(p):
    """The same at the water: shelves going down into it."""
    face(p, [(-0.98, -0.75), (-0.86, -0.52), (-0.74, -0.44), (-0.66, -0.20), (-0.52, 0.03), (-0.30, 0.045), (-0.05, -0.05)], 8, rows=20, relief=0.5, tone=0.8, foot=-1.4)
    for x, y, z, k in ((-0.34, -0.72, -0.34, 0.26), (0.2, -0.84, -0.46, 0.3), (0.42, -0.6, -0.1, 0.16)): lump(p, (x, y, z), (k * 1.4, k, k * 0.8), x * 7, (10, 7), 0.22, col=ROCK * 1.1)


@piece
def cave_steps(p):
    """Steps worn into the rock: a cell climbs a whole unit toward +y, in five treads no two alike."""
    path = [(-0.53, -0.30), (-0.525, 0.0)]
    for k in range(5): path += [(-0.5 + k * 0.2 - 0.015, (k + 1) * 0.2 - 0.03), (-0.5 + k * 0.2 + 0.025, (k + 1) * 0.2 - 0.004), (-0.5 + (k + 1) * 0.2 - 0.02, (k + 1) * 0.2)]
    face(p, path, 10, cols=21, rows=60, relief=0.20, foot=-1.2, tone=1.12)
    for x, k in ((-0.38, 1), (0.34, 3)): lump(p, (x, -0.42 + k * 0.2, 0.2 + k * 0.2), (0.16, 0.12, 0.09), k, (9, 6), 0.25)


@piece
def dripstone(p):
    """Teeth of dripstone, some grown into one, on the sheet of lime they came from."""
    lump(p, (0, 0, -0.02), (0.96, 0.86, 0.16), 3, (18, 8), 0.12, col=ROCK * 1.7)
    for i, (x, y, w, h) in enumerate(((-0.12, 0.10, 0.34, 1.25), (0.16, 0.18, 0.24, 0.82), (0.24, -0.12, 0.2, 0.5), (-0.28, -0.16, 0.18, 0.42), (0.02, -0.26, 0.13, 0.24), (-0.34, 0.22, 0.14, 0.33))):
        lump(p, (x, y, h / 2 - 0.02), (w, w, h), i * 2.3, (14, 16), 0.10, col=ROCK * (1.75, 1.7, 1.66), sharp=1.5)


@piece
def crystals(p):
    """Salt the seepage has grown, holding a light of its own."""
    r = p.rnd; cyan = np.array((0.30, 0.95, 1.35))
    lump(p, (0, 0, -0.01), (0.78, 0.66, 0.2), 6, (16, 8), 0.24, col=ROCK * 1.4)
    for i in range(11):
        a, d = i * 2.4, 0.085 * math.sqrt(i); h, w = (0.66 - d * 1.25) * r.uniform(0.7, 1.05), r.uniform(0.045, 0.075); lean = np.array((math.cos(a) * d * 1.5, math.sin(a) * d * 1.5, 1.0)); lean /= np.linalg.norm(lean)
        u = np.cross(lean, (0, 1, 0)); u /= np.linalg.norm(u); v = np.cross(lean, u); o = np.array((math.cos(a) * d, math.sin(a) * d, 0.04)); t = np.arange(6) * PI / 3 + a
        rings = [o + lean * h * k + (np.cos(t)[:, None] * u + np.sin(t)[:, None] * v) * w * s for k, s in ((0, 0.9), (0.78, 1.0), (1.0, 0.04))]
        for lo, hi, g0, g1 in ((0, 1, 0.12, 0.62), (1, 2, 0.8, 1.25)):  # faceted: each side its own flat sheet
            for q in range(6): P = np.array([[rings[lo][q], rings[lo][(q + 1) % 6]], [rings[hi][q], rings[hi][(q + 1) % 6]]]); f = 0.65 + 0.35 * math.cos(t[q] * 2 + 1); grid(p, 'glow', P, cyan * f * np.array((g0, g1))[:, None, None] * np.ones((2, 2, 1)))


@piece
def bay_loculi(p):
    """Shelves cut in the cave for those who could pay for no tomb: six places, linen, and a few who have lost theirs."""
    places = [(-0.5, 0.34), (0.5, 0.34), (-0.5, 1.02), (0.5, 1.02), (-0.5, 1.70), (0.5, 1.70)]
    box = lambda x, z, cx, cz: smooth(0.0, 0.07, np.minimum(0.41 - np.abs(x - cx), np.minimum(z - cz + 0.03, cz + 0.44 + 0.05 * np.cos((x - cx) * 3.6) - z)))
    face(p, TOP, 11, cols=57, rows=74, half=1.0, cut=lambda x, z: sum(box(x, z, *q) for q in places) * 0.34)
    r = p.rnd
    for i, (cx, cz) in enumerate(places):
        y = F + 0.13; z = cz - 0.02
        if i in (0, 3, 4):  # still wrapped
            n = 11; t = np.linspace(-0.33, 0.33, n); rr = np.array((0.02, 0.055, 0.07, 0.075, 0.095, 0.10, 0.095, 0.08, 0.055, 0.085, 0.03))
            tube(p, 'plain', np.column_stack([cx + t, np.full(n, y), z + 0.075 + 0 * t]), rr, LINEN * 1.7, 9)
            for k in np.linspace(-0.26, 0.26, 7): w = float(np.interp(k, t, rr)) + 0.002; tube(p, 'plain', [(cx + k + 0.02 * math.sin(a), y + math.cos(a) * w, z + 0.075 + math.sin(a) * w) for a in np.linspace(0, 2 * PI, 9)], (0.005,), LINEN * 0.9, 4)
        elif i == 1:
            for k in range(4): skull(p, (cx - 0.27 + k * 0.18, y - 0.02, z), 0.15, r.uniform(-0.5, 0.5))
        else:
            skull(p, (cx - 0.2, y, z), 0.15, 0.4)
            for k in range(7): a = r.uniform(-0.5, 0.5); q = np.array((cx + r.uniform(-0.02, 0.22), y + r.uniform(-0.03, 0.05), z + 0.02 + k * 0.012)); d = np.array((math.cos(a), math.sin(a) * 0.4, 0)) * 0.12; tube(p, 'plain', (q - d, q, q + d), (0.019, 0.012, 0.019), BONE * r.uniform(0.7, 1.05), 5)
    for x, h in ((-0.09, 0.12), (0.0, 0.07), (0.08, 0.1)): candle(p, x, F - 0.05, 0.98, h)


# ================================================================== the dead
def gisant(p, z):
    """Whoever paid, carved asleep on the lid: head to the left, hands joined, the robe drawn straight to the feet."""
    x, y = np.meshgrid(np.linspace(-0.44, 0.44, 66), np.linspace(-0.20, 0.20, 34))
    dome = lambda cx, cy, rx, ry, h: h * np.sqrt(np.clip(1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2, 0, 1))
    half = np.interp(x, (-0.26, -0.22, -0.05, 0.12, 0.34, 0.42), (0.05, 0.15, 0.135, 0.115, 0.105, 0.075)); body = np.interp(x, (-0.27, -0.2, -0.08, 0.1, 0.36, 0.43), (0.02, 0.085, 0.10, 0.082, 0.068, 0.0))
    robe = body * np.clip(1 - (np.abs(y) / half) ** 2.6, 0, 1) ** 0.5 + 0.007 * np.cos(y * 78 + 3 * x) * (x > -0.02) * (np.abs(y) < half * 0.9)
    h = np.maximum.reduce([robe, 0.045 * smooth(0, 0.03, np.minimum(0.17 - np.abs(y), np.minimum(x + 0.43, -0.23 - x))), 0.04 + dome(-0.33, 0, 0.066, 0.05, 0.085), 0.03 + dome(-0.345, 0, 0.085, 0.075, 0.05),
                           np.where(np.abs(y) < 0.10, 0.07 + dome(-0.09, 0, 0.075, 0.022, 0.085), 0), 0.06 + dome(-0.12, 0.09, 0.09, 0.03, 0.05), 0.06 + dome(-0.12, -0.09, 0.09, 0.03, 0.05), 0.02 + dome(0.405, 0.045, 0.03, 0.03, 0.10), 0.02 + dome(0.405, -0.045, 0.03, 0.03, 0.10)])
    h = h * (np.abs(y) < 0.19) * (np.abs(x) < 0.43)
    gx, gy = np.gradient(h, axis=1), np.gradient(h, axis=0); dip = sum(np.roll(h, s, a) for s, a in ((3, 0), (-3, 0), (3, 1), (-3, 1))) / 4 - h  # grime where the chisel went in, bare stone where hands have been
    worn = 0.92 + 0.10 * noise3(np.column_stack([x.ravel() * 9, y.ravel() * 9, x.ravel() * 0]), 1.0, 4).reshape(x.shape)
    grid(p, 'plain', np.dstack([x, y, z + h]), np.array((0.60, 0.53, 0.42)) * np.clip(0.80 - dip * 16 - 1.6 * np.hypot(gx, gy), 0.22, 1.25)[..., None] * worn[..., None])


def tomb(p, open_):
    for t in (0, PI): p.row('plinth', -0.47, 0.47, 0.09, -0.27, 0.12, 0.18, turn=t, length=0.47); p.row('frieze_arch', -0.43, 0.43, 0.32, -0.225, 0.10, 0.28, turn=t, length=0.86, tint=PALE * 1.25)
    for s in (-1, 1): p.put('block', (0.42 * s, 0, 0.27), (0.12, 0.42, 0.52), tint=PALE * 0.9); p.put('plinth', (0.47 * s, 0, 0.09), (0.60, 0.10, 0.18), turn=PI / 2 * s)
    p.box((0, 0, 0.12), (0.8, 0.40, 0.2), MORTAR)
    for t in (0, PI): p.row('string', -0.48, 0.48, 0.50, -0.25, 0.13, 0.09, turn=t, length=0.48, tint=PALE)
    if not open_:
        p.box((0, 0, 0.35), (0.76, 0.36, 0.34), MORTAR); p.put('slab_1', (0, 0, 0.585), (1.0, 0.60, 0.10), tint=PALE); gisant(p, 0.63); return
    p.box((0, 0, 0.235), (0.74, 0.35, 0.02), (0.02, 0.016, 0.014))
    x, y = np.meshgrid(np.linspace(-0.36, 0.36, 26), np.linspace(-0.17, 0.17, 12)); fold = noise3(np.column_stack([x.ravel() * 7, y.ravel() * 11, x.ravel() * 0]), 1.0, 2).reshape(x.shape)
    grid(p, 'plain', np.dstack([x, y, 0.30 + 0.035 * fold + 0.05 * np.exp(-(y / 0.09) ** 2) * (x < 0.2)]), LINEN * np.clip(0.8 + 0.5 * fold, 0.3, 1.3)[..., None])  # the shroud, thrown back
    # its lid has been pushed off from inside
    q = type(p)('lid', seed=2); q.put('slab_1', (0, 0, 0), (1.0, 0.60, 0.10), tint=PALE); gisant(q, 0.045)
    a, b = 0.95, 0.22; m = np.array([[math.cos(b), -math.sin(b), 0], [math.sin(b), math.cos(b), 0], [0, 0, 1]]) @ np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])
    for slot, ps in q.parts.items():
        for pos, nrm, uv, tri, col in ps: p.add(slot, pos @ m.T + np.float32((0.03, 0.44, 0.27)), nrm @ m.T, uv, tri, col)
    for x, y, k in ((-0.36, -0.42, 0.13), (0.2, -0.40, 0.09), (0.44, -0.36, 0.11)): p.put(f'rubble_{int(k * 100) % 3}', (x, y, k * 0.3), (k * 1.3, k, k * 0.7), turn=x * 9, jitter=0.3)


@piece
def tomb_closed(p): tomb(p, False)


@piece
def tomb_open(p): tomb(p, True)


@piece
def ossuary(p):
    """Skulls and long bones stacked by someone who had time."""
    r = p.rnd
    for k in range(4):
        for i in range(7 - k): q = np.array((-0.36 + (i + k / 2) * 0.12, 0.30 - k * 0.012, 0.05 + k * 0.085)); d = np.array((0, 0.17, 0)); tube(p, 'plain', (q - d, q - d * 0.8, q + d * 0.8, q + d), (0.036, 0.022, 0.022, 0.036), BONE * r.uniform(0.6, 1.0), 6)
    for x, y, z in ((-0.3, 0.02, 0), (-0.12, 0.05, 0), (0.07, 0.0, 0), (0.26, 0.04, 0), (-0.2, 0.05, 0.13), (0.0, 0.07, 0.135), (0.18, 0.05, 0.13), (-0.08, 0.08, 0.26), (0.1, 0.09, 0.26)): skull(p, (x, y, z), 0.17, r.uniform(-0.5, 0.5))
    for x, y, a in ((0.36, -0.26, 0.5), (-0.36, -0.28, -0.4)): d = np.array((math.cos(a), math.sin(a), 0)) * 0.13; q = np.array((x, y, 0.022)); tube(p, 'plain', (q - d, q - d * 0.8, q + d * 0.8, q + d), (0.03, 0.018, 0.018, 0.03), BONE * 0.8, 6)


# ================================================================== the seals
def seal(p, open_):
    """A low stone that has always been there, on a foot the masons gave it; its lines burn until someone answers it."""
    for i in range(8): a = i * PI / 4 + PI / 8; p.put(p.pick(0.4), (math.cos(a) * 0.36, math.sin(a) * 0.36, 0.055), (0.36, 0.22, 0.13), turn=a + PI / 2, tint=PALE * 0.9)
    p.box((0, 0, 0.05), (0.6, 0.6, 0.1), MORTAR)
    def slab(z0, z1, w0, w1, tilt=(0, 0), off=(0, 0), seed=3):
        """A tapering four-sided stone, rough as split."""
        t, z = np.meshgrid(np.linspace(0, 4, 36, endpoint=False), np.r_[np.linspace(z0, z1, 13), z1 + 0.012, z1 + 0.014]); i, f = np.floor(t), t - np.floor(t)
        a = i * PI / 2 - PI / 4; ca, sa = np.cos(a), np.sin(a); b = a + PI / 2; x, y = ca * (1 - f) + np.cos(b) * f, sa * (1 - f) + np.sin(b) * f
        w = np.interp(z, (z0, z1), (w0, w1)); w[-2] *= 0.86; w[-1] = 0.001
        n = noise3(np.column_stack([x.ravel() * 3.2, y.ravel() * 3.2, z.ravel() * 3.5]), 1.0, seed).reshape(x.shape); g = noise3(np.column_stack([x.ravel() * 11, y.ravel() * 11, z.ravel() * 11]), 1.0, 6).reshape(x.shape)
        k = w * 0.7071 * 1.414 * (1 + 0.05 * n * (z < z1) + 0.018 * g * (z < z1))
        P = np.dstack([x * k + off[0] + (z - z0) * tilt[0], y * k + off[1] + (z - z0) * tilt[1], z + 0.012 * n * (z >= z1)])
        grid(p, 'cave', P, np.array((0.62, 0.62, 0.72)) * 1.5 * np.clip(0.85 + 0.3 * n + 0.2 * g, 0.4, 1.4)[..., None], closed=True)
    light = np.array((0.045, 0.04, 0.06)) if open_ else VIOLET; slot = 'plain' if open_ else 'glow'; w = 0.022
    if open_: slab(0.1, 0.46, 0.34, 0.295); slab(0.47, 0.80, 0.29, 0.235, (0.16, 0.1), (0.035, 0.02)); [p.put(f'rubble_{i % 3}', (math.cos(i * 2.2) * 0.44, math.sin(i * 2.2) * 0.44, 0.03), np.array((0.12, 0.1, 0.07)) * (0.7 + 0.1 * i), jitter=0.4) for i in range(5)]
    else: slab(0.1, 0.80, 0.34, 0.235)
    for q in range(4):  # on each side a ring, the stroke that crosses it and three marks under it
        a = q * PI / 2; o = np.array((math.sin(a), -math.cos(a), 0)); u = np.array((math.cos(a), math.sin(a), 0)); lean = lambda z: o * (np.interp(z, (0.1, 0.8), (0.34, 0.235)) * 1.045 + 0.012); up = np.array((0, 0, 1.0)) - o * 0.15
        if open_ and q % 2: continue
        halo(p, lean(0.36) + (0, 0, 0.36), 0.13, w, light, u, up, slot=slot); halo(p, lean(0.36) + (0, 0, 0.36), 0.075, w * 0.7, light, u, up, 0.6, 4.6, 18, slot)
        if not open_:
            stroke(p, lean(0.50) + (0, 0, 0.50), lean(0.74) + (0, 0, 0.74), w, light, o)
            for m in (-1, 1): stroke(p, lean(0.60) + (0, 0, 0.60), lean(0.68) + (0, 0, 0.68) + u * 0.075 * m, w * 0.8, light, o)
        for m in (-1, 0, 1): stroke(p, lean(0.17) + (0, 0, 0.17) + u * 0.09 * m, lean(0.21) + (0, 0, 0.21) + u * 0.09 * m, w, light, o, slot)
    if not open_:
        halo(p, (0, 0, 0.834), 0.135, 0.022, light); halo(p, (0, 0, 0.834), 0.06, 0.018, light); [stroke(p, (math.cos(t) * 0.06, math.sin(t) * 0.06, 0.834), (math.cos(t) * 0.125, math.sin(t) * 0.125, 0.834), 0.016, light) for t in np.arange(6) * PI / 3]
        halo(p, (0, 0, 0.128), 0.405, 0.02, light * 0.8, n=40)


@piece
def seal_closed(p): seal(p, False)


@piece
def seal_open(p): seal(p, True)


# ================================================================== the sanctuary
def chalice(p, at, k=1.0, full=True):
    prof = [(0.105, 0), (0.108, 0.012), (0.085, 0.024), (0.034, 0.045), (0.022, 0.075), (0.040, 0.10), (0.042, 0.115), (0.022, 0.135), (0.026, 0.155), (0.075, 0.185), (0.112, 0.235), (0.124, 0.30), (0.120, 0.345), (0.127, 0.355), (0.116, 0.355), (0.108, 0.31), (0.0005, 0.31)]
    lathe(p, 'brass', at, np.array(prof) * k, GOLD * 1.35, 22)
    x, y, z = at
    for a in np.arange(6) * PI / 3: lump(p, (x + math.cos(a) * 0.043 * k, y + math.sin(a) * 0.043 * k, z + 0.107 * k), (0.02 * k, 0.02 * k, 0.026 * k), 1, (7, 5), 0, 'glow', CRIMSON * 0.7)
    if full: lathe(p, 'glow', at, [(0.114 * k, 0.336 * k), (0.07 * k, 0.341 * k), (0.0005, 0.342 * k)], CRIMSON)


@piece
def rite_altar(p):
    """Three cells wide with its step: a table of dark stone, channels cut in it for what is poured, and the chalice they feed."""
    for z, w, d in ((0.06, 2.5, 1.0), (0.17, 2.2, 0.82)):
        for t in (0, PI): p.row(('tread_0', 'tread_2'), -w / 2, w / 2, z, -d / 2 + 0.12, 0.26, 0.12, turn=t, length=0.6, tint=0.8)
        for s in (-1, 1): p.put('tread_1', (s * (w / 2 - 0.13), 0, z), (d - 0.5, 0.26, 0.12), turn=PI / 2, tint=0.8)
        p.box((0, 0, z - 0.01), (w - 0.3, d - 0.3, 0.1), MORTAR)
    p.box((0, 0, 0.53), (1.66, 0.42, 0.6), MORTAR)
    for t in (0, PI):
        p.row('plinth', -0.92, 0.92, 0.32, -0.27, 0.16, 0.18, turn=t, tint=0.75); p.row('frieze_arch', -0.88, 0.88, 0.58, -0.24, 0.10, 0.36, turn=t, length=0.58, tint=np.array((1.0, 0.82, 0.80)))
        p.row('cornice', -0.96, 0.96, 0.82, -0.27, 0.18, 0.13, turn=t, tint=0.85)
    for s in (-1, 1): p.put('block', (0.88 * s, 0, 0.55), (0.14, 0.46, 0.56), tint=0.8)
    p.row(('slab_1', 'tread_2', 'slab_1'), -1.02, 1.02, 0.93, 0, 0.72, 0.12, length=0.68, tint=np.array((0.75, 0.62, 0.62)))
    x = np.linspace(-0.92, 0.92, 34)
    for y in (-0.2, 0.2): tube(p, 'blood', np.column_stack([x, y * (0.55 + 0.45 * np.cos(x * 1.4)) + 0.012 * np.sin(x * 17), np.full(34, 0.990)]), (0.009, 0.02, 0.009), GORE, 6)
    for i, (cx, l) in enumerate(((-0.55, 0.42), (-0.13, 0.62), (0.06, 0.74), (0.33, 0.36), (0.72, 0.52))):  # it has run over the edge for years
        z = np.linspace(0.99, 0.99 - l, 12); y = -0.375 - 0.02 * np.sin(np.linspace(0, PI, 12)); tube(p, 'blood', np.column_stack([cx + 0.012 * np.sin(z * 19 + i), np.where(z > 0.86, y, -0.375 + np.clip(0.88 - z, 0, 0.06) * 0.8), z]), (0.024, 0.014, 0.010, 0.017), GORE, 6)
    lathe(p, 'blood', (0, 0, 0), [(0.30, 0.988), (0.29, 0.996), (0.0005, 0.997)], GORE, 26)
    chalice(p, (0, 0, 0.99), 1.35)
    for i, (cx, cy, h) in enumerate(((-0.86, 0.14, 0.26), (-0.76, 0.24, 0.16), (-0.9, -0.05, 0.13), (-0.68, 0.10, 0.09), (0.86, 0.16, 0.22), (0.74, 0.22, 0.28), (0.9, -0.02, 0.1), (0.67, 0.08, 0.14))): candle(p, cx, cy, 0.985, h, 0.024)


@piece
def rite_ring(p):
    """The figure on the dais: channels cut through the paving and never dry."""
    z = 0.016
    halo(p, (0, 0, z), 1.36, 0.045, CRIMSON * 0.42, n=72); halo(p, (0, 0, z), 1.22, 0.018, CRIMSON * 0.42, n=72); halo(p, (0, 0, z), 0.46, 0.03, CRIMSON * 0.42, n=40)
    at = lambda a, r: (math.cos(a) * r, math.sin(a) * r, z)
    for k in range(7):  # seven points, joined three by three: no one has ever found where it begins
        a, b = PI / 2 + k * 2 * PI / 7, PI / 2 + (k + 3) * 2 * PI / 7; stroke(p, at(a, 1.21), at(b, 1.21), 0.022, CRIMSON * 0.34); halo(p, at(a, 1.29), 0.075, 0.018, CRIMSON * 0.5, n=16)
    for k in range(28): a = k * 2 * PI / 28; stroke(p, at(a, 1.255), at(a + 0.05 * (-1) ** k, 1.325), 0.016, CRIMSON * 0.4)


@piece
def censer(p):
    """A tripod with the thurible hung in it, still smoking."""
    for i in range(3): a = i * 2 * PI / 3 + PI / 2; c, s = math.cos(a), math.sin(a); timber(p, 'bar', (c * 0.30, s * 0.30, 0), (c * 0.03, s * 0.03, 1.36), 0.035, 0.035); p.put('boss', (c * 0.30, s * 0.30, 0.02), (0.09, 0.09, 0.05))
    p.put('hoop', (0, 0, 0.34), (0.50, 0.50, 0.035)); p.put('boss', (0, 0, 1.38), (0.12, 0.12, 0.10))
    for a in np.arange(3) * 2 * PI / 3: tube(p, 'brass', [(0, 0, 1.34), (math.cos(a) * 0.05, math.sin(a) * 0.05, 1.05), (math.cos(a) * 0.125, math.sin(a) * 0.125, 0.78)], (0.008,), GOLD * 0.8, 5)
    lathe(p, 'brass', (0, 0, 0.52), [(0.05, 0), (0.06, 0.02), (0.03, 0.05), (0.09, 0.08), (0.145, 0.15), (0.15, 0.22), (0.135, 0.25)], GOLD, 18)
    lathe(p, 'glow', (0, 0, 0.52), [(0.132, 0.235), (0.07, 0.255), (0.0005, 0.26)], np.array(EMBER) * 0.8, 14)
    lathe(p, 'brass', (0, 0, 0.90), [(0.13, 0), (0.12, 0.05), (0.075, 0.10), (0.03, 0.13), (0.035, 0.16), (0.0005, 0.19)], GOLD, 18)


@piece
def votives(p):
    """Candles set on the floor by people who came down with one each."""
    r = p.rnd
    lump(p, (0, 0, 0.0), (0.82, 0.66, 0.05), 2, (20, 7), 0.16, 'plain', (0.44, 0.38, 0.28))
    for i in range(15): a = i * 2.4; d = 0.075 * math.sqrt(i); candle(p, math.cos(a) * d * 1.15, math.sin(a) * d * 0.95, 0.015, 0.06 + r.uniform(0, 0.15) * (1.25 - d * 2), 0.022 + r.uniform(0, 0.008))


def filaments(p, seed, n):
    """What the rite has let grow: it follows the joints of the floor, looking for the way down."""
    r = np.random.default_rng(seed)
    def run(q, a, w, left):
        pts = [q]
        while left > 0:
            a += r.normal(0, 0.42); q = q + np.array((math.cos(a), math.sin(a), 0)) * 0.055; left -= 1
            if np.abs(q[:2]).max() > 0.72: break
            pts.append(np.array((q[0], q[1], 0.012 + w * 0.6 + 0.01 * r.random())))
            if left > 4 and r.random() < 0.16: run(pts[-1], a + r.choice((-1, 1)) * r.uniform(0.5, 1.1), w * 0.62, int(left * 0.7))
        if len(pts) > 2: tube(p, 'blood', pts, (w, w * 0.8, w * 0.22), GORE * r.uniform(0.8, 1.7), 5)
    for i in range(n): run(np.array((r.normal(0, 0.05), r.normal(0, 0.05), 0.02)), i * 2 * PI / n + r.normal(0, 0.3), r.uniform(0.014, 0.026), 17)
    lump(p, (0, 0, 0.012), (0.2, 0.17, 0.07), seed, (12, 7), 0.2, 'blood', GORE * 1.2)


@piece
def blood_roots(p): filaments(p, 4, 7)


@piece
def blood_roots_b(p): filaments(p, 21, 5)


@piece
def bay_chains(p):
    """Rings let into the wall, and what hangs from them."""
    half_wall(p, -1, 1, frieze='frieze_leaf')
    r = p.rnd
    for x, z, l in ((-0.72, 2.3, 1.3), (-0.30, 2.42, 1.75), (0.06, 2.36, 0.9), (0.42, 2.42, 1.55), (0.76, 2.28, 1.1)):
        p.put('plate', (x, F - 0.02, z + 0.04), (0.13, 0.03, 0.13)); n = int(l / 0.068)
        for i in range(n): p.put('hoop', (x + 0.012 * math.sin(i * 0.7 + x * 9), F - 0.055, z - i * 0.068), (0.055, 0.092, 0.017), tilt=(PI / 2, 0) if i % 2 else (0, PI / 2), turn=0, jitter=0.12)
        if l > 1.5: p.put('hoop', (x, F - 0.06, z - n * 0.068 - 0.05), (0.17, 0.17, 0.03), tilt=(PI / 2, 0))
    for sg in (-1, 1): candle(p, 0.9 * sg, F - 0.1, 0.32, 0.1)


# ================================================================== the door
def pointed(p, z, r, thick, face_, depth, over, tint):
    p.arch(0, z, r, thick, face_, depth, tint=tint, pointed=over)


@piece
def portal_1g(p):
    """The great door's own front, on both sides of the wall: two orders of shafts and pointed arches about a doorway one cell wide, under a gable."""
    z, over = 1.72, 0.26
    for t, s in ((0, 1), (PI, -1)):
        q = type(p)('side', seed=3 + (s > 0))
        for k, (r, y, d) in enumerate(((0.47, -0.30, 0.30), (0.70, -0.42, 0.30), (0.93, -0.54, 0.30))):
            q.arch(0, z, r, 0.21, y, d, tint=PALE * (1.0 - 0.06 * k), pointed=over)
            for sg in (-1, 1):
                q.shaftwork(sg * (r + 0.10), y + 0.17, 0, z, 0.22, tint=1.0 - 0.05 * k); q.put('ring', (sg * (r + 0.10), y - 0.0, 0.12), (0.30, 0.26, 0.2), tint=PALE); q.put('block', (sg * (r + 0.10), y + 0.12, z - 0.07), (0.30, 0.34, 0.14), tint=PALE)
        a = math.atan2(1.55, 1.22)  # the gable, its two rakes and the finial
        if s > 0:
            for sg in (-1, 1):
                for i in range(5): f = (i + 0.5) / 5; q.put('slab_1', (sg * 1.24 * (1 - f), 0, z + 0.52 + 1.68 * f), (0.46, 1.24, 0.17), basis=np.array([[math.cos(sg * a), 0, math.sin(sg * a)], [0, 1, 0], [-math.sin(sg * a), 0, math.cos(sg * a)]]), tint=PALE)
        q.put('finial', (0, -0.44, z + 2.44), (0.26, 0.26, 0.6), tint=PALE)
        q.leaf(-1.1, 1.1, z + 0.4, z + 2.1, -0.36, depth=0.2, tooth=0, top=lambda x: z + 0.44 + 1.62 * (1 - abs(x) / 1.2), hole=lambda lo, hi: (0, max(0.0, math.sqrt(max((0.93 + over + 0.1) ** 2 - max(lo - z, 0) ** 2, 0)) - over)))
        c, sn = math.cos(t), math.sin(t); m = np.array([[c, -sn, 0], [sn, c, 0], [0, 0, 1]])
        for slot, ps in q.parts.items():
            for pos, nrm, uv, tri, col in ps: p.add(slot, pos @ m.T, nrm @ m.T, uv, tri, col)
    for sg in (-1, 1): p.put('block', (sg * 1.09, 0, z + 0.26), (0.18, 0.70, 0.46), tint=PALE * 0.8); p.put('block', (sg * 1.09, 0, z + 0.62), (0.18, 0.70, 0.28), tint=PALE * 0.72)
    for i in range(1, 7): x = -1.05 + 0.3 * i; low = z + math.sqrt(max((0.93 + over) ** 2 - (abs(x) + over) ** 2, 0)); hi = z + 0.4 + 1.62 * (1 - abs(x) / 1.2); (hi > low + 0.05) and p.box((x, 0, (low + hi) / 2), (0.3, 0.62, hi - low), PALE * 0.32)


def leaf_(p, left):
    """One leaf of the door in its own place, hinge at x = 0, running to +x."""
    w, h = 0.455, 2.16
    for i in range(3): timber(p, plank(p), (0.076 + i * 0.151, 0, 0.02), (0.076 + i * 0.151, 0, h - (0.30 if (i == 0) == left else 0.12 * i if left else 0.12 * (2 - i))), 0.149, 0.07, tint=0.85)
    for z in (0.24, 1.0, 1.72):
        for y in (-0.045, 0.045): timber(p, 'strap', (0.01, y, z), (w - 0.01, y, z), 0.085, 0.02); [p.put('boss', (x, y * 1.3, z), (0.045, 0.045, 0.03), tilt=(PI / 2 if y < 0 else -PI / 2, 0)) for x in (0.07, 0.22, 0.37)]


LOCKS = ((0, 1.76), (-0.17, 1.30), (0.17, 1.30))


def door(p, held):
    """`held`: how many of its three locks still are; none, and it stands open."""
    for sg in (-1, 1):
        q = type(p)('leaf', seed=5 + sg); leaf_(q, sg < 0)
        a = 0.0 if held else -1.25  # they swing away to +y, into the sanctuary
        c, s = math.cos(a), math.sin(a)
        for slot, ps in q.parts.items():
            for pos, nrm, uv, tri, col in ps:
                x, y = pos[:, 0] * c + pos[:, 1] * s, -pos[:, 0] * s + pos[:, 1] * c; nx, ny = nrm[:, 0] * c + nrm[:, 1] * s, -nrm[:, 0] * s + nrm[:, 1] * c
                P, N = np.column_stack([-0.46 + x, y, pos[:, 2]]), np.column_stack([nx, ny, nrm[:, 2]])
                if sg > 0: P[:, 0] *= -1; N[:, 0] *= -1; tri = tri[:, ::-1]
                p.add(slot, P, N, uv, tri, col)
    if not held: return
    for i, (x, z) in enumerate(LOCKS):
        on = i < held; col = VIOLET if on else np.array((0.05, 0.045, 0.06)); slot = 'glow' if on else 'plain'
        for t, v in ((1, -0.075), (-1, 0.075)):
            p.put('plate', (x * t, v, z), (0.25, 0.04, 0.25), turn=0 if t > 0 else PI, tilt=(0, PI / 4)); u = (t, 0, 0)
            halo(p, (x * t, v * 1.36, z), 0.095, 0.02, col, u, (0, 0, 1), slot=slot); halo(p, (x * t, v * 1.36, z), 0.05, 0.016, col, u, (0, 0, 1), 0.6, 4.6, 16, slot); [stroke(p, (x * t + m * 0.03, v * 1.36, z - 0.155), (x * t + m * 0.03, v * 1.36, z - 0.115), 0.012, col, (0, -t, 0), slot) for m in (-1, 0, 1)]


@piece
def sealed_3(p): door(p, 3)


@piece
def sealed_2(p): door(p, 2)


@piece
def sealed_1(p): door(p, 1)


@piece
def sealed_open(p): door(p, 0)
