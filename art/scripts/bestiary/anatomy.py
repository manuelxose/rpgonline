"""Bodies shared by families: joints of an upright figure, a full human skeleton, fists. Left side is +X; pairs are mirrored."""
import numpy as np
from sculpt import *

PARENT = dict(Root=None, Pelvis='Root', Skirt='Pelvis', Spine='Pelvis', Chest='Spine', Cape='Chest', Hem='Cape', Neck='Chest', Head='Neck', Jaw='Head')
for _s in 'LR':
    PARENT.update({'Clavicle' + _s: 'Chest', 'Arm' + _s: 'Clavicle' + _s, 'Forearm' + _s: 'Arm' + _s, 'Hand' + _s: 'Forearm' + _s, 'Weapon' + _s: 'Hand' + _s,
                   'Thigh' + _s: 'Pelvis', 'Shin' + _s: 'Thigh' + _s, 'Foot' + _s: 'Shin' + _s, 'Toes' + _s: 'Foot' + _s})
# A grown human 1.42 cells tall, arms hanging a little open.
HUMAN = dict(Root=(0, 0, 0), Pelvis=(0, .74, 0), Skirt=(0, .72, 0), Spine=(0, .83, -.012), Chest=(0, .96, -.018), Cape=(0, 1.13, -.09), Hem=(0, .7, -.14), Neck=(0, 1.165, -.02), Head=(0, 1.222, 0), Jaw=(0, 1.232, .012),
             ClavicleL=(.025, 1.135, .012), ArmL=(.168, 1.128, -.012), ForearmL=(.222, .905, -.022), HandL=(.258, .692, .008), WeaponL=(.264, .628, .022),
             ThighL=(.078, .725, 0), ShinL=(.094, .4, .014), FootL=(.1, .075, -.022), ToesL=(.11, .028, .065))


def joints(**over):
    """All joints; a left joint gives its mirror."""
    j = {k: V(*v) for k, v in {**HUMAN, **over}.items()}
    for k in [k for k in j if k.endswith('L') and k[:-1] + 'R' not in j]: j[k[:-1] + 'R'] = j[k] * (-1, 1, 1)
    return j
def rig(j, extra=None):
    par = {**PARENT, **(extra or {})}; out, todo = {}, [b for b in par if b in j]
    while todo:
        for b in list(todo):
            if par[b] is None or par[b] in out: out[b] = (par[b], tuple(float(x) for x in j[b])); todo.remove(b)
    return out


def fist(pc, j, side, mat, r=.0125, k=.006, grip=.017):
    """Hand closed around a haft that runs along Z through the weapon joint."""
    s = 1 if side == 'L' else -1; h, w = j['Hand' + side], j['Weapon' + side]; b = 'Hand' + side; X = lambda x, y, z: w + V(s * x, y, z)
    pc.add(path([h, h * .5 + X(.012, .02, 0) * .5, X(.022, .004, 0)], [r * 1.5, r * 1.9, r * 1.7], flat=((1, 0, 0), .7)), mat, b, k)
    for i, z in enumerate((.033, .011, -.011, -.032)):
        q = r * (1.02, 1.08, 1.02, .88)[i]; pc.add(path([X(.024, .012, z * .9), X(.03, -.012, z), X(.012, -grip - .013, z), X(-.016, -grip - .002, z), X(-.021, .006, z)], [q, q * 1.08, q, q * .94, q * .8]), mat, b, k)
    pc.add(path([X(.016, .03, .03), X(-.006, .024, .05), X(-.022, .004, .046), X(-.018, -.014, .036)], [r * 1.25, r * 1.2, r * 1.02, r * .85]), mat, b, k)


