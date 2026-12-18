"""pnpm blender art/scripts/underground_contour.py

Cliff and ruin instances. Origin at the lip of the visible wall, -Y points out.
Textures: original fissured slate and CC0 ambientCG timber/iron from art/library.
"""
import random
import subprocess
import sys
from math import cos, pi, sin
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix

sys.path.insert(0, str(Path(__file__).parent))
import library
from dungeon_section import ROOT, baked_material, block, mesh_obj, wedge

GLB = ROOT / 'apps/web/public/assets/models/environment/underground_contour.glb'
R = random.Random(771)
N = 512


def image(name, rgb, srgb=False):
    img = bpy.data.images.new(name, N, N, alpha=False)
    if not srgb:
        img.colorspace_settings.name = 'Non-Color'
    pixels = np.ones((N, N, 4), np.float32)
    pixels[:, :, :3] = np.clip(rgb, 0, 1)
    img.pixels.foreach_set(pixels.ravel())
    img.pack()
    return img


def slate():
    """Warped bedding planes, fractures and crystalline inclusions. All octaves tile."""
    rng = np.random.default_rng(59)
    y, x = np.indices((N, N)) / N

    def noise(n):
        a = rng.uniform(-1, 1, (n, n))
        i, j = (x*n).astype(int), (y*n).astype(int)
        u, v = x*n-i, y*n-j
        return ((1-u)*a[j, i] + u*a[j, (i+1)%n])*(1-v) + ((1-u)*a[(j+1)%n, i] + u*a[(j+1)%n, (i+1)%n])*v

    grain = noise(128)*.55 + noise(256)*.3 + noise(512)*.15
    strata = noise(4)*.5 + noise(16)*.24 + noise(32)*.14 + noise(64)*.1 + grain*.14
    seam = np.abs(np.sin(pi*(y*12+x+strata*1.6)))
    crack = np.minimum(seam, np.abs(np.sin(pi*(x*4-y*2+noise(8)*.72+strata*.45))))
    occlusion = 1 - .86*np.exp(-crack*12)
    height = strata + .18*grain + .31*occlusion + .07*seam
    normal = np.stack([np.roll(height, 1, axis)-np.roll(height, -1, axis) for axis in (1, 0)]
                      + [np.full_like(x, .8)], axis=-1)
    normal /= np.linalg.norm(normal, axis=-1, keepdims=True)
    grey = (.18 + .16*strata + .082*grain + .045*seam) * occlusion
    rgb = np.stack([grey*1.05, grey, grey*.95], axis=-1)
    rgb += np.maximum(0, strata+grain-.56)[:, :, None] * [.23, .15, .06]
    orm = np.stack([occlusion, .8-.17*strata+.12*grain, np.zeros_like(x)], axis=-1)
    return baked_material('Slate', image('slate', rgb, True), image('slate_orm', orm),
                          image('slate_normal', normal*.5+.5))


def cc0(asset, name):
    source = library.find(asset)

    def load(kind):
        tex = bpy.data.images.load(str(ROOT / source['path'] / source['maps'][kind]))
        if kind != 'color':
            tex.colorspace_settings.name = 'Non-Color'
        tex.scale(N, N)
        a = np.empty(N*N*4, np.float32)
        tex.pixels.foreach_get(a)
        bpy.data.images.remove(tex)
        return a.reshape(N, N, 4)[:, :, :3]

    orm = np.ones((N, N, 3))
    orm[:, :, 1] = load('roughness')[:, :, 0]
    orm[:, :, 2] = load('metalness')[:, :, 0]
    return baked_material(name, image(name, load('color'), True), image(name+'_orm', orm),
                          image(name+'_normal', load('normal')))


def crag(bm, x, y, z, width, depth, height, sides=8):
    """Split bedrock with an undercut heel, broken arrises and tilted cleavage."""
    a = R.random()*pi
    slope = R.uniform(-.22, .22)
    outline = []
    for i in range(sides):
        angle = a + 2*pi*(i+R.uniform(-.22, .22))/sides
        r = R.uniform(.80, 1.17)
        outline.append((width*cos(angle)*r, depth*sin(angle)*r))
    previous = None
    for h, taper in ((-1, .53), (-.36, .92), (-.10, 1), (0, .74)):
        ring = []
        for u, v in outline:
            t = taper * R.uniform(.89, 1.11)
            ring.append(bm.verts.new((x+u*t+h*slope*width, y+v*t, z+h*height+u*slope+R.uniform(-.035, .035)*height)))
        if previous:
            for i in range(sides):
                bm.faces.new([previous[i-1], previous[i], ring[i], ring[i-1]])
        else:
            bm.faces.new(ring[::-1])
        previous = ring
    bm.faces.new(previous)


