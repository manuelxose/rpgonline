"""The seven research dice of docs/dados, modelled and textured from the same data the rules engine is tested against.

    pnpm blender art/scripts/dice.py                 # GLB + manifest + art/blender/dice/ashes_dice.blend + studio renders
    ... --only rojo,azul                             # just these dice (no manifest, no .blend)
    ... --no-render | --no-optimize                  # skip the studio renders / keep Blender's WebP GLB

Input: packages/game-core/fixtures/dados-referencia.json. A face shows exactly the symbols of its row there.
Output, per die: apps/web/public/assets/models/dice/<die>.glb with node `die_<die>` and, on every side of the cube, an
empty node named after its face id (`rojo-01`…) that says which side shows it. manifest.json repeats it for the tests.

Shape: rounded cube, 972 triangles, one 3x2 atlas (a cell per side, half of each bevel included).
Texture: every texel knows its point in space, so grain, scratches and wear run over the edges without a seam. The
symbols are signed distance fields cut into the surface: walls, worn lips and occlusion come from the same field as the
inlay, and there is nothing to bake. Everything is drawn here: no font, no image and no model from anywhere else.
Layout: `original_provisional_layout`. The source gives no verified geometry; faces 1-4 go round a belt and 5-6 are the
sides, which agrees with its hints and proves nothing about any physical die.
"""
import json, math, subprocess, sys
from pathlib import Path

import bpy, numpy as np
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from dungeon_section import baked_material, deselect, use_gpu

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'apps/web/public/assets/models/dice'
BLEND = ROOT / 'art/blender/dice/ashes_dice.blend'
SHOTS = ROOT / ('test-results/dice' if '--only' in sys.argv else 'docs/art/dados')   # partial runs are drafts
FIXTURE = ROOT / 'packages/game-core/fixtures/dados-referencia.json'

HALF, ROUND = 0.3, 0.052      # half edge (DIE_SIZE of the tray is 0.6) and radius of the rounding
CELL, PAD = 512, 10           # texels per side, and of margin inside a cell
COLS, ROWS = 3, 2
# glTF axes. side: normal, right, up — the frames of three's BoxGeometry, so painted and modelled dice agree
SIDES = [((1, 0, 0), (0, 0, -1), (0, 1, 0)), ((-1, 0, 0), (0, 0, 1), (0, 1, 0)), ((0, 1, 0), (1, 0, 0), (0, 0, -1)),
         ((0, -1, 0), (1, 0, 0), (0, 0, 1)), ((0, 0, 1), (1, 0, 0), (0, 1, 0)), ((0, 0, -1), (-1, 0, 0), (0, 1, 0))]
LAYOUT = [0, 2, 1, 3, 4, 5]   # face index -> side: +X +Y -X -Y round the belt, +Z -Z the sides

hexa = lambda s: np.array([int(s[i:i + 2], 16) / 255 for i in (1, 3, 5)])
# body: dark, mid and light tones · ink: the inlay · stuff: how the body is made · kind sets the corner mark
LOOKS = {
    'rojo':     dict(body=('#2a0307', '#7d0d16', '#b3202a'), ink='#f6d27a', stuff='resin', ink_metal=.4, kind='power'),
    'azul':     dict(body=('#030b22', '#0f3174', '#2a5cad'), ink='#eef3f7', stuff='resin', ink_metal=.55, kind='attack'),
    'amarillo': dict(body=('#7a4a08', '#d59a22', '#f3c64f'), ink='#1c0f05', stuff='horn', ink_metal=.0, kind='power'),
    'verde':    dict(body=('#07231a', '#1d6144', '#4b9a6c'), ink='#f6ecc9', stuff='stone', ink_metal=.0, kind='power'),
    'marron':   dict(body=('#2c170b', '#653a1c', '#8f5a30'), ink='#f3dfb4', stuff='wood', ink_metal=.0, kind='defense'),
    'gris':     dict(body=('#4d545c', '#8b939b', '#b9c0c6'), ink='#0d1014', stuff='steel', ink_metal=.1, kind='defense'),
    'negro':    dict(body=('#050408', '#15121c', '#332b45'), ink='#d9c8ff', stuff='glass', ink_metal=.65, kind='defense'),
}


# ------------------------------------------------------------------ fields
def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


GRAIN = np.random.default_rng(1).random(64 ** 3).astype(np.float32)


