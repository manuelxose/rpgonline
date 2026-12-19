"""Eldric (mage) and Maelis (healer) from Tripo-style image-to-3D (fal Trellis multi, from generated front/side/back views) on the legacy rig and its 26 clips.

    pnpm blender art/scripts/hero_tripo.py -- <eldric|maelis> <hero-multi.glb> [--tris 30000] [--render]

Adapted from sylra_tripo.py. Joints are the legacy rig's, nudged to the measured figure (JFIX); held items (Eldric's staff, Maelis's mace
and shield) are rigid on the hand/forearm that carries them; cloth is whatever hangs clear of the body and arms.
Outputs: art/blender/<hero>/<hero>_tripo.blend and apps/web/public/assets/models/characters/<hero>.glb (meshopt).
"""
import bpy, bmesh, sys, os, subprocess, math, numpy as np, mathutils
import legacy_gear, texture_grade

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
NAME, SRC = argv[0], argv[1]
TRIS = int(argv[argv.index('--tris') + 1]) if '--tris' in argv else 30000
RENDER = '--render' in argv
GLB = os.path.join(ROOT, f'apps/web/public/assets/models/characters/{NAME}.glb')
OUT = os.path.join(ROOT, f'art/blender/{NAME}')
TMP = os.path.join(OUT, f'.{NAME}_legacy_plain.glb')

# Per hero: HEIGHT = bounding-box height of the figure incl. what it carries (Trellis cut Eldric's staff off at the hand, so it is the body);
# JFIX = measured joints (Blender space, front faces -y, +x is its left); WEAPONS = (bone, mask(co)) rigid to that bone.
CFG = {
    'eldric': dict(HEIGHT=1.35, JFIX={'Neck': (0, -.01, 1.12), 'Head': (0, -.02, 1.17),
        'ArmR': (-.2, 0, 1.1), 'ForearmR': (-.27, -.1, .99), 'HandR': (-.32, -.24, .92),
        'ArmL': (.2, 0, 1.1), 'ForearmL': (.3, 0, .88), 'HandL': (.34, -.02, .68)},
        WEAPONS=[],  # the staff is a weapon: the game attaches it to WeaponR, so it is cut from the mesh below the fist
        REMOVE=[lambda c: (c[:, 0] < -.29) & (abs(c[:, 1] + .17) < .08) & (c[:, 2] < .85)]),
    'maelis': dict(HEIGHT=1.34, JFIX={'Neck': (0, -.01, 1.1), 'Head': (0, -.02, 1.17),
        'ArmR': (-.17, 0, 1.07), 'ForearmR': (-.24, -.04, .88), 'HandR': (-.27, -.18, .69),
        'ArmL': (.17, 0, 1.07), 'ForearmL': (.23, -.02, .87), 'HandL': (.23, -.02, .68)},
        WEAPONS=[],  # mace and shield are gear: the game attaches them, so they are cut from the mesh (hand and forearm stay)
        REMOVE=[lambda c: (c[:, 0] < -.255) & (c[:, 2] < .6) & (abs(c[:, 1] + .2) < .16),
                lambda c: (c[:, 0] > .235) & (abs(c[:, 1]) < .2) & (c[:, 2] > .35) & (c[:, 2] < 1.05)]),
}[NAME]
HEIGHT = CFG['HEIGHT']
CAPE_BONES = {'Spine', 'Chest', 'Neck', 'Cape', 'Hem', 'ClavicleR', 'ClavicleL'}
J = {}  # filled from the legacy rig in main, then JFIX


def legacy_rig():
    src = GLB
    legacy = os.path.join(ROOT, f'art/legacy/{NAME}-procedural.glb')
    if not os.path.exists(legacy):  # first run: keep the procedural figure for the gate record
        os.makedirs(os.path.dirname(legacy), exist_ok=True)
        with open(src, 'rb') as a, open(legacy, 'wb') as b: b.write(a.read())
    os.makedirs(OUT, exist_ok=True)
    subprocess.run(['node', os.path.join(ROOT, 'tools/compress-character.mjs'), '--decode', legacy, TMP], check=True, shell=os.name == 'nt')
    bpy.ops.import_scene.gltf(filepath=TMP)
    os.remove(TMP)
    arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
    global GEAR; GEAR = legacy_gear.take(arm)  # class gear stays, apart from the body, for the game to show or hide
    return arm


