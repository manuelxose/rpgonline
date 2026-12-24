"""Gives a rendered item the ground and the brushwork of the painted sheets, and writes its card (system Python, NumPy and Pillow).

    python -B art/scripts/item_paint.py siege_arbalest [render.png] [out.png]   # out: a large preview; without it, assets/illustrations/<id>.webp
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
ROOT = Path(__file__).resolve().parents[2]


def blur(a, r):
    """Mean over a (2r+1) square, edges held."""
    for ax in (0, 1):
        p = np.pad(a, [(r + 1, r) if i == ax else (0, 0) for i in range(a.ndim)], 'edge').cumsum(ax)
        n = p.shape[ax]; a = (np.take(p, range(2*r + 1, n), ax) - np.take(p, range(n - 2*r - 1), ax)) / (2*r + 1)
    return a


def brush(img, r):
    """Kuwahara: each point takes the calmest of the four squares it is a corner of. Flat strokes, sharp borders."""
    img = np.pad(img, ((3*r, 3*r), (3*r, 3*r), (0, 0)), 'reflect'); mean = blur(img, r); lum = img.mean(2); var = blur(lum**2, r) - blur(lum, r)**2; best = np.full(lum.shape, np.inf); out = img.copy()
    for dy in (-r, r):
        for dx in (-r, r):
            v = np.roll(var, (dy, dx), (0, 1)); m = np.roll(mean, (dy, dx), (0, 1)); k = v < best; best[k] = v[k]; out[k] = m[k]
    return out[3*r:-3*r, 3*r:-3*r]


def ground(n, seed=4):
    """Dark umber, brushed on the slant, warmer in the upper left, as measured on the sheets."""
    rng = np.random.default_rng(seed); y, x = np.mgrid[0:n, 0:n] / n
    glow = np.clip(1 - np.hypot(x * .9, y) / .62, 0, 1)[..., None] ** 1.5; strokes = np.zeros((n, n))
    for size, gain in ((6, 1.), (14, .7), (40, .5)):
        g = np.asarray(Image.fromarray(rng.random((size, size * 2)).astype('f4')).resize((n * 2, n * 2), Image.BICUBIC).rotate(38, Image.BILINEAR).crop((n // 2, n // 2, n // 2 + n, n // 2 + n))); strokes += (g - .5) * gain * .6
    base = np.array([32, 18, 10.]) + glow * np.array([42, 23, 11.]); return base * (1 + strokes[..., None] * (.34 + .3 * glow))


if __name__ == '__main__':
    # the brush must leave a flat field alone and a border where it was
    flat = np.full((40, 40, 3), 50.); half = flat.copy(); half[:, 20:] = 200; assert np.allclose(brush(flat, 2), flat) and np.allclose(brush(half, 2), half)
    item = sys.argv[1]; src = Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / f'art/items/source/{item}.render.png'
    a = np.asarray(Image.open(src).convert('RGBA')).astype('f8'); n = a.shape[0]; alpha = a[..., 3:] / 255
    # dark matters come out duller than the sheets, whose lights reach 130 to 180: raise those, leave the rest
    lum = a[..., :3].mean(2); a[..., :3] *= np.clip(130 / np.percentile(lum[(a[..., 3] > 230) & (lum > 12)], 95), 1, 1.6)
    img = ground(n) * (1 - alpha) + a[..., :3] * alpha
    r = max(1, round(n / 420)); img = brush(img, r) * .7 + img * .3
    img += (img - blur(img, r * 2)) * .35; pic = Image.fromarray(np.clip(img, 0, 255).astype('u1'))
    if len(sys.argv) > 3: pic.save(sys.argv[3])
    else: pic.resize((256, 256), Image.LANCZOS).save(ROOT / f'apps/web/public/assets/illustrations/{item}.webp', quality=88)
