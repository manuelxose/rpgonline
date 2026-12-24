"""The castle of El asedio de la Torre Celestial, modelled as one work over the board's own plan.

    pnpm blender art/scripts/celestial_castle.py [--preview [cam ...]] [--bake] [--export] [--size 2048] [--spp 512] [--blend]

Three terraces climb from the plain to the mountain and the river comes down through the middle of them: along the canal between
crossing and armoury, under the great arch, over the Hall of Water on its aqueduct and out over the gate. Walls, floors and
openings follow packages/game-core/src/content/broken-tower.json (what blocks, blocks; what is walked on, is there); everything
else is design. The fires' light and the dusk are baked by Cycles in one light map. Materials: castle_textures.py. Pieces:
masonry.py. Runtime: apps/web/src/app/render/art/modelled-castle.ts.
Writes render/art/celestial-castle.json (the plan it stands on), test-results/castle/castle.raw.glb and light.npy. Then:
    python art/scripts/castle_textures.py --light
    node tools/optimize-glb.mjs test-results/castle/castle.raw.glb apps/web/public/assets/models/environment/celestial_castle.glb --webp
"""
import json
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from masonry import BLUE, COLOR_SCALE, Fr, GREEN, Mesh, RED, face

ROOT = Path(__file__).resolve().parents[2]
TEX = ROOT / 'apps/web/public/assets/textures/castle'
ALIAS = {'road': 'dressed'}                          # materials that share a picture
PLAN = ROOT / 'apps/web/src/app/render/art/celestial-castle.json'
LIGHT_MAX = 6.
box = lambda x0, x1, z0, z1: {(x, z) for x in range(x0, x1) for z in range(z0, z1)}
TOWER_CELLS = box(6, 9, 21, 25) | box(25, 28, 21, 25) | box(12, 14, 22, 25) | box(18, 20, 22, 25) | box(18, 22, 1, 5)   # what stands off the plan and is cut with it
STANDS = box(13, 14, 22, 23) | box(18, 19, 22, 23)     # the turrets of the water gate: they frame the fall, the doll's house keeps them
CANOPY = box(8, 10, 20, 22)
SHOTS = ROOT / 'test-results/castle'
MAP = json.loads((ROOT / 'packages/game-core/src/content/broken-tower.json').read_text(encoding='utf-8'))

level = lambda c: 0. if c == '.' else (int(c) if c.isdigit() else ord(c) - 55 if c.isupper() else 96 - ord(c)) * .5
X0, X1, Z0, Z1 = 8, 26, 1, 23                       # the castle's part of the board
T1, BED, T2, NEST, TOP, F2, F3 = 1., 4.5, 5., 6., 8., 11., 14.   # lower rooms, river over them, upper rooms, nest, their walks, the keep's floors
SKIN = .5                                           # each face of a wall is a skin this deep: niches are cut in it
FLAT = Fr(0, 0)
within = lambda x, z: X0 <= x < X1 and Z0 <= z < Z1
wall = lambda x, z: 0 <= z < len(MAP['rows']) and 0 <= x < 36 and MAP['rows'][z][x] == '#'
ground = lambda x, z: level(MAP['elevation'][z][x])
deck = lambda x, z: level(MAP['deck'][z][x]) if within(x, z) and MAP['deck'][z][x] != '.' else None
room = lambda x, z: within(x, z) and MAP['rows'][z][x] in '.,GFbsZ'
DIRS = {'S': (0, 1), 'N': (0, -1), 'E': (1, 0), 'W': (-1, 0)}
M = Mesh(11)
R = M.r


def top_of(x, z):
    """Height of the masonry on a wall cell."""
    if deck(x, z) is not None: return deck(x, z) - .16
    return 5. if z > 16 else TOP if z > 9 else 8.7


def cell_of(s, line, a):
    """The cell a face of the plan looks into at `a`."""
    k = math.floor(a); return {'S': (k, line), 'N': (k, line - 1), 'E': (line, k), 'W': (line - 1, k)}[s]


# ------------------------------------------------------------------ openings cut in the faces: (side, line) -> centre, width, foot, spring, rise, what is in it
NICHES = {
    ('S', 17): [(18.45, .7, 0, 1.4, .35, 'lamp'), (24.5, .8, 0, 1.4, .4, 'barrels'), (9.45, .8, 0, 1.35, .4, 'shelf')],
    ('W', 25): [(18.5, 1.0, .5, 1.5, .5, 'window'), (20.5, 1.0, .5, 1.5, .5, 'window'), (11.55, .9, .4, 1.1, .45, 'window'), (13.95, .5, .5, .9, .25, 'window'), (15.5, .9, .4, 1.1, .45, 'window'), (6.5, .7, .5, 1.0, .35, 'window')],
    ('N', 22): [(20.3, 1.1, .5, 1.6, .55, 'window'), (21.5, .9, 0, 1.4, .45, 'rack'), (23.6, 1.1, .5, 1.6, .55, 'window'), (11.2, .9, .5, 1.5, .45, 'window')],
    ('E', 9): [(19.5, 1.0, 0, 1.4, .5, 'lamp')],
    ('W', 13): [(17.5, .8, 0, 1.3, .4, 'crates')],
    ('E', 14): [(17.55, .8, 0, 1.35, .4, 'barrels')],
    ('N', 14): [(9.5, .8, 0, 1.3, .4, 'barrels'), (12.9, 1.1, 0, 1.35, .5, 'lamp')],
    ('S', 12): [(12.95, .8, 0, 1.35, .4, 'crates')],
    ('S', 10): [(11.5, .8, 0, 1.35, .4, 'shelf')],
    ('S', 11): [(23.6, 1.1, 0, 1.4, .5, 'rack')],
    ('N', 16): [(19.6, 1.0, 0, 1.35, .5, 'shelf'), (21.45, .7, 0, 1.3, .35, 'lamp')],
    ('S', 2): [(24., 1.6, 0, 1.4, .8, 'exit')],
}
OPPOSITE = {'S': ('N', -1), 'N': ('S', 1), 'E': ('W', -1), 'W': ('E', 1)}
LIGHTS = []                                         # x, h, z, power, radius
def light(x, h, z, power, r=.07): LIGHTS.append((x, h, z, power, r))
LAMP = .28, 1.34                                     # where a road lantern burns: out from its post, up


COLD = np.array((.60, .70, .80))                    # worked stone out in the weather
def coarse(f, *a, **k):
    """Runs `f` with less of the light map: outside the light is even."""
    was, M.fine = M.fine, .4; f(*a, **k); M.fine = was
def cold(f, *a, **k): coarse(M.dyed, COLD, f, *a, **k)
def tone(): return R.choice([(1, 1, 1), (.86, .92, 1), (1.1, 1.04, .96), (1, .98, .95), (.8, .85, .82), (.76, .86, .66)])   # stone by stone; the last is moss
def stoned(fr, a, h, c, w, hh, d, bevel=.035): coarse(M.dyed, COLD * tone(), M.block, fr, a, h, c, w, hh, d, bevel=bevel, jit=.03, back=fr is FLAT)


def weather(s, line, a0, a1, foot, top, holes):
    """What makes a wall a wall and not a box: a battered footing of great stones, others that stand proud all the way up."""
    fr = face(s, line); g = foot + (2. if s in 'SE' else 1.2); clear = lambda a, h, w: not any(min(q[0] for q in l) - .3 < a + w / 2 and max(q[0] for q in l) + .3 > a - w / 2 and min(q[1] for q in l) - .45 < h < max(q[1] for q in l) + .3 for l in holes)
    dry = lambda a: not (s == 'S' and line == 23 and 12.4 < a < 19.6 or s in 'EW' and line in (14, 18) and 9 < a < 23 or s == 'S' and line == 17 and 13.9 < a < 18.1)
    if top - g > 2.2:
        y = g - .9; k = 0
        while y < g + 1.45:
            hh = R.uniform(.3, .46); d = max(.05, .5 - .26 * (y - g + .9) / 1.15 + R.uniform(-.03, .03)); a = a0 + (.0 if k % 2 else R.uniform(-.2, 0))
            while a < a1 - .03:
                w = min(R.uniform(.42, 1.0), a1 - a); w = a1 - a if a1 - a - w < .2 else w
                if dry(a + w / 2) and clear(a + w / 2, y, w): stoned(fr, a + w / 2, y, d - .32 + R.uniform(-.02, .04), w - .02, hh - .018, .64, .05)
                a += w
            y += hh; k += 1
    for _ in range(int((a1 - a0) * (top - g) * .85)):
        a, h, w = R.uniform(a0 + .2, a1 - .2), R.uniform(g + .2, top - .4), R.uniform(.26, .62)
        if a - w / 2 > a0 and a + w / 2 < a1 and clear(a, h, w): stoned(fr, a, h, -.1 + R.uniform(-.01, .055), w, R.uniform(.18, .34), .3)


def cope(x, z, top):
    """The top of a wall nobody walks on: its last stones, some of them gone."""
    for i in range(2):
        for k in range(2):
            if R.random() < .82: stoned(FLAT, x + .25 + i * .5, top - .04, z + .25 + k * .5, .49, R.choice([.12, .16, .3, .46]) * R.uniform(.8, 1.1), .49, .04)


def fill_niche(side, line, a, w, foot, spring, rise, kind):
    fr = face(side, line); b = ground(*cell_of(side, line, a)) + foot; back = -SKIN + .02
    M.dress(fr, a, w, b, spring, rise)
    if kind == 'shelf': M.shelf(fr, a, b, back, w - .16, min(1.55, spring + rise * .5), .26); light(*(fr.p(a, b + spring + .1, .02)), 5, .04)
    elif kind == 'lamp':
        M.block(fr, a, b, back + .18, w - .1, .5, .34, bevel=.03); M.candle(*fr.xz(a - .15, back + .2), b + .5, 3); M.candle(*fr.xz(a + .2, back + .16), b + .5, 2); light(*fr.p(a, b + .85, back + .22), 9, .05)
    elif kind == 'barrels':
        for i in (-1, 1): p = fr.p(a + i * w * .22, 0, -.24); M.barrel(p[0], p[2], b, R.uniform(.85, 1.05))
        p = fr.p(a, 0, -.26); M.barrel(p[0], p[2], b + .46, .8)
    elif kind == 'crates':
        p = fr.p(a - w * .2, 0, -.24); M.crate(p[0], p[2], b, .42, R.uniform(-9, 9)); p = fr.p(a + w * .24, 0, -.22); M.crate(p[0], p[2], b, .34, R.uniform(-15, 15)); p = fr.p(a - w * .15, 0, -.25); M.sack(p[0], p[2], b + .42, .8)
    elif kind == 'rack': M.rack(fr, a, b, back, w - .2, 5)
    elif kind == 'window': M.block(fr, a, b - .1, -.2, w + .16, .1, .56, bevel=.03); M.window(fr, a, b, w * .74, spring, -SKIN - .1, rise * .9)
    elif kind == 'exit':                            # a double door on the mountain road, one leaf open on the dark
        M.dyed(.05, M.box, fr, 'dressed', a - w / 2, a + w / 2, b, b + spring + rise, back - .02, back)
        for i in range(4): x = a - w / 2 + .1 + i * .19; M.beam(fr.p(x, b + .02, -.3), fr.p(x, b + spring + rise * (.25 + .2 * i), -.3), .185, .07)
        for h in (.3, 1.2): M.beam(fr.p(a - w / 2, b + h, -.25), fr.p(a - .05, b + h, -.25), .03, .09, 'iron')


