"""Guardia de Caladen: this morning he was a baker. The iron hat hung in the guild house, the crossbow over somebody's hearth; the apron is his own."""
import matter as M
from wardrobe import *

b = Body('baker', 1.54, dict(age=.58, muscle=.5, weight=.72, proportions=.45, height=.5), {'nose-scale-vert-incr': .3, '*-cheek-volume-incr': .6, '*-eye-bag-incr': .5, 'chin-width-incr': .4, 'measure-neck-circ-incr': .5}, None, dict(), curl=[1., .75], elbow=48, open_arms=16)
J, BONES, k, HC = b.J, b.BONES, b.k, b.HC; PLAN = 'biped'; STYLE = dict(stance='spear', stoop=5, sway=1.1, step=.88, wide=1.1, jaw=6, lie=.15, pose=dict(r=(-.13, .02, .13), l=(.04, .06, .31), w=(.10, .06, 1), ws=(0, 1, 0), g=1, go=.27)); FACE = (None, .5); TURN = 22; POSTER = ('ranged', .5, -32, 2)
linen = M.cloth((.52, .48, .40), (.86, .82, .72), .007, .9)
def floured(s): rgb, r, m = linen.paint(s); d = step(.25, -.25, fbm(s.P, .09, 4, 5)) * step(1.0, .45, s.P[:, 1] / k); return M.mix(rgb, M.C(.30, .21, .13), .55 * d), r, m  # flour above, the road below
MATS = dict(skin=M.skin((.66, .47, .38), (.62, .31, .25), (.32, .19, .16)), eye=M.eye(b.eyes(), (.34, .24, .14), (.76, .69, .60)), lip=M.skin((.50, .29, .25), (.40, .2, .17)), beard=M.hair((.20, .12, .07), (.52, .36, .22), crown=b.HC), hood=M.cloth((.30, .19, .055), (.60, .43, .17), .009, .8), pad=M.cloth((.11, .145, .19), (.27, .33, .40), .012, .8), linen=M.Matter(floured, linen.relief, linen.micro),
            trews=M.cloth((.15, .11, .08), (.33, .26, .19), .008, .9), plate=M.iron(.42, (.36, .355, .36), 1.6), iron=M.iron(.6, (.24, .235, .235)), strap=M.leather((.13, .08, .05), (.34, .23, .14)), boot=M.leather((.12, .08, .055), (.30, .21, .14)), wood=M.wood((.19, .125, .075), (.46, .33, .21)), pale=M.wood((.40, .30, .18), (.68, .55, .36)), rope=M.cloth((.34, .28, .18), (.60, .52, .37), .008, .7), fletch=M.cloth((.42, .37, .30), (.72, .68, .58), .004, .5), hand=M.skin((.62, .44, .35), (.60, .32, .26), (.30, .18, .15)))


