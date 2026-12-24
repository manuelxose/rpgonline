"""The master scene of the siege of the Celestial Tower (map id broken_tower): the board exactly as the game builds it, dressed with Blender's own materials and light.

    node art/scripts/level-dump.mjs broken_tower <dump>             (dev server up)
    pnpm blender art/scripts/tower_scene.py build <dump>            -> art/blender/environment/broken_tower_scene.blend
    pnpm blender art/scripts/tower_scene.py render <camera,...|all> [--res 1280x720] [--spp 96] [--out dir] [--frames a-b]

The layout is never edited here: it belongs to the map (World Creator). This scene is for light, renders and cinematics, and
for reading the level: its collections part terrain, building, crossings, dressing, plants, water, light, effects, and the
walkable surfaces and solid volumes the rules see. Kit pieces are modelled in fortress_kit.blend and siege_kit.blend (linked).
"""
import json
import math
import re
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
TEX = ROOT / 'apps/web/public/assets/textures'
BLEND = ROOT / 'art/blender/environment/broken_tower_scene.blend'
COLLECTIONS = ['Terrain', 'Mountains', 'Architecture', 'Interior spaces', 'Bridges and traversal', 'Props', 'Vegetation', 'Water',
               'Lighting', 'Visual effects', 'Collision geometry', 'Navigation reference', 'Exportable game assets', 'Figures', 'Cameras']
# name: (eye, target, lens, what is hidden) in cells of the map: x, y (row) and metres up
CAMERAS = {
    '01_aerial': ((42, 45, 26), (16.5, 16, 4), 30),
    '02_gameplay': ((31, 33, 20), (17, 18, 3), 38),
    '03_waterfall': ((21.5, 31, 5.4), (15.8, 22, 2.6), 30),
    '04_exterior': ((16.6, 36.5, 1.7), (16, 20, 4.6), 24),
    '05_armoury': ((19.4, 15.6, 7.0), (23, 11.6, 6.0), 20),
    '06_barbican': ((12.7, 21.6, 3.8), (9.8, 17.8, 2.0), 21),
    '07_nest': ((24.6, 8.7, 7.7), (19, 6.6, 6.4), 20),
    '08_crown': ((22, 24, 20), (10.4, 11.5, 12), 30),
    '09_vertical_combat': ((25, 28, 14), (17.5, 18.5, 3), 34),
    '10_cinematic': ((14.2, 42, 1.3), (16, 20, 4.6), 32),
}


def at(x, y, h):
    """A place on the map (x, row, metres up) in Blender's axes."""
    return Vector((x, -y, h))


def tree(name, side=False):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    n.clear()
    out, bs = n.new('ShaderNodeOutputMaterial'), n.new('ShaderNodeBsdfPrincipled')
    l.new(bs.outputs[0], out.inputs['Surface'])
    m.use_backface_culling = not side
    return m, n, l, bs, out


def picture(n, path, data=False, box=None, vec=None, links=None):
    t = n.new('ShaderNodeTexImage')
    t.image = bpy.data.images.load(str(path), check_existing=True)
    if data:
        t.image.colorspace_settings.name = 'Non-Color'
    if box is not None:
        t.projection, t.projection_blend = 'BOX', box
    if vec:
        links.new(vec, t.inputs['Vector'])
    return t


def math_node(n, l, op, a, b=None, clamp=False):
    m = n.new('ShaderNodeMath')
    m.operation, m.use_clamp = op, clamp
    for i, v in enumerate((a, b)):
        if v is None:
            continue
        if isinstance(v, (int, float)):
            m.inputs[i].default_value = v
        else:
            l.new(v, m.inputs[i])
    return m.outputs[0]


def mix(n, l, k, a, b, mode='MIX'):
    m = n.new('ShaderNodeMix')
    m.data_type, m.blend_type = 'RGBA', mode
    for s, v in ((m.inputs['Factor'], k), (m.inputs[6], a), (m.inputs[7], b)):
        if hasattr(v, 'links'):
            l.new(v, s)
        else:
            s.default_value = v
    return m.outputs[2]


def world_coords(n, l, scale):
    g, v = n.new('ShaderNodeNewGeometry'), n.new('ShaderNodeVectorMath')
    v.operation = 'SCALE'
    v.inputs['Scale'].default_value = scale
    l.new(g.outputs['Position'], v.inputs[0])
    return v.outputs[0], g


