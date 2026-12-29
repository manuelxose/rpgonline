"""De entre los restos, as one work cut from its plan (lair_plan.py): the gorge, the chapel on its brink, the chasm that took its south aisle.
    python art/scripts/restos/lair.py [--dress: keep the rock and floors of the last run]
Writes environment/wreckage.glb and apps/web/src/app/render/art/wreckage.json."""
import pickle
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent; sys.path[:0] = [str(HERE), str(HERE.parents[0] / 'saradyn'), str(HERE.parents[0] / 'caldera')]
from ground import *

from archive import BRASS, DARK, NUT, PALE, arch, candle, coffer, masonry, polar, shaft, standard, turnto, v3, window
from caldera import IRON, OAK, RUST, STEEL
from lair_plan import OUT, PIECES, RIVER, SEAL, THRONE, drawn, floods, lair
from monastery import FIRE, GOLD, LIME, OLD, Outline, blaze, brink, clip, debris, leaves_, squares, torch, web

NAME = 'wreckage'
TEAL, CRIMSON, MOON = '#46d6b4', '#ff3a34', '#a9c4ff'
BONE, SLATE = np.array((1.42, 1.34, 1.18)), np.array((.84, .88, .96)); WILD = OUT - {'boca', 'cornisa', 'puente'}
WATER, RED = RIVER * LEVEL, [hexa(c) for c in ('#ff4a30', '#b01822', '#ff9a4c', '#6a1230')]
smooth = lambda a, b, x: float(np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1)))


class Site(Ground):
    """The plan's ground, which also knows its rooms, the gorge, and what spans it instead of standing on it."""
    def __init__(self, plan, margin):
        super().__init__(plan, margin); self.piece = np.array(plan.piece, object); self.gap = np.zeros((self.h, self.w), bool)
        for x, z in plan.hole: self.gap[z, x] = True
        self.hole = self.gap & ~self.wall; self.deep = np.zeros_like(self.gap); zz, xx = np.mgrid[0:self.h, 0:self.w]
        self.span = (self.piece == 'puente') & (zz > 30) & (zz < 41) | (self.piece == 'abismo') & (xx > 38) & (xx < 44) & np.isin(zz, (38, 39)); self.sky = np.isin(self.piece, list(OUT)); self.oz, self.ox = np.nonzero(np.isin(self.piece, list(WILD))); self.ol = self.lv[self.oz, self.ox]

    def split(self, polys):
        keep = self.walk, self.lv; void = self.hole | self.span; self.walk, self.lv = self.walk | void, np.where(void, -50., self.lv); out = super().split(polys); self.walk, self.lv = keep; return out


def hill(g, X, Z):
    """The grass about the open rooms: level with them where it leaves them, up to the north and west, down to the gorge. Height and distance to the nearest floor."""
    X, Z = np.asarray(X, float).ravel(), np.asarray(Z, float).ravel(); H, d = np.empty(len(X)), np.empty(len(X)); fx, fz = g.ox + .5, g.oz + .5
    for a in range(0, len(X), 4000):
        x, z = X[a:a + 4000, None], Z[a:a + 4000, None]; D = np.hypot(fx - x, fz - z); We = 1 / np.maximum(D - .35, .12) ** 3.4; k = We.sum(1); e = D.min(1); ux, uz = (We * (x - fx)).sum(1) / k, (We * (z - fz)).sum(1) / k; s = (ux + uz) / (abs(ux) + abs(uz) + 1e-6); o = np.maximum(0, e - .7)
        H[a:a + 4000] = (We * g.ol).sum(1) / k + np.minimum(o, 8) * (.34 * np.clip(-s, 0, 1) - .38 * np.clip(s, 0, 1)); d[a:a + 4000] = e
    low, mid = (np.array([fbm(x * f, z * f, 1.5, q, 0, 3, False) for x, z in zip(X, Z)]) for f, q in ((.14, 91), (.45, 92))); return H + (.9 * low + .35 * mid) * np.clip(d - .7, 0, 2.5) / 2.5 - np.maximum(0, d - 7.5 - 4 * low) * .9, d


class Rooms(Outline):
    """The chapel's walls; the cave has none but its rock, and nothing is built where the floor breaks off."""
    def __init__(self, g):
        super().__init__(g, np.isin(g.piece, ('sala', 'puerta', 'boca')), lambda w: np.where(w.who == 'boca', 2.6, 3.7) + np.array([1.7 * fbm(x * .2, z * .2, 5., 88, 0, 3, False) for x, z in w.P]), g.gap)
        x, z = self.P.T; bite = np.array([fbm(a * .5, b * .5, 5., 87, 0, 3, False) for a, b in self.P]); self.top = np.where((self.who == 'sala') & ((z < 14.6) & (x < 39.3) | (x < 33.6) & (z < 21.6)), 10.7 + .7 * bite + np.clip(1.3 - .5 * np.abs(x - 36.1), 0, 1.3) * (z < 14.6), self.top)  # the corner that still stands, with its rose
        self.top = np.where((self.N[:, 0] < -.3) | (self.N[:, 1] < -.5), np.minimum(self.top, self.y + 2.3), self.top)  # lower on the side one looks from


def build():
    clock = time.time(); p = lair(); g = Site(p, 12); h = Hew(17); kept = ROOT / 'test-results/sculpt/lair-rock.pkl'
    if '--dress' in sys.argv: w, h.parts = pickle.loads(kept.read_bytes()); w.g = g; return dress(g, h, w, clock)
    cut_ = Cut(h); r = np.random.default_rng(71); w = Rooms(g)
    polys = [q for q in g.split(lattice(g.x0, g.z0, g.x0 + g.W, g.z0 + g.H, .66, 19, .34)) if -11 < q[:, 0].mean() < g.w + 11 and -11 < q[:, 1].mean() < g.h + 11]; own = g.owners(polys); n = len(polys); C = np.array([q.mean(0) for q in polys]); X, Z = C.T
    walk = g.walk; g.walk = walk & ~g.span; height, zone, isfloor, o, jj, ii, size = g.sort(own, n); g.walk = walk
    hole = np.array([bool(g.at(g.hole | g.span, x, z, False)) for x, z in C]); isfloor &= ~hole; zz, xx = np.mgrid[0:g.h, 0:g.w] + .5; solid = walk & ~g.span; fx, fz, fl, wet = xx[solid], zz[solid], g.lv[solid], g.kind[solid] == '~'; ry = np.array([(x + .5, z + .5) for x, z in p.river] + [(x + .5, z + .5) for x in (8, 9, 10, 11, 12) for z in range(33, 38)] + [(-x - .5, z + .5) for x in range(1) for z in range(33, 38)])
    D = np.hypot(fx[None] - X[:, None], fz[None] - Z[:, None]); i_ = D.argmin(1); d, y = D.min(1), fl[i_]; dx, dz = X - fx[i_], Z - fz[i_]; dr = np.hypot(ry[None, :, 0] - X[:, None], ry[None, :, 1] - Z[:, None])
    We, Wr = 1 / np.maximum(D - .35, .12) ** 3.4, 1 / np.maximum(dr - .35, .12) ** 3.4; base = ((We * (fl - .7 * wet)[None]).sum(1) + Wr.sum(1) * (WATER - .55)) / (We.sum(1) + Wr.sum(1)); dr = dr.min(1)
    inside = w.at(X, Z) > .44; late = inside & ~isfloor & ~hole; height[late] = y[late]; isfloor |= late
    for i in np.nonzero(~isfloor & ~hole)[0]:  # the hill stands behind the ashlar, not through it
        if d[i] > 2.6 or not len(w.P): continue
        q = polys[i].copy()
        for a in range(len(q)):
            for _ in range(8):
                if w.at(*q[a]) < .12: break
                q[a] -= w.N[w.near(*q[a])] * .1
        if area(q) * area(polys[i]) > 0 and abs(area(q)) > .01: polys[i] = q
    kind = np.array([g.at(g.kind, x, z, ' ') for x, z in C]); room = np.array([g.at(g.piece, x, z, '') or '' for x, z in C], object); mine = g.piece[solid][i_]; low, mid, fine = (np.array([fbm(x * f, z * f, 1.5, s, 0, 3, False) for x, z in C]) for f, s in ((.14, 91), (.45, 92), (1.2, 93))); H_, dh = hill(g, X, Z); wild = np.isin(mine, list(WILD)) & (dh < 9); rim = np.array([any(g.at(g.gap, x + a, z + b, False) for a, b in ((.9, 0), (-.9, 0), (0, .9), (0, -.9))) for x, z in C])
    height = np.where((room == 'sala') & (np.hypot(X - SEAL[0], Z - SEAL[1]) < 3.3) & isfloor, 4.5, height)
    top, slot, mask, tilt, tone = np.empty(n), np.array(['cliff'] * n, object), np.zeros(n), np.zeros((n, 2)), r.uniform(.8, 1.2, n)[:, None] * (1 + r.normal(0, .025, (n, 3)))
    for i in range(n):
        x, z = X[i], Z[i]
        if isfloor[i]:
            top[i] = height[i] + min(.008, r.normal(-.02, .02)) - (.10 if kind[i] == 's' else .45 if kind[i] == '~' else 0); mask[i] = .25
            if mine[i] in OUT and mine[i] not in ('boca', 'cornisa') and kind[i] != 's': top[i], mask[i] = height[i] - .09, .8
            elif mine[i] == 'cueva': top[i] += .05 * mid[i]; tone[i] *= np.array((1.05, .92, .84)) * .9; mask[i] = 0.
            continue
        rough = .55 * mid[i] + .8 * fine[i]; tilt[i] = r.normal(0, .11, 2); mask[i] = np.clip(.42 + 1.1 * low[i], .05, .85)
        if hole[i]:
            top[i] = base[i] + rough * min(1, .3 + d[i] * .5); tone[i] *= .95 - .25 * smooth(4, 0, top[i])
            if x < 21.4 and 32.6 < z < 38.4: top[i] = min(top[i], WATER - .30 + (.55 if fine[i] > .42 and abs(x - 10.5) > 3.4 else 0)) if x > -.8 else WATER + 1.6 + rough  # the river's bed and the stones in it
            if x > 38.6 and z > 30: k = smooth(.0, 1.3, min(x - 38.6, 44.2 - x)) * smooth(30.2, 33, z); top[i] = top[i] * (1 - k) + (-4.2 + rough) * k; tone[i] *= 1 - .45 * k  # the crevice
            top[i] -= max(0, d[i] - 5.5 - 5 * low[i]) * .9
            if d[i] < 1.1: top[i] = min(top[i], y[i] - (.10 if y[i] < 1 else .30))
            if x < 20.9 and 38.15 < z < 39.5: top[i] = max(top[i], WATER + .16 + .5 * abs(rough))  # the near bank holds the water in
            continue
        s = (dx[i] + dz[i]) / (abs(dx[i]) + abs(dz[i]) + 1e-6); out = max(0., d[i] - .7); tone[i] *= .85
        if mine[i] == 'cueva': top[i] = y[i] + 1.9 - .9 * s + rough + min(out, 4) * (.20 - .35 * s)
        elif wild[i]: crag = mid[i] + .5 * fine[i] + .10 * (out < .9) + .12 * (s > .3) - .04; top[i] = H_[i] + (.12 + .25 * abs(fine[i]) if rim[i] else -.30 if crag < 0 else (.10 + 2.2 * crag) * (1 if s < 0 else .5)); mask[i] = np.clip(.62 + .8 * low[i], .3, .95); tone[i] *= 1.1; continue
        else: top[i] = y[i] + 1.2 - 2.2 * s + rough + min(out, 5) * (-.1 - .55 * s)
        if x > 46 and z > 12: top[i] = min(top[i], y[i] - .6 - out * .7 + rough)
        top[i] -= max(0, d[i] - 5 - 5 * low[i]) * .95
    laid = pave(g, cut_, r); hid = np.bincount(o, weights=(g.owners(laid)[jj, ii] >= 0), minlength=n) / np.maximum(size, 1); top[(hid > .02) & isfloor & (kind != 's') ] -= .09
    cut_.stand(g, polys, own, C, top, slot, tone, mask, tilt, isfloor, ~isfloor & ~hole, d > 3.4, -5.)
    v = np.array([min(t, g.foot(*c)[2]) if not (f or q) else t for t, c, f, q in zip(top, C, isfloor, hole)]); R = np.where(own >= 0, v[own], 99.); e = STEP // 2; a, b = R.shape[0] // e, R.shape[1] // e; R = R[:a * e, :b * e].reshape(a, e, b, e).min((1, 3)); R = np.min([np.roll(R, (j, i), (0, 1)) for j in (-1, 0, 1) for i in (-1, 0, 1)], 0) - .35; R = np.clip(np.where(R > 50, -5., R), -5.5, None)
    h.grid('cliff', np.dstack([np.broadcast_to(g.x0 + (np.arange(b) + .5) / 2, (a, b)), R, np.broadcast_to((g.z0 + (np.arange(a) + .5) / 2)[:, None], (a, b))]), .34)  # what is seen between one rock and the next
    cut_.done(); print('rock', n, len(laid), f'{time.time() - clock:.0f} s', flush=True)
    w.g = None; kept.parent.mkdir(parents=True, exist_ok=True); kept.write_bytes(pickle.dumps((w, h.parts))); w.g = g; dress(g, h, w, clock)


