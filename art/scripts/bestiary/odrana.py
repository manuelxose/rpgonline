"""Odrana, la Genealogista (REF-05): she keeps the line of her house by wearing it. Every ancestor gave one bone to the gown, and each of them still answers when she reads the name."""
import matter as M
from wardrobe import *

b = Body('dowager', 1.60, dict(gender=.05, age=.82, muscle=.3, weight=.28, proportions=.65, height=.7, cupsize=.4), {'head-oval': .4, '*-cheek-bones-incr': .8, '*-cheek-volume-decr': .7, 'nose-hump-incr': .3, 'mouth-angles-down': .7, '*-eye-bag-incr': .4, 'neck-scale-vert-incr': .5, 'head-age-incr': .3}, dict(hand_=(.96, 1.16)), dict(), {'Orrery': ('WeaponL', lambda j: j['WeaponL'] + (0, .12, .05))}, curl=[.4, 1.], elbow=28, open_arms=16)
J, BONES, k, HC = b.J, b.BONES, b.k, b.HC; PLAN = 'biped'; STYLE = dict(stance='caster', robe=True, stoop=2, step=1.02, sway=.8, jaw=8, lie=.13, pose=dict(l=(.16, .02, .24), v=(.6, .5, .3), vz=(0, 1, 0))); FACE = (None, .52); TURN = 18
def names(P):
    """Lines of names worked in thread round the hem and down the front."""
    x, y = np.arctan2(P[:, 0], P[:, 2]) * .24, P[:, 1] / k; row = np.abs((y % .034) - .017); ink = step(.0075, .0055, row) * (noise(np.column_stack([x * 5.2, np.floor(y / .034) * 3.7, x * 0]), .02, 7) > -.15) * (np.abs(np.sin(x * 520 + 9 * np.sin(np.floor(y / .034) * 4))) > .28); return np.clip(ink * step(.36, .30, y) + step(.0045, .0025, np.abs(np.abs(y - .345) - .008)), 0, 1)
MATS = dict(skin=M.skin((.70, .62, .55), (.55, .37, .34), (.33, .25, .26)), eye=M.eye(b.eyes(), (.60, .66, .70), (.76, .70, .62), (0, -.05, 1), .56, .26, .35), lip=M.skin((.30, .10, .11), (.22, .07, .08)), hair=M.hair((.40, .38, .37), (.86, .84, .80), crown=b.HC, axis=(0, .87, -.5)), gown=M.cloth((.066, .052, .070), (.19, .155, .19), .006, .45, names), lace=M.cloth((.52, .47, .38), (.80, .75, .63), .004, .6), bone=M.bone((.72, .64, .49), (.24, .16, .09), .7), old=M.bone((.52, .42, .28), (.17, .10, .06), 1.2), thread=M.flat((.38, .03, .04), .55), gold=M.metal((.58, .42, .19), (.94, .76, .42), (.12, .07, .03), .34), void=M.flat((.02, .012, .02), .9), hand=M.skin((.66, .58, .52), (.50, .30, .28), (.30, .22, .23)), shoe=M.leather((.06, .045, .05), (.18, .14, .14)), page=M.cloth((.56, .48, .33), (.80, .72, .54), stain=.8), cover=M.leather((.17, .055, .05), (.36, .15, .11)), ghost=M.crystal((.30, .42, .50), (.86, .96, 1.), (.30, .48, .58), .9), wood=M.wood((.12, .085, .07), (.28, .21, .17)))


