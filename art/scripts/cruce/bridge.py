"""The bridge, its barbican, the town at its end and the siege before it, El cruce de Caladen, second map: every stone cut and laid over the
plan (packages/game-core/src/content/caladen-2.json). System Python, no Blender.
    python art/scripts/cruce/bridge.py [part ...]     # all of it, or only those parts, then its light (bake.py)
`fold` is (side, 0, 1) as in village.py; (x, z, -1) stands a piece on the ground at that point (works.ts)."""
import os

from mason import *

PLAN = json.loads((ROOT / 'packages/game-core/src/content/caladen-2.json').read_text(encoding='utf8'))
DECK = 6.04  # must match `deck` in woodland/dress.ts
X0, X1, ZN, ZS = 5.0, 18.0, 3.68, 10.32  # the bridge's faces
ARCHES = ((11.0, 1.45, 3.05, .62), (6.28, 2.75, .80, .40), (15.86, 2.75, .80, .40))  # middle, springing, inner radius, depth of the ring
PIERS = (7.53, 14.58)
COOL = np.array((1.02, 1.0, .97))
OAK = np.array((.70, .61, .53))
RAW = np.array((.60, .66, .70))  # green timber, felled for the siege
GREY = np.array((.74, .80, .88))  # oak that has stood three hundred years in the rain


