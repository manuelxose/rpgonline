"""Texture sets of the forest kit, NumPy + Pillow (system Python): test-results/forest_kit/tex/{bark,foliage,deadwood}-{color,normal,orm}.png

    python art/scripts/forest_kit_textures.py [bark] [deadwood] [foliage]

Bark and dead wood are sculpted as height fields (plates, fissures, grain, knots); colour, normal, occlusion and roughness come from the
same relief. Foliage packs the rendered leaf cells (forest_kit_leaves.py), bleeds colour under the alpha and writes mips/ whose alpha
is rescaled per cell so that leaves keep their coverage in the distance. ORM: R occlusion, G roughness, B translucency (foliage; metal = 0).
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from forest_kit_leaves import CELLS, G, ROT

WORK = Path(__file__).resolve().parents[2] / 'test-results/forest_kit'
TEX = WORK / 'tex'
GUT = 8  # px of wrapped content on both sides of a bark or wood column
# columns that tile up and around a trunk: texture, x0, width (px), height (px)
COLUMNS = {'oak': ('bark', 0, 1024, 1024), 'fir': ('bark', 1024, 512, 1024), 'beech': ('bark', 1536, 512, 1024),
           'grey': ('deadwood', 0, 512, 2048), 'moss': ('deadwood', 512, 512, 2048)}
# patches of the dead wood atlas (px): x, y, w, h
PATCH = {'cut': (1024, 0, 512, 512), 'rotten': (1536, 0, 512, 512), 'chop': (1024, 512, 512, 512), 'rot': (1536, 512, 512, 512),
         'soil': (1024, 1024, 512, 512), 'shelf': (1536, 1024, 512, 256), 'pores': (1536, 1280, 512, 256),
         'cap_brown': (1024, 1536, 512, 256), 'cap_pale': (1024, 1792, 512, 256), 'gills': (1536, 1536, 512, 256), 'stem': (1536, 1792, 512, 256)}
SIZE = {'bark': (2048, 1024), 'deadwood': (2048, 2048), 'foliage': (2048, 2048)}

lin = lambda *c: np.array([((v + .055) / 1.055) ** 2.4 if v > .04045 else v / 12.92 for v in c], 'f4')
srgb = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-7) ** (1 / 2.4) - .055)
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * np.asarray(t)[..., None]


def noise(h, w, rng, beta=1.6, ax=1., ay=1., lo=1., hi=1e9):
    """Tileable 1/f noise, unit deviation. ax, ay weigh the frequencies: ay large = streaks along y."""
    fy, fx = np.fft.fftfreq(h)[:, None] * h * ay * 1024 / h, np.fft.rfftfreq(w)[None] * w * ax * 1024 / w
    f = np.hypot(fx, fy); amp = np.where((f >= lo) & (f <= hi), np.maximum(f, 1e-3) ** -beta, 0); amp[0, 0] = 0
    n = np.fft.irfft2(amp * np.exp(2j * np.pi * rng.random(amp.shape)), (h, w)); return (n / n.std()).astype('f4')


def blur(h, s):
    fy, fx = np.fft.fftfreq(h.shape[0])[:, None], np.fft.rfftfreq(h.shape[1])[None]
    return np.fft.irfft2(np.fft.rfft2(h) * np.exp(-2 * (np.pi * s) ** 2 * (fx ** 2 + fy ** 2)), h.shape).astype('f4')


def cells(h, w, rng, gx, gy, warp=None, jitter=.85):
    """Tileable Voronoi: distance to the nearest border in cell units, a random value and the offset from the centre of each cell."""
    pts = (np.stack(np.meshgrid(np.arange(gy), np.arange(gx), indexing='ij'), -1) + .5 + (rng.random((gy, gx, 2)) - .5) * jitter).astype('f4'); val = rng.random((gy, gx)).astype('f4')
    y, x = np.meshgrid(np.arange(h, dtype='f4') * gy / h, np.arange(w, dtype='f4') * gx / w, indexing='ij')
    if warp is not None: y, x = y + warp[0], x + warp[1]
    iy, ix = np.floor(y).astype(int), np.floor(x).astype(int); near = np.full(y.shape, 1e9, 'f4'); best = np.zeros((2,) + y.shape, 'f4'); who = np.zeros_like(y); around = lambda k: [(a, b) for a in range(-k, k + 1) for b in range(-k, k + 1)]

    def rel(a, b):
        p = pts[(iy + a) % gy, (ix + b) % gx]; return p[..., 0] + np.floor((iy + a) / gy) * gy - y, p[..., 1] + np.floor((ix + b) / gx) * gx - x
    for a, b in around(1):
        dy, dx = rel(a, b); d = dy * dy + dx * dx; m = d < near; near[m] = d[m]; best[0][m], best[1][m] = dy[m], dx[m]; who[m] = val[(iy + a) % gy, (ix + b) % gx][m]
    edge = np.full(y.shape, 1e9, 'f4')
    for a, b in around(2):
        dy, dx = rel(a, b); ey, ex = dy - best[0], dx - best[1]; l = np.sqrt(ey * ey + ex * ex); m = (l > 1e-4) & (l < 2.4)
        edge[m] = np.minimum(edge[m], (((dy + best[0]) * ey + (dx + best[1]) * ex) / 2 / np.maximum(l, 1e-4))[m])
    return edge, who, -best[0], -best[1]


def pull(img, y, x):
    """Bilinear lookup with wrap."""
    h, w = img.shape[:2]; y0, x0 = np.floor(y).astype(int), np.floor(x).astype(int); fy, fx = (y - y0).astype('f4'), (x - x0).astype('f4')
    if img.ndim == 3: fy, fx = fy[..., None], fx[..., None]
    a, b, c, d = img[y0 % h, x0 % w], img[y0 % h, (x0 + 1) % w], img[(y0 + 1) % h, x0 % w], img[(y0 + 1) % h, (x0 + 1) % w]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def relief(h, strength=1., wrap=True):
    """Normal (y up) and occlusion of a height field in px."""
    if not wrap: h = np.pad(h, 32, 'edge')
    dx, dy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2
    n = np.stack((-dx * strength, dy * strength, np.ones_like(h)), -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    ao = np.ones_like(h)
    for s, k in ((3, .5), (9, .55), (26, .5)): ao *= np.exp(-k * np.maximum(0, blur(h, s) - h) / s * 2.2)
    return (n, ao) if wrap else (n[32:-32, 32:-32], ao[32:-32, 32:-32])


def oak(h, w, rng):
    """Long ridges that part and join along the trunk, soft cracks across them, fibrous faces, algae and lichen. No closed outline: rounded plates with a black edge read as scales."""
    big = noise(h, w, rng, 1.9, 1, 2.6, 1, 14); wy, wx = noise(h, w, rng, 1.8, 1, 1.4, 1, 40) * .16, noise(h, w, rng, 1.7, 1, 2.2, 1, 60) * .30 + big * .20 + noise(h, w, rng, 1.2, 1, 1.6, 12, 160) * .07
    e, v, _, _ = cells(h, w, rng, 17, 2, (wy, wx)); e2, v2, _, _ = cells(h, w, rng, 26, 11, (wy * 2.6 + noise(h, w, rng, 1.5, lo=4) * .18, wx * 2.2), .95)
    width = .13 + .05 * noise(h, w, rng, 1.6, 1, 2, 2, 20); ridge = step(0, 1, np.clip((e - .02) / np.maximum(width * 2.1, .07), 0, 1)) ** .8; crack = step(0, .10, e2 + .02 * noise(h, w, rng, 1.2, lo=12))
    fibre, grit = noise(h, w, rng, .95, 1, 7, 10), noise(h, w, rng, .7, lo=60)
    H = 27 * ridge + 6 * ridge * (v - .5) + 4 * ridge * crack + 5 * ridge * (v2 - .5) + ridge * 4.2 * fibre + 1.0 * grit + 5 * big * ridge + (1 - ridge) * 2.5 * fibre
    n, ao = relief(H, .85)
    c = mix(lin(.205, .165, .13) * np.ones((h, w, 1)), lin(.375, .33, .275), ridge * (.75 + .25 * crack)); c = mix(c, lin(.52, .475, .405), step(.3, 1.6, fibre * .5 + v2 * 1.6 - .5 + .3 * grit) * ridge * crack * .75)
    c = mix(c, lin(.30, .22, .155), step(.2, 1.8, noise(h, w, rng, 1.7, 1, 2, 3, 60)) * .45); alga = step(.1, 1.7, noise(h, w, rng, 1.9, lo=1, hi=30) + .35 * fibre)
    c = mix(c, lin(.30, .315, .215), alga * .42); spot, _, _, _ = cells(h, w, rng, 17, 17, (noise(h, w, rng, 1.4, lo=6) * .35, noise(h, w, rng, 1.4, lo=6) * .35)); lichen = step(.30, .40, spot + .04 * grit) * step(.35, .9, noise(h, w, rng, 1.8, lo=2, hi=20)) * ridge
    c = mix(c, lin(.55, .575, .47), lichen * .7); return c * (1 + .09 * grit)[..., None], n, ao, .86 - .05 * ridge + .06 * alga, .26


def fir(h, w, rng):
    """Small flaking plates that lift at their lower edge, reddish where they have fallen."""
    k = noise(h, w, rng, 1.6, lo=2, hi=60); e, v, oy, ox = cells(h, w, rng, 7, 15, (k * .22 + noise(h, w, rng, 1.2, lo=20) * .05, noise(h, w, rng, 1.6, lo=2, hi=60) * .25))
    e2, v2, _, _ = cells(h, w, rng, 17, 31, (k * .4, k * .3)); fibre, grit = noise(h, w, rng, .9, 1, 4, 10), noise(h, w, rng, .7, lo=60)
    plate = step(.0, .16, e + .008 * grit); H = plate * (12 + 14 * v + 9 * oy + 5 * ox * (v2 - .5)) + plate * 4 * step(0, .12, e2) + 1.6 * fibre + .9 * grit; n, ao = relief(H, .9)
    c = mix(lin(.19, .135, .105) * np.ones((h, w, 1)), lin(.365, .315, .27), plate * (.45 + .55 * v)); c = mix(c, lin(.475, .435, .385), step(.45, 1.1, v2 + .3 * fibre) * plate * .55); c = mix(c, lin(.37, .255, .195), step(.75, .95, 1 - v) * plate * .5)
    c = mix(c, lin(.44, .46, .385), step(1.0, 2.0, noise(h, w, rng, 1.7, lo=2, hi=40) + .35 * grit) * plate * .5); return c * (1 + .09 * grit)[..., None], n, ao, .86 - .04 * plate, .40


def beech(h, w, rng):
    """Smooth grey skin: wrinkles across, eyes where limbs fell, dark runs of rain and pale lichen."""
    k = noise(h, w, rng, 1.7, lo=1, hi=30); wrinkle = noise(h, w, rng, 1.25, 5, 1, 12); grit = noise(h, w, rng, .8, lo=50); e, v, _, _ = cells(h, w, rng, 2, 5, (k * .2, k * .3), 1); crack = step(0, .035, e + .012 * grit)
    pore = step(1.35, 2.1, noise(h, w, rng, .9, 3, 1, 26, 160)); H = 7 * k + 1.1 * wrinkle + .5 * grit + 1.2 * crack - 3 * pore; n, ao = relief(H, .9)
    c = lin(.44, .425, .39) * (1 + .10 * k + .04 * wrinkle + .06 * grit)[..., None]; c = mix(c, lin(.24, .225, .19), (1 - crack) * .28 + pore * .45)
    c = mix(c, lin(.27, .275, .215), step(.4, 2, noise(h, w, rng, 1.7, 1, 7, 2, 60)) * .75); spot, sv, _, _ = cells(h, w, rng, 7, 13, (noise(h, w, rng, 1.4, lo=6) * .3, noise(h, w, rng, 1.4, lo=6) * .3))
    c = mix(c, lin(.60, .625, .55), step(.24, .32, spot + .03 * grit) * (sv > .6) * .75); return c, n, ao, .74 + .08 * step(0, 2, k), .6


def grain(h, w, rng, knots):
    """Offsets that bend straight grain around knots, and each knot's own distance field."""
    y, x = np.meshgrid(np.arange(h, dtype='f4'), np.arange(w, dtype='f4'), indexing='ij'); shift, near = noise(h, w, rng, 2.0, 1, 2.4, 1, 10) * 14, np.full((h, w), 9., 'f4')
    for _ in range(knots):
        cy, cx, r = rng.random() * h, rng.random() * w, rng.uniform(14, 30); dy, dx = (y - cy + h / 2) % h - h / 2, (x - cx + w / 2) % w - w / 2
        shift -= dx * np.exp(-((dx / (2.2 * r)) ** 2 + (dy / (4.5 * r)) ** 2)) * .75; near = np.minimum(near, np.hypot(dx / r, dy / (1.35 * r)))
    return y, x + shift, near


