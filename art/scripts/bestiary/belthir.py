"""Belthir (el asedio a la Torre Celestial, 1×1): half a man, half a dragon and all of him vain. Gold on the horns, a mirror at the belt, and a glaive whose edge he has polished until it shines on its own."""
import matter as M
from wardrobe import *
from golem import plated

side = lambda f, m: lambda j: f(j) * (m, 1, 1)
w_ = lambda x, y, z: (lambda j: V(x, j['Neck'][1] + y, j['Neck'][2] + z)); EXTRA = {}
for q_, m_ in (('L', 1), ('R', -1)):
    for n_, (x, y, z) in enumerate(((.075, -.10, -.095), (.36, .22, -.20), (.76, .40, -.16), (1.10, .14, -.18))): EXTRA[f'Wing{q_}{n_ + 1 if n_ else ""}'] = (('Chest' if not n_ else f'Wing{q_}{n_ if n_ > 1 else ""}'), side(w_(x, y, z), m_))
for i_, p_ in enumerate(((0, -.05, -.14), (.03, -.28, -.33), (.10, -.52, -.47), (.21, -.68, -.64))): EXTRA[f'Tail{i_ + 1}'] = ('Pelvis' if not i_ else f'Tail{i_}', (lambda p: lambda j: j['Pelvis'] * (0, 1, 1) + V(*p))(p_))
b = Body('belthir', 1.74, dict(age=.55, muscle=.98, weight=.50, height=.8, proportions=.8), {'measure-neck-circ-incr': 1., 'torso-scale-horiz-incr': .5}, dict(hand_=(1.14, 1.12)), dict(), EXTRA, elbow=30, open_arms=22)
J, BONES, k, HC = b.J, b.BONES, b.k, b.HC; PLAN = 'biped'; WINGS = [['Wing' + s + i for i in ('', '2', '3', '4')] for s in 'LR']
STYLE = dict(stance='spear', stoop=5, crouch=.015, sway=1.35, wide=1.25, step=.94, jaw=24, lie=.17, fold=44, dangle=dict(Tail1=('Pelvis', -.7), Tail2=('Spine', -1.1), Tail3=('Chest', -1.2), Tail4=('Chest', -1.4)))
FACE = (None, .62); TURN = 30; POSTER = ('roar', .55, -30, -2); O = HC + V(0, -.016, .004) * k; G_ = .70  # the head is a small dragon's

pale = lambda P: step(.115, .055, np.abs(P[:, 0]) / k) * step(.0, .05, P[:, 2]) * step(.82, .94, P[:, 1] / k)
hide = M.scales((.270, .048, .038), (.74, .245, .130), .024, pale, .0026); fine = M.scales((.250, .046, .038), (.70, .235, .130), .0135, None, .0016)
def coat(m):
    def paint(s): rgb, r, me = m.paint(s); d = step(.10, -.45, s.N[:, 2] + .3 * noise(s.P, .10, 4)); return M.mix(rgb, M.C(.105, .034, .048), .60 * d), np.clip(r - .04, .2, 1), me  # the back of him is nearly black
    return M.Matter(paint, m.relief, m.micro)