# ------------------------------------------------------------------ walls, from the plan
def structure():
    runs = {}
    for z in range(Z0, Z1):
        for x in range(X0, X1):
            if not wall(x, z): continue
            for s, (dx, dz) in DIRS.items():
                n = (x + dx, z + dz)
                if wall(*n): continue
                inside = room(*n); foot = ground(*n) - (.55 if inside else 2. if s in 'SE' else 1.2); top = round(top_of(x, z), 2)
                if foot > top - .1: continue        # under the mountain
                runs.setdefault((s, {'S': z + 1, 'N': z, 'E': x + 1, 'W': x}[s], inside, foot, top), []).append(x if s in 'SN' else z)
            o = {s: not wall(x + d[0], z + d[1]) for s, d in DIRS.items()}   # what is between the skins of a thick wall
            a0, a1, c0, c1 = x + SKIN * o['W'], x + 1 - SKIN * o['E'], z + SKIN * o['N'], z + 1 - SKIN * o['S']
            if deck(x, z) is None and (x, z) not in TOWER_CELLS: cope(x, z, top_of(x, z))
            if a1 - a0 > .01 and c1 - c0 > .01: M.owned(x + .5, z + .5, M.box, FLAT, 'ashlar', a0, a1, min(ground(x + d[0], z + d[1]) for d in DIRS.values()) - .5, top_of(x, z) - .01, c0, c1)
    for (s, line, inside, foot, top), cells in runs.items():
        cells.sort(); start = prev = cells[0]
        for c in cells[1:] + [None]:
            if c is not None and c == prev + 1: prev = c; continue
            skin(s, line, start, prev + 1, foot, top, inside); start = prev = c


def skin(s, line, a0, a1, foot, top, inside):
    fr = face(s, line); holes = []; mine = [n for n in NICHES.get((s, line), []) if a0 < n[0] < a1] if inside else []; o, d = OPPOSITE[s]
    for n in mine: holes.append(M.arch(n[0], n[1], foot + .55 + n[2], n[3], n[4])); fill_niche(s, line, *n)
    for n in [] if inside else NICHES.get((o, line + d), []):   # its windows, seen from outside
        if n[5] == 'window' and a0 < n[0] < a1: b = ground(*cell_of(o, line + d, n[0])) + n[2]; w = n[1] * .74; holes.append(M.arch(n[0], w, b, n[3], n[4] * .9)); M.dress(fr, n[0], w, b, n[3], n[4] * .9, d=.2); M.block(fr, n[0], b - .13, .04, n[1] + .1, .13, .3)
    if s == 'S' and line == 17 and a0 == 22:        # the old stair to the armoury, walled up
        holes.append(M.arch(23, 1.5, 2., 1.7, .7)); M.dress(fr, 23, 1.5, 2.2, 1.5, .7, d=.3, proud=.06); h = 1.7
        while h < 4.4:
            x = 22.2
            while x < 23.8: w = min(R.uniform(.2, .42), 23.85 - x); M.dyed(.78, M.block, fr, x + w / 2, h, -.22 + R.uniform(-.05, .04), w - .015, .2, .3); x += w
            h += .205
    shape = [(a0, foot), (a1, foot), (a1, top), (a0, top)]
    out = 'ashlar' if inside else 'rampart'
    if s in 'NW' and not inside and top > 8.2: shape = M.ragged(a0, a1, foot, lambda a: top - .1 + .3 * math.sin(a * 2.1))
    (M.prism if inside else lambda *a, **k: coarse(M.prism, *a, **k))(fr, out, shape, -SKIN, 0, holes, reveal='dressed')
    if not inside: weather(s, line, a0, a1, foot, top, holes)
    if inside:                                       # a worn plinth along the rooms
        x = a0
        while x < a1 - .02:
            w = min(R.uniform(.45, .8), a1 - x)
            if not any(abs(x + w / 2 - n[0]) < (n[1] + w) / 2 + .1 and n[2] == 0 for n in mine): M.block(fr, x + w / 2, foot + .55, .03, w - .01, .2, .12)
            x += w
    elif s != 'N':                                   # quoins where a face ends at an outer corner
        for e, d in ((a0, 1), (a1, -1)):
            h = max(foot, -1.2); k = 0
            while h < top - .1: hh = R.uniform(.24, .32); w = .5 if k % 2 else .3; stoned(fr, e + d * w / 2, h, -.13, w, min(hh, top - h) - .012, .36); h += hh; k += 1
        x = a0                                       # a string course halfway up
        while x < a1 - .02: w = min(R.uniform(.4, .75), a1 - x); (top - foot > 3.5) and cold(M.block, fr, x + w / 2, top - 1.25, .02, w - .012, .14, .16); x += w


def portal(s, l0, l1, a0, a1, spring, rise, top, foot):
    """Masonry over a way through a wall between two grid lines, with worked arches on both faces."""
    lo, hi = min(l0, l1), max(l0, l1); other = {'S': 'N', 'E': 'W'}[s]; fr = face(s, hi); m, w = (a0 + a1) / 2, a1 - a0
    arc = [(m + w / 2 * math.cos(t), foot + spring + rise * math.sin(t)) for t in (math.pi * i / 14 for i in range(15))]
    M.prism(fr, 'ashlar', [(a0, top), (a1, top)][::-1] + arc[::-1], -(hi - lo), 0, reveal='dressed')
    M.dress(fr, m, w - .02, foot, spring, rise, d=.3, proud=.05); M.dress(face(other, lo), m, w - .02, foot, spring, rise, d=.3, proud=.05)


# ------------------------------------------------------------------ floors
def slab(mat, x0, x1, z0, z1, h, t=.17): M.box(FLAT, mat, x0, x1, h - t, h, z0, z1)


def planks(x0, x1, z0, z1, h, along='x', gap=0.):
    """An oak floor on its joists: boards laid one by one, some short of the edge."""
    a0, a1, c0, c1 = (x0, x1, z0, z1) if along == 'x' else (z0, z1, x0, x1); P = (lambda a, y, c: (a, y, c)) if along == 'x' else (lambda a, y, c: (c, y, a))
    c = c0
    while c < c1 - .02:
        w = min(R.uniform(.15, .24), c1 - c)
        if c1 - c - w < .08: w = c1 - c
        a = a0
        while a < a1 - .02:
            L = min(R.uniform(1.4, 3.), a1 - a); L = a1 - a if a1 - a - L < .5 else L
            if R.random() >= gap: M.beam(P(a + .004 - gap * R.uniform(0, .8), h - .03, c + w / 2), P(a + L - .004 + gap * R.uniform(-.8, .5), h - .03 + R.uniform(-.006, .004), c + w / 2), w - .012, .06)
            a += L
        c += w
    a = a0 + .12
    while a < a1: M.beam(P(a, h - .15, c0), P(a, h - .15, c1), .11, .18); a += .5


def flight(x0, x1, z0, z1, h0, h1, n):
    """A stone stair from (z0, h0) to (z1, h1)."""
    for i in range(n):
        a, b = z0 + (z1 - z0) * i / n, z0 + (z1 - z0) * (i + 1) / n; h = h0 + (h1 - h0) * (i + 1) / n + .02; x = x0
        while x < x1 - .02: w = min(R.uniform(.6, 1.1), x1 - x); w = x1 - x if x1 - x - w < .3 else w; M.block(FLAT, x + w / 2, h - .34, (a + b) / 2 + .01, w - .008, .345, abs(b - a) + .03, bevel=.018, jit=.006); x += w


def gallery(p, q, n, skip, b0, b1):
    """An oak gallery's edge: posts with braces, a beam along it."""
    was, M.tint = M.tint, M.tint * 1.5; p, q = np.array(p, float), np.array(q, float); M.beam((p[0], b1 - .3, p[1]), (q[0], b1 - .3, q[1]), .16, .2); d = (q - p) / np.linalg.norm(q - p)
    for i in range(n + 1):
        if i in skip: continue
        x, z = p + (q - p) * i / n; M.block(FLAT, x, b0, z, .26, .14, .26); M.beam((x, b0 + .1, z), (x, b1 - .38, z), .15)
        for s in (-1, 1):
            if 0 <= i + s <= n: M.beam((x + d[0] * s * .04, b1 - 1.0, z + d[1] * s * .04), (x + d[0] * s * .55, b1 - .38, z + d[1] * s * .55), .09)
    M.tint = was


