"""Custodio de astas rotas (ASHES-MON-039, 1×2): the charge broke against him, and so did his lance. He has been holding the pass with the half that was left."""
import matter as M
from wardrobe import *

b = Body('lancer', 1.62, dict(age=.65, muscle=.68, weight=.40, height=.7), {'*-cheek-volume-decr': 1, '*-cheek-bones-incr': .8}, dict(hand_=(1.02, 1.04)), elbow=34, open_arms=16)
J, BONES, k, HC = b.J, b.BONES, b.k, b.HC; PLAN = 'biped'; STYLE = dict(stance='spear', stoop=10, stiff=.5, sway=1.0, wide=1.15, step=1.02, jaw=12, lie=.15); FACE = (None, .52); TURN = 20; POSTER = ('block', .4, -30, 2)
steel = M.iron(.34, (.33, .33, .34), 1.8)
lacq = lambda P: step(-.02, .30, fbm(P, .07, 4, 5))
def lacquer(s): w = M.wood((.16, .10, .07), (.36, .25, .17)).paint(s); c = 1 - np.clip(lacq(s.P) * .9 + .9 * s.edge, 0, 1); return M.mix(w[0], M.mix(M.C(.085, .014, .012), M.C(.29, .050, .036), np.clip(.4 + .4 * noise(s.P, .08, 3), 0, 1)), c), .74 - (.30 + .06 * noise(s.P, .02, 9)) * c, 0
MATS = dict(steel=steel, dark=M.iron(.7, (.19, .185, .185), 1.4), lacquer=M.Matter(lacquer, lambda P: -.0016 * lacq(P)), mail=M.mail(), gamb=M.cloth((.13, .11, .10), (.32, .275, .23), .009, 1.), rag=M.cloth((.20, .055, .045), (.42, .15, .11), .008, 1.), strap=M.leather((.13, .085, .055), (.33, .23, .15)), skin=M.skin((.42, .40, .34), (.30, .26, .21), (.16, .15, .14)), eye=M.glow((.70, .86, .95), .7), hair=M.hair((.30, .28, .25), (.68, .65, .58)), wood=M.wood((.26, .18, .11), (.56, .42, .28)), raw=M.wood((.52, .38, .22), (.86, .70, .46)), bone=M.bone((.60, .52, .38), (.2, .14, .09), .8), brass=M.metal((.21, .165, .095), (.50, .41, .25), (.05, .04, .03), .58), void=M.flat((.014, .012, .012), .95))


