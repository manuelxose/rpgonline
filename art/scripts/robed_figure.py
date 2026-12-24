"""Robed people of the Hollow on an anatomical MPFB base: the ashen cultist and Morvane the Harvester.

    pnpm blender art/scripts/robed_figure.py -- <cultist|morvane> [--fast]     # then: pnpm blender art/scripts/hero_rig.py -- <name>

The body is MPFB (mesh and skins CC0). Gown, sleeves, hood and mantle are draped by Blender's cloth solver over that body, never
modelled fold by fold; the cultist's bone mask is his own face pulled into a beak. Everything is baked to one texture set on a light
mesh. What each carries, and Morvane's crown and hair of roots, are living wood and are added in the game (cast-figure.ts).
Outputs: art/blender/<name>/<name>_robes.blend, docs/art/<name>/<name>-mpfb.glb and clay and painted views beside it.
"""
import bpy, bmesh, sys, os, json, math, numpy as np, addon_utils
from mathutils import Vector, Matrix, noise

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
argv = sys.argv[sys.argv.index('--') + 1:]
NAME, FAST = argv[0], '--fast' in argv
OUT = os.path.join(ROOT, 'docs/art', NAME); os.makedirs(OUT, exist_ok=True)
WOMAN = NAME == 'morvane'
MACROS = {'gender': 0., 'age': .72, 'muscle': .42, 'weight': .3, 'proportions': .75, 'height': .72, 'cupsize': .4, 'firmness': .45} if WOMAN else \
         {'gender': 1., 'age': .6, 'muscle': .45, 'weight': .38, 'proportions': .6, 'height': .55, 'cupsize': .5, 'firmness': .5}
TARGETS = {'head-age-incr': .35, 'l-cheek-volume-decr': .6, 'r-cheek-volume-decr': .6, 'l-cheek-bones-incr': .7, 'r-cheek-bones-incr': .7, 'head-fat-decr': .5, 'nose-scale-horiz-decr': .3} if WOMAN else {}

bpy.ops.wm.read_factory_settings(use_empty=True)
addon_utils.enable('bl_ext.blender_org.mpfb', default_set=True)
from bl_ext.blender_org.mpfb.services.humanservice import HumanService
from bl_ext.blender_org.mpfb.services.targetservice import TargetService
from bl_ext.blender_org.mpfb.services.locationservice import LocationService
scene = bpy.context.scene
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))


def only(o):
    for x in bpy.context.scene.objects: x.select_set(x == o)
    bpy.context.view_layer.objects.active = o
def verts(o): co = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', co); return co.reshape(-1, 3)
def put(o, co): o.data.vertices.foreach_set('co', np.asarray(co).reshape(-1)); o.data.update()
def group(o, name, w):
    g = o.vertex_groups.get(name) or o.vertex_groups.new(name=name); R = np.round(w, 2)
    for v in np.unique(R):
        if v > 0: g.add(np.flatnonzero(R == v).tolist(), float(v), 'REPLACE')
def attribute(o, name, w):
    a = o.data.attributes.new(name, 'FLOAT', 'POINT'); a.data.foreach_set('value', np.asarray(w, np.float32))
def mesh(name, co, faces):
    m = bpy.data.meshes.new(name); m.from_pydata(np.asarray(co).tolist(), [], faces); m.update(); o = bpy.data.objects.new(name, m); scene.collection.objects.link(o); m.shade_smooth(); return o


# ---------------------------------------------------------------- body, arms let down
def body():
    human = HumanService.create_human(macro_detail_dict={**MACROS, 'race': {'caucasian': 1., 'asian': 0., 'african': 0.}})
    known = []
    for k, v in TARGETS.items():
        try: TargetService.bulk_load_targets(human, [{'target': k, 'value': v}]); known.append(k)
        except Exception as e: print('TARGET missing', k, str(e)[:80])
    if WOMAN:
        skin = os.path.join(LocationService.get_user_data('skins'), 'old_caucasian_female', 'old_caucasian_female.mhmat')
        print('SKIN file', os.path.exists(skin))
        HumanService.set_character_skin(skin, human, skin_type='GAMEENGINE')
    HumanService.add_builtin_rig(human, 'game_engine'); rig = human.parent
    def aim(bone, d):
        p = rig.pose.bones[bone]; bpy.context.view_layer.update(); M = p.matrix.copy(); y = M.to_3x3().col[1].normalized()
        q = y.rotation_difference(Vector(d).normalized()); R = (q.to_matrix() @ M.to_3x3()).to_4x4(); R.translation = M.translation; p.matrix = R; bpy.context.view_layer.update()
    for s, k in (('l', 1), ('r', -1)):
        aim('upperarm_' + s, (k * .3, .02, -1)); aim('lowerarm_' + s, (k * .2, -.2, -1)); aim('hand_' + s, (k * .1, -.16, -1))
        for f in ('index', 'middle', 'ring', 'pinky'):
            for n in (1, 2, 3):
                b = rig.pose.bones[f'{f}_0{n}_{s}']; b.rotation_mode = 'XYZ'; b.rotation_euler.x = math.radians(16)
    bpy.context.view_layer.update()
    J = {b.name: np.array(rig.matrix_world @ b.head) for b in rig.pose.bones}; J['tip_l'], J['tip_r'] = (np.array(rig.matrix_world @ rig.pose.bones['middle_03_' + s].tail) for s in 'lr')
    for m in list(human.modifiers):
        if m.type == 'MASK': human.modifiers.remove(m)
    # shape keys and pose become the mesh
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(human.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    o = bpy.data.objects.new(NAME + '_body', me); scene.collection.objects.link(o)
    names = [g.name for g in human.vertex_groups]
    for n in names: o.vertex_groups.new(name=n)
    bpy.data.objects.remove(human); bpy.data.objects.remove(rig)
    ids = {n: np.array([v.index for v in me.vertices if any(g.group == i and g.weight > 0 for g in v.groups)]) for i, n in enumerate(names) if n in ('body', 'helper-tights', 'helper-l-eye', 'helper-r-eye')}
    return o, ids, J


def part(src, ids, name):
    """A copy of some of the vertices of `src` and the faces between them."""
    o = src.copy(); o.data = src.data.copy(); o.name = name; scene.collection.objects.link(o); keep = np.zeros(len(o.data.vertices), bool); keep[ids] = True
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not keep[v.index]], context='VERTS'); bm.to_mesh(o.data); bm.free(); o.vertex_groups.clear(); return o


