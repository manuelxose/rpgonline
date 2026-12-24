"""Shared workshop of the caravan and camp prop kits (caravan_kit.py, camp_kit.py). Not a script: import it.

Every solid is a grid patch (board, tube, lathe, rock, cloth) whose UV island is a plain rectangle measured in cells, so
all surfaces share one texel density, nothing is stretched, and each island is painted in its own metric space:

  sims   cloth solver (numpy, any Python)   -> art/blender/caravana/sims/<name>.npz
  build  geometry, LOD1 from the same calls, islands packed into one 2048 atlas (numpy, any Python)
  bake   ambient occlusion in Cycles         -> art/blender/caravana/<kit>_ao.npy
  paint  height field, colour, roughness, metal per island: CC0 photographs of the library plus wear by edge, occlusion,
         world height (mud, damp), facing (bleaching, moss), nails that rust downwards; normals from the height field,
         which for cloth is the solved high-resolution sheet minus the light mesh (numpy, any Python)
  export GLB with one root node per piece at the origin, `kit` and `kit_cloth`, KTX2 + meshopt
  render contact sheets and close-ups (Cycles)

Axes while modelling: +X right, -Y toward game +z, +Z up; 1 unit = 1 cell (a standing adult is 1.3).
"""
import json
import math
import subprocess
import sys
import time
import zlib
from contextlib import contextmanager
from pathlib import Path

import numpy as np

try:
    import bpy
except ImportError:  # sims, build and paint also run in the system Python, away from the Blender queue
    bpy = None

import library

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'art/blender/caravana'
TMP = ROOT / 'test-results/caravana'
OUT = ROOT / 'apps/web/public/assets/models/environment/caravan'
ATLAS, PAD = 2048, 4
CLOTH = {'canvas', 'wool', 'linen', 'straw', 'feather', 'leaf'}  # double-sided, alpha-tested

# ------------------------------------------------------------------ transforms


def tr(x=0., y=0., z=0.):
    m = np.eye(4); m[:3, 3] = x, y, z; return m


def sc(x, y=None, z=None):
    return np.diag([x, x if y is None else y, x if z is None else z, 1.])


def rot(axis, deg):
    a = math.radians(deg); c, s = math.cos(a), math.sin(a); m = np.eye(4)
    i, j = {'x': (1, 2), 'y': (2, 0), 'z': (0, 1)}[axis]
    m[i, i] = m[j, j] = c; m[i, j] = -s; m[j, i] = s
    return m


def unit(v):
    v = np.asarray(v, float); return v / (np.linalg.norm(v) + 1e-12)


def frame(p0, p1, up=(0, 0, 1)):
    """Local X runs p0 -> p1, local Z as near `up` as it can, origin half way."""
    p0, p1 = np.asarray(p0, float), np.asarray(p1, float)
    x = unit(p1 - p0); z = np.asarray(up, float); z = z - x * (z @ x)
    if np.linalg.norm(z) < 1e-4: z = np.array([0, 1., 0]) - x * x[1]
    z = unit(z); m = np.eye(4)
    m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = x, np.cross(z, x), z, (p0 + p1) / 2
    return m


def facing(p, n):
    """Local Z along n, origin at p."""
    m = frame((0, 0, 0), n) @ rot('y', 90); m[:3, 3] = p; return m


def apply(m, p):
    return np.asarray(p, float) @ m[:3, :3].T + m[:3, 3]


def bez(*pts, n=12):
    """Catmull-Rom through the points."""
    p = np.asarray(pts, float); p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for i in range(1, len(p) - 2):
        t = np.linspace(0, 1, n, endpoint=False)[:, None]; a, b, c, d = p[i - 1:i + 3]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return np.vstack(out + [p[-2:-1]])


def bevel(profile, b=.006):
    """Chamfer the corners of a lathe profile."""
    p = [np.asarray(q, float) for q in profile]; out = [p[0]]
    for a, c, d in zip(p, p[1:], p[2:]):
        u, v = unit(a - c), unit(d - c)
        if u @ v > -.8:
            k = min(b, .4 * np.linalg.norm(a - c), .4 * np.linalg.norm(d - c)); out += [c + u * k, c + v * k]
        else: out.append(c)
    return np.array(out + [p[-1]])


# ------------------------------------------------------------------ the kit: patches and islands


