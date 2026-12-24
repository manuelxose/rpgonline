"""The mark of Saradyn, drawn: a lit candle inside a ring of wheat ears, and the wheat band of its hems. Needs Pillow and numpy.

    python art/scripts/folk_art.py <folder>       emblem.png and band.png: red = thread, green = height of the stitches, blue = flame
"""
import math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

S = 4  # supersampling


def grain(d, x, y, a, l, w):
    """One grain, pointing along `a`: an ellipse with a sharp tip, and its awn."""
    c, s = math.cos(a), math.sin(a); p = []
    for i in range(25):
        t = i / 24 * 2 * math.pi; u = math.cos(t) * l * (1.18 if math.cos(t) > 0 else 1); v = math.sin(t) * w * (1 - .35 * max(0, math.cos(t))); p.append((x + u * c - v * s, y + u * s + v * c))
    d.polygon(p, fill=255)


def ear(d, pts, size, grains):
    """A wheat ear along a path (x, y, angle): stalk first, grains in pairs, one at the tip."""
    n = len(pts); d.line([(x, y) for x, y, _ in pts], fill=255, width=max(2, int(size * .17)))
    for k in range(grains):
        x, y, a = pts[int((n - 1) * (.34 + .62 * k / max(1, grains - 1)))]; g = size * (1 - .25 * k / grains)
        for sd in (-1, 1): grain(d, x - math.sin(a) * sd * g * .42, y + math.cos(a) * sd * g * .42, a + sd * .42, g * .62, g * .27)
    x, y, a = pts[-1]; grain(d, x, y, a, size * .55, size * .24)


def finish(mask, flame, w, h, path):
    m = mask.resize((w, h), Image.LANCZOS); a = np.asarray(m, float) / 255; soft = np.asarray(m.filter(ImageFilter.GaussianBlur(w / 220)), float) / 255; f = np.asarray(flame.resize((w, h), Image.LANCZOS), float) / 255
    y, x = np.mgrid[0:h, 0:w]; stitch = .5 + .5 * np.sin((x + y * .6) * 2 * math.pi / 4.2); hgt = np.clip(soft * 1.2, 0, 1) * (.75 + .25 * stitch); rub = np.random.default_rng(4).random((h // 5 + 1, w // 5 + 1)); rub = np.asarray(Image.fromarray((rub * 255).astype('uint8')).resize((w, h), Image.BICUBIC), float) / 255
    Image.fromarray((np.stack([a * np.clip(.55 + .9 * rub, 0, 1), hgt * a, f], -1) * 255).astype('uint8')).save(path)


def emblem(path, n=512):
    N = n * S; m = Image.new('L', (N, N)); f = Image.new('L', (N, N)); d, e = ImageDraw.Draw(m), ImageDraw.Draw(f); c = N / 2; R = N * .385
    for sd in (-1, 1):
        for start, reach in ((.06, 1.12), (.95, 1.0), (1.86, .98)):  # three ears each side, tip over stalk, from the knot at the foot to the crown
            ear(d, [(c + sd * math.sin(t) * R, c + math.cos(t) * R, math.atan2(-math.sin(t), sd * math.cos(t))) for t in np.linspace(start, start + reach, 40)], N * .062, 6)
    k = N * .03; y = c + R  # the knot
    d.ellipse([c - k * 1.3, y - k, c + k * 1.3, y + k], fill=255)
    for sd in (-1, 1): d.line([(c, y), (c + sd * k * 2.4, y + k * 2.3)], fill=255, width=int(k * .7))
    w = N * .052; top, foot = c - N * .02, c + N * .235  # the candle on its dish
    d.rectangle([c - w, top, c + w, foot], fill=255); d.ellipse([c - w, top - w * .4, c + w, top + w * .4], fill=255); d.polygon([(c - w, top + w * .4), (c - w * 1.28, top + w * 2.2), (c - w * .6, top + w * 1.5)], fill=255)
    d.rounded_rectangle([c - w * 2.5, foot - w * .1, c + w * 2.5, foot + w * .55], w * .3, fill=255); d.line([(c, top), (c, top - w * 1.0)], fill=255, width=int(w * .25))
    fl = [(c + w * .82 * math.sin(t) * (1 - math.cos(t)) * .62, top - w * 2.4 - w * 1.75 * -math.cos(t) * -1) for t in np.linspace(0, 2 * math.pi, 60)]
    d.polygon(fl, fill=255); e.polygon(fl, fill=255)
    for i in range(9):  # rays
        a = -math.pi / 2 + (i - 4) * .36; r0, r1 = w * 2.5, w * (3.9 if i % 2 == 0 else 3.3); x0, y0 = c, top - w * 2.1; d.line([(x0 + math.cos(a) * r0, y0 + math.sin(a) * r0), (x0 + math.cos(a) * r1, y0 + math.sin(a) * r1)], fill=255, width=int(w * .2))
    finish(m, f, n, n, path)


def band(path, w=512, h=128):
    W, H = w * S, h * S; m = Image.new('L', (W, H)); d = ImageDraw.Draw(m)
    for y in (.09, .91): d.line([(0, H * y), (W, H * y)], fill=255, width=int(H * .05))
    for i in range(-1, 5):  # two ears a tile, head to tail
        x0 = W * (i / 4); sg = 1 if i % 2 else -1; ear(d, [(x0 + t * W * .27, H * (.5 + sg * .2 * math.cos(t * math.pi)), math.atan2(-sg * .2 * H * math.pi * math.sin(t * math.pi), W * .27)) for t in np.linspace(0, 1, 40)], H * .2, 5)
    finish(m, Image.new('L', (W, H)), w, h, path)


if __name__ == '__main__': os.makedirs(sys.argv[1], exist_ok=True); emblem(os.path.join(sys.argv[1], 'emblem.png')); band(os.path.join(sys.argv[1], 'band.png'))
