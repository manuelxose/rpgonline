"""Saradyn in flames, as one work cut from its plan (saradyn_plan.py): the rooms round the cloister that fell in, the crypt at the bottom.
    python art/scripts/saradyn/monastery.py [--dress: keep the rock and floors of the last run]
Writes environment/saradyn_monastery.glb and apps/web/src/app/render/art/saradyn_monastery.json."""
import pickle
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'caldera'))
import contourpy
from ground import *

from archive import BRASS, DARK, NUT, PALE, SPINES, Walls, arch, candle, case, coffer, lamp, lectern, masonry, shaft, sheet, standard, tome, turnto, v3, window
from caldera import IRON, OAK, RUST, STEEL
from saradyn_plan import PIECES, RETURN, SAFE, cells, monastery

NAME = 'saradyn_monastery'
FIRE, GOLD, COLD, GREEN = '#ff7a2a', '#ffb45c', '#bcd6ff', '#4fd8a8'
LIME, OLD, SAND, BLUE, MOSS = (np.array(c) for c in ((1.35, 1.28, 1.14), (1.12, 1.06, .96), (1.5, 1.3, .92), (.62, .86, 1.25), (.72, .95, .52)))


class Site(Ground):
    """The plan's ground, which also knows its pieces and the hole."""
    def __init__(self, plan, margin):
        super().__init__(plan, margin); self.piece = np.array(plan.piece, object); self.gap = np.zeros((self.h, self.w), bool)
        for x, z in plan.hole: self.gap[z, x] = True
        self.hole = self.gap & ~self.wall  # the crypt's own walls stand in it
        self.deep = np.isin(self.piece, SAFE); self.fdeep = self.deep[self.walk]; self.wlow = self.lv[self.wall] < 1
        by = lambda m: sum(np.pad(m, 1)[1 + a:self.h + 1 + a, 1 + b:self.w + 1 + b] for a in (-1, 0, 1) for b in (-1, 0, 1)) > 0
        self.loose = self.walk & ~self.deep | self.wall & by(self.walk & ~self.deep) & ~by(self.walk & self.deep)  # what may yet fall: as sinkCells has it (sinking.ts)
        self.sz, self.sx = np.nonzero(self.walk | self.wall); fz, fx = np.mgrid[-2:self.h + 2, -2:self.w + 2]; firm = ~np.pad(self.loose, 2); self.firm = fx[firm] + .5, fz[firm] + .5

    def takes(self, c, fold=None):
        """The cell whose fall takes a stone down, from 1: the wall it folds with, or else the floor or wall it is on, beside or hangs from. 0: the hill, the crypt and what lies in the hole."""
        if fold is not None and fold[2] > -50: x, z = int(fold[0]), int(fold[1])
        elif not (0 <= (x := math.floor(c[0])) < self.w and 0 <= (z := math.floor(c[2])) < self.h and (self.walk[z, x] or self.wall[z, x])):
            d = np.hypot(np.maximum(np.abs(self.sx + .5 - c[0]) - .5, 0), np.maximum(np.abs(self.sz + .5 - c[2]) - .5, 0)); i = int(np.argmin(d)); x, z = int(self.sx[i]), int(self.sz[i])
            if d[i] > .7 or c[1] < 2: return 0
        return z * self.w + x + 1 if self.loose[z, x] else 0

    def bed(self, x, z):
        """How high the rubble lies under what may fall: heaped against whatever stays."""
        d = max(0., float(np.hypot(self.firm[0] - x, self.firm[1] - z).min()) - .5); return float(np.clip(-.9 + 1.5 * math.exp(-d / .8) + 1.2 * fbm(x * .4, z * .4, 2, 97, 0, 3, False) + .7 * fbm(x * 1.2, z * 1.2, 2, 98, 0, 3, False), -1.4, 1.4))

    def foot(self, x, z):
        i = int(np.argmin((self.wx - x) ** 2 + (self.wz - z) ** 2)); a, b = self.wx[i], self.wz[i]; d = np.where(self.fdeep == self.wlow[i], np.hypot(self.fx - a, self.fz - b), 99); return a, b, float(self.fl[d < max(1.6, d.min() + .2)].max()) + .02

    def split(self, polys):
        keep = self.walk, self.lv; self.walk, self.lv = self.walk | self.hole, np.where(self.hole, -50., self.lv); out = super().split(polys); self.walk, self.lv = keep; return out


class Outline(Walls):
    """The outline of some of the rooms, for the masons: what stands open to the hole is left out of it."""
    def __init__(self, g, mask, top, gap):
        self.g, k, m = g, 10, 3; pic = np.zeros(((g.h + 2 * m) * k, (g.w + 2 * m) * k)); pic[m * k:-m * k, m * k:-m * k] = np.repeat(np.repeat(mask, k, 0), k, 1); self.xs, self.zs = ((np.arange(n) + .5) / k - m for n in (pic.shape[1], pic.shape[0]))
        self.F = blur(pic, .28 * k); self.k, self.m, self.lines = k, m, []
        for L in contourpy.contour_generator(self.xs, self.zs, self.F).lines(.45):
            s = np.r_[0, np.cumsum(np.hypot(*np.diff(L, axis=0).T))]
            if s[-1] < 3: continue
            n = int(s[-1] / .05); t = np.linspace(0, s[-1], n, endpoint=False); P = np.column_stack([np.interp(t, s, L[:, i]) for i in (0, 1)]); T = np.roll(P, -4, 0) - np.roll(P, 4, 0); N = unit(np.column_stack([-T[:, 1], T[:, 0]]))
            self.lines.append((P, N if (self.at(*(P + N * .2).T) - self.at(*(P - N * .2).T)).mean() > 0 else -N, s[-1] / n))
        self.P, self.N = np.concatenate([q[0] for q in self.lines]), np.concatenate([q[1] for q in self.lines]); self.L = np.concatenate([np.full(len(q[0]), i) for i, q in enumerate(self.lines)]); self.I = np.concatenate([np.arange(len(q[0])) for q in self.lines])
        zz, xx = np.nonzero(mask); near = np.array([int(np.argmin((xx + .5 - x) ** 2 + (zz + .5 - z) ** 2)) for x, z in self.P + self.N * .5]); self.y, self.who = g.lv[zz, xx][near], g.piece[zz, xx][near]
        out = self.P - self.N * .55; self.open = np.array([g.at(gap, x, z, False) or g.at(g.kind, *(p + n * .5), '#') in 'DG' or g.at(g.walk & ~mask, x, z, False) for (x, z), p, n in zip(out, self.P, self.N)]); self.zone = np.where(self.open | (self.who == 'cueva'), 'q', 'n'); self.top = self.y + top(self)


def ring_tops(w):
    """How high each wall still stands: whole behind the rooms, burnt down in bites."""
    t = np.select([w.who == 'camara', w.who == 'entrada', w.who == 'escalera', w.who == 'incendio'], [3.5, 3.4, 3.1, 2.5], 2.9); return t + np.array([1.5 * fbm(x * .22, z * .22, 5., 88, 0, 3, False) for x, z in w.P])


def crypt_tops(w):
    n = np.array([1.6 * fbm(x * .3, z * .3, 7., 89, 0, 3, False) for x, z in w.P]); return np.maximum(.35, np.select([w.P[:, 1] < 20.6, w.P[:, 0] < 24, w.P[:, 1] > 28.5], [3.3, 2.5, .9], 1.3) + n)


