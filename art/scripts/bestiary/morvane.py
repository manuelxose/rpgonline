"""Morvane, la Cosechadora (REF-06): she reaped the wheat of Vallegrís; the Hollow Tree grew over her while she reaped. Bark for a hood, roots for feet, sap where blood should be."""
import matter as M
from wardrobe import *
from anatomy import tri

b = Body('reaper', 1.70, dict(gender=.1, age=.68, muscle=.5, weight=.3, proportions=.8, height=.7, cupsize=.3), {'head-oval': .5, '*-cheek-bones-incr': .8, '*-cheek-volume-decr': .9, 'mouth-angles-down': .5, 'nose-hump-incr': .4, 'neck-scale-vert-incr': .3}, dict(hand_=(1.05, 1.22), lowerarm_=(1., 1.08)), open_arms=16)
J, BONES, k, HC = b.J, b.BONES, b.k, b.HC; PLAN = 'biped'; STYLE = dict(stance='maul', robe=True, stoop=9, step=1.1, sway=1.2, jaw=8, lie=.15); FACE = (None, .52); TURN = 18
def sapped(P): x, y = np.abs(P[:, 0]), P[:, 1]; d = b.EL[1] - .008 - y; return np.clip(step(.0030, .0010, np.abs(x - b.EL[0] - .0014 * np.sin(y * 240))) * step(-.002, .004, d) * step(.07, .05, d) + .55 * step(.022, .010, np.hypot(x - b.EL[0], (y - b.EL[1]) * 1.4)), 0, 1) * (P[:, 2] > HC[2] + .03)
pale = M.skin((.60, .55, .46), (.46, .36, .28), (.24, .22, .18), sapped, (.16, .075, .02))
def face(s):
    rgb, r, m = pale.paint(s); v = np.abs(noise(s.P + .02 * noise(s.P, .05)[:, None], (.05, .09, .05), 3)); g = step(.05, .01, v) * step(.03, .09, np.abs(s.P[:, 0]) + .3 * np.maximum(HC[1] - .06 - s.P[:, 1], 0)); d = b.EL[1] - .008 - s.P[:, 1]; t = sapped(s.P) * step(.0, .02, d); return M.mix(rgb, M.C(.75, .42, .10), .7 * g), r, m, np.clip((.35 * g + .55 * t)[:, None] * M.C(1., .55, .13), 0, 1)
MATS = dict(skin=M.Matter(face, None, pale.micro), eye=M.eye(b.eyes(), (1., .62, .16), (.70, .58, .36), (0, 0, 1), .62, .2, 1.), lip=M.skin((.30, .19, .13), (.24, .13, .09)), bark=M.bark(), hood=M.bark((.115, .092, .072), (.33, .27, .20), bleed=.20, grain=(.034, .10, .034)), plate=M.bark((.19, .175, .155), (.52, .47, .39), bleed=.24, grain=(.020, .15, .020)), root=M.bark((.17, .15, .135), (.42, .37, .30), bleed=.30), straw=M.straw(), ear=M.straw((.56, .40, .14), (.92, .74, .36)), gown=M.cloth((.165, .17, .11), (.38, .37, .24), .009, 1.), hair=M.straw((.24, .20, .13), (.58, .50, .33)), wood=M.bark((.15, .13, .115), (.38, .33, .27), bleed=.28, power=1.), steel=M.iron(.34, (.34, .34, .35), 1.1), hand=M.bark((.23, .215, .20), (.50, .46, .38), bleed=.2, grain=(.014, .07, .014)), leaf=M.flesh((.20, .21, .11), (.25, .13, .05), (.42, .38, .19)), rope=M.straw((.30, .22, .11), (.60, .47, .26)))


