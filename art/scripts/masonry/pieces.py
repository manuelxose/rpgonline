"""The masonry kit: walls, bays, arches, piers, stairs, terraces and the canal's works, laid with the stone bank (stones.py).

    pnpm blender art/scripts/masonry/pieces.py [piece ...] [--sheet]

Each piece becomes assets/models/environment/mason_<piece>.glb and all of them art/blender/masonry/kit.blend. The game places
them from the map alone (render/art/vault.ts). Units are cells; front is -y here, +z there; the origin is on the floor.

Walls are thin: a wall cell carries a half wall (front leaf, half the core, half the coping) for each room it faces, and a pier
wherever walls meet, end or run long. Odd courses overrun to the right so the bond runs on from piece to piece. H = 3.1.
"""
import json
import math
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from lay import MODELS, Piece, load_banks, materials
from sculpt import BLENDS, ROOT, fresh

H, F, PI = 3.1, -0.24, math.pi
MORTAR, HOLLOW, FIRE, WATER = (0.10, 0.085, 0.07), (0.012, 0.012, 0.014), (1.0, 0.55, 0.16), (0.10, 0.85, 0.72)
PALE, DIM, WET, SOOT = np.array((1.2, 1.12, 0.99)), 0.62, (0.62, 0.70, 0.62), 0.72
BOOKS = json.loads((Path(__file__).parent / 'books.json').read_text())
KIT = {}
TONES = {'retain': (0.78, 0.84, 0.88), 'buttress': (0.84, 0.88, 0.9), 'tunnel': (0.8, 0.86, 0.9), 'arcade': (0.8, 0.86, 0.9), 'spout': (0.84, 0.88, 0.9), 'undercroft': (0.80, 0.85, 0.89), 'weir': (0.8, 0.86, 0.9), 'steps': (0.84, 0.86, 0.88), 'pillar': (1.06, 1.05, 1.03)}


def piece(fn):
    KIT[fn.__name__] = fn
    return fn


def round_hole(cx, z, r, sill=0.0, ring=0.16):
    """Half width of a round-headed opening for a course between two heights; stones run on behind half the arch ring."""
    def at(a, b):
        if b <= sill + 0.05: return cx, 0
        m = max(a, z)
        return cx, r + 0.02 if b <= z + 0.1 else math.sqrt(max((r + ring) ** 2 - (m - z) ** 2, 0))
    return at


def head(p, x0, x1, frieze=None):
    """What crowns a wall, and is left as a parapet when it sinks: moulding, cornice and coping."""
    if frieze: p.row(frieze, x0, x1, 2.60, F + 0.05, 0.16, 0.24, length=1.0, tint=PALE * 1.5)
    p.row('cornice', x0, x1, 2.84, F + 0.07, 0.30, 0.25, tint=1.04)
    p.row(('slab_1', 'tread_2', 'tread_0'), x0, x1, 3.03, -0.155, 0.36, 0.14, length=0.75, tint=PALE * SOOT)


def half_wall(p, x0=-0.5, x1=0.5, hole=None, top=None, frieze=None, sill=0.0):
    p.box(((x0 + x1) / 2 + 0.065, -0.04, 1.45), (x1 - x0 - 0.21, 0.08, 2.9), MORTAR)
    p.box(((x0 + x1) / 2, -0.012, 1.45), (x1 - x0, 0.02, 2.9), MORTAR)  # closed behind; the core is kept back from both ends, where the courses are toothed
    p.row('plinth', x0, x1, 0.15, F + 0.07, 0.30, 0.30, tint=0.94)
    p.leaf(x0, x1, 0.3, 2.46 if frieze else 2.72, F, hole=hole, top=top)
    if top is None: head(p, x0, x1, frieze)


def capital(p, at, size, turn=0.0, tint=PALE):
    """A cushion under a square abacus; the big ones have a crocket at each corner. Plain, as the order's rule asked."""
    (x, y, z), (w, d, h) = at, size
    p.put('ring', (x, y, z - h * 0.40), (w * 0.66, d * 0.66, h * 0.18), tint=tint, jitter=0.002)
    p.put('ring', (x, y, z - h * 0.06), (w * 0.9, d * 0.9, h * 0.54), tilt=(PI, 0), tint=tint, jitter=0.002)
    p.put('block', (x, y, z + h * 0.35), (w, d, h * 0.28), turn=turn, tint=tint, jitter=0.002)
    if w > 0.55:
        for i in range(4):
            a = turn + PI / 4 + i * PI / 2
            p.put('finial', (x + math.cos(a) * w * 0.47, y + math.sin(a) * d * 0.47, z - h * 0.04), (w * 0.2, w * 0.2, h * 0.62), tilt=(PI, 0), tint=tint, jitter=0.02)


def shafts(p, xs, z0, z1, y, cap=0.24, base=0.14, w=0.15, tint=1.06):
    """Slim engaged shafts with their base and leaf capital, as jambs of a bay."""
    for x in xs:
        p.put('ring', (x, y, z0 + base / 2), (w * 1.9, w * 1.9, base), tint=tint, jitter=0.002)
        n = max(1, round((z1 - z0 - cap - base) / 0.62)); h = (z1 - z0 - cap - base) / n
        for i in range(n): p.put('shaft', (x, y, z0 + base + (i + 0.5) * h), (w, w, h - 0.004), tint=tint, jitter=0.002)
        capital(p, (x, y, z1 - cap / 2), (w * 2.1, w * 2.1, cap))


def books(p, x0, x1, z, y, height=0.3, full=0.86, depth=0.17):
    """A shelf of bound books: painted spines, leaning, lying or gone."""
    r, x = p.rnd, x0
    while x < x1 - 0.03:
        if r.random() > full: x += r.uniform(0.05, 0.16); continue
        if r.random() < 0.09 and x < x1 - 0.24:  # a pile on its side
            zz = z
            for _ in range(r.integers(2, 5)):
                w, h, t = r.uniform(0.17, 0.22), r.uniform(0.03, 0.055), r.normal(0, 0.12)
                p.box((x + 0.11, y + depth / 2, zz + h / 2), (w, depth * 0.95, h), LEATHER[r.integers(len(LEATHER))], turn=t); zz += h
            x += 0.24; continue
        row = BOOKS[r.integers(len(BOOKS))]; i = r.integers(len(row['u'])); k = r.uniform(0.62, 1.0)
        for u0, u1 in row['u'][i:i + r.integers(2, 6)]:
            w = max((u1 - u0) * 1.05, 0.03); hh = height * min(1, k * r.uniform(0.9, 1.08)); d = r.uniform(0, 0.03)
            if x + w > x1: break
            lean = r.normal(0, 0.025)
            uv = lambda u, v: ((1024 + 1024 * u) / 2048, 1 - (683 - 683 * v) / 2048)
            v0, v1 = row['v']
            a, b = np.array((x, y + d, z)), np.array((x + w, y + d, z)); up = np.array((math.sin(lean) * hh, 0, hh))
            p.sheet((a, b, b + up, a + up), (uv(u0, v0), uv(u1, v0), uv(u1, v1), uv(u0, v1)), 'cloth', col=np.full(3, r.uniform(0.75, 1.1)))
            c = LEATHER[r.integers(len(LEATHER))]
            back = np.array((0, depth, 0))
            p.sheet((a + up, b + up, b + up + back, a + up + back), ((0, 0),) * 4, 'plain', col=PAGE)
            p.sheet((b, b + back, b + back + up, b + up), ((0, 0),) * 4, 'plain', col=c)
            p.sheet((a + back, a, a + up, a + back + up), ((0, 0),) * 4, 'plain', col=c)
            x += w + 0.002


LEATHER = [(0.13, 0.045, 0.03), (0.06, 0.035, 0.022), (0.035, 0.06, 0.045), (0.03, 0.04, 0.075), (0.2, 0.14, 0.08)]
PAGE = (0.42, 0.34, 0.22)


def timber(p, name, a, b, w, d, roll=0.0, tint=1.0):
    """A plank, beam or bar from a to b, `w` across and `d` thick."""
    a, b = np.array(a, float), np.array(b, float)
    z = b - a; l = np.linalg.norm(z); z /= l
    x = np.cross((0, 1, 0) if abs(z[1]) < 0.9 else (1, 0, 0), z); x /= np.linalg.norm(x); y = np.cross(z, x)
    c, s = math.cos(roll), math.sin(roll)
    p.put(name, (a + b) / 2, (w, d, l), basis=np.column_stack([x * c + y * s, y * c - x * s, z]), tint=tint)


def plank(p): return f'plank_{p.rnd.integers(3)}'


def candle(p, x, y, z, h=0.12, r=0.018):
    p.put('shaft', (x, y, z + h / 2), (r * 2, r * 2, h), tint=(1.35, 1.3, 1.15), jitter=0.02)
    p.put('finial', (x, y, z + h + 0.026), (0.02, 0.02, 0.055), slot='glow', tint=(1.6, 1.1, 0.45), jitter=0)


