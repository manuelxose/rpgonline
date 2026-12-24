"""Carcelero de Cadenas (REF-13): tall, bucket-helmed, keys at the hip. One long chain climbs his arm and ends in the hook he fishes with."""
import matter as M
from wardrobe import *

b = Body('warden', 1.60, dict(age=.65, muscle=.62, weight=.36, proportions=.6, height=.7), {'torso-scale-horiz-incr': .3, '*-upperarm-shoulder-muscle-incr': .5}, dict(hand_=(1.1, 1.08)), open_arms=16)
J, BONES, k, HC = b.J, b.BONES, b.k, b.HC; PLAN = 'biped'; STYLE = dict(stance='spear', stoop=11, wide=1.1, step=.94, sway=1.1, jaw=0, lie=.14, pose=dict(r=(-.24, -.02, .13), l=(.06, .03, .28), w=(.34, .30, .90))); FACE = (None, .5); TURN = 20
MATS = dict(helm=M.iron(.42, (.29, .285, .31)), iron=M.iron(.55, (.26, .255, .27)), chain=M.iron(.62, (.30, .29, .30)), coat=M.leather((.145, .105, .082), (.33, .245, .175)), strap=M.leather((.11, .072, .052), (.28, .185, .12)), shirt=M.cloth((.17, .15, .13), (.33, .29, .24), stain=.9), trews=M.cloth((.10, .09, .085), (.21, .19, .17), stain=.9), boot=M.leather((.10, .068, .05), (.26, .17, .11)), glove=M.leather((.16, .10, .07), (.34, .22, .14)), void=M.flat((.015, .012, .012), .9), ember=M.glow((.90, .42, .12), .55), wood=M.wood((.17, .115, .075), (.36, .25, .15)), steel=M.iron(.22, (.40, .39, .40), .8), brass=M.metal((.50, .36, .16), (.84, .66, .36), (.09, .05, .02), .42))


