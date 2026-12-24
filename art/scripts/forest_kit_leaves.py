"""Leaf sheets of the forest kit: every leaf is modelled (midrib, veins, lobed or serrated edge, curl, browning, holes), set on
twigs and rendered orthographically in Cycles, one cell at a time, to test-results/forest_kit/cells/<cell>.npz.

    pnpm blender art/scripts/forest_kit_leaves.py [--cells oak_a,fern] [--gpu]

Cell arrays (row 0 = top): a coverage, rgb linear albedo, n normal (x right, y up, z to the viewer), m = AO, roughness, translucency.
forest_kit_textures.py packs them into the atlas; CELLS is the layout both share.
"""
import argparse, math, random, sys
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'test-results/forest_kit/cells'
G = 256  # one layout step, px in a 2048 atlas
# cell: x, y, w, h in steps from the top left; height of the framed area in board units; rot = drawn upright, stored lying on its side
CELLS = {
    'oak_a': (0, 0, 2, 2, .95), 'oak_b': (2, 0, 2, 2, .95), 'beech_a': (4, 0, 2, 2, .92), 'hazel': (6, 0, 2, 2, .80),
    'bramble': (0, 2, 2, 2, .74), 'ivy': (2, 2, 2, 2, .80), 'bare': (4, 2, 2, 2, 1.0), 'clump_oak': (6, 2, 2, 2, 1.9),
    'fir': (0, 4, 2, 4, 1.45), 'fern': (2, 4, 1, 4, 1.0), 'grass_a': (3, 4, 1, 2, .50), 'grass_b': (3, 6, 1, 2, .62),
    'grass_c': (4, 4, 1, 2, .40), 'dock': (4, 6, 1, 2, .44), 'moss': (5, 4, 1, 2, .60), 'flower_stem': (5, 6, 1, 1, .22),
    'flower_top': (5, 7, 1, 1, .085), 'clump_beech': (6, 4, 2, 2, 1.9), 'dead': (6, 6, 2, 1, .42), 'fir_s': (6, 7, 2, 1, .62),
}
ROT = {'fir_s'}
CENTRED = {'dead', 'flower_stem', 'flower_top', 'clump_oak', 'clump_beech'}  # seen from above or all round: no foot


def frame(cell):
    """Width and height in board units of the area a cell shows, drawn upright."""
    _, _, w, h, tall = CELLS[cell]
    if cell in ROT: w, h = h, w
    return tall * w / h, tall


