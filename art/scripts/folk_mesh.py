"""Pieces the people of Saradyn are made of: plain numpy meshes with UVs in metres, bone weights and painted-on measures. No Blender."""
import numpy as np
from folk_pose import MPFB, Rig, unit

BONES = [b for b in dict.fromkeys(MPFB.values())]
IX = {b: i for i, b in enumerate(BONES)}
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))


class Piece:
    """co: vertices · F: faces (3 or 4 corners) · uv: one row per corner, in the order of F · W: weights over BONES · at: a number per vertex under each name."""
    def __init__(self, name, co, F, uv=None, W=None, at=None, **o):
        self.name, self.co, self.F = name, np.array(co, float), [tuple(int(i) for i in f) for f in F]; self.uv = np.zeros((sum(map(len, self.F)), 2)) if uv is None else np.asarray(uv, float)
        self.W = np.zeros((len(self.co), len(BONES)), np.float32) if W is None else W; self.at = dict(at or {}); self.o = o  # o: material and budget
    def copy(self, **o): return Piece(self.name, self.co, self.F, self.uv.copy(), self.W.copy(), {k: v.copy() for k, v in self.at.items()}, **{**self.o, **o})
    @property
    def normals(self):
        T = np.array([t for f in self.F for t in ([(f[0], f[1], f[2]), (f[0], f[2], f[3])] if len(f) == 4 else [f])]); n = np.cross(self.co[T[:, 1]] - self.co[T[:, 0]], self.co[T[:, 2]] - self.co[T[:, 0]]); N = np.zeros_like(self.co)
        for k in range(3): np.add.at(N, T[:, k], n)
        return N / np.linalg.norm(N, axis=1, keepdims=True).clip(1e-12)
    def keep(self, mask):
        """Only the faces whose corners are all kept."""
        ix = np.full(len(self.co), -1); ok = np.asarray(mask, bool); F, uv, k = [], [], 0; used = np.zeros(len(self.co), bool)
        for f in self.F:
            n = len(f)
            if ok[list(f)].all(): F.append(f); uv.append(self.uv[k:k + n]); used[list(f)] = True
            k += n
        ix[used] = np.arange(used.sum()); return Piece(self.name, self.co[used], [tuple(ix[i] for i in f) for f in F], np.concatenate(uv) if uv else None, self.W[used], {k: v[used] for k, v in self.at.items()}, **self.o)
    def split(self, times=1):
        """Every face in four, corners rounded a little."""
        p = self
        for _ in range(times):
            mid, co, W, at, F, uv = {}, [p.co], [p.W], {k: [v] for k, v in p.at.items()}, [], []; n = len(p.co); ea, eb = [], []
            def m(a, b):
                k = (a, b) if a < b else (b, a)
                if k not in mid: mid[k] = n + len(ea); ea.append(a); eb.append(b)
                return mid[k]
            corners = []; k = 0
            for f in p.F:
                L = len(f); ms = [m(f[i], f[(i + 1) % L]) for i in range(L)]; corners.append((f, ms, k)); k += L
            ea, eb = np.array(ea), np.array(eb); c0 = n + len(ea); quads = [c for c in corners if len(c[0]) == 4]; ci = 0
            for f, ms, k in corners:
                L = len(f); U = p.uv[k:k + L]; um = [(U[i] + U[(i + 1) % L]) / 2 for i in range(L)]
                if L == 4:
                    c = c0 + ci; ci += 1; uc = U.mean(0)
                    for i in range(4): F.append((f[i], ms[i], c, ms[i - 1])); uv += [U[i], um[i], uc, um[i - 1]]
                else:
                    for i in range(3): F.append((f[i], ms[i], ms[i - 1])); uv += [U[i], um[i], um[i - 1]]
                    F.append(tuple(ms)); uv += um
            Q = np.array([q[0] for q in quads], int).reshape(-1, 4); up = lambda v: np.concatenate([v, (v[ea] + v[eb]) / 2] + ([v[Q].mean(1)] if len(Q) else []))
            p = Piece(p.name, up(p.co), F, np.array(uv), up(p.W), {k: up(v) for k, v in p.at.items()}, **p.o)
        return p
    def push(self, d): self.co = self.co + self.normals * np.asarray(d, float).reshape(-1, 1); return self
    def flip(self):
        F, uv, k = [], [], 0
        for f in self.F: n = len(f); F.append(f[::-1]); uv.append(self.uv[k:k + n][::-1]); k += n
        self.F, self.uv = F, np.concatenate(uv); return self


