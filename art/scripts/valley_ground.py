"""Grounds of the twilight look (EnvironmentDef.look), modelled blade by blade and stone by stone and seen from above.

    pnpm blender art/scripts/valley_ground.py [name ...]

Each one is a tile of 5 x 5 cells that repeats without a seam: whatever crosses an edge is there again on the other side. One
camera over it takes its colour, its normals, its occlusion, how rough it is and how high, none of them with any light in it:

  assets/textures/valley/<name>-{color,normal,orm}.webp     1024 px; orm is occlusion, roughness, height
"""
import math
import sys
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent / 'masonry'))
from sculpt import ROOT, fresh, image_array, save_webp

OUT = ROOT / 'apps/web/public/assets/textures/valley'
S, N, TAU = 5.0, 1024, math.tau
LOW, HIGH = -0.12, 0.38  # the heights that go to 0 and 1


def noise(x, y, period, seed, octaves=4):
    """Value noise that repeats every S cells, `period` waves of it across."""
    out, amp, tot = 0.0, 1.0, 0.0
    for o in range(octaves):
        n = period * 2 ** o
        g = np.random.default_rng(seed * 101 + o).random((n, n))
        u, v = np.asarray(x) / S * n, np.asarray(y) / S * n
        i, j = np.floor(u).astype(int), np.floor(v).astype(int)
        f, h = u - i, v - j
        f, h = f * f * (3 - 2 * f), h * h * (3 - 2 * h)
        a = lambda p, q: g[q % n, p % n]
        out = out + amp * ((a(i, j) * (1 - f) + a(i + 1, j) * f) * (1 - h) + (a(i, j + 1) * (1 - f) + a(i + 1, j + 1) * f) * h)
        tot += amp; amp *= 0.5
    return out / tot


