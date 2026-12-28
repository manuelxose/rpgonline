"""Helena, sacerdotisa de Saradyn (SAR-2, 1×1): she went through the fire in a brother's habit. Under it she still wears the ivory and gold of the altar, and the light has not left her hands."""
import habit as H
from habit import *

b = Body('helena', 1.34, dict(gender=.02, age=.56, muscle=.40, weight=.40, height=.55, cupsize=.42, firmness=.6, proportions=.75), {'head-oval': .5, '*-cheek-bones-incr': .45, 'neck-scale-vert-incr': .3}, dict(hand_=(.98, 1.08)), dict(), EXTRA, curl=[.42, .42], elbow=30, open_arms=16)
J, BONES, k, HC = b.J, b.BONES, b.k, b.HC; PLAN = 'biped'; FOLK = BARE = True; FACE = (None, .42); TURN = 24; POSTER = ('unveil!', .9, -24, 3); CLIPS = (*H.CLIPS, 'cast'); SHOW = [('idle!', .3), ('walk!', .1), ('unveil', .4), ('unveil!', .62), ('cast!', .34), ('cast!', .6), ('hand_over!', .5), ('afraid', .4)]
STYLE = {**H.STYLE, 'stoop': 1}
MATS = {**mats(b), 'skin': M.skin((.80, .63, .55), (.72, .42, .36), (.34, .22, .20)), 'hand': M.skin((.78, .60, .51), (.68, .40, .33), (.32, .20, .18)), 'eye': M.eye(b.eyes(), (.30, .42, .30), (.78, .74, .68), (0, -.02, 1), .58, .3), 'lip': M.skin((.58, .27, .25), (.50, .20, .19)), 'hair': M.hair((.15, .060, .025), (.42, .215, .095), crown=b.HC, axis=(0, .8, -.6)), 'alb': M.cloth((.72, .67, .57), (.96, .93, .85), .006, .35), 'gold': M.metal((.62, .44, .19), (.98, .80, .44), (.14, .08, .03), .32)}


def pieces():
    v = b.V; at = lambda x, y, z: HC + v(x, y, z); rng = np.random.default_rng(62)
    head = b.head('skin', lip='lip', tris=6200, vox=.0023); head.tint(ball(b.MO + v(0, -.001, -.002), v(.0215, .0060, .016)), 'lip')
    brows(b, head, 'hair', ((.011, .0180), (.028, .0225), (.046, .0150)))
    hair = Piece('hair', .0025, at(-.14, -.22, -.20), at(.14, .17, .15), 7000, 'Head', blend=.012); hair.add(both(less(ball(at(0, .006, -.014), v(.082, .104, .102)), ball(at(0, -.044, .078), v(.080, .116, .072))), half((0, -1, .5), at(0, -.030, 0))), 'hair', None, .006)
    for s in (1, -1):
        for i in range(30):  # parted in the middle and drawn back over the ears
            t = i / 29; p = head.fall(at(.003 * s, .30, .066 - .122 * t), (0, -1, 0), .4); w = rng.uniform(-.003, .003) * k; o = V(s, 0, 0)
            hair.add(path([p + v(0, .003, 0), p + v(.030 * s, -.004 - .004 * t, -.010) + o * w, at((.077 + .003 * np.sin(t * 9)) * s, .050 - .044 * t, .014 - .082 * t), at(.066 * s, -.034 - .020 * t, -.046 - .044 * t), at(.030 * s, -.062 - .012 * t, -.094)], [.0030 * k, .0050 * k, .0056 * k, .0054 * k, .0046 * k], 5), 'hair', None, .0035)
    knot = at(0, -.062, -.106); hair.add(ball(knot, v(.040, .036, .032)), 'hair', None, .010)
    for i in range(6): hair.add(ring(knot, euler(0, 0, i * 30) @ V(1, .15, .35), .026 * k, .0095 * k), 'hair', None, .004)
    band = Piece('diadema', .0022, at(-.12, -.02, -.14), at(.12, .14, .15), 1600, 'Head', blend=.004); q = [head.fall(at(np.sin(t) * .3, .066 - .010 * np.cos(t) + .3 * 0, -.010 + np.cos(t) * .3), (-np.sin(t), 0, -np.cos(t)), .4) + V(np.sin(t), 0, np.cos(t)) * .0075 * k for t in np.linspace(-1.75, 1.75, 24)]; band.add(path(q, .0034 * k, 3, ((0, 1, 0), 1.7)), 'gold')
    c = q[12] * .5 + q[11] * .5 + v(0, 0, .002); band.add(ball(c, v(.0085, .0085, .005)), 'gold', None, .002); [band.add(limb(c, c + v(np.sin(a), np.cos(a), 0) * (.017 if i % 2 == 0 else .012), .0020 * k, .0008), 'gold') for i, a in enumerate(np.arange(8) * np.pi / 4)]  # the sun of the order
    robe, hood, cope, *rest = habit(b, open_=.66); robe.cut(Prim((-.2, b.WY + .02 * k, .02), (.2, b.NY + .1 * k, .5), lambda x, y, z: np.abs(x) - F(.036 * k) - F(.20) * np.clip(y - F(b.WY + .02 * k), 0, 1)), .003 * k)  # thrown open: under it, the altar's ivory
    alb = b.piece('alba', .0046, 5200, (-.32, .0, -.32), (.32, 1.62, .34)); b.cover(alb, b.torso(low=-.02, high=.035), 'alb', .001, .012); b.skirt(alb, 'alb', hem=.030, r=(.090, .196), folds=(9, .008), ragged=.0, thick=.0070, power=1.05, flare=.030); alb.cut(half((0, 0, 1), (0, 0, .03 * k))); alb.weigh = b.follow(.34, back=.22); alb.weigh.bare = b.flank(.04); alb.least = 800
    stole = b.piece('estola', .0036, 4200, (-.16, .10, .02), (.16, 1.58, .40)); on = lambda x, y, d=.006: (lambda q: q + v(0, 0, d))(alb.fall(v(x, y, .7), (0, 0, -1), 1.)); ny, wy = b.NY / k, b.WY / k
    for s in (1, -1):
        pts = [on(x * s, y) for x, y in ((.052, ny - .010), (.050, ny - .08), (.044, ny - .20), (.038, wy + .03), (.040, wy - .10), (.043, wy - .28), (.046, wy - .46), (.048, .17))]; stole.add(path(pts, .0070 * k, 5, ((1, 0, 0), 4.0)), 'gold', None, .001).add(path([p + v(0, 0, .0022) for p in pts], .0068 * k, 5, ((1, 0, 0), 2.7)), 'alb')
        for i, (p, q) in enumerate(zip(pts[2:], pts[3:])): c = (p + q) / 2 + v(0, 0, .010); [stole.add(limb(c, c + v(np.sin(a), np.cos(a), 0) * (.0125 if n % 2 == 0 else .009), .0022 * k, .0010), 'gold') for n, a in enumerate(np.arange(8) * np.pi / 4)]  # a sun for every hour of the office
    stole.weigh = alb.weigh
    return [head, hair, band, alb, stole, robe, hood, cope, *rest]