def grey(h, w, rng):
    """Barkless wood silvered by weather: twisted grain, long splits, knots, beetle runs."""
    y, x, knot = grain(h, w, rng, 7); line = pull(noise(h, w, rng, 1.0, 1, 26, 6), y, x); fine = pull(noise(h, w, rng, .8, 1, 30, 40), y, x); k = noise(h, w, rng, 1.8, 1, 2, 1, 20)
    e, v, _, _ = cells(h, w, rng, 6, 5, (k * .25, (x - np.arange(w)) / w * 6 + noise(h, w, rng, 1.6, 1, 4, 3, 40) * .12), .95); split = step(.0, .055, e + .010 * fine + .12 * step(.30, .45, v) + .06 * step(-.2, .6, k)); grit = noise(h, w, rng, .7, lo=60)
    ring = np.sin(knot * 9 + .6 * fine) * np.exp(-knot * 1.1); eye = 1 - step(.25, .6, knot); H = 5.5 * line + 2.0 * fine + 15 * split + 3 * ring - 9 * eye + 5 * k + .5 * grit
    run = step(1.5, 2.1, noise(h, w, rng, 1.0, 2.2, 1.0, 16, 90)); H -= 3 * run; n, ao = relief(H, .85)
    c = lin(.475, .445, .395) * (1 + .15 * line + .09 * fine)[..., None]; c = mix(c, lin(.60, .575, .52), step(.4, 1.9, line) * .5); c = mix(c, lin(.33, .25, .175), step(.1, 1.8, k + .3 * line) * .65)
    c = mix(c, lin(.13, .10, .08), (1 - split) * .85); c = mix(c, lin(.22, .16, .115), np.clip(eye + run * .5, 0, 1) * .75); c = mix(c, lin(.31, .335, .215), step(.7, 1.9, noise(h, w, rng, 1.8, lo=2, hi=40)) * .45)
    return c, n, ao, .80 + .05 * step(0, 2, k), .6


