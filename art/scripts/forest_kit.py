"""Vegetation kit of El acolito de Saradyn: trees, understorey and dead wood in one GLB of named root nodes.

    pnpm blender art/scripts/forest_kit_leaves.py        leaf cells rendered from modelled leaves (~5 min)
    python art/scripts/forest_kit_textures.py            bark, dead wood and leaf atlas (~4 min)
    python art/scripts/forest_kit.py [--raw] [--only=oak_a,stakes]   this file: meshes, GLB, KTX2 + meshopt, checks (--raw = PNG textures only)
    node art/scripts/forest_kit_view.mjs                 three.js captures

Output: apps/web/public/assets/models/environment/caravan/forest_kit.glb. Y up, origin on the ground at the foot of each piece
(ivy_patch and moss_drape: top centre of a face that looks to +Z), 1 unit = 1 cell. COLOR_0 is wind data on every mesh, never colour:
R sway (0 trunk or ground, 1 tip), G phase of the leaf cluster, B occlusion (1 = open). Trees also have <name>_lod1 and <name>_lod2.
"""
import json, math, pickle, struct, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from forest_kit_leaves import CELLS, CENTRED, G, ROOT, ROT
from forest_kit_textures import COLUMNS, GUT, PATCH, SIZE, TEX, WORK

OUT = ROOT / 'apps/web/public/assets/models/environment/caravan/forest_kit.glb'
RAW = WORK / 'forest_kit_raw.glb'
TILE = {'oak': .62, 'fir': .44, 'beech': .60, 'grey': .52, 'moss': .42}  # board units one column spans around a trunk
UP = np.array([0., 1, 0])
unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
V = lambda *a: np.array(a, float)


def wob(p, seed, f):
    """Smooth 3D noise, about -1..1."""
    r = np.random.default_rng(seed); s = 0
    for _ in range(5): s = s + np.sin(p @ (unit(r.normal(size=3)) * f * r.uniform(.6, 1.8)) + r.uniform(0, 6.28))
    return s / 2.4


def leaf_box(cell, memo={}):
    """Occupied part of a leaf cell: x0, x1, y0, y1 in board units from the foot (or middle) and the size of the whole cell."""
    if cell not in memo:
        z = np.load(WORK / f'cells/{cell}.npz'); a = z['a'] > .3; W, H = z['size']; h, w = a.shape; ys, xs = np.nonzero(a); fx = lambda c: (c / w - .5) * W; base = .5 if cell in CENTRED else 1. if cell == 'moss' else 0.
        fy = lambda r: (1 - r / h - base) * H; memo[cell] = (fx(xs.min()), fx(xs.max() + 1), fy(ys.max() + 1), fy(ys.min()), W, H, base)
    return memo[cell]


def leaf_uv(cell, x, y):
    x0, y0, w, h, _ = CELLS[cell]; _, _, _, _, W, H, base = leaf_box(cell); a, b = x / W + .5, y / H + base
    return np.stack(((x0 + b * w) / 8, (y0 + a * h) / 8) if cell in ROT else ((x0 + a * w) / 8, (y0 + (1 - b) * h) / 8), -1)


def patch_uv(name, a, b):
    x, y, w, h = PATCH[name]; W, H = SIZE['deadwood']; return np.stack(((x + 5 + np.clip(a, 0, 1) * (w - 10)) / W, (y + 5 + np.clip(b, 0, 1) * (h - 10)) / H), -1)


class Piece:
    def __init__(s, parts=None): s.parts = parts or {'bark': [], 'foliage': [], 'deadwood': []}

    def add(s, mat, P, N, UV, C, F):
        if len(F): s.parts[mat].append([np.asarray(a, float) for a in (P, N, UV, C)] + [np.asarray(F, int)])

    def tris(s, mat=None): return sum(len(p[4]) for m, ps in s.parts.items() if mat in (None, m) for p in ps)

    def merged(s, mat):
        o, F = 0, []
        for p in s.parts[mat]: F.append(p[4] + o); o += len(p[0])
        return [np.vstack([p[i] for p in s.parts[mat]]) for i in range(4)] + [np.vstack(F)]

    def solid(s, mat, P, F, UV, sway=0., phase=.5, ao=1., N=None):
        P = np.asarray(P, float); s.add(mat, P, normals(P, F) if N is None else N, UV, paint(len(P), sway, phase, ao), F)

    def turn(s, yaw=0., move=(0, 0, 0), scale=1.):
        c, q = math.cos(yaw), math.sin(yaw); R = np.array([[c, 0, -q], [0, 1, 0], [q, 0, c]])
        for ps in s.parts.values():
            for p in ps: p[0], p[1] = p[0] @ R * scale + move, p[1] @ R
        return s

    def take(s, other):
        for m in s.parts: s.parts[m] += other.parts[m]
        return s


def paint(n, sway, phase, ao): return np.stack([np.broadcast_to(np.asarray(q, float), n) for q in (sway, phase, ao, 1.)], -1).copy()


def normals(P, F):
    n = np.zeros_like(P); f = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    for i in range(3): np.add.at(n, F[:, i], f)
    n[np.linalg.norm(n, axis=1) < 1e-14] = UP; return unit(n)


def quads(rows, cols):
    i, j = [a.ravel() for a in np.meshgrid(np.arange(rows - 1), np.arange(cols - 1), indexing='ij')]; a = i * cols + j; b, c, d = a + 1, a + cols, a + cols + 1
    return np.concatenate((np.stack((a, b, d), -1), np.stack((a, d, c), -1)))


def along(path, x):
    """Points of a polyline at fractions x of its length."""
    path = np.asarray(path, float); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]; return np.stack([np.interp(np.asarray(x) * s[-1], s, path[:, i]) for i in range(path.shape[1])], -1)


def crooked(rng, a, b, sag=0., amp=.1, n=10):
    """A living path from a to b: bent by sag (up positive) and wandering by amp."""
    a, b = np.asarray(a, float), np.asarray(b, float); t = np.linspace(0, 1, n)[:, None]; L = np.linalg.norm(b - a); w = np.cumsum(rng.normal(size=(n, 3)), 0); w -= w[0] + (w[-1] - w[0]) * t; w /= np.abs(w).max() + 1e-9
    return a + (b - a) * t + UP * sag * L * 4 * t * (1 - t) + w * amp * L * np.sin(np.pi * t) ** .5


# ---------------------------------------------------------------- wood
def tube(piece, path, radii, column, sides, sway=0., phase=.5, lump=None, lift=None, start=None, end=None, seed=0, ao=1., v0=0.):
    """A limb with its bark. lump(theta, P0) scales the radius; lift(P, N) raises a shell off it (moss, loose bark): below zero it is hidden.
    start, end: 'cut' axe cut, 'jag' broken, 'round' closed. Returns ring positions and normals."""
    rng = np.random.default_rng(seed); path = np.asarray(path, float); r = np.broadcast_to(np.asarray(radii, float), len(path)); n = len(path); T = unit(np.gradient(path, axis=0)); girth = r * (1.5 if column == 'moss' else 1)
    a = np.cross(T[0], UP if abs(T[0][1]) < .9 else V(1, 0, 0)); A = [unit(a)]
    for i in range(1, n): b = A[-1] - T[i] * (A[-1] @ T[i]); A.append(unit(b))
    A = np.array(A); B = np.cross(T, A); rep = max(1, round(2 * math.pi * float(np.median(girth)) / TILE[column])); k = max(math.ceil(sides / rep), 3 if rep == 1 else 2); sides = rep * k
    th = np.arange(sides) * 2 * math.pi / sides; ring = np.cos(th)[None, :, None] * A[:, None] + np.sin(th)[None, :, None] * B[:, None]; R = r[:, None] * np.ones(sides)
    if lump: R = R * lump(np.arctan2(ring[..., 2], ring[..., 0]), path[:, None] + ring * r[:, None, None])
    P = path[:, None] + ring * R[..., None]
    for kind, i, s in ((start, 0, -1), (end, -1, 1)):
        if kind == 'jag': P[i] += T[i] * s * (min(r[i], .11) * (.5 + .7 * wob(P[i], seed, 2.2 / max(r[i], .03)) + rng.uniform(-.35, .65, sides)))[:, None]
    def around(P): N = np.cross(np.gradient(P, axis=0), np.roll(P, -1, 1) - np.roll(P, 1, 1)); N = unit(N); return N * np.sign((N * ring).sum(-1).mean() or 1)
    N = around(P); show = None
    if lift: h = lift(P, N); show = h > -.004; P = P + N * h[..., None]; N = around(P)
    seg = np.linalg.norm(np.diff(path, axis=0), axis=1); idx = np.concatenate([np.r_[g * k:(g + 1) * k + 1] for g in range(rep)]) % sides; m = len(idx)
    tex, x0, w, h = COLUMNS[column]; W, H = SIZE[tex]; own = np.linalg.norm(np.diff(P, axis=0), axis=2); own = own * 0 + own.mean(1, keepdims=True) if column == 'moss' else own; rate = 1 / (2 * math.pi * np.maximum(girth, .025) / rep * h / (w - 2 * GUT)); v = v0 - np.vstack((np.zeros(sides), np.cumsum(own * ((rate[1:] + rate[:-1]) / 2)[:, None], 0)))[:, idx]
    u = (x0 + GUT + np.tile(np.arange(k + 1), rep) / k * (w - 2 * GUT)) / W; UV = np.stack(np.broadcast_arrays(u[None], v), -1)
    F = quads(n, m); col = np.tile(np.arange(m - 1), n - 1); ok = (col + 1) % (k + 1) != 0; F = F[np.tile(ok, 2)]
    Q, M = P[:, idx].reshape(-1, 3), N[:, idx].reshape(-1, 3)
    if show is not None: F = F[show[:, idx].reshape(-1)[F].any(1)]
    if len(F) and ((np.cross(Q[F[:, 1]] - Q[F[:, 0]], Q[F[:, 2]] - Q[F[:, 0]]) * M[F[:, 0]]).sum(-1)).sum() < 0: F = F[:, ::-1]
    per = lambda q: np.repeat(np.broadcast_to(np.asarray(q, float), n), m); mat = COLUMNS[column][0]; used = np.unique(F); back = np.zeros(len(Q), int); back[used] = np.arange(len(used))
    if len(F): piece.add(mat, Q[used], M[used], UV.reshape(-1, 2)[used], paint(len(Q), per(sway), phase, per(ao))[used], back[F])
    sw = np.broadcast_to(np.asarray(sway, float), n)
    if start: cap(piece, P[0], -T[0], r[0], start, sw[0], phase, rng)
    if end: cap(piece, P[-1], T[-1], r[-1], end, sw[-1], phase, rng)
    return P, N


def axe_cut(piece, ring, axis, across, high, seed):
    """Two axe faces that meet in a torn ridge, flat bites, splinters where the last fibres gave."""
    n = len(ring); c = ring.mean(0); r = np.linalg.norm(ring - c, axis=1).mean(); o = np.r_[0:n, 0]; P, UV, fs = [], [], (1, .985, .86, .70, .54, .38, .24, .12, 0); e = np.cross(axis, across)
    for f in fs:
        w = c + (ring[o] - c) * f; u, v = (w - c) @ across / r, (w - c) @ e / r; bite = .10 * wob(np.stack((np.round(u * 3.2), np.round(v * 2.6), u * 0), -1), seed, 3.1); torn = np.exp(-((u - .10) / .11) ** 2) * (.10 + .30 * np.abs(wob(np.stack((v * 0, v, v * 0), -1), seed + 1, 17)))
        d = (1 - np.minimum(1, np.abs(u - .10) / 1.0)) * (1 - .45 * f ** 5) + 2.2 * bite * (1 - f ** 6) + torn * (1 - f ** 8); P.append(w + axis * (high * d * (f < 1))[:, None]); UV.append(patch_uv('cut', .5 + .49 * u, .5 + .49 * v))
    Q = np.vstack(P); F = quads(len(fs), n + 1); F = F if (np.cross(Q[F[:, 1]] - Q[F[:, 0]], Q[F[:, 2]] - Q[F[:, 0]]) @ axis).sum() > 0 else F[:, ::-1]; piece.solid('deadwood', Q, F, np.vstack(UV), 0, .5, 1.)


