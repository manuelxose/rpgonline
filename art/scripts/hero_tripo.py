"""The four heroes from Tripo v2.5 multiview (tripo-multi.mjs, from hero-views.mjs turnarounds of the title painting) on the legacy rig and its 26 clips.

    pnpm blender art/scripts/hero_tripo.py -- <kael|sylra|eldric|maelis|silvia> docs/art/<hero>/title/<hero>-tripo.glb [--tris 30000] [--render]

Joints are the legacy rig's, nudged to the figure measured on a 10 cm grid (JFIX); hands are empty in the views, because weapons, shields
and bows are the legacy class gear grafted on WeaponR/WeaponL (legacy_gear.py) for the game to show or hide. Cloth is whatever hangs
clear of the body and arms; ROBE heroes also hang as one piece below the hips.
Outputs: art/blender/<hero>/<hero>_tripo.blend and apps/web/public/assets/models/characters/<hero>.glb (meshopt).
"""
import bpy, bmesh, sys, os, subprocess, math, numpy as np, mathutils, mathutils.bvhtree
import legacy_gear

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
NAME, SRC = argv[0], argv[1]
TRIS = int(argv[argv.index('--tris') + 1]) if '--tris' in argv else 30000
RENDER = '--render' in argv
GLB = os.path.join(ROOT, f'apps/web/public/assets/models/characters/{NAME}.glb')
OUT = os.path.join(ROOT, f'art/blender/{NAME}')
TMP = os.path.join(OUT, f'.{NAME}_legacy_plain.glb')

# Per hero: HEIGHT = bounding-box height (plume and halo included); DY = depth shift that puts the torso on the spine (the torso median
# leans toward the cape); JFIX = measured joints (Blender space, front faces -y, +x is its left).
CFG = {
    'kael': dict(HEIGHT=1.53, DY=.065, JFIX={'Neck': (0, 0, 1.17), 'Head': (0, -.01, 1.23),
        'ArmR': (-.153, 0, 1.09), 'ForearmR': (-.223, .02, .9), 'HandR': (-.267, .01, .79),
        'ArmL': (.153, 0, 1.09), 'ForearmL': (.229, .02, .9), 'HandL': (.3, .01, .79)}),
    'sylra': dict(HEIGHT=1.31, DY=.05, JFIX={'Neck': (0, 0, 1.054), 'Head': (0, -.01, 1.11),
        'ArmR': (-.149, 0, .974), 'ForearmR': (-.2, 0, .78), 'HandR': (-.233, -.01, .689),
        'ArmL': (.155, 0, .974), 'ForearmL': (.206, 0, .78), 'HandL': (.233, -.01, .689)}),
    'eldric': dict(HEIGHT=1.37, DY=.02, ROBE=True, JFIX={'Neck': (0, 0, 1.11), 'Head': (0, -.01, 1.15),
        'ArmR': (-.15, 0, 1.02), 'ForearmR': (-.25, -.03, .837), 'HandR': (-.3, -.07, .77),
        'ArmL': (.15, 0, 1.02), 'ForearmL': (.26, -.03, .837), 'HandL': (.33, -.07, .77)}),
    'maelis': dict(HEIGHT=1.45, DY=.02, ROBE=True,  # the scepter and relic slots look like her painting's mace and sun shield
        PROPS=[('docs/art/maelis/title/gear-mace.glb', 'WeaponR', 'haft', (-.262, -.198, .58), .62),
               ('docs/art/maelis/title/gear-shield.glb', 'WeaponL', 'shield', (.3, -.34, .86), .42)], JFIX={'Neck': (0, 0, 1.157), 'Head': (0, -.01, 1.214),
        'ArmR': (-.137, 0, 1.1), 'ForearmR': (-.21, 0, .894), 'HandR': (-.274, -.02, .78),
        'ArmL': (.137, 0, 1.1), 'ForearmL': (.217, 0, .894), 'HandL': (.263, -.02, .78)}),
    # Creatures (figure-views.mjs): BASE is the legacy figure whose rig and clips they borrow, SCALE the size of the whole figure in the
    # game against that rig, NOGEAR drops the base's weapon, NOCAPE keeps fur and hides on the body bones.
    'goblin_archer': dict(BASE='grave_archer', HEIGHT=1.19, DY=.0, SCALE=.84, NOCAPE=True, JFIX={}),
    'barghest': dict(BASE='crypt_brute', HEIGHT=1.51, DY=.0, SCALE=1.12, ARMX=.24, NOGEAR=True, NOCAPE=True, JFIX={}),
    # no legacy figure of her own: Maelis's skeleton and clips, and no gear, because her weapon is the ink on her arms
    'silvia': dict(HEIGHT=1.4, DY=.05, BASE='maelis', NOGEAR=True, TEX=3072, CLOAK=.045, HAND=(.055, -.04, -.135), JFIX={'Neck': (0, 0, 1.165), 'Head': (0, -.01, 1.215),
        'ArmR': (-.145, 0, 1.085), 'ForearmR': (-.203, 0, .893), 'HandR': (-.258, -.01, .76),
        'ArmL': (.145, 0, 1.085), 'ForearmL': (.203, 0, .893), 'HandL': (.258, -.01, .76),
        'ThighR': (-.07, -.02, .66), 'ShinR': (-.125, -.02, .37), 'FootR': (-.137, -.005, .1), 'ToesR': (-.15, -.08, .035),
        'ThighL': (.07, -.02, .66), 'ShinL': (.125, -.02, .37), 'FootL': (.137, -.005, .1), 'ToesL': (.15, -.08, .035)}),
}[NAME]
HEIGHT = CFG['HEIGHT']
CAPE_BONES = {'Spine', 'Chest', 'Neck', 'Cape', 'Hem', 'ClavicleR', 'ClavicleL'}
J = {}  # filled from the legacy rig in main, then JFIX


