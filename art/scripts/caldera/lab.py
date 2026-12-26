"""Noise, cells and maps for the caldera's own materials and rock (system Python: numpy, numba, Pillow). Everything repeats with a whole
period when one is given, so that a texture has no seam. Used by materials.py, floors.py and rock.py."""
import math
from pathlib import Path

import numpy as np
from numba import njit, prange
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'apps/web/public/assets/textures/caldera'
F = np.float32


@njit(cache=True)
def h3(x, y, z, s):
    v = (x * 374761393 + y * 668265263 + z * 2147483647 + s * 1274126177) & 0xFFFFFFFF
    v = ((v ^ (v >> 13)) * 1274126177) & 0xFFFFFFFF
    v = ((v ^ (v >> 16)) * 2246822519) & 0xFFFFFFFF
    return ((v ^ (v >> 15)) & 0xFFFFFF) / 16777216.0


@njit(cache=True)
def _g(ix, iy, iz, s, fx, fy, fz):
    a = h3(ix, iy, iz, s) * 6.2831853; c = h3(ix, iy, iz, s + 77) * 2 - 1; r = math.sqrt(max(0., 1 - c * c))
    return (math.cos(a) * r * fx + math.sin(a) * r * fy + c * fz) * 1.55


@njit(cache=True)
def grad(x, y, z, s, p):
    """Gradient noise about 0, within one; it repeats every `p` in x and y (0: never)."""
    ix, iy, iz = int(math.floor(x)), int(math.floor(y)), int(math.floor(z)); fx, fy, fz = x - ix, y - iy, z - iz
    u, v, w = fx * fx * fx * (fx * (fx * 6 - 15) + 10), fy * fy * fy * (fy * (fy * 6 - 15) + 10), fz * fz * fz * (fz * (fz * 6 - 15) + 10)
    jx, jy = ix + 1, iy + 1
    if p > 0: ix %= p; iy %= p; jx %= p; jy %= p
    a = _g(ix, iy, iz, s, fx, fy, fz) * (1 - u) + _g(jx, iy, iz, s, fx - 1, fy, fz) * u
    b = _g(ix, jy, iz, s, fx, fy - 1, fz) * (1 - u) + _g(jx, jy, iz, s, fx - 1, fy - 1, fz) * u
    c = _g(ix, iy, iz + 1, s, fx, fy, fz - 1) * (1 - u) + _g(jx, iy, iz + 1, s, fx - 1, fy, fz - 1) * u
    d = _g(ix, jy, iz + 1, s, fx, fy - 1, fz - 1) * (1 - u) + _g(jx, jy, iz + 1, s, fx - 1, fy - 1, fz - 1) * u
    return (a * (1 - v) + b * v) * (1 - w) + (c * (1 - v) + d * v) * w


@njit(cache=True)
def fbm(x, y, z, s, p, octaves, ridged):
    t, a, n = 0., .5, 0.
    for o in range(octaves):
        g = grad(x, y, z, s + o * 13, p); t += (1 - 2 * abs(g) if ridged else g) * a; n += a; a *= .5; x *= 2; y *= 2; z = z * 2 + 5.3; p *= 2
    return t / n


@njit(cache=True)
def cells(x, y, s, p, loose):
    """Of the scattered points round here: distance to the border between the two nearest, to the nearest, and its number."""
    ix, iy = int(math.floor(x)), int(math.floor(y)); best, bx, by, who = 1e9, 0., 0., 0.
    for j in range(-2, 3):
        for i in range(-2, 3):
            cx, cy = ix + i, iy + j; mx, my = (cx % p, cy % p) if p > 0 else (cx, cy)
            qx, qy = cx + .5 + (h3(mx, my, 3, s) - .5) * loose - x, cy + .5 + (h3(mx, my, 9, s) - .5) * loose - y; d = qx * qx + qy * qy
            if d < best: best, bx, by, who = d, qx, qy, h3(mx, my, 21, s)
    edge = 1e9
    for j in range(-2, 3):
        for i in range(-2, 3):
            cx, cy = ix + i, iy + j; mx, my = (cx % p, cy % p) if p > 0 else (cx, cy)
            qx, qy = cx + .5 + (h3(mx, my, 3, s) - .5) * loose - x, cy + .5 + (h3(mx, my, 9, s) - .5) * loose - y
            dx, dy = qx - bx, qy - by; l = math.sqrt(dx * dx + dy * dy)
            if l > 1e-5: edge = min(edge, ((bx + qx) * dx + (by + qy) * dy) * .5 / l)
    return edge, math.sqrt(best), who


