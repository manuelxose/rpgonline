"""Code sculpt for Kael's face (Gate C): a 'kael_sculpt' shape key on the MPFB base, after who-kael and ref-head.

MPFB targets give averaged faces; what makes Kael (deep-set, hooded, narrowed eyes under a heavy brow ridge,
a knitted brow, hard cheekbones over hollow cheeks, nasolabial folds) is laid on here as smooth local
displacements. Run it before fitting the MakeHuman eyes, brows and lashes so they follow the new shape.
Fine age lines (forehead furrows, crow's feet) are below this mesh's resolution: they go in the Gate E normal map.
Positions are metres in the head frame: +x his left, -y forward, +z up.
"""
import numpy as np
import bpy


def _group(body, name):
    gi = body.vertex_groups[name].index
    return np.array([any(g.group == gi and g.weight > .5 for g in v.groups) for v in body.data.vertices])


def _gauss(co, centre, sigma):
    d = (co - centre) / np.asarray(sigma)
    return np.exp(-.5 * (d * d).sum(1))


def sculpt(body):
    keys = body.data.shape_keys.key_blocks
    n = len(body.data.vertices)
    basis = np.empty(n * 3); keys[0].data.foreach_get('co', basis); basis = basis.reshape(-1, 3)
    # Mix the target keys ourselves: the evaluated mesh can be stale right after bulk_load_targets
    # (one run sculpted around the feet).
    co = basis.copy()
    for k in keys[1:]:
        if k.value:
            kc = np.empty(n * 3); k.data.foreach_get('co', kc)
            rc = np.empty(n * 3); k.relative_key.data.foreach_get('co', rc)
            co += k.value * (kc - rc).reshape(-1, 3)
    eyeball = _group(body, 'helper-l-eye') | _group(body, 'helper-r-eye')
    eyes = {s: co[_group(body, f'helper-{s}-eye')].mean(0) for s in 'lr'}
    assert all(1.4 < e[2] < 2.1 for e in eyes.values()), f'eyes not at head height: {eyes}'
    lips = co[_group(body, 'lips')]
    mouth_z, mouth_y = lips[:, 2].mean(), lips[:, 1].min()
    skin = ~eyeball
    delta = np.zeros_like(co)

    def push(centre, sigma, vec, mask=skin):
        delta[mask] += _gauss(co[mask], centre, sigma)[:, None] * np.asarray(vec)

    for s, e in eyes.items():
        sx = np.sign(e[0])
        push(e, (.013, .013, .012), (0, .004, 0), mask=slice(None))       # sink the eyeball and its socket
        push(e + (sx * .003, -.007, .017), (.02, .03, .007), (0, -.004, -.0015))   # heavy supraorbital ridge
        push(e + (0, -.003, .0085), (.013, .02, .004), (0, -.0012, -.0026))       # hooded upper lid
        push(e + (0, -.002, -.0095), (.012, .02, .003), (0, 0, .0013))           # raised lower lid: narrowed eyes
        push(e + (sx * .038, -.01, -.02), (.014, .02, .012), (sx * .0022, -.0022, .001))  # hard cheekbone
        push(e + (sx * .03, -.005, -.05), (.014, .02, .012), (0, .002, 0))       # hollow under the cheekbone
        # Nasolabial fold: a crease from the nose wing to past the mouth corner, cheek fullness above it.
        a, b = np.array([sx * .016, 0, mouth_z + .03]), np.array([sx * .03, 0, mouth_z - .008])
        t = np.clip(((co[:, [0, 2]] - a[[0, 2]]) @ (b - a)[[0, 2]]) / ((b - a)[[0, 2]] ** 2).sum(), 0, 1)
        near = a + t[:, None] * (b - a)
        dist = np.hypot(co[:, 0] - near[:, 0], co[:, 2] - near[:, 2])
        front = (co[:, 1] < mouth_y + .03) & skin
        delta[front, 1] += .0012 * np.exp(-.5 * (dist[front] / .003) ** 2)
        outside = front & (np.sign(co[:, 0] - near[:, 0]) == sx)
        delta[outside, 1] -= .0009 * np.exp(-.5 * ((dist[outside] - .006) / .004) ** 2)
    # Knitted brow: the inner brows bunch towards each other over a short vertical furrow.
    ridge_z = (eyes['l'][2] + eyes['r'][2]) / 2 + .013
    for sx in (-1, 1):
        push(np.array([sx * .011, eyes['l'][1] - .012, ridge_z]), (.006, .02, .006), (-sx * .0008, -.0012, -.001))
        push(np.array([sx * .004, eyes['l'][1] - .012, ridge_z + .006]), (.0018, .02, .006), (0, .0008, 0))
    # His right brow sits 2-3 mm lower (the MakeHuman brow card is fitted to this afterwards).
    r = eyes['r']
    push(r + (0, -.008, .016), (.02, .03, .006), (0, 0, -.0025))

    key = body.shape_key_add(name='kael_sculpt', from_mix=False)
    key.data.foreach_set('co', (basis + delta).reshape(-1))
    key.value = 1.0
    print(f'SCULPT max {np.abs(delta).max() * 1000:.1f} mm on {(np.abs(delta).max(1) > 1e-4).sum()} vertices')


