"""Oso de la carbonera (ASHES-MON-034, 2×2): the kiln fell in on its den. It walked out with the roof on."""
import matter as M
from quad import *

q = Quad(.98, .98, .235, neck=[(.92, .58), (.89, .74)], head=(.87, .87), nr=(.235, .215, .180), jaw=(-.080, .03), bite=(-.08, .32), tail=[(.78, -.62)], tr=(.055,), fore=dict(hip=(.240, .80, 0), knee=(.280, .48, -.08), foot=(.265, .18, .02)), hind=dict(hip=(.215, .78, 0), knee=(.275, .46, .16), foot=(.255, .17, -.12)))
BONES, LEGS, NECK, TAIL, JP = q.BONES, q.LEGS, q.NECK, q.TAIL, q.JP; PLAN = 'beast'; STYLE = dict(step=1.25, lunge=.38, rear=38, sway=1.2, jaw=30, neck=8, lie=.34, roll=72, lift=.11); FACE = (None, .92); TURN = 32; POSTER = ('heavy', .36, -34, 2); EYE = (.074, .040, .122, .0135)
coat = M.fur((.105, .102, .104), (.38, .365, .35), (.009, .014, .06)); pale = M.fur((.34, .32, .29), (.66, .62, .55), (.008, .02, .012))
def pelt(s): a, b = coat.paint(s), pale.paint(s); t = step(.30, .10, s.P[:, 1] + .05 * noise(s.P, .08, 2)); return M.mix(a[0], b[0], t), a[1], 0
char = M.wood((.050, .045, .045), (.21, .19, .18)); glowing = lambda P: step(.10, .02, np.abs(noise(P, (.035, .12, .035), 8))) * step(.1, .5, noise(P, .12, 2))
def beam(s): a = char.paint(s); g = glowing(s.P); return M.mix(M.mix(a[0], M.C(.52, .50, .48), .35 * step(.1, .9, s.edge)), M.C(1., .36, .06), .8 * g), a[1], 0., (g * .75)[:, None] * M.C(1., .32, .05)
MATS = dict(hide=shag(M.Matter(pelt, coat.relief, coat.micro), .046, .17, .016, 38, (.50, .47, .43)), fine=shag(M.fur((.15, .14, .135), (.48, .44, .40), (.005, .005, .026)), .016, .05, .0035, 10), beam=M.Matter(beam, lambda P: char.relief(P) - .005 * step(.12, .02, cells(P, (.035, .05, .035), 4)[1]), char.micro), nose=M.flat((.035, .032, .034), .3), void=M.flat((.02, .015, .015), .7), gum=M.flesh((.28, .11, .10), (.20, .05, .05), (.44, .24, .21)), tongue=M.flesh((.42, .19, .19), (.30, .09, .09), (.60, .34, .32), .4), tooth=M.bone((.80, .72, .55), (.30, .20, .11), 0), claw=M.horn((.42, .38, .31), (.86, .80, .68)), eye=M.eye(q.eyes(EYE[:3], EYE[3], 6), (.46, .20, .06), (.26, .18, .13), (0, -.05, 1), .78, .4, .12), iron=M.iron(.8, (.18, .17, .17)))


