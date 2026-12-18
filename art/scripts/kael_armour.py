"""Gate D for Kael: armour and clothing in layers over the Gate C master, in neutral studio light.

    pnpm blender art/scripts/kael_armour.py [--nohair] [--fast]

Opens art/blender/kael/kael_head.blend, builds the layers with kael_gear (hose, boots, gloves, mail,
gambeson collar, cuirass, faulds, pauldrons, couters, vambraces, cuisses, poleyns, greaves, belt, baldric
with buckle, sword in its scabbard, draped cloak with brooch),
renders the review views to docs/art/kael/gate-d/ and saves art/blender/kael/kael_gear.blend.
Materials are neutral placeholders that only separate the layers; PBR comes in Gate E.
"""
import sys, math
from pathlib import Path
import numpy as np
import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).parent))
import kael_gear as G

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'docs/art/kael/gate-d'
SRC = ROOT / 'art/blender/kael/kael_head.blend'
MASTER = ROOT / 'art/blender/kael/kael_gear.blend'
ARGS = sys.argv[1:]

bpy.ops.wm.open_mainfile(filepath=str(SRC))
body_ob, rig = bpy.data.objects['kael_body'], bpy.data.objects['kael_rig']
rig.data.pose_position = 'REST'  # build on the rest pose so bone parenting and skinning stay exact
bpy.context.view_layer.update()
B = G.Body(body_ob, rig)
D = np.radians

STEEL = G.material('steel', (.27, .265, .26), .5, 1)
LEATHER = G.material('leather', (.065, .042, .03), .6)
MAIL = G.material('mail', (.22, .22, .22), .68, .85)
G.mail_bump(MAIL)
WOOL = G.material('wool_hose', (.07, .065, .06), .9, sheen=.4)
GAMBESON = G.material('gambeson', (.11, .105, .1), .92, sheen=.4)
BRASS = G.material('brass', (.55, .38, .16), .38, 1)

TORSO = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r', 'neck_01']
tor = sum(B.w[g] for g in TORSO) > .5
zs, ys = B.co[tor, 2], B.co[tor, 1]
zb = np.linspace(.9, 1.6, 36)
yb = np.array([ys[np.abs(zs - z) < .02].mean() for z in zb])
yb = np.polyval(np.polyfit(zb, yb, 3), zb)  # a smooth centre line: a jittery one shows as bands on the plates
yc = lambda z: np.interp(z, zb, yb)  # torso centre line, front to back


def torso_rays(z, th):
    org = np.stack([np.zeros_like(z), yc(z), z], -1)
    d = np.stack([np.sin(th), -np.cos(th), np.zeros_like(th)], -1)
    return org, d


def outward(n, d):
    return n * np.sign((n * d).sum(-1, keepdims=True))


