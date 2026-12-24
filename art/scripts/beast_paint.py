"""Painting a beast's hide straight into its atlas (NumPy + Pillow): texel raster, combed strands, overlapping locks, normal map, GLB.

Everything is a function of the point in space, so islands meet without visible seams and no high-poly bake is needed.
UVs run with v up (Blender); write_glb flips them. See beast_sdf.py for the axes.
"""
import json, struct, io
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from beast_sdf import unit


def raster(UV, size):
    """Triangle index (-1 outside) and barycentrics of every texel."""
    tri = np.full((size, size), -1, np.int32); bar = np.zeros((size, size, 3), np.float32); X = UV * size - .5
    for i, (a, b, c) in enumerate(X):
        lo, hi = np.floor(np.minimum(np.minimum(a, b), c)).astype(int), np.ceil(np.maximum(np.maximum(a, b), c)).astype(int) + 1
        lo, hi = np.clip(lo, 0, size), np.clip(hi, 0, size); det = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(det) < 1e-9 or (hi <= lo).any(): continue
        y, x = np.mgrid[lo[1]:hi[1], lo[0]:hi[0]]; v = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / det; w = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / det; u = 1 - v - w
        m = (u > -.02) & (v > -.02) & (w > -.02); tri[y[m], x[m]] = i; bar[y[m], x[m]] = np.stack([u[m], v[m], w[m]], 1)
    return tri, bar


