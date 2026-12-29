"""Tyrus (El ascenso de Urthko, 1×1): he carried it its dinner for years. It has never bitten him badly."""
import matter as M
from wardrobe import *

b = Body('tyrus', 1.68, dict(age=.66, muscle=.62, weight=.62, height=.5), {'nose-scale-horiz-incr': .6, '*-eye-bag-incr': .7, 'head-age-incr': .5, '*-cheek-bones-incr': .4}, dict(hand_=(1.08, 1.05)), curl=[.45, 1.], elbow=34, open_arms=17)
J, BONES, k, HC = b.J, b.BONES, b.k, b.HC; PLAN = 'biped'; STYLE = dict(stance='caster', stoop=9, sway=1.3, step=.94, wide=1.1, jaw=8, lie=.15, pose=dict(r=(-.19, -.05, .10), l=(.205, -.01, .19), look=(3, 0))); FACE = (None, .50); TURN = 22; POSTER = ('idle', 0, -26, 3)
SHOW = [('idle', .5), ('walk', .1), ('walk', .35), ('walk', .6), ('run', .3), ('run', .8), ('interact', .45), ('heal', .5), ('hit', .1), ('hit', .45), ('block', .4), ('stagger', .4), ('death', .3), ('death', .6), ('death', 1), ('revive', .6)]  # he strikes no one
ruddy = M.skin((.66, .51, .43), (.60, .34, .29), (.34, .23, .22))
hide = M.leather((.165, .100, .065), (.36, .235, .145))
def gory(s): a = hide.paint(s); d = step(.05, .50, fbm(s.P, .11, 4, 9)) * step(1.25, .7, s.P[:, 1] / k); return (M.mix(a[0], M.C(.13, .030, .026), .7 * d), a[1] + .10 - .16 * d, *a[2:])
def dull(m): return M.Matter(lambda s: (lambda a: (a[0], a[1] + .16, *a[2:]))(m.paint(s)), m.relief, m.micro)
MATS = dict(skin=ruddy, eye=M.eye(b.eyes(), (.32, .24, .13), (.72, .64, .55), (0, -.02, 1), .54, .34, 0.), lip=M.skin((.48, .29, .25), (.38, .22, .2)), hair=M.hair((.26, .245, .23), (.66, .63, .58), crown=b.HC), shirt=M.cloth((.27, .245, .20), (.50, .46, .38), .007, .8), apron=M.Matter(gory, hide.relief, hide.micro), trews=M.cloth((.095, .085, .080), (.22, .20, .18), .007, .95), boot=dull(M.leather((.10, .070, .050), (.27, .185, .12))), strap=M.leather((.14, .085, .055), (.34, .22, .14)), glove=M.leather((.20, .125, .075), (.42, .29, .18)),
            iron=M.iron(.55, (.25, .245, .25)), brass=M.metal((.56, .39, .16), (.86, .68, .36)), bone=M.bone(), wood=M.wood(), thread=M.flat((.40, .33, .22), .8), scar=M.skin((.60, .40, .36), (.52, .28, .26)))