def legacy_rig():
    src = GLB
    legacy = os.path.join(ROOT, f'art/legacy/{CFG.get("BASE", NAME)}-procedural.glb')
    if CFG.get('BASE') and not os.path.exists(legacy): legacy = os.path.join(ROOT, f"apps/web/public/assets/models/characters/{CFG['BASE']}.glb")  # still the procedural figure
    elif not os.path.exists(legacy):  # first run: keep the procedural figure for the gate record
        os.makedirs(os.path.dirname(legacy), exist_ok=True)
        with open(src, 'rb') as a, open(legacy, 'wb') as b: b.write(a.read())
    os.makedirs(OUT, exist_ok=True)
    subprocess.run(['node', os.path.join(ROOT, 'tools/compress-character.mjs'), '--decode', legacy, TMP], check=True, shell=os.name == 'nt')
    bpy.ops.import_scene.gltf(filepath=TMP)
    os.remove(TMP)
    arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
    print('BONES', ' '.join(f'{b.name}:{(arm.matrix_world @ b.head_local).x:.2f},{(arm.matrix_world @ b.head_local).y:.2f},{(arm.matrix_world @ b.head_local).z:.2f}' for b in arm.data.bones))
    global GEAR
    if CFG.get('NOGEAR'):
        for o in [o for o in bpy.context.scene.objects if o.type == 'MESH']: bpy.data.objects.remove(o)
        GEAR = None; return arm
    GEAR = legacy_gear.take(arm)  # class gear stays, apart from the body, for the game to show or hide
    if CFG.get('PROPS'):  # new class pieces in place of the legacy ones
        bpy.data.objects.remove(GEAR)
        props = [legacy_gear.prop(os.path.join(ROOT, f), *rest) for f, *rest in CFG['PROPS']]
        for o in bpy.context.scene.objects: o.select_set(o in props)
        bpy.context.view_layer.objects.active = props[0]; bpy.ops.object.join(); GEAR = props[0]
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
    for v in t.data.vertices: p = (v.co - c) * s; v.co = (p.y, -p.x + CFG['DY'], p.z)  # Tripo faces +x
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
    hx, hy, hz = CFG.get('HAND', (0, -.03, -.1))
    for s, k in (('R', -1), ('L', 1)):
        SEG.update({'Clavicle' + s: (J['Clavicle' + s], J['Arm' + s], .06), 'Arm' + s: (J['Arm' + s], J['Forearm' + s], .14),
                    'Forearm' + s: (J['Forearm' + s], J['Hand' + s], .12), 'Hand' + s: (J['Hand' + s], up(J['Hand' + s], (k * hx, hy, hz)), .06 if 'HAND' in CFG else .05),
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
    if CFG.get('NOCAPE'): cape[:] = False
    if CFG.get('CLOAK'):  # measured on the mesh: behind this depth all is cloak, before it none is, and the skirt never follows the hands
        y, z, ax = co[:, 1], co[:, 2], np.abs(co[:, 0])
        cape = ((y > CFG['CLOAK']) & (z < .72)) | ((y > CFG['CLOAK'] + .005) & (ax > .17) & (z < .95))
        axis = np.array([(J['HandL'][0] + CFG['HAND'][0], J['HandL'][2] + CFG['HAND'][2])] + [(J[n][0], J[n][2]) for n in ('HandL', 'ForearmL', 'ArmL')])
        inner = (z < .86) & (ax < np.interp(z, axis[:, 1], axis[:, 0]) - .06)  # skirt and corset beside the arm
        D[np.ix_(inner | (y > CFG['CLOAK']), np.flatnonzero(limb))] = np.inf
        arms = [names.index(n + sd) for n in ('Arm', 'Forearm', 'Hand') for sd in 'RL']
        loose = (np.min(D[:, arms] * [SEG[names[j]][2] for j in arms], 1) > .056) & (ax > .165) & (z > .76) & (z < 1) & ~cape  # lining fused to the sleeve
    if CFG.get('ROBE'): cape |= (co[:, 2] > .14) & (co[:, 2] < .62)  # robes hang as one piece below the hips: legs do not shear them, only the feet below the hem move
    behind = (co[:, 1] > .04) & (co[:, 2] > .7) & ~cape  # hair and hood sit behind the torso: arms swing beside it, never pull it
    D[np.ix_(behind, np.flatnonzero(limb))] = np.inf
    D[np.ix_(cape, [j for j, n in enumerate(names) if n not in CAPE_BONES])] = np.inf
    D[np.ix_(~cape, [j for j, n in enumerate(names) if n in ('Cape', 'Hem')])] = np.inf  # wide cloth bones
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
    if CFG.get('CLOAK'):  # the same between the cloak and the boots or skirt it was fused to
        bad += [f for f in set(bm.faces) - set(bad) if len({bool(cape[v.index]) for v in f.verts}) > 1 and f.calc_center_median().z < .7]
    if CFG.get('CLOAK'):  # scraps of boot and lining left hanging inside the cloak: whatever has its outer face well behind
        tree, back = mathutils.bvhtree.BVHTree.FromBMesh(bm), mathutils.Vector((0, 1, 0))
        for f in set(bm.faces) - set(bad):
            c = f.calc_center_median()
            if any(loose[v.index] for v in f.verts) and (c.y < CFG['CLOAK'] or tree.ray_cast(c + back * .012, back)[0]): bad.append(f); continue
            if abs(c.x) < .2 and c.z < .95 and all(cape[v.index] for v in f.verts) and (tree.ray_cast(c + back * .04, back)[0]): bad.append(f)
    bmesh.ops.delete(bm, geom=bad, context='FACES_ONLY')
    if CFG.get('CLOAK'):  # crumbs the cut leaves floating
        bm.faces.ensure_lookup_table(); seen, crumbs = set(), []
        for f in bm.faces:
            if f in seen: continue
            island, stack = [], [f]; seen.add(f)
            while stack:
                g = stack.pop(); island.append(g)
                for e in g.edges:
                    for h in e.link_faces:
                        if h not in seen: seen.add(h); stack.append(h)
            if len(island) < 40: crumbs += island
        bmesh.ops.delete(bm, geom=crumbs, context='FACES'); print('CRUMBS', len(crumbs))
    bm.to_mesh(t.data); bm.free()
    print('ARMCUT', len(bad), 'faces')
    t.parent = arm
    t.modifiers.new('armature', 'ARMATURE').object = arm
    print(f'SKIN {len(co)} verts, cape {cape.mean():.0%}')


def textures(t):
    mat = t.data.materials[0]
    bsdf = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Specular IOR Level'].default_value = .5  # Tripo writes specular x2: plastic sheen
    for n in mat.node_tree.nodes:
        if n.type == 'TEX_IMAGE':
            img = n.image; size = CFG.get('TEX', 2048) if n.outputs[0].links[0].to_socket.name == 'Base Color' else 1024
            if img.size[0] > size: img.scale(size, size)
            print('TEX', img.name, tuple(img.size))
    mat.name = NAME.capitalize() + 'Tripo'


bpy.ops.wm.read_factory_settings(use_empty=True)
arm = legacy_rig()
HEADS = legacy_gear.rest_heads(arm)
J.update({b.name: tuple(arm.matrix_world @ b.head_local) for b in arm.data.bones})
J.update(CFG['JFIX'])
t = figure()
if CFG.get('BASE') and not CFG['JFIX']:  # creatures: arm joints read off the A-pose mesh (shoulder, elbow and wrist of whatever hangs clear of the trunk)
    co = np.array([v.co for v in t.data.vertices])
    for sd, k in (('R', -1), ('L', 1)):
        a = co[(k * co[:, 0] > CFG.get('ARMX', .12)) & (co[:, 2] > .3 * HEIGHT) & (co[:, 2] < .8 * HEIGHT) & (co[:, 1] < .08)]
        lo, hi = np.quantile(a[:, 2], .02), np.quantile(a[:, 2], .98)
        at = lambda f: tuple(np.round(a[np.abs(a[:, 2] - (lo + f * (hi - lo))) < .025].mean(0), 3))
        J.update({'Arm' + sd: at(.95), 'Forearm' + sd: at(.55), 'Hand' + sd: at(.2)})
        CFG['JFIX'].update({n + sd: J[n + sd] for n in ('Arm', 'Forearm', 'Hand')})
        print('ARM' + sd, J['Arm' + sd], J['Forearm' + sd], J['Hand' + sd])
textures(t)
fit(arm)
skin(t, arm)
if GEAR: legacy_gear.attach(GEAR, arm, HEADS, t)
if CFG.get('SCALE'): arm.scale = (CFG['SCALE'],) * 3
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
