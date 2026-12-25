"""Cinematic renders of a map in the vault look, from the kit's masters.

    node art/scripts/vault-scene.mjs rellegar_archives test-results/vault-scene.json     (dev server running)
    node tools/blender.mjs art/scripts/masonry/render.py <scene.json> <out dir> [view ... | none] [--quick] [--save=<file.blend>]   (the views in the json, if it brings any)

Every piece stands where the game puts it (the json is read off the running board), but it is the master of art/blender/masonry
lit by real lamps with Cycles: what the game's own light is judged against. Views: VIEWS below.
"""
import json
import math
import sys
from pathlib import Path

import bpy
import bmesh
import numpy as np
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[3]
BLENDS, TEX = ROOT / 'art/blender/masonry', ROOT / 'apps/web/public/assets/textures/masonry'
STONE = (0.74, 0.79, 0.88)  # masonry.ts
C = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))  # three (x, y up, z south) -> Blender

# name: camera and what it looks at in board coordinates (x east, height, z south), field of view across
VIEWS = {
    'completo': ((36.5, 33.0, 43.0), (13.2, 1.2, 14.8), 38),
    'canal': ((13.2, 2.7, 28.2), (7.4, 0.9, 18.0), 64),
    'escalinata': ((13.4, 1.3, 24.6), (8.0, 1.9, 16.2), 52),
    'suelo': ((21.8, 5.5, 14.9), (18.6, 3.5, 11.8), 50),
    'suelo_biblioteca': ((15.6, 6.3, 6.6), (12.4, 4.5, 3.4), 56),
    'muro': ((11.4, 6.2, 4.9), (9.9, 5.85, 1.0), 62),
}

# decor kind -> master, offset and lift (KIT in apps/web/src/app/render/art/kit-props.ts)
PROPS = {k: (v, (0, 0), 0) for k, v in dict(
    rosette='rosette', carpet='carpet', armillary='armillary', study_table='study_table', study_bench='bench', reading_desk='reading_desk',
    bookcase='bookcase', ladder='ladder', candelabrum='candelabrum', fire_basket='brazier', arms_rack='weapon_rack', arms_rack_b='weapon_rack_b', cache_coffer='coffer_closed', cache_shelf='bookcase', cache_rack='weapon_rack', workbench='workbench',
    grindstone='grindstone', anvil='anvil', harness='harness', floor_drain='floor_drain', arms_spilt='arms_spilt', tomes='tomes', crates='crates', barrel_group='barrel_group', store_shelf='store_shelf', rubble_heap='rubble_heap', order_standard='standard',
    water_light='water_light', cache_sunken='flotsam', vault_support='pillar_whole').items()}
PROPS |= {'sunk_column': ('sunk_a', (0, 0), -0.4), 'sunk_stump': ('sunk_b', (0, 0), -0.4), 'sluice': ('sluice', (0.5, 0), 0.5), 'chain': ('chain', (0.5, 0), 0)}


