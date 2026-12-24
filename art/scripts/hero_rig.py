"""The heroes: a Tripo multiview figure (hero-views / figure-views turnarounds) on the shared hero skeleton.

    pnpm blender art/scripts/hero_rig.py -- <hero> [--tris 30000]

Joints are read off the figure on a grid (J below: fractions of its height, front view, +x its left). Every limb bone rests along its
own limb but is oriented so that the reference directions of clip_rig.OFF map onto it: the clips of hero_clips.py then play unchanged
on any build. Fingers are curled in the mesh, since hands always hold something; weapons are separate pieces (class_gear.py).
Outputs: art/blender/<hero>/<hero>_rig.blend and apps/web/public/assets/models/characters/<hero>.glb (meshopt, no clips inside).
"""
import bpy, bmesh, sys, os, json, subprocess, math, numpy as np, mathutils
sys.path.insert(0, os.path.dirname(__file__))
from clip_rig import OFF, PARENT, turn, unit

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
argv = sys.argv[sys.argv.index('--') + 1:]
NAME = argv[0]; TRIS = int(argv[argv.index('--tris') + 1]) if '--tris' in argv else 45000

# height in metres (plume and halo included), centre line, neck and head base, then (x right, x left, z) of every limb joint.
def fig(h, cx, neck, head, arm, elbow, wrist, hip, knee, ankle, **o): return dict(H=h, cx=cx, neck=neck, head=head, Arm=arm, Forearm=elbow, Hand=wrist, Thigh=hip, Shin=knee, Foot=ankle, **o)
FIG = {
    'kael':    fig(1.53, .03, .8, .83, (-.085, .145, .745), (-.135, .19, .63), (-.165, .21, .54), (-.025, .085, .47), (-.05, .1, .29), (-.075, .115, .075), tex=3072),
    'sylra':   fig(1.33, -.005, .83, .855, (-.095, .09, .76), (-.14, .135, .625), (-.17, .165, .53), (-.05, .04, .47), (-.07, .065, .27), (-.1, .085, .07), tex=3072),
    'eldric':  fig(1.37, .015, .84, .865, (-.1, .125, .78), (-.19, .2, .63), (-.23, .25, .555), (-.045, .06, .48), (-.07, .08, .27), (-.1, .115, .05), robe=.05, tex=3072),
    'maelis':  fig(1.45, 0, .81, .83, (-.095, .095, .76), (-.145, .145, .63), (-.175, .175, .54), (-.045, .045, .46), (-.05, .05, .25), (-.05, .05, .05), robe=.11, tex=3072, gap=((.46, .48, .52, .56, .6, .64, .68, .72), (.18, .175, .166, .147, .121, .1, .09, .09), (.18, .172, .16, .15, .123, .105, .1, .1))),
    'ismere':  fig(1.37, .005, .875, .9, (-.09, .095, .81), (-.15, .16, .665), (-.205, .215, .565), (-.05, .06, .51), (-.08, .085, .27), (-.1, .105, .045), robe=.055, tex=3072),
    'nilo':     fig(1.0, -.045, .77, .805, (-.133, .055, .735), (-.188, .111, .605), (-.265, .197, .473), (-.1, .003, .42), (-.128, .034, .24), (-.15, .048, .055), tex=3072, gap=((.345, .45, .48, .5, .52, .54, .56, .6, .7), (.17, .165, .15, .14, .12, .11, .102, .093, .08))),
    'vesna':    fig(1.0, 0, .805, .835, (-.1, .1, .765), (-.14, .14, .632), (-.188, .185, .525), (-.05, .05, .47), (-.1, .1, .268), (-.12, .11, .055), tex=3072, gap=((.43, .46, .5, .54, .56, .6, .64, .7), (.15, .144, .15, .135, .126, .102, .099, .085), (.137, .129, .138, .132, .12, .102, .087, .08))),
    'torvald':  fig(1.08, 0, .85, .875, (-.2, .2, .74), (-.256, .26, .576), (-.338, .345, .448), (-.11, .11, .33), (-.13, .13, .19), (-.15, .155, .08), belly=.175, wide=1.9, tex=3072, grip=1.4, back=.07,
                    gap=((.28, .4, .45, .5, .55, .6, .66), (.265, .275, .262, .235, .19, .165, .16))),
    'runa':     fig(1.36, 0, .855, .885, (-.085, .085, .815), (-.145, .145, .645), (-.19, .19, .54), (-.05, .05, .5), (-.09, .097, .277), (-.123, .123, .055), tex=3072, gap=((.47, .54, .56, .58, .6, .62, .64, .66, .7), (.145, .138, .13, .123, .116, .105, .088, .08, .078))),
    'aldous':   fig(1.46, 0, .85, .875, (-.1, .085, .8), (-.135, .145, .655), (-.193, .208, .542), (-.045, .05, .5), (-.073, .085, .26), (-.094, .097, .046), tex=3072, palms='front', gap=((.465, .5, .56, .58, .6, .62, .64, .66, .7), (.15, .148, .142, .138, .129, .113, .105, .092, .08))),
    'kerra':    fig(1.36, -.005, .833, .863, (-.123, .105, .782), (-.167, .15, .64), (-.209, .185, .539), (-.055, .055, .463), (-.106, .085, .258), (-.137, .09, .055), tex=3072, gap=((.43, .46, .5, .56, .58, .6, .64, .68, .7), (.163, .159, .156, .15, .141, .126, .108, .102, .095), (.15, .135, .138, .132, .117, .111, .093, .088, .085))),
    'sabeth':   fig(1.36, 0, .83, .87, (-.13, .13, .77), (-.165, .17, .63), (-.214, .222, .516), (-.06, .06, .47), (-.1, .1, .26), (-.111, .106, .072), robe=.125, tex=3072,
                    gap=((.405, .44, .46, .48, .5, .52, .54, .56, .6, .66, .7), (.183, .172, .183, .159, .159, .159, .159, .156, .15, .14, .13), (.204, .2, .2, .195, .19, .183, .188, .18, .17, .155, .145))),
    'jarek':   fig(1.37, -.035, .87, .895, (-.135, .07, .82), (-.2, .125, .665), (-.245, .16, .56), (-.085, .015, .49), (-.13, .05, .29), (-.165, .07, .06), tex=3072),
    'ingrith': fig(1.42, 0, .845, .875, (-.1, .1, .8), (-.157, .157, .66), (-.205, .202, .567), (-.05, .05, .5), (-.1, .094, .32), (-.128, .12, .055), tex=3072, gap=((.47, .56, .58, .6, .62, .64, .66, .68, .7), (.165, .152, .145, .129, .12, .108, .099, .087, .082))),
    'orsen':   fig(1.45, -.012, .865, .89, (-.145, .12, .8), (-.195, .165, .645), (-.235, .2, .555), (-.075, .05, .5), (-.125, .085, .27), (-.14, .1, .075), tex=3072, gap=((.43, .5, .55, .6, .65, .7, .75), (.175, .166, .163, .143, .121, .108, .1), (.162, .157, .157, .139, .117, .106, .102))),
    'liss':    fig(1.4, -.025, .83, .855, (-.11, .06, .785), (-.165, .115, .645), (-.2, .155, .54), (-.075, .025, .47), (-.115, .06, .265), (-.14, .075, .07), tex=3072, gap=((.43, .5, .55, .6, .62, .66, .69, .72, .75), (.152, .143, .13, .113, .095, .072, .072, .07, .068), (.143, .14, .13, .113, .102, .061, .065, .08, .08))),
    # a dwarf (back: how far behind the middle an arm still reaches; grip: hand size against a man's; gap: heights (from the fingertips up) and half-widths, right and left where they differ, of the clear space between arm and trunk): about four and a half heads tall, limbs twice as thick for their length; texture from hero_texture.py
    'dorrin':  fig(1.06, 0, .75, .785, (-.195, .195, .655), (-.25, .253, .525), (-.283, .28, .385), (-.095, .095, .34), (-.137, .127, .18), (-.15, .14, .085), belly=.17, wide=1.9, tex=3072, grip=1.4,
                    gap=((.24, .3, .38, .45, .55, .62, .66), (.222, .2, .2, .178, .17, .155, .15))),
    'manveth': fig(1.44, .044, .835, .862, (-.056, .144, .785), (-.108, .19, .64), (-.126, .212, .524), (-.01, .095, .475), (-.04, .122, .3), (-.059, .141, .07), tex=3072, splay=.036, apart=-.018, gap=((.425, .437, .4425, .448, .4535, .459, .47, .48, .52, .54, .56, .58, .6, .62, .66, .7), (.138, .14, .1415, .142, .138, .135, .1335, .135, .132, .126, .118, .11, .105, .098, .0975, .1), (.138, .14, .139, .14, .1355, .1335, .133, .133, .133, .128, .122, .109, .104, .097, .097, .1))),
    # rigged from her finished mesh with open hands (free): her magic comes out of the tattoos, nothing is held
    'silvia':  fig(1.4, 0, .832, .868, (-.104, .104, .775), (-.145, .145, .638), (-.184, .184, .543), (-.05, .05, .471), (-.089, .089, .264), (-.098, .098, .071), tex=3072, open=True, back=.047,
                    gap=((.42, .44, .47, .5, .53, .56, .6, .64, .7), (.14, .14, .165, .157, .147, .135, .121, .118, .1), (.142, .142, .17, .165, .142, .135, .112, .1, .1))),
    # height includes his straw hat; hem: no loose cloth below it, and his turned-out boots stand on no disc; hat: from this height up everything is stiff on the head, and nothing behind it sways as hair
    'inigo':   fig(1.45, 0, .8, .84, (-.112, .112, .765), (-.172, .172, .64), (-.232, .232, .535), (-.05, .05, .47), (-.0855, .0855, .275), (-.108, .11, .06), tex=3072, hat=.885, hem=.33,
                    gap=((.42, .46, .5, .54, .56, .58, .6, .62, .64, .66, .68, .7), (.19, .182, .167, .158, .149, .138, .131, .127, .113, .11, .107, .105))),
    # full plate: arms straight down beside the tassets, the cape a hand behind them; belly counts the plaques, calf: how far behind the shin line the greaves reach; cape: half-widths and the depth behind which all is cape, above and below the hips
    'martino': fig(1.46, 0, .83, .855, (-.13, .13, .775), (-.181, .184, .64), (-.2, .202, .505), (-.055, .06, .475), (-.097, .105, .315), (-.123, .133, .085), tex=3072, splay=.045, hem=.1, belly=.1, back=.072, calf=.09, cape=((.15, .17, .185, .2), (.072, .045, .042, .042), (.04, .04, .03, 0)),
                    gap=((.395, .41, .42, .44, .45, .46, .48, .5, .52, .54, .56, .58, .6, .62, .64, .66, .7), (.166, .165, .159, .163, .148, .1475, .149, .158, .156, .1485, .143, .1325, .126, .12, .118, .1175, .117), (.171, .17, .165, .163, .155, .1545, .159, .153, .146, .1395, .1335, .126, .1205, .1195, .118, .118, .117))),
}
# robed_figure.py knows its joints and pieces exactly: read, not measured
CAST = {'cultist': dict(H=1.44, robe=.05), 'morvane': dict(H=1.66, robe=.05)}
if NAME in CAST:
    j = json.load(open(os.path.join(ROOT, f'docs/art/{NAME}/joints.json'))); two = lambda k: tuple((j[k][i][0]) for i in (0, 1)) + (j[k][0][2],)
    FIG = dict(CAST[NAME], cx=0, neck=j['neck'][2], head=j['head'][2], tex=2048, exact={k: j[k][0][1] for k in ('Forearm', 'Hand', 'Shin', 'Foot')} | {'mid': j['neck'][1]}, **{k: two(k) for k in ('Arm', 'Forearm', 'Hand', 'Thigh', 'Shin', 'Foot')})