def web(s): rgb, r, m = web_.paint(s); v = step(.055, .0, np.abs(noise(s.P + .03 * noise(s.P, .09)[:, None], (.14, .20, .10), 6))); return M.mix(M.mix(rgb, M.C(.025, .018, .026), .45 * step(-.2, .6, noise(s.P, (.10, .24, .10), 3))), M.C(.34, .060, .060), .55 * v), .55, 0
web_ = M.flesh((.082, .062, .080), (.20, .055, .065), (.21, .165, .19), .5)
steel = M.iron(-.05, (.070, .118, .130), .6)
def edge_(s): g = np.clip(.45 + .5 * s.edge + .25 * noise(s.P, .05, 4), .1, 1)[:, None]; return M.C(.14, .34, .36) + M.C(.34, .50, .48) * g, .22, .7, M.C(.02, .30, .32) * g
MATS = dict(hide=coat(hide), fine=coat(fine), web=M.Matter(web, web_.relief, web_.micro), horn=M.horn((.075, .058, .055), (.60, .50, .36)), claw=M.horn((.05, .04, .045), (.40, .33, .26)), gum=M.flesh((.30, .10, .10), (.22, .04, .05), (.46, .22, .20)), tongue=M.flesh((.36, .10, .11), (.24, .04, .05), (.50, .22, .22)), tooth=M.bone((.80, .74, .58), (.36, .26, .16), 0), void=M.flat((.02, .012, .014), .5), eye=M.glow((1., .66, .12), .85),
            steel=steel, dark=M.iron(.02, (.060, .070, .080), .8), gold=M.metal((.62, .42, .15), (1., .82, .44), (.13, .075, .03), .26), mirror=M.Matter(lambda s: (np.tile(M.C(.80, .84, .86), (len(s.P), 1)), .06, 1.)), breech=M.cloth((.070, .084, .105), (.215, .245, .285), .009, .9), sash=M.cloth((.20, .030, .036), (.46, .095, .085), .007, .8, lambda P: step(.0035, .0015, np.abs(np.mod(P[:, 1] / k, .085) - .012)) * step(.62, .60, P[:, 1] / k)), strap=M.leather((.085, .058, .045), (.26, .185, .13)), edge=M.Matter(edge_), haft=M.wood((.070, .050, .045), (.24, .17, .13)))


def band(q, u, half_, r=.10, leg=False):
    """A slice across a forearm or a shin: capsules alone would gild it whole."""
    A, B = (J['Shin' + q], J['Foot' + q]) if leg else (J['Arm' + q], J['Forearm' + q]) if u < 1 else (J['Forearm' + q], J['Hand' + q]); c, d = A + (B - A) * (u % 1), unit(B - A); return both(both(limb(c - d * .06, c + d * .06, r * k), half(d, c + d * half_ * k)), half(-d, c - d * half_ * k))


