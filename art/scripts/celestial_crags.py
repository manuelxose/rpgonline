"""The rock of El asedio de la Torre Celestial: the mountain behind the castle with its falls, the spur it stands on and the boulders of
its river down to the plain, one sculpted mesh.

    pnpm blender art/scripts/celestial_crags.py [--voxel .11] [--tris 90000] [--preview]
    node tools/optimize-glb.mjs test-results/castle/crags.raw.glb apps/web/public/assets/models/environment/celestial_crags.glb --webp

A volume filled column by column over the plan of packages/game-core/src/content/broken-tower.json: basalt by the falls, tilted
blocks elsewhere, each broken at its own height; what is walked on stays clear. Vertex colour: occlusion, damp and moss; the
stone itself is laid by the runtime from three sides (rockSurface in fortress.ts). Drawn by modelled-castle.ts.
"""
import json
import math
import sys
from pathlib import Path

import bpy
import numpy as np
import openvdb

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'test-results/castle'
MAP = json.loads((ROOT / 'packages/game-core/src/content/broken-tower.json').read_text(encoding='utf-8'))
ROWS, W, H = MAP['rows'], len(MAP['rows'][0]), len(MAP['rows'])
arg = sys.argv[1:]
val = lambda k, d: type(d)(arg[arg.index(k) + 1]) if k in arg else d
VOX, PAD, Y0, Y1 = val('--voxel', .11), 1.5, -5., 18.
R = np.random.default_rng(7)

level = lambda c: 0. if c == '.' else (int(c) if c.isdigit() else ord(c) - 55 if c.isupper() else 96 - ord(c)) * .5
cell = lambda x, z: ROWS[z][x] if 0 <= x < W and 0 <= z < H else None
ground = lambda x, z: level(MAP['elevation'][min(H - 1, max(0, z))][min(W - 1, max(0, x))])
deck = lambda x, z: 0 <= x < W and 0 <= z < H and MAP['deck'][z][x] != '.'
WET, WILD = 'w|', 'o'                               # what the rock may rise from
ENDS = ((14, 0, 18, 9), (20, 29, 27, 37), (10, 23, 23, 24))   # basalt columns: by the mountain's falls, the rapids, under the great fall
def soft(x, z): return cell(x, z) in ('Y', '&') and any(ground(x, z) - ground(x + a, z + b) >= 1 for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)))   # a ledge with trees: terrain.ts leaves it to this mesh


ROOF = MAP.get('roof') or ['.' * W] * H            # rock over a cave: from its ceiling up


def walk(x, z): return cell(x, z) in ('.', 's', 'G', 'Z', '~', 'b', 'F')


