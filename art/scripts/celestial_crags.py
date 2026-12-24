"""The mesh of the rock of El asedio de la Torre Celestial (celestial_rock.py), wet where its river runs (celestial_river.py).

    python -B art/scripts/celestial_rock.py && python -B art/scripts/celestial_river.py
    pnpm blender art/scripts/celestial_crags.py [--tris 170000] [--preview]
    node tools/optimize-glb.mjs test-results/castle/crags.raw.glb apps/web/public/assets/models/environment/celestial_crags.glb --webp

Vertex colour: occlusion, damp and moss; the stone itself is laid by the runtime from three sides (rockSurface in fortress.ts). Drawn by
modelled-castle.ts.
"""
import math
import sys
from pathlib import Path

import bpy
import bmesh
import numpy as np
import openvdb

OUT = Path(__file__).resolve().parents[2] / 'test-results/castle'
VOX, X0, Y0, Z0 = .08, -1.5, -5., -5.                # as in celestial_rock.py
XA, ZA = 9.5, -3.6                                   # as in celestial_river.py
arg = sys.argv[1:]
val = lambda k, d: type(d)(arg[arg.index(k) + 1]) if k in arg else d
R = np.random.default_rng(7)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True); d = np.load(OUT / 'rock.npy'); full = np.clip(.5 - d / VOX, 0, 1)
    g = openvdb.FloatGrid(); g.copyFromArray(np.ascontiguousarray(np.clip(d, -.25, .25), np.float32), tolerance=0); pts, tris, quads = g.convertToPolygons(isovalue=0., adaptivity=.12); print('SURFACE', len(pts), len(tris) + len(quads), flush=True)
    pts = (pts + .5) * VOX + np.array([X0, Y0, Z0]); q = np.concatenate([quads, np.c_[tris, tris[:, 2]]]) if len(tris) else quads
    # out goes what nobody can see: whatever has solid rock, land or the volume's own floor before it
    c = pts[q].mean(1)
    at = lambda a, p: a[tuple(np.clip(((p[:, k] - o) / VOX).astype(int), 0, a.shape[k] - 1) for k, o in enumerate((X0, Y0, Z0)))]
    under = np.load(OUT / 'rock-under.npy'); i, l = (((c[:, k] - o) / VOX).astype(int).clip(0, under.shape[a] - 1) for a, (k, o) in enumerate(((0, X0), (2, Z0)))); keep = c[:, 1] > np.maximum(under[i, l], Y0 + .3)
    q = q[keep]; used, q = np.unique(q, return_inverse=True); q = q.reshape(-1, 4); pts = pts[used]
    me = bpy.data.meshes.new('crags'); me.from_pydata(np.stack([pts[:, 0], -pts[:, 2], pts[:, 1]], 1).tolist(), [], [tuple(dict.fromkeys(f)) for f in q.tolist()]); me.validate(); o = bpy.data.objects.new('crags', me); bpy.context.scene.collection.objects.link(o)
    tri = sum(len(p.vertices) - 2 for p in me.polygons); m = o.modifiers.new('less', 'DECIMATE'); m.ratio = min(1., val('--tris', 170000) / tri); bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.modifier_apply(modifier='less')
    v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); p = np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1); nr = np.empty(len(v) * 3, np.float32); me.vertices.foreach_get('normal', nr); nr = nr.reshape(-1, 3); n3 = np.stack([nr[:, 0], nr[:, 2], -nr[:, 1]], 1); up = n3[:, 1]

    # occlusion: how much rock stands round a point, near and far; an arris is worn pale, a crack holds the dark
    near = lambda ds, k: np.mean([at(full, p + n3 * e + R.normal(0, e * .55, p.shape)) for e in ds for _ in range(k)], 0)
    close, wide = near((.12, .22, .35), 8), near((.6, 1.1, 1.9), 10); ao = np.clip(1.12 - close * 1.25, .2, 1) * np.clip(1.08 - wide * 1.35, .22, 1); arris = np.clip((.34 - close) * 3.5, 0, 1)
    wet = np.load(OUT / 'wet.npy'); lv, dp = wet; i, l = ((p[:, 0] - XA) / VOX).astype(int), ((p[:, 2] - ZA) / VOX).astype(int); within = (i >= 0) & (l >= 0) & (i < lv.shape[0]) & (l < lv.shape[1]); damp = np.zeros(len(p))
    for _ in range(26):                              # splashed as far as the water throws it, more below than above
        a, b = (R.normal(0, 5, len(p))).astype(int), (R.normal(0, 5, len(p))).astype(int); h = np.where(within, lv[np.clip(i + a, 0, lv.shape[0] - 1), np.clip(l + b, 0, lv.shape[1] - 1)], -99); damp += np.where(h > -50, np.clip(1.15 - np.maximum(0, p[:, 1] - h) / .8 - np.maximum(0, h - p[:, 1]) * .05, 0, 1), 0)
    damp = np.clip(damp / 26 * 1.7, 0, 1)
    spot = .5 + .5 * np.sin(p[:, 0] * 1.1 + 2 * np.sin(p[:, 2] * .8)) * np.sin(p[:, 2] * 1.2 + p[:, 1] * .7); moss = np.clip((up - .35) * 1.7, 0, 1) * np.clip(spot * 1.9 - .45 + .5 * (wide > .22), 0, 1) * (1 - damp * .75)
    col = np.array([.74, .79, .84])[None] * (1 + .35 * arris[:, None]); col = col * (1 - moss[:, None]) + np.array([.36, .47, .20])[None] * moss[:, None]; col = np.clip(col * (ao * (1 - .55 * damp))[:, None], 0, 1)
    me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.concatenate([col, 1 - damp[:, None]], 1).astype(np.float32).ravel())   # alpha: how dry
    for f in me.polygons: f.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(34)); me.materials.append(bpy.data.materials.new('crags'))
    print('CRAGS', len(me.vertices), 'verts', sum(len(f.vertices) - 2 for f in me.polygons), 'tris', flush=True)
    bpy.ops.export_scene.gltf(filepath=str(OUT / 'crags.raw.glb'), use_selection=True, export_format='GLB', export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_texcoords=False, export_animations=False)


if __name__ == '__main__': main()
