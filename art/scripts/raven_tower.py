"""La Torre del Cuervo seen from outside: a colossal tower of stepped rings on its own rock spire, beyond the board.

    pnpm blender art/scripts/raven_tower.py [--no-optimize] [--preview]

Procedural and deterministic. Writes:
  apps/web/public/assets/textures/tower/{ashlar,slate}-{color,normal,roughness}.webp   tileable, 4 x 4 cells (ashlar)
      and 2 x 2 cells (slate) per tile; numpy height fields (Blender has no Pillow), normals from the stones' shape only,
      grain, lichen, rain streaks and crevice grime in the colour (ashes-environments).
  apps/web/public/assets/models/environment/raven_tower.glb   LOD0 / LOD1 under one root, origin on the gate's threshold,
      the gate facing game -x (where the bridge comes in). render/art/sky-tower.ts places it.

Shape (game units = cells; axes x, up, z): seven rings stepping back from radius 10 to 3.1 over 50 cells, each with a
batter, a plinth course, pilasters at its sixteen corners, a tall arched window on every face (some lit), a cornice and a
crenellated parapet round the terrace the next ring leaves; eight buttress fins on the lowest two; a monumental gate with
columns and a forecourt where the bridge lands; on top a ring of pillars under a slate dome and a spire with a beacon.
The spire of rock under it is faceted and vertex-coloured like the islands' crags, sinking 45 cells into the haze.
"""
import math
import random
import subprocess
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix

ROOT = Path(__file__).resolve().parents[2]
TEX = ROOT / 'apps/web/public/assets/textures/tower'
OUT = ROOT / 'apps/web/public/assets/models/environment'

# ------------------------------------------------------------------ textures (numpy, tileable)

def tile_noise(n, px, py, seed):
    """Value noise over an n x n image that tiles, with px cells across and py cells down."""
    g = np.random.default_rng(seed).random((py, px)).astype(np.float32)
    def axis(period):
        t = np.arange(n) * period / n
        i0 = np.floor(t).astype(int)
        f = t - i0
        return i0 % period, (i0 + 1) % period, f * f * (3 - 2 * f)
    x0, x1, fx = axis(px)
    y0, y1, fy = axis(py)
    a, b, c, d = g[y0][:, x0], g[y0][:, x1], g[y1][:, x0], g[y1][:, x1]
    fx, fy = fx[None, :], fy[:, None]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def fbm(n, base, octaves, seed, aspect=1):
    out, amp, tot = np.zeros((n, n), np.float32), 1.0, 0.0
    for o in range(octaves):
        p = base * 2 ** o
        out += tile_noise(n, p * aspect, p, seed + o) * amp
        tot += amp
        amp *= 0.5
    return out / tot


def blur(a, r):
    for _ in range(r):
        a = (a + np.roll(a, 1, 0) + np.roll(a, -1, 0) + np.roll(a, 1, 1) + np.roll(a, -1, 1)) / 5
    return a


