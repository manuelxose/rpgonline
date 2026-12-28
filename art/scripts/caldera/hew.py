"""What both scenes are cut with: a mesh gathered by material, stone prisms, beams, forged iron, rock, and its GLB. System Python.

Game axes: x to the right, y up, z towards the viewer; one unit is one cell. `fold`: the wall cell a thing goes down with, and the
height it goes down to, when that wall hides a room (sculpted.ts); none for what always stands."""
import json
import math
import struct
import subprocess

from lab import *

MODELS = ROOT / 'apps/web/public/assets/models/environment'
UP = np.array((0., 1., 0.))
GRAIN = {'oak', 'walnut'}  # laid along the piece by its own coordinates; the rest is laid on from three sides


def unit(v): v = np.asarray(v, float); return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)


def across(k):
    k = unit(k); a = unit(np.cross(UP, k)) if abs(k[1]) < .95 else np.array((1., 0, 0)); return a, np.cross(k, a), k


def chamfered():
    """A block with its edges off: which corner, and drawn in along which axes but one, makes each point; its triangles. Always the same."""
    ix = {tuple(g): i for i, g in enumerate(CORNER)}; Q, at = [], lambda k: CORNER[k[0]] - .1 * CORNER[k[0]] * (np.arange(3) != k[1])
    for a in range(3):
        u, v = (a + 1) % 3, (a + 2) % 3
        def c(w, p, q): t = [0, 0, 0]; t[a], t[u], t[v] = w, p, q; return ix[tuple(t)]
        for g in (-1, 1): f = [(c(g, p, q), a) for p, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; Q.append(f if g > 0 else f[::-1])
        for p in (-1, 1):
            for q in (-1, 1): f = [(c(-1, p, q), u), (c(1, p, q), u), (c(1, p, q), v), (c(-1, p, q), v)]; Q.append(f if p * q < 0 else f[::-1])  # the edge along a
    def out(f): p = np.array([at(k) for k in f]); return f if np.cross(p[1] - p[0], p[2] - p[0]) @ p.mean(0) > 0 else f[::-1]
    i, j = np.arange(18)[:, None] * 4, 72 + np.arange(8)[:, None] * 3
    return np.array([k for f in Q for k in out(f)] + [k for i in range(8) for k in out([(i, 0), (i, 1), (i, 2)])]), np.concatenate([i + (0, 1, 2), i + (0, 2, 3), j + (0, 1, 2)])


CORNER = np.array([(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], float)
CUT, CUTS = chamfered()


class Hew:
    over = False  # part of the upper storey: goes from sight with it (sculpted.ts)
    lit, slim = {}, 0
    part = ''  # '^' rides up with the lift, '~' is the wheel its chain turns
    tag = None  # where floors fall: the cell that takes a stone down (from 1, 0 for none), by its middle and the wall it folds with (sculpted.ts)
    still = False  # what is made now never falls
    def __init__(self, seed=1): self.parts, self.rnd, self.fold = {}, np.random.default_rng(seed), None; self.lamps, self.fires, self.smoke = [], [], []

    def add(self, slot, P, N, tri, col, uv=None, mask=0., fold='own', sink=None):
        """`mask`: what lies on it, 0 to 1 (ash on stone, soot on wood). Colours are multipliers, up to two."""
        P = np.asarray(P, F).reshape(-1, 3); n = len(P); f = self.fold if isinstance(fold, str) else fold
        c = np.empty((n, 4), F); c[:, :3] = col; c[:, 3] = mask
        w = np.empty((n, 3), F); w[:] = (0, 0, -99) if f is None else f
        self.parts.setdefault(slot + '@' * self.over + self.part, []).append((P, np.asarray(N, F).reshape(-1, 3), np.asarray(tri, np.int32).reshape(-1, 3), c, w, np.zeros((n, 2), F) if uv is None else np.asarray(uv, F).reshape(-1, 2), np.zeros((n, 0)) if self.tag is None else self.stones(P, tri, w) if sink is None else sink))

    def stones(self, P, tri, w):
        """For each corner, what its stone goes down with and where the middle of that stone is. What is wider than a stone is taken apart into what hangs together."""
        part = _joined(np.unique(np.round(P, 3), axis=0, return_inverse=True)[1].ravel(), np.asarray(tri, np.int64).reshape(-1, 3)) if np.ptp(P[:, [0, 2]], axis=0).max() > 3.2 else np.zeros(len(P), np.int64)
        c = np.bincount(part); M = np.column_stack([np.bincount(part, P[:, a]) / c for a in range(3)]); first = np.unique(part, return_index=True)[1]
        return np.column_stack([[0 if self.still else self.tag(m, w[i]) for m, i in zip(M, first)], M])[part]

    def faces(self, slot, quads, col, uv=None, **kw):
        """Flat faces, each of four corners (n, 4, 3), counter-clockwise seen from outside."""
        q = np.asarray(quads, float).reshape(-1, 4, 3); nn = unit(np.cross(q[:, 2] - q[:, 0], q[:, 3] - q[:, 1])); i = np.arange(len(q))[:, None] * 4
        col = np.asarray(col, float); col = np.repeat(col, 4, 0) if col.ndim == 2 and len(col) == len(q) else col
        self.add(slot, q, np.repeat(nn, 4, 0), np.concatenate([i + (0, 1, 2), i + (0, 2, 3)]), col, uv, **kw)

    def grid(self, slot, P, col, closed=False, flip=False, uv=None, **kw):
        """A sheet of points (rows, columns, 3), smooth, with normals from its own shape."""
        r, c = P.shape[:2]; du = np.roll(P, -1, 1) - np.roll(P, 1, 1) if closed else np.gradient(P, axis=1); n = unit(np.cross(np.gradient(P, axis=0), du))
        i = np.arange(r * c).reshape(r, c); a, b = (i, np.roll(i, -1, 1)) if closed else (i[:, :-1], i[:, 1:]); q = np.stack([a[:-1], a[1:], b[1:], b[:-1]], -1).reshape(-1, 4)
        t = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
        if flip: t, n = t[:, ::-1], -n
        self.add(slot, P, n, t, np.reshape(col, (-1, 3)) if np.ndim(col) > 1 else col, uv, **kw)

    def block(self, slot, at, size, basis=None, col=1., bevel=.02, rough=0., uv=None, **kw):
        """A stone, a beam or a bar with its edges off: `size` along the basis (right, up, front). `rough`: how far its corners stray. With `uv` the grain runs along its longest side."""
        s = np.asarray(size, float) / 2; b = min(bevel, *(s * .7)); B = np.eye(3) if basis is None else np.asarray(basis, float); at = np.asarray(at, float)
        V = CORNER[:, None] * s + self.rnd.uniform(-rough, rough, (8, 3))[:, None] - CORNER[:, None] * b * (1 - np.eye(3)); P = V[CUT[:, 0], CUT[:, 1]]; Q, T = P[:72].reshape(-1, 4, 3), P[72:].reshape(-1, 3, 3)
        N = np.concatenate([np.repeat(unit(np.cross(Q[:, 2] - Q[:, 0], Q[:, 3] - Q[:, 1])), 4, 0), np.repeat(unit(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])), 3, 0)]); tri = CUTS; UV = None
        if np.linalg.det(B) < 0: tri = tri[:, ::-1]  # a left-handed basis mirrors the stone
        if uv is not None and slot in GRAIN:
            L = int(np.argmax(s)); o = [k for k in range(3) if k != L]; top = np.abs(N[:, o[0]]) > np.abs(N[:, o[1]]); UV = np.column_stack([np.where(top, P[:, o[1]], P[:, o[0]]) / max(.5, 2 * s[o].max()) * .8 + uv[0] + .37 * top, P[:, L] / 3.2 + uv[1]])
        self.add(slot, P @ B + at, N @ B, tri, col, UV, **kw)

    def beam(self, a, b, w, h, col=1., slot='oak', roll=0., bevel=.012, rough=.006, **kw):
        """Timber or bar from a to b, `w` wide and `h` high."""
        a, b = np.asarray(a, float), np.asarray(b, float); r, u, k = across(b - a); c, s = math.cos(roll), math.sin(roll); r, u = r * c + u * s, u * c - r * s
        self.block(slot, (a + b) / 2, (w, h, np.linalg.norm(b - a)), (r, u, k), np.asarray(col) * self.rnd.uniform(.82, 1.15), bevel, rough, self.rnd.random(2), **kw)

    def turned(self, slot, at, profile, col=1., n=16, axis=UP, wob=0., **kw):
        """Turned on an axis: (radius, height) from the foot up; corners stay edges."""
        a, b, k = across(axis); pr = np.array(profile, float); t = np.linspace(0, 2 * math.pi, n + 1); c, s = np.cos(t), np.sin(t); at = np.asarray(at, float); P, N, T, base = [], [], [], 0
        w = 1 + wob * np.array([grad(math.cos(x) * 1.3 + 9, math.sin(x) * 1.3, at[0] * 3.1, 5, 0) for x in t])
        for (r0, h0), (r1, h1) in zip(pr, pr[1:]):
            d = math.hypot(r1 - r0, h1 - h0)
            if d < 1e-6: continue
            nr, nh = (h1 - h0) / d, -(r1 - r0) / d; ring = c[:, None] * a + s[:, None] * b
            P += [at + ring * (r0 * w)[:, None] + k * h0, at + ring * (r1 * w)[:, None] + k * h1]; N += [ring * nr + k * nh] * 2; i = np.arange(n) + base; j = i + n + 1
            T += [np.column_stack([i, i + 1, j + 1]), np.column_stack([i, j + 1, j])]; base += 2 * (n + 1)
        P, N, T = np.concatenate(P), np.concatenate(N), np.concatenate(T); q = P[T]; T = T[np.linalg.norm(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), axis=1) > 1e-9]
        g = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); f = np.einsum('ij,ij->i', g, N[T].mean(1)) < 0; T[f] = T[f][:, ::-1]; self.add(slot, P, N, T, col, **kw)

    def tube(self, slot, path, r, col=1., n=8, closed=False, **kw):
        """A round bar, a pipe or a rope through points; `r` may run along it."""
        P = np.asarray(path, float); m = len(P); d = unit(np.roll(P, -1, 0) - np.roll(P, 1, 0) if closed else np.gradient(P, axis=0)); a = across(d[0])[0]; A = []
        for i in range(m): a = unit(a - d[i] * a.dot(d[i])); A.append(a)
        A = np.array(A); B = np.cross(d, A); t = np.linspace(0, 2 * math.pi, n, endpoint=False); O = A[:, None] * np.cos(t)[None, :, None] + B[:, None] * np.sin(t)[None, :, None]
        X = P[:, None] + O * np.broadcast_to(r, m)[:, None, None]; i = np.arange(m * n).reshape(m, n); j = np.roll(i, -1, 1); lo, hi = (i, np.roll(i, -1, 0)) if closed else (i[:-1], i[1:]); jl, jh = (j, np.roll(j, -1, 0)) if closed else (j[:-1], j[1:])
        q = np.stack([lo, jl, jh, hi], -1).reshape(-1, 4); self.add(slot, X, O, np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]), col, **kw)

    def rod(self, a, b, r, col=1., slot='iron', n=7, **kw):
        a, b = np.asarray(a, float), np.asarray(b, float); l = np.linalg.norm(b - a); self.turned(slot, a, [(.0005, 0), (r, 0), (r, l), (.0005, l)], col, n, b - a, **kw)

    def ring(self, slot, at, R, r, col=1., axis=UP, n=20, m=7, long=1., **kw):
        a, b, _ = across(axis); t = np.linspace(0, 2 * math.pi, n, endpoint=False); at = np.asarray(at, float); self.tube(slot, at + (np.cos(t)[:, None] * a * R + np.sin(t)[:, None] * b * R * long), r, col, m, True, **kw)

    def chain(self, path, w, col=1., slot='iron', r=None, **kw):
        """Forged links along points: `w` the length of one; each a quarter turn from the last."""
        P = np.asarray(path, float); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; r = r or w * .13; pitch = w - 2.5 * r; n = max(1, int(s[-1] / pitch)); at = lambda t: np.array([np.interp(t, s, P[:, i]) for i in range(3)])
        for i in range(n):
            c = at((i + .5) * s[-1] / n); d = unit(at(min(s[-1], (i + 1) * s[-1] / n)) - at(i * s[-1] / n)); a, b, _ = across(d); x = (a, b)[i % 2]; roll = self.rnd.normal(0, .12); x = unit(x * math.cos(roll) + np.cross(d, x) * math.sin(roll)); h, q = w / 2 - r, w * .28
            t = np.linspace(0, 2 * math.pi, 12, endpoint=False); long = np.sign(np.cos(t)) * np.abs(np.cos(t)) ** .75 * h; self.tube(slot, c + d * long[:, None] + x * (np.sin(t) * q)[:, None], r, np.asarray(col) * self.rnd.uniform(.8, 1.2), 5, True, **kw)

    def rock(self, slot, at, size, seed=0, n=(18, 12), rough=.28, col=1., lean=(0, 0), **kw):
        """A boulder: facets broken off a ball, no two alike."""
        u, v = np.meshgrid(np.linspace(0, 2 * math.pi, n[0], endpoint=False), np.linspace(.02, math.pi - .02, n[1])); d = np.dstack([np.sin(v) * np.cos(u), np.cos(v), np.sin(v) * np.sin(u)]); g = np.random.default_rng(seed + 900)
        cut = unit(g.normal(size=(15, 3))); far = g.uniform(.62, 1., 15); k = np.min(np.where(d @ cut.T > .05, far / np.maximum(d @ cut.T, .05), 9), -1); k = np.minimum(k, 1.15)
        k = k + rough * .35 * np.array([fbm(*(q * 2.2 + seed * 3.7), 7, 0, 4, False) for q in d.reshape(-1, 3)]).reshape(u.shape); P = d * k[..., None] * np.asarray(size, float) / 2; P[..., 0] += P[..., 1] * lean[0]; P[..., 2] += P[..., 1] * lean[1]
        self.grid(slot, P + np.asarray(at, float), col, closed=True, flip=True, **kw)

    def crag(self, slot, path, r, seed=0, n=22, rough=.35, col=1., squash=1., **kw):
        """Rock along a line: an arch, a spur, a stalactite. `r` its thickness at each point; beds and facets break it."""
        P = np.asarray(path, float); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; m = max(4, int(s[-1] / .16)); t = np.linspace(0, s[-1], m); r = np.interp(t, s, np.broadcast_to(r, len(P))); P = np.column_stack([np.interp(t, s, P[:, i]) for i in range(3)])
        for _ in range(6): P[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4
        d = unit(np.gradient(P, axis=0)); a = across(d[0])[0]; A = []
        for i in range(m): a = unit(a - d[i] * a.dot(d[i])); A.append(a)
        A = np.array(A); B = np.cross(d, A); u = np.linspace(0, 2 * math.pi, n, endpoint=False); O = A[:, None] * np.cos(u)[None, :, None] * squash + B[:, None] * np.sin(u)[None, :, None]; X = P[:, None] + O * r[:, None, None]
        k = np.array([shelf(*q, seed, rough) for q in X.reshape(-1, 3)]).reshape(m, n); X = P[:, None] + O * (r[:, None] * (1 + k))[..., None]; self.grid(slot, X, col, closed=True, flip=True, **kw)

    # ------------------------------------------------------------------ out
    def arrays(self):
        for slot, ps in self.parts.items():
            base = np.cumsum([0] + [len(p[0]) for p in ps]); yield (slot, *(np.concatenate([p[i] for p in ps]) for i in (0, 1)), np.concatenate([p[2] + b for p, b in zip(ps, base)]), *(np.concatenate([p[i] for p in ps]) for i in (3, 4, 5, 6)))

    def write(self, name):
        buf, views, acc, prims, mats, total = bytearray(), [], [], [], [], 0
        def data(a, kind, ctype, target=34962, **kw):
            views.append(dict(buffer=0, byteOffset=len(buf), byteLength=a.nbytes, target=target)); buf.extend(a.tobytes()); buf.extend(bytes(-len(buf) % 4)); acc.append(dict(bufferView=len(views) - 1, count=len(a), type=kind, componentType=ctype, **kw)); return len(acc) - 1
        for slot, P, N, T, C, W, UV, S in self.arrays():
            assert np.isfinite(P).all() and np.isfinite(N).all(), slot
            at = dict(POSITION=data(P.astype('<f4'), 'VEC3', 5126, min=P.min(0).tolist(), max=P.max(0).tolist()), NORMAL=data(unit(N).astype('<f4'), 'VEC3', 5126), COLOR_0=data((np.clip(np.column_stack([C[:, :3] / 2, C[:, 3]]), 0, 1) * 255).round().astype('u1'), 'VEC4', 5121, normalized=True), _FOLD=data(W.astype('<f4'), 'VEC3', 5126))
            if S.size: at['_SINK'] = data(np.column_stack([S[:, 0], (S[:, 1:] + 16) * 512]).round().astype('<u2'), 'VEC4', 5123)
            if slot in self.lit: at['_GLOW'] = data(self.lit[slot], 'VEC4', 5121, normalized=True)  # light worked out beforehand (cruce/bake.py)
            if slot.strip('@^~') in GRAIN: at['TEXCOORD_0'] = data(UV.astype('<f4'), 'VEC2', 5126)
            prims.append(dict(attributes=at, indices=data(T.astype('<u4').ravel(), 'SCALAR', 5125, 34963), material=len(mats))); mats.append(dict(name=slot, pbrMetallicRoughness=dict(roughnessFactor=round(.02 * (len(mats) + 1), 2))))  # told apart by more than their names, or the packer makes one of them
            total += len(T); print(f'  {slot}: {len(T):,}')
        doc = dict(asset=dict(version='2.0', generator='ashes caldera'), scene=0, scenes=[dict(nodes=[0])], nodes=[dict(mesh=0, name=name)], meshes=[dict(primitives=prims)], materials=mats, accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(buf))])
        js = json.dumps(doc, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); raw = ROOT / 'test-results/sculpt' / f'{name}.glb'; raw.parent.mkdir(parents=True, exist_ok=True)
        raw.write_bytes(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(buf)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(buf), b'BIN\0') + bytes(buf))
        if self.slim: subprocess.run(['node', str(ROOT / 'art/scripts/cruce/slim.mjs'), str(raw), str(self.slim)], cwd=ROOT, check=True)
        subprocess.run(['node', str(ROOT / 'tools/optimize-glb.mjs'), str(raw), str(MODELS / f'{name}.glb'), '--webp'], cwd=ROOT, check=True); print(f'{name}: {total:,} triangles')


