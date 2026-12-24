"""Perforalajas (ASHES-MON-015, 1×2): blind, patient, and always hungry for the seam behind the seam. Its teeth are the only thing in the mine the miners envy."""
import matter as M
from quad import *

q = Quad(.56, .92, .165, neck=[(.56, .56), (.57, .70)], head=(.56, .84), nr=(.170, .158, .135), jaw=(-.055, .03), bite=(-.05, .24), tail=[(.44, -.56), (.36, -.70), (.29, -.82), (.24, -.92)], tr=(.060, .048, .036, .024), fore=dict(hip=(.185, .82, 0), knee=(.250, .52, -.08), foot=(.225, .24, .05)), hind=dict(hip=(.150, .82, 0), knee=(.200, .52, .16), foot=(.185, .24, -.14)))
BONES, LEGS, NECK, TAIL, JP = q.BONES, q.LEGS, q.NECK, q.TAIL, q.JP; PLAN = 'beast'; STYLE = dict(step=.80, lunge=.32, rear=34, sway=1.4, jaw=26, neck=2, lie=.20, roll=76, lift=.09); FACE = (None, .66); TURN = 30; POSTER = ('roar', .55, -34, 3); EYE = (.052, .040, .066, .0085)
coat = M.fur((.24, .20, .165), (.55, .48, .40), (.006, .006, .042))
def pelt(s): a = coat.paint(s); d = np.clip(step(.1, .9, s.N[:, 1] + .5 * fbm(s.P, .1, 3, 4)), 0, 1); return M.mix(a[0], M.C(.60, .565, .50) * (1 + .2 * noise(s.P, .01, 3))[:, None], .62 * d), a[1] + .1 * d, 0  # quarry dust settles on what looks up
MATS = dict(hide=shag(M.Matter(pelt, coat.relief, coat.micro), .024, .09, .0065, 34), fine=M.fur((.27, .215, .18), (.58, .49, .41), (.004, .004, .020)), plate=M.stone((.35, .33, .31), (.64, .60, .54)), nose=M.flesh((.52, .28, .25), (.44, .14, .14), (.72, .46, .40), .7), void=M.flat((.03, .018, .016), .7), gum=M.flesh((.36, .14, .13), (.26, .06, .06), (.54, .28, .25)), tongue=M.flesh((.46, .20, .19), (.32, .09, .09), (.64, .34, .32), .4), tooth=M.metal((.52, .47, .36), (.90, .86, .70), (.16, .11, .07), .22), claw=M.horn((.20, .185, .17), (.66, .62, .54)), eye=M.flat((.52, .50, .50), .25), quartz=M.crystal((.62, .52, .40), (.96, .90, .78), (.20, .12, .05), .35))