def pieces():
    v = b.V; at = lambda x, y, z: HC + v(x, y, z); rng = np.random.default_rng(9); head = b.head('skin', lip='lip', tris=7000)
    hood = b.piece('hood', .0034, 17000, (-.38, .9, -.38), (.38, 1.95, .34)); b.hood(hood, 'hood', (.066, .102), peak=.10, mantle=.13, hem=.14, folds=(7, .012), thick=.0085, ragged=.02); hood.weigh = b.mantle(); hood.least = 500
    for s in (1, -1):  # broken branches crown the hood
        for p, d, L in ((at(.05 * s, .10, .02), (.45 * s, 1, .1), .17), (at(.082 * s, .05, -.03), (.95 * s, .75, -.2), .14), (at(.03 * s, .115, -.05), (.2 * s, 1, -.6), .13)):
            d = unit(d); q = p + d * L * k; w = rng.uniform(-.018, .018, (2, 3)); m = p + d * L * .5 * k + w[0]; hood.add(path([p - d * .02, p + d * L * .25 * k, m, q + w[1]], [.0155 * k, .0125 * k, .0088 * k, .0036]), 'root', None, .012); hood.add(path([m, m + unit(d + (s * .8, .1, .5)) * L * .22 * k, m + unit(d + (s * .5, .6, .7)) * L * .42 * k], [.0078 * k, .0062 * k, .0034]), 'root', None, .006); hood.add(path([m * .6 + p * .4, m + unit(d + (-s * .8, .3, -.4)) * L * .34 * k], [.0068 * k, .0034]), 'root', None, .006)
    for i in range(13): t = -2.3 + i * .383; p = at(np.sin(t) * .074, -.022 + np.cos(t) * .108, .098 - .03 * np.cos(t) ** 2); hood.add(ball(p + rng.normal(size=3) * .003, v(.013, .019, .012), euler(*rng.uniform(-40, 40, 3))), 'hood', None, .010)
    shell_ = hood.d.copy()
    def lies(q): now, hood.d = hood.d, shell_; e = hood.sample(np.asarray(q, F)[None])[0]; hood.d = now; return abs(e) < .012
    for r in range(6):  # plates of bark, lapped like shingles from the shoulder up: long, stiff, split at the foot
        u = r / 5; n = (17, 16, 14, 12, 10, 8)[r]
        for i in range(n):
            a = (i + .5 * (r % 2)) * 2 * np.pi / n + rng.normal() * .05; d = V(np.sin(a), 0, np.cos(a))
            if d[2] > .52 and u > .30 or d[2] > .9 and r == 0: continue
            q = hood.fall(HC + v(0, -.30 + .42 * u, 0) + d * .60, -d, .60, shell_)
            if not lies(q): continue
            R = euler(-16 + 12 * u, np.degrees(a), rng.uniform(-7, 7)); w, h_ = (.036 - .012 * u) * rng.uniform(.85, 1.1), (.094 - .030 * u) * rng.uniform(.85, 1.15); t = V(w, h_, .0075) * k
            plank = box(q + d * .010 * k, t, R, .002); notch = q + R @ (V(rng.uniform(-.4, .4) * w, -h_, 0) * k); hood.add(less(plank, tri(notch + R @ V(-.011, -.01, 0) * k, notch + R @ V(.011, -.01, 0) * k, notch + R @ V(.002, .062, 0) * k, .02)), 'plate', None, .002)
    hair = Piece('hair', .003, at(-.15, -.46, -.1), at(.15, .1, .17), 2600)
    for i in range(12):
        t = i / 11; s = rng.uniform(-.01, .01); L = rng.uniform(.26, .44); hair.pair(path([at(.03 + .03 * t, .072, .070 - .03 * t), at(.062 + .008 * t, .0, .066 - .035 * t), at(.068 + .012 * t + s, -.12, .066 - .02 * t), at(.075 + .018 * t - s, -.12 - L * .5, .098 - .02 * t), at(.070 + .016 * t + s, -.12 - L, .115 - .02 * t)], [.0072 * k, .0092 * k, .0085 * k, .0062 * k, .001]), 'hair', k=.004)
    hair.weigh = lambda P: (lambda u: {'Head': 1 - u, 'Chest': u})(step(b.NY + .03, b.NY - .08, P[:, 1]))
    gown = b.piece('gown', .0050, 10000, (-.46, -.01, -.46), (.46, 1.72, .46)); b.cover(gown, b.torso(high=.0), 'gown', .003, .022); gown.add(ball(V(0, b.WY + .17 * k, .010), v(.132, .20, .118)), 'gown', None, .05 * k); b.skirt(gown, 'gown', hem=.10, r=(.105, .235), folds=(11, .022), ragged=.045); gown.weigh = b.follow(.3)
    for i in range(22):  # bark grown over the cloth, as plates
        a = rng.uniform(0, 2 * np.pi); y = b.WY + rng.uniform(-.62, .02) * k; u = (b.WY - y) / (.62 * k); r = (.13 + .10 * u ** .8) * k; o = V(np.sin(a), 0, np.cos(a)); gown.add(ball(V(0, y, 0) + o * r, v(.040 + .03 * rng.random(), .075 + .05 * rng.random(), .016), euler(-12 * u, np.degrees(a), rng.uniform(-18, 18))), 'bark', None, .014)
    b.cover(gown, both(union(ball((.0, b.WY + .2 * k, .09), v(.075, .15, .12)), ball((.10 * k, b.WY + .3 * k, .03), v(.08, .09, .12)), ball((-.10 * k, b.WY + .06 * k, .05), v(.07, .10, .12))), b.torso(high=-.02)), 'bark', .018, .018, .006)
    slv = b.piece('sleeves', .0044, 3400, (-.5, .55, -.32), (.5, 1.7, .42)); b.sleeves(slv, 'gown', 0, 1.35, .005, .020, .088)
    for q, s in (('L', 1), ('R', -1)):
        A, E, H = J['Arm' + q], J['Forearm' + q], J['Hand' + q]; b.cover(slv, b.arm(q, 1.15, 2.05, .08), 'bark', .0, .016, 0, 'Forearm' + q)
        for i in range(6): a = rng.uniform(0, 6.3); o = V(np.sin(a), .1, np.cos(a)); slv.add(path([E * 1.02 - H * .02 + o * .042 * k, (E + H) / 2 + euler(0, 60) @ o * .046 * k, H + euler(0, 120) @ o * .034 * k, H + (H - E) * .16 + euler(0, 150) @ o * .036 * k], [.009 * k, .0085 * k, .0065 * k, .001]), 'root', 'Forearm' + q, .006)
        for i in range(3): p = A + v((.02 + .03 * i) * s, .045 - .014 * i, -.02 + .03 * (i - 1)); slv.add(path([p, p + v(.03 * s, .06, -.01), p + v(.075 * s, .105 - .02 * i, -.03)], [.018 * k, .012 * k, .0015]), 'root', 'Arm' + q, .012)
    roots = Piece('roots', .0050, (-.56, -.02, -1.02), (.56, .48, .72), 10000, blend=.05)
    for i in range(21):
        a = i / 21 * 2 * np.pi + rng.uniform(-.1, .1); o = V(np.sin(a), 0, np.cos(a)); t = V(np.cos(a), 0, -np.sin(a)); w = rng.uniform(-.05, .05, 3); R = rng.uniform(.30, .48) * (1 + .95 * max(0, -o[2]) ** 2 + .35 * max(0, o[2]) ** 2); roots.add(path([o * .10 * k + V(0, .40, 0), o * .17 * k + V(0, .22, 0) + t * w[0], o * (.21 + .03 * (i % 3)) + V(0, .07, 0) + t * w[1], o * R * .85 + V(0, .022, 0) + t * w[2], o * R + V(0, .008, 0) + t * w[2] * 1.7], [.030, .031, .026, .0165, .0015], 6), 'root', None, .02)
        if i % 2: q = o * .23 + V(0, .05, 0); roots.add(path([q, q + o * .07 + t * .06 - V(0, .025, 0), q + o * .12 + t * .13 - V(0, .038, 0)], [.0155, .010, .001]), 'root', None, .012)
    roots.add(limb((0, .44, 0), (0, .16, 0), .12 * k, .15 * k), 'root', None, .05); follow = b.follow(.3); roots.weigh = lambda P: (lambda g, w: {n: x * (1 - g) + (g * .5 if n in ('ThighL', 'ThighR') else 0) * 0 for n, x in w.items()} | {'Root': g})(step(.16, .05, P[:, 1]) * .55, follow(P))
    belt = Piece('sheaves', .0032, (-.34, .4, -.34), (.34, 1.2, .34), 6400, blend=.02); belt.bones = []; [b.rope(b.WY + .004 - .017 * i, .133 + .003 * i, .0088, 'rope', belt, 'Spine', .016) for i in range(3)]
    for a, L in ((.75, .30), (-.85, .26), (2.3, .28), (-2.4, .30)):  # ears of wheat, the last she cut
        o = V(np.sin(a), 0, np.cos(a)); t = V(np.cos(a), 0, -np.sin(a)); p = V(0, b.WY - .01, 0) + o * .145 * k
        for i in range(9): f = (i - 4) * .011; q = p + t * f * 1.0 + o * rng.uniform(-.006, .01); e = q - V(0, L * rng.uniform(.8, 1.05), 0) + t * f * 3.6 + o * .055; belt.add(path([q + V(0, .055, 0) + t * f, q, (q + e) / 2 + o * .012, e], [.0052, .0062, .0054, .0046]), 'straw', 'Pelvis', .002).add(ball(e, (.0125, .036, .0125), euler(0, 0, -f * 300)), 'ear', 'Pelvis', .004); [belt.add(limb(e - V(0, .012 * j, 0), e + t * (.012 * (-1) ** j + f * .5) + o * (.010 * (j % 3) - .004) - V(0, .058 + .010 * j, 0), .0030, .0012), 'ear', 'Pelvis', .001) for j in range(4)]
        belt.add(ring(p, (0, 1, 0), .036, .0062), 'rope', 'Pelvis')
    w = J['WeaponR']; q = lambda x, y, z=0.: w + V(x, y, z) * k; sc = Piece('scythe', .0040, q(-.24, -.72, -.14), q(.74, 1.02, .14), 5600, 'WeaponR'); sc.least = 300; sc.add(path([q(.02, -.68), q(-.022, -.3), q(.006, .1), q(-.018, .5), q(.02, .84)], [.017 * k, .0205 * k, .0165 * k, .0195 * k, .0225 * k], 8), 'wood')
    for i in range(3): sc.add(path([q(np.cos(t * 3 + i * 2.1) * .021 - .004, .30 + t * .16, np.sin(t * 3 + i * 2.1) * .021) for t in np.linspace(0, 3.2, 12)], [.0065 * k] * 11 + [.002]), 'root', None, .003)
    c = [q(.0, .84), q(.16, .905), q(.34, .895), q(.52, .80), q(.66, .62)]; mid = curve(c, 9); wd = np.interp(np.linspace(0, 1, len(mid)), [0, .12, .5, 1], [.03, .052, .043, .002]) * k; tan = np.gradient(mid, axis=0); up = np.array([unit(np.cross((0, 0, 1), x)) for x in tan]); poly = np.vstack([mid + up * wd[:, None] * .45, (mid - up * wd[:, None])[::-1]]) - w; sc.add(plate(poly[:, :2], w, (1, 0, 0), (0, 1, 0), .013 * k, 1.), 'steel', None, .001)
    sc.add(path([m + up[i] * wd[i] * .42 for i, m in enumerate(mid)][::3], [.0085 * k] * 11 + [.003] * (len(mid[::3]) - 11) if len(mid[::3]) > 11 else .007 * k, 3), 'steel', None, .002)
    for i in range(7): t = i / 6; sc.add(ring(q(-.012 + .03 * t, .79 + .055 * t), (.1 + .5 * (i % 2), 1, .2), .0235 * k, .0072 * k), 'root', None, .003)
    for y in (-.06, .0, .06): sc.add(ring(q(-.004, y), (.2, 1, 0), .0185 * k, .0055 * k), 'rope', None, .002)
    for i, (x, y) in enumerate(((.03, .70), (-.03, .60), (.028, .47), (-.03, .36))): s = 1 if x > 0 else -1; sc.add(feather(q(x * .6, y), q(x * 2.6, y + .035, .02 * s), .030 * k, .0036, n=(.2, .3, 1)), 'leaf')
    return [head, hood, hair, gown, slv, roots, belt, b.hands('hand', .12), sc]