class Plot:
    def __init__(self, seed):
        self.r = np.random.default_rng(seed)
        self.v, self.f, self.c, self.n = [], [], [], 0

    def add(self, v, f, col, rough):
        """Vertices (k, m, 3) of k like pieces, faces (q, 4) of one of them, colour and roughness per vertex."""
        k, m = v.shape[:2]
        c = np.concatenate([np.broadcast_to(col, (k, m, 3)), np.broadcast_to(np.asarray(rough, float).reshape(-1, 1, 1) if np.ndim(rough) else rough, (k, m, 1))], 2)
        lo, hi = v[..., :2].min(1), v[..., :2].max(1)
        for dx in (-S, 0, S):
            for dy in (-S, 0, S):  # whatever crosses an edge is there again on the other side
                on = ((hi + (dx, dy) > -0.02) & (lo + (dx, dy) < S + 0.02)).all(1)
                if not on.any(): continue
                q = v[on] + (dx, dy, 0); g = len(q)
                self.v.append(q.reshape(-1, 3)); self.c.append(c[on].reshape(-1, 4))
                self.f.append((f[None] + (np.arange(g) * m)[:, None, None] + self.n).reshape(-1, f.shape[1])); self.n += g * m

    # ---- what grows and what lies
    def soil(self, height, colour, rough, n=320):
        """The bare ground: height(x, y), colour(x, y) of the points of a grid."""
        t = np.linspace(-0.1, S + 0.1, n); x, y = np.meshgrid(t, t)
        v = np.stack([x, y, height(x, y)], -1).reshape(1, -1, 3); i = np.arange(n * n).reshape(n, n)
        f = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
        c = np.concatenate([np.broadcast_to(colour(x, y), (n, n, 3)), np.broadcast_to(rough(x, y) if callable(rough) else rough, (n, n))[..., None]], 2).reshape(-1, 4)
        self.v.append(v[0]); self.c.append(c); self.f.append(f + self.n); self.n += n * n

    def blades(self, x, y, z, turn, length, width, lean, low, high, rough=0.85, seg=4):
        """Grass: each blade a folded strip that rises, leans over along `turn` and narrows to its point."""
        k = len(x); t = np.linspace(0, 1, seg + 1)[None, :]
        out, up = lean[:, None] * t ** 1.7 * length[:, None], (1 - 0.45 * lean[:, None] * t) * t * length[:, None]
        w = width[:, None] * (1 - t ** 2.2) * 0.5 + 0.0008
        c, s = np.cos(turn)[:, None], np.sin(turn)[:, None]
        cx, cy, cz = x[:, None] + c * out, y[:, None] + s * out, z[:, None] + up
        pts = np.stack([np.stack([cx - s * w, cy + c * w, cz + w * 0.5], -1), np.stack([cx, cy, cz], -1), np.stack([cx + s * w, cy - c * w, cz + w * 0.5], -1)], 2).reshape(k, -1, 3)
        f = np.array([[i * 3 + a, i * 3 + a + 1, i * 3 + a + 4, i * 3 + a + 3] for i in range(seg) for a in (0, 1)])
        tt = np.repeat(t, 3, 1)[..., None] ** 0.8
        self.add(pts, f, low[:, None] * (1 - tt) + high[:, None] * tt, rough)

    def tufts(self, x, y, z, size, count, low, high, lean=(0.35, 1.0), width=0.022, spread=0.35):
        """Clumps of blades that part from their middle, the outer ones lying lower."""
        r, k = self.r, len(x); i = np.repeat(np.arange(k), count); m = len(i)
        a, d = r.uniform(0, TAU, m), r.random(m) ** 0.7
        L = size[i] * r.uniform(0.65, 1.15, m) * (1.05 - 0.25 * d)
        j = r.uniform(0.82, 1.16, (m, 1))
        self.blades(x[i] + np.cos(a) * d * size[i] * spread, y[i] + np.sin(a) * d * size[i] * spread, z[i], a + r.normal(0, 0.45, m), L, width * r.uniform(0.7, 1.35, m) * (size[i] / 0.2) ** 0.5,
                    lean[0] + (lean[1] - lean[0]) * d, low[i] * j, high[i] * j)

    def leaves(self, x, y, z, turn, size, tilt, col, rough=0.7, slim=0.5, cup=0.25):
        """Single leaves: a pointed oval folded along its rib, lying as `tilt` says."""
        k = len(x); t = np.linspace(0, 1, 6)[None, :]
        w = slim * np.sin(np.pi * t ** 0.8) * 0.5 * size[:, None]
        l = (t - 0.5) * size[:, None]; lift = np.sin(np.pi * t) * 0.12 * size[:, None]
        c, s = np.cos(turn)[:, None], np.sin(turn)[:, None]; ct, st = np.cos(tilt)[:, None], np.sin(tilt)[:, None]
        rows = []
        for sg in (-1, 0, 1):
            u, h = l * ct, l * st + lift + abs(sg) * w * cup
            rows.append(np.stack([x[:, None] + c * u - s * sg * w, y[:, None] + s * u + c * sg * w, z[:, None] + h], -1))
        pts = np.stack(rows, 2).reshape(k, -1, 3)
        f = np.array([[i * 3 + a, i * 3 + a + 1, i * 3 + a + 4, i * 3 + a + 3] for i in range(5) for a in (0, 1)])
        rib = np.tile([1.0, 0.72, 1.0], 6)[None, :, None]
        self.add(pts, f, col[:, None] * rib, rough)

    def stones(self, x, y, z, size, col, rough=0.8, flat=(0.45, 0.8), knobs=0.16):
        """Pebbles: spheres pressed flat, knocked out of round, paler on top; they sit in the ground up to their waist."""
        r, k = self.r, len(x); n, m = 14, 8
        th, ph = np.meshgrid(np.linspace(0, TAU, n, endpoint=False), np.linspace(0.02, np.pi * 0.62, m))
        d = np.stack([np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)], -1).reshape(-1, 3)
        waves = r.normal(0, 1, (k, 7, 3)) * 1.9; at = r.uniform(0, TAU, (k, 7))
        lump = 1 + knobs * np.einsum('kwp->kp', np.sin(np.einsum('kwa,pa->kwp', waves, d) + at[:, :, None])) / 3.2
        a = r.uniform(0, TAU, k); ax = np.stack([r.uniform(0.75, 1.25, k), r.uniform(0.7, 1.1, k), r.uniform(*flat, k)], -1)
        q = d[None] * lump[..., None] * ax[:, None] * size[:, None, None] * 0.5
        c, s = np.cos(a)[:, None], np.sin(a)[:, None]
        v = np.stack([x[:, None] + q[..., 0] * c - q[..., 1] * s, y[:, None] + q[..., 0] * s + q[..., 1] * c, z[:, None] + q[..., 2]], -1)
        f = np.array([[j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i] for j in range(m - 1) for i in range(n)])
        tone = (0.72 + 0.4 * d[None, :, 2] + (lump - 1) * 1.6)[..., None]
        self.add(v, f[:, ::-1], (col[:, None] * tone).clip(0, 1), rough)

    def twigs(self, x, y, z, turn, length, thick, col):
        k = len(x); t = np.linspace(0, 1, 6); r = self.r
        bend = r.normal(0, 0.16, (k, 1)) * np.sin(np.pi * t)[None] * length[:, None]
        u = (t[None] - 0.5) * length[:, None]; c, s = np.cos(turn)[:, None], np.sin(turn)[:, None]
        w = thick[:, None] * (1 - 0.6 * t[None]); rows = []
        for e in np.linspace(0, np.pi, 5):
            o, h = np.cos(e) * w * 0.5 + bend, np.sin(e) * w * 0.6
            rows.append(np.stack([x[:, None] + c * u - s * o, y[:, None] + s * u + c * o, z[:, None] + h], -1))
        f = np.array([[i * 5 + a, i * 5 + a + 1, i * 5 + a + 6, i * 5 + a + 5] for i in range(5) for a in range(4)])
        self.add(np.stack(rows, 2).reshape(k, -1, 3), f, col[:, None], 0.9)

    def spots(self, n, keep=None):
        """n places; `keep`: of a place, how likely it is to stay."""
        x, y = self.r.uniform(0, S, n), self.r.uniform(0, S, n)
        if keep is not None:
            on = self.r.random(n) < keep(x, y); x, y = x[on], y[on]
        return x, y


