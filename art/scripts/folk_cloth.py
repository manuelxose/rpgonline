"""Cloth for the people of Saradyn: an XPBD solver over a moving body, so that habits, mantles and bandages fall and gather by themselves.

Needs numpy and numba (system Python): it runs outside Blender's queue in seconds. A garment is a quad or triangle mesh with rest
lengths taken from its cut (or from another shape), grown where the tailor gathers cloth. See drape().
"""
import numpy as np
from numba import njit, prange


@njit(cache=True, fastmath=True, inline='always')
def _closest(p0, p1, p2, X, a, b, c):  # closest point of a triangle, as barycentric weights (Ericson). Scalars: arrays would be allocated
    a0, a1, a2 = X[a, 0], X[a, 1], X[a, 2]; b0, b1, b2 = X[b, 0], X[b, 1], X[b, 2]; c0, c1, c2 = X[c, 0], X[c, 1], X[c, 2]
    u0, u1, u2, v0, v1, v2 = b0 - a0, b1 - a1, b2 - a2, c0 - a0, c1 - a1, c2 - a2; e0, e1, e2 = p0 - a0, p1 - a1, p2 - a2
    d1, d2 = u0 * e0 + u1 * e1 + u2 * e2, v0 * e0 + v1 * e1 + v2 * e2
    if d1 <= 0 and d2 <= 0: return 1., 0., 0.
    e0, e1, e2 = p0 - b0, p1 - b1, p2 - b2; d3, d4 = u0 * e0 + u1 * e1 + u2 * e2, v0 * e0 + v1 * e1 + v2 * e2
    if d3 >= 0 and d4 <= d3: return 0., 1., 0.
    vc = d1 * d4 - d3 * d2
    if vc <= 0 and d1 >= 0 and d3 <= 0: t = d1 / (d1 - d3); return 1 - t, t, 0.
    e0, e1, e2 = p0 - c0, p1 - c1, p2 - c2; d5, d6 = u0 * e0 + u1 * e1 + u2 * e2, v0 * e0 + v1 * e1 + v2 * e2
    if d6 >= 0 and d5 <= d6: return 0., 0., 1.
    vb = d5 * d2 - d1 * d6
    if vb <= 0 and d2 >= 0 and d6 <= 0: t = d2 / (d2 - d6); return 1 - t, 0., t
    va = d3 * d6 - d5 * d4
    if va <= 0 and d4 - d3 >= 0 and d5 - d6 >= 0: t = (d4 - d3) / ((d4 - d3) + (d5 - d6)); return 0., 1 - t, t
    k = 1. / (va + vb + vc); return 1 - (vb + vc) * k, vb * k, vc * k


@njit(cache=True)
def _grid(X, T, h, pad):
    lo = np.empty(3); hi = np.empty(3)
    for k in range(3): lo[k] = X[:, k].min() - pad - h; hi[k] = X[:, k].max() + pad + h
    n = ((hi - lo) / h).astype(np.int64) + 1; start = np.zeros(n[0] * n[1] * n[2] + 1, np.int64)
    items = start; fill = start
    for phase in range(2):
        if phase:
            for i in range(len(start) - 1): start[i + 1] += start[i]
            items = np.empty(start[-1], np.int64); fill = start[:-1].copy()
        for t in range(len(T)):
            a = np.empty(3, np.int64); b = np.empty(3, np.int64)
            for k in range(3): m = min(X[T[t, 0], k], X[T[t, 1], k], X[T[t, 2], k]) - pad; M = max(X[T[t, 0], k], X[T[t, 1], k], X[T[t, 2], k]) + pad; a[k] = int((m - lo[k]) / h); b[k] = int((M - lo[k]) / h)
            for i in range(a[0], b[0] + 1):
                for j in range(a[1], b[1] + 1):
                    for l in range(a[2], b[2] + 1):
                        c = (i * n[1] + j) * n[2] + l
                        if phase: items[fill[c]] = t; fill[c] += 1
                        else: start[c + 1] += 1
    return lo, n, start, items


