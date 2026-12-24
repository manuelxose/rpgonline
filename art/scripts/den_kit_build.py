"""The stages of den_kit.py that put the kit together: bark and fur strips, roots, bone heaps, hides, GLB and evidence.
Run through den_kit.py (strips | export | render)."""
import json, math, subprocess, sys

import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

import woodland_ground as wg
from den_kit import BONES, DEN, GLB, ORG_PX, ROCKS, ROCK_PX, TILE, WORK, modified, only, to_object
from woodland_ground import N, ROOT, S, TAU, bilinear, fade, fbm, grid, grid_faces, lin, mix, tube

LANE = {'bark': 0, 'moss': 1, 'dry': 2, 'fur': 3}  # each strip is 0.75 u tall and runs the whole 3 u


# ------------------------------------------------------------------ the strips: modelled bark, moss and fur on one tile
def aniso(rng, lo, hi, stretch, beta=0.8):
    k = np.fft.fftfreq(N, 1 / N); f = np.hypot(k[:, None], k[None, :N // 2 + 1] * stretch); amp = np.where((f >= lo) & (f <= hi), np.maximum(f, 1) ** -(beta + 1), 0)
    a = np.fft.irfft2(amp * np.exp(1j * rng.uniform(0, TAU, amp.shape)), s=(N, N)); return (a / a.std()).astype(np.float32)


def flake(rng, tint):
    """A plate of bark: long, thin, ragged at both ends, split along the grain."""
    nu, nv = 22, 9; u, s = np.meshgrid(np.linspace(-1, 1, nu), np.linspace(-1, 1, nv), indexing='ij'); z0 = rng.uniform(0, 99)
    P = np.stack([u.ravel() * 2.2, s.ravel() * 1.6, np.full(u.size, z0)], 1); n1, n2 = fbm(P, 3, 1.3, 3).reshape(u.shape), fbm(P * [1, 4, 1], 7, 1.6, 3).reshape(u.shape)
    w = (1 - np.abs(u) ** 3.5) * (0.8 + 0.35 * n1) + 0.03; x = u * (1 + 0.10 * n2); y = s * w; z = (0.75 - 0.75 * np.abs(s) ** 3) * (0.8 + 0.3 * n1) * (1 - np.abs(u) ** 6) + 0.22 * n2
    c = tint * (0.95 + 0.35 * n2 + 0.25 * n1)[..., None] * (1 - 0.35 * np.abs(s) ** 4)[..., None]; return wg.mesh('flake', np.stack([x, y, z], -1).reshape(-1, 3), grid_faces(nu, nv), np.clip(c, 0.01, 1).reshape(-1, 3), 0.88)


def lock(rng, tones):
    """A lock of hair along +x: strands that gather to a point."""
    V, F, C = [], [], []; o = 0; n = 8; t = np.linspace(0, 1, n); L0 = rng.uniform(0.07, 0.13); b = rng.normal(0, 0.25)
    for _ in range(13):
        L = L0 * rng.uniform(0.7, 1.1); y0 = rng.normal(0, 0.006); x = t * L; y = y0 * (1 - 0.8 * t ** 1.5) + b * L * t * t + rng.normal(0, 0.002) * np.sin(t * 6); z = 0.004 + 0.016 * np.sin(np.pi * t * 0.85) * rng.uniform(0.5, 1.2); hw = 0.0014 * (1 - 0.8 * t ** 2)
        c = tones[rng.integers(len(tones))] * rng.uniform(0.7, 1.3) * (0.55 + 0.75 * t)[:, None]
        for e in (-1, 1): V.append(np.stack([x, y + e * hw, z], 1)); C.append(c)
        F.append(np.array([[o + i, o + i + 1, o + n + i + 1, o + n + i] for i in range(n - 1)])); o += 2 * n
    return wg.mesh('lock', np.concatenate(V), np.concatenate(F), np.concatenate(C), 0.62)


def strips(_):
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    rng = np.random.default_rng(4001); X, Y = grid(); lane = np.clip((Y / 0.75).astype(int), 0, 3); v = Y / 0.75 - lane; top = np.sin(np.pi * v); inner = fade(0.02, 0.10, v) * fade(0.98, 0.90, v)
    is_ = [lane == k for k in range(4)]; ridge = aniso(rng, 14, 120, 9, 0.7); knot = aniso(rng, 2, 14, 3, 0.8); fib = aniso(rng, 60, 420, 26, 0.0)
    H = 0.006 * ridge + 0.010 * knot + 0.0016 * fib; H = np.where(is_[2], 0.0075 * np.abs(ridge) + 0.010 * knot + 0.0024 * fib, H); H = np.where(is_[3], 0.006 * knot, H).astype(np.float32); d = H - wg.blur(H, 0.02); d /= d.std()
    pal = [(0x241c16, 0x57483a), (0x272119, 0x574b39), (0x4d4236, 0x94866f), (0x1d1713, 0x3d3128)]; col = np.zeros((N, N, 3), np.float32)
    for k, (a, b) in enumerate(pal): col[is_[k]] = mix(lin(a), lin(b), np.clip(0.42 + 0.22 * d + 0.12 * fib, 0, 1)[is_[k]][:, None])
    ground = H.copy(); rough = np.full((N, N), 0.88, np.float32)
    protos = [flake(rng, lin(h)) for h in (0x4c3e32, 0x5d4d3f, 0x42362c, 0x685848) for _ in range(4)]
    n = 7600; x = rng.uniform(0, S, n); y = rng.uniform(0, 2.25, n); keep = (y < 1.5) | (rng.random(n) < 0.14); keep &= bilinear(inner, x, y) > 0.35; x, y = x[keep], y[keep]; n = len(x)
    rx = rng.uniform(0.045, 0.15, n); ry = rx * rng.uniform(0.09, 0.17, n) + 0.003; th = ry * rng.uniform(0.35, 0.6, n); yaw = rng.normal(0, 0.09, n) + 0.12 * bilinear(knot, x, y); z, g = wg.drop(H, x, y, yaw, rx, ry, th, 0.25, 0.7)
    tint = wg.jitter(rng, n, 0.05, 0.22) * np.where(y > 1.5, 1.7, 1.0)[:, None]; wg.scatter('flakes', protos, x, y, z, wg.eulers(g, yaw, 0.03, rng), np.stack([rx, ry, th * 1.5], 1), rng.integers(0, len(protos), n), tint)
    st = [wg.moss_shoot(rng, 0.012, lin(int(rng.choice(wg.SHOOTS)))) for _ in range(6)]; patchy = wg.fnoise(rng, 2, 14, 0.7)
    dens = np.where(is_[1], fade(0.35, 0.75, top + 0.22 * patchy), np.where(is_[0], 0.55 * fade(0.9, 1.35, top + 0.30 * patchy), 0)); x, y = wg.points(rng, 21000, dens.astype(np.float32)); wg.sprinkle(rng, H, st, x, y, rng.uniform(0.6, 1.25, len(x)), wg.jitter(rng, len(x), 0.05, 0.2), 'moss', 0.004, 0.35)
    x, y = rng.uniform(0, S, 260), rng.uniform(0.1, 2.2, 260); wg.lay(rng, H, wg.twigs(rng, 6, 0.10, 0.22), x[:26], y[:26], 0.8, (0.08, 0.008), 0.003, 0.9, 'rootlets')
    tones = [lin(h) for h in (0x4a3a2c, 0x2f261f, 0x66543f, 0x84735c, 0x3b3029)]; locks = [lock(rng, tones) for _ in range(14)]; n = 9000; x, y = rng.uniform(0, S, n), rng.uniform(2.27, 2.98, n); o = np.argsort(-x + rng.normal(0, 0.3, n)); x, y = x[o], y[o]
    yaw = 0.45 * bilinear(knot, x, y) + rng.normal(0, 0.16, n); zz = bilinear(H, x, y) + rng.uniform(0, 0.014, n); wg.scatter('fur', locks, x, y, zz, wg.eulers(wg.slope(H, x, y), yaw, 0.05, rng), rng.uniform(0.7, 1.15, n)[:, None], rng.integers(0, 14, n), wg.jitter(rng, n, 0.04, 0.22) * (1 + 0.25 * bilinear(patchy, x, y))[:, None])
    wg.base_mesh(ground, col, rough); wg.bake('strips', 2048, 40)


# ------------------------------------------------------------------ roots: tubes that wear a strip, its mossy middle turned up and outward
def curve(pts, step=0.045):
    """Catmull-Rom through (x, y, z, r) points."""
    p = np.asarray(pts, float); p = np.concatenate([[2 * p[0] - p[1]], p, [2 * p[-1] - p[-2]]]); out = []
    for i in range(1, len(p) - 2):
        n = max(2, int(np.linalg.norm(p[i + 1, :3] - p[i, :3]) / step)); t = np.linspace(0, 1, n, endpoint=False)[:, None]; a, b, c, d = p[i - 1:i + 3]
        q = 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3); q[:, 3] = np.maximum(mix(b[3], c[3], t[:, 0]), 0.002); out.append(q)
    return np.concatenate(out + [p[-2:-1]])


def root(pts, lane, sides=9, seed=0, wander=0.0, step=0.045):
    """(verts, faces, uvs per corner, normals None) of one root along control points."""
    p = curve(pts, step); n = len(p); r = p[:, 3]
    if wander: k = np.linspace(0, 1, n) * (1 - np.linspace(0, 1, n) * 0.3); p[:, :3] += wander * np.stack([fbm(p[:, :3] + 9 * j, seed + j, 3.2, 2) for j in range(3)], 1) * k[:, None]
    T = np.gradient(p[:, :3], axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; ref = np.tile([0.0, -0.75, 1.0], (n, 1)); U = ref - (ref * T).sum(1)[:, None] * T; U /= np.linalg.norm(U, axis=1)[:, None] + 1e-9
    for i in range(1, n):  # no sudden twists
        if U[i] @ U[i - 1] < 0.2: U[i] = U[i - 1] - (U[i - 1] @ T[i]) * T[i]; U[i] /= np.linalg.norm(U[i])
    B = np.cross(T, U); a = np.linspace(-math.pi, math.pi, sides + 1); ring = np.cos(a)[None, :, None] * U[:, None] + np.sin(a)[None, :, None] * B[:, None]
    w = fbm((p[:, None, :3] + ring * r[:, None, None]).reshape(-1, 3), seed + 7, 6.5, 3).reshape(n, -1); w[:, -1] = w[:, 0]; rad = r[:, None] * (1 + 0.24 * w + 0.10 * np.cos(2 * a + seed))
    V = p[:, None, :3] + ring * rad[..., None]; ds = np.r_[0, np.linalg.norm(np.diff(p[:, :3], axis=0), axis=1)]; u = np.cumsum(ds * 0.75 / (TAU * np.maximum(r, 0.012))) / TILE + (seed * 0.37) % 1; v = (LANE[lane] + 0.05 + 0.90 * (a + math.pi) / TAU) / 4
    uv = np.stack(np.broadcast_arrays(u[:, None], v[None]), -1).reshape(-1, 2); uv[:, 1] = 0.5 + uv[:, 1] / 2
    return V.reshape(-1, 3), grid_faces(n, sides + 1), uv


def part(name, pieces, mat):
    """One object from [(V, F, UV per vertex)], welded across tube seams so it shades round."""
    V, F, U, o = [], [], [], 0
    for v, f, u in pieces: V.append(v); F.append(f + o); U.append(u); o += len(v)
    V, F, U = np.concatenate(V), np.concatenate(F), np.concatenate(U); ob = to_object(name, V, F.astype(np.int32)); layer = ob.data.uv_layers.new(name='UVMap'); idx = np.empty(len(ob.data.loops), np.int32); ob.data.loops.foreach_get('vertex_index', idx); layer.data.foreach_set('uv', U[idx].astype(np.float32).ravel())
    import bmesh
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.to_mesh(ob.data); bm.free(); ob.data.materials.append(mat); return ob


def front(rock, x, z, lip, y0=-3.0):
    """Where a root lies on the face of the rock at (x, z); it hangs straight across the opening instead of falling in."""
    hit = rock.ray_cast(Vector((x, y0, z)), Vector((0, 1, 0)))[0]; return min(hit.y if hit else lip, lip)


def opening(rock, z, lip):
    """(left, right) of the cavity at height z, or None above it: where the ray goes in well past the lip."""
    deep = lambda x: front(rock, x, z, 9.0) > lip + 0.45; c = next((x for x in (0, 0.2, -0.2, 0.4, -0.4) if deep(x)), None)
    if c is None: return None
    a = b = c
    while a > -1.4 and deep(a - 0.05): a -= 0.05
    while b < 1.4 and deep(b + 0.05): b += 0.05
    return a, b


def climber(rock, x0, x1, z0, z1, r, lip, rng, end=0.35, over=False):
    """Points of a root creeping down the face from (x0, z0) to (x1, z1): it bridges the hollows and parts round the opening."""
    n = max(4, int((z0 - z1) / 0.26)); t = np.linspace(0, 1, n); z = mix(z0, z1, t); x = mix(x0, x1, t * t * (3 - 2 * t)) + 0.07 * np.sin(rng.uniform(0, TAU) + t * rng.uniform(4, 8)) * np.sin(np.pi * t); side = 1 if x1 > 0 else -1
    for i in range(n):
        o = opening(rock, z[i], lip)
        if o and o[0] - r < x[i] < o[1] + r: x[i] = o[1] + 0.75 * r if side > 0 else o[0] - 0.75 * r
    soft = lambda v: np.convolve(np.pad(v, 1, 'edge'), [.25, .5, .25], 'valid'); x = soft(x); y = np.array([front(rock, a, max(b, 0.06), lip) for a, b in zip(x, z)]); q = np.pad(y, 1, 'edge'); y = soft(np.minimum(np.minimum(q[:-2], q[1:-1]), q[2:])) - 0.30 * r
    rr = r * (1 - (1 - end) * t ** 1.3) * (1 + 0.10 * np.sin(t * 11 + x0 * 7)); pts = list(zip(x, y, z, rr))
    if not over: pts = [(x[0], y[0] + 0.16, z[0] + 0.05, rr[0] * 0.7)] + pts  # out of a crack
    else:  # out of the soil behind the edge
        up = lambda b: rock.ray_cast(Vector((x[0], b, 9)), Vector((0, 0, -1)))[0]; back = [(b, h.z) for b in (y[0] + 0.30, y[0] + 0.62) if (h := up(b))]
        pts = [(x[0] + 0.10 * (k + 1) * rng.choice([-1, 1]), b, h + (0.25 * r if k == 0 else -1.3 * r), r * (0.85 - 0.3 * k)) for k, (b, h) in reversed(list(enumerate(back)))] + pts
    return pts


def mouth_roots(name, rock, rng):
    """Roots of the trees above: out of the soil, over the edge, down the face and round the opening; thin ones hang across it."""
    a = name == 'den_mouth_a'; lip = -0.80 if a else -0.58; out = []; seed = iter(range(11, 999)); top = lambda x: next(z for z in np.arange(4.2, 0.5, -0.05) if front(rock, x, z, 9.0) < 0.2) - 0.06
    mains = [(-1.62, -1.80, .055, 'bark'), (-0.98, -1.18, .110, 'bark'), (-0.66, -1.45, .070, 'bark'), (-0.22, -1.06, .062, 'dry'), (0.16, 1.05, .058, 'bark'), (0.58, 1.22, .120, 'bark'), (0.92, 1.52, .068, 'moss'), (1.55, 1.78, .052, 'bark')] if a else [(-1.12, -1.10, .085, 'bark'), (-0.72, -0.86, .058, 'bark'), (-0.25, -0.98, .042, 'dry'), (0.30, 0.98, .068, 'bark'), (0.74, 1.16, .050, 'moss'), (1.20, 1.36, .040, 'bark')]
    for x0, x1, r, lane in mains:
        s = 1 if x1 > 0 else -1; p = climber(rock, x0, x1, top(x0), 0.10, r, lip, rng, 0.62, True); x, y, z, q = p[-1]; out.append(root(p + [(x + 0.10 * s, y - 0.10, 0.02, q * 0.95), (x + 0.30 * s, y - 0.26, -0.08, q * 0.4)], lane, 8 if r > .08 else 6, next(seed), 0.02, 0.14))
        if r > .06: out.append(root([(x, y, z + 0.10, q * 0.8), (x - 0.04 * s, y - 0.14, 0.03, q * 0.7), (x - 0.02 * s, y - 0.42, -0.07, .012)], lane, 6, next(seed), 0.03, 0.1))
        for f in (0.30, 0.55) if r > .06 else (0.42,):  # what it splits into
            x, y, z, q = p[int(f * len(p))]; w = s * rng.uniform(0.16, 0.42) * rng.choice([1, 1, -1]); down = rng.uniform(0.6, 1.2); z1 = max(z - down, 0.0); c = climber(rock, x + 0.35 * w, x + w, z - 0.16, z1, q * 0.5, lip, rng, 0.12); out.append(root([(x, y + 0.2 * q, z, q * 0.62)] + c[1:], 'bark', 5, next(seed), 0.02, 0.12))
    for x0 in np.linspace(-1.45, 1.45, 8) if a else np.linspace(-1.2, 1.1, 5): z = top(x0) - 0.03; out.append(root(climber(rock, x0, x0 + rng.normal(0, 0.25), z, z - rng.uniform(0.5, 1.3), rng.uniform(.012, .020), lip, rng, 0.2), 'bark', 4, next(seed), 0.02, 0.13))
    o = opening(rock, 0.7 if a else 0.5, lip) or (-0.7, 0.7)
    for i, x in enumerate(np.linspace(o[0] + 0.10, o[1] - 0.10, 11 if a else 7)):  # the fringe of the lintel
        x += rng.normal(0, 0.03); roof = next((z for z in np.arange(0.5, 2.6, 0.05) if front(rock, x, z, 9.0) < lip + 0.45), None)
        if roof is None: continue
        L = min(roof - 0.12, rng.uniform(0.22, 0.62) + 0.55 * abs(2 * i / 10 - 1) ** 2); y = min(front(rock, x, roof + 0.05, lip), lip) + 0.10; d = rng.normal(0, 0.10); r = rng.uniform(.011, .024)
        out.append(root([(x, min(front(rock, x, roof + 0.14, 9.0), lip + 0.6) + 0.08, roof + 0.14, r), (x + 0.2 * d, y - 0.02, roof - 0.12 * L, r * 0.95), (x + d, y - 0.05 + 0.3 * d, roof - 0.55 * L, r * 0.6), (x + 0.8 * d, y + 0.02, roof - L, .003)], 'bark', 5, next(seed), 0.05, 0.1))
        if r > .016: out.append(root([(x + 0.5 * d, y - 0.03, roof - 0.3 * L, r * 0.6), (x + 0.5 * d + 0.07, y - 0.06, roof - 0.5 * L, r * 0.4), (x + 0.5 * d + 0.10, y - 0.05, roof - 0.85 * L, .002)], 'bark', 4, next(seed), 0.03, 0.1))
    return out


def root_arch(rng):
    out = []
    for i in range(6):
        ph = i * TAU / 6; R = [0.115, 0.095, 0.085, 0.075, 0.06, 0.05][i]; o = [0.03, 0.10, 0.11, 0.12, 0.14, 0.15][i]; pts = []
        for t in np.linspace(0, 1, 9): a = math.pi * (1 - t); q = ph + 3.4 * t; k = 1 + 0.9 * abs(2 * t - 1) ** 3; pts.append(((0.98 + o * math.cos(q)) * math.cos(a), o * k * 1.1 * math.sin(q) + 0.05 * math.sin(3 * t), (1.62 + o * math.cos(q)) * math.sin(a) ** 0.8 - 0.06, R * (1 + 0.35 * abs(2 * t - 1) ** 2)))
        out.append(root(pts, ('moss', 'bark', 'bark', 'moss', 'dry', 'bark')[i], 10 if i < 3 else 7, 51 + i, 0.05, 0.08))
    for i in range(12): sd = (-1, 1)[i % 2]; c = (i // 2) * TAU / 6 + rng.normal(0, 0.25); L = rng.uniform(0.34, 0.62); out.append(root([(sd * 1.02 + L * k * math.cos(c), L * k * math.sin(c), z, r) for k, z, r in ((0.08, 0.46, .055), (0.24, 0.17, .068), (0.60, 0.035, .045), (1.0, -0.07, .012))], ('bark', 'moss', 'bark')[i % 3], 7, 71 + i, 0.03, 0.08))
    for i in range(9): a = rng.uniform(0.5, 2.6); x, z = 1.0 * math.cos(a), 1.60 * math.sin(a) ** 0.8; L = rng.uniform(0.25, 0.7); d = rng.normal(0, 0.1); out.append(root([(x, 0, z, .018), (x + 0.4 * d, -0.05, z - 0.4 * L, .012), (x + d, -0.03 + 0.4 * d, z - L, .003)], 'bark', 5, 91 + i, 0.03, 0.09))
    return out


def root_cluster_a(rng):
    """Surface roots spreading from a buried bole, diving in and out of the ground."""
    out = []
    for i in range(10):
        a = i * TAU / 10 + rng.normal(0, 0.18); L = rng.uniform(0.55, 0.92); r = rng.uniform(0.045, 0.085); pts = [(-0.16 * math.cos(a), -0.16 * math.sin(a), -0.08, r * 0.8), (-0.05 * math.cos(a), -0.05 * math.sin(a), 0.07 + 0.006 * i, r * 1.2)]; b = rng.normal(0, 0.5)
        for t in (0.22, 0.45, 0.68, 0.86, 1.0): c = a + b * t; pts.append((L * t * math.cos(c), L * t * math.sin(c), 0.11 * (1 - t) ** 1.5 + 0.035 * math.sin(t * 9 + i) - 0.03 * t - (0.05 if t == 1 else 0), r * (1 - 0.78 * t)))
        out.append(root(pts, ('moss', 'bark', 'moss', 'bark', 'dry')[i % 5], 8, 111 + i, 0.05, 0.06))
        if i % 2 == 0: q = pts[4]; c = a + b * 0.5 + rng.choice([-1, 1]) * 0.7; out.append(root([(q[0], q[1], q[2], q[3] * 0.8), (q[0] + 0.14 * math.cos(c), q[1] + 0.14 * math.sin(c), 0.03, q[3] * 0.6), (q[0] + 0.32 * math.cos(c), q[1] + 0.32 * math.sin(c), -0.04, .006)], 'bark', 6, 131 + i, 0.03, 0.07))
    return out


def root_cluster_b(rng):
    """Roots over a bank, against y = +0.2: thick ones along the lip, both ends in the soil, and what they let fall."""
    out = []; rail = [[(-0.84, 0.30, 0.94, .03), (-0.62, 0.12, 1.10, .075), (-0.20, 0.03, 1.16, .095), (0.25, 0.06, 1.12, .085), (0.60, 0.12, 1.16, .06), (0.86, 0.32, 1.02, .02)], [(-0.55, 0.34, 1.12, .03), (-0.30, 0.10, 1.05, .055), (0.10, 0.12, 1.02, .06), (0.48, 0.06, 1.04, .05), (0.78, 0.30, 0.90, .02)]]
    for i, p in enumerate(rail): out.append(root(p, ('moss', 'bark')[i], 9 - 2 * i, 151 + i, 0.03, 0.08))
    for i in range(15):
        x = -0.62 + i * 0.088 + rng.normal(0, 0.03); r = float(rng.choice([.052, .036, .024, .018, .030])); d = rng.normal(0, 0.16); f = rng.uniform(0.02, 0.16); ends = r < .028; L = rng.uniform(0.35, 0.85) if ends else 1.08
        pts = [(x, 0.10, 1.10, r), (x + 0.1 * d, -0.02 - 0.3 * f, 1.02, r), (x + 0.5 * d, 0.02 - f, 1.06 - 0.45 * L, r * 0.8), (x + d, -0.02 - 0.8 * f, 1.06 - 0.78 * L, r * 0.62)]
        pts += [(x + 0.9 * d, 0.02 - f, 1.06 - L, .003)] if ends else [(x + 1.3 * d, -f, 0.05, r * 0.7), (x + 2.0 * d, -f - 0.20, -0.06, r * 0.2)]; out.append(root(pts, ('bark', 'moss', 'bark', 'dry', 'bark')[i % 5], 7 if r > .04 else 5, 161 + i, 0.06, 0.09))
        if not ends: q = pts[2]; w = rng.choice([-1, 1]) * rng.uniform(0.08, 0.2); out.append(root([(*q[:3], r * 0.55), (q[0] + 0.6 * w, q[1] - 0.05, q[2] - 0.18, r * 0.38), (q[0] + w, q[1] - 0.02, q[2] - 0.42, .003)], 'bark', 5, 191 + i, 0.03, 0.1))
    return out


# ------------------------------------------------------------------ assembly
def material(name, two_sided=False):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; m.use_backface_culling = not two_sided
    def tex(k, cs): n = t.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(str(DEN / f'{name}_{k}.png')); n.image.name = f'{name}_{k}'; n.image.colorspace_settings.name = cs; return n
    t.links.new(tex('color', 'sRGB').outputs[0], b.inputs['Base Color']); orm = tex('orm', 'Non-Color'); sep = t.nodes.new('ShaderNodeSeparateColor'); t.links.new(orm.outputs[0], sep.inputs[0]); t.links.new(sep.outputs[1], b.inputs['Roughness']); t.links.new(sep.outputs[2], b.inputs['Metallic'])
    nm = t.nodes.new('ShaderNodeNormalMap'); t.links.new(tex('normal', 'Non-Color').outputs[0], nm.inputs['Color']); t.links.new(nm.outputs[0], b.inputs['Normal'])
    g = bpy.data.node_groups.get('glTF Material Output') or bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
    if not g.interface.items_tree: g.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
    o = t.nodes.new('ShaderNodeGroup'); o.node_tree = g; t.links.new(sep.outputs[0], o.inputs[0]); return m


def fetch(name, plan, mats):
    """A light mesh out of its .blend, its UVs moved to the piece's square of the atlas."""
    with bpy.data.libraries.load(str(DEN / f'{name}.blend')) as (src, dst): dst.objects = [name]
    ob = dst.objects[0]; bpy.context.scene.collection.objects.link(ob); rock = name in ROCKS; W, H = (ROCK_PX, ROCK_PX) if rock else ORG_PX; p = plan[name]; me = ob.data
    uv = np.empty(len(me.loops) * 2, np.float32); lay = me.uv_layers.active; lay.data.foreach_get('uv', uv); uv = (uv.reshape(-1, 2) * p['px'] + [p['x'], p['y']]) / [W, H]; lay.data.foreach_set('uv', uv.astype(np.float32).ravel()); lay.name = 'UVMap'; me.materials.clear(); me.materials.append(mats[0 if rock else 1]); return ob


def merge(name, obs):
    only(*obs); bpy.ops.object.join() if len(obs) > 1 else None; ob = bpy.context.view_layer.objects.active; ob.name = ob.data.name = name; return ob


def put(ob, M, scale=1.0):
    c = ob.copy(); c.data = ob.data.copy(); c.data.transform(M @ Matrix.Scale(scale, 4)); bpy.context.scene.collection.objects.link(c)
    if M.to_3x3().determinant() * scale < 0: c.data.flip_normals()
    return c


# footprint half sizes, thickness and centre height of a bone lying on the ground at scale 1; laid(b) turns it onto its side
LIE = {'femur': (0.20, 0.028, 0.050, 0.030), 'rib': (0.30, 0.10, 0.026, 0.0), 'vertebra': (0.06, 0.07, 0.09, 0.05), 'shard': (0.07, 0.014, 0.024, 0.012), 'scapula': (0.13, 0.08, 0.035, 0.02), 'jaw': (0.14, 0.06, 0.06, 0.03), 'skull_beast': (0.21, 0.085, 0.15, 0.08), 'skull_horse': (0.26, 0.09, 0.19, 0.10)}


def litter(rng, lib, items, spread, sink=0.12):
    """Drops bones on each other inside an ellipse, the big ones scattered through the pile."""
    H = np.zeros((N, N), np.float32); names = [n for n, k in items for _ in range(k)]; rng.shuffle(names); out = []
    for i, n in enumerate(names):
        rx, ry, th, cz = LIE[n]; a, q = rng.uniform(0, TAU), rng.random() ** 0.62; x, y = 1.5 + spread[0] * q * math.cos(a), 1.5 + spread[1] * q * math.sin(a); yaw = rng.uniform(0, TAU); s = rng.uniform(0.85, 1.2)
        if n.startswith('skull'): x, y = 1.5 + spread[0] * 0.45 * math.cos(2.1 * i), 1.5 - spread[1] * rng.uniform(0.35, 0.6); yaw = -math.pi / 2 + rng.normal(0, 0.6); s = 1.0
        z, g = wg.drop(H, np.array([x]), np.array([y]), np.array([yaw]), np.array([rx * s]), np.array([ry * s]), np.array([th * s]), 0.45, 0.75, sink); e = wg.eulers(g, np.array([yaw]), 0.06, rng)[0]
        M = Matrix.Translation((x - 1.5, y - 1.5, float(z[0]))) @ Matrix.Rotation(e[2], 4, 'Z') @ Matrix.Rotation(e[1], 4, 'Y') @ Matrix.Rotation(e[0], 4, 'X')
        if n == 'rib': M = M @ Matrix.Translation((0, 0.13, 0.012)) @ Matrix.Rotation(math.pi / 2, 4, 'X')
        elif n in ('vertebra', 'femur', 'shard') and rng.random() < 0.6: M = M @ Matrix.Translation((0, 0, cz)) @ Matrix.Rotation(rng.uniform(0, TAU), 4, 'X') @ Matrix.Translation((0, 0, -cz))
        out.append(put(lib[n], M, s))
    return out


def ribcage(rng, lib):
    """A big beast on its back, half sunk: spine in the soil, ribs standing."""
    out = []; tilt = Matrix.Rotation(0.13, 4, 'X')
    for i in range(12):
        x = -0.66 + i * 0.118; z = 0.03 + 0.05 * math.sin(i / 11 * math.pi); out.append(put(lib['vertebra'], tilt @ Matrix.Translation((x, 0, z - 0.05)) @ Matrix.Rotation(rng.normal(0, 0.08), 4, 'Z') @ Matrix.Rotation(math.pi + rng.normal(0, 0.1), 4, 'X') @ Matrix.Translation((0, 0, -0.06)), 1.95))
    for i in range(9):
        x = -0.52 + i * 0.118; big = 0.80 + 0.45 * math.sin((i + 1.2) / 10 * math.pi)
        for sd in (1, -1):
            if (i, sd) in ((7, 1), (2, -1)): continue
            # the library rib arcs over X-Z with its head at -X: stand it up, belly outward
            s = 1.32 * big * (0.55 if (i, sd) in ((5, -1), (8, 1)) else 1); R = Matrix(((0, 1, 0, 0), (0, 0, sd, 0), (1, 0, 0, 0), (0, 0, 0, 1)))
            c = put(lib['rib'], Matrix.Translation((x + rng.normal(0, 0.012), 0, 0.30 * s)) @ Matrix.Rotation(rng.normal(0.12, 0.05), 4, 'Y') @ Matrix.Rotation(-sd * (0.10 + rng.normal(0, 0.05)), 4, 'X') @ R, s)
            head = min((v.co for v in c.data.vertices), key=lambda v: v.z); c.data.transform(tilt @ Matrix.Translation((0, 0.06 * sd - head.y, 0.02 - head.z))); out.append(c)
    out += litter(rng, lib, (('shard', 4), ('rib', 1)), (0.7, 0.42)); return out


def hides(rng, mat):
    """A nest: torn pelts trodden into a ring, their hair hanging over the edges."""
    c = np.linspace(-1.05, 1.05, 220); X, Y = np.meshgrid(c, c); q = np.hypot(X / 0.72, Y / 0.60); base = 0.17 * np.exp(-((q - 0.78) / 0.26) ** 2) + 0.035 * np.exp(-(q / 0.45) ** 2); lift = np.zeros_like(base); pieces = []; tufts = []
    def h(x, y, A): i, j = np.clip((x + 1.05) / 2.1 * 219, 0, 218.9), np.clip((y + 1.05) / 2.1 * 219, 0, 218.9); a, b = i.astype(int), j.astype(int); f, g = i - a, j - b; return (A[b, a] * (1 - f) + A[b, a + 1] * f) * (1 - g) + (A[b + 1, a] * (1 - f) + A[b + 1, a + 1] * f) * g
    for k in range(8):
        a = k * TAU / 7 + rng.normal(0, 0.15); m = 0.56 if k < 7 else 0.05; cx, cy = m * math.cos(a), m * 0.86 * math.sin(a); yaw = a + math.pi / 2 + rng.normal(0, 0.35); L, W = rng.uniform(0.42, 0.56), rng.uniform(0.26, 0.34); nu, nv = 17, 12
        u, v = np.meshgrid(np.linspace(-1, 1, nu), np.linspace(-1, 1, nv), indexing='ij'); P = np.stack([u.ravel() * 1.5 + k * 7, v.ravel() * 1.5, 0 * u.ravel()], 1); n1, n2 = fbm(P, 5, 1.7, 3).reshape(u.shape), fbm(P, 15, 1.0, 2).reshape(u.shape)
        e = 1 + 0.28 * n1 * np.maximum(np.abs(u), np.abs(v)) ** 2; x0, y0 = u * L * e * (1 - 0.25 * v ** 2), v * W * e * (1 - 0.35 * u ** 4); x, y = cx + x0 * math.cos(yaw) - y0 * math.sin(yaw), cy + x0 * math.sin(yaw) + y0 * math.cos(yaw)
        fold = 0.030 * np.abs(np.sin(u * 4.5 + 2.5 * n2 + k)) * (1 - 0.4 * np.abs(v)) + 0.018 * n1; edge = np.maximum(np.abs(u), np.abs(v)) ** 6; z = np.maximum(h(x, y, base) + h(x, y, lift) + fold + 0.014 - 0.030 * edge, 0.004 - 0.02 * edge)
        r = np.hypot((X - cx) * math.cos(yaw) + (Y - cy) * math.sin(yaw), (-(X - cx) * math.sin(yaw) + (Y - cy) * math.cos(yaw)) * L / W) / L; lift += 0.026 * np.clip(1.15 - r, 0, 0.3) / 0.3
        U = np.stack([(u * L * 1.15 + k * 0.41) / TILE, 0.5 + (3 + 0.06 + 0.88 * (v + 1) / 2) / 8], -1); pieces.append((np.stack([x, y, z], -1).reshape(-1, 3), grid_faces(nu, nv), U.reshape(-1, 2)))
        rim = [(i, j) for i in range(nu) for j in (0, nv - 1)] + [(i, j) for i in (0, nu - 1) for j in range(nv)]
        for i, j in rim:
            for _t in range(2):
                p = np.array([x[i, j], y[i, j], z[i, j] + 0.006]); d = np.array([x[i, j] - cx, y[i, j] - cy]) ; d = d / (np.linalg.norm(d) + 1e-6); g = math.atan2(d[1], d[0]) + rng.normal(0, 0.55); l = rng.uniform(0.05, 0.12); w = rng.uniform(0.008, 0.016); t = np.array([math.cos(g), math.sin(g)]); s = np.array([-t[1], t[0]])
                q0, q1, q2 = p[:2] - 0.02 * t, p[:2] + 0.5 * l * t, p[:2] + l * t; zz = lambda q_, o: max(float(h(np.array(q_[0]), np.array(q_[1]), base + lift)) + o, 0.004); V = np.array([[*(q0 - w * s), p[2]], [*(q0 + w * s), p[2]], [*(q1 + w * 0.7 * s), zz(q1, 0.018)], [*(q1 - w * 0.7 * s), zz(q1, 0.018)], [*(q2 + 0.001 * s), zz(q2, 0.002)], [*(q2 - 0.001 * s), zz(q2, 0.002)]])
                u0, v0 = rng.random(), 0.5 + (3 + rng.uniform(0.15, 0.8)) / 8; tufts.append((V, np.array([[0, 1, 2, 3], [3, 2, 4, 5]]), np.array([[u0, v0], [u0, v0 + w * 0.8], [u0 + l / 6, v0 + w * 0.7], [u0 + l / 6, v0], [u0 + l / 3, v0 + 0.4 * w], [u0 + l / 3, v0 + 0.3 * w]])))
    return [part('nest', pieces, mat), part('tufts', tufts, mat)]


def fit(ob, budget):
    if tris(ob) > budget: modified(ob, 'DECIMATE', ratio=(budget - 4) / tris(ob), use_collapse_triangulate=True)


def assemble():
    bpy.ops.wm.read_factory_settings(use_empty=True); plan = json.loads((DEN / 'plan.json').read_text()); mats = (material('rock'), material('organic', True)); org = mats[1]; rng = lambda k: np.random.default_rng(7000 + k); out = []
    lib = {n: fetch(n, plan, mats) for n in BONES if n in plan}
    for n in ROCKS:
        if n not in plan: print('missing', n); continue
        ob = fetch(n, plan, mats)
        if n.startswith('den_mouth'):
            tree = BVHTree.FromPolygons([v.co[:] for v in ob.data.vertices], [p.vertices[:] for p in ob.data.polygons]); roots = part('roots', mouth_roots(n, tree, rng(1)), org); fit(roots, 11950 - tris(ob)); ob = merge(n, [roots, ob])
        if n.startswith('outcrop'): fit(ob, 4000)
        out.append(ob)
    for n, f in (('root_arch', root_arch), ('root_cluster_a', root_cluster_a), ('root_cluster_b', root_cluster_b)): out.append(merge(n, [part(n, f(rng(len(out))), org)]))
    out.append(merge('bones_heap', litter(rng(21), lib, (('femur', 13), ('rib', 12), ('vertebra', 9), ('shard', 14), ('scapula', 2), ('jaw', 2), ('skull_beast', 1), ('skull_horse', 1)), (0.46, 0.38))))
    out.append(merge('ribcage_large', ribcage(rng(22), lib))); out.append(merge('bone_scatter', litter(rng(23), lib, (('femur', 4), ('rib', 3), ('vertebra', 4), ('shard', 9), ('scapula', 1), ('jaw', 1)), (0.62, 0.50))))
    for n in ('skull_beast', 'skull_horse', 'claw_post'): out.append(merge(n, [put(lib[n], Matrix.Translation((0, 0, 0)) if n == 'claw_post' else Matrix.Rotation(-math.pi / 2, 4, 'Z'))]))
    out.append(merge('nest_hides', hides(rng(24), org)))
    for o in lib.values(): me = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
    for o in out: o.name = o.data.name = o.name.split('.')[0]  # the library's copies held some of the names
    lods = []
    for ob in out:
        for a in list(ob.data.attributes):
            if a.name not in ('position', 'UVMap', 'sharp_face', '.edge_verts', '.corner_vert', '.corner_edge', 'material_index') and not a.is_internal and not a.is_required: ob.data.attributes.remove(a)
        ob.matrix_world = Matrix(); t = tris(ob)
        if t > 2000: c = ob.copy(); c.data = ob.data.copy(); c.name = c.data.name = f'{ob.name}_lod1'; bpy.context.scene.collection.objects.link(c); modified(c, 'DECIMATE', ratio=0.34, use_collapse_triangulate=True); c.data.name = c.name; lods.append(c)
    return out, lods


def tris(ob): return sum(len(p.vertices) - 2 for p in ob.data.polygons)


NODES = [*ROCKS, 'root_arch', 'root_cluster_a', 'root_cluster_b', 'bones_heap', 'ribcage_large', 'skull_beast', 'skull_horse', 'bone_scatter', 'nest_hides', 'claw_post']


def export(_):
    out, lods = assemble(); rows = []
    for ob in out:
        V = np.array([v.co[:] for v in ob.data.vertices]); lo, hi = V.min(0), V.max(0); l1 = next((tris(o) for o in lods if o.name == ob.name + '_lod1'), None); rows.append((ob.name, *(hi - lo).round(2), round(float(hi[2]), 2), tris(ob), l1)); print('%-16s wide %.2f deep %.2f (tall %.2f) top %.2f tris %d lod1 %s' % rows[-1], flush=True)
    (DEN / 'nodes.json').write_text(json.dumps([[str(x) for x in r] for r in rows])); assert sorted(o.name for o in out) == sorted(NODES), set(NODES) ^ {o.name for o in out}
    over = [(o.name, tris(o)) for o in out for k, most in (('boulder', 1200), ('outcrop', 4000), ('cliff', 6000), ('den_mouth', 12000)) if o.name.startswith(k) and tris(o) > most]; assert not over, over
    bpy.ops.wm.save_as_mainfile(filepath=str(DEN / 'den_kit.blend'), compress=True); GLB.parent.mkdir(parents=True, exist_ok=True); only(*out, *lods)
    raw = DEN / 'den_kit_raw.glb'; bpy.ops.export_scene.gltf(filepath=str(raw), export_format='GLB', use_selection=True, export_yup=True, export_apply=False, export_animations=False, export_image_format='AUTO', export_materials='EXPORT', export_attributes=False, export_vertex_color='NONE')
    d = raw.read_bytes(); j = json.loads(d[20:20 + int.from_bytes(d[12:16], 'little')]); roots = [j['nodes'][i] for i in j['scenes'][0]['nodes']]; bad = [n['name'] for n in roots if any(k in n for k in ('translation', 'rotation', 'scale', 'matrix', 'children'))]
    assert not bad, f'transforms left on {bad}'; assert sorted(m['name'] for m in j['materials']) == ['organic', 'rock']; print(f'{len(roots)} root nodes, {len(d) / 1e6:.1f} MB before optimizing', flush=True)
    if '--no-optimize' not in sys.argv: subprocess.run(['node', 'tools/optimize-glb.mjs', str(raw), str(GLB), '--normal-size=2048'], check=True, cwd=ROOT); print(f'{GLB.stat().st_size / 1e6:.2f} MB')


# ------------------------------------------------------------------ evidence in neutral light
def studio(samples=48):
    """Soft daylight, a plain grey ground, no fog and no grading. Returns shoot(name, target, distance, yaw, pitch, size)."""
    from dungeon_section import use_gpu
    sc = bpy.context.scene; print('device', use_gpu()); WORK.mkdir(parents=True, exist_ok=True)
    sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 4; sc.view_settings.view_transform = 'Standard'; w = bpy.data.worlds.new('sky'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.80, 0.88, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.65
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3.0; sun.data.angle = 0.03; sun.data.color = (1, 0.96, 0.90); sun.rotation_euler = (math.radians(50), 0, math.radians(-38)); sc.collection.objects.link(sun)
    gm = bpy.data.materials.new('floor'); gm.use_nodes = True; gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.16, 0.15, 0.14, 1); gm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.95; bpy.ops.mesh.primitive_plane_add(size=80); bpy.context.object.data.materials.append(gm)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 60
    def shoot(name, at, dist, yaw=-25, pitch=22, size=(1400, 1000)):
        a, b = math.radians(yaw), math.radians(pitch); d = Vector((math.sin(a) * math.cos(b), -math.cos(a) * math.cos(b), math.sin(b))); cam.location = Vector(at) + d * dist; cam.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); sc.render.resolution_x, sc.render.resolution_y = size; sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 88; sc.render.filepath = str(WORK / f'{name}.jpg'); bpy.ops.render.render(write_still=True); print(name, flush=True)
    return shoot


def look(names):
    """A high mesh with its shader, before any bake: to judge form and material."""
    from den_kit import bone_shader, rock_shader, wood_shader
    for n in names:
        bpy.ops.wm.open_mainfile(filepath=str(DEN / f'{n}.blend')); hi = bpy.data.objects[n + '_hi']; bpy.data.objects[n].hide_render = True; hi.data.materials.clear(); hi.data.materials.append(rock_shader() if n in ROCKS else wood_shader() if n == 'claw_post' else bone_shader())
        V = np.array(hi.bound_box); lo, up = V.min(0), V.max(0); r = float(np.linalg.norm(up - lo)); shoot = studio(40); shoot(f'look_{n}', ((lo + up) / 2).tolist(), r * 2.1, -24, 18, (1100, 900)); shoot(f'look_{n}_close', (float(lo[0] * 0.3 + up[0] * 0.7), float(lo[1]), float(lo[2] * 0.4 + up[2] * 0.6)), max(1.1, r * 0.75), -14, 14, (1100, 900))


def render(views):
    bpy.ops.wm.open_mainfile(filepath=str(DEN / 'den_kit.blend')); obs = {n: bpy.data.objects[n] for n in NODES}
    for o in bpy.data.objects: o.hide_render = True
    shoot = studio()
    def show(items):
        for o in obs.values(): o.hide_render = True; o.location = (0, 0, 0)
        for n, x, y in items: obs[n].hide_render = False; obs[n].location = (x, y, 0)
    V = {
        'sheet': lambda: (show([('cliff_a', -7.2, 4), ('cliff_b', -3.6, 4), ('cliff_c', 0, 4), ('cliff_corner', 3.2, 4), ('den_mouth_a', 7.0, 4), ('den_mouth_b', -7.0, 0.2), ('outcrop_a', -3.7, 0.2), ('outcrop_b', -1.1, 0.2), ('crag_top', 1.8, 0.2), ('ledge', 5.2, 0.2), ('root_arch', 8.3, -0.4),
                                 ('boulder_a', -7.6, -2.8), ('boulder_b', -6.1, -2.8), ('boulder_c', -4.6, -2.8), ('boulder_d', -3.1, -2.8), ('slab_a', -1.2, -2.8), ('slab_b', 0.6, -2.8), ('scree', 2.5, -2.8), ('root_cluster_a', 4.7, -2.8), ('root_cluster_b', 6.6, -2.8), ('claw_post', 8.0, -2.8),
                                 ('bones_heap', -5.6, -5.2), ('ribcage_large', -3.2, -5.2), ('bone_scatter', -0.9, -5.2), ('skull_beast', 0.7, -5.2), ('skull_horse', 1.6, -5.2), ('nest_hides', 3.3, -5.2)]), shoot('sheet', (0.4, -0.6, 0.9), 34, 0, 34, (2000, 1300))),
        'cliff': lambda: (show([('cliff_a', 0, 0), ('cliff_b', 2.7, 0.12), ('cliff_c', -2.7, 0.08)]), shoot('cliff', (0, -0.6, 1.9), 12.5, -18, 14, (1600, 1100))), 'cliff_close': lambda: (show([('cliff_a', 0, 0)]), shoot('cliff_close', (0.1, -0.7, 1.7), 3.6, -22, 10)),
        'den_mouth_a': lambda: (show([('den_mouth_a', 0, 0)]), shoot('den_mouth_a', (0, -0.8, 1.55), 9.0, -16, 14, (1500, 1200))), 'den_close': lambda: (show([('den_mouth_a', 0, 0)]), shoot('den_close', (0, -0.9, 1.0), 4.2, -20, 12)), 'den_mouth_b': lambda: (show([('den_mouth_b', 0, 0)]), shoot('den_mouth_b', (0, -0.6, 1.0), 6.8, 14, 16)),
        'boulder': lambda: (show([('boulder_a', -0.75, 0), ('boulder_c', 0.75, 0.1)]), shoot('boulder', (0, -0.1, 0.42), 5.6, -20, 24)), 'boulder2': lambda: (show([('boulder_b', -0.75, 0), ('boulder_d', 0.75, 0.1)]), shoot('boulder2', (0, -0.1, 0.5), 5.8, -20, 24)), 'outcrops': lambda: (show([('outcrop_a', -1.3, 0), ('outcrop_b', 1.3, 0)]), shoot('outcrops', (0, 0, 0.95), 9.6, -20, 22)),
        'bones': lambda: (show([('bones_heap', -0.75, 0), ('skull_beast', 0.15, -0.55), ('skull_horse', 0.65, -0.35), ('bone_scatter', 1.1, 0.7)]), shoot('bones', (0.2, 0.0, 0.12), 4.3, -12, 32)), 'ribs': lambda: (show([('ribcage_large', 0, 0)]), shoot('ribs', (0, 0, 0.35), 3.4, -30, 24)), 'nest': lambda: (show([('nest_hides', -0.6, 0), ('claw_post', 0.9, 0.3)]), shoot('nest', (0.1, 0, 0.45), 6.2, -10, 28)),
        'roots': lambda: (show([('root_arch', -1.0, 0.3), ('root_cluster_a', 1.4, -0.3), ('root_cluster_b', 2.9, 0.4)]), shoot('roots', (0.8, 0, 0.7), 9.4, -14, 20)), 'small': lambda: (show([('slab_a', -1.6, 0), ('slab_b', 0.0, 0), ('scree', 1.7, 0), ('ledge', 0, 1.4), ('crag_top', 3.4, 1.0)]), shoot('small', (0.8, 0.4, 0.3), 10, -12, 28))}
    for v in views or V: V[v]()