@njit(cache=True)
def _joined(weld, tri):
    """Which connected piece each corner belongs to, counted from 0; corners in one place are one."""
    up = np.arange(weld.max() + 1)
    def root(a):
        while up[a] != a: up[a] = up[up[a]]; a = up[a]
        return a
    for a, b, c in tri:
        r = root(weld[a]); up[root(weld[b])] = r; up[root(weld[c])] = r
    name = np.full(len(up), -1); out = np.empty(len(weld), np.int64); n = 0
    for i in range(len(weld)):
        r = root(weld[i])
        if name[r] < 0: name[r] = n; n += 1
        out[i] = name[r]
    return out


@njit(cache=True)
def shelf(x, y, z, s, rough):
    """How far rock stands out at a point: beds a hand or two thick, upright breaks, grain."""
    w = fbm(x * .5, y * .5, z * .5, s, 0, 3, False); b = (y + w * .9) / .42; f = b - math.floor(b); bed = h3(int(math.floor(b)), 3, 1, s) - .5
    e, d, c = cells((x + z * .6) * 1.1 + w, (z - x * .6) * 1.1 + math.floor(b) * .37, s + 5, 0, .95)
    return rough * (bed * .55 + (c - .5) * .55 + fbm(x * .9, y * .9, z * .9, s + 9, 0, 4, False) * .9 - .45 * math.exp(-(min(f, 1 - f) / .09) ** 2) - .30 * math.exp(-(e / .07) ** 2) + fbm(x * 5, y * 5, z * 5, s + 3, 0, 3, False) * .16)