# ================================================================== walls
@piece
def wall_a(p): half_wall(p)


@piece
def wall_b(p): half_wall(p)


@piece
def wall_c(p):
    half_wall(p, frieze='frieze_arch')


@piece
def wall_d(p):
    """A stretch the damp has eaten: two blocks out, the core showing."""
    half_wall(p, hole=lambda a, b: (0.1, 0.24) if 1.3 < (a + b) / 2 < 1.85 else (0, 0))
    p.box((0.1, -0.09, 1.55), (0.6, 0.06, 0.6), (0.06, 0.05, 0.042))
    for x, z in ((-0.02, 1.36), (0.2, 1.38), (0.12, 1.6)): p.put(f'rubble_{p.rnd.integers(3)}', (x, -0.13, z), (0.18, 0.1, 0.14), turn=x * 9, tint=DIM)


@piece
def wall_back(p):
    """The side of a wall that looks out into the dark: seen only from above and past its edge."""
    p.leaf(-0.5, 0.5, -0.05, 2.9, F, depth=0.2, course=0.5, tint=DIM)
    p.box((0, 0.0, 1.42), (0.94, 0.08, 2.85), MORTAR)
    for i in range(8):  # its core, seen where the next stretch has gone down; short of the middle, where a window has its glass
        for sg in (-1, 1): p.put(f'rubble_{p.rnd.integers(3)}', (sg * 0.43, p.rnd.uniform(-0.15, -0.12), 0.2 + i * 0.35), (0.2, 0.22, 0.38), turn=p.rnd.uniform(0, 6), tint=DIM, jitter=0.1)
    p.row(('slab_1', 'tread_2', 'tread_0'), -0.5, 0.5, 3.03, -0.155, 0.34, 0.14, length=0.75)


@piece
def wall_end(p):
    """Quoins that close the end of a wall where the next stretch stands lower, right through its thickness; its outer face is x = 0.3."""
    n, h = 9, 2.95 / 9
    for i in range(n):
        m = p.rnd.uniform(-0.1, 0.1); z = (i + 0.5) * h
        for a, b in ((F - 0.015, m), (m, -F + 0.015)): p.put(p.pick(0.36), (0.11 + (0.012 if i % 2 else 0), (a + b) / 2, z), (b - a - 0.006, 0.38, h - 0.006), turn=PI / 2)
    p.box((0.1, 0, 1.45), (0.32, -2 * F - 0.06, 2.88), MORTAR)


def snapped(fall):
    """Shapes a drum as the lower half of a break: it falls to one side by `fall` and is jagged all over."""
    return lambda q: np.column_stack([q[:, 0], q[:, 1], np.where(q[:, 2] > 0, q[:, 2] * (0.35 + fall * q[:, 0] + 0.3 * fall * q[:, 1] + 0.34 * np.sin(q[:, 1] * 17 + q[:, 0] * 9) + 0.2 * np.sin(q[:, 0] * 31 - q[:, 1] * 13)), q[:, 2])])


def flags(p, w, z, h=0.13):
    """What covers a pier: two flags side by side, each with a little fall to its own side, and the joint off the middle."""
    m = p.rnd.uniform(-0.09, 0.09) * w
    p.box((0, 0, z - 0.06), (w * 0.88, w * 0.88, h * 0.6), (0.3, 0.26, 0.2))  # bedded in mortar, well under their faces
    for a, b, fall in ((-w / 2, m, -0.07), (m, w / 2, 0.07)):
        p.put(p.rnd.choice(('tread_0', 'tread_2', 'slab_1')), ((a + b) / 2, p.rnd.normal(0, 0.008), z + p.rnd.normal(0, 0.006)), (w * p.rnd.uniform(0.97, 1.03), b - a + 0.012, h), turn=PI / 2, tilt=(fall, 0), tint=PALE * SOOT, jitter=0.012)


@piece
def pier_a(p, w=0.64, finial=False):
    """Where walls meet, end or run long: plinth, shaft, impost and flags a hand above the coping; the grand ones a stepped cap and a finial."""
    p.collar('plinth', 0, 0, 0.17, w - 0.04, 0.12, 0.34, tint=0.96)
    p.shaftwork(0, 0, 0.0, 2.72, w)
    p.collar('string', 0, 0, 2.42, w - 0.02, 0.07, 0.11, tint=PALE)
    p.collar('cornice', 0, 0, 2.86, w - 0.06, 0.15, 0.3, tint=PALE)
    p.shaftwork(0, 0, 2.7, 3.06, w - 0.02)
    flags(p, w + 0.24, 3.12)
    if finial: p.put('block', (0, 0, 3.23), (0.5, 0.5, 0.14), tint=PALE); p.put('ring', (0, 0, 3.34), (0.38, 0.38, 0.12), tint=PALE); p.put('finial', (0, 0, 3.58), (0.24, 0.24, 0.46), tint=PALE)


@piece
def pier_b(p): pier_a(p, finial=True)


@piece
def pier_foot(p):
    """One unit of the same shaft, for a pier that stands on a lower floor."""
    p.shaftwork(0, 0, 0, 1, 0.64)


@piece
def rib(p):
    """The stub of a vault rib on its corbel, against a pier: the hall was roofed once."""
    y0 = -0.36
    capital(p, (0, y0 - 0.03, 2.2), (0.42, 0.36, 0.36))
    p.put('finial', (0, y0 + 0.02, 1.9), (0.26, 0.26, 0.42), tilt=(PI, 0), tint=PALE)
    rr, n = 1.55, 7
    for i in range(n):
        a = PI - (i + 0.5) * 0.155
        keep = lambda q: np.column_stack([q[:, 0] * (1 + q[:, 2] / rr), q[:, 1], q[:, 2]])
        c, s = math.cos(a - PI / 2), math.sin(a - PI / 2)  # the arch lies in the y-z plane, out of the wall
        basis = np.column_stack([(0, -c, s), (1, 0, 0), (0, s, c)])
        p.put(f'wedge_{i % 2}', (0, y0 - rr + 0.1 - math.cos(a) * rr, 2.4 + math.sin(a) * rr), (rr * 0.155 - 0.006, 0.26, 0.24 * (1 if i < n - 1 else 0.7)), basis=basis, bend=keep, tint=PALE)


@piece
def ruin_a(p, seed=0):
    """A stretch that fell: the core bare on top, its stones at its foot."""
    top = (lambda x: 1.55 + 0.55 * math.sin(x * 4.1 + 1) + 0.2 * math.sin(x * 11)) if not seed else (lambda x: 1.1 - 0.5 * math.sin(x * 3.7) + 0.15 * math.sin(x * 13))
    p.row('plinth', -0.5, 0.5, 0.15, F + 0.07, 0.30, 0.30, tint=0.94)
    p.leaf(-0.5, 0.5, 0.3, 2.72, F, top=top)
    for i in range(6):
        x = -0.42 + i * 0.168; h = max(0.3, top(x) - 0.18)
        p.box((x, -0.05, h / 2), (0.17, 0.12, h), MORTAR)
        p.put(f'rubble_{i % 3}', (x, -0.08, h + 0.03), (0.24, 0.2, 0.18), turn=i * 1.7, tint=DIM, jitter=0.3)
    for i in range(4): p.put(f'rubble_{p.rnd.integers(3)}', (p.rnd.uniform(-0.42, 0.42), F - 0.1 - abs(p.rnd.normal(0, 0.1)), 0.06), np.array((0.26, 0.22, 0.17)) * p.rnd.uniform(0.6, 1.2), turn=p.rnd.uniform(0, 6), jitter=0.25)


@piece
def ruin_b(p): ruin_a(p, 1)


# ------------------------------------------------------------------ bays: two cells of wall with something in it
def bay(p, r=0.68, spring=1.42, sill=0.3, frieze=None, back=(0.05, 0.043, 0.036), ring=0.27, stand=0.10, jambs=True):
    half_wall(p, -1, 1, hole=round_hole(0, spring, r, sill), frieze=frieze, sill=sill)
    p.box((0, -0.08, (sill + spring + r) / 2), (2 * r + 0.1, 0.02, spring + r - sill + 0.1), back)
    p.arch(0, spring, r, ring, F - stand + 0.04, 0.3, tint=PALE)
    p.row('string', -r - 0.32, -r + 0.06, spring - 0.05, F + 0.02, 0.24, 0.11, length=0.4, tint=PALE)
    p.row('string', r - 0.06, r + 0.32, spring - 0.05, F + 0.02, 0.24, 0.11, length=0.4, tint=PALE)
    if jambs: shafts(p, (-r - 0.09, r + 0.09), 0.02 if sill <= 0.3 else sill, spring - 0.09, F - 0.05)