class Bridge(Mason):
    def tone(self, p, soot=0.):
        """Each stone its own grey; green low down and in the damp, brown here and there."""
        r = self.rnd; v = r.uniform(.70, 1.18); c = COOL * v; k = r.random()
        if k < .10: c = c * (1.16, 1.0, .80)
        elif k < .18: c = c * (.74, .80, .92)
        damp = np.clip((3.4 - p[1]) * .22 + nz(p[0] * .7, p[1] * .7, p[2] * .7) * 1.1, 0, .8); return c * (1 - damp * np.array((.42, .22, .55))), float(np.clip(soot + nz(p[0] * .5, p[1] * .5, p[2] * .5 + 9) * .5, 0, 1))

    # ---------------------------------------------------------------- the bridge
    def span(self):
        """Three arches of old stone. Corbels and beam ends under the deck, a refuge corbelled out over each pier."""
        r = self.rnd
        for W, flip in ((Wall((X0, ZS), (X1, ZS), 0.), False), (Wall((X1, ZN), (X0, ZN), 0.), True)):
            at = lambda x: X1 - x if flip else x - X0
            def spans(v):
                out, u = [], 0.
                for x, sp, R, ring in sorted(ARCHES, key=lambda q: at(q[0])):
                    Rm = R + ring * .55
                    if v < sp + Rm: k = math.sqrt(max(0, Rm * Rm - max(0, v - sp) ** 2)); out.append((u, at(x) - k)); u = at(x) + k
                return [q for q in out + [(u, W.L)] if q[1] - q[0] > .06]
            self.courses(W, 0, W.L, -1.6, 5.42, spans)
            for x, sp, R, ring in ARCHES:
                n = 21 if R > 2 else 9
                for i in range(n):
                    a = math.pi * (i + .5) / n; d = np.array((math.cos(a), math.sin(a))); key = i == n // 2; hi = ring * (1.22 if key else r.uniform(.94, 1.06)); m = R + hi / 2; o = W.d * d[0] + UP * d[1]
                    p = W.at(at(x) + d[0] * m, sp + d[1] * m, -.20 + (.12 if key else .07)); col, k = self.tone(p); self.block('grey', p, (math.pi * m / n - .016, hi, .56), (np.cross(o, W.n), o, W.n), col * 1.14, .035, .012, mask=k)
                if R > 2:  # a hood of thin stones round the great arch, and a shield on its key
                    for i in range(34): a = math.pi * (i + .5) / 34; o = W.d * math.cos(a) + UP * math.sin(a); p = W.at(at(x), sp, .02) + o * (R + ring + .10); self.block('grey', p, (math.pi * (R + ring + .1) / 34 - .01, .15, .30), (np.cross(o, W.n), o, W.n), self.tone(p)[0] * 1.05, .03, .006)
                    self.shield(W.at(at(x), sp + R + ring * .62, .17), W, .34)
            for y, h, w in ((5.50, .15, .16), (5.66, .15, .28)):  # two moulded courses
                u = -.1
                while u < W.L: l = r.uniform(.7, 1.2); p = W.at(u + l / 2, y, w - .32); col, k = self.tone(p); self.block('grey', p, (l - .014, h, .64), W.B, col * 1.05, .045, .008, mask=k); u += l
            for u in np.arange(.55, W.L, .62):
                if not any(abs(u - at(x)) < 1.0 for x in PIERS): self.block('grey', W.at(u, 5.30, .08), (.20, .26, .34), W.B, COOL * r.uniform(.8, 1.1), .06, .012); self.block('grey', W.at(u, 5.12, .0), (.17, .16, .22), W.B, COOL * r.uniform(.75, 1.), .05, .012)
        for x, sp, R, ring in ARCHES:  # the barrels: their courses break joint
            n = 17 if R > 2 else 7
            for i in range(n):
                a = math.pi * (i + .5) / n; o = np.array((math.cos(a), math.sin(a), 0)); z = ZN + .3
                while z < ZS - .32: l = min(r.uniform(.7, 1.15), ZS - .3 - z); p = np.array((x, sp, z + l / 2)) + o * (R + .2 + r.uniform(-.012, .02)); col, k = self.tone(p, .1); self.block('grey', p, (math.pi * R / n + .03, .40, l - .016), (np.cross(o, (0, 0, 1.)), o, (0, 0, 1.)), col * .85, .025, .008, mask=k); z += l
            for q, W in ((x - R, Wall((x - R, ZS - .3), (x - R, ZN + .3), 0.)), (x + R, Wall((x + R, ZN + .3), (x + R, ZS - .3), 0.))): self.courses(W, 0, W.L, -1.6, sp)
        for x in PIERS:
            for zf, s in ((ZS, 1), (ZN, -1)):
                self.cutwater(x, zf, s, 3.5, 1.35, .85)
                if s > 0 or x > 9: self.refuge(x, zf, s)

    def shield(self, at, W, w):
        """The town's arms cut in stone: a tower over a bridge."""
        q = lambda u, v, o: at + W.d * u * w + UP * v * w + W.n * o; edge = [(-1, .9), (1, .9), (1, -.1), (.62, -.85), (0, -1.3), (-.62, -.85), (-1, -.1)]
        self.faces('grey', [(q(*edge[i][::1], 0), q(*edge[(i + 1) % 7], 0), q(*(np.array(edge[(i + 1) % 7]) * .8), .10), q(*(np.array(edge[i]) * .8), .10)) for i in range(6, -1, -1)] , COOL * 1.1)
        self.faces('grey', [(q(0, 0, .06), q(*(np.array(edge[(i + 1) % 7]) * .8), .10), q(*(np.array(edge[i]) * .8), .10), q(*(np.array(edge[i]) * .8), .10)) for i in range(7)][::-1], COOL * .8)
        for u, v, a, b in ((0, .12, .42, .75), (-.22, .56, .13, .2), (.0, .56, .13, .2), (.22, .56, .13, .2), (0, -.45, 1.1, .16)): self.block('grey', q(u, v, .10), (a * w, b * w, .10), W.B, COOL * 1.25, .012)

    def cutwater(self, x, zf, s, top, w=1.55, out=.66):
        A, P, B = (x - w / 2 * s, zf), (x, zf + out * s), (x + w / 2 * s, zf)
        for a, b in ((A, P), (P, B)): W = Wall(a, b, 0.); self.courses(W, 0, W.L, -1.6, top, ll=(.45, 1.), th=.4); self.courses(W, -.08, W.L + .08, -1.6, .55, ll=(.45, 1.), th=.4, out=.13)
        q = lambda p, y, k=1.: np.array((x + (p[0] - x) * k, y, zf + (p[1] - zf) * k)); apex = np.array((x, top + 1.05, zf + .02 * s))
        for a, b in ((A, P), (P, B)):
            lo, hi = q(a, top, 1.1), q(b, top, 1.1); self.faces('grey', [(lo, hi, apex, apex)], COOL * .82); self.faces('grey', [(q(a, top - .13, 1.1), q(b, top - .13, 1.1), hi, lo)], COOL * .7)

    def refuge(self, x, zf, s):
        """Where a cart is let by: half a hexagon carried out over the pier."""
        r = self.rnd; pts = lambda k: [(x - 1.02 * s, zf), (x - .60 * s, zf + .86 * s * k), (x + .60 * s, zf + .86 * s * k), (x + 1.02 * s, zf)]
        for y, h, k in ((4.62, .24, .30), (4.86, .24, .55), (5.10, .24, .80), (5.34, .70, 1.)):
            q = pts(k); [self.courses(Wall(a, b, 0.), 0, math.dist(a, b), y, y + h, th=.34, hh=(h, h), ll=(.35, .7)) for a, b in zip(q, q[1:])]
        q = pts(1.); self.faces('grey', [tuple(np.array((a, 5.98, b)) for a, b in (q if s > 0 else q)[::1])], COOL * .8)
        for a, b in zip(q, q[1:]):
            W = Wall(a, b, 0.); self.courses(W, 0, W.L, 6.0, 6.55, th=.26, ll=(.3, .6)); self.block('grey', W.at(W.L / 2, 6.62, -.12), (W.L + .1, .14, .42), W.B, COOL * r.uniform(1., 1.12), .045, .01)
        p = np.array((x, 6.69, zf + .72 * s)); self.turned('iron', p, [(.12, 0), (.05, .05), (.045, .5), (.10, .56)], .8, 8)  # a lamp on its stalk
        self.lamp(p + UP * .80, .9)

    def lamp(self, at, k=1., power=8.):
        for a in range(4): t = a * math.pi / 2 + .78; o = np.array((math.cos(t), 0, math.sin(t))) * .105 * k; self.rod(at + o - UP * .16 * k, at + o * .9 + UP * .14 * k, .012 * k, .9, n=5)
        self.block('glow', at, (.12 * k, .24 * k, .12 * k), None, (1.25, .85, .5), .02); self.block('iron', at - UP * .18 * k, (.24 * k, .04, .24 * k), None, .8, .01); self.turned('iron', at + UP * .13 * k, [(.17 * k, 0), (.03, .13 * k), (.03, .17 * k), (.001, .19 * k)], .9, 4); self.glow.append([*at, -power])

    def deck(self):
        """Oak laid lengthways over beams whose ends run out past the stone; older than anyone, mended where it gave."""
        r = self.rnd; broken = lambda x, z: z > 10.0 + .35 * nz(x * 3, 1.) and 10.8 < x < 13.15; z, row = 3.2, 0
        while z < 10.79:
            w = min(r.uniform(.23, .36), 10.8 - z); w = 10.8 - z if 10.8 - z - w < .15 else w; x = 5.32 - r.uniform(0, 1.9)
            while x < 17.72:
                l = r.uniform(1.6, 4.2); a, b = max(x, 5.32), min(x + l, 17.72 + r.uniform(-.05, .05)); x += l; bits = [(a, b)]
                if z + w > 10.05: bits = [(a, min(b, 10.8 + r.uniform(-.45, .15))), (max(a, 13.1 + r.uniform(-.1, .5)), b)]
                for a, b in bits:
                    if b - a < .12: continue
                    m = np.array(((a + b) / 2, z + w / 2)); t = r.uniform(.66, 1.12) * (1 - .22 * math.exp(-((abs(m[1] - 7) - 1.02) / .30) ** 2)); new = r.random() < .055
                    burn = max(math.exp(-((m[0] - u) ** 2 + (m[1] - v) ** 2) / q ** 2) for u, v, q in ((16.4, 8.7, .7), (9.4, 4.5, .45), (12.2, 9.4, .5))); col = np.array((1.18, 1.06, .86)) * r.uniform(.85, 1.05) if new else np.array((.93, .95, .98)) * t
                    y = 6.005 + r.uniform(-.012, .012); self.block('deck', (m[0], y, m[1]), (b - a - .014, .07, w - .02), None, col, .012, .005, r.random(2), mask=float(np.clip(burn * .85 + nz(m[0] * .6, m[1] * .6, 7.) * .25, 0, .78)))
                    for e in (a + .09, b - .09):
                        for q in (-.28, .28): self.block('iron', (e, y + .037, m[1] + q * w), (.032, .014, .032), None, .55, .006)
            z += w; row += 1
        self.faces('oak', [((5.4, 5.93, 10.28), (17.7, 5.93, 10.28), (17.7, 5.93, 3.25), (5.4, 5.93, 3.25))], (.12, .10, .08), uv=np.zeros((4, 2)))
        for x in np.arange(5.75, 17.6, .94):  # the beams' ends, each on its strut
            for zf, s in ((ZS, 1), (ZN, -1)):
                snapped = s > 0 and 11.0 < x < 13.0; e = .58 * (.55 if snapped else 1) + r.uniform(-.03, .03)
                if any(abs(x - q) < .95 for q in PIERS) and (s > 0 or x > 9): continue
                self.beam((x, 5.84, zf - .5 * s), (x, 5.84, zf + e * s), .22, .24, GREY * 1.1, bevel=.03, mask=.12)
                if not snapped: self.beam((x, 5.10, zf + .02 * s), (x, 5.76, zf + .44 * s), .13, .13, GREY, mask=.15); self.block('iron', (x, 5.84, zf + (e - .1) * s), (.245, .265, .05), None, .8, .006)
        self.block('iron', (5.36, 6.042, 7.), (.10, .02, 7.5), None, .6, .006)
        for x, z0, z1 in ((17.93, 3.5, 10.6), (5.14, 4.3, 9.7)):  # stone sills where the oak begins and ends
            z = z0
            while z < z1: l = min(r.uniform(.6, 1.1), z1 - z); self.block('grey', (x, 5.90, z + l / 2), (.46, .28, l - .014), None, COOL * r.uniform(.95, 1.2), .035, .01); z += l

    def rail(self, x0, x1, z, s, high, ragged=(False, False)):
        """Posts on the beam ends, two rails, a brace in each bay; rope where a rail was lost."""
        r = self.rnd; n = max(1, round((x1 - x0) / 1.05)); X = np.linspace(x0, x1, n + 1); lost = (ragged[0], *(False,) * (n - 1), ragged[1])
        for x, gone in zip(X, lost):
            h = high * (r.uniform(.4, .62) if gone else 1.); a, b = np.array((x, 5.72, z)), np.array((x + (r.normal(0, .06) if gone else 0), DECK + h, z + (.10 * s if gone else 0))); self.beam(a, b, .17, .17, GREY * 1.15, bevel=.025, mask=.1)
            if gone:
                for i in range(4): o = np.array((r.uniform(-.06, .06), 0, r.uniform(-.06, .06))); self.beam(b + o - UP * .05, b + o * 1.5 + UP * r.uniform(.05, .20), .035, .03, GREY * 1.5)
            else: self.block('iron', b - UP * .10, (.195, .05, .195), None, .8, .006); self.block('oak', b + UP * .035, (.23, .07, .23), None, GREY * 1.1, .02, uv=(.1, .3)); self.turned('oak', b + UP * .07, [(.10, 0), (.001, .12)], GREY, 4)
        for i, (a, b) in enumerate(zip(X, X[1:])):
            hang = lost[i] or lost[i + 1]; lo, hi = (a, b) if not lost[i] else (b, a)
            for v, w, h in ((high - .13, .10, .13), (high * .42, .08, .10)):
                p, q = np.array((lo, DECK + v, z)), np.array((hi, DECK + v, z))
                if hang: q = p + (q - p) * r.uniform(.45, .7) - UP * r.uniform(.05, .22)
                self.beam(p, q, w, h, GREY * 1.1, bevel=.018, mask=.08)
            if not hang and i % 2 == 0: self.beam((a + .05, DECK + .08, z), (b - .05, DECK + high - .22, z), .06, .08, GREY * .95, mask=.1)
            elif not hang: self.tube('cloth', [(a + (b - a) * t, DECK + high * .66 - .10 * math.sin(t * math.pi), z + .09 * s) for t in np.linspace(0, 1, 9)], .020, (1.1, .9, .62), 6)

    def parapets(self):
        r = self.rnd; self.deck(); N, S = 3.40, 10.62
        self.rail(5.9, 6.42, S, 1, .84); self.rail(8.62, 10.75, S, 1, .84, (False, True)); self.rail(13.2, 13.5, S, 1, .84, (True, False)); self.rail(15.62, 17.0, S, 1, .84); self.rail(8.72, 13.5, N, -1, 1.05); self.rail(15.62, 17.0, N, -1, 1.05)
        for z, s in ((3.86, -1), (10.14, 1)):  # a kerb of field stones to keep the wheels off the rail
            x = 5.9
            while x < 17.1:
                l = r.uniform(.34, .78)
                if not (s < 0 and x < 8.7) and not (s > 0 and 10.5 < x < 13.3): a = r.normal(0, .05); q = np.array((math.cos(a), 0, math.sin(a))); self.block('grey', (x + l / 2, 6.07, z + r.uniform(-.02, .02)), (l, r.uniform(.19, .26), r.uniform(.23, .28)), (q, UP, np.cross(q, UP)), self.tone((x, 6, z))[0] * 1.1, .045, .022)
                x += l + r.uniform(.01, .03)
        for z in (4.5, 9.5):  # the watchers at the town's end
            for a, b in (((5., z + .42), (5.84, z + .42)), ((5.84, z + .42), (5.84, z - .42)), ((5.84, z - .42), (5., z - .42)), ((5., z - .42), (5., z + .42))): self.courses(Wall(a, b, 0.), 0, .84, 4.6, 6.95, th=.3, ll=(.35, .84))
            self.block('grey', (5.42, 7.02, z), (1.08, .16, 1.08), col=COOL * 1.05, bevel=.05, rough=.01); self.watcher((5.42, 7.10, z))

    def watcher(self, at, k=1.):
        """A hooded warden leaning on a sword, looking down the bridge; three centuries of rain have had his face."""
        at = np.array(at, float); pr = np.array([(.40, 0), (.385, .12), (.34, .45), (.30, .85), (.29, 1.08), (.335, 1.26), (.30, 1.36), (.19, 1.44), (.165, 1.50), (.195, 1.62), (.185, 1.76), (.12, 1.90), (.015, 1.97)]) * k; h = np.linspace(0, pr[-1, 1], 60); R = np.interp(h, pr[:, 1], pr[:, 0]); t = np.linspace(0, 2 * math.pi, 44, endpoint=False)
        fold = 1 + (.13 * np.clip(1 - h / (1.15 * k), 0, 1))[:, None] * np.sin(t * 9 + 1.2 * np.sin(h * 2.2)[:, None]) + .02 * np.sin(t * 17 + h[:, None] * 5); face = (np.exp(-(((h - 1.63 * k) / (.12 * k)) ** 2))[:, None] * np.exp(-((np.angle(np.exp(1j * t))) / .42) ** 2)) * .42
        G = np.stack([at[0] + np.cos(t) * R[:, None] * (fold - face) * .86, at[1] + np.repeat(h[:, None], 44, 1), at[2] + np.sin(t) * R[:, None] * fold * 1.12], -1); shade = 1 - .75 * face / .42 - .25 * (fold < 1); self.grid('grey', G, COOL * 1.15 * shade[..., None], closed=True)
        x = at[0] + .37 * k; self.block('grey', (x, at[1] + .60 * k, at[2]), (.05, 1.05 * k, .11), None, COOL * 1.3, .02); self.block('grey', (x, at[1] + 1.10 * k, at[2]), (.07, .07, .40 * k), None, COOL * 1.3, .02); self.block('grey', (x, at[1] + 1.22 * k, at[2]), (.05, .20, .05), None, COOL * 1.2, .015)
        for s in (-1, 1): self.rock('grey', (x, at[1] + (1.20 + .05 * s) * k, at[2] + .03 * s), (.13, .10, .15), 3, (10, 7), .1, COOL * 1.2); self.tube('grey', [at + np.array(q) * k for q in ((.02, 1.24, .31 * s), (.16, 1.08, .33 * s), (.30, 1.16, .14 * s), (.36, 1.20, .03 * s))], np.array((.13, .12, .10, .07)) * k, COOL * 1.1, 10)

    def storey(self, V, y0, y1):
        """Plaster between oak, on one side of a jettied room; returns where its posts stand."""
        r, L, m = self.rnd, V.L, (y0 + y1) / 2 + .12; self.block('adobe', V.at(L / 2, m - .02, -.12), (L - .02, y1 - y0 - .2, .20), V.B, np.array((1.0, .93, .84)) * r.uniform(.9, 1.), .02); B = np.linspace(.09, L - .09, max(3, round(L / .8) + 1))
        for v in (y0 + .18, m, y1 - .02): self.beam(V.at(-.06, v, .0), V.at(L + .06, v, .0), .17, .15, OAK * .8, bevel=.02, mask=.1)
        for u in B: self.beam(V.at(u, y0 + .1, .01), V.at(u, y1, .01), .15, .14, OAK * .8, bevel=.02, mask=.1)
        for u0, u1 in zip(B, B[1:]): u0, u1 = (u0, u1) if r.random() < .5 else (u1, u0); k = math.copysign(.06, u1 - u0); self.beam(V.at(u0 + k, y0 + .26, .0), V.at(u1 - k, m - .08, .0), .09, .10, OAK * .8, mask=.1)
        return B

    def toll(self):
        """The toll house on the bridge's northern pier: stone below, a jettied room over it, a slate hood and the bell that warns the town."""
        r = self.rnd; x0, x1, z0, z1 = 5.95, 8.55, .75, 3.40; mid, top = DECK + 2.15, DECK + 3.95; Q = lambda o: [(x0 - o, z1 + o), (x1 + o, z1 + o), (x1 + o, z0 - o), (x0 - o, z0 - o)]; q = Q(0.); c = np.array(((x0 + x1) / 2, 0, (z0 + z1) / 2))
        for i in range(4):
            W = Wall(q[i], q[(i + 1) % 4], 0.); door = i == 0; hole = (lambda u, v: abs(u - 1.3) < .46 and DECK - .1 < v < DECK + 1.72) if door else (lambda u, v: False)
            self.courses(W, 0, W.L, -1.2, mid, gone=hole, fold=(DECK + .7, 1), hh=(.24, .38)); self.courses(W, -.1, W.L + .1, -1.2, 1.4, out=.14, hh=(.3, .42)); self.side(1)
            for v in np.arange(-1., mid - .2, .56):  # quoins
                self.side(1 if v > DECK + .7 else None); k = int(v / .56) % 2; self.block('grey', W.at(.22 if k else .15, v + .28, -.13), (.46 if k else .32, .50, .34), W.B, COOL * r.uniform(1.0, 1.2), .035, .012)
            self.side(1); V = Wall(Q(.30)[i], Q(.30)[(i + 1) % 4], 0.); L = V.L
            for u in np.arange(.25, L, .52): self.beam(V.at(u, mid + .02, -.6), V.at(u, mid + .02, .07), .15, .18, OAK * .9, bevel=.02, mask=.1); self.beam(V.at(u, mid - .42, -.32), V.at(u, mid - .02, -.05), .10, .11, OAK * .9, mask=.1)
            B = self.storey(V, mid, top)
            if i < 2:
                for u in ((B[0] + B[1]) / 2, (B[2] + B[3]) / 2, (B[3] + B[4]) / 2)[: 3 - i]: self.window(V, u, top - .44, .36, .50)
            if i == 1: self.window(W, 1.35, DECK + 1.15, .34, .58)
        W = Wall(q[0], q[1], 0.)  # the door, in a pointed frame
        for i in range(5): self.block('oak', W.at(1.3 - .36 + i * .18, DECK + .80, -.20), (.172, 1.62, .08), W.B, OAK * r.uniform(1., 1.4), .012, .004, r.random(2))
        for v in (.35, 1.25): self.block('iron', W.at(1.3, DECK + v, -.15), (.84, .06, .02), W.B, .8, .004)
        self.ring('iron', W.at(1.58, DECK + .8, -.12), .06, .013, .9, W.n)
        for s in (-1, 1):
            for v in (.28, .84, 1.4): self.block('grey', W.at(1.3 + .52 * s, DECK + v, -.08), (.22, .54, .42), W.B, COOL * r.uniform(1.05, 1.2), .04, .01)
        self.block('grey', W.at(1.3, DECK + 1.80, -.08), (1.34, .26, .44), W.B, COOL * 1.15, .05, .01); self.lamp(W.at(2.18, DECK + 1.55, .24), .8, 7.); self.beam(W.at(2.18, DECK + 1.82, -.05), W.at(2.18, DECK + 1.82, .32), .05, .05, slot='iron', col=.8)
        o, y0, y1 = .62, top - .12, top + 2.55; e = [np.array((a, y0, b)) for a, b in Q(o)]; k = [np.array((a + (c[0] - a) * .30, y0 + .75, b + (c[2] - b) * .30)) for a, b in Q(o)]; R = [np.array((c[0] - .45, y1, c[2])), np.array((c[0] + .45, y1, c[2]))]; up = [R[0], R[1], R[1], R[0]]
        for i in range(4): j = (i + 1) % 4; self.slates(e[i], e[j], k[j], k[i]); self.slates(k[i], k[j], up[j], up[i]); self.beam(e[i] - UP * .06, e[j] - UP * .06, .09, .16, OAK * .7)
        b = np.array((c[0], y1 - .25, c[2]))  # the bell under its own little hood
        for s in (-1, 1):
            for t in (-1, 1): self.beam(b + (.30 * s, 0, .30 * t), b + (.28 * s, 1.05, .28 * t), .10, .10, OAK, mask=.1)
        self.turned('iron', b + UP * .40, [(.20, 0), (.17, .05), (.12, .22), (.09, .30), (.001, .34)], np.array((1.5, 1.1, .6)), 14); self.beam(b + (-.3, .82, 0), b + (.3, .82, 0), .07, .07, OAK)
        h = [b + np.array((s * .52, .98, t * .52)) for s, t in ((-1, 1), (1, 1), (1, -1), (-1, -1))]; tip = b + UP * 2.5
        for i in range(4): self.slates(h[i], h[(i + 1) % 4], tip, tip)
        self.rod(tip - UP * .1, tip + UP * .8, .022, .9); self.block('iron', tip + UP * .55 + np.array((.18, 0, 0)), (.36, .16, .015), None, 1., .004)
        self.block('grey', (x0 + .35, top + 1.2, z0 + .5), (.55, 3.2, .5), None, COOL * .85, .03, .01); self.block('grey', (x0 + .35, top + 2.85, z0 + .5), (.7, .14, .64), None, COOL, .03, .01); self.side(None)

    def pave(self):
        """Worn flags of no set shape; the climb into the town keeps its slope."""
        G = PLAN['rows']; solid = lambda px, pz: px > 17 and G[int(pz)][min(43, int(px))] == '#'
        stands = lambda x, z: not (5.3 < x < 17.78) and (x > 5.2 or 4.8 < z < 9.2) and not (solid(x, z) and all(solid(x + a, z + b) for a in (-.12, .12) for b in (-.12, .12)))
        self.sheet(lambda u, v, w: np.stack([u, DECK + np.maximum(0, 5.5 - u) * .5 - .015 + w, v], -1), UP, 2.0, 25.0, 3.98, 10.02, 'flags', keep=stands, th=.12, flip=True, wave=.02, step=.066)
        self.faces('grey', [((17.6, DECK - .13, ZS - .1), (25, DECK - .13, ZS - .1), (25, DECK - .13, ZN + .1), (17.6, DECK - .13, ZN + .1)), ((1.9, DECK + 1.67, 9.2), (5.5, DECK - .13, 9.2), (5.5, DECK - .13, 4.8), (1.9, DECK + 1.67, 4.8))], (.13, .13, .12))
        self.block('grey', (25.02, DECK - .2, 7.), (.2, .4, 4.1), col=COOL * .7, bevel=.05, rough=.02)

    # ---------------------------------------------------------------- the barbican
    def tower(self, x0, x1, z0, z1, base, high, side, torn=lambda x, z: 99., slits=(), soot=0., roof=0., foot=0.):
        """A square tower: battered foot, quoins, moulded courses, loops with a light in them, a crown carried on corbels. `torn(x, z)`: the height it is broken off at."""
        r = self.rnd; line = DECK + .66; up = lambda v: self.side(side if v > line else None); c = np.array(((x0 + x1) / 2, 0, (z0 + z1) / 2)); Q = lambda o: [(x0 - o, z1 + o), (x1 + o, z1 + o), (x1 + o, z0 - o), (x0 - o, z0 - o)]
        whole = lambda W, u, v: v < torn(*W.at(u, 0, -.1)[[0, 2]])
        for i in range(4):
            W = Wall(Q(0)[i], Q(0)[(i + 1) % 4], 0.); mine = [(u, v) for f, u, v in slits if f == i]
            self.courses(W, 0, W.L, base, high, gone=lambda u, v: not whole(W, u, v) or any(abs(u - p) < .3 and abs(v - q) < .55 for p, q in mine), fold=(line, side), soot=soot, hh=(.26, .40), ll=(.34, .82))
            for o, top in ((.12, foot), (.25, foot - 1.1)) if foot else ():  # the battered foot, each step capped by a weathered ledge
                F = Wall(Q(o)[i], Q(o)[(i + 1) % 4], 0.); self.courses(F, 0, F.L, base, top, hh=(.32, .46), ll=(.45, 1.), th=.3); u = -.04
                while u < F.L: l = r.uniform(.5, .95); self.block('grey', F.at(u + l / 2, top + .02, -.15), (l - .014, .17, .44), F.B, COOL * r.uniform(.85, 1.1), .05, .014); u += l
            for k, v in enumerate(np.arange(base, high - .3, .58)):  # quoins
                for u, s in ((0, 1), (W.L, -1)):
                    l = .56 if (k + i) % 2 else .34
                    if whole(W, u + .2 * s, v + .3): up(v); p = W.at(u + s * (l / 2 - .03), v + .29, -.13); self.block('grey', p, (l, .545, .36), W.B, self.tone(p, soot)[0] * 1.12, .04, .012, mask=soot * .6)
            for v, o in ((DECK - .22, .09), ((DECK + high) / 2 + .2, .07)):
                u = -.1
                while u < W.L: l = r.uniform(.6, 1.); up(v); (whole(W, u + l / 2, v)) and self.block('grey', W.at(u + l / 2, v, o - .18), (l - .014, .17, .46), W.B, COOL * r.uniform(.9, 1.15), .045, .01, mask=soot * .5); u += l
            for p, q in mine:
                self.side(side)
                for k in (-1, 1): self.block('grey', W.at(p + k * .20, q, -.2), (.26, 1.16, .38), W.B, COOL * r.uniform(1., 1.15), .03, .01)
                self.block('grey', W.at(p, q + .64, -.15), (.8, .2, .44), W.B, COOL * 1.1, .03, .01); self.block('grey', W.at(p, q - .64, -.14), (.8, .18, .46), W.B, COOL, .03, .01); self.block('glow', W.at(p, q, -.33), (.16, 1.0, .02), W.B, (1., .8, .55), .002)
            self.side(side); n = max(2, round(W.L / .52)); V = Wall(Q(.30)[i], Q(.30)[(i + 1) % 4], 0.)  # the crown
            for u in np.linspace(.12, W.L - .12, n + 1):
                if whole(W, u, high - .2): self.block('grey', W.at(u, high - .13, .12), (.22, .27, .40), W.B, COOL * r.uniform(.85, 1.1), .05, .012, mask=soot * .5); self.block('grey', W.at(u, high - .38, .03), (.20, .25, .24), W.B, COOL * r.uniform(.8, 1.), .06, .012, mask=soot * .5)
            self.courses(V, 0, V.L, high, high + .52, gone=lambda u, v: not whole(V, u, v), th=.34, hh=(.26, .26), ll=(.4, .8), soot=soot, fold=(line, side)); self.side(side); m = max(2, round(V.L / 1.02)); g = V.L / (m - .42)
            for k in range(m):
                u = k * g + g * .29
                if whole(V, u, high + .8): self.block('grey', V.at(u, high + .80, -.17), (g * .58, .56, .33), V.B, self.tone(V.at(u, high, 0), soot)[0] * 1.05, .035, .012, mask=soot * .5); self.block('grey', V.at(u, high + 1.13, -.17), (g * .58 + .12, .13, .45), V.B, COOL * 1.08, .045, .01, mask=soot * .4)
        n, m = max(1, round((x1 - x0 - .5) / .52)), max(1, round((z1 - z0 - .5) / .52)); dx, dz = (x1 - x0 - .5) / n, (z1 - z0 - .5) / m
        for i in range(n):  # rubble where it is open to the sky
            for j in range(m):
                x, z = x0 + .25 + (i + .5) * dx, z0 + .25 + (j + .5) * dz; y = min(high + .1, torn(x, z)) - r.uniform(.05, .35)
                self.side(None); self.block('grey', (x, DECK + r.uniform(.12, .5), z), (dx + .02, .6, dz + .02), None, COOL * r.uniform(.6, 1.), .06, .05)
                if r.random() < .3: self.rock('grey', (x, DECK + .85, z), np.array((1, .7, 1)) * r.uniform(.3, .5), i * 9 + j, (9, 6), .2, COOL * r.uniform(.7, 1.05))
                self.side(side); a = r.normal(0, .12); q = np.array((math.cos(a), 0, math.sin(a))); self.block('grey', (x, y - .3, z), (dx + .10, .6, dz + .10), (q, UP, np.cross(q, UP)), COOL * r.uniform(.5, .85), .06, .05, mask=soot)
                if torn(x, z) < high:
                    for _ in range(3): self.tossed((x + r.uniform(-.22, .22), y + r.uniform(.0, .10), z + r.uniform(-.22, .22)), r.uniform(.16, .40), mask=soot)
        if roof:  # a steep slate hood behind the battlements; part of it has gone and shows its rafters
            e = [np.array((a, high + .42, b)) for a, b in Q(-.12)]; k = .45 * abs(x1 - x0 - (z1 - z0)); R = [np.array((c[0] - k, high + roof, c[2])), np.array((c[0] + k, high + roof, c[2]))]; T = [R[0], R[1], R[1], R[0]]
            for i in range(4):
                j = (i + 1) % 4; self.slates(e[i], e[j], T[j], T[i], (lambda q: nz(q[0] * .9, q[1] * .9, q[2] * .9 + 2.) > .20) if i in (0, 1) else None)
                for t in np.linspace(.04, .96, 9): self.beam(e[i] + (e[j] - e[i]) * t - UP * .07, T[i] + (T[j] - T[i]) * t - UP * .07, .08, .12, OAK * .7, mask=.2)
                self.faces('slate', [(e[i] - UP * .16, e[j] - UP * .16, T[j] - UP * .16, T[i] - UP * .16)], (.06, .06, .08)); self.beam(e[i], T[i], .13, .10, OAK * .6)
            self.rod(R[1], R[1] + UP * 1.5, .03, .9); self.flag(R[1] + UP * .75)
        self.side(None)

    def tossed(self, at, k, **kw):
        """A squared stone that fell and lies as it fell."""
        r = self.rnd; q, _ = np.linalg.qr(np.array((UP, *np.eye(3)[::2])).T[:, [1, 0, 2]] + r.normal(0, .28, (3, 3))); a = r.uniform(0, 6.3); T = np.array(((math.cos(a), 0, math.sin(a)), (0, 1, 0), (-math.sin(a), 0, math.cos(a)))); q = (T @ q).T; q[2] = np.cross(q[0], q[1]); self.block('grey', at, np.array((r.uniform(1., 1.7), r.uniform(.55, .85), r.uniform(.8, 1.2))) * k, tuple(q), COOL * r.uniform(.65, 1.1), .03, .035, **kw)

    def flag(self, at, w=1.15, h=.62):
        n, m = 14, 7; U, V = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, m)); P = at + np.stack([U * w * .8, (V - .5) * h * (1 - .45 * U) + .05 * np.sin(U * 6), -U * w * .55 + .10 * np.sin(U * 7.5 + V)], -1); c = np.empty((m, n, 3)); c[:] = (.06, .13, .36); c[np.abs(V - .5) < .14] = (.72, .54, .20); self.grid('cloth', P, c, flip=True); self.grid('cloth', P + (0, 0, .01), c * .8)

    def pennon(self, W, u, top, w, l):
        """The town's colours hung down a wall: a white tower on blue, a gold hem, its foot in tatters."""
        n, m = 22, 52; U, V = np.meshgrid(np.linspace(-.5, .5, n), np.linspace(0, 1, m)); hem = 1 - .10 * np.abs(np.array([nz(a * 9, 3., 1.) for a in U[0]])) - .12 * (np.abs(U[0]) < .5) * (1 - np.abs(U[0]) * 2)
        P = np.stack([[W.at(u + a * w, top - v * l * h, .10 + .05 * math.sin(a * 11 + v * 2.) * (.3 + v) + .06 * v * math.sin(v * 5.)) for a, h in zip(q, hem)] for q, v in zip(U, V[:, 0])]); c = np.empty((m, n, 3)); c[:] = (.05, .11, .33); x, y = np.abs(U), V
        mark = ((x < .15) & (y > .30) & (y < .60)) | ((x < .22) & (y > .24) & (y < .31) & (np.floor((U + .22) / .088) % 2 == 0)) | ((x < .30) & (y > .60) & (y < .65)); c[mark] = (.92, .87, .76); c[(x < .055) & (y > .47) & (y < .60)] = (.05, .11, .33); c[(x > .43) | (y < .05)] = (.74, .52, .18); c *= (1 - .5 * np.clip((y - .7) / .3, 0, 1))[..., None]
        self.grid('cloth', P, c, flip=True); self.beam(W.at(u - w * .58, top + .02, .12), W.at(u + w * .58, top + .02, .12), .06, .06, OAK); [self.turned('iron', W.at(u + w * .6 * s, top + .02, .12), [(.001, 0), (.05, .03), (.05, .07), (.001, .1)], 1.2, 8, W.d * s) for s in (-1, 1)]

    def hoarding(self, W, u0, u1, y, burn, side):
        """The timber gallery the defenders hung outside the wall, half of it on fire."""
        r = self.rnd; self.side(side); U = np.arange(u0 + .1, u1, .62)
        for u in U: k = burn(u); self.beam(W.at(u, y, -.3), W.at(u, y, .92), .15, .17, OAK, mask=k); self.beam(W.at(u, y - .72, .02), W.at(u, y - .05, .78), .11, .12, OAK, mask=k); h = 1.45 * (1 - .75 * max(0, k - .5)); self.beam(W.at(u, y, .84), W.at(u + r.normal(0, .03), y + h, .84), .12, .12, OAK, mask=k)
        for w in np.arange(.12, .92, .2): self.beam(W.at(u0, y + .10, w), W.at(u1 - r.uniform(0, .3), y + .10, w), .19, .05, OAK * r.uniform(.7, 1.1), roll=0, mask=.3)
        for u in np.arange(u0 + .08, u1, .19):
            k = burn(u); h = (.95 if int(u * 5) % 5 else .55) * (1 - .8 * max(0, k - .45))
            if r.random() > max(0, k - .4) * 1.3: self.block('oak', W.at(u, y + .1 + h / 2, .93), (.175, h, .045), W.B, OAK * r.uniform(.7, 1.1), .008, .01, r.random(2), mask=min(1, k + r.uniform(-.1, .1)))
        if burn(u0) < .6: q = [W.at(a, b, c) for a, b, c in ((u0 - .1, y + 1.45, 1.12), ((u0 + u1) / 2, y + 1.45, 1.12), ((u0 + u1) / 2, y + 2.0, -.1), (u0 - .1, y + 2.0, -.1))]; self.slates(*q)

    def barbican(self):
        r = self.rnd; tooth = lambda x, z, s: .55 * (math.sin((x + z) * 4.4 + s) > .1)
        lame = lambda x, z: DECK + 5.4 - 3.4 * math.exp(-((x - 24.9) ** 2 + (z - 2.6) ** 2) / 2.6) - 1.5 * (x > 23.6) * (1 + nz(x, z, 2.)) + .5 * nz(x * 1.3, z * 1.3, 14.) + tooth(x, z, 2.) * .4
        stump = lambda x, z: DECK + 3.0 + 1.3 * nz(x * .6, z * .6, 24.) + tooth(x, z, 1.) * .8
        stub = lambda x, z: DECK + 2.2 + 1.2 * nz(x * .7, z * .7, 34.) - 1.3 * math.exp(-((x - 24.6) ** 2 + (z - 10.) ** 2) / 1.2)
        self.tower(17.1, 20.95, 1.35, 4.98, 3.6, DECK + 4.7, 1, slits=((0, .85, 8.35), (0, 2.95, 8.35), (1, 1.6, 9.4)), soot=.04, roof=3.6, foot=5.2); self.tower(22.05, 24.95, 1.35, 4.98, 3.6, DECK + 3.9, 1, lame, ((0, 1.45, 8.3),), .16, foot=5.2)
        self.tower(17.1, 20.95, 9.02, 11.0, -.9, DECK + 3.4, 3, stump, foot=4.6); self.tower(22.05, 24.95, 9.02, 11.0, 1.0, DECK + 3.4, 3, stub, soot=.12, foot=4.8)
        S, E = Wall((22.05, 4.98), (24.95, 4.98), 0.), Wall((24.95, 4.98), (24.95, 1.35), 0.); self.hoarding(E, .1, 3.5, DECK + 2.9, lambda u: .35 + .2 * u, 1)
        A = Wall((17.1, 4.98), (20.95, 4.98), 0.); self.pennon(A, 1.90, DECK + 4.15, 1.05, 2.75)
        self.fires += [[24.2, DECK + 3.0, 2.9, 1.15], [25.3, DECK + 3.1, 1.9, .95], [23.4, DECK + 3.6, 2.2, .7]]; self.smoke += [[24.4, DECK + 3.6, 2.2, .9]]; self.glow += [[25.5, DECK + 4.6, 3.4, 34.]]
        # the gate: piers, an arch between them, the portcullis drawn up into it
        self.keep(20.98, 22.02, 2.7, 5.98, lambda x, z: DECK + 3.35, 4.9, 0); self.keep(20.98, 22.02, 8.02, 10.7, lambda x, z: DECK + (3.35 if z < 9.1 else .85) + .2 * nz(x, z, 2.), 1.0, 0)
        F = Wall((20.8, 11.02), (22.2, 11.02), 0.); self.courses(F, 0, F.L, -.9, DECK + .62); u = 0  # the two towers' feet are one wall under the gate
        for y, w in ((DECK + .60, -.14), (DECK - .22, -.09)):
            for u in (0, .7): self.block('grey', F.at(u + .35, y, w), (.69, .17, .46), F.B, COOL * r.uniform(.9, 1.15), .045, .012)
        for i in range(11): a = math.pi * (i + .5) / 11; o = np.array((0, math.sin(a), math.cos(a))); p = np.array((21.5, DECK + 1.72, 7.)) + o * 1.22; col, k = self.tone(p); self.block('grey', p, (1.12, .40, math.pi * 1.22 / 11 - .012), ((1, 0, 0), o, np.cross((1., 0, 0), o)), col * 1.12, .035, .012, mask=k)
        for W in (Wall((22.02, 8.02), (22.02, 5.98), 0.), Wall((20.98, 5.98), (20.98, 8.02), 0.)):
            self.courses(W, 0, 2.04, DECK + 1.8, DECK + 3.5, lambda v: ((0, 2.04),) if v > DECK + 3.14 else ((0, 1.02 - math.sqrt(1.42 ** 2 - (v - DECK - 1.72) ** 2)), (1.02 + math.sqrt(1.42 ** 2 - (v - DECK - 1.72) ** 2), 2.04)) if v > DECK + 2.75 else (), th=.5)
        self.shield((22.10, DECK + 3.02, 7.), Wall((22.02, 8.02), (22.02, 5.98), 0.), .30)
        for z in (5.6, 6.55, 7.45, 8.4): self.block('grey', (21.5, DECK + 3.78, z), (1.1, .5, .52), None, self.tone((21.5, 9.5, z))[0] * 1.05, .04, .015)
        for z in np.linspace(6.16, 7.84, 7): y = DECK + 2.02; self.beam((21.5, y, z), (21.5, DECK + 2.9, z), .075, .06, OAK * .8); self.turned('iron', (21.5, y + .02, z), [(.05, 0), (.001, .17)], 1., 6, -UP)
        for y in (2.22, 2.52): self.beam((21.5, DECK + y, 6.1), (21.5, DECK + y, 7.9), .09, .05, OAK * .8)
        for x, y in ((18.35, 2.05), (20.6, 2.05), (22.55, 1.95), (24.45, 1.85)): self.torch((x, DECK + y, 4.98), (0, 0, 1.), 6.)
        self.torch((20.98, DECK + 1.75, 5.5), (-1., 0, 0), 5.); self.torch((22.02, DECK + 1.75, 5.5), (1., 0, 0), 5.)
        for x in (18.2, 19.9): self.buttress(x, 11.0, -.9, 5.3)
        for i in range(64):  # what came down from them
            x, z = r.uniform(17.2, 24.8), (r.uniform(5.0, 5.32) if r.random() < .55 else r.uniform(8.72, 9.0))
            if not 20.9 < x < 22.1: self.tossed((x, DECK + .06, z), .10 + .24 * r.random() ** 2)
        for i in range(44): t = r.random(); self.tossed((25.05 + 1.1 * t, DECK + .22 * (1 - t) - .03, r.uniform(1.4, 4.7)), .13 + .27 * r.random() ** 1.6, mask=.15)

    def buttress(self, x, z, y0, y1, w=.8):
        for k, o in enumerate((.95, .62, .32)):
            a, b = y0, y0 + (y1 - y0) * (k + 1) / 3; W = Wall((x - w / 2, z + o), (x + w / 2, z + o), 0.); self.courses(W, 0, w, a, b, ll=(.38, .8), th=o + .1); self.faces('grey', [((x - w / 2, b, z + o + .03), (x + w / 2, b, z + o + .03), (x + w / 2, b + .34, z + o - .30), (x - w / 2, b + .34, z + o - .30))], COOL * .95)

    def keep(self, x0, x1, z0, z1, top, base, side, soot=0.):
        """Four faces of ashlar and the rubble between them, torn off at top(x, z)."""
        r = self.rnd
        for a, b in (((x0, z1), (x1, z1)), ((x1, z1), (x1, z0)), ((x1, z0), (x0, z0)), ((x0, z0), (x0, z1))): W = Wall(a, b, 0.); self.courses(W, 0, W.L, base, 13., gone=lambda u, v: v > top(*W.at(u, 0, -.1)[[0, 2]]), fold=(DECK + .6, side) if side else None, soot=soot, hh=(.28, .44))
        for z in np.arange(z0 + .25, z1, .5): self.block('grey', ((x0 + x1) / 2, top((x0 + x1) / 2, z) - .35, z), (x1 - x0 - .2, .6, .52), None, COOL * r.uniform(.7, 1.), .06, .04)

    def torch(self, at, n, power=13.):
        at, n = np.array(at, float), np.array(n, float); tip = at + n * .34 + UP * .22
        self.block('iron', at + n * .02 - UP * .1, (.12, .34, .04) if abs(n[2]) else (.04, .34, .12), None, .8, .008); self.rod(at - UP * .12, tip - UP * .12, .022, .8); self.rod(tip - UP * .42 - n * .06, tip + UP * .02, .035, OAK, 'oak', mask=.4); self.ring('iron', tip - UP * .10, .062, .014, .9); self.rod(tip - UP * .06, tip + UP * .10, .055, .5, 'oak', mask=1.)
        self.fires.append([*(tip + UP * .02), .42]); self.glow.append([*(tip + n * .2 + UP * .5), -power])

    def baskets(self):
        """Iron cressets on the north parapet."""
        for x in (9.75, 12.45, 16.35):
            at = np.array((x, DECK + 1.50, 3.40)); self.beam(at - UP * 1.7, at + UP * .03, .15, .15, GREY * 1.1, bevel=.02); self.turned('iron', at, [(.13, 0), (.05, .05), (.045, .22), (.10, .28)], .8, 8)
            for i in range(8): a = i * math.pi / 4; o = np.array((math.cos(a), 0, math.sin(a))); self.rod(at + UP * .26 + o * .09, at + UP * .52 + o * .21, .012, .9, n=5)
            self.ring('iron', at + UP * .40, .16, .013, .9); self.ring('iron', at + UP * .52, .21, .016, .9)
            for i in range(5): a = i * 2.4; o = np.array((math.cos(a), 0, math.sin(a))); self.rod(at + UP * .34 - o * .12, at + UP * (.46 + i * .015) + o * .13, .035, CHAR, 'oak', mask=1.)
            self.fires.append([*(at + UP * .44), .62]); self.glow.append([x, float(at[1]) + .9, 3.8, 26.])

    # ---------------------------------------------------------------- the town
    def window(self, W, u, v, w=.34, h=.56, lit=1.):
        self.block('oak', W.at(u, v, .02), (w + .16, h + .16, .10), W.B, OAK * .55, .015, uv=(0, 0)); self.block('glow', W.at(u, v, .075), (w, h, .012), W.B, np.array((1., .72, .40)) * lit, .002)
        self.block('oak', W.at(u, v, .09), (.035, h, .025), W.B, OAK * .5, .004, uv=(0, 0)); self.block('oak', W.at(u, v + .06, .09), (w, .035, .025), W.B, OAK * .5, .004, uv=(0, 0)); self.block('grey', W.at(u, v - h / 2 - .13, .06), (w + .3, .09, .2), W.B, COOL, .02)

    def turret(self, x, z, rad, foot, eave, cone):
        """A round tower on the rock, corbelled out under a tall cone."""
        r = self.rnd; n = 14; self.drum(x, z, rad, foot, eave); self.drum(x, z, rad * 1.06, foot, foot + .8)
        self.turned('grey', (x, foot, z), [(rad - .22, 0), (rad - .22, eave - foot)], (.15, .15, .16), 12)
        for i in range(n):
            a = i * 2 * math.pi / n; k = np.array((math.cos(a), 0, math.sin(a))); self.block('grey', np.array((x, eave - .22, z)) + k * (rad + .08), (.18, .36, .30), (np.cross(UP, k), UP, k), COOL * r.uniform(.8, 1.05), .04, .01)
        for a in (-.45, .55, 1.6, 2.5):
            k = np.array((math.cos(a), 0, math.sin(a))); t = np.cross(UP, k); c = np.array((x, 0, z)) + k * rad; W = Wall((c - t * .5)[[0, 2]], (c + t * .5)[[0, 2]], eave - 1.1)
            if W.n.dot(k) < 0: W = Wall((c + t * .5)[[0, 2]], (c - t * .5)[[0, 2]], eave - 1.1)
            self.window(W, .5, 0, .26, .46, 1. if a < 2 else .5)
        m, R0 = 16, rad + .42; ring = lambda rr, y, i: np.array((x + rr * math.cos(-i * 2 * math.pi / m), y, z + rr * math.sin(-i * 2 * math.pi / m)))
        for i in range(m):  # it flares at the eaves
            self.slates(ring(R0, eave - .12, i), ring(R0, eave - .12, i + 1), ring(R0 * .74, eave + cone * .17, i + 1), ring(R0 * .74, eave + cone * .17, i)); self.slates(ring(R0 * .74, eave + cone * .17, i), ring(R0 * .74, eave + cone * .17, i + 1), ring(.03, eave + cone, i + 1), ring(.03, eave + cone, i))
        self.rod((x, eave + cone - .1, z), (x, eave + cone + .7, z), .025, .9); self.turned('iron', (x, eave + cone + .1, z), [(.001, -.08), (.08, 0), (.001, .08)], 1.2, 8)

    def townhouse(self, x, z, w, d, high, a, seed, lit=(1, 1, 0)):
        """A house of the town: stone below, plaster and oak above, slate over all; its deep foot stands in the rock."""
        r = self.rnd; self.fold = (x, z, -1); c, s = math.cos(a), math.sin(a); P = lambda u, v: (x + u * c - v * s, z + u * s + v * c); q = [P(-w / 2, d / 2), P(w / 2, d / 2), P(w / 2, -d / 2), P(-w / 2, -d / 2)]; mid = 1.5
        for i in range(4):
            W = Wall(q[i], q[(i + 1) % 4], 0.); keep, front = self.fold, i < 2
            self.block('grey', W.at(W.L / 2, -.7, -.2), (W.L, 4.4, .4), W.B, COOL * .72, .03); self.block('adobe', W.at(W.L / 2, (mid + high) / 2, -.14), (W.L, high - mid, .28), W.B, np.array((1.0, .94, .86)) * r.uniform(.8, 1.), .02)
            if front:
                for u in np.linspace(.09, W.L - .09, max(2, round(W.L / .95) + 1)): self.beam(W.at(u, mid - .05, .0), W.at(u, high, .0), .15, .12, OAK * .7, mask=.1)
                for v in (mid, high - .06): self.beam(W.at(-.1, v, .02), W.at(W.L + .1, v, .02), .17, .13, OAK * .7, mask=.1)
                for u in np.arange(.75, W.L - .4, 1.05): self.window(W, u, (mid + high) / 2 + .02, lit=1. if r.random() < .72 else .08)
                for u in np.arange(1.0, W.L - .5, 1.7): self.window(W, u, .75, .3, .5, 1. if r.random() < .55 else .08)
            self.fold = keep
        rise = d * .62; o = .32; e = lambda u, v, y: np.array((P(u, v)[0], y, P(u, v)[1])); L, D = w / 2 + .3, d / 2 + o; y0, y1 = high - o * rise / (d / 2), high + rise
        self.slates(e(-L, D, y0), e(L, D, y0), e(L, 0, y1), e(-L, 0, y1)); self.slates(e(L, -D, y0), e(-L, -D, y0), e(-L, 0, y1), e(L, 0, y1))
        for k in (-1, 1):  # gables
            g = [e(k * w / 2, d / 2, high), e(k * w / 2, -d / 2, high), e(k * w / 2, 0, high + rise)]; g = g if k > 0 else [g[1], g[0], g[2]]; self.faces('adobe', [(g[0], g[1], g[2], g[2])], (.85, .80, .72))
            for v in (-1, 1): self.beam(e(k * (L - .02), v * D, y0 - .02), e(k * (L - .02), 0, y1 - .02), .14, .2, OAK * .6)
            if k > 0: self.window(Wall(P(w / 2, .5), P(w / 2, -.5), 0.), .5, high + rise * .33, .3, .46)
        cx, cz = P(-w * .22, -d * .18); self.block('grey', (cx, high + rise * .9, cz), (.55, rise * 1.1 + .8, .5), None, COOL * .8, .03, .01); self.block('grey', (cx, high + rise * 1.45 + .42, cz), (.68, .14, .62), None, COOL * .9, .03, .01); self.fold = None

    def town(self):
        r = self.rnd; self.turret(2.35, 3.25, 1.35, 5.2, 12.3, 4.6); self.turret(2.15, 10.75, 1.2, 3.4, 9.0, 3.1); self.rampart(); self.temple(4.0, -7.2, -math.pi / 4)
        # the town's gate, a light burning in its passage
        E = Wall((1.3, 9.6), (1.3, 4.4), 0.); c, sp, rr = 2.6, 8.35, 1.05
        def spans(v):
            if v > sp + rr + .2: return ((0, 5.2),)
            k = math.sqrt(max(0, (rr + .2) ** 2 - max(0, v - sp) ** 2)); return ((0, c - k), (c + k, 5.2))
        self.courses(E, 0, 5.2, 5.6, 10.3, spans, th=.5)
        V = Wall((1.66, 9.55), (1.66, 4.45), 0.)  # the watch room over it
        for u in np.arange(.2, V.L, .55): self.beam(V.at(u, 10.32, -.6), V.at(u, 10.32, .07), .15, .18, OAK * .9, bevel=.02, mask=.1); self.beam(V.at(u, 9.88, -.34), V.at(u, 10.28, -.05), .10, .11, OAK * .9, mask=.1)
        B = self.storey(V, 10.3, 11.9)
        for u in ((B[:-1] + B[1:]) / 2)[1::2]: self.window(V, u, 11.46, .36, .48)
        e = [np.array(q) for q in ((2.1, 11.8, 10.1), (2.1, 11.8, 3.9), (-2.9, 11.8, 3.9), (-2.9, 11.8, 10.1))]; R = [np.array((-.4, 14.4, 8.3)), np.array((-.4, 14.4, 5.7))]; self.slates(e[0], e[1], R[1], R[0]); self.slates(e[2], e[3], R[0], R[1]); self.slates(e[3], e[0], R[0], R[0]); self.slates(e[1], e[2], R[1], R[1])
        for i in range(11): a = math.pi * (i + .5) / 11; o = E.d * math.cos(a) + UP * math.sin(a); p = E.at(c, sp, -.22) + o * (rr + .2); col, s = self.tone(p); self.block('grey', p, (math.pi * (rr + .2) / 11 - .012, .42, .6), (np.cross(o, E.n), o, E.n), col * 1.1, .03, .01, mask=s)
        self.faces('glow', [(E.at(c - rr, 7.2, -.42), E.at(c + rr, 7.2, -.42), E.at(c + rr, sp + rr, -.42), E.at(c - rr, sp + rr, -.42))], (.17, .085, .034))
        for u in np.linspace(-.84, .84, 7): self.beam(E.at(c + u, 7.4, -.28), E.at(c + u, sp + math.sqrt(rr * rr - u * u), -.28), .075, .06, OAK * .5)  # its portcullis is down
        for v in np.arange(7.95, sp + rr - .2, .33): k = math.sqrt(rr * rr - max(0, v - sp) ** 2); self.beam(E.at(c - k, v, -.25), E.at(c + k, v, -.25), .07, .05, OAK * .45)
        for z0, z1 in ((4.62, 4.98), (9.02, 9.38)):  # the walls of the climb
            x = 2.1
            while x < 4.95:
                l = min(r.uniform(.5, .8), 4.98 - x); y = DECK + (5.5 - x - l / 2) * .5
                for k in range(3): p = np.array((x + l / 2, y + k * .3 - .1, (z0 + z1) / 2)); col, s = self.tone(p); self.block('grey', p, (l - .016, .29, .38 + (k == 2) * .08), None, col, .04, .012, mask=s)
                x += l
        for x, z, w, d, h, a, s in ((-2.2, 1.6, 4.2, 3.2, 3.3, -.10, 1), (-6.6, 5.4, 4.6, 3.4, 3.6, .22, 2), (-3.2, 8.6, 3.8, 3.0, 3.1, -.3, 3), (-7.4, -.6, 5.0, 3.6, 4.2, .06, 4), (-2.6, -5.4, 4.4, 3.3, 3.8, .5, 5), (-12.0, 2.6, 4.8, 3.6, 4.2, -.2, 6), (-6.2, -6.6, 4.6, 3.5, 4.4, .3, 7), (.9, -.6, 3.4, 2.8, 3.4, -.6, 8), (9.4, -10.6, 4.4, 3.4, 4.0, -.7, 9), (4.6, -14.2, 5., 3.6, 4.4, -.4, 10), (-2.2, -11.4, 4.6, 3.4, 4.2, .2, 11)): self.townhouse(x, z, w, d, h, a, s)
        self.turret(-5.4, -2.8, 1.5, 4., 15.2, 5.0)

    def rampart(self):
        """The town's wall along the head of the gorge; the stream leaves the town by a gate of its own and goes over the edge."""
        r = self.rnd; W = Wall((2.7, 1.7), (11.1, -6.7), 0.); L, c, sp, R, top = W.L, 6.24, 8.35, 1.62, 11.7; Ro = R + .24
        def spans(v):
            if v > sp + Ro: return ((0, L),)
            k = math.sqrt(max(0, Ro * Ro - max(0, v - sp) ** 2)); return ((0, c - k), (c + k, L))
        self.courses(W, 0, L, 5.0, top, spans, th=.6, hh=(.26, .40), ll=(.36, .86)); self.turret(11.4, -7.0, 1.75, 4.8, 13.6, 5.2)
        for a, b in ((0, c - R - .5), (c + R + .5, L)): self.courses(W, a, b, 5.0, 7.7, out=.16, hh=(.32, .46), ll=(.45, 1.)); self.courses(W, a, b, 5.0, 7.1, out=.32, hh=(.32, .46), ll=(.45, 1.))
        for u in (1.0, 3.7, 8.9, 10.9):  # buttresses, each in three offsets
            if u < L - .6: [self.courses(W, u - .42, u + .42, 5.0, v, out=o, th=o + .2, hh=(.28, .4), ll=(.4, .84)) for v, o in ((8.0, .85), (9.3, .58), (10.5, .32))]; [self.block('grey', W.at(u, v + .07, o - .14), (.92, .16, .42), W.B, COOL * 1.1, .05, .01) for v, o in ((8.0, .85), (9.3, .58), (10.5, .32))]
        for i in range(15):  # the water gate's double ring
            a = math.pi * (i + .5) / 15; o = W.d * math.cos(a) + UP * math.sin(a); B = (np.cross(o, W.n), o, W.n); p = W.at(c, sp, -.10) + o * (R + .22); col, k = self.tone(p); self.block('grey', p, (math.pi * (R + .22) / 15 - .012, .46, .62), B, col * 1.12, .035, .012, mask=k); p = W.at(c, sp, .04) + o * (R + .54); self.block('grey', p, (math.pi * (R + .54) / 15 - .012, .20, .50), B, col * 1.02, .035, .01)
        self.shield(W.at(c, sp + R + .72, .22), W, .42)
        for s in (-1, 1): self.courses(Wall(W.at(c + R * s, 0, -1.7 if s > 0 else 0.)[[0, 2]], W.at(c + R * s, 0, 0. if s > 0 else -1.7)[[0, 2]], 0.), 0, 1.7, 7.2, sp + .3); self.courses(W, *sorted((c + (R + .02) * s, c + (R + .62) * s)), 5.0, 8.1, out=.95, th=1.3, hh=(.3, .42), ll=(.4, .7)); self.block('grey', W.at(c + (R + .32) * s, 8.18, .4), (.74, .18, 1.5), W.B, COOL * 1.12, .05, .01)
        q = lambda u, v, w: W.at(c + u, v, w); self.faces('grey', [(q(-R, 7.2, -1.7), q(R, 7.2, -1.7), q(R, 10.2, -1.7), q(-R, 10.2, -1.7))], (.035, .04, .05)); self.block('grey', q(0, 7.42, -.4), (2 * R, .4, 2.9), W.B, COOL * (.42, .47, .50), .05, .03)
        for u in np.linspace(-1.35, 1.35, 8): self.rod(q(u, 7.6, -.32), q(u, sp + math.sqrt(R * R - u * u), -.32), .035, .7, n=6)  # its grille
        for v in (8.3, 9.0, 9.55): k = math.sqrt(R * R - max(0, v - sp) ** 2); self.block('iron', q(0, v, -.32), (2 * k, .07, .05), W.B, .75, .006)
        for v, o in ((9.9, .08), (11.52, .10)):
            u = 0.
            while u < L: l = r.uniform(.7, 1.2); (abs(u + l / 2 - c) > 2.2 or v > 11) and self.block('grey', W.at(u + l / 2, v, o - .2), (l - .014, .16, .5), W.B, COOL * r.uniform(.9, 1.15), .045, .01); u += l
        for u in np.arange(.3, L, .58): self.block('grey', W.at(u, 11.34, .1), (.22, .30, .42), W.B, COOL * r.uniform(.8, 1.05), .05, .012)
        V = Wall(W.at(0, 0, .30)[[0, 2]], W.at(L, 0, .30)[[0, 2]], 0.); self.courses(V, 0, L, 11.62, 12.15, th=.34, hh=(.26, .28), ll=(.4, .8))
        for u in np.arange(.4, L, 1.12):
            if 3.95 > u > .3 and u < 3.9: continue  # the hoarding's place
            self.block('grey', V.at(u, 12.44, -.17), (.66, .58, .33), V.B, self.tone(V.at(u, 12, 0))[0] * 1.05, .035, .012); self.block('grey', V.at(u, 12.79, -.17), (.78, .13, .45), V.B, COOL * 1.08, .045, .01)
        self.hoarding(V, .3, 4.0, 10.9, lambda u: .12, None)
        for u, v in ((2.35, 9.2), (7.9 + .9, 0), (9.9, 9.4)):
            if v: self.block('glow', W.at(u, v, .012), (.15, .95, .02), W.B, (1., .8, .55), .002); [self.block('grey', W.at(u + k * .2, v, .0), (.24, 1.1, .16), W.B, COOL * 1.12, .03, .01) for k in (-1, 1)]
        self.pennon(W, 9.9 - 1.0 + 1.0, 11.2, .95, 2.4); self.pennon(W, 2.35, 10.6, .95, 2.4)
        for u in (c - R - .32, c + R + .32): self.torch(W.at(u, 9.0, .06), W.n, 7.)

    def temple(self, x, z, a):
        """The town's great church behind its wall: a gabled front with a lit rose, lancets down its side, a belfry over the crossing."""
        r = self.rnd; c, s = math.cos(a), math.sin(a); P = lambda u, v: (x + u * c - v * s, z + u * s + v * c); E3 = lambda u, v, y: np.array((P(u, v)[0], y, P(u, v)[1])); w, d, y0, eave, ridge = 5.0, 8.4, 5.6, 13.4, 18.2; q = [P(-w / 2, d / 2), P(w / 2, d / 2), P(w / 2, -d / 2), P(-w / 2, -d / 2)]
        F, S = Wall(q[0], q[1], 0.), Wall(q[1], q[2], 0.); ry, rr = 14.0, 1.30
        def front(v):
            out = [(0, (v - eave) / (ridge + .5 - eave) * w / 2), (w - (v - eave) / (ridge + .5 - eave) * w / 2, w)] if v > eave else []
            if abs(v - ry) < rr + .2: k = math.sqrt((rr + .2) ** 2 - (v - ry) ** 2); out.append((w / 2 - k, w / 2 + k))
            return sorted(out)
        self.courses(F, 0, w, y0, ridge + .4, front, th=.5, hh=(.28, .42), ll=(.4, .9)); lights = [d * (i + .5) / 4 for i in range(4)]
        self.courses(S, 0, d, y0, eave, lambda v: [(u - .34, u + .34) for u in lights] if 9.6 < v < 12.4 else (), th=.5, hh=(.28, .42), ll=(.4, .9))
        for i in range(24): t = 2 * math.pi * i / 24; o = F.d * math.cos(t) + UP * math.sin(t); self.block('grey', F.at(w / 2, ry, .02) + o * (rr + .12), (2 * math.pi * (rr + .12) / 24 - .01, .34, .5), (np.cross(o, F.n), o, F.n), COOL * r.uniform(1.0, 1.2), .03, .008)
        G = lambda t, k, o=-.16: F.at(w / 2, ry, o) + (F.d * math.cos(t) + UP * math.sin(t)) * k
        for i in range(12):  # the rose: twelve petals of coloured glass in stone
            t0, t1, tm = (2 * math.pi * (i + k) / 12 for k in (0, 1, .5)); self.faces('glow', [(G(t0, .36), G(t0, rr), G(t1, rr), G(t1, .36))], ((1.0, .62, .26), (.30, .42, .95), (1.0, .34, .20))[i % 3]); self.beam(G(t0, .3, -.08), G(t0, rr, -.08), .07, .12, slot='grey', col=COOL); self.ring('grey', G(tm, rr * .76, -.08), .21, .035, COOL * 1.1, F.n, 14, 5)
        self.faces('glow', [(G(t, .02), G(t, .36), G(t + math.pi / 4, .36), G(t + math.pi / 4, .02)) for t in np.arange(8) * math.pi / 4], (1.1, .85, .45)); self.ring('grey', G(0, 0, -.06), .36, .06, COOL * 1.1, F.n, 24, 6)
        for u in lights:  # lancets
            p = S.at(u, 11.0, -.22); self.block('glow', p, (.62, 2.7, .02), S.B, np.array((.95, .60, .30)) * r.uniform(.7, 1.), .002); self.beam(S.at(u, 9.6, -.14), S.at(u, 12.4, -.14), .06, .08, slot='grey', col=COOL); [self.block('grey', S.at(u, v, -.14), (.66, .05, .06), S.B, COOL, .006) for v in (10.3, 11.0, 11.7)]
            for k in (-1, 1): self.beam(S.at(u + .42 * k, 12.3, .0), S.at(u, 12.95, .0), .2, .3, slot='grey', col=COOL * 1.12)
        for u in np.linspace(0, d, 5): self.courses(S, max(0, u - .3), min(d, u + .3), y0, 12.6, out=.55, th=.7, hh=(.3, .42), ll=(.3, .6)); self.faces('grey', [(S.at(u - .3, 12.6, .58), S.at(u + .3, 12.6, .58), S.at(u + .3, 13.3, -.02), S.at(u - .3, 13.3, -.02))], COOL)
        o = .35; L = d / 2 + .2; e = lambda k, v, y: E3(k * (w / 2 + o), v, y); drop = eave - o * (ridge - eave) / (w / 2)
        self.slates(e(1, L - .5, drop), e(1, -L, drop), E3(0, -L, ridge), E3(0, L - .5, ridge)); self.slates(e(-1, -L, drop), e(-1, L - .5, drop), E3(0, L - .5, ridge), E3(0, -L, ridge))
        for k in (-1, 1):  # pinnacles at the front, and the gable's coping
            p = F.at(w / 2 + k * w / 2, 0, .1); self.block('grey', (p[0], (y0 + 15.2) / 2, p[2]), (.8, 15.2 - y0, .8), F.B, COOL * .95, .05, .02); [self.block('grey', (p[0], v, p[2]), (.98, .16, .98), F.B, COOL * 1.1, .05, .01) for v in (11.2, 13.4, 15.2)]; self.turned('grey', (p[0], 15.28, p[2]), [(.50, 0), (.30, .7), (.09, 1.9), (.13, 1.98), (.001, 2.2)], COOL * 1.05, 4)
            n = 9
            for i in range(n): t0, t1 = i / n, (i + 1) / n; f = lambda t: F.at(w / 2 + k * (w / 2 + .05) * (1 - t), eave + (ridge + .55 - eave) * t, -.16); self.beam(f(t0 + .005), f(t1), .62, .20, slot='grey', col=COOL * r.uniform(1., 1.15), bevel=.03)
        self.turned('grey', F.at(w / 2, ridge + .6, -.16), [(.16, 0), (.10, .2), (.06, .3), (.05, .7)], COOL * 1.1, 8); self.ring('iron', F.at(w / 2, ridge + 1.6, -.16), .30, .045, (1.6, 1.2, .55), F.n, 24, 6); [self.rod(F.at(w / 2, ridge + 1.6, -.16) + (F.d * math.cos(t) + UP * math.sin(t)) * .30, F.at(w / 2, ridge + 1.6, -.16) + (F.d * math.cos(t) + UP * math.sin(t)) * .52, .022, (1.6, 1.2, .55), n=5) for t in np.arange(8) * math.pi / 4]
        b = [(-.95, -.95), (.95, -.95), (.95, .95), (-.95, .95)]; v0 = -1.4; top = ridge + 3.2; T = lambda u, v, y, k=1.: E3(u * k, v0 + v * k, y)  # the belfry
        for u, v in b: self.block('grey', T(u, v, (ridge - 2 + top) / 2), (.42, top - ridge + 2, .42), F.B, COOL * r.uniform(.95, 1.1), .04, .015)
        for y in (ridge - .1, ridge + .8): [self.beam(T(*b[i], y), T(*b[(i + 1) % 4], y), .34, .26, slot='grey', col=COOL * 1.05) for i in range(4)]
        self.block('grey', T(0, 0, ridge - .8), (1.7, 1.7, 1.7), F.B, COOL * .8, .03); self.turned('iron', T(0, 0, ridge + 1.5), [(.62, 0), (.52, .14), (.38, .65), (.26, .95), (.001, 1.05)], np.array((1.4, 1.05, .6)), 18); [self.beam(T(*b[i], top - .1), T(*b[(i + 1) % 4], top - .1), .5, .3, slot='grey', col=COOL * 1.1) for i in range(4)]
        k = 1.38; [self.slates(T(*b[(i + 1) % 4], top + .02, k), T(*b[i], top + .02, k), T(0, 0, top + 4.6), T(0, 0, top + 4.6)) for i in range(4)]; self.rod(T(0, 0, top + 4.4), T(0, 0, top + 5.6), .03, 1.)

    # ---------------------------------------------------------------- the siege
    def on(self, x, z, a=0.):
        """Stand what follows at a point of the ground, turned by a. Its cell has to be one nobody walks on."""
        self.stand.append([round(x, 2), round(z, 2)]); self.fold = (x, z, -1); c, s = math.cos(a), math.sin(a); self.B = np.array(((c, 0, s), (0, 1, 0), (-s, 0, c))); self.o = np.array((x, 0, z)); return lambda *p: self.o + np.array(p, float) @ self.B

    def wheel(self, p, axis, rad=.42):
        a, b, k = across(axis); r = self.rnd; t = np.linspace(0, 2 * math.pi, 13)
        for i in range(12): m = (t[i] + t[i + 1]) / 2; o = a * math.cos(m) + b * math.sin(m); self.block('oak', p + o * (rad - .05), (2 * math.pi * rad / 12 + .01, .11, .10), (np.cross(o, k), o, k), RAW * r.uniform(.7, 1.), .012, .003, r.random(2), mask=.25)
        self.ring('iron', p, rad + .01, .018, .7, k, 24, 5)
        for i in range(8): o = a * math.cos(i * math.pi / 4) + b * math.sin(i * math.pi / 4); self.beam(p + o * .07, p + o * (rad - .08), .05, .045, RAW * .9, mask=.2)
        self.turned('oak', p - k * .11, [(.001, 0), (.10, 0), (.10, .22), (.001, .22)], RAW, 10, k)

    def ram(self, x, z, a):
        def hide(u, v, s):  # wet hides sewn together, each off another beast; the seams are dark
            a, b = (u + 1.2) / .56 + .5 * nz(v * 2.1, 1., s), v * 1.9 + .4 * nz(u * 1.7, 2., s); k = math.sin(math.floor(a) * 12.9 + math.floor(b) * 78.2 + s * 37.7) * 43758.5453 % 1; e = min(a % 1, 1 - a % 1, b % 1, 1 - b % 1)
            return np.array(((.34, .20, .11), (.46, .36, .25), (.24, .16, .11), (.40, .25, .13))[int(k * 4)]) * (.35 if e < .07 else 1 + .7 * nz(u * 3, v * 5, 3.))
        p = self.on(x, z, a); r = self.rnd
        for s in (-1, 1):
            self.beam(p(-1.45, .52, .52 * s), p(1.35, .52, .52 * s), .16, .18, RAW)
            for u in (-1.2, 0, 1.1): self.beam(p(u, .5, .52 * s), p(u, 1.62, .46 * s), .13, .13, RAW * .95); self.beam(p(u, 1.55, .50 * s), p(u, 2.05, 0), .11, .12, RAW * .9)
            for u in (-1.05, .95): self.wheel(p(u, .42, .72 * s), self.B[2])
            self.beam(p(-1.45, 1.6, .5 * s), p(1.35, 1.6, .5 * s), .12, .14, RAW)
            for i in range(6): t = (i + .5) / 6; self.beam(p(-1.55, 1.52 + .56 * t, .66 * s * (1 - t)), p(1.45, 1.52 + .56 * t, .66 * s * (1 - t)), .17, .035, RAW * r.uniform(.65, 1.), roll=0, mask=.2)
            n, m = 40, 14; U, V = np.meshgrid(np.linspace(-1.2, 1.0, n), np.linspace(-.12, 1., m)); H = np.stack([np.stack([p(u, 1.60 + .56 * v + .035 + .05 * abs(nz(u * 2, v * 2, s + 5.)) - (.12 * max(0, -v * 8)), .70 * s * (1 - v) + .02 * s) for u, v in zip(q, w)]) for q, w in zip(U, V)]); self.grid('leather', H, np.array([[hide(u, v, s) for u, v in zip(q, w)] for q, w in zip(U, V)]), flip=s > 0); self.grid('leather', H - UP * .012, np.array((.3, .22, .16)), flip=s < 0)
        self.beam(p(-1.5, 2.1, 0), p(1.4, 2.1, 0), .12, .12, RAW)
        for u in (-1.2, 0, 1.1): self.beam(p(u, .52, -.6), p(u, .52, .6), .12, .12, RAW * .9)
        self.rod(p(-1.9, 1.02, 0), p(1.75, 1.02, 0), .15, RAW * 1.1, 'oak', 12); self.turned('iron', p(1.65, 1.02, 0), [(.17, 0), (.18, .16), (.14, .34), (.05, .46), (.001, .48)], 1.1, 12, self.B[0]); self.turned('iron', p(-.7, 1.02, 0), [(.155, 0), (.165, .02), (.165, .1), (.155, .12)], .8, 12, self.B[0]); self.turned('iron', p(.6, 1.02, 0), [(.155, 0), (.165, .02), (.165, .1), (.155, .12)], .8, 12, self.B[0])
        for u in (-.65, .65): self.chain([p(u, 1.98, 0), p(u, 1.18, 0)], .11, .8)

    def catapult(self, x, z, a):
        p = self.on(x, z, a)
        for s in (-1, 1):
            self.beam(p(-1.0, .40, .42 * s), p(1.0, .40, .42 * s), .15, .17, RAW); self.beam(p(.15, .45, .42 * s), p(.15, 1.45, .42 * s), .14, .14, RAW); self.beam(p(-.7, .5, .42 * s), p(.12, 1.3, .42 * s), .10, .10, RAW * .9); self.beam(p(.85, .5, .42 * s), p(.18, 1.2, .42 * s), .10, .10, RAW * .9)
            for u in (-.75, .75): self.wheel(p(u, .36, .60 * s), self.B[2], .36)
        for u in (-.95, .0, .95): self.beam(p(u, .40, -.5), p(u, .40, .5), .13, .13, RAW * .9)
        self.beam(p(.15, 1.42, -.52), p(.15, 1.42, .52), .16, .16, RAW); self.rod(p(.05, .52, -.44), p(.05, .52, .44), .10, np.array((1.5, 1.3, 1.)), 'oak', 10); self.beam(p(.05, .5, 0), p(-1.15, 1.35, 0), .10, .11, RAW * 1.1); self.turned('oak', p(-1.18, 1.36, 0), [(.001, 0), (.12, .02), (.19, .12), (.17, .12), (.10, .05), (.001, .04)], RAW, 12)
        self.rod(p(-.8, .56, -.5), p(-.8, .56, .5), .07, RAW, 'oak', 9); self.tube('oak', [p(-.8, .6, .05), p(-.95, .9, .02), p(-1.0, 1.2, 0)], .018, np.array((1.5, 1.3, 1.)), 6)
        for i, (u, v, w) in enumerate(((1.25, .12, .55), (1.45, .12, .32), (1.2, .12, .28), (1.32, .32, .42))): self.rock('grey', p(u, v, w), (.26, .24, .26), i, (10, 7), .1, COOL * 1.3)

    def mantlet(self, x, z, a, arrows=5):
        p = self.on(x, z, a); r = self.rnd; lean = .30; f = lambda u, v, w=0.: p(u, v * math.cos(lean), -v * math.sin(lean) + w)
        for i in range(6): u = -.62 + i * .25; h = r.uniform(1.38, 1.62); self.beam(f(u, .04), f(u, h), .235, .055, RAW * r.uniform(.7, 1.05), roll=math.pi if i % 2 else 0, mask=.15)
        for v in (.35, 1.15): self.beam(f(-.72, v, -.06), f(.72, v, -.06), .12, .07, RAW * .85); self.block('iron', f(0, v, .04), (1.4, .05, .015), np.array((self.B[0], UP, self.B[2])), .8, .004)
        for s in (-1, 1): self.beam(f(.5 * s, 1.1, -.08), p(.5 * s, .03, -.95), .09, .09, RAW * .9)
        for i in range(arrows): u, v = r.uniform(-.5, .5), r.uniform(.4, 1.35); q = f(u, v, .02); o = unit(self.B[2] * 1. + self.B[0] * r.uniform(-.3, .3) + UP * r.uniform(.1, .5)); self.rod(q, q + o * .5, .012, (1.5, 1.2, .8), 'oak', 5); self.block('cloth', q + o * .45, (.07, .10, .10), np.array(across(o)), (.7, .66, .6), .01)

    def cheval(self, x, z, a, n=5):
        """A log bristling with stakes, crossed two and two."""
        p = self.on(x, z, a); r = self.rnd; self.rod(p(-.85, .55, 0), p(.85, .52, 0), .085, RAW, 'oak', 9)
        for i in range(n):
            u = -.68 + i * 1.36 / (n - 1)
            for s in (-1, 1): d = np.array((r.uniform(-.05, .05), 1.02 + r.uniform(-.1, .1), .62 * s)); lo, hi = p(u + .05 * s, .02, -.34 * s), p(u + d[0], d[1], d[2] * .55); self.rod(lo, hi - (hi - lo) * .12, .045, RAW * r.uniform(.8, 1.1), 'oak', 7); self.turned('oak', hi - (hi - lo) * .12, [(.045, 0), (.001, .20)], np.array((1.25, 1.0, .75)), 7, hi - lo)

    def standard(self, x, z, a, high=3.1):
        """A red war banner, torn, its foot wedged with stones."""
        p = self.on(x, z, a); r = self.rnd; self.rod(p(0, 0, 0), p(.05, high, 0), .035, RAW, 'oak', 8); self.beam(p(-.42, high - .18, 0), p(.50, high - .16, 0), .05, .05, RAW); self.turned('iron', p(.05, high, 0), [(.035, 0), (.05, .05), (.02, .1), (.05, .18), (.001, .36)], 1., 8)
        n, m = 41, 56; U, V = np.meshgrid(np.linspace(-.38, .46, n), np.linspace(0, 1, m)); u = U[0]; shred = np.array([max(0, nz(q * 13, 2., x)) for q in u]) ** .7; L = 1.35 + .95 * np.abs(u - .04) + .25 * np.array([nz(q * 3, 1., x) for q in u]) - .62 * shred; sag = .055 * np.sin((u + .38) / .84 * math.pi * 4) ** 2
        H = np.stack([[p(q + .02 * math.sin(v * 5), high - .2 - v * l - g * (1 - v), .05 + .12 * v * math.sin(v * 4.2 + q * 5 + x) + .055 * math.sin(q * 17 + v * 2.2 + x) * (.35 + .65 * v)) for q, l, g in zip(u, L, sag)] for v in V[:, 0]]); c = np.empty((m, n, 3)); c[:] = (.40, .046, .036)
        for k in (-1, 0, 1): d = np.abs(U - .04 - .15 * k - .16 * (V - .45) - .03 * np.sin(V * 11 + k)); c[(d < .034 * np.clip(1 - np.abs(V - .46 - .03 * k) / .24, 0, 1) ** .6)] = (.56, .48, .36)
        c *= (1 - .55 * np.clip((V - .72) / .28, 0, 1))[..., None]; c[V < .03] *= .4; self.grid('cloth', H, c, flip=True); self.grid('cloth', H - self.B[2] * .012, c * .7)
        for i in range(5): t = i * 1.3 + x; self.rock('grey', p(.17 * math.cos(t), .08, .17 * math.sin(t)), np.array((1, .8, 1)) * r.uniform(.17, .26), i + 3, (9, 6), .12, COOL * 1.2)

    def belfry(self, x, z, a):
        """The tower they rolled at the wall: four floors on wheels, hides down its face. Pitch has had the top of it."""
        p = self.on(x, z, a); r = self.rnd; H = 6.4; w = lambda y: 1.25 - .055 * y; burn = lambda y, u=0.: float(np.clip((y - 2.7) / 2.4 + .3 * nz(y * 1.3, u * 1.7, x), 0, 1))
        for s in (-1, 1):
            for t in (-1, 1):
                h = H - (1.3 if s > 0 and t < 0 else .1); self.beam(p(1.25 * s, .3, 1.25 * t), p(w(h) * s, h, w(h) * t), .22, .22, RAW, bevel=.03, mask=.5); self.wheel(p(.95 * s, .52, 1.52 * t), self.B[2], .52)
        for k, y in enumerate((.55, 2.05, 3.5, 4.95)):
            m = burn(y)
            for t in (-1, 1): self.beam(p(-w(y) - .12, y, w(y) * t), p(w(y) + .12, y, w(y) * t), .18, .2, RAW, mask=m); self.beam(p(w(y) * t, y, -w(y) - .1), p(w(y) * t, y, w(y) + .1), .18, .2, RAW, mask=m)
            for i in range(9):
                if r.random() > (k > 2) * .55: v = -w(y) + (i + .5) * 2 * w(y) / 9; self.beam(p(-w(y), y + .12, v), p(w(y) - (r.uniform(0, 1.2) if k > 2 else 0), y + .12, v), .25, .05, RAW * r.uniform(.7, 1.1), roll=0, mask=m)
            if k < 3:
                y1 = y + 1.45
                for f in range(4):  # braces and boarding, side by side
                    d, e = ((0, 1), (1, 0), (0, -1), (-1, 0))[f], ((1, 0), (0, -1), (-1, 0), (0, 1))[f]; g = lambda u, v, o=0.: p((d[0] * (1 + o) + e[0] * u) * w(v), v, (d[1] * (1 + o) + e[1] * u) * w(v))
                    self.beam(g(-.95, y + .1), g(.95, y1 - .1), .11, .11, RAW * .9, mask=burn(y + .7))
                    for i in range(10):
                        u = -.9 + i * .2; m = burn(y + 1.1, u + f)
                        if f == 3 or r.random() < max(0, m - .25) * .9: continue
                        hi = y1 - .02 - max(0, m - .3) * r.uniform(.3, 1.3); hi > y + .2 and self.beam(g(u, y + .08, .07), g(u, hi, .07), 2 * w(y) / 10 * .94, .045, RAW * r.uniform(.6, 1.05), roll=math.atan2(*d[::-1]) if False else 0, mask=min(1, m * 1.1))
        for k, (u0, u1, v0, v1) in enumerate(((-1.0, .1, .9, 3.4), (.0, 1.05, .7, 2.9), (-.8, .5, 3.0, 4.3))):  # hides nailed over the face it turned to the wall
            U, V = np.meshgrid(np.linspace(u0, u1, 12), np.linspace(v0, v1, 18)); X = np.stack([[p(-(w(v) + .15 + .05 * abs(nz(u * 3, v * 2, k)) + (v - v0 < .3) * .05), v + .10 * nz(u * 4, k, 2.), u) for u, v in zip(q, t)] for q, t in zip(U, V)]); col = np.array(((.40, .24, .13), (.30, .20, .13), (.36, .27, .18))[k]) * (1 + .7 * np.array([[nz(u * 3, v * 3, 4.) for u, v in zip(q, t)] for q, t in zip(U, V)]))[..., None] * np.clip(1.25 - np.array([[burn(v, u) for u, v in zip(q, t)] for q, t in zip(U, V)]), .12, 1)[..., None]; self.grid('leather', X, col, flip=False); self.grid('leather', X + self.B[0] * .015, col * .5, flip=True)
        y = 5.0  # its bridge hangs by one chain
        for i in range(7): u = -.75 + i * .25; self.beam(p(-1.0, y, u), p(-1.75 - r.uniform(0, .25), y - 1.45 + i * .09, u + .1), .235, .06, RAW * r.uniform(.6, 1.), mask=.55)
        self.chain([p(-1.7, y - 1.2, -.75), p(-.95, y + 1.1, -.9)], .11, .8)
        g = lambda *q: [round(float(v), 2) for v in p(*q) + UP * 6.5]  # flames do not go up with the land under them
        self.fires += [[*g(.1, 5.15, .1), 1.7], [*g(-.7, 4.2, .6), 1.1], [*g(.8, 3.9, -.6), 1.0], [*g(.7, 5.6, .8), .8]]; self.smoke += [[*g(0, 6.2, 0), 1.6]]; self.glow += [[*g(-.6, 5.2, 1.9), 34.]]

    def trebuchet(self, x, z, a):
        """The great engine, its arm thrown up and the box of stones hanging under it."""
        p = self.on(x, z, a); r = self.rnd; ax = np.array((0., 3.5, 0.)); up = 1.12; d = np.array((-math.cos(up), math.sin(up), 0)); G = lambda k, w=0.: p(*(ax + d * k + np.array((0, 0, w))))
        for s in (-1, 1):
            self.beam(p(-2.3, .28, .75 * s), p(2.0, .28, .75 * s), .26, .28, RAW, bevel=.03)
            for u in (-1.5, 1.4): self.beam(p(u, .35, .75 * s), p(math.copysign(.12, u), 3.55, .60 * s), .22, .22, RAW, bevel=.03)
            self.beam(p(-.85, 1.85, .68 * s), p(.8, 1.85, .68 * s), .16, .16, RAW); self.beam(p(0, .35, 1.6 * s), p(0, 2.5, .68 * s), .16, .16, RAW * .9); self.beam(p(0, .28, .7 * s), p(0, .28, 1.75 * s), .20, .20, RAW * .9)
            self.block('iron', p(0, 3.5, .60 * s), (.42, .42, .28), self.B, .8, .02)
        for u in (-2.1, -.7, .7, 1.8): self.beam(p(u, .30, -.95), p(u, .30, .95), .22, .22, RAW * .9)
        self.rod(p(0, 3.5, -.85), p(0, 3.5, .85), .09, .9, n=10)
        for w in (-.09, .09): self.beam(G(-1.35, w), G(4.4, w * .5), .17, .26, RAW * 1.1, bevel=.03)
        for k in (-1.0, -.4, .5, 1.3, 2.1, 2.9, 3.7): self.block('iron' if k < 1 else 'cloth', G(k), (.13, .36, .42 - .05 * max(0, k)), np.array((self.B[0] * d[0] + UP * d[1], np.cross(self.B[2], self.B[0] * d[0] + UP * d[1]), self.B[2])), .8 if k < 1 else (.8, .64, .42), .01)
        c = ax - d * 1.3; self.rod(p(*(c + (0, 0, -.5))), p(*(c + (0, 0, .5))), .06, .9, n=8)  # the counterweight
        for s in (-1, 1): self.beam(p(*(c + (0, .05, .48 * s))), p(c[0], c[1] - .8, .48 * s), .12, .10, RAW)
        for i in range(5):
            for f, (u, w, sz) in enumerate(((0, .56, (1.3, .19, .07)), (0, -.56, (1.3, .19, .07)), (.62, 0, (.07, .19, 1.1)), (-.62, 0, (.07, .19, 1.1)))): self.block('oak', p(c[0] + u, c[1] - .8 - i * .2, w), sz, self.B, RAW * r.uniform(.65, 1.), .01, .005, r.random(2), mask=.1)
        for i in range(9): self.rock('grey', p(c[0] + r.uniform(-.4, .4), c[1] - .68, r.uniform(-.35, .35)), np.array((1, .9, 1)) * r.uniform(.3, .42), i, (9, 6), .15, COOL * r.uniform(.8, 1.1))
        tip = ax + d * 4.4; self.tube('cloth', [p(*(tip + np.array((-t * .25, -t * 1.9, .10 * math.sin(t * 3))))) for t in np.linspace(0, 1, 9)], .022, (.9, .75, .5), 6); self.rod(p(-1.9, .75, -.72), p(-1.9, .75, .72), .15, np.array((1.4, 1.2, .9)), 'oak', 12)
        for s in (-1, 1): self.wheel(p(-1.9, .75, .92 * s), self.B[2], .55)
        for i in range(7): self.rock('grey', p(-2.2 + r.uniform(-.7, .7), .18 + .2 * (i > 4), 1.75 + r.uniform(-.4, .4)), np.array((1, .95, 1)) * r.uniform(.34, .46), i + 20, (12, 8), .08, COOL * r.uniform(.9, 1.15))

    def crib(self, x, z):
        """Shot for the engines, penned with stakes."""
        p = self.on(x, z, .2); r = self.rnd
        for i in range(12): a = i * 2.4; k = .30 * math.sqrt(i / 8) if i < 8 else .16 * (i - 8) / 3; self.rock('grey', p(k * math.cos(a), .16 + (i > 7) * .24, k * math.sin(a)), np.array((1, .95, 1)) * r.uniform(.28, .34), i, (12, 8), .08, COOL * r.uniform(.9, 1.15))
        for u, w in ((-.42, -.42), (.42, -.42), (.42, .42), (-.42, .42)): self.beam(p(u, 0, w), p(u * 1.05, .62, w * 1.05), .08, .08, RAW)
        for u, w in ((0, -.45), (0, .45)): self.beam(p(-.5, .32, w), p(.5, .34, w), .06, .12, RAW * .9)

    def palisade(self, pts, seed, high=1.7, side=None, lean=.22, gaps=.08):
        """Sharpened trunks along `pts`, tipped away to the left of whoever walks it."""
        r = self.rnd; keep = self.fold; P = np.asarray(pts, float); s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; u = .1
        while u < s[-1]:
            x, z = (np.interp(u, s, P[:, k]) for k in (0, 1)); e = [np.interp(u + .05, s, P[:, k]) - np.interp(u - .05, s, P[:, k]) for k in (0, 1)]; d = unit(np.array((e[0], 0, e[1]))); out = np.cross(UP, d); g = r.uniform(.085, .125); u += g * 1.9
            if r.random() < gaps: continue
            self.fold = (x, z, -1); h = high * r.uniform(.8, 1.12) * (.45 if r.random() < .06 else 1); a = np.array((x, -.2, z)); b = a + UP * h + out * lean * h + d * r.normal(0, .05); self.rod(a, b, g, RAW * r.uniform(.62, 1.0), 'oak', 8, mask=.15); self.turned('oak', b, [(g, 0), (.001, .28)], np.array((1.15, .95, .72)) * r.uniform(.8, 1.), 8, b - a)
        for v in (.38, .78):  # lashed rails
            for t in np.arange(0, s[-1] - .8, 1.3): q = [np.array((np.interp(k, s, P[:, 0]), 0, np.interp(k, s, P[:, 1]))) for k in (t, t + 1.4)]; d = unit(q[1] - q[0]); out = np.cross(UP, d); self.fold = (*q[0][[0, 2]], -1); self.beam(*(k + UP * (high * v - .2) + out * (lean * high * v - .13) for k in q), .09, .09, RAW * .85)
        self.fold = keep

    def pavilion(self, x, z, a):
        """The war chief's tent: hides over crossed poles, horns at the door, a skull over it."""
        p = self.on(x, z, a); r = self.rnd; n, R, H = 11, 2.25, 3.3; ang = lambda i: .30 + i * (2 * math.pi - .60) / (n - 1); foot = lambda t: R * (1 + .10 * math.cos(2 * t))
        for i in range(n): t = ang(i); self.rod(p(foot(t) * math.cos(t), 0, foot(t) * math.sin(t)), p(-.24 * math.cos(t), H + .55, -.24 * math.sin(t)), .055, RAW * r.uniform(.8, 1.1), 'oak', 7)
        m, k = 260, 70; T, V = np.meshgrid(np.linspace(ang(0), ang(n - 1), m), np.linspace(0, 1, k)); X = np.empty((k, m, 3)); C = np.empty((k, m, 3))
        for j in range(k):
            for i in range(m):
                t, v = T[j, i], V[j, i]; f = (t - ang(0)) / (ang(1) - ang(0)); sag = .16 * math.sin((f % 1) * math.pi) * math.sin(v * math.pi) ** .5; rad = foot(t) * (1 - v) ** .92 + .14 - sag; X[j, i] = p(rad * math.cos(t), v * H + .04 * nz(t * 6, v * 5, 1.) + (.06 * nz(t * 9, 2., 4.) if j == 0 else 0), rad * math.sin(t)); b = math.floor(v * 4.3 + .3 * nz(t * 2, 1., 7.)); g = math.floor(f * .5 + b * .5); h = math.sin(g * 12.9 + b * 78.2) * 43758.5453 % 1; edge = min((f * .5 + b * .5) % 1, 1 - (f * .5 + b * .5) % 1) < .035 or (v * 4.3 + .3 * nz(t * 2, 1., 7.)) % 1 < .06; C[j, i] = np.array(((.36, .23, .13), (.48, .36, .24), (.27, .18, .12), (.42, .27, .15))[int(h * 4)]) * (.35 if edge else 1 + .5 * nz(t * 6, v * 8, 3.)) * (.55 + .45 * min(1, v * 5)) * (1 - .6 * max(0, v - .85) / .15)
        self.grid('leather', X, C); self.grid('leather', X[::6, ::10] - UP * .05, C[::6, ::10] * .25, flip=True)
        for i in range(1, n - 1):  # thongs lace the hides to the poles
            for v in np.arange(.06 + .04 * (i % 2), .84, .085): t = ang(i); q = foot(t) * (1 - v) ** .92 + .17; d = .075 / max(q, .5); self.rod(p(q * math.cos(t - d), v * H + .05, q * math.sin(t - d)), p(q * math.cos(t + d), v * H - .03, q * math.sin(t + d)), .013, (.75, .62, .45), 'oak', 5)
        for s in (-1, 1):  # the door flap, horns, a pole with a red rag each side
            self.tube('cloth', [p(R + .35 + .25 * math.sin(t * 1.6), t * 1.6, s * (.95 - .35 * t)) for t in np.linspace(0, 1, 8)], np.linspace(.13, .02, 8), (.85, .78, .62), 8); self.rod(p(R + .1, 0, 1.5 * s), p(R + .2, 2.7, 1.55 * s), .04, RAW, 'oak', 7)
            U, W_ = np.meshgrid(np.linspace(0, 1, 6), np.linspace(0, 1, 12)); self.grid('cloth', np.array([[p(R + .2 + .06 * math.sin(v * 6 + u * 3), 2.6 - v * (1.2 - .3 * abs(u - .5)), 1.55 * s + (u - .5) * .5) for u, v in zip(q, w)] for q, w in zip(U, W_)]), (.8, .05, .035)); self.grid('cloth', np.array([[p(R + .19 + .06 * math.sin(v * 6 + u * 3), 2.6 - v * (1.2 - .3 * abs(u - .5)), 1.55 * s + (u - .5) * .5) for u, v in zip(q, w)] for q, w in zip(U, W_)]), (.5, .03, .02), flip=True)
        self.block('glow', p(1.2, .55, 0), (.02, .9, .8), self.B, (.8, .34, .10), .01); self.rock('cloth', p(R * .72, 2.05, 0), (.42, .34, .30), 5, (14, 10), .12, (.95, .88, .72)); [self.tube('cloth', [p(R * .72, 2.1 + .3 * t * t, s * (.12 + .42 * t)) for t in np.linspace(0, 1, 7)], np.linspace(.06, .012, 7), (.8, .72, .56), 7) for s in (-1, 1)]

    def shroud(self, x, z, y, a, l=1.35):
        """One of the dead, wrapped and tied, waiting to be carried in."""
        c, s = math.cos(a), math.sin(a); n, m = 30, 14; U, T = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 2 * math.pi, m, endpoint=False), indexing='ij'); g = np.interp(U, [0, .04, .12, .22, .30, .55, .8, .93, 1], [.02, .09, .125, .095, .17, .155, .11, .10, .02]) * (1 - .12 * np.exp(-((U * 6.2) % 1 - .5) ** 2 / .006)); X = (U - .5) * l; Y = np.maximum(.01, .11 + g * .80 * np.sin(T)) + .012 * np.sin(T * 5 + U * 30); Z = g * 1.15 * np.cos(T)
        self.grid('cloth', np.stack([x + X * c - Z * s, y + Y, z + X * s + Z * c], -1), np.array((.95, .90, .80)) * (.8 + .25 * np.sin(T))[..., None], closed=True)

    def siege(self):
        self.ram(26.7, 2.0, math.pi + .05); self.crib(33.5, 11.5); self.mantlet(28.5, 4.5, 1.5); self.mantlet(30.42, 9.5, 1.5, 7); self.belfry(29.7, -.35, .06); self.trebuchet(35.4, -.9, .10); self.pavilion(26.6, 24.7, -.45); self.catapult(40.8, -.4, math.pi + .25)
        self.palisade([(31.7, .7), (33.2, .5), (33.6, .5)], 1); self.palisade([(37.3, .9), (38.7, .8), (40.0, 1.1)], 2)
        self.palisade([(36.6, 15.05), (34.6, 15.35), (32.6, 15.2), (31.3, 14.9)], 4, 1.05, gaps=.22)
        for x, z, a in ((37.5, 5.15, 1.45), (37.6, 12.0, 1.5), (24.75, 13.3, .5), (24.3, 11.6, 1.1), (38.4, 3.3, 1.2), (25.8, 14.35, -.1)): self.cheval(x, z, a)
        for x, z, a in ((25.45, 3.45, .5), (37.5, 11.45, .7), (36.6, 2.5, .4), (30.72, 9.8, .6), (42.4, 7.6, .8), (32.4, 17.45, .6), (43.5, 21.3, .5), (24.5, 12.5, .4)): self.standard(x, z, a)
        self.fold = None; self.shroud(14.55, 3.30, 6.02, .04, 1.3)


