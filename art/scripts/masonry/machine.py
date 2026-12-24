"""A machine: a Piece per moving part, turned and riveted in the lathe below, with its movements keyed by name.

Written as one skinned GLB with a bone to a part, so that however much of it moves it costs a draw to a material. The names of its
clips are the states of the art manifest. The same parts and keys go to art/blender/crisol/machines.blend as objects with actions.
"""
import json
import math
import struct

import bpy
import numpy as np
from mathutils import Euler, Quaternion, Vector
from mathutils.bvhtree import BVHTree

from crypt_kit import grid
from lay import MODELS, Piece
from sculpt import noise3

PI = math.pi
IRON, STEEL, COPPER, BRASS, WINE = (np.array(c) for c in ((0.105, 0.103, 0.108), (0.36, 0.35, 0.34), (0.46, 0.215, 0.125), (0.56, 0.385, 0.155), (0.23, 0.035, 0.062)))
VERDIGRIS = np.array((0.10, 0.26, 0.235))
GREEN, AMBER, VIOLET, TEAL, FIRE, GLASS = (0.30, 0.95, 0.62), (1.25, 0.62, 0.16), (0.72, 0.32, 1.05), (0.22, 0.86, 0.92), (1.5, 0.52, 0.10), (0.62, 0.86, 0.80)
STEP = 1 / 15  # keys are baked this far apart


def basis(axis, spin=0.0):
    """Two directions across an axis: to the right and up, seen from where it points."""
    k = np.array(axis, float); k /= np.linalg.norm(k)
    a = np.cross((0, 0, 1.0), k) if abs(k[2]) < 0.95 else np.array((1.0, 0, 0)); a /= np.linalg.norm(a); b = np.cross(k, a)
    return a * math.cos(spin) + b * math.sin(spin), b * math.cos(spin) - a * math.sin(spin), k


def turned(p, slot, at, profile, col, n=20, axis=(0, 0, 1), age=0.0, arc=None, spin=0.0):
    """Turned about any axis: (radius, height) from the foot up. A corner sharper than 35 degrees stays an edge. `age`: how much of it the damp has turned green."""
    a, b, k = basis(axis, spin); pr = np.array(profile, float); at = np.array(at, float)
    d = np.diff(pr, axis=0); ang = np.arctan2(d[:, 1], d[:, 0]); cuts = [0] + [i + 1 for i in range(len(ang) - 1) if abs((ang[i + 1] - ang[i] + PI) % (2 * PI) - PI) > 0.6] + [len(pr) - 1]
    t = np.linspace(0, 2 * PI, n, endpoint=False) if arc is None else np.linspace(arc[0], arc[1], n)
    for lo, hi in zip(cuts, cuts[1:]):
        q = pr[lo:hi + 1]
        if np.allclose(q[0], q[-1]): continue
        P = at + (q[:, :1] * np.cos(t))[..., None] * a + (q[:, :1] * np.sin(t))[..., None] * b + np.repeat(q[:, 1:2], n, 1)[..., None] * k
        grid(p, slot, P, tone(p, P, col, age), closed=arc is None)


def tone(p, P, col, age):
    """Nothing here is of one colour: soot in broad stains, and verdigris where the copper has it."""
    if p is None or not isinstance(col, np.ndarray): return col
    f = P.reshape(-1, 3); s = float(p.rnd.uniform(0, 50))
    a, b = noise3(f * 3.1 + s, 1.0, 1), noise3(f * 11.0 + s, 1.0, 2)
    c = col * (1 + 0.28 * a + 0.16 * b)[:, None]
    if age:
        g = np.clip((noise3(f * 2.3 + s * 2, 1.0, 5) + 0.5 * b + age - 0.62) * 3.2, 0, 1)[:, None]
        c = c * (1 - g) + VERDIGRIS * (1 + 0.35 * b)[:, None] * g
    return np.clip(c, 0, 1.9).reshape(P.shape)


def torus(p, slot, at, R, r, col, axis=(0, 0, 1), n=24, m=8, arc=None, age=0.0, oval=1.0, spin=0.0):
    a, b, k = basis(axis, spin); at = np.array(at, float)
    t = np.linspace(0, 2 * PI, n, endpoint=False) if arc is None else np.linspace(arc[0], arc[1], n); u = np.linspace(0, 2 * PI, m + 1)
    c = (np.cos(t)[:, None] * a * oval + np.sin(t)[:, None] * b)
    P = at + (R + r * np.cos(u))[:, None, None] * c[None] + (r * np.sin(u))[:, None, None] * k
    grid(p, slot, P, tone(p, P, col, age), closed=arc is None)