STONE = {(10, 16), (11, 16), (14, 16), (15, 16), (16, 16), (17, 16), (18, 12), (18, 13), (13, 19), (13, 20), (20, 10), (21, 10), (8, 12), (8, 13)}   # walks over an arch
def floors():
    # one bottom under it all, facing down: through a wall cut open from above there is always a back of something to draw the section on
    M.fine, was = .01, M.fine; q = [(0, 0), (1, 0), (1, 1), (0, 1)]
    for x in range(X0, X1):
        for z in range(Z0, Z1): M.add('ashlar', [(x + a, -1.4, z + c) for a, c in q], q, M.chart(), q)
    M.fine = was
    # one slab under everything a breach may bare
    for x0, x1, z0, z1, h in ((9, 13, 17, 22, T1), (13, 14, 19, 21, T1), (14, 25, 17, 22, T1), (15, 17, 22, 23, T1), (8, 14, 12, 14, T2), (10, 12, 10, 12, T2), (10, 12, 14, 15, T2), (18, 26, 12, 14, T2), (19, 25, 11, 12, T2), (19, 25, 14, 15, T2), (19, 22, 15, 16, T2), (24, 25, 15, 16, T2),
                              (20, 22, 9, 10, NEST), (18, 25, 6, 9, NEST), (23, 25, 2, 6, NEST)): slab('paving', x0, x1, z0, z1, h + .02, .5)
    climb = lambda x0, x1: [flight(x0, x1, z, z - 1, a, b, 4) for z, a, b in ((18, T1, 2.5), (17, 2.5, 3.5), (16, 3.5, T2))]   # the treads of terrain.ts
    climb(10, 12); flight(20, 22, 11, 10, T2, NEST, 4); M.own = lambda p: (p[0], 15.5); climb(22, 24); M.own = None   # what a breach bares is not cut with it
    for s, line in (('E', 22), ('W', 24)): M.box(face(s, line), 'ashlar', 16, 17, 1., TOP - .02, -.3, 0); M.box(face(s, line), 'ashlar', 15, 16, 2., T2 - .02, -.3, 0)
    M.box(face('N', 15), 'ashlar', 22, 24, 3.6, T2 - .02, -.3, 0)
    for z in range(9, 23):                           # masonry floors: whatever the walls carry
        x = X0
        while x < X1:
            stone = lambda k: deck(k, z) not in (None, BED) and (wall(k, z) or (k, z) in STONE); h = deck(x, z)
            if not stone(x): x += 1; continue
            e = x
            while e < X1 and stone(e) and deck(e, z) == h: e += 1
            slab('paving', x, e, z, z + 1, h + .02); x = e
    planks(9, 10, 17, 22, T2 + .02, 'z'); planks(18, 25, 17, 18, T2 + .02); planks(19, 25, 11, 12, TOP + .02); planks(9, 10, 12, 14, TOP + .02, 'z'); planks(10, 12, 10, 11, TOP + .02)
    gallery((10, 18), (10, 22), 2, (2,), T1, T2); gallery((18, 18), (22, 18), 2, (0,), T1, T2); gallery((22, 18), (24, 18), 1, (0,), T1, T2); gallery((24, 18), (25, 18), 1, (0, 1), T1, T2)
    gallery((19, 12), (22, 12), 1, (0,), T2, TOP); gallery((22, 12), (25, 12), 1, (0, 1), T2, TOP); gallery((10, 12), (10, 14), 1, (), T2, TOP); gallery((10, 11), (12, 11), 1, (0, 1), T2, TOP)
    # edges: battlements to the outside and to the lower court, oak railings over the rooms, open where a ladder comes up
    ways = {((l['cells'][1]['x'], l['cells'][1]['y'], l['cells'][1].get('z', 0)), (l['cells'][0]['x'], l['cells'][0]['y'])) for l in MAP['links'] if l['kind'] == 'ladder'}
    edges = {}
    for z in range(9, 23):
        for x in range(X0, X1):
            h = deck(x, z)
            if h in (None, BED) or 12 <= z < 14 and 14 <= x < 18: continue
            for s, (dx, dz) in DIRS.items():
                n = (x + dx, z + dz); t = deck(*n)
                if (t is not None and t >= h - .6) or (wall(*n) and top_of(*n) > h - .3) or ((x, z, 1), n) in ways: continue
                if x == 8 and z < 14 and s == 'W' or z == 9 and s == 'N' or x == 13 and z == 9 and s == 'E': continue   # the keep's own walls
                out = not within(*n) or n[0] in (6, 7) or (z == 16 and s == 'S') or (z == 10 and s == 'N') or (14 <= n[0] < 18)
                edges.setdefault((s, {'S': z + 1, 'N': z, 'E': x + 1, 'W': x}[s], out, h), []).append(x if s in 'SN' else z)
    for (s, line, out, h), c in edges.items():
        c.sort(); start = prev = c[0]
        for k in c[1:] + [None]:
            if k is not None and k == prev + 1: prev = k; continue
            fr = face(s, line)
            if out: cold(M.battlement, fr, start, prev + 1, h + .02, 0, broken=.16); cold(M.corbels, fr, start, prev + 1, h)
            else: M.balustrade(fr, start + .06, prev + 1 - .06, h + .02, -.08)
            start = prev = k
    for s, line, a0, a1, h in (('S', 23, 8, 12.6, 5.), ('S', 23, 19.4, 26, 5.), ('E', 26, 17, 23, 5.), ('E', 26, 10, 17, TOP), ('S', 17, 25, 26, TOP)): cold(M.battlement, face(s, line), a0, a1, h, .02, broken=.14); cold(M.corbels, face(s, line), a0, a1, h)
    # mill stairs where the plan has ladders
    for l in MAP['links']:
        if l['kind'] != 'ladder': continue
        lo, hi = l['cells']; dx, dz = hi['x'] - lo['x'], hi['y'] - lo['y']; at = lambda c: ground(c['x'], c['y']) if not c.get('z') else deck(c['x'], c['y']) if c['z'] == 1 else (F2, F3)[c['z'] - 2]
        s = {(1, 0): 'W', (-1, 0): 'E', (0, 1): 'N', (0, -1): 'S'}[dx, dz]; line = {'W': hi['x'], 'E': hi['x'] + 1, 'N': hi['y'], 'S': hi['y'] + 1}[s]; b0, b1 = at(lo), at(hi)
        M.ladder(face(s, line), (lo['x'] if s in 'NS' else lo['y']) + .5, b0 + .02, b1 + .02, .02, .18 * (b1 - b0))


# ------------------------------------------------------------------ the river's own works
def river():
    # the canal's banks where the floors come down to it, and the bridge between crossing and armoury
    for s, line in (('E', 14), ('W', 18)): M.box(face(s, line), 'ashlar', 12, 14, 3.2, T2 - .1, -.4, 0); [M.block(face(s, line), 12.17 + i * .335, T2 - .12, -.12, .32, .14, .34, bevel=.03) for i in range(6)]
    for x in (15.33, 16.67):                         # piers with cutwaters upstream and down
        M.box(FLAT, 'ashlar', x - .16, x + .16, 3.2, T2 - .16, 12.1, 13.9)
        for z, k in ((12.1, -.3), (13.9, .3)): q = [(x - .16, 3.2, z), (x, 3.2, z + k), (x + .16, 3.2, z)]; t = [(p[0], T2 - .2, p[2]) for p in q]; M.convex('dressed', [q, t, [q[0], q[1], t[1], t[0]], [q[1], q[2], t[2], t[1]], [q[2], q[0], t[0], t[2]]])
    for x0, x1 in ((14, 15.33), (15.33, 16.67), (16.67, 18)):
        z = 12.
        while z < 13.98: w = min(R.uniform(.38, .6), 14 - z); w = 14 - z if 14 - z - w < .25 else w; M.block(FLAT, (x0 + x1) / 2, T2 - .17, z + w / 2, x1 - x0 - .01, .19, w - .012, bevel=.025, jit=.004); z += w
    for z in (12.07, 13.93): M.balustrade(face('S', z), 14.0, 18.0, T2 + .02, 0, h=.55, post=1.33)
    # the great arch, and the wall under it that holds the canal back from the hall
    portal('S', 16, 17, 14, 18, 1.3, 1.75, TOP - .16, BED - .2); M.box(face('S', 17), 'ashlar', 14, 18, T1 - .5, BED - .1, -.5, .03)
    for i in range(12): x = 14.18 + i * .331; h = BED + 1.1 + 1.75 * math.sqrt(max(0, 1 - ((x - 16) / 2) ** 2)); M.beam((x, h + .1, 16.5), (x, h - .55 - .12 * (i % 2), 16.5), .06, .06, 'iron')   # what is left of its portcullis
    # the aqueduct over the hall: bed, kerbs, an arcade to the hall and ribs across the aisle
    M.own = lambda p: (p[0], min(p[2], 22.9))      # what leans out over the pool is cut with the wall that carries it
    b = BED - .05; slab('dressed', 14, 18, 17, 23.1, b, .16); M.box(FLAT, 'ashlar', 14, 18, b - .42, b - .16, 17, 22)
    e, w, arcs = face('E', 18.1), face('W', 17.72), ((18, 1.72), (19.5, .72), (21, 1.72)); crown = b - .1
    outline = [(17, crown), (17, 2.9)]
    for c, k in arcs: r = min(k / 2, .8); outline += [(c - k / 2, 2.9)] + [(c - k / 2 * math.cos(t), 2.9 + r * math.sin(t)) for t in (math.pi * i / 12 for i in range(13))]
    M.prism(e, 'ashlar', outline + [(22, 2.9), (22, crown)], -.38, 0, reveal='dressed')
    for c, k in arcs:
        for f in (e, w): M.dress(f, c, k, 2.899, .001, min(k / 2, .8), d=.2, proud=.04, stones=9 if k > 1 else 5)
    for z in (17.07, 19., 20., 21.93):
        half = .07 if z in (17.07, 21.93) else .14; M.box(FLAT, 'dressed', 17.68, 18.14, T1, T1 + .28, z - half - .05, z + half + .05); M.box(FLAT, 'ashlar', 17.72, 18.1, T1 + .28, 2.9, z - half, z + half); M.box(FLAT, 'dressed', 17.66, 18.16, 2.76, 2.92, z - half - .06, z + half + .06)
        arc = [(16 - .14 - 1.86 * math.cos(t), 2.6 + 1.45 * math.sin(t)) for t in (math.pi * i / 14 for i in range(15))]; M.prism(Fr(0, z), 'dressed', [(14, 2.6), (14, b - .4), (17.75, b - .4), (17.75, 2.6)] + arc[::-1], -half, half)   # ribs
    for f, a1 in ((face('E', 18.1), 22.9), (face('W', 13.9), 22.9)):
        M.box(f, 'ashlar', 17, a1, b - .1, T2 + .12, -.22, 0); a = 17.
        while a < a1 - .02: k = min(R.uniform(.45, .8), a1 - a); M.block(f, a + k / 2, T2 + .1, -.11, k - .014, .13, .32, bevel=.025); a += k
    # the lip, worn by the water, on great corbels over the gate
    for x, w in ((14.5, .95), (15.5, .98), (16.5, .96), (17.5, .95)): M.block(FLAT, x, b - .3, 23.05, w, .3 - .02 * (x in (15.5, 16.5)), .7, bevel=.07)
    for x in (14.3, 15.0, 17.0, 17.7): M.block(FLAT, x, b - .62, 23.12, .3, .34, .42, bevel=.09); M.block(FLAT, x, b - .9, 23.06, .26, .3, .26, bevel=.07)
    # the gate behind the fall and its steps down to the pool
    portal('S', 22, 23, 15, 17, 1.45, .9, b - .3, T1); M.box(face('S', 23), 'ashlar', 14, 15, b - .35, b - .2, -1, 0)
    for i in range(6): M.block(FLAT, 15.45, T1 - .25 * i - .5, 23.1 + i * .2, 1.12 + .08 * i, .5, .24, bevel=.035); M.block(FLAT, 16.55, T1 - .25 * i - .5, 23.1 + i * .2, 1.12 + .08 * i, .5, .24, bevel=.035)
    for x in (14.72, 17.28): M.block(FLAT, x, -1.2, 23.4, .34, 2.3, .8, bevel=.06); M.block(FLAT, x, 1.08, 23.36, .42, .14, .84, bevel=.05)
    M.own = None