def gate(g):
    """One leaf of the barbican's gate."""
    W = Wall((0, 0), (1, 0), 0.); high = 2.2
    for i in range(4): g.block('oak', W.at(.125 + i * .25, high / 2 + .03, 0), (.238, high + g.rnd.uniform(-.03, .02), .11), W.B, RAW * g.rnd.uniform(.85, 1.2), .014, .004, g.rnd.random(2), mask=.15)
    for v in (.32, 1.12, high - .28):
        g.block('oak', W.at(.5, v, -.09), (.94, .19, .08), W.B, RAW * .9, .012, .004, g.rnd.random(2), mask=.15); g.block('iron', W.at(.49, v, .062), (.92, .075, .022), W.B, .8, .005)
        for u in (.12, .37, .62, .87): g.turned('iron', W.at(u, v, .07), [(.032, 0), (.022, .018), (.001, .026)], 1.1, 7, W.n)
    g.beam(W.at(.08, .42, -.08), W.at(.92, 1.0, -.08), .13, .06, RAW * .85); g.ring('iron', W.at(.86, 1.12, .10), .075, .015, .9, W.n)


PARTS = dict(bridge=(41, lambda h: (h.span(), h.parapets(), h.toll(), h.pave(), h.baskets())), barbican=(43, lambda h: h.barbican()), town=(47, lambda h: h.town()), gorge=(53, lambda h: (h.gorge(), setattr(h, 'rocks', h.crops(PLAN['rows'], TAKEN)))), siege=(59, lambda h: h.siege()), gate=(7, gate))
# cells dressed by hand, here or in woodland/dress.ts: no crag comes up through them
TAKEN = ((0, 0, 17, 11), (17, 0, 24, 11), (14, 10, 26, 15), (31, 13, 37, 17), (24, 0, 43, 1), (25, 2, 28, 3), (36, 2, 36, 2), (37, 5, 37, 5), (37, 10, 37, 12), (38, 2, 38, 3), (42, 5, 43, 8), (42, 13, 43, 13), (37, 23, 37, 23), (31, 26, 32, 26), (43, 21, 43, 25), (42, 18, 43, 20), (33, 26, 35, 28), (38, 27, 41, 29), (24, 23, 28, 26))
GROUND = [[37.5, .15, 23.5, 1.15], [34.5, .1, 4.5, .85], [42.5, .1, 13.4, .82], [37.5, .1, 10.4, .8], [38.5, .1, 2.6, .8], [31.4, .1, 26.3, .75]]