# ---------------------------------------------------------------------- joints: a field of polygons with no grid in it
@njit(cache=True)
def polygons(S, nx, nz):
    """The region of each point of a loose lattice (nz, nx, 2) that is nearer to it than to any other: corners, and how many."""
    n = nx * nz; P = np.zeros((n, 14, 2)); C = np.zeros(n, np.int64)
    for j in range(2, nz - 2):
        for i in range(2, nx - 2):
            px, py = S[j, i]; Q = np.zeros((14, 2)); Q[0] = (-2, -2); Q[1] = (2, -2); Q[2] = (2, 2); Q[3] = (-2, 2); m = 4
            for dj in range(-2, 3):
                for di in range(-2, 3):
                    if not (di or dj): continue
                    nxv, nyv = S[j + dj, i + di, 0] - px, S[j + dj, i + di, 1] - py; d = (nxv * nxv + nyv * nyv) / 2; R = np.zeros((14, 2)); r = 0
                    for a in range(m):
                        b = (a + 1) % m; da, db = Q[a, 0] * nxv + Q[a, 1] * nyv - d, Q[b, 0] * nxv + Q[b, 1] * nyv - d
                        if da <= 0 and r < 14: R[r] = Q[a]; r += 1
                        if da * db < 0 and r < 14: t = da / (da - db); R[r] = Q[a] + (Q[b] - Q[a]) * t; r += 1
                    Q = R; m = r
            k = j * nx + i; C[k] = m
            for a in range(m): P[k, a] = Q[a] + S[j, i]
    return P, C


