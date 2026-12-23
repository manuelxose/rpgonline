"""Hombre del mimbre (ASHES-MON-019, 1×1): the village wove one every harvest and burned it. One year it rained, and nobody went back for it."""
import matter as M
from wardrobe import *

b = Body('wicker', 1.72, dict(gender=.7, age=.5, muscle=.62, weight=.50, height=.8), {}, dict(hand_=(1.10, 1.16)), curl=[.55, .75], elbow=30, open_arms=21)
J, BONES, k, HC = b.J, b.BONES, b.k, b.HC; PLAN = 'biped'; STYLE = dict(stance='claws', stoop=8, stiff=.5, sway=1.4, wide=1.25, step=1.08, jaw=0, lie=.17); FACE = (None, .62); TURN = 22; POSTER = ('melee', .42, -32, 2)
def withy(tone, light, green=.35):
    def paint(s): g = noise(s.P, (.006, .05, .006), 3); a = fbm(s.P, .11, 4, 5); rgb = M.mix(M.C(*tone), M.C(*light), np.clip(.45 + .4 * g + .45 * s.edge + .25 * a, 0, 1)); rgb = M.mix(rgb, M.C(.05, .040, .028), np.clip(.85 * s.cav + .8 * (1 - s.ao), 0, .9)); return M.mix(rgb, M.C(.15, .18, .07), green * step(.1, .7, a) * step(-.3, .6, s.N[:, 1])), .82, 0
    return M.Matter(paint, lambda P: .0009 * noise(P, (.005, .03, .005), 4))
crust = M.bark((.17, .125, .085), (.46, .37, .26), (.80, .36, .06), .25, .30, (.024, .11, .024))
MATS = dict(withy=withy((.24, .17, .095), (.62, .49, .30)), dark=withy((.115, .085, .055), (.36, .27, .17), .6), root=M.wood((.13, .092, .062), (.36, .27, .19)), bark=crust, resin=M.Matter(lambda s: (lambda g: (M.mix(M.C(.10, .028, .008), M.C(.66, .27, .045), g ** 1.4), .16, 0., (.02 + .26 * g ** 2)[:, None] * M.C(1., .38, .05)))(np.clip(.45 + .6 * noise(s.P, .022, 3) + .5 * s.edge, 0, 1))), core=M.Matter(lambda s: (M.mix(M.C(.025, .017, .012), M.C(.13, .085, .05), np.clip(.4 + .5 * noise(s.P, (.012, .04, .012), 2), 0, 1)), .95, 0., (step(.45, .8, noise(s.P, .07, 6)) * .28)[:, None] * M.C(1., .38, .05))), leaf=M.Matter(lambda s: (M.mix(M.C(.16, .085, .03), M.C(.50, .31, .11), np.clip(.5 + .6 * noise(s.P, .02, 2), 0, 1)), .85, 0)), ribbon=M.cloth((.24, .045, .035), (.50, .14, .10), .005, 1.), void=M.flat((.012, .009, .007), .95), char=M.wood((.02, .017, .015), (.13, .11, .10)))


