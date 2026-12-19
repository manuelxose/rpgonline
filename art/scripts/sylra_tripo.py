"""Sylra from Tripo-style image-to-3D (fal Trellis multi, from the approved front/side/back views) on the legacy rig and its 26 clips.

    pnpm blender art/scripts/sylra_tripo.py -- <sylra-multi.glb> [--tris 30000] [--render]

Adapted from kael_tripo.py. The mesh is one figure (no turnaround to cut). Joints are Kael's scaled to her 1.31 m and
nudged to the measured figure; cloth is the green cloak (green in the texture) and the bow goes with the left hand.
Outputs: art/blender/sylra/sylra_tripo.blend and apps/web/public/assets/models/characters/sylra.glb (meshopt).
"""
import bpy, bmesh, sys, os, subprocess, math, numpy as np, mathutils
import legacy_gear, texture_grade

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
SRC = argv[0]
TRIS = int(argv[argv.index('--tris') + 1]) if '--tris' in argv else 30000
RENDER = '--render' in argv
GLB = os.path.join(ROOT, 'apps/web/public/assets/models/characters/sylra.glb')
TMP = os.path.join(ROOT, 'art/blender/sylra/.sylra_legacy_plain.glb')
HEIGHT = 1.31  # legacy figure height, so board scale and gear sockets stay put

BOW_X = .24  # bow verts start here (cloak edge is ~.2)
JFIX = {'ArmR': (-.19, .005, 1.01), 'ArmL': (.19, .005, 1.01)}  # shoulders sit ~3 cm higher than Kael's scaled ones (checked on a bone overlay)
K = HEIGHT / 1.5  # Kael's joint tables below are for his 1.5 m; her proportions are close, so they are scaled and then nudged
# Joints in Blender space (front faces -y, +x is her left).
J = {'Root': (0, 0, 0), 'Pelvis': (0, 0, .78), 'Spine': (0, 0, .86), 'Chest': (0, 0, 1.0),
     'Neck': (0, -.02, 1.22), 'Head': (0, -.03, 1.31), 'Hair': (0, .04, 1.40), 'Locks': (0, .06, 1.30),
     'Cape': (0, .14, 1.22), 'Hem': (0, .2, .8), 'Skirt': (0, 0, .70)}
for s, k in (('R', -1), ('L', 1)):
    J.update({'Clavicle' + s: (k * .05, 0, 1.16), 'Arm' + s: (k * .21, .01, 1.12), 'Forearm' + s: (k * .27, .03, .88),
              'Hand' + s: (k * .28, -.04, .73), 'Thigh' + s: (k * .09, 0, .75), 'Shin' + s: (k * .115, -.03, .42),
              'Foot' + s: (k * .125, .01, .08), 'Toes' + s: (k * .125, -.12, .03)})

# Weighting segments (a, b, radius). Bones absent here (weapons, fingers, hair, skirt) get no weights.
SEG = {'Pelvis': ((0, 0, .64), (0, 0, .80), .14), 'Spine': ((0, 0, .80), (0, 0, .98), .14),
       'Chest': ((0, 0, .98), (0, 0, 1.18), .15), 'Neck': ((0, -.02, 1.18), (0, -.03, 1.30), .06),
       'Head': ((0, -.03, 1.30), (0, -.02, 1.48), .1), 'Cape': ((0, .15, 1.2), (0, .18, .85), .2),
       'Hem': ((0, .18, .85), (0, .2, .25), .2)}
for s, k in (('R', -1), ('L', 1)):
    SEG.update({'Clavicle' + s: (J['Clavicle' + s], (k * .19, 0, 1.13), .06), 'Arm' + s: (J['Arm' + s], J['Forearm' + s], .06),
                'Forearm' + s: (J['Forearm' + s], J['Hand' + s], .05), 'Hand' + s: (J['Hand' + s], (k * .29, -.08, .62), .04),
                'Thigh' + s: (J['Thigh' + s], J['Shin' + s], .08), 'Shin' + s: (J['Shin' + s], J['Foot' + s], .06),
                'Foot' + s: (J['Foot' + s], (k * .125, -.1, .03), .05), 'Toes' + s: ((k * .125, -.1, .03), (k * .125, -.19, .02), .04)})
CAPE_BONES = {'Spine', 'Chest', 'Neck', 'Cape', 'Hem', 'ClavicleR', 'ClavicleL'}
J = {n: tuple(c * K for c in p) for n, p in J.items()}
SEG = {n: (tuple(c * K for c in a), tuple(c * K for c in b), r * K) for n, (a, b, r) in SEG.items()}
J.update(JFIX)


def legacy_rig():
    src = os.path.join(ROOT, 'apps/web/public/assets/models/characters/sylra.glb')
    legacy = os.path.join(ROOT, 'art/legacy/sylra-procedural.glb')
    if not os.path.exists(legacy):  # first run: keep the procedural figure for the gate record
        os.makedirs(os.path.dirname(legacy), exist_ok=True)
        with open(src, 'rb') as a, open(legacy, 'wb') as b: b.write(a.read())
    os.makedirs(os.path.dirname(TMP), exist_ok=True)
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
    feet = co[co[:, 2] < lo[2] + .06]  # the cloak and bow skew the bounding box: centre on the boots, heel at y = 0
    c = mathutils.Vector(((feet[:, 0].min() + feet[:, 0].max()) / 2, feet[:, 1].max(), lo[2]))
    for v in t.data.vertices: v.co = (v.co - c) * s
    m = t.modifiers.new('decimate', 'DECIMATE'); m.ratio = min(1, TRIS / len(t.data.polygons))
    bpy.ops.object.modifier_apply(modifier=m.name)
    t.name = t.data.name = 'sylra'
    return t