def value_noise(p, freq, seed):
    """Trilinear value noise in [0, 1] over points p (..., 3), from one table of 64^3 random values."""
    q = np.asarray(p * freq, np.float32) + np.float32(200 + seed * 7.31)
    i = np.floor(q); f = q - i; f = f * f * (3 - 2 * f); i = i.astype(np.int32)
    lo, hi = i & 63, (i + 1) & 63
    x0, x1, y0, y1, z0, z1 = lo[..., 0] << 12, hi[..., 0] << 12, lo[..., 1] << 6, hi[..., 1] << 6, lo[..., 2], hi[..., 2]
    fx, fy, fz = f[..., 0], f[..., 1], f[..., 2]
    along = lambda a, b: (lambda u, v: u + (v - u) * fz)(GRAIN[a + b + z0], GRAIN[a + b + z1])
    near, far = along(x0, y0), along(x1, y0)
    near += (along(x0, y1) - near) * fy; far += (along(x1, y1) - far) * fy
    return near + (far - near) * fx


def fbm(p, freq, seed, octaves=4, gain=.5):
    total, amp, norm = 0, 1.0, 0
    for o in range(octaves):
        total = total + amp * value_noise(p, freq * 2 ** o, seed + o); norm += amp; amp *= gain
    return total / norm


# ------------------------------------------------------------------ signed distances (negative inside), in glyph units
def capsule(x, y, a, b, ra, rb):
    """A stroke from a to b whose half width goes from ra to rb: the cut of a knife."""
    dx, dy = b[0] - a[0], b[1] - a[1]
    t = np.clip(((x - a[0]) * dx + (y - a[1]) * dy) / max(1e-9, dx * dx + dy * dy), 0, 1)
    return np.hypot(x - a[0] - t * dx, y - a[1] - t * dy) - (ra + (rb - ra) * t)


def polygon(x, y, pts):
    d = np.full(x.shape, np.inf); inside = np.zeros(x.shape, bool)
    for (ax, ay), (bx, by) in zip(pts, pts[1:] + pts[:1]):
        dx, dy = bx - ax, by - ay
        t = np.clip(((x - ax) * dx + (y - ay) * dy) / max(1e-12, dx * dx + dy * dy), 0, 1)
        d = np.minimum(d, np.hypot(x - ax - t * dx, y - ay - t * dy))
        inside ^= ((ay > y) != (by > y)) & (x < (bx - ax) * (y - ay) / ((by - ay) or 1e-12) + ax)
    return np.where(inside, -d, d)


def curve(pts, steps=7):
    """Catmull-Rom through pts, ends included."""
    p = [pts[0]] + list(pts) + [pts[-1]]; out = []
    for k in range(len(pts) - 1):
        a, b, c, d = (np.array(q, float) for q in p[k:k + 4])
        for t in np.linspace(0, 1, steps, endpoint=False):
            out.append(tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - 3 * c + d - a) * t ** 3)))
    return out + [tuple(pts[-1])]


def stroke(x, y, pts, w0, w1=None, thick=None):
    """Stroke along pts; half width w0 -> w1, or w0 at the ends and `thick` in the middle."""
    n = len(pts) - 1; d = np.full(x.shape, np.inf)
    w = lambda t: w0 + (thick - w0) * math.sin(math.pi * t) if thick else w0 + ((w1 if w1 is not None else w0) - w0) * t
    for k in range(n): d = np.minimum(d, capsule(x, y, pts[k], pts[k + 1], w(k / n), w((k + 1) / n)))
    return d


def blade(x, y):
    """♥ harm: a broad dagger, point up, with a fuller down the blade."""
    b = polygon(x, y, [(0, 1.0), (.23, .6), (.25, -.2), (-.25, -.2), (-.23, .6)])
    b = np.maximum(b, -capsule(x, y, (0, .44), (0, -.1), .014, .032))
    guard = np.minimum(stroke(x, y, curve([(0, -.3), (.34, -.3), (.6, -.42)]), .12, .055), stroke(x, y, curve([(0, -.3), (-.34, -.3), (-.6, -.42)]), .12, .055))
    return np.minimum(np.minimum(b, guard), np.minimum(capsule(x, y, (0, -.36), (0, -.72), .1, .075), np.hypot(x, y + .86) - .15))