def pieces():
    rng = np.random.default_rng(34); body = Piece('body', .0088, (-.54, -.02, -.94), (.54, 1.50, .92), 22000, blend=.08); q.trunk(body, 'hide', (.300, .320, .370), (.275, .295, .300), (.275, .290, .33), k=.11, hump=.40); q.talon = 2.0
    q.limbs(body, 'hide', ((.160, .112, .090), (.185, .114, .086)), toe=1.62, k=.08)
    bone = lambda z: 'Neck' if z > .60 else 'Chest' if z > .02 else 'Pelvis'
    for x, n, L in ((0, 24, .09), (.15, 24, .085), (-.15, 24, .085)): q.locks(body, 'hide', [(x * .5, 1.04, .80), (x, 1.12, .58), (x, 1.24, .40), (x, 1.10, .06), (x, 1.05, -.34), (x * .8, .95, -.58)], (x * 3, 1, .1), L * .8, .030, n + 14, bone, .4, seed=int(9 + x * 20), snap=body)
    for x in (.24, -.24): q.locks(body, 'hide', [(x, .50, .50), (x * 1.05, .47, .2), (x, .47, -.1), (x, .50, -.36)], (x, -1, 0), .09, .030, 30, lambda z: 'Chest' if z > -.02 else 'Pelvis', .35, (0, -.6, -.8), 4, body)
    q.locks(body, 'hide', [(0, .54, .62), (0, .46, .30), (0, .46, 0), (0, .50, -.36)], (0, -1, 0), .09, .030, 36, lambda z: 'Chest' if z > -.05 else 'Pelvis', .5, (0, -.6, -.8), 5, body, 1, .13)
    bare = body.d.copy()
    # rafters of the kiln, driven between the shoulders: the hide has closed over their ends
    for (a, b, w, t) in (((-.40, 1.36, .36), (.36, 1.50, .28), .062, 8), ((-.30, 1.52, .20), (.42, 1.34, .10), .055, -14), ((.06, 1.22, .52), (-.12, 1.60, -.10), .052, 22), ((-.34, 1.16, -.06), (.06, 1.38, -.34), .046, 0), ((.38, 1.12, -.02), (.12, 1.34, -.36), .044, 30)):
        a, b = X(*a), X(*b); m = (a + b) / 2; o = body.fall(m + X(0, .3, 0), (0, -1, 0), .9, bare) + X(0, w * (.30 + .022 * abs(t)), 0) - m; a, b, m = a + o, b + o, m + o; d = unit(b - a); u = unit(np.cross(d, (0, 1, .1))); R = np.stack([u, d, np.cross(u, d)], 1) @ rot((0, 1, 0), t); L = np.linalg.norm(b - a) / 2; g = box(m, (w * .5, L, w * .42), R, .006); g = less(less(g, ball(b + u * w * .2, w * .55)), ball(a - u * w * .2, w * .5)); body.add(g, 'beam', 'Chest' if m[2] > -.1 else 'Pelvis', .006)
    for p, d in (((-.2, 1.42, .33), (.1, 1, .3)), ((.24, 1.45, .28), (-.2, 1, .2)), ((.2, 1.42, .16), (.2, 1, -.1))): p = body.fall(X(*p) + X(0, .3, 0), (0, -1, 0)); body.add(limb(p - unit(d) * .02, p + unit(d) * .055, .0075, .0065), 'iron', 'Chest').add(ball(p + unit(d) * .055, (.017, .009, .017)), 'iron', 'Chest')
    body.cut(half((0, 1, 0), (0, 0, 0)))
    head = Piece('head', .0046, JP['Head'] + X(-.24, -.30, -.16), JP['Head'] + X(.24, .26, .42), 12500, blend=.03); q.skull(head, (.140, .130, .150), (.165, .088, .070, .062, -.040), EYE, 6, 14, 1.4, 8, nostril=.013, brow=1.2)
    Y = q.Y; q.ear(head, (.100, .108, -.045), (.75, .8, -.1), .062, .062, 'fine'); head.pair(path([Y(.052, -.050, .195), Y(.068, -.090, .165), Y(.072, -.095, .10)], [.018, .021, .017]), 'fine', 'Head', .016)
    for x in (-.125, .125): q.locks(head, 'hide', [Y(x, .06, -.08), Y(x * 1.15, -.04, -.03), Y(x, -.13, .02)], (x, -.2, -.1), .085, .026, 10, 'Head', .3, (0, -.7, -.6), 3, head)
    s = [(-.075, .145, .045), (-.050, .118, .10), (-.052, .075, .148), (-.080, .02, .15)]; p = head.snap(np.array([Y(*c) for c in s], F), 20); [head.cut(limb(a, b, .008), .006) for a, b in zip(p, p[1:])]  # an old burn across the brow
    return [body, head]
