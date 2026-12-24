"""Corredor del alquitrán (ASHES-MON-033, 1×2): whatever fell in the pit is still inside, running. The tar only learned the gait."""
import matter as M
from quad import *

q = Quad(.88, .92, .095, neck=[(.86, .52), (.90, .66)], head=(.92, .78), nr=(.095, .075, .062), jaw=(-.040, .02), bite=(-.05, .26), tail=[(.76, -.54), (.70, -.70), (.58, -.84), (.42, -.94)], tr=(.040, .030, .022, .013), fore=dict(hip=(.100, .84, 0), knee=(.145, .52, -.14), foot=(.120, .18, .04)), hind=dict(hip=(.095, .84, 0), knee=(.150, .55, .18), foot=(.130, .26, -.18)))
BONES, LEGS, NECK, TAIL, JP = q.BONES, q.LEGS, q.NECK, q.TAIL, q.JP; PLAN = 'beast'; STYLE = dict(step=.66, lunge=.44, rear=26, sway=1.5, jaw=34, neck=6, lie=.12, roll=82, lift=.13); FACE = (None, .66); TURN = 34; POSTER = ('melee', .42, -36, 2)
flow = lambda P: noise(P + .03 * noise(P, .06, 2)[:, None], (.035, .12, .035), 5)
def tar(s):
    """Wet at the joints, a dull crust elsewhere."""
    c = step(.0, .55, fbm(s.P, .09, 4, 6)); rgb = M.mix(M.C(.018, .016, .017), M.C(.135, .118, .105), .75 * c + .25 * s.edge); film = np.sin(noise(s.P, .10, 9) * 9)[:, None] * M.C(.018, .004, .024) * (1 - c)[:, None]; return np.clip(rgb + film, .004, 1), .13 + .62 * c, 0
MATS = dict(hide=M.Matter(tar, lambda P: .005 * flow(P) + .004 * fbm(P, .05, 3, 3)), fine=M.Matter(tar, lambda P: .0028 * flow(P)), wet=M.flat((.020, .018, .019), .08), resin=M.Matter(lambda s: (M.mix(M.C(.05, .022, .010), M.C(.36, .17, .05), np.clip(.3 + .5 * noise(s.P, .03, 2) + .6 * s.edge, 0, 1)), .12, 0., np.tile(M.C(.030, .012, .002), (len(s.P), 1)))), bone=M.bone((.36, .29, .20), (.07, .05, .035), .6), void=M.flat((.010, .008, .008), .4), claw=M.horn((.03, .025, .025), (.24, .17, .11)))