def dress(g, h, w, clock):
    h.faces('basalt', [[(-1., -5.6, -1.), (-1., -5.6, g.h + 1.), (g.w + 1., -5.6, g.h + 1.), (g.w + 1., -5.6, -1.)]], .08)
    masonry(g, h, w); treads(g, h)
    for f in (lawn, bridge, river, road, green, west_front, piers, vaulting, brinks, choir, hall, cave, chasm, churchyard, hillside, carriage): f(g, h, w)
    print('  en medio:', standing(g, h)[0] or 'nada')
    h.write(NAME); rows, _ = drawn(g.p); num = lambda q: [[round(float(v), 2) if not isinstance(v, str) else v for v in e] for e in q]
    (ROOT / f'apps/web/src/app/render/art/{NAME}.json').write_text(json.dumps(dict(rows=[''.join(q) for q in rows], cover='moss', floods=floods(g.p), stands=[[x, 13] for x in range(32, 39)] + [[32, z] for z in range(14, 22)], lamps=num(h.lamps), fires=num(h.fires), smoke=num(h.smoke)), separators=(',', ':')) + '\n', encoding='utf8'); print(f'{time.time() - clock:.0f} s')


# ================================================================== floors
def standing(g, h, n=10):
    """What of the sculpture stands in the way on the cells one can walk on: from the knee to the head of a figure, looked at from above, `n` points to a cell.
    Gives back the cells whose middle is taken, and by what."""
    seen = {}; r = np.random.default_rng(1)
    for slot, ps in h.parts.items():
        for P, _, tri, *_ in ps:
            T = np.asarray(P, float)[tri]; A = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1) / 2; k = np.minimum(np.ceil(A * n * n * 2).astype(int), 4000) + 1; i = np.repeat(np.arange(len(T)), k); u, v = r.random((2, len(i))); f = u + v > 1; u[f], v[f] = 1 - u[f], 1 - v[f]
            Q = T[i, 0] + (T[i, 1] - T[i, 0]) * u[:, None] + (T[i, 2] - T[i, 0]) * v[:, None]; x, z = np.floor(Q[:, 0]).astype(int), np.floor(Q[:, 2]).astype(int); ok = (x >= 0) & (z >= 0) & (x < g.w) & (z < g.h); Q, x, z = Q[ok], x[ok], z[ok]
            y = Q[:, 1] - g.lv[z, x] - .25 * (g.kind[z, x] == 's'); ok = g.walk[z, x] & (g.piece[z, x] != '') & ~np.isin(g.kind[z, x], ('b', 'P', 'D', 'G')) & (y > .5) & (y < 1.4)
            for c in {(int(a), int(b)) for a, b in zip(Q[ok, 0] * n, Q[ok, 2] * n)}: seen.setdefault(c, set()).add(slot)
    out = {}
    for (a, b), what in seen.items():
        if math.hypot((a + .5) / n % 1 - .5, (b + .5) / n % 1 - .5) < .25: c = out.setdefault((a // n, b // n), {}); [c.__setitem__(q, c.get(q, 0) + 1) for q in what]
    return out, seen


def blocks_of(g, who):
    """A room as rectangles of one height; stairs, water and what spans the gorge left out."""
    left = {(x, z) for z in range(g.h) for x in range(g.w) if g.piece[z, x] == who and g.kind[z, x] not in 's~' and not g.span[z, x]}; out = []
    while left:
        best = None
        for x0, z0 in left:
            y = g.lv[z0, x0]; ok = lambda x, z: (x, z) in left and g.lv[z, x] == y; x1, z1 = x0, z0
            while ok(x1 + 1, z0): x1 += 1
            while all(ok(x, z1 + 1) for x in range(x0, x1 + 1)): z1 += 1
            a = (x1 - x0 + 1) * (z1 - z0 + 1)
            if best is None or a > best[0]: best = (a, x0, z0, x1, z1, y)
        _, x0, z0, x1, z1, y = best; left -= {(x, z) for x in range(x0, x1 + 1) for z in range(z0, z1 + 1)}; out.append((x0, z0, x1 + 1, z1 + 1, y))
    return out


def treads(g, h):
    """Three to a cell, worn in the middle: mossy out of doors, swept within."""
    q = h.rnd = np.random.default_rng(99)
    for z, x in np.argwhere(g.kind == 's'):
        dx, dz = next((a, b) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)) if g.walk[z + b, x + a] and g.lv[z + b, x + a] == g.lv[z, x] + LEVEL); d, s = np.array((dx, 0, dz), float), np.array((-dz, 0, dx), float); at = np.array((x + .5, g.lv[z, x], z + .5)); wild = g.sky[z, x]
        for i in range(3):
            cuts = np.sort(np.r_[-.5, q.uniform(-.25, .25, q.integers(0, 3)), .5]); y = (i + 1) * LEVEL / 3
            for a, b in zip(cuts, cuts[1:]): f = q.uniform(-.02, .03); h.block('worn', at + d * (-.5 + (i + .55) / 3 + f / 2) + s * (a + b) / 2 + UP * (y / 2 - .04 + q.uniform(-.008, .004)), (b - a - .010, y + .08, .40 - f), (s, UP, np.cross(s, UP)), BONE * (.62 if wild else .78) * q.uniform(.8, 1.15), .035, .012, mask=q.uniform(.15, .75) if wild else q.uniform(0, .25))


def rings(c, r0, wide, n, m, turn=.3):
    """Stones in circles about a point: each with its ring and its number."""
    for k in range(n):
        a0 = r0 + k * wide; a1, q = a0 + wide, max(6, int((a0 + wide / 2) * m))
        for i in range(q): t = np.linspace(i, i + 1, 4) * 2 * math.pi / q + k * turn; yield k, i, np.array([(c[0] + rr * math.cos(b), c[1] + rr * math.sin(b)) for rr, s in ((max(a0, .01), t), (a1, t[::-1])) for b in s])


def pave(g, cut_, r):
    """One quarry, one hand: pale stone and slate. What changes from room to room is how they are laid."""
    laid = []
    def lay(slot, p, y, tone, mask=0., bevel=.022, gap=.009, deep=.2):
        p = tidy(p, .05) if len(p) > 2 else p
        if len(p) < 3 or abs(area(p)) < .012: return
        laid.append(p); cut_.column(slot, p, y + r.uniform(-.008, .009), np.full(len(p), y - deep), np.asarray(tone) * r.uniform(.84, 1.17), mask, r.normal(0, .003, 2), gap, bevel, beds=False)
    damp = lambda x, z: float(np.clip(.12 + 1.2 * fbm(x * .33, z * .33, 3, 95, 0, 3, False), 0, .6)); pale, slate = lambda *a: ('worn', *a), lambda *a: ('basalt', *a)
    seal = [1]
    def put(dark, q, y, own_, k=1., m=1., deep=.2):
        c = q.mean(0); q = own_(q)
        if len(q) > 2: lay('basalt' if dark else 'worn', q, y, (SLATE * 1.05 if dark else BONE * .86) * k, damp(*c) * m, deep=deep)
    for who in ('sala', 'boca', 'puerta', 'puerta_cueva', 'puerta_abismo', 'abismo', 'cornisa'):
        for R in blocks_of(g, who):
            x0, z0, x1, z1, y = R; own_ = lambda p: clip(p, x0, z0, x1, z1)
            if who == 'sala' and y > 6.2:  # the tribune: long slabs with a line of slate down the middle
                for i, j, q in squares((33, 14, 49, 17), 1., 0., (.5, 0)): put(j == 0 and i % 2 == 0, q, y, own_, .95)
            elif who == 'sala' and y > 5.7:  # the choir: rays about the altar step
                for k, i, q in rings((46., 23.5), .7, .78, 9, 4.6, .21): put((i + k) % 2 == 0, q, y, own_, 1.02)
            elif who == 'sala' and y < 4.8:  # the seal
                if not seal: continue
                seal.clear(); whole = lambda q: q
                for k, i, q in rings(SEAL, 0., .54, 6, 5.2, .26): put(k % 2 == 1, q, 4.5, whole, 1.1 if k else 1.25, .4)
                for k, i, q in rings(SEAL, 3.25, .42, 3, 4.6, .11): put(k == 1, q, 5.012, whole, 1.08, .5, .62)
            elif who == 'sala':  # the nave: on their points, and a collar about the seal
                for i, j, q in squares((33, 17, 45, 31), .92, .7854):
                    if np.hypot(*(q.mean(0) - SEAL)) > 4.5: put((i + j) % 2, q, y, own_)
            elif who == 'abismo' and y < 1.:  # the bottom: what is left of a floor, under gravel
                for q in lattice(x0 - 1, z0 - 1, x1 + 1, z1 + 1, .84, 29, .36):
                    c = q.mean(0)
                    if fbm(c[0] * .35, c[1] * .35, 2, 96, 0, 3, False) > -.06: put(r.random() < .35, q, y, own_, .85)
            else:
                for q in lattice(x0 - 1, z0 - 1, x1 + 1, z1 + 1, .78 if who != 'boca' else .7, 23, .34): put(r.random() < .16, q, y, own_, .92)
    return laid


