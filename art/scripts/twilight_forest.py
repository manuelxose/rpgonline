"""Broadleaf forest of the twilight look (EnvironmentDef.look): crowns of leafy sprays on crooked trunks, ferns, rushes, ivy.

    pnpm blender art/scripts/twilight_forest.py [--pieces]      --pieces: keeps the atlas there is

The atlas is modelled leaf by leaf and seen from the front (valley_ground.py): two sprays of a branch, a frond of fern and a
clump of rushes, over a strip of bark. A crown is some hundred cards of those sprays about its boughs, lit as one mass by the
normals round it, dark within by its vertex colour. Slot `foliage` (render/art/kit-props.ts) takes both files. Units are cells,
origin on the ground.

  assets/textures/valley/leaves-{color,normal}.webp      1024 px, colour with its cut-out
  assets/models/environment/rellegar_<piece>.glb
"""
from math import cos, pi, sin, sqrt
from pathlib import Path
import random
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from valley_ground import OUT as MAPS, Plot, S, shoot

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'apps/web/public/assets/models/environment'
BARK = .1  # share of the atlas, at its foot
UP = Vector((0, 0, 1))
# corner of each picture in the atlas, over the bark: across, up
SPRAY, SPRIG, FROND, RUSH = (0, 0), (1, 0), (0, 1), (1, 1)


