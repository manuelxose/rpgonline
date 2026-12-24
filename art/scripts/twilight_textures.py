"""Web textures of the twilight look's walls and rooms (EnvironmentDef.look), from the paintings of art/rellegar/prompts.json. Its ground
and its leaves are modelled instead: valley_ground.py, twilight_forest.py.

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
for name in ('slab', 'cliff', 'ashlar'):
    f = SRC / f'{name}.png'
    if not f.exists():
        print('falta', name)
        continue
    im = Image.open(f).convert('RGB')
    s = min(im.size)
    a = np.asarray(im.crop(((im.width - s) // 2, (im.height - s) // 2, (im.width + s) // 2, (im.height + s) // 2)), np.float32)
    out = Image.fromarray(seamless(flat(a)).clip(0, 255).astype(np.uint8)).resize((1024, 1024), Image.LANCZOS)
    out.save(OUT / f'{name}.webp', quality=86)
    print(name, out.size, np.asarray(out).mean(axis=(0, 1)).round())