# ================================================================== the gorge
def bridge(g, h, w):
    """Three arches of the old road over the river; the parapet is gone where the carriage went through it."""
    h.rnd = q = np.random.default_rng(103); y, z0, z1 = 7., 30.6, 41.4; x0, x1 = 7.86, 13.14; z = z0
    while z < z1:  # the roadway: courses across, the wheels' ruts worn darker
        l = q.uniform(.42, .66); xs = np.sort(np.r_[x0, q.uniform(x0 + .5, x1 - .5, 5) * .35 + np.linspace(x0, x1, 7)[1:-1] * .65, x1])
        for a, b in zip(xs, xs[1:]):
            if b - a > .12: rut = min(abs((a + b) / 2 - 9.6), abs((a + b) / 2 - 11.4)) < .35; h.block('worn', ((a + b) / 2, y - .15 + q.uniform(-.012, .010) - .03 * rut, z + l / 2), (b - a - .012, .30, l - .012), None, BONE * (.60 if rut else .80) * q.uniform(.85, 1.15), .03, .010, mask=float(q.uniform(.0, .5)))
        z += l
    bays = [(31.0, 34.2), (34.2, 37.4), (37.4, 40.6)]
    for a, b in bays:
        m, hw = (a + b) / 2, (b - a) / 2 - .34; spring = 5.15; n = 11
        for i in range(n):  # voussoirs, the whole depth of the bridge seen on both faces
            t = math.pi * (i + .5) / n; d_ = np.array((0, math.sin(t), -math.cos(t)))
            for x in np.linspace(x0 + .5, x1 - .5, 5): h.block('ashlar', np.array((x, spring, m)) + d_ * (hw + .17), (1.06, .36, math.pi * (hw + .17) / n - .01), (np.array((1., 0, 0)), d_, np.cross((1., 0, 0), d_)), PALE * q.uniform(.68, 1.), .03, .010)
    for k, zc in enumerate((31., 34.2, 37.4, 40.6)):  # piers with cutwaters, down to the rock
        yy = 3.2
        while yy < 5.2: d = min(q.uniform(.36, .5), 5.22 - yy); [h.block('ashlar', (x, yy + d / 2, zc), (1.05, d - .012, .74), None, OLD * q.uniform(.6, .95), .035, .012, mask=float(np.clip(5 - yy, 0, .7))) for x in np.linspace(x0 + .5, x1 - .5, 5)]; [h.block('ashlar', (x, yy + d / 2, zc), (.56, d - .012, .56), turnto(.7854), OLD * q.uniform(.6, .9), .05, .012, mask=.5) for x in (x0, x1)] if k in (1, 2) else None; yy += d
    for x, s in ((x0, -1), (x1, 1)):  # spandrels, course by course, then the string and the parapet
        for c in range(5):
            yy = 5.3 + c * .30; z = z0
            while z < z1:
                l = q.uniform(.5, .95); mz = z + l / 2; bay = [abs(mz - (a + b) / 2) for a, b in bays]; hw = (bays[0][1] - bays[0][0]) / 2 - .34; reach = math.sqrt(max(0, (hw + .30) ** 2 - (yy + .15 - 5.15) ** 2))
                if min(bay) > reach - .12: h.block('ashlar', (x - s * .1, yy + .15, mz), (.3, .29, l - .012), None, OLD * q.uniform(.62, .98), .025, .010, mask=.35)
                z += l
        h.block('ashlar', (x, 6.98, (z0 + z1) / 2), (.42, .13, z1 - z0), None, PALE * .95, .03, .006); z = z0
        while z < z1:
            l = q.uniform(.62, 1.0); broken = s > 0 and 32.4 < z < 35.6; low_ = q.uniform(.12, .3) if broken else .66
            if not (broken and q.random() < .55): h.block('ashlar', (x, 7.04 + low_ / 2, z + l / 2), (.30, low_, l - .014), None, PALE * q.uniform(.7, 1.05), .035, .012, mask=float(q.uniform(.1, .6)))
            if not broken: h.block('ashlar', (x, 7.04 + low_ + .06, z + l / 2), (.40, .12, l - .02), None, PALE * q.uniform(.85, 1.1), .03, .008, mask=.45)
            z += l
    for x in (x0, x1):
        for zc in (30.75, 41.25): h.block('ashlar', (x, 7.5, zc), (.62, 1.15, .62), None, PALE, .04, .01); h.block('ashlar', (x, 8.12, zc), (.78, .14, .78), None, PALE * 1.1, .03); lantern(h, x, 8.2, zc, 3.4)


def lantern(h, x, y, z, power, col=GOLD):
    """Iron cage, horn panes, a candle in it."""
    h.block('iron', (x, y + .03, z), (.26, .06, .26), None, IRON, .01); [h.rod((x + a * .1, y + .05, z + b * .1), (x + a * .085, y + .36, z + b * .085), .012, IRON, n=5) for a in (-1, 1) for b in (-1, 1)]; h.turned('iron', (x, y + .36, z), [(.16, 0), (.05, .12), (.02, .14), (.02, .2)], IRON, 8); h.fires.append((x, y + .18, z, .13)); h.lamps.append((x, y + .5, z, col, power, 5.6))


def sheet_(h, P, k, slot='fall'):
    """Water falling: rows of points from the lip down; `k`: 1 at the lip, 0 at the foot."""
    h.grid(slot, P, (.42, .95, .82), mask=np.broadcast_to(np.linspace(k, 0, P.shape[0])[:, None], P.shape[:2]).ravel())


def river(g, h, w):
    """It comes in white over a sill, runs under the bridge and goes over the edge into the chasm."""
    h.rnd = q = np.random.default_rng(107); s = np.linspace(-1, 1, 31)
    for x, y0, y1, zc, half, bulge in ((21.0, WATER + .02, -.05, 35.4, 2.55, 1.25), (.2, WATER + 1.75, WATER, 35.5, 2.3, .6)):
        t = np.linspace(0, 1, 34); P = np.array([[(x - .5 + bulge * min(1, a * 2.6) ** .6 + .2 * a + .14 * fbm(b * 4, a * 2, 5, 165, 0, 3, False), max(y1, y0 - (y0 - y1) * max(0, a - .08) ** 1.35 * 1.12), zc + b * half * (1 - .16 * a) + .10 * fbm(b * 3, a * 4, 1, 164, 0, 3, False)) for b in s] for a in t]); sheet_(h, P[:, ::-1], 1.)
    for zc in (33.1, 34.3, 36.6, 37.7): h.rock('cliff', (20.9 + q.uniform(-.2, .3), WATER - .25, zc), (q.uniform(.6, 1.), q.uniform(.6, .9), q.uniform(.4, .7)), int(zc * 7), (14, 9), .35, .8, mask=.7)
    for _ in range(26):
        x, z = q.uniform(1, 20), q.uniform(33.1, 38.); a = q.uniform(.25, .8)
        if not 7 < x < 14: h.rock('cliff', (x, WATER - .18 + a * .12, z), (a * 1.3, a * .8, a), int(q.integers(1e6)), (12, 8), .35, q.uniform(.6, 1.), mask=.8)
    h.lamps += [(18.6, WATER + 1.1, 35.4, TEAL, 4.5, 5.5), (22.6, 2.6, 35.4, TEAL, 7., 6.5), (24.8, .9, 36.6, TEAL, 6., 6.), (4., WATER + 1., 35.5, TEAL, 2.6, 5.), (10.5, WATER + .7, 35.5, TEAL, 2.2, 3.6)]
    h.smoke += [(22.4, .3, z, 1.0, 'steam') for z in (33.6, 35., 36.6)] + [(23.3, .3, 35.6, 1.1, 'steam'), (1.6, WATER, 35.4, .7, 'steam')]


def brinks(g, h, w):
    """Edges over the gorge: a rail of rope on the ledge, a parapet by the stairs, and the nave's broken lip on its piers."""
    h.rnd = q = np.random.default_rng(109)
    runs = []
    for a, b, o, *v in brink(g):  # not along what spans the crevice
        t = (b - a) / np.hypot(*(b - a)); on = [not g.at(g.span, *(a + t * (k + .5) - o * .5), False) for k in range(int(round(np.hypot(*(b - a)))))] + [False]; k0 = None
        for k, f in enumerate(on):
            if f and k0 is None: k0 = k
            if not f and k0 is not None: runs.append((a + t * k0, a + t * k, o, *v)); k0 = None
    for a, b, o, y, who, stair in runs:
        L = np.hypot(*(b - a)); t = (b - a) / L; o3, t3 = v3(o, 0), v3(t, 0); B = (t3, UP, o3); at = lambda u, v, out=-.12: v3(a + t * u + o * out, y + v); yy = .25 if stair else 0.
        if who == 'puente' or y < 1: continue
        if who in ('cornisa', 'emboscada', 'entrada', 'escondite'):
            if who == 'cornisa' and o[1] > 0:
                for u in np.arange(.15, L, 1.0 if L > 1.1 else .8): h.beam(at(u, -.15), at(u + q.normal(0, .04), .85 + yy), .09, .09, OAK * .75, 'oak', mask=.4)
                h.tube('oak', [at(u, .74 + yy - .09 * math.sin(math.pi * (u % 1.)) + (0 if not stair else 0)) for u in np.linspace(0, L, max(6, int(L * 5)))], .024, OAK * .7, 6)
            [h.rock('cliff', at(u, -.04, .02), (q.uniform(.4, .75), q.uniform(.3, .6), q.uniform(.35, .6)), int(q.integers(1e6)), (10, 7), .35, .8, mask=.8) for u in np.arange(.2, L, .5) if who != 'cornisa' or q.random() < .5]; continue
        if who == 'sala':  # torn off: ragged courses, the ends of the floor beams, rubble
            for c in range(6):
                u = 0.
                while u < L: l = min(q.uniform(.45, 1.), L - u + .02); [h.block('ashlar', at(u + l / 2, -.26 - c * .40, -.10 + .07 * c * q.uniform(-.6, 1.)), (l - .012, .388, .34), B, OLD * q.uniform(.62, 1.02), .03, .014)] if q.random() > .06 * c else None; u += l
            [h.beam(at(u, -.22, -.5), at(u + q.normal(0, .08), -.22 - q.uniform(0, .25), q.uniform(.25, .9)), .16, .2, OAK * .6, 'oak', rough=.02, mask=.5) for u in np.arange(.5, L, .9)]; debris(h, *at(L / 2, .02, -.35), L * .22, int(5 * L)); continue
        h.block('ashlar', at(L / 2, .30 + yy), (L, .60, .26), B, PALE * q.uniform(.8, 1.), .03, .010, mask=.4); h.block('ashlar', at(L / 2, .64 + yy), (L, .10, .36), B, PALE * 1.05, .025, .006, mask=.4)
        for c in range(6 if y > 2 else 2):
            u = 0.
            while u < L: l = min(q.uniform(.5, 1.), L - u + .02); h.block('ashlar', at(u + l / 2, -.24 - c * .42, .04 + q.uniform(-.015, .015)), (l - .012, .408, .24), B, OLD * q.uniform(.58, .92), .03, .012, mask=.5); u += l


