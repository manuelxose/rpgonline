"""Cinematic renders of a map in the vault look, from the kit's masters.

    node art/scripts/vault-scene.mjs rellegar_archives test-results/vault-scene.json     (dev server running)
    node tools/blender.mjs art/scripts/masonry/render.py <scene.json> <out dir> [view ...] [--quick]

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
    bookcase='bookcase', ladder='ladder', candelabrum='candelabrum', fire_basket='brazier', arms_rack='weapon_rack', workbench='workbench',
    grindstone='grindstone', crates='crates', barrel_group='barrel_group', store_shelf='store_shelf', rubble_heap='rubble_heap',
    water_light='water_light', cache_sunken='flotsam', vault_support='pillar_whole').items()}
PROPS |= {'sunk_column': ('sunk_a', (0, 0), -0.4), 'sunk_stump': ('sunk_b', (0, 0), -0.4), 'sluice': ('sluice', (0.5, 0), 0.5), 'chain': ('chain', (0.5, 0), 0)}


def nodes(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m, m.node_tree.nodes, m.node_tree.links, m.node_tree.nodes['Principled BSDF']


def image(name, colour=True):
    i = bpy.data.images.load(str(TEX / f'{name}.webp'), check_existing=True)
    i.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'
    return i


def paving(kind):
    """The baked set of a paving, as the game reads it: by place, a sheet of eight cells."""
    m, n, l, b = nodes(f'pave-{kind}')
    def tex(which, colour):
        t = n.new('ShaderNodeTexImage'); t.image = image(f'pave-{kind}-{which}', colour); return t
    col, orm, nor = tex('color', True), tex('orm', False), tex('normal', False)
    s = n.new('ShaderNodeSeparateColor'); l.new(orm.outputs[0], s.inputs[0])
    lift = {'setts': 1.9, 'quayside': 1.35}.get(kind, 1)
    x = n.new('ShaderNodeVectorMath'); x.operation = 'MULTIPLY'; x.inputs[1].default_value = [lift * k for k in STONE]; l.new(col.outputs[0], x.inputs[0])
    l.new(x.outputs[0], b.inputs['Base Color']); l.new(s.outputs[1], b.inputs['Roughness'])
    nm = n.new('ShaderNodeNormalMap')
    l.new(nor.outputs[0], nm.inputs['Color']); l.new(nm.outputs[0], b.inputs['Normal'])
    return m


def quarry(m):
    """The kit's stone in the colour the game gives it (masonry.ts)."""
    n, l = m.node_tree.nodes, m.node_tree.links; to = n['Principled BSDF'].inputs['Base Color']; was = to.links[0].from_socket
    x = n.new('ShaderNodeVectorMath'); x.operation = 'MULTIPLY'; x.inputs[1].default_value = STONE; l.new(was, x.inputs[0]); l.new(x.outputs[0], to)