def rounded(pts, r, n=5):
    """A run of straight pipe with its elbows bent to radius r."""
    pts = [np.array(q, float) for q in pts]; out = [pts[0]]
    for a, b, c in zip(pts, pts[1:], pts[2:]):
        u, v = a - b, c - b; lu, lv = np.linalg.norm(u), np.linalg.norm(v); k = min(r, lu * 0.49, lv * 0.49); s, e = b + u / lu * k, b + v / lv * k
        for t in np.linspace(0, 1, n): out.append((1 - t) ** 2 * s + 2 * t * (1 - t) * b + t * t * e)
    out.append(pts[-1]); return np.array(out)


def pipe(p, pts, r, col, slot='iron', bend=0.12, n=12, age=0.0, collars=(0, -1), rim=None):
    """A pipe through its corners, with a riveted collar at each named point."""
    path = rounded(pts, bend); d = np.gradient(path, axis=0); d /= np.linalg.norm(d, axis=1)[:, None] + 1e-9
    a = np.cross(d[0], (0, 0, 1.0) if abs(d[0][2]) < 0.9 else (1.0, 0, 0)); a /= np.linalg.norm(a); A = []
    for k in d: a = a - k * (a @ k); a /= np.linalg.norm(a) + 1e-9; A.append(a)  # carried along, so that it does not twist
    A = np.array(A); B = np.cross(d, A); t = np.linspace(0, 2 * PI, n, endpoint=False)
    P = path[:, None] + r * (A[:, None] * np.cos(t)[None, :, None] + B[:, None] * np.sin(t)[None, :, None])
    grid(p, slot, P, tone(p, P, col, age), closed=True)
    for i in collars:
        at, k = np.array(pts[i], float), d[0] if i == 0 else d[-1] if i in (-1, len(pts) - 1) else d[np.argmin(((path - pts[i]) ** 2).sum(1))]
        flange(p, at, k, r, rim if rim is not None else BRASS)


def flange(p, at, axis, r, col=BRASS, slot='iron', bolts=6, w=0.42, h=0.05):
    R = r * (1 + w); turned(p, slot, at, [(r * 0.96, -h / 2), (R, -h / 2), (R, h / 2), (r * 0.96, h / 2)], col, 16, axis)
    a, b, k = basis(axis); at = np.array(at, float)
    for i in range(bolts):
        t = i * 2 * PI / bolts; o = at + (a * math.cos(t) + b * math.sin(t)) * (r + R) / 2
        for s in (-1, 1): rivet(p, o + k * s * h / 2, k * s, min(0.018, r * 0.22), STEEL * 0.7)


def rivet(p, at, axis, r=0.016, col=None): turned(p, 'iron', at, [(r, 0), (r * 0.85, r * 0.45), (0.001, r * 0.75)], IRON * 1.6 if col is None else col, 6, axis)


def rivets(p, at, R, n, axis=(0, 0, 1), r=0.016, col=None):
    """A row of them round a drum, heads outwards."""
    a, b, _ = basis(axis); at = np.array(at, float)
    for i in range(n): o = a * math.cos(i * 2 * PI / n) + b * math.sin(i * 2 * PI / n); rivet(p, at + o * R, o, r, col)


def band(p, at, R, w, col, axis=(0, 0, 1), n=24, t=0.018, rivet_n=0):
    turned(p, 'iron', at, [(R, -w / 2), (R + t, -w / 2), (R + t, w / 2), (R, w / 2)], col, n, axis)
    if rivet_n: rivets(p, at, R + t, rivet_n, axis)


