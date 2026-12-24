"""Acechadora de riscos (ASHES-MON-007, 1×1): it nests where nothing walks. The slate skin between its limbs is for falling well, not for flying."""
import matter as M
from quad import *

W = lambda n, s: 'Wing' + s + n
ex = {}
for s_, m_ in (('L', 1), ('R', -1)): ex.update({W('', s_): ('Chest', (.10 * m_, .56, .10)), W('2', s_): (W('', s_), (.27 * m_, .72, -.02)), W('3', s_): (W('2', s_), (.44 * m_, .66, .04)), W('4', s_): (W('3', s_), (.60 * m_, .56, -.04))})
q = Quad(.56, .40, .095, neck=[(.60, .24), (.70, .30)], head=(.80, .34), nr=(.092, .072, .060), jaw=(-.030, .035), bite=(-.03, .18), tail=[(.50, -.26), (.44, -.38), (.38, -.50)], tr=(.038, .026, .016), fore=dict(hip=(.100, .84, 0), knee=(.135, .54, -.10), foot=(.115, .20, .02)), hind=dict(hip=(.095, .84, 0), knee=(.135, .55, .16), foot=(.120, .25, -.12)), extra=ex)
BONES, LEGS, NECK, TAIL, JP = q.BONES, q.LEGS, q.NECK, q.TAIL, q.JP; WINGS = [[W(i, s) for i in ('', '2', '3', '4')] for s in 'LR']; PLAN = 'beast'; STYLE = dict(step=.62, lunge=.30, rear=34, sway=1.2, jaw=24, neck=0, lie=.13, roll=78, fold=66, lift=.10); FACE = (None, .46); TURN = 32; POSTER = ('roar', .55, -34, 3); EYE = (.040, .012, .034, .0135)
down = M.fur((.40, .39, .37), (.82, .80, .75), (.012, .016, .030)); bars = lambda P: step(.25, .6, noise(P, (.05, .022, .03), 4))
slate = lambda s: np.clip(.30 + .55 * step(-.35, .55, s.N[:, 1]) + .25 * noise(s.P, (.05, .03, .12), 5), 0, 1)  # dark as the cliff above, pale below
def plumage(s): a = down.paint(s); return M.mix(a[0], M.C(.135, .145, .165), np.clip(.80 * slate(s) + .25 * bars(s.P), 0, .9)), a[1], 0
def bare_(s): a = down.paint(s); return M.mix(a[0], M.C(.12, .125, .145), np.clip(.35 + .5 * step(-.2, .6, s.N[:, 1]), 0, .85)), a[1], 0
def quill(s): x = noise(s.P, (.006, .05, .006), 2); return M.mix(M.mix(M.C(.36, .355, .35), M.C(.86, .84, .78), np.clip(.55 + .5 * x + .4 * s.edge, 0, 1)), M.C(.10, .108, .125), np.clip(.72 * slate(s) + .30 * step(.2, .6, noise(s.P, (.02, .03, .05), 6)), 0, .92)), .7, 0
MATS = dict(hide=shag(M.Matter(plumage, down.relief, down.micro), .016, .045, .004, 30), fine=M.Matter(bare_, down.relief, down.micro), plume=M.Matter(quill), web=M.flesh((.17, .185, .22), (.24, .13, .16), (.38, .40, .45), .5), leg=M.scales((.13, .125, .13), (.42, .40, .38), .016, None, .002), beak=M.horn((.06, .058, .065), (.40, .38, .36)), claw=M.horn((.05, .05, .055), (.36, .34, .33)), tongue=M.flesh((.44, .18, .18), (.3, .08, .08), (.6, .34, .32), .4), eye=M.eye(q.eyes(EYE[:3], EYE[3], 12), (.95, .72, .20), (.12, .10, .08), (0, 0, 1), .86, .34, .35), void=M.flat((.02, .015, .015), .7))


def feathers(pc, line, up, L, w, n, bone, lay, seed=0, wide=0., rows=1, k=.4, mat='plume'):
    """Vanes laid like tiles."""
    rng = np.random.default_rng(seed); o = unit(X(*up)); bare = pc.d.copy(); c = curve([p if len(p) == 3 else (0, *p) for p in line], 10); t = np.linspace(0, 1, len(c))
    for i in range(n):
        u = (i + .5) / n if rows == 1 else rng.random(); p = X(*[np.interp(u, t, c[:, a]) for a in range(3)]) + X(rng.uniform(-1, 1) * wide, rng.uniform(-.17, .17) * L * (rows == 1), 0); p = pc.fall(p + o * .15, -o, .5, bare); e = unit(X(*up) + rng.normal(size=3) * .25); d = unit(X(*lay) + rng.normal(size=3) * .14); l = L * rng.uniform(.8, 1.2)
        side = unit(np.cross(d, e)); pc.add(path([p - e * w * .2, p + d * l * .45 + e * l * .16 * k, p + d * l + e * l * .12 * k], [w * .7, w, w * .10], 5, (e, .28)), mat, bone(p[2]) if callable(bone) else bone, .004)


