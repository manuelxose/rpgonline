"""Kit of the castles with stacked floors (MapDef.upper), placed by apps/web/src/app/render/art/fortress.ts.

    pnpm blender art/scripts/fortress_kit.py [--preview] [--textures] [--no-optimize]

Every block is modelled: its own size, worn chamfer, knocked-off corners and tilt, with box-mapped UVs on two tileable PBR
sets and ambient occlusion in the vertex colour (ray cast here, no GPU bake). One material per set dresses every piece, so a
castle costs one draw call per piece name whatever its size. Procedural and deterministic. Writes:
  textures/fortress/{stone,cliff}-{color,normal,roughness}.webp   (--textures) stone 2 x 2 cells per tile, cliff 5 x 5
  models/environment/fortress_kit.glb                             one node per piece, named as PieceName in fortress.ts
  art/blender/environment/fortress_kit.blend                      collections Architecture, Bridges, Props, Rock
Piece axes (runtime): x along the wall, y up, +z out of the wall; origin at the middle of the foot of the face.
"""
import math, random, subprocess, sys
from pathlib import Path

import bmesh, bpy, numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).resolve().parent))
import raven_tower as rt  # its tileable noise, normals and webp writer

ROOT = Path(__file__).resolve().parents[2]
TEX = ROOT / 'apps/web/public/assets/textures/fortress'
GLB = ROOT / 'apps/web/public/assets/models/environment/fortress_kit.glb'
BLEND = ROOT / 'art/blender/environment/fortress_kit.blend'
SHOTS = ROOT / 'test-results/fortress_kit'


# ------------------------------------------------------------------ textures
def facets(n, cells, seed):
    """Tileable fractured rock: every voronoi cell is a plane tilted its own way. Returns height and distance to the break."""
    r = np.random.default_rng(seed)
    pts = r.random((cells * cells, 2)) * .9 + .05
    pts = (np.stack(np.meshgrid(np.arange(cells), np.arange(cells)), -1).reshape(-1, 2) + pts) / cells
    tilt = r.normal(0, 1, (len(pts), 2)); lift = r.random(len(pts))
    y, x = np.mgrid[0:n, 0:n].astype(np.float32) / n
    x = x + (rt.fbm(n, 5, 4, seed + 3) - .5) * .09; y = y + (rt.fbm(n, 5, 4, seed + 9) - .5) * .05
    best = np.full((n, n), 9., np.float32); second = best.copy(); h = np.zeros((n, n), np.float32)
    for (px, py), (tx, ty), l in zip(pts, tilt, lift):
        dx = x - px; dx -= np.round(dx); dy = y - py; dy -= np.round(dy)
        d = dx * dx * 1.0 + dy * dy * 1.9  # beds lie flat: cells wider than tall
        near = d < best
        second = np.where(near, best, np.minimum(second, d))
        h = np.where(near, l * .5 + (dx * tx * .9 + dy * (ty * .9 + 1.1)) * cells * .22, h)
        best = np.where(near, d, best)
    return h, np.sqrt(second) - np.sqrt(best)