def slab(p, at, size, col, slot='iron', bevel=0.02, turn=0.0):
    """A cast block with its edges taken off."""
    s = np.array(size, float) / 2; b = min(bevel, *(s * 0.6)); c, sn = math.cos(turn), math.sin(turn); R = np.array(((c, -sn, 0), (sn, c, 0), (0, 0, 1)))
    def face(q):
        q = np.array(q, float) @ R.T + np.array(at, float); p_ = q.reshape(-1, 3); e1, e2 = p_[1] - p_[0], p_[-1] - p_[0]; k = np.cross(e1, e2); k /= np.linalg.norm(k)
        out = p_.mean(0) - np.array(at, float); t = [(0, i, i + 1) for i in range(1, len(p_) - 1)]
        if k @ out < 0: k, t = -k, [x[::-1] for x in t]
        cc = tone(p, p_, np.array(col, float), 0); p.add(slot, p_, np.tile(k, (len(p_), 1)), np.zeros((len(p_), 2)), t, cc)
    for ax in range(3):
        u, v = (ax + 1) % 3, (ax + 2) % 3
        for sg in (-1, 1):
            q = np.zeros((4, 3)); q[:, ax] = sg * s[ax]; q[:, u] = np.array((-1, 1, 1, -1)) * (s[u] - b); q[:, v] = np.array((-1, -1, 1, 1)) * (s[v] - b); face(q)
        for su in (-1, 1):
            for sv in (-1, 1):
                q = np.zeros((4, 3)); q[:, ax] = np.array((-1, 1, 1, -1)) * (s[ax] - b)
                q[:2, u], q[2:, u] = su * s[u], su * (s[u] - b); q[:2, v], q[2:, v] = sv * (s[v] - b), sv * s[v]; face(q)
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1): g = np.array((sx, sy, sz)); face([g * (s - b * (np.arange(3) != i)) for i in range(3)])


def rod(p, a, b, r, col, slot='iron', n=8):
    a, b = np.array(a, float), np.array(b, float); l = np.linalg.norm(b - a); turned(p, slot, a, [(0.0005, 0), (r, 0), (r, l), (0.0005, l)], col, n, b - a)


def handwheel(p, at, R, axis, col, spokes=5, r=None, hub=True):
    r = r or R * 0.11; a, b, k = basis(axis); at = np.array(at, float)
    torus(p, 'iron', at, R, r, col, axis, 28, 8)
    for i in range(spokes): t = i * 2 * PI / spokes; o = a * math.cos(t) + b * math.sin(t); rod(p, at + o * R * 0.12, at + o * R * 0.97, r * 0.62, col, n=6)
    if hub: turned(p, 'iron', at - k * r * 1.6, [(R * 0.2, 0), (R * 0.2, r * 2.4), (R * 0.12, r * 3.4), (0.001, r * 3.4)], BRASS, 12, axis)


def dial(p, at, r, axis=(0, -1, 0), danger=0.3):
    """A gauge's face: enamel, ticks and a red last stretch. Its needle is a part of its own."""
    a, b, k = basis(axis); at = np.array(at, float)
    turned(p, 'iron', at - k * 0.05, [(r * 1.1, 0), (r * 1.18, 0.02), (r * 1.18, 0.07), (r * 1.02, 0.085), (r * 1.0, 0.055)], BRASS, 22, axis)
    turned(p, 'plain', at, [(r * 1.0, 0.0), (0.0005, 0.0)], (0.62, 0.56, 0.44), 22, axis)
    for i in range(11):
        t = PI * (1.25 - i * 0.15); o = a * math.cos(t) + b * math.sin(t); s = a * -math.sin(t) + b * math.cos(t); w = r * (0.035 if i % 5 else 0.06); late = i >= 10 * (1 - danger)
        q = [at + k * 0.003 + o * r * u + s * w * v for u, v in ((0.72, 1), (0.72, -1), (0.92, -1), (0.92, 1))]
        p.add('plain', q, np.tile(k, (4, 1)), np.zeros((4, 2)), [(0, 1, 2), (0, 2, 3)], np.tile((0.5, 0.05, 0.04) if late else (0.05, 0.04, 0.035), (4, 1)))


def needle(p, r):
    """Pointing up, about its own pivot, in the plane y = 0 (front to -y)."""
    p.add('plain', [(-r * 0.07, -0.012, -r * 0.2), (r * 0.07, -0.012, -r * 0.2), (0, -0.012, r * 0.86)], [(0, -1, 0)] * 3, np.zeros((3, 2)), [(0, 1, 2)], [(0.02, 0.02, 0.02)] * 3)
    turned(p, 'iron', (0, -0.008, 0), [(r * 0.13, 0), (r * 0.13, 0.012), (0.001, 0.016)], BRASS, 10, (0, -1, 0))