def figure():
    before = set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=SRC)
    t = next(o for o in bpy.context.scene.objects if o.type == 'MESH' and o not in before)
    for o in bpy.context.selected_objects: o.select_set(o == t)
    bpy.context.view_layer.objects.active = t
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bm = bmesh.new(); bm.from_mesh(t.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)  # import splits UV seams; UVs live on loops
    bm.to_mesh(t.data); bm.free()
    co = np.array([v.co for v in t.data.vertices]); lo, hi = co.min(0), co.max(0)
    s = HEIGHT / (hi[2] - lo[2])
    body = co[(co[:, 2] > lo[2] + .45 * (hi[2] - lo[2])) & (co[:, 2] < lo[2] + .7 * (hi[2] - lo[2]))]  # the staff, shield and hem skew the box: centre on the torso
    c = mathutils.Vector((np.median(body[:, 0]), np.median(body[:, 1]), lo[2]))
    for v in t.data.vertices: v.co = (v.co - c) * s
    co = np.array([v.co for v in t.data.vertices])
    cut = np.zeros(len(co), bool)
    for f in CFG.get('REMOVE', []): cut |= f(co)
    if cut.any():
        bm = bmesh.new(); bm.from_mesh(t.data); bm.verts.ensure_lookup_table()
        bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.flatnonzero(cut)], context='VERTS'); bm.to_mesh(t.data); bm.free()
        print('REMOVED', int(cut.sum()))
    m = t.modifiers.new('decimate', 'DECIMATE'); m.ratio = min(1, TRIS / len(t.data.polygons))
    bpy.ops.object.modifier_apply(modifier=m.name)
    t.name = t.data.name = NAME
    return t


def segments():
    g = lambda n: np.array(J[n], float)
    up = lambda p, d: tuple(np.array(p, float) + d)
    SEG = {'Pelvis': (up(J['Pelvis'], (0, 0, -.1)), J['Spine'], .15), 'Spine': (J['Spine'], J['Chest'], .15),
           'Chest': (J['Chest'], J['Neck'], .17), 'Neck': (J['Neck'], J['Head'], .06),
           'Head': (J['Head'], up(J['Head'], (0, .01, .18)), .11),
           'Cape': ((0, .13, 1.05), (0, .16, .8), .2), 'Hem': ((0, .16, .8), (0, .2, .25), .2)}
    for s, k in (('R', -1), ('L', 1)):
        SEG.update({'Clavicle' + s: (J['Clavicle' + s], J['Arm' + s], .06), 'Arm' + s: (J['Arm' + s], J['Forearm' + s], .14),
                    'Forearm' + s: (J['Forearm' + s], J['Hand' + s], .12), 'Hand' + s: (J['Hand' + s], up(J['Hand' + s], (0, -.03, -.1)), .05),
                    'Thigh' + s: (J['Thigh' + s], J['Shin' + s], .09), 'Shin' + s: (J['Shin' + s], J['Foot' + s], .07),
                    'Foot' + s: (J['Foot' + s], J['Toes' + s], .05), 'Toes' + s: (J['Toes' + s], up(J['Toes' + s], (0, -.08, 0)), .04)})
    return SEG


def fit(arm):
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    inv = arm.matrix_world.inverted()
    delta = {}
    for b in sorted(arm.data.edit_bones, key=lambda b: len(b.parent_recursive)):
        d = (inv @ mathutils.Vector(J[b.name]) - b.head) if b.name in CFG['JFIX'] else delta.get(b.parent.name, mathutils.Vector()) if b.parent else mathutils.Vector()
        delta[b.name] = d.copy()
    for b in arm.data.edit_bones:
        b.head += delta[b.name]; b.tail += delta[b.name]
    bpy.ops.object.mode_set(mode='OBJECT')


