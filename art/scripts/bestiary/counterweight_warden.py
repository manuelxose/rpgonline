"""La Guardiana de los Contrapesos (ASHES-BOSS-001, 2×2): she raised the gate of the fortress every morning for three hundred years. Nobody told her the siege was over."""
import matter as M
from wardrobe import *
from golem import plated, rivets, disc, cable, rock

b = Body('gatewarden', 2.04, dict(gender=.10, age=.52, muscle=.82, weight=.52, height=.72), {'*-cheek-bones-incr': .5}, dict(hand_=(1.12, 1.10)), dict(), dict(Lead=('Pelvis', lambda j: j['Pelvis'] + (0, .04, 0))), open_arms=20)
J, BONES, k, HC = b.J, b.BONES, b.k, b.HC; PLAN = 'biped'; STYLE = dict(stance='maul', robe=True, stoop=3, crouch=.0, wide=1.1, step=1.15, sway=.9, stiff=.7, jaw=0, lie=.24, pose=dict(g=0, r=(-.24, -.04, .16), l=(.22, -.02, .20), w=(.1, .5, .85), ws=(1, 0, 0), v=(.1, .4, .9)), dangle=dict(Lead=('Spine', -.8))); FACE = (None, .66); TURN = 22; POSTER = ('heavy', .40, -30, 1)
GATE = b.V(0, 1.150, .150)
black = M.iron(.20, (.098, .097, .104), 1.5); cast = M.iron(.10, (.150, .150, .160), .7)
def soot(s): a = black.paint(s); g = step(.30 * k, .05 * k, np.linalg.norm(s.P - GATE, axis=1)) * np.clip(.12 + 1.3 * s.cav, 0, 1); return a[0], np.clip(a[1] + .14, 0, 1), a[2], (.7 * g)[:, None] * M.C(1., .46, .14)
def wept(s):
    """Three hundred years of rain have run from her eyes."""
    a = cast.paint(s); q = (s.P - HC) / k; run = sum(step(.0085, .0020, np.abs(q[:, 0] - x - .0035 * np.sin(q[:, 1] * 90))) for x in (.030, -.034, .041)) * step(.028, .012, q[:, 1]) * step(-.12, -.02, q[:, 1]) * (q[:, 2] > .02); return M.mix(a[0], M.C(.30, .115, .040), .85 * np.clip(run, 0, 1)), np.clip(a[1] + .3 * run, 0, 1) if np.ndim(a[1]) else a[1], a[2] * (1 - np.clip(run, 0, 1))
def scorched(s): a = gown.paint(s); h = s.P[:, 1] / k; return M.mix(a[0], M.C(.030, .024, .022), .80 * step(.42, .02, h + .10 * noise(s.P, .10, 4))), a[1], 0
gown = M.cloth((.200, .042, .036), (.44, .120, .095), .010, 1.)
MATS = dict(mail=M.mail(), black=M.Matter(soot, black.relief, black.micro), cast=M.Matter(wept, cast.relief, cast.micro), edge=M.iron(.16, (.33, .33, .34), 1.), rust=M.iron(.75, (.17, .16, .155), 1.4), lead=M.metal((.135, .140, .150), (.42, .43, .45), (.05, .05, .055), .58), brass=M.metal((.36, .26, .11), (.78, .60, .32), (.06, .045, .02), .44), wire=M.iron(.22, (.27, .27, .275), .4), fire=M.glow((1., .48, .14), 1.), void=M.flat((.010, .008, .008), .92), gown=M.Matter(scorched, gown.relief, gown.micro), under=M.cloth((.07, .055, .05), (.19, .16, .14), .009, 1.), glove=M.leather((.075, .055, .045), (.23, .17, .13)), strap=M.leather((.085, .055, .040), (.26, .18, .125)))