# ---------------------------------------------------------------- cloth
def drape(o, frames, pin=None, stiff=8., heavy=.35, shrink=0., pinned=1., self_hit=False):
    m = o.modifiers.new('cloth', 'CLOTH'); s, c = m.settings, m.collision_settings
    s.quality = 8; s.mass = heavy; s.tension_stiffness = s.compression_stiffness = 18; s.shear_stiffness = 8; s.bending_stiffness = stiff * .06; s.air_damping = 1.5; s.shrink_min = shrink
    if pin: s.vertex_group_mass = pin; s.pin_stiffness = pinned
    c.use_collision = True; c.distance_min = .007; c.collision_quality = 4; c.use_self_collision = self_hit; c.self_distance_min = .006
    m.point_cache.frame_start, m.point_cache.frame_end = 1, frames
    for f in range(1, frames + 1): scene.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    o.modifiers.clear(); o.data = me; scene.frame_set(1); me.shade_smooth()
def solid(o, off=.004):
    m = o.modifiers.new('hit', 'COLLISION'); o.collision.thickness_outer = off; o.collision.thickness_inner = .02; o.collision.cloth_friction = 12; o.collision.use_culling = not WOMAN  # her cape hangs outside the skirt it would be sucked into; the hood starts inside the shoulders and must be pushed out


def loft(name, rows, n, ring, gap=None):
    """`rows` rings of `n` points; ring(v, a) → xyz with a = 0 at the front, + to the figure's left. gap(v): half the angle left open there."""
    V = np.linspace(0, 1, rows); turn = 2 * math.pi
    AN = np.array([[(i / n) * turn if gap is None else gap(v) + (turn - 2 * gap(v)) * i / (n - 1) for i in range(n)] for v in V])
    fs = [(j * n + i, j * n + (i + 1) % n, j * n + (i + 1) % n + n, j * n + i + n) for j in range(rows - 1) for i in range(n if gap is None else n - 1)]
    return mesh(name, np.array([ring(v, a) for v, row in zip(V, AN) for a in row]), fs), np.repeat(V, n), AN.reshape(-1)


