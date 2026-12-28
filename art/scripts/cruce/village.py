"""The two houses on fire of El cruce de Caladen, modelled whole over the plan (packages/game-core/src/content/caladen-1.json): field-stone
plinth, oak frame, adobe on wattle, planked floor, charred rafters and what is left of the thatch. System Python, no Blender.
    python art/scripts/cruce/village.py
`fold` is (side, house, 1): 1 north, 2 east, 3 south, 4 west; what stands over the parapet on a side leaves when it faces the eye (works.ts)."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'caldera'))
import hew
from hew import *

hew.GRAIN.add('thatch')
FLOOR = 3.07  # the houses stand on level 6; their boards lie a finger over the ground
PLAN = json.loads((ROOT / 'packages/game-core/src/content/caladen-1.json').read_text(encoding='utf8'))
nz = lambda x, y, z=0., s=5, o=3: fbm(float(x), float(y), float(z), s, 0, o, False)
CHAR = (.62, .55, .50)


class Wall:
    """A frame along a wall: u along it, v up from the floor, w out of the house."""
    def __init__(self, a, b, y=FLOOR):
        self.a = np.array((a[0], y, a[1]), float); d = np.array((b[0] - a[0], 0, b[1] - a[1]), float); self.L = float(np.linalg.norm(d)); self.d = d / self.L; self.n = np.cross(self.d, UP); self.B = np.array((self.d, UP, self.n))
    def at(self, u, v, w=0.): return self.a + np.multiply.outer(u, self.d) + np.multiply.outer(v, UP) + np.multiply.outer(w, self.n)


class House(Hew):
    def __init__(self, seed): super().__init__(seed); self.house, self.glow = 0, []

    def side(self, s): self.fold = (s, self.house, 1) if s else None

    # ---------------------------------------------------------------- walls
    def plinth(self, W, gaps=(), top=.42):
        """Field stones in two courses, the upper a little in."""
        r = self.rnd
        for c, (y, hh, th) in enumerate(((-.32, .42, .62), (.08, .34, .54))):
            u = -.2 + c * .17
            while u < W.L + .2:
                l = r.uniform(.30, .62); m = u + l / 2
                if not any(a < m < b for a, b in gaps):
                    v = r.uniform(.78, 1.12); self.block('ashlar', W.at(m, y + hh / 2 + r.uniform(-.02, .02), r.uniform(-.02, .03)), (l - .025, hh * r.uniform(.92, 1.05), th + r.uniform(-.05, .05)), W.B, np.array((1.02, .98, .92)) * v, .045, .028, mask=float(np.clip(.25 + nz(m, c, 1.) * .8, 0, .6)))
                u += l

    def slab(self, W, u0, u1, v0, v1, off, soot, thick=.17, col=(1.25, 1.18, 1.06), bulge=.03, step=.095):
        """Daub between timbers: a trowelled slab, fallen where `off(u, v)`, its broken edges thick."""
        nu, nv = max(2, round((u1 - u0) / step)), max(2, round((v1 - v0) / step)); U, V = np.meshgrid(np.linspace(u0, u1, nu + 1), np.linspace(v0, v1, nv + 1)); r = self.rnd
        on = np.array([[not off((U[j, i] + U[j + 1, i + 1]) / 2, (V[j, i] + V[j + 1, i + 1]) / 2) for i in range(nu)] for j in range(nv)])
        if not on.any(): return
        J = r.uniform(-.034, .034, (2, nv + 1, nu + 1)); J[:, 0] = J[:, -1] = 0; J[:, :, 0] = J[:, :, -1] = 0; U, V = U + J[0], V + J[1]
        D = np.array([[nz(u * 1.3 + W.a[0], v * 1.3, W.a[2] + 3) for u, v in zip(a, b)] for a, b in zip(U, V)]) * bulge; S = np.array([[soot(u, v) for u, v in zip(a, b)] for a, b in zip(U, V)])
        F_, B_ = W.at(U, V, thick / 2 + D), W.at(U, V, -thick / 2 + D * .6); j, i = np.nonzero(on); c = np.asarray(col, float)
        for P, flip in ((F_, False), (B_, True)):
            n = unit(np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0))) * (-1 if flip else 1); idx = np.arange(U.size).reshape(U.shape); q = np.stack([idx[j, i], idx[j, i + 1], idx[j + 1, i + 1], idx[j + 1, i]], -1); t = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
            self.add('adobe', P, n, t[:, ::-1] if flip else t, c, mask=S.ravel())
        Q, m = [], []
        pad = np.zeros((nv + 2, nu + 2), bool); pad[1:-1, 1:-1] = on
        for a, b in zip(j, i):  # the thickness wherever it ends
            for dj, di, p, q in ((-1, 0, (a, b), (a, b + 1)), (1, 0, (a + 1, b + 1), (a + 1, b)), (0, -1, (a + 1, b), (a, b)), (0, 1, (a, b + 1), (a + 1, b + 1))):
                if not pad[a + 1 + dj, b + 1 + di]: Q.append((F_[p], B_[p], B_[q], F_[q])); m += [S[p], S[p], S[q], S[q]]
        if Q: self.faces('adobe', Q, c * (.72, .62, .52), mask=np.array(m))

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
                self.block('walnut', (m[0], FLOOR - .035 + r.uniform(-.008, .008), m[1]), (b - a - .012, .07, w - .014), np.eye(3), np.array((1.34, 1.14, .98)) * t, .008, .004, (r.random(), r.random()), mask=float(np.clip(k * 1.2 + nz(m[0] * .5, m[1] * .5, 7.) * .5, 0, .96)))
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

    def wisp(self, at, way, l, w, up, burnt, thick=.075, lift=.05):
        """A handful of straw, tied at its upper end and ragged at the lower."""
        r = self.rnd; way = unit(way); a = unit(np.cross(way, up)); n = np.cross(a, way); at = np.asarray(at, float); lo = at + way * l + n * lift; j = r.uniform(-.05, .05, 3)
        T = [at - a * w * .42 + n * .012, at + a * w * .42 + n * .012]; M = [at + way * l * .55 - a * w * .5 + n * (thick * .8 + lift * .5), at + way * l * .55 + a * w * .5 + n * (thick * .7 + lift * .5)]
        E = [lo - a * w * .55 + n * thick * .5 + way * j[0], lo + n * thick + way * j[1], lo + a * w * .55 + n * thick * .5 + way * j[2]]; U = [lo - a * w * .5 + way * j[0], lo + a * w * .5 + way * j[2]]
        P = np.array([T[0], T[1], M[0], M[1], *E, *U]); tri = [(0, 3, 1), (0, 2, 3), (2, 5, 3), (2, 4, 5), (3, 5, 6), (4, 7, 5), (5, 7, 8), (5, 8, 6), (0, 7, 4), (0, 4, 2), (1, 6, 8), (1, 3, 6)]
        Q = P[np.array(tri)]; N = np.cross(Q[:, 1] - Q[:, 0], Q[:, 2] - Q[:, 0]); c = P.mean(0); f = np.einsum('ij,ij->i', N, Q.mean(1) - c) < 0; Q[f] = Q[f][:, ::-1]; N[f] *= -1
        X = Q.reshape(-1, 3) - at; Z = Q.reshape(-1, 3); UVs = np.column_stack([Z[:, 0] / .62 + r.uniform(-.03, .03), (Z[:, 1] * way[1] + Z[:, 2] * way[2]) / 1.25 + r.uniform(-.06, .06)]); nn = unit(np.repeat(unit(N), 3, 0) * .32 + n * .9); s = np.clip(X @ way / l, 0, 1)
        self.add('thatch', Q.reshape(-1, 3), nn, np.arange(len(Q) * 3).reshape(-1, 3), np.array((.98, .92, .84)) * r.uniform(.80, 1.06) * (1.04 - .30 * s[:, None]), UVs, mask=np.clip(burnt * (.75 + .5 * s) + r.uniform(-.1, .1), 0, 1))

    def thatch(self, slope, s, x0, x1, ragged, run, rise, deep=None):
        """Courses of straw from the eave to the ridge, each over the last. `ragged` > 0: the fire has eaten the right edge, < 0 the left. `deep`: only that near the ridge."""
        r = self.rnd; L = math.hypot(run, rise); n = int((L + .5) / .27); way = unit(slope(s, x0, 1) - slope(s, x0, 0)); up = unit(slope(s, x0, .5, 1.) - slope(s, x0, .5, 0.))
        edge = lambda x, k: (x1 - x - .5 - nz(k * .35, 3 + s, 1.) * 1.3) if ragged > 0 else (x - x0 - .5 - nz(k * .35, 9 + s, 1.) * 1.3) if ragged < 0 else 9.
        for k in range(n, -1, -1):
            t0 = k * .27 / L - .08
            if deep is not None and t0 * L > deep: continue
            x = x0 + r.uniform(-.06, .06)
            while x < x1:
                w = r.uniform(.085, .15); d = edge(x, k)
                far = (deep - t0 * L) / deep if deep else 1
                if d > 0 and (deep is None or r.random() < .45 + .6 * far) and t0 < 1.12:
                    b = max(math.exp(-max(0, d) / .45), .15 + .6 * math.exp(-max(0, t0 * L) / .8)) if deep is None else .85 + .3 * (1 - far); lump = nz(x * .7, k * .22, s) * .16
                    self.wisp(slope(s, x + w / 2, t0, .10 + lump + (n - k) * .0), way + np.array((r.normal(0, .07), 0, 0)), r.uniform(.46, .74), w, up, float(np.clip(b + nz(x * .8, k * .3, 4.) * .35, 0, 1)), thick=.05, lift=r.uniform(.02, .055))
                x += w * .82
        if deep is None:  # what the straw is tied to, so that no light comes through
            m = 14; a, b = (x0, x1 - .75) if ragged > 0 else (x0 + .75, x1); G = np.array([[slope(s, x, t, .09 + nz(x * .7, t * L / .27 * .22, s) * .12) for x in np.linspace(a, b, 8)] for t in np.linspace(0, 1.06, m)]); U, V = np.meshgrid(np.linspace(0, (b - a) / .6, 8), np.linspace(0, L / 1.1, m)); uv = np.stack([U, V], -1)
            for g, l in ((0., False), (-.10, True)): self.grid('thatch', G + up * g, (.62, .55, .45), flip=(s == 1) == l, uv=uv.reshape(-1, 2), mask=.45 if not l else .8)

    def gable(self, W, side, plate, ridge_u, top, gone=.3):
        """Boards from the plate up to the roof, scorched, some of them missing."""
        self.side(side); u = .05
        while u < W.L - .05:
            w = self.rnd.uniform(.20, .30); m = u + w / 2; h = plate + (top - plate) * (1 - abs(m - ridge_u) / (ridge_u if m < ridge_u else W.L - ridge_u))
            if self.rnd.random() > gone and h > plate + .2: hh = h - self.rnd.random() ** 3 * .8 * (h - plate); self.beam(W.at(m, plate + .02, .02), W.at(m + self.rnd.normal(0, .02), hh, .02), w - .02, .045, np.array((.95, .8, .66)) * self.rnd.uniform(.8, 1.1), mask=float(np.clip(.35 + (hh - plate) * .3, 0, 1)), roll=math.atan2(W.d[2], W.d[0]) if False else 0)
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
                if r.random() < full: lean = r.normal(0, .05); q = np.array((math.cos(lean), math.sin(lean), 0)) @ B; self.block('leather', p(x + t / 2, y + .02 + k / 2, .02), (t * .92, k, d * .62), (q, np.cross(f, q), f), np.array([(.42, .10, .07), (.10, .20, .16), (.13, .15, .26), (.40, .27, .10), (.24, .15, .09), (.5, .42, .28)][r.integers(6)]) * r.uniform(.8, 1.3) * 1.6, .006, .002)
                x += t

    def rug(self, x0, z0, x1, z1):
        n, m = 26, 16; X, Z = np.meshgrid(np.linspace(x0, x1, n), np.linspace(z0, z1, m)); U, V = np.minimum(X - x0, x1 - X), np.minimum(Z - z0, z1 - Z); D = np.minimum(U, V); c = np.empty((*X.shape, 3)); c[:] = (.30, .030, .020)
        c[(D > .16) & (D < .30)] = (.42, .24, .10); c[D < .06] = (.12, .02, .015); dia = np.abs(np.mod((X - x0) * 1.6 + (Z - z0) * 1.6, 1) - .5) + np.abs(np.mod((X - x0) * 1.6 - (Z - z0) * 1.6, 1) - .5); c[(D > .42) & (dia < .32)] = (.40, .20, .08); c[(D > .42) & (dia > .8)] = (.16, .018, .018)
        Y = FLOOR + .018 + np.array([[max(0, nz(a * 1.4, b * 1.4, 2.)) * .06 for a, b in zip(p, q)] for p, q in zip(X, Z)]); burnt = np.clip(np.array([[nz(a * .8, b * .8, 8.) * 1.7 - .35 for a, b in zip(p, q)] for p, q in zip(X, Z)]), 0, 1)
        self.grid('cloth', np.dstack([X, Y, Z]), c, mask=burnt.ravel())

    def chimney(self, x0, z0, x1, z1, h):
        """Field stone, its hearth to the south, the top broken."""
        r = self.rnd; y = 0.; c = 0; hx = (x0 + x1) / 2
        self.block('ashlar', (hx, FLOOR + h * .46, (z0 + z1) / 2 - .06), (x1 - x0 - .34, h * .92, z1 - z0 - .46), col=(.16, .14, .13), bevel=.02)
        while y < h:
            hh = r.uniform(.20, .30); k = y / h; inn = .0 if y < 1.35 else min(.22, (y - 1.35) * .35)
            for (ax, az), (bx, bz) in (((x0 + inn, z1 - inn * .4), (x1 - inn, z1 - inn * .4)), ((x1 - inn, z1 - inn * .4), (x1 - inn, z0)), ((x1 - inn, z0), (x0 + inn, z0)), ((x0 + inn, z0), (x0 + inn, z1 - inn * .4))):
                W = Wall((ax, az), (bx, bz)); u = -.02 + (c % 2) * .12
                while u < W.L - .05:
                    l = min(r.uniform(.24, .46), W.L - u); m = W.at(u + l / 2, y + hh / 2, -.12)
                    if not (az == bz and az > z1 - .3 and abs(m[0] - hx) < .44 and y < .95) and (y < h - .75 or r.random() > (y - h + .75) * 1.1): self.block('ashlar', m, (l - .018, hh - .015, .26 + r.uniform(-.03, .05)), W.B, np.array((1.08, 1.0, .92)) * r.uniform(.72, 1.12), .035, .02, mask=float(np.clip(k * .5 + nz(m[0], y, m[2]) * .6, 0, .8)))
                    u += l
            y += hh; c += 1
        self.beam((x0 - .12, FLOOR + 1.12, z1 + .04), (x1 + .12, FLOOR + 1.12, z1 + .04), .30, .16, (1.1, .9, .7), mask=.4)
        self.block('ashlar', (hx, FLOOR + .05, z1 + .22), (1.5, .10, .55), col=(.9, .85, .8), bevel=.03, rough=.012, mask=.5); self.block('ashlar', (hx, FLOOR + .42, z1 - .42), (.86, .8, .08), col=(.10, .09, .08))
        for i in range(4): self.rod((hx - .26 + i * .1, FLOOR + .13, z1 - .28 + .03 * i), (hx + .2 - i * .06, FLOOR + .22 + .03 * i, z1 - .06), .045, CHAR, 'oak', mask=1.)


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
    h.glow += [[4.8, FLOOR + 3.6, 6.6, 20.], [8.4, FLOOR + 3.7, 6.6, 24.], [12.6, FLOOR + 2.4, 5.4, 16.], [13.0, FLOOR + .8, 10.1, 7.]]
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
    h.glow += [[34.4, FLOOR + 3.9, 6.2, 20.], [38., FLOOR + 4., 6.2, 28.], [42.2, FLOOR + 3.4, 6., 26.], [41.3, FLOOR + .9, 9.7, 9.]]
    h.smoke += [[35., FLOOR + top + .8, zr, 1.4], [38.6, FLOOR + top + .8, zr, 1.6], [42., FLOOR + top + .6, zr, 1.5]]



# the hovels that went first: x, z, turn, level of the ground, seed, how much roof is left. Must match `lie` and `taken` of cruce_1 in woodland/dress.ts
HOVELS = ((11.7, 15.1, .30, 3, 61, .45), (41.3, 19.3, -.35, 2.5, 67, .0), (.5, 16.2, -.5, 3, 71, .35), (-1.5, 26.6, .42, 1.5, 73, .0))


def hovel(h, x, z, a, level, seed, left):
    """A one-room hut of posts, hurdles and straw, burnt out: built square at the origin, then turned and set on the land."""
    g = House(seed); r = g.rnd; w, d, pl, top = 3.9, 3.0, 1.50, 2.75; x0, x1, zn, zs = -w / 2, w / 2, -d / 2, d / 2; b = 1.2 if not left else .75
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


if __name__ == '__main__':
    h = House(23); cottage(h); house(h)
    for q in HOVELS: hovel(h, *q)
    for x, y, z in ((5.0, 0, 12.3), (6.1, .0, 12.6), (5.2, 0, 13.3), (6.6, 0, 13.6), (5.9, 0, 14.4)): h.block('ashlar', (x + .5, 2.87 - (z - 12.3) * .40, z), (1.25, .16, .62), col=(1., .96, .9), bevel=.05, rough=.05, mask=.25)
    hew.MODELS = ROOT / 'apps/web/public/assets/models/environment/caladen'; hew.MODELS.mkdir(exist_ok=True); h.write('village')
    d = Hew(5); W = Wall((0, 0), (1, 0), 0.); leaf(d, W, 0, 1, 1.72); d.write('door')
    (ROOT / 'apps/web/src/app/render/art/woodland/caladen-1.json').write_text(json.dumps(dict(rows=PLAN['rows'], houses=[[3, 4, 14, 11], [30, 3, 43, 12]], glow=h.glow + [[23.6, 6.9, 3.9, 9.], [38.5, 3.4, 32.4, 11.]], fires=[[round(v, 2) for v in f] for f in h.fires] + [[23.6, 5.25, 3.5, 1.5], [38.55, 2.8, 32.55, 1.3]], smoke=[[round(v, 2) for v in f] for f in h.smoke])), encoding='utf8')