def pieces():
    rng = np.random.default_rng(15); body = Piece('body', .0062, (-.44, -.02, -1.06), (.44, .92, .80), 20000, blend=.06); q.trunk(body, 'hide', (.205, .190, .310), (.160, .160, .220), (.170, .160, .28), k=.08, hump=.08); q.limbs(body, 'hide', ((.112, .080, .066), (.105, .064, .050)), toe=1.25, k=.06)
    for i in range(2):  # hands made to dig
        f = JP[f'Foot{i}L']; g = X(f[0], .040, f[2] + (.045 if i == 0 else .06) * q.H); W = .064 if i == 0 else .045
        for t in (-1.0, -.45, .1, .65) if i == 0 else (-.8, 0, .8): d = unit(X(np.sin(t * .6) + .12, 0, np.cos(t * .6))); p = g + d * W * 1.35; L = .150 if i == 0 else .06; body.pair(path([p, p + d * L * .5 + X(0, .030, 0), p + d * L - X(0, .036, 0)], [.0185, .0150, .0022], 6, ((1, 0, 0), .72)), 'claw', f'Foot{i}L', .004)
    # breastplate: slabs of granite the hide has swallowed by the edges
    for i in range(5): y = .60 - .070 * i; z = .60 - .050 * i - .012 * i * i; body.add(box((0, y, z), (.150 - .012 * i, .044, .030), euler(26 + 9 * i, 0, rng.uniform(-3, 3)), .010), 'plate', 'Chest', .010)
    for i in range(4): body.pair(box((.175 + .006 * i, .60 - .030 * i, .50 - .125 * i), (.026, .080 - .008 * i, .056), euler(0, 72 - 6 * i, 14), .010), 'plate', 'Chest', .010)
    line = [(.76, .62), (.80, .36), (.74, .04), (.74, -.28), (.62, -.50)]; bone = lambda z: 'Neck' if z > .56 else 'Chest' if z > .02 else 'Pelvis' if z > -.52 else 'Tail1'
    for x in (0, .10, -.10): q.locks(body, 'hide', [(x, *p) for p in line], (x * 3, 1, .1), .045, .022, 20, bone, .4, seed=int(9 + 30 * x), snap=body)
    q.locks(body, 'hide', [(.42, -.60), (.33, -.76), (.25, -.92), (.22, -1.0)], (0, .3, -1), .085, .024, 16, lambda z: 'Tail2' if z > -.76 else 'Tail3' if z > -.88 else 'Tail4', .8, (0, -.2, -1), 7, body)
    for i in range(9): p = body.fall(X(rng.uniform(-.13, .13), 1.0, rng.uniform(-.35, .5)), (0, -1, 0)); body.add(gem(p, X(rng.uniform(-.4, .4), 1, rng.uniform(-.5, .2)), .016, .035, .02, 5, .3, i), 'plate' if i % 3 else 'quartz', bone(p[2]), .004)
    body.cut(half((0, 1, 0), (0, 0, 0)))
    head = Piece('head', .0036, JP['Head'] + X(-.17, -.22, -.14), JP['Head'] + X(.17, .17, .34), 11000, blend=.022); q.skull(head, (.112, .092, .125), (.125, .068, .052, .044, -.010), EYE, 4, 15, .8, 7, grass=True, nostril=.009, brow=.8); Y, Z = q.Y, q.Z
    head.add(ball(Y(0, .006, .205), (.040, .030, .026), euler(4)), 'nose', 'Head', .010)
    for a in np.linspace(0, 2 * np.pi, 13)[:-1]: head.add(path([Y(np.sin(a) * .026, .010 + np.cos(a) * .019, .214), Y(np.sin(a) * .046, .012 + np.cos(a) * .036, .236), Y(np.sin(a) * .056, .014 + np.cos(a) * .045, .250)], [.0068, .0058, .0024]), 'nose', 'Head', .004)  # it reads the stone with its nose
    for s in (.40, -.40):  # chisels, two above and two below, orange like a beaver's
        head.add(path([Y(.030 * s, -.024, .165), Y(.034 * s, -.052, .194), Y(.034 * s, -.092, .192)], [.0125, .0125, .0085], 6, ((0, 0, 1), .62)), 'tooth', 'Head', .002).add(path([Z(.030 * s, -.050, .140), Z(.034 * s, -.018, .186), Z(.032 * s, .008, .196)], [.0115, .0112, .0070], 6, ((0, 0, 1), .62)), 'tooth', 'Jaw', .002)
    for i in range(3): head.pair(path([Y(.040, -.012 - .008 * i, .160 - .012 * i), Y(.095, -.010 - .022 * i, .180 - .02 * i), Y(.140, -.018 - .036 * i, .165 - .03 * i)], [.0018, .0015, .0010], 4), 'claw', 'Head')
    q.ear(head, (.086, .052, -.060), (1, .25, -.6), .036, .034, 'fine')
    for i in range(5): p = head.snap(Y((i - 2) * .034, .10, -.02 - .012 * (i % 2))[None].astype(F), 20)[0]; head.add(gem(p, X((i - 2) * .2, 1, -.2), .027, .018, .02, 5 + i % 2, .4, i), 'plate', 'Head', .006)
    return [body, head]