else: FIG = FIG[NAME]
H, ROBE, WIDE, GRIP = FIG['H'], FIG.get('robe'), FIG.get('wide', 1), FIG.get('grip', 1)
SOLE = .038 * WIDE  # half a sole, in heights
A = lambda *v: np.array(v, float)


def centre(co):
    lo, hi = co.min(0), co.max(0); z = (co[:, 2] - lo[2]) / (hi[2] - lo[2]); b = co[(z > .45) & (z < .7)]; return A(np.median(b[:, 0]), np.median(b[:, 1]), lo[2])


def figure():
    src = next(p for p in (f'docs/art/{NAME}/{NAME}-mpfb.glb', f'docs/art/{NAME}/title/{NAME}-hd.glb', f'docs/art/{NAME}/{NAME}-tripo.glb', f'docs/art/{NAME}/title/{NAME}-tripo.glb') if os.path.exists(os.path.join(ROOT, p)))
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, src)); t = next(o for o in bpy.context.scene.objects if o.type == 'MESH')
    for o in bpy.context.scene.objects: o.select_set(o == t)
    bpy.context.view_layer.objects.active = t; bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM'); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for o in [o for o in bpy.context.scene.objects if o != t]: bpy.data.objects.remove(o)
    bm = bmesh.new(); bm.from_mesh(t.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.to_mesh(t.data); bm.free()
    co = verts(t); s = H / np.ptp(co[:, 2]); c = centre(co)  # the torso centring the joints were measured with
    if src.endswith('-hd.glb') and NAME not in ('dorrin', 'silvia'):  # measured on Tripo's own mesh: the lighter one has its vertices, and so its median, elsewhere
        was = set(bpy.context.scene.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, src.replace('-hd', '-tripo'))); new = [o for o in bpy.context.scene.objects if o not in was]
        raw = next(o for o in new if o.type == 'MESH'); own = centre(np.array([raw.matrix_world @ v.co for v in raw.data.vertices])); print('CENTRE', NAME, np.round((own - c) * s / H, 3)); c[:2] = own[:2]
        for o in new: bpy.data.objects.remove(o)
        bpy.context.view_layer.objects.active = t; t.select_set(True)
    q = (co - c) * s; q = np.stack([q[:, 1] - FIG['cx'] * H, -q[:, 0], q[:, 2]], 1)
    t.data.vertices.foreach_set('co', q.reshape(-1)); t.data.update()
    m = t.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, TRIS / len(t.data.polygons)); bpy.ops.object.modifier_apply(modifier=m.name); t.name = t.data.name = NAME; return t