def gown(b, ids, J):
    """Bodice and sleeves from the body's own offset layer; skirt gathered at the waist; both fall on the body."""
    co = verts(b); waist = J['spine_01'][2] + .02; top = J['neck_01'][2]; T = part(b, ids['helper-tights'], 'bodice')
    c = verts(T); arm = np.zeros(len(c)); s_ = np.zeros(len(c))
    for s in 'lr':
        A, E, W = J['upperarm_' + s], J['lowerarm_' + s], J['hand_' + s]; L1, L2 = np.linalg.norm(E - A), np.linalg.norm(W - E); k = 1 if s == 'l' else -1
        for P, Q, o0, L in ((A, E, 0, L1), (E, W, L1, L2)):
            d = (Q - P) / L; u = (c - P) @ d; mid = P + np.outer(u, d); r = np.linalg.norm(c - mid, axis=1); m = (u > 0) & (u < L + .08) & (r < .11) & (c[:, 0] * k > abs(A[0]) * .93)
            arm[m] = 1; s_[m] = (o0 + u[m]) / (L1 + L2)
    neck = J['neck_01'] ; bare = (c[:, 2] > neck[2] - .035 - .11 * smooth(.02, -.09, c[:, 1] - neck[1]) * smooth(.13, .03, np.abs(c[:, 0]))) & (arm == 0) if WOMAN else np.zeros(len(c), bool)
    stay = ((arm > 0) | (c[:, 2] >= waist - .06)) & ~bare; bm = bmesh.new(); bm.from_mesh(T.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not stay[v.index]], context='VERTS'); keep = np.flatnonzero(stay)
    if WOMAN: trim(bm, lambda p: p.z > neck[2] - .2 and abs(p.x) < .16, 14)
    bm.to_mesh(T.data); bm.free(); c, arm, s_ = verts(T), arm[keep], s_[keep]
    attribute(T, 'slv', np.where(arm > 0, s_, 0)); only(T); m = T.modifiers.new('s', 'SUBSURF'); m.levels = 1 if FAST else 2; bpy.ops.object.modifier_apply(modifier='s')
    c = verts(T); sl = np.empty(len(c), np.float32); T.data.attributes['slv'].data.foreach_get('value', sl); n = np.empty(len(c) * 3); T.data.vertices.foreach_get('normal', n); n = n.reshape(-1, 3)
    wide = .012 + (.06 if WOMAN else .085) * smooth(.45, 1.02, sl); c = c + n * wide[:, None]; c[:, 2] -= smooth(.55, 1.05, sl) * (.05 if WOMAN else .07) * (n[:, 2] < .1); c[:, 1] += smooth(.55, 1., sl) * .03
    put(T, c); pin = np.clip(1 - sl * 4, 0, 1) * np.maximum(smooth(top - (.2 if WOMAN else .1), top - (.12 if WOMAN else .02), c[:, 2]), 1 - smooth(waist, waist + .06, c[:, 2])); group(T, 'pin', np.maximum(pin, .02 * (sl < .1)))
    attribute(T, 'hem', smooth(.86, .97, sl)); attribute(T, 'low', np.zeros(len(c))); drape(T, 14 if FAST else 34, 'pin')
    # skirt: more cloth than hips
    hip = co[ids['body']]; at = lambda z: hip[(abs(hip[:, 2] - z) < .02) & (abs(hip[:, 0]) < .3)]
    w = at(waist); cx, cy, rx, ry = 0, (w[:, 1].max() + w[:, 1].min()) / 2, np.ptp(w[(abs(w[:, 0]) < .19)][:, 0]) / 2 + .018, np.ptp(w[:, 1]) / 2 + .02; rnd = np.random.default_rng(3); ph = rnd.uniform(0, 6.28, 5); trail = .13 if WOMAN else .03
    def ring(v, a):
        z = waist + .03 - v * (waist + .03 - .012); g = v ** .8; pl = .022 * math.sin(11 * a + ph[0] + math.sin(3 * a + ph[1])) + .014 * math.sin(19 * a + ph[2])
        R = 1 + g * (1.05 if WOMAN else .8); return (cx + math.sin(a) * (rx * R + pl * (.35 + g * 1.9)), cy - math.cos(a) * (ry * R * (1 + .12 * g) + pl * (.35 + g * 1.9)) + trail * max(0, -math.cos(a)) * v ** 3, z)
    S, v, a = loft('skirt', 34 if FAST else 78, 90 if FAST else 200, ring); group(S, 'pin', np.maximum(1 - smooth(.0, .04, v), 0)); attribute(S, 'hem', smooth(.93, .99, v)); attribute(S, 'low', v); attribute(S, 'slv', np.zeros(len(v)))
    drape(S, 24 if FAST else 60, 'pin', stiff=6.)
    if WOMAN: fray(S, .88)
    # girdle: a twisted sash that hides the seam
    def sash(v, a): t = v * 2 * math.pi; z = waist + .012 + .008 * math.sin(a * 2 + 1); r = (.03 if WOMAN else .017) + .004 * math.sin(a * (9 if WOMAN else 18) + t * 2); return (math.sin(a) * (rx + (.022 if WOMAN else .036) + r * .5 * math.cos(t)), cy - math.cos(a) * (ry + (.022 if WOMAN else .036) + r * .5 * math.cos(t)), z + r * (1.25 if WOMAN else 1.7) * math.sin(t))
    G, v, a = loft('sash', 9, 144, sash)
    for n, k in (('hem', 0), ('low', 0), ('slv', 0)): attribute(G, n, np.full(len(v), k))
    return [T, S], G


def trim(bm, where, times):
    """Rounds the steps a cut leaves: the open edge follows the mean of its neighbours."""
    for _ in range(times):
        new = {v: (v.co + sum((e.other_vert(v).co for e in v.link_edges if e.is_boundary), Vector()) / 2) / 2 for v in bm.verts if where(v.co) and sum(e.is_boundary for e in v.link_edges) == 2}
        for v, p in new.items(): v.co = p


def fray(o, frm=.9):
    """A torn hem: bites taken out of the cloth where `low` (0 at the top, 1 at the hem) passes `frm`."""
    low = np.empty(len(o.data.vertices), np.float32); o.data.attributes['low'].data.foreach_get('value', low); bm = bmesh.new(); bm.from_mesh(o.data)
    def torn(f):
        k = np.mean([low[v.index] for v in f.verts]); p = f.calc_center_median(); a = math.atan2(p.x, -p.y); return k > frm + (1 - frm) * (.62 + 1.5 * noise.noise(Vector((a * 5.5, 3.1, 0))) + .9 * noise.noise(Vector((a * 19, 7., 0))))
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if torn(f)], context='FACES')
    seen = set()  # and the scraps that hang from nothing
    for f in list(bm.faces):
        if f in seen: continue
        isle, stack = [f], [f]; seen.add(f)
        while stack:
            for e in stack.pop().edges:
                for g in e.link_faces:
                    if g not in seen: seen.add(g); isle.append(g); stack.append(g)
        if len(isle) < 400: bmesh.ops.delete(bm, geom=isle, context='FACES')
    trim(bm, lambda p: True, 3); bm.to_mesh(o.data); bm.free()