def ember(x, y):
    """✦ ember: a four-point spark, taller than wide, its core cut out."""
    pts = [(math.copysign(abs(math.cos(a)) ** 3.1, math.cos(a)) * .78, math.copysign(abs(math.sin(a)) ** 3.1, math.sin(a))) for a in np.linspace(0, 2 * math.pi, 72, endpoint=False)]
    star = polygon(x, y, pts) - .045
    return np.maximum(star, -(np.abs(x) * 1.25 + np.abs(y) - .15) / 1.6)


def shield(x, y):
    """▲ guard: a heater shield, its rim parted from the field."""
    right = curve([(.74, .74), (.76, .2), (.56, -.42), (0, -1.0)]); left = [(-a, b) for a, b in reversed(right[:-1])]
    s = polygon(x, y, [(0, .9)] + right + left)
    return np.maximum(s, -(np.abs(s + .2) - .045))


DIGITS = {
    1: [([(-.3, .38), (.03, .74)], .06, .12), ([(.03, .74), (.03, -.68)], .12, .12), ([(-.27, -.68), (.33, -.68)], .085, .085)],
    2: [(curve([(-.4, .34), (-.2, .68), (.2, .66), (.36, .32), (.14, -.12), (-.4, -.64)]), .085, .12), ([(-.4, -.64), (.44, -.64)], .12, .075)],
    3: [(curve([(-.38, .56), (-.04, .74), (.32, .5), (.2, .14), (-.06, .05)]), .08, .11), (curve([(-.06, .05), (.32, -.06), (.38, -.44), (.02, -.72), (-.4, -.54)]), .11, .08)],
    4: [([(.12, .74), (-.44, -.24)], .075, .11), ([(-.44, -.24), (.46, -.24)], .11, .085), ([(.18, .2), (.18, -.72)], .11, .11)],
    5: [([(.38, .68), (-.27, .68)], .075, .11), ([(-.27, .68), (-.32, .12)], .1, .1), (curve([(-.32, .12), (.08, .22), (.4, -.1), (.3, -.54), (-.04, -.72), (-.4, -.56)]), .1, .08)],
    6: [(curve([(.3, .7), (-.1, .48), (-.37, .02), (-.34, -.42), (0, -.71), (.35, -.44), (.28, -.06), (-.02, .06), (-.33, -.16)]), .075, .115)],
}


def numeral(x, y, n):
    """Range: the number, cut with the same knife as the rest, over the shot it measures."""
    u, v = x / .9, (y - .3) / .9
    d = np.minimum.reduce([stroke(u, v, p, a * 1.75, b * 1.75) for p, a, b in DIGITS[n]]) * .9
    shaft = capsule(x, y, (-.64, -.82), (.4, -.82), .07, .07)
    head = polygon(x, y, [(.88, -.82), (.32, -.54), (.44, -.82), (.32, -1.1)])
    fletch = np.minimum(capsule(x, y, (-.5, -.82), (-.8, -.6), .06, .04), capsule(x, y, (-.5, -.82), (-.8, -1.04), .06, .04))
    return np.minimum(np.minimum(d, shaft), np.minimum(head, fletch))


def miss(x, y):
    """✕ miss: two slashes that cross, wide in the middle and sharp at the ends."""
    d = np.full(x.shape, np.inf)
    for sx in (1, -1):
        for e in (1, -1): d = np.minimum(d, capsule(x, y, (0, 0), (.86 * sx * e, .92 * e), .19, .03))
    return d


def nothing(x, y):
    """A face without shields says so: an empty ring, quieter than a symbol but legible in the dark, never a ✕."""
    return np.abs(np.hypot(x, y) - .62) - .14


def glyphs(sym):
    """What to draw on a face: (shape, centre x, centre y, scale), in units of half a side."""
    harm, reach, spark, guard = (sym.get(k, 0) for k in ('damage', 'range', 'ember', 'shield'))
    if sym.get('miss'): return [(miss, 0, 0, .5)]
    if not (harm or reach or spark or guard): return [(nothing, 0, 0, .3)]
    if guard:
        spots = {1: [(0, 0, .46)], 2: [(-.32, 0, .34), (.32, 0, .34)], 3: [(-.31, .29, .28), (.31, .29, .28), (0, -.33, .28)],
                 4: [(-.3, .31, .265), (.3, .31, .265), (-.3, -.31, .265), (.3, -.31, .265)]}[guard]
        return [(shield, *s) for s in spots]
    extra = ([(lambda x, y: numeral(x, y, reach))] if reach else []) + [ember] * spark
    if not extra:
        spots = {1: [(0, 0, .54)], 2: [(-.33, 0, .47), (.33, 0, .47)], 3: [(-.46, 0, .33), (0, 0, .33), (.46, 0, .33)]}[harm]
        return [(blade, *s) for s in spots]
    if not harm: return [(g, cx, 0, .46 if len(extra) == 1 else .4) for g, cx in zip(extra, (0,) if len(extra) == 1 else (-.33, .35))]
    if harm == 1 and len(extra) == 1: return [(blade, -.36, 0, .47), (extra[0], .34, 0, .41)]
    row = {1: [0], 2: [-.27, .27], 3: [-.45, 0, .45]}[harm]
    return [(blade, cx, .38, .33) for cx in row] + [(g, cx, -.36, .33) for g, cx in zip(extra, (0,) if len(extra) == 1 else (-.31, .33))]