def spring(p, at, R, h, coils, r, col, n=10, slot='iron', age=0.0, axis=(0, 0, 1)):
    a, b, k = basis(axis); t = np.linspace(0, coils * 2 * PI, coils * n + 1)[:, None]; at = np.array(at, float)
    pts = at + (a * np.cos(t) + b * np.sin(t)) * R + k * h * t / t[-1]; path = pts
    d = np.gradient(path, axis=0); d /= np.linalg.norm(d, axis=1)[:, None]; u = np.cross(d, np.tile(k, (len(d), 1))); u /= np.linalg.norm(u, axis=1)[:, None]; w = np.cross(d, u); q = np.linspace(0, 2 * PI, 6, endpoint=False)
    P = path[:, None] + r * (u[:, None] * np.cos(q)[None, :, None] + w[:, None] * np.sin(q)[None, :, None]); grid(p, slot, P, tone(p, P, col, age), closed=True)


def vessel(p, at, profile, fluid, level, n=20, axis=(0, 0, 1), wall=0.014, into=None):
    """Blown glass with something in it up to a height. `into`: the part that carries the fluid, if it moves on its own; its pivot is `at`."""
    turned(p, 'glass', at, profile, np.array(GLASS), n, axis)
    pr = np.array(profile, float); keep = pr[pr[:, 1] < level]
    top = np.interp(level, pr[:, 1], pr[:, 0]); q = np.vstack([keep, (top, level)]) if len(keep) else np.array([(top, 0), (top, level)])
    q = np.column_stack([np.maximum(q[:, 0] - wall, 0.002), np.clip(q[:, 1], pr[0, 1] + wall, None)]); q = np.vstack([q, (0.001, level)])
    turned(into or p, 'fluid', (0, 0, 0) if into else at, q, tuple(fluid), n, axis)


def chain(p, a, b, w, col, sag=0.0, r=None, stretch=1.5):
    """Links from one point to another, turned a quarter each time."""
    a, b = np.array(a, float), np.array(b, float); L = np.linalg.norm(b - a); r = r or w * 0.17; pitch = w * stretch * 2 - r * 2.6; n = max(1, round(L * (1 + sag * sag * 2.6 / max(L * L, .01)) / pitch))
    f = lambda t: a + (b - a) * t - np.array((0, 0, 1.0)) * sag * 4 * t * (1 - t)
    for i in range(n):
        s, e = f(i / n), f((i + 1) / n); k = (e - s) / np.linalg.norm(e - s); u, v, _ = basis(k); side = u if i % 2 else v; c = (s + e) / 2; h = np.linalg.norm(e - s) / 2 + r * 1.3
        t = np.linspace(0, 2 * PI, 10, endpoint=False); ring = c + np.cos(t)[:, None] * k * h + (np.sin(t)[:, None] * side) * w / 2
        d = np.roll(ring, -1, 0) - np.roll(ring, 1, 0); d /= np.linalg.norm(d, axis=1)[:, None]; nn = np.cross(k, side); o = np.cross(d, nn); m = np.linspace(0, 2 * PI, 6)
        P = ring[None] + r * (np.cos(m)[:, None, None] * o[None] + np.sin(m)[:, None, None] * nn); grid(p, 'iron', P, tone(p, P, col, 0), closed=True)


# ================================================================== moving it
def ease(t): return t * t * (3 - 2 * t)
def linear(t): return t