@njit(parallel=True, cache=True)
def field(n, m, per, s, octaves, ridged, warp, squash):
    """An n x m picture of fbm with `per` periods across, its domain bent by `warp` periods; `squash`: how much finer down than across."""
    out = np.empty((n, m), np.float32)
    for j in prange(n):
        for i in range(m):
            x, y = i / m * per, j / n * per * squash; k = int(per)
            if warp: x += warp * fbm(x, y, 3.1, s + 500, k, 4, False); y += warp * fbm(x, y, 9.7, s + 600, k, 4, False)
            out[j, i] = fbm(x, y, 1.7, s, k, octaves, ridged)
    return out


@njit(parallel=True, cache=True)
def plates(n, m, per, s, loose, warp, wf):
    """Three pictures: distance to the joints, to the middle, and a number for each plate."""
    e, d, w = np.empty((n, m), np.float32), np.empty((n, m), np.float32), np.empty((n, m), np.float32)
    for j in prange(n):
        for i in range(m):
            x, y = i / m * per, j / n * per; k = int(per)
            if warp: a = fbm(x * wf, y * wf, 2.2, s + 70, k * wf, 5, False) * warp; b = fbm(x * wf, y * wf, 8.8, s + 90, k * wf, 5, False) * warp; x += a; y += b
            e[j, i], d[j, i], w[j, i] = cells(x, y, s, k, loose)
    return e, d, w


def blur(a, r):
    fy, fx = np.fft.fftfreq(a.shape[0])[:, None], np.fft.rfftfreq(a.shape[1])[None]
    k = np.exp(-2 * (np.pi * r) ** 2 * (fx * fx + fy * fy)).astype(F)
    if a.ndim == 3: return np.stack([blur(a[..., i], r) for i in range(a.shape[2])], -1)
    return np.fft.irfft2(np.fft.rfft2(a) * k, s=a.shape).astype(F)


def step(a, b, v): t = np.clip((v - a) / (b - a), 0, 1); return (t * t * (3 - 2 * t)).astype(F)
def mix(a, b, k): return a + (np.asarray(b, F) - a) * (k[..., None] if np.ndim(k) == 2 and (np.ndim(a) == 3 or np.ndim(b) == 1) else k)
def hexa(s): return ((np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)], F) / 255 + .055) / 1.055) ** 2.4
def ramp(v, *stops):
    """Colour along stops (at, '#hex'), in light."""
    at = [s[0] for s in stops]; c = np.stack([hexa(s[1]) for s in stops]); return np.stack([np.interp(v, at, c[:, i]) for i in range(3)], -1).astype(F)


def buried(h, radii, gains):
    k = np.ones_like(h)
    for r, g in zip(radii, gains): k *= np.clip(1 - np.clip(blur(h, r) - h, 0, None) * g, .08, 1)
    return k


def proud(h, r, g): return np.clip((h - blur(h, r)) * g, 0, 1)


def slopes(h):
    """The normal's x and y, 0 to 1, of heights in pixels: x to the right, y down the picture."""
    dx, dy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .5; l = np.sqrt(dx * dx + dy * dy + 1); return -dx / l * .5 + .5, -dy / l * .5 + .5


def save(name, colour, h, rough, ao, extra=None, q=82):
    """Two pictures: `-c`, colour with its height or a mask in alpha; `-n`, slopes in red and green, roughness in blue, occlusion in alpha."""
    OUT.mkdir(parents=True, exist_ok=True)
    s = np.clip(colour, 0, 1); s = np.where(s < .0031308, s * 12.92, 1.055 * s ** (1 / 2.4) - .055); nx, ny = slopes(h)
    for tag, planes in (('c', [s[..., 0], s[..., 1], s[..., 2], extra if extra is not None else np.ones_like(h)]), ('n', [nx, ny, rough, ao])):
        im = Image.fromarray((np.clip(np.stack(planes, -1), 0, 1) * 255 + .5).astype(np.uint8), 'RGBA')
        if name not in ('basalt', 'lava', 'dressed', 'ashlar'): im = im.resize((im.width // 2, im.height // 2), Image.LANCZOS)  # what is seen in small pieces
        im.save(OUT / f'{name}-{tag}.webp', quality=q + (4 if tag == 'n' else 0), method=5, exact=True)