def rot(h, w, rng):
    """Brown rot: dark wood split into cubes, soft and wet."""
    y, x, knot = grain(h, w, rng, 3); line = pull(noise(h, w, rng, 1.1, 1, 14, 8), y, x); k = noise(h, w, rng, 1.7, lo=1, hi=30); e, v, _, _ = cells(h, w, rng, 7, 7, (k * .3, k * .3 + noise(h, w, rng, 1.5, lo=5, hi=80) * .12)); e2, v2, _, _ = cells(h, w, rng, 15, 15, (k * .5, k * .5))
    grit = noise(h, w, rng, .7, lo=60); cube = step(0, .13, e); H = 15 * cube * (.6 + .8 * v) + 4 * step(0, .1, e2) * cube + 3 * line + 1.4 * grit
    c = mix(lin(.10, .07, .05) * np.ones((h, w, 1)), lin(.33, .215, .13), cube * (.45 + .55 * v)); c = mix(c, lin(.47, .34, .21), step(.6, 1.2, v2 + .25 * line) * cube * .5); c = mix(c, lin(.235, .27, .13), step(.6, 1.8, noise(h, w, rng, 1.7, lo=2, hi=40)) * .5)
    return c * (1 + .10 * grit)[..., None], H, .90 - .08 * step(0, 2, k)