def edges(F): return np.array(sorted({(min(f[k], f[(k + 1) % len(f)]), max(f[k], f[(k + 1) % len(f)])) for f in F for k in range(len(f))}))
def border(F):
    n = {}
    for f in F:
        for k in range(len(f)): e = (min(f[k], f[(k + 1) % len(f)]), max(f[k], f[(k + 1) % len(f)])); n[e] = n.get(e, 0) + 1
    return np.array([e for e, c in n.items() if c == 1]).reshape(-1, 2)
def rim(p, where=None, far=.2):
    """Metres to the open edge of the piece (or to the part of it where `where` holds)."""
    d = np.full(len(p.co), far); b = np.unique(border(p.F)).astype(int); b = b if where is None else b[np.asarray(where)[b]]; d[b] = 0; E = edges(p.F); L = np.linalg.norm(p.co[E[:, 0]] - p.co[E[:, 1]], axis=1)
    for _ in range(200):
        o = d.copy(); np.minimum.at(d, E[:, 0], o[E[:, 1]] + L); np.minimum.at(d, E[:, 1], o[E[:, 0]] + L)
        if np.allclose(o, d): break
    return d
def in_metres(p):
    """What is cut from the body keeps the body's UVs, some twenty times too small for a weave or a ring of mail: brought to the scale of the cloth."""
    k, areas = 0, [0., 0.]; uv = np.asarray(p.uv, float)
    for f in p.F:
        q, t = p.co[list(f)], uv[k:k + len(f)]; k += len(f)
        for i in range(1, len(f) - 1): u, v = t[i] - t[0], t[i + 1] - t[0]; areas[0] += np.linalg.norm(np.cross(q[i] - q[0], q[i + 1] - q[0])); areas[1] += abs(u[0] * v[1] - u[1] * v[0])
    p.uv = uv * (areas[0] / areas[1]) ** .5; return p
def flatten(p, sweeps=1500):
    """The UVs of an open sheet, eased until they keep its lengths, so the weave does not shear where the cut is slanted. A closed piece is left alone."""
    L = np.array([v for f in p.F for v in f]); q = np.zeros((len(p.co), 2)); q[L] = p.uv
    if abs(q[L] - p.uv).max() > 1e-5: return p
    E = np.array(sorted({(min(f[i], f[j]), max(f[i], f[j])) for f in p.F for i in range(len(f)) for j in range(i)})); a, b = E.T; d = np.linalg.norm(p.co[a] - p.co[b], axis=1); n = np.bincount(E.ravel(), minlength=len(q))[:, None]
    for _ in range(sweeps): e = q[a] - q[b]; l = np.linalg.norm(e, axis=1); c = e * (.5 * (d - l) / l.clip(1e-9))[:, None]; q += 1.4 * np.stack([np.bincount(a, c[:, k], len(q)) - np.bincount(b, c[:, k], len(q)) for k in (0, 1)], 1) / n
    p.uv = q[L]; return p
def even(v, F, times=8, k=.6):
    """Any measure per vertex, spread over its neighbours."""
    E = edges(F); n = np.bincount(E.ravel(), minlength=len(v)).clip(1); n = n[:, None] if v.ndim > 1 else n
    for _ in range(times): S = np.zeros_like(v); np.add.at(S, E[:, 0], v[E[:, 1]]); np.add.at(S, E[:, 1], v[E[:, 0]]); v = v * (1 - k) + S / n * k
    return v


