"""Ilvar, el Custodio Caído (REF-08): half a guardian in gilded plate, half an empty suit with violet light at its edges. He kept the Ember for three centuries; the other half was kept for the Hollow."""
import matter as M
from wardrobe import *

Piece.near = .05
b = Body('custodian', 1.62, dict(age=.62, muscle=.62, weight=.4, proportions=.75, height=.6), {'head-oval': .4, '*-cheek-bones-incr': .7, '*-cheek-volume-decr': .6, 'nose-hump-incr': .4, 'chin-height-incr': .2, 'mouth-angles-down': .4}, None, dict(), {'Halo': ('Chest', lambda j: j['Neck'] + (0, .08, -.14))}, open_arms=16)
J, BONES, k, HC = b.J, b.BONES, b.k, b.HC; PLAN = 'biped'; STYLE = dict(stance='maul', stoop=2, step=.96, sway=.9, jaw=6, lie=.13); FACE = (None, .52); TURN = 12; RIM = M.C(.50, .30, .95)
def edge_(P): return P[:, 0] + .016 * noise(P, .16, 9) + .014 * np.abs(noise(P, (.05, .05, .05), 3)) - .006 + .007 * noise(P, .018, 5)  # the break is ragged, like burnt paper
half_ = lambda P: step(.003, -.003, edge_(P))  # 1 on the empty side
def torn(P): e = edge_(P); v = np.abs(noise(P + .02 * noise(P, .05)[:, None], (.055, .075, .055), 12)); return np.clip(step(.0055, .0015, np.abs(e)) + step(.045, .012, v) * step(-.085, -.01, e) * step(.004, -.002, e), 0, 1)
def split(gilt, shade):
    def paint(s):
        a, d = gilt.paint(s), shade.paint(s); t = half_(s.P); g = torn(s.P) * .9 + t * .30 * step(.2, 1., s.edge); full = lambda x: np.broadcast_to(np.asarray(x, np.float32), len(s.P)); return M.mix(M.mix(a[0], d[0], t), RIM, .6 * torn(s.P)), full(a[1]) * (1 - t) + full(d[1]) * t, full(a[2]) * (1 - t) + full(d[2]) * t, np.clip(RIM * g[:, None], 0, 1)
    return M.Matter(paint, gilt.relief, gilt.micro)
gilt, dark = M.metal((.42, .32, .17), (.82, .68, .42), (.085, .055, .03), .40), M.iron(.05, (.055, .05, .07), .5)
flute = M.Matter(gilt.paint, None, lambda P: .0012 * M.vines(P, .042 * k, 2) + .0004 * noise(P, .008))
def cloth_trim(P): y = P[:, 1]; return np.clip(step(.012, .006, np.abs(y - .17 * k)) + step(.24 * k, .18 * k, y) * M.vines(P, .040 * k, 4), 0, 1) * (P[:, 0] > 0)
MATS = dict(skin=split(M.skin((.68, .57, .50), (.60, .36, .31), (.32, .24, .25)), M.flat((.03, .025, .04), .7)), eye=M.eye(b.eyes(.0120, .0034), (.66, .52, .98), (.70, .64, .72), (0, 0, 1), .58, .22, .8), lip=split(M.skin((.50, .32, .29), (.40, .2, .2)), M.flat((.03, .025, .04), .7)), plate=split(flute, dark), rim=split(M.metal((.80, .66, .38), (1., .90, .62), (.2, .12, .05), .26), M.metal((.14, .11, .20), (.42, .30, .72), (.02, .015, .03), .3)), hair=M.hair((.34, .32, .31), (.78, .75, .72), crown=b.HC), mail=M.mail((0, 0), .0165), cape=M.cloth((.17, .155, .15), (.42, .38, .34), stain=.7, trim=cloth_trim), under=M.cloth((.08, .07, .085), (.18, .16, .19), stain=.7), strap=M.leather((.13, .09, .065), (.32, .22, .15)), boot=split(flute, dark), void=M.flat((.012, .01, .018), .9), rift=M.crystal((.12, .05, .30), (.70, .50, 1.), (.34, .14, .90), .9), steel=M.iron(.06, (.44, .43, .46), .6))