def scar(body, eyes_obj):
    """The fresh cut on his right cheekbone (who-kael): a dark scab line with an inflamed rim and a groove,
    drawn in the skin shader from object coordinates so it stays crisp at any mesh resolution."""
    pts = np.array([eyes_obj.matrix_world @ v.co for v in eyes_obj.data.vertices])
    e = pts[pts[:, 0] < 0].mean(0)                       # his right eye
    a, b = np.array([e[0] - .016, 0, e[2] - .018]), np.array([e[0] + .002, 0, e[2] - .03])
    group = body.data.materials[0].node_tree.nodes[0].node_tree
    nt, N = group, group.nodes
    bsdf, bright, bump = N['Principled BSDF'], N['Bright/Contrast'], N['Bump']

    def node(kind, **inputs):
        n = N.new(kind)
        for k, v in inputs.items():
            setattr(n, k, v)
        return n

    def link(a_out, b_in):
        nt.links.new(a_out, b_in)

    coord = node('ShaderNodeTexCoord')
    sep = node('ShaderNodeSeparateXYZ'); link(coord.outputs['Object'], sep.inputs[0])
    flat = node('ShaderNodeCombineXYZ'); link(sep.outputs['X'], flat.inputs['X']); link(sep.outputs['Z'], flat.inputs['Z'])
    u = node('ShaderNodeVectorMath', operation='SUBTRACT'); link(flat.outputs[0], u.inputs[0]); u.inputs[1].default_value = a
    seg = b - a
    dot = node('ShaderNodeVectorMath', operation='DOT_PRODUCT'); link(u.outputs[0], dot.inputs[0]); dot.inputs[1].default_value = seg
    t = node('ShaderNodeMath', operation='DIVIDE', use_clamp=True); link(dot.outputs['Value'], t.inputs[0]); t.inputs[1].default_value = float(seg @ seg)
    proj = node('ShaderNodeVectorMath', operation='SCALE'); proj.inputs[0].default_value = seg; link(t.outputs[0], proj.inputs['Scale'])
    off = node('ShaderNodeVectorMath', operation='SUBTRACT'); link(u.outputs[0], off.inputs[0]); link(proj.outputs[0], off.inputs[1])
    dist = node('ShaderNodeVectorMath', operation='LENGTH'); link(off.outputs[0], dist.inputs[0])
    # Thickest in the middle of the cut, fading at both ends; only on the front of the face.
    mid = node('ShaderNodeMath', operation='PINGPONG'); link(t.outputs[0], mid.inputs[0]); mid.inputs[1].default_value = .5
    width = node('ShaderNodeMath', operation='MULTIPLY'); link(mid.outputs[0], width.inputs[0]); width.inputs[1].default_value = 2
    front = node('ShaderNodeMath', operation='LESS_THAN'); link(sep.outputs['Y'], front.inputs[0]); front.inputs[1].default_value = -.09

    def band(lo, hi):
        r = node('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP'); link(dist.outputs['Value'], r.inputs['Value'])
        r.inputs['From Min'].default_value, r.inputs['From Max'].default_value = lo, hi
        r.inputs['To Min'].default_value, r.inputs['To Max'].default_value = 1, 0
        m1 = node('ShaderNodeMath', operation='MULTIPLY'); link(r.outputs['Result'], m1.inputs[0]); link(width.outputs[0], m1.inputs[1])
        m2 = node('ShaderNodeMath', operation='MULTIPLY'); link(m1.outputs[0], m2.inputs[0]); link(front.outputs[0], m2.inputs[1])
        return m2.outputs[0]

    core, rim = band(.0004, .0012), band(.001, .0045)
    tint = node('ShaderNodeMix', data_type='RGBA'); link(bright.outputs['Color'], tint.inputs['A'])
    tint.inputs['B'].default_value = (.5, .17, .15, 1)
    rim_f = node('ShaderNodeMath', operation='MULTIPLY'); link(rim, rim_f.inputs[0]); rim_f.inputs[1].default_value = .55
    link(rim_f.outputs[0], tint.inputs['Factor'])
    scab = node('ShaderNodeMix', data_type='RGBA'); link(tint.outputs['Result'], scab.inputs['A'])
    scab.inputs['B'].default_value = (.17, .03, .025, 1); link(core, scab.inputs['Factor'])
    link(scab.outputs['Result'], bsdf.inputs['Base Color'])
    groove = node('ShaderNodeBump', invert=True); groove.inputs['Strength'].default_value = .8
    groove.inputs['Distance'].default_value = .0008
    link(core, groove.inputs['Height']); link(bump.outputs['Normal'], groove.inputs['Normal'])
    link(groove.outputs['Normal'], bsdf.inputs['Normal'])
    print(f'SCAR on his right cheekbone from {a.round(3)} to {b.round(3)}')


def lashes(lash_obj, eyes_obj):
    """Review 2: the MakeHuman lashes fan out long and feminine. Halve them (lower lashes to a third)
    by pulling every vertex towards its eyeball, keeping the roots on the lid."""
    eyes = np.array([eyes_obj.matrix_world @ v.co for v in eyes_obj.data.vertices])
    centres = [eyes[eyes[:, 0] < 0].mean(0), eyes[eyes[:, 0] >= 0].mean(0)]
    inv = np.array(lash_obj.matrix_world.inverted())
    co = np.array([lash_obj.matrix_world @ v.co for v in lash_obj.data.vertices])
    out = co.copy()
    for side, c in zip((co[:, 0] < 0, co[:, 0] >= 0), centres):
        d = co[side] - c
        r = np.linalg.norm(d, axis=1)
        root = np.percentile(r, 5)
        keep = np.where(co[side, 2] < c[2], .35, .5)
        out[side] = c + d / r[:, None] * (root + (r - root) * keep)[:, None]
    local = out @ inv[:3, :3].T + inv[:3, 3]
    lash_obj.data.vertices.foreach_set('co', local.reshape(-1).astype(np.float32))
    lash_obj.data.update()