def pieces():
    body = Piece('body', .0052, (-.26, -.02, -.80), (.26, .84, .46), 17000, blend=.04); q.trunk(body, 'hide', (.118, .138, .180), (.100, .112, .135), (.090, .105, .15), k=.05, hump=.10)
    q.limbs(body, 'hide', ((.066, .034, .024), (.080, .034, .022)), low='leg', toe=.80, k=.04)
    for i in range(2):  # talons
        f = JP[f'Foot{i}L']; g = X(f[0], .030, f[2] + (.045 if i == 0 else .06) * q.H)
        for t in (-.8, 0, .8, 3.14): d = X(np.sin(t * .8), 0, np.cos(t * .8)) if t < 3 else X(0, 0, -1); L = .070 if t < 3 else .040; body.pair(path([g, g + d * L * .6 + X(0, .008, 0), g + d * L], [.017, .015, .012]), 'leg', f'Foot{i}L', .006).pair(path([g + d * L * .96, g + d * (L + .030) + X(0, .006, 0), g + d * (L + .056) - X(0, .020, 0)], [.0105, .0082, .0012]), 'claw', f'Foot{i}L', .003)
    bone = lambda z: 'Neck' if z > .24 else 'Chest' if z > .02 else 'Pelvis' if z > -.24 else 'Tail1'
    for x in (0, .05, -.05, .09, -.09): feathers(body, [(x * .6, .74, .28), (x, .74, .16), (x, .70, .02), (x, .68, -.14), (x * .8, .62, -.24)], (x * 6, 1, 0), .085, .021, 13, bone, (x * 1.2, -.12, -1), int(20 + x * 100))
    for x in (.09, -.09): feathers(body, [(x, .52, .22), (x * 1.1, .46, .08), (x, .48, -.08), (x, .50, -.2)], (x * 8, -.4, 0), .075, .020, 14, bone, (x, -.5, -1), 9)
    feathers(body, [(.62, .33), (.54, .32), (.45, .26)], (0, 0, 1), .08, .018, 22, lambda z: 'Chest', (0, -1, .1), 3, .055, 2)
    for i in range(7): a = (i - 3) * .20; b = JP['Tail3'] + X(.012 * (i - 3), 0, .04); L = .26 - .018 * abs(i - 3); d = unit(X(np.sin(a), -.30, -np.cos(a))); body.add(path([b, b + d * L * .5 + X(0, .012, 0), b + d * L], [.015, .027, .004], 6, ((0, 1, .3), .20)), 'plume', 'Tail3', .004)
    for i in range(2):
        for m, s in ((1, 'L'), (-1, 'R')): h, k_ = JP[f'Hip{i}L'] * (m, 1, 1), JP[f'Knee{i}L'] * (m, 1, 1); feathers(body, [h + X(.03 * m, 0, 0), k_ + X(.015 * m, .03, 0)], (m, 0, -.2), .075, .017, 7, f'Hip{i}{s}', (0, -1, -.35), i)
    body.cut(half((0, 1, 0), (0, 0, 0)))
    wings = Piece('wings', .0050, (-.72, .22, -.42), (.72, .84, .20), 8500, blend=.05)
    for m, s in ((1, 'L'), (-1, 'R')): wing(wings, JP, s, [X(.70 * m, .52, -.05), X(.62 * m, .40, -.24), X(.42 * m, .32, -.36)], X(.085 * m, .44, -.20), 'web', 'leg', .0050, .020, 'claw', .22, .04, 0, seed=7 + m)
    head = Piece('head', .0030, JP['Head'] + X(-.12, -.13, -.13), JP['Head'] + X(.12, .15, .24), 9500, blend=.018); O = JP['Head']; Q = euler(12); Y = q.Y = lambda x, y, z: O + Q @ X(x, y, z); JQ = Q @ euler(12); A = JP['Jaw']; Z = lambda x, y, z: A + JQ @ X(x, y, z)
    head.add(ball(Y(0, .004, .0), (.062, .058, .072), Q), 'fine', 'Head').add(path([Y(0, .012, .04), Y(0, .012, .075)], [.044, .034]), 'fine', 'Head', .02).add(limb(JP['Neck2'] * .35 + O * .65, O, .062, .056), 'fine', 'Neck2', .02)
    head.add(path([Y(0, .010, .066), Y(0, .012, .110), Y(0, -.004, .150), Y(0, -.044, .168)], [.029, .024, .016, .0022], 8, ((1, 0, 0), .80)), 'beak', 'Head', .006).pair(path([Y(.030, -.012, .040), Y(.022, -.012, .090), Y(.010, -.018, .140)], [.0075, .0065, .003]), 'beak', 'Head', .004).cuts(ball(Y(.020, .020, .092), (.006, .0045, .009), Q), .002, 'void')
    head.pair(path([Z(.034, -.004, -.020), Z(.022, -.012, .030), Z(.008, -.012, .076)], [.011, .010, .006]), 'beak', 'Jaw', .006).add(path([Z(0, -.018, -.01), Z(0, -.018, .04), Z(0, -.012, .080)], [.018, .014, .005]), 'beak', 'Jaw', .010).add(path([Z(0, -.004, .0), Z(0, .002, .05)], [.010, .004], 4, ((0, 1, 0), .5)), 'tongue', 'Jaw')
    ex_, ey, ez, er = EYE; head.cuts(ball(Y(ex_ * 1.06, ey, ez + .004), (.015, .011, .016), Q), .004, 'void').pair(ball(Y(ex_, ey, ez), er), 'eye', 'Head').pair(path([Y(.030, .034, .052), Y(.050, .030, .036), Y(.055, .018, .012)], [.006, .0078, .004]), 'beak', 'Head', .004)
    q.Y = Y
    for i in range(9): a = (i - 4) * .30; b = Y(np.sin(a) * .045, .048, -.030 - .02 * np.cos(a)); d = unit(Q @ X(np.sin(a) * .42, .34, -1)); L = .165 - .018 * abs(i - 4); head.add(path([b, b + d * L * .5 + X(0, .006, 0), b + d * L], [.010, .013, .0022], 6, ((0, 1, 1), .28)), 'plume', 'Head', .004)
    feathers(head, [Y(-.05, -.02, -.04), Y(0, -.05, -.02), Y(.05, -.02, -.04)], (0, -.3, .2), .05, .012, 14, 'Head', (0, -1, -.5), 2)
    return [body, wings, head]
