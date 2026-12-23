"""Anatomical bases: a MPFB human (mesh and targets CC0) shaped, posed with hanging arms and closed fists, and handed to the sculptor as a closed mesh with its joints.

base('brute', height, macros, targets, scale={bone: (width, length)}) → (vertices, triangles, joints), game axes. Kept in test-results/bestiary/base; delete the file to rebuild.
"""
import hashlib, json, math, os
import bpy, bmesh, addon_utils
import numpy as np
from mathutils import Matrix, Vector

CACHE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..', 'test-results', 'bestiary', 'base'))
BONE = dict(Pelvis='pelvis', Spine='spine_01', Chest='spine_02', Neck='neck_01', Head='head', Clavicle='clavicle_', Arm='upperarm_', Forearm='lowerarm_', Hand='hand_', Thigh='thigh_', Shin='calf_', Foot='foot_', Toes='ball_')
MACROS = dict(gender=1., age=.6, muscle=.7, weight=.5, proportions=.6, height=.5, cupsize=.5, firmness=.5, race=dict(caucasian=.9, asian=.05, african=.05))


def base(name, height, macros=None, targets=None, scale=None, open_arms=14, elbow=14, curl=1., grip=(70, 88, 52)):
    """scale: {rig bone without side: (width, length)}; curl 1 is a closed fist, 0 an open hand (a number or one per side, left first)."""
    key = hashlib.sha1(json.dumps([height, macros, targets, scale, open_arms, elbow, curl, grip, 5], sort_keys=True).encode()).hexdigest()[:10]; path = os.path.join(CACHE, f'{name}-{key}.npz')
    if os.path.exists(path): d = np.load(path); return d['p'], d['t'], {k: d['j'][i] for i, k in enumerate(d['names'])}
    addon_utils.enable('bl_ext.blender_org.mpfb', default_set=True)
    from bl_ext.blender_org.mpfb.services.humanservice import HumanService
    from bl_ext.blender_org.mpfb.services.targetservice import TargetService
    human = HumanService.create_human(macro_detail_dict={**MACROS, **(macros or {})})
    full = {}
    for k, v in (targets or {}).items():
        for t in ([f'l-{k[2:]}', f'r-{k[2:]}'] if k.startswith('*-') else [k]): full[t] = v
    if full: TargetService.bulk_load_targets(human, [dict(target=k, value=v) for k, v in full.items()])
    HumanService.add_builtin_rig(human, 'game_engine'); rig = human.parent or next(o for o in bpy.data.objects if o.type == 'ARMATURE'); pb = rig.pose.bones; up = bpy.context.view_layer.update
    for b in rig.data.bones: b.inherit_scale = 'NONE'
    def spin(b, R): up(); h = b.head.copy(); b.matrix = Matrix.Translation(h) @ R.to_4x4() @ Matrix.Translation(-h) @ b.matrix; up()
    def aim(b, d, amount=1.): up(); a = (b.tail - b.head).normalized(); q = a.rotation_difference(Vector(d).normalized()); spin(b, Matrix.Rotation(q.angle * amount, 3, q.axis))
    for i, (s, k) in enumerate((('l', 1), ('r', -1))):
        c = curl[i] if isinstance(curl, (list, tuple)) else curl; a, e = math.radians(open_arms), math.radians(open_arms - elbow * .4)
        aim(pb['upperarm_' + s], (k * math.sin(a), .03, -math.cos(a))); aim(pb['lowerarm_' + s], (k * math.sin(e), -math.sin(math.radians(elbow)), -math.cos(e))); arm = pb['lowerarm_' + s]; hand = pb['hand_' + s]; aim(hand, (k * .05, -.12, -1))
        across = lambda: pb['index_01_' + s].head - pb['pinky_01_' + s].head
        for b, w in ((arm, .5), (hand, 1.)):  # palms in: the knuckles line up fore and aft
            ax = (hand.tail - hand.head).normalized(); v = across(); v = (v - ax * v.dot(ax)).normalized(); f = Vector((0, -1, 0)); f = (f - ax * f.dot(ax)).normalized(); ang = math.atan2(v.cross(f).dot(ax), v.dot(f)); spin(b, Matrix.Rotation(ang * w, 3, ax))
        ax = across().normalized()
        for f in ('index', 'middle', 'ring', 'pinky'):
            for j, deg in enumerate(grip): spin(pb[f'{f}_0{j + 1}_{s}'], Matrix.Rotation(math.radians(deg * c + 8 * (1 - c)) * -k, 3, ax))
        for j, (deg, turn) in enumerate(((22, 30), (30, 8), (34, 0))): spin(pb[f'thumb_0{j + 1}_{s}'], Matrix.Rotation(math.radians(deg * c) * -k, 3, ax) @ Matrix.Rotation(math.radians(turn * c) * -k, 3, 'Z'))
    for b, (w, l) in (scale or {}).items():
        for n in ([b + 'l', b + 'r'] if b.endswith('_') else [b]): pb[n].scale = (w, l, w)
    for m in human.modifiers: m.show_viewport = m.type != 'MASK'  # the helpers mark the eyes and the mouth
    up(); dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(human.evaluated_get(dg)); bm = bmesh.new(); bm.from_mesh(me); bm.transform(human.matrix_world)
    body = human.vertex_groups['body'].index; layer = bm.verts.layers.deform.active; marks = {}
    for n, g in (('eyeL', 'joint-l-eye'), ('eyeR', 'joint-r-eye'), ('mouth', 'joint-mouth'), ('jaw', 'joint-jaw'), ('crown', 'joint-head-2')):
        if g in human.vertex_groups: i = human.vertex_groups[g].index; marks[n] = np.mean([v.co for v in bm.verts if i in v[layer]], 0)
        else: print('  no', g, [x.name for x in human.vertex_groups if 'joint' in x.name][:60])
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if body not in v[layer]], context='VERTS')
    gaps = [e for e in bm.edges if e.is_boundary]; bmesh.ops.holes_fill(bm, edges=gaps, sides=0); bmesh.ops.triangulate(bm, faces=bm.faces); left = sum(e.is_boundary for e in bm.edges); bm.verts.index_update()
    p = np.array([v.co for v in bm.verts]); t = np.array([[v.index for v in f.verts] for f in bm.faces]); bm.free(); j = marks
    for b, n in BONE.items():
        for s in ('LR' if n.endswith('_') else ' '): j[(b + s).strip()] = np.array(rig.matrix_world @ pb[n + s.lower() if s != ' ' else n].head)
    for s in 'LR': f = [np.array(rig.matrix_world @ pb[f'{x}_0{k}_{s.lower()}'].head) for x in ('index', 'middle', 'ring', 'pinky') for k in (1, 3)]; j['Weapon' + s] = np.mean(f, 0)
    lo, hi = p[:, 2].min(), p[:, 2].max(); k = height / (hi - lo); mid = p[:, 1].mean() * 0; fix = lambda q: np.stack([q[..., 0] * k, (q[..., 2] - lo) * k, -(q[..., 1] - mid) * k], -1); p = fix(p); j = {a: fix(b) for a, b in j.items()}
    for o in [human, rig]: bpy.data.objects.remove(o, do_unlink=True)
    os.makedirs(CACHE, exist_ok=True); names = list(j); np.savez_compressed(path, p=p, t=t, j=np.array([j[n] for n in names]), names=names); print(f'  base {name}: {len(p)} vertices, {len(gaps)} open edges closed, {left} left'); return p, t, j


