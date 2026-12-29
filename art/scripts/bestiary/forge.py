"""From sculpted pieces to a game figure: decimated mesh, UVs, textures baked straight from the volume, skin, clips, GLB and .blend.

The normal, curvature and occlusion maps come from the distance field itself, so there is no high-poly bake and little memory is used.
"""
import bpy, json, os, struct, subprocess, time, types, shutil
import numpy as np
from sculpt import F, step

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
clock = [time.time()]
def tick(what): print(f'  {what}: {time.time() - clock[0]:.1f}s', flush=True); clock[0] = time.time()


def mesh_of(name, p, t):
    """Blender mesh (z up, front -y) from game axes."""
    me = bpy.data.meshes.new(name); q = np.column_stack([p[:, 0], -p[:, 2], p[:, 1]]); me.vertices.add(len(q)); me.vertices.foreach_set('co', q.astype(F).ravel())
    me.loops.add(len(t) * 3); me.loops.foreach_set('vertex_index', t.astype(np.int32).ravel()); me.polygons.add(len(t)); me.polygons.foreach_set('loop_start', np.arange(0, len(t) * 3, 3, dtype=np.int32)); me.update(calc_edges=True); return me
def read(me):
    p = np.empty(len(me.vertices) * 3, F); me.vertices.foreach_get('co', p); p = p.reshape(-1, 3); me.calc_loop_triangles(); t = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', t)
    return np.column_stack([p[:, 0], p[:, 2], -p[:, 1]]), t.reshape(-1, 3)


def crumbs(p, t, least=60):
    """Drops loose specks the relief may have cut off."""
    lab = np.arange(len(p))
    while True:
        m = np.minimum.reduce([lab[t[:, i]] for i in range(3)]); new = lab.copy()
        for i in range(3): np.minimum.at(new, t[:, i], m)
        new = new[new]
        if (new == lab).all(): break
        lab = new
    n = np.bincount(lab[t[:, 0]], minlength=len(p)); return t[n[lab[t[:, 0]]] >= least]


def lowpoly(pc, draft=False):
    p, t = pc.surface(1, .3); t = crumbs(p, t, pc.least); ob = bpy.data.objects.new(pc.name, mesh_of(pc.name, p, t)); bpy.context.scene.collection.objects.link(ob); full = len(t)
    if pc.tris < full:
        m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = pc.tris / full; m.use_collapse_triangulate = True; dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); p, t = read(me); t = crumbs(p, t, 6); bpy.data.meshes.remove(me)
    bpy.data.objects.remove(ob, do_unlink=True); q = pc.snap(p.astype(F), 2); a, b, c = q[t[:, 0]], q[t[:, 1]], q[t[:, 2]]; ok = np.linalg.norm(np.cross(b - a, c - a), axis=1) > 1e-9; return q, t[ok], full


def unwrap(p, t):
    ob = bpy.data.objects.new('uv', mesh_of('uv', p, t)); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=np.radians(62), island_margin=.0022, area_weight=.3, correct_aspect=False, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    uv = np.empty(len(t) * 6, F); ob.data.uv_layers.active.data.foreach_get('uv', uv); bpy.data.objects.remove(ob, do_unlink=True); return uv.reshape(-1, 3, 2)