# ================================================================== the open ground
ROAD = [[(10.5, 46), (10.5, 41)], [(10.5, 30.6), (11.5, 27.5), (12.4, 24.5), (11., 21)], [(11., 19), (11.2, 15.2), (11., 12)], [(11., 15), (4.5, 14.8)], [(11.2, 15), (18.6, 15)], [(11., 10), (12.4, 8.6), (15.5, 7.6), (17, 7)], [(17, 5), (17, 3.4)], [(12.4, 24.5), (17.5, 23.8), (22.5, 23.5), (27, 23.5)]]


def lawn(g, h, w):
    """One skin of turf over the open rooms and the hill about them; it ends at the gorge, at the stairs and against the chapel."""
    n = 4; t = np.linspace(0, 1, n); cz, cx = np.mgrid[-9:g.h + 9, -9:g.w + 9]; cx, cz = cx.ravel(), cz.ravel(); H, d = hill(g, cx + .5, cz + .5); who = [g.at(g.piece, x + .5, z + .5, '') or '' for x, z in zip(cx, cz)]; hall = np.array([w.at(*q) for q in np.column_stack([cx + .5, cz + .5])]); zz, xx = np.nonzero(g.walk); near = np.array([g.piece[zz[k], xx[k]] for k in (np.hypot(xx[None] - cx[:, None], zz[None] - cz[:, None])).argmin(1)], object)
    flat = np.array([p in WILD and g.kind[z, x] != 's' for p, x, z in zip(who, cx, cz)]); wild = np.array([p == '' and not g.at(g.gap, x + .5, z + .5, False) for p, x, z in zip(who, cx, cz)]) & (hall < .02) & (d < 8.6) & np.isin(near, list(WILD)); g.meadow = {(int(x), int(z)) for x, z in zip(cx[wild], cz[wild])}
    use = flat | wild; X = (cx[use, None, None] + t[None, None]).repeat(n, 1); Z = (cz[use, None, None] + t[None, :, None]).repeat(n, 2); lv = np.array([g.lv[z, x] if f else 0 for f, x, z in zip(flat[use], cx[use], cz[use])])[:, None, None]; is_flat = flat[use][:, None, None]
    fine = lambda x, z: np.array([.012 * fbm(a * 1.3, b * 1.3, 4, 97, 0, 3, False) for a, b in zip(x.ravel(), z.ravel())]).reshape(x.shape); at = lambda x, z: np.where(is_flat, lv + fine(x, z), hill(g, x, z)[0].reshape(x.shape)); Y = at(X, Z); e = .12; N = unit(np.stack([at(X - e, Z) - at(X + e, Z), np.full_like(X, 2 * e), at(X, Z - e) - at(X, Z + e)], -1))
    low = np.array([fbm(a * .22, b * .22, 3, 98, 0, 3, False) for a, b in zip(X.ravel(), Z.ravel())]); worn_ = np.array([fbm(a * .6, b * .6, 6, 99, 0, 3, False) for a, b in zip(X.ravel(), Z.ravel())]); col = (1 + .5 * low)[:, None] * (np.array((.98, 1.02, .90)) + np.clip(worn_, 0, .5)[:, None] * np.array((.5, .1, -.2)))
    i = np.arange(X.size).reshape(X.shape); a, b, c, e_ = i[:, :-1, :-1], i[:, 1:, :-1], i[:, 1:, 1:], i[:, :-1, 1:]; h.add('turf', np.stack([X, Y, Z], -1).reshape(-1, 3), N.reshape(-1, 3), np.concatenate([np.stack([a, b, c], -1).reshape(-1, 3), np.stack([a, c, e_], -1).reshape(-1, 3)]), col); print('  lawn', int(flat.sum()), int(wild.sum()))


def road(g, h, w):
    """The old way, sunk in the turf: whole at the crossroads and before the gate, a few stones elsewhere."""
    h.rnd = q = np.random.default_rng(113); pts = np.concatenate([np.column_stack([np.interp(np.linspace(0, len(L) - 1, 60), range(len(L)), [p[i] for p in L]) for i in (0, 1)]) for L in ROAD])
    def stone(p, c, y, dark): S, T = shrink(p, .02), shrink(p, .05); n = len(p); col = (SLATE if dark else BONE * .72) * q.uniform(.8, 1.15); k = 1 if area(p) < 0 else -1; S, T = S[::k], T[::k]; m = v3(T.mean(0), y + .03); m3 = q.uniform(.0, .55); h.add('worn', [x for i in range(n) for x in (m, v3(T[i], y + .026), v3(T[(i + 1) % n], y + .026))], np.tile(UP, (3 * n, 1)), np.arange(3 * n).reshape(-1, 3), col, mask=m3); h.faces('worn', [(v3(S[i], y - .05), v3(S[(i + 1) % n], y - .05), v3(T[(i + 1) % n], y + .026), v3(T[i], y + .026)) for i in range(n)], col * 1.1, mask=m3)
    for p in lattice(2, 1, 28, 47, .60, 31, .30):
        c = p.mean(0); near = np.hypot(*(pts - c).T).min(); who = g.at(g.piece, *c, '')
        if who not in OUT or who in ('puente', 'boca', 'cornisa') or g.at(g.kind, *c) == 's' or any(g.at(g.lv, *v, -9) != g.at(g.lv, *c) or g.at(g.kind, *v) == 's' for v in p): continue
        full = 1.7 if np.hypot(*(c - (11, 15))) < 3.6 or np.hypot(*(c - (22.5, 23.5))) < 3.2 or c[0] > 24 else 1.05
        if near < full + .5 * fbm(c[0] * .8, c[1] * .8, 4, 114, 0, 3, False) and q.random() < (.95 if full > 1.5 else .72): stone(p, c, float(g.at(g.lv, *c)), q.random() < .2)


def green(g, h, w):
    """Grass, fern and fallen leaves where nobody treads; it stops at the chapel's door."""
    h.rnd = q = np.random.default_rng(127); pts = np.concatenate([np.column_stack([np.interp(np.linspace(0, len(L) - 1, 60), range(len(L)), [p[i] for p in L]) for i in (0, 1)]) for L in ROAD]); T, H = [], []
    cells_ = [(x, z) for z in range(g.h) for x in range(g.w) if g.sky[z, x] and g.piece[z, x] not in ('puente', 'boca', 'cornisa') and g.kind[z, x] != 's']
    for x, z in cells_:
        for _ in range(16):
            a, b = x + q.random(), z + q.random(); d = np.hypot(*(pts - (a, b)).T).min(); thick = fbm(a * .35, b * .35, 2, 128, 0, 3, False)
            if d > 1.2 and thick + .25 * min(1, d - 1.2) > .05: T.append((a, float(g.lv[z, x]) - .02, b)); H.append(.10 + .22 * max(0, thick + .2) * q.uniform(.6, 1.3))
    wild = np.array([(x + q.random(), z + q.random()) for x, z in g.meadow for _ in range(9)]); Y, _ = hill(g, *wild.T); keep = np.array([fbm(a * .35, b * .35, 2, 129, 0, 3, False) for a, b in wild]) > -.12; T += [(a, y - .03, b) for (a, b), y, k in zip(wild, Y, keep) if k]; H += list(q.uniform(.14, .42, keep.sum()))
    T, H = np.array(T), np.array(H); n = len(T); k = 6; at = np.repeat(T, k, 0) + np.column_stack([q.normal(0, .07, n * k), np.zeros(n * k), q.normal(0, .07, n * k)]); H = np.repeat(H, k) * q.uniform(.6, 1.2, n * k); a = q.uniform(0, 2 * math.pi, n * k); lean = q.uniform(.1, .6, n * k) * H; wd = q.uniform(.012, .022, n * k)
    s = np.column_stack([-np.sin(a), np.zeros(n * k), np.cos(a)]) * wd[:, None]; tip = at + np.column_stack([np.cos(a) * lean, H, np.sin(a) * lean]); hue = np.array([hexa(c) for c in ('#3d4f2a', '#55643a', '#6d6a44', '#2f4228')]) * 1.5; col = hue[q.integers(0, 4, n * k)] * q.uniform(.7, 1.25, (n * k, 1))
    P = np.stack([at - s, at + s, tip, at + s, at - s, tip], 1).reshape(-1, 3); h.add('cloth', P, np.tile((.25, .93, .25), (len(P), 1)), np.arange(len(P)).reshape(-1, 3), np.repeat(col, 6, 0) * np.tile(np.array((.5, .5, 1.2, .5, .5, 1.2))[:, None], (n * k, 1))); print('  blades', n * k)
    F_ = np.array([(x + q.random(), float(g.lv[z, x]) + .02, z + q.random()) for x, z in cells_ for _ in range(3)]); leaves_(h, F_, np.tile(UP, (len(F_), 1)), 900, q, (.03, .07), ('#5a2a18', '#7a3a1c', '#4a3a1c', '#8a2a1c'))


def limb(h, a, d, L, r, depth, q, tips, slot='scoria', col=.95):
    """A branch, and those that leave it."""
    n = 6; P = [np.asarray(a, float)]; d = unit(d)
    for _ in range(n): d = unit(d + q.normal(0, .16, 3) + UP * .05); P.append(P[-1] + d * L / n)
    h.tube(slot, P, np.linspace(r, r * (.45 if depth else .08), n + 1), col, 7 if depth > 1 else 5, mask=.35)
    if depth == 0: tips.append(P[-1]); return
    for i in range(3 if depth > 1 else 3): b = P[3 + i if depth > 1 else 2 + i * 2 if 2 + i * 2 <= n else n]; limb(h, b, d + unit(q.normal(size=3) * (1, .5, 1)) * .95, L * q.uniform(.55, .72), r * .52, depth - 1, q, tips, slot, col)


