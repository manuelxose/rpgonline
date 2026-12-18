"""Strand hair and beard for the Kael master (Gate C), grown on the MPFB body with numpy.

Guides are grown from roots on masked scalp/beard areas, bent by gravity and pushed out of the head
with a BVH; dense children copy a guide from their own root and clump towards it at the tips.
The browser version gets hair cards baked from these strands at Gate G.
"""
import math
import numpy as np
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree


def _bbox(name):
    o = bpy.data.objects[name]
    pts = np.array([o.matrix_world @ Vector(c) for c in o.bound_box])
    return pts.min(0), pts.max(0)


def _surface(body):
    """World-space body skin (no helper shells): vertices, triangles, BVH and group weights."""
    masks = [m for m in body.modifiers if m.type == 'MASK']
    for m in masks:
        m.show_viewport = False
    ev = body.evaluated_get(bpy.context.evaluated_depsgraph_get())
    me = ev.to_mesh()
    me.calc_loop_triangles()
    co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co)
    M = np.array(body.matrix_world); co = co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
    tris = np.empty(len(me.loop_triangles) * 3, np.int64); me.loop_triangles.foreach_get('vertices', tris)
    ev.to_mesh_clear()
    for m in masks:
        m.show_viewport = True
    weights = {}
    for name in ('body', 'ears', 'lips'):
        gi, w = body.vertex_groups[name].index, np.zeros(len(co))
        for v in body.data.vertices:
            for g in v.groups:
                if g.group == gi:
                    w[v.index] = g.weight
        weights[name] = w
    tris = tris.reshape(-1, 3)
    tris = tris[(weights['body'][tris] > .5).all(1)]
    bvh = BVHTree.FromPolygons([tuple(p) for p in co], [tuple(t) for t in tris])
    return co, tris, bvh, weights


def _roots(co, tris, density, count, rng):
    a, b, c = co[tris[:, 0]], co[tris[:, 1]], co[tris[:, 2]]
    cross = np.cross(b - a, c - a)
    area = np.linalg.norm(cross, axis=1) * .5
    p = area * density[tris].mean(1)
    k = rng.choice(len(tris), count, p=p / p.sum())
    if np.einsum('ij,ij->', cross, a - a.mean(0)) < 0:  # winding faces inwards: flip so normals point out of the skin
        cross = -cross
    u, v = rng.random(count), rng.random(count)
    flip = u + v > 1; u[flip], v[flip] = 1 - u[flip], 1 - v[flip]
    pos = a[k] + (b[k] - a[k]) * u[:, None] + (c[k] - a[k]) * v[:, None]
    return pos, cross[k] / np.maximum(2 * area[k], 1e-12)[:, None]


def _grow(roots, normals, bvh, length, points, flow, rise, gravity, lift, wave, rng, slack=1.0, reach=1.0):
    """Guide strands: start along the normal, turn with the flow and gravity, stay within lift..lift+slack of the skin."""
    out = np.zeros((len(roots), points, 3))
    for s, (root, n) in enumerate(zip(roots, normals)):
        n = Vector(n); pos = Vector(root)
        f = Vector(flow[s]); f = (f - n * f.dot(n)).normalized()  # comb along the skin, never straight out
        d = (n * rise + f).normalized()
        step = length[s] / (points - 1)
        side = d.cross(n).normalized() if d.cross(n).length > 1e-6 else Vector((1, 0, 0))
        phase = rng.random() * 6.283
        out[s, 0] = root
        for i in range(1, points):
            t = i / (points - 1)
            d = (d + Vector((0, 0, -gravity[s] * t)) + f * .25).normalized()
            pos = pos + d * step
            wavy = pos + side * wave[0] * math.sin(phase + t * length[s] / wave[1] * 6.283) * min(1, t * 4)
            hit, hn, _, _ = bvh.find_nearest(wavy)
            off = lift[0] + lift[1] * min(1, t * 3)
            if hit is not None and (wavy - hit).length < reach:  # beyond reach the hit is another surface (the neck under the chin)
                dist = (wavy - hit).dot(hn)
                if dist < off or dist > off + slack:  # pushed out of the skin, or pulled back down when it sticks out
                    wavy = hit + hn * min(max(dist, off), off + slack)
            out[s, i] = wavy
    return out


def _children(guides, roots, croots, rng, clump, frizz, shorten):
    kd = KDTree(len(roots))
    for i, r in enumerate(roots):
        kd.insert(r, i)
    kd.balance()
    g = np.array([kd.find(r)[1] for r in croots])
    P = guides.shape[1]
    f = 1 - rng.random(len(croots)) * shorten                     # child length as a fraction of its guide
    u = np.linspace(0, 1, P)[None, :] * f[:, None] * (P - 1)
    i0 = np.minimum(u.astype(int), P - 2); fr = (u - i0)[..., None]
    shape = guides[g[:, None], i0] * (1 - fr) + guides[g[:, None], i0 + 1] * fr
    t = np.linspace(0, 1, P)[None, :, None]
    offset = croots - roots[g]
    # A child far from its guide would stretch across to it at the tip: fade the clumping out with distance.
    near = np.clip(1 - np.linalg.norm(offset, axis=1) / .012, 0, 1)[:, None, None]
    pts = shape + offset[:, None, :] * (1 - clump * near * t ** .8)
    pts += rng.normal(0, frizz, pts.shape) * t
    pts[:, 0] = croots
    return pts


