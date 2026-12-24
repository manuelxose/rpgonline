"""Osario Andante (REF-23, 1×2): the charnel house of Vallegrís got up one night. It walks on whatever bones reach the ground, opens a mouth made of ribs, and nothing in it agrees on whose hands these are."""
import matter as M
from anatomy import *

X = lambda *v: V(*v); half_ = dict(Hip0=('Chest', (.26, .62, .30)), Knee0=('Hip0', (.50, .80, .46)), Foot0=('Knee0', (.46, .10, .66)), Hip1=('Pelvis', (.27, .52, -.08)), Knee1=('Hip1', (.56, .72, -.12)), Foot1=('Knee1', (.55, .10, -.10)), Hip2=('Pelvis', (.22, .50, -.42)), Knee2=('Hip2', (.42, .74, -.66)), Foot2=('Knee2', (.42, .10, -.86)), Grab=('Chest', (.20, .92, .16)), Grab_2=('Grab', (.36, 1.22, .28)), Grab_3=('Grab_2', (.30, 1.12, .60)))
J = dict(Root=(None, (0, 0, 0)), Pelvis=('Root', (0, .56, -.22)), Chest=('Pelvis', (0, .64, .12)), Neck=('Chest', (0, .72, .30)), Head=('Neck', (0, .74, .36)), Jaw=('Head', (0, .54, .32)), WeaponR=('Head', (0, .60, .74)), WeaponL=('Head', (0, .60, .74)), Heap=('Pelvis', (0, .80, -.34)))
nm = lambda n, s: n[:-2] + s + n[-1] if n[-2:-1] == '_' else n + s if n in half_ else n
for s, m in (('L', 1), ('R', -1)): J.update({nm(n, s): (nm(p, s), (a[0] * m, a[1], a[2])) for n, (p, a) in half_.items()})
BONES = J; PLAN = 'beast'; NECK = ['Neck']; TAIL = ['Heap']; LASH = [[f'Grab{s}', f'Grab{s}2', f'Grab{s}3'] for s in 'LR']; LEGS = [(f'Hip{i}{s}', f'Knee{i}{s}', f'Foot{i}{s}', ((i + (s == 'R')) % 2) * .5 + i * .05) for i in range(3) for s in 'LR']
STYLE = dict(step=.95, lunge=.34, rear=22, sway=1.1, jaw=34, lie=.24, roll=24, hop=False, lift=.15); FACE = (.70, .95); TURN = 26; POSTER = ('roar', .55, -30, 3)
JP = {k: V(*a) for k, (p, a) in J.items()}
MATS = dict(bone=M.bone((.68, .60, .45), (.21, .14, .08), .8), old=M.bone((.48, .39, .26), (.15, .09, .05), 1.2), black=M.bone((.25, .21, .17), (.07, .05, .04), 1.2), tooth=M.bone((.74, .66, .47), (.26, .17, .08), .3), sinew=M.flesh((.20, .105, .075), (.10, .030, .028), (.43, .30, .20), 1.8), void=M.flat((.022, .015, .013), .95), pit=M.glow((.52, .30, .92), .75), rag=M.cloth((.13, .12, .11), (.33, .30, .26), .010, 1.), iron=M.iron(.85, (.26, .25, .25)), gold=M.metal((.52, .38, .16), (.90, .72, .38), (.09, .05, .02), .42))


def long(pc, a, b, r, mat, bone, k=.004):
    """A long bone: narrow shaft, two knuckles at each end."""
    a, b = V(*a), V(*b); d = unit(b - a); s = unit(np.cross(d, X(.3, .2, 1))); mid = (a + b) / 2 + s * r * .5; pc.add(path([a, a * .7 + b * .3 + s * r * .2, mid, a * .3 + b * .7 + s * r * .2, b], [r * 1.35, r * .85, r * .74, r * .85, r * 1.35], 5), mat, bone, k)
    for e in (a, b): [pc.add(ball(e + s * r * .85 * m, r * 1.25), mat, bone, r * .6) for m in (-1, 1)]
    return pc