def mix(a, b, k): return a + (b - a) * k[..., None]
def smooth(e0, e1, v):
    t = np.clip((v - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)


def textures():
    TEX.mkdir(parents=True, exist_ok=True); rt.TEX = TEX
    n = 1024
    # dressed stone: tooling, pits, lichen, a wash of moss in the hollows. No joints: those are geometry
    big, mid, fine = rt.fbm(n, 3, 5, 11), rt.fbm(n, 12, 4, 23), rt.fbm(n, 64, 3, 37)
    tool = rt.fbm(n, 6, 3, 51, 14); pits = smooth(.66, .86, rt.fbm(n, 56, 2, 61))
    h = big * .5 + mid * .35 + fine * .16 + tool * .16 - pits * .22
    col = mix(np.array([.36, .37, .375]), np.array([.56, .55, .52]), smooth(.2, .8, big * .45 + mid * .3 + fine * .25))
    col = mix(col, np.array([.47, .43, .36]), smooth(.42, .80, rt.fbm(n, 3, 6, 71)) * .5)          # iron stain
    col = mix(col, np.array([.60, .61, .55]), smooth(.50, .80, rt.fbm(n, 10, 6, 83)) * .5)          # lichen
    col = mix(col, np.array([.23, .27, .13]), smooth(.52, .82, rt.fbm(n, 4, 7, 97)) * .7)           # moss
    col = col * (.80 + .4 * fine[..., None]) * (1 - pits[..., None] * .3)
    rt.save('stone-color', np.clip(col, 0, 1)); rt.save('stone-normal', rt.normals(rt.blur(h, 1), 26), True)
    rough = np.clip(.80 + (fine - .5) * .3 - (mid - .5) * .16, .45, 1); rt.save('stone-roughness', np.repeat(rough[..., None], 3, 2), True)
    # crag: two scales of broken faces, wet seams, moss on what looks up
    a, ea = facets(n, 6, 5); b, eb = facets(n, 17, 29)
    g = rt.fbm(n, 24, 5, 41)
    h = a * 1.0 + b * .34 + g * .22 - np.exp(-ea * 60) * .16 - np.exp(-eb * 90) * .05
    up = np.gradient(rt.blur(h, 3), axis=0)
    col = mix(np.array([.33, .345, .35]), np.array([.62, .60, .56]), smooth(.12, .82, a * .55 + b * .2 + g * .5))
    col = mix(col, np.array([.36, .31, .245]), smooth(.5, .72, rt.fbm(n, 5, 4, 131)) * .45)
    col = mix(col, np.array([.27, .32, .15]), smooth(.42, .74, rt.fbm(n, 9, 5, 151)) * smooth(-.004, .006, up) * .75)
    col = col * (.78 + .44 * g[..., None]) * (1 - np.exp(-ea * 60)[..., None] * .28) * (1 - np.exp(-eb * 90)[..., None] * .12)
    rt.save('cliff-color', np.clip(col, 0, 1)); rt.save('cliff-normal', rt.normals(rt.blur(h, 1), 34), True)
    rough = np.clip(.86 - smooth(.5, .8, rt.fbm(n, 4, 4, 171)) * .38 + (g - .5) * .2, .3, 1); rt.save('cliff-roughness', np.repeat(rough[..., None], 3, 2), True)


# ------------------------------------------------------------------ modelling
P = lambda x, y, z: Vector((x, -z, y))  # runtime axes to Blender's


class Piece:
    def __init__(self, name, mat='stone', seed=0):
        self.name, self.mat, self.bm, self.r = name, mat, bmesh.new(), random.Random(hash_name(name) + seed)
        self.uv = self.bm.loops.layers.uv.new('UVMap'); self.tone = self.bm.loops.layers.float_color.new('Tone')

    def finish_faces(self, faces, scale=.5, tone=None):
        """Box-mapped UVs from a random spot of the tile, and the block's own tone."""
        r = self.r; ox, oy = r.random(), r.random(); t = tone or (1 + r.uniform(-.14, .10)); warm = r.uniform(-.03, .035)
        for f in faces:
            f.normal_update(); n = f.normal; a = max(range(3), key=lambda i: abs(n[i]))
            for l in f.loops:
                c = l.vert.co
                u, v = ((c.y, c.z), (c.x, c.z), (c.x, c.y))[a]
                l[self.uv].uv = (u * scale + ox, v * scale + oy)
                l[self.tone] = (t * (1 + warm), t, t * (1 - warm), 1)
            f.smooth = True

    def block(self, x0, x1, y0, y1, z0, z1, bevel=.03, wear=.5, skew=.012, tone=None, turn=None, open_back=False):
        """A dressed stone: a box with chamfered edges, corners knocked off here and there. `turn`: (centre, Matrix)."""
        r, before = self.r, set(self.bm.faces)
        cs = [P(x, y, z) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]
        vs = [self.bm.verts.new(c + Vector((r.uniform(-skew, skew), r.uniform(-skew, skew), r.uniform(-skew, skew)))) for c in cs]
        quads = [(4, 5, 7, 6), (1, 0, 2, 3), (0, 4, 6, 2), (5, 1, 3, 7), (2, 6, 7, 3), (0, 1, 5, 4)]
        made = [self.bm.faces.new([vs[i] for i in q]) for k, q in enumerate(quads) if not (open_back and k == 1)]
        for f in made: f.normal_update()
        size = min(x1 - x0, y1 - y0, abs(z1 - z0))
        edges = [e for e in {e for f in made for e in f.edges} if len(e.link_faces) == 2]
        bmesh.ops.bevel(self.bm, geom=edges, offset=min(bevel * r.uniform(.8, 1.3), size * .3), segments=1, profile=.5, affect='EDGES')
        faces = [f for f in self.bm.faces if f not in before]
        if r.random() < wear:  # a corner lost: pull its little triangle in
            tri = [f for f in faces if len(f.verts) == 3 and f.calc_center_median().dot(P(0, 0, 1)) > 0]
            if tri:
                f = r.choice(tri); c = sum((v.co for v in f.verts), Vector()) / 3; mid = P((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
                for v in f.verts: v.co = v.co.lerp(mid, r.uniform(.10, .24)) if (v.co - c).length < .2 else v.co
        if turn:
            verts = {v for f in faces for v in f.verts}
            bmesh.ops.transform(self.bm, matrix=Matrix.Translation(P(*turn[0])) @ turn[1] @ Matrix.Translation(-P(*turn[0])), verts=list(verts))
        self.finish_faces(faces, tone=tone)
        return faces

    def quad(self, pts, tone=1., scale=.5):
        f = self.bm.faces.new([self.bm.verts.new(P(*p)) for p in pts]); self.finish_faces([f], scale, tone); f.smooth = False
        return f

    def courses(self, w=1., h=1., rows=3, z=.0, depth=.16, gap=.014, keep=None, x0=-.5, y0=0., wear=.45, relief=.022):
        """Coursed ashlar filling x0..x0+w, y0..y0+h with its face around z, joints broken row to row."""
        r = self.r; ys = [0]
        for i in range(rows): ys.append(ys[-1] + r.uniform(.85, 1.15))
        ys = [y0 + y * h / ys[-1] for y in ys]
        for i in range(rows):
            n = 2 if (i % 2) else r.choice((2, 3)); cuts = [0]
            for k in range(n): cuts.append(cuts[-1] + r.uniform(.7, 1.3))
            cuts = [x0 + c * w / cuts[-1] for c in cuts]
            for a, b in zip(cuts, cuts[1:]):
                if keep and not keep((a + b) / 2, (ys[i] + ys[i + 1]) / 2): continue
                f = z + r.uniform(-relief, relief)
                self.block(a + gap / 2, b - gap / 2, ys[i] + gap / 2, ys[i + 1] - gap / 2, z - depth, f, .026, wear, .006, open_back=True)

    def object(self, coll, mat):
        bm = self.bm
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bm.normal_update()
        me = bpy.data.meshes.new(self.name); bm.to_mesh(me)
        ob = bpy.data.objects.new(self.name, me); coll.objects.link(ob); me.materials.append(mat)
        ambient(ob)
        mod = ob.modifiers.new('Weighted', 'WEIGHTED_NORMAL'); mod.keep_sharp = True; mod.weight = 80
        return ob


def hash_name(s): return sum((i + 1) * ord(c) for i, c in enumerate(s)) * 7919 % 100003


def ambient(ob, rays=56, reach=.55):
    """Occlusion by ray casting, times the block's tone, into the exported colour attribute."""
    me = ob.data; tree = BVHTree.FromPolygons([v.co for v in me.vertices], [tuple(p.vertices) for p in me.polygons])
    r = random.Random(5); dirs = []
    while len(dirs) < rays:
        v = Vector((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-1, 1)))
        if .05 < v.length < 1: dirs.append(v.normalized())
    seen = {}
    tone = me.color_attributes['Tone']; out = me.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
    for p in me.polygons:
        for li in p.loop_indices:
            vi = me.loops[li].vertex_index; key = (vi, tuple(round(c, 1) for c in p.normal))
            if key not in seen:
                o = me.vertices[vi].co.lerp(p.center, .06) + p.normal * .004; hit = tot = 0.
                for d in dirs:
                    k = d.dot(p.normal)
                    if k <= .02: continue
                    tot += k; h = tree.ray_cast(o, d, reach)
                    if h[0] is not None: hit += k * (1 - h[3] / reach * .6)
                seen[key] = 1 - .82 * hit / max(tot, 1e-6)
            c = tone.data[li].color; a = seen[key]
            out.data[li].color = (c[0] * a, c[1] * a, c[2] * a, 1)
    me.color_attributes.remove(me.color_attributes['Tone'])
    me.color_attributes.active_color = me.color_attributes['Color']; me.color_attributes.render_color_index = 0


def arch(p, cx, y0, r0, r1, z0, z1, n, a0=0., a1=math.pi, squash=1.):
    """Voussoirs from angle a0 to a1 around (cx, y0)."""
    for i in range(n):
        a = a0 + (a1 - a0) * (i + .5) / n; rm = (r0 + r1) / 2; w = rm * (a1 - a0) / n * .96
        x, y = cx + math.cos(a) * rm, y0 + math.sin(a) * rm * squash
        p.block(x - w / 2, x + w / 2, y - (r1 - r0) / 2, y + (r1 - r0) / 2, z0, z1, .02, .25, .004, turn=((x, y, (z0 + z1) / 2), Matrix.Rotation(-(a - math.pi / 2), 4, 'Y')))


def rock(name, seed):
    """A buttress of broken rock a unit wide and tall (or a loose boulder), cut by planes from a sphere and roughened."""
    p = Piece(name, 'cliff', seed); r = p.r; bm = p.bm; loose = name == 'boulder'
    bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1)
    planes = [(Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, .55))).normalized(), r.uniform(.60, .86)) for _ in range(20)]
    off = Vector((r.uniform(0, 50), r.uniform(0, 50), r.uniform(0, 50)))
    from mathutils import noise
    for v in bm.verts:
        d = v.co.normalized(); s = min([1.] + [k / max(1e-3, d.dot(n)) for n, k in planes if d.dot(n) > 0])
        s += noise.fractal(d * 2.6 + off, 1., 2., 4) * .07
        bed = d.z * s * 5.2 + noise.noise(d * 1.3 + off) * 1.1 + d.x * .9  # beds of rock: ledges that lean one way
        s *= 1 - .085 * (bed % 1) ** 2
        v.co = d * s
        if loose: v.co = Vector((v.co.x * .5, v.co.y * .5, v.co.z * .4 + .26))
        else: v.co = Vector((v.co.x * .62, v.co.y * .46, v.co.z * .66 + .42 + abs(v.co.x) * -.1))
    p.finish_faces(list(bm.faces), .2, 1.05)
    for e in bm.edges: e.smooth = len(e.link_faces) < 2 or e.calc_face_angle(0) < math.radians(17)  # broken, not worn
    return p


