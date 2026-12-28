"""The rock of a plan: a honeycomb of columns, no two alike, cut to the height of whatever stands over it, and the lava between them."""
from hew import *

LEVEL = .5
STEP = 20  # points to a cell in the pictures of heights and owners


class Ground:
    def __init__(self, plan, margin=11):
        self.p, self.w, self.h, self.m = plan, plan.w, plan.h, margin; self.x0, self.z0 = -margin, -margin; self.W, self.H = plan.w + 2 * margin, plan.h + 2 * margin
        r = plan.rows; self.wall = np.array([[r[z][x] == '#' for x in range(self.w)] for z in range(self.h)]); self.kind = np.array([list(q) for q in r]); self.lv = np.array(plan.level, float) * LEVEL
        self.walk = ~np.isin(self.kind, ['#', ' ', '%']); self.lava = self.kind == '%'; self.zone = np.array([list(q) for q in plan.ground]); zz, xx = np.mgrid[0:self.h, 0:self.w] + .5
        self.wx, self.wz = xx[self.wall], zz[self.wall]; self.fx, self.fz, self.fl = xx[self.walk], zz[self.walk], self.lv[self.walk]; self.lx, self.lz = xx[self.lava], zz[self.lava]

    def cell(self, x, z): return int(math.floor(x)), int(math.floor(z))
    def at(self, a, x, z, default=None): i, j = self.cell(x, z); return a[j, i] if 0 <= i < self.w and 0 <= j < self.h else default
    def near(self, X, Z, x, z): return np.sqrt(((X[None] - np.reshape(x, (-1, 1))) ** 2 + (Z[None] - np.reshape(z, (-1, 1))) ** 2).min(1)) if len(X) else np.full(np.size(x), 99.)
    def foot(self, x, z):
        """The wall cell something goes down with and the height it goes down to."""
        i = int(np.argmin((self.wx - x) ** 2 + (self.wz - z) ** 2)); a, b = self.wx[i], self.wz[i]; d = np.hypot(self.fx - a, self.fz - b); by = d < max(1.6, d.min() + .2)
        return (a, b, float(self.fl[by].max()) + .02)  # flush with the highest floor beside it: a wall over the lava leaves its cliff, not a pit
    def slope(self, x, z):
        """Which way a flight climbs."""
        for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            if 0 <= x + dx < self.w and 0 <= z + dz < self.h and self.walk[z + dz, x + dx] and self.lv[z + dz, x + dx] == self.lv[z, x] + 1: return dx, dz
            if (up := getattr(self, 'up', None)) is not None and 0 <= x + dx < self.w and up[z + dz, x + dx] == self.lv[z, x] + 1: return dx, dz
        raise ValueError((x, z))

    def split(self, polys):
        """Where two floors of different height meet, the columns part along the line between them, a little askew."""
        g = np.random.default_rng(5); lines = []
        for z in range(self.h):
            for x in range(self.w):
                for dx, dz in ((1, 0), (0, 1)):
                    u, v = x + dx, z + dz
                    if u < self.w and v < self.h and self.walk[z, x] and self.walk[v, u] and self.lv[z, x] != self.lv[v, u]: n = unit(np.array((dx, dz)) + g.normal(0, .07, 2)); lines.append((np.array((x + .5 + dx * .5, z + .5 + dz * .5)), n))
        out = []; A = np.array([a for a, _ in lines]).reshape(-1, 2)
        for p in polys:
            parts = [p]
            for k in np.nonzero(np.abs(A - p.mean(0)).max(1) <= .95)[0]:
                a, n = lines[k]
                t = np.array((-n[1], n[0])); new = []
                for q in parts:
                    s = (q - a) @ n; near = abs(float((q.mean(0) - a) @ t)) < .56
                    if near and s.min() < -.03 and s.max() > .03: new += [tidy(c, .04) for c in cut(q, a, n) if len(c) > 2]
                    else: new.append(q)
                parts = [q for q in new if len(q) > 2 and abs(area(q)) > .004]
            out += parts
        return out

    def sort(self, own, n):
        """Which columns are floor, how high and of what zone, by how much of each lies in each cell; and the points of the picture by column."""
        jj, ii = np.nonzero(own >= 0); o = own[jj, ii]; cx, cz = (ii // STEP) + self.x0, (jj // STEP) + self.z0; u, v = (ii % STEP + .5) / STEP - .5, (jj % STEP + .5) / STEP - .5
        size = np.bincount(o, minlength=n); inb = (cx >= 0) & (cx < self.w) & (cz >= 0) & (cz < self.h); W = np.zeros(len(o), bool); W[inb] = self.walk[cz[inb], cx[inb]]; core = W & (np.hypot(u, v) < .40)
        height = np.full(n, np.nan); zone = np.array([' '] * n); isfloor = np.zeros(n, bool)
        for who, need in ((W, .30), (core, .02)):  # the middle of a cell has the last word
            key = o[who].astype(np.int64) * 4096 + cz[who] * self.w + cx[who]; k, c = np.unique(key, return_counts=True); q, cell = k // 4096, k % 4096; order = np.argsort(c); q, cell, c = q[order], cell[order], c[order]; ok = c / size[q] > need
            height[q[ok]] = self.lv[cell[ok] // self.w, cell[ok] % self.w]; zone[q[ok]] = self.zone[cell[ok] // self.w, cell[ok] % self.w]; isfloor[q[ok]] = True
        return height, zone, isfloor, o, jj, ii, size

    def owners(self, polys):
        """Which polygon lies at each point, in a fine picture of the whole ground; -1 none."""
        flat = np.concatenate(polys); start = np.r_[0, np.cumsum([len(p) for p in polys])]; return _owners(flat, start, self.x0, self.z0, self.W * STEP, self.H * STEP, STEP)


@njit(cache=True)
def _owners(P, start, x0, z0, W, H, k):
    out = np.full((H, W), -1, np.int32)
    for q in range(len(start) - 1):
        A = P[start[q]:start[q + 1]]; n = len(A); cx, cz = A[:, 0].mean(), A[:, 1].mean()
        for j in range(max(0, int((A[:, 1].min() - z0) * k)), min(H, int((A[:, 1].max() - z0) * k) + 2)):
            for i in range(max(0, int((A[:, 0].min() - x0) * k)), min(W, int((A[:, 0].max() - x0) * k) + 2)):
                x, z, ok = (i + .5) / k + x0, (j + .5) / k + z0, True
                for a in range(n):
                    b = (a + 1) % n; ex, ez = A[b, 0] - A[a, 0], A[b, 1] - A[a, 1]
                    if (ex * (z - A[a, 1]) - ez * (x - A[a, 0])) * (ex * (cz - A[a, 1]) - ez * (cx - A[a, 0])) < 0: ok = False; break
                if ok: out[j, i] = q
    return out


class Cut:
    """Columns as they are raised: their faces wait here and go to the mesh at the end."""
    def __init__(self, hew): self.hew, self.q, self.t, self.s = hew, {}, {}, {}

    def column(self, slot, p, top, low, tone, mask=0., tilt=(0., 0.), gap=.016, bevel=.04, fold=None, beds=True, round_=.0, root=None):
        """`low`: for each side, how far down it is seen. `beds`: joints across it, where it steps in or out by a finger."""
        g = self.hew.rnd; p = p if area(p) < 0 else p[::-1]  # clockwise in (x, z): counter-clockwise from above
        c = p.mean(0); a = shrink(p, gap); b = shrink(p, gap + bevel); n = len(a); y = lambda q: top + (q[0] - c[0]) * tilt[0] + (q[1] - c[1]) * tilt[1]
        T = np.array([(q[0], y(q), q[1]) for q in b]); R = np.array([(q[0], y(q) - bevel * .8, q[1]) for q in a]); m = T.mean(0) + (0, round_, 0); t = np.asarray(tone, float) * np.ones(3)
        tris, quads = self.t.setdefault(slot, []), self.q.setdefault(slot, []); had = len(tris), len(quads)
        for i in range(n): tris.append((np.array((m, T[i], T[(i + 1) % n])), t * 1.06, mask, fold))
        for i in range(n): j = (i + 1) % n; quads.append((np.array((R[i], R[j], T[j], T[i])), t * 1.25, mask * .4, fold))
        if root is not None:  # below what is seen: one plain side, for when the wall goes down and its neighbours with it
            for i in range(n):
                if low[i] > root[i]: j = (i + 1) % n; quads.append((np.array(((a[i][0], root[i], a[i][1]), (a[j][0], root[i], a[j][1]), (a[j][0], low[i], a[j][1]), (a[i][0], low[i], a[i][1]))), t * .8, 0., fold))
            deep = np.minimum(low, root)
            for i in range(n):  # and the joint beside a side one can see, or will, is a dark crack, not a view of whatever lies behind the rock
                for k, o, d in ((i, (i - 1) % n, 1), ((i + 1) % n, (i + 1) % n, -1)):
                    if low[o] > low[i] - .3 and deep[o] > deep[i] - .3: continue
                    j = (i + 1) % n; e = (a[j] - a[i]) / (np.linalg.norm(a[j] - a[i]) + 1e-9); out = np.array((e[1], -e[0])); out = out if out @ (a[i] - c) > 0 else -out; q = a[k] + e * d * .05; u, v = q - out * .03, q + out * .11; y0, y1 = deep[o], low[i] + .1; Q = np.array(((u[0], y0, u[1]), (v[0], y0, v[1]), (v[0], y1, v[1]), (u[0], y1, u[1])))
                    if np.cross(Q[2] - Q[0], Q[3] - Q[1])[[0, 2]] @ (e * -d) < 0: Q = Q[[1, 0, 3, 2]]
                    quads.append((Q, t * .3, 0., fold))
        floor = float(np.min(low)); top_y = R[:, 1].min()
        if top_y - floor > .05:
            ys = []; v = top_y
            while beds and v - floor > .5: v -= g.uniform(.30, .85); ys.append(max(v, floor))
            if not ys or ys[-1] > floor + .01: ys.append(floor)
            k = 1.; upper = R
            for lo in ys:
                q = c + (a - c) * k; lower = np.column_stack([q[:, 0], np.full(n, lo), q[:, 1]]); up = np.column_stack([q[:, 0], np.minimum(upper[:, 1], 1e9), q[:, 1]]); s = t * g.uniform(.80, 1.14)
                if upper is not R:
                    for i in range(n):
                        if upper[i, 1] >= low[i] - .01: j = (i + 1) % n; quads.append((np.array((up[i], up[j], upper[j], upper[i])) if k >= prev else np.array((up[i], up[j], upper[j], upper[i])), s * 1.15, mask * .3, fold))
                for i in range(n):
                    j = (i + 1) % n; hi = max(up[i, 1], up[j, 1])
                    if hi > low[i] + .01: e = max(lo, low[i]); quads.append((np.array((lower[i] * (1, 0, 1) + (0, e, 0), lower[j] * (1, 0, 1) + (0, e, 0), up[j], up[i])), s, mask * .12, fold))
                upper, prev = lower, k; k = g.uniform(.955, 1.03) if beds else 1.
        if self.hew.tag:
            at = np.array((c[0], top, c[1])); s = (0 if self.hew.still else self.hew.tag(at), *at)
            for faces, n, was in ((tris, 3, had[0]), (quads, 4, had[1])): self.s.setdefault((slot, n), []).extend([s] * (len(faces) - was))

    def stand(self, g, polys, own, C, top, slot, tone, mask, tilt, isfloor, folds, far, deepest, bed=None):
        """Raises them all, each side as far down as anything beside it lets one see, also once the walls have gone down, or the floors to their `bed`."""
        feet = [g.foot(*c) if f else None for c, f in zip(C, folds)]; drop = np.array([f[2] if f else t for f, t in zip(feet, top)]); drop = drop if bed is None else np.minimum(drop, bed)
        H = np.full(own.shape, -99.); H[own >= 0] = top[own[own >= 0]]; lift = np.where(own >= 0, np.where(isfloor, 0, 1)[own], 0)
        for i, p in enumerate(polys):
            if top[i] < deepest - .6: continue
            q = p if area(p) < 0 else p[::-1]; m = (q + np.roll(q, -1, 0)) / 2; m = m + unit(m - C[i]) * .07; a, b = np.clip(((m[:, 1] - g.z0) * STEP).astype(int), 0, own.shape[0] - 1), np.clip(((m[:, 0] - g.x0) * STEP).astype(int), 0, own.shape[1] - 1)
            f = feet[i]; nb = own[a, b]; root = np.where(nb >= 0, np.maximum(np.minimum(drop[nb], top[nb]), deepest) - .3, 99); low = np.minimum(H[a, b], top[i]) - .22
            if f: low = np.where(lift[a, b] > 0, np.minimum(low, top[i] - .3), low)
            self.column(slot[i], p, top[i], np.maximum(low, deepest - .25), tone[i], mask[i], tilt[i], .012 if isfloor[i] else .018, .03 if isfloor[i] else .05, f, beds=not far[i], root=root)
        return H

    def done(self):
        for slot in sorted(set(self.q) | set(self.t)):
            for faces, n in ((self.q.get(slot, []), 4), (self.t.get(slot, []), 3)):
                if not faces: continue
                P = np.array([f[0] for f in faces]); N = np.cross(P[:, 2] - P[:, 0], P[:, 3] - P[:, 1]) if n == 4 else np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); l = np.linalg.norm(N, axis=1); ok = l > 1e-7; P, N, l = P[ok], N[ok], l[ok]; keep = [f for f, k in zip(faces, ok) if k]
                i = np.arange(len(P))[:, None] * n; tri = i + (0, 1, 2) if n == 3 else np.concatenate([i + (0, 1, 2), i + (0, 2, 3)]); rep = lambda v: np.repeat(np.array(v, F), n, 0)
                self.hew.add(slot, P, np.repeat(N / l[:, None], n, 0), tri, rep([f[1] for f in keep]), mask=rep([f[2] for f in keep]), fold=rep([f[3] or (0, 0, -99) for f in keep]), sink=rep([s for s, k in zip(self.s[slot, n], ok) if k]) if self.hew.tag else None)


def flow(open_, k, sources, sinks, rounds=2600):
    """How the lava runs: from its sources to its sinks round whatever stands in it. `open_` (rows, columns) of cells 1/k wide, sources and
    sinks as masks. Gives direction (2), speed 0 to 1, distance to the bank."""
    phi = _relax(open_, sources & open_, sinks & open_, rounds); gx = np.gradient(blur(np.where(open_, phi, phi[open_].mean()), 1.2), axis=1); gz = np.gradient(blur(np.where(open_, phi, phi[open_].mean()), 1.2), axis=0)
    vx, vz = -gx, -gz; s = np.hypot(vx, vz) + 1e-9; fast = np.clip((s / np.percentile(s[open_], 85)) ** .45, .12, 1); d = _reach(open_) / k; return np.dstack([vx / s, vz / s, fast, d]).astype(F)


@njit(parallel=True, cache=True)
def _relax(o, src, snk, rounds):
    H, W = o.shape; f = np.full((H, W), .5); g = f.copy()
    for r in range(rounds):
        for j in prange(H):
            for i in range(W):
                if not o[j, i]: continue
                if src[j, i]: g[j, i] = 1.; continue
                if snk[j, i]: g[j, i] = 0.; continue
                s, n = 0., 0
                for a, b in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    v, u = j + a, i + b
                    if 0 <= v < H and 0 <= u < W and o[v, u]: s += f[v, u]; n += 1
                if n: g[j, i] = f[j, i] + (s / n - f[j, i]) * .98
        f, g = g, f
    return f


@njit(parallel=True, cache=True)
def _reach(o):
    """Distance to the nearest bank, up to 24 steps."""
    H, W = o.shape; out = np.zeros((H, W)); R = 24
    for j in prange(H):
        for i in range(W):
            if not o[j, i]: continue
            best = R * R
            for a in range(-R, R + 1):
                for b in range(-R, R + 1):
                    d = a * a + b * b
                    if d < best and 0 <= j + a < H and 0 <= i + b < W and not o[j + a, i + b]: best = d
            out[j, i] = math.sqrt(best)
    return out
