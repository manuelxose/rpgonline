"""The water of the great falls, simulated once and baked: public/assets/textures/fortress/cascade.webp (tiles both ways).

    pnpm blender art/scripts/waterfall_bake.py

120 000 parcels of water in the frame that falls with them: turbulence shakes them apart, surface tension draws them into
threads, gravity stretches the threads. R: torn threads (late in the fall), G: the unbroken sheet (at the lip), B: loose drops.
The game scrolls it by time of flight, so it speeds up and stretches as real water does, without simulating anything.
"""
from pathlib import Path
import bpy
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'apps/web/public/assets/textures/fortress/cascade.webp'
N, r = 512, np.random.default_rng(7)
fx = np.fft.fftfreq(N)[None, :]; fy = np.fft.fftfreq(N)[:, None]


def blur(a, su, sv):
    return np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * (np.pi ** 2) * ((fx * su) ** 2 + (fy * sv) ** 2))).real


def field(su, sv):
    a = blur(r.standard_normal((N, N)), su, sv); return a / a.std()


def splat(p):
    i = (p * N).astype(int) % N
    return np.bincount(i[:, 1] * N + i[:, 0], minlength=N * N).reshape(N, N).astype(float)


def norm(a, lo=2, hi=99.6):
    a0, a1 = np.percentile(a, [lo, hi]); return np.clip((a - a0) / (a1 - a0), 0, 1)


p = r.random((120000, 2)); early = None
for step in range(26):
    d = blur(splat(p), 4, 15); d /= d.mean()
    i = (p * N).astype(int) % N; at = (i[:, 1], i[:, 0])
    pull = (np.roll(d, -1, 1) - np.roll(d, 1, 1))[at]            # tension: towards the thicker water beside it
    p[:, 0] += np.clip(pull, -.12, .12) * .0026 + field(9, 34)[at] * .0016 + r.standard_normal(len(p)) * .0006
    p[:, 1] += field(9, 16)[at] * .0040
    p %= 1
    if step == 5: early = blur(splat(p), 3, 26)
late = np.sqrt(np.maximum(blur(splat(p), 1.2, 7), 0)) * (.72 + .28 * norm(field(16, 34)))
loose = p[r.random(len(p)) < .02] + r.standard_normal((1, 2)) * .01
drops = blur(splat(loose % 1), 1.1, 2.6)
rgb = np.stack([norm(late) ** .8, norm(early), norm(drops, 60, 99.7), np.ones((N, N))], -1)
print('threads', rgb[..., 0].mean(), rgb[..., 0].std())
assert .1 < rgb[..., 0].mean() < .7 and rgb[..., 0].std() > .12, 'the threads did not form'

img = bpy.data.images.new('cascade', N, N, alpha=False); img.colorspace_settings.name = 'Non-Color'
img.pixels.foreach_set(rgb.astype(np.float32).ravel())
s = bpy.context.scene.render.image_settings; s.file_format = 'WEBP'; s.quality = 86; s.color_mode = 'RGB'
bpy.context.scene.view_settings.view_transform = 'Raw'
img.save_render(str(OUT), scene=bpy.context.scene)
print('CASCADE', OUT.stat().st_size, 'bytes', rgb.reshape(-1, 4).mean(0).round(2))