def pieces():
    v = b.V; at = lambda x, y, z: HC + v(x, y, z); rng = np.random.default_rng(6); head = b.head('skin', lip='lip', brow='hair', tris=7600, r=.0120, out=.0034)
    head.cut(ball(at(-.074, -.01, .02), v(.03, .055, .06)), .008, 'void').cut(ball(b.ER + v(0, 0, .012), v(.02, .014, .02)), .006, 'void')  # the side that is gone
    head.add(ball(b.ER + v(0, 0, -.006), .0085 * k), 'rift', 'Head')
    hair = Piece('hair', .003, at(-.17, -.34, -.19), at(.17, .15, .12), 4600, blend=.02); hair.add(both(less(ball(at(0, .012, -.012), v(.083, .102, .1)), ball(at(0, -.028, .085), v(.062, .098, .058))), half((0, -1, .42), at(0, -.02, 0))), 'hair', 'Head', .006)
    for i in range(26): a = .95 + (2 * np.pi - 1.9) * i / 25; o = V(np.sin(a), 0, np.cos(a)); L = rng.uniform(.13, .26) * (1. if np.sin(a) > -.2 else .6); w = rng.uniform(-.011, .011, 3); q = at(0, .06, -.012) + o * v(.07, 0, .088); hair.add(path([at(0, .098, -.02) + o * .02, q, q + o * .020 - V(0, .07, 0) + w, q + o * .030 - V(0, L * .75, 0) - w, q + o * .024 - V(0, L, 0) + w], [.008, .0105, .0098, .007, .0012], 5), 'hair', None, .004)
    hair.weigh = lambda P: (lambda u: {'Head': 1 - u, 'Chest': u})(step(b.NY + .03, b.NY - .08, P[:, 1])); circ = lambda t, y=0.: at(0, .052, -.006) + euler(-8) @ v(np.sin(t) * .083, y, np.cos(t) * .099)
    helm = Piece('circlet', .0022, at(-.12, .0, -.15), at(.12, .2, .15), 2600, 'Head'); T = np.linspace(0, 2 * np.pi, 40); [helm.add(path([circ(t, y) for t in T], r * k, 2), 'rim', None, .001) for y, r in ((0, .0062), (.013, .0042))]
    for i in range(-3, 4): t = i * .34; q = circ(t, .014); d = unit(V(np.sin(t) * .25, 1, np.cos(t) * .22)); L = (.062 - .010 * abs(i)) * k; helm.add(path([q, q + d * L * .5 + V(np.cos(t), 0, -np.sin(t)) * .004 * np.sign(i), q + d * L], [.0062 * k, .0052 * k, .001]), 'rim', None, .002)
    helm.add(gem(circ(0, .006) + v(0, 0, .008), (0, 1, .1), .0085 * k, .017 * k, .015 * k), 'rift')
    under = b.piece('under', .0046, 4200, (-.42, .4, -.3), (.42, 1.6, .32)); b.cover(under, b.torso(low=-.06, high=.02), 'mail', .003, .018); b.sleeves(under, 'mail', 0, 1.2, .003, .018, .085); legs = b.piece('hose', .005, 2600, (-.3, 0, -.28), (.3, 1.05, .28)); b.cover(legs, union(*[b.leg(q, -.1, 1.2, .115) for q in 'LR'], box((0, J['Pelvis'][1], 0), v(.2, .08, .22), r=.04)), 'under', .003, .012)
    S = b.form; arm = Piece('armour', .0032, (-.42, .62, -.32), (.42, 1.6, .34), 11500, blend=.01); arm.bones = []; WY, NY = b.WY, b.NY; bust = both(box((0, WY + .175 * k, 0), v(.175, .155, .3), r=.05), box((0, WY + .175 * k, 0), v(.155, .2, .3), None, .05)); neckline = limb((0, NY - .01, .2), (0, NY - .05 * k, .2), .055 * k, .01)
    b.cover(arm, less(bust, neckline), 'plate', .018, .011, .0045, 'Chest'); arm.add(path([(0, NY - .075 * k, b.z(0, NY - .075 * k) + .022), (0, WY + .16 * k, b.z(0, WY + .16 * k) + .030), (0, WY + .03 * k, b.z(0, WY + .03 * k) + .022)], [.004, .0085, .004]), 'plate', 'Chest', .012)
    for i in range(4): b.cover(arm, box((0, WY + (.012 - .040 * i) * k, 0), v(.19 + .01 * i, .024, .3), euler(5), .008), 'plate', .020 + .005 * i, .009, .0035, 'Spine' if i < 2 else 'Pelvis')
    sun = V(0, WY + .235 * k, b.z(0, WY + .235 * k) + .026); arm.add(less(ball(sun, v(.034, .034, .012)), ball(sun + v(0, 0, .012), v(.019, .019, .012))), 'rim', 'Chest', .002).add(ball(sun + v(0, 0, .002), v(.015, .015, .010)), 'rift', 'Chest')
    for i in range(12): a = i * np.pi / 6; d = V(np.sin(a), np.cos(a), 0); arm.add(limb(sun + d * .034 * k, sun + d * (.066 if i % 2 == 0 else .05) * k - V(0, 0, .006), .0052 * k, .001), 'rim', 'Chest', .002)
    for q, s in (('L', 1), ('R', -1)):
        A, E, H = J['Arm' + q], J['Forearm' + q], J['Hand' + q]
        for i, (rr, y) in enumerate(((.095, .024), (.088, -.020), (.080, -.058))):
            e = ball(A + v((.002 + .011 * i) * s, y, 0), v(rr, rr * .84, rr * 1.08), euler(0, 0, -20 * s)); low = A + v(-.02 * s, y - .012, 0); arm.add(both(less(e, grow(e, -.0085 * k)), half((-.35 * s, -1, 0), low)), 'plate', 'Arm' + q, .002); arm.add(both(less(grow(e, .0036 * k), grow(e, -.004)), both(half((-.35 * s, -1, 0), low), half((.35 * s, 1, 0), low + v(0, .011, 0)))), 'rim', 'Arm' + q)
        if s > 0:  # a wing of gilded leaves on the living shoulder
            for i in range(5): p = A + v(.012 + .012 * i, .085 - .008 * i, .04 - .028 * i); arm.add(feather(p, p + v(.02 + .012 * i, .15 - .016 * i, -.035 - .016 * i), .044 * k, .0072 * k, n=(1, .2, .2)), 'rim' if i % 2 else 'plate', 'Arm' + q, .003)
        else:
            for i in range(7): p = A + v(-.02 - .014 * rng.random(), .07 - .02 * i, .05 - .018 * i) + rng.normal(size=3) * .02; arm.add(gem(p + v(-.055, .02, 0), rng.normal(size=3) + (-1, 1, 0), (.007 + .008 * rng.random()) * k, .03 * k, .022 * k), 'rift' if i % 2 else 'plate', 'Arm' + q)
        g = path([E * .97 + H * .03, E * .5 + H * .5, E * .06 + H * .94], [.052 * k, .049 * k, .0365 * k]); arm.add(less(g, grow(g, -.0085 * k)), 'plate', 'Forearm' + q); [arm.add(ring(E * (1 - t) + H * t, H - E, (.052 - .013 * t) * k, .0045 * k, 1.4), 'rim', 'Forearm' + q) for t in (.05, .93)]; arm.add(ball(E + v(.012 * s, .0, -.012), v(.05, .046, .05)), 'plate', 'Forearm' + q, .004).add(path([E + v(.02 * s, .0, -.05), E + v(.03 * s, .03, -.085), E + v(.032 * s, .07, -.1)], [.014 * k, .009 * k, .001]), 'rim', 'Forearm' + q, .005)
    [legs.cut(both(b.leg(q, .30, .84, .15), both(half((0, 0, -1), J['Thigh' + q] + v(0, 0, .012)), half((-s, 0, 0), (.022 * s, 0, 0))))) for q, s in (('L', 1), ('R', -1))]  # no cloth where the plate lies
    greaves = Piece('greaves', .0034, (-.3, -.01, -.24), (.3, 1.0, .3), 7000, blend=.01); greaves.bones = []
    for q, s in (('L', 1), ('R', -1)):
        T, K, An, To = J['Thigh' + q], J['Shin' + q], J['Foot' + q], J['Toes' + q]; b.cover(greaves, both(b.leg(q, .22, .9, .155), both(half((0, 0, -1), T - v(0, 0, .02)), half((-s, 0, 0), (.012 * s, 0, 0)))), 'plate', .027, .012, .004, 'Thigh' + q); b.cover(greaves, b.leg(q, 1.1, 1.98, .1), 'plate', .008, .012, .003, 'Shin' + q)
        c = K + v(0, .008, .045); greaves.add(ball(c, v(.050, .052, .032)), 'plate', 'Shin' + q, .004).add(ring(c + v(0, 0, .012), (0, .1, 1), .038 * k, .0046 * k), 'rim', 'Shin' + q, .002).add(plate([(0, .04), (.028, .012), (.016, -.03), (0, -.05), (-.016, -.03), (-.028, .012)], c + v(.0, .02, .032), (1, 0, 0), (0, 1, 0), .009, .6), 'rim', 'Shin' + q, .003)
        greaves.add(limb(An + v(0, -.035, -.02), To + v(0, .002, .062), .044 * k, .030 * k, ((0, 1, 0), .85)), 'plate', 'Foot' + q, .012); [greaves.add(ring(An * (1 - t) + To * t + v(0, -.012, .024), (0, -.35, 1), (.043 - .010 * t) * k, .0042 * k, 1.4), 'rim', 'Foot' + q, .001) for t in (.2, .55, .9)]; greaves.add(limb(To + v(0, .0, .06), To + v(0, .008, .115), .02 * k, .002), 'plate', 'Toes' + q, .01)
    tas = b.piece('tassets', .0042, 5200, (-.38, .2, -.36), (.38, 1.05, .38)); b.skirt(tas, 'cape', WY / k - .07, .30, (.15, .25), 1.05, (8, .016), 1.1, .03, (np.pi / 2, .0), .0052, .05); tas.cut(union(*[both(box((s * .19, .4, .1), (.10, .5, .4)), half((0, 0, -1), (0, 0, -.06))) for s in (1, -1)])); tas.weigh = b.follow(.38)
    cape = b.piece('cape', .0044, 6500, (-.42, .0, -.44), (.42, 1.6, .24)); b.cape(cape, 'cape', NY / k + .01, .10, (.13, .29), (1.8, 1.2), (9, .022), .045); cape.cut(union(*[ball((x, y, -.24), (r, r * 1.7, .2)) for x, y, r in ((-.17, .38, .03), (-.10, .26, .036), (-.2, .62, .02), (-.05, .5, .018))]), .004); cape.weigh = b.hang()
    halo = Piece('halo', .0032, np.array(BONES['Halo'][1]) - .27, np.array(BONES['Halo'][1]) + .27, 3600, 'Halo'); h = np.array(BONES['Halo'][1]) + (0, .06, 0); ringp = lambda t, r=.185: h + V(np.sin(t) * r, np.cos(t) * r, 0) * k
    halo.add(path([ringp(t) for t in np.linspace(-.35, 3.2, 26)], .0075 * k, 2), 'rim').add(path([ringp(t, .165) for t in np.linspace(-.25, 3.05, 26)], .0036 * k, 2), 'rim')
    for i in range(9): t = -.2 + i * .39; halo.add(limb(ringp(t, .185), ringp(t, .235 if i % 2 == 0 else .212), .0072 * k, .001), 'rim', None, .003)
    for i in range(7): t = 3.42 + i * .39; p = ringp(t, .19 + .014 * (i % 2)); halo.add(gem(p, ringp(t, .3) - h + rng.normal(size=3) * .05, .0085 * k, (.032 - .003 * i) * k, .022 * k), 'rift')
    w = J['WeaponR']; q = lambda x, y, z=0.: w + V(x, y, z) * k; sw = Piece('sword', .0028, q(-.16, -.27, -.04), q(.16, .98, .04), 3800, 'WeaponR'); sw.add(plate([(-.031, .13), (-.028, .3), (-.026, .7), (-.018, .87), (0, .96), (.018, .87), (.026, .7), (.028, .3), (.031, .13)], q(0, 0), (1, 0, 0), (0, 1, 0), .016 * k, 1.), 'steel')
    for z in (.0105, -.0105): sw.cut(limb(q(0, .15, z), q(0, .62, z), .0085 * k, .004 * k), .002); sw.add(limb(q(0, .16, z * .45), q(0, .58, z * .45), .0042 * k, .002), 'rift')
    sw.add(path([q(-.125, .155), q(-.09, .118), q(-.035, .108), q(0, .114), q(.035, .108), q(.09, .118), q(.125, .155)], [.003, .0115, .0105, .0165, .0105, .0115, .003]), 'rim', None, .004).add(limb(q(0, -.18), q(0, .11), .0122 * k, .0135 * k), 'strap').add(less(ball(q(0, -.21), v(.026, .026, .014)), ball(q(0, -.21), v(.013, .013, .03))), 'rim', None, .004)
    for i in range(12): sw.add(ring(q(0, -.165 + i * .022), (.25, 1, 0), .0126 * k, .003 * k), 'strap', None, .002)
    return [head, hair, helm, under, legs, arm, greaves, tas, cape, halo, b.hands('plate', .1), sw]