def pieces():
    v = b.V; rng = np.random.default_rng(7); N = J['Neck']; Q = euler(5); Y = lambda x, y, z: O + Q @ v(x * G_, y * G_, z * G_); g = G_ * k
    # the man: scaled hide over a wrestler's body, a neck like a bull's, a tail
    body = b.piece('cuerpo', .0044, 21000, (-.62, -.01, -1.02), (.62, 1.86, .46), .03); body.mesh_in(b.B[0], b.B[1], 'hide'); body.cut(union(ball(HC + v(0, .03, 0), v(.15, .17, .2)), *[ball(J['Weapon' + q] + v(0, -.0, .02), .12 * k) for q in 'LR']))
    body.add(path([N * (0, 1, 1) - v(0, .060, .020), N * (0, .5, .5) + HC * .5 + v(0, .010, -.026), Y(0, -.010, -.050)], [.112 * k, .088 * k, .072 * k], 6), 'hide', 'Neck', .05 * k); body.pair(path([J['ArmL'] * .75 + v(0, .045, -.03), N * (0, 1, 1) + v(.060, .020, -.040), Y(.045, -.01, -.06)], [.052 * k, .054 * k, .032 * k], 6), 'hide', 'ClavicleL', .04 * k)
    t = [J['Pelvis'] * (0, 1, 1) + v(0, .015, -.05), *[J[f'Tail{i}'] for i in (1, 2, 3, 4)], J['Tail4'] + v(.10, .02, -.17)]; R = (.092, .076, .056, .040, .025, .004); [body.add(path(t[i:i + 2], [R[i] * k, R[i + 1] * k], 4), 'hide', ('Pelvis', 'Tail1', 'Tail2', 'Tail3', 'Tail4')[i], .022 * k) for i in range(5)]
    line = curve(t, 7)
    for i in range(3, len(line) - 2): u = i / len(line); d = unit(line[i + 1] - line[i - 1]); up = unit(V(0, 1, 0) - d * d[1]); r = np.interp(u * 5, range(6), R) * k; h = .050 * (1 - u) * k + .012; body.add(path([line[i] + up * r * .8, line[i] + up * (r + h * .6) + d * h * .3, line[i] + up * (r + h) + d * h * .85], [.014 * (1.2 - u), .009 * (1.2 - u), .0012], 5, (tuple(np.cross(d, up)), .55)), 'horn', f'Tail{min(1 + int(u * 4.4), 4)}', .005)
    e = t[-1] - v(.03, -.004, -.05); [body.add(path([e, e + v(.050 * s + .02, .026, -.045), e + v(.105 * s + .05, .020, -.150)], [.015 * k, .013 * k, .0012], 6, ((0, 1, 0), .5)), 'horn', 'Tail4', .006) for s in (1, -1)]
    for i in range(9): y = 1.45 - .062 * i; p = body.fall(v(0, y, -.5), (0, 0, 1), .6); h = (.066 - .004 * i) * k; body.add(path([p + v(0, 0, .010), p + V(0, h * .35, -h * .7), p + V(0, -h * .1, -h * 1.25)], [.017 * k, .011 * k, .0012], 6, ((1, 0, 0), .55)), 'horn', 'Chest' if y > 1.12 else 'Spine', .006)  # spines down his back
    for q, s in (('L', 1), ('R', -1)):
        E, S0 = J['Forearm' + q], J['Shin' + q]; body.add(path([E + v(.0, .0, -.040), E + v(.018 * s, .030, -.100), E + v(.020 * s, .085, -.145)], [.024 * k, .015 * k, .0012], 6), 'horn', 'Forearm' + q, .008 * k); f, to = J['Foot' + q], J['Toes' + q]
        for a in (-1., -.33, .33, 1.): d = V(np.sin(a * .42 + .14 * s), 0, np.cos(a * .42 + .14 * s)); o = to * (1, 0, 1) + V(0, .032, .0) * k + d * .045 * k; body.add(path([o - d * .05 * k + V(0, .012, 0), o + d * .030 * k + V(0, .010, 0), o + d * .062 * k - V(0, .008, 0)], [.024 * k, .025 * k, .019 * k]), 'fine', 'Toes' + q, .012 * k).add(path([o + d * .060 * k, o + d * .100 * k + V(0, .012, 0), o + d * .135 * k - V(0, .026, 0)], [.0155 * k, .0125 * k, .0012]), 'claw', 'Toes' + q, .003)
    body.cut(half((0, 1, 0), (0, .0, 0)))

    # the head: long jaws, horns laid back, a mane of spikes
    head = Piece('cabeza', .0027, Y(-.36, -.34, -.62), Y(.36, .46, .50), 17000, 'Head', blend=.016); head.rigid = None
    head.add(limb(HC * .55 + N * (0, .45, .45) + v(0, 0, -.022), Y(0, .0, -.03), .088 * k, .078 * k), 'fine', 'Neck', .03).add(ball(Y(0, .012, .02), v(.100 * G_, .084 * G_, .116 * G_), Q), 'fine', 'Head', .03)
    head.add(path([Y(0, .022, .06), Y(0, .024, .18), Y(0, .004, .315)], [.078 * g, .056 * g, .046 * g], 8, ((0, 1, 0), 1.2)), 'fine', 'Head', .03).pair(path([Y(.050, .054, .00), Y(.070, .062, .095), Y(.036, .046, .20)], [.026 * g, .027 * g, .011 * g]), 'fine', 'Head', .014).pair(ball(Y(.084, -.014, .02), v(.036 * G_, .050 * G_, .064 * G_), Q), 'fine', 'Head', .02)
    head.pair(ball(Y(.027, .034, .322), v(.022 * G_, .019 * G_, .026 * G_), Q), 'fine', 'Head', .010).cuts(ball(Y(.036, .040, .345), v(.0105 * G_, .0075 * G_, .014 * G_), Q), .003, 'void'); head.cuts(ball(Y(.074, .030, .096), v(.022 * G_, .017 * G_, .026 * G_), Q), .006).pair(ball(Y(.0635, .030, .097), .0225 * g), 'eye', 'Head').pair(path([Y(.062, .052, .060), Y(.084, .050, .098), Y(.064, .040, .142)], [.010 * g, .013 * g, .006 * g]), 'fine', 'Head', .005)
    head.cut(union(box(Y(0, -.050, .22), v(.041 * G_, .020 * G_, .16 * G_), Q, .010), box(Y(0, -.050, .10), v(.052 * G_, .016 * G_, .06 * G_), Q, .008)), .005, 'gum'); JQ = Q @ euler(8); A = O + Q @ v(0, -.045 * G_, .045 * G_); Z = lambda x, y, z: A + JQ @ v(x * G_, y * G_, z * G_)
    head.pair(path([Z(.070, .010, -.045), Z(.062, -.028, .05), Z(.041, -.034, .16), Z(.014, -.030, .265)], [.032 * g, .031 * g, .025 * g, .021 * g]), 'fine', 'Jaw', .010).add(path([Z(0, -.045, .02), Z(0, -.043, .13), Z(0, -.036, .26)], [.040 * g, .034 * g, .024 * g], 6, ((0, 1, 0), 1.5)), 'fine', 'Jaw', .016).add(path([Z(0, -.018, .02), Z(0, -.010, .12), Z(0, -.014, .21)], [.027 * g, .024 * g, .011 * g], 6, ((0, 1, 0), 1.6)), 'tongue', 'Jaw', .003)
    for i in range(3): head.pair(path([Z(.030 - .006 * i, -.055, .20 - .07 * i), Z(.036 - .006 * i, -.090, .185 - .07 * i), Z(.036, -.128 + .012 * i, .150 - .07 * i)], [.013 * g, .009 * g, .0010], 5), 'horn', 'Jaw', .004)  # a goatee of spines
    for i in range(8):
        z = .075 + .031 * i; w = .047 - .020 * (z / .31) ** 2 - .004; big = (1.5, 1.9, 1.2, .85, 1., .8, 1.4, 1.5)[7 - i]; head.pair(path([Y(w, -.030, z), Y(w * 1.04, -.050 - .008 * big, z + .004), Y(w * .98, -.054 - .019 * big, z - .002)], [.0098 * g, .0074 * g * big ** .3, .0009]), 'tooth', 'Head', .0015)
        z = .055 + .027 * i; w = .054 - .036 * (z / .265) ** 1.6; big = (1.3, 1.7, 1.1, .8, .9, .7, .8, .9)[7 - i]; head.pair(path([Z(w, -.018, z), Z(w * 1.02, .004 + .006 * big, z + .003), Z(w * .96, .006 + .017 * big, z - .003)], [.0092 * g, .0068 * g * big ** .3, .0009]), 'tooth', 'Jaw', .0015)
    for x, y, z, a, c, d, r in ((.056, .066, -.02, (.120, .155, -.13), (.175, .200, -.31), (.150, .315, -.46), .034), (.088, .030, -.045, (.175, .055, -.13), (.235, .060, -.25), (.250, .115, -.36), .023), (.090, -.018, -.035, (.155, -.035, -.10), (.195, -.055, -.19), (.200, -.035, -.27), .017)): head.pair(path([Y(x, y, z), Y(*a), Y(*c), Y(*d)], [r * g, r * .86 * g, r * .58 * g, .0014], 8), 'horn', 'Head', .008)
    H = lambda u: curve([Y(.056, .066, -.02), Y(.120, .155, -.13), Y(.175, .200, -.31), Y(.150, .315, -.46)], 10)[int(u * 30)]
    for u, r in ((.30, .031), (.36, .0295), (.58, .0235)): c, d = H(u), unit(H(u + .06) - H(u - .06)); head.add(ring(c, d, r * g, .0068 * g, 2.0), 'gold', 'Head').add(mirror(ring(c, d, r * g, .0068 * g, 2.0)), 'gold', 'Head')
    for i in range(7): z = .105 - .052 * i; h = (.050 + .055 * np.sin(np.pi * min((i + 1) / 5.5, 1))) ; head.add(path([Y(0, .070 + .016 * min(i, 2) - .012 * max(i - 3, 0), z), Y(0, .095 + h * .8 - .020 * max(i - 3, 0), z - .045 - h * .3), Y(0, .085 + h * 1.35 - .030 * max(i - 3, 0), z - .085 - h * .95)], [.022 * g, .015 * g, .0012], 6, ((1, 0, 0), .5)), 'horn', 'Head', .006)

    # wings: black, torn, a claw at each wrist
    wings = Piece('alas', .0050, (-1.60, .50, -.52), (1.60, 2.10, .10), 19000, blend=.05); X = lambda x, y, z: V(x, N[1] + y, N[2] + z)
    for m, s in ((1, 'L'), (-1, 'R')): wing(wings, J, s, [X(1.42 * m, .10, -.17), X(1.30 * m, -.36, -.24), X(1.00 * m, -.68, -.28), X(.62 * m, -.80, -.29)], X(.09 * m, -.50, -.15), 'web', 'fine', .0050, .0225, 'claw', .26, .07, .10, seed=31 + m)

    # harness, breeches and greaves: dark steel with a green light in it, gold wherever it shows
    arn = b.piece('arnes', .0040, 15000, (-.62, .46, -.36), (.62, 1.64, .42), .012); S = b.form
    ch = union(*[ball(V(.082 * s, N[1] / k - .165, .08) * k, v(.090, .080, .16)) for s in (1, -1)]); b.cover(arn, both(ch, half((0, 0, -1), v(0, 0, .0))), 'steel', .012, .012, .0036, 'Chest')
    P = lambda *q: [(lambda p: p + S.grad(np.array([p], F))[0][0] * .010)(S.snap(np.array([[x * k, y * k, z * k]], F), 40)[0]) for x, y, z in q]; ny = N[1] / k
    for s in (1, -1): arn.add(path(P((.075 * s, ny + .0, -.10), (.110 * s, ny + .005, -.01), (.085 * s, ny - .08, .12), (.0, ny - .20, .15), (-.105 * s, ny - .32, .10), (-.150 * s, ny - .36, .0), (-.09 * s, ny - .30, -.13), (.0, ny - .16, -.14)), .0160 * k, 7, ((0, 0, 1), .55)), 'strap', 'Chest', .002)
    c = P((0, ny - .195, .15))[0]; arn.add(ball(c + v(0, 0, .010), v(.046, .046, .017)), 'gold', 'Chest', .003).add(ball(c + v(0, 0, .022), v(.026, .026, .014)), 'edge', 'Chest', .001); [arn.add(path([c + (euler(0, 0, a) @ V(0, 1, 0)) * r * k + v(0, 0, z) for r, z in ((.040, .010), (.066, .010), (.088, .002))], [.010 * k, .007 * k, .0012], 4), 'gold', 'Chest', .002) for a in range(0, 360, 45)]
    for s, q in ((1, 'L'), (-1, 'R')):
        A, E = J['Arm' + q], J['Forearm' + q]; big = s < 0  # one great shoulder; the other he shows
        for i in range(5 if big else 2): r = v(.122 - .009 * i, .086, .122 - .008 * i) * (1 if big else .82); plated(arn, A + v((.006 + .010 * i) * s, .028 - .036 * i, 0), r, euler(0, 0, -20 * s), 'steel' if i % 2 == 0 else 'dark', 'Arm' + q, half((-.36 * s, -1, 0), A + v(-.01 * s, .018 - .037 * i, 0)), .0105 * k); e_ = A + v((.010 + .010 * i) * s, .018 - .036 * i, 0)
        if big: [arn.add(path([A + v(x * s, .060, z), A + v((x + .030) * s, .115, z * 1.15), A + v((x + .020) * s, .190, z * 1.35)], [.0190 * k, .0140 * k, .0012], 6), 'claw', 'Arm' + q, .006 * k).add(ring(A + v((x + .010) * s, .080, z * 1.05), (.45 * s, 1, z), .0195 * k, .0050 * k, 1.7), 'gold', 'Arm' + q) for x, z in ((.055, .066), (.075, .0), (.055, -.068))]
        else: [b.cover(arn, band(q, a, .009), 'gold', .010, .010, .002, 'Arm' + q) for a in (.52, .66)]
        b.cover(arn, b.arm(q, 1.16, 1.84, .085), 'steel', .013, .013, .0, 'Forearm' + q); [b.cover(arn, band(q, a, w_), 'gold', .021, .009, .002, 'Forearm' + q) for a, w_ in ((1.10, .014), (1.52, .006), (1.86, .014))]
    arn.add(path([v(np.sin(t) * .118, ny - .012 - .034 * np.cos(t), .012 + np.cos(t) * .104) for t in np.linspace(.35, 2 * np.pi - .35, 22)], .0165 * k, 5), 'gold', 'Chest', .002); [arn.add(ball(v(.040 * s, ny - .046, .116), .0225 * k), 'gold', 'Chest', .003) for s in (1, -1)]  # a torc
    leg = b.piece('calzas', .0046, 15000, (-.40, -.01, -.34), (.40, 1.04, .38), .016); base = union(*[b.leg(q, -.12, 1.42, .135) for q in 'LR'], box((0, J['Pelvis'][1] + .02 * k, 0), v(.22, .09, .24), r=.04)); b.cover(leg, base, 'breech', .012, .030)
    for s, q in ((1, 'L'), (-1, 'R')):
        T, S0, F0 = J['Thigh' + q], J['Shin' + q], J['Foot' + q]; at_ = lambda u: S0 * (1 - u) + F0 * u
        for i, u in enumerate((-.42, -.26, .10, .24, .36)): c = S0 + (T - S0) * -u if u < 0 else at_(u); leg.add(ring(c + v(.004 * s, 0, .004), (.22 * (-1) ** i, 1, .28 * (-1) ** (i // 2)), (.094 - .022 * (u > 0) - .020 * max(u, 0)) * k, .0205 * k, 1.35), 'breech', 'Thigh' + q if u < 0 else 'Shin' + q, .035 * k)  # cloth gathered in rolls
        b.cover(leg, b.leg(q, 1.34, 1.90, .105), 'steel', .014, .014, .0, 'Shin' + q); [b.cover(leg, band(q, a, .013, .12, True), 'gold', .023, .010, .002, 'Shin' + q) for a in (.36, .86)]; kn = S0 + v(0, .018, .058); leg.add(plate([(0, -.085), (.048, -.030), (.056, .030), (.0, .088), (-.056, .030), (-.048, -.030)], kn + v(0, 0, .020), (1, 0, 0), (0, 1, .12), .020 * k, .6, .9), 'steel', 'Shin' + q, .004).add(path([kn + v(0, .010, .022), kn + v(0, .034, .070), kn + v(0, .092, .092)], [.018 * k, .012 * k, .0012], 6), 'claw', 'Shin' + q, .005)
    sk = b.piece('faldon', .0044, 5200, (-.34, .16, -.34), (.34, 1.02, .36)); b.skirt(sk, 'sash', b.WY / k - .005, .34, (.132, .195), folds=(7, .016), ragged=.035, thick=.0060)
    sk.cut(Prim((-9,) * 3, (9,) * 3, lambda x, y, z: np.maximum((np.abs(np.abs(np.arctan2(x, z)) - F(np.pi / 2)) - F(.95)) * np.sqrt(x * x + z * z + F(1e-6)), y - F(b.WY - .075 * k)))); sk.weigh = b.follow(.30)  # open at both hips: a tail of cloth before and another behind
    gear = Piece('cinto', .0028, v(-.28, .56, -.28), v(.28, 1.10, .34), 6000, blend=.006); gear.bones = []; b.belt(gear, 'strap', b.WY - .040 * k, .026, .034, .013, None, bone='Pelvis'); c = V(0, b.WY - .042 * k, b.z(0, b.WY - .042 * k) + .052 * k); gear.add(ball(c, v(.052, .046, .016)), 'gold', 'Pelvis').add(ring(c + v(0, 0, .012), (0, 0, 1), .035 * k, .0050 * k), 'dark', 'Pelvis').add(ball(c + v(0, 0, .012), v(.020, .026, .012)), 'edge', 'Pelvis')
    for i in range(9): a = -1.9 + i * .475; p = V(np.sin(a) * .172 * k, b.WY - .066 * k, np.cos(a) * .150 * k); gear.add(limb(p, p - v(0, .030, 0), .0035 * k), 'gold', 'Pelvis').add(ball(p - v(0, .040, 0), v(.0135, .0135, .005), euler(0, np.degrees(a))), 'gold', 'Pelvis') if abs(a) > .3 else None
    a = 1.12; o = V(np.sin(a), 0, np.cos(a)); c = V(0, b.WY - .165 * k, 0) + o * .190 * k; R_ = euler(0, np.degrees(a)); gear.add(path([V(0, b.WY - .05 * k, 0) + o * .168 * k, c + v(0, .058, 0)], .0045 * k), 'gold', 'Pelvis').add(both(ball(c, v(.056, .056, .012), R_), ball(c, .055 * k)), 'gold', 'Pelvis').add(ball(c + o * .008 * k, v(.043, .043, .0085), R_), 'mirror', 'Pelvis').add(limb(c - v(0, .055, 0), c - v(0, .115, 0), .0095 * k, .0075 * k), 'gold', 'Pelvis', .002)  # the mirror

    # the glaive
    w = J['WeaponR']; q = lambda x, y, z=0.: w + V(x, y, z) * k; gl = Piece('guja', .0032, q(-.20, -.84, -.07), q(.34, 1.24, .07), 10500, 'WeaponR', blend=.003); haft(gl, w, -.80 * k, .60 * k, .0155 * k, 'haft', [y * k for y in (-.42, -.10, -.06, .06, .10, .34, .46)], 'gold', .0)
    out = curve([(.016, .56), (.105, .585), (.205, .700), (.235, .850), (.190, 1.020), (.075, 1.195)], 5); inn = curve([(.075, 1.195), (.090, 1.030), (.060, .900), (.012, .820), (-.022, .770), (-.030, .700)], 5); hook = np.array([(-.080, .735), (-.150, .800), (-.118, .700), (-.060, .625), (-.018, .56)]); prof_ = np.vstack([out, inn[1:], hook])
    mid = prof_.mean(0); small = np.vstack([curve([(.012, .575), (.090, .608), (.172, .712), (.198, .850), (.160, 1.000), (.080, 1.140)], 5), inn[4:-1] * 1., np.array([(-.060, .710), (-.100, .738), (-.082, .690), (-.045, .640), (-.012, .575)])])
    gl.add(plate(prof_ * k, w, (1, 0, 0), (0, 1, 0), .0125 * k, .9), 'edge').add(plate(small * k, w, (1, 0, 0), (0, 1, 0), .0225 * k, .35), 'steel'); gl.cut(ball(q(.092, .800), v(.026, .034, .05)), .003); gl.add(ring(q(.092, .800), (0, 0, 1), .031 * k, .0050 * k), 'gold')
    gl.add(path([q(0, .47), q(0, .57), q(.030, .66), q(.055, .74)], [.024 * k, .027 * k, .020 * k, .006 * k], 6, ((0, 0, 1), .75)), 'dark', None, .004).add(path([q(.0, .56), q(-.045, .54), q(-.075, .49)], [.013 * k, .009 * k, .0012]), 'gold', None, .003).add(gem(q(0, -.84), (0, 1, 0), .022 * k, .055 * k, .075 * k, 4, .1), 'steel').add(ring(q(0, -.79), (0, 1, 0), .019 * k, .006 * k, 1.8), 'gold')
    return [body, head, wings, arn, leg, sk, gear, b.hands('fine', .10), gl]