def lattice(x0, z0, x1, z1, s, seed, loose=.30):
    """Points about `s` apart, in a honeycomb shaken until no row shows."""
    g = np.random.default_rng(seed); nx, nz = int((x1 - x0) / s) + 5, int((z1 - z0) / (s * .87)) + 5; j, i = np.mgrid[0:nz, 0:nx]
    X, Z = x0 + (i - 2 + (j % 2) * .5) * s, z0 + (j - 2) * s * .87; b = np.array([[fbm(x * .23, z * .23, k, seed, 0, 3, False) for x, z in zip(X.ravel(), Z.ravel())] for k in (0., 7.)]).reshape(2, nz, nx)
    S = np.dstack([X + g.normal(0, loose * .55, X.shape) * s + b[0] * 1.7, Z + g.normal(0, loose * .55, X.shape) * s + b[1] * 1.7]); P, C = polygons(S, nx, nz); return [tidy(P[k, :C[k]]) for k in range(nx * nz) if C[k] > 2]


def tidy(p, least=.07):
    """Corners too near one another are one."""
    q = [p[0]]
    for a in p[1:]:
        if np.hypot(*(a - q[-1])) > least: q.append(a)
    if len(q) > 3 and np.hypot(*(q[0] - q[-1])) < least: q.pop()
    return np.array(q)