def verts(t): co = np.empty(len(t.data.vertices) * 3); t.data.vertices.foreach_get('co', co); return co.reshape(-1, 3)


def parts(t):
    """The piece each vertex was made as (robed_figure.PARTS), or None for a figure that came as one skin."""
    if 'exact' not in FIG: return None
    u = t.data.uv_layers[1].data; out = np.zeros(len(t.data.vertices), int)
    for l in t.data.loops: out[l.vertex_index] = int(u[l.index].uv[0] * 8)
    return out


def joints(co):
    front = lambda x, z, r=.022: co[(abs(co[:, 0] - x) < r * H) & (abs(co[:, 2] - z) < .02 * H)][:, 1]
    at = lambda x, z, deep: float(np.quantile(front(x, z), .04)) + deep * H if len(front(x, z)) else 0.
    exact = FIG.get('exact'); mid = exact['mid'] * H if exact else at(0, .62 * H, FIG.get('belly', .075)); J = {}
    z0, zn = FIG['Thigh'][2] + .01, FIG['neck']; J['Pelvis'] = A(0, mid, z0 * H); up = lambda f: A(0, mid, (z0 + (zn - z0) * f) * H)
    J['Spine'], J['Chest'], J['Neck'], J['Head'] = up(.139), up(.423), up(1), A(0, mid - .005, FIG['head'] * H)
    J['Hair'] = A(0, mid + .05 * H, (FIG['head'] + .07) * H); J['Locks'] = A(0, mid + .07 * H, (FIG['head'] - .02) * H)
    J['Cape'] = A(0, mid + .08 * H, (zn - .09) * H); J['Hem'] = A(0, mid + .1 * H, (z0 + .04) * H); J['Skirt'] = A(0, mid, (z0 - .02) * H)
    deep = dict(Forearm=.032, Hand=.02, Shin=.038, Foot=.034)
    for sd, i in (('R', 0), ('L', 1)):
        for n in ('Arm', 'Forearm', 'Hand', 'Thigh', 'Shin', 'Foot'):
            x, z = (FIG[n][i] - FIG['cx']) * H, FIG[n][2] * H; y = mid if n in ('Arm', 'Thigh') or (ROBE and n == 'Shin') else at(x, max(z, .1 * H if n == 'Foot' and not ROBE else 0), deep[n] * (1.25 if WIDE > 1 else 1))
            J[n + sd] = A(x, exact[n] * H if exact and n in exact else y, z)
        if not exact: J['Foot' + sd][1] = max(J['Foot' + sd][1], float(np.quantile(front(J['Foot' + sd][0], .02 * H, .03), .03)) + .06 * H)
        J['Clavicle' + sd] = A(J['Arm' + sd][0] * .4, mid, J['Arm' + sd][2] - .005 * H); J['Toes' + sd] = J['Foot' + sd] + A(FIG.get('splay', 0) * (i * 2 - 1) * H, -.055 * H, -J['Foot' + sd][2] * .6)  # splay: boots that point outwards
        f = unit(J['Hand' + sd] - J['Forearm' + sd]); J['Weapon' + sd] = J['Hand' + sd] + f * .047 * GRIP * H
    J['Nock'] = J['WeaponL'] + A(0, .12, 0); J['Arrow'] = J['Nock'].copy(); return J


