"""Eight seamless woodland grounds, each a 3 x 3 unit tile (1 unit = 1 board cell) baked from modelled geometry.

    pnpm blender art/scripts/woodland_ground.py <layer> [--res 2048] [--spp 48]   # build, bake, encode, relit preview
    python art/scripts/woodland_ground.py --encode <layer>                        # only the last two steps, from the master

Layers, in the renderer's order: mud_wet dirt_road grass moss leaf_litter pebbles rock clawed_soil.

A periodic height field carries the base relief (noise shapes only this; prints, ruts, furrows, ledges are stamped on
it) and everything else is geometry dropped on it: leaves of six species, twigs, needles, stones, crumbs, blades, moss
shoots, roots, bones. Each item rests on what lies below it and raises the field, so piles overlap for real. Whatever
crosses the tile's edge is repeated on the other side. An orthographic camera then writes albedo, normal, height,
roughness and occlusion as AOVs: no light is ever baked.

Output, art/blender/caravana/ground/ (gitignored): <layer>_c.png (RGB albedo sRGB, A height), <layer>_n.png (RG normal xy,
OpenGL; B roughness; A occlusion), their masters (npz, half floats) and web/ previews. The game loads the arrays that
art/scripts/woodland_pack.mjs makes of the PNG: run it after encoding any layer.
"""
import math, subprocess, sys, time
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
MASTER = ROOT / 'art/blender/caravana/ground'
OUT = MASTER / 'web'
WORK = ROOT / 'test-results/woodland'
LAYERS = ['mud_wet', 'dirt_road', 'grass', 'moss', 'leaf_litter', 'pebbles', 'rock', 'clawed_soil']
S = 3.0          # tile side, units
N = 1024         # height field side, samples
DX = S / N
TAU = math.tau


# ------------------------------------------------------------------ numbers
def lin(h):
    """0xRRGGBB (sRGB) to linear."""
    c = np.array([(h >> 16 & 255), (h >> 8 & 255), (h & 255)], np.float32) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4).astype(np.float32)


def srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def fade(e0, e1, v):
    t = np.clip((v - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    return a + (b - a) * t


def fnoise(rng, lo, hi, beta=1.0, n=N):
    """Periodic noise with wavelengths from S/hi to S/lo units, unit variance."""
    k = np.fft.fftfreq(n, 1 / n)
    f = np.hypot(k[:, None], k[None, :n // 2 + 1])
    amp = np.where((f >= lo) & (f <= hi), np.maximum(f, 1) ** -(beta + 1), 0)
    a = np.fft.irfft2(amp * np.exp(1j * rng.uniform(0, TAU, amp.shape)), s=(n, n))
    return (a / a.std()).astype(np.float32)


def blur(a, sigma):
    """Periodic Gaussian blur, sigma in units."""
    k = np.fft.fftfreq(a.shape[0], S / a.shape[0])
    g = np.exp(-2 * (math.pi * sigma) ** 2 * (k[:, None] ** 2 + k[None, :a.shape[0] // 2 + 1] ** 2))
    return np.fft.irfft2(np.fft.rfft2(a) * g, s=a.shape).astype(np.float32)


def grid():
    c = (np.arange(N, dtype=np.float32) + 0.5) * DX
    return np.meshgrid(c, c)  # X, Y with rows = y


def bilinear(A, x, y):
    u, v = x / DX - 0.5, y / DX - 0.5
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    a, b = u - i, v - j
    g = lambda jj, ii: A[jj % N, ii % N]
    return (g(j, i) * (1 - a) + g(j, i + 1) * a) * (1 - b) + (g(j + 1, i) * (1 - a) + g(j + 1, i + 1) * a) * b


def lattice(P, seed):
    """3D value noise in -1..1 at points P (n, 3)."""
    i = np.floor(P).astype(np.int64); f = P - i; f = f * f * f * (f * (f * 6 - 15) + 10)
    def h(x, y, z):
        q = (x * 374761393 + y * 668265263 + z * 2147483647 + seed * 1274126177) & 0xffffffff
        q = ((q ^ (q >> 13)) * 1274126177) & 0xffffffff
        q = ((q ^ (q >> 16)) * 2246822519) & 0xffffffff
        return ((q ^ (q >> 15)) & 0xffff) / 32767.5 - 1
    x, y, z = i.T; a, b, c = f.T
    r = lambda k: mix(mix(h(x, y, z + k), h(x + 1, y, z + k), a), mix(h(x, y + 1, z + k), h(x + 1, y + 1, z + k), a), b)
    return mix(r(0), r(1), c).astype(np.float32)


def fbm(P, seed, freq, octaves=4, gain=0.5):
    P = np.asarray(P, np.float32); s = 0; a = 1
    for o in range(octaves):
        s = s + a * lattice(P * freq * 2 ** o + o * 17.3, seed + o * 31); a *= gain
    return s


def patch(x, y, r):
    """Wrapped indices of the square of half side r round (x, y), and the offsets from its centre in units."""
    k = int(r / DX) + 1
    ci, cj = int(x / DX), int(y / DX)
    ii, jj = np.arange(ci - k, ci + k + 1), np.arange(cj - k, cj + k + 1)
    X, Y = np.meshgrid((ii + 0.5) * DX - x, (jj + 0.5) * DX - y)
    return np.ix_(jj % N, ii % N), X, Y


def turn(X, Y, a):
    c, s = math.cos(a), math.sin(a)
    return X * c + Y * s, -X * s + Y * c


# ------------------------------------------------------------------ relief stamps
def stamp(H, x, y, r, a, field, depth, rim, soft=0.007, tread=None, rag=None, press=0.35):
    """Presses the footprint field(u, v) < 0 into H: the ground inside is flattened, the mud it displaces rises around."""
    ix, X, Y = patch(x, y, r)
    f = field(*turn(X, Y, a)); h = H[ix]
    if rag is not None: f = f + rag[ix]
    inside = fade(soft, -soft, f)
    if not (inside > 0.5).any(): return
    low = h[inside > 0.5].mean()
    floor = mix(low, h, press) - depth + (tread(*turn(X, Y, a)) if tread else 0)
    ring = np.exp(-((f - soft * 1.6) / (soft * 1.7)) ** 2) * (0.55 + 0.45 * np.sin(np.arctan2(Y, X) * 2 + x * 9 + a))
    H[ix] = mix(h + rim * ring, floor, inside)


def ell(u, v, cu, cv, a, b):
    return (np.hypot((u - cu) / a, (v - cv) / b) - 1) * min(a, b)


def boot(u, v):
    w = np.minimum(ell(u, v, 0.045, 0.004, 0.068, 0.040), ell(u, v, -0.068, 0, 0.036, 0.031))
    return np.minimum(w, np.maximum(np.abs(v) - 0.024, np.abs(u + 0.02) - 0.05))


def horse(u, v):
    return ell(u, v, 0, 0, 0.052, 0.047)


def horse_tread(u, v):
    r = np.hypot(u / 1.08, v)
    wall = fade(0.029, 0.034, r) * np.where((u < -0.012) & (np.abs(v) < 0.028), 0, 1)
    frog = fade(0.012, 0.004, np.abs(v) - 0.25 * (0.02 - u)) * (u < 0.018) * (r < 0.03)
    return -0.010 * wall + 0.004 * frog


def ox(u, v):
    half = lambda s: ell(u, v - s * (0.0235 - 0.10 * np.clip(u, 0, 1)), 0, 0, 0.050, 0.0205)
    return np.minimum(half(1), half(-1))


def polyline(rng, x, y, a, length, bend, step=0.012):
    n = int(length / step); da = np.cumsum(rng.normal(0, bend, n)) * step + rng.normal(0, bend) * np.arange(n) * step * 0.6
    return np.stack([x + np.cumsum(np.cos(a + da)) * step, y + np.cumsum(np.sin(a + da)) * step, a + da], 1)


def carve(H, path, half, depth, lip, power=1.0, flat=False, rag=None):
    """Drags a tool of half width half(t) along the path (t from 0 to 1): a groove with raised, uneven lips."""
    D = np.full_like(H, 9); T = np.zeros_like(H); n = len(path)
    for i, (x, y, a) in enumerate(path):
        ix, X, Y = patch(x, y, 0.12)
        d = np.hypot(X, Y); m = d < D[ix]
        D[ix] = np.where(m, d, D[ix]); T[ix] = np.where(m, i / n, T[ix])
    if rag is not None: D = np.where(D < 1, np.maximum(D + rag, 0), D)
    near = D < 0.12; d, t = D[near], T[near]
    w = half(t); q = d / np.maximum(w, 1e-4)
    prof = -np.clip(1 - q ** (6 if flat else 2), 0, 1) ** power
    lipf = np.exp(-((q - 1.35) / 0.38) ** 2)
    jag = 0.6 + 0.4 * np.sin(t * 61 + 3) * np.sin(t * 23)
    H[near] += prof * depth(t) + lipf * lip(t) * jag


def drop(H, x, y, yaw, rx, ry, th, seat=0.35, grad=0.8, sink=0.0):
    """Lays elliptical items one after another on H; returns their centres' z and the slope each settles to."""
    n = len(x); Z = np.empty(n, np.float32); G = np.zeros((n, 2), np.float32)
    for i in range(n):
        ix, X, Y = patch(x[i], y[i], max(rx[i], ry[i]))
        u, v = turn(X, Y, yaw[i]); q = (u / rx[i]) ** 2 + (v / ry[i]) ** 2; m = q < 1
        if m.sum() < 4: m = q <= q.min() + 1e-6
        h = H[ix]; hm = h[m]; Xm, Ym = X[m], Y[m]
        me = hm.mean()
        gx = np.clip(((hm - me) * Xm).sum() / max((Xm * Xm).sum(), 1e-9), -1.2, 1.2) * grad
        gy = np.clip(((hm - me) * Ym).sum() / max((Ym * Ym).sum(), 1e-9), -1.2, 1.2) * grad
        res = hm - me - gx * Xm - gy * Ym
        z = me + seat * max(res.max(), 0) - sink * th[i]
        top = z + gx * X + gy * Y + th[i] * np.sqrt(np.clip(1 - q, 0, 1))
        H[ix] = np.where(m, np.maximum(h, top), h)
        Z[i] = z; G[i] = gx, gy
    return Z, G


def eulers(G, yaw, jitter=0, rng=None):
    """XYZ Euler angles that turn an item by yaw and stand it on slope G."""
    g = G + (rng.normal(0, jitter, G.shape) if jitter else 0)
    n = np.stack([-g[:, 0], -g[:, 1], np.ones(len(g))], 1); n /= np.linalg.norm(n, axis=1)[:, None]
    t = np.stack([np.cos(yaw), np.sin(yaw), np.zeros(len(g))], 1)
    t -= (t * n).sum(1)[:, None] * n; t /= np.linalg.norm(t, axis=1)[:, None]
    b = np.cross(n, t)
    return np.stack([np.arctan2(b[:, 2], n[:, 2]), -np.arcsin(np.clip(t[:, 2], -1, 1)), np.arctan2(t[:, 1], t[:, 0])], 1)


def slope(H, x, y, e=0.012):
    return np.stack([bilinear(H, x + e, y) - bilinear(H, x - e, y), bilinear(H, x, y + e) - bilinear(H, x, y - e)], 1) / (2 * e)


def points(rng, n, density=None):
    """n random points; density is a 0..1 field that rejects."""
    if density is None: return rng.uniform(0, S, n), rng.uniform(0, S, n)
    x, y = rng.uniform(0, S, n * 8), rng.uniform(0, S, n * 8)
    k = np.flatnonzero(rng.uniform(0, 1, n * 8) < bilinear(density, x, y))[:n]
    return x[k], y[k]


# ------------------------------------------------------------------ Blender: meshes, scatter, bake
if '--encode' not in sys.argv:
    import bpy
    import bmesh


def mesh(name, V, F, col, rough=0.8, link=False, smooth=True):
    """Mesh from numpy: V (n, 3), F list of equal-length faces or an array, col (n, 3) or (3,), rough scalar or (n,)."""
    F = np.asarray(F, np.int32); k = F.shape[1]
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(V)); me.vertices.foreach_set('co', np.asarray(V, np.float32).ravel())
    me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel())
    me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, k, dtype=np.int32))
    me.update(calc_edges=True)
    me.polygons.foreach_set('use_smooth', np.full(len(F), smooth))
    c = me.attributes.new('col', 'FLOAT_VECTOR', 'POINT')
    c.data.foreach_set('vector', np.broadcast_to(np.asarray(col, np.float32), (len(V), 3)).ravel())
    r = me.attributes.new('rgh', 'FLOAT', 'POINT')
    r.data.foreach_set('value', np.broadcast_to(np.float32(rough), (len(V),)).ravel())
    ob = bpy.data.objects.new(name, me)
    if link: bpy.context.scene.collection.objects.link(ob)
    return ob


def grid_faces(nu, nv, closed=False):
    i, j = np.meshgrid(np.arange(nu - 1), np.arange(nv if closed else nv - 1), indexing='ij')
    a = i * nv + j; b = i * nv + (j + 1) % nv
    return np.stack([a, a + nv, b + nv, b], -1).reshape(-1, 4)


def ico(sub):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    V = np.array([v.co[:] for v in bm.verts], np.float32); F = np.array([[v.index for v in f.verts] for f in bm.faces])
    bm.free(); return V, F


def aov_material(instanced):
    """Emits nothing: writes albedo (vertex colour x instance tint), normal, height, roughness and occlusion to AOVs."""
    m = bpy.data.materials.new('inst' if instanced else 'base'); m.use_nodes = True
    t = m.node_tree; t.nodes.clear(); new = t.nodes.new
    out = new('ShaderNodeOutputMaterial'); em = new('ShaderNodeEmission'); t.links.new(em.outputs[0], out.inputs[0])
    def attr(name, kind='GEOMETRY'):
        a = new('ShaderNodeAttribute'); a.attribute_name = name; a.attribute_type = kind; return a
    def aov(name, sock, slot):
        a = new('ShaderNodeOutputAOV'); a.aov_name = name; t.links.new(sock, a.inputs[slot])
    col, rgh = attr('col').outputs['Vector'], attr('rgh').outputs['Fac']
    if instanced:
        mul = new('ShaderNodeVectorMath'); mul.operation = 'MULTIPLY'
        t.links.new(col, mul.inputs[0]); t.links.new(attr('tint', 'INSTANCER').outputs['Vector'], mul.inputs[1]); col = mul.outputs[0]
    g = new('ShaderNodeNewGeometry'); sep = new('ShaderNodeSeparateXYZ'); t.links.new(g.outputs['Position'], sep.inputs[0])
    ao = new('ShaderNodeAmbientOcclusion'); ao.samples = 6; ao.inputs['Distance'].default_value = 0.14
    aov('alb', col, 0); aov('nrm', g.outputs['Normal'], 0)
    aov('hgt', sep.outputs[2], 1); aov('rgh', rgh, 1); aov('occ', ao.outputs['AO'], 1)
    return m


MATS = {}


def scatter(name, protos, x, y, z, rot, scale, idx, tint, pad=0.25):
    """Instances protos[idx] at the points, and again on the far side for those near an edge."""
    n = len(x); scale = np.broadcast_to(np.asarray(scale, np.float32).reshape(n, -1), (n, 3)) if np.ndim(scale) else np.full((n, 3), scale)
    P = np.stack([x, y, z], 1); A = [P, rot, scale, np.asarray(tint, np.float32) * np.ones((n, 3)), np.asarray(idx)[:, None]]
    keep = []
    for ox_ in (-S, 0, S):
        for oy in (-S, 0, S):
            m = (x + ox_ > -pad) & (x + ox_ < S + pad) & (y + oy > -pad) & (y + oy < S + pad)
            keep.append([np.where(m)[0], np.array([ox_, oy, 0])])
    P = np.concatenate([A[0][k] + o for k, o in keep]); R, C, T, I = (np.concatenate([a[k] for k, _ in keep]) for a in A[1:])
    me = bpy.data.meshes.new(name); me.vertices.add(len(P)); me.vertices.foreach_set('co', P.astype(np.float32).ravel())
    for an, kind, key, v in (('rot', 'FLOAT_VECTOR', 'vector', R), ('scl', 'FLOAT_VECTOR', 'vector', C), ('tint', 'FLOAT_VECTOR', 'vector', T), ('idx', 'INT', 'value', I)):
        me.attributes.new(an, kind, 'POINT').data.foreach_set(key, np.ascontiguousarray(v, np.int32 if kind == 'INT' else np.float32).ravel())
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    coll = bpy.data.collections.new(name)
    if 'inst' not in MATS: MATS['inst'] = aov_material(True)
    for i, p in enumerate(protos):
        p.name = f'{name}_{i:03d}'; coll.objects.link(p)
        if not p.data.materials: p.data.materials.append(MATS['inst'])
    g = bpy.data.node_groups.new(name, 'GeometryNodeTree')
    g.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
    g.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    new = g.nodes.new
    def named(a, kind):
        q = new('GeometryNodeInputNamedAttribute'); q.data_type = kind; q.inputs['Name'].default_value = a
        return next(o for o in q.outputs if o.enabled and o.name == 'Attribute')
    gi, go, iop, ci = new('NodeGroupInput'), new('NodeGroupOutput'), new('GeometryNodeInstanceOnPoints'), new('GeometryNodeCollectionInfo')
    ci.inputs['Collection'].default_value = coll; ci.inputs['Separate Children'].default_value = True; ci.inputs['Reset Children'].default_value = True
    iop.inputs['Pick Instance'].default_value = True
    for a, b in ((gi.outputs[0], iop.inputs['Points']), (ci.outputs[0], iop.inputs['Instance']), (named('idx', 'INT'), iop.inputs['Instance Index']),
                 (named('rot', 'FLOAT_VECTOR'), iop.inputs['Rotation']), (named('scl', 'FLOAT_VECTOR'), iop.inputs['Scale']), (iop.outputs[0], go.inputs[0])):
        g.links.new(a, b)
    ob.modifiers.new('scatter', 'NODES').node_group = g
    print(f'  {name}: {len(P)} instances of {len(protos)}', flush=True)


def base_mesh(H, col, rough, pad=0.15):
    k = int(pad / DX); i = np.arange(-k, N + k); c = (i + 0.5) * DX
    X, Y = np.meshgrid(c, c); ix = np.ix_(i % N, i % N)
    V = np.stack([X, Y, H[ix]], -1).reshape(-1, 3)
    ob = mesh('base', V, grid_faces(len(i), len(i))[:, ::-1], col[ix].reshape(-1, 3), rough[ix].ravel(), link=True)
    ob.data.materials.append(aov_material(False))


def bake(name, res, spp):
    sc = bpy.context.scene; vl = bpy.context.view_layer
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = S; cam.location = (S / 2, S / 2, 5); cam.data.clip_end = 10
    sc.render.engine = 'CYCLES'; sc.render.resolution_x = sc.render.resolution_y = res; sc.render.resolution_percentage = 100
    from dungeon_section import use_gpu
    print('device', use_gpu()); c = sc.cycles
    c.samples = spp; c.use_adaptive_sampling = False; c.use_denoising = False; c.max_bounces = 0; c.pixel_filter_type = 'BOX'
    sc.render.use_persistent_data = False; c.use_auto_tile = True; c.tile_size = 1024
    for n, kind in (('alb', 'COLOR'), ('nrm', 'COLOR'), ('hgt', 'VALUE'), ('rgh', 'VALUE'), ('occ', 'VALUE')):
        a = vl.aovs.add(); a.name = n; a.type = kind
    MASTER.mkdir(parents=True, exist_ok=True); WORK.mkdir(parents=True, exist_ok=True)
    exr = WORK / f'{name}.exr'; st = sc.render.image_settings
    if hasattr(st, 'media_type'): st.media_type = 'MULTI_LAYER_IMAGE'
    st.file_format = 'OPEN_EXR_MULTILAYER'; st.color_depth = '16'; st.exr_codec = 'ZIP'
    sc.render.filepath = str(exr); t = time.time(); bpy.ops.render.render(write_still=True)
    print(f'render {time.time() - t:.0f} s', flush=True)
    import OpenImageIO as oiio
    f = oiio.ImageInput.open(str(exr)); planes = {}
    while True:  # Blender writes one part per layer or one part with every channel, depending on the version
        spec = f.spec(); A = f.read_image(format='half')
        for i, ch in enumerate(spec.channelnames): planes.setdefault('.'.join(ch.split('.')[-2:]), A[..., i])
        if not f.seek_subimage(f.current_subimage() + 1, 0): break
    f.close()
    def pick(n, comps):
        for c_ in comps:
            if f'{n}.{c_[0]}' in planes: return np.stack([planes[f'{n}.{q}'] for q in c_], -1)
        raise KeyError(f'{n} in {sorted(planes)}')
    np.savez(MASTER / f'{name}.npz', alb=pick('alb', ('RGB', 'XYZ')), nrm=pick('nrm', ('RGB', 'XYZ')), hgt=pick('hgt', ('X', 'V', 'R')),
             rgh=pick('rgh', ('X', 'V', 'R')), occ=pick('occ', ('X', 'V', 'R')))
    exr.unlink()


# ------------------------------------------------------------------ modelled items
def jitter(rng, n, hue=0.1, val=0.25):
    """Per-item tints round 1: value, and a warm-cool shift."""
    v = np.exp(rng.normal(0, val, n)); w = rng.normal(0, hue, n)
    return np.stack([v * (1 + w), v, v * (1 - w)], 1).astype(np.float32)


LEAVES = {  # length, half width / length, tint choices (sRGB)
    'oak': (0.088, 0.30, (0x8a5a2e, 0x6e4526, 0x9a6c38, 0x7d5a36)),
    'beech': (0.064, 0.31, (0xa8642e, 0x8c4f28, 0xb57a3c, 0x7a4a2a)),
    'birch': (0.046, 0.36, (0xb8923c, 0xa67c34, 0x8b6a35, 0x6b5230)),
    'chestnut': (0.135, 0.16, (0x9c7040, 0x7f5a34, 0xb0854a, 0x6a4a2e)),
    'maple': (0.104, 0.50, (0x9a602f, 0x7c4c2a, 0x9c7838, 0x5e4430)),
    'hazel': (0.068, 0.42, (0x8f7a3c, 0x75602f, 0x9d8244, 0x5f4e30)),
}


def leaf(rng, sp, curl, decay=0.0, dark=1.0):
    """A leaf lying along +x, its midrib at y 0: outline, folded blade, veins pressed into it, spots, torn holes, stalk."""
    L, asp, tints = LEAVES[sp]; L *= 1.15 * rng.uniform(0.85, 1.12)
    nu, nv = 40, 17
    u, s = np.meshgrid(np.linspace(0, 1, nu), np.linspace(-1, 1, nv), indexing='ij'); a = np.abs(s)
    if sp == 'maple':  # five pointed lobes round the stalk: polar grid
        th = s * 2.55; lob = [0, 1.02, -1.02, 2.05, -2.05]; size = [1, 0.86, 0.86, 0.5, 0.5]
        edge = np.max([z * np.clip(1 - (np.abs(th - c) / 0.70) ** 1.7, 0, 1) for c, z in zip(lob, size)], 0)
        edge = 0.36 + 0.64 * edge + 0.09 * np.abs(((th * 4) % 1) - 0.5)
        r = u * edge * L * 0.66; x, y = L * 0.28 + r * np.cos(th), r * np.sin(th)
        near = np.min([np.abs(th - c) for c in lob], 0) * u
        vein = np.exp(-(near / 0.045) ** 2) + 0.4 * np.exp(-((((u * 7 - near * 6) % 1) - 0.5) / 0.13) ** 2) * (u > 0.15)
        ds = u
    else:
        env = np.sin(np.pi * np.clip(u, 0, 1) ** {'oak': 1.35, 'birch': 0.62, 'hazel': 0.95}.get(sp, 0.9)).clip(0) ** 0.8
        if sp == 'oak': env = env * (0.70 + 0.30 * np.cos(TAU * 4.5 * (u - 0.08) + 0.6 * np.sign(s))) + 0.02 * (u < 0.96)
        if sp in ('birch', 'chestnut', 'hazel'):
            k = {'birch': 9, 'chestnut': 17, 'hazel': 12}[sp]; env = env * (1 - 0.10 * ((u * k) % 1))
        if sp == 'birch': env = env * (1 - 0.35 * u)
        w = asp * L * np.maximum(env, 0.004)
        x = u * L + a * w * (0.42 if sp == 'oak' else 0.28); y = s * w
        k = {'oak': 5, 'beech': 8, 'chestnut': 15, 'birch': 6, 'hazel': 7}[sp]
        lat = np.abs(((u * k - a * 0.75) % 1) - 0.5)
        vein = 1.1 * np.exp(-(a / 0.05) ** 2) + 0.6 * np.exp(-((lat - 0.5) / 0.09) ** 2) * (a < 0.95)
        ds = a
    P = np.stack([x.ravel() * 14, y.ravel() * 14, np.full(x.size, rng.uniform(0, 99))], 1)
    n1, n2 = fbm(P, 3, 1.0, 3).reshape(x.shape), fbm(P, 11, 3.5, 3).reshape(x.shape)
    fold = rng.uniform(0.05, 0.35) * curl; bend = rng.uniform(-1.2, 1.6) * curl; edgec = rng.uniform(-0.2, 1.0) * curl
    z = np.abs(y) * fold + bend * (x - L / 2) ** 2 / L * 0.9 + edgec * ds ** 4 * L * 0.22 * (1 + 0.8 * n1) + 0.006 * curl * n1 - 0.0011 * vein * (L / 0.08)
    tone = lin(tints[rng.integers(len(tints))]) * dark; tone = mix(tone, tone @ np.float32([0.21, 0.72, 0.07]), 0.32) * 0.92  # rained on for days: the colour has gone out of them
    c = tone[None, None] * (1 + 0.30 * n1 + 0.22 * n2)[..., None] * (1 - 0.28 * ds ** 5)[..., None]
    c = mix(c, tone * 1.75 + 0.02, (0.55 * np.clip(vein, 0, 1))[..., None])
    c = mix(c, lin(0x2e2018), (fade(0.45, 0.8, n2 + 0.3 * n1) * 0.65)[..., None])
    F = grid_faces(nu, nv); V = np.stack([x, y, z], -1).reshape(-1, 3); V[:, 0] -= L / 2
    if decay:
        keep = (n2 + 0.5 * n1 + 0.5 * np.clip(vein, 0, 1)).ravel()[F].mean(1) > np.quantile(n2, decay) - 0.2; F = F[keep]
    c = c.reshape(-1, 3)
    # the stalk: a thin ridge behind the blade
    t = np.linspace(0, 1, 7); sl = L * rng.uniform(0.18, 0.5) * (0.3 if sp == 'oak' else 1); sb = rng.uniform(-0.5, 0.5)
    sx = -L / 2 - t * sl + (L * 0.28 if sp == 'maple' else 0); sy = sb * t * t * sl
    sv = np.concatenate([np.stack([sx, sy + o * 0.0016, 0.0006 + 0.0015 * (o == 0) + 0 * t], 1) for o in (-1, 0, 1)]); m = 7
    sf = np.array([[j * m + i, j * m + i + 1, (j + 1) * m + i + 1, (j + 1) * m + i] for j in (0, 1) for i in range(m - 1)]) + len(V)
    return mesh('leaf', np.concatenate([V, sv]), np.concatenate([F, sf]), np.concatenate([c, np.tile(tone * 0.8, (len(sv), 1))]), rng.uniform(0.62, 0.86))


def leaves(rng, count, curl=(0.15, 0.6, 1.0), decay=(0, 0, 0.12), dark=1.0):
    sp = list(LEAVES)
    return [leaf(rng, sp[i % len(sp)], curl[(i // len(sp)) % len(curl)], decay[(i // len(sp)) % len(decay)], dark) for i in range(count)]


def tube(path, radius, sides, cols, bump=0, seed=0):
    """Tube along path (n, 3) with radius (n,): vertices, quads, colours."""
    T = np.gradient(path, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9
    up = np.where(np.abs(T[:, 2:]) > 0.9, [[1, 0, 0]], [[0, 0, 1]]); B = np.cross(T, up); B /= np.linalg.norm(B, axis=1)[:, None]; U = np.cross(B, T)
    a = np.linspace(0, TAU, sides, endpoint=False)
    ring = np.cos(a)[None, :, None] * B[:, None] + np.sin(a)[None, :, None] * U[:, None]
    r = np.broadcast_to(radius[:, None], (len(path), sides)).copy()
    if bump: r *= 1 + bump * fbm((path[:, None] + ring * radius[:, None, None]).reshape(-1, 3), seed, 60, 3).reshape(r.shape)
    V = (path[:, None] + ring * r[..., None]).reshape(-1, 3)
    return V, grid_faces(len(path), sides, closed=True), np.repeat(cols, sides, 0)


def join(parts):
    V, F, C, o = [], [], [], 0
    for v, f, c in parts: V.append(v); F.append(f + o); C.append(np.broadcast_to(c, (len(v), 3))); o += len(v)
    return np.concatenate(V), np.concatenate(F), np.concatenate(C)


def twig(rng, L, r, tint, forks=3):
    def branch(p, a, L, r, depth):
        n = max(6, int(L / 0.012)); t = np.linspace(0, 1, n)
        da = np.cumsum(rng.normal(0, 0.16, n)); st = L / n
        path = np.stack([p[0] + np.cumsum(np.cos(a + da)) * st, p[1] + np.cumsum(np.sin(a + da)) * st, p[2] + np.cumsum(rng.normal(0, 0.10, n)) * st], 1)
        rad = r * (1 - 0.55 * t) * (1 + 0.35 * (rng.uniform(0, 1, n) > 0.88)); rad[-1] *= 0.35; rad[0] *= 0.7
        col = tint * (1 + 0.35 * fbm(path, int(rng.integers(1e6)), 40, 3))[:, None]
        yield tube(path, rad, 8, col, 0.22, int(rng.integers(1e6)))
        if depth:
            for _ in range(rng.integers(1, forks + 1)):
                i = rng.integers(n // 4, n - 2)
                yield from branch(path[i], a + da[i] + rng.choice([-1, 1]) * rng.uniform(0.5, 1.0), L * rng.uniform(0.18, 0.45), rad[i] * 0.6, depth - 1)
    V, F, C = join(branch((-L / 2, 0, 0), 0, L, r, 1))
    return mesh('twig', V, F, np.clip(C, 0.01, 1), 0.85)


BARK = [lin(h) for h in (0x4a3b2e, 0x5a4a3a, 0x3a2f27, 0x6b6054, 0x54463a)]


def twigs(rng, count, lo=0.06, hi=0.34):
    return [twig(rng, L := rng.uniform(lo, hi), 0.0035 + 0.016 * L * rng.uniform(0.6, 1.2), BARK[i % len(BARK)]) for i in range(count)]


def needles(rng, count=6):
    out = []
    for _ in range(count):
        parts = []; L = rng.uniform(0.045, 0.075); c = lin(int(rng.choice([0x8a5a34, 0x74502f, 0x9c7040])))
        for sgn in (-1, 1):
            t = np.linspace(0, 1, 7); b = rng.uniform(0.05, 0.30) * sgn
            parts.append(tube(np.stack([t * L - L / 2, b * t * t * L, 0.002 + 0 * t], 1), np.full(7, 0.0014), 4, np.tile(c, (7, 1))))
        V, F, C = join(parts); out.append(mesh('needle', V, F, C, 0.7))
    return out


STONE = {  # base, grain colour, grain amount
    'granite': (0x8b8780, 0x3a3836, 0.7), 'slate': (0x5f605f, 0x4a4b4c, 0.4), 'quartz': (0xa1978a, 0x7f6d5a, 0.5),
    'sand': (0x8f7a60, 0x6a563f, 0.5), 'dark': (0x4c4a48, 0x34322f, 0.4), 'rust': (0x7c5c46, 0x4e3a2d, 0.5)}


def stone(rng, kind, sub, angular=0.3, flat=0.6):
    """Water-worn or broken stone, unit radius: planes cut off a sphere, softened, then grained."""
    V, F = ico(sub); D = V.copy(); r = np.ones(len(V))
    for _ in range(rng.integers(5, 12)):
        n = rng.normal(size=3); n /= np.linalg.norm(n); d = rng.uniform(0.62, 0.95); q = D @ n
        cut = np.where(q > 1e-3, d / np.maximum(q, 1e-3), 9); r = np.where(cut < r, mix(r, cut, 0.55 + 0.45 * angular), r)
    sd = int(rng.integers(1e6)); r = r * (1 + 0.16 * fbm(D, sd, 1.3, 2) + (0.03 + 0.05 * angular) * fbm(D, sd + 5, 5, 3))
    V = D * r[:, None] * [1, rng.uniform(0.62, 0.95), flat * rng.uniform(0.75, 1.15)]
    b, g, k = STONE[kind]; g1 = fbm(D, sd + 9, 9, 2); g2 = fbm(D, sd + 13, 2.2, 3)
    c = mix(lin(b), lin(g), (np.clip(k * (0.35 + g1), 0, 0.9))[:, None]) * (1 + 0.28 * g2)[:, None]
    if kind in ('slate', 'dark') and rng.random() < 0.5:  # a quartz vein
        n = rng.normal(size=3); n /= np.linalg.norm(n)
        c = mix(c, lin(0xb9b1a4), (np.exp(-((D @ n - 0.2 + 0.06 * g2) / 0.05) ** 2) * 0.8)[:, None])
    return mesh('stone', V, F, np.clip(c, 0.02, 0.6), 0.82)


def stones(rng, count, sub=4, angular=0.3, kinds=None):
    kinds = kinds or list(STONE)
    return [stone(rng, kinds[i % len(kinds)], sub, angular) for i in range(count)]


def crumbs(rng, tint, count=8, sub=2):
    """Soil aggregates: lumps of lumps, unit radius."""
    out = []; V, F = ico(sub)
    for i in range(count):
        n = fbm(V, 77 + i * 13, 1.6, 3, 0.65); W = V * (0.8 + 0.42 * n)[:, None] * [1, rng.uniform(0.7, 1), rng.uniform(0.6, 0.9)]
        out.append(mesh('crumb', W, F, np.clip(tint * (0.85 + 0.4 * n)[:, None], 0.005, 1), 0.93))
    return out


def tuft(rng, blades, spread, length, lean, greens, dry, width=(0.0032, 0.0062)):
    V, F, C = [], [], []; o = 0; n = 7; t = np.linspace(0, 1, n)
    for _ in range(blades):
        a = rng.uniform(0, TAU); L = rng.uniform(*length); w = rng.uniform(*width); el = rng.uniform(*lean); bx, by = rng.normal(0, spread, 2)
        bend = rng.uniform(0.3, 1.5); ang = np.clip(el - bend * t * t, -0.05, 1.5); st = L / (n - 1)
        q = np.concatenate([[0], np.cumsum(np.cos(ang[:-1]))]) * st; z = np.maximum(np.concatenate([[0], np.cumsum(np.sin(ang[:-1]))]) * st, 0.002)
        tw = rng.normal(0, 0.5) * t * t * L * 0.5; ca, sa = math.cos(a), math.sin(a)
        cx, cy = bx + q * ca - tw * sa, by + q * sa + tw * ca; hw = w / 2 * np.clip(1.15 - t ** 2.2, 0.06, 1)
        g = (dry if rng.random() < 0.36 else greens)[rng.integers(3)] * math.exp(rng.normal(0, 0.18))
        col = mix(g * 0.55, g * 1.12, t[:, None])
        for k, (off, up) in enumerate(((-1, 0.35), (0, 0), (1, 0.35))):  # a keel along the middle
            V.append(np.stack([cx - sa * hw * off, cy + ca * hw * off, z + up * hw], 1)); C.append(col * (0.86 if k == 1 else 1))
        F.append(np.array([[o + k * n + i, o + k * n + i + 1, o + (k + 1) * n + i + 1, o + (k + 1) * n + i] for k in (0, 1) for i in range(n - 1)])); o += 3 * n
    return mesh('tuft', np.concatenate(V), np.concatenate(F), np.concatenate(C), 0.68)


def rosette(rng, lobes, r, col, heart=0.0, stem=0.02):
    """Small herb seen from above: clover (3 heart leaflets) or a plantain-like rosette."""
    V, F, C = [], [], []; o = 0; nu, nv = 8, 7
    for i in range(lobes):
        a = i * TAU / lobes + rng.normal(0, 0.12); L = r * rng.uniform(0.8, 1.15)
        u, s = np.meshgrid(np.linspace(0, 1, nu), np.linspace(-1, 1, nv), indexing='ij')
        w = L * 0.42 * np.sin(np.pi * np.clip(u, 0, 1) ** 0.75).clip(0) ** 0.6; x = u * L * (1 - heart * (1 - np.abs(s)) * u ** 6) + r * 0.08; y = s * w
        z = stem + 0.25 * np.abs(y) + 0.10 * L * np.sin(u * 2.6) - 0.10 * u * L
        c = col * (0.85 + 0.25 * u + 0.35 * np.exp(-(np.abs(s) / 0.12) ** 2) - 0.12 * ((u * 6 + np.abs(s)) % 1))[..., None]
        V.append(np.stack([x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a), z], -1).reshape(-1, 3)); C.append(c.reshape(-1, 3))
        F.append(grid_faces(nu, nv) + o); o += nu * nv
    return mesh('herb', np.concatenate(V), np.concatenate(F), np.concatenate(C), 0.6)


def moss_shoot(rng, r, col, leaves_=9, rise=0.5):
    """A star of tiny pointed leaves, pale at the growing tip."""
    V, F, C = [], [], []; o = 0
    for ring, (rr, up) in enumerate(((1, 0.0), (0.62, 0.35))):
        for i in range(leaves_):
            a = (i + ring * 0.5) * TAU / leaves_ + rng.normal(0, 0.15); L = r * rr * rng.uniform(0.75, 1.15); ca, sa = math.cos(a), math.sin(a); w = L * 0.17
            for x, y, z in ((0, 0, up * r + 0.1 * r), (0.45 * L, -w, up * r + rise * L * 0.55), (L, 0, up * r + rise * L * 0.7), (0.45 * L, w, up * r + rise * L * 0.55)):
                V.append((x * ca - y * sa, x * sa + y * ca, z)); C.append(col * (0.62 + 0.75 * (1 - x / L * 0.55) * (0.6 + 0.6 * ring)))
            F.append((o, o + 1, o + 2, o + 3)); o += 4
    return mesh('shoot', np.array(V), F, np.array(C), 0.82)


def frond(rng, L, col):
    """Feather moss: a stem with close flat side leaflets."""
    V, F, C = [], [], []; o = 0; n = 15
    for i in range(n):
        t = i / (n - 1); x = (t - 0.5) * L; w = L * 0.24 * math.sin(math.pi * (0.12 + 0.86 * t)) ** 0.8
        for s in (-1, 1):
            z = 0.004 + 0.10 * L * math.sin(t * 2.8)
            for px, py, pz in ((x, 0, z), (x + 0.02 * L, s * w * 0.55, z + 0.002), (x + 0.075 * L, s * w, z - 0.002), (x + 0.055 * L, s * w * 0.4, z + 0.003)):
                V.append((px, py, pz)); C.append(col * (0.75 + 0.55 * t + rng.normal(0, 0.07)))
            F.append((o, o + 1, o + 2, o + 3)); o += 4
    return mesh('frond', np.array(V), F, np.array(C), 0.8)


def roots_on(rng, H, count, length, radius, tint, bury=0.35):
    """Root threads that follow the ground, dipping in and out of it. One mesh, with its copies across the edges."""
    parts = []
    for _ in range(count):
        x, y = rng.uniform(0, S, 2); L = rng.uniform(*length); r0 = rng.uniform(*radius); p = polyline(rng, x, y, rng.uniform(0, TAU), L, 2.6)
        n = len(p); t = np.linspace(0, 1, n); r = r0 * (1 - 0.75 * t) + 0.0006
        z = bilinear(H, p[:, 0], p[:, 1]); z = np.convolve(np.pad(z, 4, 'edge'), np.ones(9) / 9, 'valid')
        z += r * (1 - 2 * bury) + 0.012 * np.sin(t * L * 14 + rng.uniform(0, 6)) * (r0 / 0.006)
        path = np.stack([p[:, 0], p[:, 1], z], 1); c = tint * (1 + 0.3 * fbm(path, 5, 20, 3))[:, None]
        v, f, cc = tube(path, r, 7, c, 0.18, 3)
        for ox_ in (-S, 0, S):
            for oy in (-S, 0, S):
                w = v + [ox_, oy, 0]
                if w[:, 0].max() > -0.1 and w[:, 0].min() < S + 0.1 and w[:, 1].max() > -0.1 and w[:, 1].min() < S + 0.1: parts.append((w, f, cc))
    V, F, C = join(parts); ob = mesh('roots', V, F, np.clip(C, 0.01, 1), 0.85, link=True); ob.data.materials.append(aov_material(False))


def bone_chip(rng):
    """Splinter of a long bone: half a shell, its ends broken."""
    nu, nv = 18, 9; L = rng.uniform(0.045, 0.12); r = rng.uniform(0.007, 0.013); arc = rng.uniform(1.6, 3.4)
    u, s = np.meshgrid(np.linspace(-1, 1, nu), np.linspace(-1, 1, nv), indexing='ij'); a = s * arc / 2
    e = L / 2 * (1 - 0.35 * np.abs(np.sin(a * 3 + rng.uniform(0, 6)))); P = np.stack([u.ravel() * 3, s.ravel() * 2, np.full(u.size, rng.uniform(0, 99))], 1); n = fbm(P, 5, 1.5, 3).reshape(u.shape)
    rr = r * (1 + 0.35 * u * u + 0.10 * n)
    V = np.stack([u * e, np.sin(a) * rr, np.cos(a) * rr - r * 0.35], -1).reshape(-1, 3)
    c = mix(lin(0xb8a888), lin(0x7a6247), np.clip(0.45 + 0.7 * n + 0.5 * np.abs(u) ** 6, 0, 1)[..., None]).reshape(-1, 3)
    return mesh('bone', V, grid_faces(nu, nv), c, 0.6)


def lay(rng, H, protos, x, y, size, half, th, tint, name, seat=0.35, jit=0.05, sink=0.0, grad=0.8):
    """Drops one item per point: size is its scale, half the (rx, ry) of the footprint at scale 1."""
    n = len(x); yaw = rng.uniform(0, TAU, n); size = np.broadcast_to(size, n)
    z, g = drop(H, x, y, yaw, size * half[0], size * half[1], size * th, seat, grad, sink)
    scatter(name, protos, x, y, z, eulers(g, yaw, jit, rng), size[:, None], rng.integers(0, len(protos), n), tint)


def sprinkle(rng, H, protos, x, y, size, tint, name, lift=0.0, jit=0.5):
    """Vectorised lay() for thousands of tiny items: they follow the surface and do not pile up."""
    n = len(x); size = np.broadcast_to(size, n)
    scatter(name, protos, x, y, bilinear(H, x, y) + lift * size, eulers(slope(H, x, y), rng.uniform(0, TAU, n), jit, rng), size[:, None], rng.integers(0, len(protos), n), tint, pad=0.08)


def power(rng, n, lo, hi, k=2.2):
    """Sizes from lo to hi, the small ones far more common."""
    u = rng.uniform(0, 1, n); e = 1 - k
    return (lo ** e + u * (hi ** e - lo ** e)) ** (1 / e)


def soil_colour(rng, H, dark, pale, wet=0.0):
    """Paler and drier on the crests, darker in the hollows, with broad stains."""
    d = H - blur(H, 0.05); d = d / (d.std() + 1e-6); st = fnoise(rng, 2, 40, 0.6)
    return mix(lin(dark), lin(pale), np.clip(0.42 + 0.20 * d + 0.20 * st - wet, 0, 1)[..., None])


# ------------------------------------------------------------------ the eight grounds: each returns relief, colour, roughness
# H goes on rising as items pile up on it; the mesh is built from the relief as it was before the first of them.
def straws(rng, count=6):
    out = []
    for _ in range(count):
        L = rng.uniform(0.05, 0.10); t = np.linspace(0, 1, 8)
        p = np.stack([(t - 0.5) * L, rng.normal(0, 0.12) * L * (t - 0.5) ** 2 * 4, 0.0015 + 0 * t], 1)
        v, f, c = tube(p, np.full(8, 0.0018), 5, np.tile(lin(int(rng.choice([0xa08a5c, 0x8d774c, 0x7d6a48]))), (8, 1))); out.append(mesh('straw', v, f, c, 0.7))
    return out


def mud_wet(rng):
    H = 0.011 * fnoise(rng, 4, 14, 0.7) + 0.004 * fnoise(rng, 14, 50, 0.8); rag = 0.0045 * fnoise(rng, 20, 160, 0.5)
    ease = lambda t: np.sin(np.pi * np.clip(t, 0, 1)) ** 0.6
    def rut():  # short broken lengths, never a full crossing of the tile
        ph = rng.uniform(0, 6); p = polyline(rng, *rng.uniform(0, S, 2), rng.uniform(0, TAU), rng.uniform(0.35, 1.1), 2.4)
        carve(H, p, lambda t: 0.029 + 0.006 * np.sin(t * 17 + ph), lambda t: 0.021 * ease(t) * (0.65 + 0.35 * np.sin(t * 9 + ph)), lambda t: 0.010 * ease(t), flat=True, rag=rag)
    def tread(lo, hi):
        x, y = rng.uniform(0, S, 2); a = rng.uniform(0, TAU); k = rng.random(); d = rng.uniform(lo, hi)
        if k < 0.42: stamp(H, x, y, 0.20, a, boot, d * 0.8, d * 0.45, 0.009, rag=rag)
        elif k < 0.74: stamp(H, x, y, 0.13, a, horse, d, d * 0.5, 0.007, tread=horse_tread, rag=rag)
        else: stamp(H, x, y, 0.13, a, ox, d, d * 0.5, 0.006, rag=rag)
    for i in range(170):  # trampled over and over: old prints survive in pieces under the newer ones
        if i % 12 == 5: rut()
        tread(0.008, 0.022)
    H = mix(H, blur(H, 0.005), 0.75)
    for i in range(26):
        if i % 6 == 0: rut()
        tread(0.014, 0.030)
    H = mix(H, blur(H, 0.0035), 0.6) + 0.0009 * fnoise(rng, 40, 160, 0.4)
    level = np.quantile(H, 0.17); pool = fnoise(rng, 4, 9, 0.8) * 0.004
    depth = level + pool - H; water = fade(0.0, 0.004, depth)
    damp = fade(-0.035, 0.0, depth)
    Hw = np.where(depth > 0, level + pool, H).astype(np.float32); Hw = mix(Hw, blur(Hw, 0.006), water)
    col = soil_colour(rng, H, 0x3a2c20, 0x6e5844) * (1 - 0.35 * damp)[..., None]
    col = mix(col, lin(0x40342a) * (1 - 0.35 * fade(0, 0.03, depth))[..., None], (water * 0.85)[..., None])
    rough = mix(mix(0.62, 0.36, damp), 0.16, water) + 0.05 * fnoise(rng, 10, 120, 0.3) * (1 - water)
    dry = 1 - water
    ground = Hw.copy()
    x, y = points(rng, 5200, dry * fade(-0.6, 1.0, fnoise(rng, 6, 30, 0.5))); sprinkle(rng, Hw, crumbs(rng, lin(0x5e4a38), 8), x, y, power(rng, len(x), 0.0035, 0.018, 2.6), jitter(rng, len(x), 0.05, 0.22) * 0.8, 'clods', 0.1)
    x, y = points(rng, 420, 0.2 + 0.8 * dry); lay(rng, Hw, stones(rng, 10, 3, 0.4), x, y, power(rng, len(x), 0.008, 0.030, 2.4), (1, 0.8), 0.6, jitter(rng, len(x), 0.025, 0.2) * [0.50, 0.42, 0.35], 'pebbles', sink=0.6)
    x, y = points(rng, 170); lay(rng, Hw, leaves(rng, 18, (0.10, 0.25, 0.4), (0, 0.1, 0.2), 0.62), x, y, rng.uniform(0.85, 1.15, len(x)), (0.042, 0.022), 0.002, jitter(rng, len(x), 0.08, 0.22), 'leaves', seat=0.1)
    x, y = points(rng, 26); lay(rng, Hw, twigs(rng, 9, 0.06, 0.24), x, y, 1.0, (0.08, 0.012), 0.004, jitter(rng, len(x), 0.05, 0.2) * 0.7, 'twigs', seat=0.4)
    x, y = points(rng, 520); lay(rng, Hw, straws(rng), x, y, rng.uniform(0.5, 1.2, len(x)), (0.035, 0.004), 0.002, jitter(rng, len(x), 0.06, 0.25) * 0.75, 'straw', seat=0.3)
    return ground, col, np.clip(rough, 0.15, 0.8)


def dirt_road(rng):
    H = 0.010 * fnoise(rng, 3, 10, 0.8) + 0.0035 * fnoise(rng, 10, 50, 0.6); rag = 0.006 * fnoise(rng, 16, 140, 0.5)
    ease = lambda t: np.sin(np.pi * np.clip(t, 0, 1)) ** 0.8
    for i in range(64):  # hardened traffic: many faint marks, none that stands out
        if i % 4 == 0:
            ph = rng.uniform(0, 6); p = polyline(rng, *rng.uniform(0, S, 2), rng.uniform(0, TAU), rng.uniform(0.3, 0.9), 2.0); d = rng.uniform(0.003, 0.009)
            carve(H, p, lambda t: 0.030 + 0.006 * np.sin(t * 15 + ph), lambda t: d * ease(t) * (0.6 + 0.4 * np.sin(t * 8 + ph)), lambda t: 0.35 * d * ease(t), flat=True, rag=rag)
        x, y = rng.uniform(0, S, 2); a = rng.uniform(0, TAU); f = (boot, horse, ox)[rng.integers(3)]; d = rng.uniform(0.004, 0.010)
        stamp(H, x, y, 0.2, a, f, d, 0.25 * d, 0.010, tread=(lambda u, v: 0.4 * horse_tread(u, v)) if f is horse else None, rag=rag, press=0.6)
    H += 0.0012 * fnoise(rng, 60, 300, 0.1)
    col = soil_colour(rng, H, 0x5e4c3a, 0x96806a); rough = 0.92 + 0.04 * fnoise(rng, 8, 60, 0.3)
    grit = fade(-0.6, 1.0, fnoise(rng, 3, 24, 0.6))
    ground = H.copy()
    x, y = points(rng, 26000, 0.15 + 0.85 * grit); sprinkle(rng, H, crumbs(rng, lin(0x86705a), 8), x, y, power(rng, len(x), 0.0022, 0.011, 2.8), jitter(rng, len(x), 0.05, 0.22), 'crumbs', 0.15)
    x, y = points(rng, 5200, 0.1 + 0.9 * grit); sprinkle(rng, H, stones(rng, 12, 2, 0.7), x, y, power(rng, len(x), 0.004, 0.012, 2.4), jitter(rng, len(x), 0.025, 0.22) * 0.9, 'grit', 0.1)
    x, y = points(rng, 520); lay(rng, H, stones(rng, 18, 4, 0.45), x, y, power(rng, len(x), 0.013, 0.055, 2.5), (1, 0.8), 0.55, jitter(rng, len(x), 0.025, 0.16) * 0.9, 'stones', sink=0.62, jit=0.04)
    x, y = points(rng, 110); lay(rng, H, leaves(rng, 18, (0.25, 0.6, 0.9)), x, y, rng.uniform(0.8, 1.1, len(x)), (0.042, 0.022), 0.003, jitter(rng, len(x), 0.08, 0.2), 'leaves')
    x, y = points(rng, 22); lay(rng, H, twigs(rng, 9, 0.05, 0.2), x, y, 1.0, (0.07, 0.01), 0.004, jitter(rng, len(x), 0.05, 0.2), 'twigs')
    x, y = points(rng, 650); lay(rng, H, straws(rng), x, y, rng.uniform(0.4, 1.1, len(x)), (0.035, 0.004), 0.002, jitter(rng, len(x), 0.06, 0.2), 'straw')
    return ground, col, np.clip(rough, 0.8, 1)


GREEN = [lin(h) for h in (0x5a662f, 0x6c7038, 0x4d582b)]  # late autumn: half the sward has turned
DRY = [lin(h) for h in (0x9a8a58, 0x857348, 0xaa9c6c)]


def grass(rng):
    H = 0.022 * fnoise(rng, 2, 10, 0.8) + 0.004 * fnoise(rng, 10, 70, 0.6)
    col = soil_colour(rng, H, 0x33281d, 0x5c4c38); rough = np.full((N, N), 0.9, np.float32)
    ground = H.copy()
    x, y = points(rng, 7000); sprinkle(rng, H, crumbs(rng, lin(0x54422f), 6), x, y, power(rng, len(x), 0.003, 0.012, 2.6), jitter(rng, len(x), 0.05, 0.2), 'crumbs', 0.1)
    x, y = points(rng, 5200); lay(rng, H, straws(rng, 8), x, y, rng.uniform(0.6, 1.5, len(x)), (0.035, 0.004), 0.002, jitter(rng, len(x), 0.05, 0.25) * 0.85, 'thatch')
    x, y = points(rng, 160); lay(rng, H, leaves(rng, 18, (0.3, 0.6, 0.9), dark=0.85), x, y, rng.uniform(0.8, 1.1, len(x)), (0.042, 0.022), 0.003, jitter(rng, len(x), 0.08, 0.2), 'leaves')
    cover = fade(-1.9, -0.2, fnoise(rng, 6, 22, 0.6)); flow = fnoise(rng, 3, 9, 0.8) * 1.5; hue = fnoise(rng, 4, 14, 0.6)
    low = [tuft(rng, 20, 0.018, (0.05, 0.12), (0.15, 0.9), GREEN, DRY) for _ in range(12)]
    x, y = points(rng, 8400, 0.05 + 0.95 * cover); n = len(x); yaw = bilinear(flow, x, y) + rng.normal(0, 1.5, n); h = bilinear(hue, x, y)
    tint = jitter(rng, n, 0.03, 0.14) * np.clip(np.stack([1 + 0.09 * h, 1 + 0 * h, 1 - 0.05 * h], 1), 0.8, 1.2)
    lean = np.stack([np.cos(yaw), np.sin(yaw)], 1) * 0.35
    scatter('tufts', low, x, y, bilinear(H, x, y), eulers(slope(H, x, y) + lean, rng.uniform(0, TAU, n), 0.15, rng), rng.uniform(0.7, 1.25, n)[:, None], rng.integers(0, 12, n), np.clip(tint, 0.4, 1.8))
    herb = [rosette(rng, 3, 0.017, lin(0x4f642f), 0.25, 0.035) for _ in range(5)] + [rosette(rng, int(rng.integers(5, 9)), 0.032, lin(0x5c6b36), 0, 0.02) for _ in range(5)]
    patchy = fade(0.4, 1.5, fnoise(rng, 3, 12, 0.6)); x, y = points(rng, 900, 0.03 + 0.97 * patchy); n = len(x)
    scatter('herbs', herb, x, y, bilinear(H, x, y) + 0.012, eulers(slope(H, x, y), rng.uniform(0, TAU, n), 0.22, rng), rng.uniform(0.7, 1.3, n)[:, None], rng.integers(0, 10, n), jitter(rng, n, 0.05, 0.16))
    return ground, col, rough


def cushions(rng, count, rlo, rhi, rise):
    """Domes that press against each other, as moss pillows do."""
    B = np.zeros((N, N), np.float32)
    for _ in range(count):
        x, y = rng.uniform(0, S, 2); r = rng.uniform(rlo, rhi); ix, X, Y = patch(x, y, r)
        q = np.hypot(X, Y * rng.uniform(0.8, 1.25)) / r; d = rise * r * np.sqrt(np.clip(1 - q * q, 0, 1)); B[ix] = np.maximum(B[ix], d) + 0.12 * np.minimum(B[ix], d)
    return B


SHOOTS = (0x5c682b, 0x6c7532, 0x4f5c29)


def moss(rng):
    H = 0.022 * fnoise(rng, 2, 6, 1.0) + cushions(rng, 420, 0.05, 0.19, 0.42); H = mix(H, blur(H, 0.012), 0.6) + 0.004 * fnoise(rng, 14, 80, 0.6)
    d = H - blur(H, 0.05); hollow = fade(0.0, -0.016, d)
    col = mix(mix(lin(0x37431c), lin(0x4d5a26), fade(-0.02, 0.02, d)[..., None]), lin(0x2c2419), (hollow * 0.7)[..., None]); rough = np.full((N, N), 0.92, np.float32)
    kind = fade(-0.15, 0.35, fnoise(rng, 2, 7, 0.7)); hue = fnoise(rng, 2, 14, 0.6)
    def tint(x, y, n): h = bilinear(hue, x, y); s = 0.70 + 0.38 * fade(-0.018, 0.015, bilinear(d, x, y)); return jitter(rng, n, 0.05, 0.15) * np.stack([s * np.clip(1 + 0.10 * h, 0.8, 1.25), s, s * np.clip(1 - 0.06 * h, 0.8, 1.2)], 1)
    fr = [frond(rng, rng.uniform(0.045, 0.07), lin(int(rng.choice([0x6c742e, 0x616a30, 0x7b7e38])))) for _ in range(8)]
    ground = H.copy()
    x, y = points(rng, 21000, 0.05 + 0.95 * kind); n = len(x); sprinkle(rng, H, fr, x, y, rng.uniform(0.55, 1.1, n), tint(x, y, n), 'fronds', 0.004, 0.35)
    st = [moss_shoot(rng, 0.0125, lin(int(rng.choice(SHOOTS)))) for _ in range(8)]
    x, y = points(rng, 46000, 0.04 + 0.96 * (1 - kind)); n = len(x); sprinkle(rng, H, st, x, y, rng.uniform(0.65, 1.3, n), tint(x, y, n), 'shoots', 0.006, 0.3)
    x, y = points(rng, 130, 0.2 + 0.8 * hollow); lay(rng, H, leaves(rng, 18, (0.3, 0.7, 1.0)), x, y, rng.uniform(0.75, 1.05, len(x)), (0.042, 0.022), 0.003, jitter(rng, len(x), 0.08, 0.2), 'leaves', seat=0.8)
    x, y = points(rng, 1500, 0.15 + 0.85 * hollow); lay(rng, H + 0.006, needles(rng), x, y, rng.uniform(0.8, 1.2, len(x)), (0.03, 0.004), 0.002, jitter(rng, len(x), 0.05, 0.25), 'needles', seat=0.7)
    x, y = points(rng, 30); lay(rng, H + 0.004, twigs(rng, 10, 0.06, 0.26), x, y, 1.0, (0.08, 0.01), 0.004, jitter(rng, len(x), 0.05, 0.2), 'twigs', seat=0.9)
    return ground, col, rough


def leaf_litter(rng):
    H = 0.024 * fnoise(rng, 2, 8, 0.9) + 0.005 * fnoise(rng, 8, 60, 0.6)
    col = soil_colour(rng, H, 0x261c14, 0x46382a); rough = np.full((N, N), 0.93, np.float32)
    ground = H.copy()
    x, y = points(rng, 7000); sprinkle(rng, H, crumbs(rng, lin(0x3e3024), 6), x, y, power(rng, len(x), 0.003, 0.014, 2.6), jitter(rng, len(x), 0.05, 0.22), 'crumbs', 0.1)
    kinds = fnoise(rng, 2, 5, 0.8); wet = fnoise(rng, 2, 9, 0.7)
    def layer(count, curl, decay, dark, name, seat):
        protos = leaves(rng, 36, curl, decay, dark); x, y = points(rng, count); n = len(x)
        # species gather under their own tree: two mixtures that alternate across the tile
        a = bilinear(kinds, x, y) + rng.normal(0, 0.8, n) > 0; sp = np.where(a, rng.choice([0, 1, 5, 0, 1], n), rng.choice([1, 2, 3, 4, 2], n)); idx = sp + 6 * rng.integers(0, 6, n)
        L = np.array([LEAVES[k][0] for k in LEAVES])[sp]; W = L * np.array([LEAVES[k][1] for k in LEAVES])[sp] * 0.85
        yaw = rng.uniform(0, TAU, n); size = rng.uniform(0.8, 1.15, n); z, g = drop(H, x, y, yaw, L * 0.46 * size, W * size, np.full(n, 0.0035), seat)
        v = 1 - 0.18 * bilinear(wet, x, y); scatter(name, protos, x, y, z, eulers(g, yaw, 0.12, rng), size[:, None], idx, jitter(rng, n, 0.07, 0.24) * v[:, None])
    layer(6500, (0.1, 0.3, 0.5), (0.15, 0.3, 0.45), 0.42, 'rotten', 0.2)
    x, y = points(rng, 60); lay(rng, H, twigs(rng, 12, 0.08, 0.36), x, y, 1.0, (0.10, 0.012), 0.006, jitter(rng, len(x), 0.05, 0.2), 'twigs_low')
    layer(5200, (0.3, 0.6, 0.9), (0, 0.1, 0.2), 0.75, 'old', 0.3)
    x, y = points(rng, 3600, fade(-0.5, 1.2, fnoise(rng, 2, 9))); lay(rng, H, needles(rng), x, y, rng.uniform(0.8, 1.2, len(x)), (0.03, 0.004), 0.002, jitter(rng, len(x), 0.05, 0.25), 'needles')
    layer(1500, (0.5, 0.9, 1.2), (0, 0, 0.08), 1.0, 'fresh', 0.4)
    x, y = points(rng, 30); lay(rng, H, twigs(rng, 12, 0.06, 0.30), x, y, 1.0, (0.09, 0.012), 0.005, jitter(rng, len(x), 0.05, 0.2), 'twigs', seat=0.5)
    return ground, col, rough


def pebbles(rng):
    H = 0.018 * fnoise(rng, 1, 6, 1.0) + 0.004 * fnoise(rng, 8, 60, 0.6)
    col = soil_colour(rng, H, 0x3e342a, 0x6c5d4c); rough = np.full((N, N), 0.93, np.float32)
    big, small = stones(rng, 24, 4, 0.22), stones(rng, 18, 3, 0.3)
    fine = fade(-0.8, 0.9, fnoise(rng, 2, 9, 0.7))
    ground = H.copy()
    # fines settle first and the cobbles sit in them: laid the other way round, gravel clings to the big stones like barnacles
    x, y = points(rng, 17000, 0.35 + 0.65 * fine); sprinkle(rng, H, stones(rng, 12, 2, 0.6), x, y, power(rng, len(x), 0.004, 0.013, 2.0), jitter(rng, len(x), 0.025, 0.22) * 0.9, 'grit', 0.1)
    x, y = points(rng, 6200); s = np.sort(power(rng, len(x), 0.012, 0.034, 2.2)); lay(rng, H, small, x, y, s, (0.95, 0.78), 0.55, jitter(rng, len(x), 0.025, 0.2), 'medium', sink=0.35, seat=0.1, grad=0.5)
    x, y = points(rng, 760, 0.15 + 0.85 * (1 - fine)); s = np.sort(power(rng, len(x), 0.034, 0.085, 2.5)); H2 = blur(H, 0.012); lay(rng, H2, big, x, y, s, (0.95, 0.76), 0.55, jitter(rng, len(x), 0.025, 0.18), 'large', sink=0.40, seat=0.15, grad=0.4)
    H = np.maximum(H, H2)
    x, y = points(rng, 90); lay(rng, H, leaves(rng, 18, (0.3, 0.7, 1.0), dark=0.9), x, y, rng.uniform(0.8, 1.1, len(x)), (0.042, 0.022), 0.003, jitter(rng, len(x), 0.08, 0.2), 'leaves', seat=0.6)
    x, y = points(rng, 14); lay(rng, H, twigs(rng, 8, 0.06, 0.24), x, y, 1.0, (0.08, 0.01), 0.004, jitter(rng, len(x), 0.05, 0.2), 'twigs', seat=0.8)
    x, y = points(rng, 500); lay(rng, H, needles(rng), x, y, rng.uniform(0.8, 1.2, len(x)), (0.03, 0.004), 0.002, jitter(rng, len(x), 0.05, 0.2), 'needles', seat=0.6)
    return ground, col, rough


def breaks(rng, X, Y, cells):
    """Planar fractures, periodic: every cell carries a slope of its own and the planes meet in sharp ridges."""
    t = rng.random((cells, cells, 4)).astype(np.float32); u, v = X / S * cells, Y / S * cells; i, j = np.floor(u).astype(int), np.floor(v).astype(int); best = np.full(X.shape, 9, np.float32); out = np.zeros(X.shape, np.float32)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            e = t[(j + b) % cells, (i + a) % cells]; du, dv = u - i - a - e[..., 0], v - j - b - e[..., 1]; r = du * du + dv * dv; m = r < best; best = np.where(m, r, best); out = np.where(m, du * (e[..., 2] * 2 - 1) + dv * (e[..., 3] * 2 - 1), out)
    return out


def rock(rng):
    """Bedrock laid bare: beds that dip across the tile and crop out as ragged ledges, each one broken by its own joints."""
    X, Y = grid(); wob = lambda a, lo, hi: a * fnoise(rng, lo, hi, 0.8); WX, WY = X + wob(0.045, 2, 6), Y + wob(0.045, 2, 6)
    # along-dip and along-strike phases: whole turns over the tile, so the ledges join up with themselves
    p1, p2 = ((2 * WX + WY) / S + wob(0.0045, 10, 80)) % 1, ((2 * WY - WX) / S + wob(0.0045, 10, 80)) % 1; n = 9
    cuts = lambda k: np.sort((np.cumsum(rng.uniform(0.35, 1.9, k)) / 1.1 / k + rng.random()) % 1)
    def cell(p, c):
        k = np.searchsorted(c, p) - 1; lo = np.where(k < 0, c[-1] - 1, c[k]); up = np.where(k + 1 < len(c), c[np.minimum(k + 1, len(c) - 1)], c[0] + 1); return k % len(c), p - lo, up - p
    bed, d0, d1 = cell(p1, cuts(n)); wide = S / math.sqrt(5); who = np.zeros((N, N), int); joint = np.full((N, N), 9, np.float32); along = np.zeros((N, N), np.float32)
    for b in range(n):
        c, e0, e1 = cell(p2, cuts(rng.integers(5, 10))); m = bed == b; who[m] = b * 12 + c[m]; joint[m] = np.minimum(e0, e1)[m] * wide; along[m] = (e0 - e1)[m] * 0.5 * wide
    q = (d0 / (d0 + d1)).astype(np.float32); edge = np.minimum(d0, d1) * wide; across = (d0 - d1) * 0.5 * wide
    H = rng.uniform(0, 0.055, 120)[who] + rng.uniform(0.02, 0.07, n)[bed] * q + rng.normal(0, 0.10, 120)[who] * along + rng.normal(0, 0.09, 120)[who] * across
    H = H + 0.045 * breaks(rng, WX, WY, 7) + 0.020 * breaks(rng, WX, WY, 17) + 0.0070 * breaks(rng, WX, WY, 44) + wob(0.008, 2, 6); H = H.astype(np.float32)
    worn = fade(-0.6, 1.4, fnoise(rng, 3, 9, 0.8)); H = mix(mix(H, blur(H, 0.0035), 0.6), blur(H, 0.013), 0.15 + 0.6 * worn)
    open_ = rng.random(120)[who] ** 2; gap = np.exp(-(joint / 0.006) ** 2) * open_ * fade(-0.8, 0.8, fnoise(rng, 5, 24, 0.6)) + np.exp(-(edge / 0.007) ** 2) * 0.7 * fade(0.0, 1.2, fnoise(rng, 5, 24, 0.6)); H = H - 0.028 * gap
    H = H + 0.0007 * fnoise(rng, 60, 400, 0.0) + 0.0018 * breaks(rng, WX, WY, 120); bl = H - blur(H, 0.035); low = fade(-0.002, -0.022, bl)
    tone = rng.normal(1, 0.08, 120)[who] * rng.normal(1, 0.10, n)[bed]
    col = mix(lin(0x575e67), lin(0x83878a), np.clip(0.42 + 0.20 * fnoise(rng, 3, 40, 0.6) + 0.13 * fnoise(rng, 80, 400, 0.0) + 5.0 * bl, 0, 1)[..., None]) * tone[..., None]
    lam = np.sin(q * rng.uniform(10, 30, n)[bed] * 3 + 2.0 * fnoise(rng, 6, 60, 0.6)); col = col * (1 + 0.07 * lam)[..., None]  # laminae run along each bed
    col = mix(col, lin(0x6e6252), (0.60 * fade(0.4, 1.7, fnoise(rng, 4, 30, 0.6)))[..., None]); col = mix(col, lin(0x33302a), (np.clip(0.75 * low + 0.8 * gap, 0, 0.85))[..., None])
    for scale, thr, hx, amt in ((26, 1.15, 0x99a08e, 0.60), (40, 1.35, 0xacac98, 0.55), (32, 1.75, 0x93803f, 0.50)):  # crustose lichen, on what stands proud
        f = fnoise(rng, scale * 0.4, scale, 0.2) + 0.45 * fnoise(rng, scale * 2, scale * 7, 0.2) + 0.9 * np.clip(fnoise(rng, 3, 8, 0.6), -1, 1) - 0.5; m = fade(thr, thr + 0.18, f) * (1 - low) * (1 - gap.clip(0, 1)); col = mix(col, lin(hx) * (0.85 + 0.10 * fnoise(rng, 80, 300, 0.0))[..., None].clip(0.5, 1.2), (m * amt)[..., None]); H = H + 0.0009 * m
    H = H.astype(np.float32); joint = gap.clip(0, 1); pocket = low
    rough = 0.80 + 0.06 * fnoise(rng, 6, 80, 0.3) - 0.14 * joint
    crack = np.clip(0.9 * pocket + 0.7 * joint, 0, 1)
    ground = H.copy()
    x, y = points(rng, 7000, crack * 0.9); sprinkle(rng, H, crumbs(rng, lin(0x4c4034), 6), x, y, power(rng, len(x), 0.003, 0.012, 2.5), jitter(rng, len(x), 0.05, 0.2), 'crumbs', 0.2)
    x, y = points(rng, 1500, crack); lay(rng, H, stones(rng, 10, 3, 0.9, ['slate', 'dark', 'granite']), x, y, power(rng, len(x), 0.006, 0.026, 2.4), (1, 0.8), 0.5, jitter(rng, len(x), 0.025, 0.16), 'chips', sink=0.2)
    mossy = np.clip(crack * fade(-0.1, 0.9, fnoise(rng, 3, 12, 0.7)), 0, 1); st = [moss_shoot(rng, 0.011, lin(int(rng.choice(SHOOTS)))) for _ in range(6)]
    x, y = points(rng, 11000, mossy); sprinkle(rng, H, st, x, y, rng.uniform(0.6, 1.3, len(x)), jitter(rng, len(x), 0.05, 0.18) * 0.9, 'moss', 0.35, 0.35)
    x, y = points(rng, 45, 0.15 + 0.85 * crack); lay(rng, H, leaves(rng, 12, (0.3, 0.7, 1.0)), x, y, rng.uniform(0.75, 1.0, len(x)), (0.042, 0.022), 0.003, jitter(rng, len(x), 0.08, 0.2) * 0.85, 'leaves', seat=0.6)
    x, y = points(rng, 700, 0.1 + 0.9 * crack); lay(rng, H, needles(rng), x, y, rng.uniform(0.8, 1.2, len(x)), (0.03, 0.004), 0.002, jitter(rng, len(x), 0.05, 0.2), 'needles', seat=0.5)
    return ground, col, np.clip(rough, 0.55, 0.95)


def strand(rng):
    """A pinch of dark coarse hair."""
    parts = []
    for _ in range(9):
        t = np.linspace(0, 1, 9); L = rng.uniform(0.04, 0.09); b = rng.normal(0, 0.5); o = rng.normal(0, 0.004, 2)
        parts.append(tube(np.stack([(t - 0.4) * L + o[0], o[1] + b * L * (t - 0.4) ** 2, 0.002 + 0.006 * np.sin(t * 3)], 1), np.full(9, 0.0008), 3, np.tile(lin(0x2f2823), (9, 1))))
    V, F, C = join(parts); return mesh('hair', V, F, C, 0.6)


def clawed_soil(rng):
    H = 0.017 * fnoise(rng, 3, 10, 0.8) + 0.005 * fnoise(rng, 10, 60, 0.6); spoil = np.zeros_like(H); rag = 0.0030 * fnoise(rng, 30, 220, 0.3)
    for turn_ in range(46):  # three or four claws dragged together, deep where they bite and shallow where they leave
        if turn_ == 30: H = mix(H, blur(H, 0.009), 0.75); spoil *= 0.25  # rain and feet have worn the old rakes; the last ones are fresh
        x, y = rng.uniform(0, S, 2); a = rng.uniform(0, TAU); L = rng.uniform(0.18, 0.62); gap = rng.uniform(0.028, 0.052); c0 = rng.normal(0, 1.3); k = rng.integers(3, 5); deep = rng.uniform(0.012, 0.036)
        for j in range(k):
            o = (j - (k - 1) / 2) * gap * rng.uniform(0.85, 1.15); l = L * rng.uniform(0.45, 1.0); s0 = rng.normal(0, 0.04) - 0.04 * abs(o) / gap; bite = rng.uniform(0.5, 1.1)
            q = np.arange(int(l / 0.005)) * 0.005; aa = a + c0 * q + (o / gap) * 0.05 + np.cumsum(rng.normal(0, 0.023, len(q)))
            path = np.stack([x + math.cos(a) * s0 - math.sin(a) * o + np.cumsum(np.cos(aa)) * 0.005, y + math.sin(a) * s0 + math.cos(a) * o + np.cumsum(np.sin(aa)) * 0.005, aa], 1)
            e = lambda t: np.clip(t / 0.10, 0, 1) ** 0.5 * np.clip((1 - t) / 0.55, 0, 1) ** 0.7
            carve(H, path, lambda t: 0.004 + 0.0115 * bite * e(t), lambda t: deep * bite * e(t), lambda t: 0.30 * deep * e(t), power=0.8, rag=rag)
            for px, py, _a in path[len(path) // 3::10]: ix, PX, PY = patch(px, py, 0.05); spoil[ix] += np.exp(-(np.hypot(PX, PY) / 0.024) ** 2)
            ex, ey, _a = path[-1]; ix, PX, PY = patch(ex, ey, 0.07); b = np.exp(-(np.hypot(PX, PY) / 0.024) ** 2); H[ix] += 0.010 * b; spoil[ix] += 2 * b
    H += 0.0008 * fnoise(rng, 50, 260, 0.2)
    col = soil_colour(rng, H, 0x30261f, 0x65564a); rough = 0.93 + 0.03 * fnoise(rng, 8, 60, 0.3); sp = np.clip(0.14 + 0.8 * fade(0.2, 1.4, fnoise(rng, 5, 30, 0.5)) * 0.5 + 0.8 * spoil, 0, 1)
    ground = H.copy()
    x, y = points(rng, 30000, sp); sprinkle(rng, H, crumbs(rng, lin(0x57483c), 10), x, y, power(rng, len(x), 0.003, 0.013, 2.6), jitter(rng, len(x), 0.05, 0.22), 'crumbs', 0.25)
    x, y = points(rng, 1500, sp); lay(rng, H, crumbs(rng, lin(0x57483c), 8, 3), x, y, power(rng, len(x), 0.012, 0.030, 2.8), (0.9, 0.8), 0.6, jitter(rng, len(x), 0.05, 0.2), 'clods', sink=0.1)
    x, y = points(rng, 700); lay(rng, H, stones(rng, 12, 3, 0.9, ['slate', 'dark', 'granite']), x, y, power(rng, len(x), 0.007, 0.034, 2.5), (1, 0.8), 0.5, jitter(rng, len(x), 0.025, 0.16) * [0.72, 0.66, 0.60], 'stones', sink=0.5)
    roots_on(rng, H, 34, (0.25, 1.1), (0.0025, 0.0075), lin(0x5b4634))
    x, y = points(rng, 38, fade(0.2, 1.4, fnoise(rng, 3, 9, 0.6))); lay(rng, H, [bone_chip(rng) for _ in range(12)], x, y, rng.uniform(0.45, 1.25, len(x)), (0.04, 0.010), 0.008, jitter(rng, len(x), 0.05, 0.2) * [0.72, 0.68, 0.60], 'bones', sink=0.55)
    x, y = points(rng, 260); sprinkle(rng, H, [strand(rng) for _ in range(5)], x, y, rng.uniform(0.7, 1.4, len(x)), jitter(rng, len(x), 0.05, 0.3), 'hair', 0.004, 0.1)
    x, y = points(rng, 75); lay(rng, H, leaves(rng, 18, (0.3, 0.7, 1.0), (0.1, 0.2, 0.3), 0.48), x, y, rng.uniform(0.75, 1.05, len(x)), (0.042, 0.022), 0.003, jitter(rng, len(x), 0.08, 0.2), 'leaves')
    x, y = points(rng, 24); lay(rng, H, twigs(rng, 9, 0.06, 0.22), x, y, 1.0, (0.08, 0.01), 0.004, jitter(rng, len(x), 0.05, 0.2), 'twigs')
    return ground, col, np.clip(rough, 0.8, 1)


# ------------------------------------------------------------------ encoding and relit preview (system Python with Pillow)
def encode(name, size=1024):
    from PIL import Image
    d = np.load(MASTER / f'{name}.npz'); g = lambda k: d[k].astype(np.float32)
    n = g('nrm'); assert abs(np.linalg.norm(n, axis=-1).mean() - 1) < 0.25, 'normals'
    occ = np.clip(g('occ')[..., 0], 0, 1); alb = np.clip(g('alb'), 0, 1) * (0.72 + 0.28 * occ[..., None]); hgt = g('hgt')[..., 0]; rgh = g('rgh')[..., 0]
    f = len(occ) // size; box = lambda a: a.reshape(size, f, size, f, -1).mean((1, 3)).squeeze()
    n, occ, alb, hgt, rgh = map(box, (n, occ, alb, hgt, rgh))
    broad = blur(alb @ np.float32([0.2126, 0.7152, 0.0722]), 0.30); alb = alb * ((broad.mean() / broad) ** 0.7)[..., None]  # broad stains give the repeat away, in brightness and in hue
    tint = np.dstack([blur(alb[..., k], 0.16) for k in range(3)]); tint /= tint @ np.float32([0.2126, 0.7152, 0.0722])[:, None]; alb = alb * (tint.mean((0, 1)) / tint) ** 0.6
    if name == 'leaf_litter': lum = alb @ np.float32([0.2126, 0.7152, 0.0722]); top = np.percentile(lum, 93); alb = alb * (np.minimum(1, top / np.maximum(lum, 1e-4)) ** 0.65)[..., None]  # the few palest leaves mark the tile
    lum = alb @ [0.2126, 0.7152, 0.0722]; alb = alb * (np.clip(lum, 0.03, 0.6) / np.maximum(lum, 1e-4))[..., None]; alb = np.clip(alb, 0.004, 0.75)
    ln = np.linalg.norm(n, axis=-1); rgh = np.clip(np.sqrt(rgh ** 2 + 0.25 * np.clip(1 - ln, 0, 0.3)), 0.12, 1)  # scattered normals shine less
    n /= ln[..., None]
    lo, hi = np.quantile(hgt, (0.002, 0.998)); a = np.clip((hgt - lo) / (hi - lo), 0, 1) * 0.96 + 0.04  # never 0: some decoders drop RGB there
    q = lambda v: np.clip(np.round(v * 255), 0, 255).astype(np.uint8)
    C = np.dstack([q(srgb(alb)), q(a)]); M = np.dstack([q(n[..., 0] * 0.5 + 0.5), q(n[..., 1] * 0.5 + 0.5), q(rgh), q(occ)])
    OUT.mkdir(parents=True, exist_ok=True); WORK.mkdir(parents=True, exist_ok=True)
    js = "const s=require('sharp'),[i,o]=process.argv.slice(1);s(i).webp({quality:94,smartSubsample:true,exact:true,effort:6,alphaQuality:100}).toFile(o).catch(e=>{console.error(e);process.exit(1)})"
    for tag, img in (('c', C), ('n', M)):
        png, webp = MASTER / f'{name}_{tag}.png', OUT / f'{name}_{tag}.webp'; Image.fromarray(img, 'RGBA').save(png)
        if tag == 'c': subprocess.run(['node', '-e', js, str(png), str(webp)], check=True, cwd=ROOT)
        else:  # lossy WebP halves the chroma and ruins normals (error 17/255 even at quality 100): coarser steps, then lossless
            step = np.array([2, 2, 4, 4] if name == 'mud_wet' else [3, 3, 6, 6]); near = np.clip(np.round((img.astype(int) - 128) / step) * step + 128, 0, 255).astype(np.uint8)
            Image.fromarray(near, 'RGBA').save(webp, lossless=True, quality=90, method=6, exact=True)
        back = np.asarray(Image.open(webp).convert('RGBA')).astype(int); err = np.abs(back - img).mean((0, 1))
        assert back.shape == (size, size, 4) and err[3] < 3 and err.max() < 8, err
        print(f'{webp.name} {webp.stat().st_size / 1024:.0f} KB, mean error RGBA {err.round(2)}')
    seam = lambda A: (np.abs(A[0].astype(int) - A[-1]).mean() / np.abs(np.diff(A.astype(int), axis=0)).mean(), np.abs(A[:, 0].astype(int) - A[:, -1]).mean() / np.abs(np.diff(A.astype(int), axis=1)).mean())
    print(f'{name}: height {lo:.3f}..{hi:.3f} u, albedo linear {alb.mean((0, 1)).round(3)} p1 {np.quantile(lum, 0.01):.3f} p99 {np.quantile(lum, 0.99):.3f}, roughness {np.quantile(rgh, (0.02, 0.5, 0.98)).round(2)}, seam/interior step {np.round(seam(C) + seam(M), 2)}')
    assert max(seam(C) + seam(M)) < 1.6, 'visible seam'
    relit(name)


def relit(name):
    """The shipped files under a low sun, plain Lambert + GGX: one tile at full size and 4 x 4 tiles."""
    from PIL import Image
    A = np.asarray(Image.open(OUT / f'{name}_c.webp').convert('RGBA')).astype(np.float32) / 255; B = np.asarray(Image.open(OUT / f'{name}_n.webp').convert('RGBA')).astype(np.float32) / 255
    al = np.where(A[..., :3] <= 0.04045, A[..., :3] / 12.92, ((A[..., :3] + 0.055) / 1.055) ** 2.4); x, y = B[..., 0] * 2 - 1, B[..., 1] * 2 - 1
    n = np.dstack([x, y, np.sqrt(np.clip(1 - x * x - y * y, 0.02, 1))]); r = B[..., 2]; ao = B[..., 3]
    e, az = math.radians(28), math.radians(135); l = np.array([math.cos(e) * math.cos(az), math.cos(e) * math.sin(az), math.sin(e)]); v = np.array([0, -0.5, 0.87]); h = (l + v) / np.linalg.norm(l + v)
    nl = np.clip(n @ l, 0, 1); nh = np.clip(n @ h, 0, 1); nv = np.clip(n @ v, 0.05, 1); a2 = np.maximum(r, 0.05) ** 4; D = a2 / (math.pi * (nh * nh * (a2 - 1) + 1) ** 2); k = (r + 1) ** 2 / 8
    sp = 0.04 * D / (4 * (nl * (1 - k) + k) * (nv * (1 - k) + k) + 1e-3); sky = 0.55 * ao * (0.6 + 0.4 * n[..., 2]); refl = (0.04 + 0.35 * (1 - nv) ** 5) * (1 - r) ** 2 * ao * 2.0
    c = al * (nl * 3.0)[..., None] * [1, 0.94, 0.84] + al * sky[..., None] * [0.85, 0.95, 1.1] + (sp * nl * 3.0 + refl)[..., None]
    im = Image.fromarray((srgb(c / (1 + 0.25 * c)) * 255).astype(np.uint8)); im.save(WORK / f'{name}.png')
    t = im.resize((400, 400), Image.LANCZOS); s = Image.new('RGB', (1600, 1600)); [s.paste(t, (400 * i, 400 * j)) for i in range(4) for j in range(4)]; s.save(WORK / f'{name}_4x4.png')


if __name__ == '__main__':
    args = sys.argv[1:]
    opt = lambda k, d: int(args[args.index(k) + 1]) if k in args else d
    want = [a for a in args if a in LAYERS]
    if not want: sys.exit(__doc__)
    if '--encode' in args:
        for w in want: encode(w)
    else:
        w = want[0]  # one layer per Blender: memory
        for o in list(bpy.data.objects): bpy.data.objects.remove(o)
        t0 = time.time(); H, col, rough = globals()[w](np.random.default_rng(1000 + LAYERS.index(w)))
        base_mesh(H.astype(np.float32), np.asarray(col, np.float32), np.asarray(rough, np.float32)); print(f'built in {time.time() - t0:.0f} s', flush=True)
        bake(w, opt('--res', 2048), opt('--spp', 48))
        subprocess.run(['python', __file__, '--encode', w], check=True)