# ------------------------------------------------------------------ the atlas
def atlas():
    """Four pictures of 2.5 x 2.5 on one plot; what is nearer the eye lies over the rest and shades it."""
    p = Plot(77); r = p.r
    leafy = np.array([(.20, .29, .125), (.165, .27, .14), (.235, .31, .12), (.15, .235, .125), (.255, .30, .135)])
    wood = np.array((.17, .13, .095))

    def twig(a, b, z, thick):
        a, b = np.array(a), np.array(b); d = b - a; m = (a + b) / 2
        p.twigs(m[:1], m[1:], np.array([z]), np.array([np.arctan2(d[1], d[0])]), np.array([np.hypot(*d) * 1.02]), np.array([thick]), wood[None])

    def bough(foot, turn, length, size, depth, slim, z=.3):
        """A twig with a leaf to each side all along and one at its end; the first ones carry twigs of their own."""
        d, side = np.array((cos(turn), sin(turn))), np.array((-sin(turn), cos(turn)))
        twig(foot, foot + d * length, z, .02 + .018 * depth)
        n = max(3, round(length / (size * .42)))
        t = np.repeat((np.arange(n) + .7) / n, 2); s = np.tile([-1, 1], n)
        at = foot + d * (t * length)[:, None] + side * (s * size * .34)[:, None]
        L = size * r.uniform(.75, 1.15, 2 * n) * (1.08 - .35 * t)
        c = leafy[r.integers(len(leafy), size=2 * n)] * r.uniform(.78, 1.22, (2 * n, 1))
        p.leaves(at[:, 0], at[:, 1], z + r.uniform(-.03, .12, 2 * n), turn + s * r.uniform(.55, 1.0, 2 * n), L, r.normal(.12, .2, 2 * n), c, slim=slim, cup=.3)
        e = foot + d * (length + size * .3)
        p.leaves(e[:1], e[1:], np.array([z + .08]), np.array([turn]), np.array([size]), np.array([.1]), leafy[:1], slim=slim, cup=.3)
        if depth:
            for k, u in enumerate(np.linspace(.16, .82, 4 + depth)):
                q = 1 if k % 2 else -1
                bough(foot + d * length * u, turn + q * r.uniform(.6, .95), length * (.62 - .38 * u) * r.uniform(.85, 1.1), size, depth - 1, slim, z + r.uniform(-.1, .14))

    bough(np.array((1.25, .22)), pi / 2 + .05, 1.62, .27, 2, .58)
    bough(np.array((3.72, .2)), pi / 2 - .06, 1.72, .19, 2, .42)
    # a frond of fern, its stem rising through the middle, the leaflets shorter towards the tip
    foot, L = np.array((1.25, 2.58)), 2.2
    p.stones(np.full(60, foot[0]), foot[1] + np.linspace(0, L * .96, 60), np.full(60, .32), np.linspace(.05, .016, 60), np.tile((.24, .22, .11), (60, 1)), knobs=0)
    for t in np.linspace(.13, .985, 26):
        for q in (-1, 1):
            w = 1.02 * (1 - t) ** .8 * min(1, .5 + t * 2.6) + .04; a = pi / 2 - q * (1.22 - .35 * t); d = np.array((cos(a), sin(a)))
            n = max(2, round(w / .05)); u = (np.arange(n) + .6) / n; x, y = foot[0] + d[0] * u * w, foot[1] + L * t + d[1] * u * w
            c = np.array((.15, .27, .115)) * (1.12 - .25 * t) * r.uniform(.85, 1.15, (n, 1)); size = .125 * (1.2 - .75 * u) * (1.15 - .55 * t)
            for o in (-1, 1): p.leaves(x + np.cos(a + o * 1.05) * size * .42, y + np.sin(a + o * 1.05) * size * .42, .3 + .06 * u, np.full(n, a + o * 1.05), size, np.full(n, .12), c, slim=.62)
            p.leaves(*(np.array([v]) for v in (*(foot + (0, L * t) + d * w * .5), .29, a, w * 1.08, .0)), c[:1] * .8, slim=.045)
    # rushes and long grass from one foot
    n = 190; a = r.normal(0, .26, n).clip(-.62, .62); x = 3.75 + r.normal(0, .17, n).clip(-.4, .4); L = r.uniform(1.0, 1.95, n) * (1 - .35 * np.abs(a))
    t = np.linspace(0, 1, 9)[None]
    w = (r.uniform(.022, .05, n)[:, None] * (1 - t ** 3) + .003); lean = a[:, None] * (t + .7 * t ** 2.5) * L[:, None]
    cx, cy, z = x[:, None] + lean * .62, 2.56 + t * L[:, None] * .98, r.uniform(.1, .5, n)[:, None] + t * .05
    pts = np.stack([np.stack([cx - w, cy, z], -1), np.stack([cx, cy, z + w * .7], -1), np.stack([cx + w, cy, z], -1)], 2).reshape(n, -1, 3)
    f = np.array([[i * 3 + k, i * 3 + k + 1, i * 3 + k + 4, i * 3 + k + 3] for i in range(8) for k in (0, 1)])
    c = np.where(r.random((n, 1)) < .22, (.36, .33, .17), (.20, .275, .12)) * r.uniform(.75, 1.25, (n, 1)); k = np.repeat(t, 3, 1)[..., None]
    p.add(pts, f, c[:, None] * (.45 + .7 * k), .8)

    got = shoot(p, 'hojas', .4)
    size = len(got['color']); foot = round(size * BARK)
    shut = got['orm'][..., 0:1]  # the shade a spray throws on itself is painted in: the piece has no map for it
    col = np.dstack([got['color'][..., :3] * (.42 + .58 * shut), got['color'][..., 3:]]); nor = got['normal'].copy(); nor[..., 3] = 1
    nor[..., :3] = np.where(got['color'][..., 3:] > .5, nor[..., :3], (.5, .5, 1))
    known = col[..., 3] > .5; rgb = col[..., :3]
    for _ in range(24):  # colour runs on under the cut-out edge, so no mip level mixes in the empty background
        for d in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            near = np.roll(known, d, (0, 1)) & ~known
            rgb[near] = np.roll(rgb, d, (0, 1))[near]; known |= near
    rgb[~known] = (.17, .24, .11)
    # squeezed over the bark: furrowed ridges that run up the trunk
    rows = (np.arange(size - foot) + .5) / (size - foot) * size
    out = np.empty((size, size, 4), np.float32); up = np.empty_like(out)
    out[foot:], up[foot:] = col[rows.astype(int)], nor[rows.astype(int)]
    x, y = np.meshgrid(np.arange(size) / size, np.arange(foot) / foot)
    g = np.random.default_rng(5).random((8, 64)); wave = lambda u, v, k: (lambda i, q: g[k, i % 64] * (1 - q) + g[k, (i + 1) % 64] * q)(np.floor(u).astype(int), u % 1)
    ridge = np.abs(wave(x * 32 + wave(y * 4, 0, 1) * 1.6, 0, 2) - .5) * 2 * .6 + np.abs(wave(x * 64 + y * 3, 0, 3) - .5) * .8
    out[:foot] = np.dstack([np.array((.23, .195, .155))[None, None] * (.45 + .85 * ridge)[..., None], np.ones((foot, size))])
    slope = np.gradient(ridge, axis=1) * 9
    up[:foot] = np.dstack([.5 - slope.clip(-.45, .45), np.full((foot, size), .5), np.full((foot, size), .9), np.ones((foot, size))])
    for name, a in (('leaves-color', out), ('leaves-normal', up)):
        img = bpy.data.images.new(name, size, size, alpha=True); img.colorspace_settings.name = 'Non-Color'; img.alpha_mode = 'CHANNEL_PACKED'
        img.pixels.foreach_set(a.clip(0, 1).astype(np.float32).ravel()); img.filepath_raw = str(MAPS / f'{name}.webp'); img.file_format = 'WEBP'; img.save(quality=88)
        print('[hojas]', name, (MAPS / f'{name}.webp').stat().st_size // 1024, 'KiB', flush=True)


# ------------------------------------------------------------------ the pieces
class Leaves:
    def __init__(self, seed):
        self.r = random.Random(seed)
        self.v, self.f, self.n, self.uv, self.c = [], [], [], [], []

    def quad(self, pts, normals, uvs, cols):
        i = len(self.v)
        self.v += pts
        self.f.append((i, i + 1, i + 2, i + 3))
        self.n += normals
        self.uv += uvs
        self.c += cols

    def card(self, at, out, size, shade, hue, roll=.5, lit=None, cell=None):
        """A spray facing `out`, its tip upward, lit as part of the lobe it lies on."""
        cell = cell or (SPRAY if self.r.random() < .5 else SPRIG)
        lit = lit or out
        right = UP.cross(out)
        right = right.normalized() if right.length > .05 else Vector((1, 0, 0))
        up = out.cross(right).normalized()
        turn = Matrix.Rotation(self.r.uniform(-roll, roll), 3, out)
        right, up = turn @ right * size / 2, turn @ up * size / 2
        flip = self.r.random() < .5
        pts, normals, uvs, cols = [], [], [], []
        for u, v in ((0, 0), (1, 0), (1, 1), (0, 1)):
            p = at + right * (u * 2 - 1) + up * (v * 2 - 1)
            pts.append(p)
            normals.append((lit + (p - at).normalized() * .4 + UP * .2).normalized())
            uvs.append(place(cell, 1 - u if flip else u, v))
            k = shade * (.8 + .3 * v)
            cols.append((*[min(1, h * k) for h in hue], 1))
        self.quad(pts, normals, uvs, cols)

    def lobe(self, c, r, cards, size, hue, floor, top, down=-.35, middle=None):
        c = Vector(c)
        for i in range(cards):
            z = 1 - (i + .5) / cards * (1 - down)
            a = i * 2.39996 + self.r.uniform(-.25, .25)
            out = Vector((cos(a) * sqrt(max(0, 1 - z * z)), sin(a) * sqrt(max(0, 1 - z * z)), z))
            at = c + Vector((out.x, out.y, out.z * .8)) * r * self.r.uniform(.55, 1.15)
            high = min(1, max(0, (at.z - floor) / (top - floor)))
            # it leans to the sky, where the board is seen from, and none lies flat on the lobe: the outline is leaves, not a ball
            loose = Vector((self.r.uniform(-1, 1), self.r.uniform(-1, 1), self.r.uniform(-.3, .8))) * .5
            # and it is lit as part of the whole crown as much as of its own head
            lit = out if middle is None else (out + (at - middle).normalized() * 1.2).normalized()
            within = min(1, max(0, (at - c).length / r - .55) * 2.2)
            self.card(at, (out * .75 + Vector((0, 0, .55)) + loose).normalized(), size * self.r.uniform(.75, 1.15), (.22 + .78 * high ** 1.3) * (.6 + .4 * within), [h * self.r.uniform(.82, 1.14) for h in hue], lit=lit, roll=1.2)

    def limb(self, a, b, ra, rb, sides=7):
        a, b = Vector(a), Vector(b)
        d = (b - a).normalized()
        x = d.cross(UP if abs(d.z) < .9 else Vector((1, 0, 0))).normalized()
        y = d.cross(x)
        for i in range(sides):
            t0, t1 = 2 * pi * i / sides, 2 * pi * (i + 1) / sides
            o0, o1 = x * cos(t0) + y * sin(t0), x * cos(t1) + y * sin(t1)
            self.quad([a + o0 * ra, a + o1 * ra, b + o1 * rb, b + o0 * rb], [o0, o1, o1, o0],
                      [(i / sides, .005), ((i + 1) / sides, .005), ((i + 1) / sides, BARK - .01), (i / sides, BARK - .01)], [(.3, .3, .34, 1)] * 2 + [(.18, .19, .24, 1)] * 2)

    def build(self, name):
        me = bpy.data.meshes.new(name)
        me.from_pydata(self.v, [], self.f)
        uv, col = me.uv_layers.new(name='UV'), me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
        for l in me.loops:
            uv.data[l.index].uv = self.uv[l.vertex_index]
            col.data[l.index].color = self.c[l.vertex_index]
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        me.normals_split_custom_set_from_vertices(self.n)
        me.materials.append(leaf)
        me.color_attributes.active_color = col
        me.color_attributes.render_color_index = 0
        ob = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(ob)
        return ob


def place(cell, u, v):
    """A point of one of the four pictures, clear of its neighbours."""
    return (cell[0] + .01 + u * .98) / 2, BARK + (1 - BARK) * (cell[1] + .01 + v * .98) / 2


def tree(seed, height, spread, boughs, hue, cards=560, size=.62):
    """A trunk that forks into boughs, each with two or three heads of leaves of its own: the crown is open, its edge uneven."""
    t = Leaves(seed); r = t.r
    fork = Vector((r.uniform(-.1, .1), r.uniform(-.1, .1), height * .42))
    t.limb((0, 0, -.12), fork * .5 + Vector((r.uniform(-.06, .06), r.uniform(-.06, .06), 0)), .15, .11)
    t.limb(fork * .5, fork, .11, .085)
    heads = []
    for i in range(boughs):
        a = i * 2.39996 + r.uniform(-.3, .3); d = spread * sqrt((i + .6) / boughs); z = height * (1 - .42 * (d / spread) ** 1.6) - r.uniform(0, .22)
        end = Vector((cos(a) * d, sin(a) * d, z)); mid = fork.lerp(end, .55) + Vector((0, 0, .12))
        t.limb(fork, mid, .055, .035, 5); t.limb(mid, end, .035, .015, 5)
        heads.append((end, r.uniform(.26, .4) * (1.15 - .3 * d / spread)))
        if d > spread * .45: heads.append((fork.lerp(end, .68) + Vector((r.uniform(-.18, .18), r.uniform(-.18, .18), -.06)), r.uniform(.2, .28)))
    floor, top = min(c.z - q for c, q in heads), max(c.z + q for c, q in heads); all_ = sum(q * q for _, q in heads)
    for c, q in heads: t.lobe(c, q, max(5, round(cards * q * q / all_)), size, hue, floor, top, middle=Vector((0, 0, floor + (top - floor) * .35)))
    return t


GREEN, TEAL, DRY, VIOLET = (.80, .90, .86), (.62, .84, .94), (1.02, .92, .66), (.95, .56, 1.3)


def bush(seed, hue):
    t = Leaves(seed); r = t.r
    for c, q in (((0, 0, .24), .3), ((.28, .12, .15), .22), ((-.22, .22, .17), .23), ((-.05, -.28, .14), .22)):
        t.limb((c[0] * .3, c[1] * .3, -.05), c, .02, .008, 4)
        t.lobe(c, q, 17, .4, hue, -.12, .6, down=-.2)
    return t


def fern(seed, hue):
    """Fronds out from one heart, the young ones upright inside the old: knee-high, it fills the corners of open cells and hides nobody."""
    t = Leaves(seed); r = t.r; old, n = 9, 15
    for i in range(n):
        young = i >= old; a = i * 2 * pi / (n - old if young else old) + r.uniform(-.3, .3); L = r.uniform(.2, .28) if young else r.uniform(.28, .44); w = L * r.uniform(.15, .2); d, side = Vector((cos(a), sin(a), 0)), Vector((-sin(a), cos(a), 0))
        path = [d * (.02 + L * (u * .55 + u * u * .45) * (.7 if young else 1)) + UP * L * ((1.3 * u - .5 * u * u) if young else (1.0 * u - .78 * u * u)) for u in (0, .35, .7, 1)]
        k = r.uniform(.55, 1.2) * (1.15 if young else 1)
        for q in range(3):
            v0, v1 = (0, .35, .7, 1)[q:q + 2]; lay = (d * .3 + UP).normalized()
            t.quad([path[q] - side * w, path[q] + side * w, path[q + 1] + side * w, path[q + 1] - side * w], [lay] * 4, [place(FROND, u, v) for u, v in ((0, v0), (1, v0), (1, v1), (0, v1))],
                   [(*[h * k * (.35 + .65 * v) for h in hue], 1) for v in (v0, v0, v1, v1)])
    return t


def rushes(seed, hue):
    t = Leaves(seed); r = t.r
    for i in range(4):
        a = i * pi / 4 + r.uniform(-.2, .2); at = Vector((r.uniform(-.09, .09), r.uniform(-.09, .09), 0)); w = r.uniform(.17, .23); h = r.uniform(.34, .5); side = Vector((cos(a), sin(a), 0)) * w
        t.quad([at - side, at + side, at + side + UP * h, at - side + UP * h], [UP] * 4, [place(RUSH, u, v) for u, v in ((0, 0), (1, 0), (1, 1), (0, 1))], [(*[c * k for c in hue], 1) for k in (.4, .4, 1.05, 1.05)])
    return t


def vine():
    """A curtain of leaves down a cliff: origin on the lip, hanging 1 along -y and out toward +z of the game."""
    t = Leaves(31)
    for i in range(6):
        x, l = -.42 + i * .17, .45 + .5 * t.r.random()
        for k in range(round(l / .11)):
            t.card(Vector((x + t.r.uniform(-.06, .06), -.06 - .06 * t.r.random(), .05 - k * .11)), Vector((t.r.uniform(-.4, .4), -1, .3)).normalized(), .26 * (1 - .35 * k * .11 / l), 1 - .5 * k * .11, GREEN, roll=3.1)
    return t


PIECES = {
    'tree_a': lambda: tree(1, 2.5, .95, 9, GREEN), 'tree_b': lambda: tree(2, 2.15, 1.1, 10, TEAL), 'tree_c': lambda: tree(3, 2.95, .8, 9, GREEN), 'tree_d': lambda: tree(4, 2.2, 1.05, 9, DRY),
    'tree_bloom': lambda: tree(5, 2.1, 1.0, 9, VIOLET), 'far_tree': lambda: tree(6, 2.6, 1.05, 7, GREEN, 150, .95), 'far_tree_b': lambda: tree(7, 3.0, .85, 7, TEAL, 150, .95),
    'bush_a': lambda: bush(8, GREEN), 'bush_b': lambda: bush(9, TEAL), 'under_a': lambda: fern(10, GREEN), 'under_b': lambda: rushes(11, DRY), 'vine': vine,
}

if __name__ == '__main__':
    if '--pieces' not in sys.argv: atlas()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    leaf = bpy.data.materials.new('foliage')
    leaf.use_nodes = True
    node = leaf.node_tree.nodes.new('ShaderNodeVertexColor')
    node.layer_name = 'Col'
    leaf.node_tree.links.new(node.outputs['Color'], leaf.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    for name, make in PIECES.items():
        ob = make().build(f'rellegar_{name}')
        for o in bpy.context.scene.objects:
            o.select_set(o == ob)
        bpy.context.view_layer.objects.active = ob
        path = OUT / f'{ob.name}.glb'
        # tangents or not, the UVs must survive: no texture asks for them here
        bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', use_selection=True, export_yup=True, export_vertex_color='ACTIVE', export_texcoords=True, export_normals=True)
        print('[bosque]', ob.name, len(ob.data.polygons) * 2, 'tri', path.stat().st_size // 1024, 'KiB')