rgb = lambda *c: np.array(c, float)
mix = lambda a, b, t: np.asarray(a) * (1 - np.asarray(t)[..., None]) + np.asarray(b) * np.asarray(t)[..., None]
step = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
EARTH, DAMP, MOSS = rgb(.25, .20, .145), rgb(.135, .115, .085), rgb(.17, .21, .085)
STONES = np.array([(.42, .41, .38), (.36, .36, .36), (.47, .43, .36), (.31, .32, .34), (.40, .36, .31)])


def pebbles(p, n, lo, hi, z, keep=None, sink=0.18, tint=1.0, moss=0.0, **kw):
    x, y = p.spots(n, keep); r = p.r; k = len(x)
    size = lo * (hi / lo) ** (r.random(k) ** 2.2)
    col = STONES[r.integers(len(STONES), size=k)] * r.uniform(.8, 1.15, (k, 1)) * tint
    if moss: col = mix(col, MOSS * 1.25, (r.random(k) < moss) * r.uniform(.4, .8, k))
    p.stones(x, y, z(x, y) - size * sink, size, col, **kw)
    return x, y, size


def meadow(p, thick=1.0):
    r = p.r
    lie = lambda x, y: noise(x, y, 4, 11) * .09 - .05
    lush = lambda x, y: step(.36, .62, noise(x, y, 5, 12, 3))
    p.soil(lie, lambda x, y: mix(DAMP, MOSS * .8, step(.4, .65, noise(x, y, 12, 13))) * (.7 + .6 * noise(x, y, 40, 14, 2))[..., None], .95)
    hue = np.array([(.235, .315, .115), (.165, .285, .135), (.30, .335, .12), (.14, .25, .15)])
    def grow(n, lo, hi, count, width, dry, keep=None, up=1.0):
        x, y = p.spots(int(n * thick), keep); k = len(x); l = lush(x, y)
        c = hue[r.integers(len(hue), size=k)] * r.uniform(.8, 1.2, (k, 1)) * (.8 + .35 * l)[:, None]
        c = mix(c, rgb(.44, .39, .19), (r.random(k) < dry) * r.uniform(.5, .9, k))
        p.tufts(x, y, lie(x, y) - .01, r.uniform(lo, hi, k) * (.75 + .5 * l), count, c * .3 + DAMP * .12, c * 1.12 * up, width=width)
    grow(6200, .07, .13, 9, .017, .05)
    grow(1500, .14, .24, 13, .023, .06, lambda x, y: .25 + .75 * lush(x, y))
    grow(110, .22, .3, 17, .024, .2, lambda x, y: lush(x, y), 1.0)
    # clover and small round leaves in the thin places
    x, y = p.spots(1500, lambda x, y: 1 - lush(x, y)); i = np.repeat(np.arange(len(x)), 3); a = np.tile(np.arange(3) * TAU / 3, len(x)) + r.uniform(0, TAU, len(x))[i]
    size = r.uniform(.034, .06, len(x))[i]
    p.leaves(x[i] + np.cos(a) * size * .5, y[i] + np.sin(a) * size * .5, lie(x, y)[i] + r.uniform(.05, .12, len(x))[i], a, size, np.full(len(i), .12), (rgb(.15, .27, .10) * r.uniform(.8, 1.3, (len(x), 1)))[i], slim=.95, cup=.1)
    x, y = p.spots(70); k = len(x)  # a few small flowers, pale, five petals
    i = np.repeat(np.arange(k), 5); a = np.tile(np.arange(5) * TAU / 5, k); h = lie(x, y) + r.uniform(.14, .22, k)
    p.leaves(x[i] + np.cos(a) * .013, y[i] + np.sin(a) * .013, h[i], a, np.full(len(i), .026), np.full(len(i), .2), np.where((r.random(k) < .6)[i][:, None], rgb(.62, .66, .74), rgb(.70, .62, .36)), slim=.8)
    pebbles(p, 60, .05, .16, lie, moss=.6)


