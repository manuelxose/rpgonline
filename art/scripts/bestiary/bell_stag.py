"""Ciervo de las campanas (ASHES-MON-025, 1×2): hermits hung a bell on it so they would not lose it in the snow. Others added theirs. All the hermits are dead."""
import matter as M
from quad import *

q = Quad(1.14, .84, .130, neck=[(1.16, .42), (1.30, .54), (1.44, .62)], head=(1.55, .70), nr=(.130, .100, .082, .070), jaw=(-.05, .02), bite=(-.07, .26), tail=[(1.00, -.50), (.92, -.56)], tr=(.040, .026), fore=dict(hip=(.125, .82, 0), knee=(.130, .52, -.05), foot=(.122, .25, .0)), hind=dict(hip=(.125, .82, 0), knee=(.150, .57, .12), foot=(.138, .30, -.12)))
BONES, LEGS, NECK, TAIL, JP = q.BONES, q.LEGS, q.NECK, q.TAIL, q.JP; PLAN = 'beast'; STYLE = dict(step=1.05, lunge=.34, rear=30, sway=.9, jaw=16, neck=0, lie=.20, roll=78, lift=.17); FACE = (None, .74); TURN = 30; POSTER = ('roar', .5, -34, 1); EYE = (.052, .026, .060, .0140)
coat = M.fur((.17, .125, .095), (.46, .36, .27), (.006, .007, .04)); moss = lambda P: step(.05, .55, fbm(P, .10, 4, 6)) * step(.75, 1.1, P[:, 1])
def pelt(s):
    a = coat.paint(s); t = step(.42, .14, s.P[:, 1]); rgb = M.mix(a[0], M.C(.085, .068, .058), .75 * t); g = moss(s.P) * step(.1, .8, s.N[:, 1] + .3); return M.mix(rgb, M.C(.30, .34, .20) * (1 + .5 * noise(s.P, .010, 3))[:, None], .8 * g), a[1] + .15 * g, 0
verd = M.metal((.50, .27, .15), (.86, .55, .33), (.10, .06, .05), .36); green = lambda P: step(.0, .6, fbm(P, .05, 3, 7))
def copper(s): a = verd.paint(s); k = np.clip(green(s.P) * .8 + s.cav * .8 - s.edge * .7, 0, 1); return M.mix(a[0], M.C(.24, .42, .35), k), a[1] + .4 * k, 1 - .9 * k
MATS = dict(hide=shag(M.Matter(pelt, coat.relief, coat.micro), .026, .10, .0055, 40), fine=M.fur((.185, .14, .11), (.48, .38, .29), (.004, .004, .02)), antler=M.Matter(lambda s: (M.mix(M.bone((.44, .36, .26), (.15, .10, .07), .4).paint(s)[0], M.C(.34, .38, .22), .75 * step(.1, .7, fbm(s.P, .07, 3, 2)) * step(-.1, .6, s.N[:, 1])), .8, 0), lambda P: .0022 * noise(P, (.012, .05, .012), 3)), copper=M.Matter(copper), cord=M.cloth((.20, .15, .10), (.42, .33, .22), .006, .6), lichen=M.fur((.32, .36, .26), (.62, .66, .50), (.006, .03, .006)), nose=M.flat((.040, .034, .034), .3), void=M.flat((.02, .014, .012), .7), gum=M.flesh((.26, .13, .12), (.18, .06, .06), (.42, .26, .23)), tongue=M.flesh((.36, .19, .19), (.26, .1, .1), (.54, .34, .32), .4), tooth=M.bone((.72, .64, .48), (.28, .19, .11), 0), claw=M.horn((.06, .05, .045), (.30, .25, .20)), eye=M.eye(q.eyes(EYE[:3], EYE[3], 26), (.95, .55, .12), (.20, .13, .08), (0, -.05, 1), .86, .3, .5), bone=M.bone((.62, .54, .40), (.22, .15, .09), .5))


def bell(pc, p, r, bone, lean=(0, -1, 0)):
    d = unit(X(*lean)); pc.add(less(path([p + d * r * .1, p + d * r * .55, p + d * r * 1.35, p + d * r * 1.75], [r * .42, r * .68, r * .82, r * 1.08], 5), union(path([p + d * r * .7, p + d * r * 1.4, p + d * r * 2.6], [r * .40, r * .62, r * .86], 4), half(-d, p + d * r * 1.80))), 'copper', bone).add(ring(p - d * r * .30, (1, 0, .2), r * .26, r * .09), 'copper', bone).add(ball(p + d * r * 1.72, r * .27), 'copper', bone).add(limb(p + d * r * .5, p + d * r * 1.7, r * .07), 'copper', bone)


