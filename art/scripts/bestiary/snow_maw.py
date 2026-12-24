"""Fauces de la nieve (ASHES-MON-016, 2×2): it lies under the drift with only the shoulders showing, and people take them for two rocks."""
import matter as M
from quad import *

q = Quad(1.06, .92, .230, neck=[(1.04, .56), (1.03, .74)], head=(1.02, .90), nr=(.225, .200, .165), jaw=(-.075, .02), bite=(-.08, .30), tail=[(.86, -.58), (.70, -.74), (.52, -.86), (.36, -.92)], tr=(.075, .066, .056, .040), fore=dict(hip=(.235, .84, 0), knee=(.275, .50, -.08), foot=(.250, .19, .03)))
BONES, LEGS, NECK, TAIL, JP = q.BONES, q.LEGS, q.NECK, q.TAIL, q.JP; PLAN = 'beast'; STYLE = dict(step=1.2, lunge=.40, rear=24, sway=1., jaw=34, neck=8, lie=.30, roll=74, lift=.12); FACE = (None, .92); TURN = 30; POSTER = ('roar', .55, -34, 2); EYE = (.082, .044, .102, .0165)
coat = M.fur((.66, .63, .56), (1., .97, .88), (.009, .012, .07), .66); blot = lambda P: step(.34, .24, cells(P + .03 * noise(P, .07)[:, None], .21, 5)[0] + .10 * noise(P, .4, 3)) * step(.50, .80, P[:, 1]) * step(.66, .50, P[:, 2])
def pelt(s): a = coat.paint(s); return M.mix(a[0], M.C(.055, .052, .060) * (1 + 1.6 * s.edge)[:, None], .74 * blot(s.P)), a[1], 0
ice = M.Matter(lambda s: (M.mix(M.C(.42, .56, .66), M.C(.86, .94, .98), np.clip(.35 + .4 * noise(s.P, (.02, .07, .02), 4) + .5 * s.edge, 0, 1)), .14, 0., np.tile(M.C(.035, .055, .070), (len(s.P), 1))), lambda P: .002 * noise(P, (.02, .06, .02), 2))
MATS = dict(hide=shag(M.Matter(pelt, coat.relief, coat.micro), .042, .17, .014, 38), fine=M.fur((.62, .59, .53), (.98, .94, .86), (.005, .005, .026), .55), ice=ice, snow=M.Matter(lambda s: (M.mix(M.C(.62, .68, .76), M.C(.92, .94, .96), np.clip(.5 + .4 * noise(s.P, .03, 3) + .5 * s.edge, 0, 1)), .8, 0), lambda P: .003 * fbm(P, .05, 3, 4)), nose=M.flat((.045, .040, .046), .3), void=M.flat((.02, .015, .018), .7), gum=M.flesh((.22, .10, .12), (.18, .05, .07), (.40, .22, .24)), tongue=M.flesh((.30, .17, .24), (.22, .09, .14), (.46, .30, .36), .4), tooth=M.bone((.84, .80, .68), (.34, .26, .18), 0), claw=M.horn((.07, .07, .08), (.46, .46, .48)), eye=M.eye(q.eyes(EYE[:3], EYE[3], 10), (.55, .80, .92), (.58, .58, .56), (0, -.05, 1), .66, .26, .22))


