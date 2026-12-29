"""Light that does not move, worked out once for each of Caladen's maps: how shut in each point is, and what the fires give it with the shadows of
everything that stands between. Kept in the corners of the models (`_glow`, and their colour) and, for the ground, in a picture of it."""
import numpy as np
from numba import njit, prange

LO, HI, V = np.array((-16., -2., -18.)), np.array((47., 26., 35.)), .1  # the world in little cubes
FULL = 12.  # the most light a corner can hold


@njit(parallel=True, cache=True)
def fill(G, P, T, lo, v):
    for t in prange(len(T)):
        a, b, c = P[T[t, 0]], P[T[t, 1]], P[T[t, 2]]; n = int(max(np.sqrt(((b - a) ** 2).sum()), np.sqrt(((c - a) ** 2).sum()), np.sqrt(((c - b) ** 2).sum())) / (v * .7)) + 1
        for i in range(n + 1):
            for j in range(n + 1 - i):
                x = a + (b - a) * (i / n) + (c - a) * (j / n); u, w, z = int((x[0] - lo[0]) / v), int((x[1] - lo[1]) / v), int((x[2] - lo[2]) / v)
                if 0 <= u < G.shape[0] and 0 <= w < G.shape[1] and 0 <= z < G.shape[2]: G[u, w, z] = 1


@njit(cache=True)
def solid(G, x, y, z, lo, v):
    u, w, k = int((x - lo[0]) / v), int((y - lo[1]) / v), int((z - lo[2]) / v)
    return u >= 0 and w >= 0 and k >= 0 and u < G.shape[0] and w < G.shape[1] and k < G.shape[2] and G[u, w, k] == 1


@njit(parallel=True, cache=True)
def light(G, P, N, D, fires, lo, v, far):
    """Of each point: how open it is, 0 to 1; the fires' light as an arrow, and its sum."""
    m = len(P); A, F, S = np.ones(m, np.float32), np.zeros((m, 3), np.float32), np.zeros(m, np.float32)
    for i in prange(m):
        n = N[i]; e = .17
        if solid(G, P[i, 0] + n[0] * e, P[i, 1] + n[1] * e, P[i, 2] + n[2] * e, lo, v): e = .33  # something small hangs before it
        ox, oy, oz = P[i, 0] + n[0] * e, P[i, 1] + n[1] * e, P[i, 2] + n[2] * e
        ax, ay, az = (0., 1., 0.) if abs(n[1]) < .9 else (1., 0., 0.); tx, ty, tz = ay * n[2] - az * n[1], az * n[0] - ax * n[2], ax * n[1] - ay * n[0]; l = 1 / np.sqrt(tx * tx + ty * ty + tz * tz); tx *= l; ty *= l; tz *= l; bx, by, bz = n[1] * tz - n[2] * ty, n[2] * tx - n[0] * tz, n[0] * ty - n[1] * tx; shut = 0.
        for k in range(len(D)):
            dx, dy, dz = D[k, 0] * tx + D[k, 1] * bx + D[k, 2] * n[0], D[k, 0] * ty + D[k, 1] * by + D[k, 2] * n[1], D[k, 0] * tz + D[k, 1] * bz + D[k, 2] * n[2]; t = .04; s = .09
            while t < far:
                if solid(G, ox + dx * t, oy + dy * t, oz + dz * t, lo, v): shut += 1 - t / far; break
                t += s; s *= 1.10
        A[i] = 1 - shut / len(D)
        for g in range(len(fires)):
            w = fires[g, 3]; dx, dy, dz = fires[g, 0] - P[i, 0], fires[g, 1] - P[i, 1], fires[g, 2] - P[i, 2]; q = dx * dx + dy * dy + dz * dz
            if q > 380: continue
            e = np.sqrt(q); fade = min(1., max(0., (400 - q) / 340)); fade = fade * fade * (3 - 2 * fade); p = abs(w) / (q + (.7 if w < 0 else 5.)) * fade; c = (dx * n[0] + dy * n[1] + dz * n[2]) / e
            if p < .012 or c < -.25: continue
            seen = 0.  # three rays to a fire as wide as it is strong: soft edges
            for r in range(3):
                off = (r - 1) * (.16 if w < 0 else .5); fx, fy, fz = fires[g, 0] + off * dz / e - ox, fires[g, 1] + .3 * abs(off) - oy, fires[g, 2] - off * dx / e - oz; L = np.sqrt(fx * fx + fy * fy + fz * fz); stop = L - (.45 if w < 0 else 1.3); t = .06; hit = False
                while t < stop:
                    if solid(G, ox + fx / L * t, oy + fy / L * t, oz + fz / L * t, lo, v): hit = True; break
                    t += .11 if t < 2 else .16
                seen += 0. if hit else 1 / 3
            p *= .06 + .94 * seen; S[i] += p; F[i, 0] += p * dx / e; F[i, 1] += p * dy / e; F[i, 2] += p * dz / e
    return A, F, S


def rays(n=36):
    i = np.arange(n) + .5; r, a = np.sqrt(i / n), i * 2.399963; return np.column_stack([r * np.cos(a), r * np.sin(a), np.sqrt(1 - i / n)])


def packed(F, S):
    """The arrow over its sum, and the root of the sum, as bytes."""
    return (np.clip(np.column_stack([F / np.maximum(S, 1e-4)[:, None] * .5 + .5, np.sqrt(np.clip(S / FULL, 0, 1))]), 0, 1) * 255 + .5).astype(np.uint8)


def world(parts, land):
    """`parts`: (points, triangles) as they stand; `land(x, z)`: the ground's height, if it counts."""
    G = np.zeros(np.ceil((HI - LO) / V).astype(int), np.uint8)
    for P, T in parts: fill(G, np.ascontiguousarray(P, np.float64), np.ascontiguousarray(T, np.int64), LO, V)
    if land is None: return G
    x, z = LO[0] + (np.arange(G.shape[0]) + .5) * V, LO[2] + (np.arange(G.shape[2]) + .5) * V; X, Z = np.meshgrid(x, z, indexing='ij'); h = land(X, Z); k = ((h - .12 - LO[1]) / V).astype(int)
    for d in range(4): u, w = np.nonzero((k - d >= 0) & (k - d < G.shape[1]) & np.isfinite(h)); G[u, (k - d)[u, w], w] = 1
    return G


def shine(G, P, N, fires): return light(G, np.ascontiguousarray(P, np.float64), np.ascontiguousarray(N, np.float64), rays(), np.asarray(fires, float), LO, V, 2.6)
