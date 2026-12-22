"""After photo-hero-views.mjs: the left profile as the mirrored right one, the portraits cut from the front view over a dark ground,
and WebP copies of the views for the repository.   python -B art/scripts/photo-hero-finish.py <hero>"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[2]
# face = square box of the table portrait, bust = 3:4 box of the card art, both in pixels of the front view; dark and glow colour the ground
HEROES = {'dorrin': dict(face=(480, 60, 1310, 890), bust=(296, 40, 1496, 1640), dark=(26, 10, 6), glow=(120, 52, 14))}
# the heroes repainted as their own race: the teal ground of the roster's portraits; (face x0, y0, x1), (bust x0, y0, x1)
for hero, (fx, fy, fr), (bx, by, br) in (
        ('torvald', (627, 48, 1165), (418, 24, 1374)),
        ('nilo', (585, 30, 1207), (448, 24, 1344)),
        ('vesna', (627, 84, 1224), (466, 48, 1386)),
        ('runa', (669, 0, 1123), (538, 0, 1254)),
        ('aldous', (669, 0, 1123), (538, 0, 1254)),
        ('ingrith', (669, 0, 1123), (508, 0, 1284)),
        ('kerra', (657, 18, 1111), (508, 12, 1272)),
        ('sabeth', (645, 0, 1147), (478, 0, 1314)),
        ('inigo', (640, 76, 1156), (424, 60, 1370)),  # human, painted from a photo
        ('manveth', (660, 10, 1150), (480, 10, 1330)),  # human, painted from a photo
        ('martino', (648, 50, 1158), (400, 30, 1406)),  # human, painted from a photo
): HEROES[hero] = dict(face=(fx, fy, fr, fy + fr - fx), bust=(bx, by, br, 0), dark=(5, 20, 21), glow=(12, 78, 70))
HEROES['manveth']['pockets'] = [(1150, 1016), (600, 1115)]  # ground closed in between his arm and the coat
ONE_SIDED = {'torvald', 'aldous', 'nilo', 'vesna', 'kerra', 'inigo', 'manveth', 'martino'}  # bear head, shoulder guard, rope, hair, braid, sash, half-cape, chain of tags: a mirrored profile would lie
name = sys.argv[1]; cfg = HEROES[name]; D = ROOT / 'docs/art' / name / 'title'
if name not in ONE_SIDED: ImageOps.mirror(Image.open(D / f'{name}-right.png').convert('RGB')).save(D / f'{name}-left.png')
for v in ('front', 'left', 'back', 'right'):
    if (D / f'{name}-{v}.png').exists(): Image.open(D / f'{name}-{v}.png').convert('RGB').save(D / f'{name}-{v}.webp', quality=88)

if name == 'inigo':  # his hat ribbon, a quarter turn of it: hero_texture.py wraps it four times round the crown (Tripo smears it)
    w, h = 1200, 400; strip = Image.new('RGB', (w, h), (168, 12, 20)); d = ImageDraw.Draw(strip)
    d.rectangle((0, h * .2, w, h * .8), fill=(236, 172, 8))
    d.text((w / 2, h * .51), 'ESPAÑA', font=ImageFont.truetype('ariblk.ttf', 212), fill=(150, 6, 16), anchor='mm')
    weave = 1 + .05 * np.sin(np.arange(w) * 2 * np.pi / 6)[None, :, None] - .12 * np.abs(np.linspace(-1, 1, h))[:, None, None] ** 4
    Image.fromarray((np.asarray(strip) * weave).clip(0, 255).astype('uint8')).save(D / 'inigo-ribbon.png')

if name == 'martino':  # the broken circle on his cape, cut from the back view as a stamp: hero_texture.py puts it back (Tripo lost it)
    cx, cy, r = 907, 885, 235; crop = Image.open(D / f'{name}-back.png').convert('RGB').crop((cx - r, cy - r, cx + r, cy + r)); lum = np.asarray(crop.convert('L')).astype(float)
    gy, gx = np.mgrid[-r:r, -r:r]; ring = np.hypot(gx, gy); inked = np.clip((125 - lum) / 45, 0, 1) * ((ring > 120) & (ring < 222))
    Image.fromarray(np.dstack([np.asarray(crop), (inked * 255).astype('uint8')])).save(D / f'{name}-sigil.png')

img = Image.open(D / f'{name}-front.png').convert('RGB'); rgb = np.asarray(img).astype(float); flood = img.copy()
for seed in ((4, 4), *cfg.get('pockets', ())): ImageDraw.floodfill(flood, seed, (255, 0, 255), thresh=30)
bg = (np.asarray(flood) == (255, 0, 255)).all(2)
near = np.abs(rgb - rgb[4:40, 4:40].reshape(-1, 3).mean(0)).max(2) < 14  # grey caught between curls, only right beside the open ground (Ingrith's, Íñigo's and Martiño's steel is that same grey)
if name not in ('ingrith', 'inigo', 'martino'): bg |= near & (np.asarray(Image.fromarray(bg.astype('uint8') * 255).filter(ImageFilter.MaxFilter(41))) > 0)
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