def fingers(co):  # where the fingertips touch the coat, it lies behind them (apart: depth from the torso's centre)
    return (co[:, 2] > .441 * H) | (co[:, 1] < FIG['apart'] * H)


def fists(t, J):
    """Bend the fingers round an imaginary haft: palms face the thigh in the turnarounds, or the viewer (palms='front')."""
    co = verts(t); hand = parts(t); hand = np.ones(len(co), bool) if hand is None else hand == 6
    for sd, k in (('R', -1), ('L', 1)):
        w, f = J['Hand' + sd], unit(J['Hand' + sd] - J['Forearm' + sd]); p0 = A(0, -1, 0) if FIG.get('palms') == 'front' else A(-k, 0, 0); palm = unit(p0 - f * (f @ p0)); d = co - w; s = d @ f; near = hand & (s > .028 * H) & (np.linalg.norm(d - np.outer(s, f), axis=1) < .07 * H * WIDE ** .5) & (co[:, 0] * k > w[0] * k - .05 * H) & (s < .13 * GRIP * H)
        if 'apart' in FIG: near &= (co[:, 0] * k > np.interp(co[:, 2] / H, FIG['gap'][0], FIG['gap'][-1 if sd == 'L' else 1]) * H) & fingers(co)  # the keys and coat beside the fingers do not close with them
        k0, r = .038 * GRIP * H, .014 * GRIP * H; u = s[near] - k0; p = d[near] @ palm; side = d[near] - np.outer(s[near], f) - np.outer(p, palm); a = np.clip(u / (r * 1.6), 0, 3.0); rest = np.maximum(u - 3.0 * r * 1.6, 0); R = np.maximum(r - (p - np.median(p)), .002)
        go = u > 0; x = k0 + R * np.sin(a) + rest * np.cos(a); y = np.median(p) + r - R * np.cos(a) + rest * np.sin(a); new = w + np.outer(x, f) + np.outer(y, palm) + side; c = co[near]; c[go] = new[go]; co[near] = c
    t.data.vertices.foreach_set('co', co.reshape(-1)); t.data.update()