class Machine:
    def __init__(self, name):
        self.name, self.parts, self.up, self.at, self.clips = name, {}, {}, {}, {}

    def part(self, name, at=(0, 0, 0), up=None, seed=None):
        """A Piece laid about its own pivot. `up`: the part that carries it, whose pivot `at` is measured from."""
        q = Piece(name, seed=sum(map(ord, self.name + name)) if seed is None else seed); self.parts[name], self.up[name], self.at[name] = q, up, np.array(at, float); return q

    def clip(self, name, seconds, **moves):
        """part_r / part_t / part_s = [(time, (x, y, z)), ...] over its rest: radians, cells and a scale. A last item `linear` keeps it from easing."""
        out = {}
        for key, keys in moves.items():
            part, how = key.rsplit('_', 1); f = ease
            assert part in self.parts, part
            if keys[-1] is linear: f, keys = linear, keys[:-1]
            t = np.array([k[0] for k in keys], float); v = np.array([k[1] for k in keys], float); n = max(2, round(seconds / STEP) + 1); T = np.linspace(0, seconds, n); V = np.empty((n, 3))
            for i, x in enumerate(T):
                j = int(np.clip(np.searchsorted(t, x, 'right') - 1, 0, len(t) - 2)); u = float(np.clip((x - t[j]) / max(t[j + 1] - t[j], 1e-6), 0, 1)); V[i] = v[j] + (v[j + 1] - v[j]) * f(u)
            out[(part, how)] = (T, V)
        self.clips[name] = (seconds, out)

    def rest(self, name): return self.at[name] + (self.rest(self.up[name]) if self.up[name] else 0)

    def soften(self, reach=0.55, rays=26, floor=True, least=0.30):
        """What stands close by takes the light from it: every vertex dimmed by how much of the open it sees."""
        V, T, base, solid = [], [], 0, ('glass', 'fluid', 'glow')
        for n, q in self.parts.items():
            o = self.rest(n)
            for slot, p, _, _, tri, _ in q.arrays():
                if slot in solid: continue
                V.append(p + o); T.append(tri + base); base += len(p)
        if not V: return
        v = np.concatenate(V).astype(float); z = v[:, 2].min(); t = np.concatenate(T).tolist(); vv = v.tolist()
        if floor: b = len(vv); vv += [(-9, -9, z), (9, -9, z), (9, 9, z), (-9, 9, z)]; t += [[b, b + 1, b + 2], [b, b + 2, b + 3]]
        tree = BVHTree.FromPolygons(vv, t, all_triangles=True)
        g = np.arange(rays) + 0.5; phi, h = g * PI * (3 - math.sqrt(5)), np.sqrt(1 - g / rays); D = np.column_stack([np.cos(phi) * np.sqrt(1 - h * h), np.sin(phi) * np.sqrt(1 - h * h), h])
        for n, q in self.parts.items():
            o = self.rest(n)
            for slot, ps in q.parts.items():
                if slot in solid: continue
                for i, (p, nrm, uv, tri, col) in enumerate(ps):
                    key = np.concatenate([p.round(3), nrm.round(1)], 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); k = np.empty(len(first))
                    for j, f in enumerate(first):
                        N = Vector(nrm[f]); a = N.orthogonal().normalized(); b = N.cross(a); at = Vector(p[f] + o) + N * 0.006
                        near = sum(1 - (hit / reach) for d in D if (hit := tree.ray_cast(at, a * d[0] + b * d[1] + N * d[2], reach)[3]) is not None); k[j] = least + (1 - least) * (1 - near / rays) ** 1.5
                    ps[i] = (p, nrm, uv, tri, col * np.float32(k[inv.reshape(-1)][:, None]))

    def triangles(self): return sum(q.triangles() for q in self.parts.values())

    def write(self):
        names = list(self.parts); bone = {n: i for i, n in enumerate(names)}
        buf, views, acc = bytearray(), [], []
        def data(a, kind, ctype, **kw):
            views.append(dict(buffer=0, byteOffset=len(buf), byteLength=a.nbytes)); buf.extend(a.tobytes()); buf.extend(bytes(-len(buf) % 4))
            acc.append(dict(bufferView=len(views) - 1, count=len(a), type=kind, componentType=ctype, **kw)); return len(acc) - 1
        yup = lambda a: np.column_stack([a[:, 0], a[:, 2], -a[:, 1]]).astype('<f4')
        by = {}
        for n in names:
            o = self.rest(n)
            for slot, p, nrm, uv, tri, col in self.parts[n].arrays(): by.setdefault(slot, []).append((p + o, nrm, uv, tri, col, np.full(len(p), bone[n])))
        prims, mats = [], []
        for slot, ps in by.items():
            tri, base = [], 0
            for q in ps: tri.append(q[3] + base); base += len(q[0])
            p, nrm, uv, col, j = (np.concatenate([q[i] for q in ps]) for i in (0, 1, 2, 4, 5)); p, nrm = yup(p), yup(nrm)
            c = np.column_stack([np.clip(col * 127.5, 0, 255), np.full(len(col), 255)]).round().astype('u1'); J, W = np.zeros((len(j), 4), 'u1'), np.zeros((len(j), 4), '<f4'); J[:, 0], W[:, 0] = j, 1
            at = dict(POSITION=data(p, 'VEC3', 5126, min=p.min(0).tolist(), max=p.max(0).tolist()), NORMAL=data(nrm, 'VEC3', 5126), COLOR_0=data(c, 'VEC4', 5121, normalized=True), JOINTS_0=data(J, 'VEC4', 5121), WEIGHTS_0=data(W, 'VEC4', 5126))
            if slot in ('stone', 'wood', 'cloth'): at['TEXCOORD_0'] = data(np.column_stack([uv[:, 0], 1 - uv[:, 1]]).astype('<f4'), 'VEC2', 5126)
            prims.append(dict(attributes=at, indices=data(np.concatenate(tri).astype('<u4').ravel(), 'SCALAR', 5125), material=len(mats))); mats.append(dict(name=slot))
        inv = np.tile(np.eye(4), (len(names), 1, 1))
        for n in names: o = self.rest(n); inv[bone[n], 3, :3] = (-o[0], -o[2], o[1])  # column-major
        first = 1  # node 0 carries the mesh; the bones follow, and the last is their root
        nodes = [dict(mesh=0, skin=0, name=self.name)] + [dict(name=n, translation=[float(self.at[n][0]), float(self.at[n][2]), float(-self.at[n][1])]) for n in names]
        for n in names:
            kids = [first + bone[k] for k in names if self.up[k] == n]
            if kids: nodes[first + bone[n]]['children'] = kids
        nodes.append(dict(name='root', children=[first + bone[n] for n in names if not self.up[n]]))
        anims = []
        for clip, (_, moves) in self.clips.items():
            ch, sm = [], []
            for (part, how), (T, V) in moves.items():
                if how == 't': v = V + self.at[part]; out, kind = data(yup(v), 'VEC3', 5126), 'translation'
                elif how == 's': out, kind = data(np.column_stack([V[:, 0], V[:, 2], V[:, 1]]).astype('<f4'), 'VEC3', 5126), 'scale'
                else:
                    q = [Euler(e, 'XYZ').to_quaternion() for e in V.tolist()]; q = np.array([(a.x, a.z, -a.y, a.w) for a in q], '<f4')
                    for i in range(1, len(q)): q[i] *= 1 if q[i] @ q[i - 1] >= 0 else -1
                    out, kind = data(q, 'VEC4', 5126), 'rotation'
                sm.append(dict(input=data(T.astype('<f4'), 'SCALAR', 5126, min=[0.0], max=[float(T[-1])]), output=out)); ch.append(dict(sampler=len(sm) - 1, target=dict(node=first + bone[part], path=kind)))
            anims.append(dict(name=clip, channels=ch, samplers=sm))
        doc = dict(asset=dict(version='2.0', generator='ashes machines'), scene=0, scenes=[dict(nodes=[0, len(nodes) - 1])], nodes=nodes, meshes=[dict(primitives=prims)], materials=mats, skins=[dict(joints=[first + i for i in range(len(names))], inverseBindMatrices=data(inv.astype('<f4').reshape(-1, 16), 'MAT4', 5126), skeleton=len(nodes) - 1)],
                   **(dict(animations=anims) if anims else {}))
        doc.update(accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(buf))])
        js = json.dumps(doc, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
        path = MODELS / f'{self.name}.glb'
        path.write_bytes(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(buf)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(buf), b'BIN\0') + bytes(buf)); return path

    def to_blender(self, mats, at=(0, 0, 0)):
        """Its parts as objects, one carried by another, with an action to a clip on a track of its own."""
        home = bpy.data.collections.new(self.name); bpy.context.scene.collection.children.link(home); made = {}
        for n, q in self.parts.items():
            o = q.to_blender(mats, at=self.at[n] + (0 if self.up[n] else np.array(at)), collection=home) if q.parts else bpy.data.objects.new(n, None)
            if not q.parts: home.objects.link(o); o.location = self.at[n] + (0 if self.up[n] else np.array(at))
            o.name = f'{self.name}.{n}'; made[n] = o
        for n, u in self.up.items():
            if u: made[n].parent = made[u]
        for clip, (_, moves) in self.clips.items():
            for part in {k[0] for k in moves}:
                o = made[part]; ad = o.animation_data_create(); keep = o.location.copy(); act = bpy.data.actions.new(f'{self.name}.{clip}.{part}'); ad.action = act
                for how, field in (('t', 'location'), ('r', 'rotation_euler'), ('s', 'scale')):
                    if (part, how) not in moves: continue
                    T, V = moves[(part, how)]
                    for t, v in zip(T, V): setattr(o, field, Vector(v) + keep if how == 't' else v); o.keyframe_insert(field, frame=t * 24)
                tr = ad.nla_tracks.new(); tr.name = clip; tr.strips.new(clip, 0, act); tr.mute = True; ad.action = None
                o.location, o.rotation_euler, o.scale = keep, (0, 0, 0), (1, 1, 1)
        return home