def glazing(p, r, z, sill):
    """Leaded lozenges with the light of the next room behind them, under a round head."""
    p.box((0, -0.075, (sill + z + r) / 2), (2 * r, 0.02, z + r - sill), (0.02, 0.016, 0.012))  # the leads
    q, tones = 0.105, np.array(((1.0, 0.60, 0.20), (1.0, 0.70, 0.32), (0.92, 0.48, 0.13), (0.78, 0.66, 0.34), (0.55, 0.62, 0.36)))
    for i in range(-9, 10):
        for j in range(26):
            x, zz = (i + (j % 2) * 0.5) * q, sill + j * q * 0.62
            if abs(x) > r or (zz > z and math.hypot(x, zz - z) > r): continue
            w, h = q * 0.46, q * 0.56  # a lozenge, cut to the arch at its edge
            cut = lambda x, zz: (lambda k: (min(max(x * k, -r), r), -0.09, z + (zz - z) * k if zz > z else zz))(min(1, r / max(math.hypot(x, zz - z), 1e-6)) if zz > z else 1)
            k = p.rnd.uniform(0.55, 1.0) * (1.15 - 0.45 * abs(x) / r)
            p.sheet((cut(x, zz - h), cut(x + w, zz), cut(x, zz + h), cut(x - w, zz)), ((0, 0),) * 4, 'glow', col=tones[p.rnd.choice(5, p=(0.34, 0.26, 0.2, 0.12, 0.08))] * k)


@piece
def bay_shelf(p):
    """One bay of the archive: books from the plinth up, candles on the top shelf, and a window under the arch over them."""
    r, z, sill = 0.7, 1.84, 1.74
    bay(p, r, z, ring=0.19)
    glazing(p, r - 0.01, z, sill)
    p.put('shaft', (0, F + 0.05, sill + (z + r - sill) / 2 - 0.02), (0.1, 0.1, z + r - sill - 0.04), tint=PALE)  # its mullion and its transom
    p.row(('tread_0', 'tread_2'), -r + 0.02, r - 0.02, sill - 0.03, F + 0.04, 0.3, 0.09, length=0.7, tint=PALE)
    for zz in (1.92, 2.16): timber(p, 'bar', (-r, -0.115, zz), (r, -0.115, zz), 0.024, 0.024)
    for i, x in enumerate((-0.5, -0.4, 0.36, 0.47, 0.55)): candle(p, x, F - 0.1, 1.61, 0.09 + (i * 31 % 5) * 0.022)
    for x in (-r + 0.02, 0, r - 0.02): timber(p, 'beam_0', (x, F + 0.06, 0.28), (x, F + 0.06, 1.59), 0.06, 0.3)
    for i, zz in enumerate((0.3, 0.62, 0.94, 1.26, 1.58)):
        top = i == 4  # the candles' shelf: thicker, and standing out from the books
        timber(p, 'board', (-r, F + 0.05 - top * 0.05, zz), (r, F + 0.05 - top * 0.05, zz), 0.44 if top else 0.34, 0.07 if top else 0.035, roll=PI / 2, tint=1.4 if top else 1.15)
        if not top: timber(p, 'board', (-r, F + 0.2, zz + 0.165), (r, F + 0.2, zz + 0.165), 0.34, 0.03, tint=0.8)  # the back
        if not top:
            for a, b in ((-r + 0.06, -0.04), (0.04, r - 0.06)): books(p, a, b, zz + 0.018, F - 0.07, 0.285, full=0.95 if i else 0.8)


@piece
def bay_window(p):
    """A tall barred window with the light of the next room in it, over a sloping sill."""
    r, z = 0.56, 1.75
    bay(p, r, z, sill=0.98)
    glazing(p, r, z, 0.98)
    y, m = F + 0.02, z - 0.06
    p.put('shaft', (0, y + 0.03, (0.98 + m) / 2), (0.13, 0.13, m - 0.98), tint=PALE)
    for sg in (-1, 1): p.arch(sg * r / 2, m, r / 2 - 0.05, 0.075, y - 0.01, 0.1, tint=PALE, count=7)
    p.arch(0, z + r * 0.5, 0.11, 0.065, y - 0.01, 0.1, tint=PALE, end=2 * PI, count=11)
    for zz in (1.24, 1.5): timber(p, 'bar', (-r, -0.115, zz), (r, -0.115, zz), 0.024, 0.024)
    p.row(('tread_0', 'tread_2'), -r - 0.12, r + 0.12, 0.93, F - 0.0, 0.42, 0.13, length=0.7, tint=PALE)


@piece
def bay_saint(p):
    """A niche with the monk of the lantern carved in it, a ledge of candles at its feet."""
    r, z = 0.66, 1.72
    bay(p, r, z, sill=0.62, frieze='frieze_leaf')
    p.put('panel', (0, -0.15, 1.51), (1.34, 0.2, 1.8), tint=PALE, jitter=0)
    p.row('cornice', -0.78, 0.78, 0.52, F - 0.02, 0.36, 0.22, length=0.52, tint=PALE)
    for i, x in enumerate((-0.56, -0.47, -0.4, 0.42, 0.5, 0.58)): candle(p, x, F - 0.12 + (i % 2) * 0.05, 0.63, 0.06 + (i * 37 % 5) * 0.02)


@piece
def bay_cloth(p):
    """The order's tapestry on its iron rod."""
    half_wall(p, -1, 1, frieze='frieze_arch')
    timber(p, 'bar', (-0.78, F - 0.06, 2.42), (0.78, F - 0.06, 2.42), 0.035, 0.035)
    for x in (-0.8, 0.8): p.put('boss', (x, F - 0.06, 2.42), (0.09, 0.09, 0.09), tilt=(PI / 2, 0))
    uv = lambda u, v: ((1024 + 768 * u) / 2048, 1 - (1707 - 1024 * v) / 2048)
    p.sheet(((-0.7, F - 0.07, 0.62), (0.7, F - 0.07, 0.62), (0.7, F - 0.07, 2.4), (-0.7, F - 0.07, 2.4)), (uv(0, 0), uv(1, 0), uv(1, 1), uv(0, 1)), 'cloth', col=(0.8, 0.78, 0.75), n=14, shape=lambda u, v: 0.022 * np.sin(u * 21) * (1.15 - v) + 0.012 * np.sin(u * 9 + 1))


def shield(p, k, x, y, z, w, roll=0.0):
    """One of the six painted shields: k 0..2 heater, 3..5 round."""
    cx, cy = ((163, 151), (450, 151), (735, 151), (159, 443), (445, 443), (733, 443))[k]; sx, sy = (125, 146) if k < 3 else (137, 139)
    n = 26; c, s = math.cos(roll), math.sin(roll)
    if k > 2: out = [(math.sin(2 * PI * i / n), math.cos(2 * PI * i / n)) for i in range(n)]
    else:
        side = [(1.0, 0.98), (1.0, 0.5), (0.97, 0.15), (0.86, -0.22), (0.64, -0.55), (0.34, -0.83), (0.0, -1.0)]
        out = [(0.0, 0.98)] + side + [(-a, b) for a, b in side[-2::-1]]
    pos, uv, tri = [(0, 0)], [(0, 0)], []
    for f in (0.55, 1.0): pos += [(a * f, b * f) for a, b in out]
    m = len(out)
    for i in range(m):
        j = (i + 1) % m
        tri += [(0, 1 + j, 1 + i), (1 + i, 1 + j, 1 + m + j), (1 + i, 1 + m + j, 1 + m + i)]
    q = np.array(pos, float); bulge = 0.12 * (1 - (q ** 2).sum(1).clip(0, 1))
    h = w * sy / sx
    X, Z = q[:, 0] * w / 2, q[:, 1] * h / 2
    P = np.column_stack([x + X * c - Z * s, y - bulge * w, z + X * s + Z * c])
    N = np.column_stack([(X * c - Z * s) * 1.1, np.full(len(q), -w), (X * s + Z * c) * 1.1]); N /= np.linalg.norm(N, axis=1)[:, None]
    U = np.column_stack([(cx + q[:, 0] * sx) / 900 * 1024 / 2048, 1 - (683 + (cy - q[:, 1] * sy) / 600 * 683) / 2048])
    t = np.array(tri); a, b, d = P[t[0, 0]], P[t[0, 1]], P[t[0, 2]]
    if np.cross(b - a, d - a)[1] > 0: t = t[:, ::-1]
    p.add('cloth', P, N, U, t, np.full((len(q), 3), 0.95))
    p.add('plain', P + (0, 0.02 * 1, 0), -N, np.zeros((len(q), 2)), t[:, ::-1], np.full((len(q), 3), 0.05))


def sword(p, a, b, tint=1.25):
    """From the pommel at a to the point at b."""
    a, b = np.array(a, float), np.array(b, float); d = (b - a) / np.linalg.norm(b - a)
    side = np.cross(d, (0, 1, 0)); side /= np.linalg.norm(side)
    g = a + d * 0.17
    p.put('blade', (g + b) / 2, (np.linalg.norm(b - g), 0.014, 0.06), basis=np.column_stack([d, np.cross(side, d), side]), tint=tint)
    timber(p, 'bar', g - side * 0.11, g + side * 0.11, 0.028, 0.028, tint=0.9)
    timber(p, 'beam_1', a + d * 0.02, g, 0.03, 0.03, tint=0.5)
    p.put('boss', a, (0.05, 0.05, 0.05), tint=1.1)