def armature(J):
    data = bpy.data.armatures.new('HeroRig'); arm = bpy.data.objects.new('HeroRig', data); bpy.context.scene.collection.objects.link(arm); bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
    Q = A([1, 0, 0], [0, 0, -1], [0, 1, 0]); gl = lambda v: Q.T @ v; rest = {}  # reference direction → limb direction, glTF axes
    chain = {'Clavicle': 'Arm', 'Arm': 'Forearm', 'Forearm': 'Hand', 'Thigh': 'Shin', 'Shin': 'Foot'}
    for sd in 'RL':
        for b, c in chain.items(): rest[b + sd] = turn(unit(OFF[c + sd]), unit(gl(J[c + sd] - J[b + sd])))
        rest['Hand' + sd] = rest['Forearm' + sd]
    parent = {**PARENT, 'Nock': 'WeaponL', 'Arrow': 'Nock'}
    for b, p in parent.items():
        e = data.edit_bones.new(b); e.head = (0, 0, 0); e.tail = (0, 0, .06); m = np.eye(4); m[:3, :3] = Q @ rest.get(b, np.eye(3)); m[:3, 3] = J[b]  # a bone matrix of Q is an identity node in the GLB
        e.matrix = mathutils.Matrix(m); e.length = .06
        if p: e.parent = data.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT'); return arm


