"""Sculpting with signed distances, NumPy only: muscles are ellipsoids and round cones that melt into each other.

glTF axes: +Y up, +Z forward, +X the figure's left. Every primitive belongs to a bone, so the same sculpt gives the surface, its
normals, its occlusion and its skin weights. Used by barghest.py.
"""
from concurrent.futures import ThreadPoolExecutor
import numpy as np

V = lambda *a: np.array(a, np.float32)
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def euler(pitch=0, yaw=0, roll=0):
    """Pitch about X (+ tips the nose down), yaw about Y, roll about Z, in degrees."""
    p, y, r = np.radians([pitch, yaw, roll]); c, s = np.cos, np.sin
    X = np.array([[1, 0, 0], [0, c(p), -s(p)], [0, s(p), c(p)]]); Y = np.array([[c(y), 0, s(y)], [0, 1, 0], [-s(y), 0, c(y)]]); Z = np.array([[c(r), -s(r), 0], [s(r), c(r), 0], [0, 0, 1]])
    return (Y @ X @ Z).astype(np.float32)


class Prim:
    def __init__(s, bone, box, fn, cut=False): s.bone, s.lo, s.hi, s.fn, s.cut = bone, box[0], box[1], fn, cut
    def __call__(s, P): return s.fn(P)


def ell(bone, c, r, R=None, cut=False):
    c, r = V(*c), V(*r); R = np.eye(3, dtype=np.float32) if R is None else R.astype(np.float32)
    h = np.abs(R) @ r
    def fn(P):
        q = (P - c) @ R / r; k0 = np.sqrt((q * q).sum(-1)); q /= r; k1 = np.sqrt((q * q).sum(-1))
        return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
    return Prim(bone, (c - h, c + h), fn, cut)


def cone(bone, a, b, ra, rb, flat=1., side=(1, 0, 0), cut=False):
    """Round cone from a to b; `flat` < 1 thins it along `side`."""
    a, b, e = V(*a), V(*b), unit(V(*side)); ab = b - a; L2 = float(ab @ ab); R = max(ra, rb)
    def fn(P):
        q = P - a
        if flat != 1: q = q + (1 / flat - 1) * (q @ e)[..., None] * e
        t = np.clip((q @ ab) / L2, 0, 1)
        return (np.linalg.norm(q - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)) * (1 if flat == 1 else .5 + .5 * flat)
    return Prim(bone, (np.minimum(a, b) - R, np.maximum(a, b) + R), fn, cut)


def mirror(p):
    M = V(-1, 1, 1); name = p.bone[:-1] + 'R' if p.bone.endswith('L') else p.bone
    return Prim(name, (V(-p.hi[0], p.lo[1], p.lo[2]), V(-p.lo[0], p.hi[1], p.hi[2])), lambda P: p.fn(P * M), p.cut)


def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k / 4
def smax(a, b, k): return -smin(-a, -b, k)


