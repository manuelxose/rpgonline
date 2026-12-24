"""The people of Saradyn, stage 1: anatomical MPFB bodies (mesh, skins, brows and eyes CC0) with a face of their own.

    pnpm blender art/scripts/folk_body.py <acolyte|a|b|c>[,…]

Leaves <who>_body.npz (vertices, faces, UVs and bone weights of body, eyes, brows, lashes and the offset layer clothes are cut from, in
MPFB's rest pose) and <who>_joints.json in FOLK_TMP. The rest happens outside Blender: folk_dress.py poses and dresses them.
"""
import bpy, bmesh, sys, os, json, math, numpy as np, addon_utils
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
TMP = os.environ.get('FOLK_TMP') or os.path.join(os.environ.get('TEMP', '/tmp'), 'folk'); os.makedirs(TMP, exist_ok=True)

both = lambda **k: {f'{s}-{n.replace("_", "-")}': v for n, v in k.items() for s in 'lr'}
face = lambda race='caucasian', **k: {(race, n.replace('_', '-')): v for n, v in k.items()}
WHO = {
    # about twenty, thin, has not slept: inner brows up, eyes wide
    'acolyte': dict(macros=dict(gender=1., age=.475, muscle=.42, weight=.36, proportions=.62, height=.46), race=(1, 0, 0), skin='young_caucasian_male', eyes='brown', brows=('eyebrow012', (.045, .028, .018)), lashes='eyelashes02',
                    targets={'head-oval': .5, 'head-fat-decr': .45, 'nose-scale-horiz-decr': .25, 'nose-hump-incr': .3, 'nose-scale-vert-incr': .15, 'chin-width-decr': .25, 'chin-prominent-decr': .15, 'mouth-scale-horiz-decr': .15, 'mouth-lowerlip-volume-incr': .25,
                             'neck-scale-horiz-decr': .3, 'asym-nose-1-l': .25, 'asym-mouth-2-r': .3, 'asym-brown-1-l': .3, 'asym-jaw-1-r': .25, **both(ear_wing_incr=.35, cheek_volume_decr=.35, cheek_bones_incr=.3, eye_scale_incr=.22, eye_bag_incr=.25)},
                    mood=face(eyebrows_left_inner_up=1.1, eyebrows_right_inner_up=.9, eyebrows_left_down=.3, eyebrows_right_down=.2, eye_left_opened_up=.3, eye_right_opened_up=.25, mouth_compression=.15, mouth_depression=.45, mouth_part_later=.2)),
    # a stout elder, grey beard, clenched against the pain
    'a': dict(macros=dict(gender=1., age=.83, muscle=.52, weight=.74, proportions=.45, height=.5), race=(1, 0, 0), skin='old_caucasian_male', eyes='lightblue', brows=('eyebrow009', (.32, .29, .26)), lashes='eyelashes01',
              targets={'head-square': .4, 'nose-volume-incr': .45, 'nose-hump-incr': .4, 'nose-point-down': .35, 'nose-width2-incr': .3, 'chin-width-incr': .3, 'forehead-scale-vert-incr': .2, 'neck-double-incr': .25, 'asym-nose-2-r': .4, 'asym-eye-3-l': .3, 'asym-mouth-1-l': .3,
                       **both(ear_scale_incr=.3, ear_lobe_incr=.4, eye_bag_incr=.7, eye_eyefold_down=.4, cheek_volume_incr=.2)},
              mood=face(eyebrows_left_down=.7, eyebrows_right_down=.75, eyebrows_left_inner_up=.35, eyebrows_right_inner_up=.35, eye_left_closure=.35, eye_right_closure=.42, nose_compression=.35, mouth_retraction=.35, mouth_part_later=.2, mouth_open=.03)),
    # a young sister, half asleep with fever
    'b': dict(macros=dict(gender=0., age=.52, muscle=.4, weight=.45, proportions=.66, height=.5, cupsize=.4, firmness=.55), race=(1, 0, 0), skin='young_caucasian_female', eyes='green', brows=('eyebrow004', (.16, .07, .03)), lashes='eyelashes02',
              targets={'head-oval': .35, 'nose-point-up': .2, 'nose-scale-horiz-decr': .15, 'nose-hump-incr': .15, 'mouth-lowerlip-volume-incr': .3, 'mouth-upperlip-volume-incr': .15, 'chin-prominent-decr': .1, 'asym-nose-3-l': .25, 'asym-mouth-2-l': .3, 'asym-brown-2-r': .3,
                       **both(cheek_bones_incr=.45, eye_scale_incr=.1, eye_bag_incr=.25)},
              mood=face(eye_left_closure=.6, eye_right_closure=.66, eyebrows_left_inner_up=.6, eyebrows_right_inner_up=.6, mouth_part_later=.25, mouth_open=.02, mouth_depression=.25)),
    # a warden of the order in his forties, broad, head bandaged, bearing it
    'c': dict(macros=dict(gender=1., age=.64, muscle=.74, weight=.6, proportions=.6, height=.5), race=(.05, 0, .95), skin='middleage_african_male', eyes='brown', brows=('eyebrow008', (.02, .015, .012)), lashes='eyelashes01',
              targets={'head-rectangular': .4, 'chin-width-incr': .25, 'chin-prominent-incr': .25, 'nose-hump-incr': .2, 'neck-scale-horiz-incr': .2, 'asym-nose-1-r': .3, 'asym-eye-2-l': .25, 'asym-mouth-1-r': .25, **both(cheek_bones_incr=.45, eye_bag_incr=.45, eye_scale_decr=.12)},
              mood=face('african', eyebrows_left_down=.5, eyebrows_right_down=.35, eyebrows_left_inner_up=.35, eyebrows_right_inner_up=.45, eye_left_slit=.45, eye_right_slit=.35, mouth_compression=.35, mouth_depression=.3)),
}
KEEP = ('body', 'helper-tights', 'helper-skirt')
SIDES = (('l', 1), ('r', -1))