# ---- patches: h, w, rng -> colour, height px, roughness
def polar(h, w): y, x = np.meshgrid(np.linspace(-1, 1, h), np.linspace(-1, 1, w), indexing='ij'); return x.astype('f4'), y.astype('f4'), np.hypot(x, y).astype('f4'), np.arctan2(y, x).astype('f4')


def rings(h, w, rng, n=17, off=(.12, -.08)):
    x, y, r, a = polar(h, w); k = noise(h, w, rng, 2.0, lo=1, hi=8); rr = np.hypot(x - off[0] * (1 - r), y - off[1] * (1 - r)) * (1 + .035 * k); q = rr * n + .25 * k; return x, y, rr, a, q % 1


def cut(h, w, rng):
    """Fresh axe cut across the trunk: pale sapwood, darker heart, rings, checks and the bites of the axe."""
    x, y, r, a, f = rings(h, w, rng); fine, grit = noise(h, w, rng, .9, lo=30), noise(h, w, rng, .6, lo=90); late = step(.55, .95, f) * (1 - step(.95, 1, f)); t = noise(h, w, rng, 1.7, lo=1, hi=9)
    e, v, oy, ox = cells(h, w, rng, 5, 5, (t * .3, t * .3)); bite = oy * (v - .5) * 13 + ox * (v - .3) * 8; check = step(.0, .03, np.abs(np.sin(a * 3.5 + .6 * t)) * r + .012 * fine + .02 * step(.75, .2, r))
    c = mix(lin(.64, .525, .385) * np.ones((h, w, 1)), lin(.505, .375, .255), step(.62, .50, r + .03 * t)); c = mix(c, lin(.44, .32, .20), late * .5); c = mix(c, lin(.20, .13, .08), (1 - check) * .8); c = mix(c, lin(.74, .645, .50), step(.5, 1.5, fine + v - .5) * .3)
    return c * (1 + .06 * grit)[..., None], bite + 1.5 * fine - 4 * late * .4 + 8 * check, .72