def pieces():
    v = b.V; at = lambda x, y, z: HC + v(x, y, z); rng = np.random.default_rng(5); head = b.head('skin', lip='lip', brow='hair', tris=7600)
    hair = Piece('hair', .0024, at(-.15, -.12, -.24), at(.15, .28, .14), 7600, 'Head', blend=.02); hair.add(both(less(ball(at(0, .014, -.012), v(.084, .104, .102)), ball(at(0, -.032, .088), v(.064, .100, .060))), half((0, -1, .5), at(0, -.03, 0))), 'hair', None, .006)
    for i in range(27): a = -1.75 + 3.5 * i / 26; o = V(np.sin(a), 0, np.cos(a)); w = rng.uniform(-.004, .004); hair.add(path([at(w, .040 + .012 * np.cos(a), .004) + o * v(.077, 0, .086), at(-w, .074, -.004) + o * v(.070, 0, .080), at(w, .108, -.022) + o * v(.046, 0, .056), at(0, .138, -.068) + o * v(.026, 0, .022)], [.0040 * k, .0066 * k, .0072 * k, .0062 * k], 5), 'hair', None, .006)
    for i in range(74):  # where it grows from: fine locks combed back off the brow and the temples
        t = -1.62 + 3.24 * i / 73 + rng.normal() * .012; d = unit(V(np.sin(t) * .84, .60 * np.cos(t) + .10, .62 + .24 * np.cos(t))); p = head.fall(HC + d * .30, -d, .30); back = unit(V(np.sin(t) * .22, .55 + .25 * np.cos(t), -.85)); s_ = rng.uniform(.9, 1.15) * k
        hair.add(path([p - d * .0015, p + back * .014 * s_ + d * .0022 * k, p + back * .034 * s_ + d * .0062 * k, p + back * .062 * s_ + d * .0090 * k], [.0011 * k, .0026 * k, .0040 * k, .0050 * k], 5), 'hair', None, .0022)
    hair.add(ball(at(0, .148, -.082), v(.050, .046, .046)), 'hair', None, .015)
    for i in range(5): hair.add(ring(at(0, .148, -.082), euler(0, i * 36, 20) @ V(1, .25, 0), .045 * k, .0072 * k), 'hair', None, .004)
    for i, a in enumerate((-64, -38, -14, 14, 38, 64)):  # finger bones for hairpins, spread as a crown
        d = euler(0, 0, -a) @ V(0, 1, -.28); p = at(0, .145, -.078) + d * .036 * k; L = (.105 - .0006 * abs(a) * 1.2) * k; m = p + d * L * .5; hair.add(limb(p, m, .0052 * k, .0044 * k), 'bone').add(ball(m, .0068 * k), 'bone', None, .003).add(limb(m, p + d * L * .82, .0046 * k, .0038 * k), 'bone').add(ball(p + d * L * .84, .006 * k), 'bone', None, .003).add(limb(p + d * L * .86, p + d * L * 1.12, .0040 * k, .001), 'bone')
    gown = b.piece('gown', .0046, 10500, (-.46, -.0, -.46), (.46, 1.5, .46)); b.cover(gown, b.torso(low=-.05, high=-.055), 'gown', .003, .022); b.skirt(gown, 'gown', hem=.006, r=(.100, .285), folds=(12, .020), ragged=.006, power=1.0, flare=.13); gown.weigh = b.follow(.34)
    b.cover(gown, both(box((0, b.NY - .055 * k, 0), v(.14, .035, .2)), b.torso(low=0, high=-.01)), 'lace', .001, .010, 0, 'Chest')
    slv = b.piece('sleeves', .0044, 4600, (-.5, .45, -.32), (.5, 1.5, .44)); b.sleeves(slv, 'gown', 0, 1.7, .004, .020, .085)
    for q, s in (('L', 1), ('R', -1)):
        A, E, H = J['Arm' + q], J['Forearm' + q], J['Hand' + q]; slv.add(ball(A + v(.012 * s, .012, 0), v(.066, .056, .066)), 'gown', 'Arm' + q, .02); d = H - E; c0, c1 = E + d * .30, E + d * .92; dn = V(0, -1, 0)
        slv.add(less(path([c0, c0 * .5 + c1 * .5 + dn * .018, c1 + dn * .045 * k], [.044 * k, .062 * k, .088 * k], 8), path([c0 + d * .12, c0 * .45 + c1 * .55 + dn * .019, c1 + d * .3 + dn * .058 * k], [.034 * k, .054 * k, .100 * k], 8)), 'gown', 'Forearm' + q, .01); slv.add(ring(c1 + d * .10 + dn * .045 * k, d + dn * .05, .083 * k, .0045 * k, 2.2), 'lace', 'Forearm' + q)
    # the house: a bodice of ribs, vertebrae down the front, and the skirt hung with long bones
    kin = Piece('kin', .0034, (-.40, .10, -.40), (.40, 1.62, .42), 16000, blend=.015); kin.bones = b.bones(1., ('Chest', 'Spine', 'Neck')); S = b.form; WY, NY = b.WY, b.NY; P = lambda q: S.snap(np.array([q], F), 40)[0]; on = lambda q, d: (lambda p: p + S.grad(np.array([p], F))[0][0] * d)(P(q)); BO = V(0, WY + .02 * k, 0)
    for i in range(6):
        y = NY - (.105 + .033 * i) * k; w = (.125, .13, .128, .12, .11, .10)[i] * k; drop = (.012 + .006 * i) * k
        for s in (1, -1): kin.add(path([on((.012 * s * k, y - drop, .2), .012), on((w * .55 * s, y - drop * .4, .16), .014), on((w * s, y + .006, .02), .014), on((w * .8 * s, y + .022 * k, -.12), .013), on((.02 * s * k, y + .03 * k, -.2), .012)], [.0062 * k, .0078 * k, .0072 * k, .0068 * k, .0072 * k], 6, ((0, 0, 1), .75)), 'bone' if i % 2 else 'old', 'Chest' if y > WY + .09 * k else 'Spine', .003)
    for i in range(9): y = NY - (.095 + .029 * i) * k; p = on((0, y, .2), .014); kin.add(ball(p, v(.0145, .0105, .011)), 'old', None, .003).add(limb(p - v(.021, 0, .002), p + v(.021, 0, -.002), .0052 * k), 'old', None, .003).add(limb(p, p + v(0, -.004, .016), .0055 * k, .003 * k), 'old', None, .003)
    skull(kin, on((0, WY - .02 * k, .2), .022) + v(0, .004, 0), .50 * k, 'bone', 'bone', 'Pelvis', 'Pelvis', 'void', .1)
    for s in (1, -1):  # pelvis bones spread as hip wings; a jaw on each shoulder
        kin.add(path([on((.045 * s * k, WY - .045 * k, .16), .014), on((.10 * s * k, WY - .01 * k, .12), .024), on((.15 * s * k, WY - .02 * k, .0), .030), on((.10 * s * k, WY - .03 * k, -.12), .022)], [.010 * k, .0165 * k, .018 * k, .010 * k], 6, ((0, 1, 0), 1.6)), 'old', 'Pelvis', .006); A = J['Arm' + ('L' if s > 0 else 'R')]; bn = 'ArmL' if s > 0 else 'ArmR'
        kin.add(path([A + v(-.035 * s, .058, .060), A + v(.030 * s, .056, .050), A + v(.062 * s, .034, .0), A + v(.030 * s, .056, -.050), A + v(-.035 * s, .058, -.060)], [.0085 * k, .0115 * k, .0135 * k, .0115 * k, .0085 * k], 6), 'bone', bn, .004)
        for i in range(7): t = -1 + i / 3; p = A + v((.030 + .030 * (1 - t * t)) * s, .056 - .018 * (1 - t * t), .052 * t); kin.add(ball(p + v(.004 * s, .012, 0), v(.0052, .0092, .0062)), 'bone', bn, .001)
        for i in range(3): p = A + v((-.02 + .02 * i) * s, .06, -.035); kin.add(path([p, p + v(.02 * s, .05 + .015 * i, -.02), p + v((.05 + .012 * i) * s, .115 + .022 * i, -.018)], [.0095 * k, .0075 * k, .0012]), 'old', bn, .004)
    skirt = lambda o, y, d: gown.fall(o * .46 + V(0, y, 0), -o, .5) + unit(o) * d  # a point laid on the cloth
    for i in range(16):
        a = (i + .5) / 16 * 2 * np.pi; o = V(np.sin(a), 0, np.cos(a) * 1.06); y0 = WY - (.085 + .02 * (i % 2)) * k; n = 2 + (i % 2)
        kin.add(path([skirt(o, y, .002) for y in np.linspace(WY - .05 * k, y0 - (.45 if n == 3 else .33) * k, 9)], .0034 * k, 3), 'thread', 'Pelvis', .001)  # the red cord every bone is sewn to
        for j in range(n):
            L = (.150, .135, .105)[j] * k; ya = y0 - sum((.165, .15, .12)[:j]) * k; pa, pb = skirt(o, ya, .007), skirt(o, ya - L, .007); r = (.0085, .0075, .0062)[j] * k; col = 'bone' if (i + j) % 3 else 'old'; bn = ('Pelvis', 'ThighL' if o[0] > 0 else 'ThighR', 'ThighL' if o[0] > 0 else 'ThighR')[j]
            kin.add(limb(pa, pb, r, r * .85), col, bn); [kin.add(ball(q + V(np.cos(a), 0, -np.sin(a)) * r * .7 * m, r * 1.45), col, bn, .004) for q in (pa, pb) for m in (-1, 1)]; kin.add(ring(pa * .94 + pb * .06, pb - pa, r * 1.25, .0024 * k, 1.5), 'thread', bn)
    kin.weigh = None
    col = b.piece('ruff', .0036, 4200, (-.26, 1.22, -.28), (.26, 1.72, .16)); y0 = NY - .015 * k  # shoulder blades and ribs raised as a collar
    for i in range(11): a = np.radians(62 + 236 * i / 10); o = V(np.sin(a), 0, np.cos(a)); h = (.155 - .055 * abs(i - 5) / 5) * k; p = V(0, y0 - .012, -.035) + o * v(.078, 0, .07); col.add(path([p, p + o * .028 * k + V(0, h * .5, 0), p + o * .062 * k + V(0, h, 0)], [.0088 * k, .0075 * k, .0016], 6), 'bone' if i % 2 else 'old', 'Chest', .003)
    def lace(x, y, z): t = np.clip((y - F(y0)) / F(.12 * k), 0, 1); a = np.arctan2(x, z + F(.035)); q = np.sqrt((x / F(k)) ** 2 + ((z + F(.035)) / F(k) / .95) ** 2); r_ = .076 + .048 * t; g = np.abs(a); return np.maximum(np.maximum(np.abs(q - r_ - .003 * np.cos(a * 15.3)) - F(.0036), np.maximum(F(y0 - .02) - y, y - F(y0) - F(.12 * k) * (.55 + .45 * step(1., 2.4, g)) * (1 - .10 * np.abs(np.sin(a * 7.6))))) , (1.0 - g) * F(.1)) * F(.72)
    col.add(Prim((-.2 * k, y0 - .03, -.22 * k), (.2 * k, y0 + .15 * k, .16 * k), lace), 'lace', 'Chest'); col.weigh = None; col.bones = [(ball((0, y0, 0), .3), 'Chest')]
    feet = b.piece('shoes', .0046, 1200, (-.25, -.01, -.2), (.25, .16, .3)); b.boots(feet, 'shoe', 1.75, 'shoe', .003, .014)
    w = J['WeaponL']; Rb = euler(-38, 0, 0); book = Piece('book', .0030, w + v(-.17, -.08, -.14), w + v(.17, .22, .18), 3800, 'WeaponL'); o = w + v(0, .028, .02)  # the register of the house
    for s in (1, -1): T = Rb @ euler(0, 0, 13 * s); book.add(box(o + T @ v(.066 * s, .0, 0), v(.066, .0048, .090), T, .003), 'cover').add(box(o + T @ v(.062 * s, .013, 0), v(.060, .0105, .083), T, .004), 'page'); [book.add(box(o + T @ v(.124 * s, .003, .083 * z), v(.013, .0075, .013), T, .002), 'gold') for z in (1, -1)]
    book.add(limb(o + Rb @ v(0, -.004, -.09), o + Rb @ v(0, -.004, .09), .0105 * k), 'cover', None, .004)
    for i in range(6): p = o + V(rng.uniform(-.05, .05), .055 + .018 * i, rng.uniform(-.04, .04)) * k; book.add(gem(p, rng.normal(size=3) + (0, 1.5, 0), (.0062 - .0004 * i) * k, .024 * k, .015 * k), 'ghost')
    w = J['WeaponR']; q = lambda x, y, z=0.: w + V(x, y, z) * k; st = Piece('needle', .0034, q(-.12, -.76, -.10), q(.12, .82, .10), 4600, 'WeaponR'); st.add(path([q(0, -.40), q(.006, -.1), q(-.006, .25), q(0, .52)], [.0125 * k, .0112 * k, .0115 * k, .0135 * k], 6), 'old')  # two thigh bones, end to end, and a needle to sew with
    for y, r in ((-.40, .0205), (.52, .0215)): [st.add(ball(q(.0125 * m, y), r * k), 'old', None, .008) for m in (-1, 1)]
    st.add(limb(q(0, -.41), q(0, -.745), .0088 * k, .0009), 'bone', None, .003); st.cut(ball(q(0, -.47), v(.0032, .018, .03)), .001); [st.add(ring(q(0, y), (.12, 1, 0), .0142 * k, .0038 * k, 1.4), 'thread' if i % 2 else 'gold', None, .001) for i, y in enumerate((-.055, -.03, .0, .03, .055, .46))]
    skull(st, q(0, .60, .0), .56 * k, 'bone', 'bone', None, None, 'void', .15); [st.add(path([q(.022 * m, .63), q(.052 * m, .685, -.01), q(.040 * m, .775, -.014)], [.0088 * k, .0072 * k, .001]), 'bone', None, .003) for m in (-1, 1)]; st.add(path([q(0, .47, .014), q(.02, .30, .034), q(.012, .10, .028), q(.022, -.06, .034)], .0028 * k), 'thread')
    return [head, hair, gown, slv, kin, col, feet, b.hands('hand', .12), book, st]
