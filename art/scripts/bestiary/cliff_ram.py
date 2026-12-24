"""Carnero del precipicio (ASHES-MON-028, 1×2): the pass is narrow and it was here first. Its horns are slate; every spring they add a layer."""
import matter as M
from quad import *

q = Quad(.92, .84, .160, neck=[(.92, .46), (1.00, .58)], head=(1.05, .72), nr=(.165, .135, .108), jaw=(-.05, .02), bite=(-.10, .22), tail=[(.86, -.52), (.78, -.58)], tr=(.040, .030), fore=dict(hip=(.155, .80, 0), knee=(.165, .52, -.06), foot=(.158, .25, .0)), hind=dict(hip=(.145, .82, 0), knee=(.180, .56, .12), foot=(.165, .29, -.12)))
BONES, LEGS, NECK, TAIL, JP = q.BONES, q.LEGS, q.NECK, q.TAIL, q.JP; PLAN = 'beast'; STYLE = dict(step=.95, lunge=.42, rear=30, sway=.8, jaw=14, neck=6, lie=.22, roll=76, lift=.13); FACE = (None, .80); TURN = 34; POSTER = ('heavy', .36, -34, 1); EYE = (.070, .020, .052, .0125)
coat = M.fur((.27, .245, .215), (.66, .61, .53), (.008, .022, .010)); spots = lambda P: step(.12, .3, noise(P + .04 * noise(P, .08)[:, None], .13, 5))
def pelt(s): a = coat.paint(s); return M.mix(a[0], M.C(.085, .072, .065) * (1 + 1.4 * s.edge)[:, None], .85 * spots(s.P)), a[1], 0
slate = M.stone((.15, .16, .185), (.60, .62, .66)); leaf = lambda P: noise(P, (.05, .007, .05), 4)
MATS = dict(hide=shag(M.Matter(pelt, coat.relief, coat.micro), .036, .08, .012, 60, (.80, .75, .66)), fine=M.fur((.24, .21, .185), (.56, .50, .43), (.004, .004, .018)), slate=M.Matter(slate.paint, lambda P: .0040 * leaf(P), slate.micro), rock=M.stone((.38, .36, .34), (.68, .65, .60)), nose=M.flat((.05, .042, .042), .35), void=M.flat((.02, .015, .014), .7), gum=M.flesh((.28, .15, .14), (.2, .07, .07), (.44, .28, .25)), tongue=M.flesh((.36, .19, .19), (.26, .1, .1), (.54, .34, .32), .4), tooth=M.bone((.74, .66, .50), (.3, .2, .12), 0), claw=M.horn((.10, .09, .085), (.38, .34, .30)), eye=M.Matter(lambda s: (M.mix(np.tile(M.C(.86, .62, .16), (len(s.P), 1)), M.C(.02, .015, .01), step(.0042, .0026, np.abs(s.P[:, 1] - EY)) * step(.4, .6, s.N[:, 2] + .8 * np.abs(s.N[:, 0]))), .12, 0., np.tile(M.C(.10, .06, .01), (len(s.P), 1)))), crystal=M.crystal((.30, .36, .42), (.80, .88, .94), (.05, .08, .1), .3)); EY = q.eyes(EYE[:3], EYE[3], 34)[0][0][1]


