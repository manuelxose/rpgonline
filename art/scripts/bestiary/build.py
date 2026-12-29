"""Builds a creature of the bestiary: sculpt, textures, skin, clips, game GLB, .blend master and review sheets.

    pnpm blender art/scripts/bestiary/build.py <id>                 # GLB in the game, art/blender/bestiary/<id>.blend, sheets
    pnpm blender art/scripts/bestiary/build.py <id> --look [--1k] [--draft]   # sheet only, in test-results/bestiary/<id>: nothing in the repo changes
    pnpm blender art/scripts/bestiary/build.py <id> --art          # only the renders, from the GLB already in the game
A name ending in _captain builds the captain of that creature: the module reads sculpt.CAPTAIN[0].

One module per creature (hollow_guard.py...): BONES, MATS, PLAN, STYLE and pieces(). FOLK marks people of the board who are nobody's enemy: no portrait. True: 1K textures (up to ten stand on a board) and sheets in docs/art/saradyn; a name: 2K, and sheets in that folder.
"""
import bpy, importlib, math, os, sys
sys.path.insert(0, os.path.dirname(__file__)); sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
import numpy as np, mathutils
import forge, motion, sculpt

NAME = sys.argv[1]; LOOK = '--look' in sys.argv; ART = '--art' in sys.argv; sculpt.CAPTAIN[0] = NAME.endswith('_captain'); SIZE = 1024 if '--1k' in sys.argv else 2048; FPS = 24
if NAME in ('morvane', 'ashen_cultist') and not LOOK: sys.exit(f'{NAME}: the game uses the figure of El Puente de Raíces; this sculpt is an alternative, only --look')
if '--draft' in sys.argv: sculpt.COARSE[0] = 2.
bpy.ops.wm.read_factory_settings(use_empty=True)
cr = importlib.import_module(NAME.removesuffix('_captain')); FOLK = getattr(cr, 'FOLK', False); SIZE = 1024 if FOLK is True else SIZE; TMP = os.path.join(forge.ROOT, 'test-results', 'bestiary', NAME); os.makedirs(TMP, exist_ok=True)
if ART: glb = os.path.join(forge.ROOT, f'apps/web/public/assets/models/characters/{NAME}.glb')
else: a, glb = forge.export(cr, NAME, motion.clips(cr, FPS), FPS, SIZE, os.path.join(TMP, NAME + '.glb') if LOOK else None)
plain = os.path.join(TMP, 'plain.glb'); forge.subprocess.run(['node', os.path.join(forge.ROOT, 'tools/compress-character.mjs'), '--decode', glb, plain], check=True)
bpy.ops.import_scene.gltf(filepath=plain); arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE'); fig = next(o for o in bpy.context.scene.objects if o.type == 'MESH' and o.find_armature())
for o in [o for o in bpy.context.scene.objects if o.type == 'MESH' and o is not fig]: bpy.data.objects.remove(o)  # bone shapes the importer adds
top = max((fig.matrix_world @ mathutils.Vector(c)).z for c in fig.bound_box); wide = max(fig.dimensions.x, fig.dimensions.y)


def studio():
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_EEVEE'; w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.36, .37, .39, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .75; sc.world = w; sc.view_settings.view_transform = 'Standard'
    for n, at, e, c, s in (('Key', (-2.2, -3, 3.4), 190, (1, .95, .88), 1.4), ('Fill', (3, -2.2, 1.6), 55, (.8, .88, 1), 3), ('Rim', (1.4, 3, 3), 190, (.85, .92, 1), 1.2)):
        L = bpy.data.lights.new(n, 'AREA'); L.energy, L.color, L.size = e * max(1, top / 1.4) ** 2, c, s; o = bpy.data.objects.new(n, L); sc.collection.objects.link(o); o.location = mathutils.Vector(at) * max(1, top / 1.4); o.rotation_euler = (mathutils.Vector((0, 0, top * .5)) - o.location).to_track_quat('-Z', 'Y').to_euler()
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.type = 'ORTHO'; sc.collection.objects.link(cam); sc.camera = cam; return sc, cam


def pose(clip, f):
    for n in ('Capuz', 'Caida'):  # a hood is up or, for a clip asked for with a final !, down: never both
        if n in arm.pose.bones: arm.pose.bones[n].scale = (.001 if (n == 'Capuz') == clip.endswith('!') else 1,) * 3
    if 'Mata' in arm.pose.bones: arm.pose.bones['Mata'].scale = (1 if clip.endswith('!') else .82,) * 3  # and hair too big for it, pressed flat
    clip = clip.rstrip('!')
    act = bpy.data.actions[clip] if clip in bpy.data.actions else next(x for x in bpy.data.actions if x.name.split('_')[0] == clip); arm.animation_data_create(); arm.animation_data.action = act
    if act.slots: arm.animation_data.action_slot = act.slots[0]
    lo, hi = act.frame_range; bpy.context.scene.frame_set(int(round(lo + f * (hi - lo))))