def clear(h, name):
    """Nothing modelled may stand where a figure walks: how much of a part does, cell by cell."""
    lv = [[ord(c) - 55 if c.isupper() else int(c) if c.isdigit() else 96 - ord(c) for c in r] for r in PLAN['elevation']]; bad = {}
    for _, P, *_, W, _ in h.arrays():
        own = W[:, 2] == -1; X, Z = np.where(own, W[:, 0], P[:, 0]), np.where(own, W[:, 1], P[:, 2]); i, j = np.floor(P[:, 0]).astype(int), np.floor(P[:, 2]).astype(int); ok = (i > 0) & (i < 43) & (j > 0) & (j < 31); u, v = P[:, 0] - i, P[:, 2] - j; mid = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)) > .22
        for a, b, y, o, x, z in zip(i[ok & mid], j[ok & mid], P[ok & mid, 1], own[ok & mid], X[ok & mid], Z[ok & mid]):
            if PLAN['rows'][b][a] not in '#owWYb&' and PLAN['rows'][b][a] != 'F':
                y += lv[int(z)][int(x)] * .5 if o and 0 <= z < 32 and 0 <= x < 44 else 0; f = 6 + max(0, 5 - a) * .5 if a < 25 and 4 <= b <= 9 else lv[b][a] * .5
                if .40 < y - f < 1.5: bad[(int(a), int(b))] = bad.get((int(a), int(b)), 0) + 1
    if bad: print(f'  OJO, {name} pisa casillas:', dict(sorted(bad.items(), key=lambda q: -q[1])[:14]))