class Kit:
    def __init__(self, name, lod=0, islands=None):
        self.name, self.lod, self.frozen = name, lod, islands is not None
        self.islands = islands if self.frozen else []
        self.n, self.M, self.pieces, self.piece = 0, np.eye(4), {}, None
        self.shared, self.rec, self.replay = {}, None, None
        self.rnd = np.random.default_rng(0)

    @contextmanager
    def new(self, name):
        self.piece = self.pieces.setdefault(name, []); self.pname = name
        self.rnd = np.random.default_rng(zlib.crc32(name.encode()))
        yield self

    @contextmanager
    def at(self, *ms):
        old = self.M
        for m in ms: self.M = self.M @ m
        yield self
        self.M = old

    @contextmanager
    def share(self, tag):
        """Everything built in here reuses the islands of the first time this tag was built."""
        old = self.rec, self.replay, self.rnd
        self.rnd = np.random.default_rng(zlib.crc32(tag.encode()))
        if tag in self.shared: self.replay, self.rec = list(self.shared[tag]), None
        elif self.replay is None: self.rec = []
        yield self
        if tag not in self.shared and self.rec is not None and self.replay is None:
            self.shared[tag] = self.rec  # a shared part inside a shared part keeps its own list
        self.rec, self.replay, self.rnd = old

    def isl(self, kind, w, h, cap=0., **p):
        if self.replay is not None:
            self.dup = True; return self.islands[self.replay.pop(0)]
        self.dup = False
        if self.frozen: i = self.islands[self.n]
        else:
            i = dict(id=self.n, kind=kind, w=float(w), h=float(h), cap=float(cap), piece=self.pname, seed=9176 + 31 * self.n, q=p.pop('q', 1.), p=p)
            self.islands.append(i)
        self.n += 1
        if self.rec is not None: self.rec.append(i['id'])
        return i

    # -- one grid of points
    def patch(self, P, UV, isl, out=None, flat=False, mask=None, raw=False):
        P = np.asarray(P, float); nv, nu = P.shape[:2]
        W = P.reshape(-1, 3) if raw else apply(self.M, P.reshape(-1, 3))
        idx = np.arange(nv * nu).reshape(nv, nu)
        a, b, c, d = idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]
        if mask is not None: a, b, c, d = (q[mask] for q in (a, b, c, d))
        a, b, c, d = (q.ravel() for q in (a, b, c, d))
        short = np.linalg.norm(W[a] - W[c], axis=1) <= np.linalg.norm(W[b] - W[d], axis=1)
        F = np.concatenate([np.where(short[:, None], np.stack([a, b, c], 1), np.stack([a, b, d], 1)),
                            np.where(short[:, None], np.stack([a, c, d], 1), np.stack([b, c, d], 1))])
        fn = np.cross(W[F[:, 1]] - W[F[:, 0]], W[F[:, 2]] - W[F[:, 0]])
        keep = np.linalg.norm(fn, axis=1) > 1e-10; F, fn = F[keep], fn[keep]
        det = np.linalg.det(self.M[:3, :3]) if not raw else 1
        if det < 0: F, fn = F[:, ::-1], -fn
        if out is not None and (fn.sum(0) @ (self.M[:3, :3] @ np.asarray(out, float) if not raw else np.asarray(out, float))) < 0: F, fn = F[:, ::-1], -fn
        _, inv = np.unique(np.round(W, 5), axis=0, return_inverse=True); inv = inv.ravel()
        acc = np.zeros((inv.max() + 1, 3)); w = np.linalg.norm(fn, axis=1, keepdims=True)
        for k in range(3): np.add.at(acc, inv[F[:, k]], fn * w)  # area squared: wide faces stay flat, bevels round
        N = acc[inv]; N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-20
        if flat: N[:] = unit(fn.sum(0))
        self.piece.append(dict(P=W, N=N, UV=np.asarray(UV, float).reshape(-1, 2), F=F, isl=isl['id'], dup=self.dup, cloth=isl['kind'] in CLOTH or 'double' in isl['p']))

    # -- plank, beam, slat: bevelled, warped, chipped, splintered when broken
    def board(self, L, W, T, M=None, kind='wood', b=None, bend=0., bow=0., twist=0., broken=(0., 0.), seg=None, jit=1., taper=1., lite=False, trim=None, **p):
        b = b or min(.010, .22 * min(W, T)); per = 2 * (W + T)
        i = self.isl(kind, per, L, cap=T, edges=[0, W, W + T, 2 * W + T, per], W=W, T=T, broken=broken, **p)
        r = np.random.default_rng(i['seed']); any_broken = max(broken) > 0
        nw = max(2, min(7, round(W / .022))) if any_broken and not self.lod else 1
        ys = np.linspace(-1, 1, nw + 1)
        spl = [r.uniform(.0, 1, nw + 1) * (np.arange(nw + 1) % 2 * .55 + .45) for _ in range(2)]
        low = self.lod > 0; e = b * .35 if low else b
        cols = [(0 + (y + 1) / 2 * W, y * (W / 2 - e), -T / 2, k) for k, y in enumerate(ys)]
        side = lambda u0, y, k, s: [(u0 + (0 if s > 0 else T), y, -(T / 2 - e), k), (u0 + (T if s > 0 else 0), y, T / 2 - e, k)][::s]
        if not low: cols += side(W, W / 2, nw, 1)
        cols += [(W + T + (1 - y) / 2 * W, y * (W / 2 - e), T / 2, k) for k, y in reversed(list(enumerate(ys)))]
        if not low: cols += side(2 * W + T, -W / 2, 0, -1)
        cols.append((per, *cols[0][1:]))
        seg = seg or (1 if lite else max(1, round(L / .3)))
        if low: xs = [-L / 2] + ([0.] if abs(bend) + abs(bow) > .02 else []) + [L / 2]
        elif lite and not any_broken: xs = np.linspace(-L / 2, L / 2, seg + 1)
        else: xs = [-L / 2, -L / 2 + b, *np.linspace(-L / 2, L / 2, seg + 1)[1:-1], L / 2 - b, L / 2]
        xs = np.array(xs, float)
        if any_broken and not low:
            for e2 in (0, 1):
                if broken[e2]: xs[1 if e2 == 0 else -2] = (-1 if e2 == 0 else 1) * (L / 2 - broken[e2])
            xs = np.array(sorted(xs))
        nr, nc = len(xs), len(cols); P = np.zeros((nr, nc, 3)); UV = np.zeros((nr, nc, 2))
        C = np.array(cols); wob = r.normal(0, 1, (nr, nc)) * .0016 * jit; wob[:, -1] = wob[:, 0]
        chip = np.maximum(0, r.normal(0, 1, (nr, nc)) - .9) * .006 * jit; chip[:, -1] = chip[:, 0]
        for j, x in enumerate(xs):
            t = 2 * x / L; s = 1 + (taper - 1) * (t + 1) / 2
            y, z = C[:, 1] * s, C[:, 2].copy(); X = np.full(nc, x)
            end = j in (0, nr - 1); e2 = 0 if j == 0 else 1
            if end and broken[e2]:
                k = C[:, 3].astype(int)
                if not low:
                    X = X - (-1 if e2 == 0 else 1) * broken[e2] * spl[e2][k]; z = z * .3 + (r.random(nw + 1)[k] - .5) * T * .6
            elif end and not low and not lite: y = y - np.sign(y) * b * .7; z = z - np.sign(z) * b * .7
            if not low: y = y * (1 + wob[j] * 3) - np.sign(y) * chip[j]; z = z + wob[j] - np.sign(z) * chip[j] * .5
            if trim is not None: X = np.clip(X, *trim(C[:, 1]))  # ends cut to a curve
            a = math.radians(twist) * t / 2; y, z = y * math.cos(a) - z * math.sin(a), y * math.sin(a) + z * math.cos(a)
            P[j] = np.stack([X, y + bow * (1 - t * t), z + bend * (1 - t * t)], 1); UV[j] = np.stack([C[:, 0], np.clip(X + L / 2, 0, L)], 1)
        with self.at(np.eye(4) if M is None else M):
            self.patch(P, UV, i)
            nb = nw + 1
            lo = list(range(nb)) if low else [nc - 2, *range(nb), nb]                        # -y .. +y under
            hi = list(range(nc - 2, nb - 1, -1)) if low else [nc - 3, *range(nc - 4, nb + 1, -1), nb + 1]  # -y .. +y above
            for j, sgn in ((0, -1), (nr - 1, 1)):
                Q = np.stack([P[j][lo], P[j][hi]]); y, z = C[:, 1], C[:, 2]
                qu = np.stack([1.5 * W + T - y[lo], 1.5 * W + T - y[hi]])
                qv = np.stack([z[lo] - T / 2, z[hi] - T / 2]) if sgn < 0 else L + np.stack([T / 2 - z[lo], T / 2 - z[hi]])
                self.patch(Q, np.stack([qu, qv], -1), i, out=(sgn, 0, 0), flat=not broken[0 if sgn < 0 else 1])
        return i

    def beam(self, p0, p1, W, T, up=(0, 0, 1), **k):
        return self.board(np.linalg.norm(np.asarray(p1, float) - p0), W, T, frame(p0, p1, up), **k)

    # -- pole, spoke, rope, log, hoop: a section swept along a path
    def tube(self, path, r, kind='pole', sides=8, cap=(1, 1), flat=1., noise=0., up=None, sq=0., low=None, closed=False, phase=0., **p):
        path = np.asarray(path, float); n = len(path)
        r = np.broadcast_to(np.asarray(r, float), n) if np.ndim(r) < 2 else r
        d = np.linalg.norm(np.diff(path, axis=0), axis=1); v = np.concatenate([[0], np.cumsum(d)]); rm = r.max()
        per = 2 * math.pi * rm * (.5 + flat / 2) * (1 + .1 * sq); c = 2 * rm if any(cap) and not closed else 0
        i = self.isl(kind, per, v[-1], cap=c, r=rm, round=True, **p); rg = np.random.default_rng(i['seed'])
        tan = np.gradient(path, axis=0); tan = np.array([unit(t) for t in tan])
        if closed: tan[0] = tan[-1] = unit(path[1] - path[-2])
        A = np.zeros((n, 3)); ref = np.asarray(up if up is not None else ((0, 0, 1) if abs(tan[0][2]) < .9 else (1, 0, 0)), float)
        A[0] = unit(ref - tan[0] * (ref @ tan[0]))
        for k in range(1, n): A[k] = unit(A[k - 1] - tan[k] * (A[k - 1] @ tan[k])) if up is None else unit(ref - tan[k] * (ref @ tan[k]))
        B = np.cross(tan, A)
        if self.lod:
            rows = np.unique(np.concatenate([np.arange(0, n, low or 2), [n - 1]])); ns = max(3, round(sides * .55))
        else: rows, ns = np.arange(n), sides
        th = np.linspace(0, 2 * math.pi, ns + 1) + phase; ct, st = np.cos(th), np.sin(th)
        if sq:
            k = 1 / np.maximum(np.abs(ct), np.abs(st)); k = 1 + (k - 1) * sq; ct, st = ct * k, st * k
        ny = 1 + noise * rg.normal(0, 1, (n, sides + 1)); ny[:, -1] = ny[:, 0]
        if closed: ny[-1] = ny[0]
        nz = np.stack([np.interp(np.linspace(0, 1, ns + 1), np.linspace(0, 1, sides + 1), ny[k]) for k in rows])
        rr = r[rows][:, None] * nz
        P = path[rows][:, None] + rr[..., None] * (ct[None, :, None] * A[rows][:, None] + st[None, :, None] * flat * B[rows][:, None])
        UV = np.stack(np.broadcast_arrays(np.linspace(0, per, ns + 1)[None], v[rows][:, None]), -1)
        self.patch(P, UV, i)
        for e, j in ((0, 0), (1, -1)):
            if cap[e] and not closed:
                rel = P[j] - path[rows[j]]; q = np.stack([rel, rel * 0]) + path[rows[j]]
                uu = np.stack([rm + rel @ A[rows[j]], np.full(ns + 1, rm)]); vv = np.stack([rel @ B[rows[j]], np.zeros(ns + 1)])
                q[1] += tan[rows[j]] * (cap[e] - 1) * rm * (1 if e else -1)
                self.patch(q, np.stack([uu, (-rm + vv) if e == 0 else v[-1] + rm + vv], -1), i, out=tan[rows[j]] * (1 if e else -1), flat=cap[e] == 1)
        return i

    # -- felloe, tyre, strap, stave, bow: the plank's bevelled section along a path; `up` is the thickness direction
    def bar(self, path, W, T, kind='wood', up=(0, 0, 1), b=None, closed=False, low=2, noise=0., **p):
        path = np.asarray(path, float); n = len(path); W, T = (np.broadcast_to(np.asarray(q, float), n) for q in (W, T)); Wm, Tm = W.max(), T.max(); b = b or min(.007, .22 * min(Wm, Tm)); per = 2 * (Wm + Tm)
        v = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]); i = self.isl(kind, per, v[-1], cap=0 if closed else Tm, edges=[0, Wm, Wm + Tm, 2 * Wm + Tm, per], W=Wm, T=Tm, **p); r = np.random.default_rng(i['seed'])
        tan = np.gradient(path, axis=0)
        if closed: tan[0] = tan[-1] = path[1] - path[-2]
        tan = np.array([unit(t) for t in tan]); A = np.broadcast_to(np.asarray(up, float), (n, 3)); A = np.array([unit(a - t * (a @ t)) for a, t in zip(A, tan)]); B = np.cross(A, tan)
        e, d = (0, .3 * b) if self.lod else (b, 0); S = [(0, -1, -1, 1, 0), (Wm, 1, -1, 1, 0), (Wm, 1, -1, 0, 1), (Wm + Tm, 1, 1, 0, 1), (Wm + Tm, 1, 1, 1, 0), (2 * Wm + Tm, -1, 1, 1, 0), (2 * Wm + Tm, -1, 1, 0, 1), (per, -1, -1, 0, 1), (per, -1, -1, 1, 0)]
        if self.lod: S = [S[0], S[1], S[3], S[5], S[7]]
        S = np.array(S, float); rows = np.unique(np.concatenate([np.arange(0, n, low), [n - 1]])) if self.lod else np.arange(n); wob = 1 + noise * r.normal(0, 1, (n, len(S))); wob[:, -1] = wob[:, 0]
        if closed: wob[-1] = wob[0]
        y = (S[:, 1] * (W[:, None] / 2 - e * S[:, 3] - d)) * wob; z = (S[:, 2] * (T[:, None] / 2 - e * S[:, 4] - d)) * wob; P = (path[:, None] + y[..., None] * B[:, None] + z[..., None] * A[:, None])[rows]; y, z = y[rows], z[rows]
        self.patch(P, np.stack(np.broadcast_arrays(S[:, 0][None], v[rows][:, None]), -1), i)
        if not closed:
            lo, hi = ([0, 1], [3, 2]) if self.lod else ([7, 0, 1, 2], [6, 5, 4, 3])
            for j, sg in ((0, -1), (-1, 1)):
                qu = np.stack([1.5 * Wm + Tm - y[j][lo], 1.5 * Wm + Tm - y[j][hi]]); qv = np.stack([z[j][lo], z[j][hi]]) - Tm / 2; self.patch(np.stack([P[j][lo], P[j][hi]]), np.stack([qu, qv if sg < 0 else v[-1] - qv], -1), i, out=tan[rows[j]] * sg, flat=True)
        return i

    def disc(self, r, M=None, kind='wood', rings=3, sides=20, dish=lambda q: q * 0, **p):
        """A round plate facing +Z with a planar island; dish(radius / r) is its profile."""
        i = self.isl(kind, 2 * r, 2 * r, r=r, **p)
        if self.lod: rings, sides = max(1, rings // 2), max(8, sides * 6 // 10)
        q = np.linspace(0, 1, rings + 1)[:, None]; th = np.linspace(0, 2 * math.pi, sides + 1); x, y = r * q * np.cos(th), r * q * np.sin(th); z = np.broadcast_to(dish(q), x.shape)
        with self.at(np.eye(4) if M is None else M): self.patch(np.stack([x, y, z], -1)[::-1], np.stack([x + r, y + r], -1)[::-1], i, out=(0, 0, 1))
        return i

    def blade(self, sec, kind='steel', M=None, **p):
        """Forged blade along +X from (x, half width, half thickness) stations, two faces with a ridge."""
        s = np.asarray(sec, float); s = s[::2] if self.lod and len(s) > 5 else s; wm = max(q[1] for q in sec); L = sec[-1][0] - sec[0][0]; i = self.isl(kind, 4 * wm, L, edges=[0, 2 * wm, 4 * wm], **p); f = np.array([-1, -.55, 0, .55, 1]); g = np.array([0, .72, 1, .72, 0])
        with self.at(np.eye(4) if M is None else M):
            for sg, u0 in ((1, wm), (-1, 3 * wm)): self.patch(np.stack([np.broadcast_to(s[:, :1], (len(s), 5)), -sg * f * s[:, 1:2], sg * g * s[:, 2:3]], -1), np.stack([u0 + f * s[:, 1:2], np.broadcast_to(s[:, :1] - sec[0][0], (len(s), 5))], -1), i, out=(0, 0, sg))
        return i

    def lathe(self, prof, kind, sides=16, noise=0., squash=(1, 1), M=None, warp=None, low=None, **p):
        prof = np.asarray(prof, float); n = len(prof); rm = prof[:, 0].max()
        v = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(prof, axis=0), axis=1))])
        i = self.isl(kind, 2 * math.pi * rm, v[-1], **{'r': rm, 'prof': prof, **p}); rg = np.random.default_rng(i['seed'])
        full = 1 + noise * rg.normal(0, 1, (n, sides + 1)); full[:, -1] = full[:, 0]
        if self.lod:
            keep = [0]
            for k in range(1, n - 1):  # drop the bevel points and the shallow bends
                a, c, d = prof[keep[-1]], prof[k], prof[k + 1]
                if np.linalg.norm(c - a) > .02 and unit(c - a) @ unit(d - c) < .985: keep.append(k)
            rows, ns = np.array(keep + [n - 1]), max(5, round(sides * .55))
        else: rows, ns = np.arange(n), sides
        th = np.linspace(0, 2 * math.pi, ns + 1)
        nz = np.stack([np.interp(np.linspace(0, 1, ns + 1), np.linspace(0, 1, sides + 1), full[k]) for k in rows])
        R = prof[rows, 0][:, None] * nz
        P = np.stack([R * np.cos(th) * squash[0], R * np.sin(th) * squash[1], np.broadcast_to(prof[rows, 1][:, None], R.shape)], -1)
        if warp: P = warp(P)
        with self.at(np.eye(4) if M is None else M):
            self.patch(P, np.stack(np.broadcast_arrays(np.linspace(0, 2 * math.pi * rm, ns + 1)[None], v[rows][:, None]), -1), i)
        return i

    def rock(self, size, M=None, kind='stone', nu=10, nv=6, cuts=9, seed=0, **p):
        """A field stone: an ellipsoid cut by random planes."""
        size = np.asarray(size, float); rm = float(size.max()) / 2
        i = self.isl(kind, 2 * math.pi * rm * .8, math.pi * rm * .8, **p); rg = np.random.default_rng(i['seed'] + seed)
        if self.lod: nu, nv = max(5, nu * 6 // 10), max(3, nv * 6 // 10)
        th, ph = np.linspace(0, 2 * math.pi, nu + 1), np.linspace(-math.pi / 2, math.pi / 2, nv + 1)
        D = np.stack([np.cos(ph)[:, None] * np.cos(th), np.cos(ph)[:, None] * np.sin(th), np.broadcast_to(np.sin(ph)[:, None], (nv + 1, nu + 1))], -1)
        P = D.copy()
        for _ in range(cuts):
            n = unit(rg.normal(0, 1, 3)); h = rg.uniform(.62, .92); P = P - np.maximum(P @ n - h, 0)[..., None] * n
        P = P * size / 2
        with self.at(np.eye(4) if M is None else M):
            self.patch(P, np.stack(np.broadcast_arrays(np.linspace(0, i['w'], nu + 1)[None], np.linspace(0, i['h'], nv + 1)[:, None]), -1), i)
        return i

    # -- solved cloth, mounds, leather: light mesh from a dense grid, what is lost goes to the height field
    def surf(self, hi, w, h, kind='canvas', step=3, cut=None, skip=None, out=None, low=2, **p):
        """hi[NV, NU, 3]; cut = columns after which the sheet is slit: {col: (row0, row1)}; skip(u, v) hides faces."""
        hi = np.asarray(hi, float); NV, NU = hi.shape[:2]; cut = cut or {}
        if out is not None and turned(hi, out) is not hi:
            assert not cut and not p.get('emblem'), f'{self.pname}: the sheet is inside out'
            hi = hi[:, ::-1]
        i = self.isl(kind, w, h, **p)
        if self.lod: step = step * low
        cs = sorted(set(range(0, NU, step)) | {NU - 1} | {c for c in cut} | {c + 1 for c in cut})
        cs = [c for c in cs if c in cut or c - 1 in cut or not any(0 < abs(c - q) < step * .6 for k in cut for q in (k, k + 1)) or c in (0, NU - 1)]
        rs = sorted(set(range(0, NV, step)) | {NV - 1})
        if len(rs) > 2 and rs[-1] - rs[-2] < step * .5: rs.pop(-2)
        if len(cs) > 2 and cs[-1] - cs[-2] < step * .5 and cs[-2] - 1 not in cut: cs.pop(-2)
        cs, rs = np.array(cs), np.array(rs); lo = hi[rs][:, cs]
        mask = np.ones((len(rs) - 1, len(cs) - 1), bool)
        for c, (r0, r1) in cut.items():
            k = list(cs).index(c); mask[(rs[1:] > r0) & (rs[:-1] < r1), k] = False
        uu, vv = cs / (NU - 1) * w, rs / (NV - 1) * h
        if skip is not None:
            um, vm = np.meshgrid((uu[1:] + uu[:-1]) / 2, (vv[1:] + vv[:-1]) / 2); mask &= ~skip(um, vm)
        self.patch(lo, np.stack(np.broadcast_arrays(uu[None], vv[:, None]), -1), i, mask=mask)
        if not self.lod and not self.dup:
            gu, gv = np.arange(NU), np.arange(NV)
            up = np.stack([np.stack([np.interp(gu, cs, lo[r, :, k]) for r in range(len(rs))]) for k in range(3)], -1)
            up = np.stack([np.stack([np.interp(gv, rs, up[:, c, k]) for c in range(NU)], 1) for k in range(3)], -1)
            nr = np.cross(np.gradient(up, axis=1), np.gradient(up, axis=0)); nr /= np.linalg.norm(nr, axis=-1, keepdims=True) + 1e-12
            i['disp'] = ((hi - up) * nr).sum(-1).astype(np.float32)
        return i

    def hoop(self, r, z, w=.034, t=.006, sides=18, flare=0., lip=.003, **p):
        """A driven iron hoop: only the faces that show."""
        a, b = r - flare, r + flare; b0 = .0018; return self.lathe([(a - lip, z - w / 2), (a + t - b0, z - w / 2), (a + t, z - w / 2 + b0), (b + t, z + w / 2 - b0), (b + t - b0, z + w / 2), (b - lip, z + w / 2)], 'iron', sides, .0015, **p)

    def stud(self, pos, n, r=.012, kind='iron'):
        """A forged nail or rivet head; all of them share one island."""
        keep = len(self.piece)
        with self.share('stud' + kind), self.at(facing(pos, n), sc(r / .012)):
            self.lathe([(.0128, -.002), (.0115, .0035), (.006, .0072), (0, .0078)], kind, 6, q=1.6)
        if self.lod: del self.piece[keep:]


# ------------------------------------------------------------------ atlas


def pack(islands, size=None):
    """Skyline packing of the metric rectangles at the largest common density that fits."""
    size = size or ATLAS
    def attempt(D):
        rects = sorted(((math.ceil((i['h'] + 2 * i['cap']) * D * i['q']) + 2 * PAD, math.ceil(i['w'] * D * i['q']) + 2 * PAD, i['id']) for i in islands), reverse=True)
        sky, pos = [(0, 0, size)], {}  # x, y, width
        for h, w, k in rects:
            best = None
            for s in range(len(sky)):
                x, y, room, t = sky[s][0], 0, w, s
                if x + w > size: break
                while room > 0: y = max(y, sky[t][1]); room -= sky[t][2]; t += 1
                if y + h <= size and (best is None or (y + h, x) < best[:2]): best = (y + h, x, y)
            if best is None: return None
            top, x, y = best; pos[k] = (x, y, w, h); new = []
            for a, b, c in sky:
                if a + c <= x or a >= x + w: new.append((a, b, c)); continue
                if a < x: new.append((a, b, x - a))
                if a + c > x + w: new.append((x + w, b, a + c - x - w))
            new.append((x, top, w)); new.sort(); sky = [new[0]]
            for q in new[1:]:
                if q[1] == sky[-1][1]: sky[-1] = (sky[-1][0], q[1], sky[-1][2] + q[2])
                else: sky.append(q)
        return pos
    lo, hi, best = 40., 900., None
    for _ in range(11):
        mid = (lo + hi) / 2; got = attempt(mid)
        if got: lo, best = mid, (mid, got)
        else: hi = mid
    D, pos = best
    for i in islands: i['rect'], i['D'] = pos[i['id']], D * i['q']
    area = sum((i['w'] * (i['h'] + 2 * i['cap'])) for i in islands)
    print(f'[atlas] {len(islands)} islands, {area:.1f} square cells, {D:.0f} px per cell, fill {sum(w * h for _, _, w, h in pos.values()) / size ** 2:.0%}', flush=True)
    return D


def atlas_uv(q, isl):
    x, y, _, _ = isl['rect']; D = isl['D']
    return (np.array([x + PAD, y + PAD]) + (q['UV'] + [0, isl['cap']]) * D) / ATLAS


def build(name, fn, only=None):
    """fn(kit) makes every piece; run twice, the second time with the light sections and the same islands."""
    k0 = Kit(name); fn(k0); k1 = Kit(name, 1, k0.islands); fn(k1)
    assert k0.n == k1.n, 'LOD1 must make the same calls as LOD0'
    pack(k0.islands)
    return k0, k1


def tris(ps): return sum(len(q['F']) for q in ps)


def centre(k0, k1):
    """Origin at the middle of each footprint, both levels moved alike. After painting: the marks are laid out round the builder's own origin."""
    for n, ps in k0.pieces.items():
        P = np.vstack([q['P'] for q in ps]); c = (P.min(0) + P.max(0)) / 2 * [1, 1, 0]
        for q in (*ps, *k1.pieces[n]): q['P'] = q['P'] - c


def table(k0, k1, two=2000):
    rows = {}
    for n, ps in k0.pieces.items():
        P = np.vstack([q['P'] for q in ps]); a, b = P.min(0), P.max(0)
        rows[n] = dict(x=round(b[0] - a[0], 2), z=round(b[1] - a[1], 2), y=round(b[2], 2), low=round(a[2], 2), cx=round((a[0] + b[0]) / 2, 2), cy=round((a[1] + b[1]) / 2, 2),
                       tris=tris(ps), lod1=tris(k1.pieces[n]) if tris(ps) > two else None)
    return rows


# ------------------------------------------------------------------ painting: noise, photographs

_c = {}


def tile_noise(n, period, seed):
    """Smooth value noise that tiles over an n x n image (raven_tower.py has the same, but needs bpy to import)."""
    g = np.random.default_rng(seed).random((period, period)).astype(np.float32); t = np.arange(n) * period / n; i = np.floor(t).astype(int); f = t - i; f = f * f * (3 - 2 * f); j = (i + 1) % period
    a = g[i] * (1 - f[:, None]) + g[j] * f[:, None]; return a[:, i] * (1 - f) + a[:, j] * f


def rank(a):
    o = np.empty(a.size, np.float32); o[np.argsort(a, axis=None, kind='stable')] = np.linspace(0, 1, a.size, dtype=np.float32); return o.reshape(a.shape)


def tiles():
    if 'fbm' not in _c:
        f = sum(tile_noise(1024, 16 * 2 ** o, 40 + o) * .5 ** o for o in range(6))
        _c['fbm'], _c['sm'] = rank(f), rank(tile_noise(1024, 128, 77))
    return _c['fbm'], _c['sm']


def samp(img, x, y):
    n = img.shape[0]; x0, y0 = np.floor(x), np.floor(y); fx, fy = (x - x0).astype(np.float32), (y - y0).astype(np.float32)
    x0, y0 = x0.astype(np.int64) % n, y0.astype(np.int64) % n; x1, y1 = (x0 + 1) % n, (y0 + 1) % n
    if img.ndim == 3: fx, fy = fx[..., None], fy[..., None]
    return (img[y0, x0] * (1 - fx) + img[y0, x1] * fx) * (1 - fy) + (img[y1, x0] * (1 - fx) + img[y1, x1] * fx) * fy


def nz(x, y, s=0.):
    """Rank-normalised fractal noise: a threshold t covers the fraction 1 - t. One feature per unit."""
    return samp(tiles()[0], (x + s * 7.31) * 64, (y + s * 3.77) * 64)


def sm(x, y, s=0.): return samp(tiles()[1], (x + s * 5.13) * 8, (y + s * 9.71) * 8)


def photo(asset, key='color'):
    k = (asset, key)
    if k not in _c:
        a = library.find(asset); f = ROOT / a['path'] / a['maps'][key]
        if bpy:
            im = bpy.data.images.load(str(f)); w, h = im.size; q = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(q)
            q = q.reshape(h, w, 4)[..., :3]; bpy.data.images.remove(im)
        else:
            from PIL import Image
            q = np.asarray(Image.open(f).convert('RGB'), np.float32)[::-1] / 255
        _c[k] = q.copy() if key == 'color' else q[..., 0].copy()
    return _c[k]


def pick(c, asset, scale, key='color', x=None, y=None):
    """A library photograph at `scale` pixels per cell, reduced first to the atlas density so that it cannot shimmer."""
    k = 2 ** max(0, round(math.log2(scale / c.D))); tag = asset, key, k; im = _c.get(tag)
    if im is None:
        im = photo(asset, key); im = im if key == 'height' else im.mean(-1)
        n = im.shape[0] // k; _c[tag] = im = im[:n * k, :n * k].reshape(n, k, n, k).mean((1, 3))
    q = samp(im, ((c.U if x is None else x) * scale + c.s * 30) / k, ((c.V if y is None else y) * scale + c.s * 70) / k); return q if key == 'height' else q / q.mean()


def mix(a, b, t):
    t = np.asarray(t, np.float32); t = t[..., None] if np.ndim(a) == 3 else t; return a * (1 - t) + np.asarray(b, np.float32) * t


def ss(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def tri(x, n): x = np.mod(x, 2 * n); return np.where(x > n, 2 * n - x, x)


def blur(a, r):
    for ax in (0, 1):
        for _ in range(2):
            p = np.pad(a, [(r + 1, r) if k == ax else (0, 0) for k in range(a.ndim)], 'edge'); c = np.cumsum(p, ax, dtype=np.float64)
            a = ((np.take(c, range(2 * r + 1, c.shape[ax]), ax) - np.take(c, range(0, c.shape[ax] - 2 * r - 1), ax)) / (2 * r + 1)).astype(np.float32)
    return a


# ------------------------------------------------------------------ the emblem of Saradyn


def emblem(x, y, px):
    """A lit candle inside a ring of wheat ears, x and y in -1..1. Returns masks (0..1) and a relief height."""
    aa = lambda d: np.clip(.5 - d / px, 0, 1)
    def ell(cx, cy, a, rx, ry):
        c, s = math.cos(a), math.sin(a); u, v = (x - cx) * c + (y - cy) * s, -(x - cx) * s + (y - cy) * c
        return (np.sqrt((u / rx) ** 2 + (v / ry) ** 2) - 1) * min(rx, ry)
    def seg(p, q, w):
        p, q = np.array(p), np.array(q); d = q - p; t = np.clip(((x - p[0]) * d[0] + (y - p[1]) * d[1]) / (d @ d), 0, 1)
        return np.hypot(x - p[0] - t * d[0], y - p[1] - t * d[1]) - w
    wheat, h = np.zeros_like(x), np.zeros_like(x)
    r = np.hypot(x, y); th = np.arctan2(np.abs(x), -y)  # 0 at the foot, pi at the crown, same on both sides
    stem = aa(np.abs(r - .74) - .018) * (th < 2.72); wheat = np.maximum(wheat, stem); h = np.maximum(h, stem * .4)
    for side in (-1, 1):
        for k in range(10):
            t = .92 + k * .19
            for o in (-1, 1):
                rr = .74 + o * .075; a = t + (0 if o < 0 else .07)
                cx, cy = side * rr * math.sin(a), -rr * math.cos(a)
                d = ell(cx, cy, math.atan2(math.sin(a), side * math.cos(a)) + side * o * -.42, .105, .048); m = aa(d)
                wheat = np.maximum(wheat, m); h = np.maximum(h, np.clip(-d / .045, 0, 1) ** .5 * m)
        a = .92 + 10 * .19 + .02
        m = aa(ell(side * .74 * math.sin(a), -.74 * math.cos(a), math.atan2(math.sin(a), side * math.cos(a)), .11, .045)); wheat = np.maximum(wheat, m); h = np.maximum(h, m)
        for k in range(4):  # leaves
            t = .28 + k * .15; o = -1 if k % 2 else 1
            m = aa(ell(side * (.74 + o * .06) * math.sin(t), -(.74 + o * .06) * math.cos(t), math.atan2(math.sin(t), side * math.cos(t)) - side * o * .5, .10, .02)); wheat = np.maximum(wheat, m); h = np.maximum(h, m * .6)
    tie = np.maximum(aa(np.maximum(np.abs(x) - .085, np.abs(y + .74) - .05)), np.maximum(aa(seg((-.05, -.76), (-.14, -.93), .02)), aa(seg((.05, -.76), (.14, -.93), .02))))
    wheat = np.maximum(wheat, tie); h = np.maximum(h, tie)
    body = np.maximum(np.abs(x) - .088, np.maximum(y - .10 - .35 * x, -.46 - y)); drip = np.minimum.reduce([seg((-.085, .05), (-.095, -.16), .036), seg((.085, .10), (.095, -.04), .034), seg((.02, .08), (.02, -.02), .03)])
    bowl = np.maximum(ell(0, -.40, 0, .33, .17), y + .40); foot = np.maximum(np.abs(x) - .17, np.abs(y + .565) - .022); lug = np.abs(np.hypot(x - .385, y + .40) - .072) - .022  # a chamberstick: bowl, foot, thumb ring
    wick = seg((0, .08), (.012, .20), .016); candle = aa(np.minimum.reduce([body, drip, bowl, foot, lug, wick])); h = np.maximum(h, candle * np.sqrt(np.clip(1 - (x / .46) ** 2, .2, 1)) * np.where(y > -.40, 1., .8)); groove = aa(np.abs(y + .405) - .012) * (np.abs(x) < .33); candle *= 1 - groove; h *= 1 - .7 * groove
    tear = lambda y0, ln, wd: np.abs(x - .02 * np.sin(4 * (y - y0))) - np.where((y > y0) & (y < y0 + ln), wd * np.sin(np.pi * np.clip((y - y0) / ln, 0, 1) ** .58), -1.); flame = aa(tear(.13, .50, .135)) * (1 - aa(tear(.15, .24, .058)))
    for a in (-1.12, -.62, .62, 1.12): flame = np.maximum(flame, aa(seg((.25 * math.sin(a), .33 + .25 * math.cos(a)), (.36 * math.sin(a), .33 + .36 * math.cos(a)), .012)))
    return dict(wheat=wheat, candle=candle, flame=flame, all=np.maximum(np.maximum(wheat, candle), flame), h=np.maximum(h, flame * .8))


# ------------------------------------------------------------------ painting: one function per material


class Ctx:
    """One island, padded: metric U, V; world P, N; occlusion; its parameters. Writes C (sRGB), H (cells), R, M, A."""

    def __init__(s, isl, P, N, ao, cov):
        x, y, w, h = isl['rect']; D = isl['D']; s.isl, s.p, s.D, s.w, s.L, s.cap = isl, isl['p'], D, isl['w'], isl['h'], isl['cap']
        s.V, s.U = np.meshgrid((np.arange(h, dtype=np.float32) + .5 - PAD) / D - s.cap, (np.arange(w, dtype=np.float32) + .5 - PAD) / D, indexing='ij')
        s.P, s.N, s.ao, s.cov = P, N, ao, cov; s.rg = np.random.default_rng(isl['seed']); s.s = float(s.rg.uniform(0, 90))
        s.H = np.zeros_like(s.U); s.M = np.zeros_like(s.U); s.A = np.ones_like(s.U); s.R = np.full_like(s.U, .8); s.C = np.full((*s.U.shape, 3), .5, np.float32)

    def n(s, fu, fv, k=0): return nz(s.U * fu, s.V * fv, s.s + k)

    def wn(s, f, k=0):
        x, y, z = s.P[..., 0], s.P[..., 1], s.P[..., 2]; m = ss(np.abs(s.N[..., 2]), .55, .80)  # one field for a whole piece, seen from above or from the side
        return nz(x * f, y * f, k) * m + nz((x * .8 + y * .7) * f, z * f, k + .37) * (1 - m)

    def endcap(s): return (np.maximum(-s.V, s.V - s.L) > 0) & (s.cap > 0)


WOODS = dict(oak=(.50, .41, .31), brown=(.45, .335, .235), dark=(.32, .235, .17), grey=(.46, .425, .37), pale=(.62, .51, .37), red=(.365, .24, .175))


def _photo_wood(c, k=0):
    """The interior of one board of the photograph, mirrored along and across, as relative brightness."""
    lum = _c.get('plum')
    if lum is None: _c['plum'] = lum = photo('acg-planks020').mean(-1)
    row, off = int(c.rg.integers(0, 21)), int(c.rg.integers(0, 1024)); y0 = 1024 - (row + 1) * 48.76 + 7
    q = samp(lum, off + tri(c.V * 300 + 900, 300), y0 + tri(c.U * 300 + k, 34)); return q / max(.05, float(q.mean()))


def wood(c, base=None, weather=None, round_=False):
    p = c.p; U, V = c.U, c.V; rg = c.rg
    tone = np.array(WOODS[p.get('tone', 'oak')] if base is None else base, np.float32) * rg.uniform(.86, 1.12) * (1 + rg.normal(0, .018, 3))
    weather = p.get('weather', .55) if weather is None else weather
    warp = (c.n(1.5, .9, 1) - .5) * .07 + (c.n(6, 2.4, 2) - .5) * .012; uu = U + warp
    for _ in range(int(rg.poisson(p.get('knots', .8) * c.L * .9))):  # fibres flow round the knots
        ku, kv, kr = rg.uniform(0, c.w), rg.uniform(.05, max(.06, c.L - .05)), rg.uniform(.008, .017)
        d2 = ((U - ku) / kr) ** 2 + ((V - kv) / (kr * 2.6)) ** 2; uu = uu + (U - ku) * -.8 * np.exp(-d2 * .5)
        kn = ss(1 - np.sqrt(((U - ku) / (kr * .75)) ** 2 + ((V - kv) / (kr * 1.15)) ** 2), 0, .35); c.H -= kn * .0012; c.C[..., 0] -= 0; c.kn = np.maximum(getattr(c, 'kn', 0), kn)
    ring = nz(uu * 34, V * .55, c.s); fib = sm(uu * 105, V * 5, c.s); fine = sm(uu * 210, V * 14, c.s + 3)
    ch = p.get('checks', .5); r1 = np.abs(2 * nz(uu * 11, V * .42, c.s + 5) - 1); near = np.exp(-np.minimum(V, c.L - V).clip(0) / .07)
    crack = ss(r1, .055 + .07 * near, .012) * ss(c.n(5, 1.1, 6) + near * .5, .72 - .3 * ch, .9 - .3 * ch)
    d = _photo_wood(c)
    c.H += .0016 * (ring - .5) + .0011 * (fib - .5) + .0005 * (fine - .5) - .006 * crack + .0025 * (d - 1)
    tex = (.66 + .34 * ring + .22 * fib + .12 * fine) * (.35 + .65 * d)
    col = tone * tex[..., None]
    if hasattr(c, 'kn'): col *= (1 - .55 * np.asarray(c.kn))[..., None]
    up = np.clip(c.N[..., 2], -1, 1); g = np.clip(weather * (.62 + .42 * up) + (c.n(2.2, 1.2, 8) - .5) * .5, 0, .95)
    lum = col.mean(-1, keepdims=True) * .96 + .012; col = mix(col, lum * np.array([1.03, 1.0, .94], np.float32), g * .8)
    col *= (1 - .68 * crack)[..., None]
    c.R[:] = np.clip(.80 + .10 * (fib - .5) + .08 * g, 0, 1)
    if 'edges' in p and not round_:
        e = np.min([np.abs(U - q) for q in p['edges']], 0); e = np.minimum(e, np.minimum(np.abs(V), np.abs(V - c.L)))
        chip = c.n(16, 9, 9); em = ss(e, .013, .001) * ss(chip, .30, .72)
        col = mix(col, np.minimum(col * 1.42 + .035, .82), em * .8); c.H -= ss(e, .009, 0) * (.0012 + .003 * ss(chip, .6, .9))
    for e2, dep in enumerate(p.get('broken', (0, 0))):
        if dep:  # raw torn fibre
            dist = V if e2 == 0 else c.L - V; m = ss(dist + (c.n(30, 3, 11) - .5) * .09, dep * 1.35, dep * .55)
            raw = np.array([.71, .56, .38], np.float32) * (.62 + .55 * fib + .2 * ring)[..., None]; col = mix(col, raw * (1 - .4 * p.get('old_break', .3)), m * .88)
            c.H += m * (.004 * (sm(U * 70, V * 2.2, c.s + 13) - .5)); c.R[:] = np.maximum(c.R, m * .9)
    cap = c.endcap()
    if cap.any() and not all(p.get('broken', (0, 0))):
        vv = np.where(V < 0, -V, V - c.L); cu = p.get('W', 0) * 1.5 + p.get('T', 0) if 'W' in p else p['r']; cv = p['T'] * rg.uniform(-.5, 1.5) if 'T' in p else p['r']
        rad = np.hypot(U - cu - rg.uniform(-.3, .3) * p.get('W', 0), vv - cv); an = np.arctan2(vv - cv, U - cu)
        rr = .5 + .5 * np.sin((rad + (c.n(12, 12, 14) - .5) * .008) * 2 * math.pi / .0135); cr = ss(np.abs(2 * nz(an * 2.4, rad * 3, c.s) - 1), .09, .02)
        eg = tone * .74 * (.62 + .42 * rr + .3 * c.n(60, 60, 15))[..., None] * (1 - .7 * cr)[..., None]; k = cap.astype(np.float32)
        col = mix(col, eg, k); c.H = c.H * (1 - k) + k * (.0014 * rr - .005 * cr)
    c.C = col
    for a in p.get('axe', ()): axe(c, *a)


def axe(c, u, v, ln, ang, w=.012):
    """A V-shaped cut that shows pale wood."""
    s, t = math.sin(ang), math.cos(ang); a, b = (c.U - u) * t + (c.V - v) * s, -(c.U - u) * s + (c.V - v) * t
    prof = np.clip(1 - np.abs(b) / (w * np.sqrt(np.clip(1 - (2 * a / ln) ** 2, .0001, 1))), 0, 1) * (np.abs(a) < ln / 2)
    c.H -= prof * .012; c.C = mix(c.C, np.array([.73, .57, .38]) * (.75 + .4 * c.n(40, 8, 21))[..., None], ss(prof, .02, .3) * .9); c.C *= (1 - .6 * ss(prof, .75, 1))[..., None]


def pole(c): wood(c, round_=True)


def staves(c):
    """Coopered wall or boarded disc: p['n'] boards side by side across U, each with its own stretch of timber."""
    n = c.p['n']; x = np.mod(c.U / c.w * n, n); k = np.floor(x).astype(int) % n; off = c.rg.uniform(0, 3, n)[k]; tone = c.rg.uniform(.80, 1.16, n)[k]; V = c.V; c.V = V + off; e, c.L = c.L, 99.; wood(c, round_=True); c.V, c.L = V, e
    d = np.abs(np.mod(x + .5, 1) - .5) * c.w / n; c.C *= tone[..., None]; g = ss(d, .0042, .001); c.H -= .005 * g + .0015 * ss(d, .012, .003); c.C *= (1 - .72 * g)[..., None]


def fruit(c): f, g = c.n(7, 4, 1), sm(c.U * 70, c.V * 9, c.s); c.C = mix(np.array([.50, .13, .085]) * np.ones_like(c.C), np.array([.62, .50, .20]), ss(f + .25 * (g - .5), .52, .9)) * (.8 + .25 * g)[..., None]; c.H = .001 * f; c.R[:] = .38


def bark(c):
    """Split logs and branches in their bark: plates between fissures; pale sapwood at the sawn ends."""
    p = c.p; tone = np.array(p.get('col', (.30, .25, .205)), np.float32) * c.rg.uniform(.85, 1.15)
    warp = (c.n(3, 3, 1) - .5) * .08; r = np.abs(2 * nz((c.U + warp) * 13, c.V * 3.4, c.s) - 1); f = ss(r, .0, .34); fl = c.n(40, 26, 2)
    c.H = .011 * (f - 1) + .003 * (fl - .5); c.C = tone * ((.34 + .66 * f) * (.7 + .55 * fl))[..., None]
    lich = ss(c.n(5, 5, 4), .80, .93) * f; c.C = mix(c.C, np.array([.47, .50, .40]) * (.7 + .5 * fl)[..., None], lich * .65)
    c.R[:] = .93; cap = c.endcap().astype(np.float32)
    if cap.any():
        vv = np.where(c.V < 0, -c.V, c.V - c.L); r0 = p['r']; rad = np.hypot(c.U - r0, vv - r0) + (c.n(9, 9, 5) - .5) * .008; an = np.arctan2(vv - r0, c.U - r0)
        ring = .5 + .5 * np.sin(rad * 2 * math.pi / .0135); cr = ss(np.abs(2 * nz(an * 1.7, rad * 2, c.s) - 1), .07, .015) * ss(rad, .1 * r0, .4 * r0)
        eg = np.array([.60, .47, .31]) * (.70 + .22 * ring + .30 * c.n(50, 50, 6))[..., None] * (1 - .65 * cr)[..., None]; eg = mix(eg, tone * .8, ss(rad, r0 * .86, r0 * .95))
        c.C = mix(c.C, eg, cap); c.H = c.H * (1 - cap) + cap * (.0014 * ring - .006 * cr)
    if 'hewn' in p:  # a flat adzed along the top: bare grey timber with the bite of each stroke
        u = c.U / c.w; a, b = p['hewn']; m = ss(u + (c.n(7, 5, 21) - .5) * .05, a, a + .035) * ss(u + (c.n(7, 5, 22) - .5) * .05, b, b - .035); C, H, R = c.C.copy(), c.H.copy(), c.R.copy()
        c.H[:] = 0; wood(c, WOODS['grey'], .75, True); st = np.mod(c.V / .085 + 2.6 * nz(u * 9, c.V * 1.5, c.s + 23), 1); bite = nz(u * 14, c.V * 6, c.s + 24); c.H += .0030 * (np.abs(st - .5) - .25) * bite; c.C *= (.95 + .10 * st * bite)[..., None]; c.C = mix(C, c.C, m); c.H = H * (1 - m) + c.H * m; c.R[:] = R * (1 - m) + c.R * m
    burn(c)


def endgrain(c):
    """The sawn end of a trunk: rings, drying cracks, a rim of bark."""
    r = c.p['r']; x, y = c.U - r, c.V - r; rad = np.hypot(x, y) * (1 + .10 * (c.n(5, 5, 1) - .5)); an = np.arctan2(y, x); ring = .5 + .5 * np.sin((rad + .004 * c.n(12, 12, 2)) * 2 * math.pi / .0135); cr = ss(np.abs(2 * nz(an * 1.5, rad * 2, c.s) - 1), .06, .012) * ss(rad, .12 * r, .5 * r); f = c.n(70, 70, 3)
    c.C = np.array([.55, .44, .31], np.float32) * (.60 + .22 * ring + .32 * f)[..., None]; c.C = mix(c.C, c.C.mean(-1, keepdims=True) * np.array([1.02, 1., .94], np.float32), .45); c.C *= (1 - .78 * cr)[..., None]; c.H = .0014 * ring - .007 * cr + .001 * f; c.R[:] = .86
    if not c.p.get('pale'): b = ss(rad, r * .82, r * .86); c.C = mix(c.C, np.array([.20, .16, .125], np.float32) * (.6 + .7 * f)[..., None], b)


def burn(c):
    b = c.p.get('burnt')
    if not b: return
    v0, v1 = b; m = ss(c.V + (c.n(9, 5, 31) - .5) * .12, v0 - .05, v0 + .05) * ss(c.V + (c.n(9, 5, 32) - .5) * .12, v1 + .05, v1 - .05)
    cell = np.abs(2 * nz(c.U * 15, c.V * 13, c.s + 33) - 1); f = ss(cell, .02, .28); ash = ss(c.n(14, 14, 34) + .35 * c.N[..., 2], .72, 1.05)
    ch = mix(np.full(c.C.shape, .055, np.float32) * (.6 + .9 * f)[..., None], np.array([.47, .455, .43]) * (.7 + .5 * c.n(50, 50, 35))[..., None], ash * .8)
    c.C = mix(c.C, ch, m); c.H = c.H * (1 - m) + m * (-.006 * (1 - f)); c.R[:] = c.R * (1 - m) + m * (.62 + .3 * ash)


def iron(c, base=(.235, .222, .210), rust=None):
    p = c.p; rust = p.get('rust', .5) if rust is None else rust
    d = pick(c, 'acg-metal054a', 700); ham = sm(c.U * 26, c.V * 26, c.s); fine = c.n(34, 34, 1)
    c.C = np.array(base, np.float32) * (d * (.72 + .30 * ham + .28 * fine))[..., None]; c.H = .0022 * (ham - .5) + .0006 * (fine - .5)
    c.M[:] = .92; c.R[:] = .50 + .16 * (fine - .5) + .10 * ham
    m = ss(c.n(7, 7, 3) * .62 + c.n(28, 28, 4) * .38 + (.8 - c.ao) * .35, .86 - .55 * rust, 1.02 - .5 * rust); g = c.n(50, 50, 5)
    rc = mix(np.array([.235, .135, .085]) * np.ones_like(c.C), np.array([.47, .265, .135]), g * ss(c.n(16, 16, 6), .3, .9))
    c.C = mix(c.C, rc * (.75 + .4 * fine)[..., None], m); c.M[:] *= 1 - .85 * m; c.R[:] = c.R * (1 - m) + m * (.86 + .1 * (g - .5)); c.H += m * .0016 * (g - .35)
    if 'edges' in p:
        e = np.min([np.abs(c.U - q) for q in p['edges']], 0); em = ss(e, .010, .001) * ss(c.n(18, 12, 7), .42, .8); c.C = mix(c.C, np.array([.50, .485, .46]), em * .6); c.R[:] -= em * .15; c.M[:] = np.maximum(c.M, em * .8)


def steel(c): iron(c, (.50, .495, .485), c.p.get('rust', .28)); c.R[:] = np.clip(c.R - .10, .22, 1)


def brass(c):
    col = pick(c, 'acg-metal008', 420)[..., None]; f = c.n(22, 22, 1); ham = sm(c.U * 30, c.V * 30, c.s)
    c.C = np.array([.50, .375, .215], np.float32) * (.55 + .45 * col) * (.72 + .30 * ham + .25 * f)[..., None]; c.H = .0016 * (ham - .5); c.M[:] = .95; c.R[:] = .36 + .2 * f
    m = ss(c.n(8, 8, 3) + (.75 - c.ao) * .5, .66, .98); c.C = mix(c.C, np.array([.20, .185, .135]) * (.7 + .6 * f)[..., None], m * .85); c.M[:] *= 1 - .6 * m; c.R[:] += .35 * m
    v = ss(c.n(12, 12, 5) + (.7 - c.ao) * .6, .86, 1.0); c.C = mix(c.C, np.array([.30, .43, .36]), v * .6); c.M[:] *= 1 - .8 * v


def leather(c):
    p = c.p; ph = p.get('photo', 'acg-leather014'); lum = pick(c, ph, 620)
    tone = np.array(p.get('col', (.34, .225, .15)), np.float32); f = c.n(20, 20, 1); w = c.n(5, 5, 2); hm = pick(c, ph, 620, 'height')
    c.C = tone * (lum ** 1.2 * (.72 + .3 * f + .28 * w))[..., None]; c.H = .0014 * (hm - .5) + .0018 * (w - .5); c.R[:] = .60 + .18 * (f - .5)
    if 'edges' in p or p.get('strap'):
        E = p.get('edges') or [0, c.w]; e = np.min([np.abs(c.U - q) for q in E], 0); em = ss(e, .008, .001) * ss(c.n(14, 10, 4), .3, .75); c.C = mix(c.C, np.array([.55, .41, .285]), em * .6)
    for u, v in p.get('lace', ()): stitch(c, u, v, (.62, .55, .42))
    crease = ss(np.abs(2 * nz(c.U * 9, c.V * 9, c.s + 8) - 1), .06, .01) * ss(c.n(3, 3, 9), .45, .8); c.H -= .0015 * crease; c.C *= (1 - .4 * crease)[..., None]


def stitch(c, u=None, v=None, col=(.70, .62, .47), gap=.022, w=.0028):
    """A running stitch along a line of constant u or v; the cloth puckers under it."""
    d, t = (np.abs(c.U - u), c.V) if v is None else (np.abs(c.V - v), c.U); ph = np.mod(t / gap, 1)
    c.H -= .0018 * ss(d, .008, 0); m = ss(d, w * 1.5, w * .6) * ((ph > .14) & (ph < .74)); c.H += m * .0028; c.C = c.C * (1 - .28 * ss(d, .011, 0))[..., None]; c.C = mix(c.C, np.array(col), m * .85)


def fabric(c, base, asset, scale, contrast=.6, weave=.0008):
    slub = .5 * (sm(c.U * 95, c.V * 7, c.s) + sm(c.U * 7, c.V * 95, c.s + 2)); lum = pick(c, asset, scale) * (.90 + .20 * slub); f = c.n(3.2, 3.2, 1); g = c.n(20, 20, 2)
    c.C = np.array(base, np.float32) * ((1 - contrast + contrast * lum) * (.80 + .22 * f + .14 * g))[..., None]; c.H = weave * (lum - 1) + .0007 * (g - .5); c.R[:] = .93
    if 'disp' in c.isl:  # solved folds: the sheet minus its light mesh
        d = c.isl['disp']; NV, NU = d.shape; x = np.clip(c.U / c.w, 0, 1) * (NU - 1); y = np.clip(c.V / c.L, 0, 1) * (NV - 1)
        pad = np.pad(d, 1, 'edge'); x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int); fx, fy = x - x0, y - y0; fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
        g4 = lambda j, i: pad[np.clip(y0 + j + 1, 0, NV + 1), np.clip(x0 + i + 1, 0, NU + 1)]
        dh = (g4(0, 0) * (1 - fx) + g4(0, 1) * fx) * (1 - fy) + (g4(1, 0) * (1 - fx) + g4(1, 1) * fx) * fy; dh = blur(dh.astype(np.float32), 2); c.H += dh
        cav = np.clip((dh - blur(dh, 9)) / .0035, -1, 1); c.C *= (1 + .16 * cav)[..., None]


def cloth_marks(c):
    """Seams, hems, patches, watermarks, emblem, holes and frayed edges, from the island's parameters."""
    p = c.p; U, V, w, L = c.U, c.V, c.w, c.L
    for u in p.get('seams_u', ()):
        c.H += .0026 * (ss(np.abs(U - u), .017, .012)); stitch(c, u=u - .011); stitch(c, u=u + .011); c.C *= (1 - .22 * ss(np.abs(U - u), .02, 0))[..., None]
    for v in p.get('seams_v', ()):
        c.H += .0026 * (ss(np.abs(V - v), .017, .012)); stitch(c, v=v - .011); stitch(c, v=v + .011); c.C *= (1 - .22 * ss(np.abs(V - v), .02, 0))[..., None]
    hem = p.get('hem', '')
    for s, d in (('l', U), ('r', w - U), ('b', V), ('t', L - V)):
        if s in hem: c.H += .0022 * ss(d, .034, .030); stitch(c, **({'u': .028 if s == 'l' else w - .028} if s in 'lr' else {'v': .028 if s == 'b' else L - .028})); c.C *= (1 - .15 * ss(np.abs(d - .034), .008, 0))[..., None]
    for k, (pu, pv, pw, ph, ang, col) in enumerate(p.get('patches', ())):
        a, b = math.cos(ang), math.sin(ang); x, y = (U - pu) * a + (V - pv) * b, -(U - pu) * b + (V - pv) * a; wob = (c.n(14, 14, 40 + k) - .5) * .014
        d = np.maximum(np.abs(x) - pw / 2, np.abs(y) - ph / 2) + wob; m = ss(d, .002, -.002); q = pick(c, 'acg-fabric031', 900, x=x, y=y)
        c.C = mix(c.C, np.array(col) * ((.55 + .45 * q) * (.72 + .5 * c.n(9, 9, 50 + k)))[..., None], m); c.H += m * .0032 + .0022 * m * (c.n(7, 7, 60 + k) - .5)
        t = np.where(np.abs(np.abs(x) - pw / 2) < np.abs(np.abs(y) - ph / 2), y, x); st = ss(np.abs(d + .001), .011, .008) * (np.mod(t / .021, 1) < .22); c.C = mix(c.C, np.array([.80, .73, .58]), st * .9); c.H += st * .003
        c.C *= (1 - .35 * ss(np.abs(d - .004), .007, 0))[..., None]
    k = p.get('stain', .5)
    if k:  # watermarks with a darker rim, then yellowing
        for q in (0, 1):
            f = c.n(1.7 + q, 1.7 + q, 70 + q); lv = .62 - .1 * q; body = ss(f, lv, lv + .03); rim = np.exp(-((f - lv - .015) / .022) ** 2); c.C *= (1 - k * (.17 * body + .30 * rim))[..., None]; c.C[..., 2] *= 1 - k * .06 * body
    e = p.get('emblem')
    if e:
        cu, cv, r, col, turn = e; a, b = math.cos(turn), math.sin(turn); x, y = (U - cu) / r, (V - cv) / r; em = emblem(x * a + y * b, -x * b + y * a, 1 / (c.D * r))
        wear = ss(c.n(9, 9, 80) * .6 + c.n(40, 40, 81) * .4, .20, .46); lum = c.C.mean(-1, keepdims=True) / max(.05, float(c.C.mean())); col2 = p.get('flame', (.72, .47, .14))
        c.C = mix(c.C, np.array(col) * lum, em['all'] * wear * .90); c.C = mix(c.C, np.array(col2) * lum, em['flame'] * wear * .9); c.R[:] -= .05 * em['all']
        rr = np.hypot(x, y); ring = np.clip(.5 - (np.abs(rr - 1.02) - .018) * c.D * r, 0, 1); c.C = mix(c.C, np.array(col) * lum, ring * wear * .85)
    fr = p.get('fray', '')
    if fr or p.get('holes') or p.get('tears'):
        d = np.full_like(U, 9.)
        for s, q in (('l', U), ('r', w - U), ('b', V), ('t', L - V)):
            if s in fr: d = np.minimum(d, q - p.get('bite', .05) * ss(c.n(3.5, 3.5, 90 + ord(s)), .35, 1.) * 1.3)
        for hu, hv, hr, hl in p.get('holes', ()): d = np.minimum(d, (np.hypot((U - hu) / hr, (V - hv) / (hr * hl)) - 1) * min(hr, hr * hl) + (c.n(8, 8, 95) - .5) * hr * 1.1)
        for tu, v0, v1 in p.get('tears', ()): t = np.clip((V - v0) / (v1 - v0), 0, 1); d = np.minimum(d, np.maximum(np.abs(U - tu - .014 * (c.n(3, 9, 94) - .5)) - .009 - .030 * (1 - t) * ss(c.n(9, 9, 93), .35, .9), V - v1))
        thread = np.maximum(sm(U * 150, V * 14, 96), sm(U * 14, V * 150, 97)); c.A[:] = (d + (thread - .55) * .020 > 0).astype(np.float32)
        c.C *= (1 - .32 * ss(d, .035, 0))[..., None]; c.H += .002 * ss(d, .02, 0) * (thread - .5)
    for bu, bv, br in p.get('blood', ()):
        f = np.hypot(U - bu, V - bv) / br + (c.n(6, 6, 99) - .5) * .9 + (c.n(26, 26, 98) - .5) * .25; m = ss(f, .92, .55); rim = ss(f, .92, .80) * ss(f, .62, .78)
        lum = c.C.mean(-1, keepdims=True) / max(.05, float(c.C.mean())); c.C = mix(c.C, np.array([.255, .080, .052]) * (.45 + .55 * lum), m * .88); c.C = mix(c.C, np.array([.13, .050, .038]), rim * .55); c.R[:] -= .12 * m


def canvas(c): fabric(c, c.p.get('col', (.60, .535, .425)), 'acg-fabric061', 3400, .5, .0011); cloth_marks(c)


def linen(c): fabric(c, c.p.get('col', (.71, .66, .565)), 'acg-fabric061', 3400, .4, .0009); cloth_marks(c)


def wool(c):
    fabric(c, c.p.get('col', (.36, .30, .25)), 'acg-fabric031', 820, .75, .0011); lum = c.C / np.array(c.p.get('col', (.36, .30, .25)))
    for v, h, col in c.p.get('bands', ()): m = ss(np.abs(c.V - v), h / 2 + .002, h / 2 - .002); c.C = mix(c.C, np.array(col) * lum, m)
    pill = ss(sm(c.U * 40, c.V * 40, 5), .86, .97); c.H += pill * .0012; c.C *= (1 + .16 * pill)[..., None]; cloth_marks(c)


def rope(c):
    """Three laid strands with stray fibres."""
    k = c.p.get('lay', 1.); per = c.w; a = c.U / per * 3 + c.V / (per * 1.15 * k) * 3 / 3; s = np.abs(np.sin(np.pi * a)); f = sm(c.U * 60 + c.V * 90, c.V * 30 - c.U * 80, c.s); g = c.n(18, 7, 1)
    c.H = .24 * c.p['r'] * (s ** .7 - .6) + .0007 * (f - .5); c.C = np.array(c.p.get('col', (.60, .485, .33)), np.float32) * ((.34 + .66 * s ** .8) * (.70 + .34 * f + .24 * g))[..., None]; c.R[:] = .94


def stone(c):
    p = c.p; tone = np.array(p.get('col', (.415, .40, .375)), np.float32) * c.rg.uniform(.78, 1.16) * (1 + c.rg.normal(0, .02, 3)); a, b, f = c.n(5, 5, 1), c.n(17, 17, 2), c.n(70, 70, 3)
    r = np.abs(2 * nz(c.U * 4, c.V * 4, c.s + 4) - 1); cr = ss(r, .045, .008); c.H = .012 * (a - .5) + .006 * (b - .5) + .0016 * (f - .5) - .007 * cr
    c.C = tone * ((.58 + .34 * a + .26 * b + .26 * f) * (1 - .55 * cr))[..., None]; lich = ss(c.n(8, 8, 6), .84, .95) * ss(c.N[..., 2], -.1, .5); c.C = mix(c.C, np.array([.55, .56, .45]) * (.7 + .4 * f)[..., None], lich * .6); c.R[:] = .88
    s = p.get('soot')
    if s is not None:  # the side that faces the fire, at the piece's centre
        q = -unit3(c.P * [1, 1, 0]); m = ss((q * c.N).sum(-1) + .35 * c.N[..., 2] + (b - .5) * .7, -.05, .75) * s; c.C = mix(c.C, np.array([.075, .068, .062]) * (.7 + .6 * f)[..., None], m * .9); c.R[:] += .05 * m


def unit3(a): return a / (np.linalg.norm(a, axis=-1, keepdims=True) + 1e-9)


def cells(U, V, size, seed, asp=1.9, jitter=.42):
    """Packed grains: height of the nearest jittered ellipsoid and a random value per grain."""
    x, y = U / size, V / size; X, Y = np.floor(x), np.floor(y); best, val = np.zeros_like(U), np.zeros_like(U); R = _c.setdefault('rand', np.random.default_rng(3).random((256, 256, 4)).astype(np.float32))
    for j in (-1, 0, 1):
        for i in (-1, 0, 1):
            r = R[(Y + j + int(seed)).astype(int) % 256, (X + i + int(seed) * 3).astype(int) % 256]; dx, dy = x - X - i - .5 - (r[..., 0] - .5) * jitter * 2, y - Y - j - .5 - (r[..., 1] - .5) * jitter * 2
            a = r[..., 2] * math.pi; u, v = dx * np.cos(a) + dy * np.sin(a), -dx * np.sin(a) + dy * np.cos(a); h = np.sqrt(np.clip(1 - (u / .72) ** 2 - (v * asp / .72) ** 2, 0, 1)) * (.7 + .3 * r[..., 3]); t = h > best; best = np.where(t, h, best); val = np.where(t, r[..., 3], val)
    return best, val


def grain(c):
    h1, v1 = cells(c.U, c.V, .0145, c.isl['id']); h2, v2 = cells(c.U + .3, c.V + .1, .012, c.isl['id'] + 9); t = h1 > .12; h, v = np.where(t, h1, h2 * .4), np.where(t, v1, v2)
    c.H = .0065 * h; c.C = np.array(c.p.get('col', (.70, .52, .28)), np.float32) * ((.30 + .72 * h) * (.74 + .5 * v))[..., None]; c.C *= (.85 + .25 * c.n(6, 6, 1))[..., None]; c.R[:] = .72


def straw(c):
    """Loose straws drawn one by one; alpha where the fringe thins out."""
    c.C[:] = np.array([.20, .155, .085]); c.H[:] = 0; n = int(c.w * c.L * c.p.get('n', 1500)); D = c.D; h, w = c.U.shape; A = np.zeros_like(c.U)
    for k in range(n):
        u, v, a, L = c.rg.uniform(0, c.w), c.rg.uniform(0, c.L), c.rg.normal(c.p.get('ang', 0), c.p.get('spread', .9)), c.rg.uniform(.07, .20); r = c.rg.uniform(.0028, .0052); ca, sa = math.cos(a), math.sin(a)
        ex, ey = abs(ca) * L / 2 + r, abs(sa) * L / 2 + r; x0, x1 = int(max(0, (u - ex) * D + PAD)), int(min(w, (u + ex) * D + PAD + 2)); y0, y1 = int(max(0, (v - ey) * D + PAD)), int(min(h, (v + ey) * D + PAD + 2))
        if x1 <= x0 or y1 <= y0: continue
        x, y = c.U[y0:y1, x0:x1] - u, c.V[y0:y1, x0:x1] - v; s, t = x * ca + y * sa, -x * sa + y * ca; t = t - .012 * (s / L) ** 2 * 4 * c.rg.uniform(-1, 1); m = (np.abs(s) < L / 2) & (np.abs(t) < r)
        z = .012 * k / n + .003 * np.sqrt(np.clip(1 - (t / r) ** 2, 0, 1)); col = np.array([.74, .60, .335]) * c.rg.uniform(.55, 1.14) * (1 + c.rg.normal(0, .04, 3)); c.C[y0:y1, x0:x1][m] = (col * (.62 + .42 * np.clip(1 - np.abs(t / r), 0, 1))[..., None])[m]; c.H[y0:y1, x0:x1][m] = z[m]; A[y0:y1, x0:x1][m] = 1
    d = np.minimum(np.minimum(c.U, c.w - c.U), np.minimum(c.V, c.L - c.V)) if c.p.get('fringe', True) else np.full_like(c.U, 1.)
    c.A[:] = np.where(d > .05 + .05 * c.n(5, 5, 2), 1, A); c.R[:] = .8


def ceramic(c):
    p = c.p; tone = np.array(p.get('col', (.47, .315, .215)), np.float32); f, g = c.n(8, 8, 1), c.n(45, 45, 2); lines = .5 + .5 * np.sin(c.V * 2 * math.pi / .011 + 3 * f); c.H = .0011 * lines + .002 * (f - .5); c.C = tone * (.68 + .26 * f + .18 * g + .10 * lines)[..., None]; c.R[:] = .74
    if 'glaze' in p: v0, v1, col = p['glaze']; m = ss(c.V + (sm(c.U * 9, c.V * 1.5, 7) - .5) * .06, v0 - .006, v0 + .004) * ss(c.V, v1 + .004, v1 - .004); c.C = mix(c.C, np.array(col) * (.62 + .5 * f + .12 * g)[..., None], m); c.R[:] = c.R * (1 - m) + .23 * m; c.H = c.H * (1 - .7 * m) + .0015 * m
    chip = ss(c.n(13, 13, 5) + .5 * (1 - c.ao), .97, 1.02); c.C = mix(c.C, tone * 1.3, chip)


def glass(c): f = c.n(9, 9, 1); c.C = np.array(c.p.get('col', (.12, .20, .14)), np.float32) * (.65 + .8 * f)[..., None]; c.H = .0015 * (f - .5); c.R[:] = .10 + .25 * ss(c.n(12, 12, 3) + .4 * (1 - c.ao), .7, 1)


def water(c): f = c.n(5, 5, 1); c.C = np.array(c.p.get('col', (.21, .145, .120)), np.float32) * (.8 + .4 * f)[..., None]; c.H = .0012 * (sm(c.U * 7, c.V * 7, 2) - .5); c.R[:] = .07


def horn(c): f, g = c.n(6, 14, 1), sm(c.U * 20, c.V * 60, c.s); c.C = np.array([.62, .45, .21], np.float32) * (.58 + .42 * f + .16 * g)[..., None]; c.H = .001 * f; c.R[:] = .30


def wax(c): f, g = c.n(8, 4, 1), sm(c.U * 28, c.V * 2.2, c.s); c.C = np.array([.80, .725, .555], np.float32) * (.76 + .2 * f + .16 * g)[..., None]; c.H = .006 * (g - .5); c.R[:] = .46


def ash(c):
    f, g = c.n(9, 9, 1), c.n(48, 48, 2); r = np.hypot(c.P[..., 0], c.P[..., 1]); hot = ss(r + (f - .5) * .20, .30, .08); c.C = mix(np.array([.165, .150, .135]) * np.ones_like(c.C), np.array([.47, .455, .43]), np.clip(hot * .75 + .7 * (f - .42), 0, 1)) * (.72 + .5 * g)[..., None]
    coal, v = cells(c.U, c.V, .032, 5, 1.25); m = ss(coal + .5 * (g - .5), .5, .62) * (v > .86); c.C = mix(c.C, np.full(3, .055), m * .9); c.H = .014 * (f - .5) + .005 * (g - .5) + m * .006; c.R[:] = .96
    e = ss(np.hypot(c.U - c.w / 2, c.V - c.L / 2) / (c.w / 2), .82, 1.); c.C = mix(c.C, np.array([.21, .17, .135]) * (.7 + .5 * g)[..., None], e)


def feather(c): a = np.abs(c.U - c.w / 2); b = .5 + .5 * np.sin((c.V + a * 1.3) * 2 * math.pi / .011); c.C = np.array(c.p.get('col', (.62, .57, .50)), np.float32) * (.68 + .30 * b + .22 * c.n(9, 9, 1))[..., None]; c.H = .001 * b; c.A[:] = (nz(c.U * 7 + c.V * 9, c.V * 5, c.s) > .06) | (a < c.w * .3); c.R[:] = .85


def leaf(c):
    """Bundled dried herbs."""
    c.C[:] = np.array([.17, .19, .11]); h, v = cells(c.U * 1.6, c.V * .8, .02, c.isl['id'], 2.6); c.C = np.array(c.p.get('col', (.36, .40, .22)), np.float32) * ((.35 + .75 * h) * (.7 + .6 * v))[..., None]; c.H = .006 * h; c.A[:] = (h > .02) | (c.V < c.L * .55); c.R[:] = .88


def painted(c):
    """Limewash and milk paint over boards laid along V: shields, the shrine. Flakes to the wood."""
    p = c.p; wood(c); c1, c2 = p['paint']; half = p.get('half'); f = c.n(4, 4, 41); g = c.n(24, 24, 42)
    col = np.array(c1, np.float32) * np.ones_like(c.C) if half is None else np.where((np.floor(half(c.U, c.V)) % 2 == 0)[..., None], np.array(c1, np.float32), np.array(c2, np.float32)); lum = c.C.mean(-1, keepdims=True); col = col * (.62 + .22 * f + .20 * g)[..., None] * (.72 + .28 * lum / lum.mean())
    e = p.get('emblem'); m = np.ones_like(c.U)
    if e: cu, cv, r, ec, t = e; x, y = (c.U - cu) / r, (c.V - cv) / r; em = emblem(x * math.cos(t) + y * math.sin(t), y * math.cos(t) - x * math.sin(t), 1 / (c.D * r)); col = mix(col, np.array(ec) * (.75 + .3 * g)[..., None], em['all']); col = mix(col, np.array([.78, .52, .16]) * (.75 + .3 * g)[..., None], em['flame']); c.H += em['all'] * .0008
    flake = ss(c.n(7, 3, 43) * .5 + c.n(30, 9, 44) * .5 - .25 * (c.H < -.002), .20 + p.get('wear', .2), .27 + p.get('wear', .2)); c.C = mix(c.C, col, flake * m); c.H += flake * .0009; c.R[:] = c.R * (1 - flake) + flake * .66


def carved(c):
    """A panel with the emblem in relief: carved wood gilded once, or a bronze plate (p['plate'])."""
    (brass if c.p.get('plate') else wood)(c); cu, cv, r, _, _ = c.p['emblem']; x, y = (c.U - cu) / r, (c.V - cv) / r; em = emblem(x, y, 1.5 / (c.D * r)); R = np.hypot(x, y); ring = np.clip(1 - np.abs(R - 1.06) / .06, 0, 1) ** .5; h = np.maximum(em['h'], ring); a = np.maximum(em['all'], ring > .2)
    c.H += .010 * h - .003 * (R < 1.06); gild = ss(c.n(10, 10, 51) + .35 * h, .38, .6) * a; ground = (R < 1.06) * (1 - a)
    if c.p.get('plate'): c.C *= (1 - .62 * ground + .30 * a * h)[..., None]; c.R[:] += .25 * ground - .1 * a
    else: c.C *= (1 - .5 * ground)[..., None]; c.C = mix(c.C, np.array([.66, .475, .20]) * (.6 + .5 * h)[..., None], gild * .9); c.M[:] = gild * .85; c.R[:] = c.R * (1 - gild) + .36 * gild


KINDS = dict(wood=wood, pole=pole, staves=staves, fruit=fruit, bark=bark, iron=iron, steel=steel, brass=brass, leather=leather, canvas=canvas, linen=linen, wool=wool, rope=rope, stone=stone, grain=grain, straw=straw,
             ceramic=ceramic, glass=glass, water=water, endgrain=endgrain, wax=wax, horn=horn, ash=ash, feather=feather, leaf=leaf, painted=painted, carved=carved)
DIRTY = dict(mud=.05, splash=.30, dust=.35, moss=.25)  # defaults of the weathering every island gets last


def weathering(c, kit):
    p = {**DIRTY, **kit, **c.p}; z = c.P[..., 2] if 'level' not in p else p['level'](c.P); N, ao = c.N, c.ao
    for q in c.p.get('nails', ()):  # head, dark halo, and rust that runs down whatever way the part ended up
        u, v = q[:2]; r = q[2] if len(q) > 2 else .0085; j, i = int(np.clip((v + c.cap) * c.D + PAD, 0, c.U.shape[0] - 1)), int(np.clip(u * c.D + PAD, 0, c.U.shape[1] - 1)); P0 = c.P[j, i]; d = np.hypot(c.U - u, c.V - v)
        dz = P0[2] - c.P[..., 2]; hz = np.hypot(c.P[..., 0] - P0[0], c.P[..., 1] - P0[1]); ln = c.rg.uniform(.05, .15); run = np.exp(-(d - np.clip(dz, 0, None)).clip(0) / .004) * ss(dz, 0, .01) * ss(dz, ln, 0) * (hz < .1)
        st = np.maximum(ss(d, r * 2.8, r) * .7, run * .75) * (.6 + .5 * c.n(30, 30, 101)); c.C = mix(c.C, np.array([.27, .145, .085]), st); m = ss(d, r, r * .75); c.H -= .002 * ss(d, r * 1.7, r) ; c.H = c.H * (1 - m) + m * (.004 * np.sqrt(np.clip(1 - (d / r) ** 2, 0, 1))); c.C = mix(c.C, np.array([.20, .165, .14]), m); c.M[:] = np.maximum(c.M * (1 - m), m * .65); c.R[:] = c.R * (1 - m) + .62 * m
    cav = np.clip((c.H - blur(c.H, 4)) / .0022, -1, 1); c.C *= (1 + .20 * np.minimum(cav, 0) + .07 * np.maximum(cav, 0))[..., None]
    grime = 1 - ao ** 1.3; c.C *= (1 - .42 * grime)[..., None]; c.C = mix(c.C, np.array([.20, .165, .125]), np.clip(grime * .32 * ss(c.wn(7, 1), .2, .8), 0, 1))
    c.C *= (1 - p.get('damp', .30) * ss(z + (c.wn(3, 2) - .5) * .16, .20, -.02))[..., None]
    a, b, f = c.wn(4.5, 3), c.wn(17, 4), c.wn(48, 5); mc = mix(np.array([.215, .165, .115]) * np.ones_like(c.C), np.array([.375, .30, .215]), ss(z + (a - .5) * .1, p['mud'] * .3, p['mud'] + .10)) * (.72 + .30 * b + .26 * f)[..., None]
    film = p['dust'] * np.exp(-np.clip(z, 0, 9) / .30) * (.35 + .65 * ss(b * .6 + a * .4 + .25 * grime, .25, .75)); c.C = mix(c.C, mc, np.clip(film, 0, .85)); c.R[:] = c.R * (1 - film * .4) + .85 * film * .4; c.M[:] *= 1 - film * .5
    sp = ss(b * .55 + c.wn(30, 6) * .45, .60 + .36 * np.clip((z - p['mud']) / max(.01, p['splash']), 0, 1.2), .70 + .36 * np.clip((z - p['mud']) / max(.01, p['splash']), 0, 1.2)) * (p['splash'] > 0)
    m = np.clip(np.maximum(ss(p['mud'] + (a - .5) * .13 + (b - .5) * .05 - z, -.012, .022) if p['mud'] > 0 else 0, sp * .92), 0, 1); c.C = mix(c.C, mc, m * .95); c.H = c.H * (1 - .75 * m) + m * (.0022 + .0055 * b * (.5 + .5 * f)); wet = ss(z, p['mud'] * .8 + .02, 0); c.R[:] = c.R * (1 - m) + m * (.86 - .34 * wet + .1 * (f - .5)); c.M[:] *= 1 - m
    if p['moss']:
        ms = ss(c.wn(6, 7) * .55 + b * .25 + .30 * np.clip(N[..., 1] * .5 + .25, 0, 1) + .30 * grime + .12 * N[..., 2], 1.04 - .32 * p['moss'], 1.20 - .32 * p['moss']) * (1 - m); c.C = mix(c.C, mix(np.array([.125, .140, .065]) * np.ones_like(c.C), np.array([.265, .275, .135]), f), ms * .85); c.H += ms * .003 * f; c.R[:] = c.R * (1 - ms) + .95 * ms; c.M[:] *= 1 - ms


def fragments(p, W, H, grow=0.):
    """Rasterise triangles p[n, 3, 2+] in batches of one size: yields triangle, x, y and the weights of its second and third corner."""
    lo = np.maximum(np.floor(p[..., :2].min(1)).astype(int), 0); hi = np.minimum(np.ceil(p[..., :2].max(1)).astype(int) + 1, (W, H)); size = (hi - lo).max(1); a, b, c = p[:, 0], p[:, 1], p[:, 2]; den = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1]); ok = ((hi - lo) > 0).all(1) & (np.abs(den) > 1e-9)
    n0 = 0
    for n in (4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096):
        idx = np.nonzero(ok & (size > n0) & (size <= n))[0]; n0 = n; q = np.arange(n)
        for ch in np.array_split(idx, max(1, math.ceil(len(idx) * n * n / 3e5))) if len(idx) else ():
            X, Y = lo[ch, 0][:, None] + q, lo[ch, 1][:, None] + q; d = den[ch][:, None, None]; dx, dy = X - a[ch, 0][:, None], Y - a[ch, 1][:, None]; ab, ac = (b - a)[ch], (c - a)[ch]
            s = (dx[:, None, :] * ac[:, 1, None, None] - dy[:, :, None] * ac[:, 0, None, None]) / d; t = (dy[:, :, None] * ab[:, 0, None, None] - dx[:, None, :] * ab[:, 1, None, None]) / d; e = grow / np.maximum(2., np.sqrt(np.abs(d)))
            m = (s >= -e) & (t >= -e) & (s + t <= 1 + e) & (X[:, None, :] < W) & (Y[:, :, None] < H); k, y, x = np.nonzero(m); yield ch[k], X[k, x], Y[k, y], s[m], t[m]