def cliff(bm, variant):
    crag(bm, 0, .04, -.12, .95, .83, 4.8)
    for i in range(3+variant):
        x = R.uniform(-.52, .52)
        crag(bm, x, R.uniform(-.7, -.13), R.uniform(-1.6, .05), R.uniform(.33, .63), .48, R.uniform(2, 4))
    for i in range(5):
        crag(bm, R.uniform(-.53, .53), R.uniform(-.56, .12), R.uniform(-.17, .24), .42, .42, R.uniform(.38, .98), 6)


def rubble(bm):
    for i in range(14):
        r = R.uniform(.045, .18)
        crag(bm, R.uniform(-.46, .46), R.uniform(-.24, .24), .3*r, r, r*.76, r*1.46, 5)


def mine(bm):
    # Broken timber trestle, cross braces, ties and handrails.
    for x in (-.43, .43):
        block(bm, x-.075, x+.075, -4.4, .12, -1.02, -.8, .01, 1)
        for y in (-1.35, -3.76):
            block(bm, x-.09, x+.09, y-.09, y+.09, -5.3, -.24, .014, 1)
            block(bm, x-.12, x+.12, y-.12, y+.12, -1.26, -1.1, .01, 1)
        for sign in (-1, 1):
            start = len(bm.verts)
            block(bm, x-.06, x+.06, -.06, .06, -1.7, 1.7, .009, 1)
            bm.verts.ensure_lookup_table()
            bmesh.ops.transform(bm, verts=list(bm.verts)[start:], matrix=(
                Matrix.Translation((sign*.06, -2.55, -2.26)) @ Matrix.Rotation(sign*pi/4, 4, 'X')))
        block(bm, x-.035, x+.035, -3.85, -1.22, -.31, -.23, .008, 1)
    for i in range(23):
        if i not in (8, 21):
            y = -.19*i
            block(bm, R.uniform(-.76, -.58), R.uniform(.58, .76), y-.165, y, -.84, R.uniform(-.76, -.71), .01, 1)


def crypt(bm):
    # Funerary arcade with archivolt, imposts and a tomb on the landing.
    for x in (-.94, .94):
        for i in range(7):
            z = -1.44-i*.54
            block(bm, x-.21, x+.21, -2.95, -2.51, z-.535, z, .022, 1)
        for z, w in ((-1.6, .27), (-1.45, .32), (-3.81, .3)):
            block(bm, x-w, x+w, -2.73-w, -2.73+w, z-.13, z, .013, 1)
    for i in range(15):
        for inner, outer, d in ((.74, 1.11, .23), (1.11, 1.18, .28)):
            wedge(bm, pi*i/15+.003, pi*(i+1)/15-.003, inner, outer, 0, -1.45, -2.73-d, -2.73+d)
    for z, w, h in ((-2.7, 1.2, .28), (-2.42, .74, .11), (-2.31, .68, .39), (-1.92, .76, .12), (-1.8, .58, .07)):
        block(bm, -w, w, -2.79-w*.55, -2.79+w*.55, z, z+h, .025, 1)


def forge(bm):
    # Riveted shaft, concentric steel bands, stiffeners and slotted vent cap.
    for z, h, r in ((-3.15, 5, .61), (-.72, .12, .74), (-1, .08, .68), (-1.72, .16, .79), (-3.4, .2, .74)):
        bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=r, radius2=r,
                              depth=h, matrix=Matrix.Translation((0, -2.3, z)))
    for i in range(14):
        a = 2*pi*i/14
        for z, h, r in ((-2.28, 3, .075), (-1.71, .24, .098)):
            bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=r, radius2=r, depth=h,
                                  matrix=Matrix.Translation((.645*cos(a), -2.3+.645*sin(a), z)))
    for i in range(-4, 5):
        w = (.51-(i*.15)**2)**.5
        block(bm, i*.15-.04, i*.15+.04, -2.3-w, -2.3+w, -.68, -.55, .012, 1)
    for x in (-.4, .4):
        block(bm, x-.08, x+.08, -2, 0, -1.61, -1.35, .02, 1)