def cut(p, a, n):
    """The two parts of a polygon on either side of the line through a: behind its normal, before it."""
    d = (p - a) @ n; A, B = [], []
    for i in range(len(p)):
        j = (i + 1) % len(p); (A if d[i] <= 0 else B).append(p[i])
        if d[i] * d[j] < 0: x = p[i] + (p[j] - p[i]) * d[i] / (d[i] - d[j]); A.append(x); B.append(x)
    return np.array(A), np.array(B)


def shrink(p, by):
    """A convex polygon with every side drawn in."""
    c = p.mean(0); e = np.roll(p, -1, 0) - p; n = np.column_stack([e[:, 1], -e[:, 0]]) / (np.hypot(*e.T)[:, None] + 1e-9); n *= np.sign(((p - c) * n).sum(1))[:, None]; out = []
    for i in range(len(p)):
        a, b = n[i - 1], n[i]; det = a[0] * b[1] - a[1] * b[0]; da, db = a @ p[i - 1] - by, b @ p[i] - by
        out.append(np.array(((da * b[1] - db * a[1]) / det, (a[0] * db - b[0] * da) / det)) if abs(det) > .12 else p[i] + unit(c - p[i]) * by)
    q = np.array(out); return q if len(q) > 2 and np.abs(q - c).max() < np.abs(p - c).max() + .02 else c + (p - c) * max(.3, 1 - by * 3)


def area(p): x, y = p.T; return .5 * float(np.sum(x * np.roll(y, -1) - y * np.roll(x, -1)))