def skin(t, arm, J, open_):
    co = verts(t); h = H / 1.4; up = lambda b, d: J[b] + A(*d) * H
    SEG = {'Pelvis': (up('Pelvis', (0, 0, -.05)), J['Spine'], .125 * WIDE), 'Spine': (J['Spine'], J['Chest'], .12 * WIDE), 'Chest': (J['Chest'], up('Neck', (0, 0, -.05)), .13 * WIDE), 'Neck': (up('Neck', (0, 0, -.03)), J['Head'], .055 * WIDE), 'Head': (up('Head', (0, -.01, .02)), up('Head', (0, 0, .09)), .1)}
    for s in 'RL':
        SEG.update({'Clavicle' + s: (J['Clavicle' + s], J['Arm' + s], .07 * WIDE), 'Arm' + s: (J['Arm' + s], J['Forearm' + s], .062 * WIDE), 'Forearm' + s: (J['Forearm' + s], J['Hand' + s], .055 * WIDE), 'Hand' + s: (J['Hand' + s], J['Weapon' + s], .05 * WIDE),
                    'Thigh' + s: (J['Thigh' + s], J['Shin' + s], .085 * WIDE), 'Shin' + s: (J['Shin' + s], J['Foot' + s], .068 * WIDE), 'Foot' + s: (up('Foot' + s, (0, .015, -.02)), J['Toes' + s], .06 * WIDE), 'Toes' + s: (J['Toes' + s], up('Toes' + s, (0, -.05, 0)), .05 * WIDE)})
    names = [*SEG, 'Cape', 'Hem', 'Hair', 'Skirt']; ix = {n: i for i, n in enumerate(names)}; D = np.full((len(co), len(names)), np.inf)
    for n, (a, b, r) in SEG.items():
        ab = b - a; u = np.clip((co - a) @ ab / (ab @ ab), 0, 1); D[:, ix[n]] = np.linalg.norm(co - (a + u[:, None] * ab), axis=1) / (r * h)
    pick = lambda *k: [ix[n] for n in SEG if n.startswith(k)]
    ARM, LEG = {s: [ix[n + s] for n in ('Arm', 'Forearm', 'Hand')] for s in 'RL'}, {s: [ix[n + s] for n in ('Thigh', 'Shin', 'Foot', 'Toes')] for s in 'RL'}
    TRUNK = [ix[n] for n in ('Pelvis', 'Spine', 'Chest', 'Neck', 'Head', 'ClavicleR', 'ClavicleL')]; x, y, z = co.T; mid = J['Pelvis'][1]
    d = {**{'arm' + s: D[:, ARM[s]].min(1) for s in 'RL'}, **{'leg' + s: D[:, LEG[s]].min(1) for s in 'RL'}, 'trunk': D[:, TRUNK].min(1)}
    d['armR'][x > -.03 * H] = d['armL'][x < .03 * H] = np.inf; d['legR'][x > .012 * H] = d['legL'][x < -.012 * H] = np.inf
    for s in 'RL':
        behind = y > mid + .06 * H * WIDE; d['arm' + s][behind & (z > J['Forearm' + s][2])] *= 1.6  # hood, hair and cloak beside the arm
        shin = np.interp(z, [J['Foot' + s][2], J['Shin' + s][2], J['Thigh' + s][2]], [J['Foot' + s][1], J['Shin' + s][1], mid]); d['leg' + s][(y > shin + FIG.get('calf', .062 * WIDE) * H)] *= 2.2  # cloth hanging behind the calves
    if 'gap' in FIG:  # hands beside a skirt, thick arms beside a thick trunk: the gap between them decides, not the distance to the bones
        gx, gz = open_[:, 0], open_[:, 2]; low = (gz < J['ArmR'][2] - .02 * H) & (gz > FIG['gap'][0][0] * H)  # as sculpted: a closed fist reaches over the gap
        for s, k in (('R', -1), ('L', 1)):
            side = np.interp(gz / H, FIG['gap'][0], FIG['gap'][-1 if s == 'L' else 1]) * H
            mine = low & (gx * k > side) & (y < mid + FIG.get('back', .115) * H) & (fingers(open_) if 'apart' in FIG else True); d['arm' + s][low & ~mine] = np.inf
            for n in d: d[n][mine] = 0 if n == 'arm' + s else np.inf
    fam = np.array(list(d)); lab = fam[np.argmin(np.stack(list(d.values())), 0)]; near = np.minimum.reduce(list(d.values())); hip = J['Thigh' + 'R'][2]
    cloth = (near > 1.45) & (z < J['Arm' + 'R'][2] + .03 * H)
    if ROBE: cloth |= (z < hip) & ((z > ROBE * H) | (D[:, pick('Foot', 'Toes')].min(1) > .8)) & ~np.isin(lab, ['armR', 'armL'])
    if 'hem' in FIG: cloth &= z > FIG['hem'] * H
    if 'cape' in FIG: k, hi, lo = FIG['cape']; a = abs(x) / H; cape = (z < .72 * H) & (y / H > np.where(z < hip - .03 * H, np.interp(a, k, lo), np.interp(a, k, hi))); cloth = cape | cloth & ~((z < .34 * H) & (a > .057))  # below the knees only the tabard, between the legs, is cloth
    hair = (z > J['Neck'][2]) & (y > J['Head'][1] + .075 * H) & (z < J['Head'][2] + .12 * H); lab[cloth] = 'cloth'
    own = parts(t)
    if own is not None: lab = np.array(['trunk', 'armR', 'armL', 'cloth', 'cape', 'head', 'hand'])[own].astype('<U6'); lab[(lab == 'hand') & (x < 0)] = 'armR'; lab[lab == 'hand'] = 'armL'

    # Cloth fused to a limb tears into sheets when the limb moves: open the seam. The body keeps the bridging faces (its side stays closed).
    lz = lambda s: J['Arm' + s][2] - .065 * H; bm = bmesh.new(); bm.from_mesh(t.data); bad = []
    for f in bm.faces:
        s = {lab[v.index] for v in f.verts}
        if len(s) < 2: continue
        c = f.calc_center_median()
        if ('armR' in s and c.z < lz('R')) or ('armL' in s and c.z < lz('L')) or ({'legR', 'legL'} <= s and c.z < hip - .05 * H) or ('cloth' in s and s & {'legR', 'legL'} and c.z < (ROBE + .03 if ROBE else J['ShinR'][2] / H + .03) * H): bad.append(f)
    def sole(v):  # distance on the floor to the line heel-toes
        d = []
        for k in 'RL':
            a, b = J['Foot' + k][:2] + A(0, .02 * H), J['Toes' + k][:2] - A(0, .035 * H); ab = b - a; u = np.clip((A(v.co.x, v.co.y) - a) @ ab / (ab @ ab), 0, 1); d.append(np.hypot(*(A(v.co.x, v.co.y) - a - u * ab)))
        return min(d)
    foot = [v for v in bm.verts if v.co.z < .014 * H and sole(v) > SOLE * H]  # shadow discs some figures stand on
    gone = {v.index for v in foot} if not ROBE and 'hem' not in FIG else set()
    rank = {'trunk': 0, 'cloth': 1, 'legR': 2, 'legL': 3, 'armR': 4, 'armL': 5}; src = bm.verts.layers.int.new('src'); own = bm.verts.layers.int.new('own')
    for v in bm.verts: v[src] = v.index; v[own] = list(fam).index(lab[v.index]) if lab[v.index] in fam else len(fam)
    uvs, twin, made, drop = bm.loops.layers.uv.active, {}, 0, []
    for f in bad:
        keepers = min({lab[v[src]] for v in f.verts}, key=rank.get); code = list(fam).index(keepers) if keepers in fam else len(fam); vs = []
        for v in f.verts:
            if lab[v[src]] == keepers: vs.append(v); continue
            k = (v[src], keepers)
            if k not in twin: twin[k] = bm.verts.new(v.co); twin[k][src] = v[src]; twin[k][own] = code; made += 1
            vs.append(twin[k])
        n = bm.faces.new(vs); n.smooth = f.smooth; n.material_index = f.material_index
        for a, b in zip(n.loops, f.loops): a[uvs].uv = b[uvs].uv
    bmesh.ops.delete(bm, geom=bad, context='FACES_ONLY'); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v[src] in gone], context='VERTS')
    bm.verts.index_update(); keep = np.array([v[src] for v in bm.verts]); codes = np.array([v[own] for v in bm.verts]); bm.to_mesh(t.data); bm.free(); print('TWINS', made)
    co, lab, D, hair = co[keep], np.array([*fam, 'cloth'], dtype='<U8')[codes], D[keep], hair[keep]; x, y, z = co.T

    W = np.zeros_like(D)
    def put(mask, cols, p=3):
        w = 1 / (D[np.ix_(mask, cols)] + .12) ** p; W[np.ix_(mask, cols)] = w / w.sum(1, keepdims=True)
    for s in 'RL':
        put(lab == 'arm' + s, ARM[s] + [ix['Clavicle' + s], ix['Chest']], 4); put(lab == 'leg' + s, LEG[s] + [ix['Pelvis']], 4)
    put(lab == 'trunk', TRUNK + [ix['ThighR'], ix['ThighL']], 4)
    m = lab == 'cloth'; back = np.clip((y - J['Pelvis'][1]) / (.1 * H) + .3, 0, 1); low = np.clip((J['Hem'][2] + .06 * H - z) / (.16 * H), 0, 1); st = lambda v: v * v * (3 - 2 * v)
    if 'cape' in FIG: back[(abs(x) < FIG['cape'][0][0] * H) & (y < FIG['cape'][1][0] * H)] = 0  # the tabard's tail goes with the thighs
    if ROBE: back = back * 0 + np.clip((z - hip) / (.12 * H), 0, 1)  # a robe hangs from the hips and the knees push it
    capeW, hemW, sk = back * (1 - st(low)), back * st(low), 1 - back; L = st(np.clip(x / (.14 * H) + .5, 0, 1)); down = np.clip((hip - z) / (hip - .1 * H), 0, 1)
    legs = sk * down * (.62 if ROBE else .5); knee = np.clip((J['ShinR'][2] + .05 * H - z) / (.12 * H), 0, 1)
    for n, w in (('Cape', capeW), ('Hem', hemW), ('Skirt', sk - legs), ('ThighR', legs * (1 - L) * (1 - knee)), ('ThighL', legs * L * (1 - knee)), ('ShinR', legs * (1 - L) * knee), ('ShinL', legs * L * knee)): W[m, ix[n]] = w[m]
    high = np.clip((z - J['Chest'][2]) / (.1 * H), 0, 1); W[m] *= (1 - high[m, None]); W[m, ix['Chest']] += high[m]
    if own is not None:
        W[lab == 'head'] = np.eye(len(names))[ix['Head']]; hair &= lab == 'trunk'; m = lab == 'cape'; k = st(np.clip((J['ArmR'][2] - .03 * H - z) / (.12 * H), 0, 1)); W[m] = 0
        for n, w in (('Chest', 1 - k), ('Cape', k * (1 - st(low))), ('Hem', k * st(low))): W[m, ix[n]] = w[m]
    if 'hat' in FIG: hair[:] = False; W[z > FIG['hat'] * H] = np.eye(len(names))[ix['Head']]
    W[hair] *= .45; W[hair, ix['Hair']] += .55
    e = np.empty(len(t.data.edges) * 2, int); t.data.edges.foreach_get('vertices', e); e = e.reshape(-1, 2); deg = np.bincount(e.ravel(), minlength=len(co)).clip(1)[:, None]
    for _ in range(7):
        S = np.zeros_like(W); np.add.at(S, e[:, 0], W[e[:, 1]]); np.add.at(S, e[:, 1], W[e[:, 0]]); W = W * .45 + S / deg * .55; W /= W.sum(1, keepdims=True).clip(1e-9)
    top = np.argsort(-W, 1)[:, :4]; k = np.zeros_like(W, bool); np.put_along_axis(k, top, True, 1); W = np.where(k, W, 0); W /= W.sum(1, keepdims=True); R = np.round(W, 3)
    for n, j in ix.items():
        g = t.vertex_groups.new(name=n)
        for w in np.unique(R[:, j]):
            if w > 0: g.add(np.flatnonzero(R[:, j] == w).tolist(), float(w), 'REPLACE')
    t.parent = arm; t.modifiers.new('armature', 'ARMATURE').object = arm; print('SKIN', NAME, {f: int((lab == f).sum()) for f in np.unique(lab)}, 'seams', len(bad))