def joints(j, **over):
    """The rig's joints completed for the game skeleton, made symmetric and moved so the hips stand over the origin."""
    j = {k: np.array(v, float) for k, v in j.items()}
    for k in [k for k in j if k[-1] == 'L']: m = (j[k] + j[k[:-1] + 'R'] * (-1, 1, 1)) / 2; j[k], j[k[:-1] + 'R'] = m, m * (-1, 1, 1)
    for k in ('Pelvis', 'Spine', 'Chest', 'Neck', 'Head'): j[k][0] = 0
    j['Pelvis'] = j['Pelvis'] * 0 + (0, j['ThighL'][1] + .02, j['ThighL'][2]); h = j['Head'][1]; c, n = j['Chest'], j['Neck']
    j.update(Root=np.zeros(3), Skirt=j['Pelvis'] + (0, 0, 0), Cape=n + (0, -.03 * h, -.07 * h), Hem=np.array([0, j['ThighL'][1] * .95, n[2] - .1 * h]), Jaw=j['Head'] + (0, .01 * h, .01 * h)); j.update({k: np.array(v, float) for k, v in over.items()}); return j


# How thick the flesh around each bone is, in heights of the figure: only decides which bone a point follows.
GIRTH = dict(Pelvis=.075, Spine=.075, Chest=.080, Neck=.032, Clavicle=.03, Arm=.033, Forearm=.026, Hand=.028, Thigh=.052, Shin=.034, Foot=.024, Toes=.02)
def bones(j, h, wide=1.):
    """Capsules around the bones, for the skin weights of a body."""
    from sculpt import limb, ball
    end = dict(Pelvis='Spine', Spine='Chest', Chest='Neck', Neck='Head', Arm='Forearm', Forearm='Hand', Hand='Weapon', Thigh='Shin', Shin='Foot', Foot='Toes'); out = []
    for b, g in GIRTH.items():
        for s in ('LR' if b + 'L' in j else ' '):
            n = (b + s).strip(); a = j[n]; r = g * h * wide
            if b in ('Pelvis', 'Chest'): e = j[end[b]]; x = np.array([(.05 if b == 'Pelvis' else .030) * h * wide, 0, 0]); out += [(limb(a - x, a + x, r), n), (limb(a, e - (0, .02 * h, 0) if b == 'Chest' else e, r * .8), n)]
            elif b in end: e = j[(end[b] + s).strip()]; out.append((limb(a, e, r), n))
            elif b == 'Clavicle': out.append((limb(a, a * .45 + j['Arm' + s] * .55, r), n))
            else: out.append((limb(a, a + (0, 0, .05 * h), r), n))
    out.append((ball(j['Head'] + (0, .055 * h, .01 * h), (.05 * h, .07 * h, .06 * h)), 'Head')); return out