def loft(name, rows, n, ring, gap=None, **o):
    """`rows` rings of `n` points; ring(v, a) → xyz, a = 0 at the front and growing toward the figure's left. gap(v): half the angle left open at the front."""
    v = np.linspace(0, 1, rows); A = np.array([[2 * np.pi * i / n if gap is None else gap(t) + (2 * np.pi - 2 * gap(t)) * i / (n - 1) for i in range(n)] for t in v]); co = np.array([ring(t, a) for t, r in zip(v, A) for a in r], float); m = n if gap is None else n - 1
    F = [(j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n) for j in range(rows - 1) for i in range(m)]
    g = co.reshape(rows, n, 3); w = np.linalg.norm(np.diff(g, axis=1, append=g[:, :1]), axis=2)[:, :m].sum(1); h = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(g, axis=0), axis=2).mean(1))]); w = np.maximum(w, w.max() * .35)
    uv = np.array([((i + di) / m * w[j + dj] + (w.max() - w[j + dj]) / 2, -h[j + dj]) for j in range(rows - 1) for i in range(m) for di, dj in ((0, 0), (0, 1), (1, 1), (1, 0))])
    return Piece(name, co, F, uv, at={'v': np.repeat(v, n), 'a': A.ravel()}, **o)


def sweep(name, path, half, thick, up, closed=False, sides=None, **o):
    """A strap (half its width across, `thick`) or, with `sides`, a round cord along a path; `up` is the outward normal at each point."""
    P = np.asarray(path, float); U = np.asarray(up, float) * np.ones_like(P); n = len(P); T = np.roll(P, -1, 0) - np.roll(P, 1, 0)
    if not closed: T[0], T[-1] = P[1] - P[0], P[-1] - P[-2]
    T /= np.linalg.norm(T, axis=1, keepdims=True); U = U - T * (U * T).sum(1, keepdims=True); U /= np.linalg.norm(U, axis=1, keepdims=True).clip(1e-9); S = np.cross(T, U); h = np.broadcast_to(np.asarray(half, float), n); t = np.broadcast_to(np.asarray(thick, float), n)
    prof = [(np.sin(a), np.cos(a)) for a in np.linspace(0, 2 * np.pi, sides, endpoint=False)] if sides else [(-1, .15), (-.9, 1), (0, 1.12), (.9, 1), (1, .15), (.9, -.0), (0, -.0), (-.9, -.0)]
    m = len(prof); co = np.array([P[i] + S[i] * x * h[i] + U[i] * y * t[i] for i in range(n) for x, y in prof]); q = n if closed else n - 1
    F = [(i * m + k, i * m + (k + 1) % m, ((i + 1) % n) * m + (k + 1) % m, ((i + 1) % n) * m + k) for i in range(q) for k in range(m)]; L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.vstack([P, P[:1]]), axis=0), axis=1))]); r = np.concatenate([[0], np.cumsum([np.hypot((prof[(k + 1) % m][0] - prof[k][0]) * h.mean(), (prof[(k + 1) % m][1] - prof[k][1]) * t.mean()) for k in range(m)])])
    uv = np.array([(L[i + di], r[k + dk]) for i in range(q) for k in range(m) for di, dk in ((0, 0), (0, 1), (1, 1), (1, 0))])
    if not closed:  # ends
        for e, s in ((0, 1), (n - 1, -1)): f = [e * m + k for k in range(m)][::-s]; c = len(co); co = np.vstack([co, co[f].mean(0)]); F += [(f[k], f[(k + 1) % m], c) for k in range(m)]; uv = np.vstack([uv, np.zeros((3 * m, 2)) + [L[e if e < n else -1], 0]])
    return Piece(name, co, F, uv, at={'s': np.concatenate([np.repeat(L[:n], m), np.full(len(co) - n * m, 0.)]), 'x': np.concatenate([np.tile([x for x, _ in prof], n), np.zeros(len(co) - n * m)])}, **o)


def lathe(name, prof, sides=16, at=(0, 0, 0), axis=(0, 0, 1), squash=(1, 1), **o):
    """A turned piece: prof is (radius, height) from below up."""
    z = unit(axis); x = unit(np.cross((0, 1, .01), z)); y = np.cross(z, x); prof = np.asarray(prof, float); m = len(prof); co = np.array([np.asarray(at) + x * r * squash[0] * np.cos(a) + y * r * squash[1] * np.sin(a) + z * h for r, h in prof for a in np.linspace(0, 2 * np.pi, sides, endpoint=False)])
    F = [(j * sides + i, j * sides + (i + 1) % sides, (j + 1) * sides + (i + 1) % sides, (j + 1) * sides + i) for j in range(m - 1) for i in range(sides)]; L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(prof, axis=0).T))]); w = 2 * np.pi * prof[:, 0].max()
    return Piece(name, co, F, [((i + di) / sides * w, L[j + dj]) for j in range(m - 1) for i in range(sides) for di, dj in ((0, 0), (1, 0), (1, 1), (0, 1))], **o)


