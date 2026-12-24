"""Cántaro de ecos (ASHES-MON-032, 1×1): the acousticians walled jars into the vault so that the chant would carry. This one heard something else, and kept it."""
import matter as M
from anatomy import *
from ulvane_metal import patina as verdigris

X = lambda *v: V(*v); C0 = X(0, .74, 0)
J = dict(Root=(None, (0, 0, 0)), Pelvis=('Root', (0, .74, 0)), Chest=('Pelvis', (0, .80, 0)), Neck=('Chest', (0, .98, 0)), Head=('Neck', (0, 1.06, 0)), WeaponR=('Head', (0, 1.12, .10)), WeaponL=('Head', (0, 1.12, .10)), Hoop1=('Pelvis', (0, .74, 0)), Hoop2=('Pelvis', (0, .74, 0)), Hoop3=('Pelvis', (0, .74, 0)), Shard1=('Pelvis', (.16, .62, .12)), Shard2=('Pelvis', (-.17, .90, .08)), Smoke1=('Head', (0, 1.08, 0)), Smoke2=('Smoke1', (.04, 1.22, .0)), Smoke3=('Smoke2', (-.03, 1.36, .02)), Drip1=('Pelvis', (0, .46, 0)), Drip2=('Drip1', (0, .32, 0)), Drip3=('Drip2', (0, .18, 0)))
BONES = J; PLAN = 'beast'; LEGS = []; NECK = ['Neck']; TAIL = ['Drip1', 'Drip2', 'Drip3']; WINGS = []; LASH = [['Hoop1'], ['Hoop2'], ['Hoop3'], ['Shard1'], ['Shard2'], ['Smoke1', 'Smoke2', 'Smoke3']]; STYLE = dict(step=1.1, lunge=.20, rear=16, sway=1.1, jaw=0, lie=.24, roll=64, hover=.035, hop=False); FACE = (.86, .66); TURN = 28; POSTER = ('cast', .5, -30, 5)
prof = [(.0, .50), (.055, .505), (.085, .53), (.135, .60), (.185, .69), (.205, .78), (.195, .86), (.155, .935), (.105, .975), (.082, 1.00), (.086, 1.035), (.112, 1.065)]; yy, rr = np.array([p[1] for p in prof]), np.array([p[0] for p in prof])
clay = M.stone((.33, .185, .115), (.66, .44, .29)); WAVES = ((.905, .010, 14), (.66, .013, 11))
def figured(P):
    """Black slip: rings of sound spreading from an open mouth, and a frieze of singers."""
    a = np.arctan2(P[:, 0], P[:, 2]); y = P[:, 1]; q = np.hypot(np.arctan2(np.sin(a), np.cos(a)) * .19, y - .79); w = step(.0040, .0018, np.abs((q % .024) - .012)) * step(.155, .13, q) * (q > .030); m = step(.027, .023, np.hypot(np.arctan2(np.sin(a), np.cos(a)) * .19 * .85, y - .79)); lines = sum(step(.0042, .0022, np.abs(y - h)) for h in (.935, .925, .615, .604, .565)); u = ((a + np.pi) / (2 * np.pi) * 18) % 1 - .5; back = np.abs(np.arctan2(np.sin(a), np.cos(a))) > .95; man = np.maximum(step(.017, .013, np.hypot(u * .062, y - .835)), step(.0, .006, (.815 - y)) * step(.0, .006, y - .70) * step(.30, .24, np.abs(u) * (1.3 - (y - .70) * 3.4))); return np.clip(w + m + lines + man * back, 0, 1)
def pot(s): a = clay.paint(s); f = figured(s.P); wear = step(.25, .6, fbm(s.P, .05, 4, 5)); br = step(.35, .8, s.edge); rgb = M.mix(a[0], M.C(.035, .028, .030), .9 * f * (1 - .7 * wear)); rgb = M.mix(rgb, M.C(.72, .50, .34), .6 * br); d = np.linalg.norm(s.P - X(.03, .80, .16), axis=1); g = step(.16, .03, d) * np.clip(s.cav, 0, 1); return rgb, .62 - .3 * f * (1 - wear), 0, g[:, None] * M.C(.45, .18, .80)
def mist(s): n = fbm(s.P, (.04), 4, 4) + .5 * noise(s.P, (.012, .07, .012), 9); t = np.clip(.42 + .55 * n + .45 * s.edge - .5 * s.cav, 0, 1); near = step(.52, .10, np.abs(s.P[:, 1] - .80)); face = step(.10, .05, np.linalg.norm((s.P - np.array([.015, 1.245, .05])) * (1, .7, 1), axis=1)); t = np.clip(t + .42 * face, 0, 1); return M.mix(M.C(.030, .018, .048), M.C(.44, .38, .54), t), .95, 0., ((.05 + .24 * t) * (.45 + .55 * near))[:, None] * M.C(.42, .19, .80)
MATS = dict(clay=M.Matter(pot, lambda P: clay.relief(P) * .6 + .0012 * np.sin(P[:, 1] * 380) - .0010 * figured(P)), inner=M.Matter(lambda s: (M.mix(M.C(.05, .025, .05), M.C(.22, .11, .10), np.clip(.4 + .5 * noise(s.P, .03, 3), 0, 1)), .95, 0., step(.92, .60, s.P[:, 1])[:, None] * M.C(.30, .12, .55) * .5)), bronze=verdigris((.40, .28, .13), (.86, .68, .38), lambda P: .0012 * noise(P, .02, 3)), smoke=M.Matter(mist, lambda P: .0040 * noise(P, (.03, .08, .03), 7) * step(.05, .10, np.linalg.norm((P - np.array([.015, 1.245, .03], P.dtype)) * (1, .7, 1), axis=1))), heart=M.glow((.62, .30, 1.), 1.), mend=M.metal((.52, .38, .14), (.94, .78, .42), (.10, .07, .03), .28))