def spear(p, a, b):
    a, b = np.array(a, float), np.array(b, float); d = (b - a) / np.linalg.norm(b - a)
    timber(p, 'beam_0', a, b, 0.034, 0.034, tint=0.8)
    side = np.cross(d, (0, 1, 0)); side /= np.linalg.norm(side)
    p.put('blade', b + d * 0.1, (0.26, 0.016, 0.07), basis=np.column_stack([d, np.cross(side, d), side]), tint=1.2)


@piece
def bay_arms(p):
    """The guard's trophy: shields over crossed blades, spears in their rack."""
    half_wall(p, -1, 1, frieze='frieze_arch')
    y = F - 0.05
    for x, k in ((-0.6, 0), (0.6, 2)):
        sword(p, (x - 0.42, y - 0.02, 2.36), (x + 0.36, y - 0.02, 1.12)); sword(p, (x + 0.42, y - 0.035, 2.36), (x - 0.36, y - 0.035, 1.12))
        shield(p, k, x, y - 0.07, 1.78, 0.56)
    shield(p, 4, 0, y - 0.05, 2.08, 0.5)
    for zz in (0.42, 1.0): timber(p, plank(p), (-0.34, y - 0.06, zz), (0.34, y - 0.06, zz), 0.12, 0.05)
    for i, x in enumerate((-0.26, -0.09, 0.08, 0.25)): spear(p, (x, y - 0.12, 0.03), (x + 0.02 * (i - 1), y - 0.03, 1.5 + (i % 2) * 0.08))


@piece
def bay_hearth(p):
    """A hooded fireplace in the wall."""
    r, z = 0.52, 0.72
    half_wall(p, -1, 1, hole=round_hole(0, z, r, 0.0), sill=0.4)
    p.row('plinth', -1, -0.6, 0.15, F + 0.07, 0.3, 0.3, length=0.4); p.row('plinth', 0.6, 1, 0.15, F + 0.07, 0.3, 0.3, length=0.4)
    p.box((0, -0.085, 0.62), (1.2, 0.03, 1.3), (0.02, 0.014, 0.01))
    p.arch(0, z, r, 0.24, F - 0.24, 0.46, tint=0.9)
    for sg in (-1, 1):
        p.shaftwork(sg * 0.66, F - 0.08, 0, z, 0.27, course=0.24)
        capital(p, (sg * 0.66, F - 0.12, z + 0.02), (0.4, 0.42, 0.22))
    p.row('cornice', -0.92, 0.92, 1.62, F - 0.16, 0.5, 0.2, length=0.61, tint=PALE)
    for k in range(4):  # the hood, drawing in as it climbs
        w = 1.5 - k * 0.24; zz = 1.82 + k * 0.23
        p.leaf(-w / 2, w / 2, zz - 0.1, zz + 0.13, F - 0.26 + k * 0.06, depth=0.3, course=0.23, tooth=0)
    p.row(('tread_0', 'tread_1'), -0.72, 0.72, 0.05, F - 0.32, 0.5, 0.12, length=0.72)
    for i in range(5): timber(p, 'beam_0', (-0.3 + i * 0.03, F - 0.02 - i * 0.04, 0.16 + i * 0.03), (0.28 - i * 0.05, F - 0.16 + i * 0.03, 0.18 + i * 0.03), 0.09, 0.09, tint=0.28)
    for i in range(12): p.put(f'rubble_{i % 3}', (p.rnd.uniform(-0.3, 0.3), F - p.rnd.uniform(-0.02, 0.16), 0.13), (0.1, 0.09, 0.07), slot='glow', tint=(1.5, 0.42, 0.1), jitter=0.5)


# ------------------------------------------------------------------ openings between rooms
def portal(p, n, fallen=False):
    """An arch of n cells between two rooms, seen from both sides. The hall over it is gone: at one end the wall still stands to
    its coping, at the other it has come down to the back of the ring. `fallen`: the crown went with it."""
    w = n / 2; r = {1: 0.46, 2: 0.9, 3: 1.36, 4: 1.84}[n]; z = {1: 1.8, 2: 1.42, 3: 1.16, 4: 0.68}[n]; ring = 0.21 if n == 1 else 0.3; whole = 1 if fallen or n == 1 else 0.3  # 1: no wall left over it, the ring alone
    back = lambda x: z + math.sqrt(max((r + ring) ** 2 - x * x, 0))
    ends = (0.33, 0.75) if fallen else (1, 1)  # of the half turn, where the ring breaks off
    missing = lambda x: fallen and math.cos(PI * ends[1]) * (r + ring) < x < math.cos(PI * ends[0]) * (r + ring)
    def top(x):
        if x > w * whole: return 2.72
        if missing(x): return 0.0
        if fallen and abs(x) > w - 0.34: return back(w - 0.34)  # the corner between the ring and the pier it springs from
        return min(2.72, back(x) + 0.12 if abs(x) < r + ring else z + 0.3)
    for t, s in ((0, 1), (PI, -1)) if whole < 1 or fallen else ():
        p.leaf(-w - 0.1, w + 0.1, z, 2.72, F, turn=t, hole=lambda a, b: (0, max(0.0, math.sqrt(max((r + ring * 0.6) ** 2 - max(a - z, 0) ** 2, 0)))), tooth=0, top=lambda x: top(x * s))
        if whole < 1: p.row('cornice', *sorted((w * whole * s, w * s)), 2.84, F + 0.07, 0.30, 0.25, turn=t, tint=1.04)
    if whole < 1: p.row(('slab_1', 'tread_2'), w * whole, w, 3.03, 0, 0.66, 0.14, length=0.75, tint=PALE * SOOT)
    stones = lambda turn: max(3, round(PI * turn * (r + ring / 2) / (0.2 if n == 1 else 0.28)))
    m = max(4, round(w * 7)) if n > 1 else 0
    for i in range(m):  # its heart, bare where the facing fell
        x = -w + (i + 0.5) * w * (1 + whole) / m; h = top(x) - 0.12; low = max(z, back(x) - 0.1) if abs(x) < r + ring else 0.2
        if h - low < 0.03: continue
        p.box((x, 0, (h + low) / 2), (w * (1 + whole) / m + 0.01, 0.34, h - low), MORTAR)
        if whole < 1 and h > low + 0.05 and (x > w * whole - 0.1 or abs(x) > r + ring): p.put(p.pick(0.5), (x, p.rnd.uniform(-0.03, 0.03), h + 0.03), (0.5, w * (1 + whole) / m - 0.01, 0.15), turn=PI / 2, tilt=(p.rnd.uniform(-0.05, 0.05), p.rnd.uniform(-0.05, 0.05)), tint=0.92)
    if fallen:
        for a, b in ((0, ends[0]), (ends[1], 1)): p.arch(0, z, r, ring, -0.31, 0.62, tint=PALE, start=PI * a, end=PI * b, count=stones(b - a))
        for i in range(9): p.put(f'rubble_{i % 3}', (-w + 0.16 + abs(p.rnd.normal(0, 0.2)), p.rnd.uniform(-0.62, 0.62), 0.06), np.array((0.3, 0.26, 0.2)) * p.rnd.uniform(0.6, 1.1), turn=i * 0.9, jitter=0.35)
    else:
        p.arch(0, z, r, ring, -0.31, 0.62, tint=PALE, count=stones(1) | 1)
        p.put('block', (0, 0, z + r + ring * 0.55), (0.26, 0.74, ring * 1.35), tint=1.12)
    if fallen:  # where it broke, its core of rubble shows
        for a, sg in zip(ends, (1, -1)):
            for i in range(10):
                t, d = PI * a + sg * p.rnd.uniform(-0.09, 0.005), r + p.rnd.uniform(0.05, ring + 0.05)
                p.put(f'rubble_{i % 3}', (math.cos(t) * d, -0.24 + 0.053 * i, z + math.sin(t) * d), np.array((0.17, 0.15, 0.14)) * p.rnd.uniform(0.7, 1.15), turn=i * 1.3, tilt=(i * 0.7, 0), tint=0.8, jitter=0.4)
    over = 0 if whole == 1 else math.acos(min(1, (w * whole + 0.08) / (r + ring)))  # where the standing wall takes over from it
    for a, b in (((over, PI * ends[0]), (PI * ends[1], PI)) if fallen else ((over, PI),)):
        if b - a > 0.15 and n > 1: p.arch(0, z, r + ring + 0.005, 0.13, -0.26, 0.52, tint=0.92, start=a, end=b, count=max(2, round((b - a) * (r + ring) / 0.36)))
    m = round(z / 0.33); jamb = max(2 * (w - r) + 0.04, 0.27)
    for sg in (-1, 1):  # the jambs, bonded right through
        for i in range(m): p.put(p.pick(0.68), (sg * (r - 0.04 + jamb / 2), 0, (i + 0.5) * z / m), (0.60 if i % 2 else 0.54, jamb, z / m - 0.006), turn=PI / 2, tint=1.02)
    for sg in (-1, 1):  # above them its two faces are tied by quoins, for the pier at its end may be cut down
        n_q = max(0, round((top(sg * w) - z) / 0.33)) if whole < 1 else 0
        for i in range(n_q): p.put(p.pick(0.68), (sg * (w + 0.02), 0, z + (i + 0.5) * (top(sg * w) - z) / n_q), (0.60 if i % 2 else 0.54, 0.26, (top(sg * w) - z) / n_q - 0.006), turn=PI / 2)
    if n == 1:  # too narrow for shafts: a plain impost under the ring
        for sg in (-1, 1): p.put('block', (sg * (r + 0.09), 0, z - 0.08), (0.34, 0.7, 0.16), tint=PALE, jitter=0.004); p.put('block', (sg * (r + 0.09), 0, 0.13), (0.34, 0.7, 0.26), tint=0.96, jitter=0.004)
        return
    for sg in (-1, 1): capital(p, (sg * (r + 0.12), 0, z - 0.12), (0.4, 0.7, 0.26))
    shafts(p, (-r - 0.1, r + 0.1), 0, z - 0.25, -0.2, cap=0.02); shafts(p, (-r - 0.1, r + 0.1), 0, z - 0.25, 0.2, cap=0.02)