def flame(scene):
    """Tongues of fire: drops bent as if they licked, pale at the foot and thinning out to nothing at their edges."""
    m = bpy.data.materials.new('flame'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; n.remove(n['Principled BSDF'])
    e = n.new('ShaderNodeEmission'); g = n.new('ShaderNodeTexCoord'); s = n.new('ShaderNodeSeparateXYZ'); r = n.new('ShaderNodeValToRGB')
    r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = (1, 0.62, 0.2, 1), (1, 0.16, 0.015, 1); r.color_ramp.elements[1].position = 0.95
    l.new(g.outputs['Generated'], s.inputs[0]); l.new(s.outputs['Z'], r.inputs[0]); l.new(r.outputs[0], e.inputs[0]); e.inputs[1].default_value = 7
    w, thin, clear, mix = n.new('ShaderNodeLayerWeight'), n.new('ShaderNodeMapRange'), n.new('ShaderNodeBsdfTransparent'), n.new('ShaderNodeMixShader')
    thin.inputs[1].default_value, thin.inputs[2].default_value, thin.inputs[3].default_value, thin.inputs[4].default_value = 0.15, 0.8, 0.75, 0.0
    l.new(w.outputs['Facing'], thin.inputs[0]); l.new(thin.outputs[0], mix.inputs[0]); l.new(clear.outputs[0], mix.inputs[1]); l.new(e.outputs[0], mix.inputs[2]); l.new(mix.outputs[0], n['Material Output'].inputs[0])
    tongues, N, R = ((0, 0, 1.0, 0.2), (0.12, 0.05, 0.62, 0.15), (-0.11, -0.04, 0.72, 0.15), (0.02, 0.12, 0.46, 0.14)), 20, 18
    for k, f in enumerate(q for q in scene['fires'] if q['tongue']):
        v, t = [], []
        for j, (ox, oy, high, wide) in enumerate(tongues):
            base = len(v)
            for i in range(R + 1):
                u = i / R; w = wide * 1.9 * (u + 0.05) ** 0.5 * (1 - u) ** 1.1 + 0.001; lick = (math.sin(u * 4.2 + k * 1.9 + j) - math.sin(k * 1.9 + j)) * 0.09 * u
                for a in range(N): v.append(((ox + lick + math.cos(a * 2 * math.pi / N) * w) * f['size'], (oy + math.cos(k + j) * 0.09 * u + math.sin(a * 2 * math.pi / N) * w) * f['size'], u * high * f['size']))
            t += [(base + i * N + a, base + i * N + (a + 1) % N, base + (i + 1) * N + (a + 1) % N, base + (i + 1) * N + a) for i in range(R) for a in range(N)]
        me = bpy.data.meshes.new('flame'); me.from_pydata(v, [], t); me.materials.append(m); me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
        ob = bpy.data.objects.new('flame', me); ob.location = (f['x'], -f['z'], f['y'] - 0.05); ob.visible_diffuse = ob.visible_glossy = False; bpy.context.scene.collection.objects.link(ob)


def rock():
    m, n, l, b = nodes('bedrock')
    geo = n.new('ShaderNodeNewGeometry'); sc = n.new('ShaderNodeVectorMath'); sc.operation = 'SCALE'; sc.inputs[3].default_value = 0.22; l.new(geo.outputs['Position'], sc.inputs[0])
    t = n.new('ShaderNodeTexImage'); t.image = image('rock'); t.projection, t.projection_blend = 'BOX', 0.4; l.new(sc.outputs[0], t.inputs[0])
    k = n.new('ShaderNodeVectorMath'); k.operation = 'SCALE'; k.inputs[3].default_value = 1.3; l.new(t.outputs[0], k.inputs[0]); l.new(k.outputs[0], b.inputs['Base Color'])
    bump = n.new('ShaderNodeBump'); bump.inputs['Strength'].default_value, bump.inputs['Distance'].default_value = 0.6, 0.08
    l.new(t.outputs[0], bump.inputs['Height']); l.new(bump.outputs[0], b.inputs['Normal']); b.inputs['Roughness'].default_value = 0.8
    return m


def water():
    """Clear, turquoise with depth, alight from below in slow patches, its surface barely moving."""
    m, n, l, b = nodes('water')
    b.inputs['Base Color'].default_value = (0.05, 0.42, 0.42, 1); b.inputs['Roughness'].default_value = 0.05
    b.inputs['IOR'].default_value = 1.33; b.inputs['Transmission Weight'].default_value = 0.55
    noise = n.new('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value, noise.inputs['Detail'].default_value, noise.inputs['Distortion'].default_value = 0.75, 5, 1.1
    ramp = n.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = 0.46, 0.72
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = (0.0, 0.03, 0.035, 1), (0.03, 0.62, 0.58, 1)
    geo = n.new('ShaderNodeNewGeometry')
    l.new(geo.outputs['Position'], noise.inputs['Vector']); l.new(noise.outputs[0], ramp.inputs[0]); l.new(ramp.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 0.55
    rip = n.new('ShaderNodeTexNoise'); rip.inputs['Scale'].default_value, rip.inputs['Detail'].default_value = 5.5, 3; l.new(geo.outputs['Position'], rip.inputs['Vector'])
    bump = n.new('ShaderNodeBump'); bump.inputs['Strength'].default_value, bump.inputs['Distance'].default_value = 0.35, 0.05
    l.new(rip.outputs[0], bump.inputs['Height']); l.new(bump.outputs[0], b.inputs['Normal'])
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


def build(scene):
    sc = bpy.context.scene
    with bpy.data.libraries.load(str(BLENDS / 'kit.blend')) as (src, dst): dst.objects = [o for o in src.objects if o.startswith('mason_')]
    masters = {o.name.split('.')[0][6:]: o.data for o in dst.objects}
    for m in {m for me in masters.values() for m in me.materials if m.name.split('.')[0] == 'stone'}: quarry(m)
    for m in {m for me in masters.values() for m in me.materials if m.name.split('.')[0].startswith('glow')}: m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value *= 0.28  # nothing burns out white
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
    for d in scene['props']:
        if d['kind'] not in PROPS: print('no prop:', d['kind']); continue
        kind, (ox, oz), lift = PROPS[d['kind']]
        a = 'SENW'.index(d['face']) * math.pi / 2; c, s = math.cos(a), math.sin(a)
        stand(kind, Matrix.Translation((d['x'] + 0.5 + ox * c + oz * s, -(d['y'] + 0.5 - ox * s + oz * c), d['h'] + lift)) @ Matrix.Rotation(a, 4, 'Z'))
    for name, sh in scene['sheets'].items():
        n = len(sh['position']) // 3
        stone = name == 'vault-rock'
        mesh(name, sh['position'], sh['index'] or range(n), rock() if stone else paving(name.split('-', 1)[1]), smooth=stone, sheet=not stone)
    wet = scene['water']
    if wet:
        quads = lambda dy: ([v for x, z, h in wet for v in (x, h + dy, z, x, h + dy, z + 1, x + 1, h + dy, z + 1, x + 1, h + dy, z)], [i for k in range(len(wet)) for i in (k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3)])
        surface = mesh('water', *quads(0.0), water()); bm = bmesh.new(); bm.from_mesh(surface.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.001); bm.to_mesh(surface.data); bm.free()
        mesh('bed', *quads(-0.55), paving('quayside'), sheet=True)
    # lamps: the game's own, as fires with a body, so that their shadows are soft
    for i, q in enumerate(scene['lamps']):
        if q.get('water'): continue
        L = bpy.data.lights.new(f'lamp{i}', 'POINT'); L.shadow_soft_size, L.energy = 0.13, q['power'] * 24
        col = q['color']; rgb = [int(col[k:k + 2], 16) / 255 for k in (1, 3, 5)] if isinstance(col, str) else [(col >> k & 255) / 255 for k in (16, 8, 0)]
        L.color = [0.72 * v ** 2.2 + 0.28 * k for v, k in zip(rgb, (1, 0.72, 0.42))]
        ob = bpy.data.objects.new(L.name, L); ob.location = (q['x'], -q['z'], q['y'] + 0.12); sc.collection.objects.link(ob)
    # a little night from above, as in the game
    sun = scene['environment']['sun']; S = bpy.data.lights.new('night', 'SUN'); S.energy, S.angle = 0.5, 0.5; S.color = [(int(sun['color'][k:k + 2], 16) / 255) ** 2.2 for k in (1, 3, 5)]
    so = bpy.data.objects.new('night', S); so.rotation_euler = (math.radians(90 - sun['elevation']), 0, math.radians(180 - sun['azimuth'])); sc.collection.objects.link(so)
    w = sc.world or bpy.data.worlds.new('world'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value, bg.inputs[1].default_value = (0.02, 0.065, 0.08, 1), 1.5
    # smoke and damp in the air
    bpy.ops.mesh.primitive_cube_add(size=1, location=(scene['width'] / 2, -scene['height'] / 2, 3)); air = bpy.context.object; air.scale = (70, 70, 14); air.name = 'air'
    m = bpy.data.materials.new('air'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; n.remove(n['Principled BSDF'])
    v = n.new('ShaderNodeVolumeScatter'); v.inputs['Density'].default_value, v.inputs['Anisotropy'].default_value, v.inputs['Color'].default_value = 0.0045, 0.35, (0.85, 0.93, 1, 1)
    l.new(v.outputs[0], n['Material Output'].inputs['Volume']); air.data.materials.append(m)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if '--' in sys.argv: args = [a for a in sys.argv[sys.argv.index('--') + 1:] if not a.startswith('--')]
    src, out, asked = args[0], Path(args[1]).resolve(), args[2:] or list(VIEWS)
    quick = '--quick' in sys.argv
    out.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    build(json.loads(Path(src).read_text()))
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
    sc.view_settings.exposure = 0.45
    cam = bpy.data.objects.new('CAM', bpy.data.cameras.new('CAM')); sc.collection.objects.link(cam); sc.camera = cam
    sc.render.image_settings.file_format, sc.render.image_settings.quality = 'JPEG', 92
    for name in asked:
        (x, y, z), (tx, ty, tz), fov = VIEWS[name]
        a, b = Vector((x, -z, y)), Vector((tx, -tz, ty))
        cam.location, cam.rotation_euler = a, (b - a).to_track_quat('-Z', 'Y').to_euler(); cam.data.angle = math.radians(fov)
        sc.render.filepath = str(out / f'{name}.jpg')
        bpy.ops.render.render(write_still=True)
        print('rendered', name, flush=True)


main()
