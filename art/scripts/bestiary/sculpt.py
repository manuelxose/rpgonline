"""Volume sculpting for the bestiary: signed distance fields in NumPy, meshed with OpenVDB. No paid service, no external asset.

Axes are the game's: +X the figure's left, +Y up, +Z forward, one cell = 1. A creature is a list of Pieces (body, armour, cloth, weapon...),
each with its own voxel size. Every primitive names its material and its bone, so the same description gives surface, paint and skin weights.
"""
import numpy as np
import openvdb as vdb

F = np.float32
FAR = 1.0
COARSE = [1.]  # voxel multiplier: --draft sculpts at twice the voxel
CAPTAIN = [False]  # building the captain of the creature: better gear, more trophies
V = lambda *v: np.array(v, float)
unit = lambda v: np.asarray(v, float) / max(np.linalg.norm(v), 1e-9)


def rot(axis, deg):
    a = np.radians(deg); x, y, z = unit(axis); c, s = np.cos(a), np.sin(a); K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + s * K + (1 - c) * K @ K
def euler(x=0, y=0, z=0): return rot((0, 1, 0), y) @ rot((1, 0, 0), x) @ rot((0, 0, 1), z)


# ---------------------------------------------------------------- noise: tileable volumes, sampled trilinearly
def _band(seed, n=96, period=8.):
    w = np.fft.rfftn(np.random.default_rng(seed).standard_normal((n, n, n)))
    f = np.fft.fftfreq(n)[:, None, None] ** 2 + np.fft.fftfreq(n)[None, :, None] ** 2 + np.fft.rfftfreq(n)[None, None] ** 2
    w *= np.exp(-((np.sqrt(f) * period - 1) / .45) ** 2)
    v = np.fft.irfftn(w, s=(n, n, n)); return (v / v.std() * .45).astype(F)


def _cells(seed, n=96, m=12):
    """Distances to the nearest and second nearest feature point, in cell widths."""
    pts = np.random.default_rng(seed).random((m, m, m, 3)); g = (np.arange(n) + .5) * m / n
    p = np.stack(np.meshgrid(g, g, g, indexing='ij'), -1).astype(F); c = p.astype(int)
    a = np.full((n, n, n), 9., F); b = a.copy()
    for o in np.ndindex(3, 3, 3):
        q = c + np.array(o) - 1; w = q % m
        d = np.sqrt((((q + pts[w[..., 0], w[..., 1], w[..., 2]]) - p) ** 2).sum(-1)).astype(F)
        b = np.where(d < a, a, np.minimum(b, d)); a = np.minimum(a, d)
    return a, b


_VOL = {}
def _vol(name):
    if not _VOL:
        _VOL['n0'], _VOL['n1'] = _band(1), _band(2); _VOL['f1'], _VOL['f2'] = _cells(3)
    return _VOL[name]


def _tri(vol, q, wrap):
    i = np.floor(q).astype(np.int32); t = (q - i).astype(F); n = np.array(vol.shape, np.int32)
    j = i + 1
    if wrap: i %= n; j %= n
    else: i = np.clip(i, 0, n - 1); j = np.clip(j, 0, n - 1)
    flat = vol.ravel(); sx, sy = vol.shape[1] * vol.shape[2], vol.shape[2]
    x0, x1, y0, y1, z0, z1 = i[:, 0] * sx, j[:, 0] * sx, i[:, 1] * sy, j[:, 1] * sy, i[:, 2], j[:, 2]
    tx, ty, tz = t.T
    c00 = flat[x0 + y0 + z0] * (1 - tz) + flat[x0 + y0 + z1] * tz; c01 = flat[x0 + y1 + z0] * (1 - tz) + flat[x0 + y1 + z1] * tz
    c10 = flat[x1 + y0 + z0] * (1 - tz) + flat[x1 + y0 + z1] * tz; c11 = flat[x1 + y1 + z0] * (1 - tz) + flat[x1 + y1 + z1] * tz
    c0 = c00 * (1 - ty) + c01 * ty; c1 = c10 * (1 - ty) + c11 * ty
    return c0 * (1 - tx) + c1 * tx


def noise(P, size, seed=0):
    """Smooth noise in about -1..1 whose features measure `size` (a number, or one per axis)."""
    return _tri(_vol('n0' if seed % 2 == 0 else 'n1'), P / np.asarray(size, F) * 8 + seed * 13.7, True)