def mpfb():
    addon_utils.enable('bl_ext.blender_org.mpfb', default_set=True)
    from bl_ext.blender_org.mpfb.services.humanservice import HumanService
    from bl_ext.blender_org.mpfb.services.targetservice import TargetService
    from bl_ext.blender_org.mpfb.services.locationservice import LocationService
    return HumanService, TargetService, LocationService


def build(who):
    HumanService, TargetService, LocationService = mpfb(); W = WHO[who]; data = LocationService.get_user_data
    c, a, n = W['race']; human = HumanService.create_human(macro_detail_dict={'cupsize': .5, 'firmness': .5, **W['macros'], 'race': {'caucasian': float(c), 'asian': float(a), 'african': float(n)}}); human.name = who
    TargetService.bulk_load_targets(human, [{'target': k, 'value': v} for k, v in W['targets'].items()])
    base = os.path.join(LocationService.get_mpfb_data('targets'), 'expression', 'units')
    for (race, k), v in W['mood'].items(): TargetService.load_target(human, os.path.join(base, race, k + '.target.gz'), weight=v, name=f'{race[:3]}-{k}')
    HumanService.add_builtin_rig(human, 'game_engine'); rig = human.parent
    J = {b.name: [*(rig.matrix_world @ b.head_local)] for b in rig.data.bones}; J.update({b.name + '_tail': [*(rig.matrix_world @ b.tail_local)] for b in rig.data.bones})
    add = lambda kind, name: HumanService.add_mhclo_asset(os.path.join(data(kind), name, name + '.mhclo'), human, asset_type=kind.capitalize(), subdiv_levels=0, material_type='NONE')
    more = {'eyes': add('eyes', 'high-poly'), 'brows': add('eyebrows', W['brows'][0]), 'lashes': add('eyelashes', W['lashes'])}
    for m in list(human.modifiers):
        if m.type == 'MASK': human.modifiers.remove(m)
    dg = bpy.context.evaluated_depsgraph_get(); out = {}
    for name, o in {'body': human, **more}.items():
        for m in o.modifiers:
            if m.type in ('ARMATURE', 'SUBSURF'): m.show_viewport = False
        bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); me.transform(o.matrix_world); me.materials.clear()
        k = bpy.data.objects.new(f'{who}_{name}', me); bpy.context.scene.collection.objects.link(k); out[name] = k
        for g in o.vertex_groups: k.vertex_groups.new(name=g.name)
        me.shade_smooth()
    G = {g.index: g.name for g in out['body'].vertex_groups}; ids = {k: [] for k in KEEP}
    for v in out['body'].data.vertices:
        for g in v.groups:
            if g.weight > 0 and G[g.group] in ids: ids[G[g.group]].append(v.index)
    for o in [*more.values(), human, rig]: bpy.data.objects.remove(o)
    parts = {'body': 'body', 'helper-tights': 'tights', 'helper-skirt': 'skirt'}; src = out.pop('body')
    for k, name in parts.items():
        o = src.copy(); o.data = src.data.copy(); o.name = f'{who}_{name}'; bpy.context.scene.collection.objects.link(o); keep = np.zeros(len(o.data.vertices), bool); keep[ids[k]] = True
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not keep[v.index]], context='VERTS'); bm.to_mesh(o.data); bm.free(); out[name] = o
        for g in list(o.vertex_groups):
            if g.name not in J: o.vertex_groups.remove(g)
    bpy.data.objects.remove(src)
    skin = os.path.join(data('skins'), W['skin']); W_ = dict(skin=next(os.path.join(skin, f) for f in os.listdir(skin) if f.endswith('.png')), eyes=os.path.join(data('eyes'), 'materials', W['eyes'] + '_eye.png'),
              brows=next(os.path.join(data('eyebrows'), W['brows'][0], f) for f in os.listdir(os.path.join(data('eyebrows'), W['brows'][0])) if f.endswith('.png')), lashes=next(os.path.join(data('eyelashes'), W['lashes'], f) for f in os.listdir(os.path.join(data('eyelashes'), W['lashes'])) if f.endswith('.png')))
    co = np.array([v.co for v in out['body'].data.vertices]); J['height'] = float(co[:, 2].max()); J['floor'] = float(co[:, 2].min())
    print('BODY', who, 'height', round(J['height'], 3), {k: (len(o.data.vertices), len(o.data.polygons)) for k, o in out.items()})
    json.dump({'joints': J, 'images': W_}, open(os.path.join(TMP, who + '_joints.json'), 'w'), indent=1)
    return out, J, W_


