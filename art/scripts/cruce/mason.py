"""Masonry and joinery from scans (scans.py): a wall is a sheet with the relief of a real wall, and stones, boards and logs are cut one by one,
each with its own piece of the scan. A `Mason` answers to the slots and calls of `Hew`: `grey` is cut stone, `oak` weathered wood, and so on."""
import functools

import scans
from gorge import *

NAME = dict(grey='stone', ashlar='stone', oak='wood', flag='flags', slate='tiles', adobe='plaster', leather='hide')
SIZE = dict(blocks=2.7, rubble=3.1, broken=2.9, stone=1.35, plaster=2.6, flags=3.0, tiles=2.5, wood=.80, deck=.80, straw=2.2, hide=1.1, slab=4.1)  # cells to one repeat of each scan
DEEP = dict(blocks=2.8, rubble=1.1, broken=.62, plaster=.7, flags=1.1, tiles=2.6, straw=1.6)  # how far its relief is carried
WOOD = {'wood', 'deck'}
hew.GRAIN.update(SIZE)


@njit(parallel=True, cache=True)
def _fuzz(q, f, s, o):
    r = np.empty(len(q))
    for i in prange(len(q)): r[i] = fbm(q[i, 0] * f, q[i, 1] * f, q[i, 2] * f, s, 0, o, False)
    return r


def fuzz(P, f, s, o):
    """fbm at each of many points."""
    return _fuzz(np.ascontiguousarray(P, float).reshape(-1, 3), f, s, o).reshape(P.shape[:-1])


def look(a, u, v):
    """A repeating picture at u, v (in repeats), between its points."""
    n = len(a); x, y = np.mod(u, 1) * n, np.mod(v, 1) * n; i, j = x.astype(int), y.astype(int); f, g = x - i, y - j; i %= n; j %= n; k, l = (i + 1) % n, (j + 1) % n
    return (a[j, i] * (1 - f) + a[j, k] * f) * (1 - g) + (a[l, i] * (1 - f) + a[l, k] * f) * g


@functools.cache
def shell(n):
    """The skin of a box of n[0] x n[1] x n[2] parts: where each point is along each axis, its face, and its triangles."""
    at, face, T, base = [], [], [], 0
    for a in range(3):
        u, v = (a + 1) % 3, (a + 2) % 3
        for g in (0, 1):
            I, J = np.meshgrid(np.arange(n[u] + 1), np.arange(n[v] + 1)); q = np.zeros((I.size, 3), int); q[:, a], q[:, u], q[:, v] = g * n[a], I.ravel(), J.ravel(); at.append(q); face.append(np.full(I.size, a * 2 + g))
            k = np.arange(I.size).reshape(I.shape) + base; s = np.stack([k[:-1, :-1], k[:-1, 1:], k[1:, 1:], k[1:, :-1]], -1).reshape(-1, 4); s = s if g else s[:, ::-1]; T += [s[:, [0, 1, 2]], s[:, [0, 2, 3]]]; base += I.size
    return np.concatenate(at), np.concatenate(face), np.concatenate(T)


def eased(U, V, on, step):
    """The points round a hole, moved to where its edge runs smooth instead of from square to square."""
    p = np.pad(on.astype(float), 2, 'edge'); p = (p[:-1, :-1] + p[1:, :-1] + p[:-1, 1:] + p[1:, 1:]) / 4; F = (p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:] + 2 * p[1:-1, 1:-1]) / 6
    e = np.pad(on, 1, 'edge'); n = e[:-1, :-1].astype(int) + e[1:, :-1] + e[:-1, 1:] + e[1:, 1:]; gv, gu = np.gradient(F); k = np.where((n > 0) & (n < 4), (.5 - F) / np.maximum(gu * gu + gv * gv, .02), 0); du, dv = np.clip(k * gu, -.55, .55), np.clip(k * gv, -.55, .55)
    du[:, [0, -1]] = 0; dv[[0, -1]] = 0; return U + du * step, V + dv * step


