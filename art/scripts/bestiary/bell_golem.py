"""Gólem de Campana (REF-27, 1×2): the great bell of Vallegrís, taken down, given legs by the smiths of the Hollow. It has no voice of its own: every blow it takes is the hour striking.

Its head is the headstock the bell hung from, its halo the wheel that rang it, its arms the hoisting chains, and its fist the clapper.
"""
import matter as M
from anatomy import *

m_ = lambda d: {**d, **{k[:-1] + 'R': ((p[:-1] + 'R' if p.endswith('L') else p), (-a[0], a[1], a[2])) for k, (p, a) in d.items() if k.endswith('L')}}
J = m_(dict(Root=(None, (0, 0, 0)), Pelvis=('Root', (0, .70, -.02)), Spine=('Pelvis', (0, .78, -.02)), Chest=('Spine', (0, .96, -.01)), Neck=('Chest', (0, 1.32, .0)), Head=('Neck', (0, 1.36, .0)), Jaw=('Head', (0, 1.36, .06)), ClavicleL=('Chest', (.12, 1.24, 0)), ArmL=('ClavicleL', (.335, 1.22, .0)), ForearmL=('ArmL', (.47, .90, .02)), HandL=('ForearmL', (.49, .58, .09)), WeaponL=('HandL', (.49, .47, .12)), ThighL=('Pelvis', (.150, .68, -.02)), ShinL=('ThighL', (.200, .385, .035)), FootL=('ShinL', (.210, .09, -.045)), ToesL=('FootL', (.215, .035, .11)), Skirt=('Pelvis', (0, .70, -.02)), Cape=('Chest', (0, 1.2, -.24)), Hem=('Cape', (0, .8, -.28))))
BONES = J; J = {k: V(*a) for k, (p, a) in BONES.items()}; PLAN = 'biped'; STYLE = dict(stance='claws', stoop=4, crouch=.0, wide=1.35, step=1.25, sway=1.7, jaw=0, lie=.32); FACE = (1.40, .95); TURN = 22; POSTER = ('roar', .55, -28, 2)
TOP, LIP = 1.30, .70; H_ = TOP - LIP; Y = lambda t: TOP - t * H_
prof = lambda t: np.interp(t, [0, .04, .10, .20, .45, .70, .86, .95, 1.], [.12, .205, .243, .262, .270, .288, .322, .362, .372])
MOULD = (.10, .13, .31, .335, .78, .805, .825)
def rings_(P):
    """Mouldings and a band of letters cast round the bell."""
    y = P[:, 1]; a = np.arctan2(P[:, 0], P[:, 2] + .01); t = 0
    for h in MOULD: t = np.maximum(t, step(.0065, .0035, np.abs(y - Y(h))))
    u = a / (2 * np.pi) * 32; c = np.floor(u); x = u - c - .5; v = (y - Y(.222)) / .032; g = np.sin(c * 12.9898) * 43758.5; r = g - np.floor(g); bar = np.maximum(step(.16, .10, np.abs(x + .22)), np.maximum(step(.14, .08, np.abs(v - (r * 1.4 - .7))) * (np.abs(x) < .3), step(.16, .10, np.abs(x - .22)) * (r > .35) * (v < .4 + r)))
    return np.maximum(t, bar * (np.abs(v) < .9))
def bronze(relief=None, weep=()):
    """Old bronze: green only where the rain runs from a moulding or lies in a corner, bare and bright where it was struck."""
    base = M.metal((.27, .185, .095), (.80, .62, .32), (.045, .055, .035), .40)
    def paint(s):
        rgb, r, m = base.paint(s); y = s.P[:, 1]; a = np.arctan2(s.P[:, 0], s.P[:, 2] + .01); q = np.stack([a * .28, y * 0, y * 0], 1).astype(F); run = noise(q, .035, 4) + .5 * noise(q, .013, 7); g = .35 * fbm(s.P, .16, 4, 8) + 1.1 * s.cav + .55 * (1 - s.ao) - 1.1 * s.edge
        for h in weep: d = (h - y) / (.05 + .11 * np.clip(run + .6, 0, 1.6)); g = np.maximum(g, (.95 - d) * (d > 0) * step(-.35, .35, run))
        k = step(.12, .75, g); hit = step(.10, .02, np.hypot(a - .55, (y - Y(.90)) / .42) - .10) * (s.P[:, 2] > 0) * (len(weep) > 0); k = k * (1 - .9 * hit); rgb = M.mix(rgb, M.C(.86, .69, .38), .6 * hit)
        green = M.mix(M.C(.075, .21, .165), M.C(.36, .58, .46), np.clip(.35 + .7 * fbm(s.P, .03, 3, 5) + .5 * (k - .5), 0, 1)); return M.mix(rgb, green, .88 * k), .36 + .5 * k + .10 * noise(s.P, .02, 3) - .08 * hit, 1 - .92 * k
    return M.Matter(paint, lambda P: .0016 * fbm(P, .05, 3, 2) + (relief(P) if relief else 0), lambda P: .0004 * noise(P, .006, 5))