def build():
    clock = time.time(); p = monastery(); g = Site(p, 11); h = Hew(17); h.tag = g.takes; kept = ROOT / 'test-results/sculpt/saradyn-rock.pkl'
    if '--dress' in sys.argv: ring, crypt, h.parts = pickle.loads(kept.read_bytes()); ring.g = crypt.g = g; return dress(g, h, ring, crypt, clock)
    cut_ = Cut(h); r = np.random.default_rng(71); ring, crypt = Outline(g, g.walk & ~g.deep, ring_tops, g.gap | g.deep), Outline(g, g.deep, crypt_tops, g.gap & False)
    polys = [q for q in g.split(lattice(g.x0, g.z0, g.x0 + g.W, g.z0 + g.H, .64, 19)) if -10 < q[:, 0].mean() < g.w + 10 and -10 < q[:, 1].mean() < g.h + 10]; own = g.owners(polys); n = len(polys); C = np.array([q.mean(0) for q in polys]); X, Z = C.T
    height, zone, isfloor, o, jj, ii, size = g.sort(own, n); hole = np.array([bool(g.at(g.hole, x, z, False)) for x, z in C]); isfloor &= ~hole
    near = lambda a: (lambda i: (np.hypot(g.fx[a][i] - X, g.fz[a][i] - Z), g.fl[a][i], X - g.fx[a][i], Z - g.fz[a][i]))(np.array([int(np.argmin((g.fx[a] - x) ** 2 + (g.fz[a] - z) ** 2)) for x, z in C])); up, low_ = near(~g.fdeep), near(g.fdeep)
    inside = np.maximum(ring.at(X, Z), crypt.at(X, Z)) > .44; late = inside & ~isfloor & ~hole; height[late] = np.where(up[0] < low_[0], up[1], low_[1])[late]; isfloor |= late
    for i in np.nonzero(~isfloor & ~hole)[0]:  # the hill stands behind the ashlar, not through it
        w = ring if up[0][i] < low_[0][i] else crypt
        if up[0][i] > 2.6 or w.who[w.near(X[i], Z[i])] == 'cueva': continue
        q = polys[i].copy()
        for a in range(len(q)):
            for _ in range(8):
                if w.at(*q[a]) < .12: break
                q[a] -= w.N[w.near(*q[a])] * .1
        if area(q) * area(polys[i]) > 0 and abs(area(q)) > .01: polys[i] = q
    kind = np.array([g.at(g.kind, x, z, ' ') for x, z in C]); low, mid, fine = (np.array([fbm(x * f, z * f, 1.5, s, 0, 3, False) for x, z in C]) for f, s in ((.14, 91), (.45, 92), (1.2, 93))); board = np.maximum(np.maximum(-X, X - g.w), np.maximum(np.maximum(-Z, Z - g.h), 0))
    top, slot, mask, tilt, tone = np.empty(n), np.array(['basalt'] * n, object), np.zeros(n), np.zeros((n, 2)), r.uniform(.8, 1.2, n)[:, None] * (1 + r.normal(0, .025, (n, 3)))
    for i in range(n):
        x, z, (d, y, dx, dz) = X[i], Z[i], [q[i] for q in up]; dd = low_[0][i]
        if isfloor[i]: top[i] = height[i] + min(.008, r.normal(-.02, .02)) - (.10 if kind[i] == 's' else .16 if kind[i] == '~' else 0); mask[i] = .1; tone[i] *= 1.1; continue
        tilt[i] = r.normal(0, .09, 2); rough = .55 * mid[i] + .8 * fine[i]
        if hole[i]:
            tone[i] *= .72 if d > 1 else .95; mask[i] = np.clip(.25 + low[i], 0, .5); slope = max(0, d - .6)
            if z < 11: top[i] = 5.5 + rough + .5 * low[i]
            elif x > 20: k = np.clip((dd - 1.1) / max(.1, dd + d - 1.7), 0, 1); steep = x < 23 or z < 20; top[i] = .15 + rough * .8 + (k ** (4 if steep else 1.25)) * (y - (1.9 if steep else 1.3)); top[i] = min(top[i], y - .9)
            elif z > 40: top[i] = 1.5 - slope + rough
            else: top[i] = min(y - 1.2, y - 2.1 - slope * 1.9 + rough * 1.4 + 1.6 * low[i]); top[i] = max(top[i], -1.0 + rough)
            continue
        deep = dd < d and dd < 1.6; s = (dx + dz) / (abs(dx) + abs(dz) + 1e-6); out = max(0., d - .7); tone[i] *= .66
        if deep: j = crypt.near(x, z); top[i] = min(4.2, crypt.top[j] + .1 + rough) if z < 19.6 or x < 23 else crypt.top[j] * .8 + rough * .7
        elif ring.who[(j := ring.near(x, z))] == 'cueva': top[i] = y + 2.3 + rough + min(out, 4) * .25
        else: top[i] = y + .5 - 1.5 * s + rough * 1.1 + min(out, 6) * (-.10 - .55 * s + .3 * low[i])
        if board[i] > 3: top[i] -= (board[i] - 3) * (.75 + .5 * max(0, s))
        mask[i] = np.clip(.3 + low[i], .05, .6); slot[i] = 'obsidian' if low[i] * .6 + fine[i] > .40 else 'basalt'
    laid = pave(g, cut_, r); hid = np.bincount(o, weights=(g.owners(laid)[jj, ii] >= 0), minlength=n) / np.maximum(size, 1); top[(hid > .02) & isfloor & (kind != 's')] -= .09
    bed = np.array([g.bed(x, z) if g.takes((x, y, z)) else 99. for x, y, z in zip(X, top, Z)])
    cut_.stand(g, polys, own, C, top, slot, tone, mask, tilt, isfloor, ~isfloor & ~hole, (board > 3) | (up[0] > 2.4), -3., bed); h.still = True
    for i in np.nonzero(bed < 9)[0]: cut_.column('scoria' if r.random() < .3 else 'basalt', polys[i], bed[i], np.full(len(polys[i]), bed[i] - r.uniform(.5, 1.1)), tone[i] * r.uniform(.45, .8), .5, r.normal(0, .22, 2), .03, .06, beds=False)
    h.still = False; cut_.done(); print('rock', n, len(laid), f'{time.time() - clock:.0f} s', flush=True)
    ring.g = crypt.g = None; kept.parent.mkdir(parents=True, exist_ok=True); kept.write_bytes(pickle.dumps((ring, crypt, h.parts))); ring.g = crypt.g = g; dress(g, h, ring, crypt, clock)


def dress(g, h, ring, crypt, clock):
    h.still = True; h.faces('basalt', [[(-1., -1.7, -1.), (-1., -1.7, g.h + 1.), (g.w + 1., -1.7, g.h + 1.), (g.w + 1., -1.7, -1.)]], .12)  # nothing shines up between the columns
    pit(g, h); h.still = False
    masonry(g, h, ring); masonry(g, h, crypt); treads(g, h)
    for f in (ribs, cloister, doorways, tower, hill): f(g, h, ring)
    for f in (gatehouse, tombs, crossroads, cave, ivy, spiders, cistern, saints, corner, archive_, wreck): f(g, h, ring)
    depths(g, h, crypt)
    h.write(NAME); (ROOT / f'apps/web/src/app/render/art/{NAME}.json').write_text(json.dumps(dict(rows=[''.join(q) for q in g.p.rows], lamps=[[round(v, 2) if isinstance(v, (int, float)) else v for v in q] for q in h.lamps], fires=[[round(float(v), 2) for v in q] for q in h.fires], smoke=[[round(float(v), 2) if not isinstance(v, str) else v for v in q] for q in h.smoke]), separators=(',', ':')) + '\n', encoding='utf8'); print(f'{len(h.lamps)} lamps, {len(h.fires)} fires, {time.time() - clock:.0f} s')


# ================================================================== floors
def blocks_of(g, who):
    """A room as rectangles of one height, stairs, water and pits left out."""
    left = {(x, z) for z in range(g.h) for x in range(g.w) if g.piece[z, x] == who and g.kind[z, x] not in 's~' and not (who == 'cruce' and g.kind[z, x] == 'b')}; out = []
    while left:
        best = None
        for x0, z0 in left:
            y = g.lv[z0, x0]; ok = lambda x, z: (x, z) in left and g.lv[z, x] == y; x1, z1 = x0, z0
            while ok(x1 + 1, z0): x1 += 1
            while all(ok(x, z1 + 1) for x in range(x0, x1 + 1)): z1 += 1
            a = (x1 - x0 + 1) * (z1 - z0 + 1)
            if best is None or a > best[0]: best = (a, x0, z0, x1, z1, y)
        _, x0, z0, x1, z1, y = best; left -= {(x, z) for x in range(x0, x1 + 1) for z in range(z0, z1 + 1)}
        side = lambda cs: .04 if any(g.piece[z, x] not in ('', who) for x, z in cs) else 0.  # where the floor will part
        out.append((x0 + side([(x0 - 1, z) for z in range(z0, z1 + 1)]), z0 + side([(x, z0 - 1) for x in range(x0, x1 + 1)]), x1 + 1 - side([(x1 + 1, z) for z in range(z0, z1 + 1)]), z1 + 1 - side([(x, z1 + 1) for x in range(x0, x1 + 1)]), y))
    return out


def clip(p, x0, z0, x1, z1):
    for a, n in (((x0, 0), (-1, 0)), ((x1, 0), (1, 0)), ((0, z0), (0, -1)), ((0, z1), (0, 1))):
        if len(p) < 3: break
        p = cut(p, np.array(a, float), np.array(n, float))[0]
    return p


def squares(R, s, a, off=(0., 0.)):
    c, k = np.array(((R[0] + R[2]) / 2, (R[1] + R[3]) / 2)) + off, int(max(R[2] - R[0], R[3] - R[1]) / s) + 2; u, v = np.array((math.cos(a), math.sin(a))) * s, np.array((-math.sin(a), math.cos(a))) * s
    return [(i, j, np.array([c + u * (i + p) + v * (j + q) for p, q in ((0, 0), (1, 0), (1, 1), (0, 1))])) for i in range(-k, k) for j in range(-k, k)]


