"""Custodio del Cáliz (La liturgia carmesí): the men who swore to guard the cup emptied themselves so that it would fit. What walks is their harness, sewn together with what they were asked to keep."""
import matter as M
from wardrobe import *
from golem import disc, plated, rivets

b = Body('cupwarden', 1.60, dict(gender=1., age=.5, muscle=.78, weight=.5, height=.6), {}, dict(hand_=(1.08, 1.04)), dict(), open_arms=22)
J, BONES, k, HC = b.J, b.BONES, b.k, b.HC; PLAN = 'biped'; STYLE = dict(stance='maul', stoop=5, wide=1.12, step=1.06, sway=.6, stiff=.8, jaw=0, lie=.2); FACE = (None, .60); TURN = 24; POSTER = ('heavy', .40, -28, 2)


def chased(m, seed=5, size=.034):
    """Plate with a worn engraving."""
    cut = lambda P: M.vines(P, size, seed)
    def paint(s): a = m.paint(s); g = cut(s.P) * .55; return M.mix(a[0], M.C(.035, .026, .026), g), a[1] + .15 * g, a[2] * (1 - .4 * g)
    return M.Matter(paint, m.relief, lambda P: m.micro(P) - .0020 * cut(P))
def runs(m):
    """What spills over the brim of the helm has dried down the breast."""
    def paint(s):
        a = m.paint(s); q = (s.P - HC) / k; ang = np.arctan2(q[:, 0], q[:, 2]); n = noise(np.stack([ang * .10, q[:, 1] * .08, ang * 0], 1).astype(F), .012, 6) + .4 * noise(np.stack([ang * .10, q[:, 1] * 0, ang * 0], 1).astype(F), .03, 2); t = step(.30, .62, n + .55 * step(-.30, .16, q[:, 1]) - .35) * step(-.75, -.1, q[:, 1]); return M.mix(a[0], M.C(.17, .012, .018), .88 * t), a[1] * (1 - t) + .30 * t, a[2] * (1 - t)
    return M.Matter(paint, m.relief, m.micro)
black = M.iron(.04, (.125, .118, .128), 1.1)
MATS = dict(plate=runs(chased(black)), dull=M.iron(.16, (.150, .142, .148), 1.3), rim=M.metal((.40, .29, .13), (.82, .64, .35), (.06, .04, .022), .42), mail=M.mail(), garnet=M.cloth((.170, .022, .032), (.38, .070, .078), .008, 1.), strap=M.leather(), haft=M.wood((.12, .080, .055), (.34, .24, .16)),
            blood=M.crystal((.20, .006, .012), (.74, .05, .05), (.60, .022, .030), .9), thread=M.crystal((.30, .01, .02), (.78, .08, .08), (.58, .02, .03), .9), coal=M.glow((1., .50, .16), 1.), void=M.flat((.018, .010, .012), .95))


def lathe(c, prof, thick, open_=None):
    """A vessel turned round the vertical through c. prof: (height, radius) from the bottom up."""
    y_, r_ = (np.array(a, F) * F(k) for a in zip(*prof)); R = r_.max() + thick; lo, hi = y_[0], y_[-1]
    def f(x, y, z): h = y - F(c[1]); d = np.maximum(np.abs(np.sqrt((x - F(c[0])) ** 2 + (z - F(c[2])) ** 2) - np.interp(h, y_, r_).astype(F)) - F(thick / 2), np.maximum(lo - h, h - hi)) * F(.78); return d
    return Prim(c + V(-R, lo, -R), c + V(R, hi, R), f)