def pieces():
    v = b.V; at = lambda x, y, z: HC + v(x, y, z); rng = np.random.default_rng(39)
    head = b.head('skin', eye='eye', tris=5200); head.cuts(ball(at(.060, -.055, .058), v(.018, .032, .022)), .014 * k)
    beard = Piece('barba', .0030, at(-.10, -.30, -.06), at(.10, .0, .18), 2600, 'Jaw', blend=.01)
    for i in range(52): x = rng.uniform(-1, 1); q = V(*b.MO) + v(x * .045, -.030 - .012 * (1 - abs(x)), -.012 - .035 * abs(x)); L = rng.uniform(.07, .16) * (1.2 - abs(x)); beard.add(path([q, q + v(x * .008, -L * .5, .014), q + v(x * .004, -L, .006)], [.0046 * k, .0040 * k, .0008 * k], 4), 'hair', None, .0016)
    at = lambda x, y, z: HC + v(x, y - .020, z)
    # helm of lacquered wood: laths round a bowl, a brow plate, cheek boards
    helm = Piece('yelmo', .0033, at(-.20, -.17, -.24), at(.20, .30, .20), 11000, 'Head'); bowl = ball(at(0, .040, -.010), v(.108, .118, .130)); shell_ = both(less(bowl, grow(bowl, -.012 * k)), half((0, -1, 0), at(0, .034, 0))); helm.add(shell_, 'lacquer')
    for i in range(12): a = i / 12 * 2 * np.pi; pts = [at(np.sin(a) * .108 * np.cos(t), .040 + .122 * np.sin(t), -.010 + np.cos(a) * .132 * np.cos(t)) for t in (0., .5, 1., 1.4)]; helm.add(path(pts, .0062 * k, 5), 'lacquer', None, .004)
    helm.add(ring(at(0, .038, -.010), (0, 1, .02), .118 * k, .0085 * k, 1.8), 'steel', None, .002).add(gem(at(0, .158, -.012), (0, 1, 0), .024 * k, .060 * k, .012 * k, 6, .4), 'brass')
    helm.add(both(less(grow(ball(at(0, .030, .0), v(.108, .10, .128)), .016 * k), grow(ball(at(0, .030, .0), v(.108, .10, .128)), .004 * k)), both(box(at(0, .058, .12), v(.115, .030, .10), euler(-14), .004), half((0, 0, -1), at(0, 0, .03)))), 'lacquer', None, .003)
    for s in (1, -1):
        for i in range(4): p = at(.118 * s, .012 - .034 * i, -.012 + .010 * i); helm.add(box(p, v(.0060, .021, .046 - .004 * i), euler(0, 8 * s, 10 * s), .004), 'lacquer', None, .001).add(ball(p + v(.006 * s, .010, .030), .0042 * k), 'brass').add(ball(p + v(.006 * s, .010, -.030), .0042 * k), 'brass')
        for i in range(3): helm.add(box(at(.062 * s, .008 - .034 * i, -.112 - .012 * i), v(.058, .021, .0065), euler(18, -34 * s, 0), .004), 'lacquer', None, .001)
        helm.add(path([at(.040 * s, .080, .115), at(.105 * s, .150, .095), at(.150 * s, .235, .045), at(.140 * s, .30, .0)] if s > 0 else [at(-.040, .080, .115), at(-.105, .150, .095), at(-.130, .185, .070)], [.0125 * k, .0105 * k, .0080 * k, .0018 * k] if s > 0 else [.0125 * k, .0105 * k, .0095 * k], 6, ((0, 0, 1), .6)), 'brass', None, .003)  # one horn of the crest is gone
    helm.cut(limb(at(-.11, .13, .06), at(-.02, .165, -.05), .0045 * k), .002, 'void')
    # gambeson, mail and a breastplate that took the horse
    gamb = b.piece('gambeson', .0046, 8000, (-.52, .28, -.36), (.52, 1.5, .44)); b.cover(gamb, b.torso(low=-.05, high=.01), 'gamb', .004, .026); b.sleeves(gamb, 'gamb', 0, 1.55, .005, .026, .09); b.skirt(gamb, 'gamb', hem=.40, r=(.118, .185), folds=(11, .012), ragged=.030, thick=.009, flare=.035)
    mail = b.piece('mail', .0044, 5000, (-.42, .45, -.34), (.42, 1.4, .36)); b.skirt(mail, 'mail', b.WY / k + .05, .53, (.140, .172), folds=(9, .008), ragged=.020, thick=.0052, flare=.012); [b.cover(mail, b.arm(q, -.05, .72, .095), 'mail', .018, .010) for q in 'LR']
    plate_ = b.piece('coraza', .0046, 9000, (-.32, .72, -.34), (.32, 1.45, .36)); region = both(b.torso(low=.03, high=-.055), box((0, .95 * k, 0), v(.185, .4, .3))); b.cover(plate_, region, 'steel', .020, .013, .0045, 'Chest'); S = plate_
    for x, y, r in ((.055, 1.13, .050), (-.075, 1.00, .042)): p = plate_.fall(v(x, y, .4), (0, 0, -1)); plate_.cut(ball(p + v(0, 0, .030), v(r, r * .9, .036)), .016 * k)
    p = plate_.fall(v(-.02, 1.075, .4), (0, 0, -1)); plate_.cut(path([p + v(-.05, .045, .01), p, p + v(.045, -.055, .01)], [.002, .0075 * k, .002], 6), .003, 'void'); w0 = p + v(.005, .0, .0)
    plate_.add(limb(w0 - v(.012, -.02, .06), w0 + v(.045, .020, .155), .0135 * k, .0115 * k), 'wood', 'Chest').add(gem(w0 + v(.046, .021, .158), (.3, .1, 1), .013 * k, .030 * k, .01 * k, 5, .3), 'raw', 'Chest', .003)  # the other lance is still there
    for i in range(3): b.cover(plate_, both(box((0, b.WY + (.012 - .040 * i) * k, 0), v(.20, .024, .3), euler(5), .003), box((0, .9 * k, .2 * k), v(.17, .4, .205))), 'steel' if i % 2 == 0 else 'dark', .024 + .005 * i, .011, .003, 'Spine')
    arms = b.piece('armas', .0044, 9500, (-.60, .02, -.36), (.60, 1.48, .44))
    for s, q in ((1, 'L'), (-1, 'R')):
        A, E, H = J['Arm' + q], J['Forearm' + q], J['Hand' + q]
        for i in range(4 if s > 0 else 3): e = ball(A + v((.012 + .010 * i) * s, .030 - .036 * i, 0), v(.098 - .006 * i, .070, .098 - .005 * i), euler(0, 0, -24 * s)); arms.add(both(less(e, grow(e, -.0085 * k)), half((-.35 * s, -1, 0), A + v(-.01 * s, .018 - .036 * i, 0))), 'steel' if i % 2 == 0 else 'dark', 'Arm' + q, .002)
        b.cover(arms, b.arm(q, 1.15, 1.92, .08), 'dark', .012, .011, .003, 'Forearm' + q); arms.add(ball(E + v(0, 0, -.012), v(.050, .050, .055)), 'steel', 'Forearm' + q, .006)
        b.cover(arms, both(b.leg(q, .30, .92, .115), half((0, 0, -1), J['Thigh' + q] + v(0, 0, -.02))), 'steel', .014, .011, .003, 'Thigh' + q); b.cover(arms, b.leg(q, 1.12, 1.92, .10), 'steel' if s > 0 else 'dark', .012, .011, .003, 'Shin' + q); arms.add(ball(J['Shin' + q] + v(0, .012, .045), v(.050, .056, .040)), 'steel', 'Shin' + q, .008)
    legs = b.piece('calzas', .005, 3600, (-.3, 0, -.28), (.3, 1.0, .3)); b.cover(legs, union(*[b.leg(q, -.1, 2., .11) for q in 'LR'], box((0, J['Pelvis'][1], 0), v(.2, .08, .22), r=.04)), 'gamb', .002, .018); boots = b.piece('botas', .0044, 3000, (-.32, -.01, -.3), (.32, .5, .34)); b.boots(boots, 'strap', 1.45, 'strap', .006, .018)
    cloak = b.piece('jirones', .0050, 5200, (-.46, .12, -.52), (.46, 1.5, .3)); b.cape(cloak, 'rag', hem=.42, r=(.125, .20), open_=(1.55, .85), folds=(8, .022), ragged=.095); [cloak.cut(ball((x * k, y * k, -.22 * k), v(r, r * 1.5, .2)), .004) for x, y, r in ((.06, .72, .024), (-.08, .86, .018), (-.03, .60, .030), (.12, .95, .016))]; cloak.weigh = b.hang()
    gear = Piece('gear', .0032, v(-.28, .5, -.28), v(.28, 1.2, .34), 2600, blend=.01); gear.bones = []; b.belt(gear, 'strap', b.WY - .075 * k, .018, .040, .012, 'brass', bone='Pelvis')
    w = J['WeaponR']; q = lambda y, x=0., z=0.: w + V(x, y, z); sp = Piece('asta', .0036, q(-.70, -.13, -.13), q(.92, .13, .13), 7500, 'WeaponR'); sp.add(path([q(-.62), q(0), q(.78)], [.0225, .0195, .0205], 8), 'wood'); [sp.add(ring(q(y), (0, 1, 0), .0215, .0055, 1.8), 'dark') for y in (-.50, -.16, .20, .62)]
    sp.add(path([q(-.62), q(-.665)], [.026, .010], 3), 'dark', None, .003)  # butt spike
    cone = less(path([q(.13), q(.19), q(.24)], [.030, .068, .082], 6), path([q(.15), q(.20), q(.26)], [.020, .058, .076], 6)); sp.add(cone, 'steel').add(ring(q(.24), (0, 1, 0), .079, .0062), 'dark')
    for i in range(15): a = i * 2.4; r = .0175 * np.sqrt((i + .5) / 15); L = .035 + .11 * rng.random() ** 1.5; o = q(.76, np.sin(a) * r, np.cos(a) * r); sp.add(path([o, o + V(np.sin(a) * .006, L * .6, np.cos(a) * .006), o + V(np.sin(a) * .012, L, np.cos(a) * .012)], [.0068, .0048, .0009], 4), 'raw', None, .001)
    for i in range(3): a = 1.2 + 2 * i; sp.add(path([q(.60, np.sin(a) * .02, np.cos(a) * .02), q(.50, np.sin(a) * .045, np.cos(a) * .045), q(.40 - .05 * i, np.sin(a) * .035, np.cos(a) * .035)], [.012, .014, .003], 5, ((np.sin(a), 0, np.cos(a)), .3)), 'rag', None, .003)
    return [head, beard, helm, gamb, mail, plate_, arms, legs, boots, cloak, gear, b.hands('skin'), sp]