def skull(pc, c, s, bone, tooth, jaw='Jaw', head='Head', dark=None, gape=0.):
    """Human skull; c is the middle of the braincase and s its scale (1 = 21 cm head)."""
    at = lambda x, y, z: c + V(x, y, z) * s; R = lambda *v: V(*v) * s
    pc.add(ball(at(0, .022, -.018), R(.071, .073, .089)), bone, head); pc.add(ball(at(0, .012, .03), R(.058, .056, .054)), bone, head, .02 * s)
    pc.add(ball(at(0, -.052, .052), R(.038, .036, .038)), bone, head, .02 * s); pc.pair(path([at(.012, .014, .088), at(.034, .021, .084), at(.054, .008, .062)], [.0085 * s, .0115 * s, .009 * s]), bone, head, .012 * s)
    pc.pair(path([at(.024, -.042, .076), at(.05, -.035, .06), at(.064, -.022, .03), at(.067, -.012, -.002)], [.0115 * s, .0125 * s, .0088 * s, .0075 * s], flat=((0, 1, 0), 1.25)), bone, head, .009 * s)
    pc.cuts(ball(at(.0705, .008, .034), R(.0135, .034, .026)), .012 * s); pc.cuts(ball(at(.0315, -.008, .094), R(.0195, .0168, .040), euler(0, 14, -14)), .007 * s, dark)
    pc.cut(union(limb(at(.0065, -.044, .098), at(.0015, -.022, .096), .008 * s, .005 * s), limb(at(-.0065, -.044, .098), at(-.0015, -.022, .096), .008 * s, .005 * s)), .003 * s, dark)
    pc.cuts(ball(at(.046, -.066, .05), R(.014, .02, .02)), .01 * s)
    arch = lambda u, y, w, d: at(np.sin(u) * w, y, .028 + np.cos(u) * d)
    for i in range(8):  # upper teeth, half of the arch: small, and the row dips a little toward the back, or the dead would grin
        u = .095 + i * .172; q = (1.12, .92, 1.0, .92, .92, 1.06, 1.10, 1.0)[i]; p = arch(u, -.0815 - .0050 * (u / 1.3) ** 2, .0345, .0605); pc.pair(limb(p + R(0, .012, -.002), p + R(0, -.0030 - .0028 * (i == 2), .0010), .0043 * s * q, .0034 * s * q), tooth, head, .0010 * s)
    y = -.012 - .02 * gape; o = lambda p: p + R(0, -.014 * gape, -.004 * gape)
    pc.pair(path([o(at(.06, -.018, .006)), o(at(.0595, -.055, .008)), o(at(.05, -.09, .024)), o(at(.029, -.112, .062)), o(at(0, -.118, .078))], [.008 * s, .0115 * s, .013 * s, .0132 * s, .0142 * s], flat=((1, 0, 0), .8)), bone, jaw, .006 * s)
    pc.pair(path([o(at(.060, -.020, .010)), o(at(.0585, -.052, .014)), o(at(.0520, -.086, .026))], [.0125 * s, .0170 * s, .0165 * s], flat=((1, 0, 0), .42)), bone, jaw, .006 * s)  # the ramus is a blade, not a rod
    pc.add(path([o(arch(u, -.1065, .0360, .0555)) for u in np.linspace(-1.45, 1.45, 11)], .0098 * s, 3, ((0, 1, 0), 1.35)), bone, jaw, .006 * s); pc.pair(ball(at(.0300, -.062, .058), R(.016, .018, .022)), bone, head, .010 * s)  # the bone the teeth stand in, below and above
    pc.add(ball(o(at(0, -.119, .08)), R(.019, .0125, .0125)), bone, jaw, .012 * s)
    for i in range(7): u = .085 + i * .178; p = o(arch(u, -.0955 - .0050 * (u / 1.3) ** 2, .0320, .0560)); pc.pair(limb(p + R(0, -.013, -.001), p + R(0, .0028, .0008), .0039 * s, .0031 * s), tooth, jaw, .0010 * s)