def height(sx, sz, r, basalt):
    """Where the column that stands at (sx, sz) is broken, or None where there is no rock to see."""
    x, z = math.floor(sx), math.floor(sz); c = cell(x, z)
    if c is None: x2, z2 = min(W - 1, max(0, x)), min(H - 1, max(0, z)); c = cell(x2, z2); return None if c not in WET + WILD and not soft(x2, z2) else ground(x2, z2) + r * .8 - .3
    if ROOF[z][x] != '.':
        d = min([1.] + [abs(sx - (x + .5 + .5 * a)) if a else abs(sz - (z + .5 + .5 * b)) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)) if ROOF[z + b][x + a] == '.' and cell(x + a, z + b) not in WET + WILD]); return level(ROOF[z][x]) + (.5 * r if d > .45 else -.3 - 2.4 * r * r)
    g = ground(x, z)
    if c in WILD:
        water = any(cell(x + a, z + b) in ('w', '|') for a in (-1, 0, 1) for b in (-1, 0, 1))
        screens = any(walk(x - a, z - b) or deck(x - a, z - b) for k in (1, 2) for a, b in ((k, 0), (0, k), (k, k)))
        edge = min(sx - x, x + 1 - sx, sz - z, z + 1 - sz)
        near = min([1.] + [abs(sx - (x + .5 + .5 * a)) if a else abs(sz - (z + .5 + .5 * b)) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)) if walk(x + a, z + b)])
        rise = (.1 + .75 * r) if screens else (.35 + 2.3 * r * r) if not water else (.25 + 1.5 * r)
        return g + rise * min(1., .25 + near * 1.6) - .12
    if soft(x, z): return g + .16 * r - .04
    if c not in WET: return None
    top = g - .75 + .35 * r                          # the bed, out of sight
    fall = c == '|'
    for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)):  # rock leans on whatever stands higher beside the water
        n = cell(x + a, z + b)
        if n is None: continue
        d = (x + 1 - sx if a > 0 else sx - x) if a else (z + 1 - sz if b > 0 else sz - z)
        built = n == '#' or n == 'G'; hi = min(-.2, g + 3.6) if built else ground(x + a, z + b)
        if hi - g < .9: continue
        k = (.62 + .42 * r) if d < .3 else (.18 + .62 * r * r) if d < .62 else (-.05 + .34 * r * r)
        if n in 'w~' or (fall and b < 0): k = min(k, .93) * (1. if d < .3 else .8)
        if built: k *= .5 + .75 * (.5 + .5 * math.sin(sx * 1.3 + sz * .9))
        top = max(top, g + (hi - g) * k)
    if not fall and not (14 <= x < 18 and 9 <= z < 17) and R.random() < .035: top = max(top, g + .1 + .5 * r)      # stones the river leaves showing
    return top


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    xs = np.arange(-PAD, W + PAD, VOX); zs = np.arange(-PAD, H + PAD, VOX); ys = np.arange(Y0, Y1, VOX); X, Z = np.meshgrid(xs, zs, indexing='ij')
    best = np.full(X.shape, 1e9, np.float32); top = np.full(X.shape, -99., np.float32); band = np.zeros(X.shape, np.float32)

    def scatter(step, keep, tilt):
        for i in range(int((W + 2 * PAD) / step)):
            for j in range(int((H + 2 * PAD) / step)):
                sx, sz = -PAD + (i + .5 * (j % 2) + R.uniform(.1, .9)) * step, -PAD + (j + R.uniform(.1, .9)) * step
                if not keep(sx, sz): continue
                r = R.random(); h = height(sx, sz, r, step < .5); gx, gz = R.normal(0, tilt, 2); m = 2.2 * step
                a0, a1 = np.searchsorted(xs, (sx - m, sx + m)); b0, b1 = np.searchsorted(zs, (sz - m, sz + m)); s = np.s_[a0:a1, b0:b1]
                dx, dz = X[s] - sx, Z[s] - sz; d = np.hypot(dx * (1 + .25 * math.sin(i * 3.1)), dz) / step; win = d < best[s]
                best[s] = np.where(win, d, best[s]); top[s] = np.where(win, -99. if h is None else h + dx * gx + dz * gz, top[s]); band[s] = np.where(win, R.random(), band[s])
    gorge = lambda x, z: any(x0 - 3 < x < x1 + 3 and z0 < z < z1 for x0, z0, x1, z1 in ENDS)
    scatter(.36, gorge, .12); scatter(.62, lambda x, z: not gorge(x, z), .34)

    # nothing rises on what is walked on
    ci, cj = np.floor(X).astype(int), np.floor(Z).astype(int); inb = (ci >= 0) & (cj >= 0) & (ci < W) & (cj < H); ii, jj = ci.clip(0, W - 1), cj.clip(0, H - 1)
    chars = np.array([list(r) for r in ROWS]).T; roof = np.array([list(r) for r in ROOF]).T != '.'; rock = (np.isin(chars, list(WET + WILD)) | roof | np.array([[soft(x, z) for z in range(H)] for x in range(W)]))[ii, jj]; base = np.array([[ground(x, z) for z in range(H)] for x in range(W)], np.float32)[ii, jj]
    rock &= ~((X > 14) & (X < 18) & (Z > 16.6) & (Z < 17.4))      # the canal's end is masonry: rock would come through the hall's wall
    top = np.where(rock, top, -99.)

    occ = np.empty((len(xs), len(ys), len(zs)), np.float32)
    for j, y in enumerate(ys):                       # courses: each lifts and shifts a little, so faces step instead of running straight
        k = math.floor(y / .42 + .3); a = 1.7 * k + 2.4 * math.sin(k * 5.1); s = .055 + .05 * math.sin(k * 2.3)
        wx = s * np.sin(X * 2.1 + Z * 1.3 + a) + .03 * np.sin(X * 6.3 + y * 5 + a); wz = s * np.cos(Z * 2.3 - X * 1.1 + a * 1.4) + .03 * np.sin(Z * 5.7 - y * 6)
        i = np.clip(((X + wx - xs[0]) / VOX + .5).astype(int), 0, len(xs) - 1); l = np.clip(((Z + wz - zs[0]) / VOX + .5).astype(int), 0, len(zs) - 1)
        t = np.where(rock, top[i, l], -99.); o = np.clip((t - y) / VOX + .5, 0, 1)
        occ[:, j] = np.where(roof[ii, jj] & (y < base + 1.95), 0, o)
    def blur(a, n):
        for ax in range(3):
            for _ in range(n): b = np.swapaxes(a, 0, ax); c = b.copy(); c[1:-1] = b[1:-1] * .5 + (b[:-2] + b[2:]) * .25; a = np.swapaxes(c, 0, ax)
        return a
    occ = blur(occ, 1); g = openvdb.FloatGrid(); g.copyFromArray(np.ascontiguousarray(occ, np.float32), tolerance=1e-4)
    pts, tris, quads = g.convertToPolygons(isovalue=.5, adaptivity=val('--adapt', .25)); print('SURFACE', len(pts), len(tris), len(quads), flush=True)
    if len(pts) > 2_000_000: sys.exit('too much surface: the volume is wrong')
    pts = pts * VOX + np.array([xs[0], ys[0], zs[0]])
    me = bpy.data.meshes.new('crags'); me.from_pydata(np.stack([pts[:, 0], -pts[:, 2], pts[:, 1]], 1).tolist(), [], [tuple(f)[::-1] for f in tris.tolist()] + [tuple(f)[::-1] for f in quads.tolist()])
    o = bpy.data.objects.new('crags', me); bpy.context.scene.collection.objects.link(o)

    # out goes what nobody can see: under the land, under the water, at the bottom of the volume
    n = len(me.polygons); c = np.empty(n * 3, np.float32); me.polygons.foreach_get('center', c); c = c.reshape(n, 3); px, py, pz = c[:, 0], c[:, 2], -c[:, 1]
    i, l = np.floor(px).astype(int).clip(0, W - 1), np.floor(pz).astype(int).clip(0, H - 1); wet = np.isin(chars, list(WET))[i, l]; g0 = np.array([[min(ground(x + a, z + b) for a in (-1, 0, 1) for b in (-1, 0, 1)) for z in range(H)] for x in range(W)], np.float32)[i, l]
    dead = (py < g0 - .6) | (py < Y0 + .3)
    import bmesh
    bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.faces[k] for k in np.nonzero(dead)[0]], context='FACES'); bm.to_mesh(me); bm.free()
    tri = sum(len(p.vertices) - 2 for p in me.polygons); m = o.modifiers.new('less', 'DECIMATE'); m.ratio = min(1., val('--tris', 90000) / tri); bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.modifier_apply(modifier='less')
    v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); p = np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1); nr = np.empty(len(v) * 3, np.float32); me.vertices.foreach_get('normal', nr); up = nr.reshape(-1, 3)[:, 2]

    # occlusion: how much rock stands round a point, near and far
    at = lambda a, q: a[tuple(np.clip(((q[:, k] - o0) / VOX + .5).astype(int), 0, a.shape[k] - 1) for k, o0 in enumerate((xs[0], ys[0], zs[0])))]
    n3 = np.stack([nr.reshape(-1, 3)[:, 0], up, -nr.reshape(-1, 3)[:, 1]], 1); full = occ
    near = np.mean([at(full, p + n3 * d + R.normal(0, d * .55, p.shape)) for d in (.25, .45, .8, 1.3) for _ in range(10)], 0); ao = np.clip(1.06 - near * 1.5, .12, 1)
    i, l = np.floor(p[:, 0]).astype(int).clip(0, W - 1), np.floor(p[:, 2]).astype(int).clip(0, H - 1); wat = np.array([[min([ground(a, b) for a in range(max(0, x - 1), min(W, x + 2)) for b in range(max(0, z - 1), min(H, z + 2)) if ROWS[b][a] in 'w|~'] or [-99]) for z in range(H)] for x in range(W)])[i, l]
    damp = np.clip(1 - (p[:, 1] - wat) / 1.1, 0, 1); spot = .5 + .5 * np.sin(p[:, 0] * 1.9 + 2 * np.sin(p[:, 2] * 1.3)) * np.sin(p[:, 2] * 1.7 + p[:, 1])
    moss = np.clip((up - .45) * 1.9, 0, 1) * np.clip(spot * 1.5 - .25, 0, 1) * (1 - damp * .8)
    col = np.array([.80, .84, .88])[None] * (1 - moss[:, None]) + np.array([.40, .52, .24])[None] * moss[:, None]; col = col * (ao * (1 - .45 * damp))[:, None]
    me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.concatenate([col, np.ones((len(col), 1))], 1).astype(np.float32).ravel())
    for q in me.polygons: q.use_smooth = True
    me.validate(); me.set_sharp_from_angle(angle=math.radians(38)); b = bpy.data.materials.new('crags'); me.materials.append(b)
    print('CRAGS', len(me.vertices), 'verts', sum(len(q.vertices) - 2 for q in me.polygons), 'tris', flush=True); OUT.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(OUT / 'crags.raw.glb'), use_selection=True, export_format='GLB', export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_texcoords=False, export_animations=False)


if __name__ == '__main__': main()
