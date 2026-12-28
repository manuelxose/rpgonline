"""Shared clip library of the heroes: one skeleton, clips by weapon and by gesture. The movements are written in hero_moves.py
(on clip_motion.py); this file turns them into what the game loads.

    python art/scripts/hero_clips.py                               # clips GLB and clips.ts; needs only numpy (about a minute)
    pnpm blender art/scripts/hero_clips.py                         # the same, and art/blender/heroes/hero_clips.blend to look at them
    pnpm blender art/scripts/hero_clips.py -- --sheet <hero> <clip,clip…|all> [--weapon <item>]   # contact sheets, no export

The library is written straight from the solved poses, on the very skeleton they were solved on (clip_rig.OFF, every bone at rest along the
axes of the world): the browser fits each clip to each hero's own limbs (render/art/refit.ts).
"""
import json, multiprocessing, os, struct, subprocess, sys, numpy as np
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from clip_rig import OFF, PARENT, V, quat
from hero_moves import CLIPS, FAST, baked, frames, reach, trail
try: import bpy
except ImportError: bpy = None

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
CHARACTERS = os.path.join(ROOT, 'apps/web/public/assets/models/characters')
# what clip_rig does not need to solve a pose: hands' sockets, toes, the string of the bow, and the cloth and hair that trail
BONES = {**PARENT, 'Nock': 'WeaponL', 'Arrow': 'Nock'}
REST = {**OFF, **{f'Weapon{s}': V(k * .029, -.055, .005) for s, k in (('L', 1), ('R', -1))}, **{f'Toes{s}': V(0, -.056, .073) for s in 'LR'}, 'Nock': V(0, 0, -.12), 'Arrow': V(0, 0, 0),
        'Skirt': V(0, -.027, 0), 'Cape': V(0, .149, -.106), 'Hem': V(0, -.293, -.027), 'Hair': V(0, .093, -.071), 'Locks': V(0, -.12, -.027)}

def solved(name):
    """What a clip is once solved: quaternions of every bone, hips, string and arrow of every frame, and the trail of its weapon."""
    b = baked(name); f = frames(name); q = {}
    for bone in b[0][0]:
        a = np.array([quat(L[bone]) for L, *_ in b], np.float32)
        for i in range(1, len(a)): a[i] *= 1 if a[i] @ a[i - 1] >= 0 else -1
        q[bone] = a
    nock = np.array([REST['Nock'] + (n - REST['Nock'] * p['draw'] if n is not None else 0) for (_, _, n, _), p in zip(b, f)], np.float32)
    return name, dict(q=q, pel=np.array([x[1] for x in b], np.float32), nock=nock, arrow=np.array([[1 if x[2] is not None else .001] * 3 for x in b], np.float32),
                      miss={k: round(float(max(x[3][k] for x in b)), 3) for k in ('R', 'L', 'fR', 'fL')}, swing=trail(name), reach=reach(name))

def library(path, clips):
    """A GLB with the skeleton and one animation per clip, each at its own rate."""
    names = list(BONES); at = {b: i + 1 for i, b in enumerate(names)}; blob = bytearray(); views = []; accs = []; anims = []; clocks = {}
    def acc(a, kind, bounds=False):
        a = np.ascontiguousarray(a, np.float32); views.append(dict(buffer=0, byteOffset=len(blob), byteLength=a.nbytes)); blob.extend(a.tobytes())
        x = dict(bufferView=len(views) - 1, componentType=5126, count=len(a), type=kind)
        if bounds: x.update(min=[float(a.min())], max=[float(a.max())])
        accs.append(x); return len(accs) - 1
    for name, c in clips.items():
        n, fps = len(c['pel']), CLIPS[name]['fps']; clock = clocks.setdefault((n, fps), None) or acc(np.arange(n) / fps, 'SCALAR', True); clocks[n, fps] = clock; chan = []; samp = []
        def track(bone, path_, data, kind): samp.append(dict(input=clock, output=acc(data, kind), interpolation='LINEAR')); chan.append(dict(sampler=len(samp) - 1, target=dict(node=at[bone], path=path_)))
        for bone, q in c['q'].items(): track(bone, 'rotation', q, 'VEC4')
        track('Pelvis', 'translation', c['pel'], 'VEC3'); track('Nock', 'translation', c['nock'], 'VEC3'); track('Arrow', 'scale', c['arrow'], 'VEC3')
        anims.append(dict(name=name, channels=chan, samplers=samp))
    kids = lambda p: [at[b] for b in names if BONES[b] == p]
    nodes = [dict(name='HeroRig', children=kids(None))] + [dict(name=b, translation=[float(x) for x in REST[b]], **(dict(children=kids(b)) if kids(b) else {})) for b in names]
    doc = json.dumps(dict(asset=dict(version='2.0', generator='art/scripts/hero_clips.py'), scene=0, scenes=[dict(nodes=[0])], nodes=nodes, animations=anims, accessors=accs, bufferViews=views, buffers=[dict(byteLength=len(blob))])).encode()
    doc += b' ' * (-len(doc) % 4); blob.extend(b'\0' * (-len(blob) % 4))
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(doc) + len(blob)) + struct.pack('<I4s', len(doc), b'JSON') + doc + struct.pack('<I4s', len(blob), b'BIN\0') + blob)