def damp(n, l, colour, z0=2.2):
    """Moss where rock and masonry lie flat and low; darker, wetter stone near the water."""
    g = n.new('ShaderNodeNewGeometry')
    up = n.new('ShaderNodeSeparateXYZ'); l.new(g.outputs['Normal'], up.inputs[0])
    noise = n.new('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value = 1.3; noise.inputs['Detail'].default_value = 8
    l.new(g.outputs['Position'], noise.inputs['Vector'])
    k = math_node(n, l, 'MULTIPLY', math_node(n, l, 'SMOOTH_MIN', up.outputs['Z'], 1.0), math_node(n, l, 'SUBTRACT', math_node(n, l, 'MULTIPLY', noise.outputs[0], 3.2), 1.45), True)
    return mix(n, l, math_node(n, l, 'MULTIPLY', k, 0.55, True), colour, (0.055, 0.085, 0.022, 1))


def rock_material(name, turf=False):
    m, n, l, bs, _ = tree(name, True)
    v, g = world_coords(n, l, 0.24)
    c = picture(n, TEX / 'fortress/cliff-color.webp', False, 0.35, v, l)
    r = picture(n, TEX / 'fortress/cliff-roughness.webp', True, 0.35, v, l)
    h = n.new('ShaderNodeTexNoise'); h.inputs['Scale'].default_value = 2.2; h.inputs['Detail'].default_value = 12; h.inputs['Roughness'].default_value = 0.62
    l.new(g.outputs['Position'], h.inputs['Vector'])
    col = damp(n, l, mix(n, l, 1.0, c.outputs[0], (0.66, 0.66, 0.66, 1), 'MULTIPLY'))
    if turf:
        vc = n.new('ShaderNodeVertexColor'); vc.layer_name = 'Color'
        up = n.new('ShaderNodeSeparateXYZ'); l.new(g.outputs['Normal'], up.inputs[0])
        v2, _ = world_coords(n, l, 0.27)
        flat = lambda f: mix(n, l, 1.0, picture(n, TEX / f'ground/{f}.webp', False, 0.2, v2, l).outputs[0], (0.34, 0.42, 0.36, 1), 'MULTIPLY')
        big = n.new('ShaderNodeTexNoise'); big.inputs['Scale'].default_value = 0.09; big.inputs['Detail'].default_value = 5
        l.new(g.outputs['Position'], big.inputs['Vector'])
        grass = mix(n, l, math_node(n, l, 'MULTIPLY', math_node(n, l, 'SUBTRACT', big.outputs[0], 0.42), 6, True), flat('grass'), flat('forest_floor'))
        # far slopes: the same rock at three sizes, or its tile shows; broad bands of light and dark stone
        v3, _ = world_coords(n, l, 0.043)
        col = mix(n, l, 0.62, col, mix(n, l, 1.0, picture(n, TEX / 'fortress/cliff-color.webp', False, 0.4, v3, l).outputs[0], (0.5, 0.52, 0.55, 1), 'MULTIPLY'))
        band = n.new('ShaderNodeTexNoise'); band.inputs['Scale'].default_value = 0.05; band.inputs['Detail'].default_value = 9; band.inputs['Roughness'].default_value = 0.65
        l.new(g.outputs['Position'], band.inputs['Vector'])
        col = mix(n, l, 1.0, col, mix(n, l, math_node(n, l, 'MULTIPLY', math_node(n, l, 'SUBTRACT', band.outputs[0], 0.35), 3.2, True), (0.42, 0.45, 0.5, 1), (1.15, 1.1, 1.0, 1)), 'MULTIPLY')
        ramp = n.new('ShaderNodeMapRange'); ramp.inputs[1].default_value = 0.72; ramp.inputs[2].default_value = 0.9
        l.new(math_node(n, l, 'ADD', up.outputs['Z'], math_node(n, l, 'MULTIPLY', math_node(n, l, 'SUBTRACT', h.outputs[0], 0.5), 0.5)), ramp.inputs[0])
        col = mix(n, l, ramp.outputs[0], col, grass)
    bump = n.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.55; bump.inputs['Distance'].default_value = 0.12
    l.new(math_node(n, l, 'ADD', h.outputs[0], math_node(n, l, 'MULTIPLY', c.outputs[0], 0.8)), bump.inputs['Height'])
    l.new(col, bs.inputs['Base Color']); l.new(r.outputs[0], bs.inputs['Roughness']); l.new(bump.outputs[0], bs.inputs['Normal'])
    return m


def ground_material():
    """The painted grounds, by the same weights the game blends them with (attributes gw0 and gw1)."""
    m, n, l, bs, _ = tree('GROUND', True)
    v, g = world_coords(n, l, 0.27)
    vc = n.new('ShaderNodeVertexColor'); vc.layer_name = 'Color'
    stone = picture(n, TEX / 'fortress/stone-color.webp', False, 0.1, v, l)
    col = mix(n, l, 1.0, stone.outputs[0], (0.85, 0.82, 0.76, 1), 'MULTIPLY')
    files = [('_GW0', ['grass', 'dirt', 'mud', 'rock']), ('_GW1', ['gravel', 'forest_floor', 'mud', 'gravel'])]
    height = stone.outputs[0]
    for attr, names in files:
        a = n.new('ShaderNodeAttribute'); a.attribute_name = attr
        parts = n.new('ShaderNodeSeparateColor'); l.new(a.outputs['Color'], parts.inputs[0])
        for k, (w, f) in enumerate(zip([*parts.outputs, a.outputs['Alpha']], names)):
            t = picture(n, TEX / f'ground/{f}.webp', False, 0.1, v, l)
            c = t.outputs[0] if attr == '_GW0' or k < 2 else mix(n, l, 1.0, t.outputs[0], (0.55, 0.55, 0.55, 1), 'MULTIPLY')
            col, height = mix(n, l, w, col, c), mix(n, l, w, height, t.outputs[0])
    bump = n.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.6; bump.inputs['Distance'].default_value = 0.07
    l.new(height, bump.inputs['Height']); l.new(bump.outputs[0], bs.inputs['Normal'])
    l.new(col, bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = 0.88
    return m


def water_material():
    m, n, l, bs, out = tree('WATER', True)
    g = n.new('ShaderNodeNewGeometry')
    flow = n.new('ShaderNodeMapping'); l.new(g.outputs['Position'], flow.inputs['Vector'])
    flow.inputs['Location'].driver_add('default_value', 1).driver.expression = 'frame * 0.035'
    a, b = n.new('ShaderNodeTexNoise'), n.new('ShaderNodeTexNoise')
    for t, s in ((a, 1.7), (b, 7.5)):
        t.inputs['Scale'].default_value, t.inputs['Detail'].default_value = s, 6
        l.new(flow.outputs[0], t.inputs['Vector'])
    bump = n.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.35; bump.inputs['Distance'].default_value = 0.12
    l.new(math_node(n, l, 'ADD', a.outputs[0], math_node(n, l, 'MULTIPLY', b.outputs[0], 0.35)), bump.inputs['Height'])
    foam = math_node(n, l, 'MULTIPLY', math_node(n, l, 'SUBTRACT', math_node(n, l, 'MULTIPLY', a.outputs[0], b.outputs[0]), 0.33), 5, True)
    # the pool boils where the falls land, and the froth thins out downstream (celestial_river.py)
    d, s = n.new('ShaderNodeAttribute'), n.new('ShaderNodeSeparateXYZ'); d.attribute_name = '_FROTH'; l.new(d.outputs['Vector'], s.inputs[0])
    boil = math_node(n, l, 'MULTIPLY', s.outputs[0], 1.15, True)
    foam = math_node(n, l, 'MAXIMUM', foam, math_node(n, l, 'MULTIPLY', math_node(n, l, 'SUBTRACT', math_node(n, l, 'ADD', boil, math_node(n, l, 'MULTIPLY', a.outputs[0], 0.9)), 0.95), 2.4, True))
    l.new(mix(n, l, foam, (0.012, 0.042, 0.048, 1), (0.55, 0.62, 0.62, 1)), bs.inputs['Base Color'])
    l.new(math_node(n, l, 'ADD', 0.05, math_node(n, l, 'MULTIPLY', foam, 0.5)), bs.inputs['Roughness'])
    bs.inputs['IOR'].default_value = 1.33
    l.new(bump.outputs[0], bs.inputs['Normal'])
    return m


def threads_material():
    """The river's threads (render/art/river-model.ts): the same sums, so each is torn into strands by the baked water, white where it has struck, glass where it runs smooth."""
    m, n, l, bs, out = tree('THREADS', True)
    M = lambda op, a, b=None, c=False: math_node(n, l, op, a, b, c)
    def part(name):
        a, s = n.new('ShaderNodeAttribute'), n.new('ShaderNodeSeparateXYZ'); a.attribute_name = name; l.new(a.outputs['Vector'], s.inputs[0]); return s.outputs
    def ease(a, b, x):
        r = n.new('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'; r.inputs[1].default_value, r.inputs[2].default_value = a, b; l.new(x, r.inputs[0]); return r.outputs[0]
    (u, since, foam), (_, seed, ends) = part('_RUN'), part('_KIND')
    clock = n.new('ShaderNodeValue'); clock.outputs[0].driver_add('default_value').driver.expression = 'frame / 24 + 7'
    born = M('SUBTRACT', clock.outputs[0], since)
    def water(ks, ku, kv):
        c, s = n.new('ShaderNodeCombineXYZ'), n.new('ShaderNodeSeparateColor')
        l.new(M('ADD', M('MULTIPLY', seed, ks), M('MULTIPLY', u, ku)), c.inputs[0]); l.new(M('ADD', M('MULTIPLY', born, kv), seed), c.inputs[1])
        l.new(picture(n, TEX / 'fortress/cascade.webp', True, None, c.outputs[0], l).outputs[0], s.inputs[0]); return s.outputs
    a, b = water(7.3, .06, .33), water(3.1, .17, .71)
    k, torn, smooth = ease(.1, .55, foam), M('ADD', M('MULTIPLY', a[0], .75), M('MULTIPLY', b[0], .55)), M('ADD', M('MULTIPLY', a[1], .8), .3)
    body = M('ADD', M('MULTIPLY', torn, k), M('MULTIPLY', smooth, M('SUBTRACT', 1, k)))
    hem = M('SUBTRACT', 1, ease(.3, 1, M('ABSOLUTE', u)))
    al = M('MULTIPLY', M('MULTIPLY', hem, ease(.14, .8, M('MULTIPLY', body, .9))), M('MULTIPLY', M('ADD', M('MULTIPLY', ease(.05, .7, foam), .62), .2), ease(0, .5, ends)))
    l.new(mix(n, l, M('ADD', M('MULTIPLY', foam, .95), M('MULTIPLY', M('SUBTRACT', body, .5), .7), True), (.12, .21, .26, 1), (.80, .88, .92, 1)), bs.inputs['Base Color'])
    l.new(al, bs.inputs['Alpha'])
    bs.inputs['Roughness'].default_value = .35
    return m


def cascade_material(layer):
    """The falls' own shader (render/art/cascade.ts) as nodes: the baked water of waterfall_bake.py scrolled by time of flight."""
    m, n, l, bs, out = tree(f'CASCADE_{layer}', True)
    M = lambda op, a, b=None, c=False: math_node(n, l, op, a, b, c)
    def ease(a, b, x):
        r = n.new('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'
        r.inputs[1].default_value = a
        l.new(x, r.inputs[0])
        if isinstance(b, (int, float)): r.inputs[2].default_value = b
        else: l.new(b, r.inputs[2])
        return r.outputs[0]
    at_, uv, air = n.new('ShaderNodeSeparateXYZ'), n.new('ShaderNodeSeparateXYZ'), n.new('ShaderNodeSeparateXYZ')
    g, tc, a = n.new('ShaderNodeNewGeometry'), n.new('ShaderNodeTexCoord'), n.new('ShaderNodeAttribute')
    a.attribute_name = '_AIR'
    l.new(g.outputs['Position'], at_.inputs[0]); l.new(tc.outputs['UV'], uv.inputs[0]); l.new(a.outputs['Vector'], air.inputs[0])
    clock = n.new('ShaderNodeValue'); clock.outputs[0].driver_add('default_value').driver.expression = 'frame / 24 + 7'
    across = M('ADD', M('SUBTRACT', at_.outputs[0], at_.outputs[1]), layer * 1.7)
    born, fall = M('SUBTRACT', clock.outputs[0], air.outputs[0]), M('SUBTRACT', 1.0, uv.outputs[1], True)  # glTF turns v over
    def water(ku, bu, kv, bv):
        c = n.new('ShaderNodeCombineXYZ')
        l.new(M('ADD', M('MULTIPLY', across, ku), bu), c.inputs[0]); l.new(M('ADD', M('MULTIPLY', born, kv), bv), c.inputs[1])
        s = n.new('ShaderNodeSeparateColor'); l.new(picture(n, TEX / 'fortress/cascade.webp', True, None, c.outputs[0], l).outputs[0], s.inputs[0])
        return s.outputs
    A, B = water(.31, 0, .62, 0), water(.67, .43, 1.05, .2)
    sheet, threads, torn = M('ADD', M('MULTIPLY', A[1], .6), M('MULTIPLY', B[1], .4)), M('MAXIMUM', A[0], M('MULTIPLY', B[0], .85)), ease(.04, .55, fall)
    thick, thin = M('ADD', M('MULTIPLY', sheet, .75), .28), M('ADD', M('MULTIPLY', threads, 1.25), M('MULTIPLY', A[1], .22))
    body = M('ADD', M('MULTIPLY', thick, M('SUBTRACT', 1.0, torn)), M('MULTIPLY', thin, torn))
    white = M('ADD', M('ADD', M('MULTIPLY', ease(.12, .75, body), M('ADD', M('MULTIPLY', torn, .75), .35)), M('MULTIPLY', air.outputs[1], .55)), M('MULTIPLY', M('MULTIPLY', B[2], torn), .8), True)
    edge = M('MULTIPLY', M('MINIMUM', uv.outputs[0], M('SUBTRACT', 1.0, uv.outputs[0])), 2)
    hole = .1 if layer else .05
    al = ease(hole, hole + .34, M('ADD', M('MULTIPLY', body, M('ADD', M('MULTIPLY', ease(0, .5, edge), .45), .55)), M('MULTIPLY', air.outputs[1], .25)))
    al = M('MULTIPLY', M('MULTIPLY', al, ease(0, M('ADD', M('MULTIPLY', A[1], .32), .1), edge)), ease(0, .35, air.outputs[0]))
    dim = 1 if layer else .6
    l.new(mix(n, l, white, (.17 * dim, .33 * dim, .36 * dim, 1), (.74 * dim, .79 * dim, .81 * dim, 1)), bs.inputs['Base Color'])
    l.new(M('MULTIPLY', al, .95), bs.inputs['Alpha'])
    bs.inputs['Roughness'].default_value = .3
    # light comes through falling water
    tr, add = n.new('ShaderNodeBsdfTranslucent'), n.new('ShaderNodeMixShader')
    l.new(bs.inputs['Base Color'].links[0].from_socket, tr.inputs[0]); add.inputs[0].default_value = .3
    clear, hold = n.new('ShaderNodeBsdfTransparent'), n.new('ShaderNodeMixShader')
    l.new(al, hold.inputs[0]); l.new(clear.outputs[0], hold.inputs[1]); l.new(tr.outputs[0], hold.inputs[2])
    l.new(bs.outputs[0], add.inputs[1]); l.new(hold.outputs[0], add.inputs[2]); l.new(add.outputs[0], out.inputs['Surface'])
    return m


def weather_caves():
    """The game's cave pieces are a few flat facets; here the same shapes are worn round and rough."""
    import bmesh
    from mathutils import noise
    for me in {o.data for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith(('cave-cave_wall', 'cave-cave_stal'))}:
        bm = bmesh.new(); bm.from_mesh(me)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.002)
        bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=5, use_grid_fill=True)
        for _ in range(3): bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        bm.normal_update()
        for v in bm.verts: v.co += v.normal * (noise.fractal(v.co * 4.5, 0.6, 2.1, 6) * 0.05)
        for f in bm.faces: f.smooth = True
        bm.to_mesh(me); bm.free()


def full_plants():
    """The game plants light versions by the hundred; here every tree and bush is its full model."""
    src = (ROOT / 'apps/web/src/app/render/art/terrain.ts').read_text(encoding='utf8')
    files = dict(re.findall(r"(\w+): '(\w+)'", src[src.index('const MODELS'):src.index('LITTER.map', src.index('const MODELS'))]))
    made = {}
    for o in list(bpy.data.collections['Vegetation'].objects):
        kind = o.name.split('.')[0]
        f = kind[5:] if kind.startswith('tree-') else files.get(kind[6:], kind[6:])
        path = ROOT / f'apps/web/public/assets/models/environment/forest/{f}.glb'
        if f not in made and path.exists():
            before = set(bpy.data.objects)
            bpy.ops.import_scene.gltf(filepath=str(path))
            new = [k for k in bpy.data.objects if k not in before]
            mesh = next(k for k in new if k.type == 'MESH')
            me = mesh.data.copy(); me.transform(mesh.matrix_world); me.name = f'plant {f}'
            made[f] = me
            for k in new: bpy.data.objects.remove(k)
        if f in made and not f.startswith('stone'):
            o.data = made[f]


def link_to(o, name):
    for c in o.users_collection:
        c.objects.unlink(o)
    bpy.data.collections[name].objects.link(o)


def build(dump):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    for c in COLLECTIONS:
        scene.collection.children.link(bpy.data.collections.new(c))
    bpy.ops.import_scene.gltf(filepath=str(Path(dump) / 'board.glb'))
    info = json.loads((Path(dump) / 'map.json').read_text(encoding='utf8'))
    rock, land, ground, water = rock_material('ROCK'), rock_material('LAND', True), ground_material(), water_material()
    falls, threads = [cascade_material(k) for k in range(3)], threads_material()
    lily = tree('LILY', True); lily[3].inputs['Base Color'].default_value, lily[3].inputs['Roughness'].default_value = (0.05, 0.13, 0.03, 1), 0.4

    def owner(o):
        while o and 'col' not in o:
            o = o.parent
        return o
    empties = []
    for o in list(bpy.data.objects):
        if o.type != 'MESH':
            empties.append(o)
            continue
        top = owner(o)
        if not top:
            bpy.data.objects.remove(o)
            continue
        col, name, world = top['col'], top.name.split('.')[0], o.matrix_world.copy()
        o.parent = None
        o.matrix_world = world
        if name == 'water':  # the game's overlay of ripples: the water has its own here
            bpy.data.objects.remove(o)
            continue
        if any(a.name == '_FLOW' for a in o.data.attributes):
            col, name = 'Water', 'river' if name == 'river' else 'pools'
            o.data.materials.clear(); o.data.materials.append(water)
        for s in o.material_slots:
            bs = s.material and s.material.node_tree and s.material.node_tree.nodes.get('Principled BSDF')
            if name.startswith('cascade-') and name[-1].isdigit(): s.material = falls[int(name[-1])]
            elif name == 'river-threads': s.material = threads
            elif name == 'terrain-roof' and s.material.name.startswith('plain'): s.material = ground
            elif s.material and s.material.name.startswith('cave_'): s.material = rock
            elif name == 'terrain-deck': s.material = next(m for m in bpy.data.materials if m.name.startswith('oak'))
            elif bs and not bs.inputs['Base Color'].links and min(bs.inputs['Base Color'].default_value) == 1: s.material = lily[0]
        link_to(o, col)
        o.name = name
    for o in empties:
        bpy.data.objects.remove(o)
    full_plants()
    weather_caves()
    # the game's stone tint is carried by vertex colours; rock and ground have materials of their own here
    for m in bpy.data.materials:
        base = m.name.split('.')[0]
        if base in ('stone', 'ashlar', 'limestone') and m.use_nodes:
            bs = next((k for k in m.node_tree.nodes if k.type == 'BSDF_PRINCIPLED'), None)
            src = bs and bs.inputs['Base Color'].links
            if src:
                m.node_tree.links.new(damp(m.node_tree.nodes, m.node_tree.links, src[0].from_socket), bs.inputs['Base Color'])

    # ---- what the rules see
    nav, solid = [], []
    for x, y, z, h, floor in info['surfaces']:
        nav.append(((x, y, h + 0.03), floor))
    colours = {-1: (0.45, 0.3, 0.8), 0: (0.2, 0.65, 0.35), 1: (0.85, 0.65, 0.2), 2: (0.85, 0.35, 0.2), 3: (0.8, 0.2, 0.45)}
    for floor in sorted({f for _, f in nav}):
        verts, faces = [], []
        for (x, y, h), f in nav:
            if f == floor:
                i = len(verts)
                verts += [at(x + a, y + b, h) for a, b in ((.04, .04), (.04, .96), (.96, .96), (.96, .04))]
                faces.append((i, i + 1, i + 2, i + 3))
        me = bpy.data.meshes.new(f'nav_floor_{floor}'); me.from_pydata(verts, [], faces)
        m, _, _, bs, _ = tree(f'NAV_{floor}', True); bs.inputs['Base Color'].default_value = (*colours.get(floor, (1, 1, 1)), 1); me.materials.append(m)
        bpy.data.collections['Navigation reference'].objects.link(bpy.data.objects.new(me.name, me))
    for i, k in enumerate(info['def'].get('links', [])):
        cu = bpy.data.curves.new(f'link_{i}_{k["kind"]}', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.05
        heights = {(x, y, z): h for x, y, z, h, _ in info['surfaces']}
        first = k['cells'][0]
        for c in k['cells'][1:]:
            sp = cu.splines.new('POLY'); sp.points.add(1)
            for p, e in zip(sp.points, (first, c)):
                p.co = (*at(e['x'] + .5, e['y'] + .5, heights.get((e['x'], e['y'], e.get('z', 0)), 0) + 0.3), 1)
        bpy.data.collections['Navigation reference'].objects.link(bpy.data.objects.new(cu.name, cu))
    verts, faces = [], []
    for x, y, lo, hi in info['walls']:
        i = len(verts)
        verts += [at(x + a, y + b, h) for h in (lo, hi) for a, b in ((0, 0), (0, 1), (1, 1), (1, 0))]
        faces += [tuple(i + j for j in f) for f in ((0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7))]
    me = bpy.data.meshes.new('walls'); me.from_pydata(verts, [], faces)
    bpy.data.collections['Collision geometry'].objects.link(bpy.data.objects.new('walls', me))

    # ---- the kits, linked: what the game loads is exported from those files
    for kit in ('fortress_kit', 'siege_kit'):
        path = BLEND.parent / f'{kit}.blend'
        with bpy.data.libraries.load(str(path), link=True, relative=True) as (src, dst):
            dst.objects = list(src.objects)
        for o in dst.objects:
            if o and o.type == 'MESH':
                bpy.data.collections['Exportable game assets'].objects.link(o)

    light(info)
    effects(info)
    for name, (eye, target, lens) in CAMERAS.items():
        cam = bpy.data.cameras.new(name); cam.lens = lens; cam.clip_end = 900; cam.clip_start = 0.05
        o = bpy.data.objects.new(name, cam); o.location = at(*eye)
        o.rotation_euler = (at(*target) - at(*eye)).to_track_quat('-Z', 'Y').to_euler()
        bpy.data.collections['Cameras'].objects.link(o)
    cine = bpy.data.objects['10_cinematic']
    # up the moat with the lit windows in sight, and over the wall to the falls (the film in the game is art/scripts/intro-capture.mjs)
    for f, eye, look in ((1, (14.2, 42, 1.3), (16, 20, 4.6)), (84, (16.6, 31.5, 2.2), (16, 20, 3.4)), (168, (22.5, 28, 11.5), (15.2, 10, 7))):
        cine.location = at(*eye); cine.rotation_mode = 'QUATERNION'; cine.rotation_quaternion = (at(*look) - at(*eye)).to_track_quat('-Z', 'Y')
        cine.keyframe_insert('location', frame=f); cine.keyframe_insert('rotation_quaternion', frame=f)
    scene.frame_start, scene.frame_end, scene.render.fps = 1, 168, 24
    scene.camera = bpy.data.objects['01_aerial']
    for c in ('Collision geometry', 'Navigation reference', 'Exportable game assets'):
        bpy.data.collections[c].hide_render = True
        bpy.context.view_layer.layer_collection.children[c].hide_viewport = True
    settings(scene)
    for im in bpy.data.images:
        if im.source == 'FILE' and not im.library and not im.packed_file and im.filepath:
            im.filepath = bpy.path.relpath(im.filepath, start=str(BLEND.parent))
    import tempfile
    with tempfile.TemporaryDirectory() as d:         # the dump's PNGs, repacked as WebP: the file is less than half the size
        for i, im in enumerate(bpy.data.images):
            if not im.packed_file or im.packed_file.size < 200_000 or im.is_float: continue
            path = f'{d}/{i}.webp'; im.file_format = 'WEBP'; im.save(filepath=path, quality=88)
            im.unpack(method='REMOVE'); im.source = 'FILE'; im.filepath = path; im.reload(); im.pack()
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND), compress=True, relative_remap=True)
    print('SAVED', round(BLEND.stat().st_size / 1e6, 1), 'MB', {c: len(bpy.data.collections[c].objects) for c in COLLECTIONS})


def light(info):
    col = bpy.data.collections['Lighting']
    env = info['def']['environment']
    az, el = math.radians(env['sun']['azimuth']), math.radians(env['sun']['elevation'])
    d = at(math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el))
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy, sun.angle, sun.color = 5.2, math.radians(1.2), (1.0, 0.86, 0.68)
    o = bpy.data.objects.new('sun', sun); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); o.location = d * 60; col.objects.link(o)
    w = bpy.data.worlds.new('mountain sky'); bpy.context.scene.world = w; w.use_nodes = True
    n, l = w.node_tree.nodes, w.node_tree.links; n.clear()
    out, bg = n.new('ShaderNodeOutputWorld'), n.new('ShaderNodeBackground'); l.new(bg.outputs[0], out.inputs['Surface'])
    tc = n.new('ShaderNodeTexCoord'); up = n.new('ShaderNodeSeparateXYZ'); l.new(tc.outputs['Generated'], up.inputs[0])
    grad = n.new('ShaderNodeValToRGB'); e = grad.color_ramp.elements
    e[0].position, e[0].color = 0.47, (0.42, 0.49, 0.55, 1); e[1].position, e[1].color = 0.9, (0.10, 0.19, 0.33, 1)
    mid = e.new(0.58); mid.color = (0.40, 0.50, 0.60, 1)
    l.new(math_node(n, l, 'ADD', math_node(n, l, 'MULTIPLY', up.outputs['Z'], 0.5), 0.5), grad.inputs[0])
    # broken cloud, stretched toward the horizon
    proj = n.new('ShaderNodeCombineXYZ'); hi = math_node(n, l, 'ADD', math_node(n, l, 'MAXIMUM', up.outputs['Z'], 0.0), 0.16)
    for i, k in enumerate(('X', 'Y')):
        l.new(math_node(n, l, 'DIVIDE', up.outputs[k], hi), proj.inputs[i])
    cl = n.new('ShaderNodeTexNoise'); cl.inputs['Scale'].default_value = 1.1; cl.inputs['Detail'].default_value = 11; cl.inputs['Roughness'].default_value = 0.58
    l.new(proj.outputs[0], cl.inputs['Vector'])
    k = math_node(n, l, 'MULTIPLY', math_node(n, l, 'SUBTRACT', cl.outputs[0], 0.46), 5, True)
    l.new(mix(n, l, math_node(n, l, 'MULTIPLY', k, 0.8), grad.outputs[0], (0.72, 0.73, 0.75, 1)), bg.inputs['Color'])
    bg.inputs['Strength'].default_value = 0.85
    for i, k in enumerate(info['lights']):
        x, h, y = k['at']
        li = bpy.data.lights.new(f'{k["kind"]}_{i}', 'POINT'); li.energy = 75 if k['kind'] == 'brazier' else 42
        li.color, li.shadow_soft_size = (1.0, 0.46, 0.16), 0.09
        o = bpy.data.objects.new(li.name, li); o.location = at(x, y, h + 0.15); col.objects.link(o)
        if k['kind'] == 'brazier':
            flame(at(x, y, h + 0.05), 0.15)
        else:  # the game hangs a torch's light 0.18 out from its head and as much over it: the fire goes back on the head
            x, y = (v + {35: -0.18, 65: 0.18}.get(round(v % 1 * 100), 0) for v in (x, y))
            flame(at(x, y, h - 0.13), 0.07)
    # the stair behind the falls: a fire at its turn, so the doorway shows through the water
    a = bpy.data.lights.new('stair glow', 'POINT'); a.energy, a.color, a.shadow_soft_size = 90, (1.0, 0.5, 0.2), 0.2
    o = bpy.data.objects.new('stair glow', a); o.location = at(19, 10.9, 3.2); col.objects.link(o)