def skin(t, arm):
    SEG = segments()
    co = np.empty(len(t.data.vertices) * 3); t.data.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    names = list(SEG)
    D = np.empty((len(co), len(names)))
    for j, n in enumerate(names):
        a, b, r = SEG[n]; a, b = np.array(a, float), np.array(b, float)
        ab = b - a; u = np.clip(((co - a) @ ab) / (ab @ ab), 0, 1)
        D[:, j] = np.linalg.norm(co - (a + u[:, None] * ab), axis=1) / r
    limb = np.array([n[:-1] in ('Arm', 'Forearm', 'Hand') for n in names])
    body = np.array([not l and n not in ('Cape', 'Hem') for l, n in zip(limb, names)])
    # The texture is too muddy to pick the cloak by colour: cloth is whatever hangs clear of the body and the arms.
    cape = (D[:, body].min(1) > 1.5) & (D[:, limb].min(1) > 1.0) & (co[:, 2] < 1.15)
    D[:, limb] = np.where(D[:, limb] > 1.3, np.inf, D[:, limb])  # cloth lining beside a limb stays with the torso
    side = np.array([1 if n.endswith('L') else -1 if n.endswith('R') else 0 for n in names])
    x = co[:, 0][:, None]
    D[(side[None] < 0) & (x > .03)] = np.inf
    D[(side[None] > 0) & (x < -.03)] = np.inf
    cape |= (co[:, 2] > .14) & (co[:, 2] < .62)  # robes hang as one piece below the hips: legs do not shear them, only the feet below the hem move
    held = [(bone, f(co)) for bone, f in CFG['WEAPONS']]
    if held: cape &= ~np.any([m for _, m in held], axis=0)
    behind = (co[:, 1] > .04) & (co[:, 2] > .7) & ~cape  # hair and hood sit behind the torso: arms swing beside it, never pull it
    D[np.ix_(behind, np.flatnonzero(limb))] = np.inf
    D[np.ix_(cape, [j for j, n in enumerate(names) if n not in CAPE_BONES])] = np.inf
    D[np.ix_(~cape, [j for j, n in enumerate(names) if n in ('Cape', 'Hem')])] = np.inf  # wide cloth bones
    for bone, m in held:  # what she carries follows its hand or forearm however far it reaches
        D[np.ix_(m, [j for j, n in enumerate(names) if n != bone])] = np.inf
        D[np.ix_(m, [names.index(bone)])] = 0
    D[~np.isfinite(D).any(1), names.index('Chest')] = 1  # vertices every rule excluded ride the chest
    W = 1 / (D + .25) ** 3  # softer than Kael: the long cloak over moving legs needs blended weights
    top = np.argsort(-W, axis=1)[:, :3]
    keep = np.zeros_like(W, bool); np.put_along_axis(keep, top, True, axis=1)
    W = np.where(keep, W, 0); W /= W.sum(1, keepdims=True)
    assert np.isfinite(W).all()
    for j, n in enumerate(names):
        g = t.vertex_groups.new(name=n)
        for w in np.unique(np.round(W[:, j], 3)):
            if w <= 0: continue
            g.add(np.flatnonzero(np.round(W[:, j], 3) == w).tolist(), float(w), 'REPLACE')
    # Triangles spanning an arm-led vertex and a body- or cloak-led one are cloth fused to the arm: they stretch into spikes
    # when the arm moves, so drop them (the gap sits against the sleeve).
    armled = np.isin(np.argmax(W, 1), np.flatnonzero(limb))
    bm = bmesh.new(); bm.from_mesh(t.data)
    bad = [f for f in bm.faces if len({armled[v.index] for v in f.verts}) > 1
           and abs(f.calc_center_median().x) > .16 and f.calc_center_median().z < 1.0]
    bmesh.ops.delete(bm, geom=bad, context='FACES_ONLY')
    bm.to_mesh(t.data); bm.free()
    print('ARMCUT', len(bad), 'faces')
    t.parent = arm
    t.modifiers.new('armature', 'ARMATURE').object = arm
    print(f'SKIN {len(co)} verts, cape {cape.mean():.0%}, held {[(b, int(m.sum())) for b, m in held]}')