def pieces():
    v = b.V; at = lambda x, y, z: HC + v(x, y, z); rng = np.random.default_rng(15); S = b.form
    head = b.head('skin', lip='lip', brow='hair', tris=7600); [stitch(head, head, [at(-.052 - .010 * i, .055 - .02 * i, .075), at(-.060 - .008 * i, .015 - .02 * i, .070), at(-.062 - .006 * i, -.030 - .02 * i, .060)], 'scar', .0014, .02, .006, 'Head', .0026) for i in range(3)]
    hair = Piece('hair', .0023, at(-.17, -.30, -.2), at(.17, .15, .19), 11000, blend=.012)
    for i in range(96): a = 1.02 + (2 * np.pi - 2.04) * (i * 37 % 96) / 95; o = V(np.sin(a), 0, np.cos(a)); L = rng.uniform(.06, .12) * k; q = head.fall(at(0, rng.uniform(.015, .050), -.012) + o * .3, -o, .5); w = rng.uniform(-.010, .010, 3); hair.add(path([q - o * .004 + V(0, .016, 0), q + o * .005, q + o * .010 - V(0, L * .5, 0) + w * .7, q + o * .004 - V(0, L, 0) + w], [.0026, .0046 * k, .0036 * k, .0014], 5, (o, .62)), 'hair', 'Head', .0026)
    b.whiskers(hair, head, 'hair', 230, .125, .0032, 8, .034, 1.42); hair.least = 500
    shirt = b.piece('camisa', .0044, 6800, (-.44, .50, -.40), (.44, 1.62, .42)); b.cover(shirt, b.torso(high=.01), 'shirt', .004, .016); b.skirt(shirt, 'shirt', hem=.66, r=(.146, .200), ry=1.30, folds=(9, .013), ragged=.020, thick=.0060, flare=.03); shirt.weigh = b.follow(.4); shirt.weigh.bare = b.flank(.04); shirt.least = 500
    slv = b.piece('mangas', .0044, 3600, (-.62, .5, -.36), (.62, 1.62, .46)); b.sleeves(slv, 'shirt', 0, 1.10, .006, .020, .092); slv.cut(b.flank(.45, .12, True)); slv.least = 500; [b.cover(slv, b.arm(q, .98, 1.12, .10), 'shirt', .022, .012, .004, 'Forearm' + q) for q in 'LR']  # rolled above the elbow
    arms = b.skin('brazos', b.arm('L', 1.07, 1.95, .085), 'skin', .0042, 2200)
    guard = b.piece('manga de cuero', .0042, 5200, (-.66, .4, -.36), (.0, 1.62, .46)); b.cover(guard, b.arm('R', .0, 1.92, .10), 'glove', .026, .024, .004); guard.cut(b.flank(.45, .13, True)); guard.least = 500  # the arm he holds out to it: padded, and bitten all over
    A, E, H = J['ArmR'], J['ForearmR'], J['HandR']
    for t in (.35, .75, 1.15, 1.5, 1.8): b.cover(guard, b.arm('R', t, t + .055, .105), 'strap', .048, .010, .002, 'ArmR' if t < 1 else 'ForearmR')
    for i in range(16): t = rng.uniform(.25, .92); a = rng.uniform(0, 2 * np.pi); d = unit(H - E); u = unit(np.cross(d, V(0, 0, 1))); o = u * np.cos(a) + np.cross(d, u) * np.sin(a); p = guard.fall(E * (1 - t) + H * t + o * .16, -o, .3); guard.cut(limb(p + o * .01, p - o * .010, .0055 * k, .002), .002)
    legs = b.piece('calzas', .0048, 4200, (-.3, 0, -.28), (.3, 1.05, .3)); b.cover(legs, union(*[b.leg(q, -.1, 1.65, .12) for q in 'LR'], box((0, J['Pelvis'][1], 0), v(.2, .08, .22), r=.04)), 'trews', .005, .024)
    boots = b.piece('botas', .0038, 8200, (-.3, -.01, -.28), (.3, .62, .52)); b.boots(boots, 'boot', 1.46, 'strap', .008, .015); boots.bones = [q for q in boots.bones if q[1][:-1] in ('Shin', 'Foot', 'Toes')]
    for q_, m in (('L', 1), ('R', -1)):  # a sole with a heel and a waist, a toe cap, the creases of twenty years and a strap across the instep
        f, t = J['Foot' + q_], J['Toes' + q_]; d = unit((t - f) * V(1, 0, 1)); x_ = V(d[2], 0, -d[0]); at_ = lambda z, y, x=0.: V(f[0], 0, f[2]) + d * z * k + x_ * x * k + V(0, y * k, 0); L = float((t - f) @ d) / k
        def ahead(x, y, z, f=f, d=d, x_=x_, z0=(L - .030) * k):  # past the ball of the foot a last is round from the side as well as from above: a dome, with no flat to it
            X, Y, Z = (x - F(f[0])) * F(x_[0]) + (z - F(f[2])) * F(x_[2]), y, (x - F(f[0])) * F(d[0]) + (z - F(f[2])) * F(d[2]) - F(z0); u = np.clip(Z / F(.116 * k), 0, 1)
            return np.where(Z > 0, (F(1) - np.sqrt((X / F(.053 * k)) ** 2 + (Y / (F(.104 * k) - F(.030 * k) * u)) ** 2 + u * u)) * F(.05 * k), F(1))
        tip = at_(L + .05, .04); boots.cut(Prim(tip - v(.13, .06, .13), tip + v(.13, .16, .13), ahead), .006 * k)
        boots.cut(limb(at_(.045, -.012, -.12), at_(.045, -.012, .12), .024 * k), .010 * k); boots.add(both(box(at_(-.036, .012), v(.036, .015, .034), np.stack([x_, V(0, 1, 0), d], 1), .008 * k), half((0, -1, 0), (0, 0, 0))), 'strap', 'Foot' + q_, .003 * k)
        for i, (z, y, r_) in enumerate(((.030, .112, .0062), (.050, .092, .0070), (.076, .074, .0058))): p = [boots.fall(at_(z - .012 * abs(x) / .04, y + .25, x), (0, -1, 0), .4) for x in (-.040, -.02, 0, .02, .040)]; boots.add(path(p, r_ * k, 5), 'boot', 'Foot' + q_, .010 * k)
        p = [boots.fall(at_(L + .012 - .022 * (abs(x) / .04) ** 2, .30, x), (0, -1, 0), .4) for x in (-.044, -.024, 0, .024, .044)]; boots.cut(path(p, .0036 * k, 5), .003 * k)
        boots.shell(b.form, .030 * k, .009 * k, both(box(at_(.020, .085), v(.12, .0125, .14), np.stack([x_, unit(np.cross(d + V(0, .60, 0), x_)), unit(d + V(0, .60, 0))], 1)), limb(at_(-.06, .09), at_(.10, .07), .11 * k)), 'strap', 'Foot' + q_, .001 * k)
        c = boots.fall(at_(.030, .085, .30 * m), -x_ * m, .4); boots.add(ring(c + x_ * m * .004 * k, x_, .0125 * k, .0032 * k), 'iron', 'Foot' + q_)
    # the apron: from the breast to under the knee, and what it has wiped off on it
    apron = b.piece('delantal', .0044, 7600, (-.36, .20, -.10), (.36, 1.48, .46)); b.cover(apron, both(b.torso(low=-.05, high=-.09), both(box((0, 1.05 * k, .2), v(.108, .40, .24), r=.02), half((0, 0, -1), (0, 0, .02)))), 'apron', .020, .020, .003); b.skirt(apron, 'apron', hem=.36, r=(.150, .215), folds=(5, .012), ragged=.016, thick=.0085, flare=.035, slit=(np.pi, 1.75)); b.belt(apron, 'strap', b.WY - .005 * k, .0205, .040, .013, 'iron', bone=None); apron.weigh = b.follow(.42); apron.weigh.bare = b.flank(); apron.least = 400
    gear = Piece('gear', .0029, v(-.36, .30, -.32), v(.36, 1.52, .44), 11000, blend=.008); gear.bones = []
    form = b.trunk(S); braces = b.piece('tirantes', .0036, 2600, (-.30, .90, -.34), (.30, 1.60, .34), blend=.02)  # over the shoulders and down to the belt, front and back
    for m in (1, -1): braces.shell(form, .0160 * k, .0130 * k, less(both(box(v(.094 * m, 1.25, 0), v(.0135, .40, .5), euler(0, 0, -2 * m)), box(v(0, 1.27, 0), v(.3, .255, .5))), limb(J['Neck'] + V(0, .01, 0), J['Head'], .078 * k)), 'strap', None, .0012 * k)
    braces.weigh = b.follow(.42); braces.cut(b.flank(.0, .10)); braces.least = 300
    hang = lambda x, y: apron.fall(v(x, y, .6), (0, 0, -1))
    # what he works with: a hook, a ring of keys, the whistle it comes to
    w = J['WeaponR']; q = lambda x, y, z=0.: w + V(x, y, z) * k; hook = Piece('garfio', .0028, q(-.09, -.16, -.09), q(.09, .44, .17), 2600, 'WeaponR', blend=.004)  # the gaff he hangs its meat from
    hook.add(path([q(0, -.115), q(.002, -.02), q(0, .13)], [.0135 * k, .0115 * k, .0125 * k], 6), 'wood').add(ring(q(0, .122), (0, 1, 0), .0125 * k, .0042 * k, 2.), 'iron').add(path([q(0, .10), q(0, .25), q(0, .335, .012), q(0, .385, .060), q(0, .355, .112), q(0, .300, .108)], [.0072 * k, .0070 * k, .0072 * k, .0066 * k, .0046 * k, .0008], 8), 'iron')
    for y in (-.085, -.06): hook.add(ring(q(0, y), (0, 1, 0), .0122 * k, .0030 * k, 1.8), 'strap')
    r_ = hang(.092, .945) + V(0, 0, .012 * k); gear.add(path([hang(.088, 1.025) + V(0, 0, .010 * k), hang(.090, .985) + V(0, 0, .010 * k), r_ + V(0, .034 * k, 0)], .0058 * k, 5, ((0, 0, 1), .5)), 'strap', 'Pelvis').add(ring(r_, (.2, 0, 1), .034 * k, .0040 * k), 'iron', 'Pelvis')
    for i in range(4): d = unit(V(-.25 + .17 * i, -1, .03)); p = r_ + d * .034 * k + V(0, 0, (.002 + .005 * (i % 2)) * k); e = p + d * .070 * k; gear.add(limb(p, e, .0040 * k), 'iron' if i % 2 else 'brass', 'Pelvis').add(ring(p, (.3, 0, 1), .0095 * k, .0032 * k), 'iron' if i % 2 else 'brass', 'Pelvis').add(box(e + v(.007, .006, 0), v(.009, .007, .003)), 'iron' if i % 2 else 'brass', 'Pelvis')
    cord = [S.fall(v(x, y, .5), (0, 0, -1)) + V(0, 0, .034 * k) for x, y in ((-.075, 1.40), (-.045, 1.28), (0, 1.20), (.045, 1.28), (.075, 1.40))]; gear.add(path(cord, .0036 * k, 5), 'thread', 'Chest').add(limb(cord[2] - v(0, .002, 0), cord[2] - v(0, .062, -.004), .0095 * k, .0080 * k), 'bone', 'Chest').add(ring(cord[2] - v(0, .012, 0), (0, 1, 0), .0098 * k, .0028 * k), 'brass', 'Chest')
    # and since last week, irons of his own
    F_, S_ = J['FootL'], J['ShinL']; c = F_ * .72 + S_ * .28; gear2 = Piece('grillete', .0032, c - v(.11, .30, .11), c + v(.11, .10, .14), 2200, 'ShinL', blend=.004); gear2.add(ring(c, S_ - F_, .066 * k, .0115 * k, 1.5), 'iron'); chain(gear2, [c + v(.04, -.01, .052), c + v(.052, -.07, .060), c + v(.045, -.15, .055)], .020 * k, .0046 * k, 'iron', 'ShinL')
    return [head, hair, shirt, b.lining('shirt', -.02), slv, arms, guard, legs, boots, apron, braces, hook, gear, gear2, b.hands('skin', .10)]
