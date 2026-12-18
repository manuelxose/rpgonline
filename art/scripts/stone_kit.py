"""Modular dungeon kit per stone family: floor slab atlas and wall block, sculpted as relief and lit in Cycles.

    pnpm blender art/scripts/stone_kit.py [--family limestone|basalt]   # into test-results/stone_kit/<family>/ only
    ... --install                                      # write them where the game reads them
    ... --preview                                      # also render test-results/stone_kit/<family>/kit_studio.png
    ... --blend                                        # also save art/blender/environment/<kit>.blend (implied by --install)
    ... --no-optimize                                  # keep Blender's WebP GLB (skip tools/optimize-glb.mjs)
    ... --cpu                                          # bake on the CPU (the NVIDIA driver crashes now and then)

Families: limestone (the Crypt: crypt_wall.glb) and basalt (the Drowned Forges: forge_wall.glb).
Every stone is a height field at 512 px per cell: hand-cut outline, wide worn shoulders, knocked-off arrises, pits
(fossils in limestone, gas vesicles in basalt), cracks, sunk and tilted slabs, gravel where a cobble is lost. Blender turns it into a displaced
mesh and Cycles bakes its sky visibility and occlusion under a uniform sky, so the relief is shaded the same from every
side (the board turns each tile and wall block). Colour, roughness and tangent normals come from the same field.
Floor: same contract as art/scripts/environment.py, which it replaces for these families. A 4x4 atlas, 256 px per cell,
in the order stone.ts stoneAt() expects (6 and 11 cobbles, 8 carved, 14 damaged): floors/<family>-{color,normal,roughness}.webp.
flagstones() has no aoMap, so the light goes into colour.
Wall: one block, a cell wide and WALL_H tall; its four faces carry different ashlar in the quadrants of one atlas, on a
12-triangle box: models/environment/<wall>.glb (node WALL, origin at the centre of its base).
Both colour maps are calibrated to the mean albedo of the painted textures they replace, so each dungeon's light holds.
The .blend keeps the runtime WALL at the origin and, beside it, a SHOWROOM collection that opens in material view: the
floor slabs as real relief and a corner of wall blocks. The script rebuilds everything (deterministic).
"""
import math, subprocess, sys
from pathlib import Path

import bpy, numpy as np
from mathutils import Euler, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from dungeon_section import baked_material, deselect, node_mat, use_gpu  # bake helpers shared with the ossuary

ROOT = Path(__file__).resolve().parents[2]
rgb = lambda *c: np.array(c, float) / 255
# Per family: painted tones and mortar it keeps, mean sRGB of the painted atlases it replaces (floors/ and walls/), the
# runtime wall and its .blend, and how much the lit colour's saturation is lifted (the bake greys it a little).
FAMILIES = {
    'limestone': dict(
        floor=[rgb(164, 146, 116), rgb(150, 136, 112), rgb(174, 154, 122), rgb(138, 124, 102), rgb(158, 144, 120)],
        wall=[rgb(112, 98, 80), rgb(100, 88, 74), rgb(122, 106, 86), rgb(92, 82, 70)],
        mortar=rgb(40, 33, 27), dust=rgb(80, 66, 52), gather=rgb(96, 84, 70), wall_mortar=rgb(34, 27, 22),
        floor_srgb=np.array([0.538, 0.478, 0.384]), wall_srgb=np.array([0.313, 0.271, 0.224]),
        glb='crypt_wall', blend='crypt_kit', saturation=1.25),
    'basalt': dict(
        floor=[rgb(84, 86, 92), rgb(74, 76, 84), rgb(96, 92, 90), rgb(68, 70, 78), rgb(80, 80, 86)],
        wall=[rgb(66, 66, 72), rgb(58, 58, 64), rgb(74, 70, 70), rgb(52, 52, 58)],
        mortar=rgb(14, 12, 12), dust=rgb(40, 35, 33), gather=rgb(44, 38, 34), wall_mortar=rgb(16, 13, 13),
        floor_srgb=np.array([0.265, 0.258, 0.269]), wall_srgb=np.array([0.198, 0.174, 0.172]),
        glb='forge_wall', blend='forge_kit', saturation=1.1),
}
FAMILY = sys.argv[sys.argv.index('--family') + 1] if '--family' in sys.argv else 'limestone'
F = FAMILIES[FAMILY]
BASALT = FAMILY == 'basalt'
PREVIEW = ROOT / 'test-results/stone_kit' / FAMILY
INSTALL = '--install' in sys.argv
FLOORS = ROOT / 'apps/web/public/assets/textures/floors' if INSTALL else PREVIEW
GLB = (ROOT / 'apps/web/public/assets/models/environment' if INSTALL else PREVIEW) / f"{F['glb']}.glb"
BLEND = ROOT / f"art/blender/environment/{F['blend']}.blend"
TEX = 1024           # output atlases
CELL = 512           # generated px per cell (floor) and per face width (wall), averaged 2x down on the way out
WALL_H = 1.25

H, Q, T = .5, .25, 1 / 3
LAYOUTS = [  # environment.py's cells, y measured from the cell's north edge
    [(0, 0, 1, 1)], [(0, 0, 1, H), (0, H, 1, 1)], [(0, 0, H, H), (H, 0, 1, H), (0, H, H, 1), (H, H, 1, 1)],
    [(0, 0, H, 1), (H, 0, 1, H), (H, H, 1, 1)], [(0, 0, 1, T), (0, T, 1, 2 * T), (0, 2 * T, 1, 1)],
    [(0, 0, .62, .62), (.62, 0, 1, .62), (0, .62, .38, 1), (.38, .62, 1, 1)], None,
    [(0, 0, .6, H), (.6, 0, 1, H), (0, H, .4, 1), (.4, H, 1, 1)], [(0, 0, 1, 1)],
    [(0, 0, H, H), (H, 0, 1, 1), (0, H, H, 1)],
    [(0, 0, .7, .3), (.7, 0, 1, .7), (.3, .7, 1, 1), (0, .3, .3, 1), (.3, .3, .7, .7)], None,
    [(0, 0, H, Q), (H, 0, 1, Q), (0, Q, 1, .62), (0, .62, .55, 1), (.55, .62, 1, 1)],
    [(0, 0, 1, H), (0, H, H, 1), (H, H, 1, 1)], [(0, 0, 1, 1)], [(0, 0, T, 1), (T, 0, 2 * T, 1), (2 * T, 0, 1, 1)],
]
CARVED, DAMAGED, COBBLES, RUBBLE = 8, 14, 6, 11
FLOOR_TONES, WALL_TONES = F['floor'], F['wall']


