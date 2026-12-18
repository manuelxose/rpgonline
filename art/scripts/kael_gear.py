"""Gate D for Kael: layered armour and clothing forged from the MPFB body.

Plates are shells cast from the body surface along rays around a bone axis (cylindrical) or a joint
(spherical): each ray finds the skin, the radius field is dilated and smoothed so the plate is a forged
surface over the muscle, never inside it, and the outline is cut in parameter space so the edges are
clean curves. Edges get a rolled rim (a round tube along the border) and rivets. Rigid plates are parented
to their bone; soft layers (gambeson, mail, gloves, boots) keep the body's skin weights.
"""
import math
import numpy as np
import bpy
import bmesh
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

FRONT = np.array([0., -1., 0.])  # the body faces -y; +x is his left


# ---------------------------------------------------------------- body access

class Body:
    def __init__(self, body, rig):
        self.obj, self.rig = body, rig
        mods = [m for m in body.modifiers if m.type == 'MASK']
        for m in mods:
            m.show_viewport = False
        dg = bpy.context.evaluated_depsgraph_get()
        me = body.evaluated_get(dg).to_mesh()
        mw = np.array(body.matrix_world)
        co = np.array([v.co for v in me.vertices])
        self.co = co @ mw[:3, :3].T + mw[:3, 3]
        self.faces = [tuple(p.vertices) for p in me.polygons]
        # The evaluated mesh keeps vertex order, so the deform weights index straight into it.
        W = np.zeros((len(body.vertex_groups), len(co)))
        for v in body.data.vertices:
            for e in v.groups:
                W[e.group, v.index] = e.weight
        self.W = W
        self.w = {g.name: W[g.index] for g in body.vertex_groups}
        body.evaluated_get(dg).to_mesh_clear()
        for m in mods:
            m.show_viewport = True
        self.helper = self.w['body'] < .5

    def bone(self, name):
        pb = self.rig.pose.bones[name]
        m = self.rig.matrix_world
        return np.array(m @ pb.head), np.array(m @ pb.tail)

    def bvh(self, groups=None, thresh=.4):
        """BVH over skin faces, optionally only where the summed weight of `groups` passes `thresh`."""
        keep = ~self.helper
        if groups:
            s = sum(self.w[g] for g in groups)
            keep &= s > thresh
        faces = [f for f in self.faces if all(keep[i] for i in f)]
        return BVHTree.FromPolygons([Vector(c) for c in self.co], faces)


# ---------------------------------------------------------------- shells

def _gauss1d(a, sigma, axis, wrap):
    if sigma <= 0:
        return a
    k = int(3 * sigma) + 1
    x = np.arange(-k, k + 1)
    g = np.exp(-x ** 2 / (2 * sigma ** 2)); g /= g.sum()
    pad = [(0, 0)] * a.ndim; pad[axis] = (k, k)
    p = np.pad(a, pad, mode='wrap' if wrap else 'edge')
    out = np.zeros_like(a)
    for i, gi in enumerate(g):
        out += gi * np.take(p, range(i, i + a.shape[axis]), axis=axis)
    return out


def _maxfilter(a, k, wrap_v):
    """Grey dilation over a (k*2+1)^2 window. Rows never wrap; columns wrap only on closed shells."""
    p = np.pad(a, ((k, k), (0, 0)), mode='edge')
    p = np.pad(p, ((0, 0), (k, k)), mode='wrap' if wrap_v else 'edge')
    out = a.copy()
    for di in range(2 * k + 1):
        for dj in range(2 * k + 1):
            out = np.maximum(out, p[di:di + a.shape[0], dj:dj + a.shape[1]])
    return out


def cast(bvh, origins, dirs, reach=.45):
    """Distance from each origin along its dir to the outermost skin hit (cast inwards from outside)."""
    n = origins.shape[:2]
    r = np.full(n, np.nan)
    for i in range(n[0]):
        for j in range(n[1]):
            o, d = origins[i, j], dirs[i, j]
            hit = bvh.ray_cast(Vector(o + d * reach), Vector(-d), reach)[0]
            if hit is not None:
                r[i, j] = np.linalg.norm(np.array(hit) - o)
    return r