MATS = dict(bell=bronze(lambda P: .0045 * rings_(P), [Y(h) for h in (.135, .34, .83)]), small=bronze(), iron=M.iron(.30, (.215, .21, .225), 1.6), dark=M.iron(.22, (.105, .102, .11), 1.3), rivet=M.iron(.18, (.34, .335, .34), .5), wood=M.wood((.135, .095, .062), (.40, .30, .195)), chain=M.iron(.38, (.24, .235, .245)), glow=M.glow((.95, .40, .10), .7), void=M.flat((.012, .011, .012), .9), rope=M.cloth((.28, .22, .14), (.54, .45, .31), .012, .9))


def along(a, b, z=(0, 0, 1)):
    y = unit(np.asarray(b, float) - a); x = unit(np.cross(y, z)); return np.stack([x, y, np.cross(x, y)], 1)
def strut(a, b, w0, w1, d0, d1, z=(0, 0, 1), r=.008):
    """Forged bar of rectangular section, from (w0, d0) to (w1, d1) half-widths."""
    a, b = np.asarray(a, float), np.asarray(b, float); R = along(a, b, z).astype(F); L = F(np.linalg.norm(b - a) / 2); c = (a + b) / 2
    def f(x, y, z_):
        x, y, z_ = x - F(c[0]), y - F(c[1]), z_ - F(c[2]); X, Y_, Z = (R[0, i] * x + R[1, i] * y + R[2, i] * z_ for i in range(3)); t = np.clip(Y_ / (2 * L) + F(.5), 0, 1)
        p, q, s = np.abs(X) - (F(w0 - r) + F(w1 - w0) * t), np.abs(Y_) - (L - F(r)), np.abs(Z) - (F(d0 - r) + F(d1 - d0) * t); m = np.maximum(np.maximum(p, q), s); return np.sqrt(np.maximum(p, 0) ** 2 + np.maximum(q, 0) ** 2 + np.maximum(s, 0) ** 2) + np.minimum(m, 0) - F(r)
    e = np.abs(R) @ V(max(w0, w1), L, max(d0, d1)); return Prim(c - e, c + e, f)
def campana(c, R, h, rad, thick=.016):
    """A lesser bell hung mouth down along -Y of R from its crown at c."""
    M_ = np.asarray(R, F)
    def f(x, y, z):
        x, y, z = x - F(c[0]), y - F(c[1]), z - F(c[2]); X, Y_, Z = (M_[0, i] * x + M_[1, i] * y + M_[2, i] * z for i in range(3)); t = np.clip(-Y_ / F(h), 0, 1); q = np.sqrt(X * X + Z * Z); r = (prof(t) / .372 * rad).astype(F); return np.maximum(np.maximum(q - r, np.where(t > .09, r - F(thick) - q, F(-1))), np.maximum(Y_, -Y_ - F(h))) * F(.8)
    e = np.hypot(h, rad); return Prim(V(*c) - e, V(*c) + e, f)