def fbm(P, size, octaves=4, seed=0):
    s, a = 0, 1.; size = np.asarray(size, F)
    for o in range(octaves): s = s + a * noise(P, size, seed + o); a *= .5; size = size * .5
    return s / 1.4
def cells(P, size, seed=0):
    """(distance to the nearest point, distance to the border between cells), in cell widths."""
    q = P / np.asarray(size, F) * 8 + seed * 7.3
    a = _tri(_vol('f1'), q, True); return a, _tri(_vol('f2'), q, True) - a
def step(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- primitives: a box and a function of broadcastable x, y, z
class Prim:
    __slots__ = ('lo', 'hi', 'f')
    def __init__(s, lo, hi, f): s.lo, s.hi, s.f = np.asarray(lo, float), np.asarray(hi, float), f
    def __call__(s, x, y, z): return s.f(x, y, z)


def _local(c, R):
    if R is None: return lambda x, y, z: (x - F(c[0]), y - F(c[1]), z - F(c[2]))
    M = np.asarray(R, F).T
    def f(x, y, z):
        x, y, z = x - F(c[0]), y - F(c[1]), z - F(c[2])
        return tuple(M[i, 0] * x + M[i, 1] * y + M[i, 2] * z for i in range(3))
    return f


def ball(c, r, R=None):
    r = np.broadcast_to(np.asarray(r, float), 3); loc = _local(c, R); a = r.astype(F)
    e = r if R is None else np.sqrt(((np.asarray(R) * r) ** 2).sum(1))
    if np.ptp(r) < 1e-9:
        def f(x, y, z): x, y, z = loc(x, y, z); return np.sqrt(x * x + y * y + z * z) - a[0]
    else:
        def f(x, y, z):
            x, y, z = loc(x, y, z)
            k0 = np.sqrt((x / a[0]) ** 2 + (y / a[1]) ** 2 + (z / a[2]) ** 2)
            k1 = np.sqrt((x / a[0] ** 2) ** 2 + (y / a[1] ** 2) ** 2 + (z / a[2] ** 2) ** 2)
            return k0 * (k0 - 1) / np.maximum(k1, F(1e-6))
    return Prim(np.asarray(c) - e, np.asarray(c) + e, f)


def limb(a, b, ra, rb=None, flat=None):
    """Tapered capsule. flat=(direction, factor) squashes its section along a direction."""
    a, b = np.asarray(a, float), np.asarray(b, float); rb = ra if rb is None else rb; ba = (b - a).astype(F); L = F(max(ba @ ba, 1e-12))
    if flat: n = unit(flat[0]).astype(F); g = F(1 / flat[1] - 1)
    def f(x, y, z):
        x, y, z = x - F(a[0]), y - F(a[1]), z - F(a[2])
        t = np.clip((x * ba[0] + y * ba[1] + z * ba[2]) / L, 0, 1)
        x, y, z = x - t * ba[0], y - t * ba[1], z - t * ba[2]
        if flat: q = (x * n[0] + y * n[1] + z * n[2]) * g; x, y, z = x + q * n[0], y + q * n[1], z + q * n[2]
        return np.sqrt(x * x + y * y + z * z) - (F(ra) + F(rb - ra) * t)
    r = max(ra, rb); return Prim(np.minimum(a, b) - r, np.maximum(a, b) + r, f)


def curve(pts, n=6):
    """Catmull-Rom through the points (any number of columns)."""
    p = np.asarray(pts, float); p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); out = []
    for i in range(1, len(p) - 2):
        a, b, c, d = p[i - 1:i + 3]
        for t in np.arange(n) / n: out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out + [p[-2]])


def path(pts, r, n=5, flat=None):
    """Tube along a smooth line; r is a number or one radius per point."""
    q = curve(np.column_stack([np.asarray(pts, float), np.broadcast_to(np.asarray(r, float), len(pts))]), n); q[:, 3] = np.maximum(q[:, 3], 1e-4)
    return union(*[limb(a[:3], b[:3], a[3], b[3], flat) for a, b in zip(q, q[1:])])