def skeleton(pc, j, bone, thick=1.15, hands=True, feet=True, ribs=10, dry=None, throat=True):
    """Bones from the neck down. dry: material of the parched flesh left inside the trunk and along the limbs."""
    t = thick; P, S, Ch, N = j['Pelvis'], j['Spine'], j['Chest'], j['Neck']; B = lambda u: curve([P + (0, .01, -.035), S + (0, 0, -.045), Ch + (0, .02, -.052), N + (0, -.03, -.04), N + (0, .05, -.012)], 12)[int(round(u * 48))]
    for i in range(19):  # vertebrae
        u = i / 18; c = B(u); r = (.0195 - .0075 * u) * t; b = 'Spine' if u < .3 else 'Chest' if u < .78 else 'Neck'; pc.add(ball(c, (r * 1.15, .0115 * t, r)), bone, b, .003); pc.add(limb(c + (0, 0, -r * .6), c + (0, -.012, -r * 2.0), .0058 * t, .0036 * t), bone, b, .004); pc.pair(limb(c, c + (r * 1.9, .002, -r * .8), .0055 * t, .0038 * t), bone, b, .004)
    top, low = N[1] - .045, Ch[1] - .085
    for i in range(ribs):
        u = i / (ribs - 1); y = top + (low - top) * u; w = (.062 + .074 * np.sin(min(1, u * 1.25 + .12) * np.pi * .62)) * (1 if u < .8 else 1.05); dp = .062 + .036 * np.sin(min(1, u * 1.1 + .1) * np.pi * .7); z = Ch[2] - .012; r = .0078 * t; drop = .035 + .03 * u
        q = [V(.012, y + .012, z - .042), V(w * .62, y + .014, z - dp * .86), V(w, y - drop * .35, z - .008), V(w * .8, y - drop, z + dp * .74)]
        if u < .72: q.append(V(.02, y - drop * .92, z + dp * .98))
        pc.pair(path(q, [r, r * 1.05, r * 1.12, r, r * .85][:len(q)], flat=((1, 0, 0), .8) if False else None), bone, 'Chest', .003)
    z = Ch[2] + .082; pc.add(path([(0, top - .012, z - .012), (0, top - .07, z + .006), (0, low + .075, z + .004), (0, low + .045, z - .004)], [.016 * t, .0125 * t, .014 * t, .006 * t], flat=((0, 0, 1), .5)), bone, 'Chest', .006)
    A = j['ArmL']; pc.pair(path([(.014, top + .012, z - .018), (.07, top + .03, z - .03), A + (-.022, .024, .006)], [.0095 * t, .0078 * t, .0105 * t]), bone, 'ClavicleL', .004)
    sc = plate([(-.045, .05), (.05, .045), (.03, -.02), (-.012, -.078)], A + (-.065, -.03, -.062), (1, .05, .35), (0, 1, .12), .009, .2, 1.2); pc.pair(sc, bone, 'Chest', .004); pc.pair(path([A + (-.105, .006, -.075), A + (-.04, .022, -.055), A + (.006, .024, -.01)], [.006 * t, .0075 * t, .01 * t]), bone, 'ClavicleL', .006)
    # pelvis
    pc.pair(path([P + (.014, -.02, -.045), P + (.052, .035, -.05), P + (.098, .052, -.012), P + (.092, .018, .035)], [.014 * t, .0125 * t, .012 * t, .009 * t], flat=((.6, 0, .8), .75)), bone, 'Pelvis', .012); pc.pair(plate([(-.05, .035), (.045, .045), (.04, -.02), (0, -.045)], P + (.062, .012, -.024), (.62, 0, .78), (-.2, 1, 0), .011, .2), bone, 'Pelvis', .012)
    pc.pair(path([P + (.085, -.005, .012), P + (.062, -.045, .03), P + (.012, -.05, .046)], [.013 * t, .0095 * t, .0095 * t]), bone, 'Pelvis', .008); pc.pair(path([P + (.08, -.02, -.01), P + (.055, -.075, -.018), P + (.03, -.055, .02)], [.012 * t, .0115 * t, .008 * t]), bone, 'Pelvis', .008); pc.add(ball(P + (0, -.01, -.05), (.026, .036, .015)), bone, 'Pelvis', .012)
    def long(a, b, r, bone_name, head=1.9, foot=1.8, bow=(0, 0, 0)):  # a long bone: narrow shaft, knuckled ends
        a, b = V(*a), V(*b); d = b - a; bow = V(*bow); pc.pair(path([a, a + d * .13, a + d * .5 + bow, a + d * .87, b], [r * head * .8, r * 1.12, r, r * 1.15, r * foot * .7]), bone, bone_name, .004); pc.pair(ball(a, r * head), bone, bone_name, .008); side = V(r * foot * .55, 0, 0)
        for q in (1, -1): pc.pair(ball(b + side * q + V(0, r * .3, 0), r * foot * .8), bone, bone_name, .008)
    E, H, T, K, An, To = (j[k] for k in ('ForearmL', 'HandL', 'ThighL', 'ShinL', 'FootL', 'ToesL')); r = .0105 * t
    long(A, E + (0, .008, 0), r * 1.12, 'ArmL', bow=(.004, 0, 0)); d = V(.011, 0, .004); long(E + d + (0, -.008, 0), H + d * .7, r * .82, 'ForearmL', 1.5, 1.4, (.007, 0, 0)); long(E - d + (0, -.002, 0), H - d * .8, r * .72, 'ForearmL', 1.6, 1.3, (-.005, 0, 0))
    long(T + (.006, 0, 0), K + (0, .014, 0), r * 1.32, 'ThighL', 1.85, 1.75, (.006, 0, .008)); pc.pair(limb(T, T + (.034, -.026, -.004), .012 * t, .0145 * t), bone, 'ThighL', .008); pc.pair(ball(K + (0, .006, .026), (.0165 * t, .0185 * t, .01 * t)), bone, 'ShinL', .004)
    long(K + (0, -.014, .002), An + (.002, .012, 0), r * 1.12, 'ShinL', 1.95, 1.35, (0, 0, .006)); long(K + (.024, -.03, -.012), An + (.018, .004, -.004), r * .6, 'ShinL', 1.4, 1.5)
    if feet:
        pc.pair(ball(An + (0, -.012, .004), (.021, .019, .026)), bone, 'FootL', .008); pc.pair(path([An + (0, -.02, -.006), An + (.002, -.045, -.032), An + (.002, -.055, -.04)], [.015 * t, .0165 * t, .0145 * t]), bone, 'FootL', .01)
        for i in range(5):
            x = (i - 1.7) * .0148; e = To + (x * 1.18, -.008, .004 - abs(i - .7) * .007); pc.pair(path([An + (x * .5, -.022, .026), An * .45 + e * .55 + (x * .1, .006, 0), e], [.0095 * t, .0072 * t, .0088 * t]), bone, 'FootL', .005); L = .05 - i * .006; pc.pair(path([e, e + (x * .12, .004, L * .5), e + (x * .2, -.008, L)], [.0082 * t, .0068 * t, .0055 * t]), bone, 'ToesL', .003)
    if hands:
        for sd in 'LR': fist(pc, j, sd, bone, .0088 * t, .003)
    if dry:
        pc.add(ball(Ch + (0, .035, -.012), (.098, .125, .062)), dry, 'Chest'); pc.add(path([P + (0, .02, -.02), S + (0, .0, -.018), Ch + (0, -.06, -.016)], [.052, .042, .06], flat=((0, 0, 1), .72)), dry, 'Spine', .02)
        for a, b, n, q in ((A, E, 'ArmL', 1.5), (E, H, 'ForearmL', 1.55), (T, K, 'ThighL', 1.9), (K, An, 'ShinL', 1.5)): c = b - a; pc.pair(path([a + c * .06, a + c * .3 + (0, 0, -.008), a + c * .7 + (0, 0, -.006), a + c * .97], [r * q * .9, r * q * 1.25, r * q * .9, r * q * .8]), dry, n, .012)
        if throat: pc.add(path([N + (0, -.03, -.02), N + (0, .06, -.008)], [.034, .027]), dry, 'Neck', .01)