def shoot(shots, path, cols, w=560, h=760):
    """shots: (clip, fraction, azimuth, elevation, centre height, scale)."""
    sc.render.resolution_x, sc.render.resolution_y = w, h; rows = math.ceil(len(shots) / cols); sheet = np.ones((rows * h, cols * w, 4), np.float32); one = os.path.join(TMP, 'shot.png')
    for i, (clip, f, az, el, z, s) in enumerate(shots):
        pose(clip, f); A, E = math.radians(az), math.radians(el); d = mathutils.Vector((math.sin(A) * math.cos(E), -math.cos(A) * math.cos(E), math.sin(E))); at = mathutils.Vector((0, 0, z)) if z is not None else arm.matrix_world @ arm.pose.bones['Head'].head + mathutils.Vector((0, 0, s * .12)); cam.location = at + d * 8; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); cam.data.ortho_scale = s
        sc.render.filepath = one; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(one, check_existing=False); px = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(px); bpy.data.images.remove(im); r, c = rows - 1 - i // cols, i % cols; sheet[r * h:(r + 1) * h, c * w:(c + 1) * w] = px.reshape(h, w, 4)
    out = bpy.data.images.new('s', cols * w, rows * h); out.pixels.foreach_set(sheet.ravel()); out.file_format = 'WEBP'; out.save(filepath=path, quality=86); bpy.data.images.remove(out); print('sheet', path, flush=True)


sc, cam = studio(); full = max(top * 1.12, wide * 1.45); mid = top * .5; docs = TMP if LOOK else os.path.join(forge.ROOT, f"docs/art/{'saradyn' if FOLK is True else FOLK}" if FOLK else 'docs/art/bestiary', NAME); os.makedirs(docs, exist_ok=True)
face = getattr(cr, 'FACE', (None, top * .3)); turn = getattr(cr, 'TURN', 18)
if getattr(cr, 'PLAN', 'biped') == 'beast': face = (None, face[1])  # a beast's head is far from its middle: aim at the bone
R = 'idle!' if getattr(cr, 'BARE', False) else 'idle'
shoot([(R, 0, 0, 4, mid, full), (R, 0, 90, 4, mid, full), (R, 0, 180, 4, mid, full), (R, 0, 35, 12, mid, full), (R, 0, turn, 4, *face), (R, 0, -25, 48, mid * .9, full)], os.path.join(docs, 'turnaround.webp'), 3)
acts = getattr(cr, 'SHOW', [('walk', .1), ('walk', .6), ('run', .3), ('melee', .23), ('melee', .43), ('heavy', .3), ('heavy', .56), ('ranged', .42), ('ranged', .62), ('roar', .5), ('hit', .1), ('block', .4), ('phase', .53), ('death', .5), ('death', .75), ('death', 1)] if getattr(cr, 'PLAN', 'biped') != 'biped' else [('walk', .1), ('walk', .35), ('walk', .6), ('run', .3), ('melee', .25), ('melee', .43), ('melee', .6), ('heavy', .5), ('cast', .5), ('roar', .5), ('hit', .2), ('block', .4), ('stagger', .2), ('death', .3), ('death', .6), ('death', 1)])
shoot([(c, f, 40, 14, mid * .92, full * 1.25) for c, f in acts], os.path.join(docs, 'clips.webp'), 8, 300, 400)



