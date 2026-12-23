"""Buey de plomo (ASHES-MON-037, 2×2): it hauled the foundry's crucibles for sixty years. Nobody told it to stop, so it guards the door it used to go through."""
import matter as M
from quad import *

q = Quad(1.12, 1.00, .270, neck=[(1.00, .60), (.98, .76)], head=(.95, .90), nr=(.230, .210, .170), jaw=(-.09, .04), bite=(-.10, .30), tail=[(.98, -.62), (.78, -.70), (.58, -.72)], tr=(.022, .018, .015), fore=dict(hip=(.275, .76, 0), knee=(.300, .46, -.06), foot=(.290, .19, .0)), hind=dict(hip=(.255, .76, 0), knee=(.300, .47, .10), foot=(.285, .21, -.10)))
BONES, LEGS, NECK, TAIL, JP = q.BONES, q.LEGS, q.NECK, q.TAIL, q.JP; PLAN = 'beast'; STYLE = dict(step=1.5, lunge=.36, rear=16, sway=.5, jaw=14, neck=4, lie=.36, roll=66, hop=False, lift=.10); FACE = (None, 1.0); TURN = 32; POSTER = ('melee', .42, -36, 2)
base = M.iron(.12, (.235, .245, .262), 1.1)
def lead(s):
    a = base.paint(s); w = step(.1, .8, fbm(s.P, (.05, .22, .05), 4, 3)) * step(-.3, .5, s.N[:, 1] + .5); rgb = M.mix(a[0] * .92, M.C(.60, .62, .62), np.clip(.42 * w + .25 * s.edge, 0, .8)); return rgb, np.clip(a[1] + .14 + .2 * w, 0, 1), .75 - .6 * w  # white bloom of old lead
MATS = dict(lead=M.Matter(lead, base.relief, base.micro), black=M.iron(.35, (.085, .083, .085)), rust=M.iron(.95, (.20, .19, .19)), steel=M.metal((.44, .44, .45), (.78, .78, .78), (.10, .08, .07), .28), brass=M.metal((.40, .29, .13), (.74, .58, .32), (.07, .045, .025), .42), coal=M.slag((.10, .06, .05), (.28, .22, .2), (1., .40, .08), .035, 1.5, lambda P: np.full(len(P), .9, np.float32)), lamp=M.glow((1., .52, .14), 1.), soot=M.flat((.018, .016, .016), .85), leather=M.leather((.12, .08, .06), (.30, .21, .14)), rope=M.cloth((.20, .16, .11), (.42, .34, .24), .01, .8))


