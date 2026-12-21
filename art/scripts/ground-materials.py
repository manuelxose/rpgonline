"""Cuts the ground material sheet (docs/art/ground/materials.png, 3 x 2 swatches) into tileable 512 px textures.
python art/scripts/ground-materials.py"""
import numpy as np
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
NAMES = ['grass', 'dirt', 'mud', 'rock', 'gravel', 'forest_floor']
OUT = ROOT / 'apps/web/public/assets/textures/ground'

def seamless(a):
    """The swatch fades into itself shifted by half its size toward its edges, so opposite edges match."""
    n = a.shape[0]
    t = np.abs(np.linspace(-1, 1, n))
    edge = np.clip((np.maximum(t[:, None], t[None, :]) - 0.6) / 0.4, 0, 1)
    edge = (edge * edge * (3 - 2 * edge))[..., None]
    return a * (1 - edge) + np.roll(a, (n // 2, n // 2), (0, 1)) * edge

sheet = Image.open(ROOT / 'docs/art/ground/materials.png').convert('RGB')
w, h = sheet.width // 3, sheet.height // 2
OUT.mkdir(parents=True, exist_ok=True)
for i, name in enumerate(NAMES):
    x, y, m = (i % 3) * w, (i // 3) * h, 12  # the margin drops the bleed between neighbouring swatches
    a = np.asarray(sheet.crop((x + m, y + m, x + w - m, y + h - m)), np.float32)
    out = Image.fromarray(seamless(a).clip(0, 255).astype(np.uint8)).resize((512, 512), Image.LANCZOS)
    assert out.size == (512, 512)
    out.save(OUT / f'{name}.webp', quality=88)
    print(name, np.asarray(out).mean(axis=(0, 1)).round())