def pieces():
    rng = np.random.default_rng(32); body = Piece('cantaro', .0036, (-.26, .47, -.26), (.26, 1.10, .26), 15000, blend=.006)
    def pot_(g, t):
        def f(x, y, z): q = np.sqrt(x * x + z * z); R = np.interp(y, yy, rr).astype(F) + F(g); d = np.abs(q - R + F(t)) - F(t); return np.maximum(np.maximum(np.where(y < .52, q - R, d), F(.50) - y), y - F(1.066)) * F(.72)
        return Prim((-.25, .50, -.25), (.25, 1.066, .25), f)
    body.add(pot_(0, .0085), 'clay', 'Pelvis').add(ring((0, 1.062, 0), (0, 1, 0), .104, .0125), 'clay', 'Pelvis', .004).add(ring((0, .508, 0), (0, 1, 0), .070, .014), 'clay', 'Pelvis', .006)
    body.add(path([(.110, 1.035, 0), (.205, 1.04, .0), (.238, .97, .0), (.192, .885, .0)], [.0165, .0155, .0155, .019], 7, ((0, 0, 1), 1.25)), 'clay', 'Pelvis', .012).add(path([(-.110, 1.035, 0), (-.175, 1.050, .0), (-.205, 1.032, .0)], [.0165, .0155, .014], 6, ((0, 0, 1), 1.25)), 'clay', 'Pelvis', .012)
    hole = both(union(ball((.03, .80, .19), (.085, .100, .09)), ball((.085, .74, .16), (.055, .060, .08)), k=.0), box((.04, .78, .2), (.10, .105, .12), euler(0, 0, 24), .0)); body.cut(hole, .0, 'inner'); body.cut(half(-unit(X(.2, 1, .8)), X(.03, 1.040, .100)), .0, 'inner')
    pts = lambda s_: [X(np.sin(a) * np.interp(y, yy, rr), y, np.cos(a) * np.interp(y, yy, rr)) for a, y in s_]
    for line in (((-.28, .87), (-.62, .92), (-.80, .88), (-1.15, .96)), ((-.22, .72), (-.55, .66), (-.70, .70), (-1.2, .62), (-1.5, .54)), ((.85, .75), (1.25, .80), (1.45, .72), (2.1, .76)), ((.60, .66), (.80, .58), (1.3, .52)), ((2.5, .94), (2.7, .82), (3.2, .78), (3.0, .64))): body.add(path(pts(line), [.0045] * len(line), 7), 'mend', 'Pelvis', .001)  # mended with gold, once
    body.add(ball((0, .72, 0), (.120, .125, .120)), 'smoke', 'Pelvis').add(ball((.02, .79, .075), (.036, .044, .034)), 'heart', 'Pelvis')
    sh = Piece('cascos', .0032, (-.34, .46, -.10), (.36, 1.08, .36), 4200, blend=.002); sh.least = 60
    def chip(c, a, bone, cut, tilt):  # what broke off still keeps its place
        y0, o = c[1], X(np.sin(a), 0, np.cos(a)); R = euler(*tilt); q = X(np.sin(a) * np.interp(y0, yy, rr), y0, np.cos(a) * np.interp(y0, yy, rr)); part = pot_(0, .0085); f = lambda x, y, z: (lambda P: part(P[..., 0], P[..., 1], P[..., 2]))(((np.stack(np.broadcast_arrays(x, y, z), -1) - c) @ R + q).astype(F)); body_ = Prim(V(*c) - cut * 1.6, V(*c) + cut * 1.6, f); sh.add(both(body_, box(c, (cut, cut * .8, cut * 1.2), euler(tilt[0] + 20, np.degrees(a), tilt[2] + 35), .0)), 'clay', bone)
    chip(X(.215, .70, .235), .62, 'Shard1', .050, (10, 14, -20)); chip(X(-.04, .885, .285), -.05, 'Shard2', .042, (-24, -10, 16)); chip(X(.165, 1.02, .215), .75, 'Shard1', .034, (20, 30, 10)); chip(X(-.215, .60, .205), -.8, 'Shard2', .038, (8, -20, 26))
    hoops = Piece('aros', .0042, (-.42, .36, -.42), (.42, 1.14, .42), 16000, blend=.003)
    for i, (R, n, r, bn) in enumerate(((.340, euler(16, 0, 10) @ X(0, 1, 0), .0145, 'Hoop1'), (.305, euler(-24, 20, -34) @ X(0, 1, 0), .0120, 'Hoop2'), (.375, euler(4, 40, 58) @ X(0, 1, 0), .0105, 'Hoop3'))):
        n = unit(n); u = unit(np.cross(n, (.2, .1, 1))); w = np.cross(n, u); hoops.add(ring(C0, n, R, r, 1.7), 'bronze', bn); [hoops.add(ring(C0 + n * r * 1.5 * s, n, R + r * .35, r * .36), 'bronze', bn, .001) for s in (1, -1)]
        for j in range((10, 8, 12)[i]): a = j * 2 * np.pi / (10, 8, 12)[i]; d = u * np.cos(a) + w * np.sin(a); hoops.add(ball(C0 + d * (R + r * .9), r * .62), 'bronze', bn, .002); j % 2 == 0 and hoops.add(gem(C0 + d * (R + r * 1.1), d, r * .7, r * 2.4, r, 4, .3), 'bronze', bn, .002)
    # the voice: whoever sang last, still holding on to the rim
    sm = Piece('humo', .0040, (-.30, .03, -.28), (.30, 1.72, .30), 17000, blend=.030); sm.least = 60; P0 = lambda n: V(*J[n][1])
    sm.add(path([(0, .96, -.01), (.01, 1.06, -.005), (.02, 1.15, .0), (.015, 1.22, .005)], [.066, .046, .034, .044], 7), 'smoke', None, .02).add(ball((.015, 1.268, .008), (.056, .070, .062)), 'smoke', None, .02).add(ball((.015, 1.205, .026), (.036, .062, .040)), 'smoke', None, .02).add(path([(.015, 1.282, .062), (.015, 1.250, .082), (.015, 1.238, .070)], [.010, .011, .008], 5), 'smoke', None, .008)
    for s in (1, -1):
        sm.add(path([(.015 + .006 * s, 1.290, .066), (.015 + .032 * s, 1.300, .056), (.015 + .054 * s, 1.284, .026)], [.007, .009, .004], 6), 'smoke', None, .008).add(ball((.015 + .036 * s, 1.238, .044), (.015, .012, .016)), 'smoke', None, .010).cut(ball((.015 + .025 * s, 1.270, .068), (.0165, .0125, .026), euler(0, 0, -14 * s)), .004, 'inner').cut(ball((.015 + .050 * s, 1.200, .045), (.014, .036, .026)), .012)
        a0 = .62 * s  # four long fingers over the rim
        for m in range(4): a = a0 + .20 * m * s; o = X(np.sin(a), 0, np.cos(a)); L_ = (.060, .082, .078, .056)[m]; sm.add(path([X(.02, 1.13, 0) + o * .035, X(0, 1.105, 0) + o * .085, X(0, 1.088, 0) + o * .122, X(0, 1.052, 0) + o * .134, X(0, 1.052 - L_, 0) + o * (.140 + .02 * (m % 2))], [.014, .0110, .0105, .0085, .0020], 6), 'smoke', None, .006)
    sm.cut(ball((.015, 1.182, .062), (.0165, .036, .034)), .005, 'inner').add(ball((.015, 1.180, .036), (.012, .026, .010)), 'heart'); [sm.add(ball((.015 + .025 * s, 1.270, .048), (.0105, .0075, .008)), 'heart') for s in (1, -1)]
    for i in range(15):  # hair and breath, going up
        a = i * 2.4; r0 = .050 * (1 if i % 3 else .7); q0 = X(.015 + np.sin(a) * r0, 1.275 + .022 * np.cos(i), -.012 + np.cos(a) * r0 * .8 - .012); h = rng.uniform(.18, .40); w_ = rng.uniform(.018, .050); ph = rng.uniform(0, 6)
        sm.add(path([q0 + X(np.sin(ph + u * 5.5) * w_ * u + np.sin(a) * .05 * u * (1 - u), h * u, np.cos(ph + u * 4.5) * w_ * u - .06 * u * (1 - u)) for u in np.linspace(0, 1, 7)], np.linspace(.0125, .0016, 7) * rng.uniform(.8, 1.2), 5), 'smoke', None, .006)
    for i in range(11):  # and what drips from the foot, going down
        a = i * 2.4 + 1; q0 = X(np.sin(a) * .036, .53, np.cos(a) * .036); h = rng.uniform(.20, .46); w_ = rng.uniform(.014, .040); ph = rng.uniform(0, 6)
        sm.add(path([q0 + X(np.sin(ph + u * 6) * w_ * u ** .7 - np.sin(a) * .02 * u, -h * u, np.cos(ph + u * 5) * w_ * u ** .7) for u in np.linspace(0, 1, 7)], np.linspace(.0170, .0016, 7) * rng.uniform(.8, 1.2), 5), 'smoke', None, .008)
    sm.bones = [(ball(P0(n) + X(0, dy, 0), .05), n) for n, dy in (('Head', .0), ('Smoke1', .14), ('Smoke2', .10), ('Smoke3', .14), ('Drip1', .02), ('Drip2', .0), ('Drip3', -.04))]
    return [body, sh, hoops, sm]