def woodland(p):
    """Under the trees: last year's leaves over moss, twigs, ferns coming through."""
    r = p.r
    lie = lambda x, y: noise(x, y, 5, 21) * .11 - .06
    green = lambda x, y: step(.5, .68, noise(x, y, 5, 22, 3))
    p.soil(lie, lambda x, y: mix(DAMP, MOSS, green(x, y)) * (.65 + .7 * noise(x, y, 40, 24, 2))[..., None], .95)
    fall = np.array([(.27, .17, .085), (.33, .22, .10), (.21, .135, .08), (.36, .28, .12), (.19, .16, .09), (.25, .24, .11)])
    x, y = p.spots(9000, lambda x, y: 1 - .8 * green(x, y)); k = len(x)
    p.leaves(x, y, lie(x, y) + r.uniform(0, .035, k), r.uniform(0, TAU, k), r.uniform(.05, .125, k), r.normal(0, .28, k), fall[r.integers(len(fall), size=k)] * r.uniform(.65, 1.15, (k, 1)), rough=.75, slim=.62, cup=.35)
    x, y = p.spots(4200, green); k = len(x); c = MOSS * r.uniform(.9, 1.7, (k, 1))
    p.tufts(x, y, lie(x, y) - .01, r.uniform(.035, .07, k), 8, c * .4, c, width=.016, lean=(.2, .9), spread=.6)
    x, y = p.spots(90); k = len(x)  # ferns: fronds out from a heart, each a rib with leaflets
    for j in range(7):
        a = j * TAU / 7 + r.uniform(-.25, .25, k); L = r.uniform(.16, .28, k); c = rgb(.13, .25, .09) * r.uniform(.8, 1.35, (k, 1))
        for t in np.linspace(.15, 1, 11):
            for sg in (-1, 1):
                q = a + sg * 1.05; w = L * .3 * (1.12 - t) + .012
                p.leaves(x + np.cos(a) * L * t + np.cos(q) * w * .5, y + np.sin(a) * L * t + np.sin(q) * w * .5, lie(x, y) + .05 + L * .5 * np.sin(t * 2.5), q, w, np.full(k, -.2), c * (.55 + .5 * t), slim=.38, cup=.1)
    x, y = p.spots(170); k = len(x)
    p.twigs(x, y, lie(x, y) + .02, r.uniform(0, TAU, k), r.uniform(.12, .5, k), r.uniform(.012, .03, k), rgb(.21, .165, .12) * r.uniform(.7, 1.3, (k, 1)))
    pebbles(p, 90, .05, .2, lie, moss=.7)


