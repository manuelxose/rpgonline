"""One sheet for what is woven, bound or painted on boards: carpet, book spines, shields and tapestry, from art/rellegar/source.

    python art/scripts/masonry/cloth.py

Also finds where each painted book begins and ends (books.json, read by pieces.py).
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
SRC, OUT = ROOT / 'art/rellegar/source', ROOT / 'apps/web/public/assets/textures/masonry'
PLACES = {'src_carpet': (0, 0, 1024, 683), 'src_spines': (1024, 0, 1024, 683), 'src_shields': (0, 683, 1024, 683), 'src_tapestry': (1024, 683, 768, 1024)}
sheet = Image.new('RGB', (2048, 2048), (30, 24, 20))
for name, (x, y, w, h) in PLACES.items():
    im = Image.open(SRC / f'{name}.png').convert('RGB')
    if name == 'src_shields':  # black ground: the wood's own dark runs on under the rim
        a = np.asarray(im, np.float32); im = Image.fromarray(np.maximum(a, (14, 11, 9)).astype(np.uint8))
    sheet.paste(im.resize((w, h), Image.LANCZOS), (x, y))
OUT.mkdir(parents=True, exist_ok=True)
sheet.save(OUT / 'cloth.webp', quality=86)
Image.open(SRC / 'src_darkstone.png').convert('RGB').resize((1024, 1024), Image.LANCZOS).save(OUT / 'rock.webp', quality=84)  # the living rock round the halls

a = np.asarray(Image.open(SRC / 'src_spines.png').convert('L'), np.float32) / 255
H, W = a.shape
rows, dark = [], a.mean(1) < 0.07
edges = np.flatnonzero(np.diff(np.r_[1, dark, 1]))
bands = [(p, q) for p, q in zip(edges[::2], edges[1::2]) if q - p > H * 0.2]
for y0, y1 in bands:
    c = np.percentile(a[y0 + 20:y1 - 20], 80, axis=0); cuts = [0]
    for x in range(8, W - 8):
        if c[x] == c[x - 8:x + 9].min() and c[x] < 0.16 and x - cuts[-1] > W * 0.018: cuts.append(x)
    cuts.append(W)
    rows.append(dict(v=[round(1 - y1 / H, 4), round(1 - y0 / H, 4)], u=[[round((p + 2) / W, 4), round((q - 2) / W, 4)] for p, q in zip(cuts, cuts[1:]) if q - p > W * 0.02]))
s = np.asarray(Image.open(SRC / 'src_shields.png').convert('L'))
print([len(r['u']) for r in rows], 'books; shields', s.shape)
(Path(__file__).parent / 'books.json').write_text(json.dumps(rows))