def wheel(h, c, R, ax, col, q, gone=0):
    a, b, k = across(ax); h.ring('oak', c, R, .055, col, k, 26, 6); h.ring('iron', c, R + .05, .022, RUST, k, 26, 5); h.turned('oak', np.asarray(c) - k * .13, [(.001, 0), (.10, 0), (.13, .13), (.10, .26), (.001, .27)], col * .9, 10, k)
    for i in range(10):
        if i >= gone: t = i * math.pi / 5; d = a * math.cos(t) + b * math.sin(t); h.rod(np.asarray(c) + d * .10, np.asarray(c) + d * R, .026, col, 'oak', 5)


def carriage(g, h, w):
    """The coach that crossed the bridge with nobody in it: on its side, a wheel in the air, its load strewn back to the parapet."""
    h.rnd = q = np.random.default_rng(179); L = unit((.86, .05, .50)); U = unit(np.array((.40, .30, -.72)) - L * np.dot((.40, .30, -.72), L)); S = np.cross(L, U); S, U = (S, U) if S[1] > 0 else (-S, U); B = (L, U, np.cross(L, U)); c = np.array((8., 7.62, 25.)); at = lambda l, u, s: c + L * l + U * u + S * s; red, dark = hexa('#5a1016') * 1.5, OAK * .42
    for s_ in (-1, 1):  # the sides: lower panels, posts, a door with a window
        for l0, l1 in ((-1.05, -.38), (-.36, .36), (.38, 1.05)): h.block('dressed', at((l0 + l1) / 2, -.22, s_ * .56), (l1 - l0, .52, .06), B, red if l0 != -.36 else red * 1.3, .02, .004)
        for l in (-1.06, -.37, .37, 1.06): h.block('oak', at(l, .12, s_ * .57), (.09, 1.22, .10), B, dark, .02)
        for u in (-.5, .06, .70): h.block('oak', at(0, u, s_ * .58), (2.24, .08, .09), B, dark, .02); h.rod(at(-1.1, u, s_ * .635), at(1.1, u, s_ * .635), .014, BRASS, 'bronze', 5)
        h.block('cloth', at(-.71, .38, s_ * .52), (.5, .52, .02), B, red * .8, .01, .02); h.block('cloth', at(.71, .38, s_ * .52), (.5, .52, .02), B, red * .8, .01, .02)
    for l in (-1.05, 1.05): h.block('dressed', at(l, .10, 0), (.07, 1.16, 1.12), B, red * .9, .02, .004)
    h.block('oak', at(0, -.54, 0), (2.2, .10, 1.16), B, dark, .02); u, v = np.meshgrid(np.linspace(-1.2, 1.2, 9), np.linspace(-1, 1, 11)); roof = np.array([[at(a, .76 + .20 * (1 - b * b), b * .66) for a in u[0]] for b in v[:, 0]]); h.grid('dressed', roof, hexa('#3a2418') * 1.6, flip=np.cross(roof[1, 0] - roof[0, 0], roof[0, 1] - roof[0, 0]) @ U < 0); [h.beam(at(-1.2, .77, k * .66), at(1.2, .77, k * .66), .07, .07, dark, 'oak') for k in (-1, 1)]
    for l, R in ((-.86, .62), (.86, .48)): h.rod(at(l, -.66, -.86), at(l, -.66, .86), .05, IRON, 'iron', 8); wheel(h, at(l, -.66, .84), R, S, OAK * .8, q, 0); wheel(h, at(-.86, -.66, -.80), .62, S, OAK * .7, q, 3) if l < 0 else None
    wheel(h, (11.4, 7.12, 28.1), .48, (.25, 1., .1), OAK * .8, q, 2); [h.beam(at(1.1, -.5, k * .3), at(1.1, -.5, k * .3) + L * z + UP * -.1 + S * k * .1, .08, .08, OAK * .8, 'oak', rough=.02) for k, z in ((-1, 1.7), (1, .8))]; h.block('oak', at(1.3, .02, 0), (.42, .10, 1.0), B, dark, .02); lantern(h, *(at(1.2, .3, .62) + UP * .05), 3.2)
    for x, z, a, s_ in ((10.6, 26.4, .4, 1.), (6.6, 27.6, 1.1, .9), (12.2, 29.2, -.5, .8), (10.4, 31.6, .8, .75)): b = turnto(a); y = 7.; h.block('nut' if False else 'oak', (x, y + .22 * s_, z), (.80 * s_, .42 * s_, .5 * s_), b, NUT, .03, .01); [h.block('iron', np.array((x, y + .22 * s_, z)) + b[0] * k * .26 * s_, (.05, .44 * s_, .52 * s_), b, RUST, .006) for k in (-1, 1)]
    for x, z, a in ((9.7, 27.6, .3), (11.2, 25.2, 1.2)): u, v = np.meshgrid(np.linspace(-.5, .5, 12), np.linspace(-.35, .35, 9)); d = turnto(a); P = np.array((x, 7.05, z)) + u[..., None] * d[0] + v[..., None] * d[2] + (.05 + .05 * np.sin(u * 9 + v * 5) * np.cos(v * 8))[..., None] * UP; h.grid('cloth', P, red, flip=np.cross(P[1, 0] - P[0, 0], P[0, 1] - P[0, 0])[1] < 0)


def tree(h, x, y, z, H, q, hue=None, n=260, lean=(0, 0)):
    """An old broadleaf: roots over the ground, a trunk that turns, and leaves if it still has any."""
    tips = []; r = H * .045
    for i in range(6): a = i * 1.05 + q.normal(0, .2); c, s = math.cos(a), math.sin(a); h.tube('scoria', [(x, y + r * 2.4, z), (x + c * r * 1.6, y + r * .9, z + s * r * 1.6), (x + c * r * 4, y - .02, z + s * r * 4), (x + c * r * 6, y - .15, z + s * r * 6)], [r * .75, r * .6, r * .35, r * .1], .95, 7, mask=.6)
    P = [np.array((x, y - .1, z))]; d = np.array((lean[0], 1., lean[1]))
    for _ in range(5): d = unit(d + q.normal(0, .13, 3)); P.append(P[-1] + d * H * .10)
    h.tube('scoria', P, np.linspace(r * 1.35, r * .85, 6), .95, 10, mask=.45)
    for i in range(5): a = i * 1.257 + q.normal(0, .3); limb(h, P[3 + i % 3], np.array((math.cos(a), q.uniform(.35, 1.), math.sin(a))), H * q.uniform(.26, .36), r * .62, 2, q, tips)
    if hue: T = np.array(tips); leaves_(h, np.repeat(T, 6, 0) + q.normal(0, H * .062, (len(T) * 6, 3)), np.tile(UP, (len(T) * 6, 1)), n * 24, q, (.05, .095), hue)


FIR = ('#16261c', '#1f3324', '#2a3f2a', '#12201a')