def pave(g, cut_, r):
    laid = []
    def lay(slot, p, y, tone, mask=0., bevel=.022, gap=.009, sink=0.):
        p = tidy(p, .05) if len(p) > 2 else p
        if len(p) < 3 or abs(area(p)) < .012: return
        laid.append(p); cut_.column(slot, p, y - sink + r.uniform(-.008, .009), np.full(len(p), y - .2), np.asarray(tone) * r.uniform(.84, 1.17), mask, r.normal(0, .003, 2), gap, bevel, beds=False)
    soot = lambda x, z: float(np.clip(.25 + 1.3 * fbm(x * .33, z * .33, 3, 95, 0, 3, False), 0, .75)); rnd = lambda q: q[r.integers(len(q))]
    for who in PIECES:
        if who == 'cueva': continue
        for R in blocks_of(g, who):
            x0, z0, x1, z1, y = R; own_ = lambda p: clip(p, x0, z0, x1, z1)
            if who == 'camara':  # black and pale on their points, blue in the middle of the room
                for i, j, q in squares((11, 2, 20, 8), .78, .7854): c = q.mean(0); blue = abs(c[0] - 15.5) + abs(c[1] - 5) < 2.4; lay('worn' if (i + j) % 2 else 'basalt', own_(q), y, BLUE * 1.35 if blue and (i + j) % 2 else LIME * .95 if (i + j) % 2 else DARK * .9, soot(*c) * .4)
            elif who == 'cruce':
                for k in range(12):
                    a0, a1, m = 1.95 + k * .62, 2.55 + k * .62, int((2.2 + k * .62) * 5.2)
                    for i in range(m): t = np.linspace(i, i + 1, 4) * 2 * math.pi / m + k * .3; q = np.array([(15.5 + rr * math.cos(b), 14.5 + rr * math.sin(b)) for rr, s in ((a0, t), (a1, t[::-1])) for b in s]); lay('dressed' if k == 0 else 'worn' if (i + k) % 3 else 'basalt', own_(q), y, (SAND if k == 0 else LIME * .92 if (i + k) % 3 else DARK), soot(*q.mean(0)) * .5)
            elif who == 'incendio':  # planks, charred through, with the embers of the floor below showing
                z = z0
                while z < z1:
                    b, x = r.uniform(.2, .34), x0 - r.uniform(0, 1.5)
                    while x < x1:
                        l = r.uniform(1.2, 2.6); q = own_(np.array(((x, z), (x + l, z), (x + l, z + b), (x, z + b))))
                        if len(q) > 2: c = q.mean(0); burnt = np.clip(.5 + 1.6 * fbm(c[0] * .4, c[1] * .4, 3, 96, 0, 3, False), 0, 1); lay('basalt' if burnt > .45 else 'scoria', q, y, np.array((.75, .66, .6)) * (1.25 - burnt * .7), burnt * .5, .012, .014, .06 * burnt * r.random())
                        x += l
                    z += b
            elif who == 'codo':
                for i, j, q in squares(R, .5, 0., (.0, .0)): lay('worn', own_(q), y, (BLUE * 1.15 if (i % 4 and j % 4) else LIME * .9) if r.random() < .9 else DARK, soot(*q.mean(0)) * .5, .014, .006)
            elif who == 'galeria':
                for i, j, q in squares((37, 12, 40, 28), 1., 0., (.5, 0)): lay('worn' if i % 2 else 'dressed', own_(q), y, LIME * .9 if (i + j) % 2 else OLD * .8, soot(*q.mean(0)))
            elif who == 'profundidades':
                c = np.array((28., 26.))
                for k in range(15):  # rings about the place where one lands
                    a0, a1 = (.0 if k == 0 else 1.52 + (k - 1) * .74), (1.5 if k == 0 else 2.24 + (k - 1) * .74); m = 8 if k == 0 else int(a0 * 5.4)
                    for i in range(m): t = np.linspace(i, i + 1, 4) * 2 * math.pi / m + k * .37; q = np.array([tuple(c + np.array((math.cos(b), math.sin(b))) * max(.01, rr)) for rr, s in ((a0, t), (a1, t[::-1])) for b in s]); lay('worn' if k % 3 else 'dressed', own_(q), y, SAND * (1.0 if k % 3 else .8) * (1.08 if y > 0 else 1), soot(*q.mean(0)) * .35, .03, .012)
            else:
                s, tone, slot, m = {'entrada': (.8, LIME, 'worn', .5), 'escalera': (.86, LIME * .95, 'worn', .5), 'pasadizo': (.5, MOSS * 1.35, 'worn', .3), 'aranas': (.92, OLD * 1.05, 'worn', .8), 'aljibe': (1.0, np.array((1.02, 1.14, 1.04)), 'worn', .5), 'salida': (.7, LIME * 1.2, 'dressed', 0.)}[who]
                for q in lattice(x0 - 1, z0 - 1, x1 + 1, z1 + 1, s, 23, .34): c = q.mean(0); lay(slot if r.random() < .86 else 'dressed', own_(q), y, tone if who != 'pasadizo' or r.random() < .6 else OLD, soot(*c) * m, .028, .013)
    return laid


# ================================================================== what is common to all of it
def ribs(g, h, w):
    """Half pillars along the walls and, over them, what the fire left of the rafters."""
    h.rnd = q = np.random.default_rng(101)
    for li, (P, N, ds) in enumerate(w.lines):
        first = int(np.nonzero(w.L == li)[0][0]); i = int(.8 / ds)
        while i < len(P):
            k = first + i; p, n = P[i], N[i]; bend = abs(N[(i + 12) % len(N)] @ N[i - 12]); i += int((3.1 if bend > .98 else .25) / ds)
            if w.zone[k] == 'q' or bend < .98 or any(w.open[first + (i + t) % len(P)] for t in (-14, 14)): continue
            y, f = w.y[k], g.foot(*(p - n * .5)); H = min(w.top[k] - y - .4, 2.9)
            if H < 1.2: continue
            c, B, R = p + n * .06, (np.cross(UP, v3(n, 0)), UP, v3(n, 0)), .16; h.block('basalt', v3(c, y + .19), (.5, .38, .42), B, DARK, .03, fold=f); h.turned('ashlar', v3(c, y + .38), [(R * 1.3, 0), (R * 1.3, .06), (R, .12), (R * .97, H * .5), (R * .95, H - .75), (R * 1.1, H - .72), (R * .95, H - .68), (R, H - .6), (R * 1.5, H - .42), (R * 1.55, H - .38), (.001, H - .37)], PALE * q.uniform(.9, 1.1), 14, fold=f)
            if q.random() < .5: continue
            L = q.uniform(.3, .65); a, b = v3(p - n * .15, y + H + .05), v3(p + n * L, y + H + .15 + L * .62); h.beam(a, b, .15, .2, OAK * .9, 'oak', bevel=.02, rough=.02, mask=.6, fold=f)
            if q.random() < .45: h.fires.append((*(b - UP * .05), q.uniform(.22, .42), int(f[1]) * g.w + int(f[0]))); h.lamps.append((*(b - UP * .3), FIRE, 1.6, 3.6))


def treads(g, h):
    """Three to a cell, worn in the middle, each of one to three stones."""
    q = h.rnd = np.random.default_rng(99)
    for z in range(g.h):
        for x in range(g.w):
            if g.kind[z, x] != 's': continue
            dx, dz = next((a, b) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)) if g.walk[z + b, x + a] and g.lv[z + b, x + a] == g.lv[z, x] + LEVEL); d, s = np.array((dx, 0, dz), float), np.array((-dz, 0, dx), float); at = np.array((x + .5, g.lv[z, x], z + .5))
            for i in range(3):
                cuts = np.sort(np.r_[-.5, q.uniform(-.25, .25, q.integers(0, 3)), .5]); y = (i + 1) * LEVEL / 3
                for a, b in zip(cuts, cuts[1:]): f = q.uniform(-.02, .03); h.block('dressed', at + d * (-.5 + (i + .55) / 3 + f / 2) + s * (a + b) / 2 + UP * (y / 2 - .04 + q.uniform(-.008, .004)), (b - a - .010, y + .08, .40 - f), (s, UP, np.cross(s, UP)), LIME * q.uniform(.62, .92), .035, .012, mask=q.uniform(0, .3))


def brink(g):
    """Edges of the floors over the hole, joined into runs: from, to, outwards, height, room, whether it is a stair."""
    E = {}
    for z in range(g.h):
        for x in range(g.w):
            if not g.walk[z, x] or g.deep[z, x]: continue
            for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if g.at(g.gap | g.deep, x + dx, z + dz, False): E[(x, z, dx, dz)] = (g.lv[z, x], g.piece[z, x], g.kind[z, x] == 's')
    out = []
    while E:
        x, z, dx, dz = k = min(E); v = E.pop(k); t = (0, 1) if dx else (1, 0); a, b = [x, z], [x, z]
        for s, e in ((-1, a), (1, b)):
            while (e[0] + s * t[0], e[1] + s * t[1], dx, dz) in E and E[(e[0] + s * t[0], e[1] + s * t[1], dx, dz)] == v and not v[2]: e[0] += s * t[0]; e[1] += s * t[1]; E.pop((e[0], e[1], dx, dz))
        o = np.array((dx, dz), float); base = np.array(((x + (dx > 0)) if dx else a[0], (z + (dz > 0)) if dz else a[1]), float); out.append((base, base + np.array(t, float) * ((b[0] - a[0]) + (b[1] - a[1]) + 1), o, *v))
    return out