def forge(r, offset, smooth=(2., 2.), dilate=1, wrap_v=False, fill=None):
    """Turn raw skin radii into a forged plate radius: fill misses, dilate, smooth, add the offset."""
    r = r.copy()
    miss = np.isnan(r)
    if miss.any():
        r[miss] = np.nanmean(r) if fill is None else fill
        for _ in range(30):  # diffuse known values into the holes
            s = (_gauss1d(r, 1.5, 0, False) + _gauss1d(r, 1.5, 1, wrap_v)) / 2
            r[miss] = s[miss]
    if dilate:
        r = _maxfilter(r, dilate, wrap_v)
    r = _gauss1d(_gauss1d(r, smooth[0], 0, False), smooth[1], 1, wrap_v)
    return r + offset


def grid_mesh(name, pts, wrap_v=False, mat=None, smooth=True):
    """Quad mesh from a (nu, nv, 3) grid of points."""
    nu, nv, _ = pts.shape
    verts = pts.reshape(-1, 3)
    faces = []
    vmax = nv if wrap_v else nv - 1
    for i in range(nu - 1):
        for j in range(vmax):
            j2 = (j + 1) % nv
            faces.append((i * nv + j, (i + 1) * nv + j, (i + 1) * nv + j2, i * nv + j2))
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.update()
    if smooth:
        me.shade_smooth()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if mat:
        me.materials.append(mat)
    return ob


def plate(ob, thickness=.0025, rim=.0025, mat_rim=None, subdiv=1, outward=True, bevel=True):
    """Give a grid shell thickness, rounded edges and, optionally, a rolled rim tube along its border."""
    sol = ob.modifiers.new('thick', 'SOLIDIFY')
    sol.thickness, sol.offset, sol.use_even_offset = thickness, -1 if outward else 1, bevel
    if bevel:  # even offset and bevel both throw spikes on the irregular skin-derived meshes
        bev = ob.modifiers.new('edge', 'BEVEL')
        bev.width, bev.segments, bev.limit_method = thickness * .45, 2, 'ANGLE'
    if subdiv:
        sd = ob.modifiers.new('smooth', 'SUBSURF')
        sd.levels = sd.render_levels = subdiv
    if rim:
        rim_tube(ob, rim, mat_rim)
    return ob


def _border_loops(me):
    bm = bmesh.new(); bm.from_mesh(me)
    edges = [e for e in bm.edges if e.is_boundary]
    nxt = {}
    for e in edges:
        a, b = e.verts
        nxt.setdefault(a.index, []).append(b.index)
        nxt.setdefault(b.index, []).append(a.index)
    co = [v.co.copy() for v in bm.verts]
    bm.free()
    loops, seen = [], set()
    for start in nxt:
        if start in seen:
            continue
        loop, prev, cur = [start], None, start
        seen.add(start)
        while True:
            cand = [n for n in nxt[cur] if n != prev and n not in seen]
            if not cand:
                break
            prev, cur = cur, cand[0]
            loop.append(cur); seen.add(cur)
        loops.append([co[i] for i in loop])
    return loops


def rim_tube(ob, radius, mat=None):
    """A round tube along every border loop of a shell: the rolled edge of a forged plate."""
    cu = bpy.data.curves.new(ob.name + '_rim', 'CURVE')
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution = '3D', radius, 3
    cu.use_fill_caps = True
    for loop in _border_loops(ob.data):
        if len(loop) < 3:
            continue
        # A uniform cubic B-spline of the border is the edge subsurf makes of the plate, so the tube stays on
        # the rounded corners instead of floating off them as a wire.
        sp = cu.splines.new('NURBS')
        sp.points.add(len(loop) - 1)
        for p, c in zip(sp.points, loop):
            p.co = (*c, 1)
        closed = (loop[0] - loop[-1]).length < (loop[0] - loop[1]).length * 2.5
        sp.use_cyclic_u = closed
        sp.order_u, sp.use_endpoint_u, sp.resolution_u = 4, not closed, 3
    rim = bpy.data.objects.new(ob.name + '_rim', cu)
    bpy.context.scene.collection.objects.link(rim)
    if mat or ob.data.materials:
        cu.materials.append(mat or ob.data.materials[0])
    rim.parent = ob
    return rim


def rivets(name, points, normals, radius=.0035, mat=None, parent=None):
    """Domed rivet heads at points, sitting on the surface along normals."""
    bm = bmesh.new()
    for p, n in zip(points, normals):
        n = Vector(n).normalized()
        m = Matrix.Translation(Vector(p)) @ n.to_track_quat('Z', 'Y').to_matrix().to_4x4() @ Matrix.Diagonal((1, 1, .55, 1))
        bmesh.ops.create_uvsphere(bm, u_segments=8, v_segments=5, radius=radius, matrix=m)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    me.shade_smooth()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if mat:
        me.materials.append(mat)
    if parent:
        ob.parent = parent
    return ob