def cap(piece, ring, axis, r, kind, sway, phase, rng, patch=None):
    """Closes a limb: an axe cut, or a break with a hollow heart."""
    c = ring.mean(0); n = len(ring); a = np.arange(n) * 2 * math.pi / n + rng.uniform(0, 6.28); shape = {'cut': [(1, 0), (.55, .10)], 'jag': [(1, 0), (.72, -.25), (.38, -.95)], 'round': [(1, 0), (.7, .35)]}[kind]; patch = patch or {'cut': 'cut', 'jag': 'rotten', 'round': 'rotten'}[kind]
    P, UV = [], []
    for f, d in shape: k = 1 if f == 1 else 0; P.append(c + (ring - c) * f + axis * (r * (d + (1 - k) * rng.uniform(-.12, .12, n)))[:, None]); UV.append(patch_uv(patch, .5 + .49 * f * np.cos(a), .5 + .49 * f * np.sin(a)))
    P.append((c + axis * r * {'cut': .16, 'jag': -1.3, 'round': .5}[kind])[None]); UV.append(patch_uv(patch, np.array([.5]), np.array([.5]))); F = []; j = np.arange(n); q = (j + 1) % n
    for i in range(len(shape) - 1): F += [np.stack((i * n + j, i * n + q, (i + 1) * n + q), -1), np.stack((i * n + j, (i + 1) * n + q, (i + 1) * n + j), -1)]
    F.append(np.stack(((len(shape) - 1) * n + j, (len(shape) - 1) * n + q, np.full(n, len(shape) * n)), -1)); P, F = np.vstack(P), np.vstack(F)
    if (np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]) @ axis).sum() < 0: F = F[:, ::-1]
    piece.solid('deadwood', P, F, np.vstack(UV), sway, phase, .6 if kind == 'jag' else .95)


# ---------------------------------------------------------------- leaves
def card(piece, cell, p, d, face, s, rng, fold=.35, droop=.15, segs=1, sway=(0., 1.), phase=None, heart=None, soft=.7, width=1., ao=1., bend=None):
    """A sprig on a folded, drooping card. d grows, face is the side it shows; heart = centre its normals open from."""
    x0, x1, y0, y1, _, _, _ = leaf_box(cell); d = unit(np.asarray(d, float)); face = np.asarray(face, float); face = unit(face - d * (face @ d)); side = np.cross(d, face); cols = 3 if fold else 2
    xs = np.array([x0, 0, x1] if fold and x0 < 0 < x1 else [x0, (x0 + x1) / 2, x1] if fold else [x0, x1]); ys = np.linspace(y0, y1, segs + 1); Y, X = np.meshgrid(ys, xs, indexing='ij'); L = max(abs(y0), abs(y1)); q = np.abs(Y) / L
    if bend is None: spine = np.asarray(p) + d * (Y * s)[..., None] - face * (droop * L * s * q ** 2)[..., None] - UP * (droop * .5 * L * s * q ** 2)[..., None]; Nf = np.broadcast_to(face, spine.shape)
    else: c = along(bend, np.clip(q, 0, 1).ravel()).reshape(*Y.shape, 3); t = unit(np.gradient(c, axis=0)); sd = unit(np.cross(t, face)); spine, side = c, sd; Nf = np.cross(sd, t)
    P = spine + side * (X * s * width)[..., None] - Nf * (fold * np.abs(X) * s * width)[..., None]; P, Nf, q = P.reshape(-1, 3), Nf.reshape(-1, 3), q.reshape(-1)
    F = quads(segs + 1, cols); g = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]).sum(0); out = Nf
    if heart is not None: out = unit(P - heart); out = out if out.mean(0) @ out.mean(0) > .02 else Nf
    if (Nf * out).sum(-1).mean() < 0: Nf = -Nf
    if g @ Nf.mean(0) < 0: F = F[:, ::-1]
    piece.add('foliage', P, unit(Nf * (1 - soft) + out * soft), leaf_uv(cell, X.ravel(), Y.ravel()), paint(len(P), sway[0] + (sway[1] - sway[0]) * q, rng.random() if phase is None else phase, ao), F)


def shade(piece, k=1.2, floor=.38, ground=.6):
    """Occlusion from the crown itself: leaf density on a grid, light gathered over the upper hemisphere."""
    leaves = piece.parts['foliage']; s = .28; low = np.min([p[0].min(0) for ps in piece.parts.values() for p in ps], 0) - 1; size = np.ceil((np.max([p[0].max(0) for ps in piece.parts.values() for p in ps], 0) + 1 - low) / s).astype(int); D = np.zeros(size)
    for p in leaves: c = p[0][p[4]]; np.add.at(D, tuple(((c.mean(1) - low) / s).astype(int).T), np.linalg.norm(np.cross(c[:, 1] - c[:, 0], c[:, 2] - c[:, 0]), axis=1) / 2 * .4)
    D = D / s ** 2; i = np.arange(18); y = 1 - (i + .5) / 18 * 1.25; a = i * 2.39996; h = np.sqrt(np.maximum(0, 1 - y * y)); dirs = np.stack((h * np.cos(a), y, h * np.sin(a)), -1)
    for mat, ps in piece.parts.items():
        for p in ps:
            t = np.zeros((len(p[0]), len(dirs)))
            for r in (.22, .5, .8, 1.15, 1.55, 2.0): q = np.clip(((p[0][:, None] + dirs[None] * r - low) / s).astype(int), 0, size - 1); t += D[q[..., 0], q[..., 1], q[..., 2]]
            light = np.exp(-t * k * .28).mean(1); p[3][:, 2] *= np.clip(floor + (1 - floor) * light / .8, 0, 1) * (ground + (1 - ground) * step(-.05, .55, p[0][:, 1]))
    return piece


# ---------------------------------------------------------------- broadleaf skeletons: guided limbs, then space colonisation
class Skeleton:
    def __init__(s, rng): s.P, s.up, s.rng, s.blob, s.free = [], [], rng, [], []

    def limb(s, path, parent, blob):
        for p in path: s.P.append(p); s.up.append(parent); s.blob.append(blob); parent = len(s.P) - 1
        return parent

    def fill(s, blobs, count, gap=.17, reach=.95, kill=.27, lift=.10, low=2.35):
        rng = s.rng; A, own = [], []
        for i, (c, r) in enumerate(blobs):
            n = max(6, int(count * np.prod(r) ** (2 / 3) / sum(np.prod(b[1]) ** (2 / 3) for b in blobs))); q = np.asarray(c) + unit(rng.normal(size=(n, 3))) * (rng.uniform(.25, 1, (n, 1)) ** .5) * np.asarray(r); A.append(q); own += [i] * n
        A, own = np.vstack(A), np.array(own); ok = A[:, 1] > low; A, own = A[ok], own[ok]; P = np.array(s.P); start = 0; near = np.full(len(A), 1e9); who = np.zeros(len(A), int)
        for _ in range(70):
            d = np.linalg.norm(A[:, None] - P[None, start:], axis=2); j = d.argmin(1); m = d[np.arange(len(A)), j] < near; near[m] = d[np.arange(len(A)), j][m]; who[m] = j[m] + start; live = near > kill; A, own, near, who = A[live], own[live], near[live], who[live]; start = len(P); new = []
            pull = near < reach if (near < reach).any() else near < reach * 2.2
            for n in np.unique(who[pull]):
                w = who == n; g = unit(unit(A[w] - P[n]).mean(0) + UP * lift + rng.normal(size=3) * .16); q = P[n] + g * gap; s.P.append(q); s.up.append(n); s.blob.append(int(np.bincount(own[w]).argmax())); new.append(q)
            if not new or not len(A): break
            P = np.vstack((P, new))
        return s

    def finish(s, base, fork, trunk, tip=.0105):
        """Radii by the pipe rule, its exponent chosen so the first fork is as thick as asked; sway grows with the way out from the trunk."""
        s.P = np.array(s.P); s.up = np.array(s.up); n = len(s.P); lo, hi = 1.1, 4.
        def pipe(e):
            q = np.zeros(n)
            for i in range(n - 1, 0, -1): q[i] = max(q[i], tip ** e); q[s.up[i]] += q[i]
            q[0] = max(q[0], tip ** e); return q ** (1 / e)
        for _ in range(24): e = (lo + hi) / 2; r = pipe(e); lo, hi = (e, hi) if r[trunk - 1] > fork else (lo, e)
        s.r = r; k = np.arange(trunk) / (trunk - 1); s.r[:trunk] = np.maximum(base + (fork - base) * k ** .7, r[:trunk] * 0); s.way = np.zeros(n)
        for i in range(1, n): s.way[i] = s.way[s.up[i]] + (np.linalg.norm(s.P[i] - s.P[s.up[i]]) if i >= trunk else 0)
        s.sway = .58 * (s.way / s.way.max()) ** 1.15; kids = [[] for _ in range(n)]; [kids[s.up[i]].append(i) for i in range(1, n)]; s.kids = kids; s.chains = []; todo = [(0, None)]
        while todo:
            i, frm = todo.pop(); c = [i] if frm is None else [frm, i]
            while kids[i]: b = max(kids[i], key=lambda q: s.r[q] if q >= trunk else 9); todo += [(q, i) for q in kids[i] if q != b]; i = b; c.append(i)
            s.chains.append(c)
        s.chains[1:] = sorted(s.chains[1:], key=lambda c: -s.r[c[1]] * len(c) ** .5); return s


def limbs(piece, sk, column, q, budget, lump=None, rings=None, thin=0., moss=None):
    """Trunk and branches of a skeleton, thickest first until the triangle budget is spent. q scales rings and sides."""
    rng = np.random.default_rng(5); used0 = piece.tris()
    for i, c in enumerate(sk.chains):
        c = np.array(c); r = sk.r[c].copy()
        if i: r[0] = min(r[1] * 1.35, sk.r[c[0]] * .92)
        if i and (r[1] < thin or piece.tris() - used0 > budget): continue
        P = sk.P[c]; L = np.linalg.norm(np.diff(P, axis=0), axis=1).sum(); top = r.max(); n = max(2, round((L / (.30 if top > .05 else .42) + 1) * q)); x = np.linspace(0, 1, n + 1)
        if not i: x = np.unique(np.r_[np.array(rings if q > .8 else rings[::2] if q > .4 else rings[::4]) / L, np.linspace(rings[-1] / L, 1, max(2, round(9 * q)) + 1)])
        W = along(np.c_[P, r, sk.sway[c]], x); side = 30 if not i else 9 if top > .11 else 7 if top > .07 else 5 if top > .03 else 3; side = max(3, round(side * q ** .7))
        G, _ = tube(piece, W[:, :3], W[:, 3], column, side, W[:, 4], (i * .37) % 1, lump if not i else None, seed=i, v0=rng.random())
        if not i: piece.foot = G[0]
        if moss and not i and q > .4: M = along(W, np.linspace(0, 1, 60)); M = M[M[:, 1] < moss][:: 1 if q > .8 else 2]; tube(piece, M[:, :3], M[:, 3], 'moss', 36 if q > .8 else 16, 0, .5, lump, mossy(3, -.040), v0=.3)