# ------------------------------------------------------------------ one side of a die
def side_frame():
    """Face coordinates of every texel of a cell, -1..1 across the side; row 0 is the bottom (v = 0)."""
    t = (np.arange(CELL) + .5 - PAD) / (CELL - 2 * PAD) * 2 - 1
    return np.meshgrid(t, t)


def on_cube(x, y, side):
    """Where texel (x, y) of a side lies on the rounded cube, in glTF axes."""
    n, u, v = (np.array(a, float) for a in SIDES[side])
    q = (n + x[..., None] * u + y[..., None] * v) * HALF
    core = np.clip(q, -(HALF - ROUND), HALF - ROUND)
    d = q - core
    return core + d * (ROUND / np.maximum(1e-9, np.linalg.norm(d, axis=-1, keepdims=True)))


def engraving(sym, kind, x, y):
    """Distances to the symbols and to the ornament, in units of half a side."""
    icons = np.full(x.shape, 9.0)
    for shape, cx, cy, s in glyphs(sym):                # only where the symbol can matter: its box and the dirt around it
        at = np.ix_(np.abs(y[:, 0] - cy) < 1.12 * s + .07, np.abs(x[0] - cx) < 1.12 * s + .07)
        icons[at] = np.minimum(icons[at], shape((x[at] - cx) / s, (y[at] - cy) / s) * s)
    ax, ay = np.abs(x), np.abs(y)
    box = np.maximum(ax, ay) - .8
    notch = .17 - np.hypot(ax - .8, ay - .8)            # corners bitten out of the frame
    line = np.abs(np.maximum(box, notch)) - .0125
    cx, cy = ax - .775, ay - .775
    mark = {'attack': np.hypot(cx, cy) - .05, 'power': (np.abs(cx) + np.abs(cy)) / 1.414 - .042,
            'defense': np.maximum(np.maximum(np.abs(cx), np.abs(cy)) - .044, -np.maximum(np.abs(cx), np.abs(cy)) + .02)}[kind]
    return icons, np.minimum(line, mark)


def body(stuff, p, seed, side):
    """Tone 0..1, relief in half sides, roughness and metalness of the bare material."""
    broad, fine = fbm(p, 7, seed), fbm(p, 60, seed + 20, 3)
    if stuff == 'resin':    # lacquer over a smoky core, thin bright veins
        vein = 1 - np.abs(fbm(p + .05 * broad[..., None], 9, seed + 7, 4) * 2 - 1)
        return np.clip(.2 + .75 * broad + .75 * smooth(.93, 1, vein), 0, 1), .0012 * fine, .2 + .1 * fine, 0 * fine
    if stuff == 'horn':     # honeyed bands that bend, a satin polish
        bands = .5 + .5 * np.sin((p[..., 1] * 1.0 + p[..., 0] * .35 + .16 * broad) * 95)
        return np.clip(.28 + .3 * bands + .5 * (broad - .3), 0, 1), .0016 * bands + .001 * fine, .3 + .12 * fine, 0 * fine
    if stuff == 'stone':    # serpentine: dark net over a cloudy green, a little pitted
        net = np.abs(fbm(p, 12, seed + 5, 4) * 2 - 1)
        pits = smooth(.7, .8, value_noise(p, 70, seed + 9))
        return np.clip(.12 + smooth(0, .16, net) * (.35 + .6 * broad) + .1 * (fine - .5), 0, 1), .003 * fine - .006 * pits, .36 + .2 * fine + .2 * pits, 0 * fine
    if stuff == 'wood':     # rings of a trunk along x, pores with the grain
        r = np.hypot(p[..., 1] + .5 + .05 * broad, p[..., 2] - .22 + .03 * broad)
        ring = (r * 34 + .7 * broad) % 1; ring = np.where(ring < .8, ring / .8, (1 - ring) / .2)
        pore = smooth(.62, .8, value_noise(p * np.array([5, 90, 90]), 1, seed + 3))
        return np.clip(.8 - .5 * ring - .35 * pore + .25 * (broad - .5), 0, 1), -.004 * pore - .0025 * ring, .52 + .16 * pore, 0 * fine
    if stuff == 'steel':    # hammered and brushed, darker where the hammer sank
        dent = fbm(p, 16, seed + 4, 2)
        grain = np.array([1, 45, 45] if side > 1 else [45, 45, 1])   # each side was brushed along itself, not through the cube
        brush = value_noise(p * grain, 4, seed + 6) * .6 + value_noise(p * grain, 9, seed + 8) * .4
        return np.clip(.15 + .55 * dent + .35 * brush, 0, 1), .011 * dent + .001 * brush, .3 + .2 * brush + .1 * (1 - dent), .45 + 0 * fine   # half metal: a pure one goes as dark as its shields in the cold light
    # volcanic glass: near black, violet sheen in slow waves, conchoidal ripples
    wave = .5 + .5 * np.sin((fbm(p, 5, seed + 2, 3) * 9 + p[..., 0] * 4) * 6)
    return np.clip(.12 + .5 * wave ** 3 + .25 * (broad - .4), 0, 1), .0022 * wave, .1 + .08 * fine, 0 * fine