def pieces():
    v = b.V; at = lambda x, y, z: HC + v(x, y, z); rng = np.random.default_rng(101); out = lambda x, y: cu.fall(v(x, y, .6), (0, 0, -1))
    # a face cast for the keystone of the gate, and later given to her
    head = b.head('cast', eye=None, tris=8200); [head.cut(ball(V(*c) + v(0, 0, .008), v(.0165, .0080, .018)), .004, 'void').add(ball(V(*c) + v(0, 0, -.003), q * .66), 'fire', 'Head') for c, q in b.eyes()]
    head.cut(path([at(-.060, .125, .070), at(-.044, .060, .110), at(-.052, .0, .11), at(-.040, -.060, .10)], [.0006, .0026, .0018, .0004], 7), .001, 'void')
    crown = Piece('corona', .0036, at(-.20, .00, -.24), at(.20, .30, .20), 5500, 'Head', blend=.004); C = at(0, .040, -.022); up = unit(V(0, 1, -.16)); w0, w1 = .106 * k, .127 * k
    crown.add(less(disc(C, C + up * .105 * k, w0, w1), disc(C - up * .02, C + up * .13 * k, w0 - .012 * k, w1 - .010 * k)), 'black').add(ring(C + up * .006 * k, up, w0 + .002 * k, .0085 * k, 1.5), 'edge', None, .002).add(ring(C + up * .070 * k, up, .120 * k, .0062 * k, 1.5), 'edge', None, .002)
    for i in range(10):  # battlements
        a = 2 * np.pi * (i + .5) / 10; d = V(np.sin(a), 0, np.cos(a)); c = C + up * .118 * k + d * .122 * k; crown.add(box(c, v(.0265, .0270 + .004 * (i % 3), .0085), euler(0, np.degrees(a)), .002), 'black', None, .002)
        if i % 2: crown.cut(box(C + up * .040 * k + d * .120 * k, v(.0042, .018, .030), euler(0, np.degrees(a)), .001), .001)
        crown.add(ball(C + up * .070 * k + d * .126 * k, .0072 * k), 'brass', None, .001)
    coif = b.piece('toca', .0036, 7000, (-.30, 1.16, -.30), (.30, 1.92, .34)); b.hood(coif, 'mail', (.060, .098), peak=.0, mantle=.115, hem=.10, folds=(9, .004), thick=.0052); coif.weigh = b.mantle(); coif.add(path([at(np.sin(t) * .064, .012 + np.cos(t) * .100, .072 - .030 * abs(np.cos(t))) for t in np.linspace(-np.pi, np.pi, 25)], .0052 * k, 3), 'strap', 'Head', .002)
    # cuirass: a gatehouse, with the winch fire burning behind its portcullis
    cu = b.piece('coraza', .0044, 11000, (-.32, .80, -.34), (.32, 1.52, .38), .02); torso = both(b.torso(low=.02, high=-.045), box((0, .95 * k, 0), v(.19, .55, .3))); b.cover(cu, torso, 'black', .020, .015, .0, 'Chest'); cu.add(ball(v(0, 1.21, .075), v(.125, .115, .075)), 'black', 'Chest', .035 * k)
    def arch(w, lo, hi, z0, z1): c = v(0, 1.150, 0); return union(box(c + v(0, (hi + lo) / 2, (z0 + z1) / 2), v(w, (hi - lo) / 2, (z1 - z0) / 2), None, .001), disc(c + v(0, hi, z0), c + v(0, hi, z1), w * k))
    zf = max(out(0, y)[2] / k for y in (1.08, 1.15, 1.21)); cu.add(arch(.076, -.085, .045, zf - .06, zf + .010), 'black', 'Chest', .006 * k).add(less(arch(.083, -.092, .045, zf - .02, zf + .019), arch(.067, -.074, .045, zf - .06, zf + .06)), 'edge', 'Chest', .002); cu.cut(arch(.058, -.072, .045, zf - .050, zf + .06), .001, 'void').add(ball(v(0, 1.135, zf - .052), v(.050, .075, .016)), 'fire', 'Chest')
    [cu.add(limb(v(x, 1.070, zf - .006), v(x, 1.245, zf - .006), .0056 * k, .0056 * k), 'edge', 'Chest') for x in (-.036, -.012, .012, .036)]; [cu.add(limb(v(-.060, y, zf - .009), v(.060, y, zf - .009), .0050 * k), 'edge', 'Chest', .001) for y in (1.105, 1.150, 1.195)]
    for s in (1, -1): line = [out(x * s, y) for x, y in ((.150, 1.36), (.128, 1.27), (.112, 1.17))]; cu.add(path(line, .0070 * k, 6, ((0, 0, 1), .6)), 'edge', 'Chest', .003 * k); rivets(cu, [out(.136 * s, y) + v(0, 0, .002) for y in (1.33, 1.28, 1.23)] + [out((.118 - .001 * i) * s, 1.18 - .045 * i) for i in range(1)], .0078 * k, 'edge', 'Chest')
    for i in range(4): b.cover(cu, both(box((0, b.WY + (.040 - .034 * i) * k, 0), v(.20, .0205, .3), euler(3), .003), box((0, .9 * k, 0), v(.19, .5, .3))), 'rust' if i % 2 else 'black', .022 + .0055 * i, .011, .0025, 'Spine' if i < 3 else 'Pelvis')
    gorget = b.piece('gola', .0038, 3600, (-.24, 1.26, -.22), (.24, 1.58, .24)); [plated(gorget, V(0, b.NY + (.018 - .036 * i) * k, .004), v(.094 + .026 * i, .062, .094 + .022 * i), euler(8), 'black' if i % 2 else 'rust', 'Neck' if i == 0 else 'Chest', half((0, -1, 0), (0, b.NY + (.004 - .038 * i) * k, 0)), .010 * k) for i in range(3)]
    # the windlass she carries, and the cables that go to it from her crown like braids
    D = v(0, 1.285, -.285); w = b.piece('torno', .0046, 8000, (-.40, 1.02, -.50), (.40, 1.52, -.06), .003); w.bones = [(box(D, v(.4, .3, .3)), 'Chest')]
    for s in (1, -1): w.add(plate([(-.055, -.030), (.030, -.050), (.150, -.030), (.170, .020), (.150, .055), (.030, .050), (-.055, .030)], D + v(.175 * s, 0, 0), (0, -.10, 1), (0, 1, .1), .020 * k, .2), 'black', 'Chest', .003).add(disc(D + v(.160 * s, 0, 0), D + v(.200 * s, 0, 0), .040 * k), 'edge', 'Chest', .002).add(disc(D + v(.130 * s, 0, 0), D + v(.150 * s, 0, 0), .098 * k), 'black', 'Chest').add(ring(D + v(.140 * s, 0, 0), (1, 0, 0), .098 * k, .0105 * k, 1.3), 'edge', 'Chest', .001)
    w.add(limb(D - v(.27, 0, 0), D + v(.27, 0, 0), .018 * k), 'brass', 'Chest').add(disc(D - v(.14, 0, 0), D + v(.14, 0, 0), .052 * k), 'rust', 'Chest'); [w.add(ring(D + v(-.118 + .0158 * i, 0, 0), (1, .05, 0), .062 * k, .0082 * k), 'wire', 'Chest') for i in range(16)]
    for s in (1, -1):  # hand wheels
        Q = D + v(.252 * s, 0, 0); w.add(ring(Q, (1, 0, 0), .118 * k, .0100 * k, 1.3), 'rust', 'Chest').add(disc(Q - v(.012, 0, 0), Q + v(.012, 0, 0), .028 * k), 'brass', 'Chest', .002)
        for i in range(6): a = i * np.pi / 3 + .3; d = V(0, np.sin(a), np.cos(a)); w.add(limb(Q, Q + d * .150 * k, .0070 * k, .0085 * k), 'edge', 'Chest', .002)
    hair = b.piece('trenzas', .0040, 4500, (-.26, 1.24, -.38), (.26, 1.92, .06), .002); hair.bones = [(ball(HC, .14 * k), 'Head'), (box(D, v(.3, .14, .2)), 'Chest')]
    for i in range(9): a = np.pi + (i - 4) * .40; p = C + V(np.sin(a), .02, np.cos(a)) * (w0 - .004 * k); q = D + v((i - 4) * .026, .062, .010 - .02 * (i % 2)); m = p * .45 + q * .55 + v((i - 4) * .010, .0, -.040); e = m * .5 + p * .5 + v(0, 0, -.018); f = m * .5 + q * .5 + v(0, 0, -.016); [cable(hair, g, h, .0088 * k, 'wire', None) for g, h in ((p, e), (e, m), (m, f), (f, q))]; hair.add(limb(p + v(0, .008, 0), p - v(0, .020, 0), .0125 * k), 'brass', None, .001)
    arms = b.piece('brazos', .0044, 15000, (-.66, .40, -.36), (.66, 1.60, .48), .012)
    for s, q in ((1, 'L'), (-1, 'R')):
        A, E, H, W = (J[n + q] for n in ('Arm', 'Forearm', 'Hand', 'Weapon')); g = 1.24 if s < 0 else 1.06
        for i in range(4): r = v(.112 - .009 * i, .080, .114 - .008 * i) * g; plated(arms, A + v((.012 + .012 * i) * s, .024 - .040 * i, 0) * g, r, euler(0, 0, -24 * s), 'rust' if i == 1 else 'black', 'Arm' + q, half((-.40 * s, -1, 0), A + v(-.01 * s, .016 - .041 * i, 0) * g), .011 * k); rivets(arms, [A + v((.012 + .012 * i) * s, .024 - .040 * i, 0) * g + euler(0, 0, -24 * s) @ (unit(V(np.sin(t), .10, np.cos(t))) * r) for t in np.linspace(-1.2, 1.2, 5) + np.pi / 2 * s], .0074 * k, 'edge', 'Arm' + q)
        arms.add(plate([(-.070, -.03), (.070, -.03), (.082, .070), (.050, .105), (.030, .080), (.0, .120), (-.030, .080), (-.055, .100), (-.082, .070)], A + v(-.028 * s, .070, 0) * g, (0, 0, 1), unit(V(.22 * s, 1, 0)), .012 * k * g, .25), 'black', 'Arm' + q, .004 * k)  # a parapet against the neck
        b.cover(arms, b.arm(q, .40, .90, .09), 'rust', .012, .012, .002, 'Arm' + q); arms.add(disc(E - v(.062, 0, .006), E + v(.062, 0, -.006), .046 * k), 'black', 'Forearm' + q, .004).add(disc(E - v(.074, 0, .006), E + v(.074, 0, -.006), .022 * k), 'brass', 'Forearm' + q, .002); b.cover(arms, b.arm(q, 1.12, 1.90, .10), 'black', .014, .014 if s > 0 else .026, .0, 'Forearm' + q); [b.cover(arms, b.arm(q, t, t + .09, .11), 'edge', .022 if s > 0 else .034, .010, .002, 'Forearm' + q) for t in (1.14, 1.80)]
        if s > 0:
            h = H * .55 + W * .45; d = unit(W - H); n = unit(np.cross(d, V(0, 0, 1)) * s); [plated(arms, h - d * (.030 - .024 * i) * k + n * .004, v(.047, .025, .057), None, 'rust' if i % 2 else 'black', 'Hand' + q, half(-n, h + n * .006), .009 * k) for i in range(3)]
    # the hammer: a counterweight put to other uses
    W, H = J['WeaponR'], J['HandR']; hm = Piece('martillo', .0050, W + v(-.24, -.32, -.30), W + v(.24, .20, .36), 5500, blend=.004); hm.bones = []; c = W + v(0, -.045, .030); R = euler(-6); hb = 'WeaponR'
    hm.add(rock(c, v(.118, .132, .205), R, 5, 6, .010), 'lead', hb); [hm.add(less(box(c + R @ v(0, 0, z), v(.1255, .1395, .0190), R, .006), box(c, v(.110, .124, .5), R)), 'black', hb, .001) for z in (-.150, .0, .150)]; hm.add(box(c + R @ v(0, 0, .214), v(.108, .122, .014), R, .006), 'edge', hb, .003); [hm.add(ball(c + R @ v(.1265 * m, y, z), .0095 * k), 'edge', hb, .001) for m in (1, -1) for y in (-.10, 0, .10) for z in (-.150, 0, .150)]
    for m in (1, -1): hm.cut(union(*[box(c + R @ v(.119 * m, y, z), v(.0045, hh, ww), R, .001) for y, z, hh, ww in ((0, -.095, .070, .0065), (0, -.070, .070, .0065), (.064, -.082, .0065, .022), (-.064, -.082, .0065, .022), (0, .075, .070, .0065))]), .001)  # its weight, struck in the lead
    hm.add(disc(H + (H - c) * .25, c + R @ v(0, .120, -.01), .056 * k, .074 * k), 'black', hb, .004).add(ring(c + R @ v(0, .137, -.01), R @ V(0, 1, 0), .070 * k, .012 * k, 1.2), 'edge', hb, .002)
    L = J['WeaponL']; hook = Piece('gancho', .0034, L + v(-.12, -.56, -.12), L + v(.12, .10, .12), 3000, 'WeaponL', blend=.003); chain(hook, [L + v(0, .03, 0), L + v(.006, -.10, .006), L + v(0, -.26, .0)], .040 * k, .0086 * k, 'rust', None); e = L + v(0, -.30, 0); hook.add(ring(e, (0, 0, 1), .022 * k, .0085 * k), 'edge').add(path([e - v(0, .020, 0), e - v(0, .075, 0), e - v(-.045, .125, 0), e - v(0, .170, 0), e - v(.058, .135, 0), e - v(.066, .085, 0)], [.0115 * k, .0130 * k, .0165 * k, .0170 * k, .0120 * k, .0016 * k], 8), 'edge')
    # the gown and, hung over it, the counterweights: each on its own cable
    skirt = b.piece('faldon', .0058, 8000, (-.46, 0, -.46), (.46, 1.08, .46)); b.skirt(skirt, 'gown', hem=.030, r=(.118, .300), folds=(12, .022), ragged=.050, thick=.0066, flare=0); skirt.weigh = b.follow(.30)
    sk = b.piece('contrapesos', .0050, 16000, (-.46, .10, -.46), (.46, 1.06, .46), .003); sk.bones = []; y0 = b.WY / k - .075; ry = .205
    sk.add(less(disc(v(0, y0 - .018, -.01), v(0, y0 + .018, -.01), (ry + .008) * k), disc(v(0, y0 - .05, -.01), v(0, y0 + .05, -.01), (ry - .012) * k)), 'black', 'Pelvis').add(ring(v(0, y0 + .018, -.01), (0, 1, 0), (ry + .004) * k, .0072 * k), 'edge', 'Pelvis', .001).add(ring(v(0, y0 - .018, -.01), (0, 1, 0), (ry + .004) * k, .0072 * k), 'edge', 'Pelvis', .001); [sk.add(limb(v(np.sin(a) * .10, y0 + .06, np.cos(a) * .09), v(np.sin(a) * ry, y0, np.cos(a) * ry - .01), .013 * k), 'black', 'Pelvis', .003) for a in np.linspace(0, 2 * np.pi, 9)[:-1] + .39]
    for n, r_, yc, hh, ww, turn in ((12, .245, .60, .105, .042, .5), (12, .300, .315, .092, .046, 0.)):  # the lower row hangs between the upper
        for i in range(n):
            a = 2 * np.pi * (i + turn) / n; a = (a + np.pi) % (2 * np.pi) - np.pi
            if abs(a) < .30: continue  # the gown shows in front
            d = V(np.sin(a), 0, np.cos(a)); h_ = hh * rng.uniform(.78, 1.18); y = yc + rng.uniform(-.035, .035); c = (d * r_ + V(0, y, -.01)) * k; top = (d * (ry + .004) + V(0, y0, -.01)) * k; bn = 'Lead' if i % 3 == 0 else ('ThighL' if a > 0 else 'ThighR') if .45 < abs(a) < 2.6 else 'Skirt'; Rw = euler(0, np.degrees(a)) @ euler(-7 if yc > .5 else -9, 0, rng.uniform(-3, 3)); m = 'lead' if i % 4 else 'rust'
            sk.add(rock(c, v(ww, h_, .026), Rw, i * 7 + n, 4, .006), m, bn).add(limb(c + Rw @ v(0, h_ - .004, 0), c + Rw @ v(0, h_ + .016, 0), .018 * k, .010 * k), 'black', bn, .002).add(ring(c + Rw @ v(0, h_ + .028, 0), np.cross(d, (0, 1, 0)), .0135 * k, .0050 * k), 'edge', bn); cable(sk, c + Rw @ v(0, h_ + .038, 0), top, .0074 * k, 'wire', bn)
            [sk.add(box(c + Rw @ v(0, h_ * t, 0), v(ww + .003, .0070, .0295), Rw, .001), 'black', bn, .001) for t in (-.55, .55)]
    legs = b.piece('piernas', .0050, 5000, (-.36, -.01, -.32), (.36, 1.04, .40), .012); b.cover(legs, union(*[b.leg(q, -.1, 2., .12) for q in 'LR'], box((0, J['Pelvis'][1], 0), v(.2, .08, .22), r=.04)), 'under', .002, .016)
    for q in 'LR': b.cover(legs, b.leg(q, 1.08, 1.94, .11), 'black', .012, .014, .0, 'Shin' + q); f, t = J['Foot' + q], J['Toes' + q]; [legs.add(both(ball(f * (1 - u) + t * u + v(0, -.030 - .012 * u, .012 + .050 * u), v(.058 - .003 * i, .062 - .010 * i, .050)), half((0, -1, 0), (0, .0, 0))), 'rust' if i % 2 else 'black', 'Foot' + q if i < 3 else 'Toes' + q, .002) for i, u in enumerate((.12, .42, .72, 1.02))]
    return [head, crown, coif, gorget, cu, w, hair, arms, hm, hook, skirt, sk, legs, b.hands('glove', .08)]


def mixv_(a, c, t): return a * (1 - t) + c * t
