"""La Torre del Cuervo seen from outside: a colossal tower of stepped rings on its own rock spire, beyond the board.

    pnpm blender art/scripts/raven_tower.py [--no-optimize] [--preview]

Procedural and deterministic. Writes:
  apps/web/public/assets/textures/tower/{ashlar,slate,oak}-{color,normal,roughness}.webp   tileable, 4 x 4 cells (ashlar)
      and 2 x 2 cells (slate) per tile; numpy height fields (Blender has no Pillow), normals from the stones' shape only,
      grain, lichen, rain streaks and crevice grime in the colour (ashes-environments).
  apps/web/public/assets/models/environment/raven_tower.glb   LOD0 / LOD1 under one root, origin at the tower centre,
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
    """Weathered courses, with chipped corners, fissures and moss rooted in the joints."""
    rng = np.random.default_rng(seed)
    courses, joint = 8, 5
    ch = n // courses
    h = np.zeros((n, n), np.float32)
    shoulder = np.zeros((n, n), np.float32)
    tone = np.zeros((n, n, 3), np.float32)
    edge_noise = fbm(n, 32, 3, seed + 1)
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
            d += (edge_noise[np.ix_(rows, cols)] - 0.5) * 21
            # Diagonal spalls expose the mortar beneath broken corners.
            for u, v in ((lx, ly), (L - lx, ly), (lx, ch - ly), (L - lx, ch - ly)):
                if rng.random() < .44:
                    d = np.minimum(d, (u + v * rng.uniform(.55, 1.6) - rng.uniform(10, 44)) * .7)
            s = np.clip(d / 14.0, 0, 1) ** 0.65
            bulge = 0.08 * (1 - ((lx / L - 0.5) * 2) ** 2) * (1 - ((ly / ch - 0.5) * 2) ** 2) * rng.uniform(0.3, 1)
            tilt = (lx / L - 0.5) * rng.uniform(-0.05, 0.05) + (ly / ch - 0.5) * rng.uniform(-0.05, 0.05)
            block = (0.55 + 0.45 * s + (bulge + tilt) * s) * (s > 0)
            h[np.ix_(rows, cols)] = block
            shoulder[np.ix_(rows, cols)] = s
            v = rng.normal(.89, .095)
            warm = rng.uniform(-0.03, 0.03)
            tone[np.ix_(rows, cols)] = np.array([0.60 + warm, 0.585, 0.55 - warm], np.float32) * v
            x += L
    # Branch from the beds into the blocks. Bake the fault into colour too so it survives mipmapping.
    cracks = np.zeros_like(h)
    def fault(x, y, angle, steps, width):
        for i in range(steps):
            a = angle + rng.normal(0, .48)
            angle += rng.normal(0, .10)
            for _ in range(7):
                x, y = x + math.cos(a), y + math.sin(a)
                cracks[int(y) % n, int(x) % n] = width * (1 - .75 * i / steps)
            if i == steps // 3 and width > 1:
                fault(x, y, a + rng.choice([-1, 1]) * .94, steps // 2, .8)
    for _ in range(24):
        fault(rng.uniform(0, n), rng.integers(courses) * ch, rng.uniform(.52, 2.62), int(rng.integers(12, 34)), 1.8)
    cracks = np.clip(blur(cracks, 8) * 5, 0, 1)
    h *= 1 - .48 * cracks
    fine = fbm(n, 64, 3, seed + 2)
    h = h + (fine - 0.5) * 0.06 * (shoulder > 0)
    # colour: per-block tone, granite speckle, lichen, rain streaks, grime in the joints and on the worn shoulders
    speck = tile_noise(n, 256, 256, seed + 3)
    col = tone * (0.9 + 0.2 * fbm(n, 16, 3, seed + 4))[..., None]
    col *= np.where(speck > 0.8, 0.78, 1.0)[..., None]
    col *= np.where(speck < 0.08, 1.12, 1.0)[..., None]
    damp = fbm(n, 4, 5, seed + 5) + .36 * (fine - .5) + .22 * (1 - shoulder)
    moss = np.clip((damp - .59) * 9, 0, 1)
    streak = np.clip((fbm(n, 4, 4, seed + 6, aspect=8) - 0.45) * 2.2, 0, 1)
    col *= (1 - streak * .38)[..., None]
    # Side light catches chipped shoulders even at the tactical camera distance.
    relief = np.clip(blur(h, 2) - np.roll(blur(h, 6), (4, -3), (0, 1)), -.45, .45)
    col *= ((.55 + .45 * shoulder) * (1 - .72 * cracks) * (1 + relief * .65))[..., None]
    mortar = shoulder <= 0
    col[mortar] = np.array([0.15, 0.14, 0.13], np.float32)
    growth = np.array([.30, .345, .155]) * (.46 + fine * .76 + .31 * speck)[..., None]
    col = col * (1 - moss[..., None] * .9) + growth * moss[..., None] * .9
    h += moss * (.16 + fine * .22)
    rough = np.clip(.81 + (fine - .5) * .15 + moss * .15 + mortar * .12, 0, 1)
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


def oak():
    n = 256
    fibres = fbm(n, 5, 4, 176, aspect=12)
    wave = np.arange(n)[None, :] / n * 36 + fbm(n, 2, 4, 47, aspect=4) * 2
    grain = .5 + .5 * np.cos(wave * math.tau)
    tone = .44 + .91 * fibres + .22 * grain
    color = np.array([.50, .305, .163]) * tone[..., None]
    return color, normals(.28 * fibres + .06 * grain, 3), .84 - .16 * grain


def make_textures():
    TEX.mkdir(parents=True, exist_ok=True)
    paths = {}
    for name, fn in (('ashlar', ashlar), ('slate', slate), ('oak', oak)):
        c, nm, r = fn()
        paths[name] = (save(f'{name}-color', c), save(f'{name}-normal', nm, True), save(f'{name}-roughness', r, True))
        print(f'[tower] {name}: mean sRGB {c.reshape(-1, 3).mean(0).round(3)}')
    return paths

# ------------------------------------------------------------------ geometry (built in game axes, turned to Blender's at the end)

STONE, SLATE, VOID, GLOW, ROCK, GROUND, OAK, BRASS = range(8)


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

    def ring(self, r0, r1, y0, y1, mat, sides=16, phase=0.0, caps=(False, True), tint=(1, 1, 1), open_west=False):
        ang = [phase + i * 2 * math.pi / sides for i in range(sides)]
        b = [(r0 * math.cos(a), y0, r0 * math.sin(a)) for a in ang]
        t = [(r1 * math.cos(a), y1, r1 * math.sin(a)) for a in ang]
        # faces wound outward: bottom i -> i+1 goes counter-clockwise seen from above (+y)
        if open_west:
            # PHASE puts the threshold between the final and first vertices.
            for i in range(sides - 1):
                self.face([b[i + 1], b[i], t[i], t[i + 1]], mat, tint)
                if caps[1]:
                    inner = lambda p: (p[0] * .94, p[1], p[2] * .94)
                    self.face([t[i + 1], t[i], inner(t[i]), inner(t[i + 1])], mat, tint)
            return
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


RIM_SIDES = 30
_r = random.Random(5)
RIM = [20.5 * _r.uniform(0.93, 1.06) for _ in range(RIM_SIDES)]  # the rock's top edge, shared by the spire and the turf
CAUSEWAY = 21.6  # from the tower's centre to the causeway's end at the rim, where the bridge lands (sky-tower.ts FORECOURT)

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
        m.ring(r * 1.035, r, y, y + h, STONE, SIDES, PHASE, caps=(False, False), tint=tint, open_west=ti == 0)
        m.ring(r * 1.07, r * 1.06, y, y + 0.6, STONE, SIDES, PHASE, caps=(False, True), tint=tint, open_west=ti == 0)  # plinth course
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
            wear = (k * 17 + ti * 13) % 31
            if wear < 2:
                continue
            height = .6 if wear > 7 else .11 + .045 * wear
            m.box((r * 1.06 * math.cos(a), top + .7 + height / 2, r * 1.06 * math.sin(a)), (.32, height, .45), STONE, -a, tint)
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
        a = math.pi + math.pi / 8 + k * math.pi / 4  # two either side of the gate (at pi), none in front of it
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


def hanging_ivy(m, rnd, x, y, z, length, side):
    """Leafy runners over a lip. Side 0 faces the bridge, the other two face the gorge."""
    for j in range(5):
        run = length * rnd.uniform(.38, 1)
        for i in range(int(run / .065) + 1):
            u = (j - 2) * .115 + .065 * math.sin(i * .6 + j)
            v = y - i * .065
            out = .05 + rnd.random() * .08
            px, pz = (x, z + side * out) if side else (x - out, z)
            def leaf(a, b, d):
                return (px + u + a, v + b, pz + side * d) if side else (px - d, v + b, pz + u + a)
            w = rnd.uniform(.055, .125) * (1 - .38 * i * .065 / run)
            tilt = w * (-1 if i % 2 else 1)
            shade = rnd.choice(((.24, .33, .10), (.39, .46, .14), (.28, .38, .13), (.46, .50, .20)))
            pts = [leaf(0, .04, 0), leaf(-w, 0, .035), leaf(tilt, -1.55 * w, .075), leaf(w, 0, .035)]
            m.face(pts, GROUND, shade)
            m.face(pts[::-1], GROUND, shade)


def tuft(m, rnd, x, y, z, size):
    """A rosette of bent blades, darker at the centre, rooted in the joint."""
    for i in range(9):
        a = i * 2.4 + rnd.uniform(-.2, .2)
        dx, dz = math.cos(a), math.sin(a)
        h = size * rnd.uniform(.54, 1.14)
        w = h * .13
        leaf = [(x, y, z), (x + .27*h*dx + w*dz, y + .53*h, z + .27*h*dz - w*dx),
                (x + .77*h*dx, y + .74*h, z + .77*h*dz),
                (x + .27*h*dx - w*dz, y + .53*h, z + .27*h*dz + w*dx)]
        tint = rnd.choice(((.24, .32, .105), (.43, .47, .16), (.34, .38, .13), (.30, .34, .14)))
        m.face(leaf, GROUND, tint)
        m.face(leaf[::-1], GROUND, tint)


def portal(m, x):
    """West opening, with a vaulted passage and a pair of inward-opening oak doors."""
    # The first ring omits the whole west face. Close the spandrels above the vault.
    back = x + 3.2
    m.box((back, 2.7, 0), (.1, 5.5, 4.4), VOID)
    m.box((x + 1.6, -.12, 0), (3.3, .24, 4.2), STONE)
    for s in (-1, 1):
        m.box((x + 1.6, 1.8, s * 1.83), (3.2, 3.6, .46), STONE)
        for k in range(8):
            m.box((x - .1, .225 + k * .45, s * 1.93), (.54, .438, .66), STONE)
    def arc(depth, angle, radius):
        return (x + depth, 3.6 + radius * math.sin(angle), radius * math.cos(angle))
    for i in range(15):
        a, b = math.pi * i / 15, math.pi * (i + 1) / 15
        m.face([arc(0, a, 1.6), arc(0, b, 1.6), arc(3.2, b, 1.6), arc(3.2, a, 1.6)], STONE)
        def wedge(depth):
            r = 2.39 if i == 7 else 2.24
            return [arc(depth, a + .004, 1.59), arc(depth, a + .004, r),
                    arc(depth, b - .004, r), arc(depth, b - .004, 1.59)][::-1]
        m.prism(wedge(-.52 if i == 7 else -.38), wedge(.32), STONE, (True, True))
        m.face([arc(.28, a, 1.6), arc(.28, b, 1.6),
                (x + .28, 7, 1.6 * math.cos(b)), (x + .28, 7, 1.6 * math.cos(a))][::-1], STONE)
    for s in (-1, 1):
        m.box((x + .39, 5.3, s * 1.83), (.32, 3.4, .46), STONE)
        # Exposed nail heads, forged straps and bronze ring pulls follow the leaf.
        angle = s * math.radians(49)
        def point(u, y, d=0):
            return (x + .13 + u * s * math.sin(angle) - d * math.cos(angle), y,
                    s * (1.55 - u * math.cos(angle)) - d * math.sin(angle))
        for j in range(6):
            u = (j + .5) * .255
            h = 3.55 + math.sqrt(1.55 ** 2 - (1.55 - u) ** 2)
            m.box(point(u, h / 2 + .03), (.14, h, .248), OAK, angle)
        for u, h in ((.09, 3.9), (1.43, 5.02)):
            m.box(point(u, h / 2, .08), (.06, h, .13), VOID, angle)
        for y in (.44, 2.42, 3.72):
            m.box(point(.76, y, .115), (.08, .17, 1.51), VOID, angle)
            for u in (.105, .52, .98, 1.42):
                m.box(point(u, y, .17), (.05, .07, .07), BRASS, angle)
        m.box(point(1.14, 1.61, .09), (.09, .43, .32), VOID, angle)
        m.box(point(1.14, 1.72, .17), (.17, .13, .13), BRASS, angle)
        loop = [point(1.14 + .165 * math.sin(i * math.tau / 12), 1.56 + .165 * math.cos(i * math.tau / 12), .24) for i in range(12)]
        for i in range(12):
            cylinder_axis(m, loop[i - 1], loop[i], .035, BRASS, 6)
        # Caged amber lanterns on the outer jambs.
        z = s * 1.93
        m.box((x - .57, 2.14, z), (.31, .49, .31), GLOW)
        for y in (1.86, 2.42):
            m.box((x - .54, y, z), (.48, .09, .46), VOID)
        for dz in (-.16, .16):
            m.box((x - .74, 2.14, z + dz), (.045, .5, .045), VOID)
    for i in range(5):
        m.box((x + 1.52 + i * .34, .1 * i, 0), (.35, .2, 2.94), STONE)


def gate(m):
    """The gate on the west face of the lowest ring, its columns, the forecourt where the bridge lands and two beacons."""
    ap = 10.0 * 1.035 * math.cos(math.pi / SIDES)
    wear = random.Random(127)
    x = -ap
    portal(m, x)
    for s in (-1, 1):
        m.cylinder((x - 0.9, 0, s * 2.9), 0.6, 0.5, 6.4, STONE, 12)
        m.box((x - 0.9, 6.6, s * 2.9), (1.5, 0.4, 1.5), STONE, 0)
        m.box((x - 0.9, 0.3, s * 2.9), (1.5, 0.6, 1.5), STONE, 0)
        hanging_ivy(m, wear, x - 1.65, 6.8, s * 2.85, 2.1, 0)
        for i in range(8):
            tuft(m, wear, x - wear.uniform(1.7, 3.8), .01, s * wear.uniform(1.53, 2.48), wear.uniform(.21, .53))
    m.box((x - 0.8, 7.2, 0), (1.2, 0.9, 7.4), STONE, 0)  # the frieze over the columns
    for z, length in ((-3.1, 2.4), (-2.5, 1.3), (.85, .72), (2.9, 1.65)):
        hanging_ivy(m, wear, x - 1.4, 7.65, z, length, 0)
    # causeway from the forecourt out to the rock's rim, where the bridge lands, between broken columns
    m.box((-(CAUSEWAY + 14.9) / 2, -0.45, 0), (CAUSEWAY - 14.9 + 0.2, 0.9, 4.2), STONE, 0)
    for s in (-1, 1):
        for i in range(10):
            if i == (3 if s > 0 else 7):
                continue
            height = wear.uniform(.09, .18) if i % 4 == 2 else wear.uniform(.26, .33)
            m.box((-15.235 - i * .67, height / 2, s * 2), (.65, height, .26), STONE, wear.uniform(-.06, .06))
        for lip in (-20.9, -18.7, -16.3):
            hanging_ivy(m, wear, lip + wear.uniform(-.25, .25), .31, s * 2.13, wear.uniform(.85, 1.85), s)
        hanging_ivy(m, wear, -21.7, .03, s * 1.48, 1.2, 0)
        # Loose stones and grass stay beyond the three walkable lanes (1.5 / SCALE).
        for _ in range(28):
            px, pz = wear.uniform(-21.46, -15.0), s * wear.uniform(1.25, 1.84)
            size = wear.uniform(.045, .18)
            m.box((px, size * .26, pz), (size * 1.34, size * .63, size), STONE, wear.uniform(0, math.pi), (.76, .73, .66))
            if wear.random() < .72:
                tuft(m, wear, px, .005, pz, wear.uniform(.16, .40))
    for k, column_x in enumerate((-16.5, -18.4, -20.3)):
        for s in (-1, 1):
            h = (4.2, 1.3, 3.0, 0.7, 4.2, 2.1)[k * 2 + (s > 0)]
            m.box((column_x, 0.2, s * 1.65), (0.75, 0.4, 0.75), STONE, 0)
            if h > 4:
                m.cylinder((column_x, .4, s * 1.65), .28, .25, h, STONE, 10)
                m.box((column_x, h + .55, s * 1.65), (.7, .3, .7), STONE, 0)
                hanging_ivy(m, wear, column_x - .35, h + .70, s * 1.65, 1.38, 0)
            else:
                # Broken column drums end on a chipped slant.
                angles = [-i * math.tau / 10 for i in range(10)]
                bottom = [(column_x + .28 * math.cos(a), .4, s * 1.65 + .28 * math.sin(a)) for a in angles]
                crown = [(column_x + .25 * math.cos(a), .4 + h + .18 * math.sin(a) - wear.random() * .15,
                          s * 1.65 + .25 * math.sin(a)) for a in angles]
                m.prism(bottom, crown, STONE, (False, True), (.78, .76, .69))
    # forecourt: a terrace in front of the gate
    assert abs(x - 4.8 + 14.9) < 0.15, 'Forecourt must meet the inner end of the causeway'
    m.box((x - 2.4, -0.4, 0), (4.8, 0.8, 8.0), STONE, 0)
    for s in (-1, 1):
        m.box((x - 2.4, 0.35, s * 3.85), (4.8, 0.7, 0.3), STONE, 0)
        hanging_ivy(m, wear, x - 4.8, .03, s * 2.7, 1.16, 0)
        hanging_ivy(m, wear, x - 2.4, .71, s * 4, 1.52, s)
        # tall beacon pillars at the forecourt's outer corners
        m.cylinder((x - 4.4, 0, s * 3.4), 0.45, 0.3, 5.0, STONE, 8)
        m.cylinder((x - 4.4, 5.0, s * 3.4), 0.55, 0.65, 0.4, STONE, 8)
        # A blackened brazier with embers held behind the rim.
        m.cylinder((x - 4.4, 5.4, s * 3.4), .31, .49, .24, VOID, 10)
        coals = random.Random(72 + s)
        for i in range(22):
            a, r = i * 2.4, .36 * math.sqrt(i / 22)
            m.box((x - 4.4 + r * math.cos(a), 5.74 - r * .26, s * 3.4 + r * math.sin(a)),
                  (.17, coals.uniform(.09, .18), .12), VOID if i % 3 else GLOW, a)
        for i in range(9):
            a = math.tau * i / 9
            m.box((x - 4.4 + .44 * math.cos(a), 5.71, s * 3.4 + .44 * math.sin(a)), (.09, .22, .09), VOID, a)
        hanging_ivy(m, wear, x - 4.95, 5.39, s * 3.4, 1.27, 0)


ROCKS = [(0.42, 0.41, 0.39), (0.36, 0.35, 0.33), (0.47, 0.45, 0.41), (0.33, 0.31, 0.29)]


def spire(m):
    """The rock the tower stands on: a ragged spike, wide under the tower, sinking 45 cells into the haze."""
    rnd = m.rnd
    rings, sides = 14, RIM_SIDES
    prev = None
    for i in range(rings + 1):
        t = i / rings
        yy = -0.05 - 45 * t ** 1.1
        r = 20.5 * (1 - t) ** 0.8 + 0.6
        pts = []
        for k in range(sides):
            a = k * 2 * math.pi / sides + (rnd.uniform(-0.08, 0.08) if i else 0)
            rr = r * rnd.uniform(0.82, 1.12) if i else RIM[k]
            pts.append((rr * math.cos(a), yy + rnd.uniform(-1.2, 1.2) * (i > 0) - 0.5 * (i == 0), rr * math.sin(a)))
        if prev:
            for k in range(sides):
                j = (k + 1) % sides
                m.face([prev[k], prev[j], pts[j], pts[k]][::-1], ROCK, rnd.choice(ROCKS))
        else:
            pass  # the top is grounds()' turf
        prev = pts
    tip = (0, -48, 0)
    for k in range(sides):
        m.face([prev[k], tip, prev[(k + 1) % sides]][::-1], ROCK, rnd.choice(ROCKS))


TURF = [(0.33, 0.35, 0.22), (0.30, 0.32, 0.2), (0.36, 0.36, 0.25), (0.40, 0.37, 0.28)]
DIRT = (0.42, 0.38, 0.31)


def cylinder_axis(m, p0, p1, r, mat, sides=10):
    """A column lying from p0 to p1."""
    ax = [p1[i] - p0[i] for i in range(3)]
    L = math.sqrt(sum(c * c for c in ax))
    u = [c / L for c in ax]
    ref = (0, 1, 0) if abs(u[1]) < 0.9 else (1, 0, 0)
    v = [u[1] * ref[2] - u[2] * ref[1], u[2] * ref[0] - u[0] * ref[2], u[0] * ref[1] - u[1] * ref[0]]
    n = math.sqrt(sum(c * c for c in v)); v = [c / n for c in v]
    w = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    ring = lambda p: [tuple(p[i] + r * (math.cos(a) * v[i] + math.sin(a) * w[i]) for i in range(3)) for a in (k * 2 * math.pi / sides for k in range(sides))]
    b, t = ring(p0), ring(p1)
    m.prism(b, t, mat, (True, True))


def rubble(m, x, z, y, spread, count):
    rnd = m.rnd
    for _ in range(count):
        s = rnd.uniform(0.25, 0.7)
        m.box((x + rnd.uniform(-spread, spread), y + s * 0.3, z + rnd.uniform(-spread, spread)), (s * rnd.uniform(1, 1.8), s * 0.7, s), STONE, rnd.uniform(0, math.pi))


def ruined_house(m, cx, cz, yaw, w, d):
    """Four low walls of a roofless house, broken down to stubs here and there, a doorway, rubble inside."""
    rnd = m.rnd
    ca, sa = math.cos(yaw), math.sin(yaw)
    loc = lambda x, z: (cx + x * ca - z * sa, cz + x * sa + z * ca)
    for side in range(4):
        L = w if side % 2 == 0 else d
        for k in range(int(L / 0.9)):
            t = -L / 2 + 0.45 + k * 0.9
            if side == 0 and abs(t) < 0.6:
                continue  # the doorway
            h = max(0.3, rnd.choice((2.4, 2.2, 1.8, 1.2, 0.6)) - abs(t) * 0.15)
            x, z = ((t, -d / 2), (w / 2, t), (-t, d / 2), (-w / 2, -t))[side]
            px, pz = loc(x, z)
            m.box((px, h / 2 - 0.3, pz), (0.92, h + 0.3, 0.4) if side % 2 == 0 else (0.4, h + 0.3, 0.92), STONE, -yaw)
    px, pz = loc(0, 0)
    rubble(m, px, pz, -0.2, min(w, d) * 0.3, 6)


def stump_tower(m, cx, cz, r, h):
    """A round tower broken off: its wall jagged at the top, blocks fallen at its foot."""
    rnd = m.rnd
    n = 14
    for k in range(n):
        a0, a1 = k * 2 * math.pi / n, (k + 1) * 2 * math.pi / n
        top = h * rnd.uniform(0.35, 1.0)
        for rr, sgn in ((r, 1), (r - 0.55, -1)):
            p = lambda a, y: (cx + rr * math.cos(a), y, cz + rr * math.sin(a))
            f = [p(a0, -0.4), p(a1, -0.4), p(a1, top), p(a0, top)]
            m.face(f[::-1] if sgn > 0 else f, STONE)
        m.face([(cx + r * math.cos(a0), top, cz + r * math.sin(a0)), (cx + r * math.cos(a1), top, cz + r * math.sin(a1)),
                (cx + (r - 0.55) * math.cos(a1), top, cz + (r - 0.55) * math.sin(a1)), (cx + (r - 0.55) * math.cos(a0), top, cz + (r - 0.55) * math.sin(a0))][::-1], STONE)
    rubble(m, cx + r * 1.2, cz, -0.2, 1.0, 7)


def grounds(m):
    """The rock's top round the tower: turf over it, a ruined curtain wall near the rim broken through where the
    causeway runs, roofless houses and a broken tower between the buttresses, rubble, a fallen column and scrub."""
    rnd = m.rnd
    # turf: rings from the tower's foot to the rim, dipping toward it, dirt along the causeway
    radii = [10.6, 13.0, 15.5, 18.0, None]
    rings = []
    for ri, rr in enumerate(radii):
        ring = []
        for k in range(RIM_SIDES):
            a = k * 2 * math.pi / RIM_SIDES
            r = RIM[k] if rr is None else min(rr, RIM[k] - 0.6)
            y = -0.08 - 0.12 * ri + (rnd.uniform(-0.12, 0.08) if 0 < ri < len(radii) - 1 else 0)
            ring.append((r * math.cos(a), y, r * math.sin(a)))  # the rim (-0.56) meets the spire's top ring
        rings.append(ring)
    for ri in range(len(rings) - 1):
        for k in range(RIM_SIDES):
            j = (k + 1) % RIM_SIDES
            a = (k + 0.5) * 2 * math.pi / RIM_SIDES
            path = abs(math.sin(a)) < 0.2 and math.cos(a) < 0
            m.face([rings[ri][k], rings[ri][j], rings[ri + 1][j], rings[ri + 1][k]][::-1], GROUND, DIRT if path else rnd.choice(TURF))
    inner = rings[0]
    m.face([(p[0], p[1], p[2]) for p in inner], GROUND, TURF[0])  # under the tower: never seen, closes the top
    # the curtain wall near the rim, in segments: whole with merlons, broken down, or gone to a heap of rubble
    segs, wr = 36, 18.6
    for k in range(segs):
        a0, a1 = k * 2 * math.pi / segs, (k + 1) * 2 * math.pi / segs
        am = (a0 + a1) / 2
        if abs(math.sin(am)) < 0.16 and math.cos(am) < 0:
            continue  # the causeway goes through
        roll = rnd.random()
        cx, cz = wr * math.cos(am), wr * math.sin(am)
        L = wr * (a1 - a0) + 0.05
        if roll < 0.2:
            rubble(m, cx, cz, -0.5, 0.9, 5)
            continue
        h = 2.6 if roll > 0.55 else rnd.uniform(0.5, 1.8)
        m.box((cx, h / 2 - 0.6, cz), (0.8, h + 0.6, L), STONE, -am)
        if h > 2:
            for q in (-0.25, 0.25):
                m.box((cx + q * L * -math.sin(am), h + 0.25, cz + q * L * math.cos(am)), (0.8, 0.5, L * 0.28), STONE, -am)
        elif rnd.random() < 0.5:
            rubble(m, cx * 0.95, cz * 0.95, -0.3, 0.7, 3)
    # a gatehouse at the breach, its two towers fallen to different heights
    for sgn, h in ((-1, 5.2), (1, 2.4)):
        stump_tower(m, -wr + 0.2, sgn * 3.4, 1.45, h)
    # between the buttresses (at pi/8 + k pi/4): roofless houses, a broken tower, rubble; none on the gate's side
    for a, kind in ((math.pi / 2, 'house'), (-math.pi / 2, 'house'), (math.pi / 4, 'stump'), (-math.pi / 4, 'house'),
                    (3 * math.pi / 4, 'house'), (-3 * math.pi / 4, 'stump'), (0, 'house')):
        cx, cz = 15.3 * math.cos(a), 15.3 * math.sin(a)
        if kind == 'house':
            ruined_house(m, cx, cz, a + math.pi / 2, rnd.uniform(3.0, 3.8), rnd.uniform(2.4, 2.9))
        else:
            stump_tower(m, cx, cz, 1.2, rnd.uniform(2.5, 4.0))
    # a column fallen across the turf beside the causeway, its drums parted
    for i in range(3):
        p0 = (-17.2 + i * 1.05, -0.05, 3.3 + i * 0.25)
        cylinder_axis(m, p0, (p0[0] + 0.95, p0[1], p0[2] + 0.2), 0.3, STONE)
    rubble(m, -12.8, 5.2, -0.1, 1.2, 8)
    rubble(m, -12.8, -5.6, -0.1, 1.0, 6)
    # scrub: low dark tufts on the turf, off the causeway and clear of the walls
    for _ in range(90):
        a, r = rnd.uniform(0, 2 * math.pi), rnd.uniform(11.2, 19.4)
        if abs(math.sin(a)) * r < 2.6 and math.cos(a) < 0:
            continue
        x, z, s = r * math.cos(a), r * math.sin(a), rnd.uniform(0.25, 0.6)
        tuft(m, rnd, x, -.16 - .046 * (r - 10.6), z, s * 1.6)


# ------------------------------------------------------------------ materials, UVs, export

def material(name, paths, emissive=None, color=None, vcol=False):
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
    if vcol:  # the exporter writes COLOR_0 only for materials that read it
        vc = n.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'; l.new(vc.outputs['Color'], bsdf.inputs['Base Color'])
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
        k = 0.5 if poly.material_index in (SLATE, OAK) else 0.25
        tlen = math.hypot(nx, nz) or 1.0
        tx, tz = -nz / tlen, nx / tlen
        # Offset whole faces, keeping the horizontal bed joints at the same height.
        shift = ((math.floor(poly.center.x * .8) * 7 + math.floor(poly.center.z * .8) * 3) % 13) / 13
        for li in poly.loop_indices:
            x, y, z = me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv = (x * k, z * k) if abs(ny) > 0.65 else ((x * tx + z * tz) * k + (shift if poly.material_index == STONE else 0), y * k)
            col.data[li].color_srgb = (*tint, 1)  # tints are sRGB; .color would take them as linear and wash them out


def build(name, seed, paths):
    m = Mesh(seed)
    tower(m)
    gate(m)
    spire(m)
    grounds(m)
    me = bpy.data.meshes.new(name)
    m.bm.normal_update()
    m.bm.to_mesh(me)
    m.bm.free()
    uv_and_colors(me, m.tint)
    me.transform(Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1))))  # game (x, up, z) -> Blender (x, -z, up)
    mats = [material('tower_ashlar', paths['ashlar']), material('tower_slate', paths['slate']),
            material('tower_void', None, color=(0.012, 0.011, 0.012)),
            material('tower_glow', None, color=(0.9, 0.62, 0.32), emissive=(1.0, 0.62, 0.28)),
            material('tower_rock', None, color=(1, 1, 1), vcol=True),  # the islands' crag greys
            material('tower_ground', None, color=(1, 1, 1), vcol=True),  # vertex colours: turf, dirt, scrub
            material('tower_oak', paths['oak']),
            material('tower_brass', None, color=(.58, .32, .105))]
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
                              export_tangents=False, export_cameras=False, export_lights=False, export_vertex_color='MATERIAL')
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
    for name in ('LOD0', 'LOD1'):
        assert any(mat.name.startswith('tower_oak') for mat in bpy.data.objects[name].data.materials), name
    lod0 = bpy.data.objects['LOD0']
    tris = sum(len(p.vertices) - 2 for p in lod0.data.polygons)
    imgs = [i for i in bpy.data.images if i.size[0] > 0]
    assert len(imgs) >= 6, [i.name for i in imgs]
    # Meshopt stores a scale on the node. Check the actual width in board units.
    xs = [(lod0.matrix_world @ v.co).x for v in lod0.data.vertices]
    assert 37 < max(xs) - min(xs) < 52, 'Unexpected tower footprint'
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