def cloister(g, h, w):
    """The side of the hole: a parapet of little columns, the arcade over it where it hides nobody, and the vaults that carry it below."""
    h.rnd = q = np.random.default_rng(103)
    for a, b, o, y, who, stair in brink(g):
        L = np.hypot(*(b - a)); t = (b - a) / L; o3, t3 = v3(o, 0), v3(t, 0); B = (t3, UP, o3); at = lambda u, v, out=-.13: v3(a + t * u + o * out, y + v); yy = .25 if stair else 0.
        if who == 'cueva': [h.rock('basalt', at(u, .05, -.1), (q.uniform(.3, .6), q.uniform(.3, .7), q.uniform(.3, .5)), int(q.integers(1e6)), (10, 7), .4, .8) for u in np.arange(.2, L, .42)]; continue
        n = max(1, round(L / 1.5)); bay = L / n; wood = who == 'pasadizo' and a[0] > 8.5
        if wood:
            for u in np.arange(.1, L, .75): h.beam(at(u, -.1), at(u, .85), .09, .09, OAK * .7, 'oak', mask=.5)
            h.tube('oak', [at(u, .8 - .1 * math.sin(math.pi * (u % 1.5) / 1.5)) for u in np.linspace(0, L, 14)], .03, OAK * .6, 6); [h.beam(at(0, v, .04), at(L, v, .04), .16, .22, OAK * .6, 'oak', mask=.6) for v in (-.2,)]; continue
        h.block('ashlar', at(L / 2, .05 + yy), (L, .16, .30), B, PALE * 1.05, .025, .006)
        for i in range(n + 1):
            u = min(max(i * bay, .13), L - .13); h.block('ashlar', at(u, .42 + yy), (.24, .84, .26), B, PALE * q.uniform(.9, 1.1), .025, .006); h.block('ashlar', at(u, .87 + yy), (.31, .09, .33), B, PALE * 1.15, .02)
        lost = [q.random() < .16 for _ in range(n)]
        for i in range(n):
            u0, u1 = i * bay + .14, (i + 1) * bay - .14
            if lost[i]: [h.rock('ashlar', at(q.uniform(u0, u1), .12, -q.uniform(.1, .5)), (.2, .13, .16), int(q.integers(1e6)), (8, 6), .3, PALE) for _ in range(3)]; continue
            h.block('ashlar', at((u0 + u1) / 2, .73 + yy), (u1 - u0, .12, .27), B, PALE * q.uniform(.95, 1.15), .02, .004)
            for u in np.linspace(u0, u1, max(2, int((u1 - u0) / .24)) + 1)[1:-1]: h.turned('ashlar', at(u, .13 + yy), [(.055, 0), (.03, .05), (.062, .2), (.035, .38), (.055, .52), (.055, .54)], PALE * q.uniform(.85, 1.1), 8)
        shown = (o[1] < 0 and who in ('incendio', 'codo')) or (o[0] < 0 and who in ('galeria', 'codo'))
        if shown and not stair and L > 2.5:  # with the hole behind it: columns and pointed arches
            stand = [not lost[i] and fbm((a + t * i * bay)[0] * .3, (a + t * i * bay)[1] * .3, 4, 104, 0, 2, False) > -.16 for i in range(n)]
            for i in range(n + 1):
                u = min(max(i * bay, .13), L - .13); full = any(stand[max(0, i - 1):i + 1]); H = 1.25 if full else q.uniform(.15, .8); h.turned('ashlar', at(u, .91), [(.13, 0), (.13, .05), (.085, .10), (.08, H - .1), (.08, H)] + ([(.14, H + .10), (.15, H + .16), (.001, H + .16)] if full else [(.001, H + .03)]), PALE * q.uniform(.9, 1.12), 12)
            for i in range(n):
                if not stand[i]: continue
                m, hw = (i + .5) * bay, bay / 2; k = 7
                for s in (-1, 1):
                    th = np.linspace(0, 1.047, k + 1); pts = [(m + s * (hw - bay * (1 - math.cos(b))), 2.32 + bay * .95 * math.sin(b)) for b in th]
                    for c, d in zip(pts, pts[1:]): h.beam(at(c[0], c[1]), at(d[0], d[1]), .13, .24, PALE * q.uniform(.82, 1.12), 'ashlar', bevel=.02, rough=.006)
                top = 2.32 + bay * .95 * .87
                for s in (-1, 1):  # the wall between two arches, course by course
                    for c in range(5):
                        v = 2.34 + (top - 2.34) * (c + .5) / 5; reach = hw - bay * (1 - math.cos(math.asin(min(.866, (v - 2.32) / (bay * .95))))) + .05
                        if hw - reach > .06: h.block('ashlar', at(m + s * (hw + reach) / 2, v), (hw - reach, (top - 2.34) / 5 - .008, .19), B, OLD * q.uniform(.8, 1.05), .012, .004)
                h.block('ashlar', at(m, top + .13), (bay - .01, .13, .30), B, PALE * q.uniform(1., 1.15), .03, .005); h.block('ashlar', at(m, top + .22), (bay - .01, .07, .38), B, PALE * q.uniform(1., 1.15), .02, .005)
                h.ring('ashlar', at(m, top - .25, .0), .10, .022, PALE * 1.2, o3, 14, 6)
        # below: courses of stone, then piers with arches between them down to the rock
        drop = min(4.2, y + .4)
        for c in range(4):
            u = -.02
            while u < L: l = min(q.uniform(.5, 1.05), L + .02 - u); h.block('ashlar', at(u + l / 2, -.28 - c * .40, .06 + .03 * (c == 0) + q.uniform(-.015, .015)), (l - .012, .388, .26), B, OLD * q.uniform(.62, .95), .03, .01); u += l
        if stair or L < 2.4: continue
        k = max(1, round(L / 3.)); W = L / k
        for i in range(k + 1):
            u = min(max(i * W, .3), L - .3); v = -.1
            while v > -drop: d = min(q.uniform(.4, .6), v + drop + .05); wide = .56 + .10 * (v < -2); h.block('ashlar', at(u, v - d / 2, .22 + .06 * (v < -2)), (wide, d - .012, .46 + .10 * (v < -2)), B, OLD * q.uniform(.6, .92), .035, .012); v -= d
        for i in range(k):
            m, hw = (i + .5) * W, W / 2 - .28; th = np.linspace(0, math.pi, 12); pts = [(m - hw * math.cos(b), -1.75 - hw * .55 + hw * .72 * math.sin(b)) for b in th]
            for c, d in zip(pts, pts[1:]): h.beam(at(c[0], c[1], .20), at(d[0], d[1], .20), .34, .30, OLD * q.uniform(.65, .95), 'ashlar', bevel=.025, rough=.01)


def doorways(g, h, w):
    h.rnd = np.random.default_rng(107); f = lambda x, z: g.foot(x, z)
    arch(h, 15.5, 8.5, False, .52, 1.75, 5.5, .8, f(14.5, 8.5)); arch(h, 10.5, 14.5, True, .52, 1.7, 5., .8, f(10.5, 13.5)); arch(h, 15.5, 19.5, False, .52, 1.75, 5., .8, None); arch(h, 18.5, 34.5, False, .52, 1.75, 4., .8, None); arch(h, 26.5, 39.5, True, .52, 1.75, 4., .8, f(26.5, 40.5))
    arch(h, 20.5, 4.5, True, 1.5, 1.35, 5.5, .7, f(20.5, 2.5)); arch(h, 33.5, 4.5, True, 1.5, 1.35, 8., .7, f(33.5, 2.5)); arch(h, 36.5, 14.5, True, 1.5, 1.35, 5., .7, f(36.5, 12.5)); arch(h, 4.5, 18.6, False, 1.5, 1.3, 5., .7, f(2.5, 18.5)); arch(h, 12.6, 39.5, True, 1.5, 1.35, 4., .7, f(12.5, 41.5)); arch(h, 38., 4.5, True, .9, 1.7, 8., .9, f(38.5, 4.5)); arch(h, 28., 19.5, False, 1.02, 1.7, 0., .95, f(26.5, 19.5))


def tower(g, h, w):
    """The bell tower, north-west, where it hides nothing: it burns from the top."""
    h.rnd = q = np.random.default_rng(109); f = g.foot(5.5, 7.5); cx, cz, y0, y1 = 5.6, 3.3, 3.6, 12.6; cell = int(f[1]) * g.w + int(f[0]); y = y0; c = 0
    while y < y1:
        d = q.uniform(.38, .48); half = 2.05 - (y - y0) * .028
        for s in range(4):
            a = s * math.pi / 2; o, t = np.array((math.cos(a), math.sin(a))), np.array((-math.sin(a), math.cos(a))); u = -half + q.uniform(0, .3)
            while u < half:
                l = min(q.uniform(.5, .95), half + .1 - u); m = u + l / 2; bell = 9.2 < y < 11.4 and abs(abs(m) - .85) < .52; slit = 6. < y < 7.6 and abs(m) < .22; rag = y1 - .9 + 1.3 * fbm(m + s * 7, 1, 2, 110, 0, 2, False)
                if not bell and not slit and y < rag: quoin = abs(m) > half - .5; h.block('ashlar', (cx + o[0] * (half - .2) + t[0] * m, y + d / 2, cz + o[1] * (half - .2) + t[1] * m), (l - .012, d - .012, .44 + .08 * quoin), (v3(t, 0), UP, v3(o, 0)), OLD * q.uniform(.7, 1.02) * (1 - .45 * np.clip((y - 9) / 4, 0, 1)), .03, .012, fold=f)
                u += l
        if c % 7 == 6: [h.block('ashlar', (cx + math.cos(s * math.pi / 2) * (half + .04), y + d - .06, cz + math.sin(s * math.pi / 2) * (half + .04)), (2 * half + .34, .13, .22), (np.array((-math.sin(s * math.pi / 2), 0, math.cos(s * math.pi / 2))), UP, np.array((math.cos(s * math.pi / 2), 0, math.sin(s * math.pi / 2)))), PALE, .03, fold=f) for s in range(4)]
        y += d; c += 1
    ap = np.array((cx + .3, y1 + 2.6, cz - .1))
    for i in range(12):  # the spire's bones
        a = i * math.pi / 6 + .2; b = np.array((cx + 1.9 * math.cos(a), y1 - .5, cz + 1.9 * math.sin(a))); k = q.uniform(.45, 1.); h.beam(b, b + (ap - b) * k, .17, .2, OAK * .5, 'oak', mask=1., rough=.02, fold=f)
        if i % 2: h.fires.append((*(b + (ap - b) * k * .8), q.uniform(.6, 1.0), cell))
    for rr, yy in ((1.35, y1 + .35), (.8, y1 + 1.2)): P = [np.array((cx + rr * math.cos(a) + .15, yy, cz + rr * math.sin(a))) for a in np.arange(0, 6.3, .7854)]; [h.beam(a, b, .13, .15, OAK * .5, 'oak', mask=1., fold=f) for a, b in zip(P, P[1:]) if q.random() < .75]
    h.turned('bronze', (cx, 9.6, cz), BELL * .62, BRASS, 22, fold=f); h.beam((cx - 1.7, 10.95, cz), (cx + 1.7, 10.95, cz), .24, .28, OAK * .6, 'oak', mask=.8, fold=f)
    for i in range(7): a = i * .9; h.fires.append((cx + 1.2 * math.cos(a), y1 - 1.3 + .4 * (i % 3), cz + 1.2 * math.sin(a), q.uniform(.9, 1.35), cell))
    h.fires += [(cx + 2.05, 6.5, cz, .5, cell), (cx, 6.5, cz + 2.0, .5, cell)]; h.lamps += [(cx, 10.6, cz, FIRE, 9., 7.5), (cx + 2.7, 6.6, cz + 1., FIRE, 3., 5.), (cx + 1.5, 9., cz + 3., FIRE, 4., 6.)]; h.smoke += [(cx, y1 + .5, cz, 1.7, 'smoke'), (cx + .8, y1 + 1.6, cz - .5, 1.4, 'smoke')]


