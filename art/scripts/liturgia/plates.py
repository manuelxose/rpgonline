"""Paints over the photographs of plates.mjs so that they sit beside the book's other plates.

    python -B art/scripts/liturgia/plates.py <dir with the photographs>   -> art/campaign/source/liturgia-*.png (then art/scripts/campaign_assets.py)
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[3]


def mean(a, r):
    """Box mean over a (2r+1) square, edges repeated."""
    p = np.pad(a, [(r + 1, r), (r + 1, r)] + [(0, 0)] * (a.ndim - 2), mode='edge').cumsum(0).cumsum(1)
    n = 2 * r + 1
    return (p[n:, n:] - p[:-n, n:] - p[n:, :-n] + p[:-n, :-n]) / n ** 2


def brush(a, r):
    """Kuwahara: each dab takes the colour of the calmest quarter around it, so masses flatten and edges stay cut."""
    m, light = mean(a, r), a.mean(2)
    var = mean(light ** 2, r) - mean(light, r) ** 2
    best, out = None, None
    for dy, dx in ((-r, -r), (-r, r), (r, -r), (r, r)):
        v, c = (np.roll(x, (dy, dx), (0, 1)) for x in (var, m))
        out = c if best is None else np.where((v < best)[..., None], c, out)
        best = v if best is None else np.minimum(best, v)
    return out


def paint(image, seed):
    a = np.asarray(image.convert('RGB'), float) / 255
    h, w, _ = a.shape
    rng = np.random.default_rng(seed)
    cloud = sum(np.asarray(Image.fromarray((rng.random((n, n)) * 255).astype('uint8')).resize((w, h), Image.BICUBIC), float) / 255 * k for n, k in ((4, .55), (9, .3), (21, .15)))
    dark = np.clip(1 - a.max(2) / .13, 0, 1)[..., None] * np.linspace(1, 0, h)[:, None, None] ** .6  # the cavern overhead is smoke lit from below, never black
    a = a + dark * cloud[..., None] * np.array([.17, .155, .19])
    a = np.clip(a * 1.12, 0, 1) ** .86
    a = .3 * a + .7 * brush(brush(np.pad(a, ((16, 16), (16, 16), (0, 0)), mode='reflect'), 4), 2)[16:-16, 16:-16]
    weave = np.asarray(Image.fromarray((rng.random((h // 2, w // 2)) * 255).astype('uint8')).resize((w, h), Image.BILINEAR).filter(ImageFilter.GaussianBlur(.7)), float)[..., None] / 255 - .5
    a = a + weave * .05
    y, x = np.mgrid[-1:1:h * 1j, -1:1:w * 1j]
    a = a * (1 - .38 * np.clip(np.hypot(x, y) - .55, 0, 1))[..., None]
    grey = a.mean(2, keepdims=True)
    return Image.fromarray((np.clip(grey + (a - grey) * .94, 0, 1) * 255).astype('uint8')).filter(ImageFilter.UnsharpMask(2, 70, 2))


if __name__ == '__main__':
    out = ROOT / 'art/campaign/source'
    out.mkdir(parents=True, exist_ok=True)
    for i, f in enumerate(sorted(Path(sys.argv[1]).glob('liturgia-*.png'))):
        big = paint(Image.open(f), i)
        big.resize((1086, 1448) if big.height > big.width else (1672, 941), Image.LANCZOS).save(out / f.name)
        print(f.name)