@piece
def portal_1(p): portal(p, 1)


@piece
def portal_2(p): portal(p, 2)


@piece
def portal_3(p): portal(p, 3)


@piece
def portal_4(p): portal(p, 4)


@piece
def portal_3r(p): portal(p, 3, True)


@piece
def portal_4r(p): portal(p, 4, True)


# ================================================================== terraces: these hang from the edge y = +0.5 of the cell below
E = 0.5


@piece
def retain(p):
    """One unit of retaining wall."""
    p.box((0, E + 0.14, 0.5), (0.92, 0.1, 1), MORTAR)  # short of both ends, or it would show in the face it meets at a corner
    p.leaf(-0.5, 0.5, 0, 1, E - 0.1, tint=0.9)


@piece
def retain_end(p):
    """The same where it turns an outer corner: cut flush, for its teeth would come out through the next face."""
    p.box((0, E + 0.14, 0.5), (0.92, 0.1, 1), MORTAR)
    p.leaf(-0.5, 0.5, 0, 1, E - 0.1, tint=0.9, flush=True)


@piece
def core(p):
    """What fills a retaining wall behind its stones; stretched to the height of the whole of it."""
    p.box((0, E + 0.25, 0.5), (0.9, 0.2, 1), MORTAR)


@piece
def retain_half(p):
    p.box((0, E + 0.14, 0.25), (0.92, 0.1, 0.5), MORTAR)
    p.leaf(-0.5, 0.5, 0, 0.5, E - 0.1, tint=0.9)


@piece
def retain_half_end(p):
    p.box((0, E + 0.14, 0.25), (0.92, 0.1, 0.5), MORTAR)
    p.leaf(-0.5, 0.5, 0, 0.5, E - 0.1, tint=0.9, flush=True)


def vaulted(p, z=1.62, r=0.66):
    face = E - 0.12
    p.leaf(-1, 1, 0, 3, face, tint=0.92, hole=round_hole(0, z, r))
    p.arch(0, z, r, 0.28, face - 0.05, 0.3)
    p.row('string', -1, -r + 0.05, z - 0.05, face + 0.04, 0.22, 0.12, length=0.4); p.row('string', r - 0.05, 1, z - 0.05, face + 0.04, 0.22, 0.12, length=0.4)
    p.row('plinth', -1, -r + 0.04, 0.16, face + 0.02, 0.3, 0.32, length=0.4); p.row('plinth', r - 0.04, 1, 0.16, face + 0.02, 0.3, 0.32, length=0.4)
    for k in range(10):  # closed behind its stones, down to the back of the arch
        x = -0.9 + k * 0.2; low = z + math.sqrt(max(0, (r + 0.12) ** 2 - x * x)) if abs(x) < r + 0.1 else 0
        p.box((x, E + 0.12, (low + 3) / 2), (0.2, 0.1, 3 - low), MORTAR)
    for x in (-1, 1): p.box((x * (r + 0.04), E + 0.2, z / 2), (0.06, 0.5, z), (0.05, 0.043, 0.038))


@piece
def arcade(p):
    """Two cells of blind arcade, three high: the terrace stands on it."""
    vaulted(p)
    p.leaf(-0.8, 0.8, 0, 2.5, E + 0.34, depth=0.14, tint=0.5, course=0.3, tooth=0)
    p.box((0, E + 0.5, 1.3), (1.7, 0.06, 2.6), HOLLOW)


@piece
def tunnel(p):
    """The same arch, open: a barred conduit with the glow of the water that feeds the canal."""
    vaulted(p)
    r, z, y = 0.66, 1.62, E + 0.2
    # ring behind ring down to the light: nothing in there is lit but by it, so each is as bright as it is far
    for i, (yy, k) in enumerate(((0.3, 0.05), (0.62, 0.11), (0.94, 0.2), (1.26, 0.32))):
        rr, col = r - 0.02 - i * 0.055, np.array(WATER) * k
        n = 9
        for j in range(n):
            a = PI * (j + 0.5) / n; w = (rr + 0.12) * PI / n
            basis = np.array(((math.sin(a), 0, math.cos(a)), (0, 1, 0), (-math.cos(a), 0, math.sin(a))))
            p.put(f'wedge_{j % 2}', (math.cos(a) * (rr + 0.12), E + yy, z + math.sin(a) * (rr + 0.12)), (w - 0.012, 0.1, 0.24), basis=basis, tint=col * p.rnd.uniform(0.45, 1.25), slot='glow')
        for sg in (-1, 1):
            for j in range(4): p.put(p.pick(0.3), (sg * (rr + 0.12), E + yy, (j + 0.5) * z / 4), (0.24, 0.1, z / 4 - 0.012), tint=col * p.rnd.uniform(0.45, 1.25), slot='glow')
    p.box((0, E + 1.5, 1.2), (1.6, 0.04, 2.6), np.array(WATER) * 0.2, slot='glow')
    pos, *_, col = p.parts['glow'][-1]; col[:, :3] *= np.where(pos[:, 2:] < 1, 1.25, 0.12)  # the light is the water's: it dies away towards the crown
    p.box((0, E + 0.74, 0.34), (1.8, 1.52, 0.04), np.array(WATER) * 0.42, slot='glow')  # the water goes on inside, brighter the further in
    pos, *_, col = p.parts['glow'][-1]; col[:, :3] *= np.where(pos[:, 1:2] < E + 0.7, 0.12, 0.9)
    for i in range(26):  # ripples
        x, yy, l = p.rnd.uniform(-0.6, 0.6), E + p.rnd.uniform(0.08, 1.4), p.rnd.uniform(0.1, 0.3); h = l * p.rnd.uniform(0.05, 0.11)
        p.sheet(((x - l, yy, 0.366), (x, yy - h, 0.366), (x + l, yy + p.rnd.normal(0, 0.03), 0.366), (x, yy + h, 0.366)), ((0, 0),) * 4, 'glow', col=np.array(WATER) * (0.25 + 0.5 * (yy - E)))
    for i, (x, yy, k) in enumerate(((-0.42, 0.42, 1.0), (-0.2, 0.62, 0.7), (0.38, 0.86, 1.1), (0.5, 0.5, 0.6), (-0.5, 1.12, 0.9))): p.put(f'rubble_{i % 3}', (x, E + yy, 0.38), np.array((0.34, 0.28, 0.26)) * k, turn=i * 1.7, tint=np.array(WATER) * 0.05, slot='glow', jitter=0.3)
    p.box((0, E + 0.95, 2.45), (1.9, 1.3, 0.06), HOLLOW)
    for sg in (-1, 1): p.box((sg * 0.93, E + 0.95, 1.2), (0.06, 1.3, 2.5), HOLLOW)
    # what is left of the grille
    for i, low in ((-2, 0.0), (-1, 0.0), (0, 0.95), (1, 1.2), (2, 0.0)):
        x = i * 0.25; timber(p, 'bar', (x, y, low), (x, y, z + math.sqrt(r * r - x * x)), 0.045, 0.045)
    timber(p, 'strap', (-r, y - 0.03, 1.4), (r, y - 0.03, 1.4), 0.07, 0.03); timber(p, 'strap', (-r, y - 0.03, 0.7), (-0.2, y - 0.03, 0.66), 0.07, 0.03)


