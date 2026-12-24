"""Rock, cliff and barghest-den kit for the acolyte's road: apps/web/public/assets/models/environment/caravan/den_kit.glb

    python  art/scripts/den_kit.py volume [rock ...]         # the rocks' solids on voxel grids
    pnpm blender art/scripts/den_kit.py sculpt <piece ...>   # solid -> high mesh + light mesh with UVs (.blend per piece)
    pnpm blender art/scripts/den_kit.py strips               # the root bark / fur strips of the organic atlas
    python  art/scripts/den_kit.py plan                      # share both atlases out between the pieces (plan.json)
    pnpm blender art/scripts/den_kit.py bake <piece ...>     # colour, roughness, normals, occlusion of each piece's square
    python  art/scripts/den_kit.py atlas                     # squares -> atlases
    pnpm blender art/scripts/den_kit.py export               # assemble, LODs, GLB, self-check, optimize-glb
    pnpm blender art/scripts/den_kit.py render [view ...]    # neutral-light evidence of the assembled kit

Units are board cells (an adult is 1.3 tall). Blender axes here: +Z up, fronts face -Y (the GLB's +Z). Every piece is a
node at the origin with no transform, its footprint centred there and its foot sunk about 0.1 under the ground.

Rock is a signed-distance solid: convex masses cut by the joint planes of one tilted bedding frame, every bed broken into
blocks that stand at their own depth, soft beds eaten back, edges chipped or worn round, then meshed with OpenVDB, refined,
and detailed at the vertices (partings, joints, moss). Bones come from the same solids; roots are tubes that share a bark
strip baked from modelled bark with woodland_ground.py. Working files: art/blender/caravana/den/ (gitignored).
"""
import json, math, subprocess, sys, time
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
if __name__ == '__main__' and sys.argv[1:2] in (['volume'], ['plan'], ['atlas']): sys.argv.append('--encode')  # woodland_ground without bpy
from woodland_ground import ROOT, TAU, fade, fbm, lin, mix, srgb  # noqa: E402

DEN = ROOT / 'art/blender/caravana/den'
GLB = ROOT / 'apps/web/public/assets/models/environment/caravan/den_kit.glb'
WORK = ROOT / 'test-results/den_kit'
ROCK_PX, ORG_PX = 4096, (1024, 2048)   # atlases: rock is square; organic is (wide, tall), its top half the strips
TILE = 3.0                             # length in units of the organic strips, repeated along U

# piece: triangle budget of the light mesh, voxel, materials it carries
ROCKS = {
    'boulder_a': 1150, 'boulder_b': 1150, 'boulder_c': 1150, 'boulder_d': 1150, 'outcrop_a': 3900, 'outcrop_b': 3900,
    'slab_a': 900, 'slab_b': 900, 'scree': 1900, 'ledge': 1900, 'cliff_a': 5800, 'cliff_b': 5800, 'cliff_c': 5800,
    'cliff_corner': 5800, 'crag_top': 1950, 'den_mouth_a': 6600, 'den_mouth_b': 6000}
BONES = {'femur': 190, 'rib': 170, 'vertebra': 220, 'jaw': 240, 'scapula': 150, 'shard': 90, 'skull_beast': 1500, 'skull_horse': 1700, 'claw_post': 1500}


# ------------------------------------------------------------------ solids on a voxel grid, evaluated in slabs to save memory
def weights(p, m):
    """Cubic B-spline weights of positions p over m coarse samples."""
    i = np.floor(p).astype(int); f = p - i; W = np.zeros((len(p), m), np.float32); r = np.arange(len(p))
    for k, w in enumerate(((1 - f) ** 3, 3 * f ** 3 - 6 * f ** 2 + 4, -3 * f ** 3 + 3 * f ** 2 + 3 * f + 1, f ** 3)): W[r, i + k] = w / 6
    return W


class Slab:
    """A slice of the grid: broadcastable x, y, z and smooth 3D noise that matches across slices."""
    def __init__(s, axes, i0, i1):
        s.ax = axes; s.i = slice(i0, i1); s.x, s.y, s.z = axes[0][i0:i1, None, None], axes[1][None, :, None], axes[2][None, None, :]

    def noise(s, seed, freq, octaves=1, gain=0.5):
        out = 0; amp = 1.0; f = np.broadcast_to(np.asarray(freq, float), 3)
        for o in range(octaves):
            W = []; dims = []
            for k in range(3):
                p = (s.ax[k] - s.ax[k][0]) * f[k] * 2 ** o + 0.37 * (o + 1); m = int(p[-1]) + 5; dims.append(m); W.append(weights(p, m))
            c = np.random.default_rng(seed * 101 + o).uniform(-1, 1, dims).astype(np.float32) * 2.2
            c = np.tensordot(W[0][s.i], c, (1, 0)); c = np.einsum('jb,ibc->ijc', W[1], c, optimize=True); out = out + amp * np.einsum('kc,ijc->ijk', W[2], c, optimize=True); amp *= gain
        return out


def smax(a, b, k): h = np.clip(0.5 + 0.5 * (a - b) / k, 0, 1); return b + (a - b) * h + k * h * (1 - h)
def smin(a, b, k): return -smax(-a, -b, k)


def solid(fn, lo, hi, h, slabs=12):
    """fn(slab) -> (distance, bed coordinates or 0) over the box; returns the volume, the coordinates and the axes."""
    ax = [np.arange(a, b + h, h, dtype=np.float32) for a, b in zip(lo, hi)]; n = [len(a) for a in ax]
    D = np.empty(n, np.float32); T = [np.empty(n, np.float16) for _ in range(3)]; step = max(4, n[0] // slabs + 1)
    for i in range(0, n[0], step): d, t = fn(Slab(ax, i, min(n[0], i + step))); D[i:i + step] = d; [np.copyto(A[i:i + step], v) for A, v in zip(T, t if t else (0, 0, 0))]
    return D, T, ax


def smooth3(A, sigma):
    r = int(sigma * 2.5 + 1); k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2); k = (k / k.sum()).astype(np.float32)
    for ax in range(3):
        P = np.pad(A, [(r, r) if a == ax else (0, 0) for a in range(3)], 'edge'); B = np.zeros_like(A)
        for j, w in enumerate(k): B += w * np.take(P, np.arange(j, j + A.shape[ax]), ax)
        A = B
    return A


def sample(A, ax, P):
    """Trilinear read of volume A at points P."""
    h = ax[0][1] - ax[0][0]; q = [np.clip((P[:, k] - ax[k][0]) / h, 0, A.shape[k] - 1.001) for k in range(3)]; i = [v.astype(int) for v in q]; f = [v - j for v, j in zip(q, i)]
    s = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): s = s + A[i[0] + a, i[1] + b, i[2] + c] * (f[0] if a else 1 - f[0]) * (f[1] if b else 1 - f[1]) * (f[2] if c else 1 - f[2])
    return s


def facets(Q, seed):
    """Planar breaks: space is split in cells and each cell carries a plane of its own, so faces meet in sharp ridges."""
    tab = np.random.default_rng(seed).random((4096, 6)).astype(np.float32); tab[:, 3:] = tab[:, 3:] * 2 - 1; i = np.floor(Q).astype(np.int32); f = Q - i; best = np.full(len(Q), 9, np.float32); out = np.zeros(len(Q), np.float32)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            for c in (-1, 0, 1):
                e = tab[(((i[:, 0] + a) * 7919) ^ ((i[:, 1] + b) * 104729) ^ ((i[:, 2] + c) * 1299709)) & 4095]; d = f - e[:, :3] - np.float32([a, b, c]); r = (d * d).sum(1); m = r < best
                best = np.where(m, r, best); out = np.where(m, (d * e[:, 3:]).sum(1), out)
    return out


class Beds:
    """The bedding frame. Two orders of tilted beds of uneven thickness, each bed broken by its own joints into blocks that
    stand back by different depths with faces of different slope; planar breaks of two sizes run through everything."""
    def __init__(s, seed, dip=(0.16, 0.10), bed=(0.08, 0.27), joint=(0.18, 0.75), relief=0.07, soft=0.05, warp=0.05, macro=0.0, facet=0.10, big=(0.55, 1.15), slope=0.7):
        r = np.random.default_rng(seed); s.seed, s.warp, s.facet = seed, warp, facet; n = np.array([dip[0], dip[1], 1.0]); s.n = n / np.linalg.norm(n); u = np.array([1, 0.12, -dip[0]]); s.u = u / np.linalg.norm(u); s.v = np.cross(s.n, s.u)
        def level(bed, joint, relief, soft):
            th = bed[0] * (bed[1] / bed[0]) ** (r.random(90) ** 0.8); thin = r.random(90) < 0.22 * (soft > 0); th = np.where(thin, r.uniform(0.022, 0.05, 90), th); sh = r.uniform(0, 3, (90, 2)); keep = r.random(90) < 0.4
            for k in range(1, 90):
                if keep[k]: sh[k] = sh[k - 1]  # joints that run through several beds
            j = lambda: (np.cumsum(joint[0] * (joint[1] / joint[0]) ** r.random(110)) - 12).astype(np.float32)
            return dict(B=(np.cumsum(th) - 5.0 - r.random()).astype(np.float32), soft=thin.astype(np.float32) * soft, Ju=j(), Jv=j(), sh=sh.astype(np.float32), R=(r.random((90, 64)) ** 1.7).astype(np.float32) * relief, S=(r.normal(0, 0.30 * slope, (90, 64, 3))).astype(np.float32), lean=r.normal(0, 0.22, (90, 2)).astype(np.float32))
        s.meso = level(bed, joint, relief, soft); s.macro = level(big, (0.6, 1.5), macro, 0) if macro else None; s.tone = r.normal(0, 1, (90, 64)).astype(np.float32)

    def frame(s, g):
        """Bed coordinates (along both joints, across the beds) of the slab's points."""
        n1, n2, n3 = g.noise(s.seed + 1, 0.8, 2), g.noise(s.seed + 3, 1.1, 3), g.noise(s.seed + 4, 1.1, 3); q = lambda d: float(d[0]) * g.x + float(d[1]) * g.y + float(d[2]) * g.z
        return q(s.u) + 0.075 * n2, q(s.v) + 0.075 * n3, q(s.n) + s.warp * n1 + 0.006 * g.noise(s.seed + 2, 6)

    @staticmethod
    def cell(L, k, U, V, t):
        k = np.clip(k, 0, 88); dt = t - 0.5 * (L['B'][k] + L['B'][k + 1]); us, vs = U + L['sh'][k, 0] + L['lean'][k, 0] * dt, V + L['sh'][k, 1] + L['lean'][k, 1] * dt; return k, dt, us, vs, np.clip(np.searchsorted(L['Ju'], us) - 1, 0, 108), np.clip(np.searchsorted(L['Jv'], vs) - 1, 0, 108)

    def depth(s, L, U, V, t, w):
        k0 = np.searchsorted(L['B'], t) - 1; res = []
        for k in (k0 - 1, k0):
            k, dt, us, vs, cu, cv = s.cell(L, k, U, V, t); a, b = np.clip((us - L['Ju'][cu]) / w, 0, 1), np.clip((vs - L['Jv'][cv]) / w, 0, 1)
            def q(i, j): i = np.maximum(i, 0); j = np.maximum(j, 0); h = (i * 7 + j * 13) % 64; S = L['S'][k, h]; return L['R'][k, h] + S[:, 0] * np.clip(us - 0.5 * (L['Ju'][i] + L['Ju'][i + 1]), -0.4, 0.4) * 0.5 + S[:, 1] * np.clip(vs - 0.5 * (L['Jv'][j] + L['Jv'][j + 1]), -0.4, 0.4) * 0.5 + S[:, 2] * np.clip(dt, -0.3, 0.3)
            res.append(mix(mix(q(cu - 1, cv - 1), q(cu, cv - 1), a), mix(q(cu - 1, cv), q(cu, cv), a), b) + L['soft'][k])
        return mix(res[0], res[1], np.clip((t - L['B'][np.clip(k0, 0, 88)]) / w, 0, 1))

    def recess(s, U, V, t, w):
        """How far the rock stands back from its mass, ramped over w at every border so the mesh does not stair-step."""
        r = s.depth(s.meso, U, V, t, w); Q = np.stack([U, V, t], 1).astype(np.float32)
        if s.macro: r = r + s.depth(s.macro, U, V, t, w)
        return np.clip(r + s.facet * (0.8 * facets(Q * np.float32([1.9, 1.9, 3.0]), s.seed + 5) + 0.22 * facets(Q * np.float32([5.5, 5.5, 8.0]), s.seed + 6)), -0.07, 0.55)

    def lines(s, U, V, t):
        """At vertices: distance to the nearest parting and joint, the block's tone, soft bed or not."""
        L = s.meso; k, dt, us, vs, cu, cv = s.cell(L, np.searchsorted(L['B'], t) - 1, U, V, t); part = np.minimum(t - L['B'][k], L['B'][k + 1] - t); d = lambda J, x, c: np.minimum(x - J[c], J[c + 1] - x)
        return part, np.minimum(d(L['Ju'], us, cu), d(L['Jv'], vs, cv)), s.tone[k, (cu * 7 + cv * 13) % 64], (L['soft'][k] > 0).astype(np.float32)


