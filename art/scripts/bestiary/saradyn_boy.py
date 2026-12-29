"""Tyrus, el niño que buscan los Farrow (SAR-3, 1×1): nine years old, in a habit cut for a grown man, and he has stopped asking when he can go home."""
import habit as H
from habit import *

b = Body('tyrusboy', 1.06, dict(gender=.9, age=.19, muscle=.42, weight=.42, height=.5, proportions=.55), {'*-cheek-volume-incr': .3}, dict(head=(1.13, 1.13)), dict(), {**EXTRA, 'Mata': ('Head', lambda j: j['Head'] + (0, .055, .005))}, curl=[.5, .5], elbow=30, open_arms=16)
J, BONES, k, HC = b.J, b.BONES, b.k, b.HC; PLAN = 'biped'; FOLK = BARE = True; FACE = (None, .40); TURN = 24; POSTER = ('idle!', .3, -24, 3); CLIPS, STYLE = H.CLIPS, {**H.STYLE, 'stoop': 2, 'step': .8}; SHOW = [('idle!', .3), ('walk!', .1), ('run!', .3), ('unveil', .4), ('unveil!', .62), ('hand_over!', .5), ('afraid!', .4), ('afraid', .4)]
BIG = (b.H['crown'][1] - b.EL[1]) / (.1085 * k)  # a child's head is larger for its body
MATS = {**mats(b), 'skin': M.skin((.80, .61, .52), (.74, .45, .38), (.58, .38, .33)), 'hand': M.skin((.76, .57, .48), (.68, .39, .32), (.30, .19, .17)), 'eye': M.eye(b.eyes(.0112 * BIG), (.24, .33, .42), (.80, .77, .72), (0, 0, 1), .62, .34), 'lip': M.skin((.60, .32, .29), (.52, .24, .22)), 'hair': M.hair((.13, .078, .042), (.44, .29, .16), crown=b.HC)}


def pieces():
    v = b.V; at = lambda x, y, z: HC + v(x, y, z) * BIG; rng = np.random.default_rng(63)
    head = b.head('skin', lip='lip', tris=5600, vox=.0030, r=.0112 * BIG, low=.14)
    brows(b, head, 'hair', ((.012, .0225), (.026, .0215), (.044, .0145)), BIG)  # brows drawn up in the middle: he is frightened, not cross
    hair = Piece('hair', .0024, at(-.17, -.18, -.20), at(.17, .24, .20), 7000, 'Mata', blend=.012)  # on a bone of its own: under the hood the game presses it flat
    hair.add(both(less(ball(at(0, .010, -.012), v(.081, .106, .101) * BIG), ball(at(0, -.040, .078), v(.068, .110, .064) * BIG)), half((0, -1, .4), at(0, -.034, 0))), 'hair', None, .006)
    for i in range(440):  # a mop cut round a bowl, and slept on
        g = i * 2.39996; h = 1 - i / 439 * 1.28; o = V(np.sin(g) * np.sqrt(max(1 - h * h, 0)), h, np.cos(g) * np.sqrt(max(1 - h * h, 0))); p = head.fall(at(0, .012, -.012) + o * .35, -o, .5)
        if p[2] > at(0, 0, .056)[2] and p[1] < at(0, .062, 0)[1] or p[1] < at(0, -.048, 0)[1]: continue
        n = unit(p - at(0, .012, -.012)); dn = unit(V(0, -1, 0) + n * (n[1] - .10) + V(n[0], 0, .25 * n[2]) * .10 + V(np.sin(g + 1.1), -.25, np.cos(g + 1.1)) * max(h - .55, 0) * 2.2 + rng.normal(size=3) * .11); L = rng.uniform(.040, .072) * k * BIG; w = unit(np.cross(n, dn)) * rng.uniform(-.010, .010) * k
        hair.add(path([p + n * .002 * k, p + n * .0060 * k + dn * L * .3 + w, p + n * .0050 * k + dn * L * .7 + w * .4, p + n * .0005 * k + dn * L - w * .5], [.0060 * k, .0068 * k, .0050 * k, .0020], 6, (n, .80)), 'hair', None, .0085)
    return [head, hair, *habit(b, hem=.004, r=(.112, .262), big=BIG)]