LEVEL = np.array([[ord(c) - 55 if c.isupper() else int(c) if c.isdigit() else 96 - ord(c) for c in r] for r in PLAN['elevation']]) * .5


def land(X, Z):
    """Near enough the ground's height: the plan's levels, smoothed; the deck and the flags where they are."""
    h, w = LEVEL.shape; x, z = np.clip(X - .5, 0, w - 1.001), np.clip(Z - .5, 0, h - 1.001); i, j = x.astype(int), z.astype(int); f, g = x - i, z - j; f, g = f * f * (3 - 2 * f), g * g * (3 - 2 * g); y = (LEVEL[j, i] * (1 - f) + LEVEL[j, i + 1] * f) * (1 - g) + (LEVEL[j + 1, i] * (1 - f) + LEVEL[j + 1, i + 1] * f) * g
    gorge = (X > 5.3) & (X < 17.6) & (Z > 3.2) & (Z < 10.7); return np.where(gorge, np.where((X > 8) & (X < 14), -.5, 1.), y)


def grounded(P, W):
    """What stands on the land, where the land puts it."""
    own = np.abs(W[:, 2] + 1) < .5; P = P.copy(); P[own, 1] += land(W[own, 0], W[own, 1]); return P


def build(name):
    seed, make = PARTS[name]; h = Bridge(seed); h.fine = FINE.get(name, h.fine); make(h); clear(h, name) if name != 'gorge' else None
    with open(NOTES / f'{name}.pkl', 'wb') as f: pickle.dump(dict(parts={k: v for k, *v in h.arrays()}, notes=dict(stand=h.stand, glow=h.glow, fires=h.fires, smoke=h.smoke, rocks=getattr(h, 'rocks', []))), f)


