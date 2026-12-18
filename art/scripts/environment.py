"""Original hand-painted floor tile atlases (color / normal / roughness), 4x4 cells of 256 px.

Every cell is a small composition of hand-cut stones with mortar, like a painted modular
dungeon tile: per-stone tone, chipped edges, drybrushed highlights, recess shading, cracks,
dirt and family-specific storytelling (ash, rust, sacred inlays, moss). Deterministic: the
same script always produces the same bytes. Requires NumPy and Pillow only.
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SIZE = 256
OUT = Path(__file__).resolve().parents[2] / 'apps/web/public/assets/textures/floors'
Y, X = np.mgrid[:SIZE, :SIZE] / SIZE
BORDER = np.minimum.reduce([X, Y, 1 - X, 1 - Y])

# family: stone tones (sRGB), mortar, stone roughness, edge-warp amount
FAMILY = {
    'limestone': dict(tones=[[164, 146, 116], [150, 136, 112], [174, 154, 122], [138, 124, 102]],
                      mortar=[50, 38, 30], rough=.86, warp=.010, dust=[124, 106, 86]),
    'basalt': dict(tones=[[84, 86, 92], [74, 76, 84], [96, 92, 90], [68, 70, 78]],
                   mortar=[28, 24, 24], rough=.8, warp=.014, dust=[60, 52, 48]),
    'marble': dict(tones=[[176, 172, 186], [164, 162, 180], [186, 180, 190], [156, 154, 172]],
                   mortar=[52, 48, 66], rough=.42, warp=.006, dust=[140, 136, 156]),
    'moss': dict(tones=[[98, 108, 98], [88, 100, 94], [108, 112, 100], [82, 92, 88]],
                 mortar=[30, 38, 28], rough=.5, warp=.016, dust=[70, 86, 52]),
}

# Cell layouts in unit space: rectangles that partition the cell. None = irregular cobbles.
H, Q, T = .5, .25, 1 / 3
LAYOUTS = [
    [(0, 0, 1, 1)],                                            # single great slab
    [(0, 0, 1, H), (0, H, 1, 1)],                              # two long slabs
    [(0, 0, H, H), (H, 0, 1, H), (0, H, H, 1), (H, H, 1, 1)],  # quarters
    [(0, 0, H, 1), (H, 0, 1, H), (H, H, 1, 1)],                # half + two quarters
    [(0, 0, 1, T), (0, T, 1, 2 * T), (0, 2 * T, 1, 1)],        # three courses
    [(0, 0, .62, .62), (.62, 0, 1, .62), (0, .62, .38, 1), (.38, .62, 1, 1)],  # pinwheel-ish
    None,                                                      # cobbles
    [(0, 0, .6, H), (.6, 0, 1, H), (0, H, .4, 1), (.4, H, 1, 1)],  # running bond
    [(0, 0, 1, 1)],                                            # single slab, carved
    [(0, 0, H, H), (H, 0, 1, 1), (0, H, H, 1)],                # tall half + quarters
    [(0, 0, .7, .3), (.7, 0, 1, .7), (.3, .7, 1, 1), (0, .3, .3, 1), (.3, .3, .7, .7)],  # pinwheel
    None,                                                      # cobbles (rubble)
    [(0, 0, H, Q), (H, 0, 1, Q), (0, Q, 1, .62), (0, .62, .55, 1), (.55, .62, 1, 1)],
    [(0, 0, 1, H), (0, H, H, 1), (H, H, 1, 1)],
    [(0, 0, 1, 1)],                                            # single slab, damaged
    [(0, 0, T, 1), (T, 0, 2 * T, 1), (2 * T, 0, 1, 1)],        # three planks of stone
]


def fade(v):
    return np.clip(v, 0, 1)


def smooth(e0, e1, v):
    t = fade((v - e0) / (e1 - e0))
    return t * t * (3 - 2 * t)


def make_cell(family, index):
    f = FAMILY[family]
    rng = np.random.default_rng(4729 + list(FAMILY).index(family) * 97 + index * 13)

    def noise(n, amp=1.0):
        seed = rng.normal(size=(n, n)).astype('float32')
        return np.asarray(Image.fromarray(seed).resize((SIZE, SIZE), Image.Resampling.BICUBIC)) * amp

    low, mid, fine, grain = noise(3), noise(9), noise(28), noise(110)
    # Hand-cut stones: warp coordinates, but keep the physical cell border straight.
    warp = f['warp'] * fade(BORDER * 14)
    wx = X + warp * noise(6) * 1.6 + warp * fine * .4
    wy = Y + warp * noise(6) * 1.6 + warp * fine * .4

    stone_id = np.zeros((SIZE, SIZE), int)
    edge = np.full((SIZE, SIZE), 1.0)
    layout = LAYOUTS[index]
    if layout is None:
        pts = rng.uniform(.08, .92, size=(9 if index == 6 else 12, 2))
        d = np.stack([np.hypot(wx - px, wy - py) for px, py in pts])
        order = np.sort(d, axis=0)
        stone_id = np.argmin(d, axis=0)
        edge = (order[1] - order[0]) / 2
    else:
        for k, (x0, y0, x1, y1) in enumerate(layout):
            inside = (wx >= x0) & (wx < x1 + (x1 == 1)) & (wy >= y0) & (wy < y1 + (y1 == 1))
            dist = np.minimum.reduce([wx - x0, x1 - wx, wy - y0, y1 - wy])
            stone_id[inside] = k
            edge[inside] = dist[inside]
    edge = np.minimum(edge, BORDER)  # every cell is framed by its own joint

    # Chipped arrises: erosion follows noise, deeper on a few stones.
    chip = fade(fine * .45 + .25) * .012 + fade(mid - .7) * .016 + fade(grain - 1.6) * .006
    joint = .011 + chip
    stone = smooth(joint, joint + .012, edge)            # 0 in mortar, 1 on stone
    bevel = smooth(joint, joint + .07, edge)             # rounded worn shoulders

    # Per-stone tone, tilt and wear.
    n_st = int(stone_id.max()) + 1
    tones = np.array([f['tones'][rng.integers(len(f['tones']))] for _ in range(n_st)], float)
    tones *= rng.uniform(.88, 1.1, size=(n_st, 1))
    tilt = rng.normal(0, .35, size=(n_st, 2))
    color = tones[stone_id]
    height = bevel * (1 + tilt[stone_id, 0] * (X - .5) + tilt[stone_id, 1] * (Y - .5))
    height += .05 * low + .035 * mid + .02 * fine + .012 * grain
    rough = np.full((SIZE, SIZE), f['rough']) + .05 * mid

    def stain(mask, tint):
        m = fade(mask)[:, :, None]
        color[:] = color * (1 - m) + np.array(tint, float) * m

    # Surface character per family.
    if family == 'limestone':
        stain(fade(.55 * low + .35 * mid - .2) * .25, [176, 162, 136])   # sun-bleached patches
        stain(fade(fine * .6 + grain * .5 - 1.2) * .7, [92, 80, 68])      # fossil pits
    elif family == 'basalt':
        stain(fade(mid * .6 + fine * .3 - .7) * .55, [120, 70, 44])       # rust bloom
        stain(fade(low * .8 - .5) * .45, [36, 32, 34])                    # soot
        stain(fade(fine * .5 + grain * .4 - 1.0) * .6, [64, 112, 106])    # copper patina
    elif family == 'marble':
        vein = np.abs(np.sin((wx * 3.1 + wy * 1.7 + low * .5 + mid * .12) * 3.3))
        stain(fade(1 - vein * 9) * .55, [104, 92, 140])
        stain(fade(1 - np.abs(vein - .2) * 30) * .4, [214, 210, 222])
        rough += .2 * fade(1 - vein * 9)
    elif family == 'moss':
        damp = fade(mid * .6 + low * .5 + .1)
        stain(damp * .35, [60, 72, 66])
        rough -= .25 * damp
        puddle = smooth(.55, .8, low + .3 * mid) * stone
        stain(puddle * .3, [52, 62, 64])
        rough = rough * (1 - puddle) + .08 * puddle

    # Cracks on some stones: a dark fissure with a lit lip.
    mask = Image.new('L', (SIZE, SIZE))
    draw = ImageDraw.Draw(mask)

    def fissure(x, y, a, steps, width):
        for i in range(steps):
            a += rng.normal(0, .5)
            nx, ny = x + 6 * np.cos(a), y + 6 * np.sin(a)
            if width > 1 and rng.random() < .12:
                fissure(nx, ny, a + rng.choice([-1, 1]) * 1.0, int(rng.integers(3, 9)), 1)
            draw.line((x, y, nx, ny), 255, max(1, round(width * (1 - i / steps))))
            x, y = nx, ny

    n_cracks = 3 if index == 14 else int(rng.integers(0, 3))
    for _ in range(n_cracks):
        fissure(rng.uniform(20, SIZE - 20), rng.uniform(20, SIZE - 20), rng.uniform(0, 6.3),
                int(rng.integers(6, 18)), 2)
    crack = np.asarray(mask.filter(ImageFilter.GaussianBlur(.6)), float) / 255 * stone
    height -= crack * .9
    stain(crack * .85, [34, 28, 26])

    # Carved funerary inscription / sacred inlay on the great carved slab.
    if index == 8:
        r = np.hypot(X - .5, Y - .5)
        ang = np.arctan2(Y - .5, X - .5)
        ring = fade(1 - np.abs(r - .3) * 90) + fade(1 - np.abs(r - .24) * 120)
        spokes = fade(1 - np.abs(np.sin(ang * 4)) * 14) * (r > .08) * (r < .22)
        glyphs = fade(1 - np.abs(np.sin(ang * 12)) * 6) * (np.abs(r - .27) < .02)
        carve = fade(ring + spokes + glyphs) * stone
        inlay = {'marble': [214, 190, 128], 'basalt': [150, 96, 56]}.get(family)
        if inlay:  # inlaid metal for sacred / forge floors, plain carving elsewhere
            stain(carve * .8, inlay)
            rough -= .35 * carve
            height += carve * .15
        else:
            height -= carve * .35
            stain(carve * .5, [86, 74, 62])

    # Family storytelling stains on specific variants.
    blot = smooth(.25, .0, np.hypot(X - rng.uniform(.3, .7), Y - rng.uniform(.3, .7)) + .08 * mid)
    if family == 'limestone' and index in (5, 12):
        stain(blot * fade(fine + .6) * .55, [70, 30, 26])                  # old blood
    if family == 'limestone' and index in (3, 10):
        stain(blot * .6, [62, 58, 56])                                    # ash scatter
    if family == 'basalt' and index in (2, 9, 13):
        stain(blot * .7, [30, 26, 26])                                    # scorch
    if family == 'moss' and index in (1, 7, 12):
        stain(blot * fade(grain + .5) * .7, [70, 96, 46])

    # Mortar, then dirt and moss gathered in the joints and corners.
    mortar = 1 - stone
    gather = fade(1 - edge * 20) * fade(mid * .7 + fine * .3 + .4)
    color = color * stone[:, :, None] + np.array(f['mortar'], float) * mortar[:, :, None]
    dirt = gather * .4
    color = color * (1 - dirt[:, :, None]) + np.array(f['dust'], float) * dirt[:, :, None]
    if family == 'moss' or (family == 'limestone' and index in (4, 11)):
        moss = fade(1 - edge * 16) * fade(mid + fine * .5 + (.2 if family == 'moss' else -.3)) * .7
        color = color * (1 - moss[:, :, None]) + np.array([66, 82, 44], float) * moss[:, :, None]
        rough += .1 * moss
    rough = rough * stone + .97 * mortar

    # Miniature painting: recess shade, drybrushed upper edges, zenithal light, fine grain.
    gy, gx = np.gradient(height * 22)
    painted = fade(.5 + (-gx * .6 - gy * .8) * .5)                       # light from the upper-left
    recess = fade(1 - (edge - joint) * 26) * stone
    drybrush = smooth(.0, .02, edge - joint) * smooth(.06, .02, edge - joint) * painted
    shade = 1 + .16 * (painted - .5) - .28 * recess + .22 * drybrush + .05 * grain + .04 * fine
    color *= shade[:, :, None]

    height = height * stone - .25 * mortar
    gy, gx = np.gradient(height)
    normals = np.dstack((-gx * 9, gy * 9, np.ones_like(gx)))
    normals /= np.linalg.norm(normals, axis=2, keepdims=True)
    return (np.clip(color, 0, 255).astype('uint8'), ((normals + 1) * 127.5).astype('uint8'),
            (fade(rough) * 255).astype('uint8'))


WALL = {  # block tones, mortar, plinth, grime
    'limestone': dict(tones=[[112, 98, 80], [100, 88, 74], [122, 106, 86], [92, 82, 70]],
                      mortar=[34, 27, 22], plinth=[70, 60, 52], grime=[40, 34, 28]),
    'basalt': dict(tones=[[66, 66, 72], [58, 58, 64], [74, 70, 70], [52, 52, 58]],
                   mortar=[22, 18, 18], plinth=[44, 36, 32], grime=[56, 30, 18]),
    'marble': dict(tones=[[132, 128, 148], [120, 118, 140], [142, 136, 152], [112, 110, 132]],
                   mortar=[36, 32, 50], plinth=[84, 78, 104], grime=[44, 40, 66]),
}
WW, WH = 256, 320  # one cell wide, 1.25 cells high (WALL_H)


def make_wall(family):
    """Horizontally tileable ashlar: a plinth course and four staggered courses of cut blocks."""
    f = WALL[family]
    rng = np.random.default_rng(911 + list(WALL).index(family))
    v, u = np.mgrid[:WH, :WW] / np.array([WH, WW])[:, None, None]

    def pnoise(freq, n=6):  # periodic in u so neighbouring cells join seamlessly
        out = np.zeros((WH, WW))
        for _ in range(n):
            kx = int(rng.integers(1, freq + 1)) * rng.choice([-1, 1])
            ky = rng.uniform(.5, freq * 1.25)
            out += np.sin(2 * np.pi * (kx * u + ky * v) + rng.uniform(0, 6.3))
        return out / np.sqrt(n)

    low, mid, fine = pnoise(2), pnoise(6), pnoise(20, 10)
    courses = [0, .17, .385, .6, .8, 1.0]               # top of image is the top of the wall
    plinth_top = .84                                     # bottom 16% is a heavier footing course
    edge = np.full((WH, WW), 1.0)
    block = np.zeros((WH, WW), int)
    wv = v + .004 * mid + .0015 * fine
    wu = u + .004 * mid + .0015 * fine
    bid = 0
    rows = [(courses[i], courses[i + 1]) for i in range(4)] + [(courses[4], plinth_top), (plinth_top, 1.0)]
    for r, (y0, y1) in enumerate(rows):
        in_row = (wv >= y0) & (wv < y1 + (y1 == 1))
        cuts = np.sort(np.cumsum(rng.uniform(.28, .58, size=4)) % 1 + (r * .37) % 1) % 1
        cuts = np.sort(np.unique(np.round(cuts, 3)))
        du = (wu[:, :, None] - cuts[None, None, :]) % 1     # distance past each cut, wrapping
        past = du.argmin(axis=2)
        d_cut = np.minimum(du.min(axis=2), ((cuts[None, None, :] - wu[:, :, None]) % 1).min(axis=2))
        d = np.minimum.reduce([wv - y0, y1 - wv, d_cut * 1.25])  # aspect: u spans 1 unit, v 1.25
        edge[in_row] = d[in_row]
        block[in_row] = (bid + past)[in_row]
        bid += len(cuts)
    chip = fade(fine * .4 + .2) * .005 + fade(mid - .9) * .008
    joint = .006 + chip
    stone = smooth(joint, joint + .01, edge)
    bevel = smooth(joint, joint + .05, edge)
    tones = np.array([f['tones'][rng.integers(4)] for _ in range(bid)], float) * rng.uniform(.88, 1.12, (bid, 1))
    color = tones[block]
    plinth = (wv >= plinth_top)[:, :, None]
    color = np.where(plinth, np.array(f['plinth'], float) * (1 + .1 * mid[:, :, None]), color)
    color *= (1 + .08 * low + .06 * mid + .05 * fine)[:, :, None]
    height = bevel + .06 * mid + .03 * fine

    # Grime rising from the floor, drips under each course, a few cracks.
    grime = fade((v - .5) * 1.8 + .25 * low) * .55 + fade(1 - (edge - joint) * 30) * stone * .25
    drip = fade(np.sin(2 * np.pi * (u * 9 + .1 * mid)) * 2 - 1.2) * fade((v % .21) * 6) * .25
    g = fade(grime + drip)[:, :, None]
    color = color * (1 - g) + np.array(f['grime'], float) * g
    mask = Image.new('L', (WW, WH))
    draw = ImageDraw.Draw(mask)
    for _ in range(3):
        x, y, a = rng.uniform(20, WW - 20), rng.uniform(20, WH * .8), rng.uniform(.9, 2.2)
        for i in range(int(rng.integers(5, 12))):
            a += rng.normal(0, .45)
            nx, ny = x + 6 * np.cos(a), y + 6 * np.sin(a)
            draw.line((x, y, nx, ny), 255, 2 if i < 4 else 1)
            x, y = nx, ny
    crack = np.asarray(mask.filter(ImageFilter.GaussianBlur(.6)), float) / 255 * stone
    height -= crack * .8
    color = color * (1 - crack[:, :, None] * .7) + np.array([20, 16, 14]) * crack[:, :, None] * .7

    gy, gx = np.gradient(height * 22)
    painted = fade(.5 + (-gx * .6 - gy * .8) * .5)
    recess = fade(1 - (edge - joint) * 30) * stone
    drybrush = smooth(0, .015, edge - joint) * smooth(.045, .015, edge - joint) * painted
    color *= (1 + .14 * (painted - .5) - .3 * recess + .28 * drybrush)[:, :, None]
    color = color * stone[:, :, None] + np.array(f['mortar'], float) * (1 - stone)[:, :, None]
    height = height * stone - .2 * (1 - stone)
    gy, gx = np.gradient(height)
    normals = np.dstack((-gx * 9, gy * 9, np.ones_like(gx)))
    normals /= np.linalg.norm(normals, axis=2, keepdims=True)
    return np.clip(color, 0, 255).astype('uint8'), ((normals + 1) * 127.5).astype('uint8')


def build():
    walls = OUT.parent / 'walls'
    walls.mkdir(exist_ok=True, parents=True)
    for family in WALL:
        color, normal = make_wall(family)
        assert np.abs(color[:, 0].astype(int) - color[:, -1].astype(int)).mean() < 40, 'walls must tile'
        for data, suffix in ((color, 'color'), (normal, 'normal')):
            path = walls / f'{family}-{suffix}.webp'
            Image.fromarray(data).save(path, quality=86, method=5)
            print(path.name, path.stat().st_size)
    OUT.mkdir(exist_ok=True, parents=True)
    for family in FAMILY:
        if family == 'limestone': continue  # the Crypt's floor is modelled and baked in Blender: art/scripts/crypt_kit.py
        tiles = [make_cell(family, i) for i in range(16)]
        assert len({t[0].tobytes() for t in tiles}) == 16, 'variants must be distinct'
        for layers, suffix in zip(zip(*tiles), ['color', 'normal', 'roughness']):
            data = np.vstack([np.hstack(layers[i:i + 4]) for i in range(0, 16, 4)])
            assert data.shape[:2] == (SIZE * 4, SIZE * 4)
            if suffix == 'normal':
                assert data[:, :, 2].min() > 127, 'normals must face up'
            path = OUT / f'{family}-{suffix}.webp'
            Image.fromarray(data).save(path, quality=90 if suffix == 'normal' else 84, method=5)
            with Image.open(path) as check:
                check.verify()
            print(path.name, path.stat().st_size)


if __name__ == '__main__':
    build()