def pieces():
    rng = np.random.default_rng(25); body = Piece('body', .0070, (-.36, -.02, -.80), (.36, 1.72, .92), 18000, blend=.06); q.trunk(body, 'hide', (.165, .225, .275), (.140, .165, .200), (.115, .125, .24), k=.07, hump=.16)
    q.limbs(body, 'hide', ((.082, .042, .031), (.110, .046, .032)), foot='hoof', toe=1.18, k=.05)
    for i in range(7): body.pair(path([(.045, 1.03, .22 - .075 * i), (.148 - .006 * i, .92, .24 - .075 * i), (.140 - .008 * i, .74 + .012 * i, .22 - .070 * i)], [.010, .0135, .006]), 'hide', 'Chest' if i < 4 else 'Pelvis', .026)  # it has not eaten since
    body.pair(path([(.05, 1.06, -.38), (.13, 1.0, -.32), (.14, .92, -.26)], [.014, .022, .010]), 'hide', 'Pelvis', .03)
    for i in range(9): z = .30 - .085 * i; body.add(ball(body.fall(X(0, 1.5, z), (0, -1, 0)), (.013, .016, .021)), 'hide', 'Chest' if z > .02 else 'Pelvis', .022)
    neck = [(.92, .52), (1.02, .60), (1.16, .66), (1.30, .70)]; q.locks(body, 'hide', [(x, y, z) for y, z in neck for x in (.0,)], (0, -.2, 1), .15, .030, 26, lambda z: 'Chest' if z < .56 else 'Neck', .5, (0, -1, .1), 3, body, 2, .06)
    q.locks(body, 'hide', [(1.44, .40), (1.32, .32), (1.22, .20), (1.10, .0)], (0, 1, -.2), .075, .022, 22, lambda z: 'Neck' if z > .28 else 'Chest', .5, (0, -.4, -1), 4, body); q.locks(body, 'lichen', [(.88, .30), (.82, .05), (.84, -.2)], (0, -1, 0), .11, .016, 16, lambda z: 'Chest' if z > .02 else 'Pelvis', .3, (0, -1, -.2), 5, body, 1, .06)
    q.locks(body, 'hide', [(1.0, -.54), (.92, -.58)], (0, -.2, -1), .09, .022, 7, 'Tail2', .4, (0, -1, -.3), 6)
    c = JP['Neck2'] + X(0, -.06, -.01); n_ = unit(X(0, .85, .55)); u = unit(np.cross(n_, (1, 0, 0))); loop = [c + X(np.sin(a), 0, 0) * .116 + u * -np.cos(a) * .128 for a in np.linspace(0, 2 * np.pi, 15)]; body.add(path(loop, .0105), 'cord', 'Neck2', .003)
    for i, a in enumerate((-.9, -.3, .3, .9)): p = c + X(np.sin(a), 0, 0) * .122 + u * np.cos(a) * (.134 if u[2] > 0 else -.134); p = p + X(0, -.03, .02); bell(body, p, .030 + .008 * (i % 2), 'Neck2')
    body.cut(half((0, 1, 0), (0, 0, 0)))
    head = Piece('head', .0036, JP['Head'] + X(-.17, -.26, -.14), JP['Head'] + X(.17, .19, .30), 9500, blend=.022); q.skull(head, (.074, .076, .098), (.185, .056, .042, .040, -.050), EYE, 26, 1, .5, 8, grass=True, nostril=.010); Y = q.Y; q.ear(head, (.066, .048, -.050), (1, .35, -.25), .135, .046, 'fine')
    bare = [(0, .052, .090), (.004, .036, .135), (0, .018, .175)]; head.add(path([head.snap(Y(*p)[None].astype(F), 20)[0] for p in bare], [.018, .020, .014], 5, ((0, 0, 1), .5)), 'bone', 'Head', .004)  # hide worn through to the skull
    # antlers: one grew true, the other around what hung from it
    ant = Piece('antlers', .0056, JP['Head'] + X(-.66, -.02, -.52), JP['Head'] + X(.66, .96, .40), 12000, 'Head'); ant.least = 200; tips = []
    for s, beam, tines in ((1, [(.036, .070, -.040), (.120, .17, -.13), (.285, .31, -.21), (.40, .50, -.17), (.42, .70, -.05), (.36, .84, .06)], ((.10, .11, .14, .17), (.24, .16, .30, .02), (.42, .22, .20, .22), (.60, .26, .14, .24), (.80, .20, -.06, .20), (.70, .10, .15, -.18))), (-1, [(.036, .070, -.040), (.13, .15, -.12), (.30, .23, -.19), (.44, .36, -.19), (.47, .53, -.10), (.38, .62, .0)], ((.10, .10, .13, .16), (.27, .14, .26, .04), (.46, .24, .16, .20), (.66, .18, .22, .12), (.80, .06, .24, -.10)))):
        P = [Y(x * s, y, z) for x, y, z in beam]; c = curve(P, 10); ant.add(path(P, [.030, .027, .024, .021, .016, .004], 8), 'antler').add(ball(P[0], .036), 'antler', None, .012)
        for t, dx, dy, dz in tines: b = c[int(t * (len(c) - 1))]; e = b + X(dx * s, dy, dz); ant.add(path([b, (b + e) / 2 + X(.02 * s, -.02, 0), e], [.0185, .0135, .0028], 5), 'antler', None, .010); tips.append((s, b, e))
    for i, (s, b, e) in enumerate(tips):
        if i in (2, 3, 7, 8, 10, 4): p = b * .45 + e * .55; L = (.09, .15, .07, .19, .12, .10)[i % 6]; ant.add(limb(p, p - X(0, L, 0), .0072), 'cord').add(path([p + X(-.02, .0, 0), p + X(0, .022, 0), p + X(.02, 0, 0), p + X(0, -.022, 0), p + X(-.02, 0, 0)], .0068, 3), 'cord'); bell(ant, p - X(0, L + .008, 0), .030 + .007 * (i % 3), None)
        if i % 2: p = b * .6 + e * .4; [ant.add(path([p + X(.012 * j, 0, 0), p + X(.012 * j + .01, -.05, .005), p + X(.016 * j, -.10 - .02 * abs(j), 0)], [.0068, .0055, .0024], 4), 'lichen') for j in (-1, 0, 1)]
    return [body, head, ant]