def bake_part(name):
    G, fires = np.load(NOTES / 'world.npy'), np.load(NOTES / 'fires.npy'); low = (G == 1).astype(np.uint8); G[G == 2] = 1; h = Bridge(1); h.lit, h.slim = {}, SLIM.get(name, .02)
    for slot, (P, N, T, C, W, UV) in read(name)['parts'].items():
        if name != 'gate' and slot != 'glow':
            up = W[:, 2] > 0; A, F_, S = np.empty(len(P), np.float32), np.empty((len(P), 3), np.float32), np.empty(len(P), np.float32); at = grounded(P, W)
            for on, g in ((up, G), (~up, low)):  # what stays when the walls before the eye go down is lit as if they were not there
                if not on.any(): continue
                q = bake.shine(g, at[on], N[on], fires)
                if slot in ('cloth', 'leather'): b = bake.shine(g, at[on], -N[on], fires); q = np.maximum(q[0], b[0]), q[1] + b[1], q[2] + b[2]  # seen from both sides
                A[on], F_[on], S[on] = q
            q = P[T]; T = T[~((A[T] < .04).all(1) & (np.linalg.norm(q - q[:, [1, 2, 0]], axis=2).max(1) < 1.2))]  # what is buried in the rest is left out
            C[:, :3] *= (np.clip(A, .19, 1) ** 1.15 * 1.08)[:, None]; h.lit[slot] = bake.packed(F_, S)
        h.parts[slot] = [(P, N, T, C, W, UV)]
    h.write(name)


