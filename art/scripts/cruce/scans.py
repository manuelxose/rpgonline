"""Scanned materials and props of the Caladen crossing: Poly Haven, CC0 1.0 (https://polyhaven.com/license).

    python art/scripts/cruce/scans.py          # downloads what is missing (md5 checked) to art/library/materials/scans, which is not committed
    python art/scripts/cruce/scans.py pack [walls|soil]     # grades them for Caladen's night and writes textures/caladen (walls, wood, tiles) and its ground
"""
import concurrent.futures as cf, functools, hashlib, json, os, shutil, subprocess, sys, tempfile, urllib.request
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]; HOME = ROOT / 'art/library/materials/scans'
LEATHER = str(ROOT / 'art/library/materials/leather/brown-old-scuffed/Leather014_1K-JPG_{}.jpg')  # ambientCG, CC0: already in the library (art/scripts/library.py)
TEXTURES = 'medieval_blocks_03 castle_wall_slates broken_wall medieval_wall_01 rock_face_03 mossy_rock brown_mud_03 burned_ground_01 forrest_ground_01 rocky_trail weathered_brown_planks rough_wood grey_roof_tiles_02 monastery_stone_floor thatch_roof_angled'.split()
MODELS = 'rock_moss_set_01 rock_moss_set_02 boulder_01 namaqualand_cliff_02 fern_02 grass_medium_01 dead_tree_trunk_02 dry_branches_medium_01 wooden_barrels_01 wooden_lantern_01'.split()


def get(url): return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'asset-fetch/1.0'}), timeout=120).read()


def wanted(k):
    """(file, url, md5) of an asset: three maps at 2K for a texture, the glTF at 1K for a model."""
    f = json.loads(get(f'https://api.polyhaven.com/files/{k}'))
    if k in TEXTURES: return [(HOME / k / f'{m}.jpg', q['url'], q['md5']) for m in ('Diffuse', 'nor_gl', 'arm') for q in [f[m]['2k']['jpg']]]
    g = f['gltf']['1k']['gltf']
    return [(HOME / k / f'{k}.gltf', g['url'], g['md5'])] + [(HOME / k / n, q['url'], q['md5']) for n, q in g['include'].items()]


def fetch(job):
    to, url, md5 = job
    if not to.resolve().is_relative_to(HOME.resolve()) or not url.startswith('https://dl.polyhaven.org/'): raise RuntimeError(f'unexpected target {to} {url}')
    if to.exists() and hashlib.md5(to.read_bytes()).hexdigest() == md5: return 0
    data = get(url)
    if hashlib.md5(data).hexdigest() != md5: raise RuntimeError(f'{to.name}: md5 mismatch, download rejected')
    to.parent.mkdir(parents=True, exist_ok=True); to.write_bytes(data); return len(data)


# ---------------------------------------------------------------- what the game loads
OUT = ROOT / 'apps/web/public/assets/textures/caladen'
light = lambda s: np.where(s <= .04045, s / 12.92, ((s + .055) / 1.055) ** 2.4)
paint = lambda l: np.where(l <= .0031308, l * 12.92, 1.055 * np.clip(l, 1e-9, None) ** (1 / 2.4) - .055)


def blur(a, r):
    fy, fx = np.fft.fftfreq(a.shape[0])[:, None], np.fft.rfftfreq(a.shape[1])[None]; k = np.exp(-2 * (np.pi * r) ** 2 * (fx * fx + fy * fy)); return np.fft.irfft2(np.fft.rfft2(a) * k, s=a.shape)


def maps(k, n=1024, up=True):
    """Colour (in light), normal x and y, roughness and occlusion of a scan; `up`: v grows up the wall, as the game lays it."""
    im = lambda m: np.asarray(Image.open(LEATHER.format(dict(Diffuse='Color', nor_gl='NormalGL', arm='Roughness')[m]) if k == 'leather' else HOME / k / f'{m}.jpg').convert('RGB').resize((n, n), Image.LANCZOS), np.float32)[::-1 if up else 1] / 255
    c, g, a = im('Diffuse'), im('nor_gl') * 2 - 1, im('arm'); return light(c), g[..., 0], g[..., 1], a[..., 1], np.ones((n, n), np.float32) if k == 'leather' else a[..., 0]


@functools.cache
def height(k, wide=.16):
    """The relief the normals of a scan come from, in tiles, 1024 x 1024 with v up; swells wider than `wide` of a tile are left out."""
    n = 1024; _, x, y, *_ = maps(k); z = np.sqrt(np.clip(1 - x * x - y * y, .05, 1)); p, q = -x / z, -y / z; fy, fx = np.fft.fftfreq(n)[:, None] * 2j * np.pi, np.fft.rfftfreq(n)[None] * 2j * np.pi
    d = (fx * fx + fy * fy); d[0, 0] = 1; h = np.fft.irfft2((np.fft.rfft2(p) * fx + np.fft.rfft2(q) * fy) / d, s=(n, n)); h = h - blur(h, n * wide); return (h / n).astype(np.float32)


