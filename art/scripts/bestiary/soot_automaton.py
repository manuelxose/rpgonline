"""Autómata de Hollín (El Pacto del Crisol): the stoker that does not tire. They built it to replace a man. They put the man inside, to teach it."""
import matter as M
from kiln import *
from bell_golem import strut, along

BONES, J = frame(1.90, .175, .430, 1.44, (.565, .605, .605), .215, .235, .70, (.98, .02), (.60, .13)); PLAN = 'biped'; STYLE = dict(stance='claws', stoop=5, crouch=.0, wide=1.25, step=1.35, sway=1.5, stiff=.6, jaw=0, lie=.34); FACE = (1.42, .95); TURN = 24; POSTER = ('heavy', .40, -30, 1)
C = X(0, 0, -.02); PROF = [(.76, .15), (.79, .225), (.89, .285), (1.04, .318), (1.22, .325), (1.35, .298), (1.44, .225), (1.47, .13)]; rad = lambda y: float(np.interp(y, *zip(*PROF))); DOOR = X(0, 1.035, .30)
hearth = lambda P: np.clip(1.2 - np.linalg.norm((P - DOOR) / (.20, .20, .30), axis=1), 0, 1)
iron_ = sooty(M.iron(.26, (.135, .130, .132), 1.5), .55, .40)
def cooked(s): a = iron_.paint(s); h = hearth(s.P) * np.clip(.10 + 1.2 * s.cav, 0, 1); return a[0], a[1], a[2], (h * .7)[:, None] * EMBER
MATS = dict(iron=M.Matter(cooked, iron_.relief, iron_.micro), dark=sooty(M.iron(.18, (.080, .078, .082), 1.1), .45, .25), rust=sooty(M.iron(.80, (.17, .15, .14), 1.4), .5, .2), steel=M.iron(.06, (.40, .40, .41), .4), copper=M.metal((.40, .205, .11), (.84, .50, .30), (.07, .115, .09), .38), plate=glaze((.38, .34, .28), (.70, .645, .54), size=.062, seed=3, soot=.95), hide=M.leather((.115, .070, .048), (.34, .225, .15)), wood=M.wood((.115, .080, .055), (.33, .245, .165)), coal=M.slag((.04, .036, .036), (.26, .24, .23), (1., .42, .07), .05, 1.15), fire=M.glow((1., .48, .12), 1.15), dim=M.glow((1., .62, .26), .55), dial=glaze((.66, .61, .50), (.88, .83, .71), size=.05, soot=.35), red=M.flat((.50, .05, .035), .6), void=M.flat((.010, .009, .009), .95))