def hood(b, ids, J, layers):
    """Hood and shoulder mantle in one piece, open over the face (the cultist); a mantle alone, open at the neck (Morvane)."""
    co = verts(b)[ids['body']]; hd = co[co[:, 2] > J['head'][2] - .02]; top = hd[:, 2].max(); y0 = (hd[:, 1].min() + hd[:, 1].max()) / 2 + .005; sh = J['upperarm_l']; neck = J['neck_01'][2]; low = J['lowerarm_l'][2] + (.02 if WOMAN else .06)
    # profile: (v, z, half width, depth in front, depth behind)
    P = [(0, top + .062, .003, .003, .003), (.05, top + .056, .034, .06, .04), (.11, top + .03, .07, .118, .085), (.19, top - .025, .1, .158, .122), (.3, top - .115, .116, .172, .14), (.42, top - .22, .12, .155, .14), (.5, neck + .035, .135, .13, .125), (.6, sh[2] + .045, .205, .15, .135), (.7, sh[2] - .02, .268, .175, .155), (.84, (sh[2] + low) / 2, .335, .21, .19), (1, low, .385, .245, .225)]
    if WOMAN: P = [(0, neck + .05, .078, .062, .085), (.12, neck + .015, .1, .095, .1), (.3, sh[2] + .085, .185, .14, .135), (.4, sh[2] + .07, .26, .165, .155), (.48, sh[2] + .02, .305, .18, .165), (.74, (sh[2] + low) / 2, .345, .2, .19), (1, low, .34, .2, .235)]
    P = np.array(P); f = lambda v, k: float(np.interp(v, P[:, 0], P[:, k])); yb = J['neck_01'][1] - .01
    def ring(v, a):
        k = smooth(.42, .62, v) if not WOMAN else 1; cy = y0 * (1 - k) + yb * k; fr = math.cos(a); d = f(v, 3) if fr > 0 else f(v, 4); pl = (.021 * math.sin(9 * a + 1.3 + math.sin(2 * a)) + .012 * math.sin(17 * a)) * smooth(.52, 1, v)
        if WOMAN and v > .48:  # short in front, to the calves behind
            back = float(smooth(-.25, .8, -fr)); t = (v - .48) / .52; z = (sh[2] + .02) * (1 - t) + t * (low * (1 - back) + .2 * back); return (math.sin(a) * (f(v, 2) * (1 - .12 * back * t) + pl * (1 + t)), cy - fr * (d + pl * (1 + 1.6 * t) + (.34 * t ** .75) * back), z)
        peak = 0 if WOMAN else .05 * max(0, -fr) * math.exp(-((v - .12) / .1) ** 2); return (math.sin(a) * (f(v, 2) + pl), cy - fr * (d + pl) + peak, f(v, 1) - (.1 if not WOMAN else .07) * max(0, fr) * 0 - .03 * smooth(.7, 1, v) * abs(math.sin(a)) + (.09 * smooth(.6, 1, v) * -max(0, abs(fr)) ))
    face = (lambda v: float(np.interp(v, [0, .13, .17, .23, .32, .42, .5, .56, .7, 1], [.02, .03, .3, .6, .72, .66, .42, .1, .03, .1]))) if not WOMAN else (lambda v: float(np.interp(v, [0, .15, .3, .5, 1], [1.15, .95, .75, .7, 1.05])))
    M, v, a = loft('mantle', 44 if FAST else 100, 88 if FAST else 200, ring, face)
    off = np.abs((a + math.pi) % (2 * math.pi) - math.pi) - np.array([face(x) for x in v]); edge = np.maximum((1 - smooth(.02, .2, off)) * smooth(.12, .2, v), 0 if WOMAN else smooth(.93, .99, v)); attribute(M, 'hem', edge); attribute(M, 'low', v if WOMAN else np.zeros(len(v))); attribute(M, 'slv', np.zeros(len(v)))
    c = verts(M); z = c[:, 2]; at = np.empty(len(c), np.float32); M.data.attributes['hem'].data.foreach_get('value', at)
    keep = (.55 + .4 * at) * smooth(neck + .02, neck + .1, z) if not WOMAN else smooth(neck, neck + .04, z); group(M, 'pin', np.maximum(keep, .0)); drape(M, 24 if FAST else 55, 'pin', stiff=5., pinned=.8 if not WOMAN else 1.)
    if WOMAN: fray(M, .84)
    return M


