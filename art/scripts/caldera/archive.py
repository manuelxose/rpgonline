"""Mission 6, second map: Arrizon's archive as one work, cut from its plan (caldera_plan.py). Everything turns about the middle of the
reading room: its paving, the shelves that carry the gallery, the planks of the stores beyond.
    python art/scripts/caldera/archive.py
Writes environment/caldera_archive.glb and apps/web/src/app/render/art/caldera_archive.json."""
import sys
import time

import contourpy
from ground import *

from caldera import IRON, OAK, RUST, STEEL, bucket, flights
from caldera_plan import memory

NAME, CX, CZ, HIGH = 'caldera_archive', 16.5, 14., 3.
NUT, BRASS, PALE, DARK = np.array((1., 1., 1.)), np.array((1.3, 1.2, 1.05)), np.array((1.12, 1.08, 1.)), np.array((.95, .97, 1.))
SPINES = np.array([hexa(c) for c in ('#5a2018', '#6b3a1c', '#3b2a1b', '#7a5a34', '#2c3a34', '#27364a', '#4a2231', '#8a6e46', '#1f1c1b', '#6e4a2a', '#54301f', '#3d4a3a')]) * 1.5
polar = lambda r, a, c=(CX, CZ): np.array((c[0] + r * math.cos(a), c[1] + r * math.sin(a)))
v3 = lambda p, y: np.array((p[0], y, p[1]))


class Walls:
    """The rooms' outline with no cells in it: lines along which walls are laid, shelves set and pillars stood."""
    def __init__(self, g):
        self.g, k, m = g, 10, 3; W = np.zeros(((g.h + 2 * m) * k, (g.w + 2 * m) * k)); W[m * k:-m * k, m * k:-m * k] = np.repeat(np.repeat(g.walk, k, 0), k, 1); self.xs, self.zs = ((np.arange(n) + .5) / k - m for n in (W.shape[1], W.shape[0]))
        F_ = blur(W, .52 * k); xx, zz = np.meshgrid(self.xs, self.zs); r = np.hypot(xx - CX, zz - CZ); self.F = np.maximum(F_, np.clip(.45 + (7.82 - r) / .5, 0, 1) * (r < 8.4)); self.k, self.m = k, m; self.lines = []
        for L in contourpy.contour_generator(self.xs, self.zs, self.F).lines(.45):
            L = np.asarray(L); s = np.r_[0, np.cumsum(np.hypot(*np.diff(L, axis=0).T))]
            if s[-1] < 3: continue
            n = int(s[-1] / .05); t = np.linspace(0, s[-1], n, endpoint=False); P = np.column_stack([np.interp(t, s, L[:, i]) for i in (0, 1)]); T = np.roll(P, -4, 0) - np.roll(P, 4, 0); N = unit(np.column_stack([-T[:, 1], T[:, 0]])); a, b = self.at(*(P + N * .2).T), self.at(*(P - N * .2).T)
            if (a - b).mean() < 0: N = -N
            self.lines.append((P, N, s[-1] / n))
        self.P, self.N = np.concatenate([q[0] for q in self.lines]), np.concatenate([q[1] for q in self.lines]); self.L = np.concatenate([np.full(len(q[0]), i) for i, q in enumerate(self.lines)]); self.I = np.concatenate([np.arange(len(q[0])) for q in self.lines])
        c = self.P + self.N * .5; near = np.array([int(np.argmin((g.fx - x) ** 2 + (g.fz - z) ** 2)) for x, z in c]); self.y = g.fl[near]; self.zone = np.array([g.zone[int(g.fz[i]), int(g.fx[i])] for i in near])
        up = np.array([g.at(g.up, x, z, np.nan) for x, z in self.P + self.N * .75]); r = np.hypot(*(self.P - (CX, CZ)).T); self.top = self.y + np.where(self.zone == 'l', 2.9, np.where(self.zone == 'u', 3.0, 2.75)); self.top = np.where(r < 8.1, np.where(np.isfinite(up), 6.1, 3.7), self.top)

    def at(self, x, z): return self.F[np.clip(((np.asarray(z) + self.m) * self.k).astype(int), 0, self.F.shape[0] - 1), np.clip(((np.asarray(x) + self.m) * self.k).astype(int), 0, self.F.shape[1] - 1)]
    def near(self, x, z): return int(np.argmin((self.P[:, 0] - x) ** 2 + (self.P[:, 1] - z) ** 2))
    def along(self, x, z, length, out=0.):
        """Points and normals of the stretch of wall nearest to a place, `out` from its face."""
        i = self.near(x, z); P, N, ds = self.lines[self.L[i]]; n = int(length / ds / 2); j = (self.I[i] + np.arange(-n, n + 1)) % len(P); N = N[j]
        for _ in range(8): N = unit(np.concatenate([N[:1], (N[:-2] + 2 * N[1:-1] + N[2:]) / 4, N[-1:]]))
        return P[j] + N * out, N, self.y[i]


def build():
    clock = time.time(); g = Ground(memory(), 9); up = np.array([[int(q, 16) * LEVEL if q not in ' .' else np.nan for q in map(str, row)] for row in g.p.deck]); g.up = up; h = Hew(9); w = Walls(g); cut_ = Cut(h); r = np.random.default_rng(31)
    polys = [p for p in g.split(lattice(g.x0, g.z0, g.x0 + g.W, g.z0 + g.H, .66, 13)) if -8 < p[:, 0].mean() < g.w + 8 and -8 < p[:, 1].mean() < g.h + 8]; own = g.owners(polys); n = len(polys); C = np.array([p.mean(0) for p in polys]); X, Z = C.T
    height, zone, isfloor, o, jj, ii, size = g.sort(own, n); inside = w.at(X, Z) > .44; near = np.array([int(np.argmin((g.fx - x) ** 2 + (g.fz - z) ** 2)) for x, z in C]); d_floor = g.near(g.fx, g.fz, X, Z)
    late = inside & ~isfloor; height[late] = g.fl[near[late]]; zone[late] = [g.zone[int(g.fz[i]), int(g.fx[i])] for i in near[late]]; isfloor |= inside
    for i in np.nonzero(~isfloor)[0]:  # living rock stands behind the ashlar, not through it
        if d_floor[i] > 2.5 or w.zone[w.near(X[i], Z[i])] == 'q': continue
        p = polys[i].copy()
        for a in range(len(p)):
            for _ in range(8):
                if w.at(*p[a]) < .30: break
                j = w.near(*p[a]); p[a] -= w.N[j] * .1
        if abs(area(p)) > .01: polys[i] = p if area(p) * area(polys[i]) > 0 else polys[i]
    kind = np.array([g.at(g.kind, x, z, ' ') for x, z in C]); stairs = isfloor & (kind == 's'); low, mid, fine = (np.array([fbm(x * f, z * f, 1.5, s, 0, 3, False) for x, z in C]) for f, s in ((.15, 61), (.45, 62), (1.2, 63))); wt = np.array([w.top[w.near(x, z)] for x, z in C]); d_board = np.maximum(np.maximum(-X, X - g.w), np.maximum(np.maximum(-Z, Z - g.h), 0))
    top, slot, mask, tilt = np.empty(n), np.array(['basalt'] * n, object), np.zeros(n), np.zeros((n, 2))
    for i in range(n):
        if isfloor[i]: top[i] = height[i] + min(.008, r.normal(-.02, .02)) - (.10 if stairs[i] else 0); mask[i] = .25 if zone[i] == 'q' else .1; continue
        out = max(0., d_floor[i] - .7); top[i] = wt[i] - .1 + .5 * mid[i] + .8 * fine[i] + min(out, 6) * (.10 + .22 * (low[i] + .3)); tilt[i] = r.normal(0, .08, 2); mask[i] = np.clip(.3 + low[i], .05, .6); slot[i] = 'obsidian' if low[i] * .6 + fine[i] > .36 else 'basalt'
        if d_board[i] > 5: top[i] -= (d_board[i] - 5) * 1.1
    tone = r.uniform(.8, 1.2, n)[:, None] * (1 + r.normal(0, .025, (n, 3))); tone *= np.where(isfloor, 1.15, .62)[:, None]
    laid = pave(g, h, cut_, r); hid = np.bincount(o, weights=(g.owners(laid)[jj, ii] >= 0), minlength=n) / np.maximum(size, 1); top[(hid > .02) & isfloor & ~stairs] -= .08
    cut_.stand(g, polys, own, C, top, slot, tone, mask, tilt, isfloor, ~isfloor, (d_board > 3) | (d_floor > 2.2), -2.); cut_.done(); print('rock', n, len(laid), f'{time.time() - clock:.0f} s', flush=True)
    masonry(g, h, w); pillars(g, h, w); doors(g, h); gallery(g, h, w); stairs_(g, h, r); shelves(g, h, w); rooms(g, h, w); vents(g, h, w); leaves(g, h)
    h.write(NAME); (ROOT / f'apps/web/src/app/render/art/{NAME}.json').write_text(json.dumps(dict(rows=[''.join(q) for q in g.p.rows], lamps=h.lamps, fires=h.fires, smoke=h.smoke), separators=(',', ':')) + '\n', encoding='utf8'); print(f'{time.time() - clock:.0f} s')


