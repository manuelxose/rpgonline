"""Web textures of the twilight look (EnvironmentDef.look), from the paintings of art/rellegar/prompts.json.

    ART_SET=rellegar node art/scripts/campaign-art.mjs   paints the originals (art/rellegar/source, not in git)
    python art/scripts/twilight_textures.py              makes them tile and writes assets/textures/twilight/*.webp
"""
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC, OUT = ROOT / 'art/rellegar/source', ROOT / 'apps/web/public/assets/textures/twilight'


def seamless(a):
    """Fades into itself shifted by half its size toward its edges, so opposite edges match."""
    n = a.shape[0]
    t = np.abs(np.linspace(-1, 1, n))
    edge = np.clip((np.maximum(t[:, None], t[None, :]) - 0.72) / 0.28, 0, 1)
    edge = (edge * edge * (3 - 2 * edge))[..., None]
    return a * (1 - edge) + np.roll(a, (n // 2, n // 2), (0, 1)) * edge


def flat(a):
    """Takes out the light that varies across the painting: it would show as a pattern once tiled."""
    small = Image.fromarray(a.clip(0, 255).astype(np.uint8)).resize((6, 6), Image.BOX).resize(a.shape[1::-1], Image.BICUBIC)
    low = np.asarray(small, np.float32)
    return a * (a.mean(axis=(0, 1)) / np.maximum(low, 8)) ** .8


OUT.mkdir(parents=True, exist_ok=True)
for name, size in [('grass', 1024), ('trail', 512), ('paving', 1024), ('slab', 1024), ('cliff', 1024), ('ashlar', 1024),
                   ('vault_floor', 1024), ('vault_wall', 1024), ('vault_top', 512)]:
    f = SRC / f'{name}.png'
    if not f.exists():
        print('falta', name)
        continue
    im = Image.open(f).convert('RGB')
    cool = np.array((0.78, 1.0, 1.06) if name in ('vault_floor', 'vault_wall') else (1, 1, 1), np.float32)  # shade under the ground is teal; its fires bring the warmth
    s = min(im.size)
    a = np.asarray(im.crop(((im.width - s) // 2, (im.height - s) // 2, (im.width + s) // 2, (im.height + s) // 2)), np.float32)
    out = Image.fromarray((seamless(flat(a)) * cool).clip(0, 255).astype(np.uint8)).resize((size, size), Image.LANCZOS)
    out.save(OUT / f'{name}.webp', quality=86)
    print(name, out.size, np.asarray(out).mean(axis=(0, 1)).round())

f = SRC / 'foliage.png'
if f.exists():
    im = Image.open(f).convert('RGBA')
    im = im.crop(im.getchannel('A').point(lambda v: 255 * (v > 40)).getbbox())
    S, bark = 1024, 102  # twilight_forest.py keeps the lowest tenth for the bark
    leaves = im.resize((S, S - bark), Image.LANCZOS)
    a = np.asarray(leaves, np.float32).copy()
    # colour runs on under the cut-out edge, so no mip level mixes in the empty background
    rgb, known = a[..., :3].copy(), a[..., 3] > 128
    for _ in range(40):
        for d in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            near = np.roll(known, d, (0, 1)) & ~known
            rgb[near] = np.roll(rgb, d, (0, 1))[near]
            known |= near
    rgb[~known] = (20, 60, 40)
    atlas = np.zeros((S, S, 4), np.uint8)
    atlas[:S - bark] = np.dstack([rgb, a[..., 3]]).clip(0, 255)
    wood = Image.open(ROOT / 'apps/web/public/assets/textures/tower/oak-color.webp').convert('RGB').resize((S, bark))
    atlas[S - bark:] = np.dstack([np.asarray(wood), np.full((bark, S), 255)])
    Image.fromarray(atlas).save(OUT / 'foliage.webp', quality=88, exact=True)
    print('foliage', atlas.shape, (OUT / 'foliage.webp').stat().st_size // 1024, 'KiB')