def rotten(h, w, rng):
    """Old break: grey rings that crumble towards a black hollow."""
    x, y, r, a, f = rings(h, w, rng, 13, (-.1, .1)); fine = noise(h, w, rng, .9, lo=25); t = noise(h, w, rng, 1.7, lo=1, hi=12); hollow = step(.52, .34, r + .07 * t); check = step(.0, .05, np.abs(np.sin(a * 5 + .9 * t)) * r + .02 * fine)
    c = mix(lin(.43, .365, .285) * np.ones((h, w, 1)), lin(.27, .20, .14), step(.5, .95, f) * .7); c = mix(c, lin(.30, .19, .115), step(.75, .45, r + .06 * t) * .8); c = mix(c, lin(.075, .055, .042), hollow * .92); c = mix(c, lin(.12, .09, .065), (1 - check) * .8)
    c = mix(c, lin(.26, .30, .15), step(.6, 1.6, noise(h, w, rng, 1.7, lo=2, hi=20)) * (1 - hollow) * .6); return c * (1 + .12 * fine)[..., None], -46 * hollow + 7 * check + 4 * fine + 5 * step(.4, .9, f), .92


def chop(h, w, rng):
    """Wood opened by the axe along the grain: overlapping facets, bright and splintered."""
    t = noise(h, w, rng, 1.7, lo=1, hi=12); e, v, oy, ox = cells(h, w, rng, 3, 6, (t * .25, t * .3)); line, fine = noise(h, w, rng, 1.0, 1, 18, 8), noise(h, w, rng, .8, 1, 10, 50); H = (oy * 19 + ox * 16 * (v - .5)) + 7 * v + 2.6 * line + 1.3 * fine
    c = mix(lin(.60, .485, .345) * np.ones((h, w, 1)), lin(.72, .62, .475), step(0, 1, v + .2 * line)); c = mix(c, lin(.48, .33, .20), step(.2, 1.8, line) * .5); c = mix(c, lin(.36, .235, .135), step(.05, .0, e) * .3); return c * (1 + .05 * fine)[..., None], H, .70