BELL = np.array(((.001, 1.28), (.16, 1.30), (.42, 1.22), (.52, 1.05), (.56, .7), (.66, .36), (.86, .12), (1.0, .02), (.98, .0), (.9, .05), (.74, .2), (.58, .4), (.5, .7), (.001, 1.1)))[::-1]


def torch(h, g, w, x, z, power=2.6):
    i = w.near(x, z); p, n = w.P[i], w.N[i]; y, f = w.y[i] + 1.65, g.foot(*(p - n * .5)); e = v3(p + n * .3, y + .1); h.tube('iron', [v3(p, y - .15), v3(p + n * .2, y - .12), e], .018, RUST, 6, fold=f); h.turned('iron', e, [(.02, -.12), (.07, .02), (.08, .10), (.06, .10)], RUST, 9, fold=f); h.fires.append((*(e + UP * .12), .24, int(f[1]) * g.w + int(f[0]))); h.lamps.append((*(e + UP * .25), GOLD, power, 5.2))


def blaze(h, x, y, z, s, n=3, power=0., spread=.35, q=None):
    q = q or h.rnd; [h.fires.append((x + q.normal(0, spread), y + q.uniform(0, .12), z + q.normal(0, spread), s * q.uniform(.7, 1.15))) for _ in range(n)]
    if power: h.lamps.append((x, y + .9, z, FIRE, power, 6.8))


def debris(h, x, y, z, s, n, slot='ashlar', col=PALE):
    q = h.rnd
    for _ in range(n): a = q.uniform(.08, .3); c = (x + q.normal(0, s), y + a * .3, z + q.normal(0, s)); h.rock(slot, c, (a * q.uniform(1, 1.6), a, a * q.uniform(.8, 1.3)), int(q.integers(1e6)), (8, 6), .35, col * q.uniform(.75, 1.1)) if q.random() < .55 else h.block(slot, c, (a * 1.5, a * .8, a), turnto(q.uniform(0, 6.3)), col * q.uniform(.75, 1.1), .02, .015)


def hill(g, h, w):
    """What has come down already: the cloister's stones on the slopes under it, charred beams across them."""
    h.rnd = q = np.random.default_rng(113)
    for _ in range(46):
        x, z = q.uniform(23, 37), q.uniform(32.5, 37.5) if q.random() < .6 else q.uniform(18, 32)
        if not g.at(g.hole, x, z, False): continue
        y = .2 + (z - 32) * .42 if z > 32 else .3 + max(0, x - 33) * .6; [h.block('ashlar', (x + q.normal(0, .5), y + q.uniform(.0, .3), z + q.normal(0, .5)), (q.uniform(.3, .8), q.uniform(.25, .4), q.uniform(.25, .4)), across(q.normal(size=3)), OLD * q.uniform(.6, 1.), .03, .015) for _ in range(3)]
    for x, z, y in ((29, 34.5, 1.6), (33.5, 35.5, 2.3), (24.5, 34, 1.3), (35, 30, 1.6)): a = q.uniform(0, 3.1); d = np.array((math.cos(a), .18, math.sin(a))) * 1.6; h.beam(np.array((x, y, z)) - d, np.array((x, y, z)) + d, .2, .24, OAK * .5, 'oak', mask=1., rough=.02); blaze(h, x, y + .2, z, .45, 2)
    h.lamps += [(30, 3.0, 34.6, FIRE, 4., 6.), (35, 3.2, 31, FIRE, 3., 5.5)]


def pit(g, h):
    """What is under the rooms, for when they come down: beams, stones of the walls and embers, all of it covered till then."""
    h.rnd = q = np.random.default_rng(211)
    for z in range(g.h):
        for x in range(g.w):
            if not g.loose[z, x] or not g.walk[z, x]: continue
            c = np.array((x + q.random(), 0, z + q.random())); y = g.bed(c[0], c[2])
            if q.random() < .8: debris(h, c[0], y + .05, c[2], .5, 4, col=OLD * .8)
            if q.random() < .30: a = q.uniform(0, 6.28); d = np.array((math.cos(a), q.uniform(-.2, .5), math.sin(a))) * q.uniform(.6, 1.2); h.beam(c - d + UP * (y + .25), c + d + UP * (y + .25), .19, .23, OAK * .5, 'oak', mask=1., rough=.02)
            if q.random() < .30: h.block('ashlar', c + UP * (y + .15), (q.uniform(.5, .9), q.uniform(.3, .4), q.uniform(.3, .45)), across(q.normal(size=3)), OLD * q.uniform(.6, 1.), .03, .015)
            if (x * 3 + z * 5) % 11 == 0: blaze(h, c[0], y + .1, c[2], q.uniform(.35, .6), 3, 2.6, .4)


# ================================================================== room by room
def gatehouse(g, h, w):
    h.rnd = np.random.default_rng(127)
    for x, z in ((34.3, 3.2), (37.4, 6.4)): torch(h, g, w, x, z, 3.)
    for x, z in ((22, 2.), (26, 2.), (30.6, 2.)): torch(h, g, w, x, z, 3.2)
    for x, z in ((24.2, 2.), (28.6, 2.)): window(h, g, w, x, z, .75, 1.9)
    for x in (25.2, 29.8):  # banners of the order, one of them alight
        i = w.near(x, 2.); p, n = w.P[i], w.N[i]; y, f = w.y[i] + 2.5, g.foot(*(p - n * .5)); u, v = np.meshgrid(np.linspace(-.32, .32, 9), np.linspace(0, 1.5, 12)); P = np.dstack([p[0] + u, y - v, p[1] + n[1] * (.12 + .04 * np.sin(u * 14 + v * 2))]); c = np.where((np.abs(u) < .06) | (np.abs(v - .5) < .06), 1., 0.)[..., None]; h.grid('cloth', P, ((hexa('#5a1518') * (1 - c) + hexa('#a87f3c') * c) * (.85 + .35 * np.sin(u * 14 + v * 2))[..., None]).reshape(-1, 3), flip=np.cross(P[1, 0] - P[0, 0], P[0, 1] - P[0, 0])[2] < 0, fold=f)
    debris(h, 30.5, 8., 5.6, .4, 7)


def tomb(h, x, z, y, a, off=0., col=OLD):
    B = turnto(a); at = np.array((x, y, z)); h.block('ashlar', at + UP * .07, (1.9, .14, 1.0), B, col * .8, .03); h.block('ashlar', at + UP * .40, (1.7, .54, .8), B, col, .03); [h.block('ashlar', at + UP * .40 + B[0] * s * .55 + B[2] * t * .41, (.42, .36, .04), B, col * 1.2, .015) for s in (-1, 0, 1) for t in (-1, 1)]
    lid = at + UP * .74 + B[2] * off + B[0] * off * .5; r_ = (unit(B[0] + UP * -.0 + B[2] * off * .5), UP, unit(B[2] - B[0] * off * .5)); h.block('dressed', lid, (1.86, .16, .94), r_, col * 1.15, .04)
    b = lid + UP * .10; h.turned('dressed', b - r_[0] * .72, [(.001, 0), (.17, .02), (.20, .12), (.25, .8), (.16, 1.2), (.001, 1.24)], col * 1.2, 12, r_[0]); h.turned('dressed', b + r_[0] * .60 + UP * .05, [(.001, -.12), (.10, -.06), (.115, .02), (.07, .11), (.001, .13)], col * 1.25, 10)


def tombs(g, h, w):
    """The burial chamber: three knights of the order; one lid is off, and it was not opened from outside."""
    h.rnd = q = np.random.default_rng(131); y = 5.5; tomb(h, 13.5, 5.5, y, 1.57), tomb(h, 16.5, 3.5, y, 0., .0), tomb(h, 17.5, 5.5, y, 1.57, .55); debris(h, 18.3, y, 5.9, .3, 6, 'dressed', LIME)
    for x, z in ((12.3, 2.6), (18.6, 2.6), (12.2, 7.2)): standard(h, x, y, z, 5, 1.4); h.lamps[-1] = (*h.lamps[-1][:3], '#8fb6ff', 3.4, 5.6)
    window(h, g, w, 13.6, 2., .8, 2.1), window(h, g, w, 17.4, 2., .8, 2.1); rose(h, g, w, 15.5, 2., 2.05); h.lamps += [(15.5, 7.4, 4.6, '#9cc0ff', 3.6, 6.), (18.8, 7., 6.4, GOLD, 1.6, 4.)]


def rose(h, g, w, x, z, up):
    """A round window with the fire behind it."""
    i = w.near(x, z); p, n = w.P[i], w.N[i]; f = g.foot(*(p - n * .5)); c = v3(p + n * .10, w.y[i] + up); m3 = v3(n, 0); t = np.cross(UP, m3); R = .82; Q, col = [], []; hue = [hexa(k) for k in ('#ff9a3c', '#c8301c', '#3c6cac', '#ffd16b')]
    for k in range(12):
        for j, (a0, a1) in enumerate(((.16, .42), (.46, .78))): b = [(k + s) * math.pi / 6 for s in (.06, .94)]; Q.append([c + (t * math.cos(v) + UP * math.sin(v)) * u for u, v in ((a0, b[0]), (a1, b[0]), (a1, b[1]), (a0, b[1]))]); col.append(hue[(k + j) % 3 if (k * 5 + j) % 4 else 3] * (.95 if j else 1.3))
    Q = np.array(Q); Q = Q[:, ::-1] if np.cross(Q[0, 2] - Q[0, 0], Q[0, 3] - Q[0, 1]) @ m3 < 0 else Q; h.faces('glass', Q, np.array(col), fold=f); h.ring('ashlar', c, R + .05, .085, PALE * 1.15, m3, 28, 8, fold=f); h.ring('ashlar', c, .44, .03, PALE, m3, 20, 6, fold=f); h.ring('ashlar', c, .13, .04, PALE, m3, 12, 6, fold=f)
    for k in range(12): d = t * math.cos(k * math.pi / 6) + UP * math.sin(k * math.pi / 6); h.rod(c + d * .14, c + d * R, .022, PALE, 'ashlar', 5, fold=f)