def poly(rng, c, half, extra=6, beds=None, cut=(0.70, 1.0), jit=0.12, sits=False):
    """Convex block: bedding and joint faces plus random breaks. Returns a function of a slab."""
    n = [s * v for v in (beds.n, beds.u, beds.v) for s in (1, -1)]; d = [half[2]] * 2 + [half[0]] * 2 + [half[1]] * 2
    N = [np.asarray(v) + rng.normal(0, jit * (i > 1), 3) for i, v in enumerate(n)]; N = [v / np.linalg.norm(v) for v in N]
    for _ in range(extra):
        v = rng.normal(size=3) * [1, 1, 0.7]; v[2] = abs(v[2]) - 0.15 if sits else v[2]; v /= np.linalg.norm(v); N.append(v); d.append(rng.uniform(*cut) * np.linalg.norm(v * half) * 1.05)
    return lambda g, k=0.02: _planes(g, c, N, d, k)


def _planes(g, c, N, d, k):
    s = None
    for n, o in zip(N, d):
        q = n[0] * (g.x - c[0]) + n[1] * (g.y - c[1]) + n[2] * (g.z - c[2]) - o; s = q if s is None else smax(s, q, k)
    return s


def ellipsoid(g, c, r, rot=None):
    p = [g.x - c[0], g.y - c[1], g.z - c[2]]
    if rot is not None: p = [rot[k][0] * p[0] + rot[k][1] * p[1] + rot[k][2] * p[2] for k in range(3)]
    q = np.sqrt((p[0] / r[0]) ** 2 + (p[1] / r[1]) ** 2 + (p[2] / r[2]) ** 2); return (q - 1) * min(r) * (0.5 + 0.5 * np.clip(q, 0, 1.5))


def capsule(g, a, b, ra, rb):
    a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; L = d @ d
    t = np.clip(((g.x - a[0]) * d[0] + (g.y - a[1]) * d[1] + (g.z - a[2]) * d[2]) / L, 0, 1)
    return np.sqrt((g.x - a[0] - t * d[0]) ** 2 + (g.y - a[1] - t * d[1]) ** 2 + (g.z - a[2] - t * d[2]) ** 2) - mix(ra, rb, t)


def chain(g, pts, k=0.01):
    """Smooth union of capsules through (x, y, z, r) points."""
    s = None
    for a, b in zip(pts[:-1], pts[1:]): q = capsule(g, a[:3], b[:3], a[3], b[3]); s = q if s is None else smin(s, q, k)
    return s


def bent(pts, n=4):
    """The same path with its corners rounded (Catmull-Rom), for bones that sweep."""
    p = np.asarray(pts, float); p = np.concatenate([[2 * p[0] - p[1]], p, [2 * p[-1] - p[-2]]]); t = np.linspace(0, 1, n, endpoint=False)[:, None]
    return [*np.concatenate([0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(p, p[1:], p[2:], p[3:])]), p[-2]]


# ------------------------------------------------------------------ the rock pieces: (mass(slab), box, voxel, beds, wear, options)
def boulder(seed, half, wear, c=(0, 0, None), extra=8, lean=(0.16, 0.10), **kw):
    r = np.random.default_rng(seed); b = Beds(seed, dip=lean, bed=(0.16, 0.42), joint=(0.35, 0.9), relief=0.040, soft=0.018, warp=0.04, facet=0.10, slope=0.35, **kw); z = c[2] if c[2] is not None else half[2] - 0.17
    P = poly(r, (c[0], c[1], z), half, extra, b, (0.66, 0.95), sits=True); m = max(half) + 0.12  # breaks fall away upwards: a boulder rests on a broad foot
    return dict(mass=lambda g: P(g, 0.03) + 0.035 * g.noise(seed + 9, 1.6, 2), lo=(-m, -m, -0.12), hi=(m, m, z + half[2] + 0.12), h=0.0085, beds=b, wear=wear)


def outcrop(seed, blocks, top, wear):
    r = np.random.default_rng(seed); b = Beds(seed, dip=(0.22, 0.12), bed=(0.10, 0.30), joint=(0.25, 0.7), relief=0.065, soft=0.040, macro=0.09, facet=0.12); Q = [poly(r, c, h, 5, b, (0.70, 0.98)) for c, h in blocks]
    def mass(g):
        s = Q[0](g)
        for q in Q[1:]: s = np.minimum(s, q(g))
        return s + 0.04 * g.noise(seed + 9, 1.1, 2)
    return dict(mass=mass, lo=(-1.12, -1.12, -0.12), hi=(1.12, 1.12, top + 0.16), h=0.0105, beds=b, wear=wear)


def cliff(seed, H, wide=1.5, deep=0.75, lean=0.10, cut=None, box=None, corner=False, dip=(0.13, 0.08)):
    """A stretch of rock wall: a leaning, buttressed front, ends that turn away so neighbours interlock, a ragged top."""
    b = Beds(seed, dip=dip, bed=(0.10, 0.34), joint=(0.28, 0.85), relief=0.075, soft=0.055, macro=0.30, facet=0.15)
    def mass(g):
        set_ = lean * np.maximum(g.z, 0) + 0.20 * g.noise(seed + 11, (0.9, 0.9, 0.28), 2) - 0.14 - 0.12 * fade(0.9, 0.0, g.z)
        ends = 0.30 * fade(wide - 0.45, wide + 0.12, np.abs(g.x)) if not corner else 0
        front = -(g.y + deep) + set_ + ends; top = g.z - H - 0.34 * g.noise(seed + 12, (0.8, 0.8, 0.1), 2) + 0.10 * (g.y - deep)
        side = np.abs(g.x) - wide - 0.10 + 0.05 * g.noise(seed + 13, 1.0) + 0.05 * np.maximum(g.z, 0)
        if corner: side = np.maximum(-g.x - wide - 0.05, (g.x - wide) + set_ * 0.9); side = smax(side, ((g.x - wide) - (g.y + deep)) * 0.7071 + 0.34 + set_, 0.08)
        s = smax(smax(front, top, 0.05), side, 0.06); s = np.maximum(s, g.y - deep - 0.04)
        return cut(g, s) if cut else s
    m = box or (wide + 0.16, deep + 0.36)
    return dict(mass=mass, lo=(-m[0], -m[1], -0.12), hi=(m[0], deep + 0.08, H + 0.62), h=0.0125, beds=b, wear=0.12, top=H - 0.4, **({} if corner else dict(deep=deep)))


def mouth_a(g, s):
    """A low arched cave under the strata: wide at the lip, bending down and in for 1.45 units."""
    d = g.y + 1.0; w = 1.02 - 0.30 * np.clip(d, 0, 2) + 0.07 * g.noise(71, 1.3, 2); t = 1.62 - 0.42 * np.clip(d, 0, 2) + 0.10 * g.noise(72, 1.4, 2)
    arch = np.sqrt(((g.x - 0.12 * d) / w) ** 2 + (np.maximum(g.z + 0.15, 0) / (t + 0.15)) ** 2) - 1
    return smax(s, -smax(arch * 0.75, d - 1.55, 0.18), 0.05)


def threshold(seed, y0, wide, rakes):
    """Trodden earth on the cave floor, raked by claws where the beasts go in and out. Laid after the beds are cut."""
    r = np.random.default_rng(seed); G = []
    for _ in range(rakes):
        x, y, a = r.uniform(-0.62, 0.62) * wide, y0 + r.uniform(-0.05, 0.35), r.normal(0, 0.45); L = r.uniform(0.30, 0.55)
        G += [(x + (j - 1.5) * 0.072 * math.cos(a), y + (j - 1.5) * 0.072 * math.sin(a) + 0.03 * abs(j - 1.5), a, L * r.uniform(0.7, 1)) for j in range(4)]
    def lay(g, s):
        z = 0.035 + 0.030 * g.noise(seed, 2.2, 2) + 0.05 * np.clip(g.y - y0, 0, 2); px, py = g.x, g.y; cut = 0
        for x, y, a, L in G:
            u, v = -(px - x) * math.sin(a) + (py - y) * math.cos(a), (px - x) * math.cos(a) + (py - y) * math.sin(a); t = np.clip(u / L, 0, 1); w = 0.024 * np.sin(3.14 * np.clip(t, 0.04, 1)) ** 0.5
            m = (u > 0) & (u < L); cut = np.maximum(cut, m * 0.050 * np.sin(3.14 * t) ** 0.6 * np.clip(1 - (v / np.maximum(w, 1e-3)) ** 2, 0, 1)) - m * 0.014 * np.exp(-((np.abs(v) / np.maximum(w, 1e-3) - 1.5) / 0.4) ** 2)
        edge = np.maximum(np.sqrt((g.x / wide) ** 2 + np.minimum((g.y - y0) / 0.34, 0) ** 2) - 1, 0); return smin(s, g.z - z + cut + 0.30 * edge, 0.025)
    return lay


