"""Monje de Saradyn (SAR-1, 1×1): whoever is under the hood, until it comes down. One of the brothers who stayed in the burning abbey."""
import habit as H
from habit import *

b = Body('saradynmonk', 1.36, dict(age=.62, muscle=.42, weight=.46, height=.5), {'*-cheek-bones-incr': .5, '*-eye-bag-incr': .4, 'nose-hump-incr': .4}, dict(hand_=(1., 1.06)), dict(), EXTRA, curl=[.55, .55], elbow=30, open_arms=16)
J, BONES, k, HC = b.J, b.BONES, b.k, b.HC; PLAN = 'biped'; STYLE, CLIPS, SHOW = H.STYLE, H.CLIPS, H.SHOW; FACE = (None, .42); TURN = 24; POSTER = ('idle', .3, -24, 3); FOLK = True
MATS = {**mats(b), 'skin': M.skin((.66, .50, .42), (.60, .34, .28), (.27, .18, .17)), 'hand': M.skin((.62, .46, .38), (.54, .31, .26), (.24, .16, .15)), 'eye': M.eye(b.eyes(), (.28, .20, .12), (.72, .68, .62), (0, -.05, 1), .56, .3), 'lip': M.skin((.46, .27, .24), (.40, .20, .18)), 'hair': M.hair((.085, .062, .048), (.27, .20, .15), crown=b.HC)}


def pieces():
    v = b.V; at = lambda x, y, z: HC + v(x, y, z); rng = np.random.default_rng(61)
    head = b.head('skin', lip='lip', brow='hair', tris=4600, vox=.0025)
    hair = Piece('hair', .0026, at(-.13, -.10, -.16), at(.13, .16, .15), 2600, 'Head', blend=.012); cap = both(less(ball(at(0, .006, -.012), v(.083, .112, .104)), ball(at(0, -.052, .080), v(.070, .115, .070))), half((0, -1, .35), at(0, -.030, 0))); hair.add(less(cap, ball(at(0, .118, -.030), v(.052, .036, .056))), 'hair', None, .006)  # tonsured
    for i in range(70): a = i * 2.4; d = unit(V(np.sin(a), rng.uniform(.05, .85), np.cos(a) - .25)); p = head.fall(HC + d * .3, -d, .4); (p[2] < at(0, 0, .055)[2] or p[1] > at(0, .078, 0)[1]) and hair.add(path([p + d * .001, p + d * .006 * k + v(0, -.012, 0), p + d * .004 * k + v(rng.uniform(-.006, .006), -.026, 0)], [.0028 * k, .0042 * k, .0012], 4), 'hair', None, .003)
    return [head, hair, *habit(b)]