def crossroads(g, h, w):
    """Where the monks burned what they feared: an eight-sided pit, fed tonight with their own benches."""
    h.rnd = q = np.random.default_rng(137); c = np.array((15.5, 5., 14.5))
    for i in range(8):
        a, b = (np.array((math.cos((i + s) * math.pi / 4 + .3927), 0, math.sin((i + s) * math.pi / 4 + .3927))) for s in (0, 1))
        for k in range(2): p, d = a + (b - a) * k / 2, a + (b - a) * (k + 1) / 2; h.beam(c + p * 1.78 + UP * .12, c + d * 1.78 + UP * .12, .46, .30, SAND * q.uniform(.75, 1.05), 'ashlar', bevel=.04, rough=.01)
        h.block('ashlar', c + a * 1.80 + UP * .24, (.42, .52, .42), turnto((i + .5) * math.pi / 4), SAND * .9, .05)
    h.turned('ember', c - UP * .40, [(1.5, 0), (.9, .06), (.001, .10)], .16, 24)
    h.turned('ashlar', c, [(2.05, -.06), (1.55, -.06)], SAND * .45, 48)  # eight sides in a round floor leave slits, and the embers shone through
    for i in range(170): a, b = q.uniform(0, 6.3), 1.5 * q.random() ** .5; hot = q.random() < .3; s = q.uniform(.05, .13); h.rock('ember' if hot else 'basalt', c + np.array((math.cos(a) * b, -.34 + .10 * (1.5 - b), math.sin(a) * b)), (s * 1.4, s, s), int(q.integers(1e6)), (7, 5), .4, q.uniform(.3, .9) if hot else DARK * .5)
    for i in range(15): a, b = q.uniform(0, 6.3), q.uniform(.5, 1.4); p = c + np.array((math.cos(a) * b, -.2, math.sin(a) * b)); h.beam(p, c + np.array((q.normal(0, .3), q.uniform(.35, .9), q.normal(0, .3))), .13, .15, OAK * .5, 'oak', mask=1., rough=.02)
    blaze(h, c[0], c[1] - .15, c[2], .85, 6, 0., .55); blaze(h, c[0], c[1] + .2, c[2], 1.25, 1, 0., .1); h.lamps += [(15.5, 6.3, 14.5, FIRE, 9., 8.5)]; h.smoke.append((15.5, 7.4, 14.5, .9, 'smoke'))
    for x, z in ((12.7, 11.8), (18.4, 17.2)): torch(h, g, w, x, z, 1.6)


def cave(g, h, w):
    """Older than the house over it: something very large lay down here to die."""
    h.rnd = q = np.random.default_rng(139); y = 5.; bone = np.array((1.5, 1.38, 1.08)); sp = [np.array((3.4 + t * 4.6, y + .14 + .1 * math.sin(t * 3), 11.7 + 1.0 * math.sin(t * 2.6))) for t in np.linspace(0, 1, 16)]; h.tube('paper', sp, np.linspace(.13, .05, 16), bone, 8)
    for i in range(2, 13):  # the ribs
        d = unit(sp[i + 1] - sp[i - 1]); s = np.cross(UP, d); L = 1.15 * math.sin(.35 + (i - 2) / 11 * 2.4)
        for k in (-1, 1):
            if q.random() < .15: continue
            t = np.linspace(0, q.uniform(.7, 1.), 8); h.tube('paper', [sp[i] + s * k * L * .62 * math.sin(u * 2.2) + UP * (L * 1.05 * (1 - math.cos(u * 2.0)) * .8 - .05) + d * .18 * u for u in t], .045 - .028 * t, bone * q.uniform(.75, 1.05), 6)
    s = np.array((2.95, y + .30, 11.5)); h.rock('paper', s, (.85, .6, .62), 5, (18, 12), .22, bone); [h.turned('basalt', s + np.array((-.24, .10, k * .20)), [(.11, 0), (.001, .02)], .12, 8, (-.5, .3, k)) for k in (-1, 1)]; [h.tube('paper', [s + np.array((-.1, .15, k * .2)), s + np.array((.2, .5, k * .5)), s + np.array((.6, .62, k * .62))], [.07, .05, .012], bone, 6) for k in (-1, 1)]
    for x, z, r_, H in ((8.7, 11.3, .30, 1.5), (2.5, 16.3, .34, 1.7), (8.4, 16.4, .26, 1.1), (3.6, 9.9, .22, .9), (7.6, 9.8, .25, 1.3)): h.crag('basalt', [(x, y - .2, z), (x + .05, y + H * .5, z), (x + .12, y + H, z + .05)], [r_, r_ * .55, .03], int(x * 9), 12, .4, .85); debris(h, x, y, z, .35, 4, 'basalt', DARK)
    for x, z in ((8.3, 12.4), (3.4, 15.6), (5.4, 8.6)): blaze(h, x, y + .02, z, .34, 3, 3.6, .14); [h.beam((x + q.normal(0, .2), y + .05, z + q.normal(0, .2)), (x + q.normal(0, .25), y + .22, z + q.normal(0, .25)), .07, .07, OAK * .5, 'oak', mask=1.) for _ in range(5)]
    debris(h, 6.5, y, 15.5, 1.1, 14, 'basalt', DARK); debris(h, 4.6, y, 13.6, .7, 12, 'paper', bone)


def leaves_(h, P, N, n, q, s=(.05, .11), hue=('#2f4a1c', '#4a6a28', '#5e7f35', '#26381a')):
    """Ivy: small leaves about the points of a surface."""
    i = q.integers(0, len(P), n); c = P[i] + q.normal(0, .05, (n, 3)) + N[i] * q.uniform(.02, .10, n)[:, None]; k = unit(N[i] + q.normal(0, .45, (n, 3))); a = unit(np.cross(k, q.normal(size=(n, 3)))); b = np.cross(k, a); z = q.uniform(*s, n)[:, None]; H = np.array([hexa(x) for x in hue]) * 2.2
    h.faces('cloth', np.stack([c - a * z, c - b * z * .62, c + a * z * 1.1, c + b * z * .62], 1), H[q.integers(0, len(hue), n)] * q.uniform(.6, 1.3, n)[:, None])


def ivy(g, h, w):
    """Nobody has walked this way for years. It is the only green thing left, and it has begun to smoke at the far end."""
    h.rnd = q = np.random.default_rng(149); use = (w.who == 'pasadizo') & ~w.open; P, N, Y, T = w.P[use], w.N[use], w.y[use], w.top[use]; k = q.integers(0, len(P), 5200); v = q.random(5200) ** 1.4; thick = np.array([fbm(x * .5, z * .5, y_, 150, 0, 3, False) for (x, z), y_ in zip(P[k], v * 3)]) > -.08
    A = np.column_stack([P[k, 0], Y[k] + v * (T - Y)[k] * .95, P[k, 1]])[thick]; B = np.column_stack([N[k, 0], np.zeros(len(k)), N[k, 1]])[thick]
    for f in {tuple(g.foot(*(P[j] - N[j] * .5))) for j in range(0, len(P), 6)}:  # each patch goes down with its own wall
        near = np.hypot(A[:, 0] - f[0], A[:, 2] - f[1]) < .72
        if near.sum() > 8: h.fold = f; leaves_(h, A[near], B[near], int(near.sum() * .8), q)
    h.fold = None; F_ = np.array([(x + .5 + q.uniform(-.5, .5), g.lv[z, x] + .03, z + .5 + q.uniform(-.5, .5)) for z in range(19, 41) for x in range(2, 9) if g.piece[z, x] == 'pasadizo' and g.kind[z, x] == '.' for _ in range(9)]); keep = np.array([fbm(a * .6, b * .6, 3, 151, 0, 3, False) > .02 for a, _, b in F_]); leaves_(h, F_[keep], np.tile(UP, (keep.sum(), 1)), 1700, q, (.04, .09))
    for x, z in ((2.2, 20.5), (2.2, 33.6)): torch(h, g, w, x, z, 2.2)
    for x, z in ((6.4, 20.2), (3.4, 24.5), (2.8, 31.5), (6.2, 39.4)): debris(h, x, g.lv[int(z), int(x)], z, .45, 8)
    blaze(h, 3.2, 4.05, 36.2, .5, 4, 4., .3); h.lamps += [(3.5, 6.2, 26., '#b9c99a', 1.6, 4.5), (6.8, 5.4, 39.4, GOLD, 2.6, 5.)]
    for i in range(16): x = 9. + i * .25; h.beam((x + .12, 3.98, 37.98), (x + .12 + q.normal(0, .02), 3.98, 41.02), .225, .09, OAK * q.uniform(.6, 1.1), 'oak', mask=q.choice((0, .3, .8)))  # the plank bridge
    for z in (38.3, 40.7): h.beam((8.6, 3.78, z), (13.3, 3.78, z), .22, .3, OAK * .7, 'oak', mask=.4)


def web(h, c, n, R, q):
    """A web across a corner: spokes and a spiral that sags between them."""
    n = unit(n); a = unit(np.cross(n, (.1, 1, .2))); b = np.cross(n, a); m = 11; th = np.sort(np.linspace(0, 2 * math.pi, m, endpoint=False) + q.normal(0, .08, m)); L = R * q.uniform(.75, 1.1, m); S = [a * math.cos(t) + b * math.sin(t) for t in th]; col = (1.7, 1.75, 1.8)
    [h.tube('paper', [c, c + s * l], .007, col, 3) for s, l in zip(S, L)]
    for r_ in np.arange(.12, 1., .11): P = []; [P.extend((c + S[i] * L[i] * r_, c + (S[i] * L[i] + S[(i + 1) % m] * L[(i + 1) % m]) * .5 * r_ * .93)) for i in range(m)]; h.tube('paper', P + [P[0]], .0045, col, 3)