def grid_normals(pts):
    du = np.gradient(pts, axis=0); dv = np.gradient(pts, axis=1)
    n = np.cross(du, dv)
    return n / (np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9)


# ---------------------------------------------------------------- frames

def frame(axis, up_hint):
    a = axis / np.linalg.norm(axis)
    u = up_hint - (up_hint @ a) * a
    u /= np.linalg.norm(u)
    return a, u, np.cross(a, u)


def cylinder(p0, p1, ref, t, th):
    """Origins and outward ray dirs on a cylinder around p0->p1. t in [0,1] along it, th radians from ref."""
    a, u, v = frame(p1 - p0, ref)
    T, TH = np.meshgrid(t, th, indexing='ij')
    org = p0[None, None] + T[..., None] * (p1 - p0)[None, None]
    d = np.cos(TH)[..., None] * u + np.sin(TH)[..., None] * v
    return org, d


def sphere(c, pole, ref, phi, psi):
    """Rays from c: phi is the angle from `pole`, psi the azimuth around it measured from `ref`."""
    a, u, v = frame(pole, ref)
    PH, PS = np.meshgrid(phi, psi, indexing='ij')
    d = (np.cos(PH)[..., None] * a + np.sin(PH)[..., None] * (np.cos(PS)[..., None] * u + np.sin(PS)[..., None] * v))
    return np.broadcast_to(c, d.shape).copy(), d


def bone_parent(ob, rig, bone):
    bpy.context.view_layer.update()   # matrix_world is stale right after setting location
    mw = ob.matrix_world.copy()
    ob.parent, ob.parent_type, ob.parent_bone = rig, 'BONE', bone
    ob.matrix_world = mw


def skin(ob, B, rig, k=4):
    """Soft layers follow the body: blend the deform weights of the k nearest skin vertices, add the armature."""
    from mathutils.kdtree import KDTree
    kd = KDTree(len(B.co))
    for i, c in enumerate(B.co):
        if not B.helper[i]:
            kd.insert(Vector(c), i)
    kd.balance()
    bones = {b.name for b in rig.data.bones}
    groups = {g.index: ob.vertex_groups.new(name=g.name) for g in B.obj.vertex_groups if g.name in bones}
    mw = ob.matrix_world
    for v in ob.data.vertices:
        near = kd.find_n(mw @ v.co, k)
        wsum = sum(1 / (d + 1e-4) for _, _, d in near)
        acc = {}
        for _, i, d in near:
            for gi in groups:
                w = B.W[gi, i]
                if w > 0:
                    acc[gi] = acc.get(gi, 0) + w / (d + 1e-4) / wsum
        for gi, w in acc.items():
            groups[gi].add([v.index], w, 'REPLACE')
    am = ob.modifiers.new('rig', 'ARMATURE'); am.object = rig
    ob.modifiers.move(len(ob.modifiers) - 1, 0)
    mw = ob.matrix_world.copy()
    ob.parent = rig
    ob.matrix_world = mw


def extract(name, body, keep, offset, cuts=(), smooth_iters=0, mat=None, bvh=None):
    """Copy the skin where `keep` (per vertex) holds, cut it with planes (point, normal: the normal side is
    removed), relax it `smooth_iters` times and push it out along its normals: gloves, boots, hose."""
    bm = bmesh.new()
    vmap = {}
    for i in np.where(keep & ~body.helper)[0]:
        vmap[i] = bm.verts.new(body.co[i])
    for f in body.faces:
        if all(i in vmap for i in f):
            try:
                bm.faces.new([vmap[i] for i in f])
            except ValueError:
                pass
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    for p, n in cuts:
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=Vector(p), plane_no=Vector(n), clear_outer=True)
    bm.normal_update()
    for v in bm.verts:
        v.co += v.normal * offset
    # Relax (merges toes into a boot, irons out skin detail), but never closer to the skin than `offset`:
    # plain smoothing shrinks the shell back inside the body.
    bvh = bvh or body.bvh()
    for k in range(smooth_iters):
        bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary], factor=.5,
                              use_axis_x=True, use_axis_y=True, use_axis_z=True)
        if k % 5 == 4 or k == smooth_iters - 1:
            _push_out(bm, bvh, offset)
    if not smooth_iters:
        _push_out(bm, bvh, offset)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    me.shade_smooth()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if mat:
        me.materials.append(mat)
    return ob


