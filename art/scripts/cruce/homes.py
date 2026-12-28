"""The burning village of El cruce de Caladen, first map: two houses and four hovels over the plan (packages/game-core/src/content/caladen-1.json).
Field stone, oak, lime on hurdles, boards and thatch, all of it from scans (scans.py, mason.py), half of it burnt. System Python, no Blender.
    python art/scripts/cruce/homes.py [part ...]     # all of it, or only those parts, then its light (bake.py)"""
from bridge import Bridge
from forge import *

PLAN = json.loads((ROOT / 'packages/game-core/src/content/caladen-1.json').read_text(encoding='utf8'))
STRAW = np.array((1.26, 1.05, .74))
FIELD = np.array((1.16, 1.06, .92))  # the stone of the fields round here, warmer than the bridge's


class Home(Bridge):
    fine = .068

    def block(self, slot, at, size, *a, **kw):
        keep = self.fine; self.fine = .1 if np.sort(size)[1] < .075 else keep  # laths and books are not worth their chips
        super().block(slot, at, size, *a, **kw); self.fine = keep

    def faced(self, W, u0, u1, v0, v1, slot, thick, step=None, **kw):
        """A wall with both its faces; what `keep` says has fallen has fallen from both."""
        o = self.rnd.random(2); self.sheet(W.at, W.n, u0, u1, v0, v1, slot, thick / 2, thick * .55, step=step, slip=o, **kw)
        self.sheet(lambda u, v, w: W.at(u, v, -np.asarray(w)), -W.n, u0, u1, v0, v1, slot, thick / 2, thick * .55, step=step, slip=o + .37, flip=True, **kw)

    # ---------------------------------------------------------------- walls
    def plinth(self, W, gaps=(), top=.42):
        """A low wall of field stones laid dry, flat ones along its head and squared ones where it ends."""
        r, u, runs = self.rnd, -.24, []
        for a, b in [*sorted(gaps), (W.L + .24, 0)]: runs.append((u, a)); u = b
        self.tint = FIELD
        for a, b in runs:
            if b - a < .12: continue
            self.faced(W, a, b, -.62, top - .03, 'rubble', .50); u = a
            while u < b - .05:
                l = min(r.uniform(.24, .58), b - u); l = b - u if b - u - l < .14 else l; self.block('ashlar', W.at(u + l / 2, top - .02 + r.uniform(-.015, .02), r.uniform(-.02, .02)), (l - .018, r.uniform(.10, .15), .54 + r.uniform(-.04, .06)), W.B, FIELD * r.uniform(.78, 1.14), .045, .02, mask=float(np.clip(.15 + nz(u, 1., 1.) * .8, 0, .5))); u += l
            for e, s in ((a, 1), (b, -1)):
                for k, y in enumerate((-.24, .02, .26)): self.block('ashlar', W.at(e + s * (.10 + .05 * (k % 2)), y, 0), (.24 + .10 * (k % 2), .23, .58), W.B, FIELD * r.uniform(.8, 1.12), .04, .015, mask=.2)
            for _ in range(int((b - a) * 1.6)): u, s = r.uniform(a + .2, b - .2), r.choice((-1, 1)); self.rock('ashlar', W.at(u, -.02, .34 * s + r.uniform(0, .16) * s), r.uniform((.14, .10, .12), (.36, .22, .30)), int(r.integers(99)), (9, 7), .2, FIELD * r.uniform(.6, 1.05), mask=.2)  # what has come off it
        self.tint = (1., 1., 1.)

    def slab(self, W, u0, u1, v0, v1, off, soot, thick=.17):
        """Lime on a hurdle between timbers, fallen where `off(u, v)`."""
        self.tint = np.array((1.06, .96, .82)) * self.rnd.uniform(.92, 1.06); self.faced(W, u0, u1, v0, v1, 'plaster', thick, .072, keep=lambda u, v: not off(u, v), soot=soot, wave=.05); self.tint = (1., 1., 1.)

    def wattle(self, W, u0, u1, v0, v1, off):
        """The hurdle the daub was thrown on, seen where it has come off."""
        for v in np.arange(v0 + .1, v1, .15):
            us = [u for u in np.arange(u0, u1 + .01, .12) if off(u, v)]
            if len(us) > 1: self.beam(W.at(us[0] - .1, v, .02), W.at(us[-1] + .1, v + self.rnd.uniform(-.03, .03), .02), .035, .03, CHAR, bevel=.006, mask=.75)
        for u in np.arange(u0 + .12, u1, .24):
            vs = [v for v in np.arange(v0, v1 + .01, .1) if off(u, v)]
            if len(vs) > 1: self.beam(W.at(u, vs[0] - .08, -.01), W.at(u, vs[-1] + .06, -.01), .045, .04, CHAR, bevel=.006, mask=.8)

    def wall(self, W, side, plate, bays, gaps=(), burn=.5, holes=()):
        """A framed wall: posts at `bays`, a rail at the parapet, daub, braces and a top plate. `gaps`: doorways and what has fallen (u0, u1, 'door' | 'fallen');
        `bays` with an 'w' carry a window. The parapet is always there; the rest is the side's."""
        r = self.rnd; self.side(0); free = [(a, b) for a, b, _ in gaps]; self.plinth(W, free); P = .86; opened = []
        inside = lambda u: any(a - .05 < u < b + .05 for a, b in free)
        for k, (u0, u1, kind) in enumerate(bays):
            if any(a <= (u0 + u1) / 2 <= b for a, b in free): continue
            hole = [(r.uniform(u0 + .3, u1 - .3), r.uniform(P + .5, plate), r.uniform(.22, .55)) for _ in range(int(burn * 3))] + [h for h in holes if u0 < h[0] < u1]
            win = ((u0 + u1) / 2 - .36, (u0 + u1) / 2 + .36, 1.02, 1.66) if kind == 'w' else None
            if win: opened.append(win)
            top = lambda u, b=burn, k=k: plate - max(0., nz(u * .9 + k * 5, W.a[2] + W.a[0], 2.) + b * .42 - .16) * 1.7
            off = lambda u, v, hole=hole, win=win: v > top(u) or bool(win and win[0] < u < win[1] and win[2] < v < win[3]) or any(math.hypot((u - a) * .8, v - b) < c * (1 + nz(u * 3, v * 3, a) * .9) for a, b, c in hole)
            soot = lambda u, v, hole=hole, win=win: float(np.clip(max(0, (v - 1.1) / 1.2) ** 1.6 * (.35 + burn) + nz(u * 1.1, v * .6, W.a[0]) * .5 + sum(math.exp(-((u - a) / .35) ** 2) * (v > b - .2) * .8 for a, b, c in hole) + (math.exp(-((u - (win[0] + win[1]) / 2) / .42) ** 2) * (.95 if v > win[3] - .1 else .25) if win else 0), 0, 1))
            self.side(0); self.slab(W, u0, u1, .40, P, lambda u, v: False, lambda u, v: float(np.clip(.12 + nz(u, v, 3.) * .6, 0, .7)))
            self.side(side); self.slab(W, u0, u1, P, plate - .02, off, soot); self.wattle(W, u0, u1, P, plate - .1, lambda u, v, f=off, w=win: f(u, v) and not (w and w[0] - .1 < u < w[1] + .1 and w[2] - .1 < v < w[3] + .1))
            if win:  # frame, a shutter on one hinge, one gone
                for a, b in (((win[0], win[2]), (win[1], win[2])), ((win[0], win[3]), (win[1], win[3])), ((win[0], win[2] - .06), (win[0], win[3] + .06)), ((win[1], win[2] - .06), (win[1], win[3] + .06))): self.beam(W.at(a[0], a[1], .03), W.at(b[0], b[1], .03), .10, .24, CHAR, mask=.7)
                s = r.choice((-1, 1)); e = win[0] if s < 0 else win[1]; t = r.uniform(.9, 1.9); q = np.array((math.cos(t) * s, 0, math.sin(t))) @ W.B
                for m in range(3): c = W.at(e, 1.33 + r.uniform(-.02, .02), .16) + q * (.07 + m * .125); self.block('oak', c, (.115, .66, .03), (q, UP, np.cross(q, UP)), np.array((.95, .8, .66)) * r.uniform(.8, 1.1), .008, .006, (r.random(), r.random()), mask=.45)
            if kind == 'x': self.beam(W.at(u0 + .1, .95, .06), W.at(u1 - .1, plate - .1, .06), .13, .13, CHAR, mask=.7)
            if kind == '/': self.beam(W.at(u1 - .1, .95, .06), W.at(u0 + .1, plate - .1, .06), .13, .13, CHAR, mask=.7)
        edges = sorted({round(e, 2) for u0, u1, _ in bays for e in (u0, u1)} | {round(e, 2) for a, b in free for e in (a, b)})
        for u in edges:  # posts: they stand on every side, so a lowered wall still says how high the house was
            fallen = any(a + .2 < u < b - .2 for a, b in free)
            if fallen: continue
            self.side(0); hh = P + .06; self.beam(W.at(u, .02, .01), W.at(u, hh, .01), .21, .24, (.9, .74, .60), mask=.35); self.side(side); self.beam(W.at(u, hh, .01), W.at(u + r.normal(0, .015), plate + r.uniform(-.02, .05), .01), .20, .22, (.85, .7, .58), mask=.72)
        for u0, u1, kind in bays:  # the parapet's rail, and what is left of the top plate
            if any(a <= (u0 + u1) / 2 <= b for a, b in free): continue
            self.side(0); self.beam(W.at(u0 - .04, P + r.uniform(.0, .03), 0), W.at(u1 + .04, P + r.uniform(.0, .03), 0), .27, .11, (.95, .78, .62), mask=.4)
            if r.random() > burn * .45: self.side(side); self.beam(W.at(u0 - .1, plate + r.uniform(-.03, .03), 0), W.at(u1 + .1, plate + r.uniform(-.05, .03), 0), .20, .18, CHAR, mask=.8)
        for a, b, kind in gaps:  # a doorway keeps its lintel and its sill
            if kind == 'door': self.side(side); self.beam(W.at(a - .1, 1.84, 0), W.at(b + .1, 1.84, 0), .24, .16, CHAR, mask=.75); self.side(0); self.block('ashlar', W.at((a + b) / 2, -.03, .1), (b - a - .1, .16, .95), W.B, (.95, .92, .86), .035, .02, mask=.2)
        self.side(0); return opened

    # ---------------------------------------------------------------- floor
    def boards(self, x0, z0, x1, z1, burnt=(), ragged=()):
        r = self.rnd; z = z0
        while z < z1 - .05:
            w = min(r.uniform(.25, .36), z1 - z); x = x0 - r.uniform(0, 1.2)
            while x < x1:
                l = r.uniform(1.3, 3.1); a, b = max(x, x0), min(x + l, x1); x += l
                for (c, d, e) in ragged:  # where the wall has gone the boards end anyhow
                    if a < d and b > c and z < e + r.uniform(-.5, .7): a = b
                if b - a < .15: continue
                m = (a + b) / 2, z + w / 2; k = max([0.] + [math.exp(-((m[0] - bx) ** 2 + (m[1] - bz) ** 2) / br ** 2) for bx, bz, br in burnt]); t = r.uniform(.72, 1.18)
                self.block('deck', (m[0], FLOOR - .035 + r.uniform(-.008, .008), m[1]), (b - a - .012, .07, w - .014), np.eye(3), np.array((1.26, .98, .75)) * t, .008, .004, (r.random(), r.random()), mask=float(np.clip(k * 1.2 + nz(m[0] * .5, m[1] * .5, 7.) * .5, 0, .96)))
            z += w

    # ---------------------------------------------------------------- roof
    def roof(self, x0, x1, eaves, ridge, top, plate, rafters, thatched, fringe, purlins=()):
        """`eaves` (north, south) and `ridge` in z; heights over the floor. `rafters`: (x, how much of the north one is left, of the south one).
        `thatched`: (x0, x1, share of the slope from the eave up) still covered. `fringe`: what burns along the ridge."""
        r = self.rnd; Y = FLOOR; R = lambda x: Y + top - .10 * math.sin((x - x0) / (x1 - x0) * math.pi) + .03 * math.sin(x * 2.1)
        ends = [x0 - .75, *np.linspace(x0, x1, 4)[1:-1], x1 + .75]
        for a, b in zip(ends, ends[1:]): self.beam((a - .1, R(a), ridge), (b + .1, R(b), ridge), .22, .26, CHAR, mask=.92)
        def slope(s, x, t, lift=0.):  # t: 0 at the ridge, 1 at the wall plate
            e = eaves[s]; up = np.array((0, abs(e - ridge), (top - plate) * (1 if e > ridge else -1))); up = up / np.linalg.norm(up); return np.array((x, Y + top + (plate - top) * t - .1 * (1 - t) * math.sin((x - x0) / (x1 - x0) * math.pi), ridge + (e - ridge) * t)) + up * lift
        for x, *left in rafters:
            for s in (0, 1):
                if left[s] <= 0: continue
                j = r.normal(0, .05); a, b = slope(s, x, -.02), slope(s, x + j, min(1.1, left[s] * 1.1)); self.beam(a, b, .16, .19, CHAR, mask=.80 if left[s] >= 1 else .93)
        for s, x_0, x_1, t in purlins: self.beam(slope(s, x_0, t, .12), slope(s, x_1, t + r.normal(0, .01), .12), .07, .05, CHAR, bevel=.006, mask=.88)
        for a, b, ragged in thatched:
            for s in (0, 1): self.thatch(slope, s, a, b, ragged, abs(eaves[s] - ridge), top - plate)
        for a, b, deep in fringe:
            for s in (0, 1): self.thatch(slope, s, a, b, 0, abs(eaves[s] - ridge), top - plate, deep)
            for x in np.arange(a, b, .13): self.wisp((x, R(x) + .16, ridge), np.array((r.normal(0, .3), .0, r.choice((-1, 1)))), .5, .12, UP, .9)

    def straws(self, P, D, l, burnt, w=.018, sag=.35, tone=1.):
        """Loose straws from each of `P` along `D`, bending down under their own weight: one bent sliver each."""
        r = self.rnd; P, D = np.asarray(P, float).reshape(-1, 3), unit(np.asarray(D, float).reshape(-1, 3)); n = len(P)
        if not n: return
        l = (np.broadcast_to(l, n) * r.uniform(.7, 1.25, n))[:, None]; S = unit(np.cross(D, unit(r.normal(0, .5, (n, 3)) + UP))) * w / 2; M = P + D * l * .55 - UP * sag * l * .18; E = P + D * l - UP * sag * l * .62
        V = np.stack([P - S, P + S, M - S * .9, M + S * .9, E], 1); N = unit(np.cross(S, D)); N *= np.where(N[:, 1:2] < 0, -1, 1); i = np.arange(n)[:, None] * 5; o = r.random((n, 2)); z = SIZE['straw']
        UV = np.stack([np.column_stack([o[:, 0] + a, o[:, 1] - b * l[:, 0] / z]) for a, b in ((0, 0), (w / z, 0), (0, .55), (w / z, .55), (w / z / 2, 1))], 1)
        self.add('straw', V.reshape(-1, 3), np.repeat(unit(N * .6 + UP * .5), 5, 0), np.concatenate([i + (0, 1, 3), i + (0, 3, 2), i + (2, 3, 4)]), np.repeat(STRAW * tone * r.uniform(.62, 1.25, (n, 1)), 5, 0), UV.reshape(-1, 2), mask=np.clip(np.repeat(np.broadcast_to(burnt, n) + r.uniform(-.12, .12, n), 5), 0, 1))

    def wisp(self, at, way, l, w, up, burnt, **kw):
        """A handful of straw."""
        r = self.rnd; n = 22; a = unit(np.cross(way, up)); self.straws(np.asarray(at, float) + a * r.uniform(-w, w, (n, 1)) + r.normal(0, .025, (n, 3)), unit(way) + r.normal(0, .16, (n, 3)), l, burnt)

    def thatch(self, slope, s, x0, x1, ragged, run, rise, deep=None):
        """A coat of straw from eave to ridge, its courses each over the last. `ragged` > 0: the fire has eaten the right edge, < 0 the left. `deep`: only what hangs on near the ridge."""
        r = self.rnd; L = math.hypot(run, rise); out = .42; A, B = slope(s, (x0 + x1) / 2, 0.), slope(s, (x0 + x1) / 2, 1.); down = unit(B - A); up = unit(slope(s, x0, .5, 1.) - slope(s, x0, .5)); X = np.array((1., 0, 0)); H = L + out; mid = (x0 + x1) / 2
        step = lambda v: .03 * (1 - (np.asarray(v) / .52) % 1)  # the butt end of each course stands proud of the next
        at = lambda u, v, w: A + np.multiply.outer(H - np.asarray(v), down) + np.multiply.outer(np.asarray(u) - mid, X) + (np.asarray(w) + .20 + step(v) + .05 * np.sin(np.asarray(u) * 1.7 + s) * np.sin(np.asarray(v) * 1.3))[..., None] * up
        far = lambda u, v: (x1 - u if ragged > 0 else u - x0) - .45 - nz(v * .9, 3. + s, 1.) * 1.5 - nz(v * 4., u * 2., 7.) * .35 if ragged else 9.  # how far the fire still is
        left = lambda u, v: nz(u * 1.1, v * 1.3, 5. + s, o=4) * 1.5 + (v - H + deep) / deep - .05  # what hangs on along the ridge
        keep = (lambda u, v: far(u, v) > 0 and not (far(u, v) < 1.4 and nz(u * 2.6, v * 2.6, 3.) > .22)) if deep is None else (lambda u, v: left(u, v) > .35)
        soot = (lambda u, v: float(np.clip(math.exp(-max(0., far(u, v)) / .42) * 1.1 + .75 * math.exp(-max(0., H - v) / .55) + nz(u * .8, v * .6, 4.) * .5 + .04, 0, 1))) if deep is None else (lambda u, v: float(np.clip(.80 + nz(u * 2, v * 2, 4.) * .5, 0, 1)))
        self.tint = STRAW; lo = 0. if deep is None else H - deep; self.sheet(at, up, x0, x1, lo, H + .04, 'straw', 0., .20 if deep is None else .12, keep, soot=soot, step=.062, flip=s == 0, wave=.05)
        self.sheet(lambda u, v, w: at(u, v, -.20 - .3 * np.asarray(w)), -up, x0, x1, lo, H + .04, 'straw', 0., .02, keep, soot=lambda u, v: max(.6, soot(u, v)), tone=.5, step=.12, flip=s == 1); self.tint = (1., 1., 1.)
        def strew(n, us, vs, way, l, lift, burnt=None, only=lambda a, b: True, **kw):  # straws that have worked loose, where there is a coat to come out of
            u, v = r.uniform(*us, int(n)), r.uniform(*vs, int(n)); on = np.array([keep(a, b) and only(a, b) for a, b in zip(u, v)], bool); u, v = u[on], v[on]
            if len(u): self.straws(at(u, v, np.full(len(u), lift)), way + r.normal(0, .16, (len(u), 3)), l, np.array([soot(a, b) for a, b in zip(u, v)]) if burnt is None else burnt, **kw)
        W_ = x1 - x0
        if deep is None:
            strew(W_ * 260, (x0, x1), (.0, .22), down * .9 - UP * .25, .34, .0); strew(W_ * 130, (x0, x1), (.0, .10), down * .7 - UP * .55, .30, -.10); strew(W_ * H * 60, (x0, x1), (.1, H), down + up * .16, .34, .05, sag=.15)
            for k in range(1, int(H / .52) + 1): strew(W_ * 60, (x0, x1), (k * .52 - .03, k * .52 + .05), down + up * .05, .22, .05)
            strew(W_ * H * 130, (x0, x1), (.05, H), down, .20, -.01, only=lambda a, b: not keep(a, b - .10))
            e = np.array([(u, v) for v in np.linspace(0, H, 420) for u in [next((q for q in (np.linspace(x1, x0, 90) if ragged > 0 else np.linspace(x0, x1, 90)) if far(q, v) > 0), None)] if u is not None]); q = 1 if ragged > 0 else -1
            for lift in (-.12, .0): self.straws(at(e[:, 0], e[:, 1], np.full(len(e), lift)) + r.normal(0, .02, (len(e), 3)), X * q * .8 + down * .5 + r.normal(0, .35, (len(e), 3)), .24, .95)
            for g in (x0, x1): strew(H * 60, (g - .02, g + .02) if g == x0 else (g - .06, g), (0, H), down + X * (.5 if g == x1 else -.5), .26, -.05)
        else: strew(W_ * deep * 420, (x0, x1), (H - deep, H), down - UP * .2, .34, -.02, .9)

    def gable(self, W, side, plate, ridge_u, top, gone=.3):
        """Boards from the plate up to the roof, scorched, some of them missing."""
        self.side(side); u = .05
        while u < W.L - .05:
            w = self.rnd.uniform(.20, .30); m = u + w / 2; h = plate + (top - plate) * (1 - abs(m - ridge_u) / (ridge_u if m < ridge_u else W.L - ridge_u))
            if self.rnd.random() > gone and h > plate + .2: hh = h - self.rnd.random() ** 3 * .8 * (h - plate); self.beam(W.at(m, plate + .02, .02), W.at(m + self.rnd.normal(0, .02), hh, .02), w - .02, .045, np.array((.95, .8, .66)) * self.rnd.uniform(.8, 1.1), mask=float(np.clip(.35 + (hh - plate) * .3, 0, 1)))
            u += w
        self.side(0)

    # ---------------------------------------------------------------- inside
    def debris(self, items):
        for a, b, w in items: self.beam((a[0], FLOOR + a[1], a[2]), (b[0], FLOOR + b[1], b[2]), w, w * 1.15, CHAR, mask=.95, rough=.02)

    def shelf(self, at, w=.95, h=1.85, d=.34, face=(0, 0, 1), full=.8):
        """A case of oak with its books, some gone to the floor."""
        f = np.array(face, float); a = np.cross(UP, f); B = np.array((a, UP, f)); r = self.rnd; at = np.array((at[0], FLOOR, at[1])); p = lambda x, y, z: at + a * x + UP * y + f * z; wood = np.array((1.25, 1., .8))
        for x in (-w / 2, w / 2): self.block('oak', p(x, h / 2, 0), (.05, h, d), B, wood, .008, .004, r.random(2), mask=.25)
        self.block('oak', p(0, h / 2, -d / 2 + .02), (w, h, .03), B, wood * .6, .006, 0, r.random(2), mask=.4)
        for i in range(5):
            y = .06 + i * (h - .1) / 4; self.block('oak', p(0, y, 0), (w, .04, d), B, wood, .008, .004, r.random(2), mask=.2)
            if i == 4: continue
            x = -w / 2 + .05
            while x < w / 2 - .06:
                t, k = r.uniform(.035, .07), r.uniform(.22, .33)
                if r.random() < full: lean = r.normal(0, .05); q = np.array((math.cos(lean), math.sin(lean), 0)) @ B; self.block('leather', p(x + t / 2, y + .02 + k / 2, .02), (t * .92, k, d * .62), (q, np.cross(f, q), f), np.array([(.95, .42, .32), (.42, .52, .42), (.44, .48, .60), (1.0, .78, .48), (.70, .52, .40), (1.35, 1.2, .95)][r.integers(6)]) * r.uniform(.6, 1.15), .006, .002)
                x += t

    def rug(self, x0, z0, x1, z1, t=.068):
        """A woven rug, knot by knot: a border, a key along it and stepped lozenges, burnt through here and there."""
        n, m = round((x1 - x0) / t), round((z1 - z0) / t); I, J = np.meshgrid(np.arange(n), np.arange(m)); u, v = np.minimum(I, n - 1 - I), np.minimum(J, m - 1 - J); d = np.minimum(u, v); red, dark, ochre, blue, cream = np.array(((.34, .040, .026), (.10, .018, .014), (.42, .23, .08), (.07, .085, .13), (.52, .42, .30)))
        a, b = np.abs((I - n // 2 + 6) % 13 - 6), np.abs(J - m // 2) * 1; k = np.abs(a) + np.abs((b + 6) % 13 - 6); c = np.empty((m, n, 3)); c[:] = red; c[k == 6] = ochre; c[(k > 1) & (k < 4)] = blue; c[k == 0] = cream; c[k > 10] = dark
        c[d < 7] = dark; c[(d > 1) & (d < 6) & ((I + J) % 6 < 3)] = ochre; c[(d == 1) | (d == 6)] = red; c[d == 0] = cream * .7; c *= self.rnd.uniform(.72, 1.12, (m, n, 1)) * (1 + .25 * np.sin(J * 1.7 + np.sin(J * .37) * 3)[..., None] * .4)
        X, Z = x0 + np.arange(n + 1) * t, z0 + np.arange(m + 1) * t; P = np.stack([np.broadcast_to(X, (m + 1, n + 1)), np.array([[FLOOR + .022 + max(0, nz(a * 1.4, b * 1.4, 2.)) * .07 for a in X] for b in Z]), np.broadcast_to(Z[:, None], (m + 1, n + 1))], -1)
        burnt = np.array([[nz(a * .8, b * .8, 8.) * 1.9 + nz(a * 4, b * 4, 1.) * .3 - .30 for a in X[:-1]] for b in Z[:-1]]); on = burnt < .62; Q = np.stack([P[:-1, :-1], P[1:, :-1], P[1:, 1:], P[:-1, 1:]], 2)[on]; self.faces('cloth', Q, c[on], mask=np.repeat(np.clip(burnt[on], 0, 1), 4))
        for x, s in ((x0, -1), (x1, 1)):
            for z in np.arange(z0 + .03, z1, .045): self.straws([(x, FLOOR + .03, z)], [(s, 0, self.rnd.normal(0, .3))], .10, .2, w=.022, sag=0.)

    def chimney(self, x0, z0, x1, z1, h):
        """Field stone with squared corners, its hearth to the south under a stone lintel, the top fallen in."""
        r = self.rnd; hx, zm = (x0 + x1) / 2, (z0 + z1) / 2; self.tint = FIELD; sho = 1.42
        self.block('ashlar', (hx, FLOOR + h * .44, zm - .08), (x1 - x0 - .62, h * .86, z1 - z0 - .66), col=(.12, .105, .095), bevel=.02)
        for y0, y1, inn in ((-.10, sho, 0.), (sho, h, .22)):
            C = [(x0 + inn, z1 - inn * .5), (x1 - inn, z1 - inn * .5), (x1 - inn, z0 + inn * .5), (x0 + inn, z0 + inn * .5)]
            for k in range(4):
                W = Wall(C[k], C[(k + 1) % 4]); south = k == 0; low = lambda u: h - .42 - nz(u * 1.2 + k * 3, 4., 2.) * .9
                self.sheet(W.at, W.n, 0, W.L, y0, y1, 'rubble', 0., .26, (lambda u, v: v < low(u) and not (south and abs(u - W.L / 2) < .47 and v < .92)), soot=lambda u, v: float(np.clip((v / h) ** 2 * .7 + nz(u + k * 9, v, 2.) * .4 + (.95 * math.exp(-((u - W.L / 2) / .5) ** 2 - max(0, v - .9) / .45) if south else 0), 0, .95)))
                y, n = y0, 0
                while y < min(y1, low(0.)) - .1: q = r.uniform(.20, .28); a, b = ((.40, .26) if (n + k) % 2 else (.26, .40)); self.block('ashlar', W.at(a / 2 - .04, y + q / 2, -b / 2 + .045), (a, q - .012, b), W.B, FIELD * r.uniform(.8, 1.15), .035, .014, mask=float(np.clip(.1 + (y / h) ** 2 * .6, 0, .7))); y += q; n += 1
        for W, l in ((Wall((x0, z1), (x1, z1)), x1 - x0), (Wall((x1, z0), (x0, z0)), x1 - x0), (Wall((x1, z1), (x1, z0)), z1 - z0), (Wall((x0, z0), (x0, z1)), z1 - z0)):  # the shoulder's weatherings
            u = 0.
            while u < l - .05: q = min(r.uniform(.3, .6), l - u); self.block('ashlar', W.at(u + q / 2, sho + .03, -.13), (q - .014, .11, .36), W.B, FIELD * r.uniform(.85, 1.1), .04, .014, mask=.35); u += q
        for s in (-1, 1): self.block('ashlar', (hx + s * .60, FLOOR + .46, z1 + .03), (.26, .94, .30), None, FIELD * r.uniform(.85, 1.05), .04, .016, mask=.45)
        self.block('ashlar', (hx, FLOOR + 1.06, z1 + .05), (1.62, .27, .36), None, FIELD * .95, .05, .018, mask=.55); self.beam((x0 - .10, FLOOR + 1.27, z1 + .10), (x1 + .10, FLOOR + 1.27, z1 + .10), .42, .10, (.95, .72, .52), mask=.3)
        self.block('ashlar', (hx, FLOOR + .05, z1 + .26), (1.7, .11, .66), None, FIELD * .85, .045, .014, mask=.45); self.block('ashlar', (hx, FLOOR + .42, z1 - .46), (.92, .86, .08), col=(.10, .09, .08)); self.tint = (1., 1., 1.)
        for i in range(4): self.rod((hx - .26 + i * .1, FLOOR + .15, z1 - .28 + .03 * i), (hx + .2 - i * .06, FLOOR + .24 + .03 * i, z1 - .06), .045, CHAR, 'oak', mask=1.)
        for i in range(9): self.rock('ashlar', (r.uniform(x0 + .3, x1 - .3), FLOOR + h - .50 + r.uniform(-.1, .1), r.uniform(z0 + .25, z1 - .3)), r.uniform((.2, .14, .2), (.42, .28, .38)), i + 60, (9, 7), .2, FIELD * r.uniform(.5, .9), mask=.6)

    def fallen(self, x0, z0, x1, z1, n, burnt=.75, y=FLOOR):
        """What has come down from the roof: straws and lumps of lime over a floor."""
        r = self.rnd; c = r.uniform((x0, z0), (x1, z1), (max(2, n // 45), 2)); at = c[r.integers(len(c), size=n)] + r.normal(0, .32, (n, 2)); ok = (at[:, 0] > x0) & (at[:, 0] < x1) & (at[:, 1] > z0) & (at[:, 1] < z1); at = at[ok]; m = len(at); a = r.uniform(0, 6.283, m)
        self.straws(np.column_stack([at[:, 0], y + r.uniform(.006, .05, m), at[:, 1]]), np.column_stack([np.cos(a), r.uniform(-.02, .12, m), np.sin(a)]), .30, burnt, sag=.05, tone=.8)
        for i in range(n // 26): p = r.uniform((x0, z0), (x1, z1)); s = r.uniform(.05, .20); self.rock('adobe' if i % 3 else 'ashlar', (p[0], y + s * .16, p[1]), (s, s * .5, s * r.uniform(.7, 1.1)), i, (7, 5), .2, np.array((.95, .86, .74)) * r.uniform(.5, 1.), mask=.4)


def leaf(h, W, u0, u1, high, col=(1.0, .82, .66)):
    """A door leaf of upright boards, its ledges and straps, in the plane of the wall."""
    r = h.rnd; n = 4; w = (u1 - u0) / n
    for i in range(n): h.block('oak', W.at(u0 + (i + .5) * w, high / 2 + .03, 0), (w - .012, high + r.uniform(-.03, .02), .06), W.B, np.array(col) * r.uniform(.82, 1.12), .01, .004, r.random(2), mask=.35)
    for v in (.32, high - .28):
        h.block('oak', W.at((u0 + u1) / 2, v, -.05), (u1 - u0 - .06, .13, .045), W.B, np.array(col) * .85, .01, .004, r.random(2), mask=.3); h.block('iron', W.at((u0 + u1) / 2, v, .04), (u1 - u0 - .10, .05, .018), W.B, (.8, .8, .8), .004)
    h.ring('iron', W.at(u1 - .12, high * .52, .06), .06, .012, .8, W.n)


def cottage(h):
    """The Cabaña: cells x4-13, y5-10; its north side has fallen in."""
    h.house = 0; pl, top, zr = 1.95, 3.75, 6.9; x0, x1, zn, zs = 3.5, 14.5, 4.5, 11.5
    S = Wall((x0, zs), (x1, zs)); E = Wall((x1, zs), (x1, zn)); N = Wall((x1, zn), (x0, zn)); O = Wall((x0, zn), (x0, zs)); w = []
    h.wall(S, 3, pl, [(.12, 1.5, ' '), (3.5, 5.2, 'w'), (5.2, 6.9, '/'), (6.9, 8.6, 'w'), (8.6, 10.88, ' ')], [(1.5, 3.5, 'door')], .45); h.wall(E, 2, pl, [(.12, 1.8, 'x'), (1.8, 3.5, 'w'), (3.5, 5.2, ' '), (5.2, 6.88, ' ')], burn=.55)
    h.wall(N, 1, pl, [(.12, 1.3, ' '), (1.3, 3.0, ' '), (8.0, 9.4, ' '), (9.4, 10.88, ' ')], [(3.0, 8.0, 'fallen')], .9); h.wall(O, 4, pl, [(.12, 1.8, ' '), (1.8, 3.6, 'w'), (3.6, 5.3, ' '), (5.3, 6.88, '/')], burn=.35)
    h.gable(E, 2, pl, zs - zr, top, .35); h.gable(O, 4, pl, zr - zn, top, .25)
    h.boards(4, 4.7, 14.2, 11.25, burnt=((12.4, 9.8, 1.5), (6.1, 7.2, 1.1), (9., 5.2, 1.6)), ragged=((6., 11., 5.2),))
    h.roof(x0, x1, (zn, zs), zr, top, pl, [(4.0, .9, 1), (5.2, .35, 1), (6.5, .5, .55), (7.8, 0, 1), (9.1, .3, .4), (10.3, .6, 1), (11.5, 1, .9), (12.6, 1, 1), (13.8, 1, 1), (14.6, 1, 1)], [(11.9, 15.0, -1)], [(3.2, 5.2, .7), (5.6, 8.4, .5), (8.8, 11.8, .8)], [(1, 4.0, 7.8, .45), (1, 9.8, 12.4, .3), (1, 10.2, 12.4, .72), (0, 9.8, 12.2, .5)])
    h.debris([((5.6, .06, 9.9), (6.7, .3, 8.6), .15), ((8.3, .07, 6.3), (9.7, .07, 5.6), .15), ((8.6, .06, 9.4), (10.1, .07, 10.2), .14), ((8.9, .07, 10.2), (9.9, .22, 9.1), .13), ((6.4, .05, 5.0), (7.9, .9, 4.1), .16), ((9.6, .04, 4.2), (10.6, .6, 5.1), .15), ((11.4, .07, 8.0), (12.3, .07, 8.6), .12)])
    h.shelf((11.6, 4.92), face=(0, 0, 1)); h.rug(7.3, 7.1, 10.1, 9.0)
    for i in range(26): a = h.rnd.uniform(5.8, 11.4), h.rnd.uniform(2.9, 4.9); h.rock('ashlar' if i % 3 else 'adobe', (a[0], 3.0 + h.rnd.uniform(0, .05), a[1]), np.array((1, .7, 1)) * h.rnd.uniform(.14, .42), i, (10, 7), col=np.array((1.1, 1., .9)) * h.rnd.uniform(.7, 1.1), mask=.3)
    h.fires += [[x, FLOOR + top + .1, zr, s] for x, s in ((4., 1.0), (5.1, 1.35), (6.3, 1.5), (7.4, 1.25), (8.5, 1.6), (9.6, 1.4), (10.8, 1.15), (11.9, .9))] + [[13.7, FLOOR + pl, 4.7, 1.2], [12.6, FLOOR + pl, 4.6, .9], [14.4, FLOOR + 2.6, 6.2, .9], [4.4, FLOOR + pl, 4.6, 1.1], [3.6, FLOOR + 1.3, 6.3, .8], [13.2, FLOOR, 10.4, 1.15], [12.7, FLOOR, 9.6, .7], [5.5, FLOOR, 7.2, .75], [14.6, FLOOR + 1.3, 8.8, .7]]
    h.glow += [[4.8, FLOOR + 3.6, 6.6, 20.], [8.4, FLOOR + 3.7, 6.6, 24.], [12.6, FLOOR + 2.4, 5.4, 16.], [13.0, FLOOR + .8, 10.1, 7.], [5.5, FLOOR + .7, 7.2, 4.5]]
    h.fallen(4.2, 5., 11.6, 11.2, 420); h.fallen(6., 3.2, 11.2, 4.9, 260, y=3.)
    h.smoke += [[6.5, FLOOR + top + .8, zr, 1.3], [10., FLOOR + top + .8, zr, 1.4], [13.6, FLOOR + 2.8, 5., 1.]]


def house(h):
    """The Casa: cells x31-42, y4-11, a hearth in the middle, a back door."""
    h.house = 1; pl, top, zr = 1.95, 4.05, 6.35; x0, x1, zn, zs = 30.5, 43.5, 3.5, 12.5
    S = Wall((x0, zs), (x1, zs)); E = Wall((x1, zs), (x1, zn)); N = Wall((x1, zn), (x0, zn)); O = Wall((x0, zn), (x0, zs))
    h.wall(S, 3, pl, [(.12, 2.5, 'w'), (4.5, 6.2, ' '), (6.2, 7.9, 'w'), (7.9, 9.6, '/'), (9.6, 11.3, 'w'), (11.3, 12.88, ' ')], [(2.5, 4.5, 'door')], .4); h.wall(E, 2, pl, [(.12, 1.9, ' '), (1.9, 3.7, 'w'), (3.7, 5.4, 'x'), (5.4, 7.1, 'w'), (7.1, 8.88, ' ')], burn=.65)
    h.wall(N, 1, pl, [(.12, 1.8, '/'), (1.8, 3.5, ' '), (5.5, 7.2, 'w'), (7.2, 9.0, ' '), (9.0, 10.8, 'w'), (10.8, 12.88, 'x')], [(3.5, 5.5, 'door')], .55); h.wall(O, 4, pl, [(.12, 1.9, 'x'), (1.9, 3.7, ' '), (3.7, 5.5, 'w'), (5.5, 7.2, ' '), (7.2, 8.88, '/')], burn=.25)
    h.gable(E, 2, pl, zs - zr, top, .5); h.gable(O, 4, pl, zr - zn, top, .15)
    h.boards(31, 3.72, 43.2, 12.25, burnt=((41., 9.6, 1.7), (39.2, 9.4, 1.0), (35.4, 10.4, 1.), (42.2, 6., 1.4)))
    h.roof(x0, x1, (zn, zs), zr, top, pl, [(30.4, 1, 1), (31.5, 1, 1), (32.6, 1, 1), (33.8, 1, 1), (35.2, .8, 1), (36.7, .4, .22), (38.1, .3, .5), (39.4, .9, 1), (40.7, .4, .62), (42., .5, 1), (43.3, .8, .8)], [(29.9, 33.3, 1)], [(33.2, 35.6, .8), (36.2, 38.6, .55), (39.2, 41.2, .75), (41.8, 44., .5)], [(1, 32.9, 36.0, .35), (1, 32.9, 35.4, .7), (1, 39.0, 42.4, .5), (0, 33., 39.2, .55), (0, 38.6, 41.8, .3)])
    h.chimney(36.05, 6.95, 37.95, 8.05, 3.0)
    for x in (34.5, 35.55, 36.6): h.shelf((x, 4.1), face=(0, 0, 1))
    h.rug(38.8, 6.2, 41.4, 8.4)
    h.debris([((39.0, .07, 5.2), (40.6, .07, 5.6), .16), ((38.6, .07, 8.9), (38.9, .07, 10.0), .15), ((40.3, .07, 9.6), (41.6, .4, 10.6), .15), ((34.8, .07, 9.2), (36.1, .07, 9.9), .14), ((41.2, .07, 6.4), (42.3, .8, 7.3), .16), ((38.4, .06, 4.9), (39.0, .07, 4.1), .13)])
    h.fires += [[x, FLOOR + top + .1, zr, s] for x, s in ((33.6, 1.0), (34.7, 1.3), (35.8, 1.55), (37., 1.35), (38.2, 1.7), (39.3, 1.5), (40.4, 1.75), (41.5, 1.45), (42.6, 1.5), (43.7, 1.1))] + [[42.4, FLOOR + pl, 3.6, 1.2], [40.4, FLOOR + pl, 3.6, .95], [43.5, FLOOR + 2.2, 5.6, 1.25], [43.5, FLOOR + 1.9, 8., 1.0], [32.6, FLOOR + 1.3, 3.5, .7], [30.4, FLOOR + 1.3, 8.1, .75], [41.2, FLOOR, 9.9, 1.2], [42., FLOOR, 9., .8], [39.1, FLOOR, 9.5, .8], [35.4, FLOOR, 10.4, .75], [37., FLOOR + .12, 7.86, .5]]
    h.glow += [[34.4, FLOOR + 3.9, 6.2, 20.], [38., FLOOR + 4., 6.2, 28.], [42.2, FLOOR + 3.4, 6., 26.], [41.3, FLOOR + .9, 9.7, 9.], [35.4, FLOOR + .7, 10.4, 4.5], [37., FLOOR + .45, 8.5, 3.5]]
    h.fallen(33.6, 4.2, 43., 12.1, 620)
    h.smoke += [[35., FLOOR + top + .8, zr, 1.4], [38.6, FLOOR + top + .8, zr, 1.6], [42., FLOOR + top + .6, zr, 1.5]]



# the hovels that went first: x, z, turn, level of the ground, seed, how much roof is left. Must match `lie` and `taken` of cruce_1 in woodland/dress.ts
HOVELS = ((11.7, 15.1, .30, 3, 61, .45), (41.3, 19.3, -.35, 2.5, 67, .0), (.5, 16.2, -.5, 3, 71, .35), (-1.5, 26.6, .42, 1.5, 73, .0))


def hovel(h, x, z, a, level, seed, left):
    """A one-room hut of posts, hurdles and straw, burnt out: built square at the origin, then turned and set on the land."""
    g = Home(seed); g.fine = h.fine; r = g.rnd; w, d, pl, top = 3.9, 3.0, 1.50, 2.75; x0, x1, zn, zs = -w / 2, w / 2, -d / 2, d / 2; b = 1.2 if not left else .75
    S = Wall((x0, zs), (x1, zs)); E = Wall((x1, zs), (x1, zn)); N = Wall((x1, zn), (x0, zn)); O = Wall((x0, zn), (x0, zs))
    g.block('ashlar', (0, FLOOR - .74, 0), (w - .1, 1.6, d - .1), col=(.30, .27, .24), bevel=.08, rough=.03, mask=.75)
    g.wall(S, 3, pl, [(.12, 1.25, ' '), (2.15, 3.78, 'w')], [(1.25, 2.15, 'door')], b); g.wall(E, 2, pl, [(.12, 1.5, '/'), (1.5, 2.88, ' ')], burn=b); g.wall(N, 1, pl, [(.12, 1.3, ' '), (2.7, 3.78, ' ')], [(1.3, 2.7, 'fallen')], b); g.wall(O, 4, pl, [(.12, 1.5, ' '), (1.5, 2.88, 'x')], burn=b)
    k = [r.uniform(.25, 1.) if r.random() < .75 else 0 for _ in range(14)]; X = np.linspace(x0 + .1, x1 - .1, 7); held = lambda q: left and q < x0 + w * left + .2
    g.roof(x0, x1, (zn, zs), 0., top, pl, [(q, 1 if held(q) else k[i], 1 if held(q) else k[i + 7]) for i, q in enumerate(X)], [(x0 - .45, x0 + w * left, 1)] if left else [], [(x0 + w * left - .1, x0 + w * left + 1.0, .55)] if left else [(x0 + .3, x0 + 1.3, .4)], [(s, x0 - .1, x0 + w * (left or .3), t) for s in (0, 1) for t in (.4, .8)])
    for _ in range(7): p, q = r.uniform((-1.5, -1.1), (1.5, 1.1)), r.uniform(0, 2 * math.pi); e = p + np.array((math.cos(q), math.sin(q))) * r.uniform(.6, 1.3); g.debris([((p[0], .05, p[1]), (e[0], .06 + (r.random() < .35) * r.uniform(.3, .8), e[1]), r.uniform(.10, .15))])
    for i in range(16): p = r.uniform((-1.7, -1.3), (1.7, 1.3)); g.rock('adobe' if i % 2 else 'ashlar', (p[0], FLOOR, p[1]), np.array((1, .5, 1)) * r.uniform(.12, .36), i, (9, 6), col=np.array((.8, .74, .68)) * r.uniform(.5, 1.), mask=.6)
    for i in range(14): q = r.uniform(0, 2 * math.pi); g.rock('ashlar', ((w / 2 + r.uniform(.2, .8)) * math.cos(q), FLOOR - .06, (d / 2 + r.uniform(.3, .9)) * math.sin(q)), np.array((1, .7, 1)) * r.uniform(.12, .34), i + 30, (9, 6), col=np.array((1., .95, .88)) * r.uniform(.6, 1.), mask=.35)
    c, s = math.cos(a), math.sin(a); R = np.array(((c, 0, s), (0, 1, 0), (-s, 0, c))); at = lambda q: (np.asarray(q, float) - (0, FLOOR, 0)) @ R + (x, 0, z)
    for slot, ps in g.parts.items():
        for P, N_, T, C, _, U in ps: h.parts.setdefault(slot, []).append((at(P).astype(F), (N_ @ R).astype(F), T, C, np.tile(np.array((x, z, -1), F), (len(P), 1)), U))
    f = lambda u, v, w_: (at((u, FLOOR + v, w_)) + UP * level * .5).round(2).tolist()
    h.fires += [[*f(*q), s_] for *q, s_ in ((x0 + w * left + .3, top, 0, 1.15), (x0 + w * left + 1.2, top - .1, 0, .9), (x1 - .1, pl, zn + .4, .75), (.7, .05, .4, .8), (-.9, .05, -.6, .55))]; h.glow += [[*f(.3, 1.5, .1), 15.]]; h.smoke += [[*f(.2, top + .5, 0), 1.2]]


def steps(h):
    """Up from the road to the cottage's door; the fires of the camp and of the crag's crown."""
    h.fires += [[23.6, 5.25, 3.5, 1.5], [38.55, 2.8, 32.55, 1.3]]; h.glow += [[23.6, 6.9, 3.9, 9.], [38.5, 3.4, 32.4, 11.]]
    for i, (x, z) in enumerate(((5.0, 12.3), (6.1, 12.6), (5.2, 13.3), (6.6, 13.6), (5.9, 14.4))): h.block('ashlar', (x + .5, 2.87 - (z - 12.3) * .40, z), (1.25, .17, .62), None, FIELD * h.rnd.uniform(.85, 1.1), .05, .03, mask=.15)


def crag(h, step=.085):
    """The bare crag between the houses: slabs, joints and beds of real stone, no higher than a figure's sole."""
    X, Z = np.meshgrid(np.arange(13.4, 30.6, step), np.arange(2.6, 19.4, step)); bed = np.array([[PLAN['ground'][b][a] == 'r' and not (20 <= a <= 27 and 4 <= b <= 7) for a in range(45)] for b in range(36)], float); k = bed[Z.astype(int), X.astype(int)]
    for ax in (0, 1):
        for _ in range(26): k = (np.roll(k, 1, ax) + k + np.roll(k, -1, ax)) / 3
    D, C = relief(X * .8, Z * .8, 77, 1.); low = D.copy()
    for ax in (0, 1):
        for _ in range(40): low = (np.roll(low, 1, ax) + low + np.roll(low, -1, ax)) / 3
    P0 = np.stack([X, X * 0, Z], -1); S = SIZE['slab']; a, b, t = scans.height('rock_face_03'), scans.height('mossy_rock'), np.clip(fuzz(np.stack([X, X * 0, Z], -1), .33, 13, 3) * 2.4 + .5, 0, 1); own = (look(a, X / S, Z / S) * (1 - t) + look(b, (X * .8 + Z * .6) / 5.3, (Z * .8 - X * .6) / 5.3) * t) * S * 1.5  # two faces of rock, or its repeats would show
    H = np.clip(.055 + np.tanh((D - low) * 2.2) * .035 + own + .02 * fuzz(P0, 2.7, 5, 3), .02, .10) - .035 * (1 - np.clip(C * 1.6, 0, 1)) - .34 * np.clip(.55 - k + .30 * fuzz(P0, .9, 9, 3), 0, 1)
    P = np.stack([X, H, Z], -1); N = unit(np.cross(np.gradient(P, axis=0), np.gradient(P, axis=1)) * (1, .42, 1)); i = np.arange(X.size).reshape(X.shape); q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4); q = q[(H.ravel()[q] > -.04).any(1)]; use = np.unique(q); at = np.zeros(X.size, int); at[use] = np.arange(len(use)); q = at[q]
    tone = np.array((1.10, .98, .84)) * (1 + .30 * fuzz(P0, .5, 3, 3)[..., None]) * (.42 + .58 * C[..., None]) + np.array((.55, .34, .12)) * np.clip(fuzz(P0, .35, 21, 3), 0, 1)[..., None]; pick = lambda a, n: a.reshape(-1, n)[use]
    h.add('slab', pick(P, 3), pick(N, 3), np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]), np.clip(pick(tone, 3), .06, 1.8), pick(np.stack([X, Z], -1) / S, 2), mask=np.clip(pick(fuzz(P0, .6, 31, 3), 1).ravel() * 1.4 - .28, 0, .6), fold=np.column_stack([pick(X, 1), pick(Z, 1), np.full(len(use), -1.)]))


def camp(h):
    """The war camp's engines and banners, the same hands' work as at the bridge."""
    h.catapult(42.7, 31.3, math.pi - .55); h.crib(41.6, 33.5)
    for x, z, a in ((28.8, 25.4, .5), (43.3, 29.55, .2)): h.cheval(x, z, a)
    for x, z, a in ((28.55, 28.5, .5), (40.55, 34.5, .35), (36.4, 26.35, .6)): h.standard(x, z, a)
    h.mantlet(41.75, 29.75, -.5, 3)


def door(d): leaf(d, Wall((0, 0), (1, 0), 0.), 0, 1, 1.72)


def hovels(h):
    for q in HOVELS: hovel(h, *q)


PARTS = dict(cottage=(23, cottage), house=(29, house), hovels=(31, lambda h: (hovels(h), steps(h))), crag=(37, crag), camp=(41, camp), door=(5, door))
LEVEL = levels(PLAN)
if __name__ == '__main__':
    run(Site(name='village', maker=Home, parts=PARTS, plan=PLAN, land=smooth(LEVEL), level=lambda a, b: LEVEL[b][a], fine={}, slim=dict(door=.0), loose=('door',), fires=[], light='caladen/village-light', to='caladen-1.json',
             more=dict(houses=[[3, 4, 14, 11], [30, 3, 43, 12]], damp=.2)), __file__)