def _curves(name, pts, radius, material, attrs=()):
    n, P, _ = pts.shape
    data = bpy.data.hair_curves.new(name)
    data.add_curves([P] * n)
    data.position_data.foreach_set('vector', pts.reshape(-1).astype(np.float32))
    r = data.attributes.new('radius', 'FLOAT', 'POINT')
    r.data.foreach_set('value', np.tile(radius * np.linspace(1, .25, P), n).astype(np.float32))
    for key, values in attrs:
        a = data.attributes.new(key, 'FLOAT', 'CURVE')
        a.data.foreach_set('value', values.astype(np.float32))
    data.materials.append(material)
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def _hair_material(name, melanin, redness, roughness):
    mat = bpy.data.materials.new(name); mat.use_nodes = True
    nt = mat.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    hair = nt.nodes.new('ShaderNodeBsdfHairPrincipled')
    hair.parametrization = 'MELANIN'
    hair.inputs['Melanin Redness'].default_value = redness
    hair.inputs['Roughness'].default_value = roughness
    grey = nt.nodes.new('ShaderNodeAttribute'); grey.attribute_name = 'grey'
    mix = nt.nodes.new('ShaderNodeMapRange')
    mix.inputs['To Min'].default_value, mix.inputs['To Max'].default_value = melanin, .12
    nt.links.new(grey.outputs['Fac'], mix.inputs['Value'])
    nt.links.new(mix.outputs['Result'], hair.inputs['Melanin'])
    nt.links.new(hair.outputs[0], out.inputs['Surface'])
    return mat