def pieces():
    body = Piece('body', .0084, (-.52, -.02, -1.02), (.52, 1.56, .92), 22000, blend=.08); q.trunk(body, 'hide', (.275, .300, .345), (.205, .225, .260), (.205, .220, .30), k=.10, hump=.20)
    body.pair(ball((.150, 1.06, .36), (.120, .190, .170), euler(-14)), 'hide', 'Chest', .08)  # the shoulders that stand above the spine
    q.limbs(body, 'hide', ((.150, .098, .080), (.160, .092, .070)), toe=1.55, k=.08)
    bone = lambda z: 'Neck' if z > .54 else 'Chest' if z > .02 else 'Pelvis'
    for x, n, L in ((0, 26, .11), (.12, 22, .10), (-.12, 22, .10)): q.locks(body, 'hide', [(x * .5, 1.24, .82), (x, 1.36, .56), (x * 1.3, 1.36, .34), (x, 1.12, .02), (x, 1.10, -.34), (x * .6, 1.02, -.54)], (x * 3, 1, .1), lambda u: L * (1.25 - .75 * u), .032, n, bone, .4, seed=int(9 + x * 20), snap=body)
    for x in (.20, -.20): q.locks(body, 'hide', [(x, .60, .52), (x * 1.05, .56, .26), (x, .60, -.02), (x * .85, .66, -.24)], (x, -1, 0), .13, .030, 20, 'Chest' if x else 'Pelvis', .3, (0, -.6, -.8), 4, body)
    q.locks(body, 'hide', [(0, .60, .56), (0, .54, .30), (0, .56, 0), (0, .62, -.3)], (0, -1, 0), .12, .030, 20, lambda z: 'Chest' if z > -.05 else 'Pelvis', .5, (0, -.6, -.8), 5, body, 1, .10); q.locks(body, 'hide', [(.80, -.66), (.62, -.80), (.44, -.90), (.32, -.94)], (0, -.1, -1), .13, .036, 24, lambda z: 'Tail2' if z > -.78 else 'Tail3' if z > -.9 else 'Tail4', .7, (0, -1, -.4), 6, body)
    for s in (1, -1):
        for i in range(2): q.locks(body, 'hide', [(.29 * s, .56, (.36, -.56)[i]), (.27 * s, .34, (.40, -.58)[i])], (s, -.4, -.5), .09, .028, 9, f'Knee{i}' + ('L' if s > 0 else 'R'), .3, (0, -1, -.4), 7 + i, body)
    rng = np.random.default_rng(3)
    for i in range(16): x, z = rng.uniform(-.2, .2), rng.uniform(-.35, .50); p = body.fall(X(x, 1.6, z), (0, -1, 0), 1.2); body.add(ball(p, (rng.uniform(.03, .07), .016, rng.uniform(.03, .07))), 'snow', bone(z), .016)  # what is left of the drift
    body.cut(half((0, 1, 0), (0, 0, 0)))
    head = Piece('head', .0046, JP['Head'] + X(-.27, -.42, -.16), JP['Head'] + X(.27, .26, .44), 13000, blend=.03); q.skull(head, (.150, .128, .150), (.170, .098, .092, .074, -.034), EYE, 10, 16, 1.55, 8, nostril=.014, brow=1.4)
    Y, Z = q.Y, q.Z; head.pair(path([Y(.066, -.030, .205), Y(.084, -.085, .180), Y(.086, -.105, .120), Y(.100, -.070, .04)], [.024, .029, .025, .022]), 'fine', 'Head', .018); q.ear(head, (.092, .100, -.050), (.75, .85, -.25), .110, .068, 'fine')
    q.locks(head, 'hide', [Y(-.150, .02, -.06), Y(-.165, -.06, -.02), Y(-.13, -.14, .03)], (-1, -.2, -.2), .12, .026, 10, 'Head', .3, (0, -.7, -.6), 1, head); q.locks(head, 'hide', [Y(.150, .02, -.06), Y(.165, -.06, -.02), Y(.13, -.14, .03)], (1, -.2, -.2), .12, .026, 10, 'Head', .3, (0, -.7, -.6), 2, head)
    rng = np.random.default_rng(16)  # the beard: breath frozen over years
    for i in range(26): t = rng.uniform(-1, 1); z = .215 - .17 * abs(t) ** 1.4; p = Z(.075 * t, -.105, z + rng.uniform(-.02, .02)); L = rng.uniform(.10, .24) * (1.1 - .55 * abs(t)); head.add(path([p + X(0, .03, 0), p - X(0, L * .5, .004), p - X(rng.uniform(-.01, .01), L, .012)], [.0155, .0105, .0012], 4), 'ice', 'Jaw', .006)
    for i in range(12): t = rng.uniform(-1, 1); p = Y(.082 * t, -.070, .225 - .10 * abs(t)); head.add(path([p, p - X(0, rng.uniform(.03, .06), 0)], [.007, .0012]), 'ice', 'Head', .004)
    return [body, head]
