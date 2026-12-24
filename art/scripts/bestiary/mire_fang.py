"""Colmillo de cenagal (ASHES-MON-024, 2×2): six short legs, so that wherever the mud gives way there is always one that holds."""
import matter as M
from quad import *

leg_ = dict(hip=(.225, .86, 0), knee=(.390, .72, -.02), foot=(.400, .22, .06))
q = Quad(.50, 1.02, .24, neck=[(.46, .64)], head=(.48, .80), nr=(.215, .190), jaw=(-.075, .0), bite=(-.06, .36), tail=[(.42, -.66), (.34, -.80), (.25, -.90), (.17, -.96)], tr=(.135, .100, .066, .036), fore=leg_, hind=dict(hip=(.215, .86, 0), knee=(.375, .74, .06), foot=(.390, .22, -.08)), mid=(.02, dict(hip=(.245, .86, 0), knee=(.420, .74, .0), foot=(.430, .22, .02))))
BONES, LEGS, NECK, TAIL, JP = q.BONES, q.LEGS, q.NECK, q.TAIL, q.JP; PLAN = 'beast'; STYLE = dict(step=1.25, lunge=.44, rear=13, sway=1.3, jaw=38, neck=0, lie=.26, roll=20, hop=False, lift=.09); FACE = (None, .98); TURN = 36; POSTER = ('roar', .55, -38, 6); EYE = (.108, .092, .070, .0165)
top = M.scales((.085, .115, .075), (.36, .42, .26), .050, None, .0055); low = M.scales((.30, .27, .19), (.62, .57, .43), .060, None, .004); mudline = lambda P: step(.30, .14, P[:, 1] + .06 * noise(P, .11, 3))
def hide(s):
    a, b = top.paint(s), low.paint(s); t = step(.1, -.55, s.N[:, 1] + .25 * noise(s.P, .12, 5)); m = np.clip(mudline(s.P) + .7 * step(.35, .8, fbm(s.P, .13, 3, 8)), 0, 1) * .85; r = lambda x: np.broadcast_to(np.asarray(x, F), len(s.P)); return M.mix(M.mix(a[0], b[0], t), M.C(.36, .30, .22) * (1 + .3 * noise(s.P, .012, 4))[:, None], m), r(a[1]) * (1 - m) + .92 * m, 0
MATS = dict(hide=M.Matter(hide, lambda P: top.relief(P), top.micro), fine=M.scales((.095, .12, .080), (.40, .44, .29), .024, None, .003), scute=M.horn((.075, .125, .070), (.44, .52, .30)), gum=M.flesh((.46, .22, .20), (.32, .08, .08), (.64, .40, .34)), tongue=M.flesh((.52, .24, .22), (.36, .10, .10), (.68, .42, .38), .5), tooth=M.stone((.50, .48, .43), (.84, .81, .74)), claw=M.horn((.07, .065, .055), (.44, .40, .32)), eye=M.eye(q.eyes(EYE[:3], EYE[3], 2), (.82, .62, .12), (.16, .14, .08), (.3, .1, 1), .9, .26, .3), void=M.flat((.03, .018, .016), .6), weed=M.fur((.10, .14, .06), (.34, .40, .18), (.006, .03, .006)))


