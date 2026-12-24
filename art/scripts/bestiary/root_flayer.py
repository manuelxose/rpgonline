"""Desollador de raíces (ASHES-MON-026, 2×2): a trunk the wind threw down, that did not agree. It walks on what used to hold it and takes the bark off whatever it meets, to see whether that is a tree too."""
import matter as M
from golem import *

BONES, J = frame(1.9, .24, .47, 1.44, (.68, .76, .80), .33, .37, .78, (1.00, .06), (.56, .20)); PLAN = 'biped'; STYLE = dict(stance='claws', stoop=13, crouch=.0, wide=1.6, step=1.5, sway=1.3, stiff=.4, jaw=16, lie=.40, pose=dict(r=(-.24, -.04, .16), l=(.22, -.08, .20))); FACE = (1.50, .84); TURN = 26; POSTER = ('heavy', .36, -32, 2); MAW = V(0, 1.16, .26)
crust = M.bark((.165, .135, .105), (.44, .38, .30), (.78, .40, .07), .42, .42, (.036, .20, .036))
def mossy(s): a = crust.paint(s); m = step(.2, .9, s.N[:, 1] + .5 * fbm(s.P, .2, 3, 7)); return M.mix(a[0], M.C(.12, .14, .05) * (1 + .6 * noise(s.P, .02, 9))[:, None], .72 * m), *a[1:]
def stripped(s):
    """Wood without its bark: muscle, as near as wood can come to it."""
    f = noise(s.P, (.014, .12, .014), 3); g = fbm(s.P, .10, 4, 4); rgb = M.mix(M.C(.30, .165, .095), M.C(.72, .50, .31), np.clip(.5 + .45 * f + .3 * s.edge + .2 * g, 0, 1)); rgb = M.mix(rgb, M.C(.13, .050, .028), np.clip(.95 * s.cav + .6 * (1 - s.ao), 0, .9)); wet = step(.25, .75, noise(s.P, (.05, .22, .05), 6)); return M.mix(rgb, M.C(.44, .20, .05), .45 * wet), .62 - .4 * wet, 0
MATS = dict(bark=M.Matter(mossy, crust.relief, crust.micro), flesh=M.Matter(stripped, lambda P: .0040 * noise(P, (.014, .12, .014), 3) + .002 * fbm(P, .05, 3, 2)), sap=M.Matter(lambda s: (lambda g: (M.mix(M.C(.24, .085, .012), M.C(.92, .52, .10), g), .08, 0., (.10 + .30 * g)[:, None] * M.C(1., .46, .07)))(np.clip(.45 + .6 * noise(s.P, .03, 3) + .5 * s.edge, 0, 1))), root=M.wood((.12, .085, .058), (.40, .30, .21)), void=M.flat((.022, .012, .008), .9), thorn=M.horn((.10, .065, .04), (.52, .40, .26)), fungus=M.Matter(lambda s: (M.mix(M.C(.34, .20, .09), M.C(.86, .74, .54), np.clip(.5 + .5 * np.sin(np.linalg.norm(s.P[:, [0, 2]], axis=1) * 260) * .4 + .5 * s.N[:, 1], 0, 1)), .85, 0)), moss=M.Matter(lambda s: (M.mix(M.C(.055, .07, .025), M.C(.25, .28, .10), np.clip(.5 + .8 * noise(s.P, .015, 2), 0, 1)), .97, 0)), hide=M.leather((.16, .10, .07), (.40, .28, .19)), eye=M.glow((1., .58, .14), 1.), earth=M.stone((.12, .09, .065), (.30, .235, .17)))