def ground_light(G, fires, n=12):
    """The ground's own light, seen from above: the arrow over its sum in the upper half, the sum's root and how open it is in the lower."""
    h, w = LEVEL.shape; X, Z = np.meshgrid((np.arange(w * n) + .5) / n, (np.arange(h * n) + .5) / n); P = np.column_stack([X.ravel(), land(X, Z).ravel() + .06, Z.ravel()]); A, F_, S = bake.shine(G, P, np.tile(UP, (len(P), 1)), fires); q = bake.packed(F_, S); top = q[:, :3].reshape(h * n, w * n, 3); low = np.column_stack([q[:, 3], np.clip(A, 0, 1) * 255, np.zeros(len(P))]).astype(np.uint8).reshape(h * n, w * n, 3)
    Image.fromarray(np.vstack([top, low])).save(ROOT / 'apps/web/public/assets/textures/caladen/bridge-light.webp', quality=92, method=5)


read = lambda name: pickle.loads((NOTES / f'{name}.pkl').read_bytes())
FINE = dict(bridge=.08, barbican=.08, siege=.08, town=.115)  # a wall's grid, in cells: some four pixels in the usual view, more for what is seen from afar
SLIM = dict(town=.03, siege=.012, gate=.0)  # how far a surface may move when its triangles are thinned out
if __name__ == '__main__':
    import pickle, subprocess, time
    import bake
    from PIL import Image
    hew.MODELS = ROOT / 'apps/web/public/assets/models/environment/caladen'; NOTES = ROOT / 'test-results/sculpt'; NOTES.mkdir(parents=True, exist_ok=True); how, *asked = [*sys.argv[1:], None][:1] + sys.argv[2:]
    if how in ('build', 'bake'): dict(build=build, bake=bake_part)[how](asked[0]); sys.exit()
    asked = [how, *asked] if how else list(PARTS); t = time.time()  # only what is named is made again; the light is worked out for all or for those alone
    def each(what, names):
        jobs = [(n, subprocess.Popen([sys.executable, __file__, what, n], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding='utf8', errors='replace', env={**os.environ, 'NUMBA_NUM_THREADS': '4', 'PYTHONIOENCODING': 'utf8'})) for n in names]
        for n, j in jobs:
            out = j.communicate()[0]; [print(' ', n, l.strip()) for l in out.splitlines() if 'OJO' in l or 'triangles' in l or 'bytes' in l or j.returncode]; assert not j.returncode, n
    each('build', asked); got = {n: read(n) for n in PARTS}; note = lambda k: [[round(float(v), 2) for v in f] for g in got.values() for f in g['notes'][k]]
    fires = note('glow') + [[x, float(land(np.array(x), np.array(z))) + 1.2, z, s * s * 58] for x, _, z, s in GROUND]; np.save(NOTES / 'fires.npy', np.array(fires))
    solids = [(grounded(q[0], q[4]), q[2], q[4]) for n, g in got.items() if n != 'gate' for k, q in g['parts'].items() if k not in ('glow', 'cloth')]; goes = [(W[T[:, 0], 2] > 0) & np.isin(W[T[:, 0], 0], (2, 3)) for _, T, W in solids]  # the walls on the usual eye's side
    G = bake.world([(P, T[~g]) for (P, T, _), g in zip(solids, goes)], land); A = bake.world([(P, T[g]) for (P, T, _), g in zip(solids, goes)], None); ground_light(G, fires); G[(A == 1) & (G == 0)] = 2; np.save(NOTES / 'world.npy', G); print(f'  world: {time.time() - t:.0f} s'); each('bake', asked)
    (ROOT / 'apps/web/src/app/render/art/woodland/caladen-2.json').write_text(json.dumps(dict(parts=[n for n in PARTS if n != 'gate'], rows=PLAN['rows'], houses=[], stand=note('stand'), glow=note('glow'), fires=note('fires'), ground=GROUND, smoke=note('smoke'), rocks=[c for g in got.values() for c in g['notes']['rocks']], stones=STONES, light='caladen/bridge-light')), encoding='utf8'); print(f'{time.time() - t:.0f} s')