def pieces():
    rng = np.random.default_rng(28); body = Piece('body', .0070, (-.36, -.02, -.78), (.36, 1.34, .74), 19000, blend=.06); q.trunk(body, 'hide', (.215, .245, .290), (.180, .190, .215), (.180, .185, .26), k=.08, hump=.18); q.limbs(body, 'hide', ((.100, .056, .042), (.125, .058, .042)), foot='hoof', toe=1.45, k=.06)
    bone = lambda z: 'Neck' if z > .46 else 'Chest' if z > .02 else 'Pelvis'
    for x, n in ((0, 26), (.10, 24), (-.10, 24), (.18, 22), (-.18, 22)): y = 1.20 - abs(x) * 1.3; q.locks(body, 'hide', [(x * .7, y + .04, .56), (x, y, .32), (x, y - .10, 0), (x, y - .10, -.32), (x * .9, y - .16, -.5)], (x * 4, .8, .1), .055, .026, n, bone, .5, (0, -1, -.5), int(11 + 40 * x), body)
    q.locks(body, 'hide', [(.90, .60), (.76, .62), (.64, .52)], (0, -.3, 1), .16, .032, 20, lambda z: 'Neck' if z > .58 else 'Chest', .5, (0, -1, .1), 2, body, 2, .08); q.locks(body, 'hide', [(.58, .36), (.56, .1), (.60, -.2), (.66, -.36)], (0, -1, 0), .13, .030, 26, lambda z: 'Chest' if z > .02 else 'Pelvis', .5, (0, -1, -.2), 3, body, 2, .12)
    for i in range(2):
        for s in (1, -1): f = JP[f'Foot{i}L'] * (s, 1, 1); q.locks(body, 'hide', [f + X(.04 * s, .0, -.02), f + X(.0, -.02, -.05), f + X(-.03 * s, 0, -.02)], (0, -.6, -.5), .09, .020, 7, f'Foot{i}' + ('L' if s > 0 else 'R'), .5, (0, -1, 0), 5 + i)
    q.locks(body, 'hide', [(.86, -.54), (.78, -.60)], (0, -.2, -1), .08, .024, 7, 'Tail2', .5, (0, -1, -.2), 8)
    for i in range(12): p = body.fall(X(rng.uniform(-.13, .13), 1.5, rng.uniform(-.40, .46)), (0, -1, 0)); body.add(gem(p, X(rng.uniform(-.5, .5), 1, rng.uniform(-.8, .1)), rng.uniform(.022, .038), .05, .03, 5, .3, i), 'rock', bone(p[2]), .006)
    body.cut(half((0, 1, 0), (0, 0, 0)))
    head = Piece('head', .0036, JP['Head'] + X(-.17, -.30, -.14), JP['Head'] + X(.17, .19, .28), 9500, blend=.022); q.skull(head, (.092, .088, .105), (.135, .072, .056, .052, -.034), EYE, 34, 8, .5, 7, grass=True, nostril=.010); Y, Z = q.Y, q.Z
    for x, y, z, r in ((0, .070, .070, .040), (.034, .076, .040, .034), (-.034, .076, .040, .034), (.018, .050, .115, .030), (-.020, .050, .112, .030), (0, .034, .150, .024)): head.add(gem(Y(x, y, z), Y(x, y + 1, z + .6) - Y(x, y, z), r, r * .55, r * .8, 6, .4, x * 90), 'rock', 'Head', .008)  # a forehead of stone
    q.ear(head, (.086, .020, -.045), (1, -.15, -.2), .10, .038, 'fine'); q.locks(head, 'hide', [Z(-.022, -.100, .10), Z(0, -.10, .13), Z(.022, -.10, .10)], (0, -.4, .3), .13, .017, 9, 'Jaw', .3, (0, -1, 0), 3)
    horns = Piece('horns', .0056, JP['Head'] + X(-.52, -.44, -.44), JP['Head'] + X(.52, .30, .30), 11000, 'Head'); n = 96; u = np.linspace(0, 1, n); a = np.radians(52) + u * np.radians(500); r = .190 * (1 - .58 * u); c0 = X(.062, -.050, -.075); pts = np.stack([c0[0] + .012 + .235 * u ** 1.1, c0[1] + np.sin(a) * r, c0[2] + np.cos(a) * r - .02], 1); Rr = .060 * (1 - u) ** .70 + .006
    for i in range(n - 1):
        w = lambda j: .90 + .20 * abs(np.sin(j * .66)) ** .6; horns.pair(limb(Y(*pts[i]), Y(*pts[i + 1]), Rr[i] * w(i), Rr[i + 1] * w(i + 1), ((1, 0, 0), .82)), 'slate', None, .002)
        if i % 9 == 4 and i < 74: g = unit(X(0, np.sin(a[i]), np.cos(a[i]))); p = Y(*(pts[i] + g * Rr[i] * .72)); horns.pair(gem(p, Y(*(g + X(0, 0, 0))) - Y(0, 0, 0), Rr[i] * .5, Rr[i] * .7, Rr[i] * .4, 4 + i % 3, .3, i), 'slate', None, .003)
    for t in (20, 41): horns.cut(ball(Y(*pts[t]) + X(-.0, Rr[t] * .9, .02), Rr[t] * .42), .004)
    return [body, head, horns]