# ------------------------------------------------------------------ the broken keep
def keep():
    n, w = face('N', 9), face('W', 8); inn, inw = face('S', 10), face('E', 9)
    fall = lambda a: 16.9 - max(0, a - 11.) * 2.15 + .4 * math.sin(a * 2.9)
    west = lambda a: 16.7 - max(0, a - 12.2) * 2.45 + .35 * math.sin(a * 3.1)
    wn = [(11.35, .8, TOP + .6, 1.2, .42), (12.8, .7, TOP + .6, 1.0, .36)]; ww = [(12.7, .8, TOP + .6, 1.15, .42), (14.1, .6, TOP + .65, .9, .3)]; un = [(11.2, .85, F2 + .55, 1.1, .45), (12.35, .6, F2 + .6, .8, .3)]; uw = [(12.1, .8, F2 + .55, 1.1, .42)]
    hole = lambda l, k=1.: [M.arch(a, s * k, b, h, r * k) for a, s, b, h, r in l]
    crown = [(10.75, .55, F3 + .7, 1.2, .5)]; crownw = [(11.6, .55, F3 + .7, 1.2, .5)]
    M.prism(n, 'rampart', M.ragged(8, 14, TOP - .3, fall), -.45, 0, hole(wn + un + crown), reveal='dressed'); M.prism(inn, 'plaster', M.ragged(8.9, 13.95, TOP, lambda a: min(F3 - .25, fall(a) - .35)), -.55, 0, hole(wn + un, 1.2), reveal='dressed')
    M.prism(w, 'rampart', M.ragged(9, 15, TOP - .3, west), -.45, 0, hole(ww + uw + crownw), reveal='dressed'); M.prism(inw, 'plaster', M.ragged(10, 14.95, TOP, lambda a: min(F3 - .25, west(a) - .35)), -.55, 0, hole(ww + uw, 1.2), reveal='dressed')
    for f, l, a0, a1, t in ((n, wn + un + crown, 10.3, 13.9, fall), (w, ww + uw + crownw, 11.3, 14.9, west)):
        for _ in range(46):
            a, h, k = R.uniform(a0, a1), R.uniform(TOP, 16), R.uniform(.26, .6)
            if h < t(a) - .5 and not any(abs(a - q[0]) < q[1] / 2 + .3 + k / 2 and q[2] - .4 < h < q[2] + q[3] + q[4] + .3 for q in l): stoned(f, a, h, -.1 + R.uniform(0, .05), k, R.uniform(.18, .32), .3)
        a = a0
        while a < a1: k = R.uniform(.3, .55); (R.random() < .75) and stoned(f, a + k / 2, t(a + k / 2) - .12, -.22, k - .02, R.uniform(.18, .42), .4, .05); a += k   # the last stones of the broken top
    for f, l in ((n, crown), (w, crownw)): [cold(M.dress, f, a, q, b, h, r, d=.3) for a, q, b, h, r in l]
    for f, l in ((n, wn + un), (w, ww + uw)):
        for a, s, b, h, r in l: M.dress(f, a, s, b, h, r, d=.22); M.block(f, a, b - .12, .05, s + .3, .12, .3); M.window(f, a, b, s, h, -.3, r)
    for f, a0, a1, h in ((n, 8, 13.6, F2), (w, 9, 14.3, F2), (n, 8, 14, TOP), (w, 9, 15, TOP), (n, 8, 11.7, F3), (w, 9, 12.9, F3)):   # string courses at each floor
        x = a0
        while x < a1 - .02: k = min(R.uniform(.4, .7), a1 - x); M.block(f, x + k / 2, h - .16, .03, k - .012, .15, .16); x += k
    for h in np.arange(TOP + .1, 14.6, .29):         # quoins up the corner that still stands
        k = int(h / .29) % 2; M.block(n, 8 + (.27 if k else .17), h, -.14, .54 if k else .34, .28, .36, bevel=.03); M.block(w, 9 + (.17 if k else .27), h, -.14, .34 if k else .54, .28, .36, bevel=.03)
    # floors: boards that end where they broke, the beams beyond them
    planks(10, 13, 10, 11, F2 + .02); planks(9, 10.4, 11, 14, F2 + .02, 'z'); planks(10, 12, 9.4, 11, F3 + .02); planks(8.4, 10, 11, 13, F3 + .02, 'z')
    for x in (10.3, 11.4, 12.5): M.beam((x, F2 - .28, 9.6), (x, F2 - .3, 11 + R.uniform(.1, .5)), .15, .2)
    for z in (11.6, 12.7, 13.7): M.beam((8.6, F2 - .28, z), (10.3 + R.uniform(.1, .5), F2 - .3, z), .15, .2)
    for x, z, b, t in ((13, 11, TOP, F2), (10.4, 14, TOP, F2), (12, 11, F2, F3), (10, 11, F2, F3), (10, 13, F2, F3)):
        M.beam((x - .02, b, z - .02), (x - .02, t - .35, z - .02), .16)
        for dx, dz in ((-1, 0), (0, -1)): M.beam((x, t - 1., z), (x + dx * .6, t - .38, z + dz * .6), .09)
    for p, q, h in (((10, 11), (13.2, 11), F2), ((10.4, 11), (10.4, 14.2), F2), ((10, 11), (12.2, 11), F3), ((10, 11), (10, 13.2), F3), ((8.4, 13), (10.2, 13), F3), ((12, 9.4), (12, 11.2), F3)): M.beam((p[0], h - .3, p[1]), (q[0], h - .3, q[1]), .17, .22)
    for f, a0, a1, h in ((face('S', 11), 10.5, 12.95, F2), (face('E', 13), 10.05, 10.95, F2), (face('E', 10.4), 11.1, 13.95, F2), (face('S', 14), 9.95, 10.35, F2), (face('S', 11), 10.1, 11.95, F3), (face('E', 12), 9.5, 10.95, F3), (face('E', 10), 11.1, 12.95, F3), (face('S', 13), 8.5, 9.95, F3)): M.balustrade(f, a0, a1, h + .02, -.08)
    # the round stair, whole to its roof
    cx, cz, r = 9., 10., 1.2
    M.lathe(cx, cz, [(r - .25, 10.2), (r + .1, 10.7), (r + .1, 10.85), (r, 10.9), (r, 18.2), (r + .16, 18.42), (r + .16, 18.6), (0, 18.6)], 26, 'rampart')
    for i in range(18): t = i * math.pi / 9; f = Fr(cx, cz, (-math.sin(t), math.cos(t)), (math.cos(t), math.sin(t))); cold(M.block, f, 0, 18.22, r + .1, .17, .24, .24)
    for h in (13.9, 16.2): ring(cx, cz, r, h)
    for t, h in ((.8, 16.9), (2.6, 12.2), (4.2, 13.4), (5.4, 16.9), (3.4, 16.9), (2., 16.9), (.8, 14.6), (3.4, 14.6)):
        f = Fr(cx + math.cos(t) * r, cz + math.sin(t) * r, (-math.sin(t), math.cos(t)), (math.cos(t), math.sin(t))); M.dress(f, 0, .32, h, .6, .16, d=.16, stones=5); M.window(f, 0, h, .32, .6, .02, .16)
    M.cone(cx, cz, r + .16, 18.6, 5.4, 20)
    # the chambers: they were lived in
    M.shelf(inn, 12.1, TOP + .02, 0, .9, 1.5); M.bed(9.45, 14.6, TOP + .02, 90, .9); M.rug(9.5, 13., TOP + .02, 1.6, .8, 90, BLUE); M.banner(inw, 11.3, TOP + 2.5, 0, .5, 1.4)
    M.shelf(inn, 11.8, F2 + .02, 0, .7, 1.2); M.bed(9.4, 13.3, F2 + .02, 90, .85); M.table(11.9, 10.4, F2 + .02, .7, .4, 0, benches=False); M.rug(11.0, 10.55, F2 + .02, 1.3, .6, 0, RED); M.crate(12.7, 10.3, F2 + .02, .34, 12)
    M.barrel(11.7, 9.8, F3 + .02, .9); M.crate(8.8, 12.6, F3 + .02, .36, 20); M.rubble(12.6, 10.6, TOP + .02, .4, 8, .2); M.rubble(12.6, 10.6, F2 + .02, .3, 5, .16)
    for x, h, z, p in ((11.4, TOP + 2.0, 10.5, 32), (9.5, TOP + 2.0, 13., 30), (11.4, F2 + 2., 10.5, 30), (9.6, F2 + 2., 12.4, 28)): light(x, h, z, p); M.chandelier(x, z, h - .15, (F2 if h < F2 else F3) - .35, .22)


# ------------------------------------------------------------------ towers, buttresses, the loggia
def ring(x, z, r, h, hh=.17, out=.07):
    """A course of worked stone round a tower."""
    n = round(14 * r)
    for i in range(n): t = (i + .5) * 2 * math.pi / n; cold(M.block, Fr(x + math.cos(t) * r, z + math.sin(t) * r, (-math.sin(t), math.cos(t)), (math.cos(t), math.sin(t))), 0, h, out - .11, 2 * math.pi * r / n * .97, hh, .22, bevel=.025)