def box():
    """A box's six faces by its corners (CORNER), each counter-clockwise from outside: -x, +x, -y, +y, -z, +z."""
    at = {tuple(int(k) for k in c): i for i, c in enumerate(CORNER)}; Q = []
    for a in range(3):
        for g in (-1, 1):
            q = []
            for p, r in ((-1, -1), (1, -1), (1, 1), (-1, 1)): c = [0, 0, 0]; c[a], c[(a + 1) % 3], c[(a + 2) % 3] = g, p, r; q.append(at[tuple(c)])
            Q.append(q if g > 0 else q[::-1])
    return np.array(Q)


BOX = box()


class Mason(Rock):
    walls = 'rubble'  # the masonry of `courses`
    fine = .058  # how close the points of a wall stand; stones are chipped only where it is this fine
    round_ = None

    def add(self, slot, P, N, tri, col, uv=None, mask=0., fold='own'):
        slot = NAME.get(slot, slot)
        if uv is not None or slot not in SIZE: return super().add(slot, P, N, tri, col, uv, mask, fold)
        P, N, tri = np.asarray(P, float).reshape(-1, 3), np.asarray(N, float).reshape(-1, 3), np.asarray(tri, int).reshape(-1, 3); o = self.rnd.random(2)
        if self.round_ and slot in WOOD:  # turned: the grain runs up its axis
            c, k, n = self.round_; m = len(P) // (n + 1); return super().add(slot, P, N, tri, col, np.column_stack([np.tile(np.linspace(0, 1, n + 1), m) + o[0], (P - c) @ k / SIZE[slot] / 1.5 + o[1]]), mask, fold)
        g = np.abs(np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]])).argmax(1); use, inv = np.unique(tri * 3 + g[:, None], return_inverse=True); src, a = use // 3, use % 3  # from the side it faces most; points where that changes are split
        UV = np.where((a == 0)[:, None], P[src][:, [2, 1]], np.where((a == 1)[:, None], P[src][:, [0, 2]], P[src][:, [0, 1]])) / SIZE[slot] + o; pick = lambda v: v[src] if isinstance(v, np.ndarray) and v.ndim and len(v) == len(P) and (v.ndim == 2 or len(P) != 3) else v
        super().add(slot, P[src], N[src], inv.reshape(-1, 3), pick(np.asarray(col, float)), UV, pick(np.asarray(mask)) if np.ndim(mask) else mask, pick(fold) if isinstance(fold, np.ndarray) else fold)

    def turned(self, slot, at, profile, col=1., n=16, axis=UP, wob=0., **kw):
        self.round_ = (np.asarray(at, float), across(axis)[2], n); super().turned(slot, at, profile, col, n, axis, wob, **kw); self.round_ = None

    # ---------------------------------------------------------------- walls
    def sheet(self, at, n, u0, u1, v0, v1, slot, out=0., th=.3, keep=None, fold=None, soot=0., tone=1., step=None, flip=False, wave=.03, slip=None):
        """A wall: `at(u, v, w)` its points, `n` the way it faces (or n(u, v)); `keep(u, v)`: where it stands, asked quad by quad; its edges are `th` thick.
        `fold`: as in `courses`. `slip`: which stretch of the scan it is."""
        step = step or self.fine; nu, nv = max(1, round((u1 - u0) / step)), max(1, round((v1 - v0) / step)); U, V = np.meshgrid(np.linspace(u0, u1, nu + 1), np.linspace(v0, v1, nv + 1)); S = SIZE[slot]; o = self.rnd.random(2) if slip is None else slip
        q = at(U, V, np.zeros_like(U)); on = np.ones((nv, nu), bool)
        if keep:
            w = q[:-1, :-1]; on = np.vectorize(keep, otypes=[bool])((U[:-1, :-1] + U[1:, 1:]) / 2 + .16 * fuzz(w, 3.1, 71, 2), (V[:-1, :-1] + V[1:, 1:]) / 2 + .16 * fuzz(w, 3.1, 77, 2))
            if not on.any(): return
            U, V = eased(U, V, on, step); q = at(U, V, np.zeros_like(U))
        h = look(scans.height(scans.WALLS[slot][0]), U / S + o[0], V / S + o[1]) * S * DEEP[slot]; low = fuzz(q, .42, 31, 3); D = h + low * wave; P = at(U, V, out + D); N = np.broadcast_to(n(U, V) if callable(n) else n, P.shape)
        g = unit(np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0))) * (-1 if flip else 1); N = unit(N * .8 + g * .2)
        hue = fuzz(q, .9, 47, 3); c = (tone * (1 + .34 * low + .16 * fuzz(q, 2.6, 51, 2)))[..., None] * (1 + hue[..., None] * np.array((.22, .03, -.20))) * np.clip(.90 + h[..., None] / (S * .02), .62, 1.12); c = c * np.asarray(self.tint, float)
        m = np.clip(soot + fuzz(q, .5, 61, 3) * .55 * (soot > 0), 0, 1) if np.isscalar(soot) else np.vectorize(soot)(U, V); W = None
        if fold: W = np.zeros((*U.shape, 3)); W[:] = (0, 0, -99); W[V > fold[0]] = (fold[1], self.house, 1) if fold[1] else (0, 0, -99)
        elif self.fold is not None: W = np.zeros((*U.shape, 3)); W[:] = self.fold
        i = np.arange(U.size).reshape(U.shape); a, b, d, e = i[:-1, :-1][on], i[:-1, 1:][on], i[1:, 1:][on], i[1:, :-1][on]; T = np.concatenate([np.column_stack([a, b, d]), np.column_stack([a, d, e])]); T = T[:, ::-1] if flip else T
        used = np.unique(T); to = np.zeros(U.size, int); to[used] = np.arange(len(used)); flat = lambda A, k: A.reshape(-1, k)[used]; UV = np.dstack([U / S + o[0], V / S + o[1]])
        self.add(slot, flat(P, 3), flat(N, 3), to[T], flat(c, 3), flat(UV, 2), mask=m.ravel()[used], fold=flat(W, 3) if W is not None else None)
        pad = np.zeros((nv + 2, nu + 2), bool); pad[1:-1, 1:-1] = on; j, k = np.nonzero(on); B = at(U, V, out + D - th); E = []
        for dj, dk, p, r in ((-1, 0, (0, 0), (0, 1)), (1, 0, (1, 1), (1, 0)), (0, -1, (1, 0), (0, 0)), (0, 1, (0, 1), (1, 1))): s = ~pad[j + 1 + dj, k + 1 + dk]; E.append(np.column_stack([i[j[s] + p[0], k[s] + p[1]], i[j[s] + r[0], k[s] + r[1]], np.full(s.sum(), dj), np.full(s.sum(), dk)]))
        E = np.concatenate(E); p, r = E[:, 0], E[:, 1]; F_, B_ = P.reshape(-1, 3), B.reshape(-1, 3); Q = np.stack([F_[p], B_[p], B_[r], F_[r]], 1); Q = Q[:, ::-1] if flip else Q; w = E[:, 2:][:, ::-1] * th / S; uv = UV.reshape(-1, 2); R = np.stack([uv[p], uv[p] - w, uv[r] - w, uv[r]], 1); R = R[:, ::-1] if flip else R; C = c.reshape(-1, 3)
        idx = np.stack([p, p, r, r], 1).ravel(); idx = np.stack([r, r, p, p], 1).ravel() if flip else idx; self.faces(slot, Q, C[idx] * np.tile((1, .55, .55, 1), len(p))[:, None], R.reshape(-1, 2), mask=m.ravel()[idx], fold=W.reshape(-1, 3)[idx] if W is not None else None)

    tint = (1., 1., 1.)

    def courses(self, W, u0, u1, v0, v1, spans=None, gone=None, th=.36, hh=None, ll=None, fold=None, soot=0., out=0., slot=None):
        """A stretch of wall. `spans(v)`: the parts of a height that are wall; `gone(u, v)`: what fell; `fold`: (height over which it leaves, side)."""
        keep = None if not spans and not gone else lambda u, v: not (gone and gone(u, v)) and (not spans or any(a <= u <= b for a, b in spans(v)))
        self.sheet(W.at, W.n, u0, u1, v0, v1, slot or self.walls, out, th, keep, fold, soot); self.side(None) if fold else None

    def drum(self, x, z, rad, y0, y1, slot=None, **kw):
        c = np.array((x, 0., z)); k = lambda u: np.stack([np.cos(-u / rad), np.zeros_like(u), np.sin(-u / rad)], -1); self.sheet(lambda u, v, w: c + k(u) * (rad + np.asarray(w))[..., None] + v[..., None] * UP, lambda u, v: k(u), 0, 2 * math.pi * rad, y0, y1, slot or self.walls, **kw)

    # ---------------------------------------------------------------- pieces
    def cut(self, s, b, n, chips, rough):
        """A piece of half size `s`, its edges rounded by `b` and knocked off here and there: points, normals, faces, triangles."""
        ix, face, T = shell(tuple(n)); P = np.empty((len(ix), 3)); r = self.rnd
        for k in range(3): g = np.r_[-1, np.linspace(-1 + b / s[k], 1 - b / s[k], n[k] - 1), 1] * s[k]; P[:, k] = g[ix[:, k]]
        core = np.clip(P, -(s - b), s - b); d = P - core; ax = np.zeros_like(P); ax[np.arange(len(P)), face // 2] = face % 2 * 2 - 1; N = unit(d + ax * 1e-4); P = core + N * np.where(np.abs(d).max(1, keepdims=True) > 0, b, 0)
        for _ in range(chips):
            w = r.choice((-1., 1.), 3) * r.uniform(.35, 1, 3); w[r.integers(3)] *= r.random() < .45; w = unit(w); off = np.abs(w * s).sum() - b - r.uniform(.012, .055) * min(1, s.min() / .12); e = P @ w - off; hit = e > 0; P[hit] -= np.outer(e[hit], w); N[hit] = unit(N[hit] * .35 + w)
        if rough: P += N * (fuzz(P + r.uniform(0, 90, 3), 5.5, 5, 3) * rough)[:, None]
        return P, N, face, T

    def block(self, slot, at, size, basis=None, col=1., bevel=.02, rough=0., uv=None, **kw):
        slot = NAME.get(slot, slot); size = np.asarray(size, float); s = size / 2; B = np.eye(3) if basis is None else np.asarray(basis, float); r = self.rnd
        if slot not in ('stone', *WOOD): return super().block(slot, at, size, basis, col, bevel, rough, None if slot in SIZE else uv, **kw)
        wood = slot in WOOD; L = int(np.argmax(s)); big = self.fine < .07 and (size.max() > .5 if wood else size.min() > .09)
        if big:
            b = min(bevel * (.8 if wood else .75), *(s * .6)); n = np.clip(np.round(size / (.14 if wood else .10)), 1, 5 if wood else 8).astype(int) + 2; n[L] = min(22, round(size[L] / .22) + 2) if wood else n[L]
            P, N, face, T = self.cut(s, b, n, r.integers(1, 4) if wood else r.integers(2, 6), .007 if wood else .018)
        elif wood and self.fine >= .09 and bevel < .03:  # seen from afar its edges are finer than a pixel
            V = CORNER * s + r.uniform(-rough, rough, (8, 3)); P = V[BOX].reshape(-1, 3); a = np.repeat(np.arange(3), 8); face = a * 2 + np.tile(np.repeat((0, 1), 4), 3); N = np.zeros((24, 3)); N[np.arange(24), a] = face % 2 * 2 - 1; T = (np.arange(6)[:, None, None] * 4 + np.array(((0, 1, 2), (0, 2, 3)))).reshape(-1, 3)
        else:
            b = min(bevel, *(s * .7)); V = CORNER[:, None] * s + r.uniform(-rough, rough, (8, 3))[:, None] - CORNER[:, None] * b * (1 - np.eye(3)); P = V[CUT[:, 0], CUT[:, 1]]; Q, t = P[:72].reshape(-1, 4, 3), P[72:].reshape(-1, 3, 3); N = np.concatenate([np.repeat(unit(np.cross(Q[:, 2] - Q[:, 0], Q[:, 3] - Q[:, 1])), 4, 0), np.repeat(unit(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])), 3, 0)]); T = CUTS
            a = np.abs(np.concatenate([np.repeat(N[:72:4], 4, 0), N[72:]])).argmax(1); face = a * 2 + (np.take_along_axis(N, a[:, None], 1)[:, 0] > 0)
        o = r.random(2); a = face // 2
        if wood: q = [k for k in range(3) if k != L]; x = np.where(a == q[0], P[:, q[1]], P[:, q[0]]); y = P[:, L] / 1.6; UV = np.column_stack([x, y]) / SIZE[slot]
        else: UV = np.where((a == 0)[:, None], P[:, [2, 1]], np.where((a == 1)[:, None], P[:, [0, 2]], P[:, [0, 1]])) / SIZE[slot]
        self.add(slot, P @ B + np.asarray(at, float), N @ B, T, col, UV + o + face[:, None] * .37, **kw)

    def slates(self, a, b, c, d, gone=None, tone=1.):
        """A slope of slates: a-b its eave, d-c its ridge (seen from outside, counter-clockwise); `gone(p)`: where they have slid off."""
        a, b, c, d = (np.array(p, float) for p in (a, b, c, d)); x = unit(b - a); n = unit(np.cross(b - a, (d + c) / 2 - a)); y = np.cross(n, x); st = max(self.fine, .062) * 1.1; nu, nv = max(2, round(np.linalg.norm(b - a) / st)), max(2, round(np.linalg.norm((c + d) / 2 - (a + b) / 2) / st)); S, T = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1)); S, T = S[..., None], T[..., None]
        q = (a * (1 - S) + b * S) * (1 - T) + (d * (1 - S) + c * S) * T; Z = SIZE['tiles']; o = self.rnd.random(2); u, v = (q - a) @ x, (q - a) @ y; h = look(scans.height(scans.WALLS['tiles'][0]), u / Z + o[0], v / Z + o[1]) * Z * DEEP['tiles']; low = fuzz(q, .5, 33, 3); P = q + n * (h + .03 + .06 * low)[..., None]; col = (tone * (1 + .4 * low + .3 * fuzz(q, 2.2, 35, 2)))[..., None] * np.array((1., 1., 1.)) * np.asarray(self.tint, float)
        on = np.ones((nv, nu), bool) if not gone else np.array([[not gone(p) for p in r] for r in (q[:-1, :-1] + q[1:, 1:]) / 2]); i = np.arange(q[..., 0].size).reshape(q.shape[:2]); f = np.stack([i[:-1, :-1][on], i[:-1, 1:][on], i[1:, 1:][on], i[1:, :-1][on]], -1); UV = np.dstack([u / Z + o[0], v / Z + o[1]]).reshape(-1, 2); g = unit(np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0))); N = unit(n * .8 + np.nan_to_num(g) * .2)
        self.add('tiles', P, N, np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]), col.reshape(-1, 3), UV)
        e, w = P[0], P[0] - n * .08; self.faces('tiles', np.stack([e[:-1], w[:-1], w[1:], e[1:]], 1), col[0, 0] * .55, np.stack([UV[:nu], UV[:nu] - (0, .03), UV[1:nu + 1] - (0, .03), UV[1:nu + 1]], 1).reshape(-1, 2))