def flame(p, r):
    """Tongues of fire: thin sheets that glow at the core and tear away towards the tip."""
    m = bpy.data.materials.get('FLAME')
    if not m:
        m, n, l, bs, out = tree('FLAME', True)
        M = lambda op, a, b=None, c=False: math_node(n, l, op, a, b, c)
        tc, up, face = n.new('ShaderNodeTexCoord'), n.new('ShaderNodeSeparateXYZ'), n.new('ShaderNodeLayerWeight')
        l.new(tc.outputs['Generated'], up.inputs[0]); face.inputs['Blend'].default_value = 0.45
        drift, tear = n.new('ShaderNodeMapping'), n.new('ShaderNodeTexNoise')
        l.new(tc.outputs['Object'], drift.inputs['Vector']); drift.inputs['Location'].driver_add('default_value', 2).driver.expression = '-frame * 0.12'
        drift.inputs['Scale'].default_value = (1.6, 1.6, 0.8); l.new(drift.outputs[0], tear.inputs['Vector']); tear.inputs['Detail'].default_value = 4
        core = M('MULTIPLY', M('SUBTRACT', 1.0, face.outputs['Facing']), M('SUBTRACT', 1.15, up.outputs['Z']), True)
        k = M('MULTIPLY', M('SUBTRACT', M('ADD', core, M('MULTIPLY', tear.outputs[0], 0.9)), 0.72), 2.2, True)
        em, clear, hold = n.new('ShaderNodeEmission'), n.new('ShaderNodeBsdfTransparent'), n.new('ShaderNodeMixShader')
        l.new(mix(n, l, core, (1, 0.09, 0.008, 1), (1, 0.42, 0.09, 1)), em.inputs[0]); l.new(M('ADD', M('MULTIPLY', core, 2.2), 0.7), em.inputs[1])
        l.new(k, hold.inputs[0]); l.new(clear.outputs[0], hold.inputs[1]); l.new(em.outputs[0], hold.inputs[2]); l.new(hold.outputs[0], out.inputs['Surface'])
    me = bpy.data.meshes.get('flame')
    if not me:
        import bmesh
        bm = bmesh.new()
        for x, y, w, h, turn in ((0, 0, .5, 2.9, 0), (.32, .1, .34, 1.9, 1.3), (-.3, .16, .36, 2.1, 2.6), (.02, -.32, .32, 1.6, 4.1), (-.16, -.12, .3, 2.4, 5.2)):
            for v in bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1)['verts']:
                k = v.co.z * .5 + .5  # 0 at the foot, 1 at the tip
                s = w * (1 - k) ** .55 * 1.25
                v.co = Vector((x * (1 - k * .5) + v.co.x * s + .16 * math.sin(k * 5 + turn) * k, y * (1 - k * .5) + v.co.y * s + .16 * math.cos(k * 4.3 + turn) * k, k * h - .5))
        me = bpy.data.meshes.new('flame'); bm.to_mesh(me); bm.free(); me.materials.append(m)
        for f in me.polygons: f.use_smooth = True
    o = bpy.data.objects.new('flame', me); o.location = p; o.scale = (r, r, r); o.rotation_euler.z = p.x * 7; o.visible_shadow = False
    bpy.data.collections['Visual effects'].objects.link(o)