def smoothstep(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


bvh_torso = B.bvh(TORSO)
built = []

# ---------------------------------------------------------------- soft layers
legs = sum(B.w[g] for s in 'lr' for g in (f'thigh_{s}', f'calf_{s}', f'foot_{s}', f'ball_{s}')) + B.w['pelvis']
hose = G.extract('kael_hose', B, (legs > .3) & (B.co[:, 2] < 1.02), .006, cuts=[((0, 0, 1.0), (0, 0, 1))], smooth_iters=5, mat=WOOL)
built.append(G.plate(hose, .002, rim=0, subdiv=0, bevel=False))

# Boots: a shell down the shin that turns forward along the foot, so the toes vanish into a toe box.
for s in 'lr':
    _, an = B.bone(f'calf_{s}')
    k0, _ = B.bone(f'calf_{s}')
    f0, f1 = B.bone(f'ball_{s}')
    top = k0 + (an - k0) * ((k0[2] - .46) / (k0[2] - an[2]))
    # Review 1: one tube round the ankle crossed itself on the inside of the bend and showed as a fin. The boot is
    # now a shaft down to the ankle and a foot shell from the heel to the toe box, overlapping at the ankle.
    foot_bvh = B.bvh([f'calf_{s}', f'foot_{s}', f'ball_{s}'])
    shaft = G.tube([top, an + np.array([0, .005, .02]), an + np.array([0, 0, -.045])], 40, foot_bvh, .011, samples=24)
    shaft[..., 2] = np.maximum(shaft[..., 2], .004)
    sh_ob = G.grid_mesh(f'kael_boot_shaft_{s}', shaft, wrap_v=True, mat=LEATHER)
    built.append(G.plate(sh_ob, .004, rim=.004, subdiv=1))
    path = [an + np.array([0, .065, -.05]), an + np.array([0, .02, -.06]), (an + f0) / 2 + np.array([0, 0, -.02]), f0 + np.array([0, 0, -.005]), f1 + np.array([0, -.018, -.004])]
    pts = G.tube(path, 40, B.bvh([f'foot_{s}', f'ball_{s}']), .011, ref=(0, 0, 1), reach=.12, samples=40, taper_end=.03, taper_start=.025)  # foot skin only: rays up the calf threw spikes
    # Gate D review 1: the boot was a rounded block without sole or heel. A stitched sole slab runs under the
    # foot part of the shell, thicker at the heel, and the boot sits on it.
    foot = np.where(pts[..., 2].min(1) < .03)[0]
    cen = pts[foot].mean(1); cen[:, 2] = 0
    fwd = (f1 - an)[:2] / np.linalg.norm((f1 - an)[:2])                        # one frame for the whole sole: a per-sample
    lat = np.repeat([[-fwd[1], fwd[0], 0]], len(foot), 0)                      # tangent flipped where the shell turns down
    u = np.linspace(0, 1, len(foot))
    floor = .02 + .014 * (1 - smoothstep(u, .3, .42))                           # heel step behind the arch
    low = pts[foot, :, 2] < floor[:, None] + .035                               # width of the shell at sole level, not at the ankle
    halfw = np.where(low, np.abs(((pts[foot] - cen[:, None]) * lat[:, None]).sum(-1)), 0).max(1) + .002
    halfw[-3:] *= np.array([.9, .75, .5])                                       # the sole rounds off at the toe
    prof = [[(-w, .003), (w, .003), (w, f + .004), (-w, f + .004)] for w, f in zip(halfw, floor)]
    sole = G.sweep(f'kael_sole_{s}', cen, lat, np.repeat([[0, 0, 1.]], len(foot), 0), prof, mat=LEATHER, smooth=False)
    built.append(sole)
    pts[..., 2] = np.maximum(pts[..., 2], .004)  # the shell's underside sits inside the sole slab
    boot = G.grid_mesh(f'kael_boot_{s}', pts, wrap_v=True, mat=LEATHER)
    built.append(G.plate(boot, .004, rim=.004, subdiv=1))

under = np.zeros(len(B.co), bool)
hands = {s: sum(B.w[g] for g in B.w if g.endswith('_' + s) and any(k in g for k in ('hand', 'index', 'middle', 'ring', 'pinky', 'thumb'))) for s in 'lr'}
for s in 'lr':
    e, w = B.bone(f'lowerarm_{s}')
    axis = (w - e) / np.linalg.norm(w - e)
    cuff = w - axis * .07
    near = (B.w[f'lowerarm_{s}'] > .1) & (np.linalg.norm(B.co - w, axis=1) < .14)
    g = G.extract(f'kael_glove_{s}', B, (hands[s] > .3) | near, .0025, cuts=[(cuff, -axis)], smooth_iters=2, mat=LEATHER)  # review 2: tubular fingers
    built.append(G.plate(g, .002, rim=0, subdiv=1, bevel=False))
    under |= (hands[s] > .5) | (near & (((B.co - cuff) @ axis) > .004))
under |= B.co[:, 2] < .14  # review 2: toes and nails have little leg weight and showed through the toe cap
# Gate D review 1 (blocking): hands and feet showed through gloves and boots. Masked off under them.
vg = body_ob.vertex_groups.new(name='under_gear')
vg.add([int(i) for i in np.where(under)[0]], 1., 'REPLACE')
mk = body_ob.modifiers.new('under_gear', 'MASK')
mk.vertex_group, mk.invert_vertex_group = 'under_gear', True

# Mail sleeves from inside the shoulder to past the elbow.
for s in 'lr':
    sh, el = B.bone(f'upperarm_{s}')
    _, wr = B.bone(f'lowerarm_{s}')
    p0 = sh + (sh - el) * .15
    p1 = el + (wr - el) * .25
    org, d = G.cylinder(p0, p1, np.array([0, 0, 1.]), np.linspace(0, 1, 40), np.linspace(0, 2 * np.pi, 48, endpoint=False))
    bv = B.bvh([f'upperarm_{s}', f'lowerarm_{s}', f'clavicle_{s}'])
    r = G.forge(G.cast(bv, org, d), .007, smooth=(1.5, 1.5), wrap_v=True)
    m = G.grid_mesh(f'kael_mail_sleeve_{s}', org + d * r[..., None], wrap_v=True, mat=MAIL)
    built.append(G.plate(m, .003, rim=0, subdiv=1))

# Mail skirt: hangs straight from the hips and flares a little to mid-thigh.
th = np.linspace(0, 2 * np.pi, 72, endpoint=False)
zt = np.linspace(.70, 1.02, 30)
Z, TH = np.meshgrid(zt, th, indexing='ij')
org, d = torso_rays(Z, TH)
hips = B.bvh(['pelvis', 'thigh_l', 'thigh_r', 'spine_01'])
r = G.cast(hips, org, d)
top = np.nanmax(np.where(Z > .86, r, np.nan), axis=0)
r = np.broadcast_to(top, r.shape).copy()  # hang straight from the widest point of the hips
R = G.forge(r, .01, smooth=(1, 2), wrap_v=True) + .012 * smoothstep(.9 - Z, 0, .2)  # review 1: .035 read as a lampshade
skirt = G.grid_mesh('kael_mail_skirt', org + d * R[..., None], wrap_v=True, mat=MAIL)
built.append(G.plate(skirt, .003, rim=0, subdiv=1))

# Gambeson stand collar showing above the breastplate.
n0, n1 = B.bone('neck_01')
th = np.linspace(0, 2 * np.pi, 48, endpoint=False)
org, d = G.cylinder(np.array([0, yc(1.46), 1.46]), np.array([0, n0[1] - .005, 1.525]), np.array([0, -1., 0]), np.linspace(0, 1, 12), th)
r = G.cast(B.bvh(['neck_01', 'spine_03', 'clavicle_l', 'clavicle_r', 'head']), org, d)
r = np.minimum(r, .072)
collar = G.grid_mesh('kael_gambeson_collar', org + d * G.forge(r, .01, smooth=(2, 2), wrap_v=True)[..., None], wrap_v=True, mat=GAMBESON)
built.append(G.plate(collar, .008, rim=.007, subdiv=1))
# Review 1: skin showed between collar, cloak and pauldrons. The gambeson body covers the torso and the
# shoulders under every plate, cut at mid upper arm where the mail sleeve takes over.
arm_cuts = []
for s in 'lr':
    sh_, el_ = B.bone(f'upperarm_{s}')
    ax_ = (el_ - sh_) / np.linalg.norm(el_ - sh_)
    arm_cuts.append((sh_ + ax_ * .11, ax_))
gkeep = (sum(B.w[g] for g in TORSO + ['upperarm_l', 'upperarm_r']) > .3) & (B.co[:, 2] > 1.06)
gamb = G.extract('kael_gambeson', B, gkeep, .004, cuts=arm_cuts, smooth_iters=4, mat=GAMBESON)
built.append(G.plate(gamb, .003, rim=0, subdiv=0, bevel=False))

# ---------------------------------------------------------------- cuirass


def torso_plate(name, th, top, bottom, offset, nu=56, ridge=0.):
    u = np.linspace(0, 1, nu)
    U, TH = np.meshgrid(u, th, indexing='ij')
    Z = bottom(TH) + U * (top(TH) - bottom(TH))
    org, d = torso_rays(Z, TH)
    r = G.cast(bvh_torso, org, d)
    R = G.forge(r, offset, smooth=(5, 5), dilate=3)
    R += ridge * np.exp(-(np.angle(np.exp(1j * TH)) / D(13)) ** 2) * smoothstep(U, .15, .5)
    pts = org + d * R[..., None]
    ob = G.grid_mesh(name, pts, mat=STEEL)
    G.plate(ob, .003, rim=.003)
    n = outward(G.grid_normals(pts), d)
    sel = (slice(nu - 4, nu - 3), slice(2, None, 4))
    rv = G.rivets(name + '_rivets', pts[sel].reshape(-1, 3) + n[sel].reshape(-1, 3) * .003, n[sel].reshape(-1, 3), mat=STEEL, parent=ob)
    return ob, pts


ath = lambda t: np.abs(np.angle(np.exp(1j * t)))
breast_top = lambda t: 1.462 + .03 * smoothstep(ath(t), 0, D(32)) - .2 * smoothstep(ath(t), D(52), D(98))
breast_bot = lambda t: 1.035 + .025 * smoothstep(ath(t), 0, D(70))
# Review 2: breast and faulds read as one cylinder. The plate tucks in towards the waist (the faulds flare out
# from under it) and the central ridge is a visible crease.
breast, bpts = torso_plate('kael_breastplate', np.linspace(-D(104), D(104), 72), breast_top, breast_bot, (.012 + .014 * smoothstep(np.linspace(0, 1, 56), .1, .55))[:, None], ridge=.011)
back_top = lambda t: 1.49 + .02 * smoothstep(np.pi - ath(t), 0, D(35)) * 0 - .03 * np.exp(-((np.pi - ath(t)) / D(25)) ** 2) - .19 * smoothstep(np.pi - ath(t), D(55), D(100))
back_bot = lambda t: 1.05 + 0 * t
back, _ = torso_plate('kael_backplate', np.linspace(D(76), D(284), 72), back_top, back_bot, .023)
built += [breast, back]

# Faulds: three lames hanging from the waist, each tucked under the one above.
th = np.linspace(-D(150), D(150), 80)
for k, (z0, z1) in enumerate([(.99, 1.05), (.94, 1.00), (.89, .95)]):
    Z, TH = np.meshgrid(np.linspace(z0, z1, 10), th, indexing='ij')
    org, d = torso_rays(Z, TH)
    col = np.interp(np.mod(th, 2 * np.pi), np.linspace(0, 2 * np.pi, 73), np.append(top, top[0]))
    # hang vertically like a skirt from the widest point of the hips, not over belly and buttocks
    R = G.forge(np.broadcast_to(col, Z.shape).copy(), .03 - .004 * k, smooth=(1, 3)) + .01 * (1 - (Z - z0) / (z1 - z0))
    pts = org + d * R[..., None]
    lame = G.grid_mesh(f'kael_fauld_{k}', pts, mat=STEEL)
    G.plate(lame, .0025, rim=.0025)
    n = outward(G.grid_normals(pts), d)
    sel = (slice(7, 8), slice(3, None, 6))
    G.rivets(f'kael_fauld_{k}_rivets', pts[sel].reshape(-1, 3) + n[sel].reshape(-1, 3) * .003, n[sel].reshape(-1, 3), mat=STEEL, parent=lame)
    built.append(lame)

# Belt over the waist seam.
Z, TH = np.meshgrid(np.linspace(1.015, 1.06, 6), np.linspace(0, 2 * np.pi, 96, endpoint=False), indexing='ij')
org, d = torso_rays(Z, TH)
r = G.cast(bvh_torso, org, d)
col = np.nanmax(r, axis=0)
belt = G.grid_mesh('kael_belt', org + d * (G.forge(np.broadcast_to(col, r.shape).copy(), .043, smooth=(0, 2), wrap_v=True))[..., None], wrap_v=True, mat=LEATHER)
built.append(G.plate(belt, .005, rim=0, subdiv=1))

# ---------------------------------------------------------------- arms
for s, sign in (('l', 1), ('r', -1)):
    sh, el = B.bone(f'upperarm_{s}')
    _, wr = B.bone(f'lowerarm_{s}')
    a = (el - sh) / np.linalg.norm(el - sh)
    up = np.array([0, 0, 1.]) - a * a[2]; up /= np.linalg.norm(up)
    bv = B.bvh([f'upperarm_{s}', f'clavicle_{s}', 'spine_03'])
    c = sh + np.array([-sign * .01, 0, -.005])
    # Pauldron: cap over the shoulder and three lames down the arm, each tucked under the one above.
    bands = [('cap', 78, 124, .034, 98), ('lame0', 64, 82, .031, 114), ('lame1', 50, 68, .029, 118), ('lame2', 37, 54, .027, 120)]
    for name, f0, f1, off, wrap in bands:
        psi = D(np.linspace(-wrap, wrap, 64))
        top = f1 - (24 if name == 'cap' else 4) * (psi / D(wrap)) ** 2   # a rounded cap, not a lapel
        PH = D(f0) + np.linspace(0, 1, 14)[:, None] * (D(top) - D(f0))[None]
        a_, u_, v_ = G.frame(a, up)
        PS = np.broadcast_to(psi, PH.shape)
        d = np.cos(PH)[..., None] * a_ + np.sin(PH)[..., None] * (np.cos(PS)[..., None] * u_ + np.sin(PS)[..., None] * v_)
        org = np.broadcast_to(c, d.shape).copy()
        phi = PH[:, 0]
        r = G.cast(bv, org, d, reach=.3)
        R = G.forge(r, off, smooth=(3, 4), dilate=2) + .008 * (1 - np.linspace(0, 1, 14))[:, None]
        pts = org + d * R[..., None]
        ob = G.grid_mesh(f'kael_pauldron_{s}_{name}', pts, mat=STEEL)
        G.plate(ob, .003, rim=.003)
        n = outward(G.grid_normals(pts), d)
        sel = (slice(3, 4), slice(4, None, 9))
        G.rivets(ob.name + '_rivets', pts[sel].reshape(-1, 3) + n[sel].reshape(-1, 3) * .003, n[sel].reshape(-1, 3), mat=STEEL, parent=ob)
        G.bone_parent(ob, rig, f'upperarm_{s}')
        built.append(ob)
    # Couter: a cop over the point of the elbow.
    b = (wr - el) / np.linalg.norm(wr - el)
    tip = a - b; tip /= np.linalg.norm(tip)
    org, d = G.sphere(el, tip, a, D(np.linspace(0, 68, 18)), D(np.linspace(0, 360, 48, endpoint=False)))
    r = G.cast(B.bvh([f'upperarm_{s}', f'lowerarm_{s}']), org, d, reach=.25)
    pts = org + d * G.forge(r, .03, smooth=(2, 3), wrap_v=True)[..., None]  # review 2: at .02 it sat flush with the mail sleeve
    cop = G.grid_mesh(f'kael_couter_{s}', pts, wrap_v=True, mat=STEEL)
    G.plate(cop, .003, rim=.003)
    G.bone_parent(cop, rig, f'lowerarm_{s}')
    built.append(cop)
    # Vambrace: closed tube on the forearm that flares at the wrist.
    t = np.linspace(.2, .93, 30)
    org, d = G.cylinder(el, wr, np.array([0, 0, 1.]), t, np.linspace(0, 2 * np.pi, 48, endpoint=False))
    r = G.cast(B.bvh([f'lowerarm_{s}']), org, d, reach=.25)
    R = G.forge(r, .011, smooth=(2, 3), wrap_v=True) + .004 * smoothstep(t, .75, .93)[:, None]
    vam = G.grid_mesh(f'kael_vambrace_{s}', org + d * R[..., None], wrap_v=True, mat=STEEL)
    G.plate(vam, .003, rim=.003)
    G.bone_parent(vam, rig, f'lowerarm_{s}')
    built.append(vam)

# ---------------------------------------------------------------- legs
for s in 'lr':
    hp, kn = B.bone(f'thigh_{s}')
    _, an = B.bone(f'calf_{s}')
    fwd = np.array([0, -1., 0])
    # Cuisse over the front and sides of the thigh.
    t = np.linspace(.12, .9, 36)
    org, d = G.cylinder(hp, kn, fwd, t, D(np.linspace(-115, 115, 56)))
    r = G.cast(B.bvh([f'thigh_{s}']), org, d, reach=.3)
    cu = G.grid_mesh(f'kael_cuisse_{s}', org + d * G.forge(r, .018, smooth=(2, 3))[..., None], mat=STEEL)
    G.plate(cu, .003, rim=.003)
    G.bone_parent(cu, rig, f'thigh_{s}')
    built.append(cu)
    # Poleyn: a cop over the knee.
    PH, PS = np.meshgrid(D(np.linspace(0, 62, 16)), D(np.linspace(0, 360, 48, endpoint=False)), indexing='ij')
    org, d = G.sphere(kn + np.array([0, -.01, 0]), fwd, np.array([0, 0, 1.]), PH[:, 0], PS[0])
    r = G.cast(B.bvh([f'thigh_{s}', f'calf_{s}']), org, d, reach=.25)
    # The upper rim tucks under the cuisse (offset .018): drop the poleyn towards the skin there.
    R = G.forge(r, 0, smooth=(2, 3), wrap_v=True) + .026 - .015 * smoothstep(PH, D(25), D(62)) * smoothstep(np.cos(PS), -.6, .3)
    R[0] = R[0].mean()  # the max filter wraps along phi too, so the pole row must be levelled again
    R[1] = (R[1] + R[0]) / 2
    po = G.grid_mesh(f'kael_poleyn_{s}', org + d * R[..., None], wrap_v=True, mat=STEEL)
    # All the phi=0 rays meet at the pole: merge them into one vertex, or solidify throws spikes off the knee.
    import bmesh
    bm = bmesh.new(); bm.from_mesh(po.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.to_mesh(po.data); bm.free()
    G.plate(po, .003, rim=.0035, bevel=False)
    G.bone_parent(po, rig, f'calf_{s}')
    built.append(po)
    # Greave over the shin only, strapped over the boot.
    t = np.linspace(.1, .78, 36)  # review 1: it ran over the instep as a wedge and made the calf as wide as the thigh
    org, d = G.cylinder(kn, an, fwd, t, D(np.linspace(-88, 88, 48)))
    r = G.cast(B.bvh([f'calf_{s}']), org, d, reach=.25)
    gr = G.grid_mesh(f'kael_greave_{s}', org + d * G.forge(r, .013, smooth=(2, 3))[..., None], mat=STEEL)
    G.plate(gr, .003, rim=.003)
    G.bone_parent(gr, rig, f'calf_{s}')
    built.append(gr)

for ob in (breast, back):
    G.bone_parent(ob, rig, 'spine_03')
for ob in [belt] + [o for o in built if o.name.startswith('kael_fauld')]:
    G.bone_parent(ob, rig, 'pelvis')
for ob in built:
    if ob.parent is None:  # hose, boots, gloves, mail, collar
        G.skin(ob, B, rig)
print('GEAR', len(built), 'pieces:', ', '.join(sorted({o.name.rsplit('_', 1)[0] for o in built})))

rig.data.pose_position = 'POSE'


def turn(bone, axis, deg):
    """Rotate a pose bone about a world axis through its head (the children follow)."""
    from mathutils import Matrix
    pb = rig.pose.bones[bone]
    h = pb.head.copy()
    R = Matrix.Translation(h) @ Matrix.Rotation(math.radians(deg), 4, Vector(axis)) @ Matrix.Translation(-h)
    pb.matrix = R @ pb.matrix
    bpy.context.view_layer.update()


# Presentation pose as in the turnaround sheet: arms down near the body, elbows a little bent.
if '--apose' not in ARGS:
    for s_, sign in (('l', 1), ('r', -1)):
        turn(f'upperarm_{s_}', (0, 1, 0), 30 * sign)
        turn(f'lowerarm_{s_}', (1, 0, 0), 12)
# ---------------------------------------------------------------- baldric and sword
# Built on the presentation pose, so the strap clears the posed pauldron and the scabbard the posed hand.
# The baldric runs from the right shoulder across the breastplate to the left hip and back round; a brass
# frame buckle sits high on the right chest. The sword (hand-and-a-half, 90 cm blade with a fuller, straight
# guard, wheel pommel) hangs in its scabbard at the left hip from two straps off the baldric.
BLADE = G.material('blade', (.5, .5, .5), .3, 1)
SCAB = G.material('scabbard', (.045, .03, .022), .55)
outer = [o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith(
    ('kael_breastplate', 'kael_backplate', 'kael_belt', 'kael_fauld', 'kael_gambeson', 'kael_pauldron_r'))
    and not o.name.endswith('rivets')]
axis_pt = lambda p: np.array([0, yc(p[2]), p[2]])
ctrl = [(-.16, yc(1.46) - .085, 1.47), (-.07, yc(1.35) - .15, 1.36), (.03, yc(1.22) - .16, 1.22), (.13, yc(1.10) - .14, 1.09),
        (.19, yc(1.0) - .09, 1.01), (.23, yc(1.0), .99), (.17, yc(1.02) + .12, 1.02), (.06, yc(1.15) + .15, 1.14),
        (-.05, yc(1.3) + .15, 1.3), (-.15, yc(1.42) + .11, 1.43), (-.17, yc(1.48), 1.49)]  # over the shoulder, outside the collar
# Start every control point outside the armour so the snap lands on the outer face, never on the skin below.
ctrl = [np.array(c) + [0, 0, .07] if c[2] >= 1.45 else axis_pt(np.array(c)) + (np.array(c) - axis_pt(np.array(c))) * 1.6 for c in ctrl]
bc, bt, bn = G.wrap_path(ctrl, [G.bvh_of(outer), bvh_torso], .0035, axis_pt, samples=220)
baldric = G.strap('kael_baldric', bc, bt, bn, .045, .004, mat=LEATHER)
G.bone_parent(baldric, rig, 'spine_03')
# Buckle: a rounded brass frame with its prong, high on the right chest.
k = int(np.argmin(np.linalg.norm(bc - np.array([-.085, yc(1.38) - .15, 1.38]), axis=1)))
parts = G.buckle('kael_buckle', bc[k] + bn[k] * .004, bt[k], bn[k], .031, .025, mat=BRASS)
for o in parts:
    G.bone_parent(o, rig, 'spine_03')

# Sword frame: A runs down the blade, E across the edges (front to back as it hangs), F out of the flat.
A = np.array([.12, .55, -1.]); A /= np.linalg.norm(A)
E = np.cross([1, 0, 0], A); E /= np.linalg.norm(E)
F = np.cross(A, E)
def blade_w(s):
    return np.where(s < .88, .026 + (.015 - .026) * s / .88, .015 * np.sqrt(np.clip(1 - (s - .88) / .12, .0004, 1)))
def sword_parts(G0):
    """Build hilt, blade and scabbard with the guard centre at G0; returns the objects."""
    obs = []
    hs = np.linspace(0, 1, 90)
    half = [(1, 0), (.75, .45), (.42, 1), (.25, None), (0, None), (-.25, None), (-.42, 1), (-.75, .45), (-1, 0)]
    prof = []
    for s_ in hs:
        w, t = float(blade_w(s_)), .0032 + (.0018 - .0032) * s_
        fd = .0012 * (1 - np.clip((s_ - .72) / .06, 0, 1)) / t
        top = [(x * w, (1 - fd if y is None else y) * t) for x, y in half]
        prof.append(top + [(x, -y) for x, y in top[-2:0:-1]])
    obs.append(G.sweep('kael_sword_blade', G0 + np.outer(hs * .90, A), np.repeat(E[None], 90, 0), np.repeat(F[None], 90, 0), prof, mat=BLADE))
    # Guard: a straight bar, a little thicker at the ends.
    ge = np.linspace(-.1, .1, 25)
    a16 = np.linspace(0, 2 * np.pi, 16, endpoint=False)
    sq = np.stack([np.sign(np.cos(a16)) * np.abs(np.cos(a16)) ** .3, np.sign(np.sin(a16)) * np.abs(np.sin(a16)) ** .3], 1)
    gp = [sq * [.006 + .002 * (x / .1) ** 4, .0075 + .002 * (x / .1) ** 4] for x in ge]
    obs.append(G.sweep('kael_sword_guard', G0 - A * .008 + np.outer(ge, E), np.repeat(-A[None], 25, 0), np.repeat(F[None], 25, 0), gp, mat=STEEL))
    # Grip: 20 cm, leather wound in a helix.
    n = 160
    gs = np.linspace(0, 1, n)
    a20 = np.linspace(0, 2 * np.pi, 20, endpoint=False)
    gpro = []
    for s_ in gs:
        r = .0125 + .0015 * np.sin(np.pi * s_) + .0007 * (.5 + .5 * np.cos(a20 - 2 * np.pi * 11 * s_)) ** 6
        gpro.append(np.stack([np.cos(a20) * r * 1.1, np.sin(a20) * r * .92], 1))
    obs.append(G.sweep('kael_sword_grip', G0 - A * .016 - np.outer(gs * .2, A), np.repeat(E[None], n, 0), np.repeat(F[None], n, 0), gpro, mat=LEATHER))
    # Wheel pommel, its faces turned the same way as the flat of the blade, with a raised centre boss.
    pc = G0 - A * (.216 + .025)
    obs.append(G.lathe('kael_sword_pommel', pc - F * .011, F, A, [(0, .008), (.0005, .013), (.003, .0145), (.004, .021), (.007, .025),
                       (.015, .025), (.018, .021), (.019, .0145), (.0215, .013), (.022, .008)], segs=40, mat=STEEL))
    # Scabbard: leather over wood round the blade, steel locket at the throat and chape at the tip, two bands.
    m = 80
    ss = np.linspace(0, 1, m)
    hh = .004 + ss * .931
    a24 = np.linspace(0, 2 * np.pi, 24, endpoint=False)
    def sc_prof(scale=1., lo=0., hi=1., n=m):
        u = np.linspace(lo, hi, n)
        h = .004 + u * .931
        w = blade_w(np.clip((h - .004) / .90, 0, 1)) + .008
        t = .0125 - .004 * u
        tipf = np.clip(1 - (h - .90) / .035, .15, 1)
        return h, [np.stack([np.cos(a24) * wi * scale * f, np.sin(a24) * ti * scale * f], 1) for wi, ti, f in zip(w, t, tipf)]
    def scab(name, scale, lo, hi, mat, n):
        h, pr = sc_prof(scale, lo, hi, n)
        return G.sweep(name, G0 + np.outer(h, A), np.repeat(E[None], n, 0), np.repeat(F[None], n, 0), pr, mat=mat)
    obs.append(scab('kael_scabbard', 1., 0, 1, SCAB, m))
    obs.append(scab('kael_scabbard_locket', 1.07, 0, .05, STEEL, 6))
    obs.append(scab('kael_scabbard_chape', 1.07, .92, 1, STEEL, 10))
    for i, lo in enumerate((.12, .30)):
        obs.append(scab(f'kael_scabbard_band{i}', 1.1, lo, lo + .022, LEATHER, 4))
    return obs

# Hang it at the left hip, pushed out until it clears the hip, thigh and posed hand.
clear_bvh = G.bvh_of([body_ob] + [o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('kael_')
                                  and not o.name.startswith(('kael_baldric', 'kael_buckle')) and o.name != 'kael_body'])
probe = [(h, .027 if h >= 0 else (.016 if h > -.21 else .027)) for h in np.linspace(-.24, .93, 60)]  # scabbard, grip, pommel
def clearance(G0):
    pts = [(G0 + A * h, need) for h, need in probe] + [(G0 + E * e, .03) for e in (-.1, -.06, .06, .1)]  # review 1: the guard cut into the glove
    return min(clear_bvh.find_nearest(Vector(p))[3] - need for p, need in pts)
# The hanging left hand sits right at the hip, so the hilt goes just in front of it, as worn on the march.
want = np.array([.25, yc(1.0) - .15, 1.0])
cands = [np.array([x, yc(1.0) + dy, 1.0 + dz]) for dy in np.linspace(-.25, .1, 15) for dz in (-.05, 0, .03)
         for x in np.arange(.2, .4, .01)]
G0 = min((c for c in cands if clearance(c) >= 0), key=lambda c: np.linalg.norm(c - want))
print('SWORD guard at', G0.round(3), 'yc', round(float(yc(1.0)), 3))
sword = sword_parts(G0)
# Two hanging straps from the baldric to the scabbard, on its body side.
side = -F if F[0] > 0 else F
for i, h in enumerate((.131, .311)):
    ring_pt = G0 + A * h + side * .016
    j = int(np.argmin(np.linalg.norm(bc - ring_pt, axis=1)))
    a_, b_ = bc[j] - bn[j] * .002, ring_pt
    line = np.linspace(a_, b_, 12) + np.outer(np.sin(np.linspace(0, np.pi, 12)), [0, 0, -.012])
    lt = np.gradient(line, axis=0); lt /= np.linalg.norm(lt, axis=1, keepdims=True)
    ln = np.cross(lt, [0, 0, 1.]); ln = ln / np.linalg.norm(ln, axis=1, keepdims=True)
    sword.append(G.strap(f'kael_sword_hanger{i}', line, lt, ln, .018, .003, closed=False, mat=LEATHER))
for o in sword:
    G.bone_parent(o, rig, 'pelvis')

# ---------------------------------------------------------------- pouch
# Leather pouch on the right hip, hung from the belt over the faulds: body, flap, closing strap and buckle.
hip = G.bvh_of([o for o in bpy.data.objects if o.type == 'MESH' and (o.name.startswith('kael_fauld') or o.name in ('kael_belt', 'kael_mail_skirt'))
                and not o.name.endswith('rivets')])
out_h = np.array([np.sin(D(-42)), -np.cos(D(-42)), 0.])           # his right front, clear of the hanging hand
def hip_surface(z):
    o = np.array([0, yc(z), z])
    hit = hip.ray_cast(Vector(o + out_h * .5), Vector(-out_h), .5)[0]
    return np.array(hit) if hit is not None else o + out_h * .25
top_p, bot_p = hip_surface(1.0), hip_surface(.90)
Zp = top_p - bot_p; Zp /= np.linalg.norm(Zp)                      # follows the flare of the faulds
Xp = np.cross(Zp, out_h); Xp /= np.linalg.norm(Xp)
Yp = np.cross(Xp, Zp)                                              # out from the hip
pc = top_p - Zp * .07 + Yp * .036
pouch = [G.box('kael_pouch', pc, Xp, Yp, Zp, (.16, .06, .13), .012, LEATHER),
         G.box('kael_pouch_flap', pc + Yp * .034 + Zp * .023, Xp, Yp, Zp, (.168, .008, .085), .004, LEATHER)]
line = np.linspace(pc + Yp * .04 + Zp * .066, pc + Yp * .033 - Zp * .045, 10)
pouch.append(G.strap('kael_pouch_strap', line, np.repeat(-Zp[None], 10, 0), np.repeat(Yp[None], 10, 0), .02, .003, closed=False, mat=LEATHER))
pouch += G.buckle('kael_pouch_buckle', pc + Yp * .0425 - Zp * .02, -Zp, Yp, .015, .012, wire=.0018, mat=BRASS)
belt_p = hip_surface(1.04)
loop = np.array([pc - Yp * .02 + Zp * .06, belt_p + Yp * .004 - [0, 0, .03], belt_p + Yp * .004, belt_p + Yp * .004 + [0, 0, .028]])
lc, _ = G.spline(loop, 16)
lt = np.gradient(lc, axis=0); lt /= np.linalg.norm(lt, axis=1, keepdims=True)
pouch.append(G.strap('kael_pouch_loop', lc, lt, np.repeat(Yp[None], 16, 0), .028, .003, closed=False, mat=LEATHER))
for o in pouch:
    G.bone_parent(o, rig, 'pelvis')

# ---------------------------------------------------------------- belt buckle
# Brass frame buckle a little left of centre, the belt end through it and held by a keeper.
belt_bvh = G.bvh_of([belt])
def belt_pt(th, z=1.0375):
    o, d = np.array([0, yc(z), z]), np.array([np.sin(th), -np.cos(th), 0.])
    hit, n = belt_bvh.ray_cast(Vector(o + d * .5), Vector(-d), .5)[:2]
    return np.array(hit), np.array(n) * np.sign(np.array(n) @ d)
th_b = np.radians(np.linspace(10, 36, 14))
bp_ = np.array([belt_pt(t)[0] for t in th_b]); bn_ = np.array([belt_pt(t)[1] for t in th_b])
btt = np.gradient(bp_, axis=0); btt /= np.linalg.norm(btt, axis=1, keepdims=True)
belt_bits = G.buckle('kael_belt_buckle', bp_[1] + bn_[1] * .0045, btt[1], bn_[1], .032, .026, wire=.0035, mat=BRASS)
belt_bits.append(G.strap('kael_belt_tip', bp_[2:] + bn_[2:] * .0035, btt[2:], bn_[2:], .040, .004, closed=False, mat=LEATHER))
kb = np.cross(btt[7], bn_[7])
belt_bits.append(G.box('kael_belt_keeper', bp_[7] + bn_[7] * .006, btt[7], bn_[7], kb, (.012, .012, .054), .003, LEATHER))
for o in belt_bits:
    G.bone_parent(o, rig, 'pelvis')

# ---------------------------------------------------------------- gauntlet plates
# Steel plates over the knuckles of each finger and across the back of the hand, cast on the posed glove.
def bone_ht(n):
    pb_ = rig.pose.bones[n]
    return np.array(rig.matrix_world @ pb_.head), np.array(rig.matrix_world @ pb_.tail)
for s_, sgn in (('l', -1), ('r', 1)):
    gb = G.bvh_of([bpy.data.objects[f'kael_glove_{s_}']])
    ih, _ = bone_ht(f'index_01_{s_}'); ph, _ = bone_ht(f'pinky_01_{s_}'); hh, _ = bone_ht(f'hand_{s_}')
    kn = (ih + ph) / 2
    along = kn - hh; along /= np.linalg.norm(along)
    across = ih - ph; across /= np.linalg.norm(across)
    dorsal = sgn * np.cross(along, across); dorsal /= np.linalg.norm(dorsal)
    print('GAUNTLET', s_, 'dorsal', dorsal.round(2))
    # Review 1: per-finger chips floated over the fingers; one plate now runs from the wrist to the knuckles.
    org, d = G.cylinder(hh + along * .03, kn + along * .016, dorsal, np.linspace(0, 1, 16), np.radians(np.linspace(-58, 58, 22)))
    R = G.forge(G.cast(gb, org, d, reach=.05), .003, smooth=(1, 1.5))
    ob = G.grid_mesh(f'kael_gauntlet_back_{s_}', org + d * R[..., None], mat=STEEL)
    G.plate(ob, .0018, rim=.0015, mat_rim=STEEL)
    G.bone_parent(ob, rig, f'hand_{s_}')
    # Review 2: a mitten is not a gauntlet. One lame over the first phalanx of each finger, cast on the glove
    # with the hand's own dorsal direction so it cannot float off (the thumb's frame came out sideways: no lame).
    for fn in ('index', 'middle', 'ring', 'pinky'):
        fb = f'{fn}_01_{s_}'
        fh, ft = bone_ht(fb)
        org, d = G.cylinder(fh + (ft - fh) * .12, fh + (ft - fh) * .88, dorsal, np.linspace(0, 1, 8), np.radians(np.linspace(-60, 60, 14)))
        R = G.forge(G.cast(gb, org, d, reach=.06), .0015, smooth=(1, 1))
        lame = G.grid_mesh(f'kael_gauntlet_{fn}_{s_}', org + d * R[..., None], mat=STEEL)
        G.plate(lame, .0015, rim=.0012, mat_rim=STEEL)
        G.bone_parent(lame, rig, fb)

# ---------------------------------------------------------------- shield
# Long kite shield on the left forearm: a curved board (red field in front, bare planks behind), an iron
# edging channel with rivets, and leather straps behind. The painted lion is a Gate E texture. It hangs
# with the arm, so the review views hide it and it gets views of its own.
PAINT = G.material('shield_paint', (.22, .03, .025), .7)
WOOD = G.material('shield_wood', (.16, .1, .06), .75)
SL, SW, SR = 1.05, .52, .6                                           # length, width, curvature radius
hw = lambda t: SW / 2 * (1 - t ** 1.8) ** .75
pb = rig.pose.bones['lowerarm_l']
elbow, wrist = np.array(rig.matrix_world @ pb.head), np.array(rig.matrix_world @ pb.tail)
Dd = wrist - elbow; Dd /= np.linalg.norm(Dd)                         # down the shield, along the forearm
nn = np.array([math.cos(D(35)), -math.sin(D(35)), 0.]); nn -= (nn @ Dd) * Dd; nn /= np.linalg.norm(nn)  # review 2: faces front-left, so it covers the hip and the hilt hangs behind it
Ss = np.cross(Dd, nn)
SO = elbow + nn * .085 - Dd * .15 * SL                               # review 2: straps clear the vambrace, top edge clear of the pauldron
def shield_pt(s_, t_, depth_off=0.):
    a = s_ * hw(t_)
    along = t_ * SL - .035 * (1 - s_ ** 2) * (1 - t_) ** 2              # the top edge arches up
    nl = nn + (a / SR)[..., None] * Ss if np.ndim(a) else nn + a / SR * Ss
    nl = nl / np.linalg.norm(nl, axis=-1, keepdims=True)
    p = SO + np.asarray(a)[..., None] * Ss + np.asarray(along)[..., None] * Dd - (np.asarray(a) ** 2 / (2 * SR))[..., None] * nn
    return p + nl * depth_off, nl
TT, SS_ = np.meshgrid(np.linspace(0, .999, 90), np.linspace(-1, 1, 41), indexing='ij')
SP, _ = shield_pt(SS_, TT)
board = G.grid_mesh('kael_shield', SP, mat=PAINT)
board.data.materials.append(WOOD)
import bmesh
bm = bmesh.new(); bm.from_mesh(board.data); bm.faces.ensure_lookup_table()
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)  # review 1: a flipped patch of the grid solidified to the front
if np.array(bm.faces[len(bm.faces) // 2].normal) @ nn < 0:
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
bm.to_mesh(board.data); bm.free()
so = board.modifiers.new('board', 'SOLIDIFY')
so.thickness, so.offset, so.use_even_offset = .016, -1, True  # review 1: strap hardware showed through the face at .012
so.material_offset, so.material_offset_rim = 1, 1
shield_obs = [board]
# Iron edging: a U channel clasping the board edge all round.
edge = np.concatenate([SP[0, :], SP[1:, -1], SP[-1:0:-1, 0]])
EC, _ = G.spline(edge, 320, closed=True)
ET = np.roll(EC, -1, 0) - np.roll(EC, 1, 0); ET /= np.linalg.norm(ET, axis=1, keepdims=True)
a_e = (EC - SO) @ Ss
EN = nn[None] + (a_e / SR)[:, None] * Ss[None]; EN /= np.linalg.norm(EN, axis=1, keepdims=True)
EI = np.cross(EN, ET)
mid = SO + Dd * .4 * SL
EI *= np.sign(((mid - EC) * EI).sum(1))[:, None]
h, hb = .0085, .006
chan = np.array([(.024, h), (.004, h), (-.0015, h * .6), (-.003, 0), (-.0015, -h * .6), (.004, -h), (.016, -h),
                 (.016, -hb), (.003, -hb), (.0005, 0), (.003, hb), (.024, hb)]) - [0, .006]
shield_obs.append(G.sweep('kael_shield_rim', EC, EI, EN, np.repeat(chan[None], len(EC), 0), closed=True, mat=STEEL))
step = 7
shield_obs.append(G.rivets('kael_shield_rivets', EC[::step] + EI[::step] * .014 + EN[::step] * .0025, EN[::step], .0045, STEEL))
# Straps behind: an elbow strap and a hand grip across, joined by two uprights, with a buckle on the grip.
def back_strap(name, pts_st, width):
    st = np.array(pts_st)
    p, nl = shield_pt(st[:, 0], st[:, 1], -.0185)
    tt = np.gradient(p, axis=0); tt /= np.linalg.norm(tt, axis=1, keepdims=True)
    return G.strap(name, p, tt, -nl, width, .004, closed=False, mat=LEATHER), p, -nl
riv_p, riv_n = [], []
for name, pts_st, w in (('elbow', [(x, .2) for x in np.linspace(-.85, .85, 24)], .035),
                        ('grip', [(x, .45) for x in np.linspace(-.8, .8, 24)], .03),
                        ('upright_l', [(-.3, t) for t in np.linspace(.2, .45, 10)], .03),
                        ('upright_r', [(.3, t) for t in np.linspace(.2, .45, 10)], .03)):
    ob, p, n = back_strap(f'kael_shield_strap_{name}', pts_st, w)
    shield_obs.append(ob)
    for e in (1, -2):
        riv_p.append(p[e] - n[e] * .002); riv_n.append(n[e])
bp, bnl = shield_pt(np.array(.25), np.array(.45), -.0185 - .004)
shield_obs += G.buckle('kael_shield_buckle', bp, Ss, -bnl, .017, .014, wire=.002, mat=BRASS)
shield_obs.append(G.rivets('kael_shield_strap_rivets', -np.array(riv_n) * .0 + np.array(riv_p), riv_n, .004, STEEL))
for o in shield_obs:
    G.bone_parent(o, rig, 'lowerarm_l')
print('SHIELD', len(shield_obs), 'parts; pouch at', pc.round(3))

# ---------------------------------------------------------------- cloak
# Heavy wool over both shoulders, falling to mid-calf behind, shorter and more ragged on the shield side.
# The left flap crosses the chest to a brooch on his right breast. Draped with cloth against the armour.
WOOLRED = G.material('cloak_wool', (.16, .035, .028), .95, sheen=.5)
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
nu, nv = 72, 64
U = np.linspace(0, 1, nu)
V = np.linspace(0, 1, nv)
brooch = np.array([-.075, yc(1.43) - .17, 1.43])
# Thrown back over the shoulders: the front edges start at the throat (the left one crossing to the brooch)
# and sweep behind the arms lower down, so the armour stays in view.
th_left = lambda v: D(-22) + D(175) * smoothstep(v, .02, .42)    # review 2: the flap crosses the chest from the brooch to the left hip
th_right = lambda v: D(-38) - D(70) * smoothstep(v, .05, .3)
hem = lambda t: .33 + .12 * smoothstep(np.cos(t), -1, .2) + .18 * smoothstep(np.sin(t), .2, 1)  # mid-calf behind, short on the shield side
# The cloak drapes against one coarse
# star-shaped hull instead: per height and angle, the outermost body or gear point around the torso axis.
gear = [o for o in bpy.data.objects if o.name.startswith(('kael_breastplate', 'kael_backplate', 'kael_pauldron', 'kael_fauld', 'kael_mail', 'kael_cuisse', 'kael_belt', 'kael_greave', 'kael_boot', 'kael_baldric', 'kael_scabbard'))
        and o.type == 'MESH' and not o.name.endswith('rivets')]
# Review 2 (blocking): the hull took the body in its A-pose rest coordinates, so the A-pose hands at
# ±58 cm set the cloak's width at elbow height. Body and gear are both read posed here.
allp = np.concatenate([np.array([o.matrix_world @ v.co for v in o.evaluated_get(dg).to_mesh().vertices]) for o in [body_ob] + gear])
pz = np.linspace(1.56, .25, 45)                                     # top to bottom: outward normals
pt = np.linspace(0, 2 * np.pi, 64, endpoint=False)
prad = np.full((len(pz), len(pt)), .12)
for k, z in enumerate(pz):
    sl = allp[np.abs(allp[:, 2] - z) < .025]
    if not len(sl):
        continue
    d = sl[:, :2] - [0, yc(z)]
    ang = np.arctan2(d[:, 0], -d[:, 1]) % (2 * np.pi)
    rr = np.hypot(d[:, 0], d[:, 1])
    for m, t in enumerate(pt):
        near = np.abs((ang - t + np.pi) % (2 * np.pi) - np.pi) < D(4)
        if near.any():
            prad[k, m] = rr[near].max()
prad = np.maximum.reduce([np.roll(prad, d, 1) for d in (-1, 0, 1)])  # widen across angle only
# Cloth hangs straight off the widest point above it (the arms); it does not tuck in under them.
phang = prad.copy()
phang[pz <= 1.47] = np.maximum.accumulate(prad[pz <= 1.47], axis=0)
def proxy_r(z, t, rad=None):
    k = np.clip(np.round((1.56 - z) / (1.31 / 44)).astype(int), 0, len(pz) - 1)
    m = np.round((t % (2 * np.pi)) / (2 * np.pi / len(pt))).astype(int) % len(pt)
    return (prad if rad is None else rad)[k, m]
cloak_pts = np.zeros((nv, nu, 3))
for j, v in enumerate(V):
    t0, t1 = th_left(v), th_right(v) + 2 * np.pi
    th = t0 + U * (t1 - t0)
    z_top = 1.52 + .03 * smoothstep(-np.cos(th), 0, 1)                  # higher at the nape
    zr = z_top - v * (z_top - hem(th))
    # Review 2 (blocking): the rest shape fell straight from the convex hull of the pauldrons and the drape
    # swelled it to 16 cm outside the arms. Now it is the star hull at the row's own height, 2 cm proud.
    r = proxy_r(zr, th, phang) + .02
    cloak_pts[j] = np.stack([np.sin(th) * r, yc(zr) - np.cos(th) * r, zr], 1)
tb = np.arctan2(brooch[0], -(brooch[1] - yc(1.43)))
rb = max(np.hypot(brooch[0], brooch[1] - yc(1.43)), float(proxy_r(np.array(1.43), np.array(tb))) + .02)
brooch = np.array([np.sin(tb) * rb, yc(1.43) - np.cos(tb) * rb, 1.43])   # the pin sits on the plate, not in it
# The top of the left flap runs down to the brooch.
for j in range(nv):
    w = np.exp(-(V[j] / .1) ** 2)
    cloak_pts[j, :6] = cloak_pts[j, :6] * (1 - w) + (brooch + (cloak_pts[j, :6] - cloak_pts[0, :6]) * .3) * w
def collide(P):
    """Push points radially clear of the star-shaped armour hull, and off the floor."""
    c = np.stack([np.zeros(len(P)), yc(P[:, 2])], 1)
    dP = P[:, :2] - c
    rP = np.maximum(np.hypot(dP[:, 0], dP[:, 1]), 1e-6)
    need = proxy_r(P[:, 2], np.arctan2(dP[:, 0], -dP[:, 1])) + .009
    P[:, :2] = c + dP * np.maximum(1, need / rP)[:, None]
    P[:, 2] = np.maximum(P[:, 2], .012)
    return P
rest_pts = cloak_pts.copy()
cloak_pts = collide(cloak_pts.reshape(-1, 3)).reshape(cloak_pts.shape)
pinned = np.zeros((nv, nu), bool)
pinned[:2] = True
pinned[2:7, :5] = True
cloak_pts = G.drape(cloak_pts, pinned, collide, rest_pts, slack=0., steps=int(next((a.split('=')[1] for a in ARGS if a.startswith('--frames=')), 400)))
# Gravity folds: a coarse PBD grid never buckles, so vertical pleats grow towards the hem, then clear the armour.
d2 = np.stack([np.sin(np.arctan2(cloak_pts[..., 0], -(cloak_pts[..., 1] - yc(cloak_pts[..., 2])))),
               -np.cos(np.arctan2(cloak_pts[..., 0], -(cloak_pts[..., 1] - yc(cloak_pts[..., 2]))))], -1)
pleat = (.016 * smoothstep(V, .12, .6))[:, None] * np.sin(U[None] * 2 * np.pi * 9 + .4)
cloak_pts[..., :2] += d2 * pleat[..., None]
cloak_pts = collide(cloak_pts.reshape(-1, 3)).reshape(cloak_pts.shape)
cloak = G.grid_mesh('kael_cloak', cloak_pts.transpose(1, 0, 2), mat=WOOLRED)
_c = np.array([v.co for v in cloak.data.vertices]); print('CLOAKBOX', _c.min(0).round(3), _c.max(0).round(3))
# Ragged hem: one continuous torn edge with a few deeper rips, no punched holes (review 1: the per-face
# holes and droplets read as stamped-out paint; the fraying and moth holes are an alpha texture in Gate E).
rng = np.random.default_rng(7)
rag = .92 - .04 * (np.sin(np.arange(nu) * 1.7) * .5 + .5) - .03 * np.convolve(rng.random(nu + 4), np.ones(5) / 5, 'valid')
for c in rng.choice(nu - 4, 6, replace=False):
    rag[c:c + 3] -= [.05, .09, .05]
import bmesh
bm = bmesh.new(); bm.from_mesh(cloak.data)
bm.faces.ensure_lookup_table()
kill = []
for f in bm.faces:
    i = f.verts[0].index
    col, row = divmod(i, nv)
    if row / (nv - 1) > rag[col]:
        kill.append(f)
bmesh.ops.delete(bm, geom=kill, context='FACES')
bm.to_mesh(cloak.data); bm.free()
G.plate(cloak, .004, rim=0, subdiv=1, bevel=False)
disc = bpy.data.meshes.new('kael_brooch')
import bmesh as _bm
bmd = _bm.new()
_bm.ops.create_cone(bmd, cap_ends=True, segments=32, radius1=.03, radius2=.026, depth=.008)
bmd.to_mesh(disc); bmd.free()
disc.shade_smooth()
broo = bpy.data.objects.new('kael_brooch', disc); bpy.context.scene.collection.objects.link(broo)
disc.materials.append(BRASS)
broo.location = Vector(brooch + np.array([0, -.012, 0]))
broo.rotation_euler = (math.radians(90), 0, 0)
G.bevel_mod = broo.modifiers.new('edge', 'BEVEL'); G.bevel_mod.width, G.bevel_mod.segments = .002, 2
G.bone_parent(broo, rig, 'spine_03')
G.bone_parent(cloak, rig, 'spine_03')
print('CLOAK', len(cloak.data.vertices), 'verts')

bpy.ops.wm.save_as_mainfile(filepath=str(MASTER), compress=True)

# ---------------------------------------------------------------- review renders
scene = bpy.context.scene
if '--nohair' in ARGS:
    for o in bpy.data.objects:
        if o.type == 'CURVES':
            o.hide_render = True
scene.render.resolution_x, scene.render.resolution_y = 1000, 1500
scene.render.resolution_percentage = 100 if '--fast' in ARGS else 200
scene.eevee.taa_render_samples = 16 if '--fast' in ARGS else 32
target = Vector((0, 0, .9))
spots = {'Key': ((-3, -3.4, 1.2), 300), 'Fill': ((3.4, -2.6, .4), 100), 'Back': ((.8, 3.8, 1.6), 220)}
def place_lights(target, az=0.):
    """The studio rig, turned about the target by az (radians) to follow a camera that has gone round."""
    from mathutils import Matrix
    R = Matrix.Rotation(az, 3, 'Z')
    for name, (off, energy) in spots.items():
        light = bpy.data.objects[name]
        light.location = target + R @ Vector(off)
        light.data.energy, light.data.size = energy, 2
        light.rotation_euler = (target - light.location).to_track_quat('-Z', 'Y').to_euler()
place_lights(target)
for o in shield_obs:
    o.hide_render = True
cam = scene.camera
cam.data.type, cam.data.lens = 'PERSP', 85
OUT.mkdir(parents=True, exist_ok=True)
for name, angle in [('front', 0), ('three-quarter-right', -35), ('profile-left', 90), ('back', 180)]:
    a = math.radians(angle)
    cam.location = target + Vector((math.sin(a) * 5.2, -math.cos(a) * 5.2, .15))
    cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = str(OUT / f'{name}.jpg')
    bpy.ops.render.render(write_still=True)
# Torso close-up for the plate work.
scene.render.resolution_x, scene.render.resolution_y = 1200, 1000
t2 = Vector((0, 0, 1.25))
cam.location = t2 + Vector((-.9, -2.3, .1))
cam.rotation_euler = (t2 - cam.location).to_track_quat('-Z', 'Y').to_euler()
scene.render.filepath = str(OUT / 'torso.jpg')
bpy.ops.render.render(write_still=True)
# Waist and hands close-up: belt buckle, pouch, hilt and the gauntlet plates.
t3 = Vector((0, 0, .95))
cam.location = t3 + Vector((-.3, -2.2, .05))
cam.rotation_euler = (t3 - cam.location).to_track_quat('-Z', 'Y').to_euler()
scene.render.filepath = str(OUT / 'hands.jpg')
bpy.ops.render.render(write_still=True)

# Shield views: carried, seen from his left front, then the shield and the drawn sword on their own.
def shoot(path, tgt, offset, az, up=None):
    cam.location = tgt + offset
    if up is None:
        cam.rotation_euler = (tgt - cam.location).to_track_quat('-Z', 'Y').to_euler()
    else:  # roll the camera so `up` reads as up in the frame
        from mathutils import Matrix
        Zc = offset.normalized(); Xc = Vector(up).cross(Zc).normalized(); Yc = Zc.cross(Xc)
        cam.rotation_euler = Matrix((Xc, Yc, Zc)).transposed().to_euler()
    place_lights(tgt, az)
    scene.render.filepath = str(OUT / path)
    bpy.ops.render.render(write_still=True)
scene.render.resolution_x, scene.render.resolution_y = 1000, 1500
for o in shield_obs:
    o.hide_render = False
# The cloak would hang over the rear half of the shield on a relaxed arm: that contact is solved with the
# rig and cloth in Gate H, so this view shows the carry without the cloak.
was = {o.name: o.hide_render for o in bpy.data.objects}
for o in bpy.data.objects:
    if o.name.startswith(('kael_cloak', 'kael_brooch')):
        o.hide_render = True
a = math.radians(60)
shoot('shield-carried.jpg', target, Vector((math.sin(a) * 5.2, -math.cos(a) * 5.2, .15)), a)
def only(obs):
    keep = {o.name for o in obs}
    for o in bpy.data.objects:
        if o.type not in ('LIGHT', 'CAMERA'):
            o.hide_render = o.name not in keep
only(shield_obs)
sc = Vector(SO + Dd * .45 * SL)
for path, sgn in (('shield-front.jpg', 1), ('shield-back.jpg', -1)):
    d = Vector(nn * sgn)
    shoot(path, sc, d * 3.4, math.atan2(d.x, -d.y), up=-Dd)
blade = [o for o in sword if o.name.startswith('kael_sword_') and 'hanger' not in o.name]
only(blade)
swc = Vector(G0 + A * .33)
shoot('sword.jpg', swc, Vector(F) * 3.6 * (1 if F[0] > 0 else -1), math.atan2(abs(F[0]), -F[1] * np.sign(F[0])), up=-A)
for o in bpy.data.objects:
    o.hide_render = was.get(o.name, o.hide_render)
