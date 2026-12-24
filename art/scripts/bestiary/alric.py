"""Sir Alric Farrow (el asedio a la Torre Celestial, 1×1): black plate shut from crown to heel. He never speaks and never lifts the visor; what burns behind the slit is all there is of him."""
import matter as M
import motion
from wardrobe import *
from golem import plated

b = Body('farrow', 1.86, dict(age=.6, muscle=.88, weight=.55, height=.8, proportions=.65), {}, dict(hand_=(1.06, 1.02)), dict(), open_arms=20)
J, BONES, k, HC = b.J, b.BONES, b.k, b.HC; PLAN = 'biped'
STYLE = dict(stance='shield', stoop=4, stiff=.8, sway=.75, wide=1.2, step=1.08, jaw=0, lie=.18, pose=dict(l=(.13, -.05, .25), v=(0, 1, .02), r=(-.21, -.06, .10), w=(.10, -.62, .78)))
FACE = (None, .58); TURN = 22; POSTER = ('melee', .42, -34, 1)

_strikes = motion.strikes
def bash(st, p):
    """His blow is the shield: shoulder behind it, then the whole weight; the sword only finishes."""
    fl = motion.add(p['fl'], .01, .19, 0, 0, 0)
    return {**_strikes(st, p), 'melee': [
        dict(p=(.02, -.07, -.07), pr=(2, 16, 0), s=(4, 26, 4), look=(2, -20), l=(.21, .03, .10), el=(1, -.2, -.5), v=(.1, 1, 0), vz=(.35, 0, 1), r=(-.24, -.05, .02)),
        dict(fl=fl, p=(0, -.11, .15), pr=(7, -26, 0), s=(12, -20, -4), look=(4, 14), l=(.03, .10, .37), v=(0, 1, .06), vz=(-.1, .05, 1), r=(-.26, -.02, -.08)),
        dict(p=(0, -.10, .16), s=(10, -26, -4), l=(-.03, .15, .37), vz=(-.35, .1, 1))]}
motion.strikes = bash


def scored(P):
    """Fluting: the plates are drawn into shallow channels, finer at the edges of the body."""
    a = np.arctan2(P[:, 0], P[:, 2]); return step(.55, .95, np.abs(np.sin(a * 9 + 3.2 * P[:, 1] / k))) * step(.0, .5, noise(P, (.22, .30, .22), 5) + .25)
black = M.iron(-.06, (.112, .117, .138), .55); worn = M.iron(-.02, (.170, .172, .190), .8)
def cold(rgb): return M.mix(rgb, rgb.mean(1, keepdims=True) * M.C(.94, .97, 1.08), .85)  # blackened in oil: it does not rust
def plate_(s): rgb, r, m = black.paint(s); rgb = cold(rgb); f = scored(s.P); return M.mix(M.mix(rgb, M.C(.030, .030, .037), .55 * f), M.C(.60, .61, .66), .55 * step(.35, 1., s.edge)), np.clip(r - .06 + .12 * f, .2, 1), m
def torn(s): rgb, r, m = wool.paint(s); y = s.P[:, 1] / k; return M.mix(rgb, M.C(.030, .024, .026), .75 * step(.55, .02, y + .10 * noise(s.P, (.05, .2, .05), 4))), r, m
wool = M.cloth((.105, .030, .036), (.255, .070, .070), .008, 1.)
MATS = dict(plate=M.Matter(plate_, lambda P: black.relief(P) - .0011 * scored(P), black.micro), dull=M.Matter(lambda s: (lambda a: (cold(a[0]), a[1], np.maximum(a[2], .8)))(worn.paint(s)), worn.relief, worn.micro), rim=M.metal((.235, .225, .235), (.66, .64, .64), (.035, .03, .035), .34), mail=M.mail(), cloak=M.Matter(torn, wool.relief, wool.micro), under=M.cloth((.050, .046, .054), (.15, .14, .155), .009, .8), strap=M.leather((.075, .052, .042), (.22, .155, .115)),
            blade=M.iron(.05, (.245, .25, .275), .8), void=M.flat((.008, .005, .006), .95), haze=M.Matter(lambda s: (lambda f: (np.tile(M.C(.45, .05, .03), (len(s.P), 1)), .8, 0., M.C(1., .12, .045) * np.clip(.42 + .55 * f, .1, .95)[:, None]))(noise(s.P, (.022, .010, .022), 3) + .25)), star=M.metal((.50, .47, .42), (.88, .84, .74), (.06, .05, .05), .40), gash=M.iron(0, (.60, .61, .64), .6))