def mouth_b(g, s):
    """A slanting crack under a fallen bed, low and wide."""
    d = g.y + 0.80; u = g.x * 0.93 + g.z * 0.36; v = -g.x * 0.36 + g.z * 0.93
    w = 0.86 - 0.22 * np.clip(d, 0, 2) + 0.06 * g.noise(81, 1.4, 2); t = 0.86 - 0.24 * np.clip(d, 0, 2) + 0.07 * g.noise(82, 1.5, 2)
    q = (np.abs((u - 0.16) / w) ** 2.6 + np.abs(np.maximum(v + 0.05, 0) / t) ** 2.2) ** 0.45 - 1
    return smax(s, -smax(q * 0.6, d - 1.22, 0.16), 0.05)


def scree_mass(seed):
    r = np.random.default_rng(seed); b = Beds(seed, relief=0.01, soft=0.0, facet=0.03); P = []
    for i in range(46):
        s = float(np.clip(r.lognormal(-2.35, 0.42), 0.05, 0.24)); a, q = r.uniform(0, TAU), r.random() ** 0.6; x, y = 0.68 * q * math.cos(a), 0.50 * q * math.sin(a)
        z = 0.26 * (1 - q) ** 1.1 * r.uniform(0.6, 1) + s * 0.22; f = Beds(seed + i, dip=tuple(r.normal(0, 0.5, 2))); P.append((x, y, s, poly(r, (x, y, z), (s, s * r.uniform(0.6, 0.95), s * r.uniform(0.35, 0.65)), 5, f, (0.62, 0.95))))
    def mass(g):
        s = np.full(np.broadcast_shapes(g.x.shape, g.y.shape, g.z.shape), 0.3, np.float32)
        for x, y, r_, q in P:
            if g.x[0, 0, 0] < x + 2 * r_ and g.x[-1, 0, 0] > x - 2 * r_: s = np.minimum(s, q(g, 0.008))
        return np.minimum(s, np.sqrt((g.x / 0.78) ** 2 + (g.y / 0.58) ** 2) * 0.35 - 0.33 + g.z)
    return dict(mass=mass, lo=(-0.95, -0.75, -0.08), hi=(0.95, 0.75, 0.55), h=0.0085, beds=b, wear=0.15, rubble=True)


def rock_piece(name):
    if name == 'boulder_a': return boulder(11, (0.52, 0.46, 0.52), 0.75)
    if name == 'boulder_b': return boulder(23, (0.47, 0.45, 0.78), 0.45, lean=(0.30, 0.12), extra=9)
    if name == 'boulder_c': return boulder(37, (0.50, 0.44, 0.40), 0.30, extra=7, lean=(-0.12, 0.26))
    if name == 'boulder_d': return boulder(41, (0.48, 0.50, 0.66), 0.95, lean=(0.05, -0.18), extra=10)
    if name == 'outcrop_a': return outcrop(53, [((-0.28, 0.10, 0.74), (0.62, 0.72, 1.12)), ((0.45, -0.05, 0.42), (0.52, 0.66, 0.66)), ((-0.05, -0.55, 0.16), (0.72, 0.40, 0.32))], 1.95, 0.4)
    if name == 'outcrop_b': return outcrop(67, [((0.10, 0.22, 0.95), (0.55, 0.56, 1.22)), ((-0.52, 0.02, 0.58), (0.42, 0.66, 0.80)), ((0.56, -0.22, 0.36), (0.42, 0.56, 0.54)), ((-0.1, -0.64, 0.12), (0.62, 0.34, 0.26))], 2.4, 0.3)
    if name in ('slab_a', 'slab_b'):
        a = name == 'slab_a'; seed = 83 if a else 97; r = np.random.default_rng(seed); b = Beds(seed, dip=(0.05, 0.10) if a else (0.34, -0.12), bed=(0.05, 0.14), relief=0.03, soft=0.015, facet=0.05); P = poly(r, (0, 0, 0.10 if a else 0.16), (0.76, 0.50, 0.15) if a else (0.54, 0.42, 0.14), 5, b, (0.72, 0.96))
        return dict(mass=lambda g: P(g) + 0.02 * g.noise(seed, 1.8, 2), lo=(-0.95, -0.72, -0.10), hi=(0.95, 0.72, 0.62), h=0.0085, beds=b, wear=0.35)
    if name == 'scree': return scree_mass(103)
    if name == 'ledge':
        b = Beds(113, dip=(0.03, 0.06), bed=(0.07, 0.17), relief=0.07, soft=0.04, macro=0.12, facet=0.12, big=(0.2, 0.4))
        return dict(mass=lambda g: smax(smax(-(g.y + 0.46) + 0.16 * g.noise(114, (1.1, 1, 0.4), 2) + 0.10 * g.z, g.z - 0.46 - 0.12 * g.noise(115, (0.9, 0.9, 0.1), 2), 0.04), np.maximum(np.abs(g.x) - 1.55 + 0.08 * g.noise(116, 1.5), g.y - 0.5), 0.05),
                    lo=(-1.7, -0.72, -0.10), hi=(1.7, 0.56, 0.78), h=0.0105, beds=b, wear=0.4, top=0.25)
    if name == 'cliff_a': return cliff(127, 3.45)
    if name == 'cliff_b': return cliff(131, 3.05, lean=0.17)
    if name == 'cliff_c': return cliff(139, 3.85, lean=0.06, dip=(0.20, 0.05))
    if name == 'cliff_corner': return cliff(149, 3.5, wide=1.0, deep=1.0, corner=True, box=(1.36, 1.36))
    if name == 'crag_top':
        r = np.random.default_rng(151); b = Beds(151, dip=(0.13, 0.08), bed=(0.09, 0.24), relief=0.065, soft=0.04, macro=0.10, facet=0.13); Q = [poly(r, c, h, 5, b, (0.7, 0.98)) for c, h in (((-0.5, 0.05, 0.24), (0.62, 0.5, 0.50)), ((0.35, 0.1, 0.40), (0.52, 0.48, 0.66)), ((0.95, -0.05, 0.14), (0.36, 0.42, 0.34)))]
        return dict(mass=lambda g: np.minimum(np.minimum(Q[0](g), Q[1](g)), Q[2](g)) + 0.04 * g.noise(152, 1.2, 2), lo=(-1.4, -0.8, -0.12), hi=(1.5, 0.8, 1.35), h=0.0105, beds=b, wear=0.3)
    if name == 'den_mouth_a': return dict(cliff(163, 3.1, wide=2.0, deep=1.0, lean=0.10, cut=mouth_a), h=0.0145, den=(-1.0, 1.55), after=threshold(75, -1.0, 1.15, 7))
    if name == 'den_mouth_b': return dict(cliff(173, 2.15, wide=1.5, deep=0.80, lean=0.12, cut=mouth_b, dip=(-0.36, 0.05)), h=0.0125, den=(-0.8, 1.22), after=threshold(85, -0.8, 0.95, 5))
    raise SystemExit(f'unknown piece {name}')