# ---------------------------------------------------------------- living bodies: a MPFB base inside the sculpt
def flesh(name, base, j, vox, tris, mat, lo=None, hi=None, blend=.03, wide=1.):
    """A piece that starts as the anatomical base, whole or only the box asked for."""
    import human
    p, t, _ = base; h = p[:, 1].max(); pc = Piece(name, vox, p.min(0) - .03 if lo is None else lo, p.max(0) + .03 if hi is None else hi, tris, blend=blend); pc.mesh_in(p, t, mat); pc.bones = human.bones(j, h, wide); return pc
def front(base, x, y, r=.012):
    """Height of the face (z) over a point."""
    p = base[0]; q = p[(np.abs(p[:, 0] - x) < r) & (np.abs(p[:, 1] - y) < r)]; return float(q[:, 2].max()) if len(q) else front(base, x, y, r * 1.6)


def lips(base):
    """Where the lips meet, read on the profile: the notch between their two bulges. Going up from the chin it is the first; the next one, under the nose, can be deeper."""
    e = base[2]['eyeL']; u = e[0]; y = e[1] + np.arange(-2.72, -1.95, .02) * u; p = base[0]; m = p[np.abs(p[:, 0]) < u * .12]; z = np.array([m[np.abs(m[:, 1] - v) < u * .07][:, 2].max(initial=-9) for v in y])
    dips = [i for i in range(8, len(y) - 6) if z[i] <= z[i - 3:i + 4].min() and min(z[i - 8:i].max(), z[i + 1:i + 9].max()) > z[i] + .012 * u]; i = dips[0] if dips else int(np.abs(y - base[2]['mouth'][1]).argmin()); return V(0, y[i], z[i])


