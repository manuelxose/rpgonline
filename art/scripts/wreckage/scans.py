"""Scanned materials of «De entre los restos»: Poly Haven, CC0 1.0 (https://polyhaven.com/license).

    python art/scripts/wreckage/scans.py [folder of scans]     # writes textures/wreckage: the turf, the moss and the rock of the gorge; the rest of it wears textures/caldera

The scans (Diffuse, nor_gl and arm at 2K, a folder each) are those art/scripts/cruce/scans.py downloads to art/library/materials/scans; they are not committed.
"""
import concurrent.futures as cf, functools, sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]; HOME = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'art/library/materials/scans'; OUT = ROOT / 'apps/web/public/assets/textures/wreckage'
light = lambda s: np.where(s <= .04045, s / 12.92, ((s + .055) / 1.055) ** 2.4)
paint = lambda l: np.where(l <= .0031308, l * 12.92, 1.055 * np.clip(l, 1e-9, None) ** (1 / 2.4) - .055)

# scan, how grey it goes, its mean in light, contrast
STUFF = dict(turf=('forrest_ground_01', .15, (.105, .105, .052), 1.2), moss=('mossy_rock', .10, (.082, .098, .040), 1.15), cliff=('rock_face_03', .60, (.135, .132, .128), 1.4))


@functools.cache
def maps(k):
    """Colour (in light), normal x and y, roughness and occlusion of a scan at 1K."""
    im = lambda m: np.asarray(Image.open(HOME / k / f'{m}.jpg').convert('RGB').resize((1024, 1024), Image.LANCZOS), np.float32) / 255
    c, g, a = im('Diffuse'), im('nor_gl') * 2 - 1, im('arm'); return light(c), g[..., 0], g[..., 1], a[..., 1], a[..., 0]


@functools.cache
def height(k):
    """The relief its normals come from, 0-1; swells wider than a sixth of the tile are left out."""
    n = 1024; _, x, y, *_ = maps(k); z = np.sqrt(np.clip(1 - x * x - y * y, .05, 1)); p, q = -x / z, y / z
    fy, fx = np.fft.fftfreq(n)[:, None], np.fft.rfftfreq(n)[None]; f2 = fx * fx + fy * fy; f2[0, 0] = 1
    h = np.fft.irfft2((np.fft.rfft2(p) * fx + np.fft.rfft2(q) * fy) / (2j * np.pi * f2) * (1 - np.exp(-2 * (np.pi * n * .16) ** 2 * f2)), s=(n, n))
    lo, hi = np.percentile(h, (1, 99)); return np.clip((h - lo) / (hi - lo), 0, 1)


def graded(k, grey, mean, contrast):
    """Colour + height, and normal.xy + roughness + occlusion."""
    c, x, y, r, a = maps(k); m = np.array(mean); l = c @ np.array((.25, .65, .10)); c = c + (l[..., None] - c) * grey; c = c * (m / c.mean((0, 1))); c = m * (np.clip(c, 1e-4, None) / m) ** contrast; c = c * m / c.mean((0, 1))
    eight = lambda *q: Image.fromarray((np.clip(np.dstack(q), 0, 1) * 255 + .5).astype(np.uint8)); return eight(paint(c), height(k)), eight(x * .5 + .5, y * .5 + .5, r, a)


def write(name):
    """As hewn() takes them (sculpted.ts): colour with its height, normal x and y with roughness and occlusion."""
    c, n = graded(*STUFF[name]); c.save(OUT / f'{name}-c.webp', quality=80, method=5, exact=True); n.save(OUT / f'{name}-n.webp', quality=84, method=5, exact=True)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with cf.ThreadPoolExecutor(3) as ex: list(ex.map(write, STUFF))
    for f in sorted(OUT.iterdir()): print(f'  {f.name}: {f.stat().st_size / 1e3:.0f} KB')