def pieces():
    P = JP; body = Piece('body', .0092, (-.52, -.02, -.92), (.52, 1.52, .86), 22000, blend=.012); body.bones = []; bone = lambda z: 'Chest' if z > .02 else 'Pelvis'
    # the boiler, and the armour of cast plates bolted over it
    body.add(ball((0, .82, .20), (.255, .275, .36)), 'black', 'Chest').add(ball((0, .82, -.26), (.24, .255, .33)), 'black', 'Pelvis').add(limb((0, .82, .3), (0, .82, -.36), .235), 'black', 'Chest')
    for i, (z, w, h, t, d) in enumerate(((.42, .335, .36, -10, .13), (.19, .345, .345, -4, .12), (-.05, .335, .32, 2, .12), (-.29, .335, .325, 6, .12), (-.50, .305, .30, 13, .10))):
        hoop = less(ball((0, .82, z), (w, h, w * 1.6)), ball((0, .82, z), (w - .034, h - .034, w * 1.6))); slab = both(hoop, box((0, .90, z), (.6, .30 if i else .34, d), euler(t), .01)); body.add(slab, 'lead', bone(z)); e = both(less(ball((0, .82, z + d * .9), (w + .016, h + .016, w * 1.6)), ball((0, .82, z + d * .9), (w - .03, h - .03, w * 1.6))), box((0, .90, z + d * .86), (.6, .30 if i else .34, .017), euler(t), .006)); body.add(e, 'lead', bone(z), .004)
        for a in np.radians((-78, -52, -26, 0, 26, 52, 78)): p = X(np.sin(a) * (w + .012), .82 + np.cos(a) * (h + .012), z + d * .86 - np.cos(a) * np.sin(np.radians(t)) * .3); body.add(ball(p, .0165), 'steel', bone(z), .002)
    body.add(both(ball((0, 1.02, .36), (.235, .28, .27)), box((0, 1.16, .34), (.3, .17, .2), euler(-12), .02)), 'lead', 'Chest', .012)  # hump
    for z in (.46, .36, .26): body.add(ring((0, 1.02, z), (0, .1, 1), .245, .013, 1.5), 'black', 'Chest', .003)
    # firebox in the flank and stacks behind the hump
    for s in (1, -1):
        c = X(.345 * s, .80, -.06); body.cut(ball(c, (.06, .075, .10)), .006, 'soot'); body.add(ball(c - X(.03 * s, 0, 0), (.035, .068, .092)), 'coal', 'Chest').add(ring(c - X(.012 * s, 0, 0), (1, 0, 0), .094, .014), 'black', 'Chest'); [body.add(limb(c + X(.004 * s, -.085, z), c + X(.004 * s, .085, z), .0085), 'black', 'Chest') for z in (-.055, -.018, .018, .055)]
        st = X(.115 * s, 1.18, .02); body.add(less(path([st - X(0, .1, 0), st + X(.012 * s, .12, -.03), st + X(.018 * s, .24, -.07)], [.048, .044, .054]), path([st + X(.01 * s, .10, -.02), st + X(.020 * s, .30, -.085)], [.032, .038])), 'rust', 'Chest').add(ring(st + X(.018 * s, .225, -.065), (0, 1, -.3), .052, .011), 'black', 'Chest').add(ring(st + X(.008 * s, .06, -.01), (0, 1, -.2), .049, .009), 'brass', 'Chest')
    # legs: columns with pistons
    for i in range(2):
        h, n, f = P[f'Hip{i}L'], P[f'Knee{i}L'], P[f'Foot{i}L']; hb, nb, fb = f'Hip{i}L', f'Knee{i}L', f'Foot{i}L'; b = -1 if i == 0 else 1
        body.pair(ball(h + X(.035, .01, 0), (.075, .145, .145)), 'lead', hb).pair(ring(h + X(.095, .01, 0), (1, 0, 0), .088, .016), 'black', hb).pair(ball(h + X(.095, .01, 0), (.024, .036, .036)), 'steel', hb).pair(limb(h, n, .088, .066), 'black', hb).pair(box(h * .42 + n * .58 + X(.045, 0, 0), (.040, .105, .080), euler(-14 * b), .012), 'lead', hb, .006)
        body.pair(limb(n - X(.075, 0, 0), n + X(.075, 0, 0), .055), 'black', nb).pair(ball(n + X(.082, 0, 0), (.016, .030, .030)), 'brass', nb).pair(limb(n, f, .058, .052), 'black', nb).pair(both(path([n + X(0, -.04, .02), f + X(0, .04, .012)], [.088, .076]), half((0, 0, -1), n + X(0, 0, -.02))), 'lead', nb, .004)
        body.pair(limb(h + X(.060, -.09, -.105 * b), n * .55 + f * .45 + X(.052, 0, -.095 * b), .0175), 'steel', nb).pair(limb(h + X(.060, -.07, -.105 * b), h * .45 + n * .55 + X(.057, 0, -.100 * b), .031), 'black', hb)
        g = X(f[0], .07, f[2] + .02); body.pair(limb(f, g, .060, .074), 'black', fb).pair(ball(f, .066), 'black', fb).pair(both(path([(g[0], .155, g[2] - .01), (g[0], .015, g[2] + .035)], [.088, .128]), half((0, -1, 0), (0, .004, 0))), 'lead', fb).cuts(box((g[0], .05, g[2] + .15), (.010, .07, .07), None, .004), .004).pair(ring((g[0], .118, g[2]), (0, 1, -.2), .105, .011, 1.5), 'black', fb)
    for a, b_, n in ((P['Tail1'] + X(0, .02, .06), P['Tail2'], 'Tail1'), (P['Tail2'], P['Tail3'], 'Tail2')): chain(body, [a, (a + b_) / 2, b_], .034, .0095, 'rust', n)
    t = P['Tail3']; body.add(ball(t - X(0, .06, 0), (.050, .055, .050)), 'rust', 'Tail3'); [body.add(limb(t - X(0, .06, 0) + X(*d) * .045, t - X(0, .06, 0) + X(*d) * .085, .013, .002), 'rust', 'Tail3', .003) for d in ((1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, 0, -1), (0, -1, 0))]
    body.cut(half((0, 1, 0), (0, 0, 0)))
    head = Piece('head', .0058, X(-.52, .58, .46), X(.52, 1.40, 1.30), 14000, blend=.012); head.bones = []; O = P['Head']; Q = euler(14); Y = lambda x, y, z: O + Q @ X(x, y, z)
    for i in range(5): u = i / 4; c = X(0, .985 - .02 * u, .56 + .22 * u); head.add(less(both(ball(c, (.235 - .03 * u, .245 - .04 * u, .3)), box(c, (.3, .3, .038), euler(6), .012)), ball(c, .13)), 'lead' if i % 2 == 0 else 'black', 'Neck' if i < 3 else 'Neck2')
    head.add(box(Y(0, .015, .05), (.125, .125, .145), Q, .030), 'lead', 'Head').add(box(Y(0, -.040, .225), (.092, .082, .115), Q @ euler(4), .026), 'lead', 'Head', .008).add(box(Y(0, .075, .175), (.050, .038, .14), Q @ euler(16), .012), 'black', 'Head').add(box(Y(0, .122, .02), (.155, .030, .085), Q, .012), 'black', 'Head')
    for z in (.10, .30): head.add(both(less(box(Y(0, -.018, z), (.150, .150, .014), Q, .006), box(Y(0, -.018, z), (.085, .080, .05), Q, .006)), box(Y(0, -.03, z), (.134 - .13 * (z - .1), .15, .05), Q, .01)), 'black', 'Head')
    head.cuts(ball(Y(.105, .030, .150), (.034, .026, .040), Q), .004, 'soot').pair(ball(Y(.092, .030, .150), .0185), 'lamp', 'Head').pair(ring(Y(.115, .030, .152), Q @ X(.8, 0, .6), .031, .0075), 'brass', 'Head'); head.cuts(ball(Y(.042, -.030, .345), (.021, .017, .030), Q), .004, 'soot'); head.add(ring(Y(0, -.082, .348), Q @ X(0, .55, 1), .054, .0105), 'brass', 'Head')
    head.cut(box(Y(0, -.098, .27), (.11, .009, .10), Q, .003), .002, 'soot'); head.add(box(Y(0, -.128, .200), (.080, .026, .125), Q @ euler(2), .014), 'black', 'Jaw')
    for i in range(6): head.add(limb(Y(-.060 + .024 * i, -.090, .318), Y(-.060 + .024 * i, -.112, .318), .0085), 'steel', 'Jaw')
    for s in (1, -1):  # horns of poured iron, one sheared
        pts = [Y(.12 * s, .115, .02), Y(.26 * s, .135, .02), Y(.37 * s, .20, .07), Y(.395 * s, .33, .16)]; pts = pts if s > 0 else pts[:3]; head.add(path(pts, [.056, .050, .038, .004] if s > 0 else [.056, .050, .042], 8), 'black', 'Head', .008).add(ring(Y(.165 * s, .118, .02), Q @ X(1, .1, 0), .058, .011, 1.6), 'brass', 'Head')
        if s < 0: head.cut(half((1, -.35, -.3), pts[-1] + X(.004, 0, 0)))
        for a, b_ in ((.05, .04), (.05, -.05), (-.05, .04)): head.add(ball(Y(.128 * s, a, b_ + .05), .013), 'steel', 'Head')
        head.add(plate([(0, -.03), (.10, -.045), (.14, 0), (.09, .035), (0, .03)], Y(.128 * s, .035, -.05), Q @ X(s, -.25, -.3), Q @ X(0, 1, .2), .010, .4), 'leather', 'Head')
    yoke = X(0, 1.225, .60); head.add(path([yoke + X(-.42, -.06, -.02), yoke + X(-.2, .02, 0), yoke, yoke + X(.2, .02, 0), yoke + X(.42, -.06, -.02)], [.042, .052, .046, .052, .042], 8), 'rust', 'Neck'); [chain(head, [yoke + X(.36 * s, -.10, -.0), yoke + X(.375 * s, -.22, .03), yoke + X(.35 * s, -.36, .02)], .030, .0085, 'rust', 'Neck') for s in (1, -1)]
    return [body, head]