def roots(piece, rng, count, r, reach, column, q, base=0., angles=None, moss=False):
    """Buttress roots that leave the foot, crawl and dive."""
    angles = np.arange(count) / count * 6.283 + rng.uniform(-.35, .35, count) if angles is None else angles
    for a in angles:
        L = reach * rng.uniform(.7, 1.15); d = V(math.cos(a), 0, math.sin(a)); s = V(-d[2], 0, d[0]); w = rng.uniform(-.35, .35); t = np.linspace(0, 1, max(4, round(8 * q))); R = r * rng.uniform(.24, .36)
        P = d * (r * .80 + L * t)[:, None] + s * (w * L * t ** 2 + .05 * L * np.sin(t * 7 + a))[:, None] + UP * (base + r * .30 * (1 - t) ** 2.4 + .045 * np.sin(t * 9 + a * 3) * (1 - t) - .05 * t - .09 * step(.7, 1, t))[:, None]
        tube(piece, P, R * (1 - .80 * t), column, max(4, round(8 * q)), 0, .5, seed=int(abs(a) * 100), v0=a)
        if q > .8 and rng.random() < .75: k = len(P) // 2; e = P[k] + (d * rng.uniform(.5, .9) + s * rng.choice([-1, 1]) * rng.uniform(.5, .9)) * L * .42 - UP * (P[k][1] - base + .07); tube(piece, crooked(rng, P[k], e, .05, .12, 5), np.linspace(R * .55, R * .16, 5), column, 5, 0, .5, v0=a)
    return angles


def mossy(seed, amount):
    """Moss on the foot of a trunk: thick low down and on the shaded side, ragged at its edge."""
    return lambda P, N: .040 * wob(P, seed, 6) + .028 * wob(P, seed + 1, 15) + .035 * N[..., 2] + .03 * N[..., 1] + .055 * step(.45, 0, P[..., 1]) - .12 * step(.40, 1.0, P[..., 1]) + amount


def buttress(angles, r, seed, height=.30, amount=1.0, power=10):
    """Radius factor of a trunk that opens into roots and is never round higher up."""
    g = np.random.default_rng(seed); amp, hh = g.uniform(.55, .95, len(angles)) * amount, g.uniform(.75, 1.35, len(angles)) * height; f = g.uniform(0, 6.28, 4)
    def lump(th, P):
        y = np.maximum(P[..., 1], -.05); m = 1 + .055 * np.cos(3 * th + f[0] + 1.1 * y) + .045 * np.cos(5 * th + f[1] - .8 * y) + .05 * np.sin(2.1 * y + f[2]) * np.cos(th + f[3]) + .05 * wob(P, seed, 5) + .16 * np.exp(-y / .16)
        for a, k, h in zip(angles, amp, hh): m = m + k * np.exp(-y / h) * np.maximum(0, np.cos(th - a)) ** power + .09 * np.exp(-y / 1.2) * np.maximum(0, np.cos(th - a)) ** 6
        return m
    return lump


def aim(g, d, out):
    """Growth and facing of a sprig: some lie like shelves, more turn their face to the light outside, so none of the views is all edges."""
    if g.random() < .42: return unit(d * .7 + out * .75 + UP * .10 + g.normal(size=3) * .42), unit(UP * .8 + out * .45 + g.normal(size=3) * .4)
    face = unit(out + UP * .30 + g.normal(size=3) * .38); return unit(d * .5 + UP * .25 + out * .15 + g.normal(size=3) * .8), face


def leaves(piece, sk, cells, count, size, crown, rng, segs=1, fold=.35, order=None, blobs=None, tips=.030, keep=None, clump=None):
    """Sprigs along the thin wood, dense at the tips, facing up and out; the first ones are the same in every level."""
    pick = np.nonzero((sk.r < tips) & (np.arange(len(sk.P)) > 3))[0]; w = np.array([1.0 + 2.2 * (not sk.kids[i]) for i in pick]); g = np.random.default_rng(77); who = g.choice(pick, 4000, p=w / w.sum()); crown = np.asarray(crown, float)
    for n in range(count):
        i = who[n]; g = np.random.default_rng(1000 + n); p = sk.P[i] + g.normal(size=3) * (.05 if not clump else .22); d = unit(sk.P[i] - sk.P[sk.up[i]]); c = np.asarray(blobs[sk.blob[i]][0]) if blobs else crown; out = unit(unit(p - c) * .8 + unit(p - crown) * .6 + UP * .12)
        grow, face = aim(g, d, out); heart = c * .45 + crown * .55 - UP * .35; s = size * g.uniform(.78, 1.18); a = min(sk.sway[i], .62)
        if clump: card(piece, clump, p, unit(grow + UP * .4), unit(out + UP * .5 + g.normal(size=3) * .5), s, g, 0, 0, 1, (a, min(1, a + .3)), heart=heart, soft=.85); continue
        card(piece, cells[g.integers(len(cells))], p - grow * .06, grow, face, s, g, fold * g.uniform(.4, 1.5), g.uniform(.05, .30), segs, (a, min(1, a + .38)), heart=heart)


def broadleaf(seed, column, cells, clump, trunk, base, fork, blobs, attach, points, counts, size, reach=.75, nroots=6, budget=(3500, 1000, 150), moss=1.6, lay=None, height=.30, dead=0, sag=.05, amount=1.0, csize=.80):
    """Three levels of one broadleaf tree. trunk: guide points up to the last limb; attach: height on the trunk of each blob's limb."""
    rng = np.random.default_rng(seed); path = along(trunk, np.linspace(0, 1, 16)); path[1:-1] += np.c_[rng.normal(size=14), np.zeros(14), rng.normal(size=14)] * .035
    for _ in range(3): path[1:-1] = (path[:-2] + 2 * path[1:-1] + path[2:]) / 4  # wood bends, it does not kink
    sk = Skeleton(rng); sk.limb(path, 0, 0); n = len(path); mid = np.mean([c for c, _ in blobs], axis=0); blobs = [(mid + (V(*c) - mid) * 1.05, V(*r) * .88) for c, r in blobs]
    for i, ((c, r), h) in enumerate(zip(blobs, attach)):
        k = int(np.abs(path[:, 1] - h).argmin()); L = np.linalg.norm(c - path[k]); sk.limb(crooked(rng, path[k], c - V(0, r[1] * .25, 0), -sag if i % 3 else sag * 1.6, .11, max(4, int(L / .2)))[1:], k, i)
    for i in range(dead): k = int(np.abs(path[:, 1] - 2.5 - .4 * i).argmin()); a = rng.uniform(0, 6.28); sk.limb(crooked(rng, path[k], path[k] + V(math.cos(a), .35, math.sin(a)) * rng.uniform(.5, .8), .1, .1, 4)[1:], k, 0)
    sk.fill(blobs, points); crown = np.average([c for c, _ in blobs], axis=0, weights=[np.prod(r) for _, r in blobs]); sk.finish(base, fork, n); ang = None; out = []
    if lay: sk.P, blobs, crown = lay(sk.P, sk.r), [(lay(c[None])[0], r) for c, r in blobs], lay(crown[None])[0]
    rings = [0, .10, .18, .26, .36, .48, .64, .84, 1.1, 1.4, 1.75, 2.1] if not lay else list(np.linspace(0, 3.2, 16))
    for lod, q in enumerate((1., .55, .30)):
        p = Piece(); g = np.random.default_rng(seed + 9); a = np.arange(nroots) / nroots * 6.283 + g.uniform(-.22, .22, nroots); lump = buttress(a, base, seed, height, amount) if not lay else lambda th, P: 1 + .05 * wob(P, seed, 5)
        limbs(p, sk, column, q, budget[lod], lump, rings, (0, .016, .055)[lod], moss if not lay else None)
        if lod < 2 and not lay: roots(p, g, nroots, base, reach, column, q, angles=a)
        room = ((10480, 2980, 496)[lod] - p.tris()) // (4, 2, 2)[lod]
        if lod < 2: leaves(p, sk, cells, min(room, counts[lod]), size * (1, 1.28)[lod], crown, rng, 1, (.35, 0)[lod], blobs=blobs)
        else: leaves(p, sk, cells, min(room, counts[2]), csize, crown, rng, blobs=blobs, clump=clump)
        out.append(shade(p))
        if lay: break
    return out


# ---------------------------------------------------------------- fir
def conifer(seed, H, r, whorls, lean, gaps=.08, top=None, droop=.35, spread=1.75, moss=False, low=2.65):
    """Old fir: drooping boughs in loose whorls, each a bent spray with side sprays, dead snags below the crown."""
    out = []
    for lod, q in enumerate((1., .55, .30)):
        rng = np.random.default_rng(seed); p = Piece(); g = np.random.default_rng(seed + 1); nr = 7; a = np.arange(nr) / nr * 6.283 + g.uniform(-.3, .3, nr); lump = buttress(a, r, seed, .22, .85); hs = np.r_[-.2, -.08, 0, .1, .2, .34, .52, .8, 1.2, 1.7, 2.3, np.linspace(3, H, 9)]
        axis = lambda y: np.stack((lean[0] * (np.maximum(y, 0) / H) ** 1.6 + .05 * np.sin(y * 1.1 + seed), y, lean[1] * (np.maximum(y, 0) / H) ** 1.6 + .05 * np.cos(y * .9 + seed)), -1); rad = lambda y: r * (1 - np.clip(y, 0, H) / (H * 1.02)) ** 1.05 + .008; hs = hs[:: (1, 2, 4)[lod]] if lod else hs; hs = np.unique(np.r_[hs, H])
        tube(p, axis(hs), rad(hs), 'fir', max(4, round(18 * q)), .06 * (np.clip(hs, 0, H) / H) ** 2, .5, lump, end='jag' if top else None, seed=seed)
        if lod < 2: roots(p, g, nr, r, .62, 'fir', q, angles=a)
        if not lod: tube(p, axis(hs[hs < 1.5]), rad(hs[hs < 1.5]), 'moss', 18, 0, .5, lump, mossy(8, -.045))
        if lod < 2:
            for i in range(9): y = rng.uniform(1.5, 3.4); b = rng.uniform(0, 6.28); d = V(math.cos(b), rng.uniform(-.3, .15), math.sin(b)); L = rng.uniform(.18, .55); s = axis(np.array(y)); tube(p, crooked(rng, s, s + d * L, 0, .06, 3), [.026, .015, .004], 'fir', 3, (0, .02, .05), .5)
        boughs = []; ys = low + (H - .25 - low) * (np.arange(whorls) / (whorls - 1)) ** 1.08
        for w, y in enumerate(ys):
            f = (y - low) / (H - low); n = 6 if f < .55 else 5 if f < .85 else 4
            for b in range(n):
                g = np.random.default_rng(seed * 100 + w * 10 + b)
                if g.random() < gaps * (1.6 - f): continue
                yaw = (b + g.uniform(-.3, .3)) / n * 6.283 + w * 1.9; L = (spread * (1 - f) ** .78 + .24) * g.uniform(.74, 1.12); L *= .80 + .2 * math.cos(yaw - seed); d = V(math.cos(yaw), 0, math.sin(yaw)); yy = y + g.uniform(-.10, .10); o = axis(np.array(yy)); up = .30 * f + .05; k = min(droop * (1.1 - f) * g.uniform(.7, 1.3), (up + (yy - 2.35) / L) / .95); t = np.linspace(0, 1, 7)  # no tip hangs lower than a head
                path = o + d * (L * t)[:, None] + UP * (L * (up * t - k * 1.5 * t ** 1.7 + k * .55 * t ** 3.4))[:, None] + np.cross(d, UP) * (L * .10 * g.uniform(-1, 1) * t ** 2)[:, None]; ph = g.random(); heart = o - UP * .5; face = UP + d * .25 + g.normal(size=3) * .12; sway = (.10, .55 + .45 * L / (spread + .24)); hh = leaf_box('fir')[3]
                if L > .7 and 3.2 < yy < 5: boughs.append(path)
                if L > .5: size = L / hh
                else: size = L / hh * 1.1
                if lod == 2: card(p, 'fir', o, d, face, size, g, 0, 0, 1, sway, ph, heart, .75, 1.35, bend=path); continue
                card(p, 'fir', o, d, face, size, g, .42, 0, (3, 2)[lod], sway, ph, heart, .6, 1.3, bend=path)
                if not lod and L > .6: tube(p, path[[0, 2, 4]] - UP * .012, [.020 * L ** .5, .012, .005], 'fir', 3, (.05, .2, .4), ph)
                for s in (-1, 1) if L > .55 else ():
                    m = path[2 if s < 0 else 1]; e = unit(d + np.cross(d, UP) * s * g.uniform(.55, .85) - UP * k * .35); l2 = L * g.uniform(.52, .68); q2 = m + e * (l2 * t)[:, None] - UP * (l2 * k * (.25 + t ** 1.8 * .8))[:, None]
                    card(p, 'fir', m, e, UP + e * .3 + g.normal(size=3) * .2, l2 / hh, g, .45 if not lod else 0, 0, (2, 1)[lod], (.25, sway[1]), ph, heart, .6, 1.3, bend=q2)
                if not lod and L > .45:
                    for s in (-1, 1): m = path[3 + (s > 0)]; e = unit(d * .8 + np.cross(d, UP) * s * g.uniform(.4, .9) + UP * g.uniform(-.75, .25)); card(p, 'fir_s', m, e, UP + g.normal(size=3) * .5, L * .40 / leaf_box('fir_s')[3], g, .3, .2, 1, (.4, sway[1]), ph, heart, .6)
        if moss and lod < 2:
            for i in range(18): g = np.random.default_rng(seed + 50 + i); b = boughs[i * 7 % len(boughs)]; k = 2 + i % 3; card(p, 'moss', b[k] - UP * .01, UP, np.cross(UP, b[k + 1] - b[k]), g.uniform(.5, .95), g, .2, 0, 1, (.2, .9), soft=.3)
        if not top:
            for b in range(3): a = b * 2.1; card(p, 'fir_s', axis(np.array(H - .32)), UP + V(math.cos(a), 0, math.sin(a)) * .25, V(math.cos(a), .2, math.sin(a)), .8, rng, .3 if not lod else 0, 0, 1, (.5, 1.), .3, axis(np.array(H - 1.)), .5)
        out.append(shade(p, 1.0, .35))
    return out