# ------------------------------------------------------------------ field helpers (numpy only: Blender has no Pillow)
def fade(v): return np.clip(v, 0, 1)


def smooth(e0, e1, v):
    t = np.clip((v - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def vnoise(rnd, shape, n):
    """Smooth value noise with n = (rows, cols) lattice cells across the field; roughly unit amplitude."""
    g = rnd.normal(size=(n[0] + 2, n[1] + 2))
    def axis(s, k):
        t = np.arange(s) * k / s; i = t.astype(int); f = t - i
        return i, f * f * (3 - 2 * f)
    iy, fy = axis(shape[0], n[0]); ix, fx = axis(shape[1], n[1])
    r = g[iy] * (1 - fy)[:, None] + g[iy + 1] * fy[:, None]
    return r[:, ix] * (1 - fx) + r[:, ix + 1] * fx


def seg_dist(X, Y, p, q):
    dx, dy = q[0] - p[0], q[1] - p[1]
    t = np.clip(((X - p[0]) * dx + (Y - p[1]) * dy) / (dx * dx + dy * dy + 1e-12), 0, 1)
    return np.hypot(X - p[0] - t * dx, Y - p[1] - t * dy)


def fissures(rnd, X, Y, count, box, width=0.0032, step=0.022):
    """Random-walk cracks with a few branches, as a 0..1 mask; box = (x0, y0, x1, y1) keeps them inside a stone area."""
    segs = []
    def walk(x, y, a, steps, w):
        for i in range(steps):
            a += rnd.normal(0, .45)
            nx, ny = x + step * math.cos(a), y + step * math.sin(a)
            if not (box[0] < nx < box[2] and box[1] < ny < box[3]): return
            if w > .002 and rnd.random() < .14: walk(nx, ny, a + rnd.choice((-1, 1)) * 1.0, int(rnd.integers(3, 8)), w * .5)
            segs.append(((x, y), (nx, ny), w * (1 - .6 * i / steps)))
            x, y = nx, ny
    for _ in range(count):
        walk(box[0] + (box[2] - box[0]) * rnd.uniform(.25, .75), box[1] + (box[3] - box[1]) * rnd.uniform(.25, .75), rnd.uniform(0, 6.3),
             int(rnd.integers(8, 20)), width)
    crack = np.zeros_like(X)
    for p, q, w in segs:
        crack = np.maximum(crack, smooth(w, w * .2, seg_dist(X, Y, p, q)))
    return crack


def relaxed_seeds(rnd, n, lo=.1, hi=.9, steps=2):
    """Jittered seeds with Lloyd steps on a coarse grid: cobbles of similar size, never slivers."""
    pts = rnd.uniform(lo, hi, (n, 2))
    gy, gx = (np.mgrid[:96, :96].reshape(2, -1) + .5) / 96  # the whole cell: every seed owns its full region
    for _ in range(steps):
        own = np.argmin((gx[None] - pts[:, :1]) ** 2 + (gy[None] - pts[:, 1:]) ** 2, 0)
        cnt = np.bincount(own, minlength=n); ok = cnt > 0
        pts[ok, 0] = (np.bincount(own, gx, n) / np.maximum(cnt, 1))[ok]
        pts[ok, 1] = (np.bincount(own, gy, n) / np.maximum(cnt, 1))[ok]
    return pts


def voronoi(pts, wx, wy):
    """Nearest seed and half the gap to the second nearest (distance to the cell border)."""
    d = np.stack([np.hypot(wx - x, wy - y) for x, y in pts])
    o = np.partition(d, 1, axis=0)
    return d.argmin(0), (o[1] - o[0]) / 2


def blur(a, r):
    """Separable box blur of radius r px (edges clamped)."""
    k = 2 * r + 1
    for ax in (0, 1):
        p = np.pad(a, [(r + 1, r) if i == ax else (0, 0) for i in range(a.ndim)], mode='edge')
        s = np.cumsum(p, axis=ax)
        a = (np.take(s, range(k, s.shape[ax]), axis=ax) - np.take(s, range(0, s.shape[ax] - k), axis=ax)) / k
    return a


def relief_shade(height):
    """Miniature-painter shading that holds from any side: convex arrises lighter, hollows darker (curvature)."""
    h = blur(height, 2)
    gy, gx = np.gradient(h)
    lap = np.gradient(gx, axis=1) + np.gradient(gy, axis=0)
    c = np.clip(-lap / (np.percentile(np.abs(lap), 97) + 1e-12), -1, 1)
    return 1 + .24 * np.maximum(c, 0) - .3 * np.maximum(-c, 0)


def mix(col, tint, amount):
    a = np.clip(amount, 0, 1)[..., None]
    return col * (1 - a) + np.asarray(tint) * a


def per_stone(sid, values):
    return np.asarray(values)[sid]


def centroids(sid, X, Y):
    n = sid.max() + 1
    cnt = np.maximum(np.bincount(sid.ravel(), minlength=n), 1)
    return np.bincount(sid.ravel(), X.ravel(), n) / cnt, np.bincount(sid.ravel(), Y.ravel(), n) / cnt


def bites(rnd, X, Y, count, r=(.02, .05), depth=(.01, .025)):
    """Arrises knocked off: lowers the distance-to-joint field in round scoops."""
    out = np.zeros_like(X)
    for _ in range(count):
        cx, cy, rr = rnd.uniform(.03, .97), rnd.uniform(.03, .97), rnd.uniform(*r)
        out += fade(1 - np.hypot(X - cx, Y - cy) / rr) ** 1.5 * rnd.uniform(*depth)
    return out


def shoulder(edge, joint, w):
    """Worn, rounded arris: 0 at the joint, 1 on the face, reached over w."""
    t = fade((edge - joint) / w)
    return t, 1 - (1 - t) ** 1.7


# ------------------------------------------------------------------ floor cells (top row first, y from north edge)
def floor_cell(index):
    S = CELL
    rnd = np.random.default_rng(4729 + index * 13)
    Y, X = (np.mgrid[:S, :S] + .5) / S
    N = lambda n: vnoise(rnd, (S, S), (n, n))
    low, mid, fine, grain, micro = N(3), N(9), N(28), N(90), N(220)
    border = np.minimum.reduce([X, Y, 1 - X, 1 - Y])
    warp = .011 * fade(border * 14)  # hand-cut lines, straight cell frame
    wx, wy = X + warp * (N(6) * 1.6 + fine * .4), Y + warp * (N(6) * 1.6 + fine * .4)

    cobbles = LAYOUTS[index] is None
    if cobbles:
        sid, edge = voronoi(relaxed_seeds(rnd, 9 if index == COBBLES else 13), wx, wy)
    else:
        sid, edge = np.zeros((S, S), int), np.ones((S, S))
        for k, (x0, y0, x1, y1) in enumerate(LAYOUTS[index]):
            inside = (wx >= x0) & (wx < x1 + (x1 == 1)) & (wy >= y0) & (wy < y1 + (y1 == 1))
            sid[inside] = k
            edge[inside] = np.minimum.reduce([wx - x0, x1 - wx, wy - y0, y1 - wy])[inside]
    if index == DAMAGED:  # the great slab split by a blow: fragments with hairline joints
        sid, fedge = voronoi(relaxed_seeds(rnd, 5, .2, .8, 1), wx, wy)
        edge = np.minimum(edge, fedge + .0075)
    edge = np.minimum(edge, border) - bites(rnd, X, Y, int(rnd.integers(4, 9)))
    n = sid.max() + 1

    chip = fade(fine * .45 + .25) * .010 + fade(mid - .7) * .014 + fade(grain - 1.6) * .006
    joint = (.02 if BASALT else .015) + chip  # the forge floor's joints are wider, packed with slag
    w = per_stone(sid, rnd.uniform(.07, .11, n) if cobbles else rnd.uniform(.05, .09, n))
    t, sh = shoulder(edge, joint, w)
    stone = smooth(joint - .002, joint + .002, edge)

    lost = np.isin(sid, rnd.choice(n, 2, replace=False)) if index == RUBBLE else np.zeros((S, S), bool)
    stone = stone * ~lost
    sink = rnd.uniform(-.007, .003, n) - (.004 if index == RUBBLE else 0)
    if index == DAMAGED: sink[1] -= .012
    tilt = rnd.normal(0, .02 if index in (RUBBLE, DAMAGED) else .011, (n, 2))
    cx, cy = centroids(sid, X, Y)
    top = .022 + per_stone(sid, sink) + per_stone(sid, tilt[:, 0]) * (X - cx[sid]) + per_stone(sid, tilt[:, 1]) * (Y - cy[sid])
    if BASALT:  # gas vesicles: fewer, rounder and deeper than limestone's fossil pits
        pits = fade((grain * .8 + micro * .45 + fine * .3 - 1.3) * 3)
        surf = .003 * low + .0018 * mid + .0008 * fine + .0004 * grain + .0002 * micro - .0035 * pits
    else:
        pits = fade((fine * .6 + grain * .5 + micro * .3 - 1.15) * 2.5)
        surf = .0035 * low + .002 * mid + .001 * fine + .0005 * grain + .0003 * micro - .0022 * pits
    h_stone = -.02 + (top + .02 + surf) * sh

    # cracks: across the broken slab and on a few stones; basalt, cooled fast, crazes far more
    count = (4 if index == DAMAGED else int(rnd.integers(1, 4))) if BASALT else (3 if index == DAMAGED else int(rnd.integers(0, 2)))
    crack = fissures(rnd, X, Y, count, (.05, .05, .95, .95)) * stone * (t > .3)
    h_stone -= crack * .007

    carve = np.zeros((S, S))
    if index == CARVED:  # funerary roundel cut into the great slab: two rings, eight spokes and a band of ticks
        r, ang = np.hypot(X - .5, Y - .5), np.arctan2(Y - .5, X - .5)
        def spoke(count, off=0.0):
            da = (ang + off + math.pi / count) % (2 * math.pi / count) - math.pi / count
            return r * np.abs(np.sin(da))
        groove = np.maximum.reduce([
            smooth(.0065, .003, np.abs(r - .3)), smooth(.005, .0022, np.abs(r - .24)),
            smooth(.005, .002, spoke(8)) * smooth(.07, .09, r) * smooth(.215, .195, r),
            smooth(.004, .0018, spoke(24, .13)) * smooth(.252, .258, r) * smooth(.29, .284, r)])
        carve = groove * stone
        h_stone += carve * .0015 if BASALT else -carve * .007  # basalt: bronze inlaid flush, limestone: cut in

    # mortar bed; gravel where a cobble was lost
    gather = fade(1 - edge * 20) * fade(mid * .7 + fine * .3 + .4)
    h_mortar = -.022 + .0015 * grain + .002 * gather
    gravel = np.zeros((S, S)); peb = None
    if lost.any():
        pid, pedge = voronoi(rnd.uniform(0, 1, (70, 2)), wx + .004 * fine, wy + .004 * mid)
        gravel = lost * smooth(.0, .004, pedge)
        peb = pid
        h_mortar = np.where(lost, -.02 + .009 * smooth(0, .014, pedge) * per_stone(pid, rnd.uniform(.5, 1, 70)) + .001 * grain, h_mortar)
    moss_cell = index in (4, 11) and not BASALT
    moss = fade(1 - edge * 16) * fade(mid + fine * .5 - .3) * .75 if moss_cell else np.zeros((S, S))
    height = h_stone * stone + h_mortar * (1 - stone) + .002 * moss

    # colour
    tones = np.array([FLOOR_TONES[i] for i in rnd.integers(len(FLOOR_TONES), size=n)])
    tones *= rnd.uniform(.86, 1.1, (n, 1)) * rnd.uniform(.985, 1.015, (n, 3))
    speck = fade((micro - 1.3) * 3) - fade((-micro - 1.4) * 3) * .8  # sandy grain: light and dark specks
    col = tones[sid] * (1 + .025 * low + .03 * mid + .04 * fine + .07 * grain - .1 * speck)[..., None]
    if BASALT:
        col = mix(col, rgb(120, 70, 44), fade(mid * .6 + fine * .3 - .7) * .4)          # rust bloom from the forges' iron
        col = mix(col, rgb(24, 21, 22), fade(low * .9 + mid * .3 - .35) * .6)            # soot drifts
        near = fade(1 - (edge - joint) * 14) * stone                                       # copper salts creep from joints
        col = mix(col, rgb(64, 112, 106), fade(fine * .5 + grain * .4 - .9) * near * .3)
        col = mix(col, rgb(30, 28, 30), pits * .75)                                       # vesicles
    else:
        col = mix(col, rgb(176, 162, 136), fade(.55 * low + .35 * mid - .2) * .15)    # bleached patches
        a = per_stone(sid, rnd.uniform(0, math.pi, n))                                    # bedding lines
        bed = np.sin((X * np.cos(a) + Y * np.sin(a)) * 46 + mid * 2.5)
        col *= (1 - .1 * fade(1 - np.abs(bed) * 7) * fade(fine + .3))[..., None]
        col = mix(col, rgb(92, 80, 68), pits * .7)                                        # fossil pits
    col *= (1 + (.16 if BASALT else .2) * smooth(.08, .35, t) * smooth(.95, .6, t) * fade(fine + .8))[..., None]  # worn arrises
    col = mix(col, F['dust'], fade(1 - (edge - joint) * 30) * stone * .45 * fade(mid * .7 + fine * .3 + .5))  # dust in recesses
    blot = smooth(.25, 0, np.hypot(X - rnd.uniform(.3, .7), Y - rnd.uniform(.3, .7)) + .08 * mid)
    if BASALT and index in (2, 5, 9, 12, 13):  # scorch: splashed slag, burnt into the joints too
        burn = fade(blot * 1.6 * fade(fine * .6 + mid * .5 + .55))
        col = mix(col, rgb(16, 14, 14), burn * .85)
    if not BASALT and index in (5, 12): col = mix(col, rgb(70, 30, 26), blot * fade(fine + .6) * .55)  # old blood
    if not BASALT and index in (3, 10): col = mix(col, rgb(62, 58, 56), blot * .6)     # ash scatter
    col = mix(col, rgb(20, 18, 19) if BASALT else rgb(34, 28, 26), crack * .85)
    if BASALT:  # bronze inlay, its edges gone green
        col = mix(col, mix(rgb(150, 96, 56) * (1 + .1 * fine)[..., None], rgb(64, 112, 106), fade(mid * .8 + .1) * .45), carve * .9)
    else:
        col = mix(col, rgb(70, 60, 50), carve * .55)
    mortar = F['mortar'] * (1 + .12 * grain)[..., None]
    mortar = mix(mortar, F['gather'], gather * .4)
    if peb is not None:
        pt = np.array([FLOOR_TONES[i] for i in rnd.integers(len(FLOOR_TONES), size=70)]) * rnd.uniform(.45, .85, (70, 1))
        mortar = np.where(lost[..., None], pt[peb] * (.6 + .4 * gravel)[..., None], mortar)
    col = col * stone[..., None] + mortar * (1 - stone)[..., None]
    col = mix(col, rgb(66, 82, 44) * (1 + .15 * fine)[..., None], moss)
    col *= relief_shade(height)[..., None]

    if BASALT:  # fine-grained stone takes a polish; the inlay is metal
        rough = .82 + .03 * mid + .08 * pits - .1 * smooth(.6, 1, t) * fade(.5 + low) - .4 * carve
    else:  # feet polish the high faces a little
        rough = .9 + .03 * mid + .05 * pits - .05 * smooth(.6, 1, t) * fade(.5 + low)
    rough = rough * stone + .97 * (1 - stone)
    rough = rough * (1 - moss) + .95 * moss
    return col, height, rough


# ------------------------------------------------------------------ wall faces (Blender row order: row 0 = bottom)
COURSES = [0.0, 0.2, 0.44, 0.64, 0.85, 1.05, WALL_H]  # 0..0.2 sits below the floor (walls stand at y = -0.2 in game)


def widths(rnd, prev):
    """Blocks of one course, joints at both cell edges, none within 8 cm of a joint in the course below."""
    for _ in range(200):
        cuts, x = [0.0], 0.0
        while 1 - x > 0.62:
            x += rnd.uniform(0.28, 0.58); cuts.append(x)
        cuts.append(1.0)
        if 1 - cuts[-2] < 0.2: cuts.pop(-2)
        if all(abs(c - p) > 0.08 for c in cuts[1:-1] for p in prev[1:-1]): return cuts
    return cuts


def wall_face(k):
    S = CELL
    rnd = np.random.default_rng(907 + k * 31)
    V, U = (np.mgrid[:S, :S] + .5) / S
    V = V * WALL_H
    N = lambda ny, nx: vnoise(rnd, (S, S), (ny, nx))
    low, mid, fine, grain, micro = N(4, 3), N(11, 9), N(35, 28), N(110, 90), N(270, 220)
    warp = .008 * fade(np.minimum(U, 1 - U) * 14)
    wu, wv = U + warp * (N(7, 6) * 1.6 + fine * .4), V + warp * (N(7, 6) * 1.6 + fine * .4)
    sid, edge = np.zeros((S, S), int), np.ones((S, S))
    blocks, prev = [], [0.0, 1.0]
    for c, (z0, z1) in enumerate(zip(COURSES, COURSES[1:])):
        cuts = widths(rnd, prev) if c else [0.0, 0.5, 1.0]
        for x0, x1 in zip(cuts, cuts[1:]):
            inside = (wu >= x0) & (wu < x1 + (x1 == 1)) & (wv >= z0) & (wv < z1 + (z1 == WALL_H))
            sid[inside] = len(blocks)
            edge[inside] = np.minimum.reduce([wu - x0, x1 - wu, wv - z0, z1 - wv])[inside]
            blocks.append((c, x0, x1, z0, z1))
        prev = cuts
    edge = np.minimum(edge, np.minimum(U, 1 - U)) - bites(rnd, U, V, int(rnd.integers(5, 10)), depth=(.008, .02))
    n = len(blocks)
    plinth = np.array([b[0] == 1 for b in blocks])
    chip = fade(fine * .45 + .25) * .008 + fade(mid - .7) * .012 + fade(grain - 1.6) * .005
    joint = .009 + chip
    t, sh = shoulder(edge, joint, per_stone(sid, rnd.uniform(.025, .05, n)))
    stone = smooth(joint - .002, joint + .002, edge)
    proud = np.where(plinth, .026, .013) + rnd.uniform(-.005, .005, n)
    tilt = rnd.normal(0, .012, (n, 2))
    cu, cv = centroids(sid, U, V)
    top = per_stone(sid, proud) + per_stone(sid, tilt[:, 0]) * (U - cu[sid]) + per_stone(sid, tilt[:, 1]) * (V - cv[sid])
    pits = fade((grain * .8 + micro * .45 + fine * .3 - 1.3) * 3) if BASALT else fade((fine * .6 + grain * .5 + micro * .3 - 1.15) * 2.5)
    surf = .004 * low + .0025 * mid + .0012 * fine + .0005 * grain + .0003 * micro - .002 * pits  # rough-dressed faces
    cracked = [i for i, b in enumerate(blocks) if b[0] > 1 and rnd.random() < .18]
    crack = np.zeros((S, S))
    for i in cracked:
        _, x0, x1, z0, z1 = blocks[i]
        crack = np.maximum(crack, fissures(rnd, U, V, 1, (x0 + .03, z0 + .02, x1 - .03, z1 - .02), step=.018) * (sid == i))
    crack *= stone * (t > .3)
    height = (-.018 + (top + .018 + surf) * sh - crack * .006) * stone + (-.02 + .0015 * grain) * (1 - stone)

    tones = np.array([WALL_TONES[i] for i in rnd.integers(len(WALL_TONES), size=n)])
    tones *= rnd.uniform(.9, 1.08, (n, 1)) * rnd.uniform(.985, 1.015, (n, 3)) * np.where(plinth, .8, 1)[:, None]
    speck = fade((micro - 1.3) * 3) - fade((-micro - 1.4) * 3) * .8
    col = tones[sid] * (1 + .05 * low + .05 * mid + .05 * fine + .07 * grain - .1 * speck)[..., None]
    if not BASALT:
        a = per_stone(sid, rnd.uniform(-.25, .25, n))  # bedding runs along the course
        bed = np.sin((V * np.cos(a) - U * np.sin(a)) * 52 + mid * 2.5)
        col *= (1 - .1 * fade(1 - np.abs(bed) * 7) * fade(fine + .3))[..., None]
    col = mix(col, rgb(26, 24, 26) if BASALT else rgb(60, 52, 44), pits * .6)
    col *= (1 + .14 * smooth(.08, .35, t) * smooth(.95, .6, t) * fade(fine + .8))[..., None]
    col = mix(col, rgb(40, 34, 28), crack * .85)
    gather = fade(1 - edge * 22) * fade(mid * .7 + fine * .3 + .4)
    col = mix(col, rgb(58, 50, 42), fade(1 - (edge - joint) * 30) * stone * .4 * fade(mid * .7 + fine * .3 + .5))
    col = col * stone[..., None] + (F['wall_mortar'] * (1 + .12 * grain)[..., None]) * (1 - stone)[..., None]
    col = mix(col, rgb(52, 44, 36), gather * .35)
    damp = smooth(.62, .22, V + .08 * mid + .04 * fine)                     # rising damp above the floor line
    col = mix(col, rgb(34, 30, 30) if BASALT else rgb(46, 46, 36), damp * .45)
    streak = fade(vnoise(rnd, (S, S), (3, 14)) * 1.2 - .55) * smooth(.7, 1.2, V)  # a few soot and seepage runs
    if BASALT:  # iron seeping down from the forges above: rust runs
        col = mix(col, rgb(86, 44, 24), streak * fade(mid + .6) * stone * .45)
    else:
        col *= (1 - .2 * streak * fade(mid + .6) * stone)[..., None]
    col *= relief_shade(height)[..., None]
    rough = (.88 + .04 * mid + .05 * pits) * stone + .97 * (1 - stone)
    return col, height, rough


# ------------------------------------------------------------------ atlas assembly
def half(a):
    """2x2 box filter: the 2x supersampled fields down to the output size."""
    return a.reshape(a.shape[0] // 2, 2, a.shape[1] // 2, 2, *a.shape[2:]).mean((1, 3))


def normals(height, du, dv):
    """Tangent-space normals (OpenGL, +v up) of a field whose rows run along -v (top first) or +v (Blender order)."""
    gy, gx = np.gradient(height)
    n = np.dstack((-gx / du, -gy / dv, np.ones_like(gx)))
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n


def floor_atlas():
    cells = [floor_cell(i) for i in range(16)]
    rows = lambda k: np.vstack([np.hstack([cells[r * 4 + c][k] for c in range(4)]) for r in range(4)])
    col, height, rough = rows(0), rows(1), rows(2)
    # stone-scale relief only: grain and pits stay in colour, or the mips turn them into a grey specular haze
    nrm = normals(blur(height, 3), 1 / CELL, -1 / CELL)  # rows run south: +row is -v
    nrm = half(nrm); nrm /= np.linalg.norm(nrm, axis=2, keepdims=True)
    return half(col), half(height), half(rough), nrm


def wall_atlas():
    S = CELL
    col, height, rough = np.zeros((2 * S, 2 * S, 3)), np.zeros((2 * S, 2 * S)), np.zeros((2 * S, 2 * S))
    nrm = np.zeros((2 * S, 2 * S, 3))
    for k in range(4):
        c, h, r = wall_face(k)
        ys, xs = slice((k // 2) * S, (k // 2 + 1) * S), slice((k % 2) * S, (k % 2 + 1) * S)
        col[ys, xs], height[ys, xs], rough[ys, xs] = c, h, r
        nrm[ys, xs] = normals(blur(h, 3), 1 / S, WALL_H / S)
    nrm = half(nrm); nrm /= np.linalg.norm(nrm, axis=2, keepdims=True)
    return half(col), half(height), half(rough), nrm


# ------------------------------------------------------------------ Blender: relief mesh and light bake
def relief_mesh(name, h, sx, sy):
    """Displaced grid, one vertex per output pixel (h in Blender row order), UVs on the pixel centres."""
    ny, nx = h.shape
    X, Y = np.meshgrid((np.arange(nx) + .5) / nx, (np.arange(ny) + .5) / ny)
    co = np.stack([X * sx, Y * sy, h], -1).reshape(-1, 3).astype(np.float32)
    r, c = np.divmod(np.arange((ny - 1) * (nx - 1)), nx - 1)
    v0 = r * nx + c
    quads = np.stack([v0, v0 + 1, v0 + nx + 1, v0 + nx], 1).astype(np.int32)
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(co)); me.vertices.foreach_set('co', co.ravel())
    me.loops.add(quads.size); me.loops.foreach_set('vertex_index', quads.ravel())
    me.polygons.add(len(quads)); me.polygons.foreach_set('loop_start', np.arange(0, quads.size, 4, dtype=np.int32))
    me.update(calc_edges=True)
    uv = me.uv_layers.new(name='UVMap')
    uv.data.foreach_set('uv', np.stack([X.ravel(), Y.ravel()], 1)[quads.ravel()].astype(np.float32).ravel())
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    return ob


def bake_light(h, sx, sy):
    """Sky visibility (diffuse light under a uniform white sky, bounces included) and short-range occlusion of the
    relief: no direction, so turned tiles and wall blocks still agree. Returns both in Blender row order."""
    ob = relief_mesh('RELIEF', h, sx, sy)
    mat, n, l, bsdf = node_mat('RELIEF')
    bsdf.inputs['Base Color'].default_value = (.5, .45, .38, 1); bsdf.inputs['Roughness'].default_value = 1
    ob.data.materials.append(mat)
    sun = bpy.data.objects.new('SUN', bpy.data.lights.new('SUN', 'SUN')); bpy.context.scene.collection.objects.link(sun)
    sun.data.angle = math.radians(10); sun.data.energy = 0
    sun.rotation_euler = (math.radians(50), 0, math.radians(-135))  # from the upper left of the image, 40 degrees up
    bg = bpy.context.scene.world.node_tree.nodes['Background'].inputs['Strength']
    out = {}
    for kind, extra, samples in (('DIFFUSE', dict(pass_filter={'DIRECT', 'INDIRECT'}), 64), ('AO', {}, 64),
                                 ('SUN', dict(pass_filter={'DIRECT'}), 32)):
        sun.data.energy, bg.default_value = (3, 0) if kind == 'SUN' else (0, 1)
        img = bpy.data.images.new(f'light-{kind}', h.shape[1], h.shape[0], float_buffer=True)
        img.colorspace_settings.name = 'Non-Color'
        node = n.new('ShaderNodeTexImage'); node.image = img; n.active = node
        bpy.context.scene.cycles.samples = samples
        deselect(); ob.select_set(True); bpy.context.view_layer.objects.active = ob
        bpy.ops.object.bake(type='DIFFUSE' if kind == 'SUN' else kind, margin=2, **extra)
        a = np.empty(len(img.pixels), np.float32); img.pixels.foreach_get(a)
        out[kind] = a.reshape(h.shape[0], h.shape[1], 4)[..., 0]
        n.remove(node); bpy.data.images.remove(img)
    bpy.data.objects.remove(ob); bpy.data.meshes.remove(bpy.data.meshes['RELIEF']); bpy.data.objects.remove(sun)
    bg.default_value = 1
    print(f'light {sx}x{sy}: sky {out["DIFFUSE"].mean():.3f}, ao {out["AO"].mean():.3f}, sun {out["SUN"].mean():.3f}', flush=True)
    return out['DIFFUSE'], out['AO'], out['SUN']


def lit(col, sky, ao, sun, target):
    """Light into colour (the floor shader has no aoMap), then each channel scaled to the painted atlas' mean. The low
    sun is the miniature painter's key light: lit arrises on one side, cast shadow on the other."""
    sun = np.clip(sun / np.percentile(sun, 75), 0, 1.4)
    shade = (.35 + .65 * np.clip(sky / np.percentile(sky, 90), 0, 1.1)) * (.55 + .45 * ao) * (.45 + .55 * sun)
    out = col * shade[..., None]
    lum = out.mean(2, keepdims=True); out = lum + (out - lum) * F['saturation']  # the painted set's colour, a touch richer
    mean = out.reshape(-1, 3).mean(0)
    out = np.clip(out * (target.mean() / mean.mean()) * .97 * (target / mean / (target.mean() / mean.mean())) ** .4, 0, 1)  # keep most of the stone's own hue
    print('albedo mean sRGB', out.reshape(-1, 3).mean(0).round(3), 'target', target, flush=True)
    return out


def image(name, a, srgb=False):
    """Blender image from a Blender-row-order array (h, w, 3 or h, w)."""
    a = a if a.ndim == 3 else np.repeat(a[..., None], 3, 2)
    img = bpy.data.images.new(name, a.shape[1], a.shape[0])
    img.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'
    p = np.ones((*a.shape[:2], 4), np.float32); p[..., :3] = a
    img.pixels.foreach_set(p.ravel())
    return img


def save(img, path):
    img.filepath_raw = str(path); img.file_format = 'WEBP'
    img.save(filepath=str(path), quality=92)


def quad_obj(name, corners, uvs, mat):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(c) for c in corners], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name='UVMap')
    for i, loop in enumerate(me.loops): uv.data[i].uv = uvs[loop.vertex_index]
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    return ob


FACES = [  # outward normal, right, origin of the face's bottom-left corner; right x up = normal
    (Vector((0, -1, 0)), Vector((1, 0, 0)), Vector((-0.5, -0.5, 0))),
    (Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0.5, -0.5, 0))),
    (Vector((0, 1, 0)), Vector((-1, 0, 0)), Vector((0.5, 0.5, 0))),
    (Vector((-1, 0, 0)), Vector((0, -1, 0)), Vector((-0.5, 0.5, 0))),
]