class Sculpt:
    """groups: [(name, k, joint, prims)]: a group melts with radius k and joins what came before with radius `joint`."""
    FAR = .25
    def __init__(s, groups): s.groups = groups

    def _block(s, P, reach=.1):
        lo, hi = P.min(0) - reach, P.max(0) + reach; near = lambda p: (p.lo < hi).all() and (p.hi > lo).all()
        d = np.full(len(P), s.FAR, np.float32)
        for _, k, joint, prims in s.groups:
            S = 0
            for p in prims:
                if not p.cut and near(p): S = S + np.exp(np.clip(-p(P) / k, -60, 60))
            if np.ndim(S): d = smin(d, np.minimum(-k * np.log(np.maximum(S, 1e-26)), s.FAR), joint)
        for *_, prims in s.groups:
            for p in prims:
                if p.cut and near(p): d = smax(d, -p(P), .006)
        return d

    def __call__(s, P, size=.09):
        """Distances, block by block, so that each point only meets the muscles around it."""
        P = np.asarray(P, np.float32); q = np.floor(P / size).astype(np.int64) + 512; key = (q[:, 0] << 20) | (q[:, 1] << 10) | q[:, 2]
        order = np.argsort(key, kind='stable'); cuts = np.flatnonzero(np.diff(key[order])) + 1; d = np.empty(len(P), np.float32)
        def run(i): d[i] = s._block(P[i])
        with ThreadPoolExecutor(8) as pool: list(pool.map(run, np.split(order, cuts)))
        return d

    def normal(s, P, h=.0025):
        P = np.asarray(P, np.float32); E = np.array([[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], np.float32)
        return unit(sum(e * s(P + e * h)[:, None] for e in E))

    def settle(s, P, N=None, steps=3, limit=.012):
        """Moves points onto the surface."""
        Q = np.asarray(P, np.float32).copy()
        for _ in range(steps): Q -= s.normal(Q) * np.clip(s(Q), -limit, limit)[:, None]
        return Q

    def occlusion(s, P, N, reach=.14, steps=5):
        a = np.zeros(len(P), np.float32); w = 1.
        for i in range(1, steps + 1):
            h = reach * (i / steps) ** 1.6; a += w * np.maximum(h - s(P + N * h), 0) / h; w *= .75
        return np.clip(1 - a / 2.4, 0, 1)

    def weights(s, P, bones, k=.018):
        """Skin weights by the muscles around each point."""
        W = np.zeros((len(P), len(bones)), np.float32); at = {b: i for i, b in enumerate(bones)}
        D = {}
        for *_, prims in s.groups:
            for p in prims:
                if not p.cut: D.setdefault(p.bone, []).append(p(P))
        m = np.min([np.min(v, 0) for v in D.values()], 0)
        for b, v in D.items(): W[:, at[b]] = np.sum([np.exp(np.clip(-(d - m) / k, -40, 0)) for d in v], 0)
        return W / W.sum(1, keepdims=True)


def surface(sculpt, lo, hi, h):
    """Surface nets on the half x >= 0, mirrored: vertices (N,3) and quads (M,4), outward."""
    lo, hi = np.array(lo, float), np.array(hi, float); lo[0] = -1.5 * h
    ax = [np.arange(l, u + h, h, np.float32) for l, u in zip(lo, hi)]; n = [len(a) for a in ax]
    D = np.full(n, sculpt.FAR, np.float32); B = 16
    for i in range(0, n[0], B):
        for j in range(0, n[1], B):
            for k in range(0, n[2], B):
                X = np.meshgrid(ax[0][i:i + B], ax[1][j:j + B], ax[2][k:k + B], indexing='ij'); p = np.stack(X, -1); half = np.linalg.norm(p[-1, -1, -1] - p[0, 0, 0]) / 2
                mid = sculpt._block((p[0, 0, 0] + p[-1, -1, -1])[None] / 2, .2)[0]
                D[i:i + B, j:j + B, k:k + B] = sculpt._block(p.reshape(-1, 3), .06).reshape(p.shape[:3]) if abs(mid) < half * 1.35 + .02 else mid
    neg = D < 0; c = [m - 1 for m in n]
    acc = np.zeros((*c, 3), np.float32); cnt = np.zeros(c, np.int16)
    corner = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    cut = lambda a, o: a[o[0]:o[0] + c[0], o[1]:o[1] + c[1], o[2]:o[2] + c[2]]
    for a in corner:
        for axis in range(3):
            if a[axis]: continue
            b = list(a); b[axis] = 1; da, db = cut(D, a), cut(D, b); x = (da < 0) != (db < 0)
            t = np.where(x, da / np.where(x, da - db, 1), 0)
            for q in range(3): acc[..., q] += np.where(x, a[q] + (t if q == axis else 0), 0)
            cnt += x
    cells = np.argwhere(cnt > 0); idx = np.full(c, -1, np.int64); idx[tuple(cells.T)] = np.arange(len(cells))
    P = (acc[tuple(cells.T)] / cnt[tuple(cells.T)][:, None] + cells) * h + np.array([a[0] for a in ax])
    F = []
    for axis in range(3):
        u, v = [(1, 2), (2, 0), (0, 1)][axis]; s0 = [slice(1, m - 1) for m in n]; s0[axis] = slice(0, n[axis] - 1); s1 = list(s0); s1[axis] = slice(1, n[axis])
        a, b = neg[tuple(s0)], neg[tuple(s1)]; e = np.argwhere(a != b); inside = a[tuple(e.T)]
        e[:, u] += 1; e[:, v] += 1; q = []
        for du, dv in ((-1, -1), (0, -1), (0, 0), (-1, 0)):
            w = e.copy(); w[:, u] += du; w[:, v] += dv; q.append(idx[tuple(w.T)])
        q = np.stack(q, 1); q[~inside] = q[~inside][:, ::-1]; F.append(q)
    F = np.concatenate(F); F = F[(F >= 0).all(1)]
    keep = P[F][:, :, 0].mean(1) > 0; F = F[keep]
    # the seam: vertices of the first positive column go to x = 0 and are shared by both halves
    mid = np.abs(P[:, 0]) < h * .75; P[mid, 0] = 0; F = F[~(mid[F].all(1))]
    used = np.unique(F); re = np.full(len(P), -1); re[used] = np.arange(len(used)); P, F = P[used], re[F]; mid = P[:, 0] == 0
    other = np.where(mid, np.arange(len(P)), len(P) + np.cumsum(~mid) - 1)
    return np.concatenate([P, P[~mid] * [-1, 1, 1]]), np.concatenate([F, other[F][:, ::-1]])