def stitch(pc, ref, pts, thread, r=.0042, every=.03, wide=.02, bone=None, groove=.006):
    """A sewn wound across the surface of ref: a furrow and the threads that close it."""
    q = curve(pts, 10).astype(F); q = ref.snap(q, 30); q = q[np.abs(ref.sample(q)) < .01]; n = ref.grad(q)[0]  # points that never met the surface would hang in the air
    for a, b in zip(q[::2], q[2::2]): pc.cut(limb(a, b, groove * .8), groove)
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]); rng = np.random.default_rng(len(pts) + int(abs(q[0][0]) * 1000))
    for d in np.arange(every * .5, L[-1], every):
        i = min(int(np.searchsorted(L, d)), len(q) - 2); t = unit(q[i + 1] - q[i]); s = unit(np.cross(n[i], t) + t * rng.uniform(-.35, .35)); w = wide * rng.uniform(.8, 1.2); e = ref.snap(np.array([q[i] - s * w, q[i] + s * w], F), 6); u = q[i] + n[i] * r * .8
        pc.add(path([e[0] - n[i] * r, e[0] + n[i] * r * .9, u, e[1] + n[i] * r * .9, e[1] - n[i] * r], r, 3), thread, bone)


def chain(pc, pts, link, wire, mat, bone=None):
    """Links along a line, each turned a quarter from the last."""
    q = curve(pts, 12); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]); n = max(int(L[-1] / (link * 1.45)), 1)
    for i in range(n + 1):
        d = L[-1] * i / n; c = V(*[np.interp(d, L, q[:, a]) for a in range(3)]); e = V(*[np.interp(min(d + link, L[-1]), L, q[:, a]) for a in range(3)]) - V(*[np.interp(max(d - link, 0), L, q[:, a]) for a in range(3)]); t = unit(e); s = unit(np.cross(t, (0, 1, .3) if abs(t[1]) < .9 else (1, 0, 0))); s = s if i % 2 else np.cross(t, s)
        a = link * .62; h = link; pc.add(path([c + t * h, c + t * h * .55 + s * a, c - t * h * .55 + s * a, c - t * h, c - t * h * .55 - s * a, c + t * h * .55 - s * a, c + t * h], wire, 3), mat, bone)


def fang(a, b, c, r, tip=.0012):
    """Curved tooth through three points."""
    return path([a, (V(*a) + b) / 2 + (V(*b) - (V(*a) + c) / 2) * .35, b, c], [r, r * .95, r * .68, tip], 5)


def tri(a, b, c, r):
    """A triangle of cloth or skin, r thick to each side."""
    a, b, c = V(*a), V(*b), V(*c); n = np.cross(b - a, a - c); E = [(p, d, np.cross(d, n)) for p, d in ((a, b - a), (b, c - b), (c, a - c))]; nn = float(n @ n) + 1e-12; q = np.array([a, b, c]); fl = lambda v: [F(i) for i in v]
    def f(x, y, z):
        near, inside = None, 0
        for p, d, m in E: p0, d0, m0 = fl(p), fl(d), fl(m); X, Y, Z = x - p0[0], y - p0[1], z - p0[2]; h = np.clip((X * d0[0] + Y * d0[1] + Z * d0[2]) / F(d @ d + 1e-12), 0, 1); w = (X - h * d0[0]) ** 2 + (Y - h * d0[1]) ** 2 + (Z - h * d0[2]) ** 2; near = w if near is None else np.minimum(near, w); inside = inside + np.sign(X * m0[0] + Y * m0[1] + Z * m0[2])
        return np.sqrt(np.where(inside < 2, near, ((x - F(a[0])) * F(n[0]) + (y - F(a[1])) * F(n[1]) + (z - F(a[2])) * F(n[2])) ** 2 / F(nn))) - F(r)
    return Prim(q.min(0) - r, q.max(0) + r, f)