# ------------------------------------------------------------------ bones: heads toward +X, resting on z 0 (single bones along X)
def bone_piece(name):
    k = 0.006
    if name == 'femur':
        f = lambda g: smin(smin(smin(chain(g, [(-0.17, 0, 0.03, 0.020), (-0.06, 0.004, 0.034, 0.0155), (0.06, 0.004, 0.034, 0.0150), (0.17, 0, 0.03, 0.021)]), ellipsoid(g, (-0.185, 0.026, 0.034), (0.026, 0.024, 0.024)), 0.014), ellipsoid(g, (-0.195, -0.016, 0.03), (0.024, 0.020, 0.022)), 0.012),
                           smin(ellipsoid(g, (0.188, 0.020, 0.03), (0.028, 0.020, 0.024)), ellipsoid(g, (0.188, -0.020, 0.03), (0.028, 0.020, 0.024)), 0.006), 0.014)
        return f, (-0.24, -0.07, -0.01), (0.24, 0.07, 0.08), 0.0028
    if name == 'rib':  # an arc in the XZ plane, head at the left foot
        a = np.linspace(2.75, 0.25, 12); pts = [(0.30 * math.cos(t) * (1 + 0.12 * math.sin(t)), 0.03 * math.sin(2 * t), 0.02 + 0.27 * math.sin(t), 0.0105 - 0.0030 * i / 11) for i, t in enumerate(a)]
        return (lambda g: smin(chain(g, pts, 0.004), ellipsoid(g, pts[0][:3], (0.017, 0.015, 0.018)), 0.01)), (-0.36, -0.06, -0.02), (0.36, 0.06, 0.34), 0.0038
    if name == 'vertebra':
        return (lambda g: np.maximum(smin(smin(smin(ellipsoid(g, (0, 0, 0.045), (0.040, 0.034, 0.032)), capsule(g, (0, 0, 0.06), (-0.03, 0, 0.165), 0.018, 0.009), 0.02), smin(capsule(g, (0, 0.02, 0.06), (-0.015, 0.095, 0.072), 0.013, 0.007), capsule(g, (0, -0.02, 0.06), (-0.015, -0.095, 0.072), 0.013, 0.007), k), 0.014), smin(capsule(g, (0.02, 0.02, 0.085), (0.052, 0.022, 0.09), 0.010, 0.008), capsule(g, (0.02, -0.02, 0.085), (0.052, -0.022, 0.09), 0.010, 0.008), k), 0.01),
                                   -capsule(g, (-0.09, 0, 0.082), (0.09, 0, 0.082), 0.0105, 0.0105))), (-0.07, -0.12, -0.01), (0.08, 0.12, 0.19), 0.0030
    if name == 'jaw':
        def f(g):
            s = None
            for y in (1, -1):
                q = smin(chain(g, [(-0.13, 0.060 * y, 0.085, 0.013), (-0.115, 0.058 * y, 0.032, 0.017), (0.0, 0.038 * y, 0.020, 0.015), (0.12, 0.014 * y, 0.022, 0.012)], 0.012), 9, k); s = q if s is None else smin(s, q, 0.01)
                for i in range(6): x = -0.05 + i * 0.027; s = np.minimum(s, capsule(g, (x, (0.040 - 0.16 * (x + 0.05)) * y, 0.026), (x + 0.002, (0.041 - 0.16 * (x + 0.05)) * y, 0.046), 0.0075, 0.0028))
                s = np.minimum(s, capsule(g, (0.118, 0.016 * y, 0.026), (0.112, 0.024 * y, 0.075), 0.0085, 0.0018))
            return s
        return f, (-0.17, -0.10, -0.01), (0.16, 0.10, 0.12), 0.0030
    if name == 'scapula':
        return (lambda g: smin(np.maximum(np.maximum(np.abs(g.z - 0.022 - 0.35 * g.y ** 2 - 0.02 * g.noise(5, 6)) - 0.0055, np.abs(g.y) - 0.010 - 0.40 * (g.x + 0.13)), np.maximum(g.x - 0.12 + 1.8 * g.y ** 2, -g.x - 0.14)), smin(capsule(g, (-0.135, 0, 0.024), (-0.11, 0, 0.024), 0.018, 0.013), capsule(g, (-0.10, 0.004, 0.03), (0.10, 0.02, 0.036), 0.009, 0.004), 0.008), 0.01)), (-0.18, -0.13, -0.01), (0.15, 0.13, 0.08), 0.0032
    if name == 'shard':
        return (lambda g: smax(np.maximum(capsule(g, (-0.07, 0, 0.012), (0.08, 0.006, 0.013), 0.017, 0.013), -capsule(g, (-0.1, 0.004, 0.022), (0.1, 0.006, 0.024), 0.010, 0.009)), (np.abs(g.x) - 0.072 + 1.6 * np.abs(g.y) + 0.02 * g.noise(3, 22)), 0.004)), (-0.11, -0.04, -0.01), (0.11, 0.04, 0.05), 0.0024
    if name == 'skull_beast':  # a barghest: long heavy canine skull, sagittal crest, fangs as long as a finger
        def f(g):
            s = smin(ellipsoid(g, (-0.125, 0, 0.112), (0.085, 0.056, 0.056)), ellipsoid(g, (-0.015, 0, 0.108), (0.080, 0.055, 0.045)), 0.025)  # braincase, frontals
            s = smin(s, chain(g, [(0.03, 0, 0.088, 0.044), (0.12, 0, 0.076, 0.035), (0.205, 0, 0.066, 0.030)], 0.02), 0.022); s = smin(s, ellipsoid(g, (-0.194, 0, 0.114), (0.024, 0.054, 0.046)), 0.028)  # muzzle, nuchal crest
            crest = np.maximum(np.abs(g.y) - 0.0045, np.maximum(g.z - 0.176 - 0.10 * (g.x + 0.21) + 0.9 * np.clip(g.x + 0.10, 0, 1), np.maximum(-g.x - 0.222, g.x - 0.0))); s = smin(s, np.maximum(crest, 0.11 - g.z), 0.012)
            for y in (1, -1):
                s = smin(s, ellipsoid(g, (-0.206, 0.020 * y, 0.074), (0.020, 0.015, 0.017)), 0.008); s = smin(s, ellipsoid(g, (-0.130, 0.032 * y, 0.066), (0.024, 0.017, 0.018)), 0.006)  # condyles, bullae
                s = smax(s, -ellipsoid(g, (0.022, 0.056 * y, 0.106), (0.034, 0.030, 0.026)), 0.006); s = smax(s, -ellipsoid(g, (-0.068, 0.072 * y, 0.105), (0.050, 0.026, 0.036)), 0.012)  # orbit, temporal fossa
                s = smin(s, chain(g, bent([(-0.150, 0.050 * y, 0.078, 0.012), (-0.120, 0.082 * y, 0.074, 0.0095), (-0.065, 0.100 * y, 0.074, 0.0095), (-0.005, 0.094 * y, 0.078, 0.0110), (0.040, 0.066 * y, 0.080, 0.0135), (0.070, 0.042 * y, 0.076, 0.012)]), 0.0004), 0.010)  # cheekbone, one sweep from ear to muzzle
                s = smin(s, capsule(g, (-0.022, 0.034 * y, 0.142), (-0.014, 0.062 * y, 0.126), 0.012, 0.0055), 0.012); s = smin(s, capsule(g, (-0.012, 0.094 * y, 0.080), (-0.014, 0.088 * y, 0.096), 0.009, 0.004), 0.008)  # the two horns that nearly close the orbit
                s = smax(s, -ellipsoid(g, (0.092, 0.040 * y, 0.074), (0.012, 0.012, 0.007)), 0.004)
            s = smax(s, -smin(ellipsoid(g, (0.228, 0.009, 0.082), (0.040, 0.009, 0.016)), ellipsoid(g, (0.228, -0.009, 0.082), (0.040, 0.009, 0.016)), 0.002), 0.004); s = smax(s, -(g.z - 0.046 + 0.004 * fade(0.0, -0.1, g.x)), 0.006); s = smax(s, -ellipsoid(g, (0.09, 0, 0.040), (0.11, 0.022, 0.013)), 0.006)
            for y in (1, -1):
                for x, r, l in ((0.028, 0.0095, 0.016), (0.050, 0.0125, 0.026), (0.076, 0.0100, 0.020), (0.098, 0.0085, 0.017), (0.118, 0.0075, 0.015), (0.137, 0.0060, 0.012)): c = (0.046 - 0.145 * (x - 0.03)) * y; s = smin(s, np.maximum(capsule(g, (x, c, 0.052), (x - 0.003, c * 1.03, 0.049 - l), r, 0.0022), np.abs(g.y - c) - 0.0055), 0.003)
                s = smin(s, chain(g, [(0.176, 0.024 * y, 0.066, 0.0135), (0.188, 0.030 * y, 0.040, 0.0100), (0.189, 0.033 * y, 0.016, 0.0070), (0.180, 0.034 * y, -0.008, 0.0016)], 0.004), 0.005)
                for i in range(3): s = smin(s, capsule(g, (0.222 - 0.006 * i, (0.0045 + 0.0085 * i) * y, 0.052), (0.228 - 0.006 * i, (0.0045 + 0.0085 * i) * y, 0.030 - 0.004 * (i == 2)), 0.0052, 0.0020), 0.002)
            return s
        return f, (-0.25, -0.13, -0.016), (0.27, 0.13, 0.20), 0.0030
    if name == 'skull_horse':  # a long wedge: small braincase, ringed orbit far back, deep cheeks full of teeth, a gap, the nippers
        def f(g):
            t = np.clip((g.x + 0.09) / 0.29, 0, 1); top, bot = 0.186 - 0.082 * t, 0.052 + 0.020 * fade(0.62, 0.95, t); cz, hz = (top + bot) / 2, (top - bot) / 2; w = (0.057 - 0.029 * t) * (1 - 0.30 * np.clip((g.z - cz) / hz, -0.2, 1)); q = ((np.abs(g.y) / w) ** 2.7 + (np.abs(g.z - cz) / hz) ** 2.7) ** (1 / 2.7) - 1
            s = smax(q * 0.030, np.abs(g.x - 0.045) - 0.125, 0.012); s = smin(s, ellipsoid(g, (-0.170, 0, 0.142), (0.080, 0.046, 0.044)), 0.018); s = smin(s, ellipsoid(g, (-0.085, 0, 0.164), (0.075, 0.066, 0.026)), 0.016)  # face, braincase, forehead
            s = smin(s, ellipsoid(g, (-0.234, 0, 0.148), (0.024, 0.041, 0.036)), 0.030); s = smin(s, chain(g, [(0.12, 0, 0.106, 0.024), (0.170, 0, 0.100, 0.017), (0.222, 0, 0.090, 0.0055)], 0.01), 0.010)  # poll, nasal bones ending in a free point
            for y in (1, -1):
                s = smin(s, chain(g, [(0.12, 0.024 * y, 0.074, 0.020), (0.185, 0.017 * y, 0.066, 0.0145), (0.240, 0.012 * y, 0.050, 0.0165)], 0.012), 0.010); s = smin(s, ellipsoid(g, (-0.252, 0.018 * y, 0.108), (0.017, 0.014, 0.018)), 0.008)
                s = smax(s, -ellipsoid(g, (-0.092, 0.080 * y, 0.146), (0.029, 0.040, 0.026)), 0.005); s = smax(s, -ellipsoid(g, (-0.155, 0.070 * y, 0.146), (0.036, 0.022, 0.028)), 0.010)
                ring = np.sqrt((np.hypot((g.x + 0.092), (g.z - 0.146) * 1.08) - 0.0315) ** 2 + ((g.y * y - 0.066 + 0.25 * (g.z - 0.146)) * 0.8) ** 2) - 0.0075; s = smin(s, ring, 0.010)  # the eye socket is closed all round
                s = smin(s, chain(g, bent([(-0.215, 0.044 * y, 0.128, 0.011), (-0.170, 0.074 * y, 0.126, 0.0095), (-0.115, 0.078 * y, 0.118, 0.0105), (-0.050, 0.066 * y, 0.110, 0.0105), (0.045, 0.049 * y, 0.100, 0.0060)]), 0.0004), 0.010)  # cheekbone running on as the facial crest
                s = smax(s, -ellipsoid(g, (0.085, 0.046 * y, 0.104), (0.010, 0.010, 0.005)), 0.003)
            s = smax(s, -ellipsoid(g, (0.205, 0, 0.078), (0.055, 0.013, 0.014)), 0.005); s = smax(s, -(g.z - 0.096 + 0.050 * fade(-0.13, -0.08, g.x) + 0.030 * fade(0.13, 0.24, g.x)), 0.010); s = smax(s, -ellipsoid(g, (0.03, 0, 0.050), (0.13, 0.024, 0.016)), 0.006)
            for y in (1, -1):
                u = (g.x + 0.078) / 0.0262; k = np.abs(u - np.round(u)) * 0.0262; row = np.maximum(np.abs(g.x) - 0.0785, np.abs(g.y * y - 0.0355 + 0.085 * g.x) - 0.0118 + 0.0045 * np.exp(-(k / 0.0022) ** 2) + 0.0012 * np.cos(u * TAU * 2)); s = smin(s, smax(row, np.abs(g.z - 0.050) - 0.020 - 0.0018 * np.cos(u * TAU), 0.003), 0.004)  # six cheek teeth in one battery
                for i in range(3): s = smin(s, chain(g, [(0.244 - 0.007 * i, (0.0055 + 0.0088 * i) * y, 0.046, 0.0072), (0.258 - 0.008 * i, (0.0055 + 0.0092 * i) * y, 0.030, 0.0064), (0.264 - 0.009 * i, (0.0050 + 0.0090 * i) * y, 0.016, 0.0048)], 0.003), 0.0018)
            return s
        return f, (-0.29, -0.13, -0.004), (0.30, 0.13, 0.22), 0.0032
    raise SystemExit(name)