@njit(cache=True, parallel=True, fastmath=True)
def _collide(x, xp, B, Bp, N, T, G, h, thick, deep, mu, W):
    lo, n, start, items = G; ball = np.empty((len(T), 4))  # a ball round each triangle: most are ruled out by it
    for t in range(len(T)):
        a, b, c = T[t, 0], T[t, 1], T[t, 2]; m = 0.
        for k in range(3): ball[t, k] = (B[a, k] + B[b, k] + B[c, k]) / 3
        for q in (a, b, c): m = max(m, (B[q, 0] - ball[t, 0]) ** 2 + (B[q, 1] - ball[t, 1]) ** 2 + (B[q, 2] - ball[t, 2]) ** 2)
        ball[t, 3] = np.sqrt(m)
    for i in prange(len(x)):
        if W[i] == 0: continue
        p0, p1, p2 = x[i, 0], x[i, 1], x[i, 2]; c0 = int((p0 - lo[0]) / h); c1 = int((p1 - lo[1]) / h); c2 = int((p2 - lo[2]) / h)
        if c0 < 0 or c1 < 0 or c2 < 0 or c0 >= n[0] or c1 >= n[1] or c2 >= n[2]: continue
        c = (c0 * n[1] + c1) * n[2] + c2; best = 1e9; far = deep + thick; a = b = e = 0; bu = bv = bw = q0 = q1 = q2 = 0.
        for k in range(start[c], start[c + 1]):
            t = items[k]; q = far + ball[t, 3]
            if (p0 - ball[t, 0]) ** 2 + (p1 - ball[t, 1]) ** 2 + (p2 - ball[t, 2]) ** 2 > q * q: continue
            i0, i1, i2 = T[t, 0], T[t, 1], T[t, 2]; u, v, w = _closest(p0, p1, p2, B, i0, i1, i2)
            r0 = u * B[i0, 0] + v * B[i1, 0] + w * B[i2, 0]; r1 = u * B[i0, 1] + v * B[i1, 1] + w * B[i2, 1]; r2 = u * B[i0, 2] + v * B[i1, 2] + w * B[i2, 2]; d2 = (p0 - r0) ** 2 + (p1 - r1) ** 2 + (p2 - r2) ** 2
            if d2 < best: best = d2; far = np.sqrt(d2); a = i0; b = i1; e = i2; bu = u; bv = v; bw = w; q0 = r0; q1 = r1; q2 = r2
        if best > 1e8: continue
        n0 = bu * N[a, 0] + bv * N[b, 0] + bw * N[e, 0]; n1 = bu * N[a, 1] + bv * N[b, 1] + bw * N[e, 1]; n2 = bu * N[a, 2] + bv * N[b, 2] + bw * N[e, 2]; l = max(np.sqrt(n0 * n0 + n1 * n1 + n2 * n2), 1e-9); n0 /= l; n1 /= l; n2 /= l
        s = (p0 - q0) * n0 + (p1 - q1) * n1 + (p2 - q2) * n2; dist = np.sqrt(best)
        if (s < 0 and dist > deep) or (s >= 0 and dist >= thick): continue
        if s >= 0 and dist > 1e-6: n0 = (p0 - q0) / dist; n1 = (p1 - q1) / dist; n2 = (p2 - q2) / dist; s = dist
        else: s = -dist
        y0, y1, y2 = q0 + n0 * thick, q1 + n1 * thick, q2 + n2 * thick
        m0 = y0 - xp[i, 0] - (q0 - (bu * Bp[a, 0] + bv * Bp[b, 0] + bw * Bp[e, 0])); m1 = y1 - xp[i, 1] - (q1 - (bu * Bp[a, 1] + bv * Bp[b, 1] + bw * Bp[e, 1])); m2 = y2 - xp[i, 2] - (q2 - (bu * Bp[a, 2] + bv * Bp[b, 2] + bw * Bp[e, 2])); f = m0 * n0 + m1 * n1 + m2 * n2
        m0 -= n0 * f; m1 -= n1 * f; m2 -= n2 * f; L = np.sqrt(m0 * m0 + m1 * m1 + m2 * m2); lim = mu * (thick - s); k = 1. if L < lim else lim / max(L, 1e-9); x[i, 0] = y0 - m0 * k; x[i, 1] = y1 - m1 * k; x[i, 2] = y2 - m2 * k