def beak(b, ids, J):
    """The mask: the cultist's own brow, cheeks and jaw, a finger off the skin, drawn out into a beak."""
    M = part(b, ids['body'], 'mask'); c = verts(M); hz = J['head'][2]; top = c[:, 2].max(); front = c[c[:, 2] > hz][:, 1].min(); H = top - hz
    keep = (c[:, 1] < front + .095) & (c[:, 2] > hz - .035) & (c[:, 2] < top - .04) & (abs(c[:, 0]) < .085); bm = bmesh.new(); bm.from_mesh(M.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not keep[v.index]], context='VERTS')
    # only the outer sheet: the mouth's and the eyes' insides are left out
    bm.verts.ensure_lookup_table(); seen = set(); parts = []
    for v in bm.verts:
        if v in seen: continue
        stack, own = [v], []; seen.add(v)
        while stack:
            x = stack.pop(); own.append(x)
            for e in x.link_edges:
                y = e.other_vert(x)
                if y not in seen: seen.add(y); stack.append(y)
        parts.append(own)
    parts.sort(key=len, reverse=True); bmesh.ops.delete(bm, geom=[v for p in parts[1:] for v in p], context='VERTS'); bm.to_mesh(M.data); bm.free()
    c = verts(M); eye = {s: verts(b)[ids[f'helper-{s}-eye']].mean(0) for s in 'lr'}; ez = eye['l'][2]
    # flatten features toward a shell, then pull
    r = M.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = .0045
    s = M.modifiers.new('s', 'SOLIDIFY'); s.thickness = .014; s.offset = 1; only(M); bpy.ops.object.modifier_move_to_index(modifier='s', index=0); bpy.ops.object.modifier_apply(modifier='s'); bpy.ops.object.modifier_apply(modifier='r')
    m = M.modifiers.new('k', 'SMOOTH'); m.factor = .5; m.iterations = 9; bpy.ops.object.modifier_apply(modifier='k')
    c = verts(M); x, y, z = c.T; k = np.exp(-(x / .034) ** 2) * smooth(ez + .012, ez - .045, z) * smooth(front + .07, front + .01, y); down = smooth(ez, ez - .1, z)
    c[:, 1] -= k * (.03 + .075 * down); c[:, 2] -= k * (.012 + .105 * down); c[:, 0] *= 1 - k * down * .5
    # brow ridges, sunk cheeks, cracks
    c[:, 1] -= .012 * np.exp(-((z - ez - .024) / .011) ** 2) * smooth(.075, .02, abs(x)) * smooth(front + .06, front + .02, y)
    c[:, 1] += .014 * np.exp(-((abs(x) - .043) / .015) ** 2 - ((z - ez + .058) / .028) ** 2); c[:, 1] -= .006
    put(M, c); x, y, z = c.T; c = verts(M)
    # eye holes: slanted almonds
    bm = bmesh.new(); bm.from_mesh(M.data); gone = []
    for f in bm.faces:
        p = f.calc_center_median(); sx = abs(p.x) - .034; sz = p.z - ez + .001 - sx * .4
        if (sx / .021) ** 2 + (sz / .0115) ** 2 < 1 and p.y < front + .07: gone.append(f)
    bmesh.ops.delete(bm, geom=gone, context='FACES'); rim = [v for v in bm.verts if v.is_boundary]
    for _ in range(6): bmesh.ops.smooth_vert(bm, verts=rim, factor=.6, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.to_mesh(M.data); bm.free(); M.data.shade_smooth()
    d = np.min([np.hypot((np.abs(verts(M)[:, 0]) - .034) / 1.5, verts(M)[:, 2] - ez - (np.abs(verts(M)[:, 0]) - .034) * .4)], 0); attribute(M, 'hem', 1 - smooth(.011, .024, d)); attribute(M, 'low', k[:len(verts(M))] if len(k) == len(verts(M)) else np.zeros(len(verts(M)))); attribute(M, 'slv', np.zeros(len(verts(M)))); return M


# ---------------------------------------------------------------- materials, painted by nodes and then baked
def paint(name, build, rough=.85):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; p = t.nodes['Principled BSDF']; p.inputs['Roughness'].default_value = rough
    N = lambda kind, **k: (lambda n: ([setattr(n, a, v) for a, v in k.items()], n)[1])(t.nodes.new('ShaderNode' + kind)); link = t.links.new
    geo = N('NewGeometry')
    def noise_(scale, detail=6, stretch=None):
        n = N('TexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; v = geo.outputs['Position']
        if stretch: k = N('VectorMath', operation='MULTIPLY'); link(v, k.inputs[0]); k.inputs[1].default_value = stretch; v = k.outputs[0]
        link(v, n.inputs['Vector']); return n.outputs['Fac']
    def ramp(f, a, b, lo=0., hi=1.): n = N('MapRange', interpolation_type='SMOOTHSTEP'); link(f, n.inputs[0]); [setattr(n.inputs[i + 1], 'default_value', v) for i, v in enumerate((a, b, lo, hi))]; return n.outputs[0]
    def blend(f, a, b, how='MIX'):
        n = N('Mix', data_type='RGBA', blend_type=how); (link(f, n.inputs[0]) if not isinstance(f, float) else setattr(n.inputs[0], 'default_value', f))
        for i, c in ((6, a), (7, b)): link(c, n.inputs[i]) if not isinstance(c, tuple) else setattr(n.inputs[i], 'default_value', (*c, 1))
        return n.outputs[2]
    def math_(op, a, b): n = N('Math', operation=op); [link(v, n.inputs[i]) if not isinstance(v, (int, float)) else setattr(n.inputs[i], 'default_value', v) for i, v in enumerate((a, b))]; return n.outputs[0]
    def attr(k): n = N('Attribute', attribute_name=k); return n.outputs['Fac']
    def bump(h, power, dist=.004): n = N('Bump'); n.inputs['Strength'].default_value = power; n.inputs['Distance'].default_value = dist; link(h, n.inputs['Height']); link(n.outputs[0], p.inputs['Normal'])
    color, r = build(dict(noise=noise_, ramp=ramp, blend=blend, math=math_, attr=attr, bump=bump, node=N, link=link, tree=t, geo=geo))
    ao = N('AmbientOcclusion', samples=2); ao.inputs['Distance'].default_value = .09; link(blend(1., color, blend(ramp(ao.outputs['AO'], .15, .9), (.16, .13, .13), (1, 1, 1)), 'MULTIPLY'), p.inputs['Base Color'])
    if r is not None: link(r, p.inputs['Roughness'])
    return m


def cloth(base, dark, gold=True, worn=(.05, .034, .026)):
    def b(k):
        c = k['blend'](k['ramp'](k['noise'](5), .35, .7), dark, base); c = k['blend'](k['ramp'](k['noise'](42, 8), .5, .78, 0, .4), c, tuple(min(1, v * 1.7 + .01) for v in base))
        thread = k['noise'](420, 2, (1, 1, .25)); c = k['blend'](k['ramp'](thread, .3, .7, .0, .35), c, tuple(v * .45 for v in base))
        mud = k['math']('MULTIPLY', k['ramp'](k['attr']('low'), .62, 1.), k['ramp'](k['noise'](9), .3, .62)); c = k['blend'](mud, c, worn); h = thread
        if gold:
            e = k['attr']('hem'); line = lambda c, w: k['ramp'](k['math']('ABSOLUTE', k['math']('SUBTRACT', e, c), 0), w, w * .5); w = k['node']('TexVoronoi', feature='F1', distance='MANHATTAN'); w.inputs['Scale'].default_value = 46; k['link'](k['geo'].outputs['Position'], w.inputs['Vector'])
            motif = k['math']('MULTIPLY', k['ramp'](k['math']('ABSOLUTE', k['math']('SUBTRACT', w.outputs['Distance'], .34), 0), .09, .04), k['math']('MULTIPLY', k['ramp'](e, .3, .36), k['ramp'](e, .84, .78))); knot = k['math']('MAXIMUM', motif, k['math']('MAXIMUM', line(.24, .07), line(.9, .08))); hem = 1.
            rub = k['ramp'](k['noise'](30), .3, .5); g = k['math']('MULTIPLY', k['math']('MULTIPLY', knot, hem), rub); c = k['blend'](g, c, (.5, .3, .09)); h = k['math']('ADD', k['math']('MULTIPLY', thread, .3), g)
        k['bump'](h, .5, .0025); return c, k['ramp'](k['noise'](20), .3, .8, .78, .98)
    return b
def bone(k):
    c = k['blend'](k['ramp'](k['noise'](16, 9), .3, .72), (.2, .14, .085), (.62, .53, .4)); v = k['node']('TexVoronoi', feature='DISTANCE_TO_EDGE'); v.inputs['Scale'].default_value = 21; w = k['node']('VectorMath', operation='ADD'); n = k['node']('TexNoise'); n.inputs['Scale'].default_value = 26; k['link'](k['geo'].outputs['Position'], n.inputs['Vector'])
    s = k['node']('VectorMath', operation='SCALE'); s.inputs['Scale'].default_value = .035; k['link'](n.outputs['Color'], s.inputs[0]); k['link'](k['geo'].outputs['Position'], w.inputs[0]); k['link'](s.outputs[0], w.inputs[1]); k['link'](w.outputs[0], v.inputs['Vector'])
    crack = k['math']('MULTIPLY', k['ramp'](v.outputs['Distance'], .035, .008), k['ramp'](k['noise'](8), .46, .58)); c = k['blend'](crack, c, (.05, .02, .015)); c = k['blend'](k['attr']('hem'), c, (.07, .018, .012))
    streak = k['math']('MULTIPLY', k['ramp'](k['noise'](55, 5, (1, 1, .12)), .56, .7), k['ramp'](k['noise'](6), .4, .6)); c = k['blend'](streak, c, (.26, .03, .02)); k['bump'](k['math']('SUBTRACT', k['noise'](60), k['math']('MULTIPLY', crack, 2.)), .6, .003); return c, k['ramp'](k['noise'](30), .3, .7, .45, .75)
def ashen(k):
    c = k['blend'](k['ramp'](k['noise'](22, 8), .35, .7), (.16, .12, .1), (.36, .27, .22)); c = k['blend'](k['ramp'](k['noise'](70), .55, .7), c, (.06, .05, .05)); k['bump'](k['noise'](120), .4, .002); return c, None
def flesh(src):
    def b(k):
        img = k['node']('TexImage'); img.image = src; c = k['blend'](1., img.outputs['Color'], (.72, .74, .62), 'MULTIPLY'); c = k['blend'](.22, c, (.5, .5, .4)); c = k['blend'](k['ramp'](k['noise'](7, 8), .4, .72, 0, .6), c, (.26, .19, .13))
        vein = k['math']('MULTIPLY', k['ramp'](k['math']('ABSOLUTE', k['math']('SUBTRACT', k['noise'](11, 3), .5), 0), .035, .006), k['ramp'](k['noise'](5), .42, .6)); c = k['blend'](k['math']('MULTIPLY', vein, .75), c, (.07, .1, .045))
        k['bump'](k['math']('SUBTRACT', k['noise'](160), k['math']('MULTIPLY', vein, -1.)), .3, .002); return c, k['ramp'](k['noise'](40), .3, .7, .5, .7)
    return b
def ember(k): return (.02, .012, .01), None


def dress(o, m): o.data.materials.clear(); o.data.materials.append(m); o.data.polygons.foreach_set('material_index', [0] * len(o.data.polygons)); o.data.update()


# ---------------------------------------------------------------- views and bake
def views(tag, objs, eyes=(('front', 0), ('side', 90), ('back', 180), ('three', 35)), close=None):
    world = scene.world or bpy.data.worlds.new('w'); scene.world = world; world.use_nodes = True; world.node_tree.nodes['Background'].inputs[0].default_value = (.32, .33, .36, 1)
    scene.render.engine = 'BLENDER_EEVEE'; scene.render.resolution_x, scene.render.resolution_y = 620, 960; scene.render.image_settings.file_format = 'JPEG'; scene.view_settings.view_transform = 'AgX'
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); cam.data.type = 'ORTHO'; sun = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); sun.data.energy = 3.2; [scene.collection.objects.link(x) for x in (cam, sun)]; scene.camera = cam; shots = []
    h = max(verts(o)[:, 2].max() for o in objs); spec = [(n, a, h / 2, h * 1.08) for n, a in eyes] + ([('face', 20, close, .46)] if close else [])
    for n, a, z, s in spec:
        r = math.radians(a); d = Vector((math.sin(r) * 4, -math.cos(r) * 4, .5)); cam.location = d + Vector((0, 0, z)); cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); cam.data.ortho_scale = s; sun.rotation_euler = (math.radians(48), 0, r + math.radians(38)); p = os.path.join(OUT, f'_{tag}_{n}.jpg'); scene.render.filepath = p; bpy.ops.render.render(write_still=True); shots.append(p)
    ims = [bpy.data.images.load(p) for p in shots]; W, Hh = 620, 960; A = np.concatenate([np.array(i.pixels[:]).reshape(Hh, W, 4) for i in ims], 1); im = bpy.data.images.new('sheet', W * len(ims), Hh); im.pixels = A.reshape(-1); im.filepath_raw = os.path.join(OUT, f'{NAME}-{tag}.jpg'); im.file_format = 'JPEG'; im.save()
    for i in [*ims, im]: bpy.data.images.remove(i)
    [os.remove(p) for p in shots]; [bpy.data.objects.remove(x) for x in (cam, sun)]