def raster(kit, islands):
    """World position and normal of every texel, island by island."""
    ps = [q for l in kit.pieces.values() for q in l if not q['dup']]; n = np.cumsum([0] + [len(q['P']) for q in ps]); F = np.vstack([q['F'] + n[i] for i, q in enumerate(ps)]); A = [np.vstack([q[key] for q in ps]).astype(np.float32) for key in ('P', 'N')]
    uv = np.vstack([atlas_uv(q, islands[q['isl']]) for q in ps]) * ATLAS - .5; P, N, C = np.zeros((ATLAS, ATLAS, 3), np.float32), np.zeros((ATLAS, ATLAS, 3), np.float32), np.zeros((ATLAS, ATLAS), bool)
    for f, x, y, s, t in fragments(uv[F], ATLAS, ATLAS, .9):
        for D, V in zip((P, N), A): v = V[F[f]]; D[y, x] = v[:, 0] + s[:, None] * (v[:, 1] - v[:, 0]) + t[:, None] * (v[:, 2] - v[:, 0])
        C[y, x] = True
    for isl in islands:
        x, y, w, h = isl['rect']; r = (slice(y, y + h), slice(x, x + w)); p, n, c = P[r].copy(), N[r].copy(), C[r]; dilate((p, n), c); yield isl, p, unit3(n).astype(np.float32), c