def round_tower(x, z, r, foot, top, cone, win, seg=28, drum=1.):
    """A tower: battered foot, proud stones, corbelled gallery with its merlons, and over it a slimmer drum under the spire."""
    out = r + .24; at = lambda t, q: Fr(x + math.cos(t) * q, z + math.sin(t) * q, (-math.sin(t), math.cos(t)), (math.cos(t), math.sin(t)))
    M.lathe(x, z, [(r + .5, foot), (r + .32, foot + 1.4), (r + .05, foot + 3.1), (r, foot + 3.2), (r, top - .5), (out, top - .14), (out, top + .3), (out - .2, top + .3), (out - .2, top + .02), (0, top + .02)], seg, 'rampart')
    for h in (foot + 3.15, (foot + 3.15 + top) / 2 + .2, top - .16): ring(x, z, out if h > top - .3 else r, h)
    n = round(13 * r)
    for i in range(n): t = i * 2 * math.pi / n; f = at(t, r); cold(M.block, f, 0, top - .5, .1, .17, .32, .3); cold(M.block, f, 0, top - .72, .04, .15, .22, .2)
    n = round(2 * math.pi * out / .5)
    for i in range(n): cold(M.block, at((i + .5) * 2 * math.pi / n, out), 0, top + .28, -.1, .3, R.choice([.34, .34, .34, .2]), .23)
    for _ in range(int(16 * r * (top - foot - 3.6))):
        t, h = R.uniform(0, 2 * math.pi), R.uniform(foot + 3.4, top - 1.)
        if not any(abs(math.remainder(t - w[0], 2 * math.pi)) * r < .5 and w[1] - .4 < h < w[1] + 1. for w in win): stoned(at(t, r), 0, h, -.1 + R.uniform(0, .045), R.uniform(.2, .4), R.uniform(.16, .28), .26)
    q = r * .76; b = top + drum
    if drum: M.lathe(x, z, [(q, top), (q, b - .18), (q + .1, b - .05), (q + .1, b), (0, b)], seg, 'rampart'); ring(x, z, q, b - .22, .16)
    for t, h in win + [(t, top + .34) for t in ({w[0] for w in win} if drum else ())]:
        f = at(t, r if h < top else q); cold(M.dress, f, 0, .34 if h > top else .38, h, .4 if h > top else .62, .19, d=.18, stones=5); M.window(f, 0, h, .34 if h > top else .38, .4 if h > top else .62, .03, .19)
        if h < top: cold(M.block, f, 0, h - .1, .06, .6, .1, .2); light(*f.p(0, h + .5, .28), 3, .1)
    M.cone(x, z, q + .12, b, cone, 22)


def buttress(s, line, a, h, pinnacle=True):
    """Set back at each stage, a pinnacle over it."""
    fr = face(s, line); foot = ground(*cell_of(s, line, a)) - 1.2; y = foot; ax, az = fr.xz(a, -.5)
    for t, d in ((.36, .86), (.7, .62), (1., .4)):
        e = foot + (h - foot) * t; M.box(fr, 'rampart', a - .34, a + .34, y, e, 0, d); q = [fr.p(a - .4, e, d + .07), fr.p(a + .4, e, d + .07), fr.p(a + .4, e + .34, -.02), fr.p(a - .4, e + .34, -.02)]
        M.owned(ax, az, cold, M.plate, 'dressed', q, .07); k = y
        while k < e - .1: hh = min(R.uniform(.26, .38), e - k); [stoned(fr, a + i * .21, k, d - .12 + R.uniform(0, .02), .4 if (i > 0) == (int(k * 9) % 2 > 0) else .26, hh - .015, .3) for i in (-1, 1)]; k += hh
        y = e
    if pinnacle:
        p = fr.p(a, h, .16); f = Fr(p[0], p[2]); M.owned(ax, az, cold, M.block, f, 0, h, 0, .4, .95, .4, bevel=.03); M.owned(ax, az, cold, M.block, f, 0, h + .95, 0, .52, .12, .52)
        M.owned(ax, az, cold, M.lathe, p[0], p[2], [(.29, h + 1.07), (.05, h + 2.1), (.1, h + 2.18), (.04, h + 2.28), (0, h + 2.36)], 4, 'dressed', math.pi / 4, 2.25 * math.pi)


def outworks():
    E, N, S, W = 0, -math.pi / 2, math.pi / 2, math.pi
    M.owned(26.5, 22.5, coarse, round_tower, 25.9, 22.7, 1.25, -3.6, 7.0, 4.2, [(E, 5.4), (S, 5.4), (S * .5, 3.2), (E, 1.6), (S, 1.6)])
    M.owned(7.5, 22.5, coarse, round_tower, 8.1, 22.6, 1.3, -1.6, 8.2, 4.6, [(S, 6.4), (E, 6.4), (S * .5, 4.2), (S * 1.6, 3.6), (W, 6.4), (S, 1.6)])
    M.owned(13.5, 22.5, coarse, round_tower, 13.3, 22.85, .82, -2.4, 6.5, 3.4, [(S, 4.7), (S * .45, 4.7), (S, 2.4)], 22, 0); M.owned(18.5, 22.5, coarse, round_tower, 18.7, 22.85, .82, -2.4, 6.5, 3.4, [(S, 4.7), (S * .45, 4.7), (S, 2.4)], 22, 0)
    M.owned(19.5, 2.5, coarse, round_tower, 19.9, 2.6, 1.15, 10.4, 16.8, 5., [(S, 14.9), (E, 14.9), (S * .5, 13.1), (W, 14.9)])   # the watch over the falls, on its crag
    for s, line, a, h in (('S', 23, 10.4, 3.9), ('S', 23, 21.4, 3.9), ('S', 23, 23.6, 3.9), ('E', 26, 21.2, 3.9), ('E', 26, 18.9, 3.9), ('E', 26, 15.6, 6.6), ('E', 26, 10.6, 6.6), ('E', 26, 7.6, 7.2), ('E', 26, 4., 7.2), ('W', 8, 20.4, 3.9), ('W', 8, 17.8, 3.9), ('W', 8, 15.4, 6.6)): buttress(s, line, a, h)
    for a in (12.05, 19.95): M.banner(face('S', 23), a, 4.6, 0, .75, 2.7)
    for a in (18.5, 20.5): M.banner(face('E', 26), a, 1.4, 0, .6, 1.5)
    coarse(roads); M.banner(face('S', 17), 14.35, TOP - .5, .03, .5, 1.7); M.banner(face('S', 17), 17.65, TOP - .5, .03, .5, 1.7)

    # the guard's loggia on the wall of the barbican: open to the court, plaster and oak behind
    b = T2 + .02; x0, x1, z0, z1 = 8.08, 9.95, 20.02, 21.95; t = b + 1.7; mz = (z0 + z1) / 2; w = face('W', 8.1); fs, fn = face('S', z1), face('N', z0)
    M.prism(w, 'plaster', [(z0, b), (z1, b), (z1, t), (z0, t)], -.16, 0, [M.arch(mz, .6, b + .6, .55, .2)], reveal='timber'); M.window(w, mz, b + .6, .6, .55, -.08, .2)
    M.prism(fs, 'plaster', [(x0, b), (x1, b), (x1, t), (x0, t)], -.16, 0, [M.arch(9.05, .62, b + .6, .55, .2)], reveal='timber'); M.window(fs, 9.05, b + .6, .62, .55, -.08, .2)
    for f, a0, a1 in ((fs, x0, x1), (w, z0, z1)):
        for a in (a0 + .06, (a0 + a1) / 2 - .5, (a0 + a1) / 2 + .5, a1 - .06): M.beam(f.p(a, b, .02), f.p(a, t, .02), .11)
        for h in (.04, .52, 1.66): M.beam(f.p(a0, b + h, .02), f.p(a1, b + h, .02), .1)
    for x, z in ((x1, z0), (x1, z1 - .05), (x1, mz), (x0 + .1, z0)): M.beam((x, b, z), (x, t, z), .13)
    for z in (z0, mz, z1 - .05): M.beam((x0, t, z), (x1 + .1, t, z), .13, .16)
    M.beam((x1, t, z0 - .1), (x1, t, z1 + .1), .13, .16); M.own = lambda p: (8.5, 20.9); ridge = M.gable(x0, x1, z0, z1, t + .06, 1.2, 'x', .24)
    for x in (x0 + .02, x1 - .02):                   # half-timbered gable ends
        f = Fr(x, 0, (0, 1), (1, 0)); M.prism(f, 'plaster', [(z0, t + .06), (z1, t + .06), (mz, ridge - .05)], -.05, .05); M.beam((x + .05, t + .06, mz), (x + .05, ridge - .1, mz), .1)
        for s in (-1, 1): M.beam((x + .05, t + .1, mz + s * .75), (x + .05, t + .62, mz + s * .04), .08)
    M.own = None                                     # the roof goes as one, with its floor
    M.bed(8.5, 21.6, b, 0, .85); M.table(8.55, 20.6, b, .7, .4, 90, benches=False); light(9.1, t - .2, 20.95, 30); M.chandelier(9.1, 20.95, t - .4, t, .2)


# ------------------------------------------------------------------ the mountain roads at either side, over the board's own steps
def roads():
    """Worn treads and flags laid stone by stone, with what is left of a balustrade; a map with another land draws its own (material `road`)."""
    way = lambda x, z: 0 <= z < len(MAP['rows']) and 0 <= x < 36 and not within(x, z) and MAP['rows'][z][x] in '.s' and 9 < z < 24 and (x < 8 or x > 25)
    lay = lambda *a, **k: M.dyed(COLD * tone() * 1.12, M.block, FLAT, *a, mat='road', jit=.01, **k); M.own = lambda p: (p[0], p[2])
    for z in range(10, 24):
        x = 0
        while x < 36:
            if not way(x, z): x += 1; continue
            e = x
            while way(e, z) and MAP['rows'][z][e] == MAP['rows'][z][x]: e += 1
            h = ground(x, z); step = MAP['rows'][z][x] == 's'; up, dn = ground(x, z - 1), ground(x, z + 1); hi = lo = h
            if step: hi, lo = (up + h) / 2 if MAP['rows'][z - 1][x] == 's' else up, (dn + h) / 2 if MAP['rows'][z + 1][x] == 's' else min(h, dn)   # the treads of terrain.ts, all of them climbing north
            for i in range(4 if step else 2):
                c, d = (z + (i + .5) / 4, .25) if step else (z + .25 + i * .5, .5); t = lo + (hi - lo) * (4 - i) / 4 + .03; a = x + .0
                while a < e - .02:
                    w = min(R.uniform(.55, 1.1) if step else R.uniform(.42, .8), e - a); w = e - a if e - a - w < .3 else w
                    lay(a + w / 2, t - .3 + R.uniform(-.012, .012), c, w - .012, .3, d - .008 + (.03 if step else 0), bevel=.03); a += w
            for s, line in (('W', x), ('E', e)):     # its flanks, down into the rock, and the balustrade on them
                n = (x - 1, z) if s == 'W' else (e, z)
                if way(*n) or deck(*n) is not None or not 0 <= n[0] < 36 or MAP['rows'][z][n[0]] in '.sG': continue
                fr = face(s, line); y0, y1 = hi, lo; M.box(fr, 'road', z, z + 1, h - 2.4, h - .22, -.3, .05)
                for c, y in ((z + .02, y0), (z + .52, (y0 + y1) / 2)):
                    stoned(fr, c + .24, y - .16, -.02, .48, .24, .3)
                    if c % 2 < 1 and c % 1 < .1 or R.random() < .12: M.dyed(COLD * tone(), M.block, fr, c + .08, y, 0, .24, .74, .24, 'road', .03); M.dyed(COLD, M.block, fr, c + .08, y + .74, 0, .32, .1, .32, 'road', .03)
                if R.random() < .74:                 # some spans have gone over the edge
                    M.dyed(COLD, M.beam, fr.p(z, y0 + .6, 0), fr.p(z + 1, y1 + .6, 0), .17, .13, 'road')
                    for i in range(4): k = (i + .5) / 4; y = y0 + (y1 - y0) * k; M.dyed(COLD, M.beam, fr.p(z + k, y, 0), fr.p(z + k, y + .56, 0), .09, mat='road')
            x = e
    M.own = None