def dilate(img, mask, steps=6):
    """Bleeds the islands into the gutters so that mipmaps stay clean."""
    img, mask = img.astype(np.float32).copy(), mask.copy()
    for _ in range(steps):
        s, n = np.zeros_like(img), np.zeros(mask.shape, np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            m = np.roll(mask, (dy, dx), (0, 1)); s += np.roll(img, (dy, dx), (0, 1)) * m[..., None]; n += m
        new = ~mask & (n > 0); img[new] = s[new] / n[new][:, None]; mask |= new
    img[~mask] = img[mask].mean(0); return img


def threads(fn, *arrays, n=8, chunk=30000):
    """Runs fn on slices of the arrays side by side (NumPy lets go of the interpreter lock)."""
    cuts = range(0, len(arrays[0]), chunk)
    if len(cuts) < 2: return fn(*arrays)
    with ThreadPoolExecutor(n) as pool: return np.concatenate(list(pool.map(lambda i: fn(*(a[i:i + chunk] for a in arrays)), cuts)))


def noise(P, seed=0): return threads(lambda p: _noise(p, seed), P)
def _noise(P, seed):
    """Value noise in [0, 1]."""
    i = np.floor(P).astype(np.int32); f = (P - i).astype(np.float32); f = f * f * (3 - 2 * f); out = np.zeros(len(P), np.float32)
    for c in range(8):
        o = np.array([c & 1, c >> 1 & 1, c >> 2]); q = i + o; h = (q[:, 0].astype(np.uint32) * 374761393 + q[:, 1].astype(np.uint32) * 668265263 + q[:, 2].astype(np.uint32) * 2147483647 + np.uint32(seed * 1274126177 & 0xffffffff)).astype(np.uint32)
        h = (h ^ (h >> 13)) * np.uint32(1274126177); h ^= h >> 16
        out += (h & 0xffffff).astype(np.float32) / 0xffffff * np.prod(np.where(o, f, 1 - f), 1)
    return out
def fbm(P, n=3, seed=0): return sum(noise(P * 2 ** i, seed + i) * .5 ** i for i in range(n)) / sum(.5 ** i for i in range(n))


def strands(P, flow, length, freq, seed=0, taps=11):
    """Noise smeared along the lie of the coat: hair."""
    def comb(p, f):
        out = np.zeros(len(p), np.float32)
        for t in np.linspace(-.5, .5, taps): out += _noise((p + f * (length * t)) * freq, seed)
        return out
    out = threads(comb, P, flow)
    return np.clip((out / taps - .5) * taps ** .5 * .9 + .5, 0, 1)


def locks(P, N, seeds, normals, flows, length, width, seed=0):
    """Overlapping pointed tufts laid like shingles: height 0..1, tone of the tuft, place across it (-1..1) and along it (0..1)."""
    cell = .03; key = lambda q: ((q[:, 0] + 512) << 20) | ((q[:, 1] + 512) << 10) | (q[:, 2] + 512)
    k = key(np.floor(P / cell).astype(np.int64)); order = np.argsort(k, kind='stable'); ks = k[order]; uk, start = np.unique(ks, return_index=True); end = np.append(start[1:], len(ks)); at = dict(zip(uk.tolist(), zip(start.tolist(), end.tolist())))
    H = np.zeros(len(P), np.float32); T = np.full(len(P), .5, np.float32); A = np.zeros_like(H); L = np.zeros_like(H); rng = np.random.default_rng(seed); tone = rng.random(len(seeds)); bend = rng.normal(0, .16, len(seeds)); PP = P[order]; NN = N[order]
    for s, n, f, ln, w, tn, bd in zip(seeds, normals, flows, length, width, tone, bend):
        side = np.cross(n, f); mid = s + f * ln / 2; r = np.abs(f) * ln / 2 + w + .012
        lo, hi = np.floor((mid - r) / cell).astype(int), np.floor((mid + r) / cell).astype(int); spans = [at.get((((x + 512) << 20) | ((y + 512) << 10) | (z + 512))) for x in range(lo[0], hi[0] + 1) for y in range(lo[1], hi[1] + 1) for z in range(lo[2], hi[2] + 1)]
        i = np.concatenate([np.arange(*q) for q in spans if q] or [np.empty(0, int)]).astype(int)
        if not len(i): continue
        d = PP[i] - s; t = d @ f / ln; b = d @ side - bd * ln * t * t; hw = w * np.minimum(1, (np.clip(t, 0, 1) / .22) ** .6) * np.clip(1 - t, 0, 1) ** .62
        m = (t > 0) & (t < 1) & (np.abs(b) < hw) & (np.abs(d @ n) < ln * .5) & (NN[i] @ n > .2)
        if not m.any(): continue
        x = b[m] / hw[m]; h = (.30 + .55 * t[m] + .15 * tn) * np.sqrt(1 - x * x * .92); j = order[i[m]]; up = h > H[j]; j = j[up]
        H[j] = h[up]; T[j] = tn; A[j] = x[up]; L[j] = t[m][up]
    return H, T, A, L


def surface_gradient(h, tri, UV, P3):
    """Gradient in space of a height painted in the atlas. h: (S,S) map; returns (S,S,3)."""
    S = h.shape[0]; inside = tri >= 0
    def diff(ax):
        a, b = np.roll(h, -1, ax), np.roll(h, 1, ax); ma, mb = np.roll(tri, -1, ax) >= 0, np.roll(tri, 1, ax) >= 0
        return np.where(ma & mb, (a - b) / 2, np.where(ma, a - h, np.where(mb, h - b, 0))) * S
    du, dv = diff(1), diff(0); G = np.zeros((*h.shape, 3), np.float32)
    e1, e2 = P3[:, 1] - P3[:, 0], P3[:, 2] - P3[:, 0]; a, b = UV[:, 1] - UV[:, 0], UV[:, 2] - UV[:, 0]; det = a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]; det = np.where(np.abs(det) < 1e-12, 1e-12, det)[:, None]
    pu, pv = (e1 * b[:, 1:] - e2 * a[:, 1:]) / det, (e2 * a[:, :1] - e1 * b[:, :1]) / det
    E, F, Q = (pu * pu).sum(1), (pu * pv).sum(1), (pv * pv).sum(1); D = np.maximum(E * Q - F * F, 1e-12); t = tri[inside]
    x, y = du[inside], dv[inside]; G[inside] = ((x * Q[t] - y * F[t]) / D[t])[:, None] * pu[t] + ((y * E[t] - x * F[t]) / D[t])[:, None] * pv[t]
    return G, pu, pv


def tangent_map(N, low, pu, pv, t):
    """World normals to glTF tangent space (green up in the image), against the interpolated normal of the game mesh."""
    T = unit(pu[t] - low * (pu[t] * low).sum(1, keepdims=True)); B = unit(pv[t] - low * (pv[t] * low).sum(1, keepdims=True))
    return unit(np.stack([(N * T).sum(1), (N * B).sum(1), np.maximum((N * low).sum(1), .12)], 1)) * .5 + .5


def encode(img, quality, alpha=None, lossless_alpha=True):
    from PIL import Image
    a = (np.clip(img, 0, 1) * 255 + .5).astype(np.uint8)[::-1]
    im = Image.fromarray(a if alpha is None else np.dstack([a, (np.clip(alpha, 0, 1) * 255 + .5).astype(np.uint8)[::-1]])); b = io.BytesIO(); im.save(b, 'WEBP', quality=quality, method=6); return b.getvalue(), im