@piece
def buttress(p):
    """Between two arches: a pier that narrows as it climbs. Its middle is the joint."""
    y, face = E, E - 0.1
    for z0, z1, d in ((0, 1.2, 0.5), (1.2, 2.2, 0.36), (2.2, 2.9, 0.22)):
        n = round((z1 - z0) / 0.3); h = (z1 - z0) / n
        for i in range(n):
            zz = z0 + (i + 0.5) * h
            if i % 2: p.put('block', (0, face - d / 2 + 0.06, zz), (0.46, d + 0.1, h - 0.005), tint=0.96)
            else:
                for sg in (-1, 1): p.put(p.pick(0.3), (sg * 0.117, face - d / 2 + 0.06, zz), (0.23, d + 0.1, h - 0.005), tint=0.96)
        if d > 0.25: p.put('slab_1', (0, face - d / 2 + 0.04, z1 + 0.03), (0.56, d + 0.2, 0.12), tilt=(0.42, 0), tint=PALE * 0.92)  # a weathering that sheds to the water
    p.put('plinth', (0, face - 0.42, 0.17), (0.58, 0.2, 0.34))


@piece
def edge(p):
    """The lip of a terrace, in the upper cell with its edge at y = -0.5: a moulding outside and worn flags on it."""
    p.row('cornice', -0.5, 0.5, -0.2, -0.56, 0.36, 0.24, length=0.5, tint=PALE)  # well proud of the wall under it, whose face is at -0.6
    p.row(('tread_0', 'tread_1', 'tread_2'), -0.5, 0.5, -0.035, -0.49, 0.56, 0.15, length=1.0, tint=PALE)


@piece
def spout(p):
    """An outfall in a retaining wall, under its coping: the ring, the dark behind it and a lip. The water that runs from it is the game's (masonry.ts, `falls`). The origin is at the lip."""
    y = E - 0.12
    p.arch(0, 0.24, 0.2, 0.17, y - 0.04, 0.24, tint=PALE * 0.9)
    for sg in (-1, 1): p.put('block', (sg * 0.29, y + 0.06, 0.1), (0.18, 0.26, 0.27), tint=PALE * 0.9)
    p.box((0, y + 0.1, 0.22), (0.44, 0.04, 0.5), HOLLOW)
    p.put('tread_0', (0, y - 0.1, -0.06), (0.62, 0.46, 0.12), tint=PALE * 0.85)


@piece
def sill(p):
    """Between two pavings: a strip of long worn stones on the line y = -0.5."""
    p.row(('tread_0', 'tread_1', 'tread_2'), -0.5, 0.5, -0.03, -0.5, 0.3, 0.1, length=1.0, tint=0.92)


@piece
def water_light(p):
    """Candles the monks set afloat."""
    for i in range(3): timber(p, plank(p), (-0.2, -0.13 + i * 0.13, 0.0), (0.2, -0.13 + i * 0.13, 0.0), 0.05, 0.12)
    p.put('bowl', (0, 0, 0.07), (0.28, 0.28, 0.1))
    for x, y, h in ((0, 0, 0.14), (0.07, 0.05, 0.08), (-0.07, 0.04, 0.1), (0.02, -0.08, 0.06)): candle(p, x, y, 0.08, h, 0.022)


def baluster(p, x, y): p.put('shaft', (x, y, 0.295), (0.13, 0.13, 0.35), turn=x * 9, tint=PALE, jitter=0.012)


@piece
def parapet_a(p):
    """A balustrade on that lip."""
    y = -0.4
    p.row(('slab_1', 'tread_0', 'tread_2'), -0.5, 0.5, 0.08, y, 0.26, 0.1, length=0.5)
    for i in range(5): baluster(p, -0.4 + i * 0.2, y)
    p.row(('tread_0', 'tread_2'), -0.5, 0.5, 0.52, y, 0.29, 0.12, length=1.0, tint=PALE)


@piece
def parapet_b(p):
    """The same, broken."""
    y = -0.4
    p.row(('slab_1', 'tread_0', 'tread_2'), -0.5, 0.5, 0.08, y, 0.26, 0.1, length=0.5)
    for x in (-0.4, -0.2): baluster(p, x, y)
    p.put('shaft', (0.24, y + 0.26, 0.05), (0.12, 0.12, 0.34), tilt=(PI / 2, 0.4), turn=0.5, tint=PALE)
    p.put('slab_1', (-0.33, y, 0.52), (0.42, 0.28, 0.11), tilt=(0, 0.05), tint=PALE)
    for x, z, k in ((-0.05, 0.17, 0.8), (0.12, 0.14, 0.6), (0.33, 0.2, 1.0), (0.42, 0.16, 0.7)): p.put(f'rubble_{p.rnd.integers(3)}', (x, y + p.rnd.uniform(-0.03, 0.05), z), np.array((0.26, 0.22, 0.18)) * k, turn=x * 20, jitter=0.2)
    p.put('mid_2', (0.2, y + 0.3, 0.09), (0.36, 0.2, 0.16), turn=0.7, jitter=0.1)


def stele(p, w, h, lamp=False, spire=False):
    p.collar('plinth', 0, 0, 0.12, w - 0.04, 0.08, 0.24)
    p.shaftwork(0, 0, 0, h, w, course=0.27)
    p.collar('string', 0, 0, h - 0.05, w - 0.03, 0.08, 0.12, tint=PALE)
    p.put('cap', (0, 0, h + 0.09), (w + 0.2, w + 0.2, 0.2), tint=PALE)
    if spire: p.put('finial', (0, 0, h + 0.38), (0.22, 0.22, 0.46), tint=PALE)
    if lamp:
        p.put('bowl', (0, 0, h + 0.27), (0.4, 0.4, 0.2))
        for i in range(9): p.put(f'rubble_{i % 3}', (math.cos(i * 2.4) * 0.03 * (i % 4), math.sin(i * 2.4) * 0.03 * (i % 4), h + 0.3), (0.1, 0.09, 0.08), slot='glow', tint=(1.6, 0.5, 0.12), jitter=0.6)


@piece
def post(p): stele(p, 0.3, 0.66, spire=True)


@piece
def post_plain(p): stele(p, 0.3, 0.66)


@piece
def newel(p): stele(p, 0.38, 0.98, spire=True)


@piece
def newel_lamp(p): stele(p, 0.38, 0.98, lamp=True)


# ------------------------------------------------------------------ stairs: one cell climbs a whole unit toward +y
@piece
def steps_a(p, order=0):
    """Five long pale treads hollowed by feet over dark risers; a joint only here and there."""
    joints = (-0.14, 0.24, -0.3, 0.1, 0.33)
    straight = lambda q: np.column_stack([q[:, 0], np.where(q[:, 1] < -0.13, -0.2 + (q[:, 1] + 0.2) * 0.4, q[:, 1]), q[:, 2]])  # a nose cut to a line, only a little worn
    p.box((0, 0.25, 0.2), (1, 0.5, 0.3), MORTAR)
    p.box((0, -0.36, -0.17), (1, 0.3, 0.2), MORTAR)  # its foot, under the edge of the paving
    for k in range(5):
        y, z, at = -0.5 + k * 0.2, (k + 1) * 0.2, joints[(k + order) % 5]
        p.box((0, y + 0.32, z - 0.14), (1, 0.4, 0.2), MORTAR)
        for a, b in ((-0.53, 0.53),) if at is None else ((-0.53, at), (at, 0.53)):  # into its neighbours: no joint where one cell meets the next
            p.put(('tread_0', 'slab_1', 'slab_1', 'tread_2', 'slab_1')[(k + order) % 5], ((a + b) / 2, y + 0.15, z - 0.045 + p.rnd.normal(0, 0.003)), (b - a - 0.011, 0.4, 0.09), tint=PALE * 1.02, jitter=0.002, vary=0.5, shade=lambda q: 1.16 - np.clip(q[:, 1] + 0.2, 0, 0.3) * 2.9, bend=straight)  # one tone: a step has to read right across the flight
        p.row(('long_0', 'long_1', 'long_2'), -0.5, 0.5, z - 0.15, y + 0.13, 0.16, 0.12, length=1.0, tint=0.3)  # set back: a line of shade under every nosing


@piece
def steps_b(p): steps_a(p, 2)


@piece
def cheek(p):
    """The raking wall at the side of a stair cell, on its edge x = +0.5, sheared to the slope."""
    q = Piece('side', seed=5)  # laid facing the front, then swung to the edge
    q.box((0, 0, -0.08), (1, 0.2, 0.84), MORTAR)
    q.leaf(-0.5, 0.5, -0.5, 0.36, -0.12, depth=0.24, course=0.29, tooth=0.0)
    q.row(('tread_0', 'tread_2'), -0.5, 0.5, 0.42, 0, 0.34, 0.13, length=0.5, tint=PALE)
    swing = lambda a: np.column_stack([-a[:, 1], a[:, 0], a[:, 2]])
    for slot, ps in q.parts.items():
        for pos, nrm, uv, tri, col in ps:
            pos, nrm = swing(pos) + np.float32((0.5, 0, 0)), swing(nrm)
            pos = pos.copy(); pos[:, 2] += np.clip(pos[:, 1] + 0.5, -0.05, 1.05)
            nrm = nrm - np.column_stack([np.zeros(len(nrm)), nrm[:, 2], np.zeros(len(nrm))]); nrm /= np.linalg.norm(nrm, axis=1)[:, None]
            p.add(slot, pos, nrm, uv, tri, col)