# ------------------------------------------------------------------ what each event of the siege leaves behind (celestial_wreck.glb): nothing of it stands until it falls
def blocks(x, z, b, r, n, big=.4, mat='dressed'):
    """A heap of fallen masonry, highest in its middle."""
    for i in range(n):
        t, d = R.uniform(0, 6.283), r * math.sqrt(R.random()); q = 1 - d / r; k = R.uniform(.45, 1) * big * (.6 + .5 * q)
        M.dyed((COLD if R.random() < .5 else np.ones(3) * .9) * tone(), M.tumbled, (x + math.cos(t) * d, b + R.uniform(0, .8 * big * n ** .33) * q * q, z + math.sin(t) * d), (R.uniform(0, 360), R.uniform(-28, 28), R.uniform(-28, 28)), M.block, FLAT, 0, 0, 0, k * 1.3, k * .7, k * .85, mat=mat, bevel=.04, jit=.06)


def boards(at, n, L=1.3, lift=.03, spread=.5):
    for i in range(n): p = (at[0] + R.uniform(-spread, spread), at[1] + lift + i * .012, at[2] + R.uniform(-spread, spread)); t = R.uniform(0, math.pi); l = L * R.uniform(.35, 1) / 2; e = R.uniform(-.04, .16); M.beam((p[0] - math.cos(t) * l, p[1], p[2] - math.sin(t) * l), (p[0] + math.cos(t) * l, p[1] + e, p[2] + math.sin(t) * l), .19, .055)


def chunk(w, h, d=.42):
    """A piece of wall that came down whole."""
    M.prism(Fr(0, 0), 'rampart', M.ragged(-w / 2, w / 2, -h / 2, lambda a: h / 2 - .5 * abs(a) + .1 * math.sin(a * 9), .22), -d / 2, d / 2)
    for i in range(5): stoned(FLAT, R.uniform(-w / 2, w / 2), R.uniform(-h / 2, h * .2), d / 2 - .1, .3, .2, .26)


def slates(x, z, b, r, n):
    for _ in range(n): t, d = R.uniform(0, 6.283), r * math.sqrt(R.random()); M.tumbled((x + math.cos(t) * d, b + .02, z + math.sin(t) * d), (R.uniform(0, 360), R.uniform(-12, 12), R.uniform(-12, 12)), M.block, FLAT, 0, 0, 0, .19, .03, .15, mat='slate', bevel=.008)


def wreck():
    """Event by event: its name, what it is told by (the first cell its effects change), which columns come down to what height besides, and what is left."""
    global M, R
    keep_, out = (M, R), {}; g = T1 + .02
    def stone(x, h, z): M.tumbled((x, h, z), (30, 14, 8), M.lathe, 0, 0, [(0, -.62), (.36, -.52), (.6, -.2), (.64, .1), (.5, .44), (.26, .6), (0, .63)], 11, 'cliff', 0., 2 * math.pi, .09)
    def hanging(x, way, n=5):                        # boards left hanging from the edge of the break
        for i in range(n): z = 17.1 + i * .18; M.beam((x - way * .5, T2 - .02, z), (x + way * R.uniform(.5, .95), T2 - R.uniform(.4, 1.1), z + R.uniform(-.08, .08)), .19, .055)
    def impacto():                                   # the engine's stone takes the spire of the gate's right turret, breaks the wall over the hearth and comes down with the gallery
        stone(21.5, g + .78, 17.55); blocks(21.5, 17.5, g, .72, 40, .42); blocks(21.3, 18.6, g, 1.3, 22, .17); blocks(20.5, 16.5, 5.0, .85, 22, .36); blocks(21.6, 16.5, 4.9, .4, 8, .3)
        hanging(20., 1); hanging(22., -1)
        for q, e in (((20.05, 4.6, 17.9), (20.95, 1.4, 18.0)), ((21.95, 4.7, 17.9), (21.35, 1.7, 18.2)), ((20.4, 3.4, 17.15), (21.2, 1.6, 17.3)), ((20.7, 1.08, 18.9), (21.9, 1.5, 17.7))): M.beam(q, e, .16, .2)
        boards((21.1, g + .35, 17.8), 7, 1.6, .03, .5); boards((21., g, 18.7), 10, 1.4, .03, .7)
        M.tumbled((20.3, -.25, 23.6), (35, 0, 104), M.lathe, 0, 0, [(.98, -1.), (.98, -.9), (.62, -.1), (.05, 1.9), (0, 1.95)], 18, 'slate'); blocks(18.7, 22.85, 5.75, .62, 16, .3); slates(18.9, 21.6, g, .9, 26); blocks(19.0, 21.7, g, .4, 9, .24); blocks(19.6, 23.5, -.3, .5, 8, .36)
    def boquete():                                   # the walled-up stair, what stood on it and the gallery before it
        blocks(22.2, 17.2, g, .5, 30, .42); blocks(24.35, 17.5, g, .5, 26, .4); blocks(23., 18.4, g, 1.5, 40, .17); blocks(23, 16.4, 3.2, .8, 12, .2); blocks(21.6, 15.4, T2, .5, 12, .3); blocks(24.4, 15.4, T2, .45, 10, .3)
        M.tumbled((24.45, g + .42, 18.05), (28, -62, 12), chunk, 1.15, .95); M.tumbled((22.1, g + .36, 18.0), (-40, -74, -8), chunk, .9, .8); boards((23., g, 18.9), 9, 1.4, .03, .7); hanging(24., -1)
        for q, e in (((23.95, 4.6, 17.9), (23.2, 1.1, 18.7)), ((22.1, 3.9, 17.1), (22.9, 1.9, 17.4))): M.beam(q, e, .16, .2)
        blocks(21.5, 16.5, 5., .5, 12, .36); blocks(24.5, 16.5, 5., .5, 12, .36)
    def corona():                                    # the round stair's spire, down through the floors into the barbican
        M.tumbled((12.35, g + .62, 18.7), (-28, 0, -68), M.lathe, 0, 0, [(.0, -.62), (.72, -.6), (.72, -.52), (.5, 0), (.05, 1.75), (0, 1.8)], 16, 'slate'); blocks(12.45, 18.5, g, .52, 26, .4); blocks(11.8, 19., g, 1.4, 26, .16); slates(11.6, 19.1, g, 1.6, 60)
        for p, q in (((12.85, 3.4, 17.5), (11.9, 1.1, 18.2)), ((12.9, 2.2, 19.3), (11.7, 1.15, 18.9))): M.beam(p, q, .16, .2)
        M.tumbled((6.35, 5.9, 10.7), (20, 24, 118), M.lathe, 0, 0, [(0, -1.1), (1.3, -1.05), (1.3, -.95), (1.05, -.2), (.62, 1.2), (.4, 1.2), (0, .9)], 20, 'slate'); blocks(6.6, 11.5, 5., 1., 24, .46); M.tumbled((6.7, 5.5, 13.2), (70, -50, 10), chunk, 1.3, 1.1)
        blocks(9., 10., 14.8, 1.05, 30, .4); blocks(11.6, 9.3, 14.1, .5, 8, .32); blocks(9.6, 11.3, F3 + .02, .6, 12, .24); slates(10.4, 10.4, F3 + .02, .8, 22); blocks(8.3, 13.5, 12.2, .4, 9, .34); blocks(10.4, 15.6, TOP + .02, .8, 14, .2); slates(11, 15.5, TOP + .02, 1.3, 30)
        for p, q in (((9.1, F3 - .15, 11.9), (9.3, F2 + .1, 12.7)), ((8.6, F3 - .1, 11.95), (8.75, F2 + 1.2, 12.9)), ((11.05, F3 - .1, 9.9), (11.4, F2 + 1., 10.7))): M.beam(p, q, .15, .2)
    turret = [[x, z, 14.95] for x in (7, 8, 9, 10) for z in (8, 9, 10, 11)]   # every cell its eaves reach
    for f, at, cut in ((impacto, '20,17,1', [[20, 16, 5.1], [21, 16, 4.6], [18, 22, 5.75]]), (boquete, '22,16', [[21, 16, 4.4], [24, 16, 5.0]]), (corona, '8,12,3', turret + [[12, 9, 12.4], [13, 9, 11.4], [11, 9, 14.6], [8, 13, 12.2], [8, 14, 10.4]])):
        M = Mesh(5); R = M.r; f(); out[f.__name__] = (M, at, cut)
    M, R = keep_; return out


# ------------------------------------------------------------------ fitting out
def lantern(x, z, b, turn=1):
    M.beam((x, b, z), (x, b + 1.25, z), .07); M.beam((x, b + 1.2, z), (x + .22 * turn, b + 1.2, z), .05); q = Fr(x + .2 * turn, z, h=b + .93); M.box(q, 'glow', -.045, .045, .03, .17, -.045, .045)
    for i in (-1, 1):
        for k in (-1, 1): M.beam(q.p(i * .06, 0, k * .06), q.p(i * .06, .2, k * .06), .014, mat='iron')
    M.lathe(x + .2 * turn, z, [(.1, b + 1.13), (0, b + 1.22)], 6, 'iron'); light(x + .2 * turn, b + 1.02, z, 22, .06)