def grow(body, seed=7):
    rng = np.random.default_rng(seed)
    co, tris, bvh, w = _surface(body)
    eye_lo, eye_hi = _bbox('kael_body.high-poly'); eye_z = (eye_lo[2] + eye_hi[2]) / 2
    brow_top = _bbox('kael_body.eyebrow004')[1][2]
    teeth_lo, teeth_hi = _bbox('kael_body.teeth_base'); mouth_z = teeth_lo[2] + .6 * (teeth_hi[2] - teeth_lo[2])
    crown = co[:, 2].max()
    top = co[co[:, 2] > crown - .06]
    centre = np.array([0, top[:, 1].mean(), eye_z])
    rel = co - centre
    az = np.degrees(np.abs(np.arctan2(rel[:, 0], -rel[:, 1])))   # 0 in front of the face, 180 at the nape
    z = co[:, 2]

    # Scalp: hairline follows the forehead, temples, ears and nape; soft 12 mm edge, never on the ears.
    line = np.interp(az, [0, 45, 80, 100, 125, 180],
                     [brow_top + .048, brow_top + .042, eye_z + .025, eye_z - .005, eye_z - .06, mouth_z - .01])
    scalp = np.clip((z - line) / .012, 0, 1) * (w['ears'] < .05) * (z > mouth_z - .03)
    # Below the eyes the scalp (nape) is far from the head's axis; the mouth cavity and throat are not.
    scalp *= ~((z < eye_z) & (np.hypot(rel[:, 0], rel[:, 1]) < .06))
    # Beard: below a cheek line from the nose wing to the sideburn, above the throat, never on the lips.
    nose_base = mouth_z + .024
    cheek = np.interp(az, [0, 22, 50, 80, 98], [nose_base - .002, nose_base + .006, eye_z - .035, eye_z - .012, eye_z + .005])
    throat = np.interp(az, [0, 60, 100], [mouth_z - .058, mouth_z - .045, eye_z - .03])
    beard = (np.clip((cheek - z) / .015, 0, 1) * np.clip((z - throat) / .01, 0, 1) * (az < 102)
             * (w['lips'] < .05) * (w['ears'] < .05) * (rel[:, 1] < .02))

    # Nothing grows on hidden skin (mouth cavity, throat): a short ray along the normal must reach open air.
    vn = np.zeros_like(co)
    fn = np.cross(co[tris[:, 1]] - co[tris[:, 0]], co[tris[:, 2]] - co[tris[:, 0]])
    for k in range(3):
        np.add.at(vn, tris[:, k], fn)
    vn /= np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-12)
    if np.einsum('ij,ij->', vn[co[:, 2] > crown - .05], co[co[:, 2] > crown - .05] - centre) < 0:
        vn = -vn
    for i in np.where((scalp > 0) | (beard > 0))[0]:
        if bvh.ray_cast(Vector(co[i] + vn[i] * .001), Vector(vn[i]), .04)[0] is not None:
            scalp[i] = beard[i] = 0

    hair_mat = _hair_material('Hair', .9, .35, .3)
    beard_mat = _hair_material('Beard', .82, .45, .38)

    # Head hair: wavy, to the jaw and nape, fuller than the skull, loosely back and down from the crown.
    roots, normals = _roots(co, tris, scalp, 2600, rng)
    # Pass 2 hung a curtain over the face: comb the front back over the skull, the sides back behind the ears.
    az_r = np.degrees(np.abs(np.arctan2(roots[:, 0] - centre[0], -(roots[:, 1] - centre[1]))))
    front = np.clip(np.interp(az_r, [0, 50, 110], [1, .8, 0]), 0, 1)
    # Pass 3: spikes on top and a parting at the nape; keep strands near the skull and comb the back straight down.
    lateral = np.stack([np.sign(roots[:, 0]) * .35 * front, np.zeros(len(roots)), np.zeros(len(roots))], 1)
    flow = (lateral + np.array([0, 1, 0]) * front[:, None] + np.array([0, .3, -1]) * (1 - front)[:, None])
    gravity = .12 + .45 * (1 - front)
    length = np.where(az_r < 60, rng.uniform(.09, .12, len(roots)),
                      np.where(az_r < 120, rng.uniform(.07, .1, len(roots)), rng.uniform(.1, .13, len(roots))))
    length *= np.where(roots[:, 2] < eye_z, .7, 1)
    # A few loose locks fall forward on the forehead, as in the portrait.
    loose = (az_r < 40) & (rng.random(len(roots)) < .05)
    flow[loose] = [0, -.4, -1]; gravity[loose] = .35; length[loose] *= .6
    guides = _grow(roots, normals, bvh, length, 14, flow, .2, gravity, (.004, .01), (.004, .07), rng, slack=.012)
    kids = _roots(co, tris, scalp, 50000, rng)
    hair = _children(guides, roots, kids[0], rng, .85, .0008, .25)
    grey = (rng.random(len(hair)) < .03).astype(float) * rng.uniform(.5, 1, len(hair))
    _curves('kael_hair', hair, .00009, hair_mat, [('grey', grey)])

    # Beard: dense and short (1-2 cm in the portrait), lying on the skin and combed down, longer at the chin.
    # Pass 3 read as a 5 cm block: the hairs hung off the jaw; now they stay within 2.5 mm of the skin.
    roots, normals = _roots(co, tris, beard, 1800, rng)
    flow = np.tile([0, -.15, -.85], (len(roots), 1))
    chin = (np.abs(roots[:, 0]) < .03) & (roots[:, 2] < mouth_z - .015)
    length = rng.uniform(.008, .013, len(roots)) * np.where(chin, 1.4, 1)
    guides = _grow(roots, normals, bvh, length, 5, flow, .15, np.full(len(roots), .1), (.0006, .0012), (.0006, .015), rng, slack=.0025, reach=.008)
    kids = _roots(co, tris, beard, 40000, rng)
    beard_pts = _children(guides, roots, kids[0], rng, .4, .0004, .3)
    kr = kids[0]
    chin = (np.abs(kr[:, 0]) < .03) & (kr[:, 2] < mouth_z - .015)
    grey = (rng.random(len(kr)) < np.where(chin, .22, .05)).astype(float)
    _curves('kael_beard', beard_pts, .00008, beard_mat, [('grey', grey)])
    # Eyebrows: thick, hard strands on the MakeHuman card's footprint (which carries the lower right brow),
    # widened 2.5 mm up and down, lying outwards along the brow; the thin card itself is hidden.
    card = bpy.data.objects['kael_body.eyebrow004']
    me = card.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); me.calc_loop_triangles()
    bco = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', bco)
    M = np.array(card.matrix_world); bco = bco.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
    btri = np.empty(len(me.loop_triangles) * 3, np.int64); me.loop_triangles.foreach_get('vertices', btri)
    card.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh_clear()
    roots, _ = _roots(bco, btri.reshape(-1, 3), np.ones(len(bco)), 2600, rng)
    roots[:, 2] += rng.uniform(-.0025, .0025, len(roots))
    normals = np.zeros_like(roots)
    for i, r in enumerate(roots):
        hit, hn, _, _ = bvh.find_nearest(Vector(r)); roots[i], normals[i] = hit, hn
    inner = np.clip(1 - (np.abs(roots[:, 0]) - .012) / .02, 0, 1)   # inner third grows up, the rest outwards
    flow = np.stack([np.sign(roots[:, 0]) * (1 - .6 * inner), np.zeros(len(roots)), .9 * inner - .25 * (1 - inner)], 1)
    length = rng.uniform(.007, .011, len(roots))
    brows = _grow(roots, normals, bvh, length, 5, flow, .12, np.zeros(len(roots)), (.0004, .0008), (.0004, .01), rng, slack=.0012)
    _curves('kael_brows', brows, .00007, beard_mat, [('grey', np.zeros(len(brows)))])
    card.hide_render = card.hide_viewport = True
    print(f'HAIR brows={len(brows)} strands={len(hair)} beard={len(beard_pts)} eye_z={eye_z:.3f} mouth_z={mouth_z:.3f}')