def claw_post():
    """A dead trunk, snapped at the top, bark torn away in long parallel gouges down to pale wood."""
    r = np.random.default_rng(211); cuts = []
    for _ in range(11):
        a = r.uniform(0, TAU) if len(cuts) > 14 else r.normal(-1.57, 0.7); z = r.uniform(0.62, 1.15); L = r.uniform(0.28, 0.55); sl = r.normal(0.12, 0.18)
        for j in range(4): o = (j - 1.5) * 0.30 + r.normal(0, 0.03); cuts.append((a + o, z + r.normal(0, 0.04) - 0.03 * abs(j - 1.5), L * r.uniform(0.75, 1), sl, r.uniform(0.018, 0.032)))
    def f(g):
        cx, cy = 0.05 * np.sin(g.z * 1.7), 0.03 * np.sin(g.z * 2.3 + 1); x, y = g.x - cx, g.y - cy; th = np.arctan2(y, x); q = np.hypot(x, y)
        R = 0.155 - 0.022 * g.z + 0.10 * np.exp(-np.maximum(g.z, -0.1) / 0.10) * (0.55 + 0.45 * np.cos(th * 5 + 1)) + 0.008 * np.cos(th * 3 + g.z * 2)
        bark = 0.010 * np.sin(th * 17 + 3 * g.noise(5, 3, 2)) + 0.010 * g.noise(6, (9, 9, 2.2), 2); peeled = fade(0.1, 0.7, g.noise(7, (2.2, 2.2, 1.1), 2) + 0.9 * fade(0.35, 0.75, g.z) * fade(1.25, 1.05, g.z) - 0.15)
        d = q - R - bark * (1 - peeled) + 0.016 * peeled
        for a, z, L, sl, dep in cuts:
            t = np.clip((z - g.z) / L, 0, 1); da = (th - a - sl * t + math.pi) % TAU - math.pi; w = 0.0095 * np.sin(np.pi * np.clip(t * 0.94 + 0.05, 0, 1)) ** 0.6 + 0.002; m = np.abs(da * R) / w
            d = d + dep * np.sin(np.pi * np.clip(t * 0.9 + 0.08, 0, 1)) ** 0.7 * np.clip(1 - m * m, 0, 1) * ((g.z < z) & (g.z > z - L)) - 0.004 * np.exp(-((m - 1.4) / 0.35) ** 2) * ((g.z < z) & (g.z > z - L))
        top = g.z - 1.30 - 0.20 * g.noise(8, (11, 11, 0.4), 2) - 0.9 * (x * 0.6 + y * 0.5); return np.maximum(d * 0.85, top * 0.6)
    return f, (-0.36, -0.36, -0.10), (0.36, 0.36, 1.72), 0.0058


# ------------------------------------------------------------------ meshes
def quads(D, ax):
    import openvdb as vdb
    h = float(ax[0][1] - ax[0][0]); g = vdb.FloatGrid(1.0); D = D.copy(); D[[0, -1]] = 1; D[:, [0, -1]] = 1; D[:, :, -1] = 1; D[:, :, 0] = 1
    g.copyFromArray(np.clip(D / h, -4, 4)); g.background = 4.0; p, t, q = g.convertToPolygons(0.0); p = p * h + [a[0] for a in ax]
    F = np.concatenate([q, np.c_[t, t[:, 2]]]) if len(t) else q
    return p.astype(np.float32), F.astype(np.int32)


def refine(P, F):
    """One Catmull-Clark step on a closed quad mesh (the modifier needs 8 GB for the cliffs, this 0.4)."""
    n, m = len(P), len(F); a, b = F.ravel().astype(np.int64), np.roll(F, -1, 1).ravel().astype(np.int64); keys, e = np.unique(np.minimum(a, b) * n + np.maximum(a, b), return_inverse=True); e = e.reshape(-1); A, B = keys // n, keys % n; k = len(keys)
    gather = lambda i, V, size: np.stack([np.bincount(i, V[:, c], size) for c in range(3)], 1); mid = P[F].mean(1); of = np.repeat(mid, 4, 0); edge = (P[A] + P[B] + gather(e, of, k)) / (2 + np.bincount(e, minlength=k))[:, None]
    val = np.bincount(a, minlength=n)[:, None]; ring = (P[A] + P[B]) / 2; R = (gather(A, ring, n) + gather(B, ring, n)) / np.maximum(np.bincount(A, minlength=n) + np.bincount(B, minlength=n), 1)[:, None]; V = (gather(a, of, n) / val + 2 * R + (val - 3) * P) / val
    e = e.reshape(m, 4) + n; c = np.arange(m) + n + k; return np.concatenate([V, edge, mid]).astype(np.float32), np.concatenate([np.stack([F[:, i], e[:, i], c, e[:, i - 1]], 1) for i in range(4)]).astype(np.int32)


def biggest(P, F, keep_all=False, least=60):
    """Drops loose crumbs of the solid (all but the largest shell, or all shells under `least` vertices)."""
    lab = np.arange(len(P)); E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 3]]])
    while True:
        m = np.minimum(lab[E[:, 0]], lab[E[:, 1]]); new = lab.copy(); np.minimum.at(new, E[:, 0], m); np.minimum.at(new, E[:, 1], m); new = new[new]; new = new[new]
        if (new == lab).all(): break
        lab = new
    ids, inv, cnt = np.unique(lab, return_inverse=True, return_counts=True); ok = (cnt >= least) if keep_all else (cnt == cnt.max()); v = ok[inv]
    idx = np.cumsum(v) - 1; return P[v], idx[F[v[F[:, 0]]]].astype(np.int32)


def to_object(name, P, F, smooth=True):
    import bpy
    tri = F[:, 2] == F[:, 3] if F.shape[1] == 4 else np.zeros(len(F), bool); size = np.where(tri, 3, F.shape[1]); loops = F[~np.c_[np.zeros((len(F), F.shape[1] - 1), bool), tri]]
    me = bpy.data.meshes.new(name); me.vertices.add(len(P)); me.vertices.foreach_set('co', P.astype(np.float32).ravel()); me.loops.add(len(loops)); me.loops.foreach_set('vertex_index', loops.astype(np.int32))
    me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.r_[0, np.cumsum(size)[:-1]].astype(np.int32)); me.update(calc_edges=True); me.validate(); me.polygons.foreach_set('use_smooth', np.full(len(me.polygons), smooth))
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob


def modified(ob, kind, **kw):
    """Applies one modifier."""
    import bpy
    m = ob.modifiers.new(kind, kind); [setattr(m, k, v) for k, v in kw.items()]
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); old = ob.data; ob.modifiers.clear(); ob.data = me; bpy.data.meshes.remove(old); return ob


def verts(ob):
    n = len(ob.data.vertices); P = np.empty(n * 3, np.float32); ob.data.vertices.foreach_get('co', P); Q = np.empty(n * 3, np.float32); ob.data.vertices.foreach_get('normal', Q); return P.reshape(-1, 3), Q.reshape(-1, 3)


def attr(ob, name, v):
    ob.data.attributes.new(name, 'FLOAT', 'POINT').data.foreach_set('value', np.asarray(v, np.float32))


def only(*obs):
    import bpy
    bpy.ops.object.select_all(action='DESELECT') if bpy.context.object is None or bpy.context.object.mode == 'OBJECT' else None
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[-1]


def light_mesh(name, P, F, tris, drop=None, back=None):
    """Decimates the solid to its budget, drops faces nobody sees, unwraps it with even texel density (backs at half)."""
    import bpy
    low = to_object(name, P, F); n = sum(len(p.vertices) - 2 for p in low.data.polygons); modified(low, 'DECIMATE', ratio=min(1, tris * (1.04 if drop is not None else 1) / n), use_collapse_triangulate=True); low.name = name
    if drop is not None:
        import bmesh
        bm = bmesh.new(); bm.from_mesh(low.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if drop(f)], context='FACES'); bm.to_mesh(low.data); bm.free()
    only(low); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(74), island_margin=0.002, area_weight=0.6, correct_aspect=False)
    bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    if back is not None:
        me = low.data; n = len(me.loops); uv = np.empty(n * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); poly_ = np.repeat(np.arange(len(me.polygons)), [len(p.loop_indices) for p in me.polygons]); B = np.array([back(p) for p in me.polygons])
        uv[B[poly_]] *= 0.5; me.uv_layers.active.data.foreach_set('uv', uv.ravel())
    only(low); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, margin_method='FRACTION', margin=0.0022, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
    return low


def rocky(d, h, rough=None):
    """The slab function of a rock: its mass, broken up wherever the surface can fall (near the surface of a rough pass)."""
    b = d['beds']
    def fn(g):
        s = np.broadcast_to(d['mass'](g), np.broadcast_shapes(g.x.shape, g.y.shape, g.z.shape)).astype(np.float32); near = (s > -0.62) & (s < 0.12); C = b.frame(g); s = s + 0.12
        if rough is not None:
            i = [np.clip(np.round((a - r[0]) / (r[1] - r[0])).astype(int), 0, len(r) - 1) for a, r in zip((g.x.ravel(), g.y.ravel(), g.z.ravel()), rough[1])]; far = rough[0][np.ix_(*i)]; near &= np.abs(far) < 7 * h; s = np.where(near, s, far)
        if near.any():
            r = b.recess(*(np.broadcast_to(c, s.shape)[near] for c in C), 1.6 * h)
            if 'deep' in d: r = r * (1 - 0.8 * fade(0.0, 0.5, np.broadcast_to(g.y, s.shape)[near] / d['deep']))  # calm backs: a cave cut from both sides must keep its wall
            s[near] += r - 0.12
        s = s + 0.008 * g.noise(b.seed + 20, 7, 2) * (near if rough is not None else 1); return (d['after'](g, s) if 'after' in d else s), C
    return fn


def volume(name):
    """The rock's solid on its voxel grid, weathered: a plain-Python stage, so it does not hold Blender."""
    d = rock_piece(name); h = d['h']; seed = d['beds'].seed; t0 = time.time(); D, _, ax = solid(rocky(d, 2 * h), d['lo'], d['hi'], 2 * h); D, T, ax = solid(rocky(d, h, (D, ax)), d['lo'], d['hi'], h); B1 = smooth3(D, 0.9); del D; B4 = smooth3(B1, 3.2)
    for i in range(0, B1.shape[0], 24):  # sharp where it broke, round where it weathered, chipped along the edges
        g = Slab(ax, i, min(len(ax[0]), i + 24)); s = slice(i, i + 24); edge = B4[s] - B1[s]; wear = np.clip(d['wear'] + 0.55 * g.noise(seed + 21, 1.1, 2), 0, 1)
        bite = fade(0.10, 0.75, g.noise(seed + 22, 5.5, 2)); B1[s] = B1[s] + edge * (0.55 * wear + 0.8 * bite * (1 - wear)); B4[s] = edge
    DEN.mkdir(parents=True, exist_ok=True); np.savez(DEN / f'{name}_solid.npz', B=np.clip(B1 / h, -4, 4).astype(np.float16), E=(B4 / h).astype(np.float16), T=np.stack(T)); print(f'{name}: volume {B1.shape} {time.time() - t0:.0f} s', flush=True)