def rooms():
    g = T1 + .02; S17, W25, N22 = face('S', 17), face('W', 25), face('N', 22)
    # hall of the water, warm beside the river's vault
    M.hearth(S17, 20.5, g, 0, 1.15); light(20.5, T1 + .55, 17.5, 75, .16); M.rug(21.3, 19.6, g, 3.6, 1.9, 0, BLUE); M.table(22.6, 19.9, g, 1.5, .62, 0); M.table(19.4, 20.9, g, 1.2, .55, 90)
    M.barrel(24.7, 21.0, g); M.barrel(24.72, 20.6, g, .85); M.crate(24.65, 18.9, g, .4, 8); M.sack(24.7, 18.4, g); M.bed(18.6, 21.6, g, 0, .9); M.crate(17.3, 17.4, g, .36, 12); M.sack(16.9, 17.35, g); M.barrel(14.35, 21.6, g); M.barrel(14.75, 21.68, g, .85); M.crate(17.35, 21.6, g, .4, -8)
    for x in (18.5, 24.1): M.banner(S17, x, 4.4, 0, .42, 1.7)
    for x in (20.2, 23.): M.beam((x, T2 - .25, 18), (x, T2 - .25, 22.3), .17, .22); M.chandelier(x, 20., 3.1, T2 - .35, .42); light(x, 3.35, 20., 82, .2)
    for z in (18.2, 20.8): light(16, 3.3, z, 34, .1); M.chandelier(16, z, 3.15, 4.0, .26)
    # barbican
    M.rug(11, 19.6, g, 2.2, 1.3, 90, GREEN); M.table(12.5, 20.35, g, .9, .45, 90, benches=False); M.barrel(12.7, 21.65, g); M.crate(9.35, 18.7, g, .38, 5); M.beam((10, T2 - .22, 20), (13, T2 - .22, 20), .15, .2); M.chandelier(11.4, 20, 3.2, T2 - .35, .38); light(11.4, 3.45, 20, 66, .18); light(9.5, 3.7, 20.8, 24)
    # crossing: the cross of ways, a fire basket in its middle
    b = T2 + .02; M.rug(11.6, 13., b, 2.2, .9, 0, RED * .7); M.crate(13.65, 12.3, b, .36, 14); M.barrel(9.3, 13.7, b, .9); lantern(13.75, 13.75, b, -1); lantern(9.35, 12.25, b)
    # armoury
    M.rug(21.4, 13., b, 3.4, 1.7, 0, RED * .72); M.table(20.6, 14.35, b, 1.3, .55, 0); M.rack(W25, 14.9, b, 0, .5, 3); M.crate(24.65, 11.35, b, .4, 8); M.sack(24.3, 11.3, b); M.barrel(19.3, 15.6, b); M.barrel(19.65, 15.7, b, .85); M.banner(face('S', 11), 21.95, TOP - .5, 0, .42, 1.6, RED); M.banner(face('E', 19), 11.6, TOP - .5, 0, .42, 1.6, RED)
    for x in (20.4, 23.6): M.beam((x, TOP - .25, 12), (x, TOP - .25, 16.3), .17, .22); M.chandelier(x, 13.4, T2 + 1.95, TOP - .35, .4); light(x, T2 + 2.2, 13.4, 78, .2)
    for s, line in (('W', 22), ('E', 24)): M.balustrade(face(s, line), 15.05, 15.95, b, .06)   # beside the well of the old stair
    # along the walks
    for x, z, h, k in ((18.4, 11.4, TOP, 'b'), (18.75, 11.35, TOP, 'b'), (24.6, 10.4, TOP, 'c'), (24.2, 10.35, TOP, 's'), (12.4, 16.35, TOP, 'c'), (15.2, 16.3, TOP, 'b'), (18.5, 15.6, TOP, 'c'), (8.4, 15.4, TOP, 'c'), (24.6, 17.35, T2, 'b'), (19.2, 17.3, T2, 'c'), (19.6, 17.3, T2, 's'), (13.5, 17.4, T2, 'b'), (13.5, 21.5, T2, 'c'), (8.4, 18.5, T2, 'b'), (8.75, 18.4, T2, 'b')):
        {'b': lambda: M.barrel(x, z, h + .02, R.uniform(.85, 1)), 'c': lambda: M.crate(x, z, h + .02, R.uniform(.32, .42), R.uniform(-20, 20)), 's': lambda: M.sack(x, z, h + .02)}[k]()
    for x, z, h in ((14.2, 16.75, TOP), (17.7, 16.25, TOP), (18.25, 13.0, TOP), (21.9, 10.3, TOP), (8.3, 16.7, TOP), (22.9, 17.25, T2), (13.75, 19.9, T2), (8.3, 19.5, T2)): lantern(x, z, h + .02)
    # rubble where the walls came down, and what the spiders have made of the old store
    M.rubble(22.9, 17.9, T1 + .1, .5, 9, .2); M.rubble(24.4, 8.5, NEST, .5, 9, .24); M.rubble(19.0, 8.6, NEST, .5, 9, .26); M.rubble(23.3, 5.4, NEST, .3, 6, .2); M.crate(24.6, 6.3, NEST + .02, .42, 25); M.barrel(22.35, 8.65, NEST + .02); M.crate(18.4, 8.5, NEST + .02, .4, -12)


def torches():
    for d in MAP['decor']:
        if d['kind'] == 'lantern':                       # the posts along the roads hang their lamp to one side (siege_kit.py)
            t, x, z = math.radians(d.get('turn', 0)), d['x'] + .5, d['y'] + .5
            light(x + LAMP[0] * math.cos(t), ground(int(x), int(z)) + LAMP[1], z - LAMP[0] * math.sin(t), 170, .07)
        if d['kind'] != 'wall_torch': continue
        dx, dz = DIRS[d['face']]; x, z = int(d['x'] + dx), int(d['y'] + dz)
        light(d['x'] + .5 + dx * .82, {0: ground(x, z), 1: deck(x, z), 2: F2, 3: F3}[d.get('z', 0)] + 1.5, d['y'] + .5 + dz * .82, 34, .06)
    for z in range(Z0, Z1):
        for x in range(X0, X1):
            if MAP['rows'][z][x] == 'F': light(x + .5, ground(x, z) + 1.15, z + .5, 60, .16)


def build():
    structure(); floors(); river(); keep(); outworks(); rooms(); torches()
    portal('E', 13, 14, 19, 21, 1.7, .9, T2 - .16, T1); portal('S', 16, 17, 10, 12, 2.4, .85, TOP - .16, 3.); portal('E', 18, 19, 12, 14, 1.6, .85, TOP - .16, T2)
    portal('S', 10, 11, 20, 22, 1.8, .8, TOP - .16, T2); portal('E', 8, 9, 12, 14, 1.6, .85, TOP - .16, T2); portal('E', 25, 26, 12, 14, 1.6, .85, TOP, T2)


def sills(ux=.7071, uz=.7071):
    """The height each cell is cut at towards a camera standing that way: front() of modelled-castle.ts, for the previews."""
    cut = np.full((len(MAP['rows']), 36), 99., np.float32); inside = lambda x, z: room(x, z) and MAP['rows'][z][x] != 'G'
    for z in range(Z0, Z1):
        for x in range(X0, X1):
            if not (wall(x, z) or MAP['rows'][z][x] == 'G') or deck(x, z) is not None or (x, z) in STANDS: continue
            ahead = [(math.floor(x + .5 + ux * k * 1.2), math.floor(z + .5 + uz * k * 1.2)) for k in (1, 2, 3)]
            back = next((c for c in ((math.floor(x + .5 - a * 1.2), math.floor(z + .5 - b * 1.2)) for a, b in ((ux, uz), (ux * 2, uz * 2), (ux, 0), (0, uz))) if inside(*c)), None)
            if back and all(not inside(*c) or ground(*c) <= ground(x, z) - 1 for c in ahead): cut[z, x] = ground(*back) + .42
    for x, z in TOWER_CELLS - STANDS:
        d = (x + .5 - 17, z + .5 - 12)
        if (d[0] * ux + d[1] * uz) / math.hypot(*d) > .75: cut[z, x] = T1
    return cut