# ---------------------------------------------------------------- dead trees
def lifted(d, m):
    """Below 3.2 a twig may not point down: figures walk under it."""
    return unit(V(d[0], abs(d[1]) + .15, d[2])) if m[1] < 3.2 else d


def snag(seed, H, r, guides, twigs, lean):
    """Dead and twisted: silvered wood, bark left in plates, broken crown, shelf fungus."""
    out = []
    for lod, q in enumerate((1., .55, .28)):
        rng = np.random.default_rng(seed); p = Piece(); nr = 5; a = np.arange(nr) / nr * 6.283 + rng.uniform(-.25, .25, nr); lump0 = buttress(a, r, seed, .34, 1.1, 8); tw = lambda th, P: lump0(th + .35 * P[..., 1], P) + .07 * np.cos(4 * th + 2.6 * P[..., 1])
        t = np.linspace(0, 1, 30); path = along([V(0, -.2, 0)] + [V(*g) for g in guides[0]], t); path[:, 0] += .05 * np.sin(path[:, 1] * 2.3 + seed); path[:, 2] += .05 * np.cos(path[:, 1] * 2.0 + seed); L = np.linalg.norm(np.diff(path, axis=0), axis=1).sum(); x = np.unique(np.r_[np.array([0, .12, .2, .3, .42, .58, .8, 1.1, 1.5]) / L, np.linspace(2 / L, 1, 12)])
        if lod: x = x[::2 if lod == 1 else 4]; x = np.unique(np.r_[x, 1])
        W = along(path, x); R = r * (1 - .70 * x ** .9); side = max(5, round(20 * q)); tube(p, W, R, 'grey', side, .03 * x ** 2, .5, tw, end='jag', seed=seed)
        if lod < 2:
            tube(p, W[:-2], R[:-2], 'oak', round(side * 1.2), .0, .5, tw, lambda P, N: .075 * wob(P, seed + 4, 3.1) + .02 * wob(P, seed + 6, 11) - .02 - .03 * step(1.5, 4, P[..., 1]) + .07 * step(.9, 0, P[..., 1]), v0=.4); roots(p, rng, nr, r, .7, 'oak', q, angles=a)
            tube(p, W[W[:, 1] < 2], R[W[:, 1] < 2], 'moss', side, 0, .5, tw, mossy(5, -.030))
        for i, g in enumerate(guides[1:]):
            g = [V(*k) for k in g]; k = int(np.abs(path[:, 1] - g[0][1]).argmin()); g[0] = path[k]; n = max(3, round(9 * q)); B = along(g, np.linspace(0, 1, n)); B[1:-1] += rng.normal(size=(n - 2, 3)) * .035; rb = min(r * (1 - .70 * (k / 29) ** .9) * .62, .17) * (1 if i < 4 else .7); s = np.linspace(0, 1, n)
            if lod == 2 and i > 4: continue
            tube(p, B, rb * (1 - .78 * s), 'grey', max(3, round(9 * q)), .25 * s, i * .21 % 1, end='jag' if lod < 2 else None, seed=seed + i)
            if lod == 2: continue
            for j in range(4 if not lod else 2):
                f = (.30, .52, .72, .9)[j] if not lod else (.4, .8)[j]; m = along(g, np.array([f]))[0]; d = unit(unit(g[-1] - g[0]) * .5 + rng.normal(size=3) * .75 + UP * .25); d = lifted(d, m); l = rng.uniform(.45, .95); C = crooked(rng, m, m + d * l, .08, .16, 5); C = C[:: 1 if not lod else 2]; m2 = len(C); tube(p, C, np.linspace(rb * (1 - .78 * f) * .62, .008, m2), 'grey', 5 if not lod else 3, np.linspace(.25 * f, .45, m2), i * .21 % 1, seed=j)
                for _ in range(2 if not lod else 1):
                    if rng.random() < twigs: card(p, 'bare', C[-1 - (_ > 0)], lifted(unit(d + rng.normal(size=3) * .5 + UP * .2), m), rng.normal(size=3), rng.uniform(.45, .75), rng, .3 if not lod else 0, .1, 1, (.4, .9), i * .21 % 1, soft=.2)
        if lod < 2: fungus(p, rng, path, r, 5 if not lod else 3, 1.0, 2.4)
        if lod == 2 and twigs: [card(p, 'bare', along([V(*k) for k in g], np.array([.55]))[0], unit(V(*g[-1]) - V(*g[0])), rng.normal(size=3), 1.0, rng, 0, 0, 1, (.3, .9), .4, soft=.2) for g in guides[1:]]
        out.append(shade(p, 1., .4))
    return out


def shelf(p, at, out, s, rng, patch='shelf', segs=9):
    """Bracket fungus: half a disc, thick and rounded, pale pores below."""
    out = unit(out - UP * (out @ UP)); side = np.cross(UP, out); a = np.linspace(-1.65, 1.65, segs); wave = 1 + .10 * np.sin(a * 3 + rng.uniform(0, 6)) + .05 * np.sin(a * 7); P, UV = [], []
    for f, y in ((.0, .30), (.55, .27), (.92, .12), (1.0, .02)): P.append(at + (out * np.cos(a)[:, None] + side * np.sin(a)[:, None]) * (s * f * wave)[:, None] + UP * s * y - out * s * .15); UV.append(patch_uv(patch, (a + 1.65) / 3.3, np.full(segs, f)))
    p.solid('deadwood', np.vstack(P), orient(np.vstack(P), quads(4, segs), UP), np.vstack(UV), 0, .5, .95); B = np.vstack((P[3], at + (P[0] - at) * .2 - UP * s * .12)); p.solid('deadwood', B, orient(B, quads(2, segs), -UP), np.vstack((patch_uv('pores', (a + 1.65) / 3.3, np.full(segs, .95)), patch_uv('pores', (a + 1.65) / 3.3, np.full(segs, .1)))), 0, .5, .6)


def orient(P, F, d): return F if (np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]) @ d).sum() > 0 else F[:, ::-1]


def fungus(p, rng, path, r, n, y0, y1):
    a0 = rng.uniform(0, 6.28)
    for i in range(n): y = y0 + (y1 - y0) * (i + rng.uniform(-.7, .7)) / max(1, n - 1); c = path[int(np.abs(path[:, 1] - y).argmin())]; a = a0 + rng.uniform(-.95, .95); d = V(math.cos(a), 0, math.sin(a)); shelf(p, c + d * r * (1 - .5 * y / 5) * .92, d, rng.uniform(.09, .19), rng)


# ---------------------------------------------------------------- understorey
def low(p, k=1.5, floor=.5): return shade(p, k, floor, .5)


def bush(seed, H, cells, stems, count, size, spread, column='beech'):
    rng = np.random.default_rng(seed); p = Piece(); tips = []
    for i in range(stems):
        a = i / stems * 6.283 + rng.uniform(-.4, .4); d = V(math.cos(a), 0, math.sin(a)); h = H * rng.uniform(.68, .92); w = spread * rng.uniform(.45, 1); path = crooked(rng, d * .05 - UP * .05, d * w + UP * h, -.0, .07, 6); path[1:, 1] += .10 * h * np.sin(np.linspace(0, 3.1, 6))[1:]; tube(p, path[[0, 1, 3, 5]], [.022, .018, .012, .005], column, 3, (0, .1, .3, .6), i * .3 % 1); tips.append(path)
    for n in range(count):
        q = tips[n % stems]; f = rng.uniform(.30, 1) ** .7; m = along(q, np.array([f]))[0]; o = unit(m - V(0, H * .25, 0)); d, face = aim(rng, unit(q[-1] - q[0]), o); flat = n % 2; card(p, cells[rng.integers(len(cells))], m - d * .05, d, face, size * rng.uniform(.75, 1.15), rng, 0 if flat else rng.uniform(.2, .5), rng.uniform(.1, .35), 1, (.55 * f, min(1, .55 * f + .45)), n % stems * .3 % 1, V(0, H * .15, 0), .65)
    return low(p)


def bramble(seed):
    rng = np.random.default_rng(seed); p = Piece(); H = leaf_box('bramble')[3]
    for i in range(22):
        a = i * 2.4 + rng.uniform(-.3, .3); d = V(math.cos(a), 0, math.sin(a)); L = rng.uniform(.5, 1.05); h = rng.uniform(.45, .85); t = np.linspace(0, 1, 7); path = d * (L * t)[:, None] * .85 + UP * (h * 4 * t * (1 - t) * .95 + .12 * t + .02)[:, None] + np.cross(d, UP) * (.12 * rng.uniform(-1, 1) * t ** 2)[:, None] + rng.normal(size=3) * .03; ph = rng.random(); tube(p, path[::2], [.012, .010, .007, .004], 'fir', 3, (0, .2, .4, .7), ph)
        for k, s in enumerate((.95, .8, .85)): f = (.12, .34, .58)[k]; w = np.linspace(f, min(1, f + .55), 5); face = UP * .8 + d * .3 + rng.normal(size=3) * .55; card(p, 'bramble', path[0], d, face, s * .6, rng, .35, 0, 2, (.5 * f, .5 * f + .45), ph, V(0, .1, 0), .6, 1.15, bend=along(path, w))
    return low(p)