PARTS = ('trunk', 'armR', 'armL', 'cloth', 'cape', 'head', 'hand')
def tag(o):
    c = verts(o); n = o.name; out = np.zeros(len(c), int)
    if n.startswith('bodice'): s = np.empty(len(c), np.float32); o.data.attributes['slv'].data.foreach_get('value', s); out[s > .06] = np.where(c[s > .06][:, 0] < 0, 1, 2)
    elif n.startswith('skirt'): out[:] = 3
    elif n.startswith('mantle') and WOMAN: out[c[:, 2] < J['upperarm_l'][2] - .06] = 4
    elif n.startswith(('mask', 'eyes')): out[:] = 5
    elif 'body' in n: out[c[:, 2] > J['head'][2] - .01] = 5; out[(abs(c[:, 0]) > .15) & (c[:, 2] < J['lowerarm_l'][2])] = 6
    return out


def gpu():
    c = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('OPTIX', 'CUDA'):
        try: c.compute_device_type = kind
        except TypeError: continue
        c.get_devices()
        for d in c.devices: d.use = d.type == kind
        if any(d.use for d in c.devices): scene.cycles.device = 'GPU'; return print('BAKE ON', kind)


def bake(high, tris, size):
    for o in high: o.select_set(True)
    low = []; tags = {}
    for o in high:
        k = o.copy(); k.data = o.data.copy(); scene.collection.objects.link(k); low.append(k)
    total = sum(len(o.data.polygons) * 2 for o in low); share = {'body': 5. if WOMAN else 1.6, 'mask': 1.3, 'sash': 9.}
    for o in low:
        only(o); m = o.modifiers.new('t', 'TRIANGULATE'); bpy.ops.object.modifier_apply(modifier='t'); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / total * next((v for k, v in share.items() if k in o.name), .9)); bpy.ops.object.modifier_apply(modifier='d')
        tags[o.name] = tag(o)
        for a in list(o.data.attributes):
            if a.name in ('hem', 'low', 'slv'): o.data.attributes.remove(a)
        while len(o.data.uv_layers): o.data.uv_layers.remove(o.data.uv_layers[0])
        o.data.uv_layers.new(name='UVMap'); o.vertex_groups.clear()
    for o in low:  # which piece each vertex belongs to, for hero_rig.py
        u = o.data.uv_layers.new(name='part'); ix = np.empty(len(o.data.loops), int); o.data.loops.foreach_get('vertex_index', ix); uv = np.zeros(len(ix) * 2, np.float32); uv[::2] = (tags[o.name][ix] + .5) / 8; u.data.foreach_set('uv', uv); o.data.uv_layers.active_index = 0
    for i, pair in enumerate(zip(high, low)):  # apart, so that no piece takes the paint of the one that lies on it
        for o in pair: o.location.x = 3 * i
    bpy.context.view_layer.update()
    for o in bpy.context.scene.objects: o.select_set(o in low)
    bpy.context.view_layer.objects.active = low[0]; bpy.ops.object.join(); L = low[0]; L.name = NAME; only(L)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=.004, area_weight=.4); bpy.ops.object.mode_set(mode='OBJECT')
    mat = bpy.data.materials.new(NAME + 'Baked'); mat.use_nodes = True; dress(L, mat); t = mat.node_tree; p = t.nodes['Principled BSDF']; scene.render.engine = 'CYCLES'; gpu(); scene.cycles.use_denoising = False
    scene.render.bake.use_selected_to_active = True; scene.render.bake.cage_extrusion = .03; scene.render.bake.max_ray_distance = .08; scene.render.bake.margin = 6
    made = {}
    for kind, sz in (('color', size), ('normal', size), ('rough', 1024)):
        im = bpy.data.images.new(f'{NAME}_{kind}', sz, sz); im.colorspace_settings.name = 'sRGB' if kind == 'color' else 'Non-Color'; n = t.nodes.new('ShaderNodeTexImage'); n.image = im; t.nodes.active = n; made[kind] = n
        for o in bpy.context.scene.objects: o.select_set(o in high or o == L)
        bpy.context.view_layer.objects.active = L; scene.cycles.samples = (8 if FAST else 24) if kind == 'color' else 4
        if kind == 'color': scene.render.bake.use_pass_direct = scene.render.bake.use_pass_indirect = False; scene.render.bake.use_pass_color = True; bpy.ops.object.bake(type='DIFFUSE')
        else: bpy.ops.object.bake(type='NORMAL' if kind == 'normal' else 'ROUGHNESS')
        im.pack(); print('BAKED', kind)
    t.links.new(made['color'].outputs[0], p.inputs['Base Color']); t.links.new(made['rough'].outputs[0], p.inputs['Roughness']); nm = t.nodes.new('ShaderNodeNormalMap'); t.links.new(made['normal'].outputs[0], nm.inputs['Color']); t.links.new(nm.outputs[0], p.inputs['Normal'])
    c = verts(L); c[:, 0] -= 3 * np.round(c[:, 0] / 3); put(L, c); return L