def pieces():
    rng = np.random.default_rng(27); X = lambda *v: V(*v); bell = Piece('bell', .0048, (-.44, .62, -.44), (.44, 1.46, .44), 13000, blend=.03)
    def shape(x, y, z): t = np.clip((F(TOP) - y) / F(H_), 0, 1); q = np.sqrt(x * x + (z + F(.01)) ** 2); R = prof(t).astype(F); w = .030 + .018 * step(.8, 1., t); return np.maximum(np.maximum(q - R, np.where(t > .07, R - w.astype(F) - q, F(-1))), np.maximum(y - F(TOP), F(LIP) - y)) * F(.82)
    bell.add(Prim((-.39, LIP, -.40), (.39, TOP, .38), shape), 'bell', 'Chest'); bell.cut(path([(-.20, .64, .32), (-.165, .79, .245), (-.205, .90, .19), (-.18, 1.01, .20), (-.20, 1.09, .17)], [.017, .011, .008, .005, .001], 6), .002)  # the crack that silenced it
    for y in (.83, .955): a0, a1 = -np.arctan2(.145, .25), -np.arctan2(.235, .25); rr = np.interp((TOP - y) / H_, [0, 1], [0, 1]); rr = prof(rr) + .006; q = [X(np.sin(a), 0, np.cos(a)) * rr + X(0, y, -.01) for a in np.linspace(a0, a1, 4)]; bell.add(path(q, .016, 4, ((0, 1, 0), 1.5)), 'iron', 'Chest', .003); [bell.add(ball(p + unit(p * (1, 0, 1)) * .008, .0125), 'rivet', 'Chest', .002) for p in (q[0], q[-1])]
    bell.add(limb((0, 1.28, -.01), (0, 1.33, -.01), .105, .085), 'bell', 'Chest', .01)
    for a in range(0, 360, 60): R = euler(0, a + 30); bell.add(path([X(0, 1.32, -.01) + R @ X(0, 0, .055), X(0, 1.385, -.01) + R @ X(0, 0, .105), X(0, 1.34, -.01) + R @ X(0, 0, .148), X(0, 1.275, -.01) + R @ X(0, 0, .162)], [.021, .020, .018, .020]), 'bell', 'Chest', .006)  # its crown of handles

    # the headstock: an oak beam in iron straps, and nailed to it the plate the smiths cut a stare into
    H = X(0, 1.435, .0); hd = Piece('headstock', .0038, H - (.36, .19, .13), H + (.36, .16, .17), 7600, 'Head'); arch = both(ball(H - X(0, .13, 0), (.30, .26, .5)), box(H + X(0, .06, 0), (.225, .095, .066), None, .012))
    hd.add(strut(H - X(.25, 0, 0), H + X(.25, 0, 0), .060, .060, .068, .068, (0, 0, 1), .012), 'wood').add(arch, 'wood', None, .006); hd.cut(path([H + X(-.245, .012, .07), H + X(-.15, .02, .072), H + X(-.10, .008, .07)], [.006, .004, .001]), .002).cut(path([H + X(.10, .10, .069), H + X(.16, .06, .072), H + X(.235, .045, .07)], [.001, .004, .005]), .002)
    for x in (-.185, -.115, .115, .185):
        t = .062 + (.075 if abs(x) < .15 else .045); hd.add(less(box(H + X(x, (t - .075) / 2 + .006, 0), (.017, (t + .075) / 2 + .006, .080), None, .005), box(H + X(x, (t - .075) / 2 + .006, 0), (.1, (t + .075) / 2 - .006, .068), None, .003)), 'iron', None, .001)
        for y in (-.045, .025): [hd.add(limb(H + X(x, y, .07 * z), H + X(x, y, .093 * z), .0125, .011), 'rivet', None, .001) for z in (1, -1)]
    for s in (1, -1): hd.add(limb(H + X(.24 * s, 0, 0), H + X(.262 * s, 0, 0), .058), 'iron', None, .003).add(limb(H + X(.25 * s, 0, 0), H + X(.325 * s, 0, 0), .024, .021), 'rivet', None, .003).add(ring(H + X(.300 * s, 0, 0), (1, 0, 0), .030, .010, 1.4), 'dark')
    f0 = H + X(0, -.020, .083); poly = [(-.088, .110), (-.030, .128), (.030, .128), (.088, .110), (.094, .0), (.062, -.095), (.018, -.140), (-.018, -.140), (-.062, -.095), (-.094, .0)]; hd.add(plate(poly, f0, (1, 0, 0), (0, 1, 0), .022, .6), 'iron').add(strut(f0 + X(0, .118, .008), f0 + X(0, -.128, .014), .010, .015, .012, .022, r=.004), 'dark', None, .004)
    hd.add(path([f0 + X(-.090, .046, .010), f0 + X(-.045, .030, .020), f0 + X(0, .020, .026), f0 + X(.045, .030, .020), f0 + X(.090, .046, .010)], [.0105, .013, .0135, .013, .0105], 5), 'dark', None, .004)  # one heavy brow
    for s in (1, -1):
        e = f0 + X(.044 * s, -.006, 0); hd.cut(box(e, (.027, .0075, .040), euler(0, 0, 11 * s), .002), .0015, 'void').add(box(e - X(0, 0, .012), (.022, .0058, .004), euler(0, 0, 11 * s), .002), 'glow'); [hd.cut(box(f0 + X((.022 + .016 * i) * s, -.070 + .010 * i, 0), (.0040, .026 - .005 * i, .040), None, .0015), .001, 'void') for i in range(3)]
        for x, y in ((.076, .098), (.080, .012), (.052, -.088)): hd.add(ball(f0 + X(x * s, y, .012), (.0105, .0105, .008)), 'rivet', None, .001)

    # the wheel, bolted behind like a halo with a bite out of it, and the rope nobody pulls now
    wh = X(.0, 1.43, -.235); RW = .262; wheel = Piece('wheel', .0044, (-.34, .72, -.36), (.34, 1.76, .02), 9000, 'Chest'); T = np.radians(np.linspace(62, 372, 46)); P_ = lambda t, r, z=0.: wh + X(np.sin(t) * r, np.cos(t) * r, z)
    wheel.add(path([P_(t, RW) for t in T], .022, 2, ((0, 0, 1), 1.0)), 'wood'); [wheel.add(path([P_(t, RW + .012, z) for t in T], .0085, 2), 'iron', None, .002) for z in (-.021, .021)]
    for i, a in enumerate(np.arange(8) * np.pi / 4 + .2): L = .10 if i == 0 else RW; wheel.add(strut(wh, P_(a, L), .017, .012, .013, .010, (0, 0, 1), .004), 'wood', None, .003); i and wheel.add(ball(P_(a, RW, .022), .010), 'rivet')
    wheel.add(limb(wh + X(0, 0, .20), wh - X(0, 0, .035), .026), 'iron').add(limb(wh + X(0, 0, .02), wh - X(0, 0, .02), .050), 'iron', None, .003).add(limb(wh - X(0, 0, .03), wh - X(0, 0, .05), .020), 'rivet')
    for s in (1, -1): wheel.add(strut((.15 * s, 1.30, -.10), (.06 * s, 1.43, -.19), .016, .014, .011, .011, r=.004), 'iron', None, .003); wheel.add(strut((.20 * s, 1.16, -.18), (.05 * s, 1.41, -.215), .014, .012, .010, .010, r=.004), 'iron', None, .003)
    wheel.add(path([P_(t, RW + .010) for t in np.linspace(1.5, 5.2, 22)], .0125, 3), 'rope', None, .002); e = P_(1.5, RW + .010); wheel.add(path([e, e + X(.012, -.13, -.005), e + X(-.006, -.30, .0), e + X(.004, -.46, -.01)], [.0125, .012, .012, .0135]), 'rope'); wheel.add(ball(e + X(.004, -.47, -.01), (.020, .032, .020)), 'rope', None, .006); [wheel.add(path([e + X(.004, -.49, -.01), e + X(.004 + .012 * np.sin(a), -.56, -.01 + .012 * np.cos(a))], [.006, .003]), 'rope') for a in range(6)]

    limbs = Piece('limbs', .0048, (-.74, -.01, -.26), (.74, 1.44, .40), 21000, blend=.018); add = lambda p, m, b, k=.0: limbs.add(p, m, b, k); pad = Piece('pauldrons', .0044, (-.62, .94, -.26), (.62, 1.42, .26), 7000, blend=.02)
    for s, q in ((1, 'L'), (-1, 'R')):
        A, E, Ha, W = (J[n + q] for n in ('Arm', 'Forearm', 'Hand', 'Weapon')); R = euler(0, 0, 30 * s) @ euler(4, 0, 0); c = A + X(-.010 * s, .135, 0); pad.add(campana(c, R, .205, .165), 'small', 'Arm' + q)  # lesser bells for pauldrons
        for t, w in ((.30, .007), (.36, .006), (.80, .008), (.985, .010)): pad.add(ring(c - R[:, 1] * .205 * t, R[:, 1], float(prof(t)) / .372 * .165, w, 1.), 'small', 'Arm' + q, .003)
        pad.add(path([c + R @ X(-.03, .0, 0), c + R @ X(-.022, .045, 0), c + R @ X(.022, .045, 0), c + R @ X(.03, .0, 0)], .013), 'small', 'Arm' + q, .004)
        if s > 0: pad.cut(union(*[ball(c + R @ X(.13 * np.sin(a), -.205 + .02 * i, .17 * np.cos(a)), (.040, .055 - .012 * i, .040)) for i, a in enumerate((.1, .42, .75))]), .004)  # one of them came down hard
        add(limb((.18 * s, 1.22, 0), A + X(.02 * s, 0, 0), .046, .042), 'dark', 'Clavicle' + q, .006); add(ball(A, .062), 'iron', 'Arm' + q, .004)
        # hoisting chain for muscle: two runs wound about each other, heavier than any arm
        n = 9; U = along(A, E); arm = lambda ph, r: [A * (1 - t) + E * t + U @ X(np.cos(ph + 2.6 * t) * r, 0, np.sin(ph + 2.6 * t) * r) for t in np.linspace(.04, .98, n)]; [chain(limbs, arm(ph, .036), .040, .0135, 'chain' if i else 'dark', 'Arm' + q) for i, ph in enumerate((0, np.pi))]
        add(limb(A, E, .024), 'dark', 'Arm' + q); add(limb(E - X(.068, 0, 0), E + X(.068, 0, 0), .046), 'iron', 'Forearm' + q, .004); add(limb(E - X(.086, 0, 0), E + X(.086, 0, 0), .024), 'rivet', 'Forearm' + q, .002)
        if s < 0:  # the clapper, swung on what is left of the hoist
            U = along(E, Ha); fo = lambda ph, r: [E * (1 - t) + Ha * t + U @ X(np.cos(ph + 2.4 * t) * r, 0, np.sin(ph + 2.4 * t) * r) for t in np.linspace(.08, .86, n)]; [chain(limbs, fo(ph, .034), .040, .0135, 'chain' if i else 'dark', 'Forearm' + q) for i, ph in enumerate((0, 2.1, 4.2))]; add(limb(E, Ha, .022), 'dark', 'Forearm' + q)
            d = unit(W - Ha); add(ring(Ha - d * .050, d, .047, .017, 1.3), 'iron', 'Hand' + q, .003); add(limb(Ha - d * .05, W, .034, .050), 'iron', 'Hand' + q, .01); C_ = W + d * .055; add(ball(C_, (.112, .128, .112), along(C_, C_ + d)), 'iron', 'Hand' + q, .03); add(limb(C_ + d * .09, C_ + d * .205, .052, .040), 'iron', 'Hand' + q, .022); add(ring(C_ + d * .0, d, .108, .010, 1.8), 'rivet', 'Hand' + q, .006); add(ball(C_ + d * .21, .046), 'iron', 'Hand' + q, .01)
            continue
        fw = unit(np.cross(E - Ha, (1, 0, 0)))  # the other hand: four forged bars in two clamps, and a grab of riveted fingers
        for x, z in ((-1, -1), (1, -1), (-1, 1), (1, 1)): U = along(E, Ha); a0, a1 = E + U @ X(.034 * x, .03, .030 * z), Ha + U @ X(.052 * x, .01, .036 * z); add(strut(a0, a1, .020, .025, .018, .022, r=.005), 'iron' if x * z > 0 else 'dark', 'Forearm' + q, .002)
        for t, g in ((.30, .062), (.80, .080)): p = E * (1 - t) + Ha * t; U = along(E, Ha); add(less(box(p, (g, .022, g * .86), U, .006), box(p, (g - .012, .05, g * .86 - .012), U, .003)), 'dark', 'Forearm' + q, .002); [add(ball(p + U @ X(g * x, 0, g * .4 * z), .0135), 'rivet', 'Forearm' + q, .001) for x in (-1, 1) for z in (-1, 1)]
        add(strut(Ha + X(0, .045, -.005), Ha + X(0, -.055, .022), .070, .098, .046, .050, r=.012), 'iron', 'Hand' + q, .006)
        for i in range(4):
            x = -.078 + .052 * i; kn = Ha + X(x, -.082, .050); m = W + X(x, -.060, .078); t = W + X(x * .92, -.125, .020); add(strut(Ha + X(x * .85, -.03, .025), kn, .020, .021, .022, .022, r=.005), 'dark', 'Hand' + q); add(limb(kn - X(.023, 0, 0), kn + X(.023, 0, 0), .026), 'rivet', 'Hand' + q, .001); add(strut(kn, m, .021, .019, .021, .019, r=.005), 'iron', 'Hand' + q); add(limb(m - X(.021, 0, 0), m + X(.021, 0, 0), .023), 'rivet', 'Hand' + q, .001); add(strut(m, t, .019, .008, .019, .009, r=.004), 'iron', 'Hand' + q)
        add(path([Ha + X(-.080 * s, -.01, .03), W + X(-.118 * s, .0, .06), W + X(-.070 * s, -.055, .10)], [.031, .027, .014], 5), 'iron', 'Hand' + q, .004)
    for s, q in ((1, 'L'), (-1, 'R')):  # legs of a belfry frame: paired bars, a pin at the knee, an anvil for a foot
        T, K, Fo, To = (J[n + q] for n in ('Thigh', 'Shin', 'Foot', 'Toes'))
        for x in (-1, 1): add(strut(T + X(.042 * x, .03, -.01), K + X(.050 * x, -.02, -.005), .021, .024, .052, .044, r=.006), 'iron', 'Thigh' + q, .002)
        add(limb(T, K, .036, .034), 'dark', 'Thigh' + q); add(strut(T + X(.004 * s, -.045, .055), K + X(0, .055, .052), .066, .056, .013, .013, r=.006), 'dark', 'Thigh' + q, .003); [add(ball(T * (1 - t) + K * t + X(.042 * x, 0, .066), .0125), 'rivet', 'Thigh' + q, .001) for t in (.26, .70) for x in (-1, 1)]
        add(limb(K - X(.082, 0, 0), K + X(.082, 0, 0), .052), 'dark', 'Shin' + q, .004); add(limb(K - X(.104, 0, 0), K + X(.104, 0, 0), .027), 'rivet', 'Shin' + q, .002)
        add(strut(K + X(0, -.02, .0), Fo + X(0, .045, .0), .044, .058, .046, .062, r=.010), 'iron', 'Shin' + q, .006); add(strut(K + X(0, .035, .050), Fo + X(0, .055, .072), .050, .078, .012, .015, (0, 0, 1), .006), 'dark', 'Shin' + q, .003); add(strut(K + X(0, .020, .062), Fo + X(0, .06, .088), .008, .012, .010, .014, (0, 0, 1), .004), 'iron', 'Shin' + q, .003)
        for x in (-1, 1): add(strut(K + X(.078 * x, -.01, -.01), Fo + X(.082 * x, .02, -.02), .012, .014, .018, .022, r=.004), 'dark', 'Shin' + q, .002); [add(ball(K * (1 - t) + Fo * t + X((.036 + .026 * t) * x, .012, .066 + .020 * t), .0115), 'rivet', 'Shin' + q, .001) for t in (.18, .74)]
        R = euler(0, 7 * s); c = Fo + X(.002 * s, -.052, .025); add(strut(c + R @ X(0, 0, -.115), c + R @ X(0, 0, .105), .070, .096, .036, .036, (0, 1, 0), .010), 'iron', 'Foot' + q, .006); add(strut(Fo + X(0, .06, 0), Fo + X(0, -.03, .02), .062, .086, .066, .104, (0, 0, 1), .012), 'iron', 'Foot' + q, .012)
        for x in (-1, 1): add(strut(c + R @ X(.050 * x, -.002, .085), c + R @ X(.058 * x, -.012, .205), .044, .022, .034, .018, (0, 1, 0), .008), 'dark', 'Toes' + q, .004)
    limbs.add(strut((-.215, .70, -.02), (.215, .70, -.02), .044, .044, .050, .050, (0, 0, 1), .008), 'dark', 'Pelvis', .004).add(strut((0, .69, -.02), (0, .96, -.01), .060, .050, .050, .045, r=.008), 'dark', 'Spine', .004)
    for x in (-1, 1): limbs.add(limb((.205 * x, .70, -.02), (.238 * x, .70, -.02), .034), 'rivet', 'Pelvis', .002); limbs.add(strut((.19 * x, .72, -.02), (.10 * x, .98, -.01), .020, .018, .020, .018, r=.005), 'iron', 'Spine', .003)
    limbs.cut(half((0, 1, 0), (0, .001, 0)))
    ch = Piece('chains', .0040, (-.46, .55, -.40), (.46, 1.2, .46), 5200, blend=.02); n = 36; pts = [X(np.sin(t) * (.322 + .018 * np.cos(t * 2)), .955 - .05 * np.cos(t) - .02 * np.sin(2 * t), -.01 + np.cos(t) * (.322 + .018 * np.cos(t * 2))) for t in np.linspace(.4, 2 * np.pi - .5, n)]; chain(ch, pts, .046, .0115, 'chain', 'Chest'); e = pts[0]; chain(ch, [e, e - X(-.012, .10, -.03), e - X(-.004, .24, -.055)], .046, .0115, 'chain', 'Chest')
    return [bell, hd, wheel, pad, limbs, ch]
