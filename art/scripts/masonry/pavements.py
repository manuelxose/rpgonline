"""Medieval pavements for the masonry kit: macro slabs of 8 x 8 cells, laid stone by stone with no regard for the tactical grid.

    pnpm blender art/scripts/masonry/pavements.py [kind ...] [--fast] [--render]

A pavement is a list of cut stones (polygons on a torus, so it repeats without a seam). Every stone is carved as relief on its
own: hand-cut outline, worn shoulders, bites, cracks, tilt, sinking, its own piece of painted rock turned its own way. From
that relief come the colour, the normals, the occlusion and the roughness; and a light mesh, one real polygon per stone with
its bevel, cut along the half-cell lines so that the game can take the cells a room needs (render/art/pavement.ts).

  assets/textures/masonry/pave-<kind>-{color,normal,orm}.webp    2048 px over 8 cells
  assets/models/environment/pave_<kind>.glb                      x and z 0..8, y about 0, triangles never cross a half-cell line
  art/blender/masonry/pavements.blend                            each kind as displaced relief beside its light mesh
"""
import math
import subprocess
import sys
import time
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from sculpt import BLENDS, ROOT, SRC, applied, fresh, image_array, load_grey, sample, save_webp, select, smooth

FAST = '--fast' in sys.argv
S = 8                                   # cells a side
N = 1024 if FAST else 2048
PX = N // S
MODELS = ROOT / 'apps/web/public/assets/models/environment'

# ------------------------------------------------------------------ layouts: lists of polygons, any of them may cross the edge
def laid(rnd, unit, sizes, warp):
    """Random ashlar on a lattice whose nodes have been pushed about: slabs of many sizes with no line running through."""
    n = round(S / unit)
    own = -np.ones((n, n), int)
    push = rnd.normal(0, warp, (n, n, 2)).clip(-2 * warp, 2 * warp)
    node = lambda i, j: (np.array([i, j]) * unit + push[j % n, i % n])
    out = []
    order = [(i, j) for j in range(n) for i in range(n)]
    for i, j in order:
        if own[j, i] >= 0: continue
        for w, h in [sizes[k] for k in rnd.permutation(len(sizes))] + [(1, 1)]:
            jj, ii = (np.arange(j, j + h) % n)[:, None], np.arange(i, i + w) % n
            if (own[jj, ii] < 0).all(): break
        own[jj, ii] = len(out)
        ring = [(i + a, j) for a in range(w)] + [(i + w, j + b) for b in range(h)] + [(i + w - a, j + h) for a in range(w)] + [(i, j + h - b) for b in range(h)]
        out.append(np.array([node(*p) for p in ring]))
    return out