def spiders(g, h, w):
    h.rnd = q = np.random.default_rng(157); y = 5.
    for c, n, R in (((20.5, 5.9, 26.6), (-1, .5, .3), 1.15), ((19.6, 5.6, 28.4), (.2, .6, -1), .95), ((14.6, 5.7, 28.3), (1, .7, -1), 1.0), ((20.4, 5.7, 24.5), (-1, .4, 1), .9), ((17.2, 5.05, 26.4), (.1, 1, 0), 1.5), ((14.4, 5.6, 21.4), (1, .5, .1), .8), ((16.7, 5.5, 22.8), (-1, .4, .4), .8)): web(h, np.array(c), np.array(n), R, q)
    for x, z in ((20.3, 26.7), (20.6, 26.2), (19.9, 26.5), (14.5, 28.4), (14.9, 28.6), (14.4, 27.9), (19.2, 28.3)): s = q.uniform(.16, .30); h.turned('paper', (x, y + .02, z), [(.001, 0), (s * .75, s * .3), (s, s * .95), (s * .8, s * 1.6), (.001, s * 2.1)], np.array((1.0, .95, .82)) * q.uniform(.7, 1.05), 16, wob=.22)
    for x, z in ((16.4, 25.2), (17.8, 27.5)): h.turned('paper', (x - .55, y + .16, z), [(.001, 0), (.13, .1), (.20, .5), (.16, 1.0), (.09, 1.2), (.001, 1.25)], (.98, .92, .8), 16, (1, .06, .35), wob=.25)  # two of the brothers
    debris(h, 15., y, 25., .5, 8); h.lamps += [(18.9, 6.4, 26., '#cfe0ff', 2.6, 5.), (15.2, 6.4, 23., GOLD, 2.4, 5.), (18.5, 5.3, 32.2, GOLD, 2.8, 4.8)]; standard(h, 16.55, y, 24.5, 3, 1.8)


def cistern(g, h, w):
    """The long hall and its channel: green from the copper of the cistern, it goes over the edge into the hole."""
    h.rnd = q = np.random.default_rng(163); y = 5.
    for x in (22., 26.): [h.block('ashlar', (x + (.1 if x < 24 else -.1), y - .02, z + .5), (.26, .22, .98), None, LIME * q.uniform(.85, 1.1), .03, .008) for z in range(12, 17)]
    for x, z in ((30.5, 14.5), (33.5, 14.5)): shaft(h, x, z, y, 2.9, .24, broken=x > 32)
    for x, z in ((23., 12.), (28.4, 12.), (34.2, 12.)): torch(h, g, w, x, z, 2.8)
    for x in (26.7, 30.4, 32.6): window(h, g, w, x, 12., .75, 1.8)
    B = turnto(.1); at = np.array((31.5, y, 12.6)); h.block('walnut', at + UP * .72, (1.7, .08, .7), B, NUT, .015, uv=(.1, .2)); [h.beam(at + B[0] * s * .7 + B[2] * t * .25, at + B[0] * s * .7 + B[2] * t * .25 + UP * .7, .09, .09, NUT * .8, 'walnut') for s in (-1, 1) for t in (-1, 1)]; [tome(h, at + UP * .76 + B[0] * u + B[2] * q.uniform(-.15, .15), q.uniform(0, 6), 1., k) for u, k in ((-.5, True), (.1, False), (.5, False))]; candle(h, at + UP * .76 + B[0] * .3, .14, True, 1.8)
    h.turned('ashlar', (29.0, y + .16, 16.5), [(.17, 0), (.16, .5), (.17, 1.2)], PALE, 14, (1, .02, .1)); debris(h, 33.2, y, 15.6, .4, 9); blaze(h, 34.6, y, 16.2, .5, 3, 4., .25)
    # the fall: out over the lip, down past the crypt's wall
    t = np.linspace(0, 1, 30); s = np.linspace(-1, 1, 21); P = np.array([[(24. + b * 1.75 * (1 - .22 * a) + .06 * fbm(b * 3, a * 4, 1, 164, 0, 3, False), max(.1, 4.86 - 4.8 * max(0, a - .06) ** 1.3), 16.95 + .95 * min(1, a * 3) ** .7 + .15 * a + .10 * fbm(b * 4, a * 2, 5, 165, 0, 3, False)) for b in s] for a in t]); h.grid('fall', P, np.array((.55, 1.45, 1.1)), mask=np.repeat(t, 21), flip=np.cross(P[1, 0] - P[0, 0], P[0, 1] - P[0, 0])[2] < 0)
    h.lamps += [(24, 4.6, 14.5, GREEN, 4.5, 5.), (24, 2.2, 18.8, GREEN, 5., 6.), (24, .9, 20.4, GREEN, 2.4, 4.)]; h.smoke += [(23.4, .4, 18.4, .7, 'steam'), (24.8, .4, 18.5, .7, 'steam')]; debris(h, 24, .2, 18.5, .7, 12, 'basalt', DARK)


def saint(h, x, z, y, a, broken=0., col=OLD):
    """One of the founders in his cowl, hands joined; `broken`: what is missing, from the top."""
    q = h.rnd; B = turnto(a); at = np.array((x, y, z)); h.block('basalt', at + UP * .22, (.72, .44, .72), B, DARK * 1.1, .035); h.block('ashlar', at + UP * .49, (.62, .10, .62), B, col, .02); hs = np.linspace(0, 1.42, 26); keep = hs <= 1.42 * (1 - broken); hs = hs[keep]; th = np.linspace(0, 2 * math.pi, 40, endpoint=False)
    R = np.interp(hs, (0, .1, .5, .82, 1.02, 1.12, 1.2, 1.32, 1.42), (.30, .27, .22, .235, .21, .125, .13, .115, .01)); P = np.array([[at + UP * (.54 + y_) + (B[0] * math.cos(t) * 1.05 + B[2] * math.sin(t) * .85) * r_ * (1 + (.10 * math.cos(9 * t + y_ * 1.5) * (y_ < .95) * (1 - y_ * .5))) for t in th] for y_, r_ in zip(np.r_[hs, hs[-1] + .02], np.r_[R, .001])]); h.grid('dressed', P, col * 1.1, closed=True)
    if broken < .35: [h.tube('dressed', [at + B[0] * s * .24 + UP * 1.42, at + B[0] * s * .25 + UP * 1.16 + B[2] * .10, at + B[0] * s * .03 + UP * 1.22 + B[2] * .27], [.085, .08, .045], col * 1.15, 8) for s in (-1, 1)]
    if not broken: h.turned('basalt', at + UP * 1.79 + B[2] * .085, [(.07, .0), (.001, .03)], .15, 10, B[2])  # the shadow in the cowl
    else: debris(h, x - .5, y, z, .25, 7, 'dressed', col)


def saints(g, h, w):
    h.rnd = q = np.random.default_rng(167); y = 5.
    for z, b in ((14.5, 0.), (17.5, .55), (20.5, 0.), (23.5, .25)): saint(h, 39.5, z, y, 1.571, b); h.lamps.append((38.7, y + .9, z, GOLD, 1.8, 3.4)); [candle(h, (39.5 + dx, y + .02, z + dz), q.uniform(.06, .16)) for dx, dz in ((-.5, .28), (-.55, -.2), (-.48, .05))]
    for z in (13., 16., 19., 22., 25.): torch(h, g, w, 40., z, 1.5)
    blaze(h, 38.6, y, 12.6, .5, 3, 3., .25); h.beam((37.3, y + .1, 18.2), (39.2, y + 1.7, 19.3), .2, .24, OAK * .5, 'oak', mask=1., rough=.02); blaze(h, 37.7, y + .3, 18.4, .3, 2, 2.)


def corner(g, h, w):
    h.rnd = q = np.random.default_rng(173); y = 4.
    for x, z in ((40, 32), (40, 36.5), (33, 41), (29, 41)): torch(h, g, w, x, z, 2.8)
    h.turned('ashlar', (38.6, y, 39.6), [(.62, 0), (.62, .1), (.52, .14), (.52, .42), (.62, .46), (.62, .54), (.48, .54), (.46, .40), (.001, .38)], LIME, 24); h.turned('mineral', (38.6, y + .46, 39.6), [(.47, 0), (.001, 0)], (1.2, 2.2, 3.2), 24); h.turned('ashlar', (38.6, y + .4, 39.6), [(.09, 0), (.07, .5), (.2, .58), (.21, .62), (.001, .6)], LIME, 12)
    coffer(h, 39.3, 34.2, 1.57, y); debris(h, 37.6, y, 31.6, .4, 8); debris(h, 31.4, y, 38.6, .4, 7); h.lamps += [(38.2, y + 1.6, 38.6, '#9cc4ff', 2.8, 5.2)]


