"""Pieces of architecture for a building modelled as one work (celestial_castle.py): walls with arched openings, worked blocks,
beams, round towers, slate roofs and furniture, each face carrying its material's UVs and its place in one shared light map.

Everything is given in game axes (x east, h up, z south, one unit a cell); `to_blender` turns it at the end.
A Fr(ame) is a wall's own axes: a along it, b up, c out of its face.
"""
import math
import random

import bpy
import numpy as np
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

# cells one tile of each material covers
TILE = {'ashlar': 4., 'rampart': 5., 'road': 2., 'paving': 4., 'cliff': 5., 'slate': 2., 'oak': 2., 'plaster': 3., 'dressed': 2., 'timber': 1., 'iron': 1., 'cloth': 1., 'gold': 1., 'glass': 1., 'glow': 1.}


# dyes of the cloth, linear; every colour travels at COLOR_SCALE so a pale stone can go over 1
RED, BLUE, LINEN, GREEN, OCHRE, BROWN, PALE = [np.array(c) for c in ((.36, .035, .028), (.035, .10, .24), (.52, .42, .29), (.07, .12, .055), (.42, .23, .05), (.16, .085, .045), (.8, .7, .5))]
DYES = [RED, BLUE, GREEN, OCHRE, BROWN, BROWN]
COLOR_SCALE = .8


def sub(p, q): return (p[0] - q[0], p[1] - q[1], p[2] - q[2])
def cross(p, q): return (p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0])
def dot(p, q): return p[0] * q[0] + p[1] * q[1] + p[2] * q[2]
def unit(p): k = math.sqrt(dot(p, p)) or 1.; return (p[0] / k, p[1] / k, p[2] / k)
def mean(ps): n = len(ps); return (sum(p[0] for p in ps) / n, sum(p[1] for p in ps) / n, sum(p[2] for p in ps) / n)


class Fr:
    def __init__(self, x, z, u=(1, 0), n=(0, 1), h=0.):
        self.o = (x, h, z); self.u = (u[0], 0., u[1]); self.n = (n[0], 0., n[1]); self.s = 1 if dot(cross(self.u, (0, 1, 0)), self.n) > 0 else -1

    def p(self, a, b, c): o, u, n = self.o, self.u, self.n; return (o[0] + u[0] * a + n[0] * c, o[1] + b, o[2] + u[2] * a + n[2] * c)
    def xz(self, a, c): p = self.p(a, 0, c); return p[0], p[2]


SIDE = {'S': ((1, 0), (0, 1)), 'N': ((1, 0), (0, -1)), 'E': ((0, 1), (1, 0)), 'W': ((0, 1), (-1, 0))}
def face(side, line):
    """The frame of a wall's face on a grid line: a runs with the world's x or z, c out of the wall."""
    u, n = SIDE[side]
    fr = Fr(0, line, u, n) if side in 'SN' else Fr(line, 0, u, n); fr.wall = True
    return fr


def held(f):
    """What is made on the face of a wall belongs to that wall, however far it stands out: it is cut where the wall is."""
    def run(self, fr, *a, **k):
        if self.own or not getattr(fr, 'wall', False): return f(self, fr, *a, **k)
        o, u, n = fr.o, fr.u, fr.n
        def own(p): d = (p[0] - o[0]) * u[0] + (p[2] - o[2]) * u[2]; return (o[0] + u[0] * d - n[0] * .5, o[2] + u[2] * d - n[2] * .5)
        self.own = own
        try: return f(self, fr, *a, **k)
        finally: self.own = None
    return run