def moss(h, w, rng):
    """A pelt of moss: thousands of tiny pale stars over a dark bed that swells and sinks. Closed cushions read as the skin of a reptile."""
    k = noise(h, w, rng, 1.8, lo=2, hi=14); a = h // w; e, v, oy, ox = cells(h, w, rng, 7, 7 * a, (k * .3, k * .3)); e2, v2, py, px = cells(h, w, rng, 46, 46 * a, None, 1); e3, v3, _, _ = cells(h, w, rng, 90, 90 * a, None, 1); d = np.hypot(py, px); star = step(.62, .1, d) * (.6 + .4 * np.cos(np.arctan2(py, px) * 6 + v2 * 6))
    dome = .4 + .6 * step(-1.6, 1.5, noise(h, w, rng, 1.5, lo=4, hi=70)) + 0 * e; H = 12 * dome + 7 * star + 3 * step(.6, .1, .5 - e3) + 5 * k; c = mix(lin(.125, .14, .07) * np.ones((h, w, 1)), lin(.275, .31, .15), star * .8 + .2 * v3); c = mix(c, lin(.41, .435, .225), star * step(.55, 1, v2 + .25 * v) * dome * .8)
    c = mix(c, lin(.29, .285, .15), step(.8, 1.8, noise(h, w, rng, 1.7, lo=2, hi=30)) * .3); n, ao = relief(H, .8); return c * (.72 + .35 * dome)[..., None], n, ao, .95 - .04 * star, .45


def soil(h, w, rng):
    """Torn earth held by roots: clods, pebbles, fine roots."""
    k = noise(h, w, rng, 1.7, lo=1); e, v, _, _ = cells(h, w, rng, 11, 11, (k * .25, k * .25)); stone = step(.10, .22, e) * (v > .78); grit = noise(h, w, rng, .8, lo=30); hair = step(.055, .0, np.abs(noise(h, w, rng, 1.8, lo=2, hi=40))) + step(.05, .0, np.abs(noise(h, w, rng, 1.8, lo=2, hi=40)))
    H = 14 * k + 3 * grit + 14 * stone + 8 * np.clip(hair, 0, 1); c = lin(.235, .165, .115) * (1 + .25 * k + .16 * grit)[..., None]; c = mix(c, lin(.40, .37, .33), stone * .85); c = mix(c, lin(.44, .32, .21), np.clip(hair, 0, 1) * .75); return np.maximum(c, .004), H, .94


def zones(h, w, rng, cols, bands, rough, ribs=0., spots=None):
    """A cap unrolled: x around, y from the middle (top row) to the rim (bottom row)."""
    y = np.linspace(0, 1, h, dtype='f4')[:, None] * np.ones((1, w), 'f4'); k = noise(h, w, rng, 1.6, 1, 1, 1, 30); fine = noise(h, w, rng, .8, 3, 1, 30); q = np.clip(y + .03 * k, 0, 1) * (len(cols) - 1); i = np.minimum(q.astype(int), len(cols) - 2); cols = np.array([lin(*c) for c in cols]); c = mix(cols[i], cols[i + 1], step(.2, .8, q - i))
    H = 5 * k + 1.4 * fine
    if bands: b = np.sin((y + .02 * k) * bands * 6.283); H += 7 * b; c = c * (1 + .13 * b)[..., None]
    if ribs: b = np.abs(np.sin(np.linspace(0, np.pi * ribs, w, dtype='f4')[None] + .1 * k)); H += 14 * b; c = c * (.45 + .6 * b)[..., None]
    if spots: s = step(.3, .42, cells(h, w, rng, 16, 8)[0] + .03 * fine) * step(1.0, .3, y); H += 8 * s; c = mix(c, lin(*spots), s * .8)
    return np.maximum(c * (1 + .07 * fine)[..., None], .003), H, rough