# ------------------------------------------------------------------ Blender: materials, light, output
def materials(preview):
    out = {}
    if preview: c = sills() if preview == 'cut' else np.full((len(MAP['rows']), 36), 99., np.float32); i = bpy.data.images.new('cut', 36, len(c), float_buffer=True); i.colorspace_settings.name = 'Non-Color'; i.pixels.foreach_set(np.stack([c, c, c, np.ones_like(c)], -1).astype(np.float32).ravel()); i.update()
    plain = {'iron': ((.045, .042, .04), .45, .9), 'gold': ((.62, .40, .14), .38, .9), 'glass': ((.9, .55, .2), .3, 0), 'glow': ((1, .6, .2), .5, 0)}
    for name in M.faces:
        m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; p = nt.nodes['Principled BSDF']; L = nt.links
        col = nt.nodes.new('ShaderNodeVertexColor'); col.layer_name = 'Col'; mul = nt.nodes.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs[0].default_value = 1; a, b, res = mul.inputs[6], mul.inputs[7], mul.outputs[2]
        gain = nt.nodes.new('ShaderNodeVectorMath'); gain.operation = 'SCALE'; gain.inputs[3].default_value = 1 / COLOR_SCALE; L.new(col.outputs[0], gain.inputs[0]); L.new(gain.outputs[0], b)
        if name in plain:
            c, ro, me = plain[name]; a.default_value = (*c, 1); p.inputs['Roughness'].default_value = ro; p.inputs['Metallic'].default_value = me
            if name in ('glass', 'glow'): p.inputs['Emission Color'].default_value = (1, .52, .16, 1); p.inputs['Emission Strength'].default_value = 2.2 if name == 'glass' else 14
        else:
            uv = nt.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'UVMap'
            def tex(kind, data):
                n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(str(TEX / f'{ALIAS.get(name, name)}-{kind}.webp'), check_existing=True); L.new(uv.outputs[0], n.inputs[0])
                if data: n.image.colorspace_settings.name = 'Non-Color'
                return n
            L.new(tex('color', False).outputs[0], a); L.new(tex('roughness', True).outputs[0], p.inputs['Roughness'])
            if preview: nm = nt.nodes.new('ShaderNodeNormalMap'); nm.uv_map = 'UVMap'; L.new(tex('normal', True).outputs[0], nm.inputs[1]); L.new(nm.outputs[0], p.inputs['Normal'])
        L.new(res, p.inputs['Base Color'])
        if preview:                                  # the near walls cut, their section plain: as the game opens the castle
            geo = nt.nodes.new('ShaderNodeNewGeometry'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Position'], sep.inputs[0])
            def op(k, x, y): n = nt.nodes.new('ShaderNodeMath'); n.operation = k; [L.new(v, n.inputs[i]) if hasattr(v, 'links') else setattr(n.inputs[i], 'default_value', v) for i, v in enumerate((x, y))]; return n.outputs[0]
            at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = '_CUT'; size = nt.nodes.new('ShaderNodeVectorMath'); size.operation = 'DIVIDE'; size.inputs[1].default_value = (36, len(MAP['rows']), 1); L.new(at.outputs['Vector'], size.inputs[0])
            pick = nt.nodes.new('ShaderNodeTexImage'); pick.interpolation = 'Closest'; pick.extension = 'EXTEND'; pick.image = bpy.data.images['cut']; L.new(size.outputs[0], pick.inputs[0]); cut = op('GREATER_THAN', sep.outputs[2], pick.outputs[0])
            em = nt.nodes.new('ShaderNodeEmission'); em.inputs[0].default_value = (.20, .15, .10, 1); em.inputs[1].default_value = .5; s1 = nt.nodes.new('ShaderNodeMixShader'); L.new(geo.outputs['Backfacing'], s1.inputs[0]); L.new(p.outputs[0], s1.inputs[1]); L.new(em.outputs[0], s1.inputs[2])
            tr = nt.nodes.new('ShaderNodeBsdfTransparent'); s2 = nt.nodes.new('ShaderNodeMixShader'); L.new(cut, s2.inputs[0]); L.new(s1.outputs[0], s2.inputs[1]); L.new(tr.outputs[0], s2.inputs[2]); L.new(s2.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
        out[name] = m
    return out


def scene(preview, spp):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences
    for t in ('OPTIX', 'CUDA'):
        try: pr.compute_device_type = t; pr.get_devices(); break
        except Exception: pass
    for d in pr.devices: d.use = d.type != 'CPU'
    s.cycles.device = 'GPU'; s.cycles.samples = spp; s.cycles.use_denoising = True; s.cycles.sample_clamp_indirect = 3; s.cycles.max_bounces = 5; s.cycles.transparent_max_bounces = 64; s.cycles.diffuse_bounces = 4
    w = bpy.data.worlds.new('dusk'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.19, .24, .31, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .85
    for i, (x, h, z, p, r) in enumerate(LIGHTS):
        d = bpy.data.lights.new(f'fire{i}', 'POINT'); d.energy = p; d.color = (1, .55, .22) if p > 12 else (1, .62, .3); d.shadow_soft_size = r; o = bpy.data.objects.new(d.name, d); o.location = (x, -z, h); s.collection.objects.link(o)
    if preview:
        d = bpy.data.lights.new('moon', 'SUN'); d.energy = .9; d.color = (.55, .72, 1); d.angle = .02; o = bpy.data.objects.new('moon', d); o.rotation_euler = (math.radians(42), 0, math.radians(40)); s.collection.objects.link(o)
    return s


CAMS = {'castle': (16.5, 16, 3, 33, 0), 'gate': (16.2, 21.5, 2, 15, 0), 'hall': (20.5, 19, 1.5, 13, 0), 'barbican': (11, 19, 1.5, 13, 0), 'armoury': (21, 13, 5.5, 13, 0), 'keep': (10.8, 12, 9.5, 17, 0), 'front': (16, 20, 3, 27, .5, .3), 'west': (16, 16, 3, 33, 3), 'back': (16, 14, 4, 33, 2)}
def look(s, x, z, h, dist, giro, pitch=.75):
    yaw = math.pi / 4 + giro * math.pi / 2; c = bpy.data.objects.get('cam') or bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    if c.name not in s.collection.objects: s.collection.objects.link(c)
    eye = Vector((x + math.sin(yaw) * math.cos(pitch) * dist, -(z + math.cos(yaw) * math.cos(pitch) * dist), h + math.sin(pitch) * dist)); c.location = eye; c.rotation_euler = (Vector((x, -z, h)) - eye).to_track_quat('-Z', 'Y').to_euler()
    c.data.sensor_fit = 'VERTICAL'; c.data.angle_y = math.radians(34); s.camera = c


def bake(s, o, mats, size):
    """Everything that shines on the castle but the moon, in one picture: what each surface receives, not its colour."""
    img = bpy.data.images.new('light', size, size, float_buffer=True); img.colorspace_settings.name = 'Non-Color'
    for m in mats.values():
        n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; m.node_tree.nodes.active = n
    o.data.uv_layers.active = o.data.uv_layers['Light']; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    s.render.bake.margin = 3; s.render.bake.use_clear = True
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=3, uv_layer='Light')
    a = np.empty(size * size * 4, np.float32); img.pixels.foreach_get(a); a = a.reshape(size, size, 4)[::-1, :, :3]; np.save(SHOTS / 'light.npy', a)
    print('BAKED mean', a.mean((0, 1)).round(3), 'p99', np.percentile(a, 99).round(2), 'p99.9', np.percentile(a, 99.9).round(2), flush=True)


def export(o):
    """The model with bare named materials (the game dresses them) and the plan it was built on: over another plan it is not used."""
    for k, m in enumerate(o.data.materials): b = bpy.data.materials.new('x'); n = m.name; m.name = 'old'; b.name = n; o.data.materials[k] = b; b.use_nodes = True; b.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = (k + 1) / 20   # told apart, or the optimizer joins them
    o.name = 'castle'; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); raw = SHOTS / 'castle.raw.glb'
    bpy.ops.export_scene.gltf(filepath=str(raw), use_selection=True, export_format='GLB', export_apply=False, export_materials='EXPORT', export_attributes=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True, export_tangents=False, export_animations=False)
    cells = lambda rows: [r[X0:X1] for r in rows[Z0:Z1]]
    PLAN.write_text(json.dumps({'model': 'celestial_castle', 'x': X0, 'y': Z0, 'width': X1 - X0, 'height': Z1 - Z0, 'light': LIGHT_MAX, 'gain': round(1 / COLOR_SCALE, 4), 'low': T1, 'cells': [list(c) for c in sorted(TOWER_CELLS)], 'stands': [list(c) for c in sorted(STANDS)], 'canopy': [list(c) for c in sorted(CANOPY)], 'wrecks': [{'name': k, 'at': at, 'cut': cut} for k, (_, at, cut) in wreck().items()],
        'plan': {k: cells(MAP[k]) for k in ('rows', 'elevation', 'deck')} | {'upper': [cells(u['rows']) for u in MAP['upper']]}}, ensure_ascii=False) + '\n', encoding='utf-8', newline='\n')
    print('RAW', raw.stat().st_size, flush=True)


def wrecks():
    """One object per event and material, lit in the game: no light is baked on what is not there yet."""
    bpy.ops.object.select_all(action='DESELECT')
    for name, (m, _, _) in wreck().items():
        m.pack(512)
        for o in m.objects(bpy.context.scene.collection): o.data.uv_layers.remove(o.data.uv_layers['Light']); b = bpy.data.materials.get(f'w-{o.name}') or bpy.data.materials.new(f'w-{o.name}'); b.use_nodes = True; b.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = (len(name) * 7 + sum(map(ord, o.name))) % 97 / 100; o.data.materials.append(b); o.name = f'{name}-{o.name}'; o.select_set(True)
    raw = SHOTS / 'wreck.raw.glb'; bpy.ops.export_scene.gltf(filepath=str(raw), use_selection=True, export_format='GLB', export_materials='EXPORT', export_attributes=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True, export_tangents=False, export_animations=False); print('WRECK', raw.stat().st_size, flush=True)


def land(s):
    """The ground round the castle, cell by cell: it keeps the dusk out of the rooms while the light is baked."""
    v, f, k = [], [], []
    for z in range(len(MAP['rows'])):
        for x in range(36):
            if within(x, z) and (wall(x, z) or MAP['rows'][z][x] in '.,GFbsZ'): continue
            h = ground(x, z) - .1; n = len(v); v += [(x + a, -z - b, y) for y in (h, -9) for a, b in ((0, 0), (0, 1), (1, 1), (1, 0))]
            f += [(n, n + 1, n + 2, n + 3)] + [(n + i, n + 4 + i, n + 4 + (i + 1) % 4, n + (i + 1) % 4) for i in range(4)]; k += [MAP['rows'][z][x] in 'w|~'] * 5
    g = bpy.data.meshes.new('land'); g.from_pydata(v, [], f); g.polygons.foreach_set('material_index', k)
    for name, c in (('soil', (.045, .055, .04, 1)), ('river', (.12, .2, .24, 1))): m = bpy.data.materials.new(name); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs[0].default_value = c; g.materials.append(m)
    s.collection.objects.link(bpy.data.objects.new('land', g))


def main():
    arg = sys.argv[1:]; val = lambda k, d: type(d)(arg[arg.index(k) + 1]) if k in arg else d
    bpy.ops.wm.read_factory_settings(use_empty=True); build()
    size = val('--size', 2048); dens = M.pack(size); preview = '--preview' in arg and ('whole' if '--whole' in arg else 'cut'); SHOTS.mkdir(parents=True, exist_ok=True)
    objs = M.objects(bpy.context.scene.collection); mats = materials(preview)
    for o in objs: o.data.materials.append(mats[o.name]); o.select_set(True)
    faces = {o.name: len(o.data.polygons) for o in objs}; bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = objs[0]
    print('CASTLE', len(o.data.polygons), 'faces', faces, len(M.charts), 'charts', round(dens, 1), 'texels a cell', len(LIGHTS), 'fires', flush=True)
    s = scene(preview, val('--spp', 64 if preview else 512))
    land(s)
    if preview:
        s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.view_settings.exposure = val('--ev', .3); s.render.resolution_x, s.render.resolution_y = val('--w', 1600), val('--h', 900); s.render.image_settings.file_format = 'JPEG'; s.render.image_settings.quality = 92
        for c in [k for k in CAMS if k in arg] or CAMS:
            look(s, *CAMS[c]); s.render.filepath = str(SHOTS / f'{c}.jpg'); bpy.ops.render.render(write_still=True)
    if '--bake' in arg: bake(s, o, mats, size)
    if '--export' in arg: export(o)
    if '--wreck' in arg: wrecks()
    if '--blend' in arg:
        out = ROOT / 'art/blender/environment/celestial_castle.blend'; bpy.ops.wm.save_as_mainfile(filepath=str(out), compress=True)


if __name__ == '__main__': main()