def _push_out(bm, bvh, offset):
    for v in bm.verts:
        p, n, _, _ = bvh.find_nearest(v.co)
        if p is not None and (v.co - p).dot(n) < offset:
            v.co = p + n * offset


def material(name, color, rough, metal=0., sheen=0.):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if sheen:
        b.inputs['Sheen Weight'].default_value = sheen
    return m


def mail_bump(mat, scale=380.):
    """Placeholder ring texture so mail reads as mail and not as a smooth sheet (real rings come in Gate E)."""
    nt = mat.node_tree
    bsdf = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    vor = nt.nodes.new('ShaderNodeTexVoronoi')
    vor.feature = 'DISTANCE_TO_EDGE'
    vor.inputs['Scale'].default_value = scale
    nt.links.new(tc.outputs['Object'], vor.inputs['Vector'])
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = .9
    bump.inputs['Distance'].default_value = .002
    nt.links.new(vor.outputs['Distance'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])


def spline(path, samples, closed=False):
    """Catmull-Rom through the control points, resampled evenly by length. Returns points and arc lengths."""
    path = np.asarray(path, float)
    P = list(path[-1:]) + list(path) + list(path[:2]) if closed else [path[0]] + list(path) + [path[-1]]
    pts = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = map(np.asarray, P[i - 1:i + 3])
        for t in np.linspace(0, 1, 20, endpoint=False):
            pts.append(.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    pts.append(P[-2] if closed else path[-1])
    pts = np.array(pts)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
    s = np.linspace(0, L[-1], samples, endpoint=not closed)
    return np.stack([np.interp(s, L, pts[:, k]) for k in range(3)], 1), s


def sweep(name, centres, X, Y, profiles, closed=False, cap=True, mat=None, smooth=True):
    """Loft rings along a path: ring i is centres[i] + profiles[i, :, 0] * X[i] + profiles[i, :, 1] * Y[i]."""
    profiles = np.asarray(profiles, float)
    n, m = profiles.shape[:2]
    V = centres[:, None] + profiles[..., :1] * X[:, None] + profiles[..., 1:] * Y[:, None]
    verts = [tuple(v) for v in V.reshape(-1, 3)]
    faces = []
    for i in range(n if closed else n - 1):
        i2 = (i + 1) % n
        faces += [(i * m + j, i * m + (j + 1) % m, i2 * m + (j + 1) % m, i2 * m + j) for j in range(m)]
    if cap and not closed:
        for i in (0, n - 1):
            c = len(verts); verts.append(tuple(V[i].mean(0)))
            faces += [(i * m + j, i * m + (j + 1) % m, c) for j in range(m)]
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    if smooth:
        me.shade_smooth()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if mat:
        me.materials.append(mat)
    return ob


def lathe(name, base, axis, ref, prof, segs=32, mat=None):
    """Turned part: prof is [(h, r)] along axis from base, rings of radius r."""
    a, u, v = frame(np.asarray(axis, float), np.asarray(ref, float))
    prof = np.asarray(prof, float)
    th = np.linspace(0, 2 * np.pi, segs, endpoint=False)
    circ = np.stack([np.cos(th), np.sin(th)], 1)
    n = len(prof)
    return sweep(name, np.asarray(base) + prof[:, :1] * a, np.repeat(u[None], n, 0), np.repeat(v[None], n, 0),
                 prof[:, 1, None, None] * circ[None], mat=mat)


def _circle(r, n):
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    return np.stack([np.cos(a) * r, np.sin(a) * r], 1)


def rod(name, a, b, r, ref, mat=None, n=8):
    """A straight round bar from a to b."""
    line = np.linspace(a, b, n)
    _, u, v = frame(np.asarray(b) - a, np.asarray(ref, float))
    return sweep(name, line, np.repeat(u[None], n, 0), np.repeat(v[None], n, 0), np.repeat(_circle(r, 10)[None], n, 0), mat=mat)


def buckle(name, c, t, n, half_w, half_h, wire=.0028, mat=None):
    """Frame buckle lying on a strap: a rounded rectangle of wire (half_w across, half_h along t) and its prong."""
    b = np.cross(t, n)
    ring = np.array([(1, 0), (1, .8), (.85, 1), (-.85, 1), (-1, .8), (-1, -.8), (-.85, -1), (.85, -1), (1, -.8)]) * [half_w, half_h]
    rp, _ = spline(c + ring[:, :1] * b + ring[:, 1:] * t, 64, closed=True)
    rT = np.roll(rp, -1, 0) - np.roll(rp, 1, 0); rT /= np.linalg.norm(rT, axis=1, keepdims=True)
    rX = np.repeat(n[None], len(rp), 0)
    frame_ob = sweep(name, rp, rX, np.cross(rT, rX), np.repeat(_circle(wire, 10)[None], len(rp), 0), closed=True, mat=mat)
    prong = rod(name + '_prong', c - t * half_h, c + t * half_h * 1.08 + n * wire * .7, wire * .6, n, mat)
    return [frame_ob, prong]


def box(name, centre, X, Y, Z, size, bevel=.01, mat=None):
    """Soft leather box: a cube on the frame X, Y, Z scaled to size, bevelled and smoothed."""
    M = Matrix(np.column_stack([np.append(np.asarray(X) * size[0], 0), np.append(np.asarray(Y) * size[1], 0),
                                np.append(np.asarray(Z) * size[2], 0), np.append(centre, 1)]).tolist())
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1., matrix=M)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    bv = ob.modifiers.new('round', 'BEVEL'); bv.width, bv.segments = bevel, 3
    ob.modifiers.new('smooth', 'SUBSURF').levels = 1
    me.shade_smooth()
    if mat:
        me.materials.append(mat)
    return ob