@njit(cache=True, fastmath=True)
def _springs(x, W, I, L, alpha, dt2, only_push):
    for c in range(len(I)):
        i, j = I[c, 0], I[c, 1]; w = W[i] + W[j]
        if w == 0: continue
        d0, d1, d2 = x[i, 0] - x[j, 0], x[i, 1] - x[j, 1], x[i, 2] - x[j, 2]; n = np.sqrt(d0 * d0 + d1 * d1 + d2 * d2) + 1e-12; C = n - L[c]
        if only_push and C > 0: continue
        s = -C / (w + alpha[c] / dt2) / n; a, b = s * W[i], s * W[j]; x[i, 0] += a * d0; x[i, 1] += a * d1; x[i, 2] += a * d2; x[j, 0] -= b * d0; x[j, 1] -= b * d1; x[j, 2] -= b * d2


@njit(cache=True, fastmath=True)
def _self(x, x0, W, r):  # vertices of far parts of the cloth keep `r` apart
    n = len(x); h = r * 1.05; M = 2 * n + 1; key = np.empty(n, np.int64); start = np.zeros(M + 1, np.int64)
    ix = np.floor(x / h).astype(np.int64)
    for i in range(n): key[i] = ((ix[i, 0] * 73856093) ^ (ix[i, 1] * 19349663) ^ (ix[i, 2] * 83492791)) % M; start[key[i] + 1] += 1
    for i in range(M): start[i + 1] += start[i]
    fill = start[:-1].copy(); item = np.empty(n, np.int64)
    for i in range(n): item[fill[key[i]]] = i; fill[key[i]] += 1
    for i in range(n):
        for a in range(-1, 2):
            for b in range(-1, 2):
                for c in range(-1, 2):
                    k = (((ix[i, 0] + a) * 73856093) ^ ((ix[i, 1] + b) * 19349663) ^ ((ix[i, 2] + c) * 83492791)) % M
                    for q in range(start[k], start[k + 1]):
                        j = item[q]
                        if j <= i: continue
                        d0, d1, d2 = x[i, 0] - x[j, 0], x[i, 1] - x[j, 1], x[i, 2] - x[j, 2]; l2 = d0 * d0 + d1 * d1 + d2 * d2
                        if l2 >= r * r or l2 < 1e-14: continue
                        if (x0[i, 0] - x0[j, 0]) ** 2 + (x0[i, 1] - x0[j, 1]) ** 2 + (x0[i, 2] - x0[j, 2]) ** 2 < 4.8 * r * r: continue
                        w = W[i] + W[j]
                        if w == 0: continue
                        l = np.sqrt(l2); s = .5 * (r - l) / l / w; u, v = s * W[i], s * W[j]; x[i, 0] += d0 * u; x[i, 1] += d1 * u; x[i, 2] += d2 * u; x[j, 0] -= d0 * v; x[j, 1] -= d1 * v; x[j, 2] -= d2 * v


@njit(cache=True, fastmath=True)
def normals(X, T):
    N = np.zeros_like(X)
    for t in range(len(T)):
        a, b, c = T[t, 0], T[t, 1], T[t, 2]; u0, u1, u2, v0, v1, v2 = X[b, 0] - X[a, 0], X[b, 1] - X[a, 1], X[b, 2] - X[a, 2], X[c, 0] - X[a, 0], X[c, 1] - X[a, 1], X[c, 2] - X[a, 2]; n0, n1, n2 = u1 * v2 - u2 * v1, u2 * v0 - u0 * v2, u0 * v1 - u1 * v0
        for i in (a, b, c): N[i, 0] += n0; N[i, 1] += n1; N[i, 2] += n2
    for i in range(len(N)): l = max(np.sqrt(N[i, 0] ** 2 + N[i, 1] ** 2 + N[i, 2] ** 2), 1e-12); N[i, 0] /= l; N[i, 1] /= l; N[i, 2] /= l
    return N