def fit(arm):
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    inv = arm.matrix_world.inverted()
    delta = {}
    for b in sorted(arm.data.edit_bones, key=lambda b: len(b.parent_recursive)):
        d = (inv @ mathutils.Vector(J[b.name]) - b.head) if b.name in J else delta.get(b.parent.name, mathutils.Vector())
        delta[b.name] = d.copy()
    for b in arm.data.edit_bones:
        b.head += delta[b.name]; b.tail += delta[b.name]
    bpy.ops.object.mode_set(mode='OBJECT')


def skin(t, arm):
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
    bow = (co[:, 0] > BOW_X) & ~cape  # the bow hangs off her left hand, beyond the cloak
    behind = (co[:, 1] > .04) & (co[:, 2] > .7) & ~cape  # quiver and hood sit behind the torso: arms swing beside it, never pull it
    D[np.ix_(behind, np.flatnonzero(limb))] = np.inf
    D[np.ix_(cape, [j for j, n in enumerate(names) if n not in CAPE_BONES])] = np.inf
    D[np.ix_(~cape, [j for j, n in enumerate(names) if n in ('Cape', 'Hem')])] = np.inf  # wide cloth bones
    D[np.ix_(bow, [j for j, n in enumerate(names) if n != 'HandL'])] = np.inf
    D[np.ix_(bow, [names.index('HandL')])] = 0  # the bow follows the hand however far it reaches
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
    # The bow is gear: the game attaches it, so it is cut from the mesh (her hand, z .5-.75, stays).
    bm.verts.ensure_lookup_table()
    cut = np.flatnonzero((co[:, 0] > BOW_X) & ((co[:, 2] < .5) | (co[:, 2] > .75)))  # by position: the geometric cloak rule files the bow under cloth
    bmesh.ops.delete(bm, geom=[bm.verts[i] for i in cut], context='VERTS')
    bm.to_mesh(t.data); bm.free()
    print('ARMCUT', len(bad), 'faces')
    t.parent = arm
    t.modifiers.new('armature', 'ARMATURE').object = arm
    print(f'SKIN {len(co)} verts, cape {cape.mean():.0%}, bow {bow.sum()}')


def textures(t):
    mat = t.data.materials[0]
    bsdf = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Specular IOR Level'].default_value = .5  # Tripo writes specular x2: plastic sheen
    # Trellis leaves metallic and roughness unset, which glTF reads as fully metallic and fully rough: black under the game's lighting.
    bsdf.inputs['Metallic'].default_value = 0; bsdf.inputs['Roughness'].default_value = .85
    mat.use_backface_culling = False  # the cloak is a single sheet
    for n in mat.node_tree.nodes:
        if n.type == 'TEX_IMAGE':
            img = n.image; size = 2048 if n.outputs[0].links[0].to_socket.name == 'Base Color' else 1024
            if img.size[0] > size: img.scale(size, size)
            if size == 2048:  # base colour: regrade toward the title painting
                px = np.empty(img.size[0] * img.size[1] * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(-1, 4)
                px[:, :3] = texture_grade.grade(px[:, :3], 'sylra'); img.pixels.foreach_set(px.ravel()); img.pack()
            print('TEX', img.name, tuple(img.size))
    mat.name = 'SylraTripo'


bpy.ops.wm.read_factory_settings(use_empty=True)
arm = legacy_rig()
HEADS = legacy_gear.rest_heads(arm)
t = figure()
textures(t)
fit(arm)
skin(t, arm)
legacy_gear.attach(GEAR, arm, HEADS, t)
print('TRIS', len(t.data.polygons))
os.makedirs(os.path.join(ROOT, 'art/blender/sylra'), exist_ok=True)
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'art/blender/sylra/sylra_tripo.blend'))
for o in bpy.context.scene.objects: o.select_set(o in (t, arm))
bpy.ops.export_scene.gltf(filepath=GLB, use_selection=True, export_format='GLB', export_image_format='WEBP',
                          export_animations=True, export_animation_mode='ACTIONS', export_skins=True,
                          export_yup=True, export_apply=False, export_extras=False)
subprocess.run(['node', os.path.join(ROOT, 'tools/compress-character.mjs'), GLB], check=True, shell=os.name == 'nt')

if RENDER:
    out = os.path.join(ROOT, 'docs/art/sylra/rig/'); os.makedirs(out, exist_ok=True)
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_EEVEE'; sc.render.resolution_x, sc.render.resolution_y = 700, 1000
    w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.45, .45, .45, 1); sc.world = w
    for i, (az, e) in enumerate(((25, 3.2), (200, 1.2))):
        L = bpy.data.objects.new(f'L{i}', bpy.data.lights.new(f'L{i}', 'SUN')); L.data.energy = e
        L.rotation_euler = (math.radians(50), 0, math.radians(az)); sc.collection.objects.link(L)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.75 * K
    sc.collection.objects.link(cam); sc.camera = cam
    sc.render.image_settings.file_format = 'JPEG'
    shots = [('rest-front', None, 0, (0, -1, 0)), ('rest-back', None, 0, (0, 1, 0)), ('rest-side', None, 0, (1, 0, 0)),
             ('pose-walk', 'walk', .3, (.6, -1, 0)), ('pose-melee', 'melee', .5, (.6, -1, 0)), ('pose-block', 'block', .5, (.6, -1, 0)),
             ('pose-cast', 'cast', .5, (.6, -1, 0)), ('pose-ranged', 'ranged', .5, (.6, -1, 0)), ('pose-victory', 'victory', .6, (.6, -1, 0))]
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
        d = mathutils.Vector(d).normalized(); cam.location = mathutils.Vector((0, 0, .78 * K)) + d * 5
        cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = out + name + '.jpg'; bpy.ops.render.render(write_still=True)