def bvh_of(obs):
    """One BVH over the evaluated (posed, modified) meshes of objects, in world space."""
    dg = bpy.context.evaluated_depsgraph_get()
    V, F = [], []
    for o in obs:
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        mw, off = o.matrix_world, len(V)
        V += [mw @ v.co for v in me.vertices]
        F += [[off + i for i in p.vertices] for p in me.polygons]
        ev.to_mesh_clear()
    return BVHTree.FromPolygons(V, F)


def wrap_path(ctrl, bvhs, gap, centre, samples=200, iters=8, closed=True):
    """A strap path lying on the outermost surface: spline the control points, then alternately snap each
    sample to the nearest surface (pushed out by gap along its outward normal) and relax along the path."""
    C, _ = spline(ctrl, samples, closed)
    for it in range(iters):
        N = np.zeros_like(C)
        for k, p in enumerate(C):
            hits = [h for h in (b.find_nearest(Vector(p)) for b in bvhs) if h[0] is not None]
            loc, n = min(((np.array(h[0]), np.array(h[1])) for h in hits), key=lambda h: np.linalg.norm(h[0] - p))
            out = p - centre(p)
            n = n if n @ out >= 0 else -n
            C[k], N[k] = loc + n * gap, n
        if it < iters - 1:
            for _ in range(4):
                C = (np.roll(C, 1, 0) + 2 * C + np.roll(C, -1, 0)) / 4 if closed else C
    T = np.roll(C, -1, 0) - np.roll(C, 1, 0); T /= np.linalg.norm(T, axis=1, keepdims=True)
    N = N - (N * T).sum(1, keepdims=True) * T
    N = np.stack([_gauss1d(N[:, k], 2, 0, True) for k in range(3)], 1)
    N /= np.linalg.norm(N, axis=1, keepdims=True)
    return C, T, N


def strap(name, C, T, N, width, thick, closed=True, mat=None):
    """Flat leather strap along a framed path: a rounded rectangle section, width across, thick along N."""
    Bn = np.cross(T, N)
    a = np.linspace(0, 2 * np.pi, 16, endpoint=False)
    sec = np.stack([np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .25 * width / 2,
                    np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .25 * thick / 2], 1)
    return sweep(name, C, Bn, N, np.repeat(sec[None], len(C), 0), closed=closed, mat=mat)