def paint_side(die, sym, side, x, y):
    look = LOOKS[die]; seed = 11 * (list(LOOKS).index(die) + 1)
    p = on_cube(x, y, side)
    icons, frame = engraving(sym, look['kind'], x, y)
    px = 2 / (CELL - 2 * PAD)                              # a texel, in half sides
    tone, relief, rough, metal = body(look['stuff'], p, seed, side)
    dark, mid, light = (hexa(c) ** 2.2 for c in look['body'])
    t = tone[..., None]
    color = np.where(t < .5, dark + (mid - dark) * t * 2, mid + (light - mid) * (t * 2 - 1))
    # handling: the rounded edges lose their polish and show a paler material; dirt gathers beside every cut
    edge = smooth(1 - ROUND / HALF * 1.25, 1, np.maximum(np.abs(x), np.abs(y)))
    worn = edge * smooth(.46, .7, fbm(p, 26, seed + 40, 3))
    scratch = smooth(.985, 1, 1 - np.abs(value_noise(p * np.array([30, 5, 14]), 1, seed + 50) * 2 - 1)) * smooth(.5, .7, fbm(p, 9, seed + 60, 2))
    color = color + (np.minimum(1, light * 1.25 + .05) - color) * (.55 * worn + .22 * scratch)[..., None]
    rough = rough + .22 * worn + .1 * scratch
    inner = np.any([nothing is g[0] for g in glyphs(sym)])
    grime = np.maximum(smooth(.05, 0, icons) * (icons > 0), .35 * smooth(.02, 0, frame) * (frame > 0))
    color = color * (1 - .62 * grime[..., None]); rough = rough + .12 * grime
    # the cut: a wall one bevel wide, then the inlay, set just below the surface and softly domed
    depth, lip = .034, .02
    wall = smooth(0, -lip, icons); fdepth = smooth(0, -.012, frame)
    height = relief * (1 - np.maximum(wall, fdepth)) - depth * wall - .013 * fdepth + .009 * smooth(-.03, -.12, icons)
    ink = hexa(look['ink']) ** 2.2
    hammered = fbm(p, 95, seed + 70, 2)
    fill = smooth(px, -px, icons + lip * .55)              # inlay starts where the wall ends
    line = smooth(px, -px, frame) * .85
    shade = (.86 + .28 * hammered)[..., None]
    faint = .85 if inner else 1.0                          # the ring of an empty face stays in the background
    color = color + (ink * shade - color) * (fill * faint)[..., None]
    color = color + ((ink * .8 + mid * .2) * shade - color) * (line * .8)[..., None]
    wallband = smooth(px, -px, icons) * (1 - fill)
    color = color * (1 - .75 * wallband[..., None])
    inlay = np.maximum(fill * faint, line)
    metal = metal * (1 - inlay) + look['ink_metal'] * inlay
    rough = rough * (1 - inlay) + (.27 + .22 * hammered + (.2 if not look['ink_metal'] else 0)) * inlay
    height = height + .0012 * hammered * fill
    return color, height, rough, metal