def pieces():
    rng = np.random.default_rng(24); body = Piece('body', .0088, (-.62, -.02, -1.08), (.62, .92, .82), 22000, blend=.07); q.trunk(body, 'hide', (.300, .195, .360), (.270, .185, .310), (.300, .200, .32), drop=.02, k=.09)
    q.limbs(body, 'hide', ((.115, .080, .066), (.115, .080, .066), (.120, .082, .066)), foot='pad', toe=1.15, k=.06)
    for i in range(3):
        f = JP[f'Foot{i}L']; g = X(f[0], .030, f[2] + .03)
        for t in (-.9, -.3, .3, .9): d = X(np.sin(t * .8) + .25, 0, np.cos(t * .8)); d = unit(d); body.pair(path([g + d * .075, g + d * .118 + X(0, .010, 0), g + d * .158 - X(0, .018, 0)], [.021, .0165, .0020]), 'claw', f'Foot{i}L', .006)
    bone = lambda z: 'Neck' if z > .62 else 'Chest' if z > .02 else 'Pelvis' if z > -.62 else 'Tail1' if z > -.78 else 'Tail2' if z > -.89 else 'Tail3'; bare = body.d.copy()
    for x, w, n in ((.055, .066, 13), (.150, .058, 12), (.235, .044, 9)):  # rows of green shields
        for s in (1, -1):
            for i in range(n):
                z = .70 - (i + .5 * (x > .1)) * 1.62 / n; sh = float(np.interp(z, [-.96, -.66, -.4, .6], [.22, .6, 1, 1])); p = body.fall(X(x * s * sh, 1.0, z), (0, -1, 0), 1., bare); now, body.d = body.d, bare; g = body.grad(p[None].astype(F))[0][0]; body.d = now; k = w * (.45 + .55 * sh) * rng.uniform(.9, 1.1)
                body.add(gem(p + g * k * .05, unit(g + X(0, 0, -.16)), k, k * (.70 if x < .1 else .5), k * .4, 6, .22, rng.uniform(0, 1)), 'scute', bone(p[2]), .008)
    for i in range(7): t = i / 6; a = JP['Tail1'] * (1 - t) + JP['Tail4'] * t; h = .085 * (1 - .5 * t); body.add(path([a + X(0, .10 * (1 - .75 * t), 0), a + X(0, .10 * (1 - .75 * t) + h, -.05)], [.035 * (1 - .5 * t), .003], 4, ((1, 0, 0), .45)), 'scute', bone(a[2]), .010)
    for i in range(14): z = rng.uniform(-.4, .5); s = rng.choice((-1, 1)); p = body.fall(X(.55 * s, .46, z), (-s, 0, 0)); body.add(path([p, p + X(.02 * s, -.05, 0), p + X(.015 * s, -.13 - .05 * rng.random(), .01)], [.010, .0085, .003], 4), 'weed', bone(z), .004)
    body.cut(half((0, 1, 0), (0, 0, 0)))
    O = JP['Head']; Q = euler(2); Y = lambda x, y, z: O + Q @ X(x, y, z); A = JP['Jaw']; JQ = Q @ euler(16); Z = lambda x, y, z: A + JQ @ X(x, y, z); head = Piece('head', .0050, O + X(-.27, -.36, -.18), O + X(.27, .22, .48), 14000, blend=.03)
    head.add(ball(Y(0, .012, .02), (.185, .105, .165), Q), 'fine', 'Head').add(path([Y(0, .016, .10), Y(0, .006, .25), Y(0, .0, .385)], [.082, .062, .058], 8, ((1, 0, 0), 2.05)), 'fine', 'Head', .04).pair(ball(Y(.140, -.030, .02), (.075, .085, .110), Q), 'fine', 'Head', .03)
    ex_, ey, ez, er = EYE; head.pair(ball(Y(ex_ * .95, ey - .022, ez - .006), (.046, .036, .056), Q), 'fine', 'Head', .02).cuts(ball(Y(ex_ * 1.10, ey, ez + .010), (.021, .015, .022), Q), .004, 'void').pair(ball(Y(ex_, ey, ez), er), 'eye', 'Head').pair(path([Y(ex_ * .72, ey + .022, ez + .032), Y(ex_ * 1.05, ey + .025, ez + .010), Y(ex_ * 1.2, ey + .010, ez - .030)], [.010, .014, .008]), 'scute', 'Head', .006)
    head.pair(ball(Y(.050, .046, .385), (.032, .022, .034), Q), 'fine', 'Head', .014).cuts(ball(Y(.060, .060, .400), (.013, .008, .018), Q), .004, 'void'); head.cut(union(box(Y(0, -.062, .27), (.112, .024, .17), Q, .018), box(Y(0, -.062, .08), (.135, .020, .10), Q, .014)), .008, 'gum')
    head.pair(path([Z(.150, .000, -.03), Z(.150, -.028, .09), Z(.122, -.030, .23), Z(.050, -.022, .345)], [.050, .046, .036, .030]), 'fine', 'Jaw', .016).add(path([Z(0, -.052, .02), Z(0, -.050, .18), Z(0, -.034, .33)], [.060, .046, .032], 6, ((1, 0, 0), 2.1)), 'fine', 'Jaw', .03).add(path([Z(0, -.014, .03), Z(0, -.002, .16), Z(0, -.010, .27)], [.044, .042, .022], 6, ((1, 0, 0), 1.7)), 'tongue', 'Jaw', .004)
    for i in range(10):  # teeth like split river stones
        t = i / 9; z = .06 + .325 * t; w = .150 - .035 * t - .06 * max(t - .75, 0) * 4 * .9; big = (.8, 1.1, .8, 1.3, .9, 1.5, .9, 1.2, 2.2, 1.3)[i]; head.pair(path([Y(w, -.036, z), Y(w * 1.02, -.060 - .010 * big, z + .003), Y(w * .97, -.066 - .024 * big, z - .003)], [.0145 * big ** .35, .0115 * big ** .35, .0022]), 'tooth', 'Head', .003)
        z = .03 + .295 * t; w = .142 - .025 * t - .085 * max(t - .72, 0) * 3; big = (.8, 1., 1.2, .8, 1.2, .9, 1.4, 1., 1.9, 1.2)[i]; head.pair(path([Z(w, -.004, z), Z(w * 1.02, .018 + .008 * big, z + .003), Z(w * .97, .020 + .022 * big, z - .003)], [.0135 * big ** .35, .0105 * big ** .35, .0022]), 'tooth', 'Jaw', .003)
    for i in range(5): head.pair(gem(Y(.055 + .012 * i, .098 - .012 * i, -.03 - .025 * (i % 2)), Q @ X(.3, 1, -.3), .034 - .003 * i, .026, .02, 6, .3, i), 'scute', 'Head', .006)
    for i in range(4): head.pair(gem(Y(.030, .066 - .008 * i, .12 + .058 * i), Q @ X(.1, 1, -.1), .024, .018, .016, 6, .3, i), 'scute', 'Head', .006)
    return [body, head]