def dump(out, who, J):
    D = {}
    for k, o in out.items():
        m = o.data; co = np.empty(len(m.vertices) * 3); m.vertices.foreach_get('co', co); size = np.empty(len(m.polygons), int); m.polygons.foreach_get('loop_total', size); loop = np.empty(len(m.loops), int); m.loops.foreach_get('vertex_index', loop); uv = np.zeros(len(m.loops) * 2)
        if m.uv_layers: m.uv_layers[0].data.foreach_get('uv', uv)
        names = [g.name for g in o.vertex_groups if g.name in J]; ix = {g.index: names.index(g.name) for g in o.vertex_groups if g.name in names}; W = np.zeros((len(m.vertices), len(names)), np.float32)
        for v in m.vertices:
            for g in v.groups:
                if g.group in ix: W[v.index, ix[g.group]] = g.weight
        D.update({k + '_co': co.reshape(-1, 3), k + '_size': size, k + '_loop': loop, k + '_uv': uv.reshape(-1, 2), k + '_W': W, k + '_names': np.array(names)})
    np.savez_compressed(os.path.join(TMP, who + '_body.npz'), **D)


def picture(path, name, tint=None, alpha=False, rough=.6, dim=1.):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; p = t.nodes['Principled BSDF']; p.inputs['Roughness'].default_value = rough; i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(path, check_existing=True); c = i.outputs[0]
    if tint:  # the asset's strands, in this person's colour
        b = t.nodes.new('ShaderNodeRGBToBW'); t.links.new(c, b.inputs[0]); r = t.nodes.new('ShaderNodeMapRange'); t.links.new(b.outputs[0], r.inputs[0]); r.inputs[2].default_value = .35; r.inputs[4].default_value = 2.6; r.inputs[3].default_value = .25; x = t.nodes.new('ShaderNodeVectorMath'); x.operation = 'SCALE'; x.inputs[0].default_value = tint; t.links.new(r.outputs[0], x.inputs['Scale']); c = x.outputs[0]
    t.links.new(c, p.inputs['Base Color'])
    if alpha: t.links.new(i.outputs[1], p.inputs['Alpha'])
    return m