def manifest(clips):
    rows = []
    for nm, c in clips.items():
        k = CLIPS[nm]; x = {f: k[f] for f in ('hits', 'steps', 'move') if k[f]}; x['dur'] = round(k['dur'], 3)
        if c['swing']: x['swing'] = c['swing']
        if c['reach']: x['reach'] = c['reach']
        if k['loop']: x['loop'] = True
        rows.append(f"  {nm}: {json.dumps(x)},"); far = max(c['miss']['fR'], c['miss']['fL'])
        if far > .06: print('FOOT OUT OF REACH', nm, c['miss'])
    ts = ("// Generated by art/scripts/hero_clips.py: do not edit. Times in seconds at normal speed.\n"
          "export interface ClipInfo {\n  dur: number;\n  /** Moments of contact, release or effect; the first one is the impact the board waits for. */\n  hits?: number[];\n  /** Footfalls of a gait. */\n  steps?: number[];\n"
          "  /** Weapon trail: from and to, once per blow. */\n  swing?: number[];\n  /** What lands at the impact: the weapon, the hand that goes farther, or a part of the body, so far ahead of its own place in the library. */\n  reach?: 'weapon' | 'hand' | number;\n  /** Metres per second the feet of a gait cover. */\n  move?: number;\n  loop?: boolean;\n}\nexport const CLIPS: Record<string, ClipInfo> = {\n" + '\n'.join(rows) + '\n};\n')
    open(os.path.join(ROOT, 'apps/web/src/app/render/art/clips.ts'), 'w', encoding='utf8', newline='\n').write(ts)


# ================================================================ Blender
Q = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)  # glTF → Blender axes
conv = lambda m: Q @ m @ Q.T

def rig(name):
    live = os.path.join(CHARACTERS, f'{name}.glb')
    tmp = os.path.join(ROOT, f'test-results/.{name}.glb'); os.makedirs(os.path.dirname(tmp), exist_ok=True)
    subprocess.run(['node', os.path.join(ROOT, 'tools/compress-character.mjs'), '--decode', live, tmp], check=True, shell=os.name == 'nt')
    bpy.ops.import_scene.gltf(filepath=tmp); os.remove(tmp)
    for a in list(bpy.data.actions): bpy.data.actions.remove(a)
    arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE'); h = lambda b: arm.data.bones[b].head_local
    arm['leg'] = (h('Pelvis').z - h('FootR').z) / (OFF['Pelvis'][1] - .141); return arm  # poses are lengths of the reference rig

def skeleton():
    """The library's own skeleton, every bone at rest along the axes of the world."""
    import mathutils
    data = bpy.data.armatures.new('HeroRig'); arm = bpy.data.objects.new('HeroRig', data); bpy.context.scene.collection.objects.link(arm); bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT'); at = {}
    for b, up in BONES.items():
        at[b] = REST[b] + (at[up] if up else 0); e = data.edit_bones.new(b); e.head = Q @ at[b]; e.tail = e.head + mathutils.Vector((0, 0, .05)); e.matrix = mathutils.Matrix.LocRotScale(mathutils.Vector(Q @ at[b]), mathutils.Matrix(Q.tolist()), None); e.parent = data.edit_bones[up] if up else None
    bpy.ops.object.mode_set(mode='OBJECT'); return arm