def dilate(arrs, C):
    """Fill the uncovered texels of a small image from their neighbours."""
    C = C.copy()
    for _ in range(max(C.shape)):
        if C.all() or not C.any(): return
        for ax, s in ((0, 1), (0, -1), (1, 1), (1, -1)):
            R = np.roll(C, s, ax); sl = [slice(None)] * 2; sl[ax] = 0 if s == 1 else -1; R[tuple(sl)] = False; t = R & ~C
            for a in arrs: a[t] = np.roll(a, s, ax)[t]
            C |= t


def paint(kit, ao_path, defaults):
    """Compose the atlas; returns base colour + alpha, ORM and normal as uint8, bottom row first."""
    t0 = time.time(); S = ATLAS; col = np.zeros((S, S, 4), np.uint8); orm = np.full((S, S, 3), (255, 210, 0), np.uint8); nrm = np.full((S, S, 3), (128, 128, 255), np.uint8); col[..., :3] = (96, 80, 62); col[..., 3] = 255
    AO = np.load(ao_path) if ao_path and Path(ao_path).exists() else None
    for isl, P, N, cov in raster(kit, kit.islands):
        x, y, w, h = isl['rect']; ao = AO[y:y + h, x:x + w].astype(np.float32) if AO is not None else np.ones((h, w), np.float32)
        if AO is not None: ao = ao.copy(); dilate((ao,), cov)
        c = Ctx(isl, P, N, ao, cov); KINDS[isl['kind']](c); weathering(c, {**defaults, **PIECE.get(isl['piece'], {})}); c.C = c.C ** GAMMA
        H = c.H; gy, gx = np.gradient(H, 1 / c.D); n = np.stack([-gx * RELIEF, -gy * RELIEF, np.ones_like(H)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
        s = (slice(y, y + h), slice(x, x + w)); col[s][..., :3] = np.clip(c.C, .012, .97) * 255 + .5; col[s][..., 3] = c.A * 255; orm[s] = np.clip(np.stack([ao, c.R, c.M], -1), (0, .05, 0), 1) * 255 + .5; nrm[s] = (n * .5 + .5) * 255 + .5
    print(f'[paint] {kit.name}: {time.time() - t0:.0f} s, mean sRGB {(col[..., :3].reshape(-1, 3).mean(0) / 255).round(3)}', flush=True)
    return col, orm, nrm


PIECE = {}        # weathering overrides per piece, filled by the kits
GAMMA, RELIEF = 1.0, 1.0


def save_maps(name, maps):
    """8-bit PNGs, row 0 on top."""
    TMP.mkdir(parents=True, exist_ok=True); out = []
    for key, a in zip(('color', 'orm', 'normal'), maps):
        f = TMP / f'{name}_{key}.png'; out.append(f)
        if bpy:
            S = a.shape[0]; im = bpy.data.images.new(f'{name}_{key}', S, S, alpha=a.shape[2] == 4); q = np.ones((S, S, 4), np.float32); q[..., :a.shape[2]] = a / np.float32(255); im.alpha_mode = 'CHANNEL_PACKED'
            if key != 'color': im.colorspace_settings.name = 'Non-Color'
            im.pixels.foreach_set(q.ravel()); im.filepath_raw = str(f); im.file_format = 'PNG'; im.save(); bpy.data.images.remove(im)
        else:
            from PIL import Image
            Image.fromarray(a[::-1]).save(f)
    return out


# ------------------------------------------------------------------ Blender: bake, export, render


def gpu():
    s = bpy.context.scene; s.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('OPTIX', 'CUDA'):
        try:
            pr.compute_device_type = kind; pr.get_devices()
            if any(d.type == kind for d in pr.devices) and '--cpu' not in sys.argv:
                for d in pr.devices: d.use = d.type == kind
                s.cycles.device = 'GPU'; return kind
        except TypeError: pass
    return 'CPU'


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    w = bpy.data.worlds.new('World'); bpy.context.scene.world = w; return bpy.context.scene


def mesh(name, patches, islands, mats, offset=(0, 0, 0)):
    """One object, `kit` faces first, custom normals, atlas UVs."""
    P, N, UV, F, I, n = [], [], [], [], [], 0
    for q in patches:
        P.append(q['P'] + offset); N.append(q['N']); UV.append(atlas_uv(q, islands[q['isl']])); F.append(q['F'] + n); I.append(np.full(len(q['F']), int(q['cloth']))); n += len(q['P'])
    P, N, UV, F, I = np.vstack(P), np.vstack(N), np.vstack(UV), np.vstack(F), np.concatenate(I); me = bpy.data.meshes.new(name); me.vertices.add(len(P)); me.vertices.foreach_set('co', P.astype(np.float32).ravel())
    me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.astype(np.int32).ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 3, dtype=np.int32)); me.update(calc_edges=True)
    me.uv_layers.new(name='UVMap').data.foreach_set('uv', UV[F.ravel()].astype(np.float32).ravel()); used = sorted(set(I))
    for m in used: me.materials.append(mats[m])
    me.polygons.foreach_set('material_index', np.array([used.index(i) for i in I], np.int32)); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); me.normals_split_custom_set_from_vertices(N.astype(np.float32)); me.validate(verbose=False)
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob


def grid(names, cols=6, gap=3.2): return {n: np.array([(i % cols) * gap, -(i // cols) * gap, 0.]) for i, n in enumerate(names)}


def bake_ao(kit, samples=96):
    s = clear(); print('[bake] device', gpu(), flush=True); s.world.light_settings.distance = .45; off = grid(kit.pieces, 8, 4.)
    mat = bpy.data.materials.new('bake'); mat.use_nodes = True; im = bpy.data.images.new('ao', ATLAS, ATLAS, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; t = mat.node_tree.nodes.new('ShaderNodeTexImage'); t.image = im; mat.node_tree.nodes.active = t; obs = []
    for dup in (False, True):
        ps = [{**q, 'P': q['P'] + off[n]} for n, l in kit.pieces.items() for q in l if q['dup'] == dup]
        if ps: obs.append(mesh('dup' if dup else 'target', ps, kit.islands, [mat, mat]))
    P = 60.; g = bpy.data.meshes.new('ground'); g.from_pydata([(-P, -P, -.012), (P, -P, -.012), (P, P, -.012), (-P, P, -.012)], [], [(0, 1, 2, 3)]); bpy.context.scene.collection.objects.link(bpy.data.objects.new('ground', g))
    s.cycles.samples = samples; s.cycles.use_denoising = False; bpy.ops.object.select_all(action='DESELECT'); obs[0].select_set(True); bpy.context.view_layer.objects.active = obs[0]; t0 = time.time(); bpy.ops.object.bake(type='AO', margin=PAD, margin_type='EXTEND')
    a = np.empty(ATLAS * ATLAS * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(ATLAS, ATLAS, 4)[..., 0]; SRC.mkdir(parents=True, exist_ok=True); np.save(SRC / f'{kit.name}_ao.npy', a.astype(np.float16)); print(f'[bake] AO {time.time() - t0:.0f} s, mean {a.mean():.2f}', flush=True)


def final_materials(maps):
    ims = [bpy.data.images.load(str(f)) for f in maps]
    for im in ims[1:]: im.colorspace_settings.name = 'Non-Color'
    ims[0].alpha_mode = 'CHANNEL_PACKED'; mats = []
    g = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree'); g.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')  # where the exporter reads occlusion
    for name in ('kit', 'kit_cloth'):
        m = bpy.data.materials.new(name); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']; t = []
        for im in ims: q = n.new('ShaderNodeTexImage'); q.image = im; t.append(q)
        l.new(t[0].outputs['Color'], b.inputs['Base Color']); sep = n.new('ShaderNodeSeparateColor'); l.new(t[1].outputs['Color'], sep.inputs['Color']); l.new(sep.outputs['Green'], b.inputs['Roughness']); l.new(sep.outputs['Blue'], b.inputs['Metallic'])
        o = n.new('ShaderNodeGroup'); o.node_tree = g; l.new(sep.outputs['Red'], o.inputs['Occlusion']); nm = n.new('ShaderNodeNormalMap'); l.new(t[2].outputs['Color'], nm.inputs['Color']); l.new(nm.outputs['Normal'], b.inputs['Normal']); m.use_backface_culling = name == 'kit'
        if name == 'kit_cloth': cut = n.new('ShaderNodeMath'); cut.operation = 'GREATER_THAN'; cut.inputs[1].default_value = .5; l.new(t[0].outputs['Alpha'], cut.inputs[0]); l.new(cut.outputs[0], b.inputs['Alpha'])
        mats.append(m)
    return mats


def clay():
    m = bpy.data.materials.new('clay'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.42, .40, .37, 1); b.inputs['Roughness'].default_value = .7; return [m, m]


def export(k0, k1, maps, two=2000):
    """Root nodes at the origin with identity transforms; materials `kit` and `kit_cloth`; then KTX2 + meshopt."""
    clear(); mats = final_materials(maps); OUT.mkdir(parents=True, exist_ok=True); path = OUT / f'{k0.name}.glb'; raw = TMP / f'{k0.name}_raw.glb'
    for n, ps in k0.pieces.items():
        mesh(n, ps, k0.islands, mats)
        if tris(ps) > two: mesh(f'{n}_lod1', k1.pieces[n], k0.islands, mats)
    bpy.ops.export_scene.gltf(filepath=str(raw), export_format='GLB', export_yup=True, export_apply=False, export_tangents=False, export_cameras=False, export_lights=False, export_image_format='AUTO', export_animations=False)
    subprocess.run(['node', 'tools/optimize-glb.mjs', str(raw), str(path), f'--normal-size={NORMAL}'], cwd=ROOT, check=True); check(path, k0, k1, two)


NORMAL = 1024


def check(path, k0, k1, two):
    """The delivered GLB: names, materials, triangle budgets, size; node transforms of the raw export."""
    def head(f):
        b = f.read_bytes(); return json.loads(b[20:20 + int.from_bytes(b[12:16], 'little')])
    want = {n for n in k0.pieces} | {f'{n}_lod1' for n, ps in k0.pieces.items() if tris(ps) > two}
    raw, j = head(TMP / f'{k0.name}_raw.glb'), head(path)
    for g in (raw, j): assert {g['nodes'][i]['name'] for i in g['scenes'][0]['nodes']} == want, 'root nodes differ from the pieces'; assert {m['name'] for m in g['materials']} <= {'kit', 'kit_cloth'}
    assert not any(k in n for n in raw['nodes'] for k in ('translation', 'rotation', 'scale', 'matrix')), 'a piece is not at the origin'
    cl = next((m for m in j['materials'] if m['name'] == 'kit_cloth'), None); assert cl is None or (cl.get('doubleSided') and cl.get('alphaMode') == 'MASK'), cl
    size = path.stat().st_size; print(f'[check] {path.name}: {len(want)} nodes, {len(j["images"])} textures, {size / 1e6:.2f} MB', flush=True); assert size <= 6e6, 'over 6 MB'


def look(ob, target): from mathutils import Vector; ob.rotation_euler = (Vector(target) - ob.location).to_track_quat('-Z', 'Y').to_euler()


def studio(ground=(.23, .215, .20), key=3.2):
    """Neutral light: soft sky, one large key from the upper left, a weak rim."""
    s = bpy.context.scene; w = s.world; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.80, .85, .92, 1); bg.inputs[1].default_value = .55
    for nm, rx, rz, e, ang in (('key', 48, -38, key, 6), ('rim', 62, 150, .9, 12)):
        l = bpy.data.lights.new(nm, 'SUN'); l.energy = e; l.angle = math.radians(ang); l.color = (1, .965, .92) if nm == 'key' else (.86, .92, 1); o = bpy.data.objects.new(nm, l); o.rotation_euler = (math.radians(rx), 0, math.radians(rz)); s.collection.objects.link(o)
    g = bpy.data.meshes.new('floor'); P = 80; g.from_pydata([(-P, -P, 0), (P, -P, 0), (P, P, 0), (-P, P, 0)], [], [(0, 1, 2, 3)]); m = bpy.data.materials.new('floor'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*ground, 1); b.inputs['Roughness'].default_value = .95; g.materials.append(m); s.collection.objects.link(bpy.data.objects.new('floor', g))
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.view_settings.exposure = .35


def shoot(path, at, dist, yaw=-35, pitch=28, size=(1280, 960), samples=48, lens=70, ortho=None, quality=88):
    s = bpy.context.scene; cam = s.camera
    if cam is None: cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); s.collection.objects.link(cam); s.camera = cam
    a, b = math.radians(yaw), math.radians(pitch); cam.location = (at[0] + dist * math.sin(a) * math.cos(b), at[1] - dist * math.cos(a) * math.cos(b), at[2] + dist * math.sin(b)); look(cam, at); cam.data.lens = lens; cam.data.clip_end = 300
    cam.data.type = 'ORTHO' if ortho else 'PERSP'
    if ortho: cam.data.ortho_scale = ortho
    s.render.resolution_x, s.render.resolution_y = size; s.render.resolution_percentage = 100; s.cycles.samples = samples; s.cycles.use_denoising = True; s.cycles.max_bounces = 4; s.render.image_settings.file_format = 'JPEG'; s.render.image_settings.quality = quality; s.render.filepath = str(path); t = time.time(); bpy.ops.render.render(write_still=True); print(f'[render] {Path(path).name} {time.time() - t:.0f} s', flush=True)


def sheet(kit, path, mats, names=None, width=9.5, gap=.28, size=1800, yaw=-28, pitch=34, samples=40):
    """Contact sheet: every piece at one scale, in rows that run across the picture."""
    names = list(names or kit.pieces); a = math.radians(yaw); R = np.array([[math.cos(a), math.sin(a), 0], [-math.sin(a), math.cos(a), 0], [0, 0, 1]]); rows, x = [[]], 0.
    for n in names:
        q = np.vstack([p['P'] for p in kit.pieces[n]]) @ R.T; lo, hi = q.min(0), q.max(0)
        if rows[-1] and x + hi[0] - lo[0] > width: rows.append([]); x = 0.
        rows[-1].append((n, lo, hi, x)); x += hi[0] - lo[0] + gap
    sp, cp = math.sin(math.radians(pitch)), math.cos(math.radians(pitch)); y, obs, top = 0., [], None
    for r in rows:
        deep = max(max(hi[1] - lo[1] for _, lo, hi, _ in r), max(((hi[1] - lo[1]) * sp + (hi[2]) * cp) / sp for _, lo, hi, _ in r)); w = max(hi[0] - lo[0] + x0 for _, lo, hi, x0 in r)
        for n, lo, hi, x0 in r: obs.append(mesh('s_' + n, kit.pieces[n], kit.islands, mats, np.array([x0 - lo[0] + (width - w) / 2, y - deep - lo[1], 0]) @ R))
        y -= deep + gap
    h = -y * sp; shoot(path, np.array([width / 2, y / 2, 0]) @ R, 40, yaw, pitch, (size, round(size * (h + .3) / (width + .5))), samples, ortho=max(width + .5, h + .3))
    for o in obs: bpy.data.objects.remove(o)


# ------------------------------------------------------------------ cloth: position-based dynamics on a grid (numpy)


class Solids(Kit):
    """Built with the same calls as a piece, it keeps only what cloth can rest on: boxes for boards, capsules for poles."""

    def __init__(self):
        super().__init__('solids'); self.caps, self.boxes = [], []

    def board(self, L, W, T, M=None, *a, **p): self.boxes.append((self.M @ (np.eye(4) if M is None else M), np.array([L, W, T]) / 2))

    def tube(self, path, r, *a, **p):
        q = apply(self.M, path); r = np.broadcast_to(np.asarray(r, float), len(q)); self.caps += [(q[k], q[k + 1], max(r[k], r[k + 1])) for k in range(len(q) - 1)]

    def bar(self, path, W, T, *a, **p): self.tube(path, np.minimum(np.max(W), np.max(T)) / 2 + .004)

    def lathe(self, *a, **p): pass

    disc = blade = surf = hoop = stud = patch = lathe


def sim(name, P0, pins, solids=None, secs=1.6, rest=None, faces=None, bend=.06, slack=0., self_col=False, ground=0., gap=.007, damp=1.6, mounds=(), drive=None, grip=.5, hz=600, wind=(0, 0, 0)):
    """Drop the sheet P0[NV, NU, 3] until it settles. rest = flat size (w, h), else the lengths of P0; slack = extra cloth;
    pins stay put or follow drive(t in 0..1); mounds are height grids (as mound() makes them). Saves the last pose."""
    t0 = time.time(); P0 = np.asarray(P0, np.float32); NV, NU = P0.shape[:2]; x = P0.reshape(-1, 3).copy(); idx = np.arange(NV * NU).reshape(NV, NU); pin = np.asarray(pins).ravel(); w = (~pin).astype(np.float32); F = np.ones((NV - 1, NU - 1), bool) if faces is None else faces
    he = np.zeros((NV, NU - 1), bool); he[:-1] |= F; he[1:] |= F; ve = np.zeros((NV - 1, NU), bool); ve[:, :-1] |= F; ve[:, 1:] |= F; sets = []; jj, ii = np.meshgrid(np.arange(NV), np.arange(NU), indexing='ij')
    def add(a, b, keep, colour, k):
        for c in (0, 1):
            m = keep & (colour == c); A, B = a[m], b[m]
            if rest is None: L = np.linalg.norm(P0.reshape(-1, 3)[A] - P0.reshape(-1, 3)[B], axis=1)
            else: L = np.hypot((A % NU - B % NU) * rest[0] / (NU - 1), (A // NU - B // NU) * rest[1] / (NV - 1))
            s = w[A] + w[B]; ok = s > 0; A, B, L, s = A[ok], B[ok], L[ok], s[ok]; sets.append((A, B, (L * (1 + slack)).astype(np.float32), (w[A] / s)[:, None], (w[B] / s)[:, None], k))
    add(idx[:, :-1], idx[:, 1:], he, ii[:, :-1] % 2, 1.); add(idx[:-1], idx[1:], ve, jj[:-1] % 2, 1.); add(idx[:-1, :-1], idx[1:, 1:], F, jj[:-1, :-1] % 2, .35); add(idx[:-1, 1:], idx[1:, :-1], F, jj[:-1, 1:] % 2, .35)
    for q in (2, 5): add(idx[:, :-q], idx[:, q:], np.logical_and.reduce([he[:, k:NU - q + k] for k in range(q)]), ii[:, :-q] // q % 2, bend if q == 2 else bend * .35); add(idx[:-q], idx[q:], np.logical_and.reduce([ve[k:NV - q + k] for k in range(q)]), jj[:-q] // q % 2, bend if q == 2 else bend * .35)
    caps = solids.caps if solids else []; boxes = solids.boxes if solids else []; d = gap; v = np.zeros_like(x); dt = 1 / hz; steps = int(secs * hz); near = None; space = float(np.linalg.norm(P0[0, 1] - P0[0, 0])) if rest is None else rest[0] / (NU - 1); g = np.array([wind[0], wind[1], wind[2] - 9.8], np.float32); start = x[pin].copy(); thick = min(.012, space * .8)
    for n in range(steps):
        prev = x.copy(); v += g * dt; v *= math.exp(-damp * dt); np.clip(v, -4, 4, v); x += v * dt * w[:, None]
        if drive is not None: x[pin] = drive(min(1., n / (.6 * steps)), start)
        for it in range(2):
            for A, B, L, wa, wb, k in sets:
                e = x[B] - x[A]; l = np.sqrt((e * e).sum(1)) + 1e-9; c = (l - L) / l * k
                if k < .3: c = np.minimum(c, 0)  # bending only keeps folds open
                e *= c[:, None]; x[A] += e * wa; x[B] -= e * wb
        hit = np.zeros(len(x), bool)
        if (caps or boxes) and n % 40 == 0:  # broad phase
            near = [(c, np.nonzero(_seg(x, c)[0] < c[2] + .09)[0]) for c in caps], [(b, np.nonzero((np.abs((x - b[0][:3, 3]) @ b[0][:3, :3]) < b[1] + .09).all(1))[0]) for b in boxes]
        for c, i in near[0] if near else ():
            if len(i): l, q = _seg(x[i], c); m = l < c[2] + d; i, l, q = i[m], l[m], q[m]; x[i] += (q / (l[:, None] + 1e-9) * (c[2] + d - l)[:, None] * w[i, None]).astype(np.float32); hit[i] = True
        for b, i in near[1] if near else ():
            if len(i):
                R = b[0][:3, :3]; q = (x[i] - b[0][:3, 3]) @ R; o = np.abs(q) - b[1] - d; m = (o < 0).all(1); i, q, o = i[m], q[m], o[m]
                if len(i): a = o.argmax(1); r = np.arange(len(i)); push = np.zeros_like(q); push[r, a] = -o[r, a] * np.sign(q[r, a]); x[i] += (push @ R.T * w[i, None]).astype(np.float32); hit[i] = True
        floor = np.full(len(x), -9. if ground is None else ground + .006, np.float32)
        for h in mounds:
            u, t = (x[:, 0] - h[0, 0, 0]) / (h[0, -1, 0] - h[0, 0, 0]) * (h.shape[1] - 1), (x[:, 1] - h[0, 0, 1]) / (h[-1, 0, 1] - h[0, 0, 1]) * (h.shape[0] - 1); m = (u > 0) & (t > 0) & (u < h.shape[1] - 1.01) & (t < h.shape[0] - 1.01); floor[m] = np.maximum(floor[m], samp(h[..., 2], u[m], t[m]) + d)
        m = (x[:, 2] < floor) & ~pin; x[m, 2] = floor[m]; hit |= m
        if self_col:
            if n % 10 == 0: pairs = _close(x, thick * 1.8, NU)
            if len(pairs):
                A, B = pairs.T; e = x[B] - x[A]; l = np.sqrt((e * e).sum(1)) + 1e-9; c = np.minimum(l - thick, 0) / l * .4; e *= c[:, None]
                for k in range(3): x[:, k] += np.bincount(A, e[:, k], len(x)).astype(np.float32) - np.bincount(B, e[:, k], len(x)).astype(np.float32)
                x[pin] = prev[pin] if drive is None else x[pin]
        s = x - prev; s[hit] *= 1 - grip; x = prev + s; v = s / dt
    out = x.reshape(NV, NU, 3); assert np.isfinite(out).all(), f'{name}: the solver blew up'
    (SRC / 'sims').mkdir(parents=True, exist_ok=True); np.savez_compressed(SRC / 'sims' / f'{name}.npz', P=out); print(f'[sim] {name}: {NV}x{NU}, {time.time() - t0:.0f} s, z {out[..., 2].min():.2f}..{out[..., 2].max():.2f}, still moving {np.abs(v).mean():.3f}', flush=True); return out


def _seg(x, c):
    """Distance and offset from a capsule's axis."""
    a, b = c[0], c[1]; d = b - a; q = x - a; t = np.clip(q @ d / (d @ d + 1e-12), 0, 1); q = q - t[:, None] * d; return np.sqrt((q * q).sum(1)), q


def _close(x, r, NU):
    """Pairs of points nearer than r that are not neighbours in the sheet."""
    c = np.floor((x - x.min(0)) / r).astype(np.int64) + 1; n = c.max(0) + 2; key = c @ np.array([1, n[0], n[0] * n[1]]); o = np.argsort(key, kind='stable'); ks = key[o]; out = []
    for off in [(i, j, k) for k in (0, 1) for j in (-1, 0, 1) for i in (-1, 0, 1) if (k, j, i) >= (0, 0, 0)]:
        q = key + off[0] + off[1] * n[0] + off[2] * n[0] * n[1]; p = np.searchsorted(ks, q)
        for m in range(4):
            i = p + m; ok = (i < len(ks)); ok[ok] = ks[i[ok]] == q[ok]; a = np.nonzero(ok)[0]; out.append(np.stack([a, o[i[ok]]], 1))
    q = np.concatenate(out); a, b = q.T; dj, di = np.abs(a // NU - b // NU), np.abs(a % NU - b % NU); m = np.maximum(dj, di) > 2
    q = q[m]; e = x[q[:, 0]] - x[q[:, 1]]; return q[(e * e).sum(1) < r * r]


def solved(name, fallback=None):
    f = SRC / 'sims' / f'{name}.npz'
    if f.exists(): return np.load(f)['P'].astype(float)
    print(f'[sim] {name} missing: run the sims stage', flush=True); return np.asarray(fallback, float)


def turned(P, out):
    """Mirror the columns of a sheet if it faces away from `out`."""
    return P if np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)).sum((0, 1)) @ np.asarray(out, float) > 0 else P[:, ::-1]


# ------------------------------------------------------------------ command line


def main(name, fn, sims, defaults, shots):
    """<kit>.py [sims [names]] [bake] [paint] [export] [render [shots]] [clay [pieces]]; stages can be joined, `export+render`; no stage = everything."""
    a = [x for x in sys.argv[1:] if not x.startswith('--')]; todo = set(a[0].split('+') if a else 'sims table bake paint export render'.split()); rest = a[1:]
    if 'sims' in todo:
        for n, f in sims.items():
            if not rest or n in rest: f()
        if todo == {'sims'}: return
    k0, k1 = build(name, fn); TMP.mkdir(parents=True, exist_ok=True); maps = [TMP / f'{name}_{k}.png' for k in ('color', 'orm', 'normal')]
    if 'bake' in todo: bake_ao(k0)
    if 'paint' in todo: save_maps(name, paint(k0, SRC / f'{name}_ao.npy', defaults))
    centre(k0, k1)
    if 'table' in todo:
        t = table(k0, k1); (SRC / f'{name}_table.json').parent.mkdir(parents=True, exist_ok=True); (SRC / f'{name}_table.json').write_text(json.dumps(t, indent=1))
        for n, r in t.items(): print(f"{n:18s} {r['x']:5.2f} x {r['z']:5.2f}  h {r['y']:5.2f}  low {r['low']:5.2f}  centre {r['cx']:5.2f} {r['cy']:5.2f}  tris {r['tris']:5d}  lod1 {r['lod1']}")
    if 'export' in todo: export(k0, k1, maps)
    if todo & {'clay', 'render'}:
        clear(); gpu(); studio(); mats = clay() if 'clay' in todo else final_materials(maps); use = k1 if '--lod1' in sys.argv else k0; tag = 'clay' if 'clay' in todo else 'lod1' if use is k1 else 'final'
        for t in rest or ['sheet', *shots]:
            if t == 'sheet': sheet(use, TMP / f'{name}_{tag}_sheet.jpg', mats)
            elif t.startswith('row:'): ns = t[4:].split(','); sheet(use, TMP / f'{name}_{tag}_{ns[0]}_row.jpg', mats, ns, width=4.2)
            else:
                n, *o = t.split(':'); at, dist, yaw, pitch = shots.get(n, ((0, 0, .3), 4.2, -35, 28)); yaw = float(o[0]) if o else yaw; dist = float(o[1]) if len(o) > 1 else dist; pitch = float(o[2]) if len(o) > 2 else pitch
                ob = mesh('c_' + n, use.pieces[n], use.islands, mats); shoot(TMP / f'{name}_{tag}_{n}{"_" + o[0] if o else ""}.jpg', at, dist, yaw, pitch); bpy.data.objects.remove(ob)