def crypt():
    """The same figure in the light it lives in: a torch to one side, moonlight behind, dust in the air, old columns."""
    for o in [o for o in sc.objects if o.type == 'LIGHT']: bpy.data.objects.remove(o)
    k = max(1, top / 1.4); n = sc.world.node_tree; n.nodes['Background'].inputs[0].default_value = (.010, .012, .018, 1); n.nodes['Background'].inputs[1].default_value = 1.4
    fog = n.nodes.new('ShaderNodeVolumeScatter'); fog.inputs['Density'].default_value = .006 / k; fog.inputs['Anisotropy'].default_value = .45; n.links.new(fog.outputs[0], n.nodes['World Output'].inputs['Volume'])
    for at, e, c, s in (((-1.9, -2.2, 2.5), 150, (1, .66, .36), .5), ((2.2, 1.7, 2.6), 260, (.42, .58, 1), .9), ((-1.6, 2.2, 1.2), 70, (1, .42, .16), .6), ((1.8, -2.8, 1.1), 22, (.6, .7, 1), 2.5)):
        L = bpy.data.lights.new('l', 'AREA'); L.energy, L.color, L.size = e * k * k, c, s * k; o = bpy.data.objects.new('l', L); sc.collection.objects.link(o); o.location = mathutils.Vector(at) * k; o.rotation_euler = (mathutils.Vector((0, 0, top * .55)) - o.location).to_track_quat('-Z', 'Y').to_euler()
    m = bpy.data.materials.new('losa'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .82; b.inputs['Base Color'].default_value = (.055, .05, .048, 1)
    br, no, bu, co, mx = (t.nodes.new('ShaderNode' + x) for x in ('TexBrick', 'TexNoise', 'Bump', 'TexCoord', 'Math')); mx.operation = 'ADD'; br.inputs['Scale'].default_value = 1; br.inputs['Color1'].default_value = br.inputs['Color2'].default_value = (.7, .7, .7, 1); br.inputs['Mortar'].default_value = (0, 0, 0, 1); br.inputs['Mortar Size'].default_value = .018; no.inputs['Scale'].default_value = 9; no.inputs['Detail'].default_value = 9; bu.inputs['Distance'].default_value = .05
    for x, y in ((co.outputs['Object'], br.inputs['Vector']), (co.outputs['Object'], no.inputs['Vector']), (br.outputs['Color'], mx.inputs[0]), (no.outputs[0], mx.inputs[1]), (mx.outputs[0], bu.inputs['Height']), (bu.outputs[0], b.inputs['Normal'])): t.links.new(x, y)
    bpy.ops.mesh.primitive_plane_add(size=60); bpy.context.object.data.materials.append(m)
    for x, y in ((-2.6, 3.4), (2.9, 3.8), (-5.2, 5.6), (.4, 7), (5.4, 6.6)):
        for r, z, h in ((.42, 2.6, 5.2), (.62, .18, .36), (.54, .45, .18)): bpy.ops.mesh.primitive_cylinder_add(vertices=8 if r < .5 else 4, radius=r * k, depth=h * k, location=(x * k, y * k, z * k), rotation=(0, 0, .4 + x)); bpy.context.object.data.materials.append(m)
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .35; sc.eevee.volumetric_tile_size = '4'; sc.eevee.volumetric_samples = 128; cam.data.type = 'PERSP'; cam.data.lens = 70; cam.data.sensor_width = cam.data.sensor_height = 36; cam.data.sensor_fit = 'VERTICAL'; sc.eevee.taa_render_samples = 96


def frame(path, clip, f, az, el, at, high, w, h):
    """One picture; high is what the frame spans from top to bottom around at. Without them, the figure as posed fills it."""
    pose(clip, f)
    if at is None: ev = fig.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = ev.to_mesh(); p = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', p); p = p.reshape(-1, 3) @ np.array(ev.matrix_world)[:3, :3].T + np.array(ev.matrix_world)[:3, 3]; ev.to_mesh_clear(); lo, hi = p.min(0), p.max(0); at = (lo + hi) / 2; high = max((hi - lo)[2] * 1.16, (hi - lo)[:2].max() * 1.16 * h / w)
    A, E = math.radians(az), math.radians(el); d = mathutils.Vector((math.sin(A) * math.cos(E), -math.cos(A) * math.cos(E), math.sin(E))); cam.location = mathutils.Vector(at) + d * (high * cam.data.lens / 36); cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    sc.render.resolution_x, sc.render.resolution_y = w, h; sc.render.image_settings.file_format = 'WEBP'; sc.render.image_settings.quality = 88; os.makedirs(os.path.dirname(path), exist_ok=True); sc.render.filepath = path; bpy.ops.render.render(write_still=True); print('picture', path, flush=True)


if not LOOK and not ART:
    pose('idle', 0); bpy.ops.file.pack_all(); arm.name = NAME; blend = os.path.join(forge.ROOT, 'art/blender/bestiary', NAME + '.blend'); os.makedirs(os.path.dirname(blend), exist_ok=True)
    keep = bpy.data.collections.new('Escultura'); bpy.context.scene.collection.children.link(keep)
    for pc in a.pieces:  # the sculpt itself, at twice the voxel: what the textures were read from
        o = bpy.data.objects.new('esc_' + pc.name, forge.mesh_of(pc.name, *pc.surface(2))); o.scale = arm.scale; keep.objects.link(o)
    keep.hide_render = keep.hide_viewport = True; bpy.ops.wm.save_as_mainfile(filepath=blend, compress=True); print('blend', os.path.getsize(blend) // 1024, 'KB')
if not LOOK:
    crypt(); clip, f, az, el = getattr(cr, 'POSTER', ('entrance', .72, -24, 3)); pose('idle', 0); head = arm.matrix_world @ arm.pose.bones['Head'].head; s = face[1]
    if not FOLK: frame(os.path.join(forge.ROOT, f'apps/web/public/art/unit-{NAME}.webp'), R, 0, turn - 4, 2, head - mathutils.Vector((0, 0, s * .12)), s * 1.9, 640, 896)
    frame(os.path.join(docs, 'cinematic.webp'), clip, f, az, el, None, None, 1920, 1080)