def fern(seed, n, L, arch, tint=0):
    rng = np.random.default_rng(seed); p = Piece()
    for i in range(n):
        a = i * 2.4 + rng.uniform(-.25, .25); d = V(math.cos(a), 0, math.sin(a)); l = L * rng.uniform(.68, 1.1); e = arch * rng.uniform(.75, 1.25); t = np.linspace(0, 1, 6); path = d * (.03 + l * (e * t ** 1.15))[:, None] + UP * (l * (1.18 * t - (.30 + .55 * e) * t ** 2.3))[:, None] + np.cross(d, UP) * (l * .12 * rng.uniform(-1, 1) * t ** 2)[:, None]; card(p, 'fern', path[0], UP, UP - d * .6, l / leaf_box('fern')[3], rng, .28, 0, 5, (0, 1), None, V(0, -.15, 0), .5, 1.25, bend=path)
    return low(p, 1.2)


def tuft(seed, cell, n, size, spread, lean, extra=()):
    rng = np.random.default_rng(seed); p = Piece()
    for i in range(n):
        a = i * 2.4 + rng.uniform(-.4, .4); d = V(math.cos(a), 0, math.sin(a)); f = i / n; q = d * spread * f * rng.uniform(.6, 1.1); b = a + rng.normal() * .9; k = lean * f * rng.uniform(.6, 1.3); L = size * rng.uniform(.8, 1.12) * (1.05 - .45 * f); c = cell if not extra or i % 3 else extra[0]; t = np.linspace(0, 1, 4) * L * leaf_box(c)[3]
        card(p, c, q, UP, V(math.cos(b), 0, math.sin(b)), L, rng, 0, 0, 2, (0, 1), None, V(0, -.35, 0), .75, 1.15, bend=q - UP * .03 + UP * (t * (1 - .35 * k * t / t[-1]))[:, None] + d * (k * t ** 2 / t[-1])[:, None])
    return low(p, 1.0, .55)


def weeds_a(seed):
    rng = np.random.default_rng(seed); p = Piece()
    for i in range(11): a = i * 2.4; d = V(math.cos(a), 0, math.sin(a)); l = rng.uniform(.24, .42) * (1 - .25 * (i > 6)); e = 1.0 - .55 * i / 11; t = np.linspace(0, 1, 5); path = d * (.01 + l * e * t)[:, None] + UP * (l * (.95 * (1.25 - e) * t + .55 * t - .75 * e * t ** 2.2) + .005)[:, None]; card(p, 'dock', path[0], d, UP - d * .3, l / leaf_box('dock')[3], rng, .30, 0, 4, (0, .8), None, V(0, -.1, 0), .4, 1.25, bend=path)
    card(p, 'grass_b', V(0, 0, 0), UP, V(1, 0, .3), .85, rng, 0, 0, 2, (0, 1), .4, V(0, -.3, 0), .6); card(p, 'grass_b', V(.02, 0, 0), UP + V(.1, 0, .1), V(-.3, 0, 1), .75, rng, 0, 0, 2, (0, 1), .7, V(0, -.3, 0), .6); return low(p, 1.)


def weeds_b(seed):
    rng = np.random.default_rng(seed); p = Piece()
    for i in range(15):  # nettles: narrow leafy spires, each two crossed sprigs
        a = i * 2.4 + rng.uniform(-.4, .4); d = V(math.cos(a), 0, math.sin(a)); q = d * .075 * math.sqrt(i); h = rng.uniform(.26, .46) * (1.08 - .03 * i); up = UP + d * .22 + rng.normal(size=3) * .12
        for k in range(2): b = a + k * 1.57 + .5; card(p, 'hazel', q - UP * .02, up, V(math.cos(b), .25, math.sin(b)), h / leaf_box('hazel')[3], rng, .5, .06, 2, (0, 1), a % 1, V(0, -.1, 0), .55, .46)
    return low(p.take(tuft(seed + 1, 'grass_c', 6, .55, .22, .5)), 1.)


def flowers(seed):
    rng = np.random.default_rng(seed); p = Piece(); R = leaf_box('flower_top')[1]
    for i in range(11):
        a = i * 2.4; q = V(math.cos(a), 0, math.sin(a)) * .20 * math.sqrt((i + .2) / 11) + rng.normal(size=3) * V(.02, 0, .02); h = rng.uniform(.13, .24); t = q + UP * h + V(rng.normal(), 0, rng.normal()) * .025; ph = rng.random(); path = np.array([q - UP * .01, (q + t) / 2 + V(.01, 0, .01), t]); tube(p, path, [.0045, .004, .003], 'beech', 3, (0, .5, 1), ph)
        n = unit(UP + rng.normal(size=3) * .30 + V(q[0], 0, q[2]) * 2); card(p, 'flower_stem', path[1] + UP * h * .08, unit(np.cross(n, V(math.cos(ph * 6), 0, math.sin(ph * 6)))), UP, rng.uniform(.75, 1.0), rng, .25, 0, 1, (.5, .6), ph, path[1] - UP * .2, .5); s = rng.uniform(1.0, 1.35); e = unit(np.cross(n, V(math.cos(ph * 9), 0, math.sin(ph * 9)))); f = np.cross(e, n); c, uv = [t + n * .004], [leaf_uv('flower_top', np.zeros(1), np.zeros(1))]
        for k in range(8): b = k / 8 * 6.283; w = R * 1.25; c.append(t + (e * math.cos(b) + f * math.sin(b)) * w * s * .97 + n * .020 * s); uv.append(leaf_uv('flower_top', np.array([w * math.sin(b)]), np.array([w * math.cos(b)])))
        P = np.array(c); F = np.array([(0, k + 1, (k + 1) % 8 + 1) for k in range(8)]); p.solid('foliage', P, orient(P, F, n), np.vstack(uv), 1., ph, 1., np.broadcast_to(n, P.shape))
    return low(p.take(tuft(seed + 3, 'grass_a', 5, .33, .2, .45)), .8, .6)


def ivy_patch(seed):
    """Falls over a face that looks to +Z from its top centre."""
    rng = np.random.default_rng(seed); p = Piece()
    for i in range(42):  # tips climb over the upper edge and trail below it: no card shows its foot
        f = max(0, i - 11) / 31; up = i < 12; x = (i / 11 - .5) * 1.05 + rng.uniform(-.05, .05) if up else rng.uniform(-.66, .66) * (1 - .5 * f); s = rng.uniform(.42, .62) if up else rng.uniform(.42, .72); y = .04 - .70 * s * rng.uniform(1, 1.35) if up else -.20 - 1.05 * f ** .9 * rng.uniform(.75, 1.05)
        card(p, 'ivy', V(x, y, .05 + .03 * rng.random() if up else .015 + .04 * rng.random()), V(rng.normal() * (.12 if up else .30), 1 if up else -1, .06), V(rng.normal() * .25, .25, 1), s, rng, .18, -.05, 1, (.05, .25 + .5 * f), None, V(x, y - .2, -.6), .5)
    for q in p.parts['foliage']: q[0][:, 2] = np.maximum(q[0][:, 2], .008); q[3][:, 2] *= .55 + .45 * step(.0, .16, q[0][:, 2])
    return p


def moss_drape(seed):
    rng = np.random.default_rng(seed); p = Piece()
    for i in range(16): x = (i / 15 - .5) * .85 + rng.uniform(-.04, .04); card(p, 'moss', V(x, rng.uniform(-.02, .06), .02 + .07 * rng.random()), UP, V(rng.normal() * .45, 0, 1), rng.uniform(.7, 1.45) * (1.1 - abs(x) * .7), rng, .25, 0, 2, (0, 1), None, soft=.0)
    for i in range(15): card(p, 'moss', V((i / 14 - .5) * .95, rng.uniform(-.13, -.02), .10), -UP, V(rng.normal() * .3, -.35, 1), rng.uniform(.16, .30), rng, .15, .1, 1, (0, .05), None, soft=.0, width=2.6)  # a cushion hides where the strands start
    return p


def leaf_pile(seed):
    rng = np.random.default_rng(seed); p = Piece(); W = leaf_box('dead')[1]
    for i in range(52): a = i * 2.4 + rng.uniform(-.3, .3); r = .46 * ((i + .5) / 52) ** .6 * (1 + .18 * math.sin(a * 2 + .6)); h = .075 * (1 - (r / .5) ** 2) * (1 + .4 * math.sin(a * 2 + 1)) + .012; q = V(math.cos(a) * r, h + rng.uniform(0, .02), math.sin(a) * r * .85); n = unit(UP + V(math.cos(a), 0, math.sin(a)) * r * 1.1 + rng.normal(size=3) * .28); d = np.cross(n, rng.normal(size=3)); card(p, 'dead', q, d, n, rng.uniform(.28, .48), rng, rng.uniform(-.12, .25), 0, 1, (0, .12), None, V(0, -.7, 0), .5)
    for q in p.parts['foliage']: q[0][:, 1] = np.maximum(q[0][:, 1], .006); q[3][:, 2] = .55 + .45 * step(0, .13, q[0][:, 1])
    return p


# ---------------------------------------------------------------- dead wood on the ground
def moss_on(amount, seed=3, f=6.): return lambda P, N: .06 * wob(P, seed, f) + .10 * (N[..., 1] - .55) + amount