def sculpt_rock(name):
    d = rock_piece(name); b = d['beds']; h = d['h']; seed = b.seed; ax = [np.arange(a, c + h, h, dtype=np.float32) for a, c in zip(d['lo'], d['hi'])]; z = np.load(DEN / f'{name}_solid.npz')
    P, F = quads(z['B'].astype(np.float32) * h, ax); P, F = biggest(P, F, d.get('rubble')); print(f'{name}: {len(F)} quads', flush=True); B4 = z['E']; T = z['T']
    den = d.get('den'); base = d['lo'][2] + 2.5 * h
    # nobody sees the underside; the cave floor stays
    drop = lambda f: f.normal.z < -0.75 and f.calc_center_median().z < base; back = (lambda p: p.normal.y > 0.55 and p.center.y > ax[1][-1] - 0.25) if name.startswith(('cliff', 'den', 'ledge')) else None
    low = light_mesh(name, P, F, ROCKS[name], drop, back)
    hi = to_object(name + '_hi', *refine(P, F)); P, Q = verts(hi)
    U, V, t = (sample(A, ax, P) for A in T); cav = sample(B4, ax, P); part, joint, tone, soft = b.lines(U, V, t); brk = fbm(P, seed + 30, 3, 3)
    up = Q[:, 2]; damp = fbm(P, seed + 31, 0.9, 3); tilt = up + 0.30 * brk - 0.10 * cav
    moss = fade(0.62, 1.02, tilt + 0.34 * damp) * fade(0.30, 0.62, up + 0.12 * brk) + 0.6 * fade(0.5, 1.3, -cav * 0.8 + 0.6 * damp) * fade(-0.1, 0.45, up); moss = np.clip(moss, 0, 1) * fade(-0.75, 0.15, damp + 0.25)
    soil = fade(0.72, 0.92, up + 0.12 * brk) * fade(d['top'], d['top'] + 0.25, P[:, 2]) if 'top' in d else 0 * up
    inside = np.zeros(len(P), np.float32)
    if den: y0, deep = den; soil = np.maximum(soil, fade(0.55, 0.8, up) * (P[:, 2] < 0.24) * (np.abs(P[:, 0]) < 1.3) * (P[:, 1] < y0 + deep)); inside = fade(0.10, deep - 0.15, P[:, 1] - y0) * (P[:, 1] < y0 + deep + 0.12) * (Q[:, 1] < 0.6) * (P[:, 2] < (1.8 if name.endswith('a') else 1.5)) * (np.abs(P[:, 0]) < 1.25); moss *= 1 - inside
    crack = np.exp(-(part / 0.0065) ** 2) * fade(-0.35, 0.35, brk + 0.25 * soft) * 0.8 + np.exp(-(joint / 0.0055) ** 2) * fade(0.0, 0.6, fbm(P, seed + 33, 1.7, 2)); crack = np.clip(crack, 0, 1) * (1 - 0.8 * np.clip(moss + soil, 0, 1))
    fine = fbm(P, seed + 34, 14, 3); lump = fbm(P, seed + 35, 22, 2); rub = np.clip(np.abs(fbm(P, seed + 36, 9, 3)) * 2, 0, 1); Q3 = np.stack([U, V, t], 1).astype(np.float32); worn = np.clip(d['wear'] + 0.5 * fbm(P, seed + 37, 1.2, 2), 0, 1)
    chip = (0.030 * facets(Q3 * np.float32([5, 5, 9]), seed + 38) + 0.013 * facets(Q3 * np.float32([15, 15, 24]), seed + 39)) * (1 - 0.75 * worn) * (1 - 0.85 * fade(0.5, 1.4, np.abs(cav)))  # conchoidal breaks, planes meeting in sharp edges
    disp = (0.0035 * fine - chip) * (1 - moss) * (1 - soil) - 0.016 * crack + moss * (0.016 + 0.012 * lump) + soil * (0.012 + 0.012 * lump) - 0.004 * (1 - rub) * (1 - moss) * fade(0, 0.4, brk)
    P += Q * disp[:, None].astype(np.float32); hi.data.vertices.foreach_set('co', P.ravel()); hi.data.update()
    for k, v in (('t', t), ('tone', tone), ('moss', moss), ('soil', soil), ('crack', crack), ('cav', cav), ('inside', inside)): attr(hi, k, v)
    save(name, low, hi)


def sculpt_bone(name):
    f, lo, hi_, h = claw_post() if name == 'claw_post' else bone_piece(name); post = name == 'claw_post'
    D, _, ax = solid(lambda g: (f(g) + (0 if post else 0.0016 * g.noise(3, 16, 2) + 0.0035 * np.clip(g.noise(4, 9, 2) - 0.55, 0, 1)), 0), lo, hi_, h, 8); B = smooth3(D, 0.8); E = smooth3(B, 2.6) - B
    P, F = quads(B, ax); P, F = biggest(P, F); low = light_mesh(name, P, F, BONES[name], (lambda f: f.normal.z < -0.7 and f.calc_center_median().z < lo[2] + 3 * h) if post else None)
    hi = to_object(name + '_hi', *refine(P, F)); P, Q = verts(hi); s = 1 if post else 4; attr(hi, 'cav', sample(E, ax, P) / h); n = fbm(P, 7, 9 * s, 3)
    if post:
        th = np.arctan2(P[:, 1], P[:, 0]); q = np.hypot(P[:, 0] - 0.05 * np.sin(P[:, 2] * 1.7), P[:, 1] - 0.03 * np.sin(P[:, 2] * 2.3 + 1)); R = 0.155 - 0.022 * P[:, 2] + 0.10 * np.exp(-np.maximum(P[:, 2], -0.1) / 0.10) * (0.55 + 0.45 * np.cos(th * 5 + 1)) + 0.008 * np.cos(th * 3 + P[:, 2] * 2)
        raw = np.clip(fade(-0.006, -0.018, q - R) + fade(0.35, 0.75, Q[:, 2]) * (P[:, 2] > 0.8), 0, 1); fib = fbm(P * [1, 1, 0.09], 9, 130, 2); P += Q * (0.0022 * fib * raw + 0.004 * n * (1 - raw))[:, None].astype(np.float32); attr(hi, 'raw', raw); attr(hi, 'deep', fade(-0.018, -0.045, q - R))
    else: P += Q * (0.0010 * n)[:, None].astype(np.float32)
    hi.data.vertices.foreach_set('co', P.ravel()); hi.data.update(); save(name, low, hi)


def save(name, low, hi):
    import bpy
    DEN.mkdir(parents=True, exist_ok=True); V, _ = verts(low)
    if name.startswith(('boulder', 'outcrop', 'slab', 'scree', 'crag')):  # origin in the middle of what touches the ground plan
        from mathutils import Matrix
        for o in (low, hi): o.data.transform(Matrix.Translation((*(-(V[:, :2].min(0) + V[:, :2].max(0)) / 2).tolist(), 0)))
    area = sum(p.area for p in low.data.polygons); me = low.data; uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); me.calc_loop_triangles()
    L = np.array([t.loops[:] for t in me.loop_triangles]); a, b, c = uv[L[:, 0]], uv[L[:, 1]], uv[L[:, 2]]; ua = np.abs((b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0])) / 2; ta = np.array([t.area for t in me.loop_triangles])
    # length of the UV square in units: how many texels a side needs per texel/unit
    side = math.sqrt(np.median((ta / np.maximum(ua, 1e-12))[ta > np.median(ta)])); V, _ = verts(low); info = dict(tris=len(L), area=round(area, 3), side=round(side, 4), fill=round(float(ua.sum()), 3), lo=V.min(0).round(3).tolist(), hi=V.max(0).round(3).tolist(), high=len(hi.data.polygons))
    (DEN / f'{name}.json').write_text(json.dumps(info)); print(name, info, flush=True); bpy.ops.wm.save_as_mainfile(filepath=str(DEN / f'{name}.blend'), compress=True)


def sculpt(name):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    (sculpt_rock if name in ROCKS else sculpt_bone)(name)


# ------------------------------------------------------------------ shading of the high meshes, and the bake
class Nodes:
    """A few words to write a shader with."""
    def __init__(s, name):
        import bpy
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear(); s.pos = s.node('ShaderNodeNewGeometry').outputs['Position']

    def node(s, kind, _in=None, **kw):
        n = s.t.nodes.new(kind); [setattr(n, k, v) for k, v in kw.items()]
        for k, v in (_in or {}).items(): s.put(n.inputs[k], v)
        return n

    def put(s, sock, v):
        if hasattr(v, 'is_output'): s.t.links.new(v, sock)
        elif sock.type == 'RGBA': sock.default_value = (*np.asarray(v, float)[:3], 1)
        else: sock.default_value = v

    def attr(s, n): return s.node('ShaderNodeAttribute', attribute_name=n).outputs['Fac']
    def math(s, op, a, b=0.0, c=0.0): n = s.node('ShaderNodeMath', operation=op); s.put(n.inputs[0], a); s.put(n.inputs[1], b); s.put(n.inputs[2], c); return n.outputs[0]
    def mul(s, a, b): return s.math('MULTIPLY', a, b)
    def add(s, a, b): return s.math('ADD', a, b)
    def ramp(s, v, a, b, lo=0.0, hi=1.0): return s.node('ShaderNodeMapRange', {'Value': v, 'From Min': a, 'From Max': b, 'To Min': lo, 'To Max': hi}, interpolation_type='SMOOTHSTEP').outputs[0]
    def mix(s, a, b, t): n = s.node('ShaderNodeMix', data_type='RGBA'); s.put(n.inputs[0], t); s.put(n.inputs[6], a); s.put(n.inputs[7], b); return n.outputs[2]
    def dim(s, c, f): n = s.node('ShaderNodeVectorMath', operation='SCALE'); s.put(n.inputs[0], c); s.put(n.inputs['Scale'], f); return n.outputs[0]
    def at(s, scale, vec=None): n = s.node('ShaderNodeVectorMath', operation='MULTIPLY'); s.put(n.inputs[0], vec or s.pos); s.put(n.inputs[1], scale); return n.outputs[0]
    def noise(s, scale, detail=4, rough=0.6, vec=None, dist=0.0): return s.node('ShaderNodeTexNoise', {'Vector': vec or s.pos, 'Scale': scale, 'Detail': detail, 'Roughness': rough, 'Distortion': dist}).outputs[0]
    def cells(s, scale, feature='F1', vec=None, rnd=1.0): return s.node('ShaderNodeTexVoronoi', {'Vector': vec or s.pos, 'Scale': scale, 'Randomness': rnd}, feature=feature)

    def finish(s, col, rough, height, dist):
        bump = s.node('ShaderNodeBump', {'Height': height, 'Distance': dist, 'Strength': 1.0}); p = s.node('ShaderNodeBsdfPrincipled', {'Base Color': col, 'Roughness': rough, 'Normal': bump.outputs[0]}); s.t.links.new(p.outputs[0], s.node('ShaderNodeOutputMaterial').inputs[0]); return s.m