def tube(path, n_ring, bvh, offset, ref=(0, -1, 0), reach=.25, smooth=(2, 3), samples=60, taper_end=0., taper_start=0.):
    """A shell around a curved path (boots: down the shin and forward along the foot). Frames are carried
    along the path by parallel transport, so the rays turn smoothly round the bend."""
    C, s = spline(path, samples)
    T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
    u = np.array(ref, float); u -= (u @ T[0]) * T[0]; u /= np.linalg.norm(u)
    U = [u]
    for k in range(1, samples):
        u = U[-1] - (U[-1] @ T[k]) * T[k]; u /= np.linalg.norm(u); U.append(u)
    U = np.array(U); V = np.cross(T, U)
    th = np.linspace(0, 2 * np.pi, n_ring, endpoint=False)
    d = np.cos(th)[None, :, None] * U[:, None] + np.sin(th)[None, :, None] * V[:, None]
    org = np.broadcast_to(C[:, None], d.shape).copy()
    r = cast(bvh, org, d, reach)
    R = forge(r, offset, smooth=smooth, dilate=1, wrap_v=True)
    if taper_end:  # round the end off (toe cap) instead of leaving an open tube
        x = np.clip((s - (s[-1] - taper_end)) / taper_end, 0, 1)
        R *= np.sqrt(1 - x ** 2 * .96)[:, None]
    if taper_start:  # heel cap
        x = np.clip((taper_start - s) / taper_start, 0, 1)
        R *= np.sqrt(1 - x ** 2 * .96)[:, None]
    return org + d * R[..., None]


def drape(P, pinned, collide, rest_P=None, steps=400, iters=20, slack=.05, seed=3):
    """Position-based cloth on a (nv, nu, 3) grid hanging from pinned rows, v running down the sheet.

    Blender cloth blew up against the armour collider, so this drapes in numpy instead. collide(points)
    returns them pushed clear of the body. rest_P is the unstretched shape (default P); slack adds width towards the hem so the wool folds."""
    nv, nu, _ = P.shape
    X = P.reshape(-1, 3).copy()
    X0 = X.copy()
    idx = np.arange(nv * nu).reshape(nv, nu)
    pairs, stiff = [], []
    for (a, b, k) in [(idx[:, :-1], idx[:, 1:], 1.), (idx[:-1], idx[1:], 1.), (idx[:-1, :-1], idx[1:, 1:], .6),
                      (idx[:-1, 1:], idx[1:, :-1], .6), (idx[:, :-2], idx[:, 2:], .25), (idx[:-2], idx[2:], .25)]:
        pairs.append(np.stack([a.ravel(), b.ravel()], 1)); stiff.append(np.full(a.size, k))
    E, K = np.concatenate(pairs), np.concatenate(stiff)
    R = (P if rest_P is None else rest_P).reshape(-1, 3)
    rest = np.linalg.norm(R[E[:, 1]] - R[E[:, 0]], axis=1)
    v_of = (E[:, 0] // nu) / (nv - 1)
    horiz = np.abs(R[E[:, 1], 2] - R[E[:, 0], 2]) < .5 * rest
    rest = rest * np.where(horiz, 1 + slack * v_of, 1.)
    pin = pinned.ravel()
    # Long-range attachments: no point may hang farther from the top of its column than the cloth length
    # down that column. Plain springs alone let wool stretch to the floor under gravity.
    seg = np.linalg.norm(np.diff(R.reshape(nv, nu, 3), axis=0), axis=2)
    reach = np.vstack([np.zeros((1, nu)), np.cumsum(seg, 0)]).ravel() * 1.01
    anchor = np.repeat(idx[:1], nv, 0).ravel()
    rng = np.random.default_rng(seed)
    X[~pin] += rng.normal(0, .002, (int((~pin).sum()), 3))
    prev = X.copy()
    g = np.array([0, 0, -9.81]) * (1 / 120) ** 2
    cnt = np.bincount(E.ravel(), minlength=len(X)).astype(float)[:, None]
    for step in range(steps):
        damp = .97 if step < steps * .8 else .85
        X, prev = X + (X - prev) * damp + g, X
        for _ in range(iters):
            d = X[E[:, 1]] - X[E[:, 0]]
            L = np.linalg.norm(d, axis=1)
            c = (((L - rest) / np.maximum(L, 1e-9)) * K * .5)[:, None] * d
            acc = np.zeros_like(X)
            np.add.at(acc, E[:, 0], c)
            np.add.at(acc, E[:, 1], -c)
            X += 1.6 * acc / cnt
            X[pin] = X0[pin]
            a = X - X0[anchor]
            la = np.linalg.norm(a, axis=1)
            over = la > reach
            X[over] = X0[anchor][over] + a[over] * (reach[over] / la[over])[:, None]
            X = collide(X)
    assert np.isfinite(X).all() and np.abs(X).max() < 3, 'drape diverged'
    return X.reshape(nv, nu, 3)