# ---------------------------------------------------------------- build
b, ids, J = body(); B = part(b, ids['body'][verts(b)[ids['body']][:, 2] > .16], NAME + '_skin'); solid(B)
print('JOINT', {k: tuple(np.round(J[k], 3)) for k in ('neck_01', 'head', 'upperarm_l', 'lowerarm_l', 'hand_l', 'tip_l', 'thigh_l', 'calf_l', 'foot_l')}, 'H', round(verts(B)[:, 2].max(), 3))
layers, sash = gown(b, ids, J)
for o in [*layers, sash]: solid(o)
M = hood(b, ids, J, layers); mask = None if WOMAN else beak(b, ids, J)
# skin that no one sees goes: it would only cost triangles and poke through the cloth
c = verts(B); k = np.zeros(len(c), bool); hz = J['neck_01'][2]
k |= c[:, 2] > hz - (.2 if WOMAN else -.02)
for s, sg in (('l', 1), ('r', -1)):
    ax = J['tip_' + s] - J['hand_' + s]; d = c - J['hand_' + s]; along = d @ ax / (ax @ ax); off = np.linalg.norm(d - np.outer(along, ax), axis=1)  # the hand and no more: beside and under it hangs the leg
    k |= (d @ ax > -.004) & (along < 1.2) & (off < .095) & (c[:, 0] * sg > .15) & (c[:, 2] < J['lowerarm_' + s][2])