def pieces():
    v = b.V; rng = np.random.default_rng(19); S = b.form; full = box((0, .9 * k, 0), (1.3, 1.3, 1.3)); trunk = b.trunk(S).d  # the trunk alone, so that nothing is woven from an arm to a rib
    core = b.piece('alma', .0068, 7000, (-.70, -.01, -.36), (.70, 1.76, .40), .004); core.shell(S, -.030 * k, .030 * k, full, 'core', None); core.least = 60
    weave = b.piece('trenza', .0042, 42000, (-.74, -.01, -.42), (.74, 1.86, .46), .0015); weave.least = 70
    def around(a, c, wide, step_, r, bone, ry=1., lift=.004, mat='withy', skip=.0, tilt=0., n=22, phase=0., field=None):
        """Withies woven round a limb: each round goes over one stave and under the next."""
        a, c = V(*a), V(*c); L = np.linalg.norm(c - a); d = unit(c - a); u = unit(np.cross(d, (0, .1, 1) if abs(d[2]) < .8 else (1, 0, 0))); w = np.cross(d, u); m = int(L / step_)
        for i in range(m):
            if rng.random() < skip: continue
            o = a + d * L * (i + .5) / m; q = []
            for j in range(n + 1): t = 2 * np.pi * j / n; e = u * np.cos(t) + w * np.sin(t); p = o + d * tilt * np.sin(t + phase) * step_; h = S.fall(p + e * wide, -e, wide * 1.15, field); q.append(h + e * (lift + r * .75 * (1 if (j + i) % 2 else -1)))
            weave.add(path(q, r * rng.uniform(.85, 1.12), 2), mat if rng.random() > .22 else 'dark', bone)
            if rng.random() < .30: j = rng.integers(0, n); e = unit(q[j] - o); l = rng.uniform(.03, .09); weave.add(path([q[j], q[j] + e * l * .5 + d * .01, q[j] + e * l + rng.normal(size=3) * .02], [r * .8, r * .65, r * .2], 4), 'withy', bone)
        return u, w, d, L
    def staves(a, c, wide, count, r, bone, over=.0, field=None):
        a, c = V(*a), V(*c); d = unit(c - a); u = unit(np.cross(d, (0, .1, 1) if abs(d[2]) < .8 else (1, 0, 0))); w = np.cross(d, u)
        for i in range(count): t = 2 * np.pi * i / count; e = u * np.cos(t) + w * np.sin(t); weave.add(path([S.fall(a + (c - a) * f + e * wide, -e, wide * 1.15, field) + e * .003 for f in np.linspace(-over, 1 + over, 7)], r, 2), 'dark', bone)
    hip, chest, neck = J['Pelvis'], J['Chest'], J['Neck']
    staves((0, hip[1] - .03 * k, 0), (0, neck[1] - .05 * k, 0), .34 * k, 18, .0092 * k, None, field=trunk); around((0, hip[1] - .06 * k, 0), (0, neck[1] - .06 * k, 0), .34 * k, .0205 * k, .0078 * k, None, skip=.10, n=36, tilt=.4, field=trunk)
    for s, q in ((1, 'L'), (-1, 'R')):
        for a, c, w_, st, r in (('Arm', 'Forearm', .115, .0180, .0066), ('Forearm', 'Hand', .095, .0170, .0062), ('Thigh', 'Shin', .150, .0200, .0074), ('Shin', 'Foot', .115, .0185, .0068)): A, C = J[a + q], J[c + q]; A = A + (C - A) * (.12 if a in ('Arm', 'Thigh') else 0); staves(A, C, w_ * k, 9, .0078 * k, a + q, .04); around(A, C, w_ * k, st * k, r * k, a + q, skip=.08, n=18, tilt=.6)
        for a in ('Forearm', 'Shin'): p = J[a + q]; [weave.add(path([p + V(np.cos(t), .30 * m * np.sin(t), np.sin(t)) * (.058 if a == 'Forearm' else .070) * k for t in np.linspace(0, 2 * np.pi, 15)], .0082 * k, 3), 'dark', a + q) for m in (-1, 0, 1)]  # bindings at the joints
        H, W = J['Hand' + q], J['Weapon' + q]; d = unit(W - H); side = V(0, 0, 1)  # hands of root
        weave.add(path([H - d * .04 * k, H + d * .03 * k, H + d * .07 * k], [.026 * k, .034 * k, .030 * k], 5, (V(1, 0, 0), .7)), 'root', 'Hand' + q, .006)
        for i in range(5): o = H + d * .060 * k + side * (.034 - .021 * i) * k; e = unit(d + side * (.42 - .22 * i) + V(.12 * s, 0, 0)); L = (.12, .19, .21, .18, .13)[i] * k; weave.add(path([o, o + e * L * .4 + V(.016 * s, 0, 0) * k, o + e * L * .72 + V(-.004 * s, 0, .012), o + e * L + V(-.028 * s, 0, .010)], [.0125 * k, .0105 * k, .0080 * k, .0014], 6), 'root', 'Weapon' + q if i in (1, 2, 3) else 'Hand' + q, .005)
        F_, T_ = J['Foot' + q], J['Toes' + q]
        for i in range(7): t = -1.5 + .5 * i; e = V(np.sin(t), 0, np.cos(t)); L = (.10, .13, .19, .22, .19, .13, .10)[i] * k; o = V(F_[0], .040 * k, F_[2]); weave.add(path([F_ + V(0, .05 * k, 0), o + e * .045 * k, o * (1, .55, 1) + e * L * .6, o * (1, .20, 1) + e * L], [.018 * k, .0175 * k, .0125 * k, .0024], 6), 'root', 'Foot' + q if L < .15 * k else 'Toes' + q, .008)
    hd = b.piece('cesta', .0036, 14000, (-.22, 1.38, -.22), (.22, 1.90, .26), .0015); hd.least = 50; at = lambda x, y, z: HC + v(x, y, z)  # head: a basket with a mask on it
    rad = lambda y: np.interp(y, [-.15, -.10, .0, .08, .14, .165], [.062, .088, .112, .104, .066, .020]) * k
    for y in np.arange(-.145, .160, .0165): n = 30; hd.add(path([at(0, y, -.008) + V(np.sin(t) * .90, 0, np.cos(t)) * (rad(y) + .0050 * k * (1 if (j + int(y * 61)) % 2 else -1)) for j, t in enumerate(np.linspace(0, 2 * np.pi, n + 1))], .0074 * k * rng.uniform(.85, 1.1), 2), 'withy' if rng.random() > .25 else 'dark', 'Head')
    for i in range(15): t = i * 2 * np.pi / 15; L = rng.uniform(.03, .16) * k; hd.add(path([at(0, y, -.008) + V(np.sin(t) * .90, 0, np.cos(t)) * rad(y) for y in (-.15, -.08, 0, .08, .14)] + [at(np.sin(t) * .05, .19, np.cos(t) * .05) + V(np.sin(t) * .5, 1, np.cos(t) * .5) * L], [.0080 * k] * 5 + [.0020], 4), 'dark', 'Head')
    hd.add(ball(at(0, -.01, -.008), v(.082, .125, .090)), 'core', 'Head')
    mask = b.piece('mascara', .0030, 7500, (-.16, 1.36, -.05), (.16, 1.86, .26), .006); mask.bones = [(ball(HC, .2), 'Head')]; f = ball(at(0, -.012, .004), v(.108, .165, .128)); m_ = both(less(f, grow(f, -.013 * k)), half((0, 0, -1), at(0, 0, .040))); mask.add(m_, 'bark'); mask.cut(half(unit(V(1, -.5, 0)), at(-.050, .055, 0))).cut(half(unit(V(-1, .55, 0)), at(.062, -.095, 0)))  # half the mask fell away
    mask.cut(ball(at(.040, .018, .12), v(.024, .0135, .05), euler(0, 0, -12)), .003, 'void').cut(ball(at(-.036, .010, .12), v(.018, .020, .05), euler(0, 0, 14)), .003, 'void').cut(path([at(-.040, -.070, .125), at(-.010, -.082, .135), at(.024, -.074, .130), at(.050, -.052, .115)], [.004, .010, .009, .003], 5), .002, 'void').add(path([at(.004, .030, .120), at(.006, -.018, .146), at(.0, -.038, .134)], [.010, .015, .010], 5), 'bark', 'Head', .008).add(path([at(-.05, .040, .112), at(.0, .044, .132), at(.055, .056, .112)], [.008, .013, .007], 5), 'bark', 'Head', .008)
    [mask.add(ball(at(*p), .0072 * k), 'resin', 'Head') for p in ((.040, .016, .098), (-.036, .010, .098))]
    knots = b.piece('resina', .0036, 13000, (-.66, .08, -.32), (.66, 1.62, .40), .008); knots.least = 30
    for p, r, bn in (((.05, 1.12, .3), .046, 'Chest'), ((-.10, 1.27, .3), .030, 'Chest'), ((.12, .98, .3), .026, 'Spine'), ((-.04, .90, .3), .030, 'Pelvis'), ((.08, 1.22, -.3), .036, 'Chest'), ((-.06, 1.02, -.3), .028, 'Spine')): z = -1 if p[2] > 0 else 1; o = S.fall(v(*p), (0, 0, z), .5) + V(0, 0, -z) * .010; knots.add(ball(o, V(1, 1.15, .7) * r * k), 'resin', bn).add(path([o - V(0, r * .6, 0) * k, o - V(0, r * 1.7, z * .003) * k, o - V(0, r * 2.7, 0) * k], [r * .36 * k, r * .20 * k, r * .24 * k], 5), 'resin', bn, .010)
    for q in 'LR': [knots.add(ball(J[a + q] + V(0, 0, z) * k, v(r, r * 1.1, r)), 'resin', a + q) for a, z, r in (('Forearm', -.050, .024), ('Shin', .066, .029), ('Arm', .045, .026))]
    # incomplete plates of bark tied over the wicker
    plates_ = b.piece('cortezas', .0044, 13000, (-.62, .10, -.36), (.62, 1.62, .42), .005)
    def slab(c, h, R, bone): plates_.shell(S, .014 * k, .020 * k, box(v(*c), v(*h), R, .01), 'bark', bone, .003)
    slab((.13, 1.29, .10), (.095, .105, .16), euler(0, 0, 14), 'Chest'); slab((-.10, 1.10, -.16), (.10, .15, .14), euler(0, 0, -8), 'Chest'); slab((-.13, .98, .10), (.07, .09, .16), euler(0, 0, 18), 'Spine')
    for s, q in ((1, 'L'), (-1, 'R')):
        for a, c, u, h, t in ((('Arm', 'Forearm', .16, .075, 8) if s > 0 else ('Forearm', 'Hand', .45, .09, -6)), (('Shin', 'Foot', .40, .13, 5) if s > 0 else ('Thigh', 'Shin', .50, .11, -9))): p = J[a + q] * (1 - u) + J[c + q] * u; plates_.shell(S, .014 * k, .020 * k, both(box(p, v(.12, h, .12), euler(0, 0, t), .01), half(-unit(V(s * .8, 0, .7)), p - unit(V(s * .8, 0, .7)) * .008)), 'bark', a + q, .003)
    offer = b.piece('ofrendas', .0036, 5200, (-.34, .55, -.30), (.34, 1.62, .36), .003)  # ribbons the village tied, dead leaves, one burnt side
    for i in range(9): a = -2.4 + .6 * i; o = V(np.sin(a), 0, np.cos(a)); p = S.fall(V(0, b.WY, 0) + o * .5, -o, .6) + o * .016; L = rng.uniform(.10, .22) * k; offer.add(path([p, p - V(0, L * .5, 0) + o * .020, p - V(0, L, 0) + o * .010 + rng.normal(size=3) * .02], [.011 * k, .013 * k, .010 * k], 5, (o, .26)), 'ribbon' if i % 3 else 'leaf', 'Pelvis')
    offer.add(path([S.fall(V(0, b.WY, 0) + V(np.sin(t), 0, np.cos(t)) * .5, -V(np.sin(t), 0, np.cos(t)), .6, trunk) + V(np.sin(t), 0, np.cos(t)) * .015 for t in np.linspace(0, 2 * np.pi, 24)], .0105 * k, 3), 'ribbon', 'Spine')
    for i in range(24): a = rng.uniform(-3.1, 3.1); y = rng.uniform(1.02, 1.38); o = V(np.sin(a), 0, np.cos(a)); p = S.fall(V(0, y * k, 0) + o * .5, -o, .6) + o * .014; d = unit(o * .5 + rng.normal(size=3)); L = .030 * k; offer.add(path([p, p + d * L * .5, p + d * L], [.002, .0125 * k, .0018], 5, (unit(o + rng.normal(size=3) * .4), .24)), 'leaf', 'Chest')
    return [core, weave, hd, mask, knots, plates_, offer]
