"""Sculpting in numpy shared by the masonry kit: noise, knocked-off arrises, tooling, cracks, pits, painted sources."""
import math
from pathlib import Path

import bpy
import numpy as np

ROOT = Path(__file__).resolve().parents[3]
SRC = ROOT / 'art/rellegar/source'
TEXTURES = ROOT / 'apps/web/public/assets/textures/masonry'
BLENDS = ROOT / 'art/blender/masonry'


def smooth(e0, e1, v):
    t = np.clip((v - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


_LATTICE = np.random.default_rng(11).normal(size=4096).astype(np.float32)


def noise3(p, scale, seed=0):
    """Smooth value noise at points (n, 3), about unit amplitude."""
    q = p * scale + seed * 17.31
    i = np.floor(q).astype(np.int64)
    f = (q - i).astype(np.float32)
    f = f * f * (3 - 2 * f)
    def at(dx, dy, dz):
        h = (i[:, 0] + dx) * 73856093 ^ (i[:, 1] + dy) * 19349663 ^ (i[:, 2] + dz) * 83492791
        return _LATTICE[(h ^ (h >> 13)) & 4095]
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (f[:, 0] if dx else 1 - f[:, 0]) * (f[:, 1] if dy else 1 - f[:, 1]) * (f[:, 2] if dz else 1 - f[:, 2])
                out = out + w * at(dx, dy, dz)
    return out


def load_grey(name):
    """A painted height map as (h, w) 0..1, first row at the top."""
    img = bpy.data.images.load(str(SRC / f'{name}.png'), check_existing=True)
    w, h = img.size
    a = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(h, w, 4)[::-1, :, :3].mean(-1)


def sample(img, u, v):
    """Bilinear lookup, u to the right and v downward, both 0..1."""
    h, w = img.shape
    x, y = np.clip(u, 0, 1) * (w - 1), np.clip(v, 0, 1) * (h - 1)
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    x1, y1 = np.minimum(x0 + 1, w - 1), np.minimum(y0 + 1, h - 1)
    fx, fy = x - x0, y - y0
    return (img[y0, x0] * (1 - fx) + img[y0, x1] * fx) * (1 - fy) + (img[y1, x0] * (1 - fx) + img[y1, x1] * fx) * fy


def weather(p, n, size, rnd, chips=16, bite=0.03, wave=0.006, tool=70, pits=40, cracks=0):
    """Ages a dressed stone: `p` its vertices, `n` their normals, `size` its full extents (centred on the origin)."""
    s = np.array(size) / 2
    p = p + n * (noise3(p, 5, 1) * wave + noise3(p, 14, 2) * wave * 0.35)[:, None]
    # tooling: short strokes of a point chisel, a hand's breadth long, on every face
    for _ in range(tool):
        c = rnd.uniform(-1, 1, 3) * s
        k = rnd.integers(3)
        c[k] = s[k] * rnd.choice((-1, 1))
        a = rnd.normal(-0.9, 0.35)
        d = np.zeros(3)
        d[(k + 1) % 3], d[(k + 2) % 3] = math.cos(a), math.sin(a)
        r = p - c
        t = np.clip(r @ d, -0.035, 0.035)
        dist = np.linalg.norm(r - t[:, None] * d, axis=1)
        p = p - n * (smooth(0.008, 0.001, dist) * 0.0022)[:, None]
    for _ in range(pits):
        c = rnd.uniform(-1, 1, 3) * s
        k = rnd.integers(3)
        c[k] = s[k] * rnd.choice((-1, 1))
        r = rnd.uniform(0.004, 0.013)
        p = p - n * (smooth(r, r * 0.3, np.linalg.norm(p - c, axis=1)) * r * 0.6)[:, None]
    # flaws across a face
    for _ in range(cracks):
        k = 1
        a, b = rnd.uniform(-0.8, 0.8, 3) * s, rnd.uniform(-0.8, 0.8, 3) * s
        a[2], b[2] = s[2] * rnd.choice((-1, 1)), rnd.uniform(-0.3, 0.3) * s[2]
        a[k] = b[k] = 0
        q = p.copy(); q[:, k] = 0
        q[:, 0] += noise3(p, 16, 5) * 0.016; q[:, 2] += noise3(p, 16, 6) * 0.016
        d = b - a
        t = np.clip((q - a) @ d / (d @ d), 0, 1)
        dist = np.linalg.norm(q - a - t[:, None] * d, axis=1)
        p = p - n * (smooth(0.007, 0.001, dist) * 0.014 * (1 - t * 0.6))[:, None]
    # arrises and corners knocked off: planes that cut the box, with a rough break
    for i in range(chips):
        axes = rnd.permutation(3)[: (3 if rnd.random() < 0.4 else 2)]
        d = np.zeros(3)
        d[axes] = rnd.choice((-1, 1), len(axes)) * rnd.uniform(0.45, 1, len(axes))
        rest = [k for k in range(3) if k not in axes]
        d[rest] = rnd.normal(0, 0.3, len(rest))
        d /= np.linalg.norm(d)
        reach = np.abs(d) @ s
        depth = bite * rnd.uniform(0.25, 1) ** 1.5
        # a break is local: the plane bends back a hand away from where the blow fell
        c = np.sign(d) * s
        for k in rest: c[k] = rnd.uniform(-0.9, 0.9) * s[k]
        away = np.linalg.norm((p - c) * np.where(np.isin(np.arange(3), rest), 1, 0.4), axis=1)
        lim = reach - depth + away ** 2 * rnd.uniform(0.6, 2.2) + (noise3(p, 30, 20 + i) * 0.0035 + noise3(p, 9, 50 + i) * 0.006)
        over = np.maximum(p @ d - lim, 0)
        p = p - over[:, None] * d
    return p


# ------------------------------------------------------------------ Blender
def fresh(samples=8):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.world = bpy.data.worlds.new('World')
    sc.cycles.samples = samples
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('OPTIX', 'CUDA'):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            if any(d.type == kind for d in prefs.devices):
                for d in prefs.devices: d.use = d.type == kind
                sc.cycles.device = 'GPU'
                return kind
        except Exception as ex: print('GPU', kind, ex)
    return 'CPU'


def select(*objs, active=None):
    for o in bpy.context.view_layer.objects: o.select_set(False)
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = active or objs[0]


def coords(me, attr='co'):
    src = me.vertices if attr == 'co' else me.vertex_normals
    a = np.empty(len(src) * 3, np.float32)
    src.foreach_get(attr, a)
    return a.reshape(-1, 3).astype(np.float64)


def set_coords(me, p):
    me.vertices.foreach_set('co', np.asarray(p, np.float32).ravel())
    me.update()


def applied(ob):
    """Bakes an object's modifiers into its mesh."""
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    old = ob.data
    ob.modifiers.clear()
    ob.data = me
    bpy.data.meshes.remove(old)
    return ob


def image_array(img):
    w, h = img.size
    a = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(h, w, 4)


def save_webp(name, rgb, size=None, quality=90, folder=TEXTURES):
    """Writes (h, w, 3) 0..1 values, already in the space they are stored in, bottom row first, as WebP."""
    h, w = rgb.shape[:2]
    img = bpy.data.images.new('out', w, h, alpha=False)
    img.colorspace_settings.name = 'Non-Color'
    a = np.ones((h, w, 4), np.float32)
    a[..., :3] = np.clip(rgb, 0, 1)
    img.pixels.foreach_set(a.ravel())
    if size and size != w: img.scale(size, size)
    folder.mkdir(parents=True, exist_ok=True)
    img.filepath_raw = str(folder / f'{name}.webp')
    img.file_format = 'WEBP'
    img.save(quality=quality)
    bpy.data.images.remove(img)