FLAT = {'cut': cut, 'rotten': rotten, 'chop': chop, 'rot': rot, 'soil': soil,
        'shelf': lambda h, w, r: zones(h, w, r, [(.20, .15, .11), (.33, .22, .14), (.42, .28, .16), (.30, .20, .13), (.58, .43, .27), (.83, .77, .64)], 7, .62),
        'pores': lambda h, w, r: zones(h, w, r, [(.60, .50, .36), (.76, .69, .54), (.86, .81, .68)], 0, .85),
        'cap_brown': lambda h, w, r: zones(h, w, r, [(.30, .17, .10), (.42, .25, .14), (.52, .34, .20), (.62, .46, .29)], 0, .42),
        'cap_pale': lambda h, w, r: zones(h, w, r, [(.58, .40, .22), (.72, .58, .38), (.80, .70, .52), (.72, .62, .46)], 0, .48, spots=(.86, .80, .66)),
        'gills': lambda h, w, r: zones(h, w, r, [(.62, .52, .40), (.76, .67, .53), (.66, .55, .42)], 0, .8, ribs=64),
        'stem': lambda h, w, r: zones(h, w, r, [(.78, .72, .60), (.70, .61, .47), (.45, .35, .24)], 0, .75, ribs=22)}


def save(name, color, normal, ao, rough, extra=None):
    """color linear, normal -1..1."""
    TEX.mkdir(parents=True, exist_ok=True); u8 = lambda x: (np.clip(x, 0, 1) * 255 + .5).astype('u1'); extra = np.zeros_like(ao) if extra is None else extra
    alpha = color[..., 3:]; Image.fromarray(np.concatenate((u8(srgb(color[..., :3])), u8(alpha)), -1)).save(TEX / f'{name}-color.png')
    Image.fromarray(u8(normal * .5 + .5)).save(TEX / f'{name}-normal.png'); Image.fromarray(u8(np.stack((ao, rough, extra), -1))).save(TEX / f'{name}-orm.png'); print(f'[textures] {name}: mean sRGB', np.round(srgb(color[..., :3]).mean((0, 1)), 3), flush=True)


def sheet(name):
    W, H = SIZE[name]; C, N, A, R = np.zeros((H, W, 3), 'f4'), np.zeros((H, W, 3), 'f4'), np.ones((H, W), 'f4'), np.ones((H, W), 'f4'); N[..., 2] = 1
    for i, (key, (tex, x, w, h)) in enumerate(COLUMNS.items()):
        if tex != name: continue
        c, n, ao, rough, bake = {'oak': oak, 'fir': fir, 'beech': beech, 'grey': grey, 'moss': moss}[key](h, w - 2 * GUT, np.random.default_rng(11 + i)); wrap = lambda m: np.concatenate((m[:, -GUT:], m, m[:, :GUT]), 1)
        C[:h, x:x + w], N[:h, x:x + w], A[:h, x:x + w], R[:h, x:x + w] = wrap(c * (ao ** bake)[..., None]), wrap(n), wrap(ao), wrap(rough)
    for i, (key, (x, y, w, h)) in enumerate(PATCH.items() if name == 'deadwood' else ()):
        c, hgt, rough = FLAT[key](h, w, np.random.default_rng(50 + i)); n, ao = relief(hgt, .8, False); C[y:y + h, x:x + w], N[y:y + h, x:x + w], A[y:y + h, x:x + w], R[y:y + h, x:x + w] = c * (ao ** .55)[..., None], n, ao, rough
    save(name, np.concatenate((C, np.ones((H, W, 1), 'f4')), -1), N, A, R)