def write_glb(path, joints, parts, images, materials, clips=(), pace={}, scale=1.):
    """joints: {name: (parent, position)}, rest rotations identity. parts: [dict(P, N, UV, J, W, T, material)]. clips: [(name, times, {bone: quats}, {bone: positions}[, {bone: (times, scales)}])]. pace: {clip: ground speed at which its feet do not slide}, kept as extras."""
    joints = {n: (p, np.asarray(at) * scale) for n, (p, at) in joints.items()}; pace = {n: round(float(v) * scale, 3) for n, v in pace.items()}
    blob, views, acc = bytearray(), [], []
    def view(raw, **k): views.append(dict(buffer=0, byteOffset=len(blob), byteLength=len(raw), **k)); blob.extend(raw); blob.extend(bytes(-len(blob) % 4)); return len(views) - 1
    def data(x, kind, t='<f4', norm=False):
        x = np.ascontiguousarray(np.asarray(x, t)); a = dict(bufferView=view(x.tobytes()), componentType={'<f4': 5126, '<u2': 5123, '<u4': 5125, '|u1': 5121}[x.dtype.str], count=len(x), type=kind)
        if norm: a['normalized'] = True
        if kind in ('VEC3', 'SCALAR'): a.update(min=np.atleast_1d(x.min(0)).tolist(), max=np.atleast_1d(x.max(0)).tolist())
        assert np.isfinite(x).all(); acc.append(a); return len(acc) - 1
    ids = {n: i for i, n in enumerate(joints)}; nodes = []
    for n, (p, at) in joints.items():
        nodes.append(dict(name=n, translation=[float(v) for v in (at - joints[p][1] if p else at)]))
        if p: nodes[ids[p]].setdefault('children', []).append(ids[n])
    inv = np.tile(np.eye(4, dtype=np.float32), (len(joints), 1, 1)); inv[:, 3, :3] = [-at for _, at in joints.values()]
    prims = []
    for q in parts:
        w = np.round(q['W'] * 255).astype(int); w[:, 0] += 255 - w.sum(1)
        prims.append(dict(material=q['material'], indices=data(np.ravel(q['T']), 'SCALAR', '<u2' if len(q['P']) < 65536 else '<u4'), attributes=dict(POSITION=data(q['P'] * scale, 'VEC3'), NORMAL=data(q['N'], 'VEC3'), TEXCOORD_0=data(q['UV'] * [1, -1] + [0, 1], 'VEC2'), JOINTS_0=data(q['J'], 'VEC4', 'u1'), WEIGHTS_0=data(w, 'VEC4', 'u1', True))))
    name = path.replace('\\', '/').split('/')[-1][:-4]; nodes.append(dict(name=name, mesh=0, skin=0)); anims = []
    for n, times, rot, pos, *more in clips:
        t = data(times, 'SCALAR'); s = [dict(input=t, output=data(v, 'VEC4')) for v in rot.values()] + [dict(input=t, output=data(np.asarray(v) * scale, 'VEC3')) for v in pos.values()]
        c = [(b, 'rotation') for b in rot] + [(b, 'translation') for b in pos]
        for b, (ts, v) in (more[0] if more else {}).items(): s.append(dict(input=data(ts, 'SCALAR'), output=data(v, 'VEC3'))); c.append((b, 'scale'))
        anims.append(dict(name=n, samplers=s, channels=[dict(sampler=i, target=dict(node=ids[b], path=k)) for i, (b, k) in enumerate(c)], **(dict(extras=dict(pace=pace[n])) if n in pace else {})))
    doc = dict(asset=dict(version='2.0', generator='ASHES beast_paint.py'), scene=0, scenes=[dict(nodes=[0, len(joints)])], nodes=nodes, meshes=[dict(name=name, primitives=prims)], skins=[dict(joints=list(ids.values()), skeleton=0, inverseBindMatrices=data(inv.reshape(-1, 16), 'MAT4'))],
               materials=materials, textures=[dict(extensions=dict(EXT_texture_webp=dict(source=i))) for i in range(len(images))], images=[dict(mimeType='image/webp', bufferView=view(b)) for b in images], extensionsUsed=['EXT_texture_webp'], extensionsRequired=['EXT_texture_webp'])
    if anims: doc['animations'] = anims
    doc.update(accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(blob))]); j = json.dumps(doc, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<4sIII4s', b'glTF', 2, 28 + len(j) + len(blob), len(j), b'JSON') + j + struct.pack('<I4s', len(blob), b'BIN\0') + blob)