def raster(uv, n):
    """Triangle and barycentric coordinates of every texel, with half a texel of overlap."""
    tri = np.full(n * n, -1, np.int32); bar = np.zeros((n * n, 2), F); q = uv * n - .5
    lo = np.clip(np.floor(q.min(1) - .6), 0, n - 1).astype(int); hi = np.clip(np.ceil(q.max(1) + .6), 0, n - 1).astype(int); a, e1, e2 = q[:, 0], q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]; det = e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]
    size = (hi - lo).max(1) + 1; ok = np.abs(det) > 1e-9; got = []; least = 0
    for S in (3, 5, 8, 12, 18, 28, 44, 70, 120, 220, 480, n):  # triangles of a size go together
        some = np.flatnonzero(ok & (size > least) & (size <= S)); least = S; gx, gy = (g.ravel() for g in np.meshgrid(np.arange(S), np.arange(S)))
        for c in range(0, len(some), max(1, 1500000 // (S * S))):
            i = some[c:c + max(1, 1500000 // (S * S))]; X, Y = lo[i, 0][:, None] + gx, lo[i, 1][:, None] + gy; x, y, dt = X - a[i, 0][:, None], Y - a[i, 1][:, None], det[i][:, None]; u = (x * e2[i, 1][:, None] - y * e2[i, 0][:, None]) / dt; v = (y * e1[i, 0][:, None] - x * e1[i, 1][:, None]) / dt; s = .6 / np.sqrt(np.abs(dt))
            r, q_ = np.nonzero((u >= -s) & (v >= -s) & (u + v <= 1 + s) & (X <= hi[i, 0][:, None]) & (Y <= hi[i, 1][:, None])); got.append((i[r].astype(np.int32), (Y[r, q_] * n + X[r, q_]).astype(np.int32), u[r, q_].astype(F), v[r, q_].astype(F)))
    i, k, u, v = (np.concatenate(g) for g in zip(*got)); inside = (u >= 0) & (v >= 0) & (u + v <= 1)
    for m in (~inside, inside): tri[k[m]] = i[m]; bar[k[m], 0] = u[m]; bar[k[m], 1] = v[m]
    return tri, bar


def spread(img, on, times=10):
    """Bleeds colours over the gutter so mipmaps never pick up the background."""
    n = img.shape[0]; on = on.copy()
    for _ in range(times):
        s = np.zeros_like(img); w = np.zeros((n, n), F)
        for ax, d in ((0, 1), (0, -1), (1, 1), (1, -1)): o = np.roll(on, d, ax); s += np.roll(img, d, ax) * o[..., None]; w += o
        new = ~on & (w > 0); img[new] = s[new] / w[new][:, None]; on |= new
    img[~on] = img[on].mean(0) if on.any() else 0; return img


def bake(pieces, mats, p, t, piece_of, N, uv, size):
    tri, bar = raster(uv, size); tick('raster'); on = np.flatnonzero(tri >= 0); out = {k: np.zeros((size * size, 3), F) for k in ('color', 'normal', 'orm', 'glow')}; out['normal'][:] = (.5, .5, 1)
    A, B, Cc = p[t[:, 0]], p[t[:, 1]], p[t[:, 2]]; q0, q1 = B - A, Cc - A; s0, s1 = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]; pt = piece_of[tri[on]]
    for ip, pc in enumerate(pieces):
        mine = on[pt == ip]
        for c in range(0, len(mine), 400000):
            k = mine[c:c + 400000]; f = tri[k]; u, v = bar[k, :1], bar[k, 1:]; P = A[f] + u * q0[f] + v * q1[f]; Ng = N[t[f, 0]] * (1 - u - v) + N[t[f, 1]] * u + N[t[f, 2]] * v; Ng /= np.linalg.norm(Ng, axis=1, keepdims=True) + 1e-9
            P = pc.snap(P.astype(F), 2); n, cv = pc.grad(P); bad = (n * Ng).sum(1) < .1; n[bad] = Ng[bad]; e = pc.vox * 2; cv = .5 * pc.grad(P + n * F(e), e)[1] + .5 * pc.grad(P + n * F(2 * e), 2 * e)[1]  # read outside the surface: thin cloth has another side close behind
            occ = 0.
            for h, w in ((.012, 1.), (.03, .8), (.065, .6), (.12, .45), (.2, .3)): d = np.min([o.far(P + n * F(h)) for o in pieces if (o is pc or not getattr(o, 'moves', False)) and (P.min(0) - h < o.hi).all() and (P.max(0) + h > o.lo).all()], 0); occ = occ + w * np.clip(1 - d / h, 0, 1)
            occ = np.clip(1 - occ / 2.3, 0, 1); m = pc.matter(P); s = types.SimpleNamespace()
            for i, name in enumerate(pc.mats):
                j = np.flatnonzero(m == i)
                if not len(j): continue
                mt = mats[name]; s.P, s.N, s.ao, s.edge, s.cav = P[j], n[j], occ[j], step(12, 110, cv[j]), step(8, 95, -cv[j])
                if mt.micro:
                    e = F(.0012); h0 = mt.micro(s.P); g = np.stack([mt.micro(s.P + np.eye(3, dtype=F)[a] * e) - h0 for a in range(3)], 1) / e; g -= (g * s.N).sum(1, keepdims=True) * s.N; r = s.N - np.clip(g, -1.2, 1.2); n[j] = r / np.linalg.norm(r, axis=1, keepdims=True)
                r = mt.paint(s); kk = k[j]; out['color'][kk] = np.clip(r[0], 0, 1); out['orm'][kk, 0] = occ[j]; out['orm'][kk, 1] = np.clip(r[1], .05, 1); out['orm'][kk, 2] = np.clip(r[2], 0, 1)
                if len(r) > 3: out['glow'][kk] = np.clip(r[3], 0, 1)
            # the frame three.js derives from positions, UVs and the interpolated normal (getTangentFrame)
            a, b = np.cross(q1[f], Ng), np.cross(Ng, q0[f]); T = a * s0[f][:, :1] + b * s1[f][:, :1]; Bt = a * s0[f][:, 1:] + b * s1[f][:, 1:]; sc = 1 / np.sqrt(np.maximum((T * T).sum(1), (Bt * Bt).sum(1)) + 1e-20)[:, None]
            M = np.stack([T * sc, Bt * sc, Ng], 2).astype(float); M[np.abs(np.linalg.det(M)) < 1e-3] = np.eye(3); x = np.linalg.solve(M, n[..., None])[..., 0]; x /= np.linalg.norm(x, axis=1, keepdims=True) + 1e-9; x[x[:, 2] < .05] = (0, 0, 1); out['normal'][k] = x * .5 + .5
    tick('paint'); mask = (tri >= 0).reshape(size, size); return {k: spread(v.reshape(size, size, 3), mask) for k, v in out.items() if k != 'glow' or v.any()}


def webp(img, path, size, quality):
    n = img.shape[0]; k = n // size
    if k > 1: img = img.reshape(size, k, size, k, 3).mean((1, 3))
    im = bpy.data.images.new('t', size, size, alpha=False); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(np.dstack([img, np.ones((size, size, 1), F)]).astype(F).ravel()); im.file_format = 'WEBP'; im.save(filepath=path, quality=quality); bpy.data.images.remove(im)
    with open(path, 'rb') as f: return f.read()


def write_glb(path, name, geo, bones, clips, images, scale, fps, glow=1.):
    """bones: {name: (parent, absolute rest position)}, all with identity rest rotation. clips: {name: [{bone: quaternion | '@bone': offset}]}."""
    blob = bytearray(); views, acc = [], []
    def view(raw): i = len(views); views.append(dict(buffer=0, byteOffset=len(blob), byteLength=len(raw))); blob.extend(raw); blob.extend(bytes(-len(blob) % 4)); return i
    def data(a, kind, norm=False):
        a = np.ascontiguousarray(a); r = dict(bufferView=view(a.tobytes()), count=len(a), type=kind, componentType={'f': 5126, 'H': 5123, 'I': 5125, 'L': 5125, 'B': 5121}[a.dtype.char])
        if kind in ('VEC3', 'SCALAR') and a.dtype.char == 'f': r.update(min=np.atleast_1d(a.min(0)).tolist(), max=np.atleast_1d(a.max(0)).tolist())
        if norm: r['normalized'] = True
        acc.append(r); return len(acc) - 1
    P, N, UV, J, W, T = geo; ids = {b: i for i, b in enumerate(bones)}; nodes = []; inv = []
    for b, (par, at) in bones.items():
        off = np.subtract(at, bones[par][1]) if par else np.array(at, float); nodes.append(dict(name=b, translation=[float(x) for x in off])); m = np.eye(4, dtype=F); m[3, :3] = -np.array(at); inv.append(m.ravel())
        if par: nodes[ids[par]].setdefault('children', []).append(ids[b])
    root = next(iter(bones)); nodes[0]['scale'] = [scale] * 3; nodes.append(dict(name=name, mesh=0, skin=0))
    prim = dict(attributes=dict(POSITION=data(P, 'VEC3'), NORMAL=data(N, 'VEC3'), TEXCOORD_0=data(UV, 'VEC2'), JOINTS_0=data(J, 'VEC4'), WEIGHTS_0=data(W, 'VEC4', True)), indices=data(T.ravel().astype(np.uint32 if len(P) > 65535 else np.uint16), 'SCALAR'), material=0)
    tex, img = [], []
    for raw in images.values(): img.append(dict(bufferView=view(raw), mimeType='image/webp')); tex.append(dict(sampler=0, extensions=dict(EXT_texture_webp=dict(source=len(img) - 1))))
    at = {k: i for i, k in enumerate(images)}; mat = dict(name=name, extras=dict(sculpted=True), pbrMetallicRoughness=dict(baseColorTexture=dict(index=at['color']), metallicRoughnessTexture=dict(index=at['orm'])), normalTexture=dict(index=at['normal']), occlusionTexture=dict(index=at['orm']))
    if 'glow' in at: mat.update(emissiveTexture=dict(index=at['glow']), emissiveFactor=[1, 1, 1]); glow != 1 and mat.update(extensions=dict(KHR_materials_emissive_strength=dict(emissiveStrength=glow)))
    anims = []
    for c, frames in clips.items():
        t = data((np.arange(len(frames)) / fps).astype(F), 'SCALAR'); ch, sm = [], []
        for key in frames[0]:
            move = key[0] == '@'; b = key.lstrip('@'); v = np.array([f[key] for f in frames], F)
            if move: v = v + np.array(nodes[ids[b]]['translation'], F)
            else:
                for i in range(1, len(v)): v[i] *= np.sign(v[i] @ v[i - 1]) or 1
                if np.allclose(v, (0, 0, 0, 1), atol=1e-4): continue
            ch.append(dict(sampler=len(sm), target=dict(node=ids[b], path='translation' if move else 'rotation'))); sm.append(dict(input=t, output=data(v, 'VEC3' if move else 'VEC4')))
        anims.append(dict(name=c, channels=ch, samplers=sm))
    doc = dict(asset=dict(version='2.0', generator='ASHES bestiary'), scene=0, scenes=[dict(nodes=[0, len(bones)])], nodes=nodes, meshes=[dict(name=name, primitives=[prim])], materials=[mat], textures=tex, images=img, samplers=[dict(magFilter=9729, minFilter=9987)], animations=anims,
               skins=[dict(joints=list(range(len(bones))), skeleton=0, inverseBindMatrices=data(np.array(inv, F), 'MAT4'))], accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(blob))], extensionsUsed=['EXT_texture_webp'] + ['KHR_materials_emissive_strength'] * (glow != 1), extensionsRequired=['EXT_texture_webp'])
    head = json.dumps(doc, separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<4sIII4s', b'glTF', 2, 28 + len(head) + len(blob), len(head), b'JSON') + head + struct.pack('<I4s', len(blob), b'BIN\0') + blob)


def assemble(cr, size=2048, draft=False):
    """Everything but the files: geometry, UVs, skin and textures of a creature module."""
    clock[0] = time.time(); pieces = cr.pieces(); tick('sculpt')
    for pc in pieces: pc.finish({k: m.relief for k, m in cr.MATS.items() if m.relief})
    tick('relief'); ps, ts, own, Ns, Ws, base = [], [], [], [], [], 0
    for i, pc in enumerate(pieces):
        p, t, full = lowpoly(pc); print(f'    {pc.name}: {pc.d.size / 1e6:.0f}M voxels, {full} → {len(t)} triangles', flush=True); ps.append(p); ts.append(t + base); own.append(np.full(len(t), i)); base += len(p); Ns.append(pc.grad(p, pc.vox * 2.5)[0]); Ws.append(pc.weights(p))
    p, t, own, N = np.vstack(ps), np.vstack(ts), np.concatenate(own), np.vstack(Ns); tick('mesh'); names = list(cr.BONES); W = np.zeros((len(p), len(names)), F); at = 0
    for w, q in zip(Ws, ps):
        for b, v in w.items(): W[at:at + len(q), names.index(b)] = v
        at += len(q)
    top = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, top, 1); w /= w.sum(1, keepdims=True); w[w < .02] = 0; w /= w.sum(1, keepdims=True); w8 = np.round(w * 255).astype(int); w8[:, 0] += 255 - w8.sum(1)
    uv = unwrap(p, t); tick('unwrap'); tex = bake(pieces, cr.MATS, p, t, own, N, uv, size)
    key = np.column_stack([t.ravel(), np.round(uv.reshape(-1, 2) * 65536).astype(np.int64)]); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); v = t.ravel()[first]; q = uv.reshape(-1, 2)[first]
    return types.SimpleNamespace(pieces=pieces, tex=tex, tris=len(t), geo=(p[v].astype(F), N[v].astype(F), np.column_stack([q[:, 0], 1 - q[:, 1]]).astype(F), top[v].astype(np.uint8), w8[v].astype(np.uint8), inv.reshape(-1, 3)))


def export(cr, name, clips, fps, size=2048, out=None):
    a = assemble(cr, size); tmp = os.path.join(ROOT, 'test-results', 'bestiary', name); os.makedirs(tmp, exist_ok=True); img = {}
    for k, s, q in (('color', size, 84), ('normal', size // 2, 88), ('orm', size // 4, 84), ('glow', size // 4, 84)):
        if k in a.tex: img[k] = webp(a.tex[k], os.path.join(tmp, k + '.webp'), s, q)
    out = out or os.path.join(ROOT, f'apps/web/public/assets/models/characters/{name}.glb'); raw = os.path.join(tmp, 'raw.glb'); write_glb(raw, name, a.geo, cr.BONES, clips, img, getattr(cr, 'SCALE', 1.), fps, getattr(cr, 'GLOW', 1.))
    subprocess.run(['node', os.path.join(ROOT, 'tools/compress-character.mjs'), raw], check=True); shutil.copyfile(raw, out); tick('glb')  # finished before it lands in public/: the dev server opens files there as they appear
    print(f'{name}: {a.tris} triangles, {len(a.geo[0])} vertices, {len(cr.BONES)} bones, {len(clips)} clips, {os.path.getsize(out) // 1024} KB', flush=True); return a, out