B.modifiers.clear(); bm = bmesh.new(); bm.from_mesh(B.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not k[v.index]], context='VERTS'); bm.to_mesh(B.data); bm.free(); B.data.shade_smooth()
for o in [*layers, sash]: o.modifiers.clear()
eyes = part(b, np.concatenate([ids['helper-l-eye'], ids['helper-r-eye']]), 'eyes') if WOMAN else None
if eyes: only(eyes); m = eyes.modifiers.new('s', 'SUBSURF'); m.levels = 2; bpy.ops.object.modifier_apply(modifier='s')
for o in [b]: bpy.data.objects.remove(o)
parts = [B, *layers, sash, M] + ([mask] if mask else []) + ([eyes] if eyes else [])
for o in parts: o.name = o.name.replace(NAME + '_skin', 'body')
if WOMAN:
    src = next((n.image for m in B.data.materials for n in (m.node_tree.nodes if m and m.use_nodes else []) if n.type == 'TEX_IMAGE' and n.image and 'normal' not in n.image.name.lower()), None); print('SKIN', src and src.name)
    dress(B, paint('Flesh', flesh(src), .6)); ivory, wine = paint('Ivory', cloth((.34, .285, .2), (.15, .115, .075), True, (.05, .042, .022))), paint('Wine', cloth((.15, .01, .014), (.05, .005, .008), True, (.03, .022, .012)))
    dress(layers[0], ivory); dress(layers[1], ivory); dress(sash, wine); dress(M, wine); dress(eyes, paint('Sap', lambda k: ((.28, .95, .62), None), .2))
else:
    red, deep = paint('Red', cloth((.23, .014, .014), (.1, .007, .009))), paint('Deep', cloth((.075, .012, .014), (.035, .007, .009), True))
    dress(B, paint('Ashen', ashen)); B.data.materials.append(paint('Shade', ember, 1.)); B.data.polygons.foreach_set('material_index', [int(f.center[2] > J['neck_01'][2]) for f in B.data.polygons]); dress(layers[0], deep); dress(layers[1], deep); dress(sash, paint('Rope', cloth((.1, .042, .018), (.045, .018, .008), False))); dress(M, red); dress(mask, paint('Bone', bone, .6))
for o in parts:  # cloth has a thickness at its edges
    if o in (*layers, M): only(o); m = o.modifiers.new('t', 'SOLIDIFY'); m.thickness = .006; m.offset = -1; bpy.ops.object.modifier_apply(modifier='t')
views('robes', parts, close=J['head'][2] + .07)
bd = os.path.join(ROOT, 'art/blender', NAME); os.makedirs(bd, exist_ok=True)
if not FAST: bpy.ops.wm.save_as_mainfile(filepath=os.path.join(bd, NAME + '_robes.blend'), compress=True)
if '--no-bake' in argv: sys.exit()
L = bake(parts, 24000 if WOMAN else 16000, 1024 if FAST else 2048)
for o in parts: bpy.data.objects.remove(o)
views('baked', [L], close=J['head'][2] + .07)
c = verts(L); H = np.ptp(c[:, 2]); z = (c[:, 2] - c[:, 2].min()) / H; band = c[(z > .45) & (z < .7)]; o0 = np.array([np.median(band[:, 0]), np.median(band[:, 1]), c[:, 2].min()]); at = lambda k: [round(float(v), 4) for v in (J[k] - o0) / H]
json.dump({'neck': at('neck_01'), 'head': at('head'), **{h: [at(m + '_r'), at(m + '_l')] for h, m in (('Arm', 'upperarm'), ('Forearm', 'lowerarm'), ('Hand', 'hand'), ('Thigh', 'thigh'), ('Shin', 'calf'), ('Foot', 'foot'))}}, open(os.path.join(OUT, 'joints.json'), 'w'), indent=1)
put(L, np.stack([-c[:, 1], c[:, 0], c[:, 2]], 1)); only(L)  # hero_rig.py reads figures that look down +X, as Tripo leaves them
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, NAME + '-mpfb.glb'), use_selection=True, export_format='GLB', export_image_format='WEBP', export_animations=False, export_yup=True)
print('DONE', NAME, len(L.data.polygons), 'faces')