def fir(h, x, y, z, H, q):
    """A dark fir: tiers of boughs that hang, each a spray of sprigs, lighter at the tips."""
    h.tube('scoria', [(x, y - .3, z), (x + q.normal(0, .06), y + H * .5, z), (x + q.normal(0, .1), y + H, z)], [H * .035, H * .02, .01], .8, 7); hues = np.array([hexa(c) for c in FIR]) * 2.7
    t = np.repeat(np.linspace(.13, .985, int(9 + H * 1.8)), 11); n = len(t); a = np.arange(n) * 2 * math.pi / 11 + np.repeat(q.uniform(0, 6.3, n // 11), 11) + q.normal(0, .15, n); L = (H * .27 * (1 - t) ** .85 + .07) * q.uniform(.75, 1.15, n)
    k = np.tile(np.arange(7), n); a, t, L = (np.repeat(v, 7) for v in (a, t, L)); u = (.12, .30, .30, .52, .52, .74, .74); r0 = np.array(u)[k] * L; b = a + np.array((0, .55, -.55, .5, -.5, .42, -.42))[k] + q.normal(0, .08, len(a)); l = np.array((.88, .42, .42, .38, .38, .30, .30))[k] * L; sag = lambda r: H * t - .42 * r ** 1.4 / np.maximum(L, .1) ** .4 * .9
    A = np.column_stack([x + np.cos(a) * r0, y + sag(r0), z + np.sin(a) * r0]); E = A + np.column_stack([np.cos(b) * l, sag(r0 + l) - sag(r0) - .05 * l, np.sin(b) * l]); S = np.column_stack([-np.sin(b), np.zeros(len(b)), np.cos(b)]) * (l * np.where(k == 0, .10, .17) + .012)[:, None]; M = A * .6 + E * .4
    P = np.stack([A, M + S, E, A, E, M - S], 1).reshape(-1, 3); N = np.repeat(unit(np.column_stack([np.cos(a) * .55, np.full(len(a), .85), np.sin(a) * .55])), 6, 0); c = np.repeat(hues[q.integers(0, 4, len(a))] * q.uniform(.7, 1.25, (len(a), 1)), 6, 0) * np.tile(np.array((.45, .8, 1.35, .45, 1.35, .8))[:, None], (len(a), 1)); T = np.arange(len(P)).reshape(-1, 3); h.add('cloth', P, N, T if np.cross(P[1] - P[0], P[2] - P[0])[1] > 0 else T[:, ::-1], c)


def headstone(h, x, y, z, a, k, q):
    B = turnto(a); lean = q.normal(0, .07, 2); U = unit(UP + B[0] * lean[0] + B[2] * lean[1]); R = unit(np.cross(U, B[2])); Fr = np.cross(R, U); at = np.array((x, y, z)); hh, wd = q.uniform(.6, .95), q.uniform(.46, .6); c = OLD * q.uniform(.6, .9)
    h.block('ashlar', at + U * hh / 2, (wd, hh, .16), (R, U, Fr), c, .03, .008, mask=.6)
    if k % 3 == 0: h.block('ashlar', at + U * (hh + .22), (.13, .5, .12), (R, U, Fr), c * 1.1, .02, .005, mask=.4); h.block('ashlar', at + U * (hh + .28), (.42, .13, .12), (R, U, Fr), c * 1.1, .02, .005, mask=.4)
    else: h.turned('ashlar', at + U * hh - Fr * .08, [(.001, 0), (wd / 2, 0), (wd / 2, .16), (.001, .16)], c, 18, Fr, mask=.5)
    h.block('cliff', at + Fr * .62 - UP * .0, (wd * 1.1, .10, 1.0), (R, UP, unit(np.cross(R, UP))), .7, .04, .02, mask=.9)


def churchyard(g, h, w):
    """Before the gate: the family's dead, and the red tree they planted over the first of them."""
    h.rnd = q = np.random.default_rng(131); y = 6.5
    for i, (x, z, a) in enumerate(((20.5, 21.5, 1.6), (23.5, 20.5, .1), (21.5, 25.6, 1.4), (19.5, 26.4, 1.7), (24.4, 26.5, .2), (22., 19.6, .1), (19.4, 19.3, 1.5), (26.4, 19.3, -.2))): headstone(h, x, y, z, a, i, q)
    tree(h, 24.5, y, 23.5, 6.4, q, ('#7a1c16', '#a02a1c', '#5a1414', '#c04a24'), 420, (-.10, -.06)); [candle(h, (23.6 + dx, y + .02, 24.4 + dz), q.uniform(.06, .16)) for dx, dz in ((0, 0), (.22, .1), (.1, .3), (-.25, .16))]; h.lamps += [(23.6, y + .7, 24.5, GOLD, 2.6, 4.2), (24.5, y + 3.2, 24.2, '#ff8a5c', 3.0, 5.)]
    [h.block('ashlar', (18.5, 7.95, z), (.42, 1.95, .34), None, OLD * .95, .04, .012, mask=.4) for z in (28.92, 30.08)]; h.block('ashlar', (18.5, 9.02, 29.5), (.52, .26, 1.62), None, PALE, .04, .01, mask=.4); lantern(h, 18.5, 9.15, 28.95, 2.8)  # the wicket to the river ledge
    for x, z in ((26.7, 21.1), (26.7, 25.6)):  # what stands on either side of the stair
        h.block('ashlar', (x, y + .5, z), (.7, 1.0, .7), None, OLD * .9, .04, .01, mask=.4); h.block('ashlar', (x, y + 1.05, z), (.84, .12, .84), None, PALE, .03); brazier(h, x, y + 1.1, z, 4.2)


def brazier(h, x, y, z, power=4., s=1.):
    h.turned('iron', (x, y, z), [(.12 * s, 0), (.05 * s, .06), (.05 * s, .18 * s), (.20 * s, .26 * s), (.28 * s, .42 * s), (.30 * s, .44 * s), (.25 * s, .42 * s), (.001, .34 * s)], RUST, 14); [h.rock('ember', (x + h.rnd.normal(0, .10 * s), y + .40 * s, z + h.rnd.normal(0, .10 * s)), (.12, .09, .1), int(h.rnd.integers(1e6)), (7, 5), .4, .6) for _ in range(7)]; blaze(h, x, y + .40 * s, z, .34 * s, 3, 0., .07); h.lamps.append((x, y + 1.0, z, FIRE, power, 6.4))


def hillside(g, h, w):
    """The wood that has closed over the road: firs along the ridge, bare oaks nearer, barrows and a wayside cross."""
    h.rnd = q = np.random.default_rng(137)
    def ground(x, z): i = int(np.argmin((g.fx - x) ** 2 + (g.fz - z) ** 2)); return float(g.fl[i])
    placed = [(11.5, 15.5)]
    wood = [c for c in ((q.uniform(-8, 34), q.uniform(-8, 49)) for _ in range(900)) if (int(c[0] // 1), int(c[1] // 1)) in g.meadow]; at, dist = hill(g, *np.array(wood).T)
    for (x, z), y, d in zip(wood, at, dist):  # close behind the glades to the north and west, thin where one looks over them
        back = min((x - a) + (z - b) for a, b in zip(g.ox[(abs(g.ox - x) < 7) & (abs(g.oz - z) < 7)], g.oz[(abs(g.ox - x) < 7) & (abs(g.oz - z) < 7)])) if ((abs(g.ox - x) < 7) & (abs(g.oz - z) < 7)).any() else 0; front = ((g.ox + .5 < x) & (g.oz + .5 < z) & (abs((x - g.ox) - (z - g.oz)) < 2) & (x - g.ox < 5)).any()
        if d > (2.6 if front else 1.5) and all(math.hypot(x - a, z - b) > 1.9 for a, b in placed): placed.append((x, z)); fir(h, x, y - .1, z, q.uniform(2.6, 3.8) if front else q.uniform(4., 6.6), q)
    print('  firs', len(placed))
    for x, z, H, lean in ((20.8, 17.6, 4.6, (.1, .1)), (2.2, 12.2, 4.4, (.2, 0)), (6.2, 19.2, 4.8, (.15, .1)), (3.2, 23.4, 4.2, (.2, .1)), (20.9, 11.6, 4.4, (-.1, .1)), (15.4, 44.4, 3.8, (0, 0))): tree(h, x, ground(x, z) + .1, z, H, q, None, 0, lean)
    for x, z, a in ((13.5, 7.5, .3), (9.5, 8.5, 1.4), (18.5, 3.5, .1), (15.5, 3.5, .2)): headstone(h, x, ground(x, z), z, a, int(x), q)
    c = np.array((11.5, 8., 15.5)); [h.block('ashlar', c + UP * (.12 + i * .22), (1.3 - i * .36, .24, 1.3 - i * .36), turnto(.1), OLD * .8, .04, .012, mask=.6) for i in range(3)]; h.block('ashlar', c + UP * 1.7, (.26, 2.1, .24), turnto(.1), OLD, .04, .01, mask=.3); h.block('ashlar', c + UP * 2.35, (1.2, .26, .22), turnto(.1), OLD, .04, .01, mask=.3); h.ring('ashlar', c + UP * 2.35, .42, .07, OLD, turnto(.1)[2], 20, 6); lantern(h, 11.5, 8.66, 16.1, 4.)
    for x, z in ((5.5, 14.5), (17.5, 14.5), (14.5, 12.5)): h.rock('cliff', (x, 8.25, z), (1., 1.1, .9), int(x), (16, 10), .35, .9, mask=.9)
    for x, z in ((13.5, 27.5), (15.5, 23.5), (6.5, 27.5), (7.5, 44.5), (13.5, 43.5)): h.rock('cliff', (x, ground(x, z) + .22, z), (1.05, 1., .9), int(x * 3), (16, 10), .35, .9, mask=.9)
    h.lamps += [(6.2, 9.4, 14.6, MOON, 2.2, 5.), (16., 11., 3.6, MOON, 2.6, 5.5), (12., 10., 7.4, MOON, 2., 5.), (8.4, 8.6, 25., GOLD, 3.4, 5.), (14., 8.4, 22., MOON, 2.2, 5.), (10., 8.4, 44.5, MOON, 2.2, 5.)]
    for i in range(3): x, z = 9.2 + i * .5, 26.2 - i * .3; candle(h, (x, 7.02, z), .1)
    lantern(h, 8.9, 7.05, 26.3, 3.0)


# ================================================================== the chapel
def rosette(h, g, w, x, z, up, R):
    """The great round window: petals of crimson glass in stone, with the last of the light behind it."""
    i = w.near(x, z); p, n = w.P[i], w.N[i]; f = g.foot(*(p - n * .5)); c = v3(p + n * .12, w.y[i] + up); m3 = v3(n, 0); t = np.cross(UP, m3); Q, col = [], []; N = 16
    for k in range(N):
        for j, (a0, a1) in enumerate(((.20, .40), (.44, .68), (.72, .95))): b = [(k + s) * 2 * math.pi / N for s in (.07, .93)]; Q.append([c + (t * math.cos(v) + UP * math.sin(v)) * u * R for u, v in ((a0, b[0]), (a1, b[0]), (a1, b[1]), (a0, b[1]))]); col.append(RED[(k + j) % 2 if j != 1 else 2 if k % 2 else 0] * (1.5, 1.15, .95)[j])
    Q = np.array(Q); Q = Q[:, ::-1] if np.cross(Q[0, 2] - Q[0, 0], Q[0, 3] - Q[0, 1]) @ m3 < 0 else Q; h.faces('glass', Q, np.array(col), fold=f)
    for rr, th in ((1.02, .13), (.70, .045), (.42, .045), (.17, .06)): h.ring('ashlar', c + m3 * .02, R * rr, th, PALE * 1.15, m3, 36, 8, fold=f)
    for k in range(N): d = t * math.cos(k * 2 * math.pi / N) + UP * math.sin(k * 2 * math.pi / N); h.rod(c + d * R * .18, c + d * R, .032, PALE, 'ashlar', 5, fold=f); e = t * math.cos((k + .5) * 2 * math.pi / N) + UP * math.sin((k + .5) * 2 * math.pi / N); h.ring('ashlar', c + e * R * .82 + m3 * .03, R * .10, .02, PALE, m3, 10, 5, fold=f)
    h.lamps += [(*(c + m3 * 1.3), CRIMSON, 7.5, 7.5), (*(c + m3 * 3.4 - UP * 1.6), CRIMSON, 3.6, 6.)]


def west_front(g, h, w):
    h.rnd = q = np.random.default_rng(139); f = lambda x, z: g.foot(x, z)
    arch(h, 32.5, 23.5, True, 1.5, 1.35, 5., .9, f(32.5, 21.5)); arch(h, 41., 13.5, False, 1.02, 1.6, 6.5, .8, f(39.5, 13.5)); arch(h, 35., 31.5, False, 1.02, 1.5, 5., .8, None)
    rosette(h, g, w, 36.1, 14., 2.95, 1.42)
    for x, z, wide in ((34., 14., .62), (38.2, 14., .62), (33., 15.5, .7), (33., 18.2, .7), (33., 20.4, .7)): window(h, g, w, x, z, .8, 2.3, wide, ('#ff4a30', '#b01822', '#6a1230', '#ff9a4c')); h.lamps[-1] = (*h.lamps[-1][:3], '#ff6a4c', 2.2, 4.4)
    for x, z in ((33., 19.3), (33., 26.6), (39.4, 14.), (42.6, 14.)): torch(h, g, w, x, z, 3.4)
    for z in (21.2, 25.8): i = w.near(30, z); torch(h, g, w, 30.4, z, 3.2)


def piers(g, h, w):
    """The nave's pillars, and half ones along the walls."""
    h.rnd = q = np.random.default_rng(149); up = lambda x, z: float(g.at(g.lv, x, z))
    for x, z, H, b in ((35.5, 21.5, 4.3, 0), (35.5, 26.5, 4.3, 0), (43.5, 19.5, 4.3, 0), (43.5, 27.5, 2.2, 1), (36.5, 29.5, 1.5, 1)): shaft(h, x, z, up(x, z), H, .31, BONE * .85, broken=bool(b))
    for x, z in ((36.5, 17.5), (40.5, 17.5)): shaft(h, x, z, 5., 1.9, .26, BONE * .85)
    for li, (P, N, ds) in enumerate(w.lines):
        first = int(np.nonzero(w.L == li)[0][0]); i = int(.8 / ds)
        while i < len(P):
            k = first + i; p, n = P[i], N[i]; bend = abs(N[(i + 12) % len(N)] @ N[i - 12]); i += int((3.1 if bend > .98 else .25) / ds)
            if w.zone[k] == 'q' or w.who[k] == 'boca' or bend < .98 or any(w.open[first + (i + t) % len(P)] for t in (-14, 14)): continue
            y, f = w.y[k], g.foot(*(p - n * .5)); H = min(w.top[k] - y - .4, 3.1)
            if H < 1.2: continue
            c, B, R = p + n * .06, (np.cross(UP, v3(n, 0)), UP, v3(n, 0)), .17; h.block('basalt', v3(c, y + .19), (.5, .38, .42), B, DARK, .03, fold=f); h.turned('ashlar', v3(c, y + .38), [(R * 1.3, 0), (R * 1.3, .06), (R, .12), (R * .97, H * .5), (R * .95, H - .75), (R * 1.1, H - .72), (R * .95, H - .68), (R, H - .6), (R * 1.5, H - .42), (R * 1.55, H - .38), (.001, H - .37)], PALE * q.uniform(.9, 1.1), 14, fold=f)
            rib = [v3(c, y + H), v3(c + n * .12, y + H + .5), v3(c + n * .42, y + H + .95), v3(c + n * .9, y + H + 1.3)]; [h.beam(a, b, .26, .30, PALE * q.uniform(.85, 1.1), 'ashlar', bevel=.03, rough=.016, fold=f) for a, b in list(zip(rib, rib[1:]))[:int(q.integers(1, 4))]]


def vaulting(g, h, w):
    """What still holds of the vault: two whole ribs over the nave, the springing of the rest, and the front of the tribune on its arches."""
    h.rnd = q = np.random.default_rng(151)
    def rib(a, b, rise, upto=1., both=True):
        a, b = np.asarray(a, float), np.asarray(b, float); n = max(8, int(np.linalg.norm(b - a) / .42)); L = np.linalg.norm(b - a); half = L / 2
        for s in ((0, 1) if both else (0,)):
            p0, p1 = (a, b) if s == 0 else (b, a); d = (p1 - p0) / L; pts = [p0 + d * half * (1 - math.cos(t)) * 1.0 + UP * rise * math.sin(t) ** .9 for t in np.linspace(0, math.pi / 2, n)]
            for u, v in list(zip(pts, pts[1:]))[:int(n * upto)]: h.beam(u, v, .24, .32, BONE * q.uniform(.7, .95), 'ashlar', bevel=.03, rough=.014)
    y = 9.2; rib((35.5, y, 21.5), (43.5, y, 19.5), 2.0); rib((35.5, y, 26.5), (43.5, y, 19.5), 2.3, .52, False); rib((35.5, y, 26.5), (43.5, y, 27.5), 2., .30, False); rib((35.5, y, 21.5), (35.5, y, 26.5), 1.5)
    # the tribune's front: a wall with blind arches and a balustrade
    for x in np.arange(35.1, 47., 1.): c = float(g.at(g.lv, x, 17.4, 5.)); [h.block('ashlar', (x, 6.36 - k * .42, 17.03), (.99, .41, .24), None, OLD * q.uniform(.7, 1.), .025, .008) for k in range(4 if x < 44 else 2)]
    h.block('ashlar', (41., 6.50, 17.06), (12.2, .14, .42), None, PALE, .03, .004); u = 35.1
    while u < 46.9: h.turned('ashlar', (u, 6.57, 16.93), [(.06, 0), (.035, .06), (.07, .24), (.04, .44), (.06, .60), (.06, .62)], PALE * q.uniform(.85, 1.1), 8) if q.random() > .08 else None; u += .27
    for x in (35.2, 37.6, 40., 42.4, 44.6, 46.8): h.block('ashlar', (x, 6.95, 16.93), (.26, .78, .28), None, PALE, .03)
    for a, b in ((35.2, 42.4), (43.1, 46.8)): h.block('ashlar', ((a + b) / 2, 7.27, 16.93), (b - a, .12, .30), None, PALE * 1.1, .03, .005)


def hall(g, h, w):
    """Swept, hung with red, and lit: somebody lives here."""
    h.rnd = q = np.random.default_rng(157); wear = lambda u, v: .75 + .8 * max(-.4, fbm(u * 1.4, v * 1.4, 3, 192, 0, 3, False)); red, gold = hexa('#7a1218') * 1.25, hexa('#a07838')
    def runner(x0, x1, y, half=.62):
        u, v = np.meshgrid(np.linspace(x0, x1, int((x1 - x0) * 9)), np.linspace(-half, half, 15)); c = np.where((np.abs(np.abs(v) - half * .82) < .05)[..., None], gold, red) * np.array([wear(a, b) for a, b in zip(u.ravel(), v.ravel())]).reshape(*u.shape, 1); Y = np.vectorize(y)(u) + .022 + .012 * np.sin(u * 5 + v * 3) ** 2; h.grid('cloth', np.dstack([u, Y, 23.5 + v]), c.reshape(-1, 3))
    runner(33.1, 36.2, lambda x: 5.); runner(42.9, 48.6, lambda x: 5. if x < 44 else 6. if x > 46 else 5. + math.ceil((x - 44) * 3 - 1e-6) * LEVEL / 3)
    c = np.array((SEAL[0], 4.5, SEAL[1])); [h.ring('bronze', c + UP * .02, r_, .035, BRASS * 1.2, UP, 48, 6) for r_ in (.62, 1.05, 2.9)]  # the seal: a thorned F in its circles
    for i in range(16): a = i * math.pi / 8; d, _, e = turnto(a); h.block('bronze', c + d * 1.32 + UP * .015, (.42, .03, .07), (d, UP, e), BRASS * 1.15, .006)
    for (x, z), (sx, sz) in (((-.16, 0), (.12, .86)), ((.06, -.36), (.46, .12)), ((.0, -.02), (.34, .11))): h.block('bronze', c + np.array((x, .02, z)), (sx, .03, sz), None, BRASS * 1.25, .006)
    for i in range(8): a = i * math.pi / 4 + .39; candle(h, c + np.array((math.cos(a) * 2.45, .0, math.sin(a) * 2.45)), q.uniform(.14, .30), True, 0.); candle(h, c + np.array((math.cos(a + .08) * 2.6, .0, math.sin(a + .08) * 2.6)), q.uniform(.06, .16))
    h.lamps += [(*(c + UP * 1.0), GOLD, 5.5, 6.), (39.5, 8.2, 23.5, GOLD, 4.2, 7.5)]
    for x, z in ((33., 16.9), (33., 21.3)): banner(h, g, w, x, z)
    for x, z in ((33.5, 26.6), (33.5, 14.5), (48.5, 14.5)): brazier(h, x, float(g.at(g.lv, x, z)), z, 4.4, 1.25)
    for x in (33.5,): coffer(h, x, 27.6, 1.57, 5.)
    debris(h, 37.4, 5., 28.6, .7, 26); debris(h, 42.6, 5., 26.6, .7, 14)
    for a, b in (((36.2, 5.1, 27.6), (38.8, 4.2, 30.2)), ((41., 5.1, 27.4), (42.2, 3.4, 30.4))): h.beam(a, b, .24, .30, OAK * .7, 'oak', rough=.03, bevel=.03, mask=.3)


def banner(h, g, w, x, z):
    i = w.near(x, z); p, n = w.P[i], w.N[i]; y, f = w.y[i] + 2.9, g.foot(*(p - n * .5)); u, v = np.meshgrid(np.linspace(-.42, .42, 13), np.linspace(0, 2.1, 18)); s = np.cross(UP, v3(n, 0)); cut_ = 2.1 - .35 * np.abs(np.abs(u) / .42 - .5) * 2 * 0; V = np.minimum(v, 2.1 - .30 * (1 - np.abs(u) / .42)); P = v3(p, y) + s * u[..., None] - UP * V[..., None] + v3(n, 0) * (.14 + .05 * np.sin(u * 13 + v * 1.7))[..., None]
    dev = (np.abs(u + .07) < .045) & (v > .5) & (v < 1.35) | (np.abs(v - .55) < .05) & (u > -.1) & (u < .22) | (np.abs(v - .9) < .045) & (u > -.1) & (u < .13); col = np.where((dev | (np.abs(np.abs(u) - .36) < .025))[..., None], hexa('#c09a50'), hexa('#7a1218') * 1.3); h.grid('cloth', P, col.reshape(-1, 3), flip=np.cross(P[1, 0] - P[0, 0], P[0, 1] - P[0, 0]) @ v3(n, 0) < 0, fold=f); h.rod(v3(p + n * .14, y + .03) - s * .52, v3(p + n * .14, y + .03) + s * .52, .025, BRASS, 'bronze', 7, fold=f)


def choir(g, h, w):
    """The throne of the Farrows, where the altar was."""
    h.rnd = q = np.random.default_rng(163); y = 6.; c = np.array((49.5, y, 24.)); B = (np.array((0., 0, -1.)), UP, np.array((-1., 0, 0)))
    for i in range(2): h.block('ashlar', c + UP * (.10 + i * .2) - B[2] * .0, (2.3 - i * .4, .2, 1.5 - i * .3), B, BONE * .8, .04)
    s = c + UP * .4; h.block('dressed', s + UP * .28, (1.0, .56, .78), B, SLATE, .04); h.block('dressed', s + UP * 1.35 - B[2] * .36, (1.12, 2.5, .2), B, SLATE, .04); h.block('cloth', s + UP * 1.3 - B[2] * .25, (.74, 1.5, .05), B, hexa('#7a1218') * 1.3, .02); h.block('cloth', s + UP * .60 + B[2] * .02, (.80, .12, .66), B, hexa('#7a1218') * 1.3, .05)
    for k in (-1, 1):
        h.block('dressed', s + B[0] * k * .52 + UP * .62, (.16, .7, .8), B, SLATE, .04); h.turned('bronze', s + B[0] * k * .52 + UP * 2.6 - B[2] * .36, [(.09, 0), (.09, .05), (.035, .12), (.10, .24), (.07, .36), (.001, .62)], BRASS, 12)
        for j in range(5): a = .35 + j * .42; h.tube('bronze', [s + UP * 2.5 - B[2] * .3, s + B[0] * k * math.sin(a) * .5 + UP * (2.6 + math.cos(a) * .55) - B[2] * .34, s + B[0] * k * math.sin(a) * .95 + UP * (2.6 + math.cos(a) * 1.05) - B[2] * .30], [.05, .035, .006], BRASS * .9, 6)  # a crown of thorns
    for x, z in ((47.5, 19.5), (47.5, 27.5)): standard(h, x, y, z, 7, 5.2)
    for x, z in ((48.8, 21.4), (48.8, 26.4)): brazier(h, x, y, z, 4.6, 1.1)
    h.lamps += [(48.2, 8.2, 23.8, CRIMSON, 4., 5.), (47., 8., 23.5, GOLD, 4., 6.)]


# ================================================================== under the chapel and behind it
def cave(g, h, w):
    """Older than the chapel: what lay down here to die was as long as the nave."""
    h.rnd = q = np.random.default_rng(167); y = 6.5; bone = np.array((1.55, 1.42, 1.12)); sp = [np.array((39.4 + t * 9.6, y + .24 + .10 * math.sin(t * 3), 7.9 - 1.6 * math.sin(t * 2.7 + .2))) for t in np.linspace(0, 1, 26)]; h.tube('paper', sp, np.r_[.02, np.linspace(.22, .05, 24), .004], bone, 9)
    for i in range(2, 24): h.turned('paper', sp[i] - UP * .05, [(.001, -.1), (.17 - .004 * i, -.05), (.15 - .004 * i, .10), (.05, .34 - .008 * i), (.001, .40 - .008 * i)], bone * q.uniform(.75, 1.), 8)
    for i in range(3, 18):
        d = unit(sp[i + 1] - sp[i - 1]); s = np.cross(UP, d); L = 2.1 * math.sin(.45 + (i - 3) / 15 * 2.3)
        for k in (-1, 1):
            if q.random() < .10: continue
            t = np.linspace(0, q.uniform(.62, 1.), 11); h.tube('paper', [sp[i] + s * k * L * .56 * math.sin(u * 2.3) + UP * (L * .98 * (1 - math.cos(u * 2.05)) * .8 - .04) + d * .25 * u for u in t], np.r_[.075 - .045 * t[:-1], .002], bone * q.uniform(.7, 1.05), 7)
    P, N, T = stone('umbral_wyrm', 60000); keep = (np.abs(P[:, 0]) < .2) & ((P[:, 2] > .55) & (P[:, 1] > .70) | (P[:, 1] > .85) & (P[:, 2] > .40)); T = T[keep[T].all(1)]; T = np.concatenate([T, T[:, ::-1]]); Fr = unit((-.92, -.06, .40)); X = unit(np.cross(UP, Fr)); M = np.array((X, np.cross(Fr, X), Fr))  # its head, dried on the bone
    h.add('paper', np.array((38.9, y + .50, 6.5)) + (P - (0, .72, .66)) @ M * 9.5, N @ M, T, bone * np.clip(.62 + .5 * np.array([fbm(*(q * 9), 176, 0, 4, False) for q in P]) + .18 * N[:, 1], .3, 1.05)[:, None]); [h.rock('paper', (40.3 + i * .32, y + .42 - i * .06, 6.35 + i * .18), (.34, .34, .40), 40 + i, (12, 8), .3, bone * .8) for i in range(3)]
    for x, z, r_, H in ((38., 2.6, .5, 2.4), (50.6, 4.2, .55, 2.6), (45.4, 3.4, .42, 2.1), (49.6, 9.4, .46, 1.9), (38.2, 9.6, .4, 1.8), (42.2, 2.4, .36, 1.6), (47.5, 5.8, .5, 1.5)): h.crag('cliff', [(x, y - .4, z), (x + .06, y + H * .5, z), (x + .14, y + H, z + .06)], [r_, r_ * .55, .04], int(x * 9), 14, .4, .85); debris(h, x, y, z, .5, 5, 'cliff', DARK)
    for x, z, p_ in ((48.8, 8.6, 5.), (39.8, 10., 4.), (44.6, 4.6, 4.2), (37.6, 5.4, 3.6)):  # the ground is warm, and glows where it has split
        for j in range(4): a = q.uniform(0, 6.3); L = q.uniform(.5, 1.1); P = [np.array((x, 0, z)) + np.array((math.cos(a + .4 * math.sin(t * 5)), 0, math.sin(a + .4 * math.sin(t * 5)))) * t * L for t in np.linspace(0, 1, 7)]; yy = float(g.at(g.lv, x, z, y)); h.tube('ember', [u + UP * (yy - .01) for u in P], np.linspace(.055, .01, 7), .7, 5)
        h.lamps.append((x, float(g.at(g.lv, x, z, y)) + .7, z, FIRE, p_, 5.))
    for c, n, R in (((49.9, 7.9, 6.6), (-1, .3, .6), 1.3), ((37.4, 7.8, 8.2), (1, .4, .4), 1.2), ((46.2, 7.7, 2.9), (0, .3, 1), 1.2), ((40.6, 7.6, 2.9), (.4, .5, 1), 1.0)): web(h, np.array(c), np.array(n), R, q)
    for x, z in ((49.4, 5.4), (49.9, 5.9), (48.9, 5.0), (37.6, 7.4), (37.9, 7.9)): s_ = q.uniform(.20, .36); h.turned('paper', (x, y + .02, z), [(.001, 0), (s_ * .75, s_ * .3), (s_, s_ * .95), (s_ * .8, s_ * 1.6), (.001, s_ * 2.1)], np.array((1.0, .95, .82)) * q.uniform(.7, 1.05), 16, wob=.22)
    h.lamps += [(43.5, 8.8, 7., '#ffb98a', 3.2, 6.5), (48.6, 8., 4.6, MOON, 2., 4.)]; h.smoke += [(48.8, 6.4, 8.6, .6, 'steam'), (39.8, 6.8, 10., .5, 'steam')]


def stone(id_, tris):
    """A figure of the bestiary without its colours: corners, normals, triangles; one unit tall."""
    f = ROOT / f'test-results/sculpt/{id_}-{tris}.bin'
    if not f.exists(): f.parent.mkdir(parents=True, exist_ok=True); subprocess.run(['node', str(HERE / 'stone.mjs'), id_, str(tris), str(f)], cwd=ROOT, check=True)
    b = f.read_bytes(); n, m = np.frombuffer(b, '<u4', 2); P, N = np.frombuffer(b, '<f4', n * 6, 8).reshape(2, -1, 3).astype(float); return P, unit(N), np.frombuffer(b, '<u4', m, 8 + n * 24).reshape(-1, 3).astype(int)


def founder(h, at, B, s, col=BONE * .82, flat=None, moss=1.):
    """The first Farrow in his mantle, with the fire he carried. `B`: his right, his head, his front; `flat`: where feet have worn him down, up to x and to what height."""
    P, N, T = stone('veyr', 26000); M = np.array(B, float); Q = np.asarray(at, float) + P @ M * s; n = N @ M
    if flat: on = Q[:, 0] < flat[0]; worn_ = on & (Q[:, 1] > flat[1]); Q[worn_, 1] = flat[1] + .03 * np.array([fbm(x * 2, z * 2, 3, 175, 0, 3, False) for x, z in Q[worn_][:, [0, 2]]]); n[worn_] = UP; T = np.concatenate([T, T[worn_[T].any(1)][:, ::-1]])  # what is trodden flat may have turned over
    k = np.array([fbm(*(q * .9), 174, 0, 4, False) for q in Q]); h.add('ashlar', Q, n, T, col * (np.clip(.80 + .75 * k + .16 * n[:, 1], .45, 1.25))[:, None], mask=np.clip(.12 + .55 * n[:, 1] + .6 * k, 0, .75) * moss); return Q[P[:, 1] > .965].mean(0)


def chasm(g, h, w):
    """What the river opened under the south aisle: a pool, a crevice, and the two founders: one stands in the spray, over the other's back one crosses."""
    h.rnd = q = np.random.default_rng(173); base = np.array((21.3, -.9, 42.0)); a = -.42; Fr = np.array((math.cos(a), 0, -math.sin(a))); X = np.cross(UP, Fr)
    h.block('ashlar', base + UP * -.4, (3.3, 1.2, 3.), (X, UP, Fr), OLD * .6, .1, .04, mask=.8); h.block('ashlar', base + UP * .55, (3.0, 1.1, 2.7), (X, UP, Fr), OLD * .75, .08, .03, mask=.7); h.block('ashlar', base + UP * 1.22, (2.6, .3, 2.3), (X, UP, Fr), OLD * .9, .06, .02, mask=.5); cup = founder(h, base + UP * 1.35, (X, UP, Fr), 7.6); blaze(h, *(cup - UP * .12), .52, 5, 0., .10); h.lamps.append((*(cup + UP * .5), FIRE, 8., 8.)); h.lamps += [(*(base + Fr * 2.6 + UP * 3.4), GOLD, 5., 5.5), (*(base + Fr * 2.2 + UP * 7.6), MOON, 4.5, 4.5)]; brazier(h, 23.4, .5, 43.6, 4.6, 1.2)
    U = unit((1., .085, 0)); founder(h, (38.3, 1.80, 39.), (np.array((0., 0, 1.)), U, np.array((-U[1], U[0], 0))), 9., BONE * .98, (45., 2.5), .45); h.lamps += [(46.4, 4.6, 40.2, GOLD, 6.5, 4.8), (43., 4.2, 40.6, MOON, 3., 4.)]
    for x, z, n in ((38.6, 38.2, 12), (38.7, 40.2, 9), (45.2, 38., 9), (45.3, 40., 10)): debris(h, x, 2.5, z, .4, n)
    for x, y, z, s in ((33.5, .5, 41.6, 1.1), (28.5, .5, 44.5, 1.0), (35.5, .5, 43.5, 1.2), (48.4, 2.5, 42.6, 1.0)): h.rock('cliff', (x, y + .3 * s, z), (1.2 * s, 1.1 * s, 1.1 * s), int(x * 5), (18, 12), .36, .9, mask=.8)
    h.turned('ashlar', (37.0, 2.75, 34.), [(.001, 0), (.30, .01), (.29, 1.2), (.30, 2.4), (.001, 2.41)], BONE * .8, 18, (.35, -.55, .75)); h.turned('ashlar', (30.15, .75, 43.6), [(.001, 0), (.30, .01), (.29, .8), (.30, 1.6), (.001, 1.61)], BONE * .8, 18, (1., .03, -.08))
    for x, y, z, p_ in ((33., 2.5, 40.4, 5.), (31.6, 2.5, 34.6, 4.), (45.2, 2.5, 34.2, 4.6), (48., 2.5, 40.8, 4.6)): brazier(h, x, y, z, p_, 1.1)
    x, z = 29.6, 42.2; [h.beam((x + q.normal(0, .3), .55, z + q.normal(0, .3)), (x + q.normal(0, .35), .9, z + q.normal(0, .35)), .1, .1, OAK * .6, 'oak', mask=.8) for _ in range(9)]; blaze(h, x, .55, z, .75, 5, 8., .22); h.smoke.append((x, 1.6, z, .7, 'smoke'))
    debris(h, 32., .5, 42.6, 2.4, 40); debris(h, 26.6, .5, 42.6, 1.4, 26, 'cliff', DARK); debris(h, 47., 2.5, 38.6, 1.4, 18)
    h.lamps += [(28., 1.4, 39.4, TEAL, 3.4, 5.), (41.3, -1.6, 38.8, CRIMSON, 6., 6.5), (41.3, .6, 35.4, CRIMSON, 3.6, 5.5), (25., 4.4, 39.2, TEAL, 3.2, 5.)]; h.smoke += [(41., -2.4, 36.4, 1.2, 'steam'), (41.4, -2.4, 41., 1.2, 'steam')]


if __name__ == '__main__':
    build()