# ================================================================== the canal
@piece
def kerb_a(p, ring=False):
    """Quay edge, in the dry cell with the water beyond y = -0.5: big flags that overhang, and the wall under them."""
    p.row(('tread_0', 'tread_1', 'tread_2'), -0.5, 0.5, -0.02, -0.38, 0.46, 0.17, length=(1.0, 0.5)[ring], tint=1.0)
    p.leaf(-0.5, 0.5, -0.62, -0.1, -0.56, tint=0.8)
    if ring:
        p.put('plate', (0.1, -0.58, -0.22), (0.12, 0.03, 0.12)); p.put('hoop', (0.1, -0.61, -0.31), (0.17, 0.17, 0.03), tilt=(PI / 2, 0))


@piece
def kerb_b(p): kerb_a(p, True)


@piece
def kerb_c(p):
    """Quay edge where a flight goes on down under the water."""
    kerb_a(p)
    for i in range(3): p.row(('tread_0', 'tread_1', 'tread_2'), -0.5, 0.5, -0.22 - i * 0.13, -0.78 - i * 0.27, 0.34, 0.16, length=1.0, tint=0.9 - i * 0.1)


@piece
def kerb_d(p):
    """Quay edge that has given way: its flag lies tilted in the water, among what held it."""
    p.leaf(-0.5, 0.5, -0.62, -0.16, -0.5, tint=0.8, top=lambda x: -0.18 - 0.12 * math.sin(x * 5 + 1) ** 2)
    p.put('tread_1', (0.04, -0.86, -0.24), (0.86, 0.46, 0.16), tilt=(0.42, 0.1), turn=0.12, tint=0.92)
    p.put('tread_0', (-0.36, -0.36, -0.03), (0.3, 0.4, 0.15), tilt=(0.05, 0.03)); p.put('tread_2', (0.4, -0.3, -0.03), (0.24, 0.3, 0.15), turn=0.1)
    for x, y, z, k in ((-0.38, -0.72, -0.36, 1.1), (0.42, -0.66, -0.34, 0.9), (0.3, -1.12, -0.42, 1.0), (-0.2, -1.2, -0.44, 0.7)): p.put(p.pick(0.5), (x, y, z), np.array((0.36, 0.26, 0.2)) * k, turn=x * 5, tilt=(0.3 * x, 0.25), tint=0.8)


@piece
def sunk_a(p, high=1.3, lean=0.11):
    """A column of an older building, standing in the water; the origin is on the bed."""
    p.put('plinth', (0, -0.2, 0.12), (0.8, 0.4, 0.26), tint=0.7); p.put('plinth', (0, 0.2, 0.12), (0.8, 0.4, 0.26), turn=PI, tint=0.7)
    p.put('ring', (0, 0, 0.33), (0.72, 0.72, 0.2), tint=0.75)
    z, k = 0.42, 0
    while z < high:
        h = p.rnd.uniform(0.34, 0.46); o = (z - 0.4) * lean
        weed = np.array((0.42, 0.56, 0.36)) if z < 0.75 else np.array((0.66, 0.74, 0.58)) if z < 1.0 else np.full(3, 0.9)  # green where the water reaches, pale over it
        p.put('drum', (o + p.rnd.normal(0, 0.008), p.rnd.normal(0, 0.008), z + h / 2), (0.52, 0.52, h - 0.005), turn=k * PI / 4, tilt=(0, lean), tint=weed)
        for a in range(4):  # the same slim shafts as the columns that still stand, where they have not come away
            t = PI / 4 + a * PI / 2
            if (k + a) % 4 != 1: p.put('shaft', (math.cos(t) * 0.28 + o, math.sin(t) * 0.28, z + h / 2 - math.cos(t) * 0.28 * lean), (0.13, 0.13, h), tilt=(0, lean), jitter=0.02, tint=weed * PALE)
        z += h; k += 1
    p.put('drum', ((z - 0.4) * lean, 0, z + 0.17), (0.52, 0.52, 0.34), turn=k * PI / 4, tilt=(0, lean), bend=snapped(2.6), tint=0.92)
    for i, (x, y, dz, k_) in enumerate(((-0.1, 0.06, 0.2, 1.0), (0.12, -0.08, 0.13, 0.8), (0.04, 0.15, 0.1, 0.65), (-0.13, -0.13, 0.12, 0.6))): p.put(f'rubble_{i % 3}', ((z - 0.4) * lean + x, y, z + dz), np.array((0.32, 0.28, 0.24)) * k_, turn=i * 1.9, tilt=(0.3 * (i % 2), 0.25), tint=0.8, jitter=0.4)
    for t, h in ((PI / 4, 0.2), (PI * 1.25, 0.12)): p.put('shaft', (math.cos(t) * 0.28 + (z - 0.4) * lean, math.sin(t) * 0.28, z + h / 2 - math.cos(t) * 0.28 * lean), (0.13, 0.13, h), tilt=(0.05, lean), tint=PALE * 0.9)
    for i in range(3): p.put(f'rubble_{i}', (0.42 * math.cos(i * 2.2 + 1), 0.4 * math.sin(i * 2.2 + 1), 0.08), (0.3, 0.26, 0.2), turn=i, tint=0.7, jitter=0.3)


@piece
def sunk_b(p):
    sunk_a(p, 0.75, -0.16)
    p.put('drum', (0.1, -0.45, 0.24), (0.5, 0.5, 0.52), tilt=(PI / 2, 0.3), turn=0.5, tint=0.75)


@piece
def chain(p):
    """Two posts and the chain between them, two cells long, along the lip of a quay."""
    a, b = np.array((-0.94, -0.36, 0)), np.array((0.94, -0.36, 0))
    for q in (a, b):
        p.put('ring', q + (0, 0, 0.05), (0.26, 0.26, 0.12)); timber(p, 'beam_0', q, q + (0, 0, 0.72), 0.12, 0.12, tint=0.62)
        for z in (0.2, 0.6): p.put('hoop', q + (0, 0, z), (0.17, 0.17, 0.05))
        p.put('boss', q + (0, 0, 0.75), (0.15, 0.15, 0.08))
    n = 26
    at = lambda t: a + (b - a) * t + (0, 0, 0.58 - 0.34 * (1 - (2 * t - 1) ** 2))
    for i in range(n):
        u, v = at(i / n), at((i + 1.25) / n)
        timber(p, 'bar', u, v, 0.05 if i % 2 else 0.018, 0.018 if i % 2 else 0.05, tint=0.9)


@piece
def sluice(p):
    """The canal's gate: a timber leaf between stone jambs, its beam and the wheel that lifts it. Two cells wide, on a quay or against a wall."""
    for sg in (-1, 1):
        p.shaftwork(sg * 0.82, 0.12, -0.5, 1.9, 0.36, course=0.3); p.put('cap', (sg * 0.82, 0.12, 2.0), (0.5, 0.5, 0.2), tint=PALE)
    timber(p, 'beam_0', (-1.0, 0.12, 1.72), (1.0, 0.12, 1.72), 0.22, 0.2); timber(p, 'beam_1', (-0.8, 0.12, 0.62), (0.8, 0.12, 0.62), 0.16, 0.14)
    for i in range(7): timber(p, plank(p), (-0.56 + i * 0.187, 0.14, -0.5), (-0.56 + i * 0.187, 0.14, 0.98 + p.rnd.uniform(-0.02, 0.02)), 0.18, 0.06, tint=0.8)
    for z in (-0.2, 0.3, 0.84): timber(p, 'strap', (-0.66, 0.09, z), (0.66, 0.09, z), 0.08, 0.025)
    for x in (-0.3, 0.3): timber(p, 'bar', (x, 0.1, 0.9), (x, 0.1, 1.68), 0.05, 0.05)
    p.put('hoop', (0, -0.12, 1.72), (0.72, 0.72, 0.06), tilt=(PI / 2, 0)); p.put('boss', (0, -0.15, 1.72), (0.18, 0.18, 0.12), tilt=(PI / 2, 0))
    for i in range(4):
        t = i * PI / 4; timber(p, 'bar', (-0.34 * math.cos(t), -0.12, 1.72 - 0.34 * math.sin(t)), (0.34 * math.cos(t), -0.12, 1.72 + 0.34 * math.sin(t)), 0.035, 0.03)