def pieces():
    rng = np.random.default_rng(33); body = Piece('body', .0062, (-.32, -.02, -1.10), (.32, 1.10, .74), 20000, blend=.05); q.trunk(body, 'hide', (.112, .170, .275), (.092, .115, .185), (.062, .085, .26), k=.06, hump=.12); q.limbs(body, 'hide', ((.066, .034, .027), (.082, .038, .025)), toe=1.05, k=.05)
    for i in range(8): body.pair(path([(.028, .845, .28 - .062 * i), (.112 - .003 * i, .76, .30 - .062 * i), (.100 - .005 * i, .60 + .014 * i, .27 - .060 * i)], [.008, .0125, .005]), 'bone' if i in (2, 3, 5) else 'hide', 'Chest' if i < 4 else 'Pelvis', .012 if i in (2, 3, 5) else .024)  # someone's ribs
    for i in range(13): z = .36 - .075 * i; p = body.fall(X(0, 1.2, z), (0, -1, 0)); body.add(path([p - X(0, .015, 0), p + X(0, .034 + .012 * (i % 3 == 0), -.012), p + X(0, .040 + .02 * (i % 3 == 0), -.045)], [.018, .012, .002]), 'hide', 'Chest' if z > .02 else 'Pelvis', .012)
    bone = lambda z: 'Chest' if z > .02 else 'Pelvis'
    for i in range(26):  # what drips never quite leaves
        z = rng.uniform(-.44, .44); x = rng.uniform(-.07, .07); p = body.fall(X(x, .30, z), (0, 1, 0)); L = rng.uniform(.06, .22); body.add(path([p + X(0, .02, 0), p - X(0, L * .3, 0), p - X(0, L * .8, 0), p - X(0, L, 0)], [.018, .0085, .0068, .0105]), 'wet', bone(z), .012)
    for i in range(2):
        for n, r in ((f'Knee{i}L', .034), (f'Foot{i}L', .026)): c = JP[n]; body.pair(ball(c + X(.010, .004, .006), (r * 1.05, r * 1.35, r * 1.15)), 'resin', n, .010); [body.pair(path([c + X(.01, -.02, -.012 + .012 * j), c + X(.012, -.06 - .012 * j, -.014 + .012 * j)], [.0085, .0055]), 'wet', n, .008) for j in (0, 2)]
    for n in range(3): a, b = JP[f'Tail{n + 1}'], JP[f'Tail{n + 2}']; [body.add(path([a * (1 - t) + b * t, a * (1 - t) + b * t - X(0, L, 0)], [.013, .0065]), 'wet', f'Tail{n + 1}', .008) for t, L in ((.2, .09), (.6, .14))]
    body.add(path([(0, .84, .56), (.01, .74, .58), (0, .64, .55)], [.03, .014, .010]), 'wet', 'Neck', .02); body.cut(half((0, 1, 0), (0, 0, 0)))
    # an eyeless wedge; a hound's skull shows where the crust fell
    head = Piece('head', .0036, JP['Head'] + X(-.13, -.30, -.12), JP['Head'] + X(.13, .16, .34), 10500, blend=.02); O = JP['Head']; Q = euler(12); Y = lambda x, y, z: O + Q @ X(x, y, z); A = JP['Jaw']; JQ = Q @ euler(24); Z = lambda x, y, z: A + JQ @ X(x, y, z)
    head.add(ball(Y(0, .004, .0), (.066, .064, .092), Q), 'fine', 'Head').add(path([Y(0, .012, .06), Y(0, .004, .17), Y(0, -.006, .275)], [.052, .036, .026], 8, ((1, 0, 0), .86)), 'fine', 'Head', .03).pair(path([Y(.028, .040, .07), Y(.050, .034, .035), Y(.056, .010, -.02)], [.012, .015, .010]), 'fine', 'Head', .02)
    head.cuts(ball(Y(.050, .012, .058), (.018, .015, .024), Q), .008, 'void').cuts(ball(Y(.012, .008, .292), (.006, .006, .014), Q), .003, 'void'); head.add(both(grow(ball(Y(0, .006, .0), (.064, .062, .090), Q), .0015), ball(Y(-.060, .030, .02), (.05, .045, .055))), 'bone', 'Head', .004)
    head.cut(union(box(Y(0, -.036, .19), (.036, .013, .12), Q, .01), box(Y(0, -.036, .07), (.045, .012, .06), Q, .01)), .005, 'void')
    head.pair(path([Z(.046, .0, -.02), Z(.040, -.018, .07), Z(.026, -.018, .16), Z(.009, -.012, .245)], [.019, .019, .016, .013]), 'fine', 'Jaw', .010).add(path([Z(0, -.030, .03), Z(0, -.026, .13), Z(0, -.016, .24)], [.026, .021, .013]), 'fine', 'Jaw', .016)
    for i in range(8):
        z = .085 + .024 * i; w = .040 - .016 * i / 7; big = (1, .8, 1.1, .8, 1., .9, 1.9, 1.)[i]; head.pair(path([Y(w, -.020, z), Y(w, -.038 - .007 * big, z + .002), Y(w * .94, -.044 - .013 * big, z - .003)], [.0060, .0045, .0010]), 'bone', 'Head', .002).pair(path([Z(w * .92, -.006, z - .02), Z(w * .92, .008 + .009 * big, z - .018)], [.0056, .0011]), 'bone', 'Jaw', .002)
    for i, (x, z, L) in enumerate(((.022, .20, .055), (-.024, .15, .06), (.032, .11, .065), (-.014, .235, .05))): a, b = Y(x, -.024, z), Z(x * .9, .004, z - .03); head.add(path([a, (a + b) / 2, b], [.0052, .0030, .0052]), 'wet', 'Jaw' if i % 2 else 'Head', .004)  # strings across the mouth
    for i in range(6): x = (i - 2.5) * .014; p = Z(x, -.034, .05 + .034 * i); L = .05 + .05 * (i % 3); head.add(path([p, p - X(0, L * .6, 0), p - X(0, L, 0)], [.011, .0052, .0082]), 'wet', 'Jaw', .008)
    return [body, head]
