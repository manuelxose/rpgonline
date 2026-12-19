"""Kael from Tripo 3D (image-to-3D of the approved Gate A turnaround) on the legacy rig and its 26 clips.

    pnpm blender art/scripts/kael_tripo.py -- <tripo.glb> [--tris 30000] [--render]

Tripo returned the whole turnaround as four separate figures; the front one (x < -0.243) is complete, shield
on the back included. It is cut out, scaled to the legacy height, decimated and skinned to the legacy skeleton.
Every legacy bone is a vertical stub with the same orientation, so moving bone heads onto the new joints keeps
the clips valid. Weights come from joint-to-joint segments; cape cloth (red in the texture) only follows the
torso and cape bones. The sheathed sword is cut out (it is gear).
Outputs: art/blender/kael/kael_tripo.blend and apps/web/public/assets/models/characters/kael.glb (meshopt).
"""
import bpy, bmesh, sys, os, subprocess, math, numpy as np, mathutils
import legacy_gear, texture_grade

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
SRC = argv[0]
TRIS = int(argv[argv.index('--tris') + 1]) if '--tris' in argv else 30000
RENDER = '--render' in argv
GLB = os.path.join(ROOT, 'apps/web/public/assets/models/characters/kael.glb')
TMP = os.path.join(ROOT, 'art/blender/kael/.kael_legacy_plain.glb')
HEIGHT = 1.5  # legacy figure height, so board scale and gear sockets stay put

# Joints in Blender space (front faces -y, +x is his left), measured on the cut figure at HEIGHT.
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


def legacy_rig():
    src = os.path.join(ROOT, 'apps/web/public/assets/models/characters/kael.glb')
    legacy = os.path.join(ROOT, 'art/legacy/kael-procedural.glb')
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
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.x > -0.243], context='VERTS')
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)  # import splits UV seams; UVs live on loops
    bm.to_mesh(t.data); bm.free()
    co = np.array([v.co for v in t.data.vertices]); lo, hi = co.min(0), co.max(0)
    assert hi[0] - lo[0] < .6 * (hi[2] - lo[2]), 'cut kept more than one figure'
    s = HEIGHT / (hi[2] - lo[2]); c = mathutils.Vector(((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]))
    for v in t.data.vertices: v.co = (v.co - c) * s
    drop_sword(t)
    m = t.modifiers.new('decimate', 'DECIMATE'); m.ratio = min(1, TRIS / len(t.data.polygons))
    bpy.ops.object.modifier_apply(modifier=m.name)
    t.name = t.data.name = 'kael'
    return t


def drop_sword(t):
    """The sword is gear the game attaches itself: cut the sheathed one, which stands proud (-y) of the tabard."""
    co = np.array([v.co for v in t.data.vertices]); xz = co[:, [0, 2]]; y, z = co[:, 1], co[:, 2]
    def near(a, b, r):
        a, b = np.array(a), np.array(b); ab = b - a; u = np.clip(((xz - a) @ ab) / (ab @ ab), 0, 1)
        return np.linalg.norm(xz - (a + u[:, None] * ab), axis=1) < r
    front = np.where(z < .43, y < -.02, np.where(z < .86, y < -.075, y < -.118))
    cut = (near((.13, .98), (.23, .27), .032) | near((.095, .83), (.205, .85), .02)) & front & (z > .25) & (z < .97)
    bm = bmesh.new(); bm.from_mesh(t.data); bm.verts.ensure_lookup_table()
    before = {e for e in bm.edges if len(e.link_faces) == 1}
    bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.flatnonzero(cut)], context='VERTS')
    # close what the cut opened (not the holes Tripo left elsewhere)
    fill = bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if len(e.link_faces) == 1 and e not in before], sides=0)['faces']
    uv = bm.loops.layers.uv.active
    for f in fill:  # borrow each corner's UV from the surrounding cloth or plate
        for l in f.loops:
            other = next((o for o in l.vert.link_loops if o.face not in fill), None)
            if other: l[uv].uv = other[uv].uv
    bmesh.ops.triangulate(bm, faces=fill)
    print('FILLED', len(fill)); bm.to_mesh(t.data); bm.free()
    print('SWORD removed', int(cut.sum()))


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