def trunk_great():
    rng = np.random.default_rng(31); p = Piece(); L, r = 5.0, .52; x = np.linspace(-L / 2 + .55, L / 2, 20); path = np.stack((x, r * .96 - .09 + .05 * np.sin(x * 1.3), .10 * np.sin(x * .9 + .4)), -1); R = r * (1.06 - .055 * (x + L / 2)); lump = lambda th, P: 1 + .07 * wob(P, 7, 2.6) + .05 * wob(P, 9, 6) + .05 * np.cos(3 * th + P[..., 0]) + .16 * np.exp(-((P[..., 0] + 2.05) / .35) ** 2) * (1 + .6 * np.cos(4 * th))
    P, N = tube(p, path, R, 'oak', 28, 0, .5, lump, seed=3); tube(p, path, R, 'grey', 24, 0, .5, lump, lambda P, N: .07 * wob(P, 23, 1.7) + .012 * wob(P, 24, 12) - .022, seed=4); tube(p, path, R, 'moss', 26, 0, .5, lump, moss_on(-.012), v0=.2)
    ring = P[-1]; c = ring.mean(0); jag = np.maximum(.015, .20 + .30 * wob(ring, 15, 3.4) + .16 * wob(ring, 16, 9)); mouth = ring + V(1, 0, 0) * jag[:, None]; inner = c + (ring - c) * .72 + V(1, 0, 0) * (jag * .6 + .02)[:, None]; n = len(ring); T = np.linspace(0, 1, 6)  # hollow: torn lip, rotten throat
    th = np.arange(n + 1) % n; rows = [ring[th], mouth[th], inner[th]] + [(c + (ring - c) * (.72 - .20 * t) * (1 + .09 * wob(ring * 1. - V(t * 2, 0, 0), 5, 5))[:, None] - V(1.7 * t, 0, 0))[th] for t in T[1:]]; Q = np.vstack(rows); v = [0 * jag[th], jag[th], jag[th] + .15] + [jag[th] + .15 + 1.7 * t for t in T[1:]]; UV = np.vstack([patch_uv('rot', np.abs((np.arange(n + 1) / n * 4) % 2 - 1), np.abs((np.asarray(k) / .8 + .2) % 2 - 1) * np.ones(n + 1)) for k in v]); F = quads(len(rows), n + 1); g = np.cross(Q[F[:, 1]] - Q[F[:, 0]], Q[F[:, 2]] - Q[F[:, 0]]); mid = Q[F].mean(1); deep = F.min(1) >= 2 * (n + 1)
    if ((g * (c - mid) * V(0, 1, 1)).sum(1)[deep]).sum() < 0: F = F[:, ::-1]
    p.solid('deadwood', Q, F, UV, 0, .5, np.repeat([1, .95, .8, .55, .4, .28, .2, .15], n + 1)); end = rows[-1][:n]; K = np.vstack((end, end.mean(0))); F = orient(K, np.stack((np.arange(n), (np.arange(n) + 1) % n, np.full(n, n)), -1), V(1, 0, 0)); p.solid('deadwood', K, F, patch_uv('soil', .5 + .4 * np.r_[np.cos(np.arange(n) * 6.283 / n), 0], .5 + .4 * np.r_[np.sin(np.arange(n) * 6.283 / n), 0]), 0, .5, .12)
    a = np.arange(44) / 44 * 6.283; o = V(-L / 2 + .50, .62, 0); rings_, uv = [], []  # root plate: a torn disc of earth
    for f, d in ((.30, .16), (.75, .10), (1., -.03), (.92, -.20), (.5, -.30), (.0, -.34)): rr = .92 * f * (1 + .16 * np.sin(a * 3 + 1) + .11 * np.sin(a * 7 + 2) + .06 * np.sin(a * 11 + 1) + .04 * np.sin(a * 17 + 3)); yy = np.maximum(o[1] + rr * np.sin(a), .0 - .06 * f); rings_.append(np.stack((o[0] + d + .06 * np.sin(a * 5 + f * 9) * (f > 0), yy, rr * np.cos(a)), -1)); uv.append(patch_uv('soil', .5 + .49 * f * np.cos(a), .5 + .49 * f * np.sin(a)))
    Q = np.vstack([q[np.r_[0:44, 0]] for q in rings_]); p.solid('deadwood', Q, fan_out(Q, quads(6, 45), o - V(.1, 0, 0)), np.vstack([q[np.r_[0:44, 0]] for q in uv]), 0, .5, np.repeat([.6, .75, .9, .85, .7, .6], 45))
    for i in range(17):
        b = i / 17 * 6.283 + rng.uniform(-.15, .15); d = V(-.35 + rng.uniform(-.5, .25), math.sin(b), math.cos(b)); s = o + V(-.05, math.sin(b) * .35, math.cos(b) * .35); l = rng.uniform(.55, 1.05); e = s + unit(d) * l + V(-.15, 0, 0)
        if e[1] < .03: e[1] = rng.uniform(-.04, .04)
        q = crooked(rng, s, e, rng.uniform(-.08, .08), .14, 7); tube(p, q, np.linspace(rng.uniform(.06, .12), .012, 7), 'oak' if i % 3 else 'grey', 6, np.linspace(0, .1, 7), .5, seed=i, v0=i * .3)
        if i % 2: k = q[4]; tube(p, crooked(rng, k, k + unit(d + rng.normal(size=3) * .6) * .35, 0, .15, 4), [.03, .02, .012, .004], 'grey', 4, 0, .5)
    for i, (xx, b, l) in enumerate(((-.9, 1.1, .26), (.55, 2.0, .34), (1.5, .55, .22))): s = V(xx, .5, 0); d = V(.35, math.sin(b), math.cos(b)); q = crooked(rng, s + d * .3, s + d * (.42 + l), .05, .06, 4); tube(p, q, [.15, .12, .10, .085], 'oak', 8, 0, .5, end='jag', seed=60 + i)
    for i in range(12): xx = (-1.4, -1.22, -1.35, .1, .28, .2, .42, 1.55, 1.7, 1.62, 1.86, -.4)[i]; b = (.15, .5, .85, 0., .3, .65, .4, .2, .55, .95, .35, .5)[i]; k = int(np.abs(path[:, 0] - xx).argmin()); d = V(0, math.sin(b), math.cos(b)); shelf(p, V(xx, 0, 0) + path[k] * V(0, 1, 1) + d * R[k] * .97, d, rng.uniform(.10, .21), rng)
    for i in range(9): xx = rng.uniform(-1.9, 2.1); k = int(np.abs(path[:, 0] - xx).argmin()); f = fern(300 + i, 4, rng.uniform(.18, .30), .8) if i % 2 == 0 else tuft(300 + i, 'grass_a', 4, rng.uniform(.4, .55), .06, .7); o = P[k][P[k][:, 1].argmax()]; p.take(f.turn(0, (o[0], o[1] - .01, o[2])))
    return ground(p)


def fan_out(P, F, c):
    """Faces turned away from c."""
    m = P[F].mean(1) - c; g = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); f = (g * m).sum(1) < 0; F = F.copy(); F[f] = F[f][:, ::-1]; return F


def ground(p):
    """Contact shade for things that lie on the floor."""
    for ps in p.parts.values():
        for q in ps: q[3][:, 2] *= .45 + .55 * step(-.02, .32, q[0][:, 1] + .25 * np.maximum(q[1][:, 1], 0))
    return p


def trunk_felled():
    """An oak brought down across the road: axe wedge at the butt, crown crushed on the side it fell on."""
    def lay(P, r=None):
        Q = np.stack((P[:, 1] - 3.0, P[:, 0] * .92 + .36, P[:, 2]), -1); low = .03 if r is None else .7 * r; Q[:, 1] = np.where(Q[:, 1] < low, low + .06 * np.abs(np.sin(Q[:, 0] * 9)), Q[:, 1]); return Q
    p = broadleaf(41, 'oak', ['oak_a', 'oak_b'], 'clump_oak', [(0, .35, 0), (.02, 1.6, .05), (-.02, 3.0, 0), (.05, 3.9, .02)], .34, .20, [((.75, 4.9, .35), (.60, .65, .7)), ((.2, 5.4, -.5), (.6, .6, .6)), ((-.05, 5.0, .95), (.5, .7, .55)), ((.6, 4.1, -.9), (.5, .6, .5)), ((.1, 5.6, .3), (.5, .5, .6))], [3.3, 3.8, 3.0, 2.6, 3.9], 150, (520,), .72, lay=lay, budget=(2300,), sag=.02)[0]
    axe_cut(p, p.foot, V(-1, 0, 0), V(0, 1, 0), .17, 9)
    leaves = p.parts['foliage'] = [q for q in p.parts['foliage'] if q[0][:, 1].mean() > .06]  # nothing grows into the road
    for q in leaves: q[0][:, 1] = np.maximum(q[0][:, 1], .01)
    return ground(p)


def log(L, r, ends, seed, moss=None, column='oak', stub=True):
    rng = np.random.default_rng(seed); p = Piece(); x = np.linspace(-L / 2, L / 2, 9); path = np.stack((x, r * .93 + .03 * np.sin(x * 2 + seed) * L * .3, .05 * np.cos(x * 1.7 + seed)), -1); lump = lambda th, P: 1 + .08 * wob(P, seed, 4) + .04 * wob(P, seed + 1, 9); R = r * (1 - .08 * x / L); tube(p, path, R, column, 14, 0, .5, lump, start=ends[0], end=ends[1], seed=seed)
    if moss is not None: tube(p, path, R, 'moss', 16, 0, .5, lump, moss_on(moss, seed, 7), v0=.4)
    if stub: q = path[5]; d = unit(V(.4, .5, .8)); tube(p, [q + d * r * .6, q + d * (r + .08), q + d * (r + .2)], [r * .38, r * .33, r * .27], column, 7, 0, .5, end='jag', seed=seed + 2)
    return p, path, R


def logs(which):
    if which == 'a': p, path, R = log(1.9, .21, ('cut', 'cut'), 51, -.035)
    else:
        p, path, R = log(1.45, .17, ('jag', 'jag'), 52, .004, 'grey', False); rng = np.random.default_rng(3); [shelf(p, V(x, path[4][1], path[4][2]) + V(0, math.sin(b), math.cos(b)) * .165, V(0, math.sin(b), math.cos(b)), rng.uniform(.06, .11), rng) for x, b in ((-.35, .3), (-.22, .55), (-.30, .8), (.28, .4), (.40, .7))]
    return ground(p)


def stump(axe):
    rng = np.random.default_rng(61 + axe); p = Piece(); r, h = (.34, .52) if axe else (.31, .66); nr = 5; a = np.arange(nr) / nr * 6.283 + rng.uniform(-.25, .25, nr); lump = buttress(a, r, 61, .17, .42, 7); ys = np.array([-.18, -.05, .03, .10, .18, .28, .39, h]) if axe else np.array([-.18, -.05, .03, .10, .18, .30, .45, .56, h]); ys = np.unique(ys); path = np.stack((ys * .04 + (0 if axe else .13) * np.maximum(ys / h, 0) ** 5, ys, ys * 0), -1); R = np.full(len(ys), r) * (1 - .10 * np.maximum(ys, 0) / h); g = Piece(); P, N = tube(p, path, R, 'oak', 32, 0, .5, lump, seed=2, end=None if axe else 'jag'); roots(p, rng, nr, r, .8, 'oak', 1., angles=a)
    if axe:  # the wedge the axes opened and the hinge that tore
        axe_cut(p, P[-1], UP, V(1, 0, 0), .12, 4)
        for i in range(12): b = rng.uniform(0, 6.28); d = rng.uniform(.5, .95); s = rng.uniform(.035, .075); q = V(math.cos(b) * d, .012, math.sin(b) * d); e = rng.normal(size=3) * V(1, .25, 1); e = unit(e) * s; f = unit(np.cross(e, UP + rng.normal(size=3) * .12)) * s * .55; K = np.array([q - e - f, q + e - f, q + e + f, q - e + f]); K[:, 1] = np.maximum(K[:, 1], .004) + V(0, .012, .02, .006); K = np.vstack((K, K)); F = np.array([(0, 1, 2), (0, 2, 3), (6, 5, 4), (7, 6, 4)]); u = rng.uniform(.1, .7); p.solid('deadwood', K, F, patch_uv('chop', u + np.array([0, .2, .2, 0] * 2), u + np.array([0, 0, .12, .12] * 2)), 0, .5, 1.)
    else:
        tube(p, path, R, 'moss', 26, 0, .5, lump, mossy(4, -.064), v0=.1)
        for i in np.flatnonzero(P[-1][:, 1] > np.quantile(P[-1][:, 1], .55))[::2]: q = P[-1][i] * V(.9, 1, .9) - UP * .06; tube(p, [q, q + UP * rng.uniform(.08, .16), q + V(rng.uniform(-.04, .04), rng.uniform(.13, .26), rng.uniform(-.04, .04))], [.05, .03, .004], 'grey', 4, 0, .5, seed=int(i))  # the last fibres, torn when it fell
    return ground(p)