def nodes(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m, m.node_tree.nodes, m.node_tree.links, m.node_tree.nodes['Principled BSDF']


def image(name, colour=True, folder=None):
    i = bpy.data.images.load(str((folder or TEX) / f'{name}.webp'), check_existing=True)
    i.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'
    return i


def paving(kind):
    """The baked set of a paving, as the game reads it: by place, a sheet of eight cells."""
    m, n, l, b = nodes(f'pave-{kind}')
    def tex(which, colour):
        t = n.new('ShaderNodeTexImage'); t.image = image(f'pave-{kind}-{which}', colour); return t
    col, orm, nor = tex('color', True), tex('orm', False), tex('normal', False)
    s = n.new('ShaderNodeSeparateColor'); l.new(orm.outputs[0], s.inputs[0])
    lift = {'setts': 1.9, 'quayside': 1.35, 'ceremonial': 0.82}.get(kind, 1)
    x = n.new('ShaderNodeVectorMath'); x.operation = 'MULTIPLY'; x.inputs[1].default_value = [lift * k for k in STONE]; l.new(col.outputs[0], x.inputs[0])
    l.new(x.outputs[0], b.inputs['Base Color']); l.new(s.outputs[1], b.inputs['Roughness'])
    nm = n.new('ShaderNodeNormalMap')
    l.new(nor.outputs[0], nm.inputs['Color']); l.new(nm.outputs[0], b.inputs['Normal'])
    return m


def quarry(m):
    """The kit's stone in the colour the game gives it (masonry.ts)."""
    n, l = m.node_tree.nodes, m.node_tree.links; to = n['Principled BSDF'].inputs['Base Color']; was = to.links[0].from_socket
    x = n.new('ShaderNodeVectorMath'); x.operation = 'MULTIPLY'; x.inputs[1].default_value = STONE; l.new(was, x.inputs[0]); l.new(x.outputs[0], to)


def damp(m, level):
    """Wet, dark and green up from the waterline, as in the game."""
    n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']
    geo, sep, noise = n.new('ShaderNodeNewGeometry'), n.new('ShaderNodeSeparateXYZ'), n.new('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value = 2.6
    l.new(geo.outputs['Position'], sep.inputs[0]); l.new(geo.outputs['Position'], noise.inputs['Vector'])
    up = n.new('ShaderNodeMath'); up.operation = 'MULTIPLY_ADD'; up.inputs[1].default_value = -0.9; l.new(noise.outputs[0], up.inputs[0]); l.new(sep.outputs[2], up.inputs[2])
    k = n.new('ShaderNodeMapRange'); k.interpolation_type = 'SMOOTHSTEP'; k.inputs[1].default_value, k.inputs[2].default_value, k.inputs[3].default_value, k.inputs[4].default_value = level - 0.35, level + 0.6, 1, 0; l.new(up.outputs[0], k.inputs[0])
    for name, to in (('Base Color', (0.27, 0.36, 0.2, 1)), ('Roughness', None)):
        s = b.inputs[name]; mix = n.new('ShaderNodeMix'); mix.data_type = 'RGBA' if to else 'FLOAT'; mix.blend_type = 'MULTIPLY'
        fac, a, c = mix.inputs[0], mix.inputs[6 if to else 2], mix.inputs[7 if to else 3]
        if s.links: l.new(s.links[0].from_socket, a)
        else: a.default_value = s.default_value
        c.default_value = to or 0.22; l.new(k.outputs[0], fac); l.new(mix.outputs[2 if to else 0], s)


def flame(scene):
    """Fire with a body: a glowing volume in a box, a drop that leans and frays as it climbs, pale at heart and red at its edge."""
    m = bpy.data.materials.new('flame'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; n.remove(n['Principled BSDF'])
    def f(op, *args, clamp=False):
        q = n.new('ShaderNodeMath'); q.operation, q.use_clamp = op, clamp
        for k, a in enumerate(args):
            if isinstance(a, (int, float)): q.inputs[k].default_value = a
            else: l.new(a, q.inputs[k])
        return q.outputs[0]
    tc, own, sep = n.new('ShaderNodeTexCoord'), n.new('ShaderNodeObjectInfo'), n.new('ShaderNodeSeparateXYZ'); l.new(tc.outputs['Generated'], sep.inputs[0])
    x, y, z = sep.outputs
    fray = n.new('ShaderNodeTexNoise'); fray.noise_dimensions = '4D'; fray.inputs['Scale'].default_value, fray.inputs['Detail'].default_value = 3.2, 2
    l.new(tc.outputs['Generated'], fray.inputs['Vector']); l.new(f('MULTIPLY', own.outputs['Random'], 40), fray.inputs['W']); shift = n.new('ShaderNodeSeparateColor'); l.new(fray.outputs[1], shift.inputs[0])
    px, py = (f('ADD', f('SUBTRACT', v, 0.5), f('MULTIPLY', f('SUBTRACT', shift.outputs[k], 0.5), f('MULTIPLY', z, 0.75))) for k, v in enumerate((x, y)))
    wide = f('MULTIPLY', f('POWER', f('ADD', z, 0.04), 0.5), f('POWER', f('SUBTRACT', 1, z, clamp=True), 1.3))
    body = f('SUBTRACT', 1, f('DIVIDE', f('SQRT', f('ADD', f('MULTIPLY', px, px), f('MULTIPLY', py, py))), f('ADD', f('MULTIPLY', wide, 0.8), 0.001)), clamp=True)
    ramp = n.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = (1, 0.09, 0.004, 1), (1, 0.5, 0.12, 1); ramp.color_ramp.elements[1].position = 0.7; l.new(body, ramp.inputs[0])
    e = n.new('ShaderNodeEmission'); l.new(ramp.outputs[0], e.inputs[0]); l.new(f('MULTIPLY', f('POWER', body, 1.4), 60), e.inputs[1]); l.new(e.outputs[0], n['Material Output'].inputs['Volume'])
    for q in scene['fires']:
        if not q['tongue']: continue
        bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.name = 'flame'; k = q['size']
        o.scale, o.location = (k * 0.9, k * 0.9, k * 1.35), (q['x'], -q['z'], q['y'] - 0.06 + k * 0.675); o.data.materials.append(m); o.visible_diffuse = o.visible_glossy = o.visible_shadow = False


def rock():
    m, n, l, b = nodes('bedrock')
    geo = n.new('ShaderNodeNewGeometry'); sc = n.new('ShaderNodeVectorMath'); sc.operation = 'SCALE'; sc.inputs[3].default_value = 0.3; l.new(geo.outputs['Position'], sc.inputs[0])
    t = n.new('ShaderNodeTexImage'); t.image = image('rock', folder=TEX.parent / 'ground'); t.projection, t.projection_blend = 'BOX', 0.4; l.new(sc.outputs[0], t.inputs[0])
    k = n.new('ShaderNodeVectorMath'); k.operation = 'MULTIPLY_ADD'; k.inputs[1].default_value, k.inputs[2].default_value = (0.24, 0.25, 0.27), (0.03, 0.032, 0.036); l.new(t.outputs[0], k.inputs[0]); l.new(k.outputs[0], b.inputs['Base Color'])
    bump = n.new('ShaderNodeBump'); bump.inputs['Strength'].default_value, bump.inputs['Distance'].default_value = 0.25, 0.08
    l.new(t.outputs[0], bump.inputs['Height']); l.new(bump.outputs[0], b.inputs['Normal']); b.inputs['Roughness'].default_value = 0.8
    return m


def water():
    """Deep and dark, alight from below here and there, its surface barely moving."""
    m, n, l, b = nodes('water')
    b.inputs['Base Color'].default_value = (0.03, 0.2, 0.21, 1); b.inputs['Roughness'].default_value = 0.05
    b.inputs['IOR'].default_value = 1.33; b.inputs['Transmission Weight'].default_value = 0.75
    noise = n.new('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value, noise.inputs['Detail'].default_value, noise.inputs['Distortion'].default_value = 0.75, 5, 1.1
    ramp = n.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = 0.5, 0.8
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = (0.0, 0.012, 0.015, 1), (0.01, 0.42, 0.4, 1)
    geo = n.new('ShaderNodeNewGeometry')
    l.new(geo.outputs['Position'], noise.inputs['Vector']); l.new(noise.outputs[0], ramp.inputs[0]); l.new(ramp.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 0.3
    rip = n.new('ShaderNodeTexNoise'); rip.inputs['Scale'].default_value, rip.inputs['Detail'].default_value = 5.5, 3; l.new(geo.outputs['Position'], rip.inputs['Vector'])
    bump = n.new('ShaderNodeBump'); bump.inputs['Strength'].default_value, bump.inputs['Distance'].default_value = 0.35, 0.05
    l.new(rip.outputs[0], bump.inputs['Height']); l.new(bump.outputs[0], b.inputs['Normal'])
    return m


def falling():
    """What runs from an outfall: white threads in a clear sheet."""
    m, n, l, b = nodes('falling')
    geo = n.new('ShaderNodeNewGeometry'); at = n.new('ShaderNodeMapping'); at.inputs['Scale'].default_value = (26, 26, 1.6); l.new(geo.outputs['Position'], at.inputs[0])
    noise = n.new('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value = 1; l.new(at.outputs[0], noise.inputs['Vector'])
    ramp = n.new('ShaderNodeMapRange'); ramp.inputs[1].default_value, ramp.inputs[2].default_value, ramp.inputs[3].default_value = 0.4, 0.65, 0.12; l.new(noise.outputs[0], ramp.inputs[0]); l.new(ramp.outputs[0], b.inputs['Alpha'])
    b.inputs['Base Color'].default_value, b.inputs['Roughness'].default_value = (0.55, 0.8, 0.78, 1), 0.15
    b.inputs['Emission Color'].default_value, b.inputs['Emission Strength'].default_value = (0.3, 0.6, 0.58, 1), 0.12
    return m


def mesh(name, pos, tri, mat, smooth=False, sheet=False):
    p = np.asarray(pos, float).reshape(-1, 3); p = np.column_stack([p[:, 0], -p[:, 2], p[:, 1]])
    me = bpy.data.meshes.new(name); me.from_pydata(p.tolist(), [], np.asarray(tri).reshape(-1, 3).tolist()); me.materials.append(mat)
    if smooth: me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    if sheet:  # laid out by place, eight cells to the sheet; its relief is in the normal map, carved over a flat floor
        at = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', at)
        me.uv_layers.new(name='UVMap').data.foreach_set('uv', (p[at, :2] / 8).astype(np.float32).ravel())
        me.normals_split_custom_set([(0, 0, 1)] * len(at))
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    return ob


def machines(scene, sc):
    """The machines (art/blender/crisol/machines.blend), each an instance of its collection: open the file and every part still has its clips."""
    if not scene.get('machines'): return {}, None
    with bpy.data.libraries.load(str(ROOT / 'art/blender/crisol/machines.blend')) as (src, dst): dst.collections = [c for c in src.collections if c.startswith('crisol_')]
    made = {c.name[7:]: c for c in dst.collections}; home = bpy.data.collections.new('machines'); sc.collection.children.link(home)
    for c in made.values():
        o = next(o for o in c.objects if not o.parent); c.instance_offset = (round(o.location.x / 1.7) * 1.7, round(o.location.y / 2.6) * 2.6, 0)  # the shelf it stands on there
    def put(model, m4):
        e = bpy.data.objects.new(model, None); e.instance_type, e.instance_collection, e.empty_display_size = 'COLLECTION', made[model], 0.3
        e.matrix_world = m4; home.objects.link(e)
    for m in {s.material for c in made.values() for o in c.objects for s in o.material_slots if s.material and s.material.name.split('.')[0] in ('fluid', 'glow')}:  # nothing burns out white
        b = m.node_tree.nodes.get('Principled BSDF'); b.inputs['Emission Strength'].default_value *= 0.2
    for q in scene['machines']:
        if q['model'] not in made: print('no machine:', q['model']); continue
        put(q['model'], C @ Matrix(np.asarray(q['at']).reshape(4, 4).T.tolist()) @ C.inverted())
    return made, put


def build(scene):
    sc = bpy.context.scene
    with bpy.data.libraries.load(str(BLENDS / 'kit.blend')) as (src, dst): dst.objects = [o for o in src.objects if o.startswith('mason_')]
    masters = {o.name.split('.')[0][6:]: o.data for o in dst.objects}
    for m in {m for me in masters.values() for m in me.materials if m.name.split('.')[0] == 'stone'}:
        quarry(m)
        if scene['water']: damp(m, min(h for *_, h in scene['water']))
    for m in {m for me in masters.values() for m in me.materials if m.name.split('.')[0].startswith('glow')}: m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value *= 0.07  # nothing burns out white
    flame(scene)
    kit = bpy.data.collections.new('kit'); sc.collection.children.link(kit)
    cut = {}

    def stand(kind, m4, below=None):
        me = masters[kind]
        if below is not None and below > 0.05:  # gone down for the camera: what is under its floor is not there
            key = (kind, round(below, 2))
            if key not in cut:
                bm = bmesh.new(); bm.from_mesh(me)
                bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, below), plane_no=(0, 0, 1), clear_inner=True)
                cut[key] = bpy.data.meshes.new(f'{kind}-cut'); bm.to_mesh(cut[key]); bm.free()
                for mat in me.materials: cut[key].materials.append(mat)
            me = cut[key]
        ob = bpy.data.objects.new(kind, me); ob.matrix_world = m4; kit.objects.link(ob)

    for kind, p in scene['pieces'].items():
        if kind not in masters: print('no master:', kind); continue
        for i in range(len(p['at']) // 16):
            t = Matrix(np.asarray(p['at'][i * 16:i * 16 + 16]).reshape(4, 4).T.tolist())
            stand(kind, C @ t @ C.inverted(), p['fold'][i] - t[1][3] if p['fold'] else None)
    made, machine = machines(scene, sc)
    for d in scene['props']:
        if any(m['model'] == d['kind'] for m in scene.get('machines', ())): continue
        if d['kind'] in made: machine(d['kind'], Matrix.Translation((d['x'] + 0.5, -(d['y'] + 0.5), d['h'])) @ Matrix.Rotation('SENW'.index(d['face']) * math.pi / 2, 4, 'Z')); continue
        if d['kind'] not in PROPS and d['kind'] not in masters: print('no prop:', d['kind']); continue
        kind, (ox, oz), lift = PROPS.get(d['kind'], (d['kind'], (0, 0), 0))
        a = 'SENW'.index(d['face']) * math.pi / 2; c, s = math.cos(a), math.sin(a)
        stand(kind, Matrix.Translation((d['x'] + 0.5 + ox * c + oz * s, -(d['y'] + 0.5 - ox * s + oz * c), d['h'] + lift)) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Scale(1.3 if kind == 'armillary' else 1, 4))
    for name, sh in scene['sheets'].items():
        n = len(sh['position']) // 3
        stone = name == 'vault-rock'
        mesh(name, sh['position'], sh['index'] or range(n), m := rock() if stone else paving(name.split('-', 1)[1]), smooth=stone, sheet=not stone)
        if scene['water'] and not stone: damp(m, min(h for *_, h in scene['water']))
    wet = scene['water']
    if wet:
        quads = lambda dy: ([v for x, z, h in wet for v in (x, h + dy, z, x, h + dy, z + 1, x + 1, h + dy, z + 1, x + 1, h + dy, z)], [i for k in range(len(wet)) for i in (k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3)])
        surface = mesh('water', *quads(0.0), water()); bm = bmesh.new(); bm.from_mesh(surface.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.001); bm.to_mesh(surface.data); bm.free()
        mesh('bed', *quads(-0.55), paving('quayside'), sheet=True)
        face, runs = max(h for *_, h in wet), scene['pieces'].get('spout', {'at': []})['at']
        for i in range(len(runs) // 16):  # the same sheet as the game's (masonry.ts, falls)
            t = Matrix(np.asarray(runs[i * 16:i * 16 + 16]).reshape(4, 4).T.tolist()); drop = t[1][3] - face; pos = []
            for k in range(15):
                f = max(0, k - 2) / 12
                for q in range(7): u = q / 6; pos.extend((t @ Vector(((u - 0.5) * (0.36 - 0.12 * math.sqrt(f)), 0.02 - drop * f * f, (-0.24 + k * 0.1 if k < 2 else -0.04 + 0.26 * f) + 0.05 * math.sin(u * math.pi))))[:])
            mesh(f'fall{i}', pos, [v for k in range(14) for q in range(6) for a in (k * 7 + q,) for v in (a, a + 1, a + 7, a + 1, a + 8, a + 7)], falling(), smooth=True)
    # lamps: the game's own, as fires with a body, so that their shadows are soft
    for i, q in enumerate(scene['lamps']):
        if q.get('water'): continue
        if q.get('beam'):  # daylight through the broken roof
            S = bpy.data.lights.new(f'beam{i}', 'SPOT'); a = Vector((q['x'], -q['z'], q['y'])); tx, ty, tz = q['beam']['to']; way = Vector((tx, -tz, ty)) - a
            S.energy, S.spot_size, S.spot_blend, S.shadow_soft_size, S.color = 900, 2 * math.atan(q['beam']['r'] / way.length), 0.35, 0.05, (0.5, 0.78, 1)
            ob = bpy.data.objects.new(S.name, S); ob.location, ob.rotation_euler = a, way.to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(ob); continue
        L = bpy.data.lights.new(f'lamp{i}', 'POINT'); L.shadow_soft_size, L.energy, L.specular_factor = 0.13, q['power'] * 24, 0.2
        col = q['color']; rgb = [int(col[k:k + 2], 16) / 255 for k in (1, 3, 5)] if isinstance(col, str) else [(col >> k & 255) / 255 for k in (16, 8, 0)]
        L.color = [0.72 * v ** 2.2 + 0.28 * k for v, k in zip(rgb, (1, 0.72, 0.42))]
        ob = bpy.data.objects.new(L.name, L); ob.location = (q['x'], -q['z'], q['y'] + 0.12); ob.visible_glossy = False; sc.collection.objects.link(ob)  # the flame is what the water mirrors, not a ball of light
    # a little night from above, as in the game
    sun = scene['environment']['sun']; S = bpy.data.lights.new('night', 'SUN'); S.energy, S.angle = 0.5, 0.5; S.color = [(int(sun['color'][k:k + 2], 16) / 255) ** 2.2 for k in (1, 3, 5)]
    so = bpy.data.objects.new('night', S); so.rotation_euler = (math.radians(90 - sun['elevation']), 0, math.radians(180 - sun['azimuth'])); sc.collection.objects.link(so)
    w = sc.world or bpy.data.worlds.new('world'); sc.world = w; w.use_nodes = True
    env = scene['environment']; open_air = env.get('surroundings', {}).get('mountains'); fog = [(int(env['fog']['color'][k:k + 2], 16) / 255) ** 2.2 for k in (1, 3, 5)] if open_air else (0, 0, 0)
    bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value, bg.inputs[1].default_value = (*map(max, (0.03, 0.048, 0.06), fog), 1), 1.0
    ways, dim = w.node_tree.nodes.new('ShaderNodeLightPath'), w.node_tree.nodes.new('ShaderNodeMapRange'); dim.inputs[3].default_value, dim.inputs[4].default_value = 1.5, 1 if open_air else 0.25  # it lights the stone, but the eye sees the abyss
    w.node_tree.links.new(ways.outputs['Is Camera Ray'], dim.inputs[0]); w.node_tree.links.new(dim.outputs[0], bg.inputs[1])
    # smoke and damp in the air
    bpy.ops.mesh.primitive_cube_add(size=1, location=(scene['width'] / 2, -scene['height'] / 2, 3)); air = bpy.context.object; air.scale = (70, 70, 14); air.name = 'air'
    m = bpy.data.materials.new('air'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; n.remove(n['Principled BSDF'])
    v = n.new('ShaderNodeVolumeScatter'); v.inputs['Density'].default_value, v.inputs['Anisotropy'].default_value, v.inputs['Color'].default_value = 0.0045, 0.35, (0.85, 0.93, 1, 1)
    l.new(v.outputs[0], n['Material Output'].inputs['Volume']); air.data.materials.append(m)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if '--' in sys.argv: args = [a for a in sys.argv[sys.argv.index('--') + 1:] if not a.startswith('--')]
    scene = json.loads(Path(args[0]).read_text()); views = scene.get('views') or VIEWS
    out, asked = Path(args[1]).resolve(), [a for a in args[2:] if a != 'none'] if args[2:] else list(views)
    quick = '--quick' in sys.argv
    out.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    build(scene)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences; prefs.compute_device_type = 'OPTIX'; prefs.get_devices()
    for d in prefs.devices: d.use = d.type == 'OPTIX'
    sc.cycles.device = 'GPU'
    sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.adaptive_threshold = (32 if quick else 160), True, 0.03
    sc.cycles.time_limit = 0 if quick else 75  # seconds a view: the machine is shared
    sc.cycles.max_bounces, sc.cycles.diffuse_bounces, sc.cycles.volume_bounces = 8, 3, 0
    sc.render.resolution_x, sc.render.resolution_y = (960, 540) if quick else (1600, 900)
    sc.view_settings.view_transform, sc.view_settings.look = 'AgX', 'AgX - Medium High Contrast'
    cam = bpy.data.objects.new('CAM', bpy.data.cameras.new('CAM')); sc.collection.objects.link(cam); sc.camera = cam
    sc.render.image_settings.file_format, sc.render.image_settings.quality = 'JPEG', 92
    if save := next((a[7:] for a in sys.argv if a.startswith('--save=')), None):
        cam.location = Vector((scene['width'] / 2, -scene['height'] * 1.25, 26)); cam.rotation_euler = (math.radians(42), 0, 0); cam.data.angle = math.radians(50)
        path = Path(save).resolve(); path.parent.mkdir(parents=True, exist_ok=True); bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_as_mainfile(filepath=str(path), compress=True, relative_remap=True); print('saved', path, path.stat().st_size // 1024, 'KB', flush=True)
    for name in asked:
        (x, y, z), (tx, ty, tz), fov = views[name]
        a, b = Vector((x, -z, y)), Vector((tx, -tz, ty))
        cam.location, cam.rotation_euler = a, (b - a).to_track_quat('-Z', 'Y').to_euler(); cam.data.angle = math.radians(fov)
        sc.view_settings.exposure = 1.0 if name in ('suelo', 'suelo_biblioteca', 'muro') else 0.4  # the lens opens for a close view away from the fires
        sc.render.filepath = str(out / f'{name}.jpg')
        bpy.ops.render.render(write_still=True)
        print('rendered', name, flush=True)


main()
