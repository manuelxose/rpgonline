"""After photo-hero-views.mjs: the left profile as the mirrored right one, the portraits cut from the front view over a dark ground,
and WebP copies of the views for the repository.   python -B art/scripts/photo-hero-finish.py <hero>"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parents[2]
# face = square box of the table portrait, bust = 3:4 box of the card art, both in pixels of the front view; dark and glow colour the ground
HEROES = {'dorrin': dict(face=(480, 60, 1310, 890), bust=(296, 40, 1496, 1640), dark=(26, 10, 6), glow=(120, 52, 14))}
name = sys.argv[1]; cfg = HEROES[name]; D = ROOT / 'docs/art' / name / 'title'
ImageOps.mirror(Image.open(D / f'{name}-right.png').convert('RGB')).save(D / f'{name}-left.png')
for v in ('front', 'left', 'back', 'right'): Image.open(D / f'{name}-{v}.png').convert('RGB').save(D / f'{name}-{v}.webp', quality=88)

img = Image.open(D / f'{name}-front.png').convert('RGB'); rgb = np.asarray(img).astype(float); flood = img.copy()
ImageDraw.floodfill(flood, (4, 4), (255, 0, 255), thresh=30)
bg = (np.asarray(flood) == (255, 0, 255)).all(2)
near = np.abs(rgb - rgb[4:40, 4:40].reshape(-1, 3).mean(0)).max(2) < 14  # grey caught between curls, only right beside the open ground
bg |= near & (np.asarray(Image.fromarray(bg.astype('uint8') * 255).filter(ImageFilter.MaxFilter(41))) > 0)
a = np.asarray(Image.fromarray(bg.astype('uint8') * 255).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(1.2)))[..., None] / 255.
cloud = np.asarray(Image.fromarray(np.random.default_rng(3).integers(0, 255, (9, 7)).astype('uint8')).resize(img.size, Image.BICUBIC)) / 255.
ground = np.array(cfg['dark'], float) + cloud[..., None] * np.array(cfg['glow'], float)
lit = Image.fromarray((rgb * (1 - a) + ground * a).clip(0, 255).astype('uint8'))
like = lambda p: Image.open(ROOT / p.format('torvald')).size  # same sizes as the other heroes' files
PUB = 'apps/web/public/'
for path, box in ((PUB + 'art/hero-{}.webp', cfg['face']), (PUB + 'assets/illustrations/who-{}.webp', cfg['bust']),
                  (PUB + 'assets/campaign/who-{}.webp', cfg['bust']), (PUB + 'assets/campaign/who-{}.sm.webp', cfg['bust'])):
    size = like(path); x0, y0, x1, y1 = box; h = (x1 - x0) * size[1] / size[0]
    lit.crop((x0, y0, x1, round(y0 + h))).resize(size, Image.LANCZOS).save(ROOT / path.format(name), quality=90); print(path.format(name), size)