def tris(F): return np.array([t for f in F for t in ([(f[0], f[1], f[2]), (f[0], f[2], f[3])] if len(f) == 4 else [tuple(f)])], np.int64).reshape(-1, 3)


def springs(F):
    """Edges, shears and bends of a mesh. Along quads the bend joins every second vertex, as on graph paper."""
    edge, opp, shear = set(), {}, set()
    for f in F:
        n = len(f)
        for k in range(n):
            a, b = f[k], f[(k + 1) % n]; e = (min(a, b), max(a, b)); edge.add(e); opp.setdefault(e, []).append((f[(k - 1) % n], f[(k + 2) % n]) if n == 4 and a == e[0] else ((f[(k + 2) % n], f[(k - 1) % n]) if n == 4 else (f[(k + 2) % 3],) * 2))
        if n == 4: shear.add((min(f[0], f[2]), max(f[0], f[2]))); shear.add((min(f[1], f[3]), max(f[1], f[3])))
    bend = {(min(p, q), max(p, q)) for o in opp.values() if len(o) == 2 for p, q in zip(*o) if p != q}
    return [np.array(sorted(s), np.int64).reshape(-1, 2) for s in (edge, shear, bend)]


def drape(x, F, body, frames=60, settle=30, cut=None, grow=(1., 1.), pin=None, pins=None, thick=.005, mu=.35, bend=2e-4, shear=4e-5, stretch=1e-7, gravity=9.8, damp=.985, selfhit=.007, sub=10, it=1, sew=None, wind=None, extra=None, log=''):
    """Lets the cloth `x`, `F` (faces) fall on `body` = (list of vertex arrays, tris[, thickness]): one array stands still, several move through `frames`.

    cut: positions the rest lengths are read from (default x); grow: extra cloth as (across, along) or an array per vertex; pin: weight 0..1 of each
    vertex on `pins` (one array or as many as the body's); sew: pairs of vertices pulled together; it: sweeps over the threads per step; extra: list of more bodies.
    """
    rng = np.random.default_rng(1); x = np.array(x, float); cut = np.array(x if cut is None else cut, float); E, S, B = springs(F); bodies = [body, *(extra or [])]
    g = np.asarray(grow, float); per = g if g.ndim == 1 and len(g) == len(x) else None
    def rest(I): L = np.linalg.norm(cut[I[:, 0]] - cut[I[:, 1]], axis=1); return L * (per[I].mean(1) if per is not None else (g[0] + (g[1] - g[0]) * np.abs(cut[I[:, 0], 2] - cut[I[:, 1], 2]) / np.maximum(L, 1e-9)))
    sets = []
    for I, a, push in ((E, stretch, False), (S, shear, False), (B, bend, True)): o = rng.permutation(len(I)); I = I[o]; sets.append((I, rest(I), np.full(len(I), a), push))
    if sew is not None: sets.append((np.array(sew, np.int64), np.zeros(len(sew)), np.full(len(sew), 1e-6), False))
    pin = np.zeros(len(x)) if pin is None else np.asarray(pin, float); pins = [x.copy()] if pins is None else ([pins] if isinstance(pins, np.ndarray) else pins); W = np.where(pin > .995, 0., 1.); v = np.zeros_like(x); dt = 1 / 30 / sub; h = .035
    def at(keys, t): f = np.clip(t, 0, 1) * (len(keys) - 1); i = min(int(f), len(keys) - 2) if len(keys) > 1 else 0; return keys[0].astype(float) if len(keys) == 1 else keys[i] * (1 - (f - i)) + keys[i + 1] * (f - i)
    moving = any(len(b[0]) > 1 for b in bodies); frames = frames if moving else 0; prev = [at(b[0], 0) for b in bodies]; grids = [None] * len(bodies)
    for f in range(frames + settle):
        for s in range(sub):
            t = min(1., (f + (s + 1) / sub) / max(frames, 1)) if moving else 1.; now = [at(b[0], t) for b in bodies]; old = x.copy(); v[:, 2] -= gravity * dt
            if wind is not None: v += np.asarray(wind) * dt
            v *= damp; x = x + v * dt * (W > 0)[:, None]; P = at(pins, t); m = pin > 0; k = np.where(W[m] == 0, 1., 1 - (1 - np.minimum(pin[m], .999)) ** (10 / sub * .5)); x[m] += (P[m] - x[m]) * k[:, None]
            for I, L, a, push in sets:
                for _ in range(1 if push else it): _springs(x, W, I, L, a, dt * dt, push)
            if selfhit and s % 3 == 0: _self(x, cut, W, selfhit)
            for i, b in enumerate(bodies):
                T = b[1]
                if grids[i] is None or (moving and s % 2 == 0): grids[i] = _grid(now[i], T, h, .03)
                _collide(x, old, now[i], prev[i], normals(now[i], T), T, grids[i], h, b[2] if len(b) > 2 else thick, .03, mu, W)
            v = (x - old) / dt; sp = np.linalg.norm(v, axis=1); fast = sp > 4; v[fast] *= (4 / sp[fast])[:, None]; prev = now
        if f > frames + settle * .7: v *= .85
    if log: d = np.linalg.norm(v, axis=1); print('CLOTH', log, len(x), 'verts, still moving', round(float(np.quantile(d, .95)), 3), 'm/s, stretch', round(float(np.quantile(np.linalg.norm(x[E[:, 0]] - x[E[:, 1]], axis=1) / np.maximum(np.linalg.norm(cut[E[:, 0]] - cut[E[:, 1]], axis=1), 1e-9), .98)), 3))
    return x