def wing(pc, J, side, tips, low, skin, bone, thick=.004, r=.018, claw=None, scallop=.2, sag=.03, slits=0, seed=0):
    """One wing spread sideways on the chain Wing·, Wing·2, Wing·3, Wing·4: arm, fingers to each tip (leading one first) and the skin between, down to low on the flank."""
    N_ = ['Wing' + side + i for i in ('', '2', '3', '4')]; S, E, W, T = (V(*J[n]) for n in N_); tips = [V(*t) for t in tips]; rng = np.random.default_rng(seed); down = V(0, -1, -.25)
    pc.add(path([S, S * .5 + E * .5 + (0, .01, 0), E], [r * 1.35, r * 1.25, r]), bone, N_[0], r * .5).add(ball(E, r * 1.2), bone, N_[1], r * .4).add(path([E, E * .5 + W * .5 + (0, .012, 0), W], [r, r * .95, r * .8]), bone, N_[1], r * .4).add(ball(W, r * 1.1), bone, N_[2], r * .4)
    if claw: up = unit(W - E * .6 - S * .4 + (0, .25, .2)); pc.add(path([W, W + up * r * 3, W + up * r * 5 + (0, -r * .6, r * 1.2)], [r * .8, r * .55, r * .06]), claw, N_[2], r * .3)
    rays = []
    for i, t in enumerate(tips): mid = W * .45 + t * .55 + unit(np.cross(t - W, (0, 0, 1))) * (.02 * (-1) ** i) + (0, .02, 0); c = curve([W, mid, t], 6); rays.append(c); m = len(c) // 2; pc.add(path([c[0], c[m // 2], c[m]], [r * .62, r * .46, r * .4]), bone, N_[2], r * .2).add(ball(c[m], r * .5), bone, N_[3], r * .2).add(path([c[m], c[(m + len(c)) // 2], c[-1]], [r * .4, r * .3, r * .08]), bone, N_[3], r * .15)
    at = lambda ray, u: ray[0] * (1 - u) + ray[-1] * u if len(ray) == 2 else np.array([np.interp(u, np.linspace(0, 1, len(ray)), ray[:, a]) for a in range(3)])
    rays.append(np.array([S, V(*low)])); pc.add(tri(S, E, W, thick), skin, N_[1])
    for i, (p, q) in enumerate(zip(rays, rays[1:])):
        nu, nv = 5, 4; last = i == len(rays) - 2; g = np.empty((nu + 1, nv + 1, 3))
        for a in range(nu + 1):
            for b in range(nv + 1): u, v = a / nu, b / nv; top = 1 - scallop * np.sin(np.pi * v) * (1 + .5 * rng.uniform(-1, 1) * (0 < b < nv)); g[a, b] = at(p, u * top) * (1 - v) + at(q, u * top) * v + down * sag * np.sin(np.pi * v) * np.sin(np.pi * min(u * 1.1, 1))
        for a in range(nu):
            for b in range(nv):
                if slits and a == nu - 1 and rng.random() < slits: continue
                n = N_[3] if (a + .5) / nu > .55 and not (last and b >= nv - 2) else N_[2] if not last or b < 1 else N_[1] if b < 3 else N_[0]; w, x, y, z = g[a, b], g[a + 1, b], g[a + 1, b + 1], g[a, b + 1]
                for t in ((w, x, y), (w, y, z)):
                    if np.linalg.norm(np.cross(t[1] - t[0], t[2] - t[0])) > 1e-6: pc.add(tri(*t, thick), skin, n)
    return pc