def pieces():
    v = b.V; at = lambda x, y, z: HC + v(x, y, z); rng = np.random.default_rng(12); S = b.form
    head = b.head('skin', lip='lip', brow='beard', tris=6500); my = b.MO[1]; mo = Piece('bigote', .0022, at(-.09, -.16, .0), at(.09, .0, .17), 2200, 'Head', blend=.01)
    for s in (1, -1):
        for i in range(4): mo.add(path([(.002 * s, my + (.0165 - .002 * i) * k, b.z(0, my + .015 * k) + .003), (.020 * s * k, my + (.013 - .003 * i) * k, b.z(.020 * k, my + .01 * k) + .003), (.041 * s * k, my - (.004 + .006 * i) * k, b.z(.040 * k, my - .006 * k) + .001)], [.0058 * k, .0054 * k, .0009]), 'beard', None, .002)
    hood = b.piece('caperuza', .0038, 6500, (-.40, .93, -.40), (.40, 1.96, .40)); b.hood(hood, 'hood', (.070, .108), peak=.02, mantle=.178, hem=.13, folds=(7, .009), ragged=.006, thick=.0060); hood.weigh = b.mantle()
    # the kettle hat: a bowl with a comb and a brim that sheds rain and arrows alike
    c = at(0, .036, -.006); hat = Piece('capelina', .0028, at(-.21, -.10, -.23), at(.21, .22, .23), 5200, 'Head'); bowl = ball(c, v(.121, .128, .143)); hat.add(both(less(bowl, grow(bowl, -.0072 * k)), half((0, -1, 0), c + v(0, .012, 0))), 'plate')
    lip = lambda y: ball(c + v(0, -.036 + y, 0), v(.186, .064, .206)); hat.add(less(both(less(lip(0), lip(-.0075)), half((0, -1, 0), c + v(0, -.034, 0))), ball(c + v(0, .03, 0), v(.112, .2, .134))), 'plate', None, .006).add(path([c + v(np.sin(t) * .186, -.031, np.cos(t) * .206) for t in np.linspace(0, 2 * np.pi, 40)], .0050 * k, 3), 'plate', None, .002)
    hat.add(both(less(grow(bowl, .007 * k), grow(bowl, -.002)), box(c + v(0, .09, 0), v(.0075, .085, .17))), 'plate', None, .005); [hat.add(ball(c + v(np.sin(t) * .124, .022, np.cos(t) * .146), .0058 * k), 'iron', None, .001) for t in np.linspace(0, 2 * np.pi, 13)[:-1]]
    hat.cut(ball(c + v(.075, .085, .075), v(.030, .026, .030)), .016); hat.cut(ball(c + v(-.15, -.012, .13), v(.026, .03, .026)), .012)
    for s in (1, -1): hat.add(path([at(.103 * s, .03, .02), at(.092 * s, -.04, .045), at(.062 * s, -.108, .062), at(0, -.132, .070)], .0052 * k, 6, ((1, 0, 0), .5)), 'strap')
    jack = b.piece('jubon', .0044, 8000, (-.44, .35, -.38), (.44, 1.55, .40)); b.cover(jack, b.torso(low=-.03, high=.01), 'pad', .008, .030); b.skirt(jack, 'pad', hem=.55, r=(.140, .205), folds=(9, .010), slit=(0, .12), thick=.0078, ragged=.004, flare=.035); jack.weigh = b.follow(.82, drop=.3)
    slv = b.piece('mangas', .0044, 4600, (-.55, .5, -.34), (.55, 1.55, .46)); b.sleeves(slv, 'pad', .24, 1.42, .008, .027, .092); [b.cover(slv, b.arm(q, 1.34, 1.52, .090), 'linen', .018, .016, .006, 'Forearm' + q) for q in 'LR']  # rolled up, as at the trough
    for p in (jack, slv): p.cuts(ball(J['ArmL'] + v(.014, .030, 0), .074 * k))  # nothing under the mantle's shoulders: a raised arm came out through it
    # the apron, bib and all, tied over the jack
    ap = b.piece('delantal', .0040, 5200, (-.34, .30, -.10), (.34, 1.5, .40)); b.skirt(ap, 'linen', hem=.42, r=(.172, .242), folds=(8, .010), slit=(np.pi, 2.05), thick=.0052, ragged=.006, flare=.040, seed=1.); b.cover(ap, both(box((0, b.WY + .135 * k, .2 * k), v(.095, .150, .2), None, .01), half((0, 0, -1), (0, 0, .01))), 'linen', .040, .009, .004, 'Chest'); ap.weigh = b.follow(.82, drop=.3)
    legs = b.piece('calzas', .005, 3600, (-.3, 0, -.28), (.3, 1.0, .3)); b.cover(legs, union(*[b.leg(q, -.1, 1.6, .115) for q in 'LR'], box((0, J['Pelvis'][1], 0), v(.2, .08, .22), r=.04)), 'trews', .004, .024); boots = b.piece('botas', .0044, 3400, (-.32, -.01, -.3), (.32, .6, .34)); b.boots(boots, 'boot', 1.34, 'strap', .008, .02)
    gear = Piece('gear', .0032, v(-.34, .50, -.34), v(.34, 1.52, .36), 7500, blend=.01); gear.bones = []; b.belt(gear, 'strap', b.WY - .01 * k, .020, .048, .011, 'iron')
    q_ = v(-.185, .84, -.045); d = unit(V(-.22, -1, -.12)); gear.add(less(limb(q_ + v(0, .03, 0), q_ + d * .20 * k, .037 * k, .029 * k), limb(q_ + v(0, .08, 0), q_ + d * .15 * k, .029 * k, .022 * k)), 'strap', 'Pelvis').add(ring(q_ + v(0, .026, 0), -d, .038 * k, .005 * k), 'boot', 'Pelvis')
    for i in range(6): o = q_ + v(*(rng.uniform(-1, 1, 3) * (.017, 0, .017))) - d * rng.uniform(.045, .075) * k; gear.add(limb(q_ + d * .1 * k, o, .0042 * k), 'pale', 'Pelvis'); [gear.add(plate([(0, 0), (.009, -.008), (.011, -.036), (0, -.044)], o, (np.cos(t), 0, np.sin(t)), -d, .0026, .4), 'fletch', 'Pelvis') for t in (.5 * i, .5 * i + 2.09, .5 * i + 4.19)]
    pin = v(.185, .845, .02); gear.add(limb(pin + v(.012, -.17, 0), pin + v(0, .05, 0), .0205 * k), 'pale', 'Pelvis').add(limb(pin + v(0, .05, 0), pin + v(-.004, .10, 0), .0095 * k, .012 * k), 'pale', 'Pelvis').add(limb(pin + v(.012, -.17, 0), pin + v(.016, -.22, 0), .0095 * k, .012 * k), 'pale', 'Pelvis').add(ring(pin + v(.002, -.0, 0), (0, 1, 0), .024 * k, .005 * k), 'strap', 'Pelvis')  # his rolling pin, just in case
    return [head, mo, hood, hat, jack, slv, ap, legs, boots, gear, b.hands('hand', .42), crossbow(J['WeaponR'])]