def branch(which):
    rng = np.random.default_rng(70 + which); p = Piece(); L = (1.7, 1.25, .95)[which]; r = (.055, .040, .026)[which]; main = crooked(rng, V(-L / 2, r * .8, 0), V(L / 2, .05, .1), .05, .10, 9); main[:, 1] = np.maximum(main[:, 1], r * .6); col = ('oak', 'grey', 'fir')[which]; tube(p, main, np.linspace(r, .008, 9), col, 7, 0, .5, start='jag', seed=which)
    for i in range(6): f = .22 + .13 * i; m = along(main, np.array([f]))[0]; s = (-1) ** i; d = unit(V(.75, rng.uniform(.10, .50), s * rng.uniform(.5, .9))); l = L * rng.uniform(.24, .42) * (1.15 - .5 * f); e = m + d * l; q = crooked(rng, m, e, .06, .14, 5); tube(p, q, np.linspace(r * (1 - f) * .75 + .003, .004, 5), col, 5, (0, 0, .05, .1, .15), .5, seed=i); [card(p, 'bare', q[k], unit(d + rng.normal(size=3) * .35), V(0, 1, 0) + rng.normal(size=3) * .7, rng.uniform(.28, .5), rng, .3, .15, 1, (.1, .3), .5, soft=.1) for k in (2, 4)]; which == 0 and card(p, 'dead', e, d, UP + rng.normal(size=3) * .5, rng.uniform(.35, .5), rng, .3, .1, 1, (.1, .4), None, soft=.2)
    if which == 2: [card(p, 'fir', along(main, np.array([f]))[0], unit(V(.8, .1, s * .6)), UP + rng.normal(size=3) * .3, .42, rng, .35, .1, 2, (0, .2), .5, soft=.2) for f, s in ((.3, 1), (.45, -1), (.62, 1), (.8, -1), (.95, .2))]
    for ps in p.parts.values():
        for q in ps: q[0][:, 1] = np.maximum(q[0][:, 1], .004 if len(q[0]) < 9 else -.02)
    return ground(p)


def stakes():
    rng = np.random.default_rng(81); p = Piece()
    for i in range(5):
        x = (i - 2) * .20 + rng.uniform(-.03, .03); z = rng.uniform(-.07, .07); l = rng.uniform(.80, 1.12); d = unit(V(rng.uniform(-.16, .16), 1, .42 + rng.uniform(-.1, .1))); r = rng.uniform(.034, .048); s = V(x, -.12, z - .15); t = np.array([0, .3, .62, 1.]) * l; path = s + d * t[:, None] + V(rng.normal(), 0, rng.normal()) * .012 * np.array([0, 1, .6, 0])[:, None]; P, _ = tube(p, path, [r * 1.05, r, r * .97, r * .93], 'beech' if i % 2 else 'grey', 12, 0, .5, lambda th, P: 1 + .09 * wob(P, 80 + i, 14), seed=i)
        ring = P[-1]; n = len(ring); tip = path[-1] + d * r * rng.uniform(5.2, 7.2) + rng.normal(size=3) * .006; j = np.arange(n); g = np.random.default_rng(i); K, F, UV = [], [], []  # hewn point: flat facets
        for k in range(0, n, 3): e = [ring[k], ring[(k + 1) % n], ring[(k + 2) % n], ring[(k + 3) % n]]; o = len(K); K += e + [tip]; u = g.uniform(.05, .6); w = g.uniform(.05, .4); UV += list(patch_uv('chop', np.array([u, u + .1, u + .2, u + .3, u + .15]), np.array([w + .5] * 4 + [w]))); F += [(o, o + 1, o + 4), (o + 1, o + 2, o + 4), (o + 2, o + 3, o + 4)]
        K, F = np.array(K), np.array(F); F = fan_out(K, F, path[-1]); f0 = np.repeat(np.cross(K[F[::3, 1]] - K[F[::3, 0]], K[F[::3, 2]] - K[F[::3, 0]]), 5, 0); p.solid('deadwood', K, F, np.array(UV), 0, .5, 1., unit(f0 + normals(K, F) * .001))
    q = along([V(-.52, .30, .02), V(.52, .34, .0)], np.linspace(0, 1, 4)); tube(p, q, [.024, .026, .024, .02], 'grey', 6, 0, .5, start='jag', end='jag', seed=5); return ground(p)


def mushrooms(which):
    rng = np.random.default_rng(90 + which); p = Piece(); n = (6, 11)[which]; cap_ = ('cap_brown', 'cap_pale')[which]
    for i in range(n):
        a = i * 2.4; d = .035 + (.13, .12)[which] * math.sqrt(i / n); q = V(math.cos(a) * d, 0, math.sin(a) * d); s = ((.075, .050)[which]) * rng.uniform(.55, 1.15) * (1.25 if i == 0 else 1); h = s * rng.uniform(1.2, 1.9); t = q + UP * h + V(math.cos(a), 0, math.sin(a)) * .3 * s; m = 8; b = np.arange(m + 1) / m * 6.283; ring = np.stack((np.cos(b), b * 0, np.sin(b)), -1); tilt = V(math.cos(a), 0, math.sin(a)) * .25
        P = np.vstack([q + (t - q) * f + ring * s * w for f, w in ((-.08, .30), (.25, .24), (1, .17))]); UV = np.vstack([patch_uv('stem', np.arange(m + 1) / m, np.full(m + 1, v)) for v in (1, .6, 0)]); p.solid('deadwood', P, fan_out(P, quads(3, m + 1), (q + t) / 2), UV, 0, .5, np.repeat([.5, .75, .6], m + 1)); prof = [(0, .52), (.45, .46), (.82, .26), (1., .0), (.97, -.05)] if which == 0 else [(0, .40), (.45, .37), (.85, .24), (1.02, .06), (.98, .0)]
        P = np.vstack([t + ring * s * f * (1 + .05 * np.sin(b * 3 + i))[:, None] + UP * s * y + (ring @ tilt)[:, None] * -UP * s * f for f, y in prof]); UV = np.vstack([patch_uv(cap_, np.arange(m + 1) / m, np.full(m + 1, v)) for v in (0, .4, .75, .96, 1)]); p.solid('deadwood', P, fan_out(P, quads(5, m + 1), t - UP * s * .2), UV, 0, .5, 1.); e = P[-(m + 1):]; P = np.vstack((e, t + (e - t) * V(.18, .2, .18) + UP * s * .12)); UV = np.vstack([patch_uv('gills', np.arange(m + 1) / m, np.full(m + 1, v)) for v in (1, 0)]); p.solid('deadwood', P, orient(P, quads(2, m + 1), -UP), UV, 0, .5, np.repeat([.7, .35], m + 1))
    return p


def root_surface(which):
    rng = np.random.default_rng(95 + which); p = Piece()
    for i in range((5, 4)[which]):
        a = ((i - 2) * .30 + rng.uniform(-.08, .08)) if which == 0 else (i * .28 - .42); d = V(math.cos(a), 0, math.sin(a)); s = V(-.85, .05, 0) + V(0, 0, (i - 2) * .07) if which == 0 else V(-1.0, .02, (i - 1.5) * .28); L = rng.uniform(.95, 1.4); R = rng.uniform(.055, .095); t = np.linspace(0, 1, 11); side = V(-d[2], 0, d[0]); path = s + d * (L * t)[:, None] + side * (.12 * np.sin(t * 6 + i * 2) * L * .5)[:, None] + UP * (.035 * np.sin(t * 11 + i) * (1 - t * .5) + .015 - .10 * step(.8, 1, t) - .08 * step(.12, 0, t))[:, None]; lump = lambda th, P: 1 + .12 * wob(P, i, 9); r = R * (1 - .70 * t); tube(p, path, r, 'oak', 8, 0, .5, lump, seed=i, v0=i * .3); tube(p, path, r, 'moss', 9, 0, .5, lump, lambda P, N: .035 * wob(P, 11 + i, 8) + .03 * (N[..., 1] - .5) - .012, v0=i * .4)
        for k in (4, 7): e = path[k] + (d * .6 + side * rng.choice([-1, 1]) * .8) * L * rng.uniform(.18, .32) - UP * .09; tube(p, crooked(rng, path[k], e, .12, .12, 5), np.linspace(r[k] * .6, .008, 5), 'oak', 5, 0, .5, seed=k)
    return ground(p)


# ---------------------------------------------------------------- the kit
def recipes():
    """Name of each piece and how to make it; trees return their three levels."""
    K = {}
    oak = ['oak_a', 'oak_b']; beech = ['beech_a']
    K['oak_a'] = lambda: (broadleaf(1, 'oak', oak, 'clump_oak', [(0, -.2, 0), (.03, .7, .02), (.16, 1.6, -.05), (.04, 2.5, .06), (-.15, 3.5, .12), (.05, 4.4, .0)], .40, .22,
         [((1.45, 3.7, .35), (.85, .62, .85)), ((-1.65, 3.9, -.25), (.85, .65, .8)), ((.35, 4.1, 1.55), (.8, .62, .75)), ((-.35, 3.6, -1.6), (.85, .6, .75)), ((.95, 5.2, -.55), (.8, .68, .8)), ((-.85, 5.3, .65), (.85, .7, .8)), ((.1, 6.1, .1), (.78, .58, .75))], [2.5, 2.8, 3.0, 2.6, 3.7, 3.6, 4.3], 300, (1700, 900, 170), .50, height=.32))
    K['oak_b'] = lambda: (broadleaf(2, 'oak', oak, 'clump_oak', [(0, -.2, 0), (-.08, .6, .03), (-.28, 1.4, .10), (-.18, 2.2, .02), (.12, 2.9, -.10), (.25, 3.6, -.05)], .48, .26,
         [((1.95, 3.35, .15), (.95, .55, .8)), ((-1.75, 3.2, .65), (.85, .52, .85)), ((-.75, 3.7, -1.55), (.9, .58, .75)), ((.7, 3.75, 1.65), (.85, .55, .75)), ((.75, 4.7, -.65), (.85, .6, .8)), ((-.6, 4.85, .35), (.85, .6, .8))], [2.3, 2.3, 2.7, 2.6, 3.3, 3.2], 290, (1700, 900, 170), .50, reach=.85, nroots=7, height=.36, dead=3))
    K['beech_a'] = lambda: (broadleaf(3, 'beech', beech, 'clump_beech', [(0, -.2, 0), (.02, .8, 0), (-.05, 1.9, .06), (.04, 3.1, .02), (.10, 4.4, -.06), (.02, 5.7, .02)], .36, .17,
         [((1.15, 3.9, .45), (.75, .75, .75)), ((-1.2, 4.2, .15), (.78, .8, .72)), ((.15, 4.1, -1.25), (.75, .8, .72)), ((-.25, 4.7, 1.2), (.75, .8, .7)), ((.75, 5.7, -.4), (.72, .8, .72)), ((-.6, 5.9, -.1), (.72, .78, .72)), ((.1, 6.9, .1), (.62, .70, .62))], [2.6, 2.8, 3.0, 3.2, 4.3, 4.5, 5.5], 300, (1700, 900, 170), .52, nroots=7, height=.26, sag=-.04))
    K['fir_a'] = lambda: (conifer(11, 7.8, .34, 23, (.18, -.10), .05, spread=1.95)); K['fir_b'] = lambda: (conifer(12, 6.4, .31, 18, (-.42, .25), .22, True, .48, 1.8, True))
    K['snag_a'] = lambda: (snag(21, 5.4, .36, [[(0, .6, 0), (.16, 1.6, .05), (-.05, 2.7, .12), (.22, 3.8, .02), (.12, 5.0, -.12), (.30, 5.5, -.2)], [(0, 2.5, 0), (-.65, 2.9, .25), (-1.05, 3.6, .15), (-1.7, 3.9, .4)], [(0, 3.1, 0), (.7, 3.3, -.45), (1.15, 3.9, -.5), (1.35, 4.7, -.9)], [(0, 3.7, 0), (.2, 4.0, .7), (.05, 4.5, 1.15), (.35, 5.0, 1.4)], [(0, 4.3, 0), (-.4, 4.7, -.4), (-.5, 5.4, -.7)], [(0, 2.3, 0), (.15, 2.45, -.5), (.1, 2.7, -.85)]], .75, 0))
    K['snag_b'] = lambda: (snag(22, 4.6, .42, [[(0, .5, 0), (-.18, 1.3, .08), (-.10, 2.3, -.10), (-.48, 3.2, -.05), (-.62, 4.0, .1)], [(0, 2.3, 0), (.65, 2.6, .2), (1.2, 3.2, .05), (1.55, 4.1, .3), (1.5, 4.7, .1)], [(0, 2.9, 0), (-1.0, 3.2, -.5), (-1.6, 3.1, -.95), (-2.0, 3.5, -1.0)], [(0, 3.4, 0), (-.5, 3.8, .7), (-.9, 4.4, .9)]], .25, 0))
    slim = dict(base=.075, fork=.045, reach=.18, nroots=4, budget=(1100, 420, 80), height=.10, moss=.3, amount=.5)
    K['sapling_a'] = lambda: (broadleaf(4, 'beech', beech, 'clump_beech', [(0, -.15, 0), (.05, 1.2, .02), (.0, 2.3, .06), (.10, 3.4, .0)], blobs=[((.66, 2.95, .25), (.38, .24, .36)), ((-.58, 3.2, -.2), (.36, .26, .34)), ((.12, 3.5, -.55), (.32, .24, .36)), ((-.18, 3.7, .5), (.32, .24, .32)), ((.14, 4.2, .05), (.26, .44, .26))], attach=[2.35, 2.55, 2.75, 2.95, 3.3], points=80, counts=(420, 230, 60), size=.39, csize=.55, **slim))
    K['sapling_b'] = lambda: (broadleaf(5, 'oak', oak, 'clump_oak', [(0, -.15, 0), (-.06, 1.0, .03), (.05, 2.1, -.03), (-.08, 3.0, .04)], blobs=[((-.64, 2.8, .12), (.38, .22, .34)), ((.52, 2.95, .35), (.34, .22, .36)), ((.10, 3.15, -.55), (.32, .24, .32)), ((-.08, 3.6, .02), (.30, .36, .30))], attach=[2.3, 2.4, 2.6, 2.8], points=70, counts=(340, 190, 46), size=.37, csize=.52, **slim))
    K |= dict(bush_hazel_a=lambda: bush(101, 1.15, ['hazel'], 9, 320, .28, .55), bush_hazel_b=lambda: bush(102, .92, ['hazel', 'hazel', 'beech_a'], 8, 300, .26, .62), bush_bramble=lambda: bramble(103), fern_a=lambda: fern(104, 14, .88, .58), fern_b=lambda: fern(105, 12, .64, .80), fern_c=lambda: fern(106, 9, .42, .70))
    K |= dict(grass_a=lambda: tuft(107, 'grass_a', 13, .72, .10, .50), grass_b=lambda: tuft(108, 'grass_b', 13, .80, .09, .40, ('grass_a',)), grass_c=lambda: tuft(109, 'grass_c', 12, .55, .10, .75), weeds_a=lambda: weeds_a(110), weeds_b=lambda: weeds_b(111), flowers_a=lambda: flowers(112), ivy_patch=lambda: ivy_patch(113), moss_drape=lambda: moss_drape(114), leaf_pile=lambda: leaf_pile(115))
    K |= dict(trunk_great=lambda: trunk_great(), trunk_felled=lambda: trunk_felled(), log_a=lambda: logs('a'), log_b=lambda: logs('b'), stump_a=lambda: stump(False), stump_axe=lambda: stump(True), branch_a=lambda: branch(0), branch_b=lambda: branch(1), branch_c=lambda: branch(2), stakes=lambda: stakes(), mushrooms_a=lambda: mushrooms(0), mushrooms_b=lambda: mushrooms(1), root_surface_a=lambda: root_surface(0), root_surface_b=lambda: root_surface(1))
    return K