def wall_box(mat):
    """Four faces on the atlas quadrants plus a top and bottom (hidden by the coping and the floor): mesh WALL."""
    verts, faces, uvs = [], [], []
    for k, (normal, right, origin) in enumerate(FACES):
        u0, v0 = (k % 2) * .5, (k // 2) * .5
        for (a, b), uv in zip(((0, 0), (1, 0), (1, WALL_H), (0, WALL_H)), ((0, 0), (.5, 0), (.5, .5), (0, .5))):
            verts.append(tuple(origin + right * a + Vector((0, 0, b)))); uvs.append((u0 + uv[0], v0 + uv[1]))
        faces.append(tuple(range(4 * k, 4 * k + 4)))
    corners = [(-0.5, -0.5), (0.5, -0.5), (0.5, 0.5), (-0.5, 0.5)]
    for z, order in ((WALL_H, corners), (0, corners[::-1])):
        faces.append(tuple(range(len(verts), len(verts) + 4)))
        for x, y in order: verts.append((x, y, z)); uvs.append((.1, .03))  # face 0's buried course
    me = bpy.data.meshes.new('WALL'); me.from_pydata(verts, [], faces)
    uv = me.uv_layers.new(name='UVMap')
    for i, loop in enumerate(me.loops): uv.data[i].uv = uvs[loop.vertex_index]
    me.materials.append(mat)
    ob = bpy.data.objects.new('WALL', me); bpy.context.scene.collection.objects.link(ob)
    return ob


# ------------------------------------------------------------------ main
def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    world = bpy.data.worlds.new('World'); scene.world = world
    world.use_nodes = True; world.node_tree.nodes['Background'].inputs['Color'].default_value = (1, 1, 1, 1)
    world.light_settings.distance = 0.06  # occlusion reach: joints, pits, cracks and the foot of each shoulder
    print('bake device', 'CPU' if '--cpu' in sys.argv else use_gpu(), flush=True)
    PREVIEW.mkdir(parents=True, exist_ok=True); FLOORS.mkdir(parents=True, exist_ok=True); GLB.parent.mkdir(parents=True, exist_ok=True)

    # floor: arrays are top row first (as the file is read); Blender images are bottom row first
    col, height, rough, nrm = floor_atlas()
    height_floor = height
    sky, ao, sun = bake_light(height[::-1], 4, 4)
    fcol = lit(col, sky[::-1], ao[::-1], sun[::-1], F['floor_srgb'])
    floor = {'color': image('floor-color', fcol[::-1], True), 'normal': image('floor-normal', (nrm[::-1] + 1) / 2),
             'roughness': image('floor-roughness', rough[::-1])}
    for k, img in floor.items(): save(img, FLOORS / f'{FAMILY}-{k}.webp')

    # wall: Blender row order throughout (row 0 = bottom of each face)
    col, height, rough, nrm = wall_atlas()
    sky, ao, sun = bake_light(height, 2, 2 * WALL_H)
    wcol = lit(col, sky, ao, sun, F['wall_srgb'])
    orm = np.dstack((np.sqrt(np.clip(ao, 0, 1)), rough, np.zeros_like(rough)))  # ambient only: direct light is in colour
    imgs = [image('MAT-wall-color', wcol, True), image('MAT-wall-orm', orm), image('MAT-wall-normal', (nrm + 1) / 2)]
    for img in imgs: img.pack()
    wall = wall_box(baked_material('MAT-wall', *imgs))

    deselect(); wall.select_set(True); bpy.context.view_layer.objects.active = wall
    bpy.ops.export_scene.gltf(filepath=str(GLB), export_format='GLB', use_selection=True, export_image_format='WEBP',
                              export_image_quality=90, export_yup=True, export_apply=True, export_tangents=False,
                              export_cameras=False, export_lights=False)
    for img in floor.values(): img.pack()
    showroom(scene, wall, floor, half(height_floor[::-1]))
    if '--preview' in sys.argv: preview(scene)
    if INSTALL or '--blend' in sys.argv:
        BLEND.parent.mkdir(parents=True, exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=str(BLEND), compress=True)
    check()
    if '--no-optimize' not in sys.argv:  # 512 normals: 256 px per face, like the painted wall it replaces
        subprocess.run(['node', 'tools/optimize-glb.mjs', str(GLB)], cwd=ROOT, check=True)


SHOW_X = 1.5  # the showroom sits beside the runtime WALL, which stays at the origin


def showroom(scene, wall, floor, h):
    """What the .blend opens on: the 16 sculpted slabs as real relief (one vertex per 2 output px, baked colour and
    roughness) and a corner of wall blocks turned as the board turns them, in material view. Not exported."""
    coll = bpy.data.collections.new('SHOWROOM'); scene.collection.children.link(coll)
    mat, n, l, bsdf = node_mat('SHOWROOM-floor')
    t = n.new('ShaderNodeTexImage'); t.image = floor['color']; l.new(t.outputs['Color'], bsdf.inputs['Base Color'])
    t = n.new('ShaderNodeTexImage'); t.image = floor['roughness']; l.new(t.outputs['Color'], bsdf.inputs['Roughness'])
    ob = relief_mesh('SHOWROOM-floor', h, 4, 4)  # the geometry carries the relief: no normal map on top
    ob.data.materials.append(mat); ob.location.x = SHOW_X
    scene.collection.objects.unlink(ob); coll.objects.link(ob)
    for i, (x, y, rz) in enumerate(((0.5, 3.5, 0), (1.5, 3.5, 1), (2.5, 3.5, 2), (3.5, 3.5, 3), (3.5, 2.5, 1), (3.5, 1.5, 0))):
        c = wall.copy(); c.name = f'SHOWROOM-wall{i}'; coll.objects.link(c)
        c.location = (SHOW_X + x, y, -0.2); c.rotation_euler = (0, 0, rz * math.pi / 2)
    for screen in bpy.data.screens:  # open in material view, framed on the showroom
        for area in screen.areas:
            for space in area.spaces:
                if space.type == 'VIEW_3D':
                    space.shading.type = 'MATERIAL'
                    r3d = space.region_3d
                    r3d.view_location = (SHOW_X + 2, 2, 0.3); r3d.view_distance = 7.5
                    r3d.view_rotation = Euler((math.radians(55), 0, math.radians(-25))).to_quaternion()


def preview(scene):
    """Studio render of the showroom, to judge the kit before the game does."""
    cam = bpy.data.objects.new('CAM', bpy.data.cameras.new('CAM')); scene.collection.objects.link(cam)
    cam.location = (SHOW_X + 0.6, -2.2, 3.4); cam.rotation_euler = (math.radians(52), 0, math.radians(-28)); cam.data.lens = 30
    scene.camera = cam
    key = bpy.data.objects.new('KEY', bpy.data.lights.new('KEY', 'AREA')); scene.collection.objects.link(key)
    key.data.energy, key.data.size = 90, 3; key.location = (SHOW_X + 0.5, 0.5, 3.5); key.rotation_euler = (math.radians(20), 0, math.radians(-30))
    torch = bpy.data.objects.new('TORCH', bpy.data.lights.new('TORCH', 'POINT')); scene.collection.objects.link(torch)
    torch.data.energy, torch.data.color = 25, (1, 0.6, 0.3); torch.location = (SHOW_X + 2.6, 2.6, 0.9)
    bg = scene.world.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (1, 1, 1, 1); bg.inputs['Strength'].default_value = 0.15
    scene.view_settings.view_transform = 'AgX'
    scene.render.resolution_x, scene.render.resolution_y = 1600, 1000; scene.cycles.samples = 64
    scene.render.filepath = str(PREVIEW / 'kit_studio.png'); bpy.ops.render.render(write_still=True)
    for o in (cam, key, torch): bpy.data.objects.remove(o)
    scene.camera = None


def check():
    """Re-read what the game loads: the box is 12 triangles inside its cell, and the floor atlas keeps its contract."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    assert bpy.ops.import_scene.gltf(filepath=str(GLB)) == {'FINISHED'}
    wall = bpy.data.objects['WALL']
    tris = sum(len(p.vertices) - 2 for p in wall.data.polygons)
    assert tris == 12, tris
    lo = [min((wall.matrix_world @ Vector(c))[i] for c in wall.bound_box) for i in range(3)]
    hi = [max((wall.matrix_world @ Vector(c))[i] for c in wall.bound_box) for i in range(3)]
    assert all(abs(a + 0.5) < 1e-3 for a in lo[:2]) and all(abs(a - 0.5) < 1e-3 for a in hi[:2]), (lo, hi)
    assert abs(lo[2]) < 1e-3 and abs(hi[2] - WALL_H) < 1e-3, (lo, hi)
    for f in ('color', 'normal', 'roughness'):
        img = bpy.data.images.load(str(FLOORS / f'{FAMILY}-{f}.webp'))
        assert tuple(img.size) == (TEX, TEX), (f, tuple(img.size))
    print(f'{GLB.name} ok: {GLB.stat().st_size} bytes; {FAMILY}-*.webp {TEX} px -> {FLOORS}')


if __name__ == '__main__':
    main()