def rock_shader():
    s = Nodes('rock_hi'); t, tone, moss, soil, crack, cav, inside = (s.attr(k) for k in ('t', 'tone', 'moss', 'soil', 'crack', 'cav', 'inside')); sep = s.node('ShaderNodeSeparateXYZ', {0: s.pos}); nz = s.node('ShaderNodeSeparateXYZ', {0: s.node('ShaderNodeNewGeometry').outputs['Normal']}).outputs[2]
    warp = s.node('ShaderNodeVectorMath', {0: s.pos, 1: s.node('ShaderNodeTexNoise', {'Vector': s.pos, 'Scale': 2.5, 'Detail': 4}).outputs[1]}, operation='ADD').outputs[0]; warp = s.node('ShaderNodeVectorMath', {0: s.pos, 1: s.dim(warp, 0.09)}, operation='ADD').outputs[0]; warp = s.at((1.0, 1.0, 1.7), warp)
    big, mid, fine = s.noise(1.6, 8, 0.62), s.noise(7, 8, 0.68), s.noise(55, 5, 0.7)
    lam = s.node('ShaderNodeCombineXYZ', {0: s.mul(sep.outputs[0], 0.7), 1: s.mul(sep.outputs[1], 0.7), 2: s.mul(t, 26.0)}).outputs[0]; lamina = s.noise(1.6, 6, 0.65, lam, 0.4)
    c = s.mix(lin(0x4f5964), lin(0x7f878d), s.ramp(s.add(s.mul(big, 0.55), s.mul(mid, 0.45)), 0.34, 0.66)); c = s.mix(c, lin(0x9a9d9b), s.mul(s.ramp(lamina, 0.55, 0.78), 0.50)); c = s.mix(c, lin(0x3c434c), s.mul(s.ramp(lamina, 0.46, 0.28), 0.65))
    c = s.dim(c, s.ramp(tone, -2.0, 2.0, 0.72, 1.30)); c = s.dim(c, s.ramp(fine, 0.30, 0.72, 0.72, 1.26))
    grain = s.cells(210).outputs['Color']; c = s.mix(c, s.node('ShaderNodeMix', {0: 1.0, 6: c, 7: grain}, data_type='RGBA', blend_type='OVERLAY').outputs[2], 0.07)
    c = s.mix(c, lin(0x7a6248), s.mul(s.ramp(s.noise(2.3, 7, 0.65), 0.55, 0.75), 0.55))  # iron
    streak = s.noise(1.0, 6, 0.62, s.at((7.0, 7.0, 0.55)), 0.3); wet = s.mul(s.ramp(streak, 0.52, 0.70), s.ramp(nz, 0.55, 0.0)); c = s.dim(c, s.ramp(wet, 0, 1, 1.0, 0.56))
    hair = s.cells(3.1, 'DISTANCE_TO_EDGE', warp).outputs['Distance']; hair2 = s.cells(8.0, 'DISTANCE_TO_EDGE', warp).outputs['Distance']
    net = s.math('MAXIMUM', s.mul(s.ramp(hair, 0.013, 0.003), s.ramp(s.noise(1.9, 3), 0.52, 0.66)), s.mul(s.mul(s.ramp(hair2, 0.022, 0.006), s.ramp(s.noise(2.7, 3), 0.58, 0.70)), 0.7))
    ao = s.node('ShaderNodeAmbientOcclusion', {'Distance': 0.09}, samples=8).outputs['AO']; dirt = s.math('MAXIMUM', s.math('MAXIMUM', s.mul(crack, 0.95), s.mul(net, 0.75)), s.ramp(ao, 0.62, 0.22)); c = s.mix(c, lin(0x28241f), s.mul(dirt, 0.82))
    c = s.mix(c, s.dim(c, 1.45), s.mul(s.ramp(cav, 0.35, 1.3), 0.55))  # edges rubbed pale
    # lichen: crusts with a paler rim, on open faces only
    lw = s.node('ShaderNodeVectorMath', {0: s.pos, 1: s.dim(s.node('ShaderNodeTexNoise', {'Vector': s.pos, 'Scale': 14.0, 'Detail': 5}).outputs[1], 0.10)}, operation='ADD').outputs[0]
    for scale, r, col, amt, sd in ((5.2, 0.30, 0x9ba28e, 0.72, 1.1), (11.0, 0.33, 0xb0b09c, 0.62, 5.3), (8.0, 0.26, 0x9c8440, 0.62, 9.7)):
        v = s.cells(scale, 'F1', s.node('ShaderNodeVectorMath', {0: lw, 1: (sd, sd * 2, sd * 3)}, operation='ADD').outputs[0]); d = s.add(v.outputs['Distance'], s.add(s.mul(s.add(s.noise(38, 4, 0.7), -0.5), 0.30), s.mul(s.add(s.noise(120, 3, 0.7), -0.5), 0.25))); pick = s.ramp(s.node('ShaderNodeSeparateColor', {0: v.outputs['Color']}).outputs[0], 0.58, 0.62)
        body = s.mul(s.ramp(d, r, r - 0.05), s.ramp(d, 0.0, r, 0.45, 1.0)); where = s.mul(s.mul(pick, s.ramp(s.noise(1.4, 4), 0.42, 0.58)), s.mul(s.ramp(dirt, 0.5, 0.1), s.ramp(inside, 0.25, 0.0))); c = s.mix(c, s.dim(lin(col), s.ramp(fine, 0.3, 0.7, 0.75, 1.15)), s.mul(s.mul(body, where), amt))
    mn, mf = s.noise(38, 5, 0.7), s.noise(150, 3, 0.7); rag = s.add(s.add(s.mul(s.add(mn, -0.5), 1.3), s.mul(s.add(mf, -0.5), 1.0)), s.mul(s.add(s.noise(11, 5, 0.65), -0.5), 1.1)); mb = s.add(moss, rag); mm = s.ramp(mb, 0.46, 0.72)
    green = s.mix(s.mix(lin(0x28330f), lin(0x59682a), s.ramp(mn, 0.30, 0.68)), lin(0x7d8a3c), s.mul(s.ramp(mf, 0.50, 0.75), 0.6)); green = s.mix(green, lin(0x5e4f2a), s.mul(s.ramp(s.noise(4.0, 4), 0.54, 0.70), 0.5)); green = s.mix(green, lin(0x4a4526), s.mul(s.ramp(mb, 1.05, 0.55), 0.75)); green = s.dim(green, s.ramp(big, 0.35, 0.65, 0.72, 1.12)); c = s.mix(c, green, mm)  # dying back at the edges
    sm = s.ramp(s.add(soil, s.mul(s.add(mid, -0.5), 0.8)), 0.45, 0.62); earth = s.mix(lin(0x2f261d), lin(0x5b4a39), s.ramp(s.noise(48, 6, 0.75), 0.32, 0.68)); earth = s.mix(earth, green, s.ramp(s.noise(5.5, 5), 0.46, 0.58)); c = s.mix(c, earth, sm)
    foot = s.mul(s.ramp(s.add(sep.outputs[2], s.mul(s.add(mid, -0.5), 0.35)), 0.26, -0.02), 0.65); c = s.mix(c, lin(0x3b3128), s.mul(foot, s.ramp(mm, 1.0, 0.0)))  # splashed earth round the foot
    c = s.dim(c, s.ramp(inside, 0.0, 1.0, 1.0, 0.16))
    soft = s.math('MAXIMUM', mm, sm); rough = s.add(s.ramp(fine, 0.3, 0.7, 0.70, 0.86), s.mul(wet, -0.26)); rough = s.add(rough, s.mul(dirt, 0.06)); rough = s.add(s.mul(rough, s.ramp(soft, 0, 1, 1, 0)), s.mul(soft, 0.95))
    height = s.add(s.add(s.mul(mid, 0.50), s.mul(fine, 0.26)), s.add(s.mul(lamina, 0.30), s.mul(net, -0.55))); height = s.add(s.mul(height, s.ramp(soft, 0, 1, 1, 0.1)), s.mul(soft, s.add(s.mul(mn, 1.1), s.mul(mf, 0.5))))
    return s.finish(c, rough, height, 0.016)


def bone_shader():
    s = Nodes('bone_hi'); cav = s.attr('cav'); ao = s.node('ShaderNodeAmbientOcclusion', {'Distance': 0.03}, samples=8).outputs['AO']; big, mid, fine = s.noise(9, 6, 0.65), s.noise(34, 6, 0.7), s.noise(220, 4, 0.7); fib = s.noise(60, 5, 0.6, s.at((0.16, 1.0, 1.0)))
    c = s.mix(lin(0x8d7b5e), lin(0xc0b395), s.ramp(s.add(s.mul(big, 0.6), s.mul(mid, 0.4)), 0.36, 0.64)); c = s.mix(c, lin(0x5d4a33), s.mul(s.ramp(big, 0.56, 0.72), 0.7)); c = s.mix(c, lin(0x4c5230), s.mul(s.ramp(s.noise(14, 5), 0.60, 0.74), 0.5))
    crack = s.mul(s.ramp(s.cells(26, 'DISTANCE_TO_EDGE', s.at((0.22, 1, 1), s.node('ShaderNodeVectorMath', {0: s.pos, 1: s.dim(s.node('ShaderNodeTexNoise', {'Vector': s.pos, 'Scale': 18.0}).outputs[1], 0.06)}, operation='ADD').outputs[0])).outputs['Distance'], 0.022, 0.004), s.ramp(s.noise(11, 3), 0.52, 0.66))
    c = s.mix(c, lin(0x2a2118), s.mul(s.math('MAXIMUM', s.ramp(ao, 0.75, 0.20), s.mul(crack, 0.55)), 0.88)); c = s.dim(c, s.ramp(fine, 0.3, 0.7, 0.84, 1.12)); c = s.mix(c, s.dim(c, 1.22), s.ramp(cav, 0.4, 1.4))
    return s.finish(c, s.ramp(mid, 0.3, 0.7, 0.52, 0.78), s.add(s.add(s.mul(fib, 0.5), s.mul(fine, 0.35)), s.add(s.mul(mid, 0.5), s.mul(crack, -0.5))), 0.0028)