def pieces():
    v = b.V; at = lambda x, y, z: HC + v(x, y, z); helm = Piece('helm', .0026, at(-.14, -.21, -.16), at(.14, .18, .19), 6200, 'Head'); tube = lambda r, lo, hi, sq=.94: Prim(at(-r, lo, -r * 1.2), at(r, hi, r * 1.2), lambda x, y, z: np.maximum(np.sqrt((x / F(k)) ** 2 + ((z - F(HC[2])) / F(k * 1.12)) ** 2) - F(r) - F(.012) * step(.02, -.17, (y - F(HC[1])) / F(k)), np.maximum(F(HC[1] + lo * k) - y, y - F(HC[1] + hi * k))) * F(.9 * k))
    helm.add(less(tube(.098, -.165, .115), tube(.0905, -.2, .106)), 'helm', None, .002).add(ball(at(0, -.02, -.005), v(.072, .1, .08)), 'void')
    for y, r in ((.108, .1005), (-.155, .110), (.018, .1035)): helm.add(less(tube(r + .004, y - .012, y + .012), tube(r - .008, y - .05, y + .05)), 'iron', None, .001)
    helm.add(both(less(tube(.1035, -.16, .11), tube(.094, -.2, .15)), box(at(0, -.03, .1), v(.013, .16, .1))), 'iron', None, .002)
    for s in (1, -1): helm.cut(box(at(.043 * s, .034, .11), v(.029, .0052, .06), None, .002), .001); helm.add(ball(at(.032 * s, .031, .062), .0075 * k), 'ember')
    for i in range(4):
        for j in range(3): helm.cuts(ball(at(.026 + .016 * j, -.055 - .021 * i, .11 - .012 * j), v(.0036, .0042, .03)), .001)
    for i in range(18): a = i / 18 * 2 * np.pi; helm.add(ball(at(np.sin(a) * .1035, .108, np.cos(a) * .1155), .0038 * k), 'iron').add(ball(at(np.sin(a) * .1155, -.155, np.cos(a) * .128), .0038 * k), 'iron')
    helm.cut(path([at(-.09, .09, .05), at(-.06, .05, .09), at(-.055, .0, .1)], [.002, .004, .002]), .003); helm.cut(ball(at(.085, .07, -.03), v(.02, .03, .03)), .015)
    coat = b.piece('coat', .0044, 8500, (-.42, .1, -.42), (.42, 1.62, .42)); b.cover(coat, b.torso(low=-.04, high=.03), 'coat', .006, .024); b.armless(coat, .10); coat.least = 300; b.skirt(coat, 'coat', hem=.26, r=(.115, .205), folds=(9, .016), slit=(0, .34), thick=.0062, ragged=.02, flare=.05); coat.weigh = b.follow(.4)
    slv = b.piece('sleeves', .0044, 3400, (-.5, .5, -.3), (.5, 1.6, .4)); b.sleeves(slv, 'coat', -.30, 1.62, .006, .022, .112); slv.least = 300
    legs = b.piece('trews', .005, 3600, (-.32, 0, -.3), (.32, 1.05, .3)); b.cover(legs, union(*[b.leg(q, -.1, 1.5, .11) for q in 'LR'], box((0, J['Pelvis'][1], 0), v(.2, .08, .22), r=.04)), 'trews', .004, .022); boots = b.piece('boots', .0042, 3400, (-.32, -.01, -.3), (.32, .56, .34)); b.boots(boots, 'boot', 1.12, 'strap', .008, .02)
    gear = Piece('gear', .0036, (-.42, .45, -.32), (.42, 1.6, .42), 9500, blend=.014); gear.bones = []; S = b.form; P = lambda *q: [S.snap(np.array([[x * k, y * k, z * k]], F), 40)[0] for x, y, z in q]; out = lambda q, d: [p + S.grad(np.array([p], F))[0][0] * d for p in q]; ny = b.NY / k; wy = b.WY / k
    for s in (1, -1):  # a gorget and a shoulder plate of old iron
        A = J['Arm' + ('L' if s > 0 else 'R')]
        for i, (rr, y) in enumerate(((.096, .014), (.090, -.028), (.083, -.066))): e = ball(A + v((.002 + .01 * i) * s, y, 0), v(rr, rr * .8, rr * 1.06), euler(0, 0, -20 * s)); gear.add(both(less(e, grow(e, -.008 * k)), half((-.35 * s, -1, 0), A + v(-.02 * s, y - .012, 0))), 'iron', 'ArmL' if s > 0 else 'ArmR', .002)
        for z in (.055, -.055): gear.add(ball(A + v(.018 * s, .042, z), .0062 * k), 'brass', 'ArmL' if s > 0 else 'ArmR')
    b.cover(gear, both(box((0, b.NY - .035 * k, 0), v(.115, .05, .2), r=.02), box((0, b.NY, 0), (1, .2, 1))), 'iron', .024, .012, .004, 'Chest'); chest = both(box((0, b.WY + .22 * k, .1), v(.1, .12, .2), r=.03), half((0, 0, -1), (0, 0, .02))); b.cover(gear, chest, 'iron', .024, .012, .004, 'Chest')
    chain(gear, out(P((-.05, ny - .02, -.15), (-.14, ny - .0, -.02), (-.12, ny - .1, .1), (-.03, ny - .2, .14), (.06, ny - .3, .13), (.13, ny - .38, .05), (.12, ny - .4, -.08), (.0, ny - .28, -.14), (-.05, ny - .06, -.14)), .042), .026, .0068, 'chain', 'Chest'); b.belt(gear, 'strap', b.WY - .005, .026, .028, .012, 'brass'); b.belt(gear, 'strap', b.WY - .06 * k, .014, .034, .010, None, (6, 0, 7), 'Pelvis')
    r = V(.125 * k, b.WY - .08 * k, .085 * k); gear.add(ring(r, (.5, 0, 1), .036 * k, .0042 * k), 'iron', 'Pelvis')  # the keys
    for i in range(5):
        a = np.radians(-55 + 27 * i); d = V(np.sin(a) * .9, -np.cos(a), .12); q = r + d * .034 * k; e = q + d * (.07 + .014 * (i % 3)) * k; gear.add(ring(q + d * .008, (.6, 0, 1), .0105 * k, .0032 * k), 'brass' if i % 2 else 'iron', 'Pelvis').add(limb(q + d * .016, e, .0036 * k), 'brass' if i % 2 else 'iron', 'Pelvis'); t = unit(np.cross(d, (0, 0, 1))); [gear.add(limb(e - d * j * .012, e - d * j * .012 + t * .015 * k, .0032 * k), 'brass' if i % 2 else 'iron', 'Pelvis') for j in (0, 1)]
    for s, y in ((-1, 0.), (-1, -.055)): c = V(-.14 * k, b.WY - .09 * k + y * k, .055 * k); gear.add(ring(c, (.7, .1, .5), .034 * k, .0068 * k, 1.4), 'iron', 'Pelvis')
    a, e, h = J['ArmR'], J['ForearmR'], J['HandR']; wind = []
    for i in range(44): t = i / 43; c = a * (1 - t * 1.6) + e * t * 1.6 if t < .625 else e * (1 - (t - .625) / .375) + h * (t - .625) / .375; wind.append(c + euler(0, 0, -12) @ V(np.sin(t * 34), 0, np.cos(t * 34)) * (.066 - .02 * t) * k)
    half_ = int(len(wind) * .6); chain(gear, wind[2:half_ + 1], .024, .0064, 'chain', 'ArmR'); chain(gear, wind[half_ - 1:], .023, .006, 'chain', 'ForearmR')
    w = J['WeaponR']; q = lambda x, y, z=0.: w + V(x, y, z) * k; pole = Piece('hook', .0034, q(-.2, -.62, -.12), q(.2, .98, .12), 5600, 'WeaponR'); haft(pole, w, -.44 * k, .74 * k, .0145 * k, 'wood', (.08, .12, -.12, -.16, -.34), 'strap', .005); pole.add(limb(q(0, .62), q(0, .80), .0185 * k, .0165 * k), 'iron', None, .003)
    pole.add(path([q(0, .76), q(.0, .88), q(.06, .955), q(.135, .925), q(.155, .835), q(.12, .775), q(.085, .80)], [.0145 * k, .0145 * k, .0135 * k, .0125 * k, .0105 * k, .0068 * k, .0012], 7), 'steel', None, .004).add(path([q(0, .80), q(-.012, .90), q(-.004, .975)], [.013 * k, .009 * k, .001]), 'steel', None, .005).add(path([q(0, .75), q(-.055, .765), q(-.085, .72)], [.0125 * k, .009 * k, .0012]), 'steel', None, .004)
    pole.add(ring(q(0, .69, .024), (1, 0, 0), .017 * k, .0052 * k), 'iron'); chain(pole, [q(0, .67, .036), q(.03, .52, .062), q(.02, .36, .05), q(.0, .22, .032), q(.0, .1, .026)], .025, .0066, 'chain'); pole.add(limb(q(0, -.44), q(0, -.48), .017 * k, .006 * k), 'iron', None, .003)
    return [helm, coat, slv, legs, boots, gear, b.hands('glove', .22), pole]