if __name__ == '__main__':
    import bpy
    from mathutils import Matrix, Vector, Euler

    lin = lambda *c: np.array([((v + .055) / 1.055) ** 2.4 if v > .04045 else v / 12.92 for v in c])
    smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
    mix = lambda a, b, t: a + (b - a) * t[..., None]

    # ---------------------------------------------------------------- materials: one mesh, three looks through the layer override
    def looks():
        def make(name, build):
            m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
            n = lambda kind, **kw: (lambda x: ([setattr(x, k, v) for k, v in kw.items()], x)[1])(t.nodes.new('ShaderNode' + kind))
            col, dat = n('Attribute', attribute_name='col'), n('Attribute', attribute_name='dat')
            out, sh, em, tr = n('OutputMaterial'), n('MixShader'), n('Emission'), n('BsdfTransparent')
            t.links.new(build(t, n, col, dat), em.inputs['Color'])
            t.links.new(col.outputs['Alpha'], sh.inputs[0]); t.links.new(tr.outputs[0], sh.inputs[1]); t.links.new(em.outputs[0], sh.inputs[2])
            t.links.new(sh.outputs[0], out.inputs[0]); return m

        def albedo(t, n, col, dat):
            o, x = n('ObjectInfo'), n('VectorMath', operation='MULTIPLY')
            t.links.new(col.outputs['Color'], x.inputs[0]); t.links.new(o.outputs['Color'], x.inputs[1]); return x.outputs[0]

        def normal(t, n, col, dat):
            g, x = n('NewGeometry'), n('VectorMath', operation='MULTIPLY_ADD')
            t.links.new(g.outputs['Normal'], x.inputs[0]); x.inputs[1].default_value = x.inputs[2].default_value = (.5, .5, .5); return x.outputs[0]

        def masks(t, n, col, dat):
            ao, s, c = n('AmbientOcclusion', samples=8), n('SeparateColor'), n('CombineColor')
            ao.inputs['Distance'].default_value = AO_DIST
            t.links.new(dat.outputs['Color'], s.inputs[0]); t.links.new(ao.outputs['AO'], c.inputs[0])
            t.links.new(s.outputs[0], c.inputs[1]); t.links.new(s.outputs[1], c.inputs[2]); return c.outputs[0]
        return [make('albedo', albedo), make('normal', normal), make('masks', masks)]

    # ---------------------------------------------------------------- meshes
    def mesh(name, v, f, col, dat):
        me = bpy.data.meshes.new(name); v, f = np.asarray(v, 'f4'), np.asarray(f, 'i4')
        me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel())
        me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.ravel())
        me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(len(f), dtype='i4') * f.shape[1])
        me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', np.ones(len(f), bool))
        for key, a in (('col', col), ('dat', dat)):
            at = me.attributes.new(key, 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.asarray(a, 'f4').ravel())
        me.materials.append(LOOKS[0]); me.validate(); return me

    def grid_faces(rows, cols, wrap=False):
        i, j = np.meshgrid(np.arange(rows - 1), np.arange(cols if wrap else cols - 1), indexing='ij'); k = (j + 1) % cols
        return np.stack((i * cols + j, i * cols + k, (i + 1) * cols + k, (i + 1) * cols + j), -1).reshape(-1, 4)

    def wobble(x, y, rng, scale, n=5):
        """Cheap smooth noise in [-1, 1]: a few random plane waves."""
        s = np.zeros_like(x)
        for _ in range(n):
            a, f = rng.uniform(0, math.tau), scale * rng.uniform(.6, 1.7)
            s += np.sin((x * math.cos(a) + y * math.sin(a)) * f + rng.uniform(0, math.tau))
        return s / n ** .5 / 1.2

    def paint(x, y, u, t, vein, rib, rng, green, pale, age, L):
        """Colour, hole and matt data of a blade from its own coordinates. age: 0 fresh to 1 dead."""
        n1, n2 = wobble(x, y, rng, 60 / L * .13), wobble(x, y, rng, 220 / L * .13)
        c = green * (1 + .16 * n1 + .10 * n2)[..., None]
        c = mix(c, green * np.array([1.5, 1.22, .75]), np.clip(.25 + .5 * n1, 0, 1) * .35)
        edge = np.abs(u) ** 3 * .8 + smooth(.85, 1, t) * .35
        brown, ochre = lin(.36, .23, .12), lin(.58, .47, .20)
        k = smooth(.80 - .6 * age, 1.2 - .6 * age, edge + .28 * n1 + .1 * n2) * (age > 0)
        c = mix(c, ochre * (1 + .1 * n2)[..., None], np.clip(k * 1.6, 0, 1) * .8); c = mix(c, brown * (1 + .2 * n2)[..., None], smooth(.45, 1, k))
        hole = np.zeros_like(x)
        for _ in range(rng.choice([0, 1, 2, 3, 5]) if age > .02 else 0):
            i = rng.randrange(x.size); r = rng.uniform(.012, .055) * L; d = np.hypot(x - x.flat[i], y - y.flat[i]) * (1 + .25 * n2)
            c = mix(c, brown, 1 - smooth(r, r * 1.7, d))
            if r > .026 * L: hole = np.maximum(hole, 1 - smooth(r * .8, r * .95, d))
        c = mix(c, pale, np.clip(vein * .30 + rib * .62, 0, 1))
        rough = .50 + .10 * n1 + .3 * k; trans = np.clip(.95 - .75 * rib - .4 * vein - .5 * k, 0, 1)
        return np.concatenate((c, (1 - hole)[..., None]), -1), np.stack((rough, trans, hole * 0, hole * 0 + 1), -1)

    def blade(name, L, W, env, lobes=0, depth=0., teeth=0, tooth=0., veins=7, sweep=(.45, 1.0), curl=.15, bend=.10, puff=.006, green=(.2, .3, .1),
              pale=(.5, .55, .3), age=.15, seed=0, nt=96, nu=17, stalk=.12):
        """A leaf along +y with its stalk foot at the origin. Rows follow the side veins, so veins, lobes and teeth line up as they grow."""
        rng = random.Random(seed); green, pale = lin(*green), lin(*pale)
        t = np.linspace(0, 1, nt); u = np.linspace(-1, 1, 2 * nu + 1); T, U = np.meshgrid(t, u, indexing='ij'); S = np.sign(U)
        w = np.empty_like(T)
        for side in (-1, 1):
            ph = rng.uniform(-.12, .12); f = t * (lobes or veins) + ph + rng.uniform(.02, .08) * np.sin(t * 9 + rng.random() * 6)
            cutin = depth * (1 - smooth(.76, .90, t)); row = env(t) * (1 - cutin + cutin * (.5 - .5 * np.cos(math.tau * f)) ** .75) * (1 + .05 * np.sin(t * 13 + rng.random() * 6))
            if teeth: row = row * (1 - tooth * ((t * teeth + ph) % 1)) if tooth > 0 else row * (1 + tooth * np.cos(math.tau * t * teeth))
            pick = (S[0] == side) | (u == 0); w[:, pick] = row[:, None]
        a = sweep[0] + (sweep[1] - sweep[0]) * T; X = U * w * W * np.cos(a); Y = T * L + np.abs(U) * w * W * np.sin(a) * .8 * (1 - .85 * smooth(.72, 1, T))
        ph = (T * (lobes or veins)) % 1 - .5  # 0 on a side vein, which runs to the middle of a lobe
        gap = L / (lobes or veins); dist = np.abs(ph) * gap; au = np.abs(U)
        vein = np.exp(-(dist / (.045 * gap * (1.35 - au))) ** 2) * (1 - smooth(.86, 1, au)) * smooth(.01, .06, T); rib = np.exp(-(X / (.0055 * L ** .5 * (1.25 - T) * 1.6)) ** 2)
        Z = puff * (1 - np.exp(-(dist / (.22 * gap)) ** 2)) * (1 - au ** 4) * smooth(0, .15, T) * L / .13 - .35 * puff * rib
        Z += curl * W * (np.abs(X) / W) ** 2 * rng.choice([-1, 1, 1]) + .10 * W * (X / W) * np.sin(T * 5 + rng.random() * 6) + .035 * L * wobble(X, Y, rng, 9 / L * .6)
        Z -= bend * L * T ** 2
        C, D = paint(X, Y, U, T, vein, rib, rng, green, pale, age, L)
        Y = Y + stalk * L; v = np.stack((X, Y, Z), -1).reshape(-1, 3); f = grid_faces(nt, 2 * nu + 1)
        if not stalk: return mesh(name, v, f, C.reshape(-1, 4), D.reshape(-1, 4))
        sv, sf, sc, sd = tube([(0, -.0, .002), (0, stalk * L * .6, .002), (0, stalk * L * 1.4, .001), (0, L * .45, .0005)], [.0035, .0028, .0026, .0012], pale * .8, .6, 5)
        o = len(v); return mesh(name, np.vstack((v, sv)), np.vstack((f, sf + o)), np.vstack((C.reshape(-1, 4), sc)), np.vstack((D.reshape(-1, 4), sd)))

    def tube(path, radii, color, rough=.8, sides=6):
        p = np.asarray(path, float); d = np.gradient(p, axis=0); d /= np.linalg.norm(d, axis=1)[:, None] + 1e-9
        a = np.cross(d, (0, 0, 1.)); bad = np.linalg.norm(a, axis=1) < 1e-3; a[bad] = (1, 0, 0); a /= np.linalg.norm(a, axis=1)[:, None]; b = np.cross(a, d)
        q = np.arange(sides) * math.tau / sides
        v = p[:, None] + np.asarray(radii)[:, None, None] * (np.cos(q)[None, :, None] * a[:, None] + np.sin(q)[None, :, None] * b[:, None])
        c = np.tile(np.append(np.asarray(color), 1.), (v.shape[0] * sides, 1)); s = np.random.default_rng(len(path)).uniform(.75, 1.2, len(c)); c[:, :3] *= s[:, None]
        return v.reshape(-1, 3), grid_faces(len(p), sides, True), c, np.tile((rough, .05, 0, 1.), (len(c), 1))

    def ribbons(strokes):
        """Many thin tapering blades in one mesh. stroke: points, half widths, facing vector, colour at foot, colour at tip, rough, trans."""
        V, F, C, D, o = [], [], [], [], 0
        for p, w, face, c0, c1, rough, trans in strokes:
            p = np.asarray(p, float); d = np.gradient(p, axis=0); s = np.cross(d, face); s /= np.linalg.norm(s, axis=1)[:, None] + 1e-9
            up = np.cross(s, d); up /= np.linalg.norm(up, axis=1)[:, None] + 1e-9
            w = np.asarray(w)[:, None]; k = np.linspace(0, 1, len(p))[:, None]; c = np.asarray(c0) * (1 - k) + np.asarray(c1) * k
            v = np.stack((p - s * w + up * w * .45, p, p + s * w + up * w * .45), 1); V.append(v.reshape(-1, 3)); F.append(grid_faces(len(p), 3) + o); o += 3 * len(p)
            c = np.repeat(c, 3, 0); c[1::3] *= .82; C.append(np.hstack((c, np.ones((len(c), 1))))); D.append(np.tile((rough, trans, 0, 1.), (len(c), 1)))
        return np.vstack(V), np.vstack(F), np.vstack(C), np.vstack(D)

    # ---------------------------------------------------------------- species
    oval = lambda peak, k: (lambda t: np.sin(np.pi * np.clip(t, 0, 1) ** peak) ** k)
    tip = lambda a, b: (lambda t: t ** a * (1 - t) ** b / ((a / (a + b)) ** a * (b / (a + b)) ** b))  # b near 1 = pointed
    FRESH = dict(
        oak=[dict(L=.150, W=.050, env=oval(1.35, .62), lobes=5, depth=.52, sweep=(.35, 1.05), green=(.285, .345, .15), pale=(.56, .58, .32), age=a, curl=.35) for a in (.05, .1, .15, .22, .3, .42)],
        beech=[dict(L=.112, W=.041, env=tip(.62, .80), veins=8, teeth=8, tooth=-.04, sweep=(.55, .95), green=(.315, .385, .155), pale=(.58, .62, .32), age=a, curl=.3, puff=.005) for a in (.02, .06, .12, .2, .3)],
        hazel=[dict(L=.132, W=.064, env=tip(.42, .78), veins=7, teeth=28, tooth=.13, sweep=(.45, 1.0), green=(.29, .375, .165), pale=(.55, .60, .34), age=a, curl=.3, puff=.007) for a in (.04, .1, .16, .26)],
        bramble=[dict(L=.098, W=.040, env=tip(.55, .85), veins=7, teeth=21, tooth=.20, sweep=(.5, 1.0), green=(.21, .31, .12), pale=(.50, .52, .30), age=a, curl=.4, puff=.007) for a in (.05, .12, .2, .34)],
        dock=[dict(L=.36, W=.056, env=oval(.78, .50), veins=11, teeth=4, tooth=-.07, sweep=(.75, 1.0), green=(.27, .38, .14), pale=(.62, .56, .36), age=.16, curl=.5, puff=.0016, bend=.05, nt=150, nu=24, stalk=.18)],
        dead=[dict(L=.150, W=.050, env=oval(1.35, .62), lobes=5, depth=.52, sweep=(.35, 1.05), green=g, pale=(.44, .35, .24), age=.5, curl=c, bend=.2) for g, c in (((.37, .27, .18), .9), ((.29, .20, .13), 1.4), ((.46, .37, .24), .6))]
             + [dict(L=.112, W=.041, env=tip(.62, .80), veins=8, teeth=8, tooth=-.04, sweep=(.55, .95), green=g, pale=(.5, .36, .2), age=.4, curl=c, bend=.2) for g, c in (((.42, .29, .18), 1.0), ((.32, .21, .14), 1.6), ((.50, .40, .25), .6))])

    def species(kind):
        return [blade(f'{kind}{i}', seed=100 + i, **kw) for i, kw in enumerate(FRESH[kind])]

    def ivy_leaf(i, dark=1.):
        rng = random.Random(40 + i); L = .085; th = np.linspace(-2.75, 2.75, 121); r = np.linspace(0, 1, 26); Rr, Th = np.meshgrid(r, th, indexing='ij')
        axes = [(0, 1.0, .56), (.98, .74, .54), (-.98, .74, .54), (2.05, .46, .62), (-2.05, .46, .62)]
        rad = np.maximum(sum(a * np.exp(-((th - c) / s) ** 2 * 1.4) for c, a, s in axes), .60 * np.clip((2.95 - np.abs(th)) * 2, 0, 1)) * (1 + .04 * np.sin(th * 7 + i))
        X, Y = Rr * rad * L * np.sin(Th), Rr * rad * L * np.cos(Th); d = np.min([np.abs(((Th - c + math.pi) % math.tau) - math.pi) for c, _, _ in axes], 0) * Rr * L * .8
        vein = np.exp(-(d / (.0016 * (1.5 - Rr))) ** 2) * (1 - smooth(.88, 1, Rr)); Z = .006 * (1 - np.exp(-(d / .008) ** 2)) - .012 * Rr ** 2 * rng.uniform(-.4, 1.6) + .004 * wobble(X, Y, rng, 60)
        C, D = paint(X, Y, Rr ** 2, Rr * .7, vein * 1.3, vein * .2, rng, lin(.155 * dark, .235 * dark, .115 * dark), lin(.50, .56, .38), .03 + .05 * i, L); D[..., 0] -= .12
        v = np.stack((X, Y + L * .45, Z), -1).reshape(-1, 3); sv, sf, sc, sd = tube([(0, 0, -.004), (0, L * .25, -.001), (0, L * .5, .001)], [.0022, .002, .0016], lin(.42, .36, .22), .6, 5)
        return mesh(f'ivy{i}', np.vstack((v, sv)), np.vstack((grid_faces(26, 121), sf + len(v))), np.vstack((C.reshape(-1, 4), sc)), np.vstack((D.reshape(-1, 4), sd)))

    # ---------------------------------------------------------------- assembling
    def put(me, p, ang, rng, tilt=.45, pitch=.25, s=1., tint=.14, warm=.12):
        """An instance growing toward ang (0 = up the sheet), rolled about its own rib and pitched toward or away from the viewer."""
        o = bpy.data.objects.new(me.name, me); COLL.objects.link(o)
        o.matrix_world = Matrix.Translation(p) @ Matrix.Rotation(-ang, 4, 'Z') @ Matrix.Rotation(rng.gauss(0, pitch), 4, 'X') @ Matrix.Rotation(rng.gauss(0, tilt), 4, 'Y') @ Matrix.Scale(s, 4)
        b, w = 1 + rng.uniform(-tint, tint), rng.gauss(.02, warm); w = max(w, -.12); o.color = (b * (1 + 1.1 * w), b * (1 + .3 * w), b * (1.08 - .6 * w), 1); return o

    def add(name, parts):
        o = bpy.data.objects.new(name, mesh(name, *parts)); COLL.objects.link(o); return o

    def curve(p, ang, L, rng, bendy=.5, n=9, drift=0.):
        """A slightly crooked path in the sheet."""
        pts, a = [Vector((p[0], p[1], p[2] if len(p) > 2 else 0.))], ang; k = rng.uniform(-bendy, bendy)
        for _ in range(n): a += (k + rng.uniform(-.5, .5) * bendy) / n; pts.append(pts[-1] + Vector((math.sin(a), math.cos(a), drift)) * L / n)
        return pts

    BARK = lin(.29, .23, .16)

    def at(pts, t):
        i = min(int(t * (len(pts) - 1)), len(pts) - 2); f = t * (len(pts) - 1) - i; d = pts[i + 1] - pts[i]
        return pts[i].lerp(pts[i + 1], f), math.atan2(d.x, d.y)

    def twig(kinds, rng, H, side, gap, spread, cluster, size=1., r0=.008, first=.18):
        """A branch end: a crooked main shoot, alternate side shoots, alternate leaves and a cluster at every tip."""
        main = curve((0, 0), rng.uniform(-.06, .06), H * .84, rng, .45); shoots = [(main, r0, .22)]
        for i in range(side):
            p, a = at(main, first + (.80 - first) * i / max(1, side - 1) + rng.uniform(-.03, .03)); s = (-1) ** i
            shoots.append((curve((p.x, p.y, rng.uniform(-.03, .03)), a + s * rng.uniform(.55, .82), H * rng.uniform(.28, .40) * (1.05 - .4 * i / side), rng, .7, 7), r0 * .55, .15))
        for pts, r, start in shoots:
            n = len(pts); add('shoot', tube(pts, np.linspace(r, .0025, n), BARK))
            length = sum((b - a).length for a, b in zip(pts, pts[1:])); k = max(2, int(length * (1 - start) / gap))
            for j in range(k):
                p, a = at(pts, start + (1 - start) * (j + .5 * rng.random()) / k); s = (-1) ** j
                put(rng.choice(kinds), p + Vector((0, 0, rng.uniform(-.02, .035))), a + s * rng.uniform(*spread), rng, s=size * rng.uniform(.72, 1.08))
            p, a = at(pts, .999)
            for j in range(cluster): put(rng.choice(kinds), p + Vector((0, 0, .012 * j)), a + (j - (cluster - 1) / 2) * rng.uniform(.5, .8), rng, s=size * rng.uniform(.8, 1.12))

    def fir_bough(rng, H, width):
        """Flat bough: twigs at 50 degrees in one plane, needles combed to both sides and forward, pale new growth at the tips."""
        needles, wood = [], []; dark, new = lin(.145, .215, .145), lin(.31, .37, .20)

        def comb(pts, r):
            wood.append(tube(pts, np.linspace(r, .0018, len(pts)), lin(.27, .19, .12), .85, 5)); length = sum((b - a).length for a, b in zip(pts, pts[1:])); n = int(length / .0042)
            tone = rng.uniform(.8, 1.2)
            for i in range(n):
                t = i / n; p, a = at(pts, t); s = (-1) ** i; b = a + s * rng.uniform(.75, 1.15) * (1 - .45 * t ** 4); ln = rng.uniform(.030, .044) * (1 - .35 * t ** 3)
                z = rng.uniform(-.25, .7); q = p + Vector((math.sin(b), math.cos(b), z)) * ln; m = (p + q) / 2 + Vector((0, 0, .003))
                g = float(smooth(.80, 1., np.array(t))); c = (dark * (1 - g) + new * g) * tone * rng.uniform(.75, 1.3)
                if rng.random() < .03: c = lin(.42, .27, .13)
                needles.append(([p, m, q], [.0022, .0029, .0005], (rng.uniform(-.5, .5), rng.uniform(-.3, .3), 1), c * .8, c * 1.15, .48, .35))
        main = curve((0, 0), 0, H * .93, rng, .18, 14); comb(main, .009); n = int(H / .050)
        for i in range(n):
            t = .07 + .90 * i / n; s = (-1) ** i; p, a = at(main, t); L = width * .5 * min(1, .45 + 2.2 * t) * (1.03 - t) ** .75 * rng.uniform(.75, 1.05) * 1.30
            if rng.random() < .06: continue
            side = curve((p.x, p.y, rng.uniform(-.015, .015)), a + s * rng.uniform(.82, 1.0), L, rng, .3, 8, drift=rng.uniform(-.1, .05)); comb(side, .004)
            k = int(L / .065) if L > .16 else 0
            for j in range(k):
                q, b = at(side, .22 + .7 * j / k); comb(curve((q.x, q.y, q.z), b + (-1) ** j * rng.uniform(.7, .95), L * rng.uniform(.22, .38) * (1.1 - .6 * j / k), rng, .2, 5), .002)
        add('needles', ribbons(needles)); [add('wood', w) for w in wood]

    def fern(rng):
        rib = curve((0, 0), 0, .95, rng, .22, 20); add('rib', tube(rib, np.linspace(.0052, .0010, len(rib)), lin(.36, .30, .14), .7))
        leaf = [blade(f'pinna{i}', L=.20, W=.041, env=lambda t: (1 - t) ** .6 * np.clip(t * 14, 0, 1), lobes=14, depth=.62, sweep=(.18, .5), green=(.27, .38, .13), pale=(.46, .5, .24), age=.05 + .09 * i, curl=.25, bend=.18,
                      puff=.004, seed=60 + i, nt=190, nu=9, stalk=.02) for i in range(4)]
        for i in range(2 * 31):
            t = .12 + .87 * (i // 2) / 31; p, a = at(rib, t); s = 1 if i % 2 else -1; e = (math.sin(math.pi * min(1, (t - .02)) ** .62) ** .8) * .60 + .03
            put(leaf[rng.choice([0, 0, 1, 2, 2, 3] if t > .2 else [2, 3])], p + Vector((0, 0, .002 * (i % 2))), a + s * (1.38 - .55 * t), rng, .22, .10, s=e * rng.uniform(.9, 1.06), tint=.1, warm=.08)

    def grass(rng, n, H, spread, width, fresh, straw, heads=0, lean=.40):
        strokes, reach = [], H * .245
        for i in range(n):
            x = rng.gauss(0, spread); h = H * rng.uniform(.35, 1) ** .8; a = x / spread * .07 + rng.gauss(0, .08); k = rng.gauss(0, lean) + .5 * a; pts = [Vector((x, 0, rng.uniform(-.04, .04)))]
            for j in range(12): b = a + k * (j / 11) ** 2 * 1.5; pts.append(pts[-1] + Vector((math.sin(b), math.cos(b) if abs(b) < 1.9 else -.3, rng.uniform(-.1, .1))) * h / 12)
            for q in pts: q.x = math.tanh(q.x / reach) * reach
            dry = rng.random() < straw; c = lin(.55, .47, .27) if dry else lin(*fresh) * rng.uniform(.75, 1.3); w = width * rng.uniform(.6, 1.15); k = rng.uniform(.1, .6)
            strokes.append((pts, [w * (.7 + .5 * math.sin(2.2 * t)) * (1 - t ** 3) + .0004 for t in np.linspace(0, 1, 13)], (rng.uniform(-.6, .6), 0, 1), c * .7 if dry else c * (.55, .6, .6), c * (1 - k) + lin(.52, .46, .24) * k, .62, .8))
        for i in range(heads):
            x = rng.gauss(0, spread * .7); h = H * rng.uniform(1.0, 1.22); a = rng.gauss(0, .05); pts = curve((x, 0, .03), a, h, rng, .2, 12); c = lin(.56, .48, .28)
            strokes.append((pts, np.linspace(.0022, .0010, 13), (0, 0, 1), lin(.33, .38, .16), c, .7, .3))
            for j in range(46):
                t = .74 + .26 * j / 46; p, b = at(pts, min(t, .998)); s = (-1) ** j; b += s * rng.uniform(.25, .7); L = .018 * (1.4 - (t - .74) * 4)
                q = p + Vector((math.sin(b), math.cos(b), rng.uniform(-.4, .4))) * max(L, .006); strokes.append(([p, (p + q) / 2, q], [.0012, .0024, .0003], (0, 0, 1), c * .8, c * 1.1, .8, .4))
        add('grass', ribbons(strokes))

    def build(cell):
        global COLL
        rng = random.Random(cell); W, H = frame(cell)
        if cell == 'oak_a': twig(species('oak'), rng, H, 9, .040, (.6, 1.2), 5, first=.10)
        elif cell == 'oak_b': twig(species('oak'), rng, H, 8, .044, (.55, 1.25), 6, .92, first=.12)
        elif cell == 'beech_a': twig(species('beech'), rng, H * 1.02, 11, .034, (.7, 1.15), 3, first=.08)
        elif cell == 'hazel': twig(species('hazel'), rng, H, 8, .042, (.8, 1.25), 4, .90, first=.10)
        elif cell == 'bramble':
            kinds = species('bramble'); main = curve((-.05, 0), .10, H * .85, rng, .9, 12); add('cane', tube(main, np.linspace(.0085, .003, 13), lin(.36, .20, .16), .6))
            for i in range(26):
                p, a = at(main, rng.uniform(.03, .95)); s = rng.choice([-1, 1]); add('thorn', tube([p, p + Vector((math.sin(a + s * 1.8), math.cos(a + s * 1.8), 0)) * .017], [.0035, .0003], lin(.46, .30, .20), .6, 4))
            for i in range(13):
                p, a = at(main, .10 + .89 * i / 12.01); s = (-1) ** i; b = a + s * rng.uniform(.75, 1.2) if i < 12 else a
                stem = curve((p.x, p.y, rng.uniform(.0, .05)), b, rng.uniform(.07, .115), rng, .4, 5); add('stem', tube(stem, np.linspace(.0032, .002, 6), lin(.38, .30, .18), .6, 5))
                q, c = at(stem, .999); n = rng.choice([3, 3, 5])
                for j in range(n): put(rng.choice(kinds), q + Vector((0, 0, .004 * (j % 3))), c + (j - (n - 1) / 2) * (1.15 if n == 3 else .72), rng, .3, .2, s=(1.12 if j == n // 2 else .9) * rng.uniform(.88, 1.1), warm=.16)
        elif cell == 'ivy':
            kinds = [ivy_leaf(i, d) for i, d in enumerate((1, .85, 1.15, 1, 1.3, .8))]; n = 19
            for i in range(11):
                pts = curve(((i - 5) * .055 + rng.uniform(-.03, .03), -.01, 0), rng.gauss(0, .12), H * rng.uniform(.55, .95), rng, .8, 14); add('runner', tube(pts, np.linspace(.005, .002, 15), lin(.33, .26, .17), .85, 5))
                for j in range(n):
                    p, a = at(pts, .03 + .96 * j / n); put(rng.choice(kinds), p + Vector((0, 0, rng.uniform(0, .035))), a + (-1) ** j * rng.uniform(.5, 1.5), rng, .35, .25, s=rng.uniform(.6, 1.15) * (1.05 - .4 * j / n), tint=.2)
        elif cell == 'bare':
            def fork(p, a, L, r, depth):
                pts = curve(p, a, L, rng, .9, 8, drift=rng.uniform(-.2, .2)); add('bare', tube(pts, np.linspace(r, r * .45, 9), lin(.30, .25, .19) * rng.uniform(.8, 1.2), .9, 6))
                n = {3: 6, 2: 4, 1: 4, 0: 0}[depth]
                for i in range(n): q, b = at(pts, .22 + .76 * (i + rng.random() * .6) / n); fork(q, b + (-1) ** i * rng.uniform(.45, .95), L * rng.uniform(.34, .58), r * .55, depth - 1)
            fork((0, 0, 0), 0, H * .72, .014, 3)
        elif cell in ('clump_oak', 'clump_beech'):
            oak = cell == 'clump_oak'; kinds = species('oak' if oak else 'beech'); keep, sprigs = COLL, []
            for i in range(3):
                COLL = bpy.data.collections.new(f'sprig{i}'); (twig(kinds, rng, .85, 6, .064, (.6, 1.15), 4) if oak else twig(kinds, rng, .85, 7, .052, (.7, 1.1), 3)); sprigs.append(COLL)
            COLL = keep
            for i in range(38):
                a = rng.uniform(0, math.tau); r = .95 * rng.random() ** .5 * (.82 + .18 * math.sin(3 * a + 1)); z = .5 * (1 - r * r); o = bpy.data.objects.new('sprig', None); o.instance_type = 'COLLECTION'; o.instance_collection = rng.choice(sprigs); COLL.objects.link(o)
                o.matrix_world = Matrix.Translation((math.sin(a) * (r * .70 - .27), math.cos(a) * (r * .70 - .27) + H / 2, z)) @ Matrix.Rotation(-a + rng.gauss(0, .35), 4, 'Z') @ Matrix.Rotation(rng.uniform(-.1, .75) * (1 - r), 4, 'X') @ Matrix.Rotation(rng.gauss(0, .5), 4, 'Y') @ Matrix.Scale(rng.uniform(.52, .70), 4)
        elif cell in ('fir', 'fir_s'): fir_bough(rng, H, W * 1.02)
        elif cell == 'fern': fern(rng)
        elif cell == 'grass_a': grass(rng, 84, H * .97, .036, .0036, (.30, .39, .14), .22)
        elif cell == 'grass_b': grass(rng, 56, H * .78, .036, .0031, (.36, .40, .17), .45, heads=8, lean=.34)
        elif cell == 'grass_c': grass(rng, 70, H * .97, .034, .0044, (.24, .33, .13), .28, lean=.60)
        elif cell == 'dock': put(species('dock')[0], (0, .004, 0), 0, rng, .05, .05, s=.98, tint=.02, warm=0)
        elif cell == 'moss':
            strokes = []; tones = [lin(.36, .37, .24), lin(.29, .31, .18), lin(.45, .44, .33)]
            for i in range(90):
                x = rng.uniform(-.118, .118); L = H * .97 * rng.uniform(.25, 1) * (1 - (abs(x) / .15) ** 2 * .6); pts, sway = [Vector((x, H, rng.uniform(-.03, .03)))], 0.
                for _ in range(14): sway = sway * .6 + rng.gauss(0, .22); pts.append(pts[-1] + Vector((sway, -1, rng.uniform(-.1, .1))) * L / 14)
                c = rng.choice(tones) * rng.uniform(.7, 1.25)
                strokes.append((pts, np.linspace(.0024, .0007, 15), (0, 0, 1), c * .7, c, .95, .5))
                for j in range(int(L / .0026)):
                    p, a = at(pts, rng.random() * .999); b = a + rng.choice([-1, 1]) * rng.uniform(.3, 2.2); q = p + Vector((math.sin(b), math.cos(b) - .5, rng.uniform(-.4, .4))) * rng.uniform(.004, .013); strokes.append(([p, (p + q) / 2, q], [.0012, .0014, .0003], (0, 0, 1), c * .8, c * 1.1, .95, .5))
            add('moss', ribbons(strokes))
        elif cell == 'flower_top':
            petals = [blade(f'petal{i}', L=.036, W=.0125, env=oval(.95, .55), veins=5, green=(.90, .89, .84), pale=(.80, .78, .74), age=0, curl=.6, bend=-.12, puff=.002, seed=i, nt=40, nu=12, stalk=.0) for i in range(3)]
            for i in range(7): a = i / 7 * math.tau; put(petals[i % 3], (math.sin(a) * .002, H / 2 + math.cos(a) * .002, .001 * (i % 2)), a + rng.uniform(-.08, .08), rng, .12, .08, s=rng.uniform(.94, 1.06), tint=.03, warm=0)
            s = [([(math.sin(a) * .001, H / 2 + math.cos(a) * .001, .004), (math.sin(a) * r * .6, H / 2 + math.cos(a) * r * .6, .008), (math.sin(a) * r, H / 2 + math.cos(a) * r, .010)], [.0004, .0004, .0011], (0, 0, 1), lin(.55, .60, .22), lin(.86, .70, .20), .7, .3) for a, r in ((rng.uniform(0, 6.3), rng.uniform(.004, .0115)) for _ in range(60))]; add('stamens', ribbons(s))
        elif cell == 'flower_stem':
            leaf = [blade(f'cut{i}', L=.085, W=.026, env=oval(1.2, .6), lobes=4, depth=.55, sweep=(.6, 1.1), green=(.25, .36, .14), pale=(.45, .5, .25), age=.06, seed=80 + i, stalk=.1) for i in range(3)]
            for i in range(3):
                for j in (-1, 0, 1): a = i / 3 * math.tau; put(leaf[j], (0, H / 2, .003 * j), a + .52 * j, rng, .2, .12, s=1.06 if j == 0 else .84)
        elif cell == 'dead':
            kinds = species('dead')
            for i in range(190):
                q, k = rng.uniform(0, math.tau), rng.random() ** .5; x, y, b = math.sin(q) * k * W * .40, math.cos(q) * k * H * .34, rng.uniform(0, math.tau)
                put(rng.choice(kinds), (x - math.sin(b) * .07, y + H / 2 - math.cos(b) * .07, rng.uniform(0, .07)), b, rng, .7, .45, s=rng.uniform(.6, .95), tint=.25, warm=.1)

    # ---------------------------------------------------------------- render
    ap = argparse.ArgumentParser(); ap.add_argument('--cells', default=','.join(CELLS)); ap.add_argument('--gpu', action='store_true'); ap.add_argument('--spp', type=int, default=48); args = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True); tmp = str(OUT / 'pass.exr')
    for cell in args.cells.split(','):
        bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; COLL = sc.collection; W, H = frame(cell); AO_DIST = .32 if cell.startswith('clump') else min(.10, H * .12)
        LOOKS = looks(); build(cell)
        bpy.context.view_layer.update(); box = np.array([(i.matrix_world @ Vector(c))[:2] for i in bpy.context.evaluated_depsgraph_get().object_instances if i.object.type == 'MESH' for c in i.object.bound_box])
        fit = max(np.abs(box[:, 0]).max() / (W * .49), np.abs(box[:, 1] - H / 2).max() / (H * .49) if cell in CENTRED else (H - box[:, 1].min() if cell == 'moss' else box[:, 1].max()) / (H * .985)); W0, H0, W, H = W, H, W * fit, H * fit
        cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); cam.data.type = 'ORTHO'; cam.data.ortho_scale = max(W, H); cam.location = (0, H0 / 2 if cell in CENTRED else H0 - H / 2 if cell == 'moss' else H / 2, 5); cam.data.clip_end = 20; sc.camera = cam
        _, _, cw, ch, _ = CELLS[cell]; cw, ch = (ch, cw) if cell in ROT else (cw, ch); r = sc.render; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y, r.resolution_percentage = cw * G, ch * G, 100; r.film_transparent = True
        cy = sc.cycles; cy.samples = args.spp; cy.use_denoising = False; cy.use_adaptive_sampling = False; cy.max_bounces = 0; cy.transparent_max_bounces = 24; cy.pixel_filter_type = 'BLACKMAN_HARRIS'; cy.filter_width = 1.2
        if args.gpu:
            p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices(); [setattr(d, 'use', d.type == 'OPTIX') for d in p.devices]; cy.device = 'GPU'
        sc.world = bpy.data.worlds.new('w'); r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_mode = 'RGBA'; r.image_settings.color_depth = '32'; r.filepath = tmp; got = []
        for look in LOOKS:
            sc.view_layers[0].material_override = look; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(tmp); px = np.empty(cw * ch * G * G * 4, 'f4'); im.pixels.foreach_get(px); bpy.data.images.remove(im)
            got.append(px.reshape(ch * G, cw * G, 4)[::-1])
        a = got[0][..., 3]; un = lambda q: q[..., :3] / np.maximum(q[..., 3:], 1e-4); n = un(got[1]) * 2 - 1; n[n[..., 2] < 0] *= -1; n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-6
        np.savez_compressed(OUT / f'{cell}.npz', a=a.astype('f2'), rgb=un(got[0]).astype('f2'), n=n.astype('f2'), m=un(got[2]).astype('f2'), size=(W, H))  # size: board units the cell really shows
        print(f'[leaves] {cell}: coverage {float((a > .5).mean()):.2f}, objects {len(bpy.data.objects)}, fit {fit:.2f}', flush=True)
    Path(tmp).unlink(missing_ok=True)