def pieces():
    v = b.V; at = lambda x, y, z: HC + v(x, y, z); rng = np.random.default_rng(8)
    # the helm: a cup with a visor, open at the top and full to the brim
    he = Piece('yelmo', .0026, at(-.19, -.20, -.19), at(.19, .30, .20), 9000, 'Head', blend=.004); c = at(0, -.006, .004)
    prof = [(-.158, .066), (-.142, .078), (-.115, .090), (-.07, .1010), (-.01, .1090), (.05, .1145), (.10, .1200), (.140, .1275), (.158, .1330)]; body_ = lathe(c, prof, .0085 * k); he.add(body_, 'plate')
    keel = lambda y: c[2] + np.interp(y, *zip(*prof)) * k
    he.add(path([(0, c[1] + y * k, keel(y) + .0012) for y in (-.140, -.10, -.04, .02, .07, .125)], [.0060 * k, .0072 * k, .0078 * k, .0074 * k, .0062 * k, .0040 * k], 5), 'plate', None, .012 * k)
    for s in (1, -1):  # a drooping eye slot on each side of the keel, and breaths under it
        he.cut(path([c + V(np.sin(a) * .111, y, np.cos(a) * .111) * k for a, y in ((.13 * s, .010), (.42 * s, .021), (.82 * s, .012))], [.0074 * k, .0112 * k, .0060 * k], 6), .001, 'void')
        for i in range(4):
            for j in range(3 - i // 2): a = (.24 + .17 * j + .06 * (i % 2)) * s; he.cut(limb(c + V(np.sin(a) * .085, -.050 - .021 * i, np.cos(a) * .085) * k, c + V(np.sin(a) * .125, -.050 - .021 * i, np.cos(a) * .125) * k, .0036 * k), .0006, 'void')
    for y, r, q in ((.158, .1330, .0078), (.108, .1215, .0050), (-.150, .0740, .0085), (.052, .1155, .0050)): he.add(ring(c + v(0, y, 0), (0, 1, 0), r * k, q * k, 1.3), 'rim', None, .002)
    he.add(disc(c + v(0, .085, 0), c + v(0, .146, 0), .112 * k, .1265 * k), 'blood')
    for i in range(12): a = i * np.pi / 6; he.add(ball(c + V(np.sin(a) * .1275, .133, np.cos(a) * .1275) * k, .0062 * k), 'rim', None, .001)
    for a, L in ((.02, .06), (-1.15, .19), (1.9, .20), (2.9, .13), (-2.2, .18), (-1.6, .08), (1.12, .13)):  # it runs over
        e = V(np.sin(a), 0, np.cos(a)); ys = [.146, .166, *[.150 - L * t for t in (0, .25, .5, .75, 1)]]; rs = [.118, .134, *[np.interp(y, *zip(*prof)) + .006 for y in ys[2:]]]; he.add(path([c + e * r * k + v(0, y, 0) for y, r in zip(ys, rs)], [.0050 * k, .0066 * k, .0058 * k, .0050 * k, .0046 * k, .0044 * k, .0074 * k], 5), 'blood', None, .003)
    he.add(ball(c + v(0, .004, .040), v(.045, .030, .030)), 'thread')  # the light behind the visor
    # what holds the harness together: threads where there should be a neck, elbows, knees, a waist
    th = b.piece('hilos', .0032, 9000, (-.50, .15, -.30), (.50, 1.60, .30), .02)
    def skein(a, z, r0, n, r=.0050, bone=None, turn=1.6, seed=0):
        a, z = V(*a), V(*z); d = unit(z - a); u = unit(np.cross(d, (.1, .2, 1))); w = np.cross(d, u); g = np.random.default_rng(seed)
        for i in range(n): h = i * 6.283 / n; j = g.uniform(.7, 1.2); th.add(path([a + (z - a) * t + (u * np.cos(h + turn * t) + w * np.sin(h + turn * t)) * r0 * k * (1 - .55 * np.sin(np.pi * t)) * j for t in np.linspace(0, 1, 6)], r * k * g.uniform(.7, 1.3), 4), 'thread', bone, .004)
    skein(J['Chest'] + v(0, .12, 0), HC + v(0, -.10, 0), .060, 11, .0066, 'Neck', 1.2); skein(J['Pelvis'], J['Chest'], .062, 12, .0070, 'Spine', 1.2, 1)
    for q in 'LR':
        A, E, H = J['Arm' + q], J['Forearm' + q], J['Hand' + q]; T, K, An = J['Thigh' + q], J['Shin' + q], J['Foot' + q]
        skein(A * .4 + E * .6, E, .036, 7, .0056, 'Arm' + q, 1, 2); skein(E, E * .55 + H * .45, .034, 7, .0056, 'Forearm' + q, 1, 3); skein(T * .3 + K * .7, K, .050, 8, .0062, 'Thigh' + q, 1, 4); skein(K, K * .65 + An * .35, .030, 7, .0062, 'Shin' + q, 1, 5); th.add(limb(A, A * .5 + E * .5, .026 * k), 'void', 'Arm' + q).add(limb(T, T * .5 + K * .5, .045 * k), 'void', 'Thigh' + q)
    # cuirass, breached in the middle: a cup-shaped hole with nothing behind but the light of what it carries
    cu = b.piece('coraza', .0040, 12500, (-.30, .78, -.28), (.30, 1.44, .32), .02); tor = both(b.torso(low=.05, high=-.050), box((0, .95 * k, 0), v(.178, .6, .3))); b.cover(cu, tor, 'plate', .020, .013, 0, 'Chest'); cu.add(less(ball(v(0, 1.19, .060), v(.142, .125, .092)), ball(v(0, 1.19, .048), v(.128, .112, .092))), 'plate', 'Chest', .03 * k)
    y0 = 1.185; zf = cu.fall(v(.070, y0, .6), (0, 0, -1))[2]; cupo = plate([(x * k, y * k) for x, y in ((-.066, .070), (.066, .070), (.060, .026), (.039, -.008), (.015, -.026), (.015, -.056), (.044, -.078), (-.044, -.078), (-.015, -.056), (-.015, -.026), (-.039, -.008), (-.060, .026))], V(0, y0 * k, zf), (1, 0, 0), (0, 1, 0), .20 * k, .02)
    cu.add(both(grow(cupo, .0085 * k), Prim(v(-.1, 1, 0), v(.1, 1.4, .4), lambda x, y, z: np.abs(cu.sample(np.stack([np.broadcast_to(a, np.broadcast_shapes(x.shape, y.shape, z.shape)).ravel() for a in (x, y, z)], 1)).reshape(np.broadcast_shapes(x.shape, y.shape, z.shape))) - F(.0055 * k))), 'rim', 'Chest'); cu.cut(cupo, .001, 'void'); [cu.add(path([v(x, y0 + .13, .0), v(-x * .7, y0 + .04, .050), v(x * .9, y0 - .03, .045), v(-x, y0 - .13, .0)], [.0060 * k, .0080 * k, .0074 * k, .0060 * k], 6), 'thread', 'Chest', .003) for x in (-.050, -.028, -.010, .014, .032, .052)]; cu.add(ball(v(0, y0 + .015, .0), v(.052, .060, .034)), 'blood', 'Chest')
    out = lambda x, y: cu.fall(v(x, y, .6), (0, 0, -1))
    for s in (1, -1): cu.add(path([out(x * s, y) for x, y in ((.150, 1.330), (.120, 1.275), (.108, 1.18), (.092, 1.085))], .0052 * k, 6), 'rim', 'Chest', .002); rivets(cu, [out((.135 - .012 * i) * s, 1.335 - .075 * i) + v(0, 0, .002) for i in range(3)], .0066 * k, 'rim', 'Chest')
    for i in range(4): b.cover(cu, both(box((0, b.WY + (.045 - .036 * i) * k, 0), v(.21, .0215, .3), euler(3), .003), box((0, .9 * k, 0), v(.195, .5, .3))), 'dull' if i % 2 else 'plate', .022 + .0060 * i, .0110, .0028, 'Spine' if i < 2 else 'Pelvis')
    go = b.piece('gola', .0034, 4200, (-.22, 1.22, -.20), (.22, 1.60, .22)); [plated(go, V(0, b.NY + (.006 - .034 * i) * k, .004), v(.098 + .026 * i, .058, .096 + .020 * i), euler(7), 'dull' if i else 'plate', 'Neck' if i == 0 else 'Chest', half((0, -1, 0), (0, b.NY + (-.006 - .036 * i) * k, 0)), .010 * k) for i in range(3)]; go.cut(limb(V(0, b.NY - .1 * k, 0), V(0, b.NY + .12 * k, .01), .078 * k), .002); go.add(ring(V(0, b.NY + .044 * k, .010), (0, 1, .10), .083 * k, .0055 * k, 1.3), 'rim', 'Neck', .002)
    # limbs: only the plate
    ar = b.piece('brazos', .0036, 11000, (-.56, .45, -.24), (.56, 1.50, .26), .018); ar.bones = []
    for q, s in (('L', 1), ('R', -1)):
        A, E, H = J['Arm' + q], J['Forearm' + q], J['Hand' + q]; b.cover(ar, b.arm(q, .12, .74, .085), 'dull', .012, .010, .0028, 'Arm' + q); b.cover(ar, b.arm(q, 1.24, 1.90, .080), 'plate', .012, .010, .0030, 'Forearm' + q)
        ar.add(less(ball(E + v(.004 * s, .004, -.006), v(.052, .050, .052)), union(ball(E + v(0, 0, .0), v(.043, .042, .044)), ball(E + v(-.01 * s, -.01, .055), v(.05, .06, .045)))), 'plate', 'Forearm' + q).add(plate([(-.034 * k, -.02 * k), (.0, -.052 * k), (.034 * k, -.02 * k), (.026 * k, .03 * k), (0, .046 * k), (-.026 * k, .03 * k)], E + v(.052 * s, .002, -.004), (0, .1, 1), (0, 1, 0), .007 * k, .3), 'plate', 'Forearm' + q, .006).add(ball(E + v(.057 * s, .002, -.004), .0090 * k), 'rim', 'Forearm' + q, .002)
        for i, (rr, y, m) in enumerate(((.112, .030, 'plate'), (.103, -.020, 'dull'), (.094, -.064, 'plate'))): cc = A + v((.006 + .013 * i) * s, y, -.002); ax = euler(0, 0, -24 * s); e_ = ball(cc, v(rr, rr * .74, rr * 1.02), ax); o_ = half((-.42 * s, -1, 0), A + v(-.02 * s, y - .006, 0)); ar.add(both(less(e_, grow(e_, -.0090 * k)), o_), m, 'Arm' + q, .002); ar.add(both(both(grow(e_, .0035 * k), less(box(A, v(.3, .3, .3)), grow(e_, -.0110 * k))), box(A + v(-.02 * s, y - .006, 0) + unit(V(.42 * s, 1, 0)) * .0045 * k, v(.3, .0050, .3), euler(0, 0, -np.degrees(np.arctan(.42)) * s), .001)), 'rim', 'Arm' + q)
        H_, W_ = J['Hand' + q], J['Weapon' + q]; rr = H_ * .80 + E * .20; ar.add(ring(rr, H - E, .048 * k, .0060 * k, 1.8), 'rim', 'Forearm' + q)
        for i in range(3): t = .15 + .28 * i; p = H_ * (1 - t) + W_ * t + v(.024 * s, .004, 0); ar.add(ball(p, v(.017, .021, .040)), 'dull', 'Hand' + q, .002)
    lg = b.piece('piernas', .0040, 9000, (-.36, -.01, -.24), (.36, 1.00, .30)); lg.bones = []
    for q, s in (('L', 1), ('R', -1)):
        K, An = J['Shin' + q], J['Foot' + q]; b.cover(lg, b.leg(q, .22, .80, .120), 'dull', .010, .010, .0028, 'Thigh' + q); b.cover(lg, b.leg(q, 1.18, 1.92, .100), 'plate', .010, .010, .0030, 'Shin' + q); lg.add(less(ball(K + v(0, .004, .018), v(.064, .066, .056)), union(ball(K + v(0, .004, .008), v(.056, .058, .050)), box(K + v(0, 0, -.06), v(.1, .1, .06)))), 'plate', 'Shin' + q, .002).add(limb(K + v(0, .030, .070), K + v(0, -.024, .072), .0085 * k, .0040 * k), 'rim', 'Shin' + q, .008)
        lg.add(path([lg.fall((*(K * (1 - t) + An * t)[:2], .6), (0, 0, -1), .8) for t in (.22, .40, .60, .80)], [.0052 * k, .0068 * k, .0060 * k, .0044 * k], 5), 'rim', 'Shin' + q, .003)
    b.boots(lg, 'dull', 1.86, 'strap', .008, .014)
    for q in 'LR':
        f, t = J['Foot' + q], J['Toes' + q]
        for i in range(4): u = .1 + .27 * i; p = f * (1 - u) + t * u + v(0, .010 - .012 * u, .012 + .02 * u); lg.add(both(less(ball(p, v(.047, .040, .046)), ball(p, v(.041, .034, .040))), half((0, -1, .35), p + v(0, .006, 0))), 'plate', 'Foot' + q, .001)
    sk = b.piece('faldar', .0044, 7200, (-.36, .10, -.36), (.36, 1.05, .36)); b.skirt(sk, 'mail', b.WY / k - .035, .60, (.142, .212), folds=(9, .006), ragged=.010, flare=.066, thick=.0062); b.skirt(sk, 'garnet', b.WY / k - .055, .27, (.112, .210), folds=(8, .016), ragged=.055, flare=.05, thick=.0060, slit=(np.pi / 2, .55), seed=3.); sk.weigh = b.follow(.42)
    ta = b.piece('escarcelas', .0036, 4600, (-.30, .50, -.26), (.30, 1.14, .32)); ta.bones = []
    for s, q in ((1, 'L'), (-1, 'R')):
        for i in range(3): c0 = v(.098 * s, .905 - .062 * i, .118 + .012 * i); ta.add(plate([(-.062 * k, .038 * k), (.062 * k, .038 * k), (.066 * k, -.030 * k), (.0, -.048 * k), (-.066 * k, -.030 * k)], c0, (1, 0, -.55 * s), (0, 1, -.16), .0095 * k, .25), 'plate' if i % 2 == 0 else 'dull', 'Pelvis' if i == 0 else 'Thigh' + q, .001); ta.add(ball(c0 + v(-.044 * s, .020, .030), .0062 * k), 'rim', 'Pelvis' if i == 0 else 'Thigh' + q)
    b.belt(ta, 'strap', b.WY - .050 * k, .020, .046, .011, 'rim', bone='Pelvis')
    # the censer he strikes with, still lit
    w = J['WeaponR']; q = lambda x, y, z=0.: w + V(x, y, z) * k; st = Piece('incensario', .0032, q(-.16, -.56, -.16), q(.16, .86, .16), 10500, 'WeaponR', blend=.004); haft(st, w, -.52 * k, .52 * k, .0155 * k, 'haft', [y * k for y in (-.09, -.04, .02, .08, .30)], 'strap'); st.add(ball(q(0, -.53), v(.024, .028, .024)), 'rim', None, .003); o = q(0, .665); R_ = .105 * k
    st.add(disc(q(0, .46), q(0, .555), .023 * k, .034 * k), 'plate', None, .002).add(less(ball(o, R_), ball(o, R_ - .010 * k)), 'plate').add(ball(o - v(0, .020, 0), v(.066, .058, .066)), 'coal')
    for i in range(8):
        a = i * np.pi / 4; e = V(np.sin(a), 0, np.cos(a)); f_ = V(np.cos(a), 0, -np.sin(a)); st.cut(plate([(-.017 * k, -.030 * k), (.017 * k, -.030 * k), (.017 * k, .018 * k), (0, .044 * k), (-.017 * k, .018 * k)], o + e * R_ * .9 + v(0, .012, 0), f_, (0, 1, 0), .05 * k, .02), .001)
        a += np.pi / 8; e = V(np.sin(a), 0, np.cos(a)); st.add(path([o + e * R_ * np.cos(t) * 1.02 + V(0, np.sin(t) * R_ * 1.02, 0) for t in np.linspace(-1.2, 1.2, 7)], .0058 * k, 4), 'rim', None, .001); i % 2 == 0 and st.add(gem(o + e * (R_ + .012 * k), e, .015 * k, .046 * k, .012 * k, 4, .1), 'dull', None, .002)
    for y, r in ((-.047, .0960), (.062, .0880)): st.add(ring(o + v(0, y, 0), (0, 1, 0), r * k, .0062 * k, 1.4), 'rim', None, .001)
    st.add(gem(o + V(0, R_ + .018 * k, 0), (0, 1, 0), .024 * k, .060 * k, .026 * k, 8, .25), 'rim', None, .003)
    return [he, th, cu, go, ar, lg, sk, ta, b.hands('mail', .22, .0030, 3600), st]
