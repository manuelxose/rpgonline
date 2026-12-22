"""Broadleaf forest of the twilight look (EnvironmentDef.look): crowns of painted leaf clumps on crooked trunks.

    pnpm blender art/scripts/twilight_forest.py

Every crown is a handful of round lobes covered in cards of one painted clump (art/rellegar/source/foliage.png), so each card
reads as fifty leaves; the normals round the lobe and the vertex colour shades it, dark inside and below, light on top. The
pieces carry no texture: the slot `foliage` takes textures/twilight/foliage.webp in the game (render/art/kit-props.ts), whose
lowest tenth is bark. Units are cells, origin on the ground. Output: environment/rellegar_<piece>.glb and that texture.
"""
from math import cos, pi, sin, sqrt
from pathlib import Path
import random
import subprocess
import sys

import bpy
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'apps/web/public/assets/models/environment'
BARK = .1  # share of the atlas, at its foot
UP = Vector((0, 0, 1))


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

    def card(self, at, out, size, shade, hue, roll=.5, lit=None):
        """A clump facing `out`, its painted top upward, lit as part of the lobe it lies on."""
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
            uvs.append((1 - u if flip else u, BARK + (1 - BARK) * v))
            k = shade * (.8 + .3 * v)
            cols.append((*[min(1, h * k) for h in hue], 1))
        self.quad(pts, normals, uvs, cols)

    def lobe(self, c, r, cards, size, hue, floor, top, down=-.35):
        c = Vector(c)
        for i in range(cards):
            z = 1 - (i + .5) / cards * (1 - down)
            a = i * 2.39996 + self.r.uniform(-.25, .25)
            out = Vector((cos(a) * sqrt(max(0, 1 - z * z)), sin(a) * sqrt(max(0, 1 - z * z)), z))
            at = c + Vector((out.x, out.y, out.z * .78)) * r * self.r.uniform(.7, 1.12)
            high = min(1, max(0, (at.z - floor) / (top - floor)))
            # it leans to the sky, where the board is seen from, and none lies flat on the lobe: the outline is leaves, not a ball
            loose = Vector((self.r.uniform(-1, 1), self.r.uniform(-1, 1), self.r.uniform(-.3, .8))) * .5
            self.card(at, (out * .75 + Vector((0, 0, .55)) + loose).normalized(), size * self.r.uniform(.85, 1.15), .2 + .8 * high ** 1.5, [h * self.r.uniform(.8, 1.15) for h in hue], lit=out)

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


def tree(seed, lobes, trunk, hue, density=1.5, size=.7):
    t = Leaves(seed)
    base = Vector((0, 0, -.1))
    for end, r0, r1 in trunk:
        t.limb(base, end, r0, r1)
        base = Vector(end)
    floor, top = min(c[2] - r for c, r in lobes), max(c[2] + r for c, r in lobes)
    for c, r in lobes:
        t.limb(base - Vector((0, 0, .2)), c, .06, .02, 5)
        t.lobe(c, r, max(6, round(34 * density * (r / .6) ** 2)), size * (r / .6) ** .6 / density ** .4, hue, floor, top)
    return t


GREEN, TEAL, LIME, VIOLET = (.62, .72, .74), (.42, .66, .8), (.86, .8, .62), (.75, .42, 1.6)
ROUND = [((0, 0, 2.1), .5), ((.55, .1, 1.8), .42), ((-.45, .42, 1.85), .44), ((-.3, -.6, 1.7), .4), ((.4, -.5, 1.95), .36), ((.25, .7, 1.65), .38), ((.95, -.2, 1.5), .3), ((-.9, -.1, 1.6), .32), ((-.6, .85, 1.5), .28)]
WIDE = [((0, .1, 1.95), .48), ((.8, .15, 1.7), .42), ((-.75, .2, 1.75), .42), ((.1, .8, 1.6), .4), ((-.1, -.8, 1.65), .42), ((.6, -.6, 1.85), .34), ((-.6, -.45, 1.95), .36), ((1.2, -.1, 1.45), .28), ((-1.15, -.15, 1.55), .28), ((.7, .85, 1.45), .28), ((-.65, .85, 1.5), .28)]
TALL = [((0, 0, 2.95), .5), ((.28, .2, 2.4), .56), ((-.35, -.1, 2.1), .58), ((.2, -.42, 1.75), .52), ((-.1, .5, 1.6), .5)]
STRAIGHT, CROOKED = [((.05, 0, .8), .15, .1), ((0, .05, 1.5), .1, .07)], [((.14, -.05, .6), .17, .12), ((-.05, .05, 1.25), .12, .08)]


def bush(seed, hue):
    t = Leaves(seed)
    for c, r in (((0, 0, .26), .36), ((.3, .12, .18), .27), ((-.24, .22, .2), .28), ((-.05, -.3, .17), .26)):
        t.lobe(c, r, 13, .46, hue, -.1, .62, -.1)
    return t


def under(seed, hue):
    """Knee-high clumps: they fill the corners of open cells and hide nobody."""
    t = Leaves(seed)
    for i in range(3):
        a = i * 2.1 + seed
        t.lobe((cos(a) * .12, sin(a) * .12, .05), .13, 6, .24, hue, -.12, .24, .05)
    return t


def vine():
    """A curtain of leaves down a cliff: origin on the lip, hanging 1 along -y and out toward +z of the game."""
    t = Leaves(31)
    for i in range(5):
        x, l = -.4 + i * .2, .5 + .45 * t.r.random()
        for k in range(round(l / .13)):
            y = .05 - k * .13
            t.card(Vector((x + t.r.uniform(-.05, .05), -.07 - .05 * t.r.random(), y)), Vector((t.r.uniform(-.3, .3), -1, .35)).normalized(), .27 * (1 - .4 * k * .13 / l), 1 - .45 * k * .13, GREEN)
    return t


PIECES = {
    'tree_a': lambda: tree(1, ROUND, STRAIGHT, GREEN), 'tree_b': lambda: tree(2, WIDE, CROOKED, TEAL), 'tree_c': lambda: tree(3, TALL, STRAIGHT, GREEN), 'tree_d': lambda: tree(4, WIDE, CROOKED, LIME),
    'tree_bloom': lambda: tree(5, WIDE, CROOKED, VIOLET), 'far_tree': lambda: tree(6, ROUND, STRAIGHT, GREEN, .6, .72), 'far_tree_b': lambda: tree(7, TALL, STRAIGHT, TEAL, .6, .72),
    'bush_a': lambda: bush(8, GREEN), 'bush_b': lambda: bush(9, TEAL), 'under_a': lambda: under(10, GREEN), 'under_b': lambda: under(11, LIME), 'vine': vine,
}

if __name__ == '__main__':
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