def textures(t):
    mat = t.data.materials[0]
    bsdf = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Specular IOR Level'].default_value = .5  # Tripo writes specular x2: plastic sheen
    for n in mat.node_tree.nodes:
        if n.type == 'TEX_IMAGE':
            img = n.image; size = 2048 if n.outputs[0].links[0].to_socket.name == 'Base Color' else 1024
            if img.size[0] > size: img.scale(size, size)
            if size == 2048:  # base colour: regrade toward the title painting
                px = np.empty(img.size[0] * img.size[1] * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(-1, 4)
                px[:, :3] = texture_grade.grade(px[:, :3], NAME); img.pixels.foreach_set(px.ravel()); img.pack()
            print('TEX', img.name, tuple(img.size))
    mat.name = NAME.capitalize() + 'Tripo'


bpy.ops.wm.read_factory_settings(use_empty=True)
arm = legacy_rig()
HEADS = legacy_gear.rest_heads(arm)
J.update({b.name: tuple(arm.matrix_world @ b.head_local) for b in arm.data.bones})
J.update(CFG['JFIX'])
t = figure()
textures(t)
fit(arm)
skin(t, arm)
legacy_gear.attach(GEAR, arm, HEADS, t)
print('TRIS', len(t.data.polygons))
os.makedirs(OUT, exist_ok=True)
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'art/blender/' + NAME + '/' + NAME + '_tripo.blend'))
for o in bpy.context.scene.objects: o.select_set(o in (t, arm))
bpy.ops.export_scene.gltf(filepath=GLB, use_selection=True, export_format='GLB', export_image_format='WEBP',
                          export_animations=True, export_animation_mode='ACTIONS', export_optimize_animation_size=False,
                          export_force_sampling=True, export_frame_step=1, export_skins=True,
                          export_yup=True, export_apply=False, export_extras=False)
subprocess.run(['node', os.path.join(ROOT, 'tools/compress-character.mjs'), GLB], check=True, shell=os.name == 'nt')

if RENDER:
    out = os.path.join(ROOT, 'docs/art/' + NAME + '/rig/'); os.makedirs(out, exist_ok=True)
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_EEVEE'; sc.render.resolution_x, sc.render.resolution_y = 700, 1000
    w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.45, .45, .45, 1); sc.world = w
    for i, (az, e) in enumerate(((25, 3.2), (200, 1.2))):
        L = bpy.data.objects.new(f'L{i}', bpy.data.lights.new(f'L{i}', 'SUN')); L.data.energy = e
        L.rotation_euler = (math.radians(50), 0, math.radians(az)); sc.collection.objects.link(L)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.8
    sc.collection.objects.link(cam); sc.camera = cam
    sc.render.image_settings.file_format = 'JPEG'
    shots = [('rest-front', None, 0, (0, -1, 0)), ('rest-back', None, 0, (0, 1, 0)), ('rest-side', None, 0, (1, 0, 0)),
             ('pose-walk', 'walk', .3, (.6, -1, 0)), ('pose-melee', 'melee', .5, (.6, -1, 0)), ('pose-block', 'block', .5, (.6, -1, 0)),
             ('pose-cast', 'cast', .5, (.6, -1, 0)), ('pose-victory', 'victory', .6, (.6, -1, 0))]
    arm.animation_data_create()
    for name, act, f, d in shots:
        if act:
            a = bpy.data.actions[act]; arm.animation_data.action = a
            if a.slots: arm.animation_data.action_slot = a.slots[0]
            lo, hi = a.frame_range; sc.frame_set(int(lo + f * (hi - lo)))
        else:
            arm.animation_data.action = None
            for pb in arm.pose.bones: pb.matrix_basis = mathutils.Matrix()
            sc.frame_set(0)
        d = mathutils.Vector(d).normalized(); cam.location = mathutils.Vector((0, 0, .7)) + d * 5
        cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = out + name + '.jpg'; bpy.ops.render.render(write_still=True)