def star(c, r, R, n=8, waist=.36, turn=0., thick=.012):
    """The star of the tower: long and short rays."""
    P = [(np.sin(np.pi * i / n + turn) * q, np.cos(np.pi * i / n + turn) * q) for i in range(2 * n) for q in [r * (waist if i % 2 else 1. if i % 4 == 0 else .66)]]; return plate(P, c, R @ V(1, 0, 0), R @ V(0, 1, 0), thick, .5)


def pieces():
    v = b.V; at = lambda x, y, z: HC + v(x, y, z)
    # closed helm: a prow of steel, one slit, no breaths
    hd = Piece('yelmo', .0028, at(-.17, -.25, -.21), at(.17, .27, .26), 11000, 'Head', blend=.010)
    skull_ = union(ball(at(0, .036, -.010), v(.098, .122, .124)), limb(at(0, -.02, -.008), at(0, -.115, .004), .088 * k, .083 * k), k=.030 * k)
    visor = union(path([at(0, .088, .078), at(0, .012, .150), at(0, -.066, .122), at(0, -.128, .082)], [.052 * k, .047 * k, .050 * k, .034 * k], 8), limb(at(-.050, .030, .070), at(.050, .030, .070), .050 * k), k=.026 * k); hull = union(skull_, visor, k=.020 * k)
    hd.add(less(hull, grow(hull, -.011 * k)), 'plate').add(ball(at(0, .0, -.004), v(.076, .112, .098)), 'void')
    for s in (1, -1):
        slit = lambda h, x=.036: box(at(.045 * s, .0265, .12), v(x, h, .13), euler(0, 0, 9 * s), .001); hd.cut(slit(.0046), .001).add(both(both(grow(hull, -.0125 * k), slit(.0095, .040)), box(at(0, 0, .15), v(.2, .2, .11))), 'haze')
        hd.add(path([at(.006 * s, .038, .196), at(.050 * s, .050, .148), at(.100 * s, .062, .050), at(.102 * s, .050, -.040)], [.0050 * k, .0072 * k, .0062 * k, .0030 * k], 7), 'rim', None, .003 * k)
        hd.add(ball(at(.103 * s, .038, .004), v(.012, .021, .021)), 'rim', None, .003 * k).add(ball(at(.112 * s, .038, .004), .0095 * k), 'plate', None, .002)
        hd.add(path([at(.098 * s, .040, .012), at(.112 * s, .085, -.050), at(.122 * s, .150, -.115), at(.126 * s, .235, -.165)], [.020 * k, .024 * k, .016 * k, .0015], 9, ((1, 0, .25 * s), .42)), 'dull', None, .004 * k)  # wings of black steel laid back along the skull
    hd.add(both(both(grow(skull_, .022 * k), box(at(0, .15, -.02), v(.0062, .115, .125), None, .002)), half((0, -1, -.35), at(0, .070, .0))), 'plate', None, .008 * k); hd.add(path([at(0, .042, .192), at(0, -.030, .176), at(0, -.110, .118)], [.0040 * k, .0062 * k, .0040 * k], 7), 'plate', None, .005 * k)
    hd.add(both(less(grow(hull, .0080 * k), grow(hull, -.002)), box(at(0, -.128, .01), v(.2, .0110, .3), euler(-6))), 'rim', None, .002)
    hd.cut(path([at(.028, .135, .11), at(.058, .078, .13), at(.044, .040, .16)], [.0010, .0042, .0012], 6), .0015)
    gorget = b.piece('gola', .0036, 3600, (-.22, 1.26, -.20), (.22, 1.58, .22)); [plated(gorget, V(0, b.NY + (.022 - .034 * i) * k, .004), v(.096 + .024 * i, .062, .096 + .021 * i), euler(8), 'plate' if i % 2 else 'dull', 'Neck' if i == 0 else 'Chest', half((0, -1, 0), (0, b.NY + (.008 - .036 * i) * k, 0)), .010 * k) for i in range(3)]

    # breastplate, keeled; the star he swore to, struck out by his own hand
    cu = b.piece('coraza', .0040, 13000, (-.32, .78, -.34), (.32, 1.50, .38), .02); torso = both(b.torso(low=.02, high=-.045), box((0, .95 * k, 0), v(.20, .5, .3))); b.cover(cu, torso, 'plate', .022, .015, .0, 'Chest'); ridge = [cu.fall(v(0, y, .5), (0, 0, -1)) for y in (1.36, 1.24, 1.10, .98)]; cu.add(path(ridge, [.006 * k, .016 * k, .021 * k, .008 * k], 7), 'plate', 'Chest', .030 * k)
    for s in (1, -1):
        cu.add(path([cu.fall(v(x * s, y, .5), (0, 0, -1)) for x, y in ((.150, 1.32), (.110, 1.18), (.055, 1.075), (.0, 1.045))], .0066 * k, 6), 'rim', 'Chest', .003 * k); cu.add(path([cu.fall(v(x * s, y, .5), (0, 0, -1)) for x, y in ((.055, 1.375), (.100, 1.345), (.150, 1.32))], .0060 * k, 6), 'rim', 'Chest', .003 * k)
    p = cu.fall(v(0, 1.222, .5), (0, 0, -1)); cu.add(both(star(p + v(0, 0, .004), .070 * k, euler(-6), thick=.05), union(*[grow(ball(p - v(0, 0, .30), .3085 * k), 0)])), 'star', 'Chest', .002); cu.cut(path([p + v(-.066, .058, .022), p + v(.004, .006, .030), p + v(.068, -.052, .020)], [.0020, .0066, .0018], 6), .002, 'gash')
    for i in range(3): b.cover(cu, both(box((0, b.WY + (.018 - .036 * i) * k, 0), v(.22, .0215, .3), euler(4), .003), box((0, .9 * k, 0), v(.20, .5, .3))), 'plate' if i % 2 else 'dull', .026 + .0055 * i, .011, .0025, 'Spine' if i < 2 else 'Pelvis')
    mail = b.piece('mail', .0042, 6000, (-.48, .45, -.36), (.48, 1.45, .38)); b.skirt(mail, 'mail', b.WY / k + .04, .56, (.142, .182), folds=(9, .008), ragged=.010, thick=.0052, flare=.015); [b.cover(mail, b.arm(q, -.05, 1.15, .095), 'mail', .008, .012) for q in 'LR']; b.cover(mail, b.torso(low=.05, high=-.03), 'mail', .008, .010, 0, 'Chest')
    tas = Piece('faldones', .0040, v(-.32, .38, -.32), v(.32, .96, .34), 8000, blend=.004)
    for i in range(8):
        a = -np.pi + (i + .5) * np.pi / 4; d = V(np.sin(a), 0, np.cos(a) * .92); t = V(np.cos(a), 0, -np.sin(a))
        for j in range(4): o = V(0, b.WY - (.056 + .064 * j) * k, 0) + d * (.160 + .014 * j) * k; w_ = (.054 + .0055 * j) * k; tip = -.104 * k if j == 3 else -.074 * k; tas.add(plate([(-w_, 0), (-w_ * 1.06, -.070 * k), (-w_ * .4, tip), (w_ * .4, tip), (w_ * 1.06, -.070 * k), (w_, 0)], o, t, unit(V(0, 1, 0) - d * .20), .0125 * k, .16), 'plate' if (i + j) % 2 else 'dull', 'ThighL' if a > .4 and a < 2.75 else 'ThighR' if a < -.4 and a > -2.75 else 'Skirt').add(ball(o + d * .008 - V(0, .014 * k, 0), .0062 * k), 'rim', 'Pelvis')

    arms = b.piece('brazos', .0040, 16000, (-.66, .40, -.36), (.66, 1.62, .46), .012)
    for s, q in ((1, 'L'), (-1, 'R')):
        A, E, H = J['Arm' + q], J['Forearm' + q], J['Hand' + q]
        for i in range(5): r = v(.126 - .010 * i, .088, .126 - .009 * i); plated(arms, A + v((.006 + .009 * i) * s, .030 - .036 * i, 0), r, euler(0, 0, -22 * s), 'plate' if i % 2 == 0 else 'dull', 'Arm' + q, half((-.36 * s, -1, 0), A + v(-.01 * s, .020 - .037 * i, 0)), .0105 * k)
        g = [(-.108, .035), (-.098, .120), (-.050, .172), (.012, .188), (.066, .160), (.104, .104), (.108, .035)]; G = lambda m, th, mt: arms.add(plate(np.array(g) * m * k, A + v(-.034 * s, .012 * (2 - m), 0), (0, 0, 1), (.30 * s, 1, 0), th * k, .12), mt, 'Arm' + q, .003); G(1.045, .0085, 'rim'); G(.97, .0125, 'plate')  # the guards that hide his neck
        for i, (x, z) in enumerate(((.108, .060), (.124, .0), (.108, -.062))): arms.add(path([A + v(x * s, .040, z), A + v((x + .034) * s, .070, z * 1.2), A + v((x + .058) * s, .118 + .012 * (i == 1), z * 1.35)], [.0165 * k, .0115 * k, .0010], 6), 'dull', 'Arm' + q, .006 * k)
        b.cover(arms, b.arm(q, .42, .88, .09), 'dull', .016, .012, .002, 'Arm' + q); arms.add(ball(E + v(.004 * s, 0, -.010), v(.057, .054, .060)), 'plate', 'Forearm' + q, .004).add(plate([(0, -.048), (.060, -.036), (.085, .0), (.060, .036), (0, .048)], E + v(.030 * s, 0, -.01), (s * .8, 0, -.6), (0, 1, 0), .011 * k, .3), 'rim', 'Forearm' + q, .002)
        b.cover(arms, b.arm(q, 1.14, 1.88, .085), 'plate', .014, .013, .0, 'Forearm' + q); [b.cover(arms, b.arm(q, a, a + .09, .09), 'rim', .022, .009, .002, 'Forearm' + q) for a in (1.16, 1.82)]
        h = H * .55 + J['Weapon' + q] * .45; d = unit(J['Weapon' + q] - H); n = unit(np.cross(d, V(0, 0, 1)) * s); [plated(arms, h - d * (.030 - .024 * i) * k + n * .004, v(.048, .025, .058), None, 'dull' if i % 2 else 'plate', 'Hand' + q, half(-n, h + n * .006), .008 * k) for i in range(3)]

    legs = b.piece('piernas', .0042, 10000, (-.36, -.01, -.32), (.36, .98, .38), .012); b.cover(legs, union(*[b.leg(q, -.1, 2., .115) for q in 'LR'], box((0, J['Pelvis'][1], 0), v(.2, .08, .22), r=.04)), 'under', .002, .016)
    for s, q in ((1, 'L'), (-1, 'R')):
        b.cover(legs, both(b.leg(q, .28, .90, .125), half((0, 0, -1), J['Thigh' + q] + v(0, 0, -.035))), 'plate', .016, .013, .0, 'Thigh' + q); S0 = J['Shin' + q]
        legs.add(ball(S0 + v(0, .012, .048), v(.056, .068, .040)), 'dull', 'Shin' + q, .006).add(path([S0 + v(0, .080, .062), S0 + v(0, .020, .108), S0 + v(0, -.055, .066)], [.006 * k, .013 * k, .005 * k], 7), 'plate', 'Shin' + q, .008 * k).add(path([S0 + v(-.054, .012, .056), S0 + v(0, .018, .092), S0 + v(.054, .012, .056)], .0064 * k, 6), 'rim', 'Shin' + q, .002).add(plate([(0, -.040), (.044, -.030), (.062, .0), (.044, .030), (0, .040)], S0 + v(.042 * s, .01, .02), (s * .75, 0, -.5), (0, 1, 0), .010 * k, .3), 'rim', 'Shin' + q, .002)
        b.cover(legs, b.leg(q, 1.10, 1.92, .105), 'plate', .014, .013, .0, 'Shin' + q); b.cover(legs, b.leg(q, 1.84, 1.93, .105), 'rim', .022, .009, .002, 'Shin' + q); f, t = J['Foot' + q], J['Toes' + q]
        for i, u in enumerate((.12, .42, .72, 1.02, 1.30)): legs.add(both(ball(f * (1 - u) + t * u + v(0, -.030 - .012 * u, .012 + .045 * u), v(.054 - .005 * i, .060 - .010 * i, .046)), half((0, -1, 0), (0, .0, 0))), 'plate' if i % 2 else 'dull', 'Foot' + q if i < 3 else 'Toes' + q, .002)

    sur = b.piece('sobrevesta', .0048, 5200, (-.42, .06, -.42), (.42, 1.0, .42)); b.skirt(sur, 'cloak', b.WY / k - .03, .14, (.130, .232), folds=(11, .020), ragged=.050, slit=(0., .10)); sur.weigh = b.follow(.38)
    cl = b.piece('manto', .0050, 10000, (-.58, .02, -.66), (.58, 1.60, .38)); b.cape(cl, 'cloak', hem=.09, r=(.150, .305), open_=(1.70, 1.02), folds=(9, .028), ragged=.070, thick=.0066, z0=-.016); cl.weigh = b.hang(); [cl.cut(ball(V(np.sin(a) * r, y, -np.cos(a) * r) * k, v(q, q * 1.7, q)), .003) for a, r, y, q in ((.5, .30, .26, .026), (-.7, .30, .20, .032), (-.1, .30, .16, .022))]
    cl.add(path([v(np.sin(t) * .158, b.NY / k - .050 + .032 * np.cos(t), .010 + np.cos(t) * .134) for t in np.linspace(1.75, 2 * np.pi - 1.75, 18)], .024 * k, 5), 'cloak', 'Chest', .012 * k); [cl.add(star(v(.136 * s, b.NY / k - .066, .078), .030 * k, euler(0, 34 * s)), 'rim', 'Chest', .002) for s in (1, -1)]
    gear = Piece('gear', .0028, v(-.28, .40, -.28), v(.32, 1.0, .36), 4200, blend=.006); gear.bones = []; b.belt(gear, 'strap', b.WY - .052 * k, .019, .050, .012, 'rim', bone='Pelvis')
    c = v(.172, .80, -.01); d = unit(V(.12, -1, -.30)); gear.add(less(limb(c, c + d * .40 * k, .027 * k, .018 * k, ((1, 0, 0), .5)), limb(c - d * .02, c + d * .34 * k, .019 * k, .011 * k, ((1, 0, 0), .4))), 'strap', 'Pelvis').add(ring(c + d * .008, d, .026 * k, .0065 * k, 1.8), 'rim', 'Pelvis')

    # the shield: a door of black steel as tall as his ribs, the star nailed on it and scored through
    q = J['WeaponL']; S = lambda x, y, z=0.: q + V(x, y, z) * k; sh = Piece('escudo', .0034, S(-.30, -.50, -.13), S(.30, .44, .14), 9500, 'WeaponL', blend=.004); O = S(0, 0, -.52); face = lambda t: both(ball(O, (.58 + t) * k), limb(S(0, -.9, -.52), S(0, .9, -.52), (.585 + t) * k), .002)
    prof = np.array([(0, .400), (.105, .372), (.232, .388), (.246, .180), (.226, -.06), (.165, -.270), (.075, -.410), (0, -.470)]); poly = np.vstack([prof, prof[-2:0:-1] * (-1, 1)]) * k
    cyl = lambda r0, r1: less(limb(S(0, -1.2, -.52), S(0, 1.2, -.52), r1 * k), limb(S(0, -1.2, -.52), S(0, 1.2, -.52), r0 * k)); cut = lambda m: plate(poly * m, S(0, 0, .02), (1, 0, 0), (0, 1, 0), .5 * k, .01)
    sh.add(both(cyl(.552, .568), cut(1.)), 'plate').add(both(cyl(.548, .582), less(cut(1.), cut(.905))), 'dull', None, .003 * k).add(both(cyl(.560, .5795), less(cut(.80), cut(.765))), 'rim', None, .002 * k)
    sh.add(path([S(0, -.13, .046), S(0, -.24, .058), S(0, -.44, .046)], [.005 * k, .015 * k, .006 * k], 8), 'plate', None, .018 * k); sh.add(both(star(S(0, .055, .06), .172 * k, np.eye(3), waist=.30, thick=.16), cyl(.560, .588)), 'star', None, .002).add(ball(S(0, .055, .064), v(.036, .036, .030)), 'dull', None, .004 * k).add(path([S(0, .055, .085), S(0, .055, .122)], [.017 * k, .0012]), 'rim', None, .004)
    for a_, b_, w_ in (((-.185, .215), (.160, -.125), .0150), ((-.115, .250), (.200, -.040), .0110), ((-.210, .115), (.075, -.170), .0105)): c0, c1 = V(*a_), V(*b_); sh.cut(path([S(x, y, np.sqrt(max(.588 ** 2 - x * x, 0)) - .52 - .003) for x, y in (c0 * (1 - t) + c1 * t for t in np.linspace(0, 1, 7))], [.0010] + [w_ * k] * 5 + [.0010], 4), .002, 'gash')
    for i, (x, y) in enumerate([(x * m, y) for x, y in ((.215, .345), (.225, .20), (.213, .02), (.180, -.16), (.115, -.315)) for m in (1, -1)]): sh.add(ball(S(x, y, np.sqrt(.575 ** 2 - x * x) - .52 + .004), .0088 * k), 'rim')
    sh.cut(plate([(-.03, .06), (.07, .06), (.045, -.012), (.006, -.034), (-.012, -.010)], S(.205, .372, 0), (1, 0, 0), (0, 1, 0), .5, .01), .001); sh.add(path([S(-.075, 0, .030), S(-.034, 0, -.030), S(.034, 0, -.030), S(.075, 0, .030)], .0105 * k), 'strap')
    w = J['WeaponR']; q = lambda x, y, z=0.: w + V(x, y, z) * k; sw = Piece('espada', .0026, q(-.14, -.17, -.05), q(.14, .80, .05), 4800, 'WeaponR', blend=.003); prof_ = [(-.030, .058), (-.031, .30), (-.026, .33), (-.029, .37), (-.026, .55), (-.021, .66), (0, .755), (.021, .66), (.027, .50), (.021, .475), (.028, .45), (.031, .22), (.030, .058)]
    sw.add(plate(np.array(prof_) * k, w, (1, 0, 0), (0, 1, 0), .0145 * k, .9), 'blade').cut(union(*[limb(q(0, .07, .0112 * s), q(0, .56, .0112 * s), .0066 * k, .004 * k) for s in (1, -1)]), .002); sw.add(path([q(-.112, .078), q(-.060, .052), q(0, .050), q(.060, .052), q(.112, .078)], [.0070 * k, .0125 * k, .0155 * k, .0125 * k, .0070 * k], 6), 'dull', None, .003).add(limb(q(0, -.095), q(0, .045), .0120 * k, .0135 * k), 'strap').add(star(q(0, -.120), .030 * k, np.eye(3), thick=.026), 'rim', None, .004); [sw.add(ring(q(0, -.08 + .022 * i), (.3, 1, 0), .0130 * k, .0032 * k), 'rim') for i in range(6)]
    return [hd, gorget, cu, mail, tas, arms, legs, sur, cl, gear, b.hands('strap', .05), sh, sw]