def effects(info):
    """Mist that lies in the valley and stands over the pool, and the smoke of what burns."""
    col = bpy.data.collections['Visual effects']

    def volume(name, centre, size, density, falloff, colour=(0.8, 0.86, 0.9, 1), scale=0.35, ball=False):
        m = bpy.data.materials.new(name); m.use_nodes = True
        n, l = m.node_tree.nodes, m.node_tree.links; n.clear()
        out, vol = n.new('ShaderNodeOutputMaterial'), n.new('ShaderNodeVolumePrincipled'); l.new(vol.outputs[0], out.inputs['Volume'])
        vol.inputs['Color'].default_value, vol.inputs['Anisotropy'].default_value = colour, 0.35
        tc = n.new('ShaderNodeTexCoord'); up = n.new('ShaderNodeSeparateXYZ'); l.new(tc.outputs['Object'], up.inputs[0])
        no = n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value, no.inputs['Detail'].default_value = scale, 4
        g = n.new('ShaderNodeNewGeometry'); l.new(g.outputs['Position'], no.inputs['Vector'])
        puff = math_node(n, l, 'MULTIPLY', math_node(n, l, 'SUBTRACT', no.outputs[0], 0.38), 3.2, True)
        if ball:
            le = n.new('ShaderNodeVectorMath'); le.operation = 'LENGTH'; l.new(tc.outputs['Object'], le.inputs[0])
            shape = math_node(n, l, 'SUBTRACT', 1.0, le.outputs['Value'], True)
        else:
            shape = math_node(n, l, 'POWER', math_node(n, l, 'SUBTRACT', 0.5, math_node(n, l, 'MULTIPLY', up.outputs['Z'], 0.5), True), falloff)
        l.new(math_node(n, l, 'MULTIPLY', math_node(n, l, 'MULTIPLY', puff, shape), density), vol.inputs['Density'])
        bpy.ops.mesh.primitive_cube_add(size=2, location=centre); o = bpy.context.object
        o.name, o.scale = name, size; o.data.materials.append(m); link_to(o, 'Visual effects'); o.display_type = 'WIRE'
    volume('valley mist', at(22, 17, 9), (110, 110, 13), 0.028, 3.2, scale=0.06)
    volume('spray', at(19, 13.9, -1.6), (8.5, 2.8, 3.0), 1.3, 1, (0.92, 0.96, 1, 1), 1.1, ball=True)
    for d in info['def']['decor']:
        if d['kind'] == 'smoke':
            s, h = d.get('scale', 1), next((h for x, y, z, h, _ in info['surfaces'] if (x, y, z) == (round(d['x']), round(d['y']), d.get('z', 0))), 1.5)
            volume('smoke', at(d['x'] + 1.1 * s, d['y'] + 0.4, h + 4.6 * s), (1.4 * s, 1.4 * s, 5 * s), 0.9, 1, (0.09, 0.085, 0.08, 1), 0.9, ball=True)


