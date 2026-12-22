"""Repairs two of Silvia's generated views without paying for new ones: the left profile only turned the head (it becomes the
mirrored right one) and the back view left the cloak open. python -B art/scripts/silvia_views_fix.py (needs silvia-*.png)."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

D = Path(__file__).resolve().parents[2] / 'docs/art/silvia/title'
right = Image.open(D / 'silvia-right.png').convert('RGB')
ImageOps.mirror(right).save(D / 'silvia-left-fixed.png')

back = Image.open(D / 'silvia-back.png').convert('RGB')
W, H = back.size
k = W / 600
rgb = np.asarray(back).astype(float)
yy, xx = np.mgrid[0:H, 0:W] / k
# cloak between its two embroidered borders, from the shoulders to the hem (600x800 grid)
shape = Image.new('L', (W, H))
hem = [(438, 640), (400, 652), (350, 661), (300, 664), (250, 661), (200, 652), (163, 640)]
ImageDraw.Draw(shape).polygon([(x * k, y * k) for x, y in [(215, 170), (388, 170), (398, 300), (420, 480), *hem, (181, 480), (203, 300)]], fill=255)
inside = np.asarray(shape.filter(ImageFilter.GaussianBlur(k))) / 255
x = xx - 300
tips = 276 - 44 * (np.abs(x) / 95) ** 2 + 5 * np.sin(x * .55) + 3 * np.sin(x * 1.3 + 1)  # curls end in uneven tips
hair = np.clip((tips - yy) / 2 + .5, 0, 1)
t = np.clip((yy - 170) / 490, 0, 1)
u = (xx - 300) / (90 + 48 * t)  # folds fan out towards the hem
fold = .5 + .3 * np.cos(u * 11) + .2 * np.cos(u * 23 + 1)
teal = np.array([10., 52, 60]) + fold[..., None] * np.array([12., 58, 60])
teal *= (1.04 - .18 * t)[..., None]
band = np.interp(xx, [p[0] for p in hem[::-1]], [p[1] for p in hem[::-1]]) - yy
teal = np.where(((band > 3) & (band < 8))[..., None], np.array([150., 122, 70]), teal)
a = (inside * (1 - hair))[..., None]
Image.fromarray((rgb * (1 - a) + teal * a).clip(0, 255).astype('uint8')).save(D / 'silvia-back-fixed.png')
