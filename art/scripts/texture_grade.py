"""Regrade an image-to-3D base colour toward the title painting (apps/web/public: title menu art).

Trellis and Tripo bake muted, greyed colour. grade() works on an sRGB float array (H, W, 3) in 0..1, so the same
code runs on a PIL image or on Blender pixels. Per hero, each zone pulls one hue family: it may move the hue
toward the painting's, and scale saturation and value. Near-grey pixels (steel, skin highlights) are left alone
by weighting every zone with the pixel's own saturation.
    python art/scripts/texture_grade.py <in.png> <hero> <out.png>   # preview outside Blender
"""
import numpy as np

# zone: (hue centre deg, half width deg, target hue deg or None, saturation gain, value lift, min saturation)
# value lift is a curve (v ** (1 / lift)): it opens dark cloth more than highlights.
GRADES = {
    'kael': dict(levels=(.02, .9), zones=[(0, 30, 358, 1.9, 1.3, .12),          # cape: crimson
                                          (35, 20, None, 1.3, 1.2, .12)]),     # leather, brass
    'sylra': dict(levels=(.02, .85), zones=[(90, 55, 108, 2.6, 1.6, .03),        # cloak: moss to forest green
                                            (20, 25, 18, 1.6, 1.3, .12)]),      # auburn hair, leather
    'eldric': dict(levels=(.02, .8), zones=[(228, 55, 226, 2.4, 2.4, .04),       # robes: navy to royal blue
                                            (42, 25, 44, 1.8, 1.5, .25)]),      # gold embroidery
    'maelis': dict(levels=(.04, .85), zones=[(40, 22, 44, 1.9, 1.25, .38)],      # gold trims only
                   whiten=.8),                                                # cream cloth toward white
}


def _rgb2hsv(c):
    mx, mn = c.max(-1), c.min(-1); d = mx - mn
    h = np.zeros_like(mx); r, g, b = c[..., 0], c[..., 1], c[..., 2]
    nz = d > 1e-6
    h = np.where(nz & (mx == r), ((g - b) / np.where(nz, d, 1)) % 6, h)
    h = np.where(nz & (mx == g), (b - r) / np.where(nz, d, 1) + 2, h)
    h = np.where(nz & (mx == b), (r - g) / np.where(nz, d, 1) + 4, h)
    return np.stack([h * 60 % 360, np.where(mx > 0, d / np.where(mx > 0, mx, 1), 0), mx], -1)


def _hsv2rgb(h, s, v):
    i = (h / 60).astype(int) % 6; f = h / 60 - np.floor(h / 60)
    p, q, t = v * (1 - s), v * (1 - s * f), v * (1 - s * (1 - f))
    out = [np.choose(i, ch) for ch in ((v, q, p, p, t, v), (t, v, v, q, p, p), (p, p, t, v, v, q))]
    return np.stack(out, -1)


def grade(c, hero):
    g = GRADES[hero]
    lo, hi = g['levels']
    c = np.clip((c - lo) / (hi - lo), 0, 1)
    h, s, v = np.moveaxis(_rgb2hsv(c), -1, 0)
    for centre, width, target, sg, vg, smin in g['zones']:
        dist = np.abs((h - centre + 180) % 360 - 180)
        w = np.clip(1 - dist / width, 0, 1) * np.clip((s - smin) / .12, 0, 1)  # greys stay grey
        if target is not None: h = (h + w * (((target - h + 180) % 360) - 180)) % 360
        s = s * (1 + w * (sg - 1)); v = v + w * (v ** (1 / vg) - v)
    rgb = _hsv2rgb(h, np.clip(s, 0, 1), np.clip(v, 0, 1))
    if g.get('whiten'):  # lift the light, low-saturation cloth toward white
        light = np.clip((v - .35) / .35, 0, 1) * np.clip(1 - s / .4, 0, 1)
        rgb += (1 - rgb) * (g['whiten'] * light)[..., None]
    return np.clip(rgb, 0, 1)


if __name__ == '__main__':
    import sys
    from PIL import Image
    src, hero, out = sys.argv[1:4]
    a = np.asarray(Image.open(src).convert('RGB'), np.float32) / 255
    Image.fromarray((grade(a, hero) * 255 + .5).astype(np.uint8)).save(out)
    assert grade(np.full((1, 1, 3), .5, np.float32), hero).std() < 1e-6, 'grey must stay neutral'