# ------------------------------------------------------------------ the pillars an encounter can bring down
def pillar(p, state):
    r = p.rnd
    p.collar('plinth', 0, 0, 0.14, 0.72, 0.12, 0.28); p.shaftwork(0, 0, 0, 0.3, 0.72, course=0.3)
    p.put('block', (0, 0, 0.25), (0.9, 0.9, 0.12), tint=PALE)
    p.put('ring', (0, 0, 0.41), (0.76, 0.76, 0.22), tint=PALE)
    if state == 'fallen':
        for i in range(2): p.put('drum', (0.02 * i, 0, 0.64 + i * 0.36), (0.6, 0.6, 0.36), turn=i * 0.4, tilt=(0.05 * i, 0.1 * i))
        p.put('rubble_0', (0.02, 0, 1.2), (0.5, 0.46, 0.26), jitter=0.4)
        for x, y, t in ((0.42, -0.42, 0.4), (-0.46, -0.3, 1.9), (0.3, 0.46, 2.6)): p.put('drum', (x, y, 0.27), (0.54, 0.54, 0.4), tilt=(PI / 2, t), turn=t, jitter=0.1)
        p.put('cap', (-0.35, 0.44, 0.2), (0.72, 0.72, 0.3), tilt=(1.9, 0.3), turn=0.9, tint=PALE)
        for i in range(14): a = r.uniform(0, 6.3); d = r.uniform(0.3, 0.62); p.put(f'rubble_{i % 3}', (math.cos(a) * d, math.sin(a) * d, 0.06), np.array((0.26, 0.22, 0.17)) * r.uniform(0.5, 1.1), turn=a, jitter=0.4)
        return
    z = 0.52
    for i in range(6):
        h = 0.345; off = 0.05 * math.sin(i * 2.1) if state == 'cracked' else 0
        p.put('drum', (off, off * 0.6, z + h / 2), (0.62, 0.62, h - 0.004), turn=i * PI / 4, tilt=(off * 0.5, off * 0.6)); z += h
        for a in range(4):  # slim shafts in the hollows of the octagon
            t = PI / 4 + a * PI / 2
            if state == 'cracked' and (i + a) % 3 == 0: continue
            p.put('shaft', (math.cos(t) * 0.33 + off, math.sin(t) * 0.33 + off * 0.6, z - h / 2), (0.15, 0.15, h), jitter=0.004, tint=PALE)
    capital(p, (0, 0, z + 0.22), (0.98, 0.98, 0.48))
    # what is left of the vault: one low course of its springing, and the rubble it was filled with
    z += 0.46; t = 0.0 if state == 'whole' else PI / 2; c, s_ = math.cos(t), math.sin(t)
    p.put('block', (0, 0, z + 0.1), (0.68, 0.68, 0.2), turn=t, tint=0.95)
    for i, (x, y, dz, w, d, h, a) in enumerate(((-0.15, -0.1, 0.29, 0.34, 0.3, 0.2, 0.1), (0.17, -0.13, 0.27, 0.28, 0.26, 0.15, 1.5), (0.07, 0.17, 0.3, 0.4, 0.24, 0.21, 0.05), (-0.03, 0.0, 0.42, 0.3, 0.24, 0.14, 0.7))):
        p.put(f'mid_{i}', (x * c - y * s_, x * s_ + y * c, z + dz), (w, d, h), turn=a + t, tilt=(r.uniform(-0.07, 0.07), r.uniform(-0.07, 0.07)), tint=0.92, jitter=0.03)
    for i in range(5): a = i * 1.3 + t; p.put(f'rubble_{i % 3}', (math.cos(a) * 0.27, math.sin(a) * 0.27, z + 0.24), np.array((0.18, 0.15, 0.12)) * r.uniform(0.7, 1.1), turn=a, tint=0.85, jitter=0.4)
    if state == 'cracked':
        for zz in (1.15, 1.9): p.put('hoop', (0.02, 0.01, zz), (0.84, 0.84, 0.09))
        for i in range(7): a = r.uniform(0, 6.3); p.put(f'rubble_{i % 3}', (math.cos(a) * 0.5, math.sin(a) * 0.5, 0.05), np.array((0.22, 0.2, 0.15)) * r.uniform(0.5, 1), turn=a, jitter=0.4)


@piece
def pillar_whole(p): pillar(p, 'whole')


@piece
def pillar_cracked(p): pillar(p, 'cracked')


@piece
def pillar_fallen(p): pillar(p, 'fallen')


def main():
    fresh()
    load_banks()
    import caldera, crypt_kit, crucible, furniture, wild  # noqa: E401, F401  the rooms' furniture, the rock, the ivy and what lies under the hill register themselves here
    asked = [a for a in sys.argv[1:] if not a.startswith('--')]
    names = asked or list(KIT)
    mats = materials()
    bpy.ops.mesh.primitive_plane_add(size=200, location=(30, -30, -0.52))
    ground = bpy.context.object
    done, total = [], 0
    for i, name in enumerate(names):
        p = Piece('mason_' + name, seed=sum(map(ord, name)))
        KIT[name](p); p.shade(next((t for k, t in TONES.items() if name.startswith(k)), None))
        path = p.write(); done.append(path); n = p.triangles(); total += n
        p.to_blender(mats, at=(i % 9 * 2.6, -(i // 9) * 3.2, 0))
        print(f'{name:14} {n:6} tris', flush=True)
    print('total', total)
    if '--sheet' in sys.argv: sheet(len(names), ground)
    if not asked:
        bpy.data.objects.remove(ground)
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_as_mainfile(filepath=str(BLENDS / 'kit.blend'), compress=True)
    # meshopt alone: optimize-glb.mjs would drop the texture coordinates of materials that carry no texture, and these get theirs in the game
    def slim(path):
        for _ in range(3):  # shortcut: gltf-transform fails now and then when several run at once
            if not subprocess.run(['node', 'node_modules/@gltf-transform/cli/bin/cli.js', 'meshopt', str(path), str(path)], cwd=ROOT, capture_output=True).returncode: return True
        print('FAILED to compress', path.name); return False
    if '--no-optimize' not in sys.argv:
        with ThreadPoolExecutor(4) as pool: assert all(pool.map(slim, done))
        print('glb total', sum(p.stat().st_size for p in done) // 1024, 'KB')
    if asked and (BLENDS / 'kit.blend').exists(): mend_kit(['mason_' + n for n in names])


def mend_kit(names):
    """Puts pieces built on their own in the place of the old ones in kit.blend, which the renders read."""
    patch = BLENDS / 'kit-patch.blend'
    bpy.data.libraries.write(str(patch), {bpy.data.objects[n] for n in names})
    bpy.ops.wm.open_mainfile(filepath=str(BLENDS / 'kit.blend'))
    home = {n: bpy.data.objects[n].location.copy() for n in names if n in bpy.data.objects}
    for n in home: bpy.data.objects.remove(bpy.data.objects[n])
    with bpy.data.libraries.load(str(patch)) as (src, dst): dst.objects = list(names)
    for n, ob in zip(names, dst.objects):
        bpy.context.scene.collection.objects.link(ob); ob.name = n
        if n in home: ob.location = home[n]
    assert all(n in bpy.data.objects for n in names)
    bpy.ops.outliner.orphans_purge(do_recursive=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(BLENDS / 'kit.blend'), compress=True)
    patch.unlink(); print('kit.blend mended:', *names)


def sheet(n, ground):
    """A contact sheet under neutral studio light: form and material before any mood."""
    sc = bpy.context.scene
    rows = (n - 1) // 9 + 1
    cam = bpy.data.objects.new('CAM', bpy.data.cameras.new('CAM')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type, cam.data.ortho_scale, cam.data.clip_end = 'ORTHO', min(n, 9) * 2.6 + 0.6, 300
    pitch = math.radians(55); cx, cy = (min(n, 9) - 1) * 1.3, -(rows - 1) * 1.6
    cam.location, cam.rotation_euler = (cx, cy - 60 * math.sin(pitch), 60 * math.cos(pitch) + 1), (pitch, 0, 0)
    sun = bpy.data.objects.new('SUN', bpy.data.lights.new('SUN', 'SUN')); sc.collection.objects.link(sun)
    sun.data.energy, sun.data.angle, sun.data.color, sun.rotation_euler = 3.4, 0.12, (1, 0.9, 0.78), (math.radians(48), 0, math.radians(35))
    sc.world.use_nodes = True; bg = sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.5, 0.6, 0.7, 1); bg.inputs[1].default_value = 0.45
    m = bpy.data.materials.new('floor'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (0.09, 0.1, 0.11, 1); ground.data.materials.append(m)
    sc.render.resolution_x = 2000; sc.render.resolution_y = int(2000 * (rows * 3.2 * math.cos(pitch) + 3.6) / cam.data.ortho_scale)
    sc.cycles.samples, sc.cycles.use_denoising = 24, True
    sc.render.filepath = str(ROOT / 'test-results/masonry/sheet.png')
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    import pieces  # once, under its own name: furniture.py registers its pieces there
    pieces.main()