def courses(rnd, rows, lengths, warp, repairs=0):
    """Running courses of setts, each row of its own height and with its own joints. `repairs`: slabs two rows high let in later."""
    out, edge = [], np.r_[0, np.cumsum(rnd.uniform(0.66, 1.42, rows))]; edge *= S / edge[-1]
    lift = [rnd.normal(0, warp, 65) for _ in range(rows)]
    y = lambda r, x: edge[r % rows] + S * (r // rows) + np.interp((x % S) / S * 64, np.arange(65), np.r_[lift[r % rows][:-1], lift[r % rows][0]])
    big = [[] for _ in range(rows)]
    for r in rnd.permutation(np.arange(0, rows - 1))[:repairs]:
        a = rnd.uniform(0.3, S - 1.6); b = a + rnd.uniform(0.5, 1.05)
        if any(p < b + 0.3 and q > a - 0.3 for p, q in big[r] + big[r + 1]): continue
        big[r].append((a, b)); big[r + 1].append((a, b)); m = (a + b) / 2
        out.append(np.array([(a, y(r, a)), (m, y(r, m)), (b, y(r, b)), (b, y(r + 2, b)), (m, y(r + 2, m)), (a, y(r + 2, a))]))
    for r in range(rows):
        gaps = sorted(big[r]); free = list(zip([q for _, q in gaps], [p for p, _ in gaps[1:]] + [gaps[0][0] + S])) if gaps else [(o := rnd.uniform(0, 0.4), o + S)]
        for lo, hi in free:
            cuts, x, fixed = [], lo, bool(gaps)
            while x < hi - 0.2: cuts.append(x); x += rnd.uniform(*lengths) * (1.6 if rnd.random() < 0.14 else 1)
            cuts.append(hi)
            if len(cuts) > 2 and cuts[-1] - cuts[-2] < 0.16: cuts.pop(-2)
            tilt = [rnd.normal(0, 0.02) for _ in cuts]; tilt[-1] = tilt[0]
            if fixed: tilt[0] = tilt[-1] = 0
            for (a, ta), (b, tb) in zip(zip(cuts, tilt), zip(cuts[1:], tilt[1:])):
                m = (a + b) / 2
                out.append(np.array([(a - ta, y(r, a)), (m, y(r, m)), (b - tb, y(r, b)), (b + tb, y(r + 1, b)), (m, y(r + 1, m)), (a + ta, y(r + 1, a))]))
    return out


def cells_of(pts, near=26):
    """Voronoi polygons on the torus by cutting a square with the bisectors of the nearest seeds."""
    all_ = np.concatenate([pts + (a * S, b * S) for a in (-1, 0, 1) for b in (-1, 0, 1)])
    out = []
    for p in pts:
        d = np.hypot(*(all_ - p).T)
        poly = [p + v for v in np.array([(-2, -2), (2, -2), (2, 2), (-2, 2)])]
        for k in np.argsort(d)[1:near]:
            q = all_[k]; m, nrm = (p + q) / 2, q - p
            side = [(v - m) @ nrm for v in poly]
            cut = []
            for (v, sv), (w, sw) in zip(zip(poly, side), zip(poly[1:] + poly[:1], side[1:] + side[:1])):
                if sv <= 0: cut.append(v)
                if (sv < 0) != (sw < 0): cut.append(v + (w - v) * sv / (sv - sw))
            poly = cut
        keep = [v for i, v in enumerate(poly) if np.hypot(*(v - poly[i - 1])) > 0.03]
        if len(keep) >= 3: out.append(np.array(keep))
    return out


def scattered(rnd, count, relax):
    pts = rnd.uniform(0, S, (count, 2))
    for _ in range(relax):
        pts = np.array([c.mean(0) for c in cells_of(pts)]) % S
    return cells_of(pts)


def octagons(rnd, pitch):
    """Octagons with a small dark square at each corner."""
    n, out, k = round(S / pitch), [], 0.27
    for j in range(n):
        for i in range(n):
            x, y, p, c = i * pitch, j * pitch, pitch, pitch * k
            out.append(np.array([(x + c, y), (x + p - c, y), (x + p, y + c), (x + p, y + p - c), (x + p - c, y + p), (x + c, y + p), (x, y + p - c), (x, y + c)]))
            out.append(np.array([(x, y - c), (x + c, y), (x, y + c), (x - c, y)]))
    return out


KINDS = {
    # stone: painted rock and tint; joint: width; sink, tilt: how uneven it lies; dome: how rounded; damage 0..1; moss, wet: 0..1; lost: share gone
    'flagstone': dict(seed=3, lay=lambda r: laid(r, 0.4, [(3, 2), (2, 2), (4, 2), (2, 3), (3, 3), (2, 1), (3, 1), (1, 2), (4, 3)], 0.05), src='src_limestone', tint=(0.66, 0.60, 0.53), joint=0.018, sink=0.02, tilt=0.012, dome=0.004, damage=0.6, moss=0.06, wet=0.12, lost=0.015),
    'quayside': dict(seed=5, lay=lambda r: scattered(r, 92, 1), src='src_limestone', src2='src_darkstone', tint=(0.50, 0.49, 0.46), joint=0.026, sink=0.032, tilt=0.02, dome=0.006, damage=1.0, moss=0.55, wet=0.5, lost=0.03),
    'cobble': dict(seed=7, lay=lambda r: scattered(r, 760, 2), src='src_darkstone', src2='src_limestone', tint=(0.92, 0.86, 0.78), joint=0.026, sink=0.014, tilt=0.012, dome=0.024, damage=0.35, moss=0.22, wet=0.18, lost=0.02),
    'ceremonial': dict(seed=9, lay=lambda r: octagons(r, 8 / 6), src='src_limestone', tint=(0.80, 0.72, 0.62), joint=0.014, sink=0.008, tilt=0.006, dome=0.001, damage=0.85, moss=0, wet=0.12, lost=0.02, carved=0.36, settle=0.012, trodden=0.35, inlay=(0.42, 0.36, 0.34)),
    'setts': dict(seed=11, lay=lambda r: courses(r, 23, (0.28, 0.74), 0.022, 15), src='src_darkstone', src2='src_limestone', second=0.12, tint=(1.05, 0.96, 0.88), joint=0.022, sink=0.03, tilt=0.03, dome=0.01, damage=0.9, moss=0, wet=0.14, lost=0.022, rust=0.25, settle=0.03, trodden=0.5),
    # the floors of the caves: bedrock split in great plates with grit in the cracks, and a darker one the water has worked
    'hewn': dict(seed=17, lay=lambda r: scattered(r, 46, 0), src='src_limestone', src2='src_darkstone', second=0.25, tint=(0.62, 0.55, 0.46), joint=0.012, sink=0.05, tilt=0.045, dome=0.012, damage=2.2, moss=0.12, wet=0.12, lost=0.16),
    'karst': dict(seed=19, lay=lambda r: scattered(r, 64, 0), src='src_darkstone', src2='src_limestone', second=0.45, tint=(1.45, 1.42, 1.38), joint=0.03, sink=0.06, tilt=0.05, dome=0.03, damage=1.6, moss=0.35, wet=0.95, lost=0.12),
    # the crucible pact: broad polygons of cold limestone on the mountain, and long slabs of cracked basalt under it
    'limestone': dict(seed=23, lay=lambda r: scattered(r, 98, 1), src='src_limestone', src2='src_darkstone', second=0.22, grey=0.9, tint=(0.62, 0.61, 0.61), joint=0.022, sink=0.03, tilt=0.02, dome=0.004, damage=1.3, moss=0.16, wet=0.1, lost=0.05),
    'basalt': dict(seed=29, lay=lambda r: courses(r, 15, (0.45, 1.15), 0.02, 6), src='src_darkstone', src2='src_limestone', second=0.08, tint=(1.12, 1.10, 1.12), joint=0.02, sink=0.022, tilt=0.018, dome=0.005, damage=1.5, moss=0, wet=0.3, lost=0.04),
    'ruined': dict(seed=13, lay=lambda r: laid(r, 0.4, [(3, 2), (2, 2), (4, 2), (2, 3), (2, 1), (3, 1), (1, 2)], 0.05), src='src_limestone', src2='src_darkstone', tint=(0.56, 0.52, 0.46), joint=0.032, sink=0.04, tilt=0.035, dome=0.004, damage=1.5, moss=0.3, wet=0.2, lost=0.34),
}

# ------------------------------------------------------------------ fields that tile
def tiling_noise(rnd, n):
    """Smooth noise with n lattice cells round the torus, about unit amplitude."""
    g = rnd.normal(size=(n, n)).astype(np.float32)
    t = np.arange(N) * n / N; i = t.astype(int); f = (t - i).astype(np.float32); f = f * f * (3 - 2 * f)
    r = g[i % n] * (1 - f)[:, None] + g[(i + 1) % n] * f[:, None]
    return r[:, i % n] * (1 - f) + r[:, (i + 1) % n] * f


def painted(name):
    """A painted rock as (h, w, 3) linear, made to repeat."""
    img = bpy.data.images.load(str(SRC / f'{name}.png'), check_existing=True)
    a = image_array(img)[..., :3].astype(np.float32)
    n = min(a.shape[:2]); a = a[:n, :n]
    t = np.abs(np.linspace(-1, 1, n)); e = smooth(0.75, 1, np.maximum(t[:, None], t[None]))[..., None].astype(np.float32)
    a = a * (1 - e) + np.roll(a, (n // 2, n // 2), (0, 1)) * e
    return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)


def lookup(img, u, v):
    n = img.shape[0]
    x, y = (u % 1) * n, (v % 1) * n
    x0, y0 = x.astype(int) % n, y.astype(int) % n
    fx, fy = (x - np.floor(x))[..., None], (y - np.floor(y))[..., None]
    x1, y1 = (x0 + 1) % n, (y0 + 1) % n
    return (img[y0, x0] * (1 - fx) + img[y0, x1] * fx) * (1 - fy) + (img[y1, x0] * (1 - fx) + img[y1, x1] * fx) * fy


def segments(px, py, a, b):
    d = b - a
    t = np.clip(((px - a[0]) * d[0] + (py - a[1]) * d[1]) / (d @ d + 1e-12), 0, 1)
    return np.hypot(px - a[0] - t * d[0], py - a[1] - t * d[1])


def shattered(rnd, poly):
    """The pieces a stone broke into, most of them still where they lay."""
    parts = [poly]
    for _ in range(4):
        i = int(np.argmax([np.ptp(q, 0).prod() for q in parts])); q = parts.pop(i)
        a, m = rnd.uniform(0, math.pi), q.mean(0) + rnd.normal(0, 0.05, 2); nrm = np.array((math.cos(a), math.sin(a)))
        for sg in (1, -1):
            out, s = [], ((q - m) @ nrm) * sg
            for k in range(len(q)):
                j = (k + 1) % len(q)
                if s[k] >= 0: out.append(q[k])
                if (s[k] < 0) != (s[j] < 0): out.append(q[k] + (q[j] - q[k]) * s[k] / (s[k] - s[j]))
            if len(out) >= 3: parts.append(np.array(out))
    return [q for q in parts if rnd.random() < 0.8 and np.ptp(q, 0).min() > 0.05]


def figure(k, q, d, medal):
    """What a slab was carved with: the painted star, a six-petalled rose, a cross in a ring, a labyrinth of rings. About -0.5 to 0.5, `d` 0 to 1."""
    if k == 0: return sample(medal, q[..., 0] + 0.5, q[..., 1] + 0.5) - 0.55
    a, x, y = np.arctan2(q[..., 1], q[..., 0]), q[..., 0] * 2, q[..., 1] * 2
    cut = lambda dist, w=0.028: -0.5 * smooth(w, w * 0.35, np.abs(dist))  # a chisel's groove
    rim = np.minimum(cut(d - 0.93), cut(d - 0.82))
    if k == 1:
        petals = [np.hypot(x - 0.78 * math.cos(t), y - 0.78 * math.sin(t)) - 0.78 for t in np.arange(6) * math.pi / 3]
        return np.minimum(rim, np.minimum.reduce([np.where(d < 0.8, cut(p), 0) for p in petals]))
    if k == 2:
        arm = np.minimum(np.abs(x), np.abs(y)) - 0.11 - 0.16 * np.maximum(np.abs(x), np.abs(y)) ** 2
        return np.minimum(np.minimum(rim, np.where(d < 0.8, cut(arm), 0)), np.minimum(cut(d - 0.5), cut(d - 0.12)))
    turn = np.minimum.reduce([np.where((np.abs(((a + 2.1 * i) % (2 * math.pi)) - math.pi) > 0.22), cut(d - r), 0) for i, r in enumerate((0.2, 0.36, 0.52, 0.67))])
    walls = np.minimum.reduce([np.where((d > r0) & (d < r1), cut(((a + b + math.pi) % (2 * math.pi) - math.pi) * d), 0) for b, r0, r1 in ((0.5, 0.2, 0.36), (2.4, 0.36, 0.52), (4.4, 0.52, 0.67), (1.2, 0.52, 0.82))])
    return np.minimum(rim, np.minimum(turn, walls))


def carve(kind):
    """The whole macro slab: height, colour, roughness and the stones as laid (polygon, top height, tilt)."""
    o = KINDS[kind]; rnd = np.random.default_rng(o['seed'])
    stones = o['lay'](rnd)
    low, mid, fine, grain = (tiling_noise(rnd, n) for n in (5, 40, 160, min(512, N // 3)))
    broad = tiling_noise(rnd, 3) * 0.7 + tiling_noise(rnd, 7) * 0.4
    yy, xx = (np.mgrid[:N, :N].astype(np.float32) + 0.5) / PX
    grit, moss = painted('src_grit'), painted('src_moss')
    rocks = [painted(o['src'])] + ([painted(o['src2'])] if 'src2' in o else [])
    means = [r.mean((0, 1)) for r in rocks]
    if len(rocks) == 2: rocks[1] = rocks[1] * (means[0].mean() / means[1].mean()) * 0.8  # second quarry, close in value
    if 'grey' in o: rocks = [r + (r.mean(-1, keepdims=True) - r) * k for r, k in zip(rocks, (o['grey'] * 0.5, o['grey']))]
    deep = -0.048  # the joints are packed with earth, not open
    H = (deep + mid * 0.006 + fine * 0.004 + grain * 0.002).astype(np.float32)
    C = lookup(grit, xx * 0.9, yy * 0.9).astype(np.float32) * 1.05
    R = np.full((N, N), 0.96, np.float32)
    top = np.zeros((N, N), np.float32)  # how much of a stone's face a texel is
    medal = load_grey('hm_compass') if o.get('carved') else None
    laid_ = []
    whole, stones = stones, []
    for poly in whole:
        if rnd.random() < o['lost'] and np.ptp(poly, 0).max() > 0.25: stones += [(q, True) for q in shattered(rnd, poly)]
        else: stones.append((poly, False))
    for poly, shard in stones:
        c = poly.mean(0); small = len(poly) == 4 and 'inlay' in o
        h0 = rnd.normal(0, o['sink'] * 0.5) - (o['sink'] if rnd.random() < 0.12 else 0); h0 = float(np.clip(h0, -2.2 * o['sink'], 0.012))
        tilt = rnd.normal(0, o['tilt'], 2)
        at = tuple((c[::-1] * PX).astype(int) % N)
        h0 -= o.get('settle', 0) * smooth(0.2, 1.3, broad[at])  # whole stretches have gone down together
        if shard: h0, tilt = h0 - rnd.uniform(0.008, 0.034), rnd.normal(0, 0.09, 2)
        laid_.append((poly, h0, tilt))
        lo, hi = np.floor(poly.min(0) * PX).astype(int) - 2, np.ceil(poly.max(0) * PX).astype(int) + 2
        ix, iy = np.arange(lo[0], hi[0]) % N, np.arange(lo[1], hi[1]) % N
        win = np.ix_(iy, ix)
        px, py = np.meshgrid((np.arange(lo[0], hi[0]) + 0.5) / PX, (np.arange(lo[1], hi[1]) + 0.5) / PX)
        inside, dist = np.zeros(px.shape, bool), np.full(px.shape, 9.0)
        for a, b in zip(poly, np.roll(poly, -1, 0)):
            dist = np.minimum(dist, segments(px, py, a, b))
            with np.errstate(divide='ignore', invalid='ignore'):
                inside ^= ((a[1] > py) != (b[1] > py)) & (px < (b[0] - a[0]) * (py - a[1]) / (b[1] - a[1]) + a[0])
        m, f, g = mid[win], fine[win], grain[win]
        e = np.where(inside, dist, -dist) - o['joint'] / 2 - m * 0.007 - f * 0.0028
        size = math.sqrt(max((hi - lo).prod(), 1)) / PX
        # bites out of the edge, bigger at the corners
        bite = np.zeros_like(px)
        for k in range(rnd.poisson(o['damage'] * (3.2 if size > 0.5 else 0.8))):
            i = rnd.integers(len(poly)); a, b = poly[i], poly[(i + 1) % len(poly)]
            q = a + (b - a) * (rnd.choice((0, 1)) if rnd.random() < 0.45 else rnd.random())
            r = rnd.uniform(0.04, 0.15) * min(1, size)
            d = np.hypot((px - q[0]) * rnd.uniform(0.6, 1.3), (py - q[1]) * rnd.uniform(0.6, 1.3)) + m * 0.014 + f * 0.007
            bite = np.maximum(bite, smooth(r, r * 0.45, d) * rnd.uniform(0.5, 1))
        w = rnd.uniform(0.014, 0.034) * (1 + 0.5 * m) * (2.0 if o['dome'] > 0.02 else 1)
        face = smooth(0, np.maximum(w, 0.012), e)
        round_ = np.clip(e / (size * 0.42), 0, 1)
        h = h0 + tilt[0] * (px - c[0]) + tilt[1] * (py - c[1]) + o['dome'] * (np.sqrt(np.clip(1 - (1 - round_) ** 2, 0, 1)) - 1) + m * 0.0035 + low[win] * 0.004 + f * 0.0012
        h -= bite * (0.028 + 0.012 * f)
        worn = np.zeros_like(px)
        if medal is not None and not small and not shard and rnd.random() < o['carved']:
            q = (np.stack([px, py], -1) - c) / (size * 0.86)
            d = np.hypot(q[..., 0], q[..., 1]) * 2
            t = rnd.integers(4) * math.pi / 2; q = q @ np.array([[math.cos(t), -math.sin(t)], [math.sin(t), math.cos(t)]])
            rel = figure(rnd.integers(4), q, d, medal)
            gone = rnd.uniform(-1.3, 0.9)  # some are as cut, some a shadow
            keep = smooth(1.0, 0.96, d) * (1 - 0.85 * smooth(gone, gone + 1.1, m + low[win] * 0.5))  # feet have rubbed parts of it away
            h += rel * 0.03 * keep; worn = keep * smooth(0.05, -0.12, rel)
        for k in range(rnd.poisson(o['damage'] * (0.34 if size > 0.6 else 0.1))):  # broken right across, one half lower
            a = rnd.uniform(0, math.pi); nx, ny = math.cos(a), math.sin(a)
            line = (px - c[0]) * nx + (py - c[1]) * ny + m * 0.022 + f * 0.006 + low[win] * 0.05
            h -= smooth(0.013, 0.002, np.abs(line)) * 0.035 + (line > 0) * rnd.uniform(0, 0.012)
            worn = np.maximum(worn, smooth(0.02, 0.003, np.abs(line)))
        pit = smooth(1.5, 2.6, f + g * 0.4) * 0.006
        h -= pit
        # its own piece of rock, turned its own way
        rock = rocks[-1 if len(rocks) == 2 and rnd.random() < o.get('second', 0.38) else 0]
        t, s0, u0, v0 = rnd.uniform(0, 6.28), rnd.uniform(0.62, 0.9), *rnd.uniform(0, 1, 2)
        dx, dy = (px - c[0]) * s0, (py - c[1]) * s0
        col = lookup(rock, dx * math.cos(t) - dy * math.sin(t) + u0, dx * math.sin(t) + dy * math.cos(t) + v0)
        tone = np.array(o['tint']) * (1 + rnd.normal(0, 0.13)) * (1 + rnd.normal(0, 0.02, 3))
        if small: tone = np.array(o['inlay']) * (1 + rnd.normal(0, 0.1))
        col = col * tone
        col *= (0.8 + 0.2 * smooth(0.0, 0.14, e))[..., None]           # grime gathers at the edge
        col *= (1 + 0.10 * smooth(0.1, 0.3, e) * smooth(-0.6, 0.9, low[win]))[..., None]  # and feet polish the middle
        col = col * (1 - worn[..., None] * 0.55) * (1 - bite[..., None] * 0.18) * (1 - smooth(0.001, 0.006, pit)[..., None] * 0.4)
        if o.get('trodden'):  # the way across the room, rubbed pale and smooth
            col = col * (1 + o['trodden'] * smooth(0.3, -0.7, broad[win]) * smooth(0.02, 0.12, e))[..., None]
        lift = smooth(w * 0.2, w * 0.9, e) * smooth(w * 2.4, w * 1.1, e)
        col = col * (1 + lift[..., None] * 0.22)                         # the bruised arris is paler
        if o.get('rust'):
            rust = smooth(0.5, 1.5, m * 0.6 + broad[win] * 1.1) * o['rust']
            col = col * (1 - rust[..., None]) + col.mean(-1, keepdims=True) * np.array((1.5, 0.78, 0.42)) * rust[..., None]
        a = face.astype(np.float32)
        on = e > 0
        H[win] = np.where(on, np.maximum(H[win], deep + (h - deep) * a), H[win])
        C[win] = np.where(on[..., None], C[win] * (1 - smooth(0, 0.35, a)[..., None]) + col * smooth(0, 0.35, a)[..., None], C[win])
        R[win] = np.where(on, 0.93 - 0.16 * smooth(0.02, 0.2, e) * (0.6 + 0.4 * smooth(-1, 1, low[win])), R[win])
        top[win] = np.maximum(top[win], np.where(on, a, 0))
    if o['moss']:  # it starts in the joints and creeps over what lies low
        where = smooth(0.35, 1.15, broad * 0.75 + mid * 0.3 + fine * 0.14 + o['moss'] * 1.3 - top * 0.95 - np.clip(H + 0.02, 0, 1) * 6)[..., None]
        C = C * (1 - where) + lookup(moss, xx * 0.8, yy * 0.8) * 0.5 * where
        H += where[..., 0] * (0.006 + fine * 0.004); R = R * (1 - where[..., 0]) + 0.97 * where[..., 0]
    # water that has nowhere to go: flat, dark, bright to the light
    level = -0.012 + (broad - 1.25 + o['wet'] * 0.9) * 0.02
    pool = smooth(0.0, 0.006, level - H) * smooth(0.55, 1.0, broad + o['wet'] * 0.8)
    damp = smooth(0.1, 0.9, broad + o['wet'] * 1.2 - 0.5) * o['wet']
    C = C * (1 - 0.45 * damp[..., None]) * (1 - 0.5 * pool[..., None])
    R = R * (1 - 0.45 * damp) * (1 - pool) + 0.07 * pool
    flat = H * (1 - pool) + level * pool
    print(kind, len(stones), 'stones', len(laid_), 'laid', flush=True)
    return dict(H=H, flat=flat, C=C, R=R, stones=laid_, joint=o['joint'], deep=deep, broad=broad)


def normals(h):
    k = PX / 2
    dx, dy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k
    inv = 1 / np.sqrt(dx * dx + dy * dy + 1)
    return np.dstack([-dx * inv, -dy * inv, inv])


def occlusion(h):
    """Share of the sky each texel sees: the horizon in eight directions."""
    out = np.zeros_like(h)
    for a in range(8):
        d = (math.cos(a * math.pi / 4), math.sin(a * math.pi / 4)); high = np.zeros_like(h)
        for r in (0.008, 0.018, 0.035, 0.065, 0.11):
            sx, sy = round(d[0] * r * PX), round(d[1] * r * PX)
            if sx or sy: high = np.maximum(high, (np.roll(h, (-sy, -sx), (0, 1)) - h) / (math.hypot(sx, sy) / PX))
        out += 1 - high / np.sqrt(1 + high * high)
    return out / 8


# ------------------------------------------------------------------ the light mesh
def clip(poly, k, at, keep_low):
    out = []
    for v, w in zip(poly, poly[1:] + poly[:1]):
        a, b = (v[k] - at, w[k] - at) if keep_low else (at - v[k], at - w[k])
        if a <= 1e-9: out.append(v)
        if (a < -1e-9 and b > 1e-9) or (a > 1e-9 and b < -1e-9): out.append(v + (w - v) * a / (a - b))
    return out


def light_mesh(c):
    """(x, z, height) triangles, every one inside a quarter cell: a room's paving runs on under the thin walls round it."""
    tris, G = [], S * 2
    def add(poly):
        p = np.array(poly) * (2, 2, 1)
        for i in range(math.floor(p[:, 0].min() + 1e-6), math.ceil(p[:, 0].max() - 1e-6)):
            col = clip(clip(list(p), 0, i, False), 0, i + 1, True)
            if len(col) < 3: continue
            q = np.array(col)
            for j in range(math.floor(q[:, 1].min() + 1e-6), math.ceil(q[:, 1].max() - 1e-6)):
                cell = clip(clip(col, 1, j, False), 1, j + 1, True)
                if len(cell) < 3: continue
                off, k = np.array(((i % G) - i, (j % G) - j, 0)), np.array((0.5, 0.5, 1))
                for a, b in zip(cell[1:], cell[2:]): tris.append(((cell[0] + off) * k, (a + off) * k, (b + off) * k))
    for poly, h0, tilt in c['stones']:
        mid = poly.mean(0)
        def ring(inset, drop):
            r = []
            for v in poly:
                d = mid - v; l = math.hypot(*d)
                q = v + d / l * min(inset * 1.25, l * 0.6)
                r.append(np.array((*q, h0 + tilt @ (q - mid) - drop)))
            return r
        inner, outer = ring(c['joint'] / 2 + 0.03, 0.0), ring(c['joint'] / 2, 0.034)
        centre = np.array((*mid, h0))
        for i in range(len(poly)):
            k = (i + 1) % len(poly)
            add([centre, inner[i], inner[k]])
            add([inner[i], outer[i], outer[k], inner[k]])
    for j in range(G):
        for i in range(G): add([np.array(v, float) / (2, 2, 1) for v in ((i, j, -0.045), (i + 1, j, -0.045), (i + 1, j + 1, -0.045), (i, j + 1, -0.045))])
    return np.array(tris)


def build(kind, x0):
    t = time.time()
    c = carve(kind)
    srgb = lambda v: np.where(v <= 0.0031308, v * 12.92, 1.055 * np.maximum(v, 1e-6) ** (1 / 2.4) - 0.055)
    ao = occlusion(c['H'])
    n = normals(c['flat'])
    up = lambda a: a[::-1]
    save_webp(f'pave-{kind}-color', up(srgb(c['C'] * (0.45 + 0.55 * ao[..., None]))), quality=88)
    save_webp(f'pave-{kind}-normal', up(n * 0.5 + 0.5), quality=88)
    save_webp(f'pave-{kind}-orm', up(np.dstack([ao, c['R'], np.zeros_like(ao)])), size=N // 2, quality=84)
    tris = light_mesh(c)
    me = bpy.data.meshes.new(f'pave_{kind}')
    t3 = tris * (1, -1, 1)
    n3 = np.cross(t3[:, 1] - t3[:, 0], t3[:, 2] - t3[:, 0])
    t3 = np.where((n3[:, 2] < 0)[:, None, None], t3[:, ::-1], t3)[np.abs(n3[:, 2]) > 1e-7]  # every one is seen from above
    me.from_pydata(t3.reshape(-1, 3).tolist(), [], np.arange(len(t3) * 3).reshape(-1, 3).tolist())
    ob = bpy.data.objects.new(f'pave_{kind}', me); bpy.context.scene.collection.objects.link(ob)
    select(ob)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.object.mode_set(mode='OBJECT')
    assert min(p.normal.z for p in me.polygons) > -1e-3
    glb = MODELS / f'pave_{kind}.glb'
    select(ob)
    bpy.ops.export_scene.gltf(filepath=str(glb), export_format='GLB', use_selection=True, export_yup=True, export_normals=False, export_texcoords=False, export_materials='NONE', export_animations=False)
    print(kind, 'mean sRGB', srgb(c['C']).mean((0, 1)).round(3), len(tris), 'tris', f'{time.time() - t:.0f} s', flush=True)
    # the master: the relief itself, a vertex every 2 cm, with its maps
    side = 400 if not FAST else 200
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=side, y_subdivisions=side, size=S, location=(x0 + S / 2, -S / 2, 0))
    g = bpy.context.object; g.name = f'relief_{kind}'
    co = np.empty(len(g.data.vertices) * 3, np.float32); g.data.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    ix, iy = ((co[:, 0] + S / 2) * PX).astype(int) % N, ((S / 2 - co[:, 1]) * PX).astype(int) % N
    co[:, 2] = c['flat'][iy, ix]; g.data.vertices.foreach_set('co', co.ravel()); g.data.update()
    g.data.polygons.foreach_set('use_smooth', np.ones(len(g.data.polygons), bool))
    mat = bpy.data.materials.new(f'MAT-{kind}'); mat.use_nodes = True
    nd, l = mat.node_tree.nodes, mat.node_tree.links; b = nd['Principled BSDF']
    def tex(tag, space):
        q = nd.new('ShaderNodeTexImage'); q.image = bpy.data.images.load(str(ROOT / f'apps/web/public/assets/textures/masonry/pave-{kind}-{tag}.webp')); q.image.colorspace_settings.name = space
        return q.outputs['Color']
    l.new(tex('color', 'sRGB'), b.inputs['Base Color'])
    sep = nd.new('ShaderNodeSeparateColor'); l.new(tex('orm', 'Non-Color'), sep.inputs[0]); l.new(sep.outputs[1], b.inputs['Roughness'])
    g.data.materials.append(mat)
    ob.location = (x0, 0, -3)
    return g


def main():
    print('device', fresh(), flush=True)
    kinds = [a for a in sys.argv[1:] if not a.startswith('--')] or list(KINDS)
    for i, k in enumerate(kinds):
        g = build(k, i * (S + 1))
        if '--render' in sys.argv: render(g, k)
    if len(kinds) == len(KINDS):
        bpy.context.preferences.filepaths.save_version = 0
        BLENDS.mkdir(parents=True, exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=str(BLENDS / 'pavements.blend'), compress=True)
    for k in kinds: subprocess.run(['node', 'tools/optimize-glb.mjs', str(MODELS / f'pave_{k}.glb'), '--webp'], cwd=ROOT, check=True)


def render(g, kind):
    sc = bpy.context.scene
    if not sc.camera:
        cam = bpy.data.objects.new('CAM', bpy.data.cameras.new('CAM')); sc.collection.objects.link(cam); sc.camera = cam
        sun = bpy.data.objects.new('SUN', bpy.data.lights.new('SUN', 'SUN')); sc.collection.objects.link(sun)
        sun.data.energy, sun.data.angle, sun.data.color, sun.rotation_euler = 3, 0.12, (1, 0.8, 0.58), (math.radians(62), 0, math.radians(35))
        sc.world.use_nodes = True; bg = sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.45, 0.62, 0.75, 1); bg.inputs[1].default_value = 0.4
        sc.render.resolution_x, sc.render.resolution_y, sc.cycles.samples, sc.cycles.use_denoising = 1200, 760, 24, True
        cam.data.lens = 42
    sc.camera.location = (g.location.x, g.location.y - 5.4, 5.2)
    sc.camera.rotation_euler = (math.radians(45), 0, 0)
    for o in sc.objects:
        if o.type == 'MESH': o.hide_render = o is not g
    sc.render.filepath = str(ROOT / f'test-results/masonry/pave-{kind}.png')
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    main()