def textures(t):
    mat = t.data.materials[0]; next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Specular IOR Level'].default_value = .5  # Tripo writes specular x2: plastic sheen
    for n in mat.node_tree.nodes:
        if n.type == 'TEX_IMAGE':
            size = FIG.get('tex', 2048) if n.outputs[0].links[0].to_socket.name == 'Base Color' else 1024
            if n.image.size[0] > size: n.image.scale(size, size)
    mat.name = NAME.capitalize() + 'Tripo'; mat.use_backface_culling = False


bpy.ops.wm.read_factory_settings(use_empty=True)
t = figure(); J = joints(verts(t)); textures(t); open_ = verts(t); FIG.get('open') or fists(t, J); arm = armature(J); skin(t, arm, J, open_)
print('JOINTS', NAME, {k: tuple(np.round(v, 2)) for k, v in J.items() if k[:-1] in ('Forearm', 'Hand', 'Shin', 'Foot') or k == 'Pelvis'})
if 'exact' in FIG: t.data.uv_layers.remove(t.data.uv_layers[1])
out = os.path.join(ROOT, 'art/blender', NAME); os.makedirs(out, exist_ok=True); bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, NAME + '_rig.blend'), compress=True)
glb = os.path.join(ROOT, f'apps/web/public/assets/models/characters/{NAME}.glb')
for o in bpy.context.scene.objects: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=glb, use_selection=True, export_format='GLB', export_image_format='WEBP', export_animations=False, export_skins=True, export_yup=True, export_apply=False, export_extras=False)
subprocess.run(['node', os.path.join(ROOT, 'tools/compress-character.mjs'), glb], check=True, shell=os.name == 'nt')