def settings(scene):
    r, c = scene.render, scene.cycles
    r.engine = 'CYCLES'
    c.device, c.use_adaptive_sampling, c.adaptive_threshold, c.use_denoising = 'GPU', True, 0.02, True
    c.denoiser = 'OPENIMAGEDENOISE'
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transparent_max_bounces, c.volume_bounces = 8, 3, 3, 24, 1
    c.sample_clamp_indirect, c.caustics_reflective, c.caustics_refractive = 4, False, False
    r.use_persistent_data = True
    scene.view_settings.view_transform = 'AgX'; scene.view_settings.look = 'AgX - Medium High Contrast'; scene.view_settings.exposure = 0.35
    r.image_settings.file_format = 'JPEG'; r.image_settings.quality = 93


def render(names, res, spp, out, frames):
    bpy.ops.wm.open_mainfile(filepath=str(BLEND))
    scene = bpy.context.scene
    p = bpy.context.preferences.addons['cycles'].preferences
    p.compute_device_type = 'OPTIX'
    p.get_devices()
    for d in p.devices:
        d.use = d.type == 'OPTIX'
    scene.render.resolution_x, scene.render.resolution_y, scene.cycles.samples = *res, spp
    Path(out).mkdir(parents=True, exist_ok=True)
    indoor = {'05_armoury': 0.45, '07_caverns': 2.4}
    staged = ('02_gameplay', '09_vertical_combat')  # the only ones with figures: they show play, the rest show the place
    for name in (list(CAMERAS)[:9] if names == ['all'] else names):
        scene.camera = bpy.data.objects[name]
        scene.view_settings.exposure = 0.35 + indoor.get(name, 0)
        bpy.data.collections['Figures'].hide_render = name not in staged
        # inside a room the valley's mist only costs samples
        if frames: scene.cycles.denoiser = 'OPTIX'  # on the GPU: a second a frame instead of six
        bpy.data.objects['valley mist'].hide_render = name in indoor
        for f in (frames or [40]):
            scene.frame_set(f)
            scene.render.filepath = str(Path(out).resolve() / (f'{name}_{f:04d}.jpg' if frames else f'{name}.jpg'))
            bpy.ops.render.render(write_still=True)
            print('RENDERED', scene.render.filepath)


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    opt = lambda k, d: argv[argv.index(k) + 1] if k in argv else d
    if argv[0] == 'build':
        build(argv[1])
    else:
        a, _, b = opt('--frames', '').partition('-')
        render(argv[1].split(','), [int(v) for v in opt('--res', '1280x720').split('x')], int(opt('--spp', '64')), opt('--out', str(ROOT / 'docs/art/torre-quebrada/renders')), list(range(int(a), int(b or a) + 1)) if a else None)