def action(arm, name, c):
    from bpy_extras import anim_utils
    n = len(c['pel']); every = FAST // CLIPS[name]['fps']
    a = bpy.data.actions.new(name); a.use_fake_user = True; slot = a.slots.new('OBJECT', arm.name); bag = anim_utils.action_ensure_channelbag_for_slot(a, slot)
    def curve(path, i, vals):
        vals = np.round(vals, 4); k = n if np.ptp(vals) > 0 else 1  # to look at, not to export: what the file does not need stays out of it
        fc = bag.fcurves.new(path, index=i); fc.keyframe_points.add(k); co = np.empty(k * 2); co[0::2] = np.arange(k) * every; co[1::2] = vals[:k]; fc.keyframe_points.foreach_set('co', co); fc.keyframe_points.foreach_set('interpolation', [1] * k); fc.update()
    for bone, q in c['q'].items():
        if bone not in arm.pose.bones: continue
        R = quat(np.array(arm.data.bones[bone].matrix_local.to_3x3()).T @ Q); arm.pose.bones[bone].rotation_mode = 'QUATERNION'  # glTF rotation → the bone's own axes
        x, y, z, w = R; M = np.array([[1 - 2*(y*y + z*z), 2*(x*y - z*w), 2*(x*z + y*w)], [2*(x*y + z*w), 1 - 2*(x*x + z*z), 2*(y*z - x*w)], [2*(x*z - y*w), 2*(y*z + x*w), 1 - 2*(x*x + y*y)]]); v = q[:, :3] @ M.T
        for i, vals in enumerate((q[:, 3], v[:, 0], v[:, 1], v[:, 2])): curve(f'pose.bones["{bone}"].rotation_quaternion', i, vals)
    def moved(bone, deltas):
        R = np.array(arm.data.bones[bone].matrix_local.to_3x3()); d = deltas @ Q.T @ R
        for i in range(3): curve(f'pose.bones["{bone}"].location', i, d[:, i])
    moved('Pelvis', (c['pel'] - OFF['Pelvis']) * arm.get('leg', 1))
    if 'Nock' in arm.pose.bones:
        moved('Nock', c['nock'] - REST['Nock'])
        for i in range(3): curve('pose.bones["Arrow"].scale', i, c['arrow'][:, i])
    return a, slot

def play(arm, a, slot):
    arm.animation_data_create(); arm.animation_data.action = a; arm.animation_data.action_slot = slot

def sheets(argv):
    import mathutils
    sc = bpy.context.scene
    hero, names = argv[1], argv[2]; names = list(CLIPS) if names == 'all' else [c for n in names.split(',') for c in ([n] if n in CLIPS else [k for k in CLIPS if k.startswith(n)])]
    arm = rig(hero); out = os.path.join(ROOT, 'test-results/sheets'); os.makedirs(out, exist_ok=True)
    if '--weapon' in argv:
        import class_gear; class_gear.equip(arm, argv[argv.index('--weapon') + 1])
    sc.render.engine = 'BLENDER_WORKBENCH'; sh = sc.display.shading; sh.light = 'STUDIO'; sh.color_type = 'TEXTURE'; sh.show_shadows = False; sh.show_cavity = True
    big = 3 if "--big" in argv else 1; sc.render.resolution_x, sc.render.resolution_y = 230 * big, 250 * big; sc.render.film_transparent = False; sc.render.image_settings.file_format = 'JPEG'
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.95; sc.collection.objects.link(cam); sc.camera = cam
    bpy.ops.mesh.primitive_plane_add(size=1); plane = bpy.context.object  # one board cell under the figure
    d = mathutils.Vector((-.85, -1, .32)).normalized(); cam.location = mathutils.Vector((0, 0, .68)) + d * 6; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    COLS = 8
    for nm in names:
        _, c = solved(nm); a, slot = action(arm, nm, c); play(arm, a, slot); n = round(CLIPS[nm]['dur'] * FAST); hit = [h * FAST for h in CLIPS[nm]['hits'][:1]]
        fr = sorted({round(x) for x in np.linspace(0, n * (7/8 if CLIPS[nm]['loop'] else 1), COLS - len(hit))} | {round(h) for h in hit})[:COLS]
        for i, f in enumerate(fr):
            sc.frame_set(f); sc.render.filepath = os.path.join(out, f'.{hero}-{nm}-{i}.jpg'); bpy.ops.render.render(write_still=True)
        print('SHEET', nm, len(fr), c['miss'])

def blend(clips):
    sc = bpy.context.scene; arm = skeleton(); slots = {nm: action(arm, nm, c) for nm, c in clips.items()}; play(arm, *slots['idle_guard'])
    for nm in clips:
        for t in [('hit', h) for h in CLIPS[nm]['hits']] + [('step', h) for h in CLIPS[nm]['steps']]:
            m = slots[nm][0].pose_markers.new(t[0]); m.frame = round(t[1] * FAST)
    os.makedirs(os.path.join(ROOT, 'art/blender/heroes'), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'art/blender/heroes/hero_clips.blend'), compress=True)

if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    if bpy: bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.render.fps = FAST
    if argv[:1] == ['--sheet']: sheets(argv)
    else:
        if bpy and sys.platform != 'linux': clips = dict(map(solved, CLIPS))  # there every new process would be another Blender
        else:
            with ProcessPoolExecutor(mp_context=multiprocessing.get_context('fork') if sys.platform == 'linux' else None) as ex: clips = dict(ex.map(solved, CLIPS, chunksize=4))
        glb = os.path.join(CHARACTERS, 'hero-clips.glb'); library(glb, clips); manifest(clips)
        subprocess.run(['node', os.path.join(ROOT, 'tools/compress-character.mjs'), glb], check=True, shell=os.name == 'nt')
        if bpy: blend(clips)
        print('CLIPS', len(clips))