def normals(h, strength):
    """Tangent-space normals (OpenGL: +y up the image) from a height field; rows count from the image's bottom."""
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5 * strength
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5 * strength
    n = np.stack([-dx, -dy, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return n * 0.5 + 0.5


def save(name, rgb, data=False):
    n = rgb.shape[0]
    img = bpy.data.images.new(name, n, n, alpha=False)
    if data:
        img.colorspace_settings.name = 'Non-Color'
    px = np.ones((n, n, 4), np.float32)
    px[..., :3] = np.clip(rgb if rgb.ndim == 3 else rgb[..., None], 0, 1)
    img.pixels.foreach_set(px.ravel())
    path = TEX / f'{name}.webp'
    img.filepath_raw = str(path)
    img.file_format = 'WEBP'
    img.save()
    return path


def ashlar(n=1024, seed=7):
    """Pale granite in big courses: 8 courses per tile, blocks 0.8 to 1.6 cells long, worn shoulders, chips and cracks."""
    rng = np.random.default_rng(seed)
    courses, joint = 8, 5
    ch = n // courses
    h = np.zeros((n, n), np.float32)
    shoulder = np.zeros((n, n), np.float32)
    tone = np.zeros((n, n, 3), np.float32)
    edge_noise = fbm(n, 32, 3, seed + 1)
    yy, xx = np.mgrid[0:ch, 0:n]
    for c in range(courses):
        y0 = c * ch
        x = int(rng.integers(0, n))
        end = x + n
        while x < end:
            L = int(min(rng.integers(200, 420), end - x))
            if end - x - L < 120:  # no sliver at the course's end
                L = end - x
            cols = np.arange(x, x + L) % n
            rows = np.arange(y0, y0 + ch)
            # distance to the block's edge, ragged by noise: worn shoulders and chipped arrises
            lx = np.arange(L)[None, :].astype(np.float32)
            ly = np.arange(ch)[:, None].astype(np.float32)
            d = np.minimum(np.minimum(lx - joint / 2, L - 1 - joint / 2 - lx), np.minimum(ly - joint / 2, ch - 1 - joint / 2 - ly))
            d = d + (edge_noise[np.ix_(rows, cols)] - 0.5) * 9
            s = np.clip(d / 9.0, 0, 1) ** 0.55
            bulge = 0.08 * (1 - ((lx / L - 0.5) * 2) ** 2) * (1 - ((ly / ch - 0.5) * 2) ** 2) * rng.uniform(0.3, 1)
            tilt = (lx / L - 0.5) * rng.uniform(-0.05, 0.05) + (ly / ch - 0.5) * rng.uniform(-0.05, 0.05)
            block = (0.55 + 0.45 * s + (bulge + tilt) * s) * (s > 0)
            h[np.ix_(rows, cols)] = block
            shoulder[np.ix_(rows, cols)] = s
            v = rng.normal(1.0, 0.07)
            warm = rng.uniform(-0.03, 0.03)
            tone[np.ix_(rows, cols)] = np.array([0.60 + warm, 0.585, 0.55 - warm], np.float32) * v
            x += L
    # chips knocked out of the arrises, a few hairline cracks
    for _ in range(140):
        cy, cx, r = int(rng.integers(0, n)), int(rng.integers(0, n)), float(rng.uniform(3, 9))
        ys, xs = np.ogrid[-12:13, -12:13]
        m = (ys ** 2 + xs ** 2) < r * r
        rr, cc = (np.arange(cy - 12, cy + 13) % n)[:, None], (np.arange(cx - 12, cx + 13) % n)[None, :]
        sel = m & (shoulder[rr, cc] < 0.9)
        h[rr, cc] = np.where(sel, h[rr, cc] * 0.75, h[rr, cc])
    for _ in range(26):
        y, x = float(rng.integers(0, n)), float(rng.integers(0, n))
        a = rng.uniform(0, math.pi)
        for _k in range(int(rng.integers(20, 70))):
            a += rng.normal(0, 0.35)
            y, x = y + math.sin(a), x + math.cos(a)
            iy, ix = int(y) % n, int(x) % n
            if shoulder[iy, ix] > 0.5:
                h[iy, ix] -= 0.12
    fine = fbm(n, 64, 3, seed + 2)
    h = h + (fine - 0.5) * 0.06 * (shoulder > 0)
    # colour: per-block tone, granite speckle, lichen, rain streaks, grime in the joints and on the worn shoulders
    speck = tile_noise(n, 256, 256, seed + 3)
    col = tone * (0.9 + 0.2 * fbm(n, 16, 3, seed + 4))[..., None]
    col *= np.where(speck > 0.8, 0.78, 1.0)[..., None]
    col *= np.where(speck < 0.08, 1.12, 1.0)[..., None]
    lichen = np.clip((fbm(n, 4, 4, seed + 5) - 0.6) * 6, 0, 1) * (shoulder > 0.3)
    col = col * (1 - lichen[..., None] * 0.55) + np.array([0.5, 0.49, 0.33], np.float32) * lichen[..., None] * 0.55
    streak = np.clip((fbm(n, 4, 4, seed + 6, aspect=8) - 0.45) * 2.2, 0, 1)
    col *= (1 - streak * 0.22)[..., None]
    grime = 0.5 + 0.5 * shoulder
    col = col * grime[..., None]
    mortar = shoulder <= 0
    col[mortar] = np.array([0.15, 0.14, 0.13], np.float32)
    rough = np.clip(0.8 + (fine - 0.5) * 0.15 + lichen * 0.08 + mortar * 0.15, 0, 1)
    nrm = normals(blur(h, 3), 5.0)
    return col, nrm, rough


def slate(n=512, seed=17):
    """Slate shingles in rows, rounded at the foot, each a little tilted out of the roof, a few chipped."""
    rng = np.random.default_rng(seed)
    rows_n, w = 8, 64
    rh = n // rows_n
    h = np.zeros((n, n), np.float32)
    col = np.zeros((n, n, 3), np.float32)
    for r in range(rows_n):
        off = (w // 2) * (r % 2)
        for k in range(n // w):
            x0 = k * w + off
            lx = np.arange(w)[None, :].astype(np.float32)
            ly = np.arange(rh + 18)[:, None].astype(np.float32)  # each shingle hangs over the one below
            u = (lx - w / 2) / (w / 2 - 2)
            foot = 14 * (1 - np.sqrt(np.clip(1 - u ** 2, 0, 1)))  # rounded foot
            inside = (ly >= foot) & (np.abs(u) < 1)
            t = np.clip((ly - foot) / (rh + 18), 0, 1)
            hh = (1 - t) * 0.6 + 0.3
            rows = (np.arange(r * rh - 18, r * rh + rh) % n)
            cols = np.arange(x0, x0 + w) % n
            sub = h[np.ix_(rows, cols)]
            put = inside & (hh > sub)
            h[np.ix_(rows, cols)] = np.where(put, hh, sub)
            v = rng.normal(1, 0.1)
            c = np.array([0.23, 0.25, 0.28], np.float32) * v
            sc = col[np.ix_(rows, cols)]
            col[np.ix_(rows, cols)] = np.where(put[..., None], c * (0.75 + 0.25 * (1 - t))[..., None], sc)
    col *= (0.92 + 0.16 * fbm(n, 16, 3, seed + 1))[..., None]
    rough = np.clip(0.6 + fbm(n, 32, 2, seed + 2) * 0.25, 0, 1)
    return col, normals(blur(h, 1), 6.0), rough


def make_textures():
    TEX.mkdir(parents=True, exist_ok=True)
    paths = {}
    for name, fn in (('ashlar', ashlar), ('slate', slate)):
        c, nm, r = fn()
        paths[name] = (save(f'{name}-color', c), save(f'{name}-normal', nm, True), save(f'{name}-roughness', r, True))
        print(f'[tower] {name}: mean sRGB {c.reshape(-1, 3).mean(0).round(3)}')
    return paths

# ------------------------------------------------------------------ geometry (built in game axes, turned to Blender's at the end)

STONE, SLATE, VOID, GLOW, ROCK = range(5)


class Mesh:
    def __init__(self, seed):
        self.bm = bmesh.new()
        self.rnd = random.Random(seed)
        self.tint = []  # per face

    def face(self, pts, mat, tint=(1, 1, 1)):
        vs = [self.bm.verts.new(p) for p in pts]
        f = self.bm.faces.new(vs)
        f.material_index = mat
        f.smooth = False
        self.tint.append(tint)
        return f

    def prism(self, pts_bottom, pts_top, mat, caps=(False, False), tint=(1, 1, 1)):
        n = len(pts_bottom)
        for i in range(n):
            j = (i + 1) % n
            self.face([pts_bottom[i], pts_bottom[j], pts_top[j], pts_top[i]], mat, tint)
        if caps[0]:
            self.face(list(reversed(pts_bottom)), mat, tint)
        if caps[1]:
            self.face(pts_top, mat, tint)

    def ring(self, r0, r1, y0, y1, mat, sides=16, phase=0.0, caps=(False, True), tint=(1, 1, 1)):
        ang = [phase + i * 2 * math.pi / sides for i in range(sides)]
        b = [(r0 * math.cos(a), y0, r0 * math.sin(a)) for a in ang]
        t = [(r1 * math.cos(a), y1, r1 * math.sin(a)) for a in ang]
        # faces wound outward: bottom i -> i+1 goes counter-clockwise seen from above (+y)
        self.prism(list(reversed(b)), list(reversed(t)), mat, caps, tint)

    def annulus(self, r_in, r_out, y, mat, sides=16, phase=0.0, tint=(1, 1, 1)):
        for i in range(sides):
            a0, a1 = phase + i * 2 * math.pi / sides, phase + (i + 1) * 2 * math.pi / sides
            p = lambda r, a: (r * math.cos(a), y, r * math.sin(a))
            self.face([p(r_in, a0), p(r_in, a1), p(r_out, a1), p(r_out, a0)][::-1], mat, tint)

    def box(self, c, size, mat, yaw=0.0, tint=(1, 1, 1)):
        sx, sy, sz = (s / 2 for s in size)
        cy, sn = math.cos(yaw), math.sin(yaw)
        def p(x, y, z):
            return (c[0] + x * cy - z * sn, c[1] + y, c[2] + x * sn + z * cy)
        b = [p(-sx, -sy, -sz), p(sx, -sy, -sz), p(sx, -sy, sz), p(-sx, -sy, sz)]
        t = [p(-sx, sy, -sz), p(sx, sy, -sz), p(sx, sy, sz), p(-sx, sy, sz)]
        self.prism(b[::-1], t[::-1], mat, (True, True), tint)

    def cylinder(self, c, r0, r1, height, mat, sides=10, tint=(1, 1, 1)):
        ang = [i * 2 * math.pi / sides for i in range(sides)]
        b = [(c[0] + r0 * math.cos(a), c[1], c[2] + r0 * math.sin(a)) for a in ang]
        t = [(c[0] + r1 * math.cos(a), c[1] + height, c[2] + r1 * math.sin(a)) for a in ang]
        self.prism(b[::-1], t[::-1], mat, (True, True), tint)

    def arch_plane(self, centre, normal_yaw, width, rect_h, mat, segs=8, out=0.0, tint=(1, 1, 1)):
        """A flat arched opening (rectangle plus half circle) facing along yaw, its foot at centre."""
        r = width / 2
        cy, sn = math.cos(normal_yaw), math.sin(normal_yaw)
        tx, tz = -sn, cy  # across the opening
        def p(u, v):
            return (centre[0] + cy * out + tx * u, centre[1] + v, centre[2] + sn * out + tz * u)
        pts = [p(r, 0), p(r, rect_h)] + [p(r * math.cos(math.pi * k / segs), rect_h + r * math.sin(math.pi * k / segs)) for k in range(1, segs)] + [p(-r, rect_h), p(-r, 0)]
        self.face(pts, mat, tint)


TIERS = [(10.0, 7.0), (8.6, 8.0), (7.3, 8.0), (6.1, 7.5), (5.0, 7.0), (4.0, 6.5), (3.1, 6.0)]
SIDES = 16
PHASE = math.pi + math.pi / SIDES  # a face (not a corner) looks down game -x, where the gate is


def tower(m):
    rnd = m.rnd
    y = 0.0
    apo = lambda r: r * math.cos(math.pi / SIDES)
    face_yaw = [PHASE + math.pi / SIDES + i * 2 * math.pi / SIDES for i in range(SIDES)]  # outward direction of each face
    for ti, (r, h) in enumerate(TIERS):
        tint = tuple(1 - 0.03 * ti + rnd.uniform(-0.02, 0.02) for _ in range(3))
        m.ring(r * 1.035, r, y, y + h, STONE, SIDES, PHASE, caps=(False, False), tint=tint)
        m.ring(r * 1.07, r * 1.06, y, y + 0.6, STONE, SIDES, PHASE, caps=(False, True), tint=tint)  # plinth course
        nxt = TIERS[ti + 1][0] if ti + 1 < len(TIERS) else 0.0
        top = y + h
        # cornice, parapet with merlons, terrace floor
        m.ring(r * 1.06, r * 1.09, top - 0.45, top, STONE, SIDES, PHASE, caps=(True, False), tint=tint)
        m.annulus(max(nxt, 0.01), r * 1.09, top, STONE, SIDES, PHASE, tint)
        m.ring(r * 1.09, r * 1.09, top, top + 0.7, STONE, SIDES, PHASE, caps=(False, False), tint=tint)
        m.ring(r * 1.03, r * 1.03, top + 0.7, top, STONE, SIDES, PHASE, caps=(False, False), tint=tint)  # its inner face
        m.annulus(r * 1.03, r * 1.09, top + 0.7, STONE, SIDES, PHASE, tint)
        for k in range(SIDES * 2):
            a = PHASE + (k + 0.5) * math.pi / SIDES
            m.box((r * 1.06 * math.cos(a), top + 0.7 + 0.3, r * 1.06 * math.sin(a)), (0.32, 0.6, 0.45), STONE, -a, tint)
        # pilasters at the corners
        for k in range(SIDES):
            a = PHASE + k * 2 * math.pi / SIDES
            rr = r * 1.02 + 0.12
            m.box((rr * math.cos(a), y + h / 2, rr * math.sin(a)), (0.4, h - 0.9, 0.55), STONE, -a, tint)
        # a tall arched window on every face above the gate ring, some lit from inside
        if ti > 0:
            for k, a in enumerate(face_yaw):
                ap = apo(r * 1.02)
                c = (ap * math.cos(a), y + 1.4, ap * math.sin(a))
                w = min(1.1, 0.16 * r + 0.2)
                rect = h - 3.4 - w / 2
                lit = rnd.random() < 0.18
                m.arch_plane(c, a, w, rect, GLOW if lit else VOID, out=0.04)
                # surround: jambs, sill, voussoirs
                tx, tz = -math.sin(a), math.cos(a)
                for s in (-1, 1):
                    m.box((c[0] + math.cos(a) * 0.12 + tx * s * (w / 2 + 0.12), c[1] + rect / 2, c[2] + math.sin(a) * 0.12 + tz * s * (w / 2 + 0.12)), (0.22, rect, 0.24), STONE, -a + math.pi / 2, tint)
                m.box((c[0] + math.cos(a) * 0.16, c[1] - 0.08, c[2] + math.sin(a) * 0.16), (0.34, 0.16, w + 0.6), STONE, -a, tint)
                for v in range(7):
                    t = math.pi * v / 6
                    ox, oy = math.cos(t) * (w / 2 + 0.12), rect + math.sin(t) * (w / 2 + 0.12)
                    m.box((c[0] + math.cos(a) * 0.12 + tx * ox, c[1] + oy, c[2] + math.sin(a) * 0.12 + tz * ox), (0.24, 0.22, 0.24), STONE, -a, tint)
        y = top
    # buttress fins on the lowest two rings, clear of the gate
    for k in range(8):
        a = PHASE + math.pi / SIDES + math.pi / 8 + k * math.pi / 4
        ca, sa = math.cos(a), math.sin(a)
        tx, tz = -sa, ca
        prof = [(0, 0), (5.0, 0), (5.0, 1.4), (4.2, 2.2), (0.4, 14.5), (0, 14.5)]
        base_r = apo(10.0) - 0.3
        side = lambda s: [((base_r + d) * ca + tx * s, yy, (base_r + d) * sa + tz * s) for d, yy in prof]
        L, R = side(-0.55), side(0.55)
        n = len(prof)
        for i in range(n - 1):
            m.face([L[i], L[i + 1], R[i + 1], R[i]], STONE)
        m.face(L[::-1], STONE)
        m.face(R, STONE)
    # crown: pillars under a slate dome, a spire and its beacon
    ry = y + 0.7
    for k in range(8):
        a = k * math.pi / 4
        m.cylinder((2.1 * math.cos(a), ry, 2.1 * math.sin(a)), 0.2, 0.17, 3.2, STONE, 8)
    m.ring(2.6, 2.6, ry + 3.2, ry + 3.7, STONE, 16, 0, caps=(True, False))
    for k in range(6):  # the dome, in slate
        a0, a1 = math.pi / 2 * k / 6, math.pi / 2 * (k + 1) / 6
        m.ring(2.6 * math.cos(a0), 2.6 * math.cos(a1), ry + 3.7 + 2.4 * math.sin(a0), ry + 3.7 + 2.4 * math.sin(a1), SLATE, 16, 0, caps=(False, k == 5))
    sy = ry + 3.7 + 2.4
    m.ring(0.55, 0.05, sy - 0.1, sy + 7.5, SLATE, 8, 0, caps=(False, False))
    m.cylinder((0, sy + 2.2, 0), 0.75, 0.75, 0.25, STONE, 12)
    # beacon: an octahedron of light
    b = sy + 7.8
    top, bot = (0, b + 0.7, 0), (0, b - 0.7, 0)
    eq = [(0.45 * math.cos(k * math.pi / 2), b, 0.45 * math.sin(k * math.pi / 2)) for k in range(4)]
    for k in range(4):
        m.face([top, eq[(k + 1) % 4], eq[k]], GLOW)
        m.face([bot, eq[k], eq[(k + 1) % 4]], GLOW)
    return sy + 8.5


def gate(m):
    """The gate on the west face of the lowest ring, its columns, the forecourt where the bridge lands and two beacons."""
    ap = 10.0 * 1.035 * math.cos(math.pi / SIDES)
    x = -ap
    m.arch_plane((x, 0, 0), math.pi, 3.2, 3.6, VOID, segs=10, out=0.05)
    for v in range(13):
        t = math.pi * v / 12
        oz, oy = math.cos(t) * 1.95, 3.6 + math.sin(t) * 1.95
        m.box((x - 0.2, oy, oz), (0.5, 0.5, 0.42 if v != 6 else 0.6), STONE, 0)
    for s in (-1, 1):
        for k in range(8):
            m.box((x - 0.2, 0.25 + k * 0.45, s * 1.95), (0.5, 0.43, 0.6), STONE, 0)
        m.cylinder((x - 0.9, 0, s * 2.9), 0.6, 0.5, 6.4, STONE, 12)
        m.box((x - 0.9, 6.6, s * 2.9), (1.5, 0.4, 1.5), STONE, 0)
        m.box((x - 0.9, 0.3, s * 2.9), (1.5, 0.6, 1.5), STONE, 0)
    m.box((x - 0.8, 7.2, 0), (1.2, 0.9, 7.4), STONE, 0)  # the frieze over the columns
    # forecourt: a terrace in front of the gate where the bridge lands
    m.box((x - 2.4, -0.4, 0), (4.8, 0.8, 8.0), STONE, 0)
    for s in (-1, 1):
        m.box((x - 2.4, 0.35, s * 3.85), (4.8, 0.7, 0.3), STONE, 0)
        # tall beacon pillars at the forecourt's outer corners
        m.cylinder((x - 4.4, 0, s * 3.4), 0.45, 0.3, 5.0, STONE, 8)
        m.cylinder((x - 4.4, 5.0, s * 3.4), 0.55, 0.65, 0.4, STONE, 8)
        cy = 5.6
        m.face([(x - 4.4, cy + 0.6, s * 3.4), (x - 4.15, cy, s * 3.4 + 0.25), (x - 4.65, cy, s * 3.4 + 0.25)], GLOW)
        m.face([(x - 4.4, cy + 0.6, s * 3.4), (x - 4.65, cy, s * 3.4 - 0.25), (x - 4.15, cy, s * 3.4 - 0.25)], GLOW)


ROCKS = [(0.42, 0.41, 0.39), (0.36, 0.35, 0.33), (0.47, 0.45, 0.41), (0.33, 0.31, 0.29)]


def spire(m):
    """The rock the tower stands on: a ragged spike, wide under the tower, sinking 45 cells into the haze."""
    rnd = m.rnd
    rings, sides = 14, 22
    prev = None
    for i in range(rings + 1):
        t = i / rings
        yy = -0.05 - 45 * t ** 1.1
        r = 13.5 * (1 - t) ** 0.75 + 0.6
        pts = []
        for k in range(sides):
            a = k * 2 * math.pi / sides + rnd.uniform(-0.08, 0.08)
            rr = r * rnd.uniform(0.82, 1.12) if i else r * rnd.uniform(0.95, 1.08)
            pts.append((rr * math.cos(a), yy + rnd.uniform(-1.2, 1.2) * (i > 0), rr * math.sin(a)))
        if prev:
            for k in range(sides):
                j = (k + 1) % sides
                m.face([prev[k], prev[j], pts[j], pts[k]][::-1], ROCK, rnd.choice(ROCKS))
        else:
            m.face(pts, ROCK, ROCKS[0])
        prev = pts
    tip = (0, -48, 0)
    for k in range(sides):
        m.face([prev[k], tip, prev[(k + 1) % sides]][::-1], ROCK, rnd.choice(ROCKS))


# ------------------------------------------------------------------ materials, UVs, export

def material(name, paths, emissive=None, color=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    n, l = mat.node_tree.nodes, mat.node_tree.links
    bsdf = n['Principled BSDF']
    if paths:
        c, nm, r = (bpy.data.images.load(str(p)) for p in paths)
        nm.colorspace_settings.name = r.colorspace_settings.name = 'Non-Color'
        tc = n.new('ShaderNodeTexImage'); tc.image = c; l.new(tc.outputs['Color'], bsdf.inputs['Base Color'])
        tr = n.new('ShaderNodeTexImage'); tr.image = r
        sep = n.new('ShaderNodeSeparateColor'); l.new(tr.outputs['Color'], sep.inputs['Color']); l.new(sep.outputs['Green'], bsdf.inputs['Roughness'])
        tn = n.new('ShaderNodeTexImage'); tn.image = nm
        nmap = n.new('ShaderNodeNormalMap'); l.new(tn.outputs['Color'], nmap.inputs['Color']); l.new(nmap.outputs['Normal'], bsdf.inputs['Normal'])
    if color:
        bsdf.inputs['Base Color'].default_value = (*color, 1)
        bsdf.inputs['Roughness'].default_value = 0.9
    if emissive:
        bsdf.inputs['Emission Color'].default_value = (*emissive, 1)
        bsdf.inputs['Emission Strength'].default_value = 1.0
    return mat


def uv_and_colors(me, tints):
    uv = me.uv_layers.new(name='UVMap')
    col = me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
    for poly, tint in zip(me.polygons, tints):
        # game axes here: (x, y up, z); tile: ashlar 4 cells, slate 2
        nx, ny, nz = poly.normal
        k = 0.5 if poly.material_index == SLATE else 0.25
        tlen = math.hypot(nx, nz) or 1.0
        tx, tz = -nz / tlen, nx / tlen
        for li in poly.loop_indices:
            x, y, z = me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv = (x * k, z * k) if abs(ny) > 0.65 else ((x * tx + z * tz) * k, y * k)
            col.data[li].color = (*tint, 1)


def build(name, seed, paths):
    m = Mesh(seed)
    tower(m)
    gate(m)
    spire(m)
    me = bpy.data.meshes.new(name)
    m.bm.normal_update()
    m.bm.to_mesh(me)
    m.bm.free()
    uv_and_colors(me, m.tint)
    me.transform(Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1))))  # game (x, up, z) -> Blender (x, -z, up)
    mats = [material('tower_ashlar', paths['ashlar']), material('tower_slate', paths['slate']),
            material('tower_void', None, color=(0.012, 0.011, 0.012)),
            material('tower_glow', None, color=(0.9, 0.62, 0.32), emissive=(1.0, 0.62, 0.28)),
            material('tower_rock', None, color=(0.16, 0.15, 0.135))]  # linear: the islands' crag grey
    for mt in mats:
        me.materials.append(mt)
    ob = bpy.data.objects.new('LOD0', me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def lod1(src):
    ob = src.copy()
    ob.data = src.data.copy()
    ob.name = 'LOD1'
    bpy.context.scene.collection.objects.link(ob)
    mod = ob.modifiers.new('decimate', 'DECIMATE')
    mod.ratio = 0.45
    return ob


def export(root, kids):
    for o in bpy.context.scene.objects:
        o.select_set(o in kids or o == root)
    bpy.context.view_layer.objects.active = root
    path = OUT / 'raven_tower.glb'
    bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', use_selection=True, export_yup=True, export_apply=True,
                              export_tangents=False, export_cameras=False, export_lights=False, export_vertex_color='ACTIVE')
    if '--no-optimize' not in sys.argv:  # meshopt geometry + WebP textures: plain GLTFLoader, no KTX2 transcoder needed
        subprocess.run(['node', 'tools/optimize-glb.mjs', str(path), '--webp'], cwd=ROOT, check=True, capture_output=True)
    return path


def check(path):
    """Reimport: LOD nodes, textured materials, size; no asset otherwise."""
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    bpy.ops.import_scene.gltf(filepath=str(path))
    names = {o.name for o in bpy.data.objects}
    assert {'LOD0', 'LOD1', 'raven_tower'} <= names, names
    lod0 = bpy.data.objects['LOD0']
    tris = sum(len(p.vertices) - 2 for p in lod0.data.polygons)
    imgs = [i for i in bpy.data.images if i.size[0] > 0]
    assert len(imgs) >= 6, [i.name for i in imgs]
    xs = [v.co.x for v in lod0.data.vertices]
    print(f'[tower] {path.name}: LOD0 {tris} triangles, {len(imgs)} textures, {path.stat().st_size / 1024:.0f} KiB, width {max(xs) - min(xs):.1f} cells')


if __name__ == '__main__':
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    OUT.mkdir(parents=True, exist_ok=True)
    paths = make_textures()
    lod0 = build('raven_tower', 31, paths)
    low = lod1(lod0)
    root = bpy.data.objects.new('raven_tower', None)
    bpy.context.scene.collection.objects.link(root)
    lod0.parent = root
    low.parent = root
    check(export(root, [lod0, low]))