def union(*ps, k=0):
    lo, hi = np.min([p.lo for p in ps], 0), np.max([p.hi for p in ps], 0)
    def f(x, y, z):
        d = ps[0](x, y, z)
        for p in ps[1:]: d = smin(d, p(x, y, z), k) if k else np.minimum(d, p(x, y, z))
        return d
    return Prim(lo, hi, f)
def both(p, q, k=0):  # intersection
    return Prim(np.maximum(p.lo, q.lo), np.minimum(p.hi, q.hi), lambda x, y, z: -smin(-p(x, y, z), -q(x, y, z), k) if k else np.maximum(p(x, y, z), q(x, y, z)))
def less(p, q, k=0): return Prim(p.lo, p.hi, lambda x, y, z: -smin(-p(x, y, z), q(x, y, z), k) if k else np.maximum(p(x, y, z), -q(x, y, z)))
def grow(p, r): return Prim(p.lo - r, p.hi + r, lambda x, y, z: p(x, y, z) - F(r))
def half(n, c):
    """Everything on the side of the plane through c that n points away from."""
    n = unit(n).astype(F); k = F(n @ np.asarray(c, float)); return Prim((-9,) * 3, (9,) * 3, lambda x, y, z: x * n[0] + y * n[1] + z * n[2] - k)


def box(c, h, R=None, r=.004):
    h = np.asarray(h, float); loc = _local(c, R); g = (h - r).astype(F); e = h if R is None else np.abs(np.asarray(R)) @ h
    def f(x, y, z):
        x, y, z = loc(x, y, z); x, y, z = np.abs(x) - g[0], np.abs(y) - g[1], np.abs(z) - g[2]
        m = np.maximum(np.maximum(x, y), z); x, y, z = np.maximum(x, 0), np.maximum(y, 0), np.maximum(z, 0)
        return np.sqrt(x * x + y * y + z * z) + np.minimum(m, 0) - F(r)
    return Prim(np.asarray(c) - e, np.asarray(c) + e, f)


def ring(c, axis, R, r, flat=1.):
    """Torus; flat > 1 makes a band as wide as r*flat along the axis."""
    n = unit(axis).astype(F); c = np.asarray(c, float)
    def f(x, y, z):
        x, y, z = x - F(c[0]), y - F(c[1]), z - F(c[2]); h = x * n[0] + y * n[1] + z * n[2]
        q = np.sqrt(np.maximum(x * x + y * y + z * z - h * h, 0)) - F(R); return np.sqrt(q * q + (h / F(flat)) ** 2) - F(r)
    e = (R + r) * np.sqrt(np.maximum(1 - unit(axis) ** 2, 0)) + r * flat; return Prim(c - e, c + e, f)


def plate(poly, o, u, v, thick, bevel=.5, bend=0.):
    """Flat piece cut from a polygon in the plane (o; u, v). It thins towards its outline over `bevel` × its depth: a blade has bevel 1, a plaque .1."""
    poly = np.asarray(poly, float); u, v = unit(u), unit(v); w = np.cross(u, v); M = np.stack([u, v, w], 1); loc = _local(o, M)
    a, b = poly.astype(F), np.roll(poly, -1, 0).astype(F); t = F(thick / 2)
    def f(x, y, z):
        p, q, h = loc(x, y, z)
        if bend: h = h - F(bend) * p * p
        d = None; s = None
        for (ax, ay), (bx, by) in zip(a, b):
            ex, ey = bx - ax, by - ay; wx, wy = p - ax, q - ay; c = np.clip((wx * ex + wy * ey) / max(ex * ex + ey * ey, 1e-12), 0, 1)
            e = (wx - ex * c) ** 2 + (wy - ey * c) ** 2; d = e if d is None else np.minimum(d, e)
            k = ((ay > q) != (by > q)) & (p < (bx - ax) * (q - ay) / (by - ay if by != ay else 1e-9) + ax); s = k if s is None else s ^ k
        d = np.where(s, -1, 1) * np.sqrt(d)
        edge = np.clip(-d / F(max(bevel * thick * 3, 1e-4)), F(.38), 1)
        return np.maximum(d, np.abs(h) - t * edge)
    c = [np.asarray(o) + M @ V(x, y, z) for x, y in poly for z in (-thick / 2, thick / 2)]
    if bend: m = max(abs(poly[:, 0])); c += [k + M @ V(0, 0, bend * m * m) for k in c]
    return Prim(np.min(c, 0), np.max(c, 0), f)


