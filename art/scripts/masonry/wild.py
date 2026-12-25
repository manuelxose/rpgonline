"""What was there before the masons and what came after them: crags of the living rock the halls were cut in, and ivy.

Imported by pieces.py, which registers these in the same KIT.
"""
import math

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Vector, noise

from pieces import piece


def crag(p, seed, size=(1.5, 1.1, 1.5)):
    """Split slabs grown into one another along a common dip, weathered, then brought down to a light mesh."""
    r = np.random.default_rng(seed)
    dip = Euler((0.35, 0.42, r.uniform(0, 6)), 'XYZ').to_matrix()
    bm = bmesh.new()
    for i in range(9):
        at = Vector(r.normal(0, (0.3, 0.26, 0.12)) * np.array(size)); half = np.array(size) * (r.uniform(0.22, 0.42), r.uniform(0.2, 0.4), r.uniform(0.12, 0.4))
        vs = [bm.verts.new(at + dip @ Vector(np.sign(r.normal(size=3)) * half * r.uniform(0.62, 1.0, 3))) for _ in range(16)]
        got = bmesh.ops.convex_hull(bm, input=vs)
        bmesh.ops.delete(bm, geom=[g for g in got['geom_interior'] if isinstance(g, bmesh.types.BMVert)], context='VERTS')
    me = bpy.data.meshes.new(p.name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(p.name, me); bpy.context.scene.collection.objects.link(ob)
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    m = ob.modifiers.new('r', 'REMESH'); m.mode, m.voxel_size = 'VOXEL', 0.04
    bpy.ops.object.modifier_apply(modifier='r')
    me = ob.data
    n = len(me.vertices); co, no = np.empty(n * 3, np.float32), np.empty(n * 3, np.float32)
    me.vertices.foreach_get('co', co); me.vertices.foreach_get('normal', no); co, no = co.reshape(-1, 3), no.reshape(-1, 3)
    inv = np.array(dip.inverted())
    bed = co @ inv.T  # along the dip the rock splits in ledges
    h = np.array([noise.fractal(Vector(b * (1.6, 1.6, 6.0)) + Vector((seed * 7.0, 0, 0)), 1.0, 2.0, 4) * 0.055 + noise.noise(Vector(b * (7, 7, 17))) * 0.014 for b in bed])
    co = co + no * h[:, None]
    me.vertices.foreach_set('co', co.ravel()); me.update()
    m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, 2600 / max(1, len(me.polygons) * 2))
    bpy.ops.object.modifier_apply(modifier='d')
    me = ob.data; me.set_sharp_from_angle(angle=math.radians(75)); me.calc_loop_triangles()
    vn = np.array([v.normal[:] for v in me.vertices]); vc = np.array([v.co[:] for v in me.vertices])
    around = [[] for _ in vc]
    for e in me.edges: a, b = e.vertices; around[a].append(b); around[b].append(a)
    bulge = np.array([np.dot(vc[i] - vc[a].mean(0), vn[i]) if a else 0 for i, a in enumerate(around)])  # arrises are pale, clefts dark
    shade = np.clip(0.78 + bulge * 7, 0.3, 1.35) * np.clip(0.72 + vc[:, 2] * 0.3 + vn[:, 2] * 0.14, 0.35, 1.2)
    pos, nrm, uv, col = [], [], [], []
    for t in me.loop_triangles:
        ax = int(np.argmax(np.abs(t.normal[:]))); u, v = [(1, 2), (0, 2), (0, 1)][ax]
        for li, vi in zip(t.loops, t.vertices):
            q = vc[vi]; pos.append(q); nrm.append(me.corner_normals[li].vector[:]); uv.append((q[u] / 5 + seed * 0.3, q[v] / 5)); col.append(shade[vi] * np.array((1.0, 1.0, 1.02)) * 1.7)
    p.add('rock', pos, nrm, uv, np.arange(len(pos)).reshape(-1, 3), col)
    bpy.data.objects.remove(ob)


@piece
def crag_a(p): crag(p, 3)


@piece
def crag_b(p): crag(p, 8, (1.9, 1.3, 0.9))


@piece
def crag_c(p): crag(p, 14, (1.0, 1.0, 2.1))


def ivy(p, strands, longest, leaf_tint=(0.13, 0.20, 0.055), turn=1.0):
    """Hung from the coping of a retaining wall (y = +0.5, z = 0 its top): stems, and leaves that turn to the light."""
    r = p.rnd; face = 0.36
    pos, nrm, tri, col = [], [], [], []
    lobes = ((0, 0, 0), (0.02, 0.40, 0.10), (0.34, 0.52, 0.13), (0.46, 0.25, 0.06), (1, 0, -0.04), (0.46, -0.25, 0.06), (0.34, -0.52, 0.13), (0.02, -0.40, 0.10))  # along, across, out of the leaf
    def leaf(c, down, side, out, s, tint):
        rim = [c + (down * a + side * b + out * h) * s for a, b, h in lobes]
        for flip in (False, True):
            b = len(pos); pos.extend([c + down * s * 0.36, *rim]); nrm.extend([out if not flip else -out * 0.6 + np.array((0, 0, 0.8))] * 9)
            col.extend([tint * 1.3, tint * 0.75] + [tint * k for k in (0.95, 1.05, 0.85, 1.15, 0.85, 1.05, 0.95)])
            f = [(b, b + 1 + k, b + 1 + (k + 1) % 8) for k in range(8)]; tri.extend([t[::-1] for t in f] if flip else f)
    for x0 in np.linspace(-0.92, 0.92, strands) + r.normal(0, 0.05, strands):
        long = longest * r.uniform(0.25, 1.0) * (1 - 0.35 * abs(x0)); x, z, y = x0, 0.1, face + 0.16
        while z > -long:
            y = max(face - 0.02 - 0.05 * r.random(), y - 0.09) if z < 0.06 else y - 0.03
            nx, nz = x + r.normal(0, 0.03), z - 0.07
            w = 0.008; b = len(pos); s = np.array((0.09, 0.065, 0.04)) * 1.4
            pos.extend([np.array(v) for v in ((x - w, y, z), (x + w, y, z), (nx + w, y, nz), (nx - w, y, nz))]); nrm.extend([np.array((0, -1.0, 0))] * 4); col.extend([s] * 4); tri.extend([(b, b + 1, b + 2)[::-1], (b, b + 2, b + 3)[::-1]])
            x, z = nx, nz
            for _ in range(r.integers(1, 3)):
                a = r.uniform(-1.1, 1.1); down = np.array((math.sin(a), -0.25, -math.cos(a))); down /= np.linalg.norm(down)
                out = np.array((r.normal(0, 0.35), -1.0, r.uniform(0.1, 0.9))); out -= down * np.dot(out, down); out /= np.linalg.norm(out)
                tint = np.array(leaf_tint) * r.uniform(0.55, 1.5) * (1, r.uniform(0.85, 1.1) ** turn, r.uniform(0.7, 1.2))
                leaf(np.array((x + r.normal(0, 0.035), y - 0.015 - r.random() * 0.03, z)), down, np.cross(down, out), out, r.uniform(0.07, 0.125), tint)
    p.add('plain', pos, nrm, np.zeros((len(pos), 2)), tri, col)


@piece
def ivy_a(p): ivy(p, 10, 1.7)


@piece
def ivy_b(p): ivy(p, 6, 2.6)


CRIMSON_LEAF = (0.23, 0.030, 0.026)


@piece
def creeper_a(p): ivy(p, 15, 1.7, CRIMSON_LEAF, 6)


@piece
def creeper_b(p): ivy(p, 9, 2.6, CRIMSON_LEAF, 6)