def quick(out, who, im):
    W = WHO[who]; put = lambda k, m: (out[k].data.materials.clear(), out[k].data.materials.append(m)) if k in out else None
    put('body', picture(im['skin'], who + 'Skin', rough=.5)); put('eyes', picture(im['eyes'], who + 'Eyes', rough=.12, alpha=True)); put('brows', picture(im['brows'], who + 'Brows', W['brows'][1], True)); put('lashes', picture(im['lashes'], who + 'Lashes', (.02, .015, .012), True))


def studio(res=(620, 960), sky=(.32, .33, .36), sun=3.2):
    s = bpy.context.scene; w = s.world or bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (*sky, 1)
    s.render.engine = 'BLENDER_EEVEE'; s.eevee.taa_render_samples = 16; s.render.resolution_x, s.render.resolution_y = res; s.render.image_settings.file_format = 'JPEG'; s.view_settings.view_transform = 'AgX'
    cam = bpy.data.objects.get('cam') or bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); L = bpy.data.objects.get('sun') or bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); L.data.energy = sun; L.data.angle = .15
    for o in (cam, L):
        if o.name not in s.collection.objects: s.collection.objects.link(o)
    s.camera = cam; return cam, L


def shots(path, spec, res=(620, 960), lift=.12):
    """spec: (yaw, centre, height of the view[, elevation]) per view, all in one sheet. Yaw 0 is the front, 90 the figure's left."""
    cam, sun = studio(res); cam.data.type = 'ORTHO'; row = []
    for i, (yaw, at, size, *el) in enumerate(spec):
        r = math.radians(yaw); e = math.radians(el[0]) if el else lift; d = Vector((math.sin(r) * math.cos(e), -math.cos(r) * math.cos(e), math.sin(e))) * 4; cam.location = d + Vector(at); cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); cam.data.ortho_scale = size * max(1, res[0] / res[1]); sun.rotation_euler = (math.radians(48), 0, r + math.radians(38))
        p = os.path.join(TMP, f'_{i}.jpg'); bpy.context.scene.render.filepath = p; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(p); a = np.empty(res[0] * res[1] * 4, np.float32); im.pixels.foreach_get(a); row.append(a.reshape(res[1], res[0], 4)); bpy.data.images.remove(im); os.remove(p)
    A = np.concatenate(row, 1); im = bpy.data.images.new('sheet', A.shape[1], A.shape[0]); im.pixels.foreach_set(A.reshape(-1)); im.filepath_raw = path; im.file_format = 'JPEG'; im.save(quality=86); bpy.data.images.remove(im)


if __name__ == '__main__':
    for who in sys.argv[1].split(','):
        bpy.ops.wm.read_factory_settings(use_empty=True); out, J, im = build(who); dump(out, who, J); quick(out, who, im)
        for k in ('tights', 'skirt'): out[k].hide_render = True
        h = J['head']; eye = (0, h[1] - .02, h[2] + .075)
        shots(os.path.join(TMP, f'{who}_face.jpg'), [(0, eye, .34), (35, eye, .34), (90, eye, .34)], (480, 560), .04)