def gem(c, axis, r, up, down, sides=6, belt=.25, turn=0.):
    """Cut crystal: a prism with two points. up and down are the lengths from its belt to each point; belt is the height of its straight part."""
    a = unit(axis); s = unit(np.cross(a, (0, 0, 1) if abs(a[2]) < .9 else (1, 0, 0))); t = np.cross(a, s); c = np.asarray(c, float); P = []
    for i in range(sides):
        q = 2 * np.pi * (i + turn) / sides; n = s * np.cos(q) + t * np.sin(q)
        for L, k in ((up, 1), (down, -1)): h = belt * L; m = unit(n * (L - h) + a * k * r); P.append((m.astype(F), F(m @ (c + a * k * h + n * r))))
    def f(x, y, z):
        d = None
        for m, k in P: e = x * m[0] + y * m[1] + z * m[2] - k; d = e if d is None else np.maximum(d, e)
        return d
    e = np.abs(np.stack([c + a * up, c - a * down]) - c).max(0) + r * 1.2; return Prim(c - e, c + e, f)


def smin(a, b, k):
    h = np.maximum(F(k) - np.abs(a - b), 0); return np.minimum(a, b) - h * h * F(.25 / k)
def mirror(p): return Prim(np.array([-p.hi[0], p.lo[1], p.lo[2]]), np.array([-p.lo[0], p.hi[1], p.hi[2]]), lambda x, y, z: p(-x, y, z))