def sanctum(bm):
    for i in range(13):
        z, y = -.52-.14*i, -.3*i
        block(bm, -.78, .78, y-.315, y, z-.51, z, .015, 1)
    for x, top in ((-1, -.24), (1, -1.36)):
        for z, h, r in ((-3.7, 3.2, .3), (-2.11, .22, .4), (-1.94, .13, .33),
                        ((top-1.88)/2, top+1.88, .245), (top, .14, .31), (top+.12, .1, .38)):
            bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=r, radius2=r, depth=h,
                                  matrix=Matrix.Translation((x, -3.6, z)))
        for i in range(12):
            a = pi*i/6
            bmesh.ops.create_cone(bm, cap_ends=True, segments=5, radius1=.042, radius2=.034, depth=top+1.86,
                                  matrix=Matrix.Translation((x+.24*cos(a), -3.6+.24*sin(a), (top-1.88)/2)))


def finish(ob):
    me = ob.data
    uv = me.uv_layers.new()
    colors = me.color_attributes.new(name='patina', type='BYTE_COLOR', domain='POINT')
    me.color_attributes.active_color = colors
    for f in me.polygons:
        axis = max(range(3), key=lambda i: abs(f.normal[i]))
        for j in f.loop_indices:
            p = me.vertices[me.loops[j].vertex_index].co
            uv.data[j].uv = (p[(axis+1)%3]*.71, p[(axis+2)%3]*.71)
    for v in me.vertices:
        # Ground the footing in shadow. Avoid silver-grey stone at the base of the chasm.
        shade = max(.026, min(1, 1+v.co.z*.22))**1.6
        colors.data[v.index].color = (shade, shade, shade, 1)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    stone = slate()
    timber = cc0('acg-planks020', 'Oak')
    iron = cc0('acg-metal056b', 'Iron')
    modules = [('cliff'+str(i), lambda bm, i=i: cliff(bm, i), stone) for i in range(3)]
    modules += [('rubble', rubble, stone), ('mine', mine, timber), ('crypt', crypt, stone),
                ('sanctum', sanctum, stone), ('forge', forge, iron)]
    lod0 = bpy.data.objects.new('LOD0', None)
    lod1 = bpy.data.objects.new('LOD1', None)
    for lod in (lod0, lod1):
        bpy.context.scene.collection.objects.link(lod)
    for name, build, mat in modules:
        bm = bmesh.new()
        build(bm)
        bm.normal_update()
        ob = mesh_obj(name, bm, mat)
        ob.parent = lod0
        finish(ob)
        low = ob.copy()
        low.parent = lod1
        low.data = ob.data.copy()
        low.name = name + '_low'
        bpy.context.scene.collection.objects.link(low)
        low.modifiers.new('LOD1', 'DECIMATE').ratio = .38
    bpy.ops.export_scene.gltf(filepath=str(GLB), export_format='GLB', export_apply=True,
                              export_vertex_color='ACTIVE', export_yup=True)
    # Space out masters in the editable source only. The runtime shares one origin.
    for i, (name, _, _) in enumerate(modules):
        bpy.data.objects[name].location.x = i*3.4
        bpy.data.objects[name+'_low'].location = (i*3.4, -7, 0)
    if '--blend' in sys.argv:
        bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'art/blender/environment/underground_contour.blend'), compress=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(GLB))
    for name, _, _ in modules:
        hi, low = [bpy.data.objects[name+suffix] for suffix in ('', '_low')]
        assert len(low.data.polygons) < len(hi.data.polygons)
        for ob in (hi, low):
            assert ob.data.uv_layers and ob.data.color_attributes
            assert max(v[2] for v in ob.bound_box) < .55
            assert min(v[2] for v in ob.bound_box) > -7
            assert len([n for n in ob.active_material.node_tree.nodes if n.type == 'TEX_IMAGE']) >= 3
        print(name, len(hi.data.polygons), len(low.data.polygons))
    if '--no-optimize' not in sys.argv:
        subprocess.run(['node', 'tools/optimize-glb.mjs', str(GLB)], cwd=ROOT, check=True)


if __name__ == '__main__':
    main()