# scan, how grey it goes, its mean in light, contrast
WALLS = dict(blocks=('medieval_blocks_03', .72, (.150, .152, .152), 1.25), rubble=('castle_wall_slates', .55, (.148, .150, .146), 1.15), broken=('broken_wall', .45, (.140, .140, .142), 1.15), stone=('rock_face_03', .80, (.150, .150, .148), 1.35), lichen=('mossy_rock', .10, (.110, .120, .060), 1.1),
             plaster=('medieval_wall_01', .45, (.36, .31, .245), 1.1), wood=('rough_wood', .35, (.120, .104, .086), 1.35), tiles=('grey_roof_tiles_02', .1, (.080, .092, .112), 1.2), flags=('monastery_stone_floor', .72, (.120, .116, .108), 1.25),
             straw=('thatch_roof_angled', .25, (.165, .130, .078), 1.35), hide=('leather', .45, (.098, .080, .064), 1.5))
# the order of LAYERS in woodland/land.ts
SOIL = dict(mud_wet=('brown_mud_03', .30, (.060, .049, .039), 1.2), dirt_road=('rocky_trail', .45, (.105, .084, .064), 1.15), grass=('forrest_ground_01', .22, (.070, .080, .030), 1.2), moss=('mossy_rock', .05, (.085, .098, .034), 1.1),
            leaf_litter=('forrest_ground_01', .75, (.085, .072, .046), 1.1), pebbles=('rocky_trail', .7, (.120, .114, .106), 1.35), rock=('rock_face_03', .8, (.125, .124, .120), 1.35), clawed_soil=('burned_ground_01', .5, (.040, .034, .030), 1.2))


def graded(k, grey, mean, contrast, n, up):
    c, x, y, r, a = maps(k, n, up); l = c @ np.array((.25, .65, .10)); c = c + (l[..., None] - c) * grey; c = c * (np.array(mean) / c.mean((0, 1))); m = np.array(mean); c = m * (np.clip(c, 1e-4, None) / m) ** contrast; c *= m / c.mean((0, 1))
    h = height(k); h = h if up else h[::-1]; lo, hi = np.percentile(h, (1, 99)); h = np.clip((h - lo) / (hi - lo), 0, 1); h = np.asarray(Image.fromarray((h * 255).astype(np.uint8)).resize((n, n), Image.LANCZOS)) / 255
    eight = lambda *q: Image.fromarray((np.clip(np.dstack(q), 0, 1) * 255 + .5).astype(np.uint8), 'RGBA'); return eight(paint(c), h), eight(x * .5 + .5, y * .5 + .5, r, a)


def pack(what=None):
    OUT.mkdir(parents=True, exist_ok=True)
    def one(name):
        c, n = graded(*WALLS[name], 1024, True); c.save(OUT / f'{name}-c.webp', quality=70, alpha_quality=20, method=4, exact=True)
        if name != 'lichen': n.resize((768, 768), Image.LANCZOS).save(OUT / f'{name}-n.webp', quality=72, alpha_quality=20, method=4, exact=True)
    if what != 'soil':
        with cf.ThreadPoolExecutor(10) as ex: list(ex.map(one, WALLS))
    if what != 'walls': soil()
    for f in sorted(OUT.iterdir()): print(f'  {f.name}: {f.stat().st_size / 1e3:.0f} KB')


def soil():
    ktx = Path(os.environ.get('KTX_SOFTWARE', Path.home() / '.local/KTX-Software')) / 'bin'; tmp = Path(tempfile.mkdtemp(prefix='soil-'))
    try:
        for name, v in SOIL.items(): c, n = graded(*v, 1024, False); c.save(tmp / f'{name}_c.png'); n.resize((512, 512), Image.LANCZOS).save(tmp / f'{name}_n.png')
        for out, tag, fmt, enc in (('soil-colour', 'c', 'R8G8B8A8_SRGB', '--encode basis-lz --clevel 2 --qlevel 190'), ('soil-detail', 'n', 'R8G8B8A8_UNORM', '--encode uastc --uastc-quality 1 --uastc-rdo --uastc-rdo-l 2.5 --zstd 19')):
            subprocess.run([str(ktx / 'ktx'), 'create', '--format', fmt, '--assign-tf', 'srgb' if tag == 'c' else 'linear', '--layers', str(len(SOIL)), '--generate-mipmap', *enc.split(), '--threads', '8', *(str(tmp / f'{l}_{tag}.png') for l in SOIL), str(OUT / f'{out}.ktx2')], check=True, env={**os.environ, 'PATH': f'{ktx}{os.pathsep}{os.environ["PATH"]}'})
    finally: shutil.rmtree(tmp)


if __name__ == '__main__':
    if sys.argv[1:2] == ['pack']: pack(*sys.argv[2:3]); sys.exit()
    with cf.ThreadPoolExecutor(8) as ex:
        jobs = [j for q in ex.map(wanted, TEXTURES + MODELS) for j in q]; got = list(ex.map(fetch, jobs))
    print(f'{len(jobs)} files, {sum(got) / 1e6:.1f} MB downloaded')