# ================================================================== floors
def pave(g, h, cut_, r):
    """Rings of pale and dark stone about the middle of each room; planks in the stores and over them; the keeper's great flags."""
    laid = []; ok = lambda x, z, zone, y: g.at(g.walk, x, z, False) and g.at(g.lv, x, z) == y and g.at(g.zone, x, z) in zone and g.at(g.kind, x, z) != 's'
    def lay(slot, p, y, tone, mask=0., bevel=.02, gap=.007):
        c = p.mean(0)
        if g.at(g.walk, *c, False) and (g.at(g.lv, *c) != y or g.at(g.kind, *c) == 's'): return
        for q in p:  # nothing hangs over a lower floor
            if g.at(g.walk, *q, False) and (g.at(g.lv, *q) < y or g.at(g.kind, *q) == 's' and g.at(g.lv, *q) < y): return
        laid.append(p); cut_.column(slot, p, y + r.uniform(-.006, .009), np.full(len(p), y - .16), np.asarray(tone) * r.uniform(.86, 1.16), mask, r.normal(0, .0025, 2), gap, bevel, beds=False)
    def ring(c, r0, r1, n, off, take, look, y=0., sq=(1., 1.)):
        for i in range(n):
            a0, a1 = off + i * 2 * math.pi / n, off + (i + 1) * 2 * math.pi / n; m = max(2, int((a1 - a0) * r1 / .35) + 1); t = np.linspace(a0, a1, m); p = np.array([(c[0] + R * math.cos(a) * sq[0], c[1] + R * math.sin(a) * sq[1]) for R, q in ((r0, t), (r1, t[::-1])) for a in q])
            if take(*p.mean(0)): lay(*look(i), y=y, p=p) if False else lay(look(i)[0], p, y, look(i)[1], look(i)[2] if len(look(i)) > 2 else 0.)
    pale, dark = lambda k=1.: ('worn', PALE * k, r.uniform(0, .25)), lambda k=1.: ('basalt', DARK * 1.05 * k, r.uniform(0, .2)); chess = lambda q: (lambda i: pale() if (i + q) % 2 else dark())
    room = lambda x, z: math.hypot(x - CX, z - CZ) < 7.95 and (not g.at(g.walk, x, z, False) or ok(x, z, 'e', 0.))
    for i in range(16):  # the compass: sixteen points of bronze and stone
        a, b = i * math.pi / 8, math.pi / 16; R = 1.62 if i % 4 == 0 else 1.28 if i % 2 == 0 else 1.0
        for s in (-1, 1): p = np.array([polar(.34, a), polar(.46, a + s * b), polar(R, a)]); lay('bronze' if (s > 0) else 'worn', p, 0., BRASS * .9 if s > 0 else PALE * 1.1, 0., .008, .004)
    ring((CX, CZ), .02, .33, 8, 0, room, lambda i: ('bronze', BRASS * (1.1 if i % 2 else .8)))
    for i in range(16): a = (i + .5) * math.pi / 8; b = math.pi / 16; lay('basalt', np.array([polar(.47, a), polar(1.66 if (i % 4 in (0, 3)) else 1.32, a - b * .82), polar(1.68, a - b * .5), polar(1.68, a + b * .5), polar(1.66 if (i % 4 in (0, 3)) else 1.32, a + b * .82)]), 0., DARK * .8, .1, .008, .006)
    ring((CX, CZ), 1.70, 1.84, 24, .1, room, lambda i: ('bronze', BRASS * .75))
    for k, (r0, r1, n, look) in enumerate(((1.86, 2.55, 20, chess(0)), (2.57, 3.26, 26, chess(1)), (3.28, 3.52, 34, lambda i: dark(.8)), (3.54, 4.32, 30, lambda i: pale(1.05)), (4.34, 5.10, 34, lambda i: pale(.92) if i % 3 else dark()), (5.12, 5.36, 48, lambda i: dark(.8)), (5.38, 6.16, 40, lambda i: pale(.98)), (6.18, 6.98, 46, lambda i: pale(.88) if i % 4 else dark()), (7.0, 7.96, 50, lambda i: dark(.9)))): ring((CX, CZ), r0, r1, n, .13 * k, room, look)
    hall = lambda x, z: z > 20.3 and math.hypot(x - CX, z - CZ) > 7.9 and (ok(x, z, 'n', 0.) if g.at(g.walk, x, z, False) else z < 26.6 and w_near(g, x, z) < .5) and ((x - 16.5) / 6.1) ** 2 + ((z - 29.4) / 3.8) ** 2 > .97
    for k in range(6): R = 7.98 + k * .92; ring((CX, CZ), R, R + .66, int(R * 5.2), .21 * k, hall, lambda i: pale(.80) if r.random() < .8 else ('dressed', PALE * 1.3, .2)); ring((CX, CZ), R + .68, R + .90, int(R * 8), .1 * k, hall, lambda i: ('dressed', DARK * 1.0, .1))
    atr = lambda x, z: ((x - 16.5) / 6.1) ** 2 + ((z - 29.4) / 3.8) ** 2 < 1 and (ok(x, z, 'n', 0.) or not g.at(g.walk, x, z, False)); c = (16.5, 29.4); sq = (1.5, 1.)
    ring(c, .02, .55, 6, 0, atr, lambda i: ('bronze', BRASS * (.8 + .3 * (i % 2))), 0., sq)
    for k, (r0, r1, n) in enumerate(((.57, 1.15, 12), (1.17, 1.33, 26), (1.35, 1.98, 20), (2.0, 2.18, 40), (2.2, 2.85, 28), (2.87, 3.05, 50), (3.07, 3.95, 34))): ring(c, r0, r1, n, .1 * k, atr, (lambda i: dark(.75)) if k % 2 else (lambda i, k=k: pale(.9) if (i + k // 2) % 2 else dark(1.1)), 0., sq)
    # planks: bent round the same middle, so that the whole house is one figure
    def planks(test, y, r0, r1, slot, col):
        R = r0
        while R < r1:
            b = r.uniform(.22, .34); a = -1.6 + r.uniform(0, .1)
            while a < 1.1:
                l = r.uniform(1.4, 2.6) / R; t = np.linspace(a + .004 / R, a + l - .012 / R, 5); m = polar(R + b / 2, a + l / 2); good = [test(*polar(R + b / 2, q)) for q in t]
                if any(good):
                    t = t[np.array(good)]; t = np.linspace(t[0] - .28 / R * (not good[0]), t[-1] + .28 / R * (not good[-1]), max(2, len(t))); a_, b_ = t[0], t[-1]
                    if b_ - a_ > .15 / R: laid.append(np.array([polar(R, a_), polar(R + b, a_), polar(R + b, b_), polar(R, b_)])); [h.beam(v3(polar(R + b / 2, u), y - .032), v3(polar(R + b / 2, v), y - .032), b - .012, .07, col * r.uniform(.75, 1.25), slot, bevel=.008, rough=.004, mask=max(0., fbm(m[0] * .3, m[1] * .3, 1, 71, 0, 3, False) * 1.6)) for u, v in zip(t, t[1:]) if v - u > .02]
                a += l
            R += b + .004
    planks(lambda x, z: x > 25.9 and ok(x, z, 'l', 0.) and z > 9.9, 0., 9.2, 19.6, 'oak', OAK * .95)
    planks(lambda x, z: ok(x, z, 'n', HIGH) and x > 25.9, HIGH, 10., 22., 'walnut', NUT * 1.05)
    over = lattice(0, 0, 15, 12, .95, 23, .34) + lattice(20, 1, 27, 19, .8, 24, .34) + lattice(14, 1, 24, 6, .8, 25, .34)
    for p in over:
        q = np.concatenate([p, [p.mean(0)]]); lv = {(g.at(g.lv, *a) if g.at(g.walk, *a, False) else None, g.at(g.zone, *a, ' ')) for a in q if g.at(g.walk, *a, False)}
        if len(lv) == 1 and list(lv)[0][1] in 'uln' and p[:, 0].max() < 26.2 and math.hypot(*(p.mean(0) - (CX, CZ))) > 8 and not any(g.at(g.kind, *a, '#') == 's' for a in q): lay('dressed', p, list(lv)[0][0], np.array((1.35, 1.28, 1.15)), r.uniform(0, .3), .026, .012)
    return laid


def w_near(g, x, z): return float(g.near(g.fx, g.fz, np.array([x]), np.array([z]))[0]) - .5


# ================================================================== stone
def masonry(g, h, w):
    """Ashlar in courses, no stone as long as the next, the wall following the room and not the cells; it breaks off ragged at the top."""
    h.rnd = q = np.random.default_rng(41); s = 0
    for li, (P, N, ds) in enumerate(w.lines):
        n = len(P); first = int(np.nonzero(w.L == li)[0][0]); Y, T, Zn = w.y[first:first + n], w.top[first:first + n], w.zone[first:first + n]
        Yc = np.r_[0, .34, np.cumsum(np.r_[.34, q.uniform(.36, .50, 16)])[1:]]
        for c in range(len(Yc) - 1):
            i = q.uniform(0, 10); end = i + n
            while i < end:
                l = q.uniform(.48, 1.05) * (1.25 if c == 0 else 1); k = int(l / ds); a, b, m = int(i) % n, int(i + k) % n, int(i + k / 2) % n; chord = np.hypot(*(P[b] - P[a]))
                if chord < k * ds * .965: k = max(4, int(k * .45)); b, m = int(i + k) % n, int(i + k / 2) % n
                i += k
                if Zn[m] == 'q' or abs(Y[a] - Y[b]) > 1.2: continue
                base, top = min(Y[a], Y[b], Y[m]), T[m]; y0, y1 = base + Yc[c], base + Yc[c + 1]; rag = top - .22 + .5 * fbm(P[m][0] * .5, P[m][1] * .5, 3, 44, 0, 3, False)
                if y0 > rag or (y1 > rag - .3 and q.random() < .30): continue
                nn = unit(N[a] + N[b] + N[m]); t = np.cross(UP, v3(nn, 0)); f = g.foot(*(P[m] - nn * .4)); band = abs((y0 + y1) / 2 - base - 2.15) < .19 and top - base > 2.6; proud_ = .075 if c == 0 else .05 if band else 0.; d = .40; at = v3((P[a] + P[b]) / 2 * .5 + P[m] * .5 - nn * (d / 2 - proud_ + q.uniform(-.012, .016)), (y0 + y1) / 2)
                soot = float(np.clip((y0 - base - 1.4) * .16 + .3 * fbm(P[m][0] * .4, y0, P[m][1] * .4, 45, 0, 3, False), 0, .5)); L = np.hypot(*(P[b] - P[a])) + (.02 if chord < .3 else 0)
                h.block('basalt' if c == 0 else 'ashlar', at, (L - .010, y1 - y0 - .010, d), (t, UP, v3(nn, 0)), (DARK * .95 if c == 0 else np.array((1, .98, .94)) * (1.12 if band else 1.)) * q.uniform(.80, 1.18) * (1 - soot * .7), .022 if c else .035, .010, fold=f); s += 1
    print('  stones', s)


def shaft(h, x, z, y, H, R=.24, col=PALE, slot='ashlar', f=None, broken=False):
    """A pillar: moulded foot, drums, a bell of leaves and a square head."""
    h.block('basalt', (x, y + .09, z), (R * 3.1, .18, R * 3.1), None, DARK, .025, .006, fold=f); h.turned(slot, (x, y + .18, z), [(R * 1.42, 0), (R * 1.46, .05), (R * 1.38, .11), (R * 1.14, .14), (R * 1.18, .19), (R * 1.04, .23)], col, 20, fold=f); yy = .41; q = h.rnd
    while yy < H - .5: d = min(q.uniform(.55, .85), H - .5 - yy); a = R * (1.02 - .12 * yy / H); h.turned(slot, (x, y + yy, z), [(a * .97, 0), (a, .02), (a * .985, d - .02), (a * .955, d)], col * q.uniform(.86, 1.12), 20, wob=.018, mask=.1, fold=f); yy += d
    if broken: h.rock(slot, (x, y + yy, z), (R * 1.8, .3, R * 1.8), int(x * 9 + z), (12, 7), .5, col, fold=f); return
    h.turned('bronze', (x, y + yy, z), [(R * .96, 0), (R * 1.04, .03), (R * .94, .06)], BRASS * .8, 20, fold=f)
    for i in range(8): a = i * math.pi / 4; d = np.array((math.cos(a), 0, math.sin(a))); h.tube(slot, [(x, y + yy + .05, z) + d * R * .86, (x, y + yy + .2, z) + d * R * .98, (x, y + yy + .30, z) + d * R * 1.32, (x, y + yy + .26, z) + d * R * 1.5], [.055, .06, .045, .018], col, 6, fold=f)
    h.turned(slot, (x, y + yy + .04, z), [(R * .9, 0), (R * .95, .2), (R * 1.25, .30)], col * .85, 18, fold=f); h.block(slot, (x, y + yy + .39, z), (R * 2.35, .11, R * 2.35), None, col * 1.08, .025, fold=f)


def pillars(g, h, w):
    """Half pillars along the walls, each with the start of a rib of the vault that is gone; and those that stand free."""
    h.rnd = q = np.random.default_rng(43)
    for x, z in ((13.5, 23.5), (20.5, 23.5), (29.5, 14.5), (29.5, 17.5), (6.5, 7.5)): shaft(h, x, z, 0., 2.9 + .2 * (x < 12), .27, broken=(x, z) == (20.5, 23.5))
    spots = [(*polar(7.8, math.radians(a)), 1) for a in (-168, -146, -124, -102, -80, -58, -36, 160, 22, -14)]
    for x, z, big in spots + [(x, z, 0) for x, z in ((9.0, 23.5), (24.8, 23.2), (11.2, 28.2), (21.8, 28.2), (12.6, 32), (20.4, 32), (30.9, 11), (34.9, 15.1), (34.4, 20.0), (27.4, 21), (28.9, 1.9), (34.9, 4.6), (2.2, 6.1), (3.6, 2.7), (7.1, 1.9), (10.6, 2.2), (18, 1.95))]:
        i = w.near(x, z); p, n = w.P[i], w.N[i]; y = w.y[i]; f = g.foot(*(p - n * .5)); H = min(w.top[i] - y - .35, 5.5); c = p + n * .06; R = .20 if big else .15; h.block('basalt', v3(c, y + .19), (R * 3, .38, R * 2.6), (np.cross(UP, v3(n, 0)), UP, v3(n, 0)), DARK, .03, fold=f); h.turned('ashlar', v3(c, y + .38), [(R * 1.3, 0), (R * 1.3, .06), (R, .12), (R * .97, H * .5), (R * .95, H - .75), (R * 1.1, H - .72), (R * .95, H - .68), (R * 1.0, H - .6), (R * 1.5, H - .42), (R * 1.55, H - .38)], PALE * q.uniform(.9, 1.1), 16, fold=f)
        rib = [v3(c - n * .02, y + H - .05), v3(c + n * .10, y + H + .35), v3(c + n * .34, y + H + .75), v3(c + n * .72, y + H + 1.05)][:4 if big else 3]; k = 4 if big else 2
        for a, b in zip(rib[:k], rib[1:k + 1]): h.beam(a, b, R * 1.7 * q.uniform(.92, 1.05), R * 1.9, PALE * q.uniform(.85, 1.1), 'ashlar', bevel=.03, rough=.016, fold=f)


def arch(h, x, z, along_x, half, spring, y=0., deep=.62, f=None, keyed=True):
    """A doorway: jambs in long and short stones, a round of voussoirs, a key that is carved. `along_x`: one walks through it along x."""
    side, thro = (np.array((0, 0, 1.)), np.array((1., 0, 0))) if along_x else (np.array((1., 0, 0)), np.array((0, 0, 1.))); q = h.rnd; c = np.array((x, y, z)); k = .34
    for s in (-1, 1):
        yy = 0.; i = 0
        while yy < spring - .01: hh = min(q.uniform(.36, .5), spring - yy); ww = k + (.10 if i % 2 else .0); h.block('ashlar', c + side * s * (half + ww / 2) + UP * (yy + hh / 2), (deep + q.uniform(-.02, .02), hh - .01, ww), (thro, UP, np.cross(thro, UP)), PALE * q.uniform(.85, 1.15), .025, .008, fold=f); yy += hh; i += 1
        h.block('ashlar', c + side * s * (half + k * .42) + UP * (spring + .05), (deep + .12, .11, k + .16), (thro, UP, np.cross(thro, UP)), PALE * 1.1, .025, fold=f)
    n = max(7, int(math.pi * (half + .2) / .34) | 1)
    for i in range(n): a = math.pi * (i + .5) / n; d = side * math.cos(a) + UP * math.sin(a); t = np.cross(thro, d); key = i == n // 2 and keyed; L = k + (.14 if key else q.uniform(-.02, .03)); h.block('ashlar', c + UP * (spring + .10) + d * (half + L / 2), (deep + (.12 if key else q.uniform(-.02, .02)), L, math.pi * (half + .17) / n - .012), (thro, d, np.cross(thro, d)), PALE * q.uniform(.85, 1.15) * (1.1 if key else 1), .022, .008, fold=f)


def doors(g, h):
    h.rnd = np.random.default_rng(47); f = lambda x, z: g.foot(x, z)
    arch(h, 14.5, 4.0, True, .98, 1.55, f=f(14.5, 5.5)); arch(h, 9.5, 8.5, True, .52, 1.75, f=f(9.5, 7.5)); arch(h, 24.35, 17.0, True, .98, 1.5, f=f(24.5, 15.5)); arch(h, 9.0, 17.0, True, .98, 1.5, f=f(8.5, 15.5)); arch(h, 16.0, 26.6, False, 1.95, 1.25, deep=.7, f=f(13.5, 26.5)); arch(h, 16.0, 21.55, False, 1.95, 1.9, deep=.8, f=f(18.5, 21.5)); arch(h, 25.5, 9.0, False, .5, 1.6, f=f(26.5, 9.5))


# ================================================================== the gallery and its stairs
def gallery(g, h, w):
    """Oak laid like the staves of a wheel on beams, on the shelves below and on pillars of bronze; a balustrade round the well."""
    h.over = True; h.rnd = q = np.random.default_rng(53); on = lambda x, z: np.isfinite(g.at(g.up, x, z, np.nan)); y = HIGH; R0, R1 = 4.86, 7.62; A = [math.radians(a) for a in np.arange(130, 352, .25)]; good = [a for a in A if on(*polar(6.25, a))]; a0, a1 = good[0] - .02, good[-1] + .02; a = a0; i = 0
    while a < a1:
        b = q.uniform(.24, .33) / 6.2; m = a + b / 2; parts = [(R0 - .02, R1)] if i % 3 == 0 else [(R0 - .02, 6.05), (6.06, R1)] if i % 3 == 1 else [(R0 - .02, 6.75), (6.76, R1)]
        for p, s in parts:
            P = np.array([polar(p, a + .001), polar(s, a + .001), polar(s, a + b - .001), polar(p, a + b - .001)]); c = NUT * q.uniform(.85, 1.35); top = y + q.uniform(-.006, .004); u = q.random(2); G = shrink(P, .005); lo, hi = np.array([v3(t, top - .06) for t in G]), np.array([v3(t, top) for t in shrink(P, .012)]); md = np.array([v3(t, top - .008) for t in G]); L = s - p
            uv = np.array(((0, 0), (0, L / 3), (.7, L / 3), (.7, 0))) + u; h.faces('walnut', [hi[::-1]] if np.cross(hi[1] - hi[0], hi[2] - hi[0])[1] < 0 else [hi], c, uv, mask=.0); k = 1 if np.cross(hi[1] - hi[0], hi[2] - hi[0])[1] < 0 else -1
            for e in range(4): j = (e + 1) % 4; o = (lambda *z: z if k > 0 else z[::-1]); h.faces('walnut', [o(md[e], md[j], hi[j], hi[e]), o(lo[e], lo[j], md[j], md[e])], c * 1.1, np.tile(uv, (2, 1)))
            h.faces('walnut', [lo if k > 0 else lo[::-1]], c * .7, uv)
        a += b; i += 1
    def bow(R, yy, ww, hh, slot, col, a=a0, b=a1, **kw):
        t = np.linspace(a, b, max(2, int((b - a) * R / .45))); [h.beam(v3(polar(R, u), yy), v3(polar(R, v + .002), yy), ww, hh, col, slot, bevel=.012, rough=.003, **kw) for u, v in zip(t, t[1:])]
    bow(R0 + .02, y - .16, .16, .24, 'walnut', NUT * .8); bow(R0 - .075, y - .12, .02, .10, 'bronze', BRASS); bow(R0 - .075, y - .25, .02, .03, 'bronze', BRASS * .8); bow(6.3, y - .15, .15, .18, 'walnut', NUT * .7); bow(7.45, y - .16, .16, .2, 'walnut', NUT * .7)
    for a in np.arange(a0 + .06, a1, math.radians(7.5)): h.beam(v3(polar(R0 + .1, a), y - .12), v3(polar(R1, a), y - .12), .10, .13, NUT * .7, 'walnut')
    # the balustrade: turned bronze between posts of walnut, with a gap where something fell through it
    gone = lambda a: math.radians(238) < a < math.radians(247); posts = np.linspace(a0 + .03, a1 - .03, 15)
    for a in posts: p = polar(R0 + .06, a); h.block('walnut', v3(p, y + .42), (.11, .84, .11), (np.array((math.cos(a), 0, math.sin(a))), UP, np.array((-math.sin(a), 0, math.cos(a)))), NUT * 1.1, .015, uv=(q.random(), 0)); h.turned('bronze', v3(p, y + .84), [(.075, 0), (.075, .02), (.03, .04), (.055, .09), (.04, .14), (.001, .16)], BRASS, 12)
    for a, b in zip(posts, posts[1:]):
        for yy, rr in ((.76, .034), (.10, .02)):
            t = [u for u in np.linspace(a, b, 9)]; t = [u for u in t if not gone(u)]
            if len(t) > 1 and not (gone(a) or gone(b)) or len(t) > 5: h.tube('walnut' if yy > .5 else 'bronze', [v3(polar(R0 + .06, u), y + yy) for u in t], rr, NUT * 1.2 if yy > .5 else BRASS * .8, 8, uv=None)
        n = 7
        for u in np.linspace(a, b, n + 1)[1:-1]:
            if gone(u): continue
            h.turned('bronze', v3(polar(R0 + .06, u), y + .10), [(.012, 0), (.030, .05), (.014, .10), (.012, .22), (.034, .30), (.012, .40), (.012, .56), (.026, .62), (.012, .66)], BRASS * q.uniform(.7, 1.05), 7)
    e = a0; [h.turned('bronze', v3(polar(rr, e + .02), y), [(.02, 0), (.014, .1), (.014, .8), (.03, .84), (.001, .88)], BRASS, 8) for rr in np.arange(5.2, 7.6, .3)]; h.tube('walnut', [v3(polar(rr, e + .02), y + .78) for rr in (4.9, 6.2, 7.6)], .034, NUT * 1.2, 8)
    # the bridge to the copies
    for k in range(9): x = 24.0 + k * .235; h.beam((x + .1, y - .035, 7.0), (x + .1 + q.normal(0, .01), y - .035, 8.0), .215, .07, OAK * q.uniform(.8, 1.2), 'oak', mask=q.uniform(0, .5))
    for z in (7.08, 7.92):
        h.beam((23.7, y - .16, z), (26.3, y - .16, z), .13, .2, OAK * .8, 'oak'); h.tube('iron', [(23.95, y + .74, z), (25, y + .72, z), (26.05, y + .74, z)], .022, RUST, 7)
        for x in np.arange(24.05, 26.05, .245): h.rod((x, y - .05, z), (x + q.normal(0, .008), y + .73, z), .011, RUST, n=5)
        for s in (-1, 1): h.tube('iron', [(25 + s * 1.05, y - 1.0, z), (25 + s * .8, y - .5, z), (25 + s * .25, y - .24, z)], .03, RUST, 7)
    h.over = False
    for a in np.arange(a0 + .14, a1 - .02, math.radians(15)):  # what holds it: cast pillars with scrolled brackets
        p, d = polar(5.10, a), np.array((math.cos(a), 0, math.sin(a)))
        if g.at(g.kind, *p, ' ') == 'b' or not g.at(g.walk, *p, False): continue
        h.turned('basalt', v3(p, 0), [(.15, 0), (.15, .10), (.11, .13)], DARK, 12); h.turned('bronze', v3(p, .13), [(.085, 0), (.09, .04), (.052, .10), (.046, 1.1), (.064, 1.14), (.046, 1.18), (.042, 2.25), (.085, 2.42), (.09, 2.50)], BRASS * .8, 12)
        for s in (-1, 1): t = np.linspace(0, 1, 14); h.tube('bronze', [v3(p, 0) + s * np.array((-d[2], 0, d[0])) * (.05 + .42 * math.sin(u * 1.57)) + UP * (2.0 + .66 * (1 - math.cos(u * 1.57))) for u in t], .020, BRASS * .7, 6)


def stairs_(g, h, r):
    """The stair to the gallery is a slice of the same wheel; the others are cut straight."""
    keep = g.kind; g.kind = keep.copy(); g.kind[12:15, 22:24] = '.'; flights(g, h, r); g.kind = keep; q = h.rnd = np.random.default_rng(57); ang = lambda z: math.asin((z - CZ) / 6.5); R0, R1 = 5.42, 7.72
    for i in range(15):
        a, b = ang(15 - (i + 1) * .2), ang(15 - i * .2); y = (i + 1) * .2; cuts = [R0, q.uniform(6.2, 6.9), R1]
        for u, v in zip(cuts, cuts[1:]):
            P = np.array([polar(u, a), polar(v, a), polar(v, b), polar(u, b)]); S = shrink(P, .005); T, M, B = ([v3(p, yy) for p in Q] for Q, yy in ((shrink(P, .022), y), (S, y - .02), (S, max(0, y - .5)))); c = PALE * q.uniform(.85, 1.15)
            F_ = [T[::-1]] + [(M[k], M[(k + 1) % 4], T[(k + 1) % 4], T[k])[::-1] for k in range(4)] + [(B[k], B[(k + 1) % 4], M[(k + 1) % 4], M[k])[::-1] for k in range(4)]; F_ = np.array(F_); n = np.cross(F_[:, 2] - F_[:, 0], F_[:, 3] - F_[:, 1]); o = np.einsum('ij,ij->i', n, F_.mean(1) - F_.reshape(-1, 3).mean(0)) < 0; F_[o] = F_[o][:, ::-1]; h.faces('worn', F_, c, mask=.05)
        h.beam(v3(polar(R0, a - .001), y - .04), v3(polar(R0, b + .004), y - .04), .12, .32, NUT * .9, 'walnut'); p = polar(R0, (a + b) / 2); h.turned('bronze', v3(p, y + .1), [(.012, 0), (.028, .05), (.012, .12), (.012, .4), (.024, .46), (.012, .5), (.012, .66)], BRASS * .9, 7)
    h.tube('walnut', [v3(polar(R0, ang(15 - t * .2)), t * .2 + .78 + .1) for t in np.arange(-.4, 15.5, .8)], .036, NUT * 1.2, 8)
    for z, y in ((15.12, 0.), (11.95, 3.)): p = polar(R0, ang(z)); h.block('walnut', v3(p, y + .5), (.15, 1.0, .15), None, NUT, .02, uv=(.2, 0)); h.turned('bronze', v3(p, y + 1.0), [(.09, 0), (.09, .03), (.03, .06), (.085, .16), (.06, .25), (.001, .28)], BRASS, 14)


# ================================================================== books
def books(h, at, t, n, width, high, deep, burnt=0., f=None, full=.94):
    """A row of them: `at` the left end of the board, seen from the front; t along it, n out of it. No two of a size; some lean, some lie."""
    q = h.rnd; x = q.uniform(0, .05); Q, col, L, lc, G, gc, S = [], [], [], [], [], [], []
    while x < width - .03:
        if q.random() > full: x += q.uniform(.05, .22); continue
        if q.random() < .07 and width - x > .30:  # a few laid flat
            y = 0.; w = q.uniform(.20, .27)
            for _ in range(q.integers(2, 5)):
                b = q.uniform(.03, .055); d = q.uniform(.14, deep); o = q.uniform(0, .02)
                if y + b > high: break
                S.append((x + o, y, w - o, b, d, 0.)); y += b
            x += w + .01; continue
        b = q.choice((.026, .034, .042, .05, .062, .075)) * q.uniform(.9, 1.1); hh = min(high - .02, q.uniform(.55, .97) * high); S.append((x, 0., b, hh, q.uniform(.6, 1.) * deep, q.normal(0, .02) if q.random() < .85 else q.uniform(.08, .2))); x += b + .002 + max(0, S[-1][5]) * hh * .8
    at = np.asarray(at, float); run = q.integers(12)
    for k, (x, y, b, hh, d, lean) in enumerate(S):
        run = q.integers(12) if q.random() < .4 else run; c = SPINES[run] * q.uniform(.75, 1.3); fire = burnt + q.normal(0, .16) > .5; c = c * .10 if fire else c * (1 - .5 * np.clip(burnt, 0, 1)); hh *= q.uniform(.4, .9) if fire and burnt > .7 else 1
        o = lambda u, v, w: at + t * (x + u + lean * v) + UP * (y + v) + n * w; r_ = min(.012, b * .3); fr = [(0, d - r_), (b * .28, d), (b * .72, d), (b, d - r_)]
        for (u0, w0), (u1, w1) in zip(fr, fr[1:]): Q.append((o(u0, 0, w0), o(u1, 0, w1), o(u1, hh, w1), o(u0, hh, w0))); col.append(c * (1.12 if u0 > 0 and u1 < b else .9))
        Q += [(o(0, 0, 0), o(0, 0, d - r_), o(0, hh, d - r_), o(0, hh, 0)), (o(b, 0, d - r_), o(b, 0, 0), o(b, hh, 0), o(b, hh, d - r_))]; col += [c * .8] * 2; Q.append((o(0, hh, d - r_), o(b, hh, d - r_), o(b, hh, 0), o(0, hh, 0))); col.append(c * .6 if fire else np.array((1.1, .92, .62)) * q.uniform(.5, .8))
        if b > .03 and not fire and hh > .15 and q.random() < .55:
            g_ = np.array((1.5, 1.1, .5)) * q.uniform(.5, 1.0)
            for v in ((.14, .18), (.80, .84)) if q.random() < .6 else ((.62, .78),): G.append((o(b * .2, hh * v[0], d + .001), o(b * .8, hh * v[0], d + .001), o(b * .8, hh * v[1], d + .001), o(b * .2, hh * v[1], d + .001))); gc.append(g_)
    if Q: h.faces('leather', Q, np.array(col), fold=f)
    if G: h.faces('leather', G, np.array(gc), fold=f)


def case(h, P, N, y, high, deep, fold, back=True, boards=None, burnt=lambda p: 0., bay=.92, crown=True, scrolls=0.):
    """Shelves along a line of points: `P` the front, `N` the way they face. Uprights turned on the front, a cornice, a strip of bronze."""
    q = h.rnd; s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; n = max(1, round(s[-1] / bay)); at = lambda t: (np.array([np.interp(t, s, P[:, i]) for i in (0, 1)]), unit(np.array([np.interp(t, s, N[:, i]) for i in (0, 1)]))); nb = boards or max(2, round((high - .32) / .37)); step_ = (high - .30) / nb
    for i in range(n + 1):
        p, m = at(i * s[-1] / n); m3 = v3(m, 0); B = (np.cross(UP, m3), UP, m3); f = fold(p); h.block('walnut', v3(p - m * deep / 2, y + high / 2), (.055, high, deep), B, NUT * .9, .010, uv=(q.random(), 0), fold=f); h.turned('walnut', v3(p + m * .012, y + .16), [(.040, 0), (.040, .05), (.026, .08), (.030, high * .5), (.024, high - .42), (.040, high - .36), (.040, high - .30)], NUT * 1.15, 8, uv=None, fold=f)
    for i in range(n):
        (a, na), (b, nb_) = at(i * s[-1] / n), at((i + 1) * s[-1] / n); m, nm = (a + b) / 2, unit(na + nb_); m3 = v3(nm, 0); t = np.cross(UP, m3); L = np.hypot(*(b - a)); B = (t, UP, m3); f = fold(m); hot = burnt(m)
        if back: h.block('walnut', v3(m - nm * (deep - .012), y + high / 2), (L, high, .022), B, NUT * .55, .004, uv=(q.random(), 0), fold=f)
        h.block('walnut', v3(m - nm * (deep / 2 - .015), y + .08), (L + .02, .16, deep + .03), B, NUT * .85, .015, uv=(q.random(), 0), fold=f)
        for k in range(nb + 1):
            yy = y + .17 + k * step_; sag = hot > .8 and q.random() < .3; h.block('walnut', v3(m - nm * deep / 2, yy), (L - .05, .028, deep - .02), B if not sag else (unit(t + UP * q.normal(0, .12)), UP, m3), NUT * (.95 if hot < .5 else .35), .006, uv=(q.random(), 0), mask=min(1, hot), fold=f)
            if k == nb: break
            left = v3(m - nm * (deep - .03), yy + .014) - t * (L / 2 - .035)
            if q.random() < scrolls: [h.turned('paper', v3(m - nm * (deep - .02), yy + .014) + t * (u + q.normal(0, .008)) + UP * (.035 + .058 * lv), [(.001, 0), (.028, 0), (.028, deep * .9)], np.array((1.35, 1.12, .75)) * q.uniform(.35, 1.05) * (1 - .8 * min(1, hot)), 6, m3, fold=f) for lv in range(q.integers(1, 5)) for u in np.arange(-L / 2 + .08 + .03 * (lv % 2), L / 2 - .07, .066)]
            else: books(h, left, t, m3, L - .07, step_ - .05, deep - .05, hot, f, .94 if hot < .6 else .72)
        if crown: h.block('walnut', v3(m - nm * (deep / 2 - .03), y + high - .04), (L + .03, .09, deep + .07), B, NUT * 1.05, .02, uv=(q.random(), 0), fold=f); h.block('bronze', v3(m + nm * .055, y + high - .13), (L + .01, .035, .012), B, BRASS * .9, .004, fold=f)


FIRE = np.array((13.0, 13.5))  # where the shelves have already burned once
def scorch(p): return float(np.clip(1.15 - np.hypot(*(p - FIRE)) / 3.4, 0, 1) + .25 * fbm(p[0] * .7, p[1] * .7, 1, 77, 0, 3, False))


def shelves(g, h, w):
    """Three arcs back to back under the gallery's edge; cases round the wall on both floors; and what the stores and the keeper have."""
    h.rnd = np.random.default_rng(59); no = lambda p: None; arc = lambda R, a, b, s: (np.array([polar(R, t) for t in np.linspace(math.radians(a), math.radians(b), 40)][::s]), np.array([(math.cos(t) * -s, math.sin(t) * -s) for t in np.linspace(math.radians(a), math.radians(b), 40)][::s]))
    for a, b in ((146, 190), (216, 261), (290, 332)):
        for R, s in ((4.22, 1), (5.06, -1)): P, N = arc(R, a, b, s); case(h, P, N, 0., 2.68, .40, no, burnt=scorch)
        for t in (a, b): t = math.radians(t); d = np.array((math.cos(t), 0, math.sin(t))); h.block('walnut', v3(polar(4.64, t), 1.34), (.90, 2.68, .07), (d, UP, np.cross(d, UP)), NUT * .8, .02, uv=(.3, 0)); h.turned('bronze', v3(polar(4.12, t), .1), [(.05, 0), (.05, .08), (.028, .12), (.028, 2.3), (.055, 2.4), (.05, 2.55)], BRASS, 10)
    out = lambda p: g.foot(*(p + unit(p - (CX, CZ)) * 1.2))
    for a, b in ((-164, -150), (-142, -128), (-120, -106), (-98, -84), (-76, -62), (194, 188)):
        if b < a: continue
        P, N = arc(7.42, a, b, 1); case(h, P, N, 0., 2.45, .36, out, burnt=lambda p: scorch(p) * .6)
        h.over = True; case(h, P, N, HIGH, 2.25, .36, out); h.over = False
    P, N = arc(7.42, 164, 176, 1); h.over = True; case(h, P, N, HIGH, 2.25, .36, out); h.over = False
    for x, z, l, high, sc in ((12, 21.9, 1.9, 2.1, .3), (19.6, 21.9, 1.9, 2.1, .3), (9.0, 22.4, 1.2, 2.1, .1), (28.4, 11.2, 2.6, 2.3, .55), (32.9, 11.3, 2.2, 2.3, .7), (34.9, 13.0, 1.6, 2.3, .6), (30.6, 1.95, 2.6, 2.2, .35), (27.4, 3.2, 1.6, 2.2, .2), (33.8, 2.9, 1.3, 2.2, .3), (9.0, 2.05, 2.2, 2.3, .15), (12.4, 2.4, 1.6, 2.3, .4), (2.25, 4.3, 2.4, 2.3, .1), (2.3, 7.6, 1.8, 2.3, .2), (16.4, 1.95, 1.8, 2.2, .3), (12.0, 30.6, 1.5, 2.0, .2)):
        P, N, y = w.along(x, z, l, .30); case(h, P[::-1] if np.cross(UP, v3(N[len(N) // 2], 0)) @ v3(P[-1] - P[0], 0) < 0 else P, N[::-1] if np.cross(UP, v3(N[len(N) // 2], 0)) @ v3(P[-1] - P[0], 0) < 0 else N, y, high, .30, lambda p: g.foot(*(p - N[len(N) // 2] * .8)), scrolls=sc)


# ================================================================== what stands in the rooms
def turnto(a): d = np.array((math.cos(a), 0, math.sin(a))); return (d, UP, np.cross(d, UP))


def tome(h, at, a, s=1., open_=False, col=None):
    q = h.rnd; B = turnto(a); at = np.asarray(at, float); c = SPINES[q.integers(12)] if col is None else col
    if not open_: hh = q.uniform(.04, .075) * s; h.block('leather', at + UP * hh / 2, (.21 * s, hh, .28 * s), B, c, .008); h.block('paper', at + UP * hh / 2 + B[0] * .006, (.205 * s, hh * .72, .265 * s), B, np.array((1.2, 1., .7)), .003); return hh
    for k in (-1, 1):
        t = np.linspace(0, 1, 6); P = np.array([[at + B[0] * k * u * .19 * s + UP * (.012 + .05 * s * math.sin(math.pi * min(1, u * 1.15 + .12)) * (1 - u * .55)) + B[2] * v * .14 * s for v in (-1, 1)] for u in t]); h.grid('paper', P, np.array((1.5, 1.3, .95)), flip=k > 0); h.block('leather', at + B[0] * k * .10 * s + UP * .008, (.21 * s, .014, .30 * s), B, c, .004)
        for i in range(7): z = (-.105 + i * .033) * s; h.faces('leather', [[at + B[0] * k * (.03 + u * .13) * s + UP * (.063 * s * (1 - u * .35) + .008) + B[2] * (z + v) for u, v in ((0, .008), (q.uniform(.7, 1), .008), (1, 0), (0, 0))][::k]], (.18, .13, .10)) if i % 6 else None
    return .06


def candle(h, at, hh=.12, lit_=True, power=0.):
    x, y, z = at; h.turned('paper', (x, y, z), [(.001, 0), (.020, 0), (.018, hh * .9), (.012, hh), (.001, hh - .008)], (1.6, 1.45, 1.1), 7)
    if lit_: h.fires.append((x, y + hh + .02, z, .10))
    if power: h.lamps.append((x, y + hh + .15, z, '#ffb060', power, 4.2))


def standard(h, x, y, z, n=5, power=2.6):
    """A standing candelabrum of wrought iron."""
    h.lampsafe = True; q = h.rnd; h.turned('iron', (x, y + .06, z), [(.025, 0), (.018, .3), (.034, .36), (.018, .42), (.016, 1.2), (.04, 1.26), (.012, 1.36)], IRON * 1.1, 8)
    for i in range(3): a = i * 2.094 + x; h.tube('iron', [(x, y + .22, z), (x + math.cos(a) * .12, y + .16, z + math.sin(a) * .12), (x + math.cos(a) * .22, y + .012, z + math.sin(a) * .22), (x + math.cos(a) * .27, y + .03, z + math.sin(a) * .27)], .014, IRON, 6)
    for i in range(n): a = i * 2 * math.pi / n + z; c = np.array((math.cos(a), 0, math.sin(a))); o = np.array((x, y, z)); h.tube('iron', [o + UP * 1.12, o + UP * 1.06 + c * .10, o + UP * 1.12 + c * .20, o + UP * 1.26 + c * .22], .010, IRON, 6); h.turned('bronze', o + UP * 1.26 + c * .22, [(.001, 0), (.035, .005), (.04, .02), (.02, .022)], BRASS, 9); candle(h, o + UP * 1.28 + c * .22, q.uniform(.06, .14), q.random() < .8)
    candle(h, (x, y + 1.36, z), .12); h.lamps.append((x, y + 1.65, z, '#ffae5c', power, 5.4))


def table(h, x, z, a, kind=0):
    """A round of walnut with a slice cut to sit in, on a turned foot; somebody left in the middle of it."""
    q = h.rnd; y = .74; h.turned('walnut', (x, 0, z), [(.26, 0), (.26, .05), (.12, .10), (.07, .18), (.10, .30), (.06, .42), (.09, .58), (.22, .70)], NUT, 14); [h.block('walnut', (x + math.cos(b) * .2, .06, z + math.sin(b) * .2), (.30, .09, .09), turnto(b), NUT * .9, .02, uv=(.1, .2)) for b in np.arange(a, a + 6.2, 1.571)]
    h.turned('walnut', (x, y - .045, z), [(.001, 0), (.44, 0), (.47, .02), (.47, .045), (.455, .052), (.001, .052)], NUT * 1.25, 26); h.turned('bronze', (x, y - .035, z), [(.472, 0), (.478, .008), (.478, .024), (.472, .032)], BRASS * .8, 26); t = y + .008; P = lambda r_, b: (x + r_ * math.cos(a + b), t, z + r_ * math.sin(a + b))
    tome(h, P(.16, 0), a + 1.57 + q.normal(0, .2), 1., True); yy = t
    for _ in range(q.integers(2, 5)): p = P(.30, 2.1); yy += tome(h, (p[0], yy, p[2]), q.uniform(0, 6), q.uniform(.8, 1.0))
    p = P(.30, 4.2); h.turned('bronze', p, [(.001, 0), (.07, 0), (.07, .012), (.02, .03), (.016, .12), (.04, .14)], BRASS, 12); candle(h, (p[0], t + .14, p[2]), .10, True, 2.2); p = P(.33, 3.2); h.turned('iron', p, [(.001, 0), (.028, 0), (.034, .02), (.03, .04), (.014, .05), (.016, .06)], IRON, 8); h.rod((p[0], t + .04, p[2]), (p[0] + .07, t + .22, p[2] + .04), .003, (2, 1.9, 1.7), 'paper', 4)
    sheet(h, P(.32, 5.4), q.uniform(0, 6)); sheet(h, P(.30, 1.1), q.uniform(0, 6)); s = np.array(P(.78, .1)); h.turned('walnut', (s[0], 0, s[2]), [(.10, 0), (.05, .05), (.04, .30), (.14, .40), (.15, .43), (.001, .445)], NUT * .9, 12)


def sheet(h, at, a, s=1., burnt=0.):
    q = h.rnd; d, _, e = turnto(a); at = np.asarray(at, float); c, k = q.uniform(-.02, .03, 2); P = np.array([[at + d * u * .10 * s + e * v * .14 * s + UP * (.004 + abs(c) * u * u + abs(k) * v * v) for u in (-1, 0, 1)] for v in (-1, 0, 1)]); h.grid('paper', P, np.array((1.45, 1.22, .85)) * q.uniform(.6, 1.05) * (1 - .8 * burnt), flip=np.cross(P[2, 0] - P[0, 0], P[0, 2] - P[0, 0])[1] < 0)


def cabinet(h, x, z, a, y=0., high=1.15):
    """The catalogue: drawers in rows, each with its pull and its label."""
    B = turnto(a); at = np.array((x, y, z)); q = h.rnd; h.block('walnut', at + UP * high / 2, (.92, high, .50), B, NUT * .85, .018, uv=(q.random(), 0)); h.block('walnut', at + UP * (high + .02), (1.0, .05, .58), B, NUT * 1.2, .015, uv=(q.random(), 0)); h.block('walnut', at + UP * .06, (.98, .12, .56), B, NUT * .7, .02, uv=(q.random(), 0))
    for s in (-1, 1):
        for i in range(5):
            for j in range(5):
                o = .10 * q.random() if q.random() < .12 else 0.; p = at + B[0] * (-.35 + i * .175) + UP * (.22 + j * .175) + B[2] * s * (.255 + o / 2); h.block('walnut', p, (.16, .155, .02 + o), B, NUT * q.uniform(.95, 1.4), .006, uv=(q.random(), q.random())); h.block('paper', p + B[2] * s * (.012 + o / 2) + UP * .035, (.08, .035, .004), B, (1.4, 1.2, .85), .001); h.turned('bronze', p + B[2] * s * (.010 + o / 2) - UP * .03, [(.006, 0), (.006, .012), (.016, .018), (.001, .026)], BRASS, 6, B[2] * s)
    yy = y + high + .045
    for _ in range(q.integers(1, 4)): yy += tome(h, at + B[0] * -.25 + UP * (yy - y), q.uniform(0, 6))
    if q.random() < .7: [h.turned('paper', at + B[0] * (.1 + .062 * i) + UP * (high + .075) - B[2] * .2, [(.001, 0), (.028, 0), (.028, .4), (.008, .4)], np.array((1.3, 1.08, .72)) * q.uniform(.7, 1), 7, B[2]) for i in range(4)]


def desk(h, x, z, a, y=0.):
    """A copyist's desk: a slope, a shelf for ink, a seat."""
    B = turnto(a); at = np.array((x, y, z)); q = h.rnd; L = lambda u, v, w: at + B[0] * u + UP * v + B[2] * w
    for s in (-1, 1): h.beam(L(s * .38, 0, -.2), L(s * .38, .95, -.2), .06, .06, NUT, 'walnut'); h.beam(L(s * .38, 0, .22), L(s * .38, .72, .22), .06, .06, NUT, 'walnut'); h.beam(L(s * .38, .16, -.2), L(s * .38, .16, .22), .05, .05, NUT * .8, 'walnut')
    t = unit(np.array((0, .23, -.42))); tb = B[2] * t[2] + UP * t[1]; h.block('walnut', L(0, .86, .01), (.90, .04, .54), (B[0], np.cross(-tb, B[0]), -tb), NUT * 1.25, .01, uv=(.2, .4)); h.beam(L(-.44, .755, .27), L(.44, .755, .27), .04, .05, NUT, 'walnut'); h.beam(L(-.42, 1.02, -.27), L(.42, 1.02, -.27), .14, .03, NUT, 'walnut')
    tome(h, L(0, .90, .02), a, 1.15, True); candle(h, L(.34, 1.035, -.27), .11, True, 2.); h.turned('iron', L(-.3, 1.035, -.27), [(.03, 0), (.036, .03), (.015, .05)], IRON, 8); s = L(0, 0, .55); h.turned('walnut', s, [(.12, 0), (.05, .05), (.045, .40), (.15, .48), (.001, .50)], NUT * .9, 12)


def lectern(h, x, z, a, y=0.):
    B = turnto(a); at = np.array((x, y, z)); h.block('basalt', at + UP * .06, (.5, .12, .5), B, DARK, .02); h.turned('bronze', at + UP * .12, [(.16, 0), (.15, .04), (.05, .10), (.04, .5), (.075, .56), (.04, .62), (.04, .85), (.10, .95)], BRASS * .9, 14)
    d = unit(B[2] * -.86 + UP * .5); h.block('bronze', at + UP * 1.08, (.56, .03, .42), (B[0], np.cross(d, B[0]) * -1 if np.cross(d, B[0])[1] < 0 else np.cross(d, B[0]), np.cross(B[0], np.cross(d, B[0]) * (-1 if np.cross(d, B[0])[1] < 0 else 1))), BRASS, .008); tome(h, at + UP * 1.11, a, 1.3, True)
    for s in (-1, 1): h.tube('bronze', [at + UP * .98 + B[0] * s * .05, at + UP * .94 + B[0] * s * .22, at + UP * 1.02 + B[0] * s * .34, at + UP * 1.16 + B[0] * s * .36], .016, BRASS * .8, 6)


def rack(h, x, z, a, y=0., high=2.05):
    """Stores: an open rack of iron and oak, cases and rolled plans."""
    B = turnto(a); at = np.array((x, y, z)); q = h.rnd; L = lambda u, v, w: at + B[0] * u + UP * v + B[2] * w
    for s in (-1, 1):
        for t in (-1, 1): h.beam(L(s * .45, 0, t * .24), L(s * .45, high, t * .24), .05, .05, RUST, 'iron')
    h.beam(L(-.45, .3, -.25), L(.45, high - .2, -.25), .03, .012, RUST, 'iron')
    for k in range(5):
        yy = .14 + k * .43; h.beam(L(-.5, yy, -.13), L(.5, yy, -.13), .24, .035, OAK, 'oak'); h.beam(L(-.5, yy, .13), L(.5, yy, .13), .24, .035, OAK, 'oak')
        if k == 4: [h.block('leather', L(-.25 + .5 * i, yy + .10, 0), (.36, .17, .3), B, SPINES[q.integers(12)] * .8, .015) for i in range(2) if q.random() < .7]; continue
        if q.random() < .45: [h.turned('paper', L(-.40 + .072 * i, yy + .055 + .062 * lv, -.22), [(.001, 0), (.030, 0), (.030, .46), (.001, .46)], np.array((1.3, 1.08, .72)) * q.uniform(.3, 1.05), 6, B[2]) for lv in range(q.integers(1, 5)) for i in range(12 - lv)]
        elif q.random() < .6: u = -.42; [None for _ in iter(lambda: 0, 0)]; books(h, L(-.44, yy + .018, -.02), B[0], B[2], .88, .34, .22, .05); books(h, L(.44, yy + .018, .02), -B[0], -B[2], .88, .34, .22, .05)
        else: [(h.block('oak', L(-.24 + .47 * i, yy + .15, 0), (.40, .26, .42), B, OAK * q.uniform(.8, 1.2), .012, uv=(q.random(), 0)), h.block('iron', L(-.24 + .47 * i, yy + .15, .213), (.10, .05, .01), B, BRASS, .003)) for i in range(2)]


def coffer(h, x, z, a, y=0.):
    B = turnto(a); at = np.array((x, y, z)); h.block('oak', at + UP * .24, (.80, .42, .48), B, OAK * .9, .015, uv=(.1, .3)); t = np.linspace(0, math.pi, 9); P = np.array([[at + B[0] * s * .40 + UP * (.45 + .17 * math.sin(u)) + B[2] * .24 * math.cos(u) for s in (-1, 1)] for u in t]); h.grid('oak', P, OAK, uv=np.array([[(u * .3, s * .3) for s in (0, 1)] for u in t]).reshape(-1, 2), flip=np.cross(P[4, 1] - P[4, 0], P[5, 0] - P[4, 0])[1] > 0)
    for s in (-.3, 0, .3): h.tube('iron', [at + B[0] * s + UP * .04 + B[2] * .25] + [at + B[0] * s + UP * (.45 + .18 * math.sin(u)) + B[2] * .25 * math.cos(u) for u in t] + [at + B[0] * s + UP * .04 - B[2] * .25], .016, RUST, 5)
    h.block('iron', at + UP * .42 + B[2] * .25, (.13, .16, .03), B, BRASS, .008)


def armillary(h, x, z):
    q = h.rnd; h.turned('walnut', (x, 0, z), [(.34, 0), (.34, .06), (.28, .10), (.10, .16), (.07, .4), (.11, .5), (.05, .6)], NUT, 18); c = np.array((x, 1.12, z)); h.turned('bronze', (x, .58, z), [(.04, 0), (.03, .06), (.05, .10), (.02, .16)], BRASS, 10)
    for ax, R, r_ in (((0, 1, 0), .44, .016), ((1, 0, .2), .42, .014), ((.3, .9, .3), .40, .011), ((-.45, .8, .1), .37, .011), ((.1, .2, 1), .35, .009)): h.ring('bronze', c, R, r_, BRASS * q.uniform(.8, 1.2), ax, 40, 6)
    h.rod(c - np.array((.2, .40, .05)), c + np.array((.2, .40, .05)), .009, BRASS, 'bronze', 6); h.turned('mineral', c - UP * .10, [(.001, 0), (.07, .03), (.10, .10), (.07, .17), (.001, .20)], (1.2, 1.2, 1.6), 16); [h.turned('bronze', c + np.array((math.cos(a) * rr, math.sin(a * 2) * .1, math.sin(a) * rr)), [(.001, -.02), (.02, 0), (.001, .02)], BRASS * 1.2, 7) for a, rr in ((.6, .2), (2.5, .27), (4.4, .32))]


def rug(h, x, z, rx, rz, a=0., y=.0):
    """Woven for the room: a border, a field, a figure in it, holes where sparks fell."""
    n = 120; B = turnto(a); u, v = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, n)); e = np.maximum(np.abs(u), np.abs(v)); d = np.abs(u) * .9 + np.abs(v) * 1.1; red, blue, gold, dark = (hexa(c) * 1.5 for c in ('#481a16', '#1c2430', '#75592f', '#171112')); col = np.empty((n, n, 3)); col[:] = red; col[(d * 6 % 1) < .22] = blue; col[np.abs(d - .72) < .06] = gold; col[d < .3] = blue; col[(d < .2)] = gold; col[e > .74] = blue; col[(e > .74) & (((u * 9) % 1 < .3) ^ ((v * 9) % 1 < .3))] = gold; col[np.abs(e - .74) < .025] = gold; col[e > .95] = dark
    k = np.array([fbm(p * 3 + x, q * 3 + z, 1, 91, 0, 4, False) for p, q in zip(u.ravel(), v.ravel())]).reshape(n, n); col *= (.8 + .5 * k)[..., None] * (1 - .75 * step(.30, .42, k))[..., None]; Y = y + .014 + .010 * np.maximum(0, k) * (e < .95); P = np.array((x, 0, z)) + (u * rx)[..., None] * B[0] + (v * rz)[..., None] * B[2]; P[..., 1] = Y; h.grid('cloth', P, col.reshape(-1, 3), flip=np.cross(P[1, 0] - P[0, 0], P[0, 1] - P[0, 0])[1] < 0)


def window(h, g, w, x, z, sill, high, wide=.62, hue=('#ff9a3c', '#c8501c', '#3c6c7c', '#ffd16b')):
    """A lancet of thermal glass: it holds the heat of the rock behind it, and glows by it."""
    i = w.near(x, z); p, n = w.P[i] + w.N[i] * .05, w.N[i]; y = w.y[i] + sill; m3 = v3(n, 0); t = np.cross(UP, m3); f = g.foot(*(p - n * .6)); q = h.rnd; c = v3(p, y); r_ = wide / 2; top = high - r_ * 1.3; inside = lambda u, v: abs(u) < r_ if v < top else math.hypot(abs(u) + r_ * .5, (v - top) * 1.0) < r_ * 1.5
    s = .105; Q, col = [], []; cs = [hexa(a) for a in hue]
    for b in range(int(high / s) + 2):
        for a in range(-5, 6):
            u, v = (a + (b % 2) * .5) * s * 1.15, b * s * .86
            if inside(u, v) and v > .03: k = cs[(abs(a) + b // 2) % 3 if q.random() < .85 else 3] * q.uniform(.45, 1.0); o = c + t * u + UP * v + m3 * .015; Q.append((o - UP * s * .80, o + t * s * .53, o + UP * s * .80, o - t * s * .53)); col.append(k)
    h.faces('glass', Q, np.array(col), fold=f); path = [(-r_, 0)] + [(-r_, top)] + [(-(r_ * 1.5 * math.cos(a) - r_ * .5), top + r_ * 1.5 * math.sin(a)) for a in np.linspace(.12, 1.2, 6)] + [(0, top + r_ * 1.42)]; path = path + [(-u, v) for u, v in path[::-1][1:]]; h.tube('ashlar', [c + t * u + UP * v + m3 * .04 for u, v in path], .062, PALE * 1.1, 8, fold=f); h.block('ashlar', c - UP * .05 + m3 * .05, (wide + .24, .10, .20), (t, UP, m3), PALE, .02, fold=f)
    h.tube('iron', [c + UP * .02 + m3 * .03, c + UP * (top + r_ * 1.3) + m3 * .03], .012, IRON, 5, fold=f); [h.tube('iron', [c + t * -r_ + UP * v + m3 * .03, c + t * r_ + UP * v + m3 * .03], .009, IRON, 5, fold=f) for v in np.arange(.35, top + .1, .4)]; h.lamps.append((*(c + m3 * .5 + UP * high * .5), '#ff8a3a', 1.5, 3.8))


def hearth(h, g, w, x, z):
    i = w.near(x, z); p, n = w.P[i], w.N[i]; m3 = v3(n, 0); t = np.cross(UP, m3); f = g.foot(*(p - n * .6)); c = v3(p, w.y[i]); B = (t, UP, m3); q = h.rnd
    for s in (-1, 1): [h.block('ashlar', c + t * s * .72 + UP * (.2 + .38 * k) + m3 * .20, (.30, .37, .56 - .02 * k), B, PALE * q.uniform(.85, 1.1), .03, .01, fold=f) for k in range(3)]; h.turned('ashlar', c + t * s * .72 + m3 * .52, [(.10, 0), (.10, .10), (.07, .15), (.065, .95), (.12, 1.12)], PALE, 12, fold=f)
    h.block('ashlar', c + UP * 1.24 + m3 * .28, (1.95, .24, .76), B, PALE * 1.1, .04, .012, fold=f); [h.block('ashlar', c + UP * (1.5 + .3 * k) + m3 * (.20 - .04 * k), (1.6 - .24 * k, .29, .56 - .09 * k), B, PALE * q.uniform(.8, 1.05), .03, .014, fold=f) for k in range(5)]; h.block('basalt', c + UP * .55 + m3 * .02, (1.2, 1.1, .06), B, .35, .01, fold=f); h.block('basalt', c + UP * .04 + m3 * .4, (1.7, .08, .9), B, DARK, .02)
    [h.beam(c + t * u + UP * .16 + m3 * .15, c + t * (u + .1) + UP * .2 + m3 * .5, .10, .10, OAK * .5, 'oak', mask=1.) for u in (-.25, -.05, .15)]; h.block('ember', c + UP * .11 + m3 * .3, (.7, .06, .34), B, 1., .02); o = c + UP * .2 + m3 * .32; [h.fires.append((*(o + t * u), .34)) for u in (-.2, .02, .22)]; h.lamps.append((*(c + UP * .7 + m3 * .9), '#ff8a3c', 5., 6.5))


def rooms(g, h, w):
    h.rnd = np.random.default_rng(67); out = lambda x, z: math.atan2(z - CZ, x - CX)
    table(h, 15.5, 15.5, 2.4), table(h, 18.5, 15.5, .6); armillary(h, 18.5, 12.5); rug(h, 16.5, 17.6, 1.15, .8, 0.); lectern(h, 20.5, 18.5, out(20.5, 18.5) - 1.57); lectern(h, 14.5, 20.5, out(14.5, 20.5) - 1.57)
    for x, z in ((12.5, 22.5), (15.5, 23.5), (18.5, 22.5), (12.5, 24.5), (18.5, 24.5), (15.5, 25.5), (21.5, 24.5)): cabinet(h, x, z, out(x, z) + 1.57)
    coffer(h, 13.5, 30.5, .5); coffer(h, 20.5, 30.5, -.5); standard(h, 20.5, 0., 28.5); rug(h, 16.5, 29.4, 1.8, 1.1)
    for x, z in ((34.5, 14.5), (34.5, 16.5), (34.5, 17.5), (27.5, 15.5), (27.5, 16.5), (30.5, 18.5), (31.5, 18.5), (32.5, 16.5)): rack(h, x, z, out(x, z) + 1.57 if x < 30 or x > 33 else out(x, z) + .1)
    coffer(h, 32.5, 19.5, 2.2), coffer(h, 32.5, 20.5, .3), coffer(h, 27.5, 19.5, 1.2); standard(h, 28.5, 0., 13.5)
    desk(h, 29.5, 3.5, 0., HIGH), desk(h, 32.5, 6.5, 3.5, HIGH), desk(h, 29.5, 7.5, 2.9, HIGH); standard(h, 33.5, HIGH, 5.5); rug(h, 31., 4.8, 1.0, .7, .3, HIGH)
    desk(h, 8.5, 3.5, .2), coffer(h, 3.5, 7.5, 1.2), lectern(h, 6.5, 9.5, -.6), cabinet(h, 11.5, 3.5, .15), cabinet(h, 12.5, 5.5, .2), coffer(h, 19.5, 4.5, .1); hearth(h, g, w, 5.2, 2.0); rug(h, 5.6, 5.4, 1.3, .9, .25)
    standard(h, 13.35, 0., 17.8, 3, 2.2), standard(h, 19.9, 0., 13.2, 5, 2.4), standard(h, 10.6, 0., 23.6, 5, 2.2), standard(h, 22.8, 0., 22.4, 5, 2.2), standard(h, 10.3, 0., 5.2, 3, 2.)
    for x, z, s, k in ((*polar(7.8, math.radians(-91)), 3.2, 2.2), (*polar(7.8, math.radians(-69)), 3.2, 2.2), (*polar(7.8, math.radians(-113)), 3.2, 2.2), (*polar(7.8, math.radians(-135)), 3.2, 2.2)): pass
    for x, z, sill, high in ((10.9, 2.2, .75, 1.7), (3.0, 3.2, .75, 1.7), (28.7, 1.95, .7, 1.6), (35, 6.0, .7, 1.6), (22.1, 29.4, .75, 1.6), (10.9, 29.4, .75, 1.6), (35, 18.4, .8, 1.6), (16.5, 32.7, .7, 1.7), (*polar(7.8, math.radians(-46)), .8, 1.7), (*polar(7.8, math.radians(-25)), 3.7, 1.7), (*polar(7.8, math.radians(152)), 3.7, 1.7)): window(h, g, w, x, z, sill, high)
    q = np.random.default_rng(58)
    for x, z in ((13.45, 17.55), (14.6, 17.4), (13.6, 18.5), (14.45, 18.65), (15.4, 18.35), (15.5, 17.5), (30.6, 13.4), (31.5, 14.5)):  # swept into heaps, to go first when the heat rises
        for _ in range(q.integers(3, 6)):
            a, b, yy = x + q.normal(0, .17), z + q.normal(0, .17), .008
            for _ in range(q.integers(1, 3)): yy += tome(h, (a, yy, b), q.uniform(0, 6.3), q.uniform(.75, 1.05), bool(q.random() < .2))
    for x, y, z, t in ((17.35, 0, 13.0, 0), (31.7, 0, 14.6, 0), (30.2, HIGH, 5.6, 1), (6.9, 0, 2.6, 0), (24.1, 0, 23.6, 1)): bucket(h, x, y, z, bool(t))
    for x, z in ((15.72, 15.74), (18.3, 15.3)): h.turned('leather', (x, .748, z), [(.001, 0), (.022, 0), (.019, .006), (.001, .007)], hexa('#8e1712') * 1.6, 9)  # wax
    h.lamps += [(*v3(polar(6.6, math.radians(q)), 2.2), '#ffa24e', 1.7, 4.) for q in (-155, -113, -69)] + [(*v3(polar(6.4, math.radians(q)), 4.4), '#ffa24e', 2.0, 4.6) for q in (-172, -135, -91, -50)]
    for q in (-172, -135, -91, -50): p = polar(7.35, math.radians(q)); h.over = True; lamp(h, v3(p, 5.0), v3(-unit(p - (CX, CZ)), 0), g.foot(*(p + unit(p - (CX, CZ)) * 1.2))); h.over = False
    for q in (-146, -102, -58): p = polar(7.5, math.radians(q)); lamp(h, v3(p, 2.1), v3(-unit(p - (CX, CZ)), 0), g.foot(*(p + unit(p - (CX, CZ)) * 1.2)))


def lamp(h, at, n, f=None):
    """An oil lamp on a bronze arm."""
    e = at + n * .30; h.tube('bronze', [at, at + n * .12 - UP * .10, at + n * .26 - UP * .06, e], .014, BRASS, 6, fold=f); h.turned('bronze', e, [(.001, -.05), (.05, -.03), (.065, .0), (.05, .03), (.02, .035)], BRASS, 12, fold=f); h.turned('glow', e + UP * .03, [(.018, 0), (.035, .05), (.030, .11), (.012, .16)], 1., 10, fold=f); h.fires.append((*(e + UP * .06), .13, *([] if f is None else [int(f[1]) * 36 + int(f[0])])))


def vents(g, h, w):
    """The way of the air: copper mains along the rock, wheels, a grating over the fire below, bellows as tall as a man."""
    h.rnd = q = np.random.default_rng(71); y = -2.; copper = np.array((1.15, 1.05, .95))
    for (x, z, l, yy, R) in ((2.3, 16.4, 5.2, .55, .13), (2.3, 16.4, 5.0, .95, .08), (2.2, 26.4, 5.6, .5, .13), (2.2, 26.4, 5.2, .9, .07), (5.2, 13.0, 3.4, 1.3, .10), (7.7, 26.8, 4.4, .6, .10)):
        P, N, _ = w.along(x, z, l, .16 + R); h.tube('bronze', [v3(p, y + yy + .02 * math.sin(i)) for i, p in enumerate(P[::6])], R, copper * q.uniform(.85, 1.1), 14)
        for i in range(8, len(P) - 4, 22): d = unit(v3(P[min(i + 2, len(P) - 1)] - P[i - 2], 0)); h.turned('iron', v3(P[i], y + yy), [(R, -.05), (R * 1.45, -.05), (R * 1.45, .05), (R, .05)], RUST, 14, d); h.block('iron', v3(P[i] - N[i] * (R + .06), y + yy), (.05, .05, .22), (np.cross(UP, v3(N[i], 0)), UP, v3(N[i], 0)), RUST, .006)
        i = len(P) // 2; c = v3(P[i] + N[i] * (R + .12), y + yy); h.ring('iron', c, .14, .017, RUST, v3(N[i], 0), 18, 6); h.rod(c - v3(N[i], 0) * .12, c, .022, STEEL); s = np.cross(UP, v3(N[i], 0)); [h.rod(c, c + (s * math.cos(a) + UP * math.sin(a)) * .13, .010, RUST, n=5) for a in np.arange(.3, 6.2, 1.571)]
    for x, z, R in ((5.5, 14.5, .46), (6.5, 28.5, .44)):  # gratings, and what glows under them
        h.turned('dressed', (x, y - .02, z), [(R + .16, 0), (R + .15, .20), (R + .02, .22), (R, .10)], 1.0, 20, wob=.03); h.turned('ember', (x, y + .06, z), [(.001, 0), (R, 0)], 1., 20); [h.rod((x + u, y + .17, z - math.sqrt(R * R - u * u)), (x + u, y + .17, z + math.sqrt(R * R - u * u)), .018, RUST, n=5) for u in np.arange(-R + .08, R - .04, .105)]; h.rod((x - R, y + .18, z), (x + R, y + .18, z), .02, RUST, n=5); h.lamps.append((x, y + .7, z, '#ff6a22', 4., 5.)); h.smoke.append((x, y + .3, z, .45, 'steam'))
    B = turnto(.2); c = np.array((7.5, y, 19.5)); L = lambda u, v, w_: c + B[0] * u + UP * v + B[2] * w_; [h.beam(L(s * .42, 0, t * .28), L(s * .42, 1.5, t * .28), .08, .08, OAK, 'oak') for s in (-1, 1) for t in (-1, 1)]; [h.beam(L(-.46, v, t * .28), L(.46, v, t * .28), .07, .08, OAK * .9, 'oak') for v in (.2, 1.45) for t in (-1, 1)]
    for k in range(6): s = .30 + .05 * (k % 2); h.block('leather', L(0, .35 + k * .12, 0), (s * 2.3, .10, s * 1.5), B, np.array((.55, .36, .25)), .035)
    h.block('oak', L(0, 1.06, 0), (.78, .07, .52), B, OAK, .015, uv=(.4, .1)); h.beam(L(-.7, 1.62, 0), L(.75, 1.34, 0), .07, .09, OAK, 'oak'); h.turned('bronze', L(.4, .3, 0), [(.12, 0), (.07, .3), (.06, .5)], copper, 12, B[0])
    R, x, z = .46, 6.5, 24.5; h.turned('bronze', (x, y, z), [(.001, .1), (R * .8, .1), (R, .2), (R, 1.1), (R * .9, 1.25), (R * .3, 1.38), (.001, 1.4)], copper, 24); [h.turned('iron', (x, y + v, z), [(R, -.04), (R + .025, -.04), (R + .025, .04), (R, .04)], RUST, 24) for v in (.3, .7, 1.05)]; h.smoke.append((x, y + 1.6, z, .4, 'steam')); h.lamps.append((5.2, y + 1.6, 21.5, '#ff8a3a', 2., 4.5)); lamp(h, np.array((3.75, y + 1.5, 21.4)), np.array((1., 0, 0)))


def leaves(g, h):
    """Loose sheets where people fled, ash under the burned shelves, stones off the wall-heads, a beam or two."""
    h.rnd = q = np.random.default_rng(73)
    for x, z, y, n, s in ((13.6, 13.2, 0, 34, .8), (15.6, 16.4, 0, 14, .5), (18.8, 10.9, 0, 12, .5), (15.4, 21.6, 0, 9, .5), (22.6, 23.8, 0, 9, .4), (30.3, 13.2, 0, 14, .6), (30.9, 5.6, 3, 10, .5), (7.4, 4.4, 0, 8, .5), (16.4, 27.2, 0, 7, .5), (12.6, 8.9, 3, 7, .4)):
        for _ in range(n):
            a, b = q.normal(x, s), q.normal(z, s); over = y == 3 and np.isfinite(g.at(g.up, a, b, np.nan))
            if g.at(g.walk, a, b, False) and g.at(g.kind, a, b) == '.' and (g.at(g.lv, a, b) == y or over): h.over = over; sheet(h, (a, y + q.uniform(.004, .014), b), q.uniform(0, 6.3), q.uniform(.6, .95), float(np.clip(1.3 - math.hypot(a - FIRE[0], b - FIRE[1]) / 2.2, 0, 1)) * q.random()); h.over = False
    for _ in range(26): a = q.uniform(2.6, 3.3); R = q.uniform(3.7, 4.0); p = polar(R, a); s = q.uniform(.06, .2); h.rock('ash', v3(p, .0), (s * 2.4, s * .6, s * 2), int(q.integers(1e6)), (10, 6), .3, .55)
    for z in range(g.h):
        for x in range(g.w):
            if not g.walk[z, x] or g.kind[z, x] in 'sG': continue
            for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if g.kind[z + dz, x + dx] != '#' or q.random() < (.35 if g.zone[z, x] == 'q' else .82): continue
                for _ in range(q.integers(1, 4)): s = q.uniform(.05, .17); t = q.uniform(-.5, .5); e = q.uniform(.30, .44); h.rock('basalt' if g.zone[z, x] == 'q' else 'ashlar', (x + .5 + dx * e + dz * t, g.lv[z, x] + s * .25, z + .5 + dz * e + dx * t), (s * q.uniform(1, 1.6), s, s * q.uniform(.8, 1.3)), int(q.integers(1e6)), (8, 6), .35, q.uniform(.8, 1.2))


if __name__ == '__main__':
    build()