def pieces():
    rng = np.random.default_rng(23); core = Piece('core', .0058, (-.48, .24, -.86), (.48, 1.16, .72), 21000, blend=.05); core.add(ball((0, .60, -.18), (.22, .19, .34), euler(-8)), 'sinew', 'Pelvis').add(ball((0, .68, .14), (.21, .18, .22)), 'sinew', 'Chest', .08).add(ball((0, .74, -.40), (.19, .20, .22)), 'sinew', 'Heap', .08)
    # the maw: two rib cages set mouth to mouth
    core.add(ball((0, .66, .30), (.18, .14, .16)), 'void', 'Head').add(ball((0, .66, .24), (.075, .06, .06)), 'pit', 'Head')
    for i in range(8):
        z = .22 + .062 * i; w = .245 - .017 * i - .010 * max(0, i - 4) ** 2 * .6; mat = ('bone', 'old')[i % 2]
        core.pair(path([(.022, .925 - .012 * i, z - .05), (w * .72, .915 - .014 * i, z - .01), (w, .79 - .006 * i, z + .04), (w * .92, .665, z + .075), (w * .72, .622 + .006 * i, z + .095)], [.017, .0185, .0165, .0125, .0022], 6, ((0, 0, 1), 1.25)), mat, 'Head', .006)
        core.pair(path([(.018, .405 + .010 * i, z - .05), (w * .66, .395 + .012 * i, z - .01), (w * .90, .49 + .006 * i, z + .035), (w * .84, .585, z + .065), (w * .62, .640, z + .085)], [.016, .0175, .0155, .0118, .0020], 6, ((0, 0, 1), 1.25)), mat if i % 3 else 'black', 'Jaw', .006)
        core.add(ball((0, .930 - .012 * i, z - .05), (.030, .024, .026)), mat, 'Head', .008).add(limb((0, .94 - .012 * i, z - .055), (0, .995 - .012 * i, z - .095), .013, .006), mat, 'Head', .008).add(ball((0, .400 + .010 * i, z - .05), (.027, .021, .025)), mat, 'Jaw', .008)
    for j, z in enumerate(np.linspace(-.64, .10, 9)):  # hoops of ribs hold the bag shut, and dry cords tie them
        w = core.snap(np.array([X(np.sin(a) * .5, .62 + np.cos(a) * .5, z + .035 * np.sin(3 * a + j)) for a in np.linspace(.45, 2 * np.pi - .45 - .5 * (j % 3 == 1), 18)], F), 60); core.add(path(list(w), [.0085 + .0045 * np.sin(np.pi * i / 17) for i in range(18)], 5), ('old', 'bone', 'black')[j % 3], None, .004)
    for a in (1.1, 1.75, 2.5, 3.4, 4.2, 4.9): core.add(path(list(core.snap(np.array([X(np.sin(a + .12 * np.sin(9 * z)) * .5, .62 + np.cos(a) * .5, z) for z in np.linspace(-.72, .22, 9)], F), 60)), .0085, 6), 'sinew', None, .010)
    for s in (1, -1): core.add(path([(.13 * s, .53, .16), (.19 * s, .63, .20), (.15 * s, .78, .18)], [.030, .034, .026]), 'sinew', 'Head', .02)
    # skulls, each looking its own way
    on = lambda p: core.snap(np.array([p], F), 60)[0]; SK = [((.0, 1.02, .20), 0, -6, .86, 'Head', .55), ((-.17, .96, .06), -34, -10, .74, 'Chest', .3), ((.18, .95, .02), 38, -4, .78, 'Chest', .7), ((.05, 1.04, -.16), 8, -28, .72, 'Heap', .2), ((-.13, 1.00, -.32), -70, -14, .76, 'Heap', .8), ((.16, .94, -.36), 82, -8, .74, 'Heap', .4), ((-.25, .78, -.16), -88, 6, .72, 'Pelvis', .5), ((.26, .74, -.22), 92, 10, .70, 'Pelvis', .2), ((.02, .92, -.58), 176, -10, .80, 'Heap', .6), ((-.20, .76, -.56), 214, 4, .68, 'Heap', .3), ((.22, .72, -.58), 142, 6, .70, 'Heap', .5)]
    for i, (p, yaw, pitch, s, b, g) in enumerate(SK):
        tmp = Piece('sk', .0040, (-.12, -.17, -.13), (.12, .12, .13), 0); mt = ('bone', 'old', 'bone', 'black')[i % 4]; skull(tmp, X(0, 0, 0), 1., mt, 'tooth', None, None, 'void', g); R = euler(pitch, yaw, rng.uniform(-14, 14)); lim = .16 * s; reg = ball(X(*p) - X(0, .02 * s, 0), lim); graft_(core, tmp, R, p, s, reg, b)
        if i in (0, 2, 8): [core.add(ball(X(*p) + R @ X(.0315 * m, -.008, .062) * s, .0085), 'pit', b) for m in (-1, 1)]
    for i in range(64):  # long bones packed between them
        a = rng.uniform(-2.3, 2.3); z = rng.uniform(-.66, .10); r = .235 + .03 * rng.random(); c = X(np.sin(a) * r, .66 + np.cos(a) * r * .95 + .05 * (z < -.2), z); t = unit(X(np.cos(a) * rng.uniform(-1, 1), -np.sin(a) * rng.uniform(-.6, .6), rng.uniform(-1, 1))); L = rng.uniform(.07, .15); (abs(c[0]) + c[1] > .62) and long(core, c - t * L, c + t * L, rng.uniform(.0085, .0135), ('bone', 'old', 'old', 'black')[i % 4], 'Chest' if z > .02 else 'Pelvis' if c[1] < .72 else 'Heap')
    for i in range(5):  # a spine that belongs to nobody, over the top
        p = X(.05 * np.sin(i * 1.4), 1.08 - .035 * abs(i - 1.5) ** 1.3, -.02 - .115 * i); core.add(path([p, p + X(.0, .09, -.03), p + X(.01 * (-1) ** i, .17 - .02 * i, -.09)], [.019, .012, .002]), 'old', 'Heap', .010)
    core.add(plate([(-.10, .06), (.06, .09), (.13, -.02), (.05, -.12), (-.08, -.09)], (-.28, .66, .05), (0, .1, 1), (.25, 1, 0), .012, .6, .3), 'bone', 'Chest', .004).add(ring((.17, 1.045, .02), (.25, 1, .1), .068, .0085, 2.0), 'gold', 'Chest', .002); [core.add(limb(X(.17, 1.05, .02) + euler(0, a) @ X(.066, 0, 0), X(.17, 1.095, .02) + euler(0, a) @ X(.072, .0, 0), .0075, .002), 'gold', 'Chest', .002) for a in range(0, 360, 60)]
    for x, z, L in ((-.20, -.05, .26), (.24, -.34, .30), (-.24, -.44, .22), (.10, -.72, .20), (.21, .16, .20)): p = on(X(x, .80, z)); core.add(path([p, p + X(np.sign(x) * .030, -L * .45, 0), p + X(np.sign(x) * .022, -L, .015)], [.030, .038, .010], 6, ((0, 0, 1), .22)), 'rag', 'Pelvis' if z < 0 else 'Chest', .008)
    legs = Piece('legs', .0052, (-.72, -.01, -1.04), (.72, 1.30, .92), 17000, blend=.02)
    for i in range(3):
        for s, m in (('L', 1), ('R', -1)):
            h, k_, f = JP[f'Hip{i}{s}'], JP[f'Knee{i}{s}'], JP[f'Foot{i}{s}']; A, B, D = f'Hip{i}{s}', f'Knee{i}{s}', f'Foot{i}{s}'; side = unit(np.cross(k_ - h, X(0, 0, 1))) * .021; long(legs, h * (.72, 1, 1) + side * .4, k_ + side * .3, .021, 'bone', A); long(legs, h * (.80, .96, 1) - side, k_ - side * 1.1, .015, 'old', A); legs.add(ball(k_, .030), 'sinew', B, .012)
            q = unit(np.cross(f - k_, X(0, 0, 1))) * .017; long(legs, k_ + q, f + q * .6, .0165, 'old' if i % 2 else 'bone', B); long(legs, k_ - q * 1.1, f - q * .8, .0125, 'black' if i == 1 else 'bone', B); [legs.add(ring(k_ * (1 - t) + f * t, f - k_, .031 - .004 * t, .0062, 1.8), 'sinew', B, .002) for t in (.12, .22, .82)]
            base = X(f[0], .045, f[2]) + unit((f - h) * (1, 0, 1)) * .02; out = unit((f - h) * (1, 0, 1)); sd = np.cross(out, X(0, 1, 0)); legs.add(ball(f - X(0, .012, 0), (.030, .024, .030)), 'bone', D, .010)
            for j, a in enumerate((-46, -17, 12, 40) if i != 1 else (-70, -24, 24, 70)):  # hands for feet
                d = out * np.cos(np.radians(a)) + sd * np.sin(np.radians(a)); p0 = base + d * .012 + X(0, .025, 0); p1 = base + d * .080 + X(0, .012, 0); p2 = base + d * .130 - X(0, .004, 0); p3 = base + d * .172 - X(0, .040, 0); legs.add(limb(p0, p1, .0105, .0085), 'bone', D, .003).add(ball(p1, .0115), 'bone', D, .003).add(limb(p1, p2, .0085, .0072), 'bone', D, .002).add(ball(p2, .0096), 'bone', D, .002).add(limb(p2, p3, .0075, .0015), 'old', D, .002)
    for s, m in (('L', 1), ('R', -1)):  # and arms that still want something
        a, b, c = (JP[f'Grab{s}{n}'] for n in ('', '2', '3')); A, B, D = (f'Grab{s}{n}' for n in ('', '2', '3')); long(legs, a - X(0, .06, .0), b, .0195, 'bone', A); legs.add(ball(b, .026), 'sinew', B, .010); q = X(.013 * m, .006, 0); long(legs, b + q, c + q, .0135, 'bone', B); long(legs, b - q, c - q, .0115, 'old', B); legs.add(ball(c + X(0, 0, .02), (.028, .018, .026)), 'bone', D, .008)
        for j in range(5): a_ = np.radians(-44 + 22 * j) if j < 4 else np.radians(74); d = X(np.sin(a_) * m, .12, np.cos(a_)); p1 = c + X(0, 0, .025) + d * .062; p2 = p1 + (d * .75 - X(0, .55, 0)) * .055; p3 = p2 + (d * .2 - X(0, 1, 0)) * .048; legs.add(limb(c + X(0, 0, .02), p1, .0092, .0078), 'bone', D, .003).add(ball(p1, .0105), 'bone', D, .002).add(limb(p1, p2, .0078, .0068), 'bone', D, .002).add(ball(p2, .0088), 'bone', D, .002).add(limb(p2, p3, .0068, .0014), 'old', D, .002)
    chain(legs, [(-.36, 1.20, .28), (-.365, 1.12, .335), (-.38, 1.03, .36), (-.375, .955, .355)], .040, .0095, 'iron', 'GrabR2'); legs.cut(half((0, 1, 0), (0, .001, 0)))
    return [core, legs]


def graft_(pc, src, R, at, s, region, bone):
    """A skull with its own materials: the piece keeps bone, tooth and socket apart."""
    sl, g = pc._sub(region, 4 * pc.vox); shape = pc.d[sl].shape; P = np.stack([np.broadcast_to(a, shape).ravel() for a in g], 1); q = ((P - np.asarray(at, F)) @ np.asarray(R, F) / F(s)); e = np.maximum(src.sample(q).reshape(shape) * F(s), np.broadcast_to(region(*g), shape)); lut = np.array([pc.mat(n) for n in src.mats], np.uint8)[src.matter(q)].reshape(shape); d = pc.d[sl]; pc.m[sl] = np.where(e < d, lut, pc.m[sl]); pc.d[sl] = np.minimum(d, e); pc.bones.append((region, bone))