def wood_shader():
    s = Nodes('wood_hi'); raw, deep, cav = s.attr('raw'), s.attr('deep'), s.attr('cav'); ao = s.node('ShaderNodeAmbientOcclusion', {'Distance': 0.05}, samples=8).outputs['AO']; fib = s.noise(95, 6, 0.65, s.at((1, 1, 0.07))); mid, fine = s.noise(12, 6, 0.65), s.noise(90, 5, 0.7); nz = s.node('ShaderNodeSeparateXYZ', {0: s.pos}).outputs[2]
    bark = s.mix(lin(0x2c241d), lin(0x6a5c4c), s.ramp(s.add(s.mul(fine, 0.5), s.mul(mid, 0.5)), 0.34, 0.66)); bark = s.mix(bark, lin(0x55622b), s.mul(s.ramp(s.add(s.noise(6, 6), s.ramp(nz, 0.7, 0.0, 0.0, 0.16)), 0.55, 0.68), 0.8))
    wood = s.mix(lin(0x65574a), lin(0xa3937c), s.ramp(fib, 0.32, 0.68)); wood = s.mix(wood, lin(0x5e5448), s.ramp(mid, 0.50, 0.68)); wood = s.mix(wood, lin(0xab906c), s.mul(deep, 0.6)); c = s.mix(bark, wood, s.ramp(s.add(raw, s.mul(s.add(fine, -0.5), 0.5)), 0.38, 0.62)); c = s.mix(c, lin(0x1d1712), s.mul(s.ramp(ao, 0.72, 0.18), 0.85))
    return s.finish(c, s.ramp(raw, 0, 1, 0.92, 0.74), s.add(s.mul(fib, s.ramp(raw, 0, 1, 0.3, 1.0)), s.mul(fine, s.ramp(raw, 0, 1, 1.0, 0.2))), 0.006)


def bake(name):
    """The high mesh onto its light mesh: colour, roughness, normal, occlusion of the piece's own square, saved as npz."""
    import bpy
    from dungeon_section import use_gpu
    bpy.ops.wm.open_mainfile(filepath=str(DEN / f'{name}.blend')); print('device', use_gpu()); px = json.loads((DEN / 'plan.json').read_text())[name]['px']; low, hi = bpy.data.objects[name], bpy.data.objects[name + '_hi']
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.use_denoising = False; sc.world = sc.world or bpy.data.worlds.new('w'); bone = name in BONES
    hi.data.materials.clear(); hi.data.materials.append(wood_shader() if name == 'claw_post' else bone_shader() if bone else rock_shader()); low.data.materials.clear(); m = bpy.data.materials.new('target'); m.use_nodes = True; low.data.materials.append(m)
    k = 0.004 if bone and name != 'claw_post' else 0.012; sc.world.light_settings.distance = 0.10 if bone else 0.45; out = {}
    for kind, spp, extra in (('DIFFUSE', 6, dict(pass_filter={'COLOR'})), ('ROUGHNESS', 4, {}), ('NORMAL', 8, {}), ('AO', 40, {})):
        img = bpy.data.images.new(kind, px, px, alpha=True, float_buffer=True); img.colorspace_settings.name = 'Non-Color'; img.generated_color = (0, 0, 0, 0); node = m.node_tree.nodes.new('ShaderNodeTexImage'); node.image = img; m.node_tree.nodes.active = node; sc.cycles.samples = spp
        only(hi, low); t = time.time(); bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=k * 3, max_ray_distance=k * 8, margin=6, margin_type='EXTEND', **extra)
        a = np.empty(px * px * 4, np.float32); img.pixels.foreach_get(a); a = a.reshape(px, px, 4); out[kind.lower()] = a[..., :3].astype(np.float16); bpy.data.images.remove(img); print(f'{name} {kind} {px} px {time.time() - t:.0f} s', flush=True)
    np.savez(DEN / f'{name}.npz', c=out['diffuse'], r=out['roughness'][..., 0], n=out['normal'], o=out['ao'][..., 0])


# ------------------------------------------------------------------ atlases (system Python)
def pack(sizes, W, H):
    """Skyline packing of squares, largest first; None if they do not fit."""
    sky = [(0, 0, W)]; out = {}
    for name, s in sorted(sizes.items(), key=lambda kv: -kv[1]):
        best = None
        for i, (x, _, _) in enumerate(sky):
            if x + s > W: continue
            y = 0; w = s; j = i
            while w > 0: y = max(y, sky[j][1]); w -= sky[j][2]; j += 1
            if y + s <= H and (best is None or (y, x) < best[:2]): best = (y, x)
        if best is None: return None
        y, x = best; out[name] = (x, y); new = []
        for a, b, w in sky:
            if a + w <= x or a >= x + s: new.append((a, b, w)); continue
            if a < x: new.append((a, b, x - a))
            if a + w > x + s: new.append((x + s, b, a + w - x - s))
        sky = sorted(new + [(x, y + s, s)])
    return out


def plan():
    """The same texel density for every rock (and for every bone): the highest that fits its atlas."""
    res = {}
    for group, W, H in ((ROCKS, ROCK_PX, ROCK_PX), (BONES, ORG_PX[0], ORG_PX[1] // 2)):
        side = {n: json.loads((DEN / f'{n}.json').read_text())['side'] * (0.62 if n == 'claw_post' else 1) for n in group if (DEN / f'{n}.json').exists()}; missing = [n for n in group if n not in side]
        if missing: print('not sculpted yet:', missing)
        for D in np.arange(900, 60, -2.0):
            px = {n: int(math.ceil(s * D / 8) * 8) for n, s in side.items()}; at = pack(px, W, H)
            if at: break
        print(f'{W} x {H}: {D:.0f} texels per unit, {sum(v * v for v in px.values()) / W / H:.0%} of the atlas used')
        for n in px: res[n] = dict(px=px[n], x=at[n][0], y=at[n][1] + (0 if group is ROCKS else 0))
    (DEN / 'plan.json').write_text(json.dumps(res, indent=1))


# what the 7 MB of the GLB allow: normals cost 0.9 bytes a texel (UASTC), colour and occlusion 0.12 (ETC1S)
SHIP = {('rock', 'color'): (3072, 3072), ('rock', 'normal'): (1408, 1408), ('rock', 'orm'): (1024, 1024), ('organic', 'color'): (1024, 2048), ('organic', 'normal'): (512, 1024), ('organic', 'orm'): (512, 1024)}


def damp(al):
    """Old damp moss instead of lettuce: takes strength out of whatever is greener than it is red (and not blue, as slate is)."""
    grey = (al @ np.float32([0.21, 0.72, 0.07]))[..., None]; m = 0.42 * (np.clip((al[..., 1] / np.maximum(al[..., 0], 1e-3) - 0.95) * 4, 0, 1) * np.clip((al[..., 1] / np.maximum(al[..., 2], 1e-3) - 1.3) * 2, 0, 1))[..., None]
    return (al * (1 - m) + grey * np.float32([1.05, 1.0, 0.72]) * m) * (1 - 0.5 * m)


def atlas():
    from PIL import Image
    P = json.loads((DEN / 'plan.json').read_text()); q = lambda v: np.clip(np.round(v * 255), 0, 255).astype(np.uint8)
    for tag, group, W, H in (('rock', ROCKS, ROCK_PX, ROCK_PX), ('organic', BONES, *ORG_PX)):
        C = np.full((H, W, 3), 60, np.uint8); O = np.full((H, W, 3), (255, 200, 0), np.uint8); M = np.full((H, W, 3), (128, 128, 255), np.uint8)
        for n in group:
            f = DEN / f'{n}.npz'
            if not f.exists() or n not in P: print('no bake of', n); continue
            d = np.load(f); p = P[n]; s = p['px']
            if len(d['r']) != s: print('stale bake of', n); continue
            y, x = p['y'], p['x']; at = np.s_[y:y + s, x:x + s]; occ = np.clip(d['o'].astype(np.float32), 0, 1); c = np.clip(d['c'].astype(np.float32), 0, 0.62); void = c.sum(-1) < 1e-4; c[void] = c[~void].mean(0); c = damp(c); occ[void] = 1  # the gaps must not bleed black into the far mips
            C[at] = q(srgb(np.maximum(c, 0.012))); O[at] = np.dstack([q(occ), q(np.where(void, 0.85, np.clip(d['r'].astype(np.float32), 0.2, 1))), 0 * q(occ)]); nn = d['n'].astype(np.float32) * 2 - 1; nn[..., 2] = np.maximum(nn[..., 2], 0.18); M[at] = q(nn / np.linalg.norm(nn, axis=-1)[..., None] * 0.5 + 0.5)  # rays lost in a crevice would sparkle
        if tag == 'organic':  # the strips fill the upper half; rows run bottom to top like Blender's V, the bakes come top row first
            z = np.load(ROOT / 'art/blender/caravana/ground/strips.npz'); g = lambda k: z[k].astype(np.float32); f = len(z['occ']) // W; box = lambda a: a[::-1].reshape(W, f, W, f, -1).mean((1, 3)).squeeze(); n = box(g('nrm')); n /= np.linalg.norm(n, axis=-1)[..., None]; occ = box(np.clip(g('occ')[..., 0], 0, 1))
            C[H // 2:] = q(srgb(np.clip(damp(box(g('alb'))), 0.02, 0.6))); O[H // 2:] = np.dstack([q(occ), q(np.clip(box(g('rgh')[..., 0]), 0.3, 1)), 0 * q(occ)]); M[H // 2:] = q(n * 0.5 + 0.5)
        for k, A in (('color', C), ('orm', O), ('normal', M)):
            im = Image.fromarray(A[::-1]).resize(SHIP[tag, k], Image.LANCZOS)
            if k == 'normal': nn = np.asarray(im).astype(np.float32) / 127.5 - 1; im = Image.fromarray(q(nn / np.linalg.norm(nn, axis=-1)[..., None] * 0.5 + 0.5))
            im.save(DEN / f'{tag}_{k}.png'); print(tag, k, im.size)


if __name__ == '__main__':
    stage, *names = [a for a in sys.argv[1:] if not a.startswith('--')] or [None]
    if stage == 'volume': [volume(n) for n in names or ROCKS]
    elif stage == 'sculpt': [sculpt(n) for n in names]
    elif stage == 'bake': [bake(n) for n in names]
    elif stage == 'plan': plan()
    elif stage == 'atlas': atlas()
    else:
        import den_kit_build  # noqa: E402  strips, export, render
        if stage == 'try': [sculpt(n) for n in names]; stage = 'look'  # mesh and look at once: one turn of the queue
        getattr(den_kit_build, stage or 'usage')(names)
