"""Mends a baked bank: where a ray slipped past the edge of a stone and hit the inside of it, the normal looks inwards
and the colour is black, and the bake's margin smears that texel into a dash along the edge. Such texels take what
their nearest sound neighbour has; so do the gaps between islands, for the sake of the mipmaps.
  python art/scripts/masonry/mend.py stone wood      (mends the maps already saved; stones.py mends its own bakes)
"""
import numpy as np


def mend(normal, color, *maps, reach=64):
    """All H x W x C, 0..1. Returns them mended, and how many texels of stone were."""
    bad = normal[..., 2] < 0.45
    void = color.max(-1) < 0.05
    bad, void = ((m | np.roll(m, 1, 0) | np.roll(m, -1, 0) | np.roll(m, 1, 1) | np.roll(m, -1, 1)) for m in (bad, void))  # and their blurred rims
    count, out, bad = int((bad & ~void).sum()), [np.array(m) for m in (normal, color, *maps)], bad | void
    for _ in range(reach):
        if not bad.any(): break
        for axis, step in ((0, 1), (0, -1), (1, 1), (1, -1)):
            take = bad & ~np.roll(bad, step, axis)
            for m in out: m[take] = np.roll(m, step, axis)[take]
            bad = bad & ~take
    return out, count


if __name__ == '__main__':
    import sys
    from pathlib import Path
    from PIL import Image
    tex = Path(__file__).resolve().parents[3] / 'apps/web/public/assets/textures/masonry'
    for bank in sys.argv[1:]:
        names = [n for n in ('normal', 'color', 'dark', 'orm') if (tex / f'{bank}-{n}.webp').exists()]
        maps = [np.asarray(Image.open(tex / f'{bank}-{n}.webp').convert('RGB'), np.float32) / 255 for n in names]
        out, count = mend(*maps)
        for n, m in zip(names, out): Image.fromarray((m * 255 + 0.5).astype(np.uint8)).save(tex / f'{bank}-{n}.webp', quality=90 if n == 'normal' else 88, method=6)
        print(bank, count, 'texels mended')