def merge(name, *ps, **o):
    co, F, uv, W, n = [], [], [], [], 0; keys = {k for p in ps for k in p.at if k[0] != '_'}
    for p in ps: co.append(p.co); F += [tuple(i + n for i in f) for f in p.F]; uv.append(p.uv); W.append(p.W); n += len(p.co)
    return Piece(name, np.concatenate(co), F, np.concatenate(uv), np.concatenate(W), {k: np.concatenate([p.at.get(k, np.zeros(len(p.co))) for p in ps]) for k in keys}, **{**ps[0].o, **o})


def nearest(q, p, chunk=2000):
    out = np.empty(len(q), int)
    for i in range(0, len(q), chunk): d = ((q[i:i + chunk, None] - p[None]) ** 2).sum(2) if len(p) < 3000 else (q[i:i + chunk] ** 2).sum(1)[:, None] - 2 * q[i:i + chunk] @ p.T + (p ** 2).sum(1); out[i:i + chunk] = d.argmin(1)
    return out
def follow(p, body, times=10):
    """Bone weights of the skin beneath each vertex, evened out."""
    W = even(body.W[nearest(p.co, body.co)].astype(float), p.F, times); p.W = (W / W.sum(1, keepdims=True).clip(1e-9)).astype(np.float32); return p
def stick(p, **bones): p.W[:] = 0; [p.W.__setitem__((slice(None), IX[b]), w) for b, w in bones.items()]; return p


def load(path, J):
    """Pieces of folk_body.py, weights renamed to our bones."""
    D = np.load(path); out = {}
    for k in sorted({n[:-3] for n in D.files if n.endswith('_co')}):
        size, loop = D[k + '_size'], D[k + '_loop']; end = np.cumsum(size); F = [tuple(loop[e - s:e]) for s, e in zip(size, end)]; W = np.zeros((len(D[k + '_co']), len(BONES)), np.float32)
        for i, n in enumerate(D[k + '_names']):
            if str(n) in MPFB: W[:, IX[MPFB[str(n)]]] += D[k + '_W'][:, i]
        W /= W.sum(1, keepdims=True).clip(1e-6); out[k] = Piece(k, D[k + '_co'], F, D[k + '_uv'], W)
    return out


def save(path, pieces, **more):
    """Everything in one .npz without pickles (Blender's numpy is another one)."""
    D = {k: np.asarray(v) for k, v in more.items()}; D['names'] = np.array([p.name for p in pieces]); D['mats'] = np.array([p.o.get('mat', 'skin') for p in pieces]); D['bones'] = np.array(BONES)
    for i, p in enumerate(pieces):
        D.update({f'{i}_co': p.co.astype(np.float32), f'{i}_size': np.array([len(f) for f in p.F], np.int32), f'{i}_loop': np.array([v for f in p.F for v in f], np.int32), f'{i}_uv': p.uv.astype(np.float32), f'{i}_W': p.W.astype(np.float32), f'{i}_tris': np.array(p.o.get('tris', 0)), f'{i}_dens': np.array(p.o.get('dens', 1.)), f'{i}_thin': np.array(p.o.get('thin', 0))})
        if 'nor' in p.o: D[f'{i}_nor'] = p.o['nor'].astype(np.float32)
        for k, v in p.at.items(): D[f'{i}@{k}'] = np.asarray(v, np.float32)
    np.savez_compressed(path, **D)
def read(path):
    D = np.load(path); out = []
    for i, (n, m) in enumerate(zip(D['names'], D['mats'])):
        e = np.cumsum(D[f'{i}_size']); L = D[f'{i}_loop']; o = dict(mat=str(m), tris=int(D[f'{i}_tris']), dens=float(D[f'{i}_dens']), thin=int(D[f'{i}_thin']))
        if f'{i}_nor' in D.files: o['nor'] = D[f'{i}_nor']
        out.append(Piece(str(n), D[f'{i}_co'], [tuple(L[b - s:b]) for s, b in zip(D[f'{i}_size'], e)], D[f'{i}_uv'], D[f'{i}_W'], {k.split('@')[1]: D[k] for k in D.files if k.startswith(f'{i}@')}, **o))
    return out, D