def blur(a, r):
    """Box blur, twice: close enough to a gaussian for occlusion."""
    for axis in (0, 1, 0, 1):
        c = np.cumsum(np.pad(a, [(r + 1, r) if ax == axis else (0, 0) for ax in (0, 1)], 'edge'), axis)
        n = a.shape[axis]
        a = (np.take(c, range(2 * r + 1, 2 * r + 1 + n), axis) - np.take(c, range(n), axis)) / (2 * r + 1)
    return a


def atlas(die, faces):
    """Colour (sRGB), occlusion-roughness-metalness and normal maps of a die; row 0 is the bottom."""
    size = (ROWS * CELL, COLS * CELL)
    col, orm, nor = np.zeros((*size, 3)), np.zeros((*size, 3)), np.zeros((*size, 3))
    x, y = side_frame()
    for index, sym in enumerate(faces):
        side = LAYOUT[index]
        c, h, r, m = paint_side(die, sym, side, x, y)
        gy, gx = np.gradient(h, 2 / (CELL - 2 * PAD))
        n = np.stack([-gx, -gy, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
        ao = np.clip(1 - 26 * np.maximum(0, blur(h, 9) - h) - 9 * np.maximum(0, blur(h, 26) - h), .25, 1)
        at = np.s_[(side // COLS) * CELL:(side // COLS + 1) * CELL, (side % COLS) * CELL:(side % COLS + 1) * CELL]
        col[at] = np.clip(c * (.55 + .45 * ao[..., None]), 0, 1) ** (1 / 2.2)
        orm[at] = np.stack([ao, np.clip(r, .06, 1), np.clip(m, 0, 1)], -1)
        nor[at] = n * .5 + .5
    return col, orm, nor


def image(name, data, color=False):
    h, w, _ = data.shape
    img = bpy.data.images.new(name, w, h); img.colorspace_settings.name = 'sRGB' if color else 'Non-Color'
    rgba = np.ones((h, w, 4), np.float32); rgba[..., :3] = data
    img.pixels.foreach_set(rgba.ravel()); img.pack()
    return img


# ------------------------------------------------------------------ mesh
to_blender = lambda v: (v[0], -v[2], v[1])   # glTF y-up -> Blender z-up


def dice_mesh(name):
    flat, r = HALF - ROUND, ROUND
    arc = [flat + r * math.tan(math.radians(a)) for a in (0, 11.25, 22.5, 33.75, 45)]
    grid = np.array([-a for a in reversed(arc)] + arc) / HALF    # -1..1, both ends of the flat included
    k = len(grid); verts, normals, uvs, polys = [], [], [], []
    for side in range(6):
        gx, gy = np.meshgrid(grid, grid)
        p = on_cube(gx, gy, side); n = (p - np.clip(p, -flat, flat)) / r
        base = len(verts)
        for j in range(k):
            for i in range(k):
                verts.append(to_blender(p[j, i])); normals.append(to_blender(n[j, i]))
                u, v = ((g + 1) / 2 * (CELL - 2 * PAD) + PAD for g in (grid[i], grid[j]))
                uvs.append(((side % COLS * CELL + u) / (COLS * CELL), (side // COLS * CELL + v) / (ROWS * CELL)))
        polys += [(base + j * k + i, base + j * k + i + 1, base + (j + 1) * k + i + 1, base + (j + 1) * k + i) for j in range(k - 1) for i in range(k - 1)]
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], polys)
    layer = me.uv_layers.new(name='UVMap')
    for loop in me.loops: layer.data[loop.index].uv = uvs[loop.vertex_index]
    me.shade_smooth(); me.normals_split_custom_set_from_vertices([Vector(n).normalized() for n in normals])
    me.validate(); return me


def build(die, rows):
    faces = [symbols(f) for f in rows]
    col, orm, nor = atlas(die, faces)
    mat = baked_material(f'MAT-{die}', image(f'{die}-color', col, True), image(f'{die}-orm', orm), image(f'{die}-normal', nor))
    bsdf = mat.node_tree.nodes['Principled BSDF']           # lacquer, polish and glass carry a clear coat (KHR_materials_clearcoat)
    bsdf.inputs['Coat Weight'].default_value = {'resin': .8, 'glass': .9, 'horn': .45, 'stone': .3}.get(LOOKS[die]['stuff'], 0); bsdf.inputs['Coat Roughness'].default_value = .14
    mat.use_backface_culling = True
    ob = bpy.data.objects.new(f'die_{die}', dice_mesh(f'die_{die}')); ob.data.materials.append(mat)
    bpy.context.scene.collection.objects.link(ob)
    for i, f in enumerate(rows):
        e = bpy.data.objects.new(f['id'], None); e.empty_display_size = .05; e.parent = ob
        e.location = [c * HALF for c in to_blender(SIDES[LAYOUT[i]][0])]
        e['faceIndex'] = i; e['side'] = LAYOUT[i]
        bpy.context.scene.collection.objects.link(e)
    return ob


def symbols(f):
    out = {en: f.get(es, 0) for en, es in (('damage', 'corazones'), ('range', 'alcance'), ('ember', 'incrementos'), ('shield', 'escudos'))}
    return {k: v for k, v in {**out, 'miss': int(bool(f.get('fallo')))}.items() if v}


def export(ob):
    glb = OUT / f'{ob.name[4:]}.glb'
    deselect(); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    for c in ob.children: c.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(glb), export_format='GLB', use_selection=True, export_image_format='WEBP', export_image_quality=95,
                              export_yup=True, export_apply=False, export_tangents=False, export_cameras=False, export_lights=False, export_extras=True)
    if '--no-optimize' not in sys.argv: subprocess.run(['node', 'tools/optimize-glb.mjs', str(glb), f'--normal-size={COLS * CELL}', '--keep-leaves'], cwd=ROOT, check=True)


# ------------------------------------------------------------------ studio
def turned(side, tilt=0, yaw=0):
    """Rotation that shows a side to a camera looking along +y from the front, its top up."""
    from mathutils import Matrix
    n, u, v = (Vector(to_blender(a)) for a in SIDES[side])
    m = Matrix((u, -n, v))                                   # rows: where x, y and z of the picture come from
    return (Matrix.Rotation(yaw, 3, 'Z') @ Matrix.Rotation(tilt, 3, 'X') @ m).to_euler()


def light(kind, loc, energy, size, color=(1, 1, 1), aim=(0, 0, 0)):
    d = bpy.data.lights.new('studio', kind); d.energy = energy; d.color = color
    if kind == 'AREA': d.size = size
    o = bpy.data.objects.new('studio', d); o.location = loc
    o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(o); return o


def render(path, size, cam_loc, aim, ortho=None, lens=70, samples=72):
    sc = bpy.context.scene
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.location = cam_loc; cam.rotation_euler = (Vector(aim) - Vector(cam_loc)).to_track_quat('-Z', 'Y').to_euler()
    if ortho: cam.data.type = 'ORTHO'; cam.data.sensor_fit = 'HORIZONTAL'; cam.data.ortho_scale = ortho
    else: cam.data.lens = lens
    sc.render.engine = 'CYCLES'; use_gpu(); sc.cycles.samples = samples; sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = size; sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 92
    sc.view_settings.view_transform = 'AgX'; sc.render.filepath = str(path); path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.render.render(write_still=True); bpy.data.objects.remove(cam)


def copy_of(ob, loc, rot, scale=1.0):
    o = bpy.data.objects.new('shot', ob.data); o.location = loc; o.rotation_euler = rot; o.scale = (scale,) * 3
    bpy.context.scene.collection.objects.link(o); return o


def studio(dice, rows):
    sc = bpy.context.scene
    sc.world = sc.world or bpy.data.worlds.new('w'); sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (.05, .055, .065, 1); bg.inputs[1].default_value = 1
    for ob in dice.values(): ob.hide_render = True
    floor_mat = bpy.data.materials.new('studio'); floor_mat.use_nodes = True
    floor_mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.035, .035, .04, 1)
    text_mat = bpy.data.materials.new('label'); text_mat.use_nodes = True
    b = text_mat.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value = (.8, .78, .7, 1); b.inputs['Emission Strength'].default_value = .8
    made = []
    # sheet: every face of every die to the camera, one row per die, a hand's turn so the edges and the neighbours show
    n = len(dice)
    for j, (die, ob) in enumerate(dice.items()):
        for i in range(6):
            z = (n - 1) / 2 * .92 - j * .92
            made.append(copy_of(ob, ((i - 2.5) * .84, 0, z), turned(LAYOUT[i], math.radians(9), math.radians(-13))))
            t = bpy.data.curves.new('label', 'FONT'); t.body = rows[die][i]['id']; t.size = .075; t.align_x = 'CENTER'; t.materials.append(text_mat)
            o = bpy.data.objects.new('label', t); o.location = ((i - 2.5) * .84, -.36, z - .45); o.rotation_euler = (math.pi / 2, 0, 0)
            sc.collection.objects.link(o); made.append(o)
    made += [light('AREA', (-3.5, -5, 4.5), 420, 2.5, (1, .95, .88)), light('AREA', (4.5, -4, 1.5), 150, 3, (.8, .9, 1)), light('AREA', (3, -5, -5), 60, 4)]
    render(SHOTS / 'hoja-42-caras.jpg', (1500, 230 * n + 40), (0, -12, 0), (0, 0, 0), ortho=max(5.2, (.92 * n + .25) * 1500 / (230 * n + 40)))
    for o in made: bpy.data.objects.remove(o)
    # family portrait under a torch, and the same group in the cold shadow of a dungeon
    plane = bpy.data.meshes.new('floor'); plane.from_pydata([(-9, -9, 0), (9, -9, 0), (9, 9, 0), (-9, 9, 0)], [], [(0, 1, 2, 3)]); plane.materials.append(floor_mat)
    floor = bpy.data.objects.new('floor', plane); sc.collection.objects.link(floor)
    show = {'rojo': 0, 'azul': 5, 'amarillo': 4, 'verde': 2, 'marron': 5, 'gris': 4, 'negro': 0}
    spots = [(-1.32, .1), (-.55, -.42), (.3, -.52), (1.18, -.2), (-.8, .75), (.12, .42), (.98, .72)]
    for k, (die, ob) in enumerate(dice.items()):
        r = turned(LAYOUT[show[die]]).to_matrix()
        from mathutils import Matrix
        up = Matrix.Rotation(math.radians(-90), 3, 'X') @ r      # that side to the ceiling instead of the camera
        copy_of(ob, (*spots[k], HALF), (Matrix.Rotation(math.radians((-24, 16, -9, 21, 12, -18, 30)[k]), 3, 'Z') @ up).to_euler())
    bg.inputs[0].default_value = (.012, .014, .02, 1)
    warm = [light('AREA', (-2.6, -1.2, 2.6), 130, .5, (1, .62, .3)), light('AREA', (3.6, .2, 2.4), 50, 1.2, (.55, .72, 1))]
    render(SHOTS / 'familia-antorcha.jpg', (1600, 900), (0, -4.1, 3.5), (0, .05, .2), lens=62, samples=110)
    for o in warm: bpy.data.objects.remove(o)
    light('AREA', (3.6, -.4, 3.2), 70, 2.2, (.5, .68, 1));   # from the side: behind the dice it would mirror itself in every top light('AREA', (-3, -2, 1.4), 9, 1, (1, .7, .45))
    render(SHOTS / 'familia-sombra-fria.jpg', (1600, 900), (0, -4.1, 3.5), (0, .05, .2), lens=62, samples=110)


def main():
    rows = {d['color'].replace('ó', 'o'): d['caras_transcritas'] for d in json.loads(FIXTURE.read_text('utf-8'))['dados']}
    only = sys.argv[sys.argv.index('--only') + 1].split(',') if '--only' in sys.argv else list(LOOKS)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    OUT.mkdir(parents=True, exist_ok=True)
    dice = {}
    for die in only:
        dice[die] = build(die, rows[die]); export(dice[die]); print('built', die, flush=True)
    if only == list(LOOKS):
        manifest = {'version': 1, 'layout': 'original_provisional_layout', 'source': 'packages/game-core/fixtures/dados-referencia.json', 'generator': 'art/scripts/dice.py', 'dice': {
            die: {'glb': f'{die}.glb', 'node': f'die_{die}', 'faces': [
                {'id': f['id'], 'index': i, 'side': LAYOUT[i], 'normal': SIDES[LAYOUT[i]][0], 'node': f['id'], 'symbols': symbols(f)} for i, f in enumerate(rows[die])]} for die in only}}
        (OUT / 'manifest.json').write_text(json.dumps(manifest, indent=1) + '\n', 'utf-8', newline='\n')
        for k, ob in enumerate(dice.values()): ob.location.x = (k - 3) * .9
        BLEND.parent.mkdir(parents=True, exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=str(BLEND), compress=True)
        for ob in dice.values(): ob.location.x = 0
    if '--no-render' not in sys.argv: studio(dice, rows)


main()