def relax(x, F, times=2, k=.5, keep=None):
    """A few strokes of the iron: takes the pixel-sized creases a game mesh cannot show."""
    E = springs(F)[0]; n = np.bincount(E.ravel(), minlength=len(x)).clip(1)[:, None]; x = np.array(x, float)
    for s in range(times):
        for q in (k, -k * .92):
            S = np.zeros_like(x); np.add.at(S, E[:, 0], x[E[:, 1]]); np.add.at(S, E[:, 1], x[E[:, 0]]); d = S / n - x
            if keep is not None: d[keep] = 0
            x = x + q * d
    return x


if __name__ == '__main__':  # a square of cloth on a ball: it covers it, does not sink in and does not stretch
    import time; n = 60; u, w = np.meshgrid(np.linspace(-.5, .5, n), np.linspace(-.5, .5, n)); x = np.stack([u.ravel(), w.ravel(), np.full(n * n, .33)], 1); F = [(j * n + i, j * n + i + 1, j * n + i + 1 + n, j * n + i + n) for j in range(n - 1) for i in range(n - 1)]
    a, b = np.meshgrid(np.linspace(0, 2 * np.pi, 40, endpoint=False), np.linspace(.01, np.pi - .01, 24)); ball = .3 * np.stack([np.cos(a.ravel()) * np.sin(b.ravel()), np.sin(a.ravel()) * np.sin(b.ravel()), np.cos(b.ravel())], 1); T = [(j * 40 + i, (j + 1) * 40 + i, (j + 1) * 40 + (i + 1) % 40, j * 40 + (i + 1) % 40) for j in range(23) for i in range(40)]
    t = time.time(); y = drape(x, F, ([ball], tris(T)), settle=60, log='square'); r = np.linalg.norm(y, axis=1); print('seconds', round(time.time() - t, 1), 'nearest', round(r.min(), 3)); assert r.min() > .295 and np.isfinite(y).all() and y[:, 2].min() < -.05