def sinew(pc, pts, r, n, mat, bone, turns=.9, k=.012, seed=0, fat=1.):
    """A limb of roots: n strands that wind round each other along pts and swell like muscle."""
    rng = np.random.default_rng(seed); c = curve(pts, 7); t = np.linspace(0, 1, len(c)); R = np.interp(t, np.linspace(0, 1, len(r)), r) if hasattr(r, '__len__') else np.full(len(c), r)
    for i in range(n):
        a0 = 2 * np.pi * i / n + rng.uniform(-.25, .25); w = turns * rng.uniform(.6, 1.35); q = []
        for j, p in enumerate(c): d = unit(c[min(j + 1, len(c) - 1)] - c[max(j - 1, 0)]); u = unit(np.cross(d, (.12, .1, 1))); v = np.cross(d, u); a = a0 + w * 2 * np.pi * t[j]; q.append(p + (u * np.cos(a) + v * np.sin(a)) * R[j] * .62)
        s = rng.uniform(.80, 1.15) * 2.0 / n ** .62 * fat; pc.add(path(q, [x * s for x in R], 1), mat, bone, k)
    pc.add(path(c, [x * .66 for x in R], 1), mat, bone, k); return pc


def pieces():
    rng = np.random.default_rng(26); X = lambda *v: V(*v); T = Piece('tronco', .0076, (-.66, .52, -.50), (.66, 2.02, .56), 21000, blend=.05); T.bones = [(ball((0, .80, 0), .26), 'Pelvis'), (ball((0, 1.00, 0), .22), 'Spine'), (ball((0, 1.28, 0), .34), 'Chest')]
    T.add(path([(.02, .68, -.02), (-.02, .92, -.03), (.03, 1.18, -.01), (.0, 1.42, -.04), (-.03, 1.60, -.10)], [.235, .250, .315, .300, .190], 8), 'bark', None).add(path([(.10, 1.36, .02), (.30, 1.42, .0), J['ArmL']], [.200, .180, .150], 6), 'bark', 'Chest', .08).add(path([(-.10, 1.36, .02), (-.30, 1.42, .0), J['ArmR']], [.200, .180, .150], 6), 'bark', 'Chest', .08)
    for a, y, r in ((.9, 1.30, .10), (-1.1, .98, .11), (2.4, 1.12, .12), (-2.5, 1.36, .10), (1.9, .84, .09)): d = X(np.sin(a), .1, np.cos(a)); T.add(ball(X(0, y, -.02) + d * .27, (r, r * .75, r)), 'bark', None, .05)  # burrs
    # splintered crown: where the trunk broke
    for i in range(17): a = i * 2.4; R = .05 + .10 * rng.random(); o = X(np.sin(a) * R - .03, 1.60, np.cos(a) * R - .10); L = rng.uniform(.10, .34) * (1.2 - R * 3); d = unit(X(np.sin(a) * .28, 1, np.cos(a) * .28 - .10)); T.add(path([o - d * .08, o + d * L * .5, o + d * L], [.034, .024, .0035], 5, ((np.sin(a), 0, np.cos(a)), .5)), 'flesh', 'Chest', .008)
    T.cut(ball((-.03, 1.70, -.10), (.075, .11, .075)), .02, 'flesh')
    # bark hangs open down the chest: the maw
    T.cut(path([MAW + X(.02, .20, .06), MAW + X(.0, .06, .10), MAW + X(-.02, -.10, .10), MAW + X(.01, -.26, .04)], [.018, .100, .092, .012], 9, ((1, 0, 0), .78)), .018, 'flesh').cut(path([MAW + X(.02, .14, .0), MAW + X(.0, .04, -.01), MAW + X(-.02, -.10, .0), MAW + X(.01, -.18, .0)], [.012, .082, .072, .010], 9, ((1, 0, 0), .72)), .012, 'void')
    for i in range(11):
        u = (i + .5) / 11; y = .155 - .37 * u; w = .088 * np.sin(np.pi * np.clip(u * .92 + .04, 0, 1)) ** .7
        for s in (1, -1): p = MAW + X(w * s, y + .010 * (i % 2), .055 + .012 * (i % 3)); L = rng.uniform(.045, .085); T.add(path([p + X(.016 * s, 0, -.01), p + X(-.012 * s, -.004, .022), p + X(-L * s, -.018, .018)], [.0150, .0115, .0018], 5), 'thorn', 'Chest', .004)
    for i in range(7): x = -.055 + .018 * i + rng.normal() * .004; y0 = .10 - .05 * rng.random(); T.add(path([MAW + X(x, y0, .030), MAW + X(x * .8, y0 - .13, .020), MAW + X(x * .9, -.24, .030)], [.0075, .0042, .0085], 6), 'sap', 'Chest', .002)
    bare = T.d.copy(); lid = lambda c, u, v, pts, bone, n_: T.add(plate(pts, c, u, v, .030, .4, .5), 'bark', bone, .012)
    for (a, y, w, h, tilt) in ((.62, 1.20, .16, .34, 26), (-.66, 1.14, .15, .38, 30), (2.5, 1.02, .17, .30, 24), (-2.2, 1.26, .15, .26, 28), (1.5, .86, .14, .24, 30)):  # plates of bark coming away
        d = unit(X(np.sin(a), 0, np.cos(a))); p = T.fall(X(0, y, -.02) + d * .7, -d, .8, bare); u = unit(np.cross((0, 1, 0), d)); e = np.radians(tilt); v = unit(X(0, 1, 0) * np.cos(e) + d * np.sin(e)); lid(p - v * h * .35, u, v, np.array([(-w * .42, 0), (w * .46, -.02), (w * .52, h * .4), (w * .38, h * .72), (w * .16, h * .98), (-w * .10, h * .80), (-w * .40, h * .92), (-w * .54, h * .35)]), 'Chest' if y > 1.05 else 'Pelvis', None)
    H = J['Head'] + X(0, .0, .10); hd = Piece('cara', .0050, H - (.30, .24, .28), H + (.30, .46, .26), 9500, 'Head', blend=.03)  # a knot that looks
    hd.add(path([J['Neck'] + X(0, -.02, -.02), H + X(0, .02, -.04), H + X(0, -.01, .08)], [.160, .135, .092], 7), 'bark').add(path([H + X(-.11, .070, .075), H + X(-.045, .050, .130), H + X(.0, .030, .140), H + X(.045, .052, .130), H + X(.11, .078, .075)], [.030, .036, .030, .036, .030], 6), 'bark', None, .02).add(path([H + X(0, .02, .125), H + X(.006, -.05, .165), H + X(0, -.10, .150)], [.026, .030, .018], 6), 'bark', None, .02)
    hd.cuts(ball(H + X(.058, .012, .140), (.034, .025, .050), euler(0, 0, -14)), .008, 'void').pair(ball(H + X(.054, .010, .108), .0120), 'eye'); hd.cut(path([H + X(-.080, -.095, .10), H + X(-.02, -.125, .13), H + X(.05, -.112, .125), H + X(.095, -.075, .09)], [.006, .017, .015, .004], 6), .004, 'void')
    for i in range(11): t = -1.2 + .24 * i; o = H + X(np.sin(t) * .080, -.125 + .03 * abs(t), .055 + np.cos(t) * .070); L = rng.uniform(.09, .20); hd.add(path([o, o + X(.012 * t, -L * .5, .018), o + X(.004 * t, -L, .006)], [.0145, .0110, .0022], 6), 'root', None, .008)  # beard of rootlets
    for s, L in ((1, .36), (-1, .22)):  # two dead boughs for antlers
        o = H + X(.075 * s, .115, -.05); q = [o, o + X(.09 * s, L * .35, -.03), o + X(.10 * s, L * .70, .0), o + X(.17 * s, L, -.05)]; hd.add(path(q, [.034, .026, .019, .005 if s > 0 else .013], 7), 'root', None, .016); hd.add(path([q[1], q[1] + X(.075 * s, .045, .06), q[1] + X(.10 * s, .13, .07)], [.019, .014, .003], 6), 'root', None, .008); s > 0 and hd.add(path([q[2], q[2] + X(-.045, .06, .03), q[2] + X(-.05, .13, .02)], [.015, .010, .002], 6), 'root', None, .008)
    hd.rigid = None; hd.bones = [(ball(H, .2), 'Head'), (ball(J['Neck'] - X(0, .06, 0), .13), 'Neck')]
    arms = Piece('brazos', .0064, (-1.06, .18, -.30), (1.06, 1.60, .62), 26000, blend=.02); legs = Piece('patas', .0068, (-.86, -.01, -.62), (.86, 1.02, .72), 24000, blend=.02)
    for s, q in ((1, 'L'), (-1, 'R')):
        A, E, Ha, W = (J[n + q] for n in ('Arm', 'Forearm', 'Hand', 'Weapon')); sd = 60 + s; big = 1.18 if s < 0 else 1.
        sinew(arms, [A - X(.10 * s, .0, 0), A + X(.05 * s, -.02, 0), mixv(A, E, .5) + X(.03 * s, 0, -.02), E], [.14, .142 * big, .118 * big, .086], 6, 'flesh', 'Arm' + q, .55, seed=sd); arms.add(both(path([A - X(.04 * s, -.05, 0), A + X(.09 * s, .03, 0), mixv(A, E, .55) + X(.05 * s, 0, 0)], [.165, .175 * big, .125 * big], 6), half((-s, -.25, .1), A + X(.02 * s, 0, 0))), 'bark', 'Arm' + q, .02)
        arms.add(ball(E, (.094, .090, .094)), 'root', 'Forearm' + q, .03); sinew(arms, [E, mixv(E, Ha, .35) + X(.030 * s, 0, -.01), Ha], [.092, .128 * big, .080 * big], 6, 'flesh', 'Forearm' + q, .7, seed=sd + 2); arms.add(both(path([mixv(E, Ha, .10), mixv(E, Ha, .40) + X(.030 * s, 0, -.01), mixv(E, Ha, .85)], [.105, .148 * big, .098 * big], 6), half((-s, 0, .7), mixv(E, Ha, .4))), 'bark', 'Forearm' + q, .014)
        d = unit(W - Ha + X(0, -.02, .02)); arms.add(path([Ha - d * .04, Ha + d * .06], [.088 * big, .092 * big], 4), 'root', 'Hand' + q, .02)  # flaying hooks
        for i, (sp, L) in enumerate(((-.70, .25), (-.24, .34), (.22, .35), (.66, .28), (1.5, .20))): o = Ha + d * .07 + X(.02 * s, 0, .062 * sp); e = unit(d + X(.18 * s if i < 4 else -.9 * s, 0, .75 * sp if i < 4 else .5)); L *= big; bn = 'Weapon' + q if i < 4 else 'Hand' + q; arms.add(path([o, o + e * L * .42 + X(.030 * s, .0, .02), o + e * L * .74 + X(.0, -.01, .035)], [.036, .030, .022], 6), 'root', bn, .012).add(path([o + e * L * .72 + X(.0, -.01, .035), o + e * L * .92 + X(-.020 * s, -.015, .060), o + e * L * 1.10 + X(-.065 * s, -.010, .085)], [.0215, .0170, .0020], 7), 'thorn', bn, .004)
        Th, S, Ft, To = (J[n + q] for n in ('Thigh', 'Shin', 'Foot', 'Toes')); sinew(legs, [Th + X(-.06 * s, .10, 0), Th + X(.02 * s, .0, .0), mixv(Th, S, .55) + X(.03 * s, 0, .02), S], [.165, .172, .150, .112], 7, 'flesh', 'Thigh' + q, .5, seed=sd + 4); legs.add(both(path([Th + X(.02 * s, .05, .01), mixv(Th, S, .5) + X(.045 * s, 0, .03), S + X(.01 * s, .05, .02)], [.185, .175, .125], 6), half((-s * .8, 0, -.6), mixv(Th, S, .5) + X(.045 * s, 0, .05))), 'bark', 'Thigh' + q, .016)
        legs.add(ball(S, (.118, .112, .118)), 'root', 'Shin' + q, .03); sinew(legs, [S, mixv(S, Ft, .5) + X(.01 * s, 0, -.01), Ft + X(0, .03, 0)], [.115, .128, .120], 7, 'flesh', 'Shin' + q, .55, seed=sd + 6); g = X(Ft[0], .06, Ft[2] + .02)
        for i in range(11):  # the roots it pulled out with it
            a = -2.9 + 5.8 * i / 10; e = X(np.sin(a) * s, 0, np.cos(a)); L = (.20 + .15 * max(np.cos(a), 0)) * rng.uniform(.85, 1.2); w = rng.uniform(.030, .046); z = e * L; legs.add(path([Ft + e * .05 + X(0, .10, 0), g + e * .11 + X(0, .012, 0), g + z * .72 + X(0, -.030, 0) + X(e[2], 0, -e[0]) * .03 * (-1) ** i, g * (1, .22, 1) + z + X(e[2], 0, -e[0]) * .012 * (-1) ** i], [w * 1.2, w, w * .62, w * .12], 7), 'root', 'Toes' + q if a > -.9 and a < .9 else 'Foot' + q, .02)
        for i in range(5): a = 1.3 * i; e = X(np.sin(a), 0, np.cos(a)); legs.add(rock(g + e * .10 + X(0, .022, 0), (.034, .026, .030), euler(20 * i, 40 * i), sd + i, 3, .010), 'earth', 'Foot' + q, .008)
    for i in range(12): a = 2 * np.pi * i / 12 + .1; e = X(np.sin(a), 0, np.cos(a)); L = rng.uniform(.16, .34); o = X(0, .70, -.02) + e * .19; legs.add(path([o, o + e * .05 - X(0, L * .5, 0), o + e * .02 - X(0, L, 0)], [.036, .024, .0035], 6), 'root', 'Pelvis', .02)  # torn roots under the trunk
    legs.cut(half((0, 1, 0), (0, 0, 0)))
    gear = Piece('costra', .0046, (-.66, .56, -.50), (.66, 1.80, .52), 12000, blend=.006); gear.least = 60
    for a, y, n_ in ((-1.0, 1.36, 4), (2.2, .96, 5), (.75, .80, 3)):  # bracket fungus
        for i in range(n_): d = unit(X(np.sin(a + .16 * (i % 2)), 0, np.cos(a + .16 * (i % 2)))); p = T.fall(X(0, y - .062 * i, -.02) + d * .8, -d, .9); r = rng.uniform(.045, .078); gear.add(both(ball(p, (r, r * .42, r)), half((0, -1, 0), p - X(0, r * .10, 0))), 'fungus', 'Chest' if y > 1.05 else 'Pelvis', .004)
    for i in range(30): a = rng.uniform(0, 6.28); r = rng.uniform(.10, .42); p = T.fall(X(np.sin(a) * r, 1.95, np.cos(a) * r * .55 - .05), (0, -1, 0), 1.0); gear.add(ball(p, X(.034, .013, .030) * rng.uniform(.6, 1.5)), 'moss', 'Chest', .010)
    for a, y, L in ((-.35, 1.44, .20), (.42, 1.02, .26), (-1.5, 1.22, .22), (2.9, 1.30, .28), (1.2, 1.32, .18)):  # honey-dark sap
        d = unit(X(np.sin(a), 0, np.cos(a))); q = [T.fall(X(0, y - L * u, -.02) + d * .8, -d, .9) + d * .004 for u in (0, .3, .6, .85, 1.)]; gear.add(path(q, [.020, .013, .0095, .013, .016], 5), 'sap', 'Chest' if y > 1.05 else 'Spine')
    for i, (a, y) in enumerate(((-.55, .82), (.25, .80), (1.1, .84))):  # what it has peeled
        d = unit(X(np.sin(a), 0, np.cos(a))); p = T.fall(X(0, y, -.02) + d * .8, -d, .9) + d * .016; u = unit(np.cross((0, 1, 0), d)); L = (.24, .30, .22)[i]; gear.add(plate([(-.045, .02), (.045, .025), (.055, -L * .5), (.030, -L * .8), (.036, -L), (-.012, -L * .82), (-.050, -L * .94), (-.040, -L * .4)], p, u, (0, 1, 0), .010, .3, .8), 'hide', 'Pelvis').add(path([p + u * .055 + X(0, .015, 0), p + d * .012 + X(0, .02, 0), p - u * .055 + X(0, .015, 0)], .008, 4), 'root', 'Pelvis')
    return [T, hd, arms, legs, gear]