def archive_(g, h, w):
    """The hall on fire: the abbey's papers, shelved for four hundred years and burning since this evening."""
    h.rnd = q = np.random.default_rng(179); y = 4.; hot = lambda p: .75 + .35 * fbm(p[0], p[1], 1, 180, 0, 3, False)
    for x, z, l in ((15.6, 41.9, 3.4), (22.6, 41.9, 4.2), (25.9, 36.8, 2.4)):
        P, N, yy = w.along(x, z, l, .30); s = np.cross(UP, v3(N[len(N) // 2], 0)) @ v3(P[-1] - P[0], 0) < 0; case(h, P[::-1] if s else P, N[::-1] if s else N, yy, 1.9, .30, lambda p: g.foot(*(p - N[len(N) // 2] * .8)), burnt=hot, scrolls=.2)
    for x, z, a, fell in ((16.5, 38.5, .1, .5), (20.5, 36.5, .2, .0), (23.5, 39.5, -.2, .35), (24.5, 37.5, 1.5, .0)):  # stacks in the middle of the room
        B = turnto(a); P = np.array([(x, z) + B[0][[0, 2]] * u for u in np.linspace(-.48, .48, 8)]); n = B[2][[0, 2]]; [case(h, P[::k] + n * k * .23, np.tile(n * k, (8, 1)), y, 1.95 - fell, .22, lambda p: None, back=False, burnt=lambda p: 1., bay=.96, crown=False) for k in (1, -1)]; blaze(h, x, y + .5 - fell * .5, z, .5, 3, 0., .3); blaze(h, x, y + 1.85 - fell, z, .75, 2, 0., .25)
    for x, z, s, p in ((17.4, 40.7, .9, 8.), (22., 40.6, 1.0, 8.), (21.4, 37.2, .8, 7.), (15.2, 36.7, .7, 5.), (24.8, 36.4, .8, 6.), (18.9, 38.2, .45, 0.), (14., 38.9, .4, 3.)): blaze(h, x, y + .02, z, s * .8, 3, p * .7, .45)
    for a, b in (((14., y + 2.3, 41.7), (17.6, y + .1, 37.9)), ((25.6, y + 2.2, 40.6), (21.2, y + .1, 38.9)), ((19.6, y + .12, 40.9), (21.4, y + .3, 35.7)), ((13.4, y + .1, 35.9), (16.2, y + .5, 36.3))): h.beam(a, b, .26, .30, OAK * .5, 'oak', mask=1., rough=.03, bevel=.03); m = (np.array(a) + b) / 2; blaze(h, *m, .5, 3, 0., .3)
    for _ in range(90): a, b = q.uniform(13.3, 25.7), q.uniform(35.3, 41.7); sheet(h, (a, y + .02, b), q.uniform(0, 6.3), q.uniform(.6, 1.), q.random())
    for _ in range(30): a, b = q.uniform(13.4, 25.6), q.uniform(35.4, 41.6); h.block('ember', (a, y - .015, b), (q.uniform(.1, .5), .05, .025), turnto(q.normal(0, .06)), 1., .004)
    h.smoke += [(17.4, y + 2., 40.4, 1.5, 'smoke'), (22., y + 2., 39.8, 1.6, 'smoke'), (20.4, y + 1.6, 36.8, 1.2, 'smoke')]; debris(h, 19.5, y, 39.6, 2.2, 22, 'scoria', DARK)


def wreck(g, h, w):
    """In the western hole, the great bell where it fell, and the roof that came down with it."""
    h.rnd = q = np.random.default_rng(181); c = np.array((9.3, .4, 30.4)); k = unit(np.array((.42, .72, .5))); h.turned('bronze', c - k * .3, BELL * 1.75, BRASS * 1.15, 34, k); [h.ring('bronze', c - k * .3 + k * v * 1.75, u * 1.75, .035, BRASS * 1.3, k, 34, 6) for u, v in ((.97, .1), (.585, .62), (.55, .8))]
    for _ in range(26): p = np.array((q.uniform(6, 13.5), q.uniform(-.2, .8), q.uniform(23, 36.5))); d = np.array((q.normal(), q.normal(0, .35), q.normal())); h.beam(p - unit(d) * 1.1, p + unit(d) * 1.1, .2, .24, OAK * .5, 'oak', mask=1., rough=.02)
    for x, z, s, p in ((7.6, 27.4, .8, 6.), (11.4, 27., .7, 0.), (11.3, 33.2, .9, 7.), (8., 34.4, .7, 0.), (9., 24.2, .6, 5.)): blaze(h, x, .3, z, s, 4, p, .45)
    debris(h, 9.5, .1, 30, 2.4, 40); h.smoke += [(8., 1.2, 27.5, 1.6, 'smoke'), (11.3, 1.2, 33., 1.5, 'smoke')]; h.lamps.append((10.4, 2.2, 31.4, GOLD, 4., 5.))


def depths(g, h, w):
    """The crypt under the cloister, which was not a crypt: a throne room, swept, with its lamps lit. She was expecting somebody."""
    h.rnd = q = np.random.default_rng(191)
    for x, z in ((24.5, 22.5), (31.5, 22.5), (24.5, 27.5), (31.5, 27.5)): shaft(h, x, z, 0., 3.6 if z < 25 else 2.6, .33, LIME, broken=(x, z) in ((31.5, 27.5), (24.5, 27.5)))
    u, v = np.meshgrid(np.linspace(-.72, .72, 15), np.linspace(20.1, 28.95, 90)); wear = np.array([fbm(a * 2, b * .8, 3, 192, 0, 3, False) for a, b in zip(u.ravel(), v.ravel())]).reshape(u.shape); c = np.where((np.abs(np.abs(u) - .58) < .05)[..., None], hexa('#8f6a34') * .85, hexa('#5c1014') * .85) * (.9 + 1.5 * wear)[..., None]; P = np.dstack([28 + u, .022 + .012 * np.maximum(0, wear), v]); h.grid('cloth', P, c.reshape(-1, 3), flip=np.cross(P[1, 0] - P[0, 0], P[0, 1] - P[0, 0])[1] < 0)
    for x, z in RETURN:  # where one lands: four crosses let into the floor
        for a in (.7854, -.7854): d, _, e = turnto(a); h.block('bronze', np.array((x + .5, .028, z + .5)), (.98, .02, .11), (d, UP, e), BRASS * 1.2, .004)
    for z in range(g.h):  # the dais, and wherever else the floor drops a step
        for x in range(g.w):
            for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if g.walk[z, x] and g.kind[z, x] not in 's~' and g.at(g.walk, x + dx, z + dz, False) and g.at(g.kind, x + dx, z + dz) not in 's~' and 0 < g.lv[z, x] - g.at(g.lv, x + dx, z + dz, 0) < 1.1: d = np.array((dx, 0, dz), float); drop = g.lv[z, x] - g.lv[z + dz, x + dx]; h.block('ashlar', np.array((x + .5, g.lv[z, x] - drop / 2 - .03, z + .5)) + d * .42, (.99, drop + .06, .24), (np.cross(UP, d), UP, d), OLD * q.uniform(.7, .95), .02, .006)
    for x in np.arange(25.5, 31., 1.): h.block('ashlar', (x, .40, 29.02), (.98, .24, .34), None, SAND * q.uniform(.85, 1.1), .035)
    h.block('ashlar', (28., .2, 28.72), (4.2, .24, .5), None, SAND * .95, .04)
    y = .5; B = np.eye(3); h.block('ashlar', (28, y + .42, 31.45), (2.1, .84, .8), B, SAND * 1.05, .04); h.block('dressed', (28, y + .90, 31.45), (2.35, .13, .98), B, LIME * 1.1, .03); u, v = np.meshgrid(np.linspace(-.55, .55, 9), np.linspace(0, .7, 8)); P = np.dstack([28 + u, y + .95 - v, np.full_like(u, 31.02) - .02 * np.sin(u * 11)]); h.grid('cloth', P, hexa('#7a1016') * 1.8, flip=np.cross(P[1, 0] - P[0, 0], P[0, 1] - P[0, 0])[2] > 0)
    tome(h, (28, y + .97, 31.4), 0., 1.5, True); [candle(h, (28 + dx, y + .97, 31.55), q.uniform(.12, .26), True, pw) for dx, pw in ((-.95, 2.), (-.75, 0.), (.72, 0.), (.95, 2.), (.5, 0.))]
    for x, z, y_ in ((25.3, 30.5, .5), (30.7, 30.5, .5), (23.5, 24.5, 0.), (32.5, 24.5, 0.), (26.2, 20.6, 0.), (29.8, 20.6, 0.)): standard(h, x, y_, z, 7, 4.6)
    for x, z in ((23.2, 22.), (23.2, 29.6), (32.6, 20.2)): torch(h, g, w, x, z, 2.8)
    for x, z, a in ((21.9, 26.5, 1.571), (34.1, 26.5, 1.571)): tomb(h, x, z, 0., a, 0., SAND * .8); h.lamps.append((x, 1.7, z, GOLD, 2.6, 4.))
    arch(h, 28., 17.42, False, .72, 1.45, 0., .5); t = np.linspace(0, math.pi, 13); edge = [(-.74, 0.)] + [(-.74 * math.cos(b), 1.5 + .74 * math.sin(b)) for b in t] + [(.74, 0.)]
    h.faces('glass', np.array([[(28., .8, 17.4), (28 + b[0], b[1], 17.4), (28 + a[0], a[1], 17.4), (28., .8, 17.4)] for a, b in zip(edge, edge[1:] + edge[:1])]), (.42, .54, .72))  # the morning, at the end of the way out
    h.lamps += [(28, 1.3, 18.3, COLD, 4., 5.), (28, 1.6, 20.8, COLD, 2., 4.5), (28, 2.6, 25.5, GOLD, 5., 7.5), (26, 2.2, 29., GOLD, 3., 5.5), (30.2, 2.2, 29., GOLD, 3., 5.5)]
    for x, z, n_ in ((24., 21., 14), (32.2, 21.4, 12), (32.4, 28.8, 12), (23.6, 31.2, 10)): debris(h, x, 0., z, .5, n_)
    for x, z, a in ((30.4, 21.6, .4), (25.6, 23.8, 2.2)): h.turned('ashlar', (x, .17, z), [(.18, 0), (.17, .5), (.18, 1.1)], PALE, 14, (math.cos(a), .03, math.sin(a)))


if __name__ == '__main__':
    build()