# ---------------------------------------------------------------- pieces
class Piece:
    """tris: triangles of the game mesh. rigid: bone that carries it whole. weigh: P → {bone: weights}, instead of the primitives' own bones."""
    def __init__(s, name, vox, lo, hi, tris, rigid=None, weigh=None, blend=.022):
        vox = vox * COARSE[0]; s.name, s.vox, s.tris, s.rigid, s.weigh, s.blend, s.least = name, vox, tris, rigid, weigh, blend, 30; s.hi = np.asarray(hi, float)
        s.lo = np.floor(np.asarray(lo, float) / vox) * vox; n = np.ceil((np.asarray(hi, float) - s.lo) / vox).astype(int) + 1
        s.d = np.full(n, FAR, F); s.m = np.zeros(n, np.uint8); s.mats, s.bones = [], []
        s.ax = [(s.lo[i] + np.arange(n[i]) * vox).astype(F) for i in range(3)]

    def _sub(s, p, pad):
        a = np.clip(np.floor((p.lo - pad - s.lo) / s.vox).astype(int), 0, s.d.shape); b = np.clip(np.ceil((p.hi + pad - s.lo) / s.vox).astype(int) + 1, 0, s.d.shape)
        if (b <= a).any(): return None, None
        sl = tuple(slice(i, j) for i, j in zip(a, b)); return sl, (s.ax[0][sl[0], None, None], s.ax[1][None, sl[1], None], s.ax[2][None, None, sl[2]])

    def mat(s, name):
        if name not in s.mats: s.mats.append(name)
        return s.mats.index(name)

    def add(s, p, mat, bone=None, k=0):
        i = s.mat(mat); s.bones.append((p, bone)) if bone else None
        sl, g = s._sub(p, max(k, 4 * s.vox) + s.vox)
        if sl is None: return s
        e = np.broadcast_to(p(*g), s.d[sl].shape); d = s.d[sl]; s.m[sl] = np.where(e < d, i, s.m[sl]); s.d[sl] = smin(d, e, k) if k else np.minimum(d, e); return s

    def pair(s, p, mat, bone=None, k=0):
        """The primitive on the left side and its mirror; a bone ending in L becomes R."""
        s.add(p, mat, bone, k); return s.add(mirror(p), mat, bone and (bone[:-1] + 'R' if bone.endswith('L') else bone), k)

    def cut(s, p, k=0, mat=None):
        sl, g = s._sub(p, k + 4 * s.vox)
        if sl is None: return s
        e = -np.broadcast_to(p(*g), s.d[sl].shape); d = s.d[sl]
        if mat: s.m[sl] = np.where(e > d - s.vox, s.mat(mat), s.m[sl])
        s.d[sl] = -smin(-d, -e, k) if k else np.maximum(d, e); return s
    def cuts(s, p, k=0, mat=None): s.cut(p, k, mat); return s.cut(mirror(p), k, mat)

    def tint(s, p, mat):
        """Repaints what lies inside a primitive."""
        sl, g = s._sub(p, 0)
        if sl is not None: s.m[sl] = np.where(np.broadcast_to(p(*g), s.d[sl].shape) < 0, s.mat(mat), s.m[sl])
        return s

    def shell(s, ref, off, thick, region, mat, bone, rim=0., k=0):
        """Plate that follows the surface of another piece at a distance, cut to a region, with a raised border."""
        i = s.mat(mat); sl, g = s._sub(region, thick + rim + 4 * s.vox)
        if sl is None: return s
        shape = s.d[sl].shape; P = np.stack([np.broadcast_to(a, shape).ravel() for a in g], 1); r = np.broadcast_to(region(*g), shape)
        near = r.ravel() < .03; b = np.full(len(P), FAR, F); b[near] = ref.sample(P[near]); b = b.reshape(shape)
        t = thick / 2 + (rim * np.exp(-(r / F(max(rim * 1.6, 1e-4))) ** 2) if rim else 0)
        e = np.maximum(np.abs(b - F(off)) - t, r); d = s.d[sl]; s.m[sl] = np.where(e < d, i, s.m[sl]); s.d[sl] = smin(d, e, k) if k else np.minimum(d, e)
        if bone: s.bones.append((region, bone))
        return s

    def graft(s, src, R, at, scale, region, mat, bone=None, k=0.):
        """Another piece, turned, scaled and moved, as far as the region (in this piece's axes) reaches."""
        i = s.mat(mat); sl, g = s._sub(region, k + 4 * s.vox); shape = s.d[sl].shape; P = np.stack([np.broadcast_to(a, shape).ravel() for a in g], 1); r = np.broadcast_to(region(*g), shape)
        e = np.maximum(src.sample(((P - np.asarray(at, F)) @ np.asarray(R, F) / F(scale))).reshape(shape) * F(scale), r); d = s.d[sl]; s.m[sl] = np.where(e < d, i, s.m[sl]); s.d[sl] = smin(d, e, k) if k else np.minimum(d, e)
        if bone: s.bones.append((region, bone))
        return s

    def mesh_in(s, verts, tris, mat, width=12):
        """Starts from a closed mesh (the anatomical base)."""
        g = vdb.FloatGrid.createLevelSetFromPolygons(np.ascontiguousarray((verts - s.lo).astype(F)), triangles=np.ascontiguousarray(tris.astype(np.uint32)), transform=vdb.createLinearTransform(s.vox), halfWidth=width)
        a = np.empty(s.d.shape, F); g.copyToArray(a, ijk=(0, 0, 0)); i = s.mat(mat); s.m = np.where(a < s.d, i, s.m).astype(np.uint8); s.d = np.minimum(s.d, a); return s

    def facet(s, gap, seed=0, tilt=.07, groove=.004, deep=.015, keep=None):
        """Breaks the surface into flat panes about `gap` wide, each a little askew, with a groove between them. keep: a volume left as it is."""
        rng = np.random.default_rng(seed); d = s.d.ravel(); idx = np.flatnonzero(np.abs(d) < deep * 1.7); P = (s.lo + np.stack(np.unravel_index(idx, s.d.shape), 1) * s.vox).astype(F)
        if keep is not None: on = keep(P[:, 0], P[:, 1], P[:, 2]) > 0; idx, P = idx[on], P[on]
        C = P[np.abs(d[idx]) < s.vox * .6]; C = C[rng.permutation(len(C))]; q = np.floor((C + rng.uniform(0, gap, 3)) / gap).astype(np.int64); C = C[np.unique(q @ np.array([1000003, 1009, 1]), return_index=True)[1]]; sites = []
        for c in C:
            if all(np.sum((c - e) ** 2) > (.62 * gap) ** 2 for e in sites): sites.append(c)
        C = s.snap(np.array(sites, F)); N = s.grad(C, .25 * gap)[0] + rng.normal(size=C.shape).astype(F) * F(tilt); N /= np.linalg.norm(N, axis=1, keepdims=True); off = (C * N).sum(1); old = d[idx].copy()
        for i in range(0, len(P), 40000):
            p, o = P[i:i + 40000], old[i:i + 40000]; pl = p @ N.T - off; cost = (p * p).sum(1)[:, None] + (C * C).sum(1) - 2 * p @ C.T + 4 * (pl - o[:, None]) ** 2; r = np.arange(len(p)); j = cost.argmin(1); one = cost[r, j]; cost[r, j] = np.inf; j2 = cost.argmin(1)  # the second term keeps a pane from the far side out
            e = (cost[r, j2] - one) / np.maximum(2 * np.linalg.norm(C[j] - C[j2], axis=1), 1e-4); d[idx[i:i + 40000]] = o + np.clip(pl[r, j] - o, -deep, deep) + F(groove) * step(groove * 1.3, 0, e)
        return s

    # ---- queries
    def sample(s, P):
        q = (P - s.lo.astype(F)) / F(s.vox); d = _tri(s.d, q, False)
        over = np.maximum(np.maximum(-q, q - (np.array(s.d.shape) - 1)), 0); return d + np.sqrt((over ** 2).sum(1)).astype(F) * F(s.vox)
    def far(s, P):
        """Coarse distance, good a hand's breadth away from the surface: occlusion only."""
        q = np.rint((P - s.lo.astype(F)) / F(s.vox * 4)).astype(np.int32); n = np.array(s.coarse.shape); c = np.clip(q, 0, n - 1)
        return s.coarse[c[:, 0], c[:, 1], c[:, 2]] + np.sqrt(((q - c) ** 2).sum(1)).astype(F) * F(s.vox * 4)
    def matter(s, P):
        q = np.rint((P - s.lo.astype(F)) / F(s.vox)).astype(np.int32); c = np.clip(q, 0, np.array(s.d.shape) - 1); return s.m[c[:, 0], c[:, 1], c[:, 2]]
    def grad(s, P, e=None):
        """Unit normal and mean curvature (positive on ridges)."""
        e = F(e or s.vox * 1.2); o = np.eye(3, dtype=F) * e; hi = [s.sample(P + o[i]) for i in range(3)]; lo = [s.sample(P - o[i]) for i in range(3)]
        n = np.stack([h - l for h, l in zip(hi, lo)], 1); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        return n, (sum(hi) + sum(lo) - 6 * s.sample(P)) / (e * e)
    def snap(s, P, times=3):
        for _ in range(times): n, _c = s.grad(P); P = P - n * np.clip(s.sample(P), -.01, .01)[:, None]
        return P

    def fall(s, p, d, reach=.8, field=None):
        """Where a point falling along d meets the surface; it may start far outside. field: an earlier copy of s.d, to ignore what was laid since."""
        now, s.d = s.d, s.d if field is None else field; d = np.asarray(d, float) / np.linalg.norm(d); q = (np.asarray(p, float) + d * np.arange(0, reach, s.vox * .5)[:, None]).astype(F); i = np.flatnonzero(s.sample(q) <= 0); out = s.snap(q[i[0] if len(i) else 0][None], 3 if len(i) else 40)[0]; s.d = now; return out

    # ---- closing the sculpt
    def finish(s, relief=None):
        """True distances near the surface, then relief: {material: P → height}. Keeps a coarse copy for occlusion."""
        if hasattr(s.weigh, 'bare'): s.cut(s.weigh.bare)
        s.part()
        flat = {f'{sign}{"xyz"[k]}': int((np.take(s.d, i, k) < 0).sum() * s.vox ** 2 * 1e4) for k in range(3) for sign, i in (('-', 0), ('+', -1))}; flat = {k: n for k, n in flat.items() if n > 3 and k != '-y'}
        if flat: print(f'  clipped by its block (cm2 of a flat cut, not triangles, ): {s.name} {flat}')
        w = 7 * s.vox; pad = np.pad(s.d, 1, mode='edge'); idx = np.flatnonzero(np.abs(s.d) < w); st = np.array(pad.strides) // 4
        ijk = np.stack(np.unravel_index(idx, s.d.shape), 1); at = (ijk + 1) @ st; p = pad.ravel()
        g = np.sqrt(sum((p[at + k] - p[at - k]) ** 2 for k in st)) / (2 * s.vox); d = s.d.ravel(); v = d[idx] / np.clip(g, .35, 4); del pad, p
        if relief:
            P = (s.lo + ijk * s.vox).astype(F); m = s.m.ravel()[idx]
            for i, name in enumerate(s.mats):
                on = m == i; fn = relief.get(name)
                if fn is not None and on.any(): v[on] -= np.clip(fn(P[on]), -3 * s.vox, 3 * s.vox)
        d[idx] = v; s.coarse = s.d[::4, ::4, ::4].copy(); np.clip(s.d, -w, w, out=s.d); return s

    near = None  # broad builds: from this far below the collarbone the upper arm, too, comes away from the flank
    LIMB, TRUNK = ('Forearm', 'Hand', 'Weapon'), ('Chest', 'Spine', 'Pelvis', 'Skirt', 'Thigh', 'Shin')

    def part(s):
        """A slit between a forearm at rest and the flank it touches: fused, the two would stretch a web when the arm lifts."""
        if s.rigid or s.weigh or not all(any(b.startswith(n) for _, b in s.bones) for n in (s.LIMB, s.TRUNK)): return
        idx = np.flatnonzero(s.d < 2 * s.vox); D = {}
        for at in np.array_split(idx, len(idx) // 2_000_000 + 1):
            x, y, z = (s.lo + np.stack(np.unravel_index(at, s.d.shape), 1) * s.vox).astype(F).T
            for p, b in s.bones: k = 'limb' if b.startswith(s.LIMB) else 'trunk' if b.startswith(s.TRUNK) else b[:-1] if b[:-1] in ('Arm', 'Clavicle') else 'rest'; e = p(x, y, z); D[k] = np.minimum(D[k], e) if k in D else np.array(e)
            a, t, rest = D['limb'], D['trunk'], np.minimum(D.get('rest', FAR), D.get('Clavicle', FAR)); up = D.get('Arm', FAR)
            if s.near and 'Clavicle' in D: a = np.minimum(a, up + step(1.5 * s.near, s.near, D['Clavicle']))
            else: rest = np.minimum(rest, up)
            on = np.minimum(a, t) < rest + .01; d = s.d.ravel()
            d[at] = np.where(on, np.maximum(d[at], 1.3 * s.vox - np.abs(a - t) / 2), d[at]); D = {}

    def surface(s, coarse=1, adapt=0.):
        g = vdb.FloatGrid(7 * s.vox); a = s.d[::coarse, ::coarse, ::coarse]; a = np.pad(a, 1, constant_values=7 * s.vox)
        g.copyFromArray(a); g.transform = vdb.createLinearTransform(s.vox * coarse); p, t, q = g.convertToPolygons(0., adapt)
        t = np.vstack([t, q[:, [0, 1, 2]], q[:, [0, 2, 3]]]).astype(np.int64); p = p.astype(float) + s.lo - s.vox * coarse
        a, b, c = p[t[:, 0]], p[t[:, 1]], p[t[:, 2]]
        if np.einsum('ij,ij->i', a, np.cross(b, c)).sum() < 0: t = t[:, ::-1]
        return p, t

    def weights(s, P):
        """{bone: weight} of each point: whatever is built on a bone follows it, blended over `blend`."""
        if s.rigid: return {s.rigid: np.ones(len(P))}
        if s.weigh: return s.weigh(P)
        x, y, z = P.astype(F).T; D = {}
        for p, b in s.bones: e = p(x, y, z); D[b] = np.minimum(D[b], e) if b in D else np.array(e)
        arm, low = ([b for b in D if b.startswith(n)] for n in (s.LIMB, s.TRUNK))
        if arm and low:  # a hand at rest beside the hip lends it nothing, or lifting the arm would drag the cloth along
            mine = np.min([D[b] for b in arm], 0) < np.min([D[b] for b in low], 0)
            for b in arm + low: D[b] = np.where(mine == (b in arm), D[b], FAR)
            up, clav = ([D[b] for b in D if b.startswith(n)] for n in ('Arm', 'Clavicle'))
            if s.near and up and clav:
                t = np.min([D[b] for b in low], 0); u = np.min(up, 0); free = step(s.near, 1.5 * s.near, np.min(clav, 0))
                for b in D: D[b] = D[b] + free * ((u < t) if b in low else (u >= t) if b.startswith('Arm') else 0)
        lo = np.min(list(D.values()), 0); return {b: np.exp(-(d - lo) / s.blend) for b, d in D.items()}