def build():
    out = {'Architecture': [], 'Bridges and traversal': [], 'Rock': [], 'Props': []}
    A, B, R, D = out['Architecture'], out['Bridges and traversal'], out['Rock'], out['Props']
    for name, rows in (('panel', 3), ('panel_b', 4), ('panel_c', 3)):
        p = Piece(name)
        gone = p.r.uniform(-.3, .3)
        p.courses(rows=rows, keep=(lambda x, y: not (abs(x - gone) < .22 and .3 < y < .72)) if name == 'panel_c' else None)
        p.quad([(-.5, 0, -.12), (.5, 0, -.12), (.5, 1, -.12), (-.5, 1, -.12)], .34); A.append(p)
    p = Piece('plinth')  # battered foot of an outer wall
    for i, (y0, y1, z) in enumerate(((0, .36, .17), (.36, .68, .10), (.68, 1, .04))): p.courses(h=y1 - y0, y0=y0, rows=1, z=z, depth=.3)
    p.quad([(-.5, 0, -.12), (.5, 0, -.12), (.5, 1, -.12), (-.5, 1, -.12)], .34); A.append(p)
    p = Piece('slit')
    p.courses(w=.41, rows=3, x0=-.5); p.courses(w=.41, rows=3, x0=.09)
    p.block(-.16, .16, 0, .16, -.16, .05, .025); p.block(-.17, .17, .86, 1., -.16, .06, .025)
    p.quad([(-.12, 0, -.15), (.12, 0, -.15), (.12, 1, -.15), (-.12, 1, -.15)], .05); A.append(p)
    p = Piece('window')
    p.courses(w=.22, rows=3, x0=-.5); p.courses(w=.22, rows=3, x0=.28); p.courses(w=.56, h=.16, rows=1, x0=-.28)
    p.block(-.34, .34, .15, .24, -.16, .07, .02); arch(p, 0, .60, .20, .32, -.16, .035, 7)
    for x in (-.255, .255): p.block(x - .055, x + .055, .24, .61, -.16, .03, .02)
    for x in (-.09, .09): p.block(x - .011, x + .011, .24, .84, -.10, -.078, .004, 0, .001, .22)
    p.block(-.2, .2, .50, .525, -.10, -.075, .004, 0, .001, .22)
    p.quad([(-.5, 0, -.15), (.5, 0, -.15), (.5, 1, -.15), (-.5, 1, -.15)], .05); A.append(p)
    p = Piece('quoin')  # dressed corner; origin on the corner's edge, reaching along -x (one face) and -z (the other)
    ys = [0, .27, .52, .76, 1]
    for i in range(4):
        a, b = (.34, .2) if i % 2 else (.2, .34)
        p.block(-a, .035, ys[i] + .006, ys[i + 1] - .006, -b, .035, .035, .7, .006)
    A.append(p)
    for name in ('flag', 'flag_b'):
        p = Piece(name); r = p.r
        lay = [(-.5, 0, -.5, .1), (0, .5, -.5, -.05), (-.5, -.08, .1, .5), (-.08, .5, .1, .5), (0, .5, -.05, .1)] if name == 'flag' else [(-.5, .12, -.5, -.12), (.12, .5, -.5, .2), (-.5, -.1, -.12, .5), (-.1, .12, -.12, .5), (.12, .5, .2, .5)]
        for x0, x1, z0, z1 in lay: p.block(x0 + .008, x1 - .008, -.12, r.uniform(-.012, .008), z0 + .008, z1 - .008, .022, .5, .005)
        p.block(-.5, .5, -.3, -.11, -.5, .5, .01, 0, 0, .55); A.append(p)
    p = Piece('merlon')
    p.courses(h=.34, rows=1, z=.03, depth=.30); p.block(-.5, .5, .33, .39, -.29, .06, .018, .3)
    for x0, x1, y0, y1 in ((-.30, .02, .38, .62), (.02, .30, .38, .62), (-.30, .30, .62, .82)): p.block(x0 + .005, x1 - .005, y0, y1, -.26, .02, .03, .7)
    p.block(-.34, .34, .82, .90, -.30, .06, .03, .6); A.append(p)
    p = Piece('parapet'); p.courses(h=.42, rows=2, z=.02, depth=.26); p.block(-.5, .5, .42, .52, -.28, .05, .03, .5); A.append(p)
    p = Piece('ragged'); r = p.r
    p.courses(h=.24, rows=1, z=.02, depth=.28, keep=lambda x, y: x < .2)
    for x, y, s, a in ((-.32, .30, .13, .3), (-.08, .27, .10, -.5), (.24, .07, .10, .7), (.40, .05, .07, -.2), (.12, .06, .07, 1.1)):
        p.block(x - s, x + s, y - s * .7, y + s * .7, -.26, -.26 + s * 2, .03, 1, .02, turn=((x, y, -.15), Matrix.Rotation(a, 4, 'Y') @ Matrix.Rotation(a * .7, 4, 'Z')))
    A.append(p)
    p = Piece('cornice')
    p.block(-.5, .5, -.16, -.02, -.12, .15, .025, .4)
    for x in (-.375, -.125, .125, .375):
        p.block(x - .062, x + .062, -.29, -.16, -.12, .11, .02, .4); p.block(x - .055, x + .055, -.42, -.29, -.12, .045, .02, .4)
    A.append(p)
    p = Piece('pier')
    for i in range(3):
        y0, y1 = i / 3 + .005, (i + 1) / 3 - .005; w = .21 + p.r.uniform(-.008, .008)
        p.block(-w, w, y0, y1, -w, w, .055, .6, .006)
    A.append(p)
    for name, side in (('arch_l', 1), ('arch_r', -1)):  # half of an arch two cells wide; the pier stands at the outer side
        p = Piece(name); cx = .5 * side; a0, a1 = (math.pi / 2, math.pi) if side > 0 else (0, math.pi / 2)
        arch(p, cx, -.98, .74, .96, -.34, .0, 5, a0, a1, .78)
        p.courses(h=.24, rows=1, y0=-.26, z=-.01, depth=.3, x0=-.5)
        s = 7
        for i in range(s):  # what fills the haunch behind the voussoirs
            t0, t1 = i / s, (i + 1) / s
            f = lambda t: -.98 + .78 * math.sqrt(max(0, .92 ** 2 - min(.92, 1 - t) ** 2))
            xa, xb = (-.5 + t0, -.5 + t1) if side > 0 else (.5 - t1, .5 - t0); ya, yb = (f(t0), f(t1)) if side > 0 else (f(t1), f(t0))
            p.quad([(xa, ya, -.03), (xb, yb, -.03), (xb, -.02, -.03), (xa, -.02, -.03)], .72)
        A.append(p)
    p = Piece('step')
    for y, z0, z1 in ((-.25, 0., .5), (0, -.5, 0.)): pass
    p.block(-.5, .5, -.98, -.25, 0, .5, .035, .8); p.block(-.5, .5, -.98, 0., -.5, .02, .035, .8)
    B.append(p)
    p = Piece('flight')  # four treads up one cell, rising a unit towards -z
    for i in range(4):
        n = p.r.choice((1, 2)); xs = [-.5, .5] if n == 1 else [-.5, p.r.uniform(-.15, .15), .5]
        for a, b in zip(xs, xs[1:]): p.block(a + .005, b - .005, i * .25 - .06, (i + 1) * .25, .25 - i * .25 - .02, .5 - i * .25 + .025, .028, .7, .005)
    for s in (-1, 1): p.quad([(s * .5, 0, .5), (s * .5, 0, -.5), (s * .5, 1, -.5), (s * .5, .25, .5)][::s], .7)
    B.append(p)
    p = Piece('ladder', 'oak')
    for x in (-.24, .24): p.block(x - .035, x + .035, 0, 1, -.03, .03, .012, 0, .004)
    for i in range(4): p.block(-.29, .29, .10 + i * .25, .145 + i * .25, -.022, .03, .01, 0, .006)
    B.append(p)
    p = Piece('beam', 'oak')
    for x in (-.25, .25): p.block(x - .085, x + .085, -.24, -.0, -.5, .5, .02, .3, .004)
    p.block(-.5, .5, -.4, -.24, -.09, .09, .02, .3, .004); B.append(p)
    p = Piece('rubble'); r = p.r
    for i in range(15):
        a, d = r.uniform(0, 6.28), r.random() ** .7 * .42; s = r.uniform(.05, .14) * (1.25 - d); x, z = math.cos(a) * d, math.sin(a) * d; y = s * .5 + max(0, .2 - d * .5)
        p.block(x - s, x + s, y - s * .7, y + s * .7, z - s * .8, z + s * .8, .02, 1, .02, turn=((x, y, z), Matrix.Rotation(r.uniform(0, 3), 4, 'Z') @ Matrix.Rotation(r.uniform(-.5, .5), 4, 'X')))
    A.append(p)
    for name, seed in (('crag', 3), ('crag_b', 8), ('boulder', 14)): R.append(rock(name, seed))
    p = Piece('basalt', 'cliff'); r = p.r  # a bundle of columns against a crag, a unit wide
    for i in range(9):
        x = -.46 + .115 * i + r.uniform(-.02, .02); rad = r.uniform(.085, .13); z = r.uniform(-.05, .12); top = 1 + r.uniform(-.02, .02) if i % 3 else r.uniform(.62, .95)
        before = set(p.bm.faces); ring = [[p.bm.verts.new(P(x + math.cos(k * math.pi / 3 + i) * rad, y, z + math.sin(k * math.pi / 3 + i) * rad)) for k in range(6)] for y in (0, top)]
        for k in range(6): p.bm.faces.new((ring[0][k], ring[1][k], ring[1][(k + 1) % 6], ring[0][(k + 1) % 6]))
        p.bm.faces.new(ring[1][::-1]); fs = [f for f in p.bm.faces if f not in before]
        p.finish_faces(fs, .2)
        for f in fs: f.smooth = False
    R.append(p)
    return out