def cape_mask(t):
    """Red cloth in the base colour texture."""
    mat = t.data.materials[0]
    img = next(n for n in mat.node_tree.nodes if n.type == 'TEX_IMAGE' and n.outputs[0].links and
               n.outputs[0].links[0].to_socket.name == 'Base Color').image
    w, h = img.size
    px = np.empty(w * h * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(h, w, 4)
    uv = np.empty(len(t.data.loops) * 2); t.data.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    vi = np.empty(len(t.data.loops), int); t.data.loops.foreach_get('vertex_index', vi)
    vuv = np.zeros((len(t.data.vertices), 2)); vuv[vi] = uv
    rgb = px[np.clip((vuv[:, 1] * h).astype(int), 0, h - 1), np.clip((vuv[:, 0] * w).astype(int), 0, w - 1), :3]
    r, g, b = rgb.T
    m = ((r > 1.75 * g) & (r > 1.8 * b) & (r > .06)).astype(float)  # cape r/g ~2.2, rusty steel and leather ~1.3
    e = np.empty(len(t.data.edges) * 2, int); t.data.edges.foreach_get('vertices', e); e = e.reshape(-1, 2)
    deg = np.bincount(e.ravel(), minlength=len(m)) + 1
    for _ in range(4):  # neighbour vote removes speckle at chart borders
        acc = m.copy(); np.add.at(acc, e[:, 0], m[e[:, 1]]); np.add.at(acc, e[:, 1], m[e[:, 0]]); m = acc / deg
    return m


def split_cape(t, m):
    """Tripo fuses the cape to the gauntlets: cut cloth from armour beside the arms so each follows its own bones."""
    bm = bmesh.new(); bm.from_mesh(t.data); bm.faces.ensure_lookup_table()
    fc = {f: np.mean([m[v.index] for v in f.verts]) > .5 for f in bm.faces}
    cut = [e for e in bm.edges if len(e.link_faces) == 2 and fc[e.link_faces[0]] != fc[e.link_faces[1]]
           and abs((e.verts[0].co.x + e.verts[1].co.x) / 2) > .19 and e.verts[0].co.z < 1.12]
    bmesh.ops.split_edges(bm, edges=cut)
    cape = np.array([np.mean([fc[f] for f in v.link_faces]) > .5 if v.link_faces else False for v in bm.verts])
    bm.to_mesh(t.data); bm.free()
    print('CUT', len(cut), 'edges')
    return cape


def skin(t, arm):
    cape = split_cape(t, cape_mask(t))
    co = np.empty(len(t.data.vertices) * 3); t.data.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    names = list(SEG)
    D = np.empty((len(co), len(names)))
    for j, n in enumerate(names):
        a, b, r = SEG[n]; a, b = np.array(a, float), np.array(b, float)
        ab = b - a; u = np.clip(((co - a) @ ab) / (ab @ ab), 0, 1)
        D[:, j] = np.linalg.norm(co - (a + u[:, None] * ab), axis=1) / r
    limb = np.array([n[:-1] in ('Arm', 'Forearm', 'Hand') for n in names])
    D[:, limb] = np.where(D[:, limb] > 2, np.inf, D[:, limb])  # cloth lining beside a limb stays with the torso
    side = np.array([1 if n.endswith('L') else -1 if n.endswith('R') else 0 for n in names])
    x = co[:, 0][:, None]
    D[(side[None] < 0) & (x > .03)] = np.inf
    D[(side[None] > 0) & (x < -.03)] = np.inf
    D[np.ix_(cape, [j for j, n in enumerate(names) if n not in CAPE_BONES])] = np.inf
    D[np.ix_(~cape, [j for j, n in enumerate(names) if n in ('Cape', 'Hem')])] = np.inf  # wide cloth bones
    W = 1 / (D + .25) ** 6
    top = np.argsort(-W, axis=1)[:, :3]
    keep = np.zeros_like(W, bool); np.put_along_axis(keep, top, True, axis=1)
    W = np.where(keep, W, 0); W /= W.sum(1, keepdims=True)
    assert np.isfinite(W).all()
    for j, n in enumerate(names):
        g = t.vertex_groups.new(name=n)
        for w in np.unique(np.round(W[:, j], 3)):
            if w <= 0: continue
            g.add(np.flatnonzero(np.round(W[:, j], 3) == w).tolist(), float(w), 'REPLACE')
    # Below the armpit, faces joining a torso-led vertex to an arm-led one are fused lining: cut them apart.
    torso = np.isin(np.argmax(W, 1), [j for j, n in enumerate(names) if not limb[j]])
    bm = bmesh.new(); bm.from_mesh(t.data)
    cut = [e for e in bm.edges if torso[e.verts[0].index] != torso[e.verts[1].index]
           and abs(e.verts[0].co.x + e.verts[1].co.x) / 2 > .23 and e.verts[0].co.z < 1.0]
    bmesh.ops.split_edges(bm, edges=cut)  # the deform layer is copied to the new vertices
    bm.to_mesh(t.data); bm.free()
    print('ARMCUT', len(cut))
    t.parent = arm
    t.modifiers.new('armature', 'ARMATURE').object = arm
    print(f'SKIN {len(co)} verts, cape {cape.mean():.0%}')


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
                px[:, :3] = texture_grade.grade(px[:, :3], 'kael'); img.pixels.foreach_set(px.ravel()); img.pack()
            print('TEX', img.name, tuple(img.size))
    mat.name = 'KaelTripo'


bpy.ops.wm.read_factory_settings(use_empty=True)
arm = legacy_rig()
HEADS = legacy_gear.rest_heads(arm)
t = figure()
textures(t)
fit(arm)
skin(t, arm)
legacy_gear.attach(GEAR, arm, HEADS, t)
print('TRIS', len(t.data.polygons))
os.makedirs(os.path.join(ROOT, 'art/blender/kael'), exist_ok=True)
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'art/blender/kael/kael_tripo.blend'))
for o in bpy.context.scene.objects: o.select_set(o in (t, arm))
bpy.ops.export_scene.gltf(filepath=GLB, use_selection=True, export_format='GLB', export_image_format='WEBP',
                          export_animations=True, export_animation_mode='ACTIONS', export_optimize_animation_size=False,
                          export_force_sampling=True, export_frame_step=1, export_skins=True,
                          export_yup=True, export_apply=False, export_extras=False)
import shutil; shutil.copy(GLB, os.path.join(ROOT, 'art/blender/kael/.precompress.glb'))
subprocess.run(['node', os.path.join(ROOT, 'tools/compress-character.mjs'), GLB], check=True, shell=os.name == 'nt')

if RENDER:
    out = os.path.join(ROOT, 'docs/art/kael/tripo/')
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_EEVEE'; sc.render.resolution_x, sc.render.resolution_y = 700, 1000
    w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.45, .45, .45, 1); sc.world = w
    for i, (az, e) in enumerate(((25, 3.2), (200, 1.2))):
        L = bpy.data.objects.new(f'L{i}', bpy.data.lights.new(f'L{i}', 'SUN')); L.data.energy = e
        L.rotation_euler = (math.radians(50), 0, math.radians(az)); sc.collection.objects.link(L)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.75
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
        d = mathutils.Vector(d).normalized(); cam.location = mathutils.Vector((0, 0, .78)) + d * 5
        cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = out + name + '.jpg'; bpy.ops.render.render(write_still=True)