def trail(p):
    """A way beaten by feet and wheels: packed earth, stones worn into it, some gravel, what the wind left."""
    r = p.r
    lie = lambda x, y: noise(x, y, 5, 31) * .075 + noise(x, y, 26, 32, 3) * .03 - .06
    wet = lambda x, y: step(.52, .72, noise(x, y, 7, 33, 3)) * .8
    p.soil(lie, lambda x, y: mix(mix(rgb(.335, .27, .195), rgb(.255, .205, .15), noise(x, y, 9, 34)), rgb(.165, .135, .10), wet(x, y) * .75) * (.72 + .56 * noise(x, y, 60, 35, 3))[..., None], lambda x, y: .95 - .3 * wet(x, y), 640)
    pebbles(p, 9000, .014, .05, lie, lambda x, y: .25 + step(.42, .62, noise(x, y, 7, 37, 3)), sink=.1, tint=.78)
    pebbles(p, 1500, .05, .15, lie, lambda x, y: .2 + step(.42, .62, noise(x, y, 7, 37, 3)), sink=.3, tint=.8)
    pebbles(p, 230, .16, .46, lie, sink=.42, flat=(.26, .42), tint=.8, knobs=.26, moss=.15)
    x, y = p.spots(260); k = len(x)
    p.leaves(x, y, lie(x, y) + .015, r.uniform(0, TAU, k), r.uniform(.045, .1, k), r.normal(0, .2, k), rgb(.25, .18, .09) * r.uniform(.6, 1.3, (k, 1)), slim=.6)
    x, y = p.spots(330, lambda x, y: step(.56, .7, noise(x, y, 5, 36, 3))); k = len(x); c = rgb(.22, .27, .11) * r.uniform(.8, 1.25, (k, 1))
    p.tufts(x, y, lie(x, y) - .01, r.uniform(.05, .11, k), 9, c * .4, c, width=.017)
    x, y = p.spots(60); k = len(x)
    p.twigs(x, y, lie(x, y) + .012, r.uniform(0, TAU, k), r.uniform(.08, .26, k), r.uniform(.009, .018, k), rgb(.23, .18, .13) * r.uniform(.7, 1.2, (k, 1)))


def mud(p):
    """The water's edge: dark silt that shines where it holds water, washed stones, reeds the river laid down."""
    r = p.r
    lie = lambda x, y: noise(x, y, 6, 41) * .11 + noise(x, y, 30, 42, 3) * .02 - .08
    pool = lambda x, y: 1 - step(-.035, -.015, lie(x, y))
    p.soil(lambda x, y: np.maximum(lie(x, y), -.03), lambda x, y: mix(rgb(.185, .155, .115), rgb(.085, .08, .062), pool(x, y)) * (.75 + .5 * noise(x, y, 50, 44, 3))[..., None], lambda x, y: .72 - .58 * pool(x, y), 512)
    on = lambda x, y: np.maximum(lie(x, y), -.03)
    pebbles(p, 2600, .015, .06, on, sink=.12, tint=.75, rough=.55)
    pebbles(p, 330, .07, .24, on, sink=.3, tint=.8, moss=.3, rough=.6)
    x, y = p.spots(420); k = len(x)
    p.twigs(x, y, on(x, y) + .008, r.normal(.5, .5, k), r.uniform(.12, .42, k), r.uniform(.008, .016, k), rgb(.30, .26, .15) * r.uniform(.6, 1.2, (k, 1)))
    x, y = p.spots(520, lambda x, y: step(.52, .66, noise(x, y, 5, 46, 3))); k = len(x); c = rgb(.18, .24, .10) * r.uniform(.8, 1.25, (k, 1))
    p.tufts(x, y, on(x, y) - .01, r.uniform(.07, .17, k), 9, c * .35, c, width=.018)


def bed(p):
    """The river's floor: cobbles of every size shoulder to shoulder over silt."""
    r = p.r
    lie = lambda x, y: noise(x, y, 5, 51) * .1 - .07
    p.soil(lie, lambda x, y: rgb(.15, .15, .115) * (.7 + .6 * noise(x, y, 40, 52, 3))[..., None], .8)
    pebbles(p, 5200, .03, .09, lie, tint=.8, rough=.6)
    pebbles(p, 900, .1, .26, lie, sink=.25, tint=.85, moss=.35, rough=.6)
    pebbles(p, 70, .3, .62, lie, sink=.36, flat=(.3, .5), tint=.8, moss=.5, rough=.6)
    x, y = p.spots(420, lambda x, y: step(.55, .7, noise(x, y, 4, 55, 3))); k = len(x); c = rgb(.13, .21, .10) * r.uniform(.7, 1.3, (k, 1))
    p.tufts(x, y, lie(x, y) + .02, r.uniform(.1, .22, k), 10, c * .5, c, width=.02, lean=(.8, 1.2))


def scree(p):
    """Broken rock and gravel at the foot of the ledges."""
    lie = lambda x, y: noise(x, y, 5, 61) * .1 - .06
    p.soil(lie, lambda x, y: mix(EARTH, rgb(.24, .235, .22), noise(x, y, 8, 62)) * (.7 + .6 * noise(x, y, 50, 63, 3))[..., None], .92)
    pebbles(p, 8000, .02, .07, lie, tint=.88)
    pebbles(p, 1300, .07, .2, lie, sink=.2, moss=.2, knobs=.3, flat=(.4, .9))
    pebbles(p, 120, .22, .5, lie, sink=.32, moss=.35, knobs=.34, flat=(.35, .7))
    x, y = p.spots(300, lambda x, y: step(.55, .7, noise(x, y, 5, 66, 3))); k = len(x); c = rgb(.21, .27, .11) * p.r.uniform(.8, 1.25, (k, 1))
    p.tufts(x, y, lie(x, y), p.r.uniform(.07, .16, k), 10, c * .35, c, width=.018)