def make(name):
    r = recipes()[name](); return [p.parts for p in (r if isinstance(r, list) else [r])]


def kit(only=None):
    """Every piece, or only some of them with the rest as they were last built."""
    cache = WORK / 'pieces.pkl'; parts = pickle.loads(cache.read_bytes()) if only else {}; K = {}
    with ProcessPoolExecutor(5) as pool: parts |= dict(zip(only or recipes(), pool.map(make, only or recipes())))
    cache.write_bytes(pickle.dumps(parts))
    for n in recipes():
        for k, q in enumerate(parts[n]): K[n + ('', '_lod1', '_lod2')[k]] = Piece(q)
    return K


# ---------------------------------------------------------------- GLB
def write(K, path):
    blob, views, acc, meshes, nodes, images = bytearray(), [], [], [], [], []

    def view(raw, target=None):
        blob.extend(bytes(-len(blob) % 4)); views.append(dict(buffer=0, byteOffset=len(blob), byteLength=len(raw), **({'target': target} if target else {}))); blob.extend(raw); return len(views) - 1

    def data(a, kind, code, target, norm=False):
        d = dict(bufferView=view(a.tobytes(), target), componentType=code, count=len(a), type=kind, **({'normalized': True} if norm else {}))
        if kind == 'VEC3' and code == 5126: d |= dict(min=a.min(0).tolist(), max=a.max(0).tolist())
        acc.append(d); return len(acc) - 1
    mats = ['bark', 'foliage', 'deadwood']
    for m in mats:
        for k in ('color', 'normal', 'orm'): images.append(dict(name=f'forest_{m}_{k}', mimeType='image/png', bufferView=view((TEX / f'{m}-{k}.png').read_bytes())))
    for name, p in K.items():
        prims = []
        for m in mats:
            if not p.parts[m]: continue
            P, N, UV, C, F = p.merged(m); a = np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1); F = F[a > 1e-9]; bad = np.linalg.norm(N, axis=1) < .5; N[bad] = UP; assert np.isfinite(P).all() and np.isfinite(N).all() and np.isfinite(UV).all(), name
            at = dict(POSITION=data(P.astype('<f4'), 'VEC3', 5126, 34962), NORMAL=data(N.astype('<f4'), 'VEC3', 5126, 34962), TEXCOORD_0=data(UV.astype('<f4'), 'VEC2', 5126, 34962), COLOR_0=data((np.clip(C, 0, 1) * 255 + .5).astype('u1'), 'VEC4', 5121, 34962, True))
            I = F.ravel(); prims.append(dict(attributes=at, indices=data(I.astype('<u2' if len(P) < 65536 else '<u4'), 'SCALAR', 5123 if len(P) < 65536 else 5125, 34963), material=mats.index(m)))
        nodes.append(dict(name=name, mesh=len(meshes))); meshes.append(dict(name=name, primitives=prims))
    material = lambda i, m: dict(name=m, pbrMetallicRoughness=dict(baseColorTexture=dict(index=3 * i), metallicRoughnessTexture=dict(index=3 * i + 2), metallicFactor=0, roughnessFactor=1), normalTexture=dict(index=3 * i + 1), occlusionTexture=dict(index=3 * i + 2), **(dict(alphaMode='MASK', alphaCutoff=.5, doubleSided=True) if m == 'foliage' else {}))
    doc = dict(asset=dict(version='2.0', generator='ASHES forest_kit.py'), scene=0, scenes=[dict(nodes=list(range(len(nodes))))], nodes=nodes, meshes=meshes, accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(blob))], images=images, samplers=[dict(magFilter=9729, minFilter=9987, wrapS=10497, wrapT=10497)], textures=[dict(source=i, sampler=0, name=im['name']) for i, im in enumerate(images)], materials=[material(i, m) for i, m in enumerate(mats)])
    pack(path, doc, blob)


def pack(path, doc, blob):
    head = json.dumps(doc, separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4); blob = bytes(blob) + bytes(-len(blob) % 4); path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(struct.pack('<4sIII4s', b'glTF', 2, 28 + len(head) + len(blob), len(head), b'JSON') + head + struct.pack('<I4s', len(blob), b'BIN\0') + blob)


def unpack(path):
    raw = path.read_bytes(); n = struct.unpack_from('<I', raw, 12)[0]; return json.loads(raw[20:20 + n]), raw[28 + n:]


def leaf_mips(path):
    """Swaps the leaf colour for a KTX2 whose mip levels keep the alpha coverage (forest_kit_textures.py writes them)."""
    from pathlib import Path
    levels = sorted((WORK / 'mips').glob('*.png'), key=lambda p: int(p.stem)); out = WORK / 'foliage.ktx2'; ktx = Path.home() / '.local/KTX-Software/bin/ktx.exe'
    subprocess.run([str(ktx), 'create', '--format', 'R8G8B8A8_SRGB', '--levels', str(len(levels)), '--encode', 'basis-lz', '--clevel', '2', '--qlevel', '220', *map(str, levels), str(out)], check=True)
    doc, blob = unpack(path); im = next(i for i in doc['images'] if i.get('name') == 'forest_foliage_color'); k = im['bufferView']; new = bytearray()
    for i, v in enumerate(doc['bufferViews']):
        e = next((v['extensions'][x] for x in ('EXT_meshopt_compression', 'KHR_meshopt_compression') if x in v.get('extensions', {})), v); part = out.read_bytes() if i == k else blob[e.get('byteOffset', 0):e.get('byteOffset', 0) + e['byteLength']]; assert e['buffer'] == 0
        new.extend(bytes(-len(new) % 8)); e['byteOffset'] = len(new); e['byteLength'] = len(part); new.extend(part)
    doc['buffers'][0]['byteLength'] = len(new) + -len(new) % 4; pack(path, doc, new)


def report(K):
    print(f'{"node":16}{"height":>7}{"footprint":>13}{"tris":>7}  lod1  lod2')
    for n, p in K.items():
        if '_lod' in n: continue
        P = np.vstack([q[0] for ps in p.parts.values() for q in ps]); w = np.ptp(P, axis=0); print(f'{n:16}{P[:, 1].max():7.2f}{w[0]:7.2f} x{w[2]:5.2f}{p.tris():7}  ' + '  '.join(str(K[n + s].tris()) for s in ('_lod1', '_lod2') if n + s in K) + f'   y {P[:, 1].min():.2f}')


def check(K, path):
    """The contract the game relies on, read back from the finished file."""
    doc, _ = unpack(path); names = [doc['nodes'][i]['name'] for i in doc['scenes'][0]['nodes']]; assert names == list(K), 'root nodes'
    assert sorted(m['name'] for m in doc['materials']) == ['bark', 'deadwood', 'foliage'] and [m.get('alphaMode') for m in doc['materials'] if m['name'] == 'foliage'] == ['MASK']
    assert all('COLOR_0' in p['attributes'] for m in doc['meshes'] for p in m['primitives'])
    for n, p in K.items():
        tree = n + '_lod1' in K or '_lod' in n; top = 500 if n.endswith('_lod2') else 3000 if n.endswith('_lod1') else 10500; assert not tree or p.tris() <= top, f'{n}: {p.tris()} tris'
        for m, ps in p.parts.items():
            for q in ps: assert (np.abs(np.linalg.norm(q[1], axis=1) - 1) < .01).mean() > .98, f'{n} {m} normals'
    if path == OUT: assert path.stat().st_size <= 10.5e6, path.stat().st_size
    print(f'[forest_kit] {path.name}: {len(names)} nodes, {sum(p.tris() for p in K.values())} tris, {path.stat().st_size / 1e6:.2f} MB')


if __name__ == '__main__':
    only = next((a[7:].split(',') for a in sys.argv if a.startswith('--only=')), None); K = kit(only); report(K); write(K, RAW); check(K, RAW)
    if '--raw' not in sys.argv:
        OUT.parent.mkdir(parents=True, exist_ok=True); subprocess.run(['node', 'tools/optimize-glb.mjs', str(RAW), str(OUT), '--normal-size=1024'], cwd=ROOT, check=True); leaf_mips(OUT); check(K, OUT)