def pieces():
    rng = np.random.default_rng(31); at = lambda a, y, o=0.: C + X(np.sin(a) * (rad(y) + o), y, np.cos(a) * (rad(y) + o))
    bo = Piece('caldera', .0048, (-.42, .66, -.44), (.42, 1.62, .44), 15000, blend=.01); bo.add(lathe(C, PROF), 'iron', 'Chest')
    for y, w in ((.83, .011), (.985, .012), (1.285, .012), (1.405, .010)): bo.add(ring(C + X(0, y, 0), (0, 1, 0), rad(y) + .004, w, 1.7), 'dark', 'Chest', .002); rivets(bo, [at(a, y, .013) for a in np.arange(18) * np.pi / 9 + .17], .0088, 'steel', 'Chest')
    for a in (-1.15, 1.15, np.pi): rivets(bo, [at(a + e, y, .001) for y in np.linspace(1.02, 1.25, 6) for e in (-.055, .055)], .0066, 'iron', 'Chest'); bo.cut(path([at(a, y, .001) for y in np.linspace(.99, 1.28, 6)], .0032, 3), .001)
    # the mouth it is fed through
    arch = lambda w, lo, hi: [(-w, lo), (w, lo), (w, hi)] + [(w * np.cos(t), hi + w * np.sin(t)) for t in np.linspace(.3, np.pi - .3, 7)] + [(-w, hi)]
    zf = at(0, 1.03)[2]; o = X(0, 1.02, zf); bo.add(plate(arch(.128, -.098, .030), o - X(0, 0, .010), (1, 0, 0), (0, 1, 0), .052, .2), 'dark', 'Chest', .006).cut(plate(arch(.094, -.070, .030), o, (1, 0, 0), (0, 1, 0), .22, .05), .001, 'void').add(ball(o - X(0, .004, .085), (.094, .098, .030)), 'fire', 'Chest')
    for i in range(13): bo.add(gem(o + X(rng.uniform(-.076, .076), -.062 + .016 * (i % 3), -.030 - .020 * (i % 2)), rng.normal(size=3), .023, .022, .022, 5, .4, i), 'coal', 'Chest')
    for x in (-.060, -.020, .020, .060): bo.add(limb(o + X(x, -.085, .010), o + X(x, .118 - 9 * x * x, .010), .0075), 'steel', 'Chest', .001)
    bo.add(strut(o + X(-.105, .006, .016), o + X(.105, .006, .016), .009, .009, .006, .006, r=.003), 'steel', 'Chest', .001); rivets(bo, [o + X(x * .111, y, .018) for x in (-1, 1) for y in (-.080, -.030, .025)], .0092, 'steel', 'Chest')
    for y in (-.055, .045): bo.add(limb(o + X(.128, y - .018, .008), o + X(.128, y + .018, .008), .0125), 'steel', 'Chest', .001)
    # how hot it is: a dial, for whoever has to stand in front
    g = at(0, 1.268, .012) + X(0, 0, -.004); n = unit(X(0, .46, 1)); u = X(1, 0, 0); w = np.cross(n, u); bo.add(disc(g - n * .08, g + n * .010, .066), 'copper', 'Chest', .003).cut(disc(g + n * .004, g + n * .03, .055), .001).add(disc(g, g + n * .0055, .054), 'dial', 'Chest').add(ring(g + n * .010, n, .060, .0070, 1.3), 'copper', 'Chest', .001)
    for i in range(9): a = np.radians(-120 + 30 * i); d = u * np.sin(a) + w * np.cos(a); bo.add(limb(g + n * .0062 + d * .036, g + n * .0062 + d * .047, .0024), 'red' if i > 6 else 'void', 'Chest')
    a = np.radians(62); d = u * np.sin(a) + w * np.cos(a); bo.add(limb(g + n * .0085 - d * .012, g + n * .0085 + d * .044, .0042, .0014), 'void', 'Chest').add(ball(g + n * .009, .0072), 'copper', 'Chest')
    for s, y in ((-1, 1.268),): bo.add(path([g + X(.062 * s, 0, -.010), g + X(.120 * s, -.012, -.004), at(.62 * s, 1.17, .016), at(.72 * s, 1.03, .018), at(.74 * s, .90, .010)], .0115, 7), 'copper', 'Chest', .002)
    # the hood they looked in through, sunk between the shoulders
    H = J['Head'] + X(0, .040, .050); hd = Piece('capirote', .0036, H - (.22, .20, .24), H + (.22, .24, .22), 8500, 'Head', blend=.004); hull = union(ball(H + X(0, .015, -.020), (.108, .128, .122)), ball(H + X(0, -.055, .010), (.098, .080, .104)), k=.03)
    hd.add(less(hull, grow(hull, -.013)), 'iron').add(both(grow(hull, -.030), box(H, (.2, .2, .2))), 'void'); f_ = lambda x, y: hd.fall(H + X(x, y, .3), (0, 0, -1))
    hd.add(path([f_(0, y) for y in (.120, .085, .045, .012)], [.010, .013, .0135, .012], 5), 'dark', None, .005).add(path([f_(x, .036 - .9 * x * x * 4) + X(0, 0, .002) for x in np.linspace(-.086, .086, 7)], [.010, .014, .0155, .016, .0155, .014, .010], 5), 'dark', None, .004)
    slit = H + X(0, .010, .09); hd.cut(box(slit, (.064, .0105, .07), None, .003), .001, 'void'); [hd.add(ball(H + X(.032 * s, .010, .066), (.0125, .0080, .010)), 'dim' if s > 0 else 'dark') for s in (1, -1)]
    for x in (-.050, -.030, -.010, .010, .030, .050): hd.cut(box(H + X(x, -.052 - .10 * abs(x), .10), (.0046, .030 - .16 * abs(x), .07), None, .002), .001, 'void')
    for s in (1, -1): hd.add(disc(H + X(.096 * s, .005, -.010), H + X(.122 * s, .005, -.010), .034), 'dark', None, .003).add(ball(H + X(.124 * s, .005, -.010), .015), 'steel', None, .002)
    hd.add(limb(H + X(0, .125, -.04), H + X(0, .165, -.055), .012), 'dark', None, .004).add(ring(H + X(0, .185, -.062), (1, 0, 0), .021, .0065), 'steel')
    co = Piece('collar', .0044, (-.30, 1.30, -.30), (.30, 1.66, .30), 4200, 'Chest', blend=.004); co.add(lathe((0, 0, .015), [(1.415, .222), (1.455, .205), (1.500, .190), (1.545, .196)], .014), 'dark').add(ring((0, 1.545, .015), (0, 1, 0), .196, .0100, 1.3), 'steel', None, .001); co.cut(both(ball((0, 1.60, .22), (.13, .095, .12)), box((0, 1.6, .2), (.3, .3, .3))), .004); rivets(co, [X(np.sin(a) * .214, 1.468, .015 + np.cos(a) * .214) for a in np.arange(12) * np.pi / 6 + .26], .0090, 'steel', 'Chest')
    # stacks, one whole and one snapped, and the shovel nobody took off its back
    st = Piece('chimeneas', .0048, (-.48, .74, -.62), (.52, 2.06, -.06), 11000, 'Chest', blend=.004)
    for (x, y0, L, r, tilt) in ((-.150, 1.30, .66, .050, (-.10, 1, -.24)), (.125, 1.30, .27, .044, (.10, 1, -.26))):
        a = X(x, y0, -.225); d = unit(X(*tilt)); e = a + d * L; st.add(path([a + X(0, -.10, .13), a - d * .02, a + d * .08], r, 5), 'dark').add(limb(a, e, r, r * 1.02), 'iron'); [st.add(ring(a + d * L * t, d, r, .0085, 1.6), 'copper' if t == .5 else 'dark', None, .002) for t in (.12, .5, .88) if t * L < L - .02]
        if x < 0: st.add(limb(e, e + d * .055, r * 1.02, r * 1.42), 'iron', None, .003).add(ring(e + d * .055, d, r * 1.36, .0080, 1.3), 'dark'); e = e + d * .055
        else: st.cut(union(*[ball(e + X(np.sin(i * 2.1) * .036, -.012 + .022 * (i % 2), np.cos(i * 2.1) * .036), .030) for i in range(4)]), .003)
        st.cut(limb(e - d * .16, e + d * .10, r * .74, r * 1.08), .001, 'void').add(ball(e - d * .080, r * .60), 'fire')
    st.least = 700; p0, p1 = X(-.225, .82, -.355), X(.300, 1.50, -.385); d = unit(p1 - p0); st.add(limb(p0, p1, .0145), 'wood').add(limb(p0 - unit(X(d[1], -d[0], 0)) * .050, p0 + unit(X(d[1], -d[0], 0)) * .050, .0135), 'wood', None, .004); v_ = unit(X(d[1], -d[0], 0)); b_ = p1 + d * .02; st.add(plate([(-.030, -.02), (-.095, .035), (-.100, .215), (-.060, .262), (.060, .262), (.100, .215), (.095, .035), (.030, -.02)], b_, v_, d, .013, .3, .25), 'rust').add(limb(p1 - d * .10, p1 + d * .10, .021, .013), 'rust', None, .006)
    for t in (.22, .72): c = p0 * (1 - t) + p1 * t; st.add(path([c + X(-.030, 0, .012), c + X(0, 0, -.022), c + X(.030, 0, .012), c + X(.02, 0, .12)], .0105, 5), 'hide', None, .001)
    # bellows for lungs, one to a side
    be = Piece('fuelles', .0044, (-.50, .72, -.28), (.50, 1.28, .22), 10500, blend=.002); n = 7
    for s in (1, -1):
        for i in range(n): y = .860 + .043 * i; fat = 1 + .10 * np.sin(np.pi * i / (n - 1)); be.add(ball((.332 * s, y, -.045), (.092 * fat, .0265, .128 * fat)), 'hide', 'Spine' if i < 3 else 'Chest', .003)
        for y, bn in ((.822, 'Spine'), (1.156, 'Chest')): be.add(box((.332 * s, y, -.045), (.092, .0150, .132), None, .008), 'wood', bn).add(box((.332 * s, y, -.045), (.095, .0080, .020), None, .003), 'dark', bn, .001); rivets(be, [X(.426 * s, y, -.045 + z) for z in (-.09, .09)], .0085, 'steel', bn)
        be.add(path([(.30 * s, 1.170, -.045), (.335 * s, 1.215, -.03), (.300 * s, 1.250, .02), (.255 * s, 1.250, .06)], .020, 6), 'copper', 'Chest', .003)
    # shoulders that do not match: a boiler end on the right, three courses of tile on the left
    sh = Piece('hombros', .0046, (-.74, 1.02, -.28), (.72, 1.66, .28), 12500, blend=.004); A = J['ArmR'] + X(.015, .030, 0); ax = euler(0, 0, 24); e_ = ball(A, (.205, .165, .195), ax); op = half((.40, -1, 0), A - X(0, .035, 0)); sh.add(both(less(e_, grow(e_, -.015)), op), 'iron', 'ArmR'); sh.add(both(both(grow(e_, .005), less(box(A, (.4, .4, .4)), grow(e_, -.018))), box(A - X(0, .035, 0) + unit(X(-.40, 1, 0)) * .012, (.4, .013, .4), euler(0, 0, 21.8), .002)), 'dark', 'ArmR')
    rivets(sh, [A + ax @ (unit(X(np.sin(t), .02, np.cos(t))) * (.207, .167, .197)) for t in np.arange(11) * 2 * np.pi / 11], .0105, 'steel', 'ArmR'); [sh.cut(box(A + ax @ X(x, .10, .125), (.0085, .050, .06), ax @ euler(-38), .003), .001, 'void') for x in (-.055, -.018, .019, .056)]; e2 = ball(A - X(.030, .075, 0), (.170, .110, .165), ax); sh.add(both(less(e2, grow(e2, -.013)), half((.40, -1, 0), A - X(.02, .100, 0))), 'rust', 'ArmR')
    A = J['ArmL'] + X(-.01, .015, 0)
    for i, (r, y) in enumerate(((.150, .040), (.143, -.028), (.134, -.094))): c = A + X(.012 * i, y, 0); ax = euler(0, 0, -24); e_ = ball(c, (r, r * .60, r), ax); sh.add(both(less(e_, grow(e_, -.0135)), split(both(box(A, (.4, .4, .4)), half((-.42, -1, 0), A + X(-.02, y - .010, 0))), 8, .5 * (i % 2), .0032, (c[0], c[2]), .088)), 'plate', 'ArmL').add(both(less(grow(e_, -.0145), grow(e_, -.021)), half((-.42, -1, 0), A + X(-.02, y - .006, 0))), 'dark', 'ArmL'); rivets(sh, [c + ax @ X(np.sin(t) * r * .99, .014, np.cos(t) * r * .99) for t in np.arange(8) * np.pi / 4 + .39 * (i % 2 == 0)], .0088, 'copper', 'ArmL')
    # arms: a piston to strike with and a grab to feed with
    ar = Piece('brazos', .0048, (-.80, .30, -.26), (.80, 1.54, .42), 17000, blend=.004)
    for s, q in ((1, 'L'), (-1, 'R')):
        A, E, Ha, W = (J[n + q] for n in ('Arm', 'Forearm', 'Hand', 'Weapon')); d = unit(Ha - E); big = 1.18 if s < 0 else 1.; ar.add(ball(A, .078 * big), 'dark', 'Arm' + q).add(limb(X(.24 * s, 1.34, -.01), A, .056), 'dark', 'Clavicle' + q, .006).add(limb(A, E, .058 * big, .050 * big), 'iron', 'Arm' + q); [ar.add(ring(A * (1 - t) + E * t, E - A, .056 * big, .0095, 1.5), 'dark', 'Arm' + q, .002) for t in (.52, .80)]
        ar.add(disc(E - X(.076 * big, 0, 0), E + X(.076 * big, 0, 0), .062 * big), 'dark', 'Forearm' + q, .003).add(disc(E - X(.088 * big, 0, 0), E + X(.088 * big, 0, 0), .030), 'copper', 'Forearm' + q, .002)
        if s < 0:
            a0, a1 = E + d * .055, E + d * .265; ar.add(disc(a0, a1, .102), 'iron', 'Forearm' + q, .004); [ar.add(ring(p, d, .102, .0125, 1.5), 'dark', 'Forearm' + q, .002) for p in (a0 + d * .012, a1 - d * .012)]; rivets(ar, [a1 - d * .012 + along(a0, a1) @ X(np.sin(t) * .113, 0, np.cos(t) * .113) for t in np.arange(8) * np.pi / 4], .0095, 'steel', 'Forearm' + q)
            U = along(a0, a1); [ar.add(limb(a0 + U @ X(np.sin(t) * .118, .02, np.cos(t) * .118), Ha + U @ X(np.sin(t) * .062, -.01, np.cos(t) * .062), .0125), 'steel', 'Forearm' + q) for t in (.7, 2.4, 4.6)]
            ar.add(limb(a1, Ha + d * .05, .046), 'steel', 'Forearm' + q); U = along(Ha, W); K = W + unit(W - Ha) * .010; ar.add(disc(Ha + d * .015, Ha + d * .055, .074), 'dark', 'Hand' + q, .003).add(rock(K, (.108, .082, .104), U, 7, 5, .014), 'iron', 'Hand' + q, .004); [ar.add(rock(K + U @ X(-.081 + .054 * i, .074, .020), (.0245, .044, .070), U, 20 + i, 3, .008), 'dark', 'Hand' + q, .002) for i in range(4)]; ar.add(rock(K + U @ X(.104, .02, .045), (.026, .050, .036), U @ euler(0, 0, 18), 3, 3, .008), 'dark', 'Hand' + q, .003)
            # the pressure hose changes from arm to forearm on the pin of the elbow, the one place that never moves
            up = unit(E - A); o0 = unit(X(-1, 0, 0) - up * -up[0]); o1 = unit(X(-1, 0, 0) - d * -d[0]); h0, hp, h1 = A * .58 + E * .42 + o0 * .060, E + X(-.128, 0, 0), a0 + d * .070 + o1 * .100
            ar.add(disc(h0 - o0 * .03, h0 + o0 * .012, .034), 'dark', 'Arm' + q, .002).add(path([h0, h0 + o0 * .055 + up * .010, hp - up * .055 + o0 * .045, hp], .0175, 7), 'hide', 'Arm' + q, .002).add(ball(hp, .030), 'copper', 'Forearm' + q, .002).add(limb(E, hp, .022), 'copper', 'Forearm' + q)
            ar.add(path([hp, hp + d * .050 + o1 * .045, h1 + o1 * .040 - d * .010, h1], .0175, 7), 'hide', 'Forearm' + q, .002).add(disc(h1 - o1 * .02, h1 + o1 * .014, .032), 'dark', 'Forearm' + q, .002)
        else:
            c = E * .5 + Ha * .5; ar.add(limb(E, Ha, .040), 'dark', 'Forearm' + q); sl = path([E + d * .045, E + d * .16, Ha - d * .035], [.070, .080, .060], 6); [ar.add(both(both(sl, half(-d, E + d * (.050 + .100 * i))), half(d, E + d * (.143 + .100 * i))), 'plate', 'Forearm' + q, .001) for i in range(3)]; ar.add(disc(Ha - d * .035, Ha + d * .030, .062), 'dark', 'Hand' + q, .003).add(ball(Ha + d * .035, .056), 'iron', 'Hand' + q, .006)
            U = along(Ha, W)
            for t in (.0, 2.2, 4.1): o_ = U @ X(np.sin(t), 0, np.cos(t)); k0, k1, k2, k3 = Ha + d * .045 + o_ * .040, Ha + d * .095 + o_ * .092, Ha + d * .165 + o_ * .082, Ha + d * .225 + o_ * .022; side = unit(np.cross(d, o_)); ar.add(strut(k0, k1, .020, .021, .018, .018, side, .005), 'iron', 'Hand' + q).add(strut(k1, k2, .020, .018, .018, .016, side, .005), 'dark', 'Hand' + q).add(strut(k2, k3, .018, .006, .016, .007, side, .003), 'steel', 'Hand' + q); [ar.add(limb(p - side * .026, p + side * .026, .0190), 'copper', 'Hand' + q, .001) for p in (k1, k2)]
    # legs of cast iron
    lg = Piece('piernas', .0050, (-.42, -.01, -.30), (.42, .92, .40), 13000, blend=.005); lg.add(strut((-.20, .72, -.02), (.20, .72, -.02), .058, .058, .085, .085, r=.012), 'dark', 'Pelvis').add(disc((0, .70, -.02), (0, .80, -.02), .130), 'iron', 'Pelvis', .006); rivets(lg, [X(x, .72, .068) for x in (-.15, -.05, .05, .15)], .0100, 'steel', 'Pelvis')
    for s, q in ((1, 'L'), (-1, 'R')):
        T, K, Fo, To = (J[n + q] for n in ('Thigh', 'Shin', 'Foot', 'Toes')); lg.add(ball(T, .088), 'dark', 'Thigh' + q).add(limb(T, K, .074, .062), 'iron', 'Thigh' + q); cu = path([T + X(.010 * s, -.03, .010), (T + K) / 2 + X(.006 * s, 0, .016), K + X(0, .070, .012)], [.098, .100, .086], 5); lg.add(both(less(cu, grow(cu, -.014)), split(both(box((T + K) / 2, (.2, .105, .2)), half((-.75 * s, 0, -1), T + X(0, 0, .010))), 9, .3, .0030, (T[0], T[2]))), 'plate', 'Thigh' + q, .001)
        lg.add(disc(K - X(.084, 0, 0), K + X(.084, 0, 0), .066), 'dark', 'Shin' + q, .003).add(disc(K - X(.098, 0, 0), K + X(.098, 0, 0), .031), 'copper', 'Shin' + q, .002).add(lathe((Fo[0], 0, (K[2] + Fo[2]) / 2), [(.075, .100), (.10, .112), (.16, .098), (.27, .086), (.345, .072)]), 'iron', 'Shin' + q, .004); [lg.add(ring((Fo[0], y, (K[2] + Fo[2]) / 2), (0, 1, 0), r, .0110, 1.6), 'dark', 'Shin' + q, .002) for y, r in ((.115, .112), (.285, .086))]
        R = euler(0, 7 * s); c = X(Fo[0], .040, Fo[2] + .020); lg.add(rock(c, (.110, .040, .130), R, 5 + (s > 0), 4, .014), 'dark', 'Foot' + q, .006); [lg.add(rock(c + R @ X(.068 * i, -.004, .165), (.031, .034, .060), R @ euler(7, 9 * i), 11 + i, 3, .010), 'iron', 'Toes' + q, .003) for i in (-1, 0, 1)]
    lg.cut(half((0, 1, 0), (0, 0, 0)))
    return [bo, hd, co, st, be, sh, ar, lg]
