"""Silvia's portraits (lobby, table, book) cut from her front view, over a dark sea-green ground like the other heroes'.
python -B art/scripts/silvia_portrait.py (needs docs/art/silvia/title/silvia-front.png)"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
img = Image.open(ROOT / 'docs/art/silvia/title/silvia-front.png').convert('RGB')
flood = img.copy()
ImageDraw.floodfill(flood, (4, 4), (255, 0, 255), thresh=26)
f = np.asarray(flood)
rgb = np.asarray(img).astype(float)
grey = rgb[4:40, 4:40].reshape(-1, 3).mean(0)
yy, xx = np.mgrid[0:rgb.shape[0], 0:rgb.shape[1]]
near = (np.abs(rgb - grey).max(2) < 22) & (yy < 760) & (np.abs(xx - 896) > np.where(yy < 200, 0, np.where(yy < 515, 150, 272)))  # gaps between the curls, never the eyes or the tattoos
bg = ((f == (255, 0, 255)).all(2) | near).astype('uint8') * 255
a = np.asarray(Image.fromarray(bg).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(1.2)))[..., None] / 255.
rng = np.random.default_rng(3)
cloud = np.asarray(Image.fromarray(rng.integers(0, 255, (9, 7)).astype('uint8')).resize(img.size, Image.BICUBIC)) / 255.
ground = np.array([6., 24, 30]) + cloud[..., None] * np.array([8., 66, 70])
lit = Image.fromarray((rgb * (1 - a) + ground * a).clip(0, 255).astype('uint8'))


def save(path, box, size):
    lit.crop(box).resize(size, Image.LANCZOS).save(path, quality=90)


save(ROOT / 'apps/web/public/art/hero-4.webp', (546, 40, 1246, 740), (627, 627))
source = ROOT / 'art/campaign/source'; source.mkdir(parents=True, exist_ok=True)
lit.crop((346, 30, 1446, 1497)).resize((1152, 1536), Image.LANCZOS).save(source / 'who-silvia.png')  # campaign_assets.py makes the web files