class Mesh:
    def __init__(self, seed=1):
        self.r = random.Random(seed); self.faces = {}; self.charts = []; self.tint = np.ones(3); self.own = None; self.fine = 1.   # `fine`: how much of the light map a face gets for its size

    def dyed(self, color, f, *a, **k):
        """Runs `f` with everything it makes in one colour."""
        was = self.tint; self.tint = np.ones(3) * color; f(*a, **k); self.tint = was

    def owned(self, x, z, f, *a, **k):
        """Runs `f` with everything it makes cut by the cell at (x, z)."""
        was = self.own; self.own = lambda p: (x, z); f(*a, **k); self.own = was

    def tumbled(self, at, turn, f, *a, **k):
        """Runs `f`, which builds round the origin, and throws what it made to `at`: `turn` is (yaw, pitch, roll) in degrees."""
        was = {m: len(l) for m, l in self.faces.items()}; f(*a, **k); y, p, r = (math.radians(t) for t in turn); cy, sy, cp, sp, cr, sr = math.cos(y), math.sin(y), math.cos(p), math.sin(p), math.cos(r), math.sin(r)
        T = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cp, -sp], [0, sp, cp]]) @ np.array([[cr, -sr, 0], [sr, cr, 0], [0, 0, 1]])
        for m, l in self.faces.items():
            for i in range(was.get(m, 0), len(l)): q = [tuple(T @ np.array(v) + np.array(at)) for v in l[i][0]]; l[i] = (q, *l[i][1:5], [(v[0], v[2]) for v in q])

    # ---- faces and light charts
    def chart(self): self.charts.append([]); return len(self.charts) - 1

    def add(self, mat, pts, uv, chart, lc, color=None):
        k = len(self.faces.setdefault(mat, [])); n = unit(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])))
        # a face on the line between two cells is cut with the masonry behind it
        lc = [(p[0] * self.fine, p[1] * self.fine) for p in lc]
        self.faces[mat].append((pts, uv, chart, lc, color if color is not None else self.tint, [(x - n[0] * .02, z - n[2] * .02) for x, z in ([self.own(p) for p in pts] if self.own else [(p[0], p[2]) for p in pts])]))
        self.charts[chart].append((mat, k))

    def worlduv(self, mat, pts, n, off=(0, 0)):
        t = TILE[mat]; k = (abs(n[0]), abs(n[1]), abs(n[2]))
        if k[1] >= max(k[0], k[2]) * .9: uv = [(p[0], -p[2]) for p in pts]
        elif k[0] > k[2]: uv = [(p[2], p[1]) for p in pts]
        else: uv = [(p[0], p[1]) for p in pts]
        return [((a + off[0]) / t, (b + off[1]) / t) for a, b in uv]

    # ---- solids
    @held
    def prism(self, fr, mat, outer, c0, c1, holes=(), only='fbs', reveal=None, off=(0, 0)):
        """A flat shape with holes, given thickness: `outer` and `holes` are outlines in (a, b)."""
        area = lambda l: sum(l[i][0] * l[(i + 1) % len(l)][1] - l[(i + 1) % len(l)][0] * l[i][1] for i in range(len(l)))
        outer = list(outer) if area(outer) > 0 else list(outer)[::-1]
        holes = [list(h) if area(h) < 0 else list(h)[::-1] for h in holes]
        flat = [q for l in [outer, *holes] for q in l]
        tris = tessellate_polygon([[Vector((a, b, 0)) for a, b in l] for l in [outer, *holes]])
        for tag, c, want in (('f', c1, 1), ('b', c0, -1)):
            if tag not in only: continue
            ch = self.chart()
            for t in tris:
                t = list(t); (ax, ay), (bx, by), (cx, cy) = [flat[i] for i in t]
                turn = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
                if abs(turn) < 1e-9: continue
                if (turn > 0) != (want * fr.s > 0): t = t[::-1]
                pts = [fr.p(*flat[i], c) for i in t]
                self.add(mat, pts, self.worlduv(mat, pts, fr.n, off), ch, [flat[i] for i in t])
        if 's' in only:
            for li, l in enumerate([outer, *holes]):
                m = (reveal or mat) if li else mat; run = 0.; ch = self.chart()
                for i, p in enumerate(l):
                    q = l[(i + 1) % len(l)]; d = math.hypot(q[0] - p[0], q[1] - p[1])
                    if d < 1e-6: continue
                    if run > 16: ch = self.chart(); run = 0.
                    pts = [fr.p(*p, c0), fr.p(*q, c0), fr.p(*q, c1), fr.p(*p, c1)]
                    lc = [(run, 0), (run + d, 0), (run + d, abs(c1 - c0)), (run, abs(c1 - c0))]
                    if fr.s < 0: pts.reverse(); lc.reverse()
                    n = cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])); self.add(m, pts, self.worlduv(m, pts, n, off), ch, lc); run += d

    @held
    def box(self, fr, mat, a0, a1, b0, b1, c0, c1, only='fbs', off=(0, 0)):
        if a1 - a0 < 1e-4 or b1 - b0 < 1e-4 or c1 - c0 < 1e-4: return
        A, B, C = a1 - a0, b1 - b0, c1 - c0; a, b, c = (a0 + a1) / 2, (b0 + b1) / 2, (c0 + c1) / 2
        if A * B + B * C + A * C < .5:               # small things unroll into one chart
            if A >= max(B, C): return self.beam(fr.p(a0, b, c), fr.p(a1, b, c), C, B, mat)
            if B >= C: return self.beam(fr.p(a, b0, c), fr.p(a, b1, c), A if abs(fr.u[0]) > .5 else C, C if abs(fr.u[0]) > .5 else A, mat, along=fr)
            return self.beam(fr.p(a, b, c0), fr.p(a, b, c1), A, B, mat)
        self.prism(fr, mat, [(a0, b0), (a1, b0), (a1, b1), (a0, b1)], c0, c1, only=only, off=off)

    def convex(self, mat, polys, uvs=None, color=None, lcs=None):
        """Faces of a convex solid, turned outwards; one light chart per side it shows, or one for all when `lcs` unrolls it."""
        mid = mean([p for f in polys for p in f]); ch = {}
        for i, f in enumerate(polys):
            n = cross(sub(f[1], f[0]), sub(f[2], f[0])); ln = math.sqrt(dot(n, n))
            if ln < 1e-9: continue
            uv = uvs[i] if uvs else None; lc = lcs[i] if lcs else None; n = (n[0] / ln, n[1] / ln, n[2] / ln)
            if dot(n, sub(mean(f), mid)) < 0: f = f[::-1]; n = (-n[0], -n[1], -n[2]); uv = uv[::-1] if uv else None; lc = lc[::-1] if lc else None
            if lc: key = 0
            else: ax = max(range(3), key=lambda k: abs(n[k])); key = (ax, n[ax] > 0); lc = [tuple(p[k] for k in range(3) if k != ax) for p in f]
            if key not in ch: ch[key] = self.chart()
            self.add(mat, f, uv or self.worlduv(mat, f, n), ch[key], lc, color)

    @held
    def block(self, fr, a, b, c, w, h, d, mat='dressed', bevel=.022, jit=.012, turn=0., back=True):
        """One worked stone (centre a, foot b, centre c), its edges worn, none quite square; without `back`, only what shows of one set in a wall."""
        r = self.r; j = lambda s: r.uniform(-s, s)
        w, h, d = w * (1 + j(jit * 2)), h * (1 + j(jit)), d * (1 + j(jit * 2)); yaw = j(jit * 2.2) + turn; ca, sa = math.cos(yaw), math.sin(yaw); lean = j(jit)
        t = min(bevel * r.uniform(.7, 1.6), w * .3, h * .3, d * .3); P = {}; Q = {}
        for sx in (-1, 1):
            for sy in (0, 1):
                for sz in (-1, 1):
                    for k in range(3):
                        x, y, z = sx * (w / 2 - (0 if k == 0 else t)), sy * h + (0 if k == 1 else (t if sy == 0 else -t)), sz * (d / 2 - (0 if k == 2 else t))
                        P[sx, sy, sz, k] = fr.p(a + x * ca + z * sa + lean * y, b + y, c - x * sa + z * ca); Q[sx, sy, sz, k] = (x, min(h + d, y + d / 2 - z))
        S = (-1, 1); Y = (0, 1); keys = []
        for sx in S: keys.append([(sx, 0, -1, 0), (sx, 1, -1, 0), (sx, 1, 1, 0), (sx, 0, 1, 0)])
        for sy in Y: keys.append([(-1, sy, -1, 1), (1, sy, -1, 1), (1, sy, 1, 1), (-1, sy, 1, 1)])
        for sz in S: keys.append([(-1, 0, sz, 2), (1, 0, sz, 2), (1, 1, sz, 2), (-1, 1, sz, 2)])
        for sx in S:
            for sz in S: keys.append([(sx, 0, sz, 0), (sx, 1, sz, 0), (sx, 1, sz, 2), (sx, 0, sz, 2)])
            for sy in Y: keys.append([(sx, sy, -1, 0), (sx, sy, 1, 0), (sx, sy, 1, 1), (sx, sy, -1, 1)])
        for sy in Y:
            for sz in S: keys.append([(-1, sy, sz, 1), (1, sy, sz, 1), (1, sy, sz, 2), (-1, sy, sz, 2)])
        for sx in S:
            for sy in Y:
                for sz in S: keys.append([(sx, sy, sz, 0), (sx, sy, sz, 1), (sx, sy, sz, 2)])
        off = (r.uniform(0, 9), r.uniform(0, 9)); polys = [[P[k] for k in f] for f in keys]
        lit = [i for i, f in enumerate(keys) if back or any(k[2] > 0 for k in f)]
        # front and top unroll into one chart; the back and the bed, seldom seen, share the light of the front's foot
        lcs = [[(0., .02)] * len(f) if i in (2, 4) else [Q[k] for k in f] for i, f in enumerate(keys)]
        uvs = [self.worlduv(mat, f, cross(sub(f[1], f[0]), sub(f[2], f[0])), off) for f in polys]
        self.convex(mat, *([l[i] for i in lit] for l in (polys, uvs)), self.tint * r.uniform(.82, 1.12), [lcs[i] for i in lit])

    def beam(self, p, q, w=.14, d=None, mat='timber', up=(0, 1, 0), along=None):
        """A squared timber from p to q (game coordinates), the grain along it."""
        d = d or w; ax = sub(q, p); L = math.sqrt(dot(ax, ax))
        if L < 1e-4: return
        ax = unit(ax)
        if abs(dot(ax, up)) > .95: up = along.n if along else (1., 0, 0)
        s = unit(cross(ax, up)); t = cross(s, ax)
        if along: w, d = (w, d) if abs(dot(s, (1, 0, 0))) > .7 else (d, w)
        c = [[tuple(e[k] + s[k] * w / 2 * i + t[k] * d / 2 * j for k in range(3)) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for e in (p, q)]
        polys, uvs, lcs = [], [], []; T = TILE[mat]; o = (self.r.uniform(0, 5), self.r.uniform(0, 5)); run = 0.
        for k in range(4):
            m = (k + 1) % 4; wd = w if k % 2 == 0 else d; r4 = ((0, 0), (0, wd), (L, wd), (L, 0))
            polys.append([c[0][k], c[0][m], c[1][m], c[1][k]]); uvs.append([((a + o[0]) / T, (b + run + o[1]) / T) for a, b in r4]); lcs.append([(a, b + run) for a, b in r4]); run += wd
        for x, e in ((0, c[0]), (L, c[1])): polys.append(e); uvs.append([((a + o[0]) / T * .3, (b + o[1]) / T) for a, b in ((0, 0), (0, w), (d, w), (d, 0))]); lcs.append([(x, w), (x, w), (x, w + d), (x, w + d)])
        self.convex(mat, polys, uvs, self.tint * self.r.uniform(.78, 1.15), lcs)

    def lathe(self, x, z, prof, seg=20, mat='ashlar', a0=0., a1=2 * math.pi, wob=0.):
        """A turned solid: `prof` is (radius, height) from the foot up."""
        T = TILE[mat]; R = max(p[0] for p in prof); n = max(3, round(seg * (a1 - a0) / (2 * math.pi)))
        ang = [a0 + (a1 - a0) * i / n for i in range(n + 1)]; v = 0.; w = [1 + self.r.uniform(-wob, wob) for _ in ang]; w[-1] = w[0]; ch = self.chart()
        for (r0, h0), (r1, h1) in zip(prof, prof[1:]):
            dv = math.hypot(r1 - r0, h1 - h0)
            for i in range(n):
                c = [(ang[i], r0, h0, 0, i), (ang[i], r1, h1, dv, i), (ang[i + 1], r1, h1, dv, i + 1), (ang[i + 1], r0, h0, 0, i + 1)]
                pts = [(x + math.cos(a) * r * w[k], h, z + math.sin(a) * r * w[k]) for a, r, h, _, k in c]
                uv = [((-a * R) / T, ((h if abs(h1 - h0) > abs(r1 - r0) * 2 else v + d) / T)) for a, r, h, d, k in c]; lc = [(a * R, v + d) for a, r, h, d, k in c]
                if r1 < 1e-6: pts, uv, lc = [pts[0], pts[1], pts[3]], [uv[0], uv[1], uv[3]], [lc[0], lc[1], lc[3]]
                elif r0 < 1e-6: pts, uv, lc = pts[:3], uv[:3], lc[:3]
                self.add(mat, pts, uv, ch, lc)
            v += dv

    def plate(self, mat, quad, t, uvu=None):
        """A slab lying on a sloping quad (corners in order), `t` thick, its rows along the first edge."""
        q = quad; u = unit(sub(q[1], q[0])); n = unit(cross(sub(q[1], q[0]), sub(q[2], q[0])))
        if n[1] < 0: n = (-n[0], -n[1], -n[2])
        v = cross(n, u); v = (-v[0], -v[1], -v[2]) if dot(v, sub(q[2], q[1])) < 0 else v; T = TILE[mat]; o = q[0]; k = self.r.uniform(0, 3)
        top = [tuple(p[i] + n[i] * t for i in range(3)) for p in q]; m = lambda f: [((dot(sub(p, o), u) + k) / T, dot(sub(p, o), v) / T) for p in f]
        polys = [top, list(q)] + [[q[i], q[(i + 1) % len(q)], top[(i + 1) % len(q)], top[i]] for i in range(len(q))]
        self.convex(mat, polys, [m(f) for f in polys])

    # ---- built parts
    def arch(self, a, w, b, spring, rise=None, n=9):
        """Outline of an opening: jambs up to `spring` over its foot, then a round or flat arch."""
        rise = w / 2 if rise is None else rise
        return [(a - w / 2, b), (a + w / 2, b)] + [(a + w / 2 * math.cos(t), b + spring + rise * math.sin(t)) for t in (math.pi * i / n for i in range(n + 1))]

    @held
    def dress(self, fr, a, w, b, spring, rise=None, c=0., d=.24, proud=.035, stones=None):
        """Worked stones round an arched opening: quoined jambs, voussoirs and a key."""
        rise = w / 2 if rise is None else rise; h = b; k = 0
        while h < b + spring - .08:
            hh = min(self.r.uniform(.19, .27), b + spring - h)
            for s in (-1, 1): self.block(fr, a + s * (w / 2 + (.13 if k % 2 else .08)), h, c + proud - d / 2, .26 if k % 2 else .16, hh - .012, d)
            h += hh; k += 1
        n = stones or max(7, int(math.pi * (w / 2 + rise) / 2 / .24) | 1)
        for i in range(n):
            t = [math.pi * (i + e) / n for e in (.04, .96)]; key = i == n // 2; dd = .27 if key else .2 + self.r.uniform(-.015, .02); pr = proud + (.03 if key else 0)
            q = [(a + (w / 2 + o) * math.cos(x), b + spring + (rise + o) * math.sin(x)) for x, o in ((t[0], 0), (t[1], 0), (t[1], dd), (t[0], dd))]
            self.dyed(self.tint * self.r.uniform(.85, 1.1), self.prism, fr, 'dressed', q, c - d + pr, c + pr, off=(self.r.uniform(0, 9), self.r.uniform(0, 9)))

    def ragged(self, a0, a1, b0, tops, step=.32, course=.19):
        """Outline of a wall whose top has come down in courses: `tops(a)` its height."""
        pts = [(a0, b0), (a1, b0)]; a = a1
        while a > a0 + .02:
            w = min(self.r.uniform(.6, 1.4) * step, a - a0); h = b0 + max(.2, round((tops(a - w / 2) - b0 + self.r.uniform(-.12, .12)) / course) * course)
            pts += [(a, h), (a - w, h)]; a -= w
        out = []
        for p in pts:
            if not out or math.hypot(p[0] - out[-1][0], p[1] - out[-1][1]) > 1e-4: out.append(p)
        return out

    @held
    def battlement(self, fr, a0, a1, b, c=0., thick=.26, low=.34, high=.36, broken=.0):
        """A parapet with narrow merlons under worked caps, `c` its outer face."""
        self.box(fr, 'ashlar', a0, a1, b, b + low, c - thick, c); L = a1 - a0; n = max(1, round(L / .62)); p = L / n
        x = a0
        while x < a1 - .02: w = min(self.r.uniform(.4, .7), a1 - x); self.block(fr, x + w / 2, b - .1, c + .02, w - .012, .12, .1); x += w  # string course
        for i in range(n):
            a = a0 + (i + .5) * p; w = p * .58
            if self.r.random() < broken: continue
            h = high * (1 if self.r.random() > broken else .5); self.box(fr, 'ashlar', a - w / 2, a + w / 2, b + low, b + low + h, c - thick, c)
            if h == high: self.block(fr, a, b + low + h, c - thick / 2, w + .07, .075, thick + .08, bevel=.03)
            for e in (-1, 1): self.block(fr, a + e * p * .395, b + low, c - thick / 2, p * .21, .05, thick + .05, bevel=.02)

    @held
    def corbels(self, fr, a0, a1, b, c=0., gap=.42):
        n = max(1, round((a1 - a0) / gap))
        for i in range(n):
            a = a0 + (i + .5) * (a1 - a0) / n
            self.block(fr, a, b - .16, c + .1, .17, .16, .24); self.block(fr, a, b - .3, c + .05, .15, .14, .14)

    @held
    def balustrade(self, fr, a0, a1, b, c=0., h=.62, post=1.1):
        """An oak railing: newels, a moulded rail and turned balusters."""
        L = a1 - a0; n = max(1, round(L / post))
        for i in range(n + 1): a = a0 + L * i / n; self.beam(fr.p(a, b, c), fr.p(a, b + h + .1, c), .1); self.block(fr, a, b + h + .1, c, .14, .05, .14, 'timber', .015)
        self.beam(fr.p(a0, b + h, c), fr.p(a1, b + h, c), .11, .07); self.beam(fr.p(a0, b + .1, c), fr.p(a1, b + .1, c), .07, .06)
        m = max(2, round(L / .17))
        for i in range(m): a = a0 + (i + .5) * L / m; self.beam(fr.p(a, b + .12, c), fr.p(a, b + h - .02, c), .042)

    def ladder(self, fr, a, b0, b1, c, run=.55, w=.56):
        """A mill stair: two strings leaning on the floor above, a tread every course."""
        for s in (-1, 1): self.beam(fr.p(a + s * w / 2, b0, c + run), fr.p(a + s * w / 2, b1 + .55, c - run * .55 / (b1 - b0)), .07, .16)
        n = round((b1 - b0) / .27)
        for i in range(1, n + 1): k = i / n; self.beam(fr.p(a - w / 2, b0 + (b1 - b0) * k - .02, c + run * (1 - k)), fr.p(a + w / 2, b0 + (b1 - b0) * k - .02, c + run * (1 - k)), .2, .045)

    @held
    def window(self, fr, a, b, w, spring, c, rise=None, glow=1.):
        """Leaded lights in their frame."""
        shape = self.arch(a, w, b, spring, rise); self.dyed(glow, self.prism, fr, 'glass', shape, c - .02, c)
        top = spring + (w / 2 if rise is None else rise)
        for i in range(1, 3): x = a - w / 2 + w * i / 3; self.beam(fr.p(x, b, c + .01), fr.p(x, b + spring + (top - spring) * math.sqrt(max(0, 1 - ((x - a) / (w / 2)) ** 2)), c + .01), .026, mat='iron')
        y = b + .22
        while y < b + top - .06:
            half = w / 2 if y < b + spring else w / 2 * math.sqrt(max(0, 1 - ((y - b - spring) / (top - spring)) ** 2)); self.beam(fr.p(a - half, y, c + .01), fr.p(a + half, y, c + .01), .02, mat='iron'); y += .22

    def gable(self, x0, x1, z0, z1, b, rise, along='x', over=.22, mat='slate', t=.07):
        """A pitched roof over a rectangle with its ridge along one axis; returns the ridge's height."""
        X = lambda a, c, h: (a, h, c) if along == 'x' else (c, h, a)
        (a0, a1), (c0, c1) = ((x0, x1), (z0, z1)) if along == 'x' else ((z0, z1), (x0, x1)); m = (c0 + c1) / 2; k = rise / ((c1 - c0) / 2)
        for e, o in ((c0, -1), (c1, 1)):
            foot = e + o * over; self.plate(mat, [X(a0 - over, foot, b - over * k), X(a1 + over, foot, b - over * k), X(a1 + over, m, b + rise), X(a0 - over, m, b + rise)], t)
            for a in (a0 - over + .04, a1 + over - .04): self.beam(X(a, foot, b - over * k - .02), X(a, m, b + rise - .02), .08, .15)  # barge boards
            for i in range(int((a1 - a0) / .34) + 1): a = a0 + i * .34; self.beam(X(a, foot + o * -.01, b - over * k - .05), X(a, e - o * .1, b + .1 * k - .05), .06, .08)  # rafter ends
        n = int((a1 - a0 + 2 * over) / .3); fr = Fr(0, 0)
        for i in range(n): p = X(a0 - over + (i + .5) * (a1 - a0 + 2 * over) / n, m, b + rise + .02); self.block(fr, p[0], p[1], p[2], .29 if along == 'x' else .17, .09, .17 if along == 'x' else .29, 'slate', .03)
        return b + rise

    def cone(self, x, z, r, b, h, seg=16, kick=.24, mat='slate'):
        """A round tower's roof: a kicked eave, a steep cone, a lead ball and a vane."""
        self.lathe(x, z, [(r + kick, b - .1), (r + kick, b), (r * .82, b + h * .2), (.05, b + h)], seg, mat)
        self.lathe(x, z, [(0, b - .1), (r + kick, b - .1)][::-1], seg, 'timber')
        self.lathe(x, z, [(.05, b + h - .05), (.1, b + h + .06), (.05, b + h + .16), (.02, b + h + .2), (.015, b + h + .7), (0, b + h + .75)], 8, 'iron')

    # ---- furniture (x, z the middle, b the floor, turn in degrees)
    def at(self, x, z, b, turn): t = math.radians(turn); return Fr(x, z, (math.cos(t), math.sin(t)), (-math.sin(t), math.cos(t)), b)

    def barrel(self, x, z, b, s=1.):
        self.lathe(x, z, [(0, b), (.15 * s, b), (.19 * s, b + .22 * s), (.155 * s, b + .46 * s), (.14 * s, b + .46 * s), (.14 * s, b + .43 * s), (0, b + .43 * s)], 11, 'timber')
        for h in (.08, .36): r = .15 + .04 * math.sin(math.pi * h / .46) + .006; self.lathe(x, z, [(r * s, b + h * s), (r * s, b + (h + .035) * s)], 11, 'iron')

    def crate(self, x, z, b, s=.38, turn=0.):
        f = self.at(x, z, b, turn); self.box(f, 'oak', -s / 2, s / 2, 0, s, -s / 2, s / 2, off=(self.r.uniform(0, 2), self.r.uniform(0, 2)))
        for i in (-1, 1):
            for k in (-1, 1): self.beam(f.p(i * s / 2, 0, k * s / 2), f.p(i * s / 2, s, k * s / 2), .05)
            for h in (.03, s - .02): self.beam(f.p(-s / 2, h, i * s / 2), f.p(s / 2, h, i * s / 2), .045); self.beam(f.p(i * s / 2, h, -s / 2), f.p(i * s / 2, h, s / 2), .045)

    def sack(self, x, z, b, s=1., tone=None):
        self.dyed(LINEN * self.r.uniform(.6, 1.) if tone is None else tone, self.lathe, x, z, [(.0, b), (.13 * s, b + .01), (.17 * s, b + .1 * s), (.13 * s, b + .26 * s), (.04 * s, b + .33 * s), (.07 * s, b + .39 * s), (0, b + .37 * s)], 9, 'cloth', wob=.1)

    def table(self, x, z, b, L=1.3, W=.6, turn=0., laid=True, benches=True, h=.44):
        f = self.at(x, z, b, turn); n = 4
        for i in range(n): c = (i + .5 - n / 2) * W / n; self.beam(f.p(-L / 2, h, c), f.p(L / 2, h, c), W / n - .008, .05)
        for a in (-L * .36, L * .36):
            self.beam(f.p(a, .02, -W * .36), f.p(a, .02, W * .36), .1, .06); self.beam(f.p(a, 0, 0), f.p(a, h - .03, 0), .1, .1); self.beam(f.p(a, h - .06, -W * .42), f.p(a, h - .06, W * .42), .07, .07)
        self.beam(f.p(-L * .36, .16, 0), f.p(L * .36, .16, 0), .05, .08)
        if benches:
            for c in (-W * .5 - .2, W * .5 + .2):
                self.beam(f.p(-L * .42, .25, c), f.p(L * .42, .25, c), .19, .045)
                for a in (-L * .32, L * .32): self.beam(f.p(a, 0, c), f.p(a, .23, c), .05, .15)
        if laid:
            for _ in range(max(3, int(L * 5))):
                a, c = self.r.uniform(-L * .43, L * .43), self.r.uniform(-W * .36, W * .36); q = f.p(a, h + .027, c); k = self.r.random()
                if k < .4: self.lathe(q[0], q[2], [(0, q[1]), (.06, q[1] + .005), (.075, q[1] + .018), (0, q[1] + .012)], 9, 'gold' if k < .12 else 'dressed')
                elif k < .7: self.lathe(q[0], q[2], [(0, q[1]), (.03, q[1]), (.035, q[1] + .07), (.028, q[1] + .07), (0, q[1] + .03)], 7, 'timber')
                else: self.dyed(PALE, self.box, self.at(q[0], q[2], q[1], self.r.uniform(0, 90)), 'cloth', -.08, .08, 0, .008, -.055, .055)
            q = f.p(0, h + .027, 0); self.candle(q[0], q[2], q[1], 3)

    def candle(self, x, z, b, n=1):
        for i in range(n):
            t = i * 2.1; q = (x + (.045 * math.cos(t) if n > 1 else 0), z + (.045 * math.sin(t) if n > 1 else 0)); h = self.r.uniform(.05, .12)
            self.dyed(PALE, self.lathe, *q, [(.017, b), (.016, b + h), (0, b + h)], 6, 'cloth'); self.lathe(*q, [(0, b + h), (.011, b + h + .018), (0, b + h + .055)], 5, 'glow')

    @held
    def shelf(self, fr, a, b, c, w=.95, h=1.35, d=.24, books=True):
        """A press against a wall: `c` the wall's face; books, jars and rolls on its boards."""
        for s in (-1, 1): self.box(fr, 'timber', a + s * w / 2 - .03, a + s * w / 2 + .03, b, b + h, c, c + d)
        self.box(fr, 'timber', a - w / 2, a + w / 2, b, b + h, c, c + .02); self.box(fr, 'timber', a - w / 2 - .05, a + w / 2 + .05, b + h, b + h + .05, c, c + d + .04); n = max(3, round(h / .3)); r = self.r
        for i in range(n):
            y = b + .06 + i * (h - .08) / n; self.box(fr, 'timber', a - w / 2, a + w / 2, y - .025, y, c, c + d); x = a - w / 2 + .05
            while x < a + w / 2 - .06:
                k = r.random()
                if books and k < .72:
                    t, hh, dd = r.uniform(.022, .05), r.uniform(.15, .22), r.uniform(.12, .17); self.dyed(r.choice(DYES) * r.uniform(.6, 1.6), self.box, fr, 'cloth', x, x + t, y, y + hh, c + .03, c + .03 + dd); x += t + .002
                elif k < .86: q = fr.p(x + .05, y, c + .13); self.lathe(q[0], q[2], [(0, y), (.035, y), (.05, y + .06), (.03, y + .11), (.035, y + .13), (0, y + .12)], 7, r.choice(['dressed', 'gold', 'timber'])); x += .11
                else: x += r.uniform(.04, .12)

    @held
    def rack(self, fr, a, b, c, w=1., n=5):
        """Spears, swords and shields on two rails."""
        for h in (.42, .98): self.beam(fr.p(a - w / 2, b + h, c + .05), fr.p(a + w / 2, b + h, c + .05), .07, .08)
        for i in range(n):
            x = a - w / 2 + (i + .5) * w / n; k = self.r.random(); lean = self.r.uniform(-.03, .03)
            if k < .5: self.beam(fr.p(x, b, c + .17), fr.p(x + lean, b + 1.45, c + .07), .028); self.beam(fr.p(x + lean, b + 1.45, c + .07), fr.p(x + lean, b + 1.68, c + .06), .05, .012, 'iron')
            elif k < .8: self.beam(fr.p(x, b + .2, c + .12), fr.p(x, b + .95, c + .1), .055, .014, 'iron'); self.beam(fr.p(x - .1, b + .97, c + .1), fr.p(x + .1, b + .97, c + .1), .03, mat='gold'); self.beam(fr.p(x, b + .98, c + .1), fr.p(x, b + 1.14, c + .1), .03)
            else:
                q = [(x + .17 * math.cos(t), b + .72 + .2 * math.sin(t)) for t in (math.pi * j / 5 for j in range(6))] + [(x - .1, b + .5), (x, b + .38), (x + .1, b + .5)]
                self.dyed(self.r.choice([RED, BLUE, GREEN]), self.prism, fr, 'cloth', q, c + .1, c + .14); self.prism(fr, 'gold', [(x + .05 * math.cos(t), b + .72 + .05 * math.sin(t)) for t in (math.pi * j / 4 for j in range(8))], c + .14, c + .17)

    def bed(self, x, z, b, turn=0., s=1.):
        f = self.at(x, z, b, turn); L, W = .95 * s, .42 * s
        for i in (-1, 1):
            for k in (-1, 1): self.beam(f.p(i * L / 2, 0, k * W / 2), f.p(i * L / 2, .42 if i < 0 else .28, k * W / 2), .06)
            self.beam(f.p(-L / 2, .17, i * W / 2), f.p(L / 2, .17, i * W / 2), .05, .1)
        self.box(f, 'timber', -L / 2 - .02, -L / 2 + .02, .15, .4, -W / 2, W / 2); self.dyed(LINEN, self.box, f, 'cloth', -L / 2 + .02, L / 2 - .02, .17, .27, -W / 2 + .02, W / 2 - .02); self.dyed(PALE, self.block, f, -L * .36, .27, 0, .17, .07, W * .7, 'cloth', .03)
        self.dyed(self.r.choice([RED, BLUE, GREEN, BROWN]), self.box, f, 'cloth', -L * .16, L / 2, .2, .295, -W / 2 - .02, W / 2 + .02)

    def rug(self, x, z, b, L, W, turn=0., dye=RED):
        f = self.at(x, z, b, turn)
        for k, (e, t) in enumerate(((0, dye * .7), (.06, OCHRE), (.1, dye), (.2, BLUE * .6), (.24, OCHRE * .8), (.27, dye * .8))): self.dyed(t, self.box, f, 'cloth', -L / 2 + e, L / 2 - e, 0, .012 + k * .003, -W / 2 + e, W / 2 - e)

    @held
    def banner(self, fr, a, b, c, w=.6, h=1.6, dye=BLUE):
        self.beam(fr.p(a - w / 2 - .08, b, c + .05), fr.p(a + w / 2 + .08, b, c + .05), .04); n = 6; ys = [b - h * i / n for i in range(n + 1)]
        for i in range(n):
            t0, t1 = (.05 + .03 * math.sin(i * 1.3 + a)), (.05 + .03 * math.sin((i + 1) * 1.3 + a)); y0, y1 = ys[i], ys[i + 1]; half = w / 2
            q = [fr.p(a - half, y0, c + t0), fr.p(a + half, y0, c + t0), fr.p(a + half, y1, c + t1), fr.p(a - half, y1, c + t1)]
            uv = [(u * w, v) for u, v in ((0, y0), (1, y0), (1, y1), (0, y1))]; back = [tuple(p[k] - fr.n[k] * .012 for k in range(3)) for p in q]; self.convex('cloth', [q, back], [uv, uv], dye)
        for s in (-1, 1): self.beam(fr.p(a + s * w * .44, b, c + .09), fr.p(a + s * w * .44, b - h, c + .09), .03, .01, 'gold')
        y = b - h * .42; star = [(a + (w * (.3 if j % 2 == 0 else .1)) * math.sin(math.pi * j / 4), y + (w * (.38 if j % 4 == 0 else .3 if j % 2 == 0 else .1)) * math.cos(math.pi * j / 4)) for j in range(8)]; self.prism(fr, 'gold', star, c + .085, c + .1)

    @held
    def hearth(self, fr, a, b, c, w=1.15):
        """A fireplace under its hood, against the face `c`."""
        for s in (-1, 1): self.block(fr, a + s * (w / 2 - .11), b, c + .2, .22, .95, .4, bevel=.03); self.block(fr, a + s * (w / 2 - .11), b + .95, c + .24, .27, .12, .48, bevel=.03)
        self.block(fr, a, b + 1.07, c + .25, w + .1, .15, .5, bevel=.03); self.box(fr, 'dressed', a - w / 2 - .02, a + w / 2 + .02, b - .0, b + .06, c, c + .62)
        q = [fr.p(a - w / 2, b + 1.22, c + .46), fr.p(a + w / 2, b + 1.22, c + .46), fr.p(a + w * .26, b + 2.6, c + .16), fr.p(a - w * .26, b + 2.6, c + .16)]; k = [fr.p(a - w / 2, b + 1.22, c - .02), fr.p(a + w / 2, b + 1.22, c - .02), fr.p(a + w * .26, b + 2.6, c - .02), fr.p(a - w * .26, b + 2.6, c - .02)]
        self.convex('plaster', [q, k, [q[0], q[1], k[1], k[0]], [q[2], q[3], k[3], k[2]], [q[1], q[2], k[2], k[1]], [q[0], q[3], k[3], k[0]]])
        self.dyed(.14, self.box, fr, 'dressed', a - w / 2 + .22, a + w / 2 - .22, b + .06, b + .95, c - .01, c + .02)
        for i in range(4): self.beam(fr.p(a - .24 + i * .02, b + .1 + .05 * (i % 2), c + .14 + .06 * i), fr.p(a + .24 - i * .03, b + .12 + .05 * (i % 2), c + .2 + .04 * i), .075)
        for i in range(9): q = fr.p(a + self.r.uniform(-.2, .2), 0, c + self.r.uniform(.14, .32)); self.lathe(q[0], q[2], [(.0, b + .13), (.05, b + .2), (.03, b + .3), (0, b + self.r.uniform(.36, .55))], 5, 'glow')

    def chandelier(self, x, z, b, top, r=.42):
        for h in [b + .3 * i for i in range(int((top - b) / .3) + 1)]: self.beam((x, h, z), (x, min(top, h + .22), z), .025, mat='iron')
        self.lathe(x, z, [(r, b - .03), (r + .03, b), (r, b + .03), (r - .03, b), (r, b - .03)], 14, 'iron')
        for i in range(6): t = i * math.pi / 3; self.beam((x, b + .32, z), (x + r * math.cos(t), b, z + r * math.sin(t)), .014, mat='iron'); self.candle(x + r * math.cos(t), z + r * math.sin(t), b + .02)

    def rubble(self, x, z, b, r, n, big=.3):
        for _ in range(n):
            t, d, s = self.r.uniform(0, 6.283), r * math.sqrt(self.r.random()), self.r.uniform(.35, 1) * big; f = self.at(x + math.cos(t) * d, z + math.sin(t) * d, b - .04, self.r.uniform(0, 180))
            self.block(f, 0, self.r.uniform(0, .1) * (1 - d / r), 0, s, s * self.r.uniform(.4, .75), s * self.r.uniform(.6, 1), jit=.06, bevel=.04)

    # ---- out
    def pack(self, size, pad=1):
        """Lays every light chart on one square, as dense as it fits. Returns texels per cell."""
        lo = np.full((len(self.charts), 2), 1e9); hi = -lo
        for i, ch in enumerate(self.charts):
            q = [p for m, k in ch for p in self.faces[m][k][3]]
            if q: lo[i] = min(p[0] for p in q), min(p[1] for p in q); hi[i] = max(p[0] for p in q), max(p[1] for p in q)
        S = np.maximum(hi - lo, 0); used = [i for i in range(len(S)) if hi[i][0] > -1e8]; order = sorted(used, key=lambda i: -min(S[i]))
        def lay(d):
            W = np.ceil(S * d).astype(int) + 1 + 2 * pad; out = {}; x = y = row = 0
            for i in order:
                w, h = W[i]; rot = h > w; w, h = (h, w) if rot else (w, h)
                if w > size: return None
                if x + w > size: x, y, row = 0, y + row, 0
                if y + h > size: return None
                out[i] = (x + pad + .5, y + pad + .5, rot); x += w; row = max(row, h)
            return out
        a, b = 1., 200.
        for _ in range(12):
            m = (a + b) / 2
            if lay(m): a = m
            else: b = m
        self.place, self.dens, self.lo, self.size = lay(a), a, lo, size
        return a

    def objects(self, collection):
        out = []
        for mat, faces in self.faces.items():
            n = np.array([len(f[0]) for f in faces]); V = np.array([p for f in faces for p in f[0]], np.float32); U = np.array([p for f in faces for p in f[1]], np.float32); L = np.array([p for f in faces for p in f[3]], np.float64)
            lo = np.repeat(np.array([self.lo[f[2]] for f in faces]), n, 0); pl = np.repeat(np.array([self.place[f[2]] for f in faces], float), n, 0); C = np.repeat(np.array([np.ones(3) * f[4] for f in faces]), n, 0)
            q = (L - lo) * self.dens; q = np.where(pl[:, 2:] > 0, q[:, ::-1], q); L = ((pl[:, :2] + q) / self.size).astype(np.float32)
            start = np.concatenate([[0], np.cumsum(n)]); me = bpy.data.meshes.new(mat)
            me.from_pydata(np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1).tolist(), [], [tuple(range(start[i], start[i + 1])) for i in range(len(n))])
            me.uv_layers.new(name='UVMap').data.foreach_set('uv', U.ravel()); me.uv_layers.new(name='Light').data.foreach_set('uv', L.ravel())
            me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER').data.foreach_set('color', np.concatenate([np.minimum(1, C * COLOR_SCALE), np.ones((len(C), 1))], 1).astype(np.float32).ravel())
            me.attributes.new('_CUT', 'FLOAT_VECTOR', 'CORNER').data.foreach_set('vector', np.array([(p[0], p[1], 0) for f in faces for p in f[5]], np.float32).ravel())   # as a pair it would go out as a picture's coordinates too
            ob = bpy.data.objects.new(mat, me); collection.objects.link(ob); out.append(ob)
        return out
