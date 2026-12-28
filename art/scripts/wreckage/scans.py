"""Scanned materials of «De entre los restos»: Poly Haven, CC0 1.0 (https://polyhaven.com/license).

    python art/scripts/wreckage/scans.py [folder of scans]     # writes textures/wreckage: one family of stone, rock, earth and wood for the whole map

The scans (Diffuse, nor_gl and arm at 2K, a folder each) are those art/scripts/cruce/scans.py downloads to art/library/materials/scans; they are not committed.
"""
import concurrent.futures as cf, functools, os, shutil, subprocess, sys, tempfile
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]; HOME = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'art/library/materials/scans'; OUT = ROOT / 'apps/web/public/assets/textures/wreckage'
light = lambda s: np.where(s <= .04045, s / 12.92, ((s + .055) / 1.055) ** 2.4)
paint = lambda l: np.where(l <= .0031308, l * 12.92, 1.055 * np.clip(l, 1e-9, None) ** (1 / 2.4) - .055)

# scan, how grey it goes, its mean in light, contrast
WALLS = dict(rubble=('broken_wall', .40, (.190, .168, .140), 1.15), rock=('rock_face_03', .55, (.150, .132, .110), 1.35), flags=('monastery_stone_floor', .50, (.165, .143, .116), 1.2), planks=('weathered_brown_planks', .30, (.120, .086, .058), 1.2))
# the order of LAYERS in woodland/land.ts; the last, which no lair claws here, is the old paved road
SOIL = dict(mud_wet=('brown_mud_03', .10, (.072, .052, .034), 1.2), dirt_road=('rocky_trail', .20, (.150, .114, .076), 1.15), grass=('forrest_ground_01', .10, (.098, .110, .036), 1.2), moss=('mossy_rock', .05, (.088, .100, .036), 1.1),
            leaf_litter=('forrest_ground_01', .30, (.135, .088, .042), 1.2), pebbles=('rocky_trail', .45, (.150, .134, .112), 1.35), rock=('rock_face_03', .55, (.150, .132, .110), 1.35), road=('monastery_stone_floor', .50, (.165, .143, .116), 1.2))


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


def wall(name):
    """A wall's normals go whole, blue rebuilt: it is lit as any other material."""
    c, n = graded(*WALLS[name]); c.convert('RGB').save(OUT / f'{name}-c.webp', quality=78, method=5)
    q = np.asarray(n, np.float32)[..., :2] / 127.5 - 1; z = np.sqrt(np.clip(1 - (q ** 2).sum(-1), 0, 1)); Image.fromarray((np.dstack([q[..., 0], q[..., 1], z]) * 127.5 + 127.5).astype(np.uint8)).save(OUT / f'{name}-n.webp', quality=82, method=5)


def soil():
    ktx = Path(os.environ.get('KTX_SOFTWARE', Path.home() / '.local/KTX-Software')) / 'bin'; tmp = Path(tempfile.mkdtemp(prefix='soil-'))
    try:
        for name, v in SOIL.items(): c, n = graded(*v); c.save(tmp / f'{name}_c.png'); n.resize((512, 512), Image.LANCZOS).save(tmp / f'{name}_n.png')
        for out, tag, fmt, tf, enc in (('soil-colour', 'c', 'R8G8B8A8_SRGB', 'srgb', '--encode basis-lz --clevel 2 --qlevel 190'), ('soil-detail', 'n', 'R8G8B8A8_UNORM', 'linear', '--encode uastc --uastc-quality 1 --uastc-rdo --uastc-rdo-l 2.5 --zstd 19')):
            subprocess.run([str(ktx / 'ktx'), 'create', '--format', fmt, '--assign-tf', tf, '--layers', str(len(SOIL)), '--generate-mipmap', *enc.split(), '--threads', '8', *(str(tmp / f'{l}_{tag}.png') for l in SOIL), str(OUT / f'{out}.ktx2')], check=True, env={**os.environ, 'PATH': f'{ktx}{os.pathsep}{os.environ["PATH"]}'})
    finally: shutil.rmtree(tmp)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with cf.ThreadPoolExecutor(5) as ex: list(ex.map(wall, WALLS))
    soil()
    for f in sorted(OUT.iterdir()): print(f'  {f.name}: {f.stat().st_size / 1e3:.0f} KB')