def material(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; bs = n['Principled BSDF']
    src = TEX if name in ('stone', 'cliff') else ROOT / 'apps/web/public/assets/textures/tower'
    img = lambda k, data: (lambda t: (setattr(t, 'image', bpy.data.images.load(str(src / f'{name}-{k}.webp'), check_existing=True)), setattr(t.image.colorspace_settings, 'name', 'Non-Color' if data else 'sRGB'), t)[-1])(n.new('ShaderNodeTexImage'))
    mul = n.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs[0].default_value = 1
    vc = n.new('ShaderNodeVertexColor'); vc.layer_name = 'Color'
    l.new(img('color', False).outputs[0], mul.inputs[6]); l.new(vc.outputs[0], mul.inputs[7]); l.new(mul.outputs[2], bs.inputs['Base Color'])
    l.new(img('roughness', True).outputs[0], bs.inputs['Roughness'])
    nm = n.new('ShaderNodeNormalMap'); l.new(img('normal', True).outputs[0], nm.inputs['Color']); l.new(nm.outputs[0], bs.inputs['Normal'])
    return m


def main():
    if '--textures' in sys.argv or not (TEX / 'cliff-color.webp').exists(): textures()
    bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene
    mats = {k: material(k) for k in ('stone', 'cliff', 'oak')}
    obs = []
    for cname, pieces in build().items():
        coll = bpy.data.collections.new(cname); scene.collection.children.link(coll)
        for p in pieces: obs.append(p.object(coll, mats[p.mat]))
    BLEND.parent.mkdir(parents=True, exist_ok=True)
    # geometry only: fortress.ts owns the materials, shared by every piece
    bare = {k: bpy.data.materials.new(k + '_') for k in mats}
    for o in obs: o['mat'] = o.data.materials[0].name; o.data.materials[0] = bare[o['mat']]
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=str(GLB), export_format='GLB', use_selection=True, export_yup=True, export_apply=True, export_tangents=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False)
    for o in obs: o.data.materials[0] = mats[o['mat']]
    for i, o in enumerate(obs): o.location = ((i % 7) * 1.6, (i // 7) * 2.2, 0)
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND), compress=True)
    for o in obs:
        dg = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); t = sum(len(p.vertices) - 2 for p in dg.data.polygons); print(f'{o.name:10} {t:5} tris', flush=True)
        assert t < 2200, (o.name, t)
    if '--preview' in sys.argv: preview(scene)
    if '--no-optimize' not in sys.argv: subprocess.run(['node', 'tools/optimize-glb.mjs', str(GLB)], cwd=ROOT, check=True)
    print('bytes', GLB.stat().st_size)


def preview(scene):
    scene.render.engine = 'CYCLES'; scene.cycles.samples = 40; scene.cycles.use_denoising = True
    from dungeon_section import use_gpu
    if '--cpu' not in sys.argv: print(use_gpu())
    w = bpy.data.worlds.new('W'); scene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .68, .82, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7
    s = bpy.data.objects.new('SUN', bpy.data.lights.new('SUN', 'SUN')); scene.collection.objects.link(s); s.data.energy = 3.2; s.data.angle = .03; s.rotation_euler = (math.radians(48), 0, math.radians(-38))
    c = bpy.data.objects.new('CAM', bpy.data.cameras.new('CAM')); scene.collection.objects.link(c); c.data.lens = 42; c.location = (4.8, -9.5, 8.2); c.rotation_euler = (math.radians(50), 0, 0); scene.camera = c
    scene.view_settings.view_transform = 'AgX'; scene.render.resolution_x, scene.render.resolution_y = 1500, 1000
    SHOTS.mkdir(parents=True, exist_ok=True); scene.render.filepath = str(SHOTS / 'kit.png'); bpy.ops.render.render(write_still=True)


if __name__ == '__main__': main()