def fill(v, a):
    """Spread values from covered to empty texels, nearest detail first (push-pull)."""
    if min(a.shape) == 1: return np.where(a[..., None] > 1e-3, v, (v * a[..., None]).sum((0, 1)) / max(a.sum(), 1e-6))
    q = lambda m: m.reshape(m.shape[0] // 2, 2, m.shape[1] // 2, 2, *m.shape[2:]).mean((1, 3)); w = q(a); low = q(v * a[..., None]) / np.maximum(w, 1e-6)[..., None]; low = fill(low, np.minimum(w * 4, 1)); up = low.repeat(2, 0).repeat(2, 1)
    return v * a[..., None] + up * (1 - a[..., None])


def foliage():
    S = 2048; C, N, M = np.zeros((S, S, 4), 'f4'), np.zeros((S, S, 3), 'f4'), np.zeros((S, S, 3), 'f4'); boxes = {}
    for cell, (x, y, w, h, _) in CELLS.items():
        z = np.load(WORK / f'cells/{cell}.npz'); a, rgb, n, m = (z[k].astype('f4') for k in ('a', 'rgb', 'n', 'm')); hard = np.clip((a - .15) / .8, 0, 1)
        if cell in ROT: a, rgb, n, m, hard = (np.rot90(q, -1) for q in (a, rgb, n, m, hard)); n = np.stack((n[..., 1], -n[..., 0], n[..., 2]), -1)
        hue = np.array({'dead': [.84, .90, 1.], 'fir': [1.1, 1.1, 1.1], 'fir_s': [1.1, 1.1, 1.1]}.get(cell, [1, 1, 1] if cell in ('flower_top', 'bare', 'moss') else [.90, 1.0, 1.18]), 'f4'); m[..., 1] = .5 + .5 * m[..., 1]; s = np.s_[y * G:(y + h) * G, x * G:(x + w) * G]; core = (a > .6).astype('f4'); rgb = fill(rgb, core); m = fill(m, core); n = fill(n, core); n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-6
        a[[0, -1]] = 0; a[:, [0, -1]] = 0; C[s] = np.concatenate((rgb * hue * (.62 + .38 * m[..., :1]), a[..., None]), -1); N[s], M[s] = n, m
    N[..., 2] = np.maximum(N[..., 2], .15); N /= np.linalg.norm(N, axis=-1, keepdims=True); save('foliage', C, N, M[..., 0], M[..., 1], M[..., 2])
    (WORK / 'mips').mkdir(exist_ok=True); L, img = 0, C.copy()
    while True:  # each level: average, then scale the alpha of every cell until it covers at .5 what the full size covers
        out = img.copy()
        for cell, (x, y, w, h, _) in CELLS.items():
            k = G >> L
            if k < 4 or not L: continue
            s = np.s_[y * k:(y + h) * k, x * k:(x + w) * k]; want = (C[y * G:(y + h) * G, x * G:(x + w) * G, 3] > .5).mean(); lo, hi = .2, 8.
            for _ in range(18): mid = (lo + hi) / 2; lo, hi = (mid, hi) if (img[s][..., 3] * mid > .5).mean() < want else (lo, mid)
            last = hi; out[s][..., 3] = np.clip(img[s][..., 3] * hi, 0, 1)
        if k < 4: out[..., 3] = np.clip(img[..., 3] * 1.6, 0, 1)
        Image.fromarray(np.concatenate(((np.clip(srgb(out[..., :3]), 0, 1) * 255 + .5).astype('u1'), (np.clip(out[..., 3:], 0, 1) * 255 + .5).astype('u1')), -1)).save(WORK / f'mips/{L}.png')
        if img.shape[0] == 1: break
        q = lambda m: m.reshape(m.shape[0] // 2, 2, m.shape[1] // 2, 2, -1).mean((1, 3)); img = np.concatenate((q(img[..., :3]), q(img[..., 3:])), -1); L += 1


if __name__ == '__main__':
    for name in sys.argv[1:] or ('bark', 'deadwood', 'foliage'): foliage() if name == 'foliage' else sheet(name)