GROUNDS = {'meadow': meadow, 'trail': trail, 'mud': mud, 'woodland': woodland, 'bed': bed, 'scree': scree}


def shoot(p, name, reach=.22):
    """What the camera sees of it, bottom row first: colour (and how much of the point is covered), normal, occlusion-roughness-height."""
    fresh(24)
    sc = bpy.context.scene
    me = bpy.data.meshes.new(name); v, f, c = np.concatenate(p.v), np.concatenate(p.f), np.concatenate(p.c)
    me.vertices.add(len(v)); me.vertices.foreach_set('co', v.astype(np.float32).ravel())
    me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.astype(np.int32).ravel())
    me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, f.size, 4, dtype=np.int32))
    me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', np.ones(len(f), bool))
    me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', c.astype(np.float32).ravel())
    ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob)
    m = bpy.data.materials.new('look'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); me.materials.append(m)
    def node(kind, **kw):
        n = t.nodes.new(kind)
        for a, b in kw.items(): setattr(n, a, b)
        return n
    light, out = t.nodes.new('ShaderNodeEmission'), t.nodes.new('ShaderNodeOutputMaterial')
    t.links.new(light.outputs[0], out.inputs['Surface'])
    col = node('ShaderNodeVertexColor', layer_name='Col'); geo = t.nodes.new('ShaderNodeNewGeometry')
    ao = node('ShaderNodeAmbientOcclusion', samples=12); ao.inputs['Distance'].default_value = reach
    half = node('ShaderNodeVectorMath', operation='MULTIPLY_ADD'); half.inputs[1].default_value = half.inputs[2].default_value = (.5, .5, .5)
    t.links.new(geo.outputs['Normal'], half.inputs[0])
    xyz = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(geo.outputs['Position'], xyz.inputs[0])
    rise = node('ShaderNodeMapRange'); rise.inputs[1].default_value, rise.inputs[2].default_value = LOW, HIGH
    t.links.new(xyz.outputs['Z'], rise.inputs[0])
    pack = t.nodes.new('ShaderNodeCombineXYZ')
    t.links.new(ao.outputs['AO'], pack.inputs[0]); t.links.new(col.outputs['Alpha'], pack.inputs[1]); t.links.new(rise.outputs[0], pack.inputs[2])
    cam = bpy.data.cameras.new('c'); cam.type, cam.ortho_scale = 'ORTHO', S
    eye = bpy.data.objects.new('c', cam); eye.location = (S / 2, S / 2, 4); sc.collection.objects.link(eye); sc.camera = eye
    sc.render.resolution_x = sc.render.resolution_y = N
    sc.view_settings.view_transform = 'Raw'; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 0
    sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '32'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.film_transparent = True
    sc.render.filepath = str(Path(bpy.app.tempdir) / 'shot.exr')
    got = {}
    for part, src in (('color', col.outputs['Color']), ('normal', half.outputs[0]), ('orm', pack.outputs[0])):
        t.links.new(src, light.inputs['Color'])
        bpy.ops.render.render(write_still=True)
        img = bpy.data.images.load(sc.render.filepath, check_existing=False); img.colorspace_settings.name = 'Non-Color'
        got[part] = image_array(img).copy(); bpy.data.images.remove(img)
    for part in got: got[part][..., :3] /= np.maximum(got[part][..., 3:], 1e-3)  # an open picture holds its colours times its cover
    n = got['normal'][..., :3] * 2 - 1; got['normal'][..., :3] = n / np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-6) * .5 + .5
    print(f'[suelo] {name}: {len(f)} caras, color medio', got['color'].mean((0, 1)).round(3), flush=True)
    return got


if __name__ == '__main__':
    for name in [a for a in sys.argv[1:] if not a.startswith('--')] or GROUNDS:
        p = Plot(sum(map(ord, name))); GROUNDS[name](p)
        for part, a in shoot(p, name).items(): save_webp(f'{name}-{part}', a[..., :3], quality=88 if part == 'color' else 86, folder=OUT)
