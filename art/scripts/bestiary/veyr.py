"""Veyr, Custodio de las Brasas (El archivo de Arrizon): he was asked to remember for someone else. He read the archive thirteen times, and what he read is still burning in his chest."""
import matter as M
from wardrobe import *
from kiln import *

b = Body('veyr', 1.94, dict(gender=1., age=.72, muscle=.48, weight=.24, height=.85, proportions=.6), {'neck-scale-vert-incr': .35, 'torso-scale-horiz-incr': .2}, dict(hand_=(1.12, 1.12)), dict(), curl=[.25, 1.], elbow=24, open_arms=17)
BACK = dict(w=(.05, .96, -.27))
OVER = dict(melee={1: dict(r=(-.16, .16, .33), w=(.50, .20, .85)), 2: dict(r=(-.08, .08, .34), w=(.80, .0, .60))},  # the butt of a long staff goes past the hip, never through it
            heavy={0: dict(r=(-.28, .44, .12), **BACK), 1: dict(r=(-.25, .10, .33), w=(.22, .72, .65))}, critical={0: BACK, 1: dict(r=(-.27, .04, .10), **BACK)},
            ranged={0: dict(r=(-.30, .34, -.02), w=(.15, .75, -.65)), 2: dict(r=(-.22, .20, .35), w=(.42, .22, .88)), 3: dict(r=(-.16, .10, .35))},
            cast={0: dict(r=(-.30, .34, .12), **BACK), 2: dict(r=(-.27, .20, .32), w=(.16, .86, .34))}, block={0: dict(r=(-.15, .12, .30), l=(.12, .12, .30), w=(.96, .22, .14))},
            heal={0: dict(r=(-.25, .10, .22), w=(.05, .86, -.50)), 1: BACK}, roar={1: dict(r=(-.36, .16, .10), w=(-.10, .97, -.10))}, phase={0: dict(r=(-.25, .02, .26), w=(.05, .78, -.62)), 2: dict(r=(-.36, .30, .08), **BACK)},
            entrance={1: dict(r=(-.27, .28, .14), **BACK)}, victory={1: dict(r=(-.27, .46, .08), **BACK), 2: dict(r=(-.26, .43, .10))}, death={1: dict(w=(.30, .73, .63))}, revive={0: dict(w=(.30, .73, .63)), 1: BACK})
GLOW = 3.4  # the ember has to show in his own dark hall
J, BONES, k, HC = b.J, b.BONES, b.k, b.HC; PLAN = 'biped'; STYLE = dict(stance='caster', robe=True, stoop=6, sway=.8, step=1.14, stiff=.3, jaw=0, lie=.15, pose=dict(l=(.18, .02, .22), v=(.5, .35, .6), vz=(0, 1, 0), r=(-.27, .02, .18), w=(.04, .98, -.22)), over=OVER); FACE = (None, .55); TURN = 20; POSTER = ('cast', .50, -28, 2)
CORE = b.V(.0, 1.23, .06); heat = lambda P: np.clip(1.45 - np.linalg.norm((P - CORE) / (.17 * k, .21 * k, .26 * k), axis=1), 0, 1)
cloth_ = M.cloth((.078, .073, .076), (.265, .240, .225), .008, 1.)
def robe(s):
    """An archivist's gown, once black: ash on the shoulders, a hem the embers have been eating for years, and a border of small writing in dull gold."""
    a = cloth_.paint(s); y = s.P[:, 1] / k; ang = np.arctan2(s.P[:, 0], s.P[:, 2]); band = step(.013, .008, np.abs(y - .245)); script = band * step(-.55, -.1, noise(s.P, (.030, .040, .030), 4)); burn = step(.20, .06, y + .035 * noise(s.P, .05, 6)); ash = step(.2, .9, s.N[:, 1] + .3 * noise(s.P, .04, 3)) * .5; rgb = M.mix(M.mix(a[0], M.C(.56, .39, .15), .8 * script), M.C(.36, .34, .32), ash)
    e = burn * step(.35, .8, noise(s.P, .020, 8)) * step(.12, .03, y); return M.mix(rgb, M.C(.020, .016, .014), .85 * burn), np.clip(a[1] - .3 * script, 0, 1), .6 * script, e[:, None] * M.C(1., .30, .05) * .8
def stone_(s):
    """The mask: black stone, polished where a hand has wiped it, grey in the scars."""
    n = fbm(s.P, .05, 4, 5); rgb = M.mix(M.mix(M.C(.030, .031, .036), M.C(.105, .105, .118), np.clip(.4 + .6 * n, 0, 1)), M.C(.30, .29, .285), .60 * step(.35, .95, s.edge)); v = step(.030, .0, np.abs(noise(s.P, (.07, .05, .07), 9))); return M.mix(rgb, M.C(.52, .50, .48), .22 * v), .66 + .22 * np.clip(s.cav + .3 * n, 0, 1), 0.
def page(s):
    """Leaves of the registers he has already read: writing that still shows, brown towards the edge, black where it burnt."""
    y = s.P[:, 1] / k; lines = step(.1, .8, np.sin(y * 760 + 1.2 * noise(s.P, .09, 2))) * step(-.55, -.2, noise(s.P, (.045, .012, .045), 7)); f = np.clip(1.15 * s.edge + .22 * noise(s.P, .06, 5) + .20, 0, 1); rgb = M.mix(M.C(.47, .385, .265), M.C(.22, .135, .075), step(.05, .55, f)); rgb = M.mix(rgb, M.C(.16, .11, .08), .42 * lines); return M.mix(rgb, M.C(.030, .022, .018), step(.55, .85, f)), .88, 0.
def wax(s): n = noise(s.P, .012, 3); return M.mix(M.mix(M.C(.26, .022, .022), M.C(.55, .075, .055), np.clip(.35 + .5 * n + .5 * s.edge, 0, 1)), M.C(.06, .010, .010), .7 * s.cav), .34, 0.
iron_ = sooty(M.iron(.30, (.125, .120, .125), 1.4), .30, .30)
MATS = dict(skin=M.flesh((.16, .13, .125), (.20, .10, .08), (.27, .23, .21), 1.2), mask=M.Matter(stone_, lambda P: .0012 * fbm(P, .03, 3, 2)), void=M.flat((.012, .010, .010), .9), ember=M.glow((1., .40, .035), 1.), core=M.slag((.070, .052, .046), (.30, .27, .25), (1., .52, .06), .055, 1.15, heat), iron=iron_, edge=M.iron(.22, (.31, .30, .30), 1.), robe=M.Matter(robe, cloth_.relief, cloth_.micro), under=M.cloth((.23, .055, .035), (.44, .13, .080), .008, 1.), page=M.Matter(page), wax=M.Matter(wax, lambda P: .0012 * noise(P, .010, 3)), ribbon=M.cloth((.30, .030, .030), (.52, .10, .085), .005, .5), chain=M.iron(.45, (.27, .26, .265)), brass=M.metal((.50, .36, .15), (.86, .67, .35), (.09, .05, .02), .40), leather=M.leather((.105, .055, .036), (.33, .185, .115)), glove=M.leather((.062, .050, .046), (.21, .165, .14)), wood=M.wood((.095, .066, .048), (.27, .19, .13)), coal=M.slag((.050, .042, .040), (.34, .31, .29), (1., .46, .04), .034, 1.6, lambda P: .95))


def shoulder(P):
    """Leaves lie on the chest; those over a shoulder go with it, or it would come up through them."""
    o = step(.105 * k, .215 * k, np.abs(P[:, 0])) * .84; l = P[:, 0] > 0; return dict(Chest=1 - o, ArmL=o * l, ArmR=o * ~l)
def pieces():
    v = b.V; at = lambda x, y, z: HC + v(x, y, z); rng = np.random.default_rng(13); S = b.form; ny, wy = b.NY / k, b.WY / k
    # the mask: a long plain face with no mouth, two slits, and a split that starts over the left eye
    m = Piece('mascara', .0018, at(-.13, -.20, -.09), at(.13, .19, .19), 13000, 'Head', blend=.003)
    face_ = both(union(ball(at(0, .004, .024), v(.088, .138, .082)), path([at(0, .060, .096), at(0, -.010, .116), at(0, -.048, .118)], [.009 * k, .013 * k, .016 * k], 6), limb(at(-.058, .044, .082), at(.058, .044, .082), .0165 * k), ball(at(-.046, -.030, .070), .026 * k), ball(at(.046, -.030, .070), .026 * k), path([at(0, -.095, .078), at(0, -.150, .060)], [.036 * k, .014 * k], 5), k=.012 * k), half((0, 0, -1), at(0, 0, .002)))
    m.add(face_, 'mask'); m.facet(.056 * k, 7, .030, .0006); whole = m.d.copy()
    for s in (1, -1): m.cut(limb(at(.019 * s, .012, .120), at(.060 * s, .021, .100), .0130 * k, .0085 * k), .002, 'void').add(limb(at(.027 * s, .014, .1005), at(.052 * s, .0195, .0905), .0088 * k, .0060 * k), 'ember', None)
    split_ = [(.030, .108), (.022, .092), (.036, .072), (.028, .050), (.040, .024), (.052, -.010), (.043, -.042), (.055, -.072)]; hit = [m.fall(at(x, y, .30), (0, 0, -1), field=whole) for x, y in split_]
    m.cut(path(hit, [.0014 * k] + [.0046 * k, .0060 * k, .0050 * k, .0060 * k, .0048 * k, .0034 * k] + [.0012 * k], 4), .001, 'void').add(path([p - v(0, 0, .0072) for p in hit[1:-1]], .0040 * k, 4), 'ember', None)
    for y in (-.066, -.080, -.094): m.cut(path([m.fall(at(x, y - .10 * x * x, .3), (0, 0, -1)) for x in (-.034, 0, .030)], [.0008 * k, .0018 * k, .0008 * k], 4), .0008)  # lines of writing where a mouth would be
    m.cut(less(half((0, -1, 0), at(0, .085, 0)), union(ball(at(0, .004, -.012), v(.086, .112, .112)), ball(at(0, -.028, .1), v(.090, .143, .6)))))  # its crown came out through the cowl: above the brow only what the opening shows is left
    hd = b.head('skin', eye=None, tris=2000, vox=.0034); hd.cut(half((0, 0, -1), at(0, -.02, .055)))
    # hood of the same cloth, thrown well forward so the stone sits in its own shadow
    ho = b.piece('capucha', .0040, 7000, (-.34, 1.12, -.32), (.34, 1.86, .34)); b.hood(ho, 'robe', open_=(.090, .142), drop=.006, peak=.075, mantle=.070, hem=.050, gap=.55, thick=.0056, ragged=.020, folds=(11, .013)); [ho.add(path([at(np.sin(a) * rx, -.012 + np.cos(a) * ry, z + (z - .040) * .5 * max(np.cos(a), 0)) for a in np.radians(np.linspace(-138, 138, 25))], [(.0125 + .0025 * np.sin(i * 1.9)) * k for i in range(25)], 4), 'robe', None, .014) for rx, ry, z in ((.095, .137, .012), (.096, .138, .028), (.097, .140, .044), (.099, .143, .060), (.099, .147, .076), (.096, .148, .092))]; ho.add(path([at(0, .098, -.085), at(0, .116, -.045), at(0, .121, -.005), at(0, .123, .030), at(0, .126, .066)], .0165 * k, 6), 'robe', None, .016); ho.weigh = b.mantle()
    # the chest: what burns there, and the plates he keeps nailing over it
    co = b.piece('pecho', .0034, 18000, (-.30, .84, -.28), (.30, 1.52, .30), .010); b.cover(co, both(b.torso(low=.02, high=-.02), box((0, .95 * k, 0), v(.170, .6, .3))), 'core', .004, .018, 0, 'Chest'); b.armless(co, .06)
    bare = co.d.copy()
    def out(x, y, side=1):
        """Where a plate lies: on what burns, or where the body says it should be if the ember has fallen away there."""
        a, c = (f_.fall(v(x, y, .5 * side), (0, 0, -side), field=g_) for f_, g_ in ((S, None), (co, bare))); return c if 0 <= (c - a)[2] * side < .045 * k else a + v(0, 0, .020 * side)
    def shard(x, y, w, h, turn, side=1, mat='iron', lift=.007):
        """A plate of no shape in particular, hammered flat on the body where it covers best."""
        o = out(x, y, side); n = S.grad(np.array([o], F))[0][0].astype(float); n = unit(n + V(0, 0, .35 * side)); u = unit(np.cross((0, 1, 0), n)); w_ = np.cross(n, u); c_, s_ = np.cos(np.radians(turn)), np.sin(np.radians(turn)); u, w_ = u * c_ + w_ * s_, w_ * c_ - u * s_; q = 6; t = np.sort(rng.uniform(-.28, .28, q) + np.arange(q) * 2 * np.pi / q); r = rng.uniform(.98, 1.34, q)
        poly = [(np.sin(a) * w * r_ * k, np.cos(a) * h * r_ * k) for a, r_ in zip(t, r)]; co.add(plate(poly, o + n * lift * k, u, w_, .0150 * k, .35, .25), mat, 'Chest', .001)
        for a, r_ in list(zip(t, r))[::2]: p = o + n * (lift + .007) * k + (u * np.sin(a) * w + w_ * np.cos(a) * h) * r_ * .74 * k; co.add(ball(p, .0056 * k), 'edge', 'Chest', .001)
    for x, y, w, h, a, mt in ((-.098, 1.335, .062, .050, 12, 'iron'), (.104, 1.325, .058, .056, -20, 'edge'), (-.120, 1.235, .048, .056, 5, 'edge'), (.118, 1.220, .050, .052, 24, 'iron'), (-.088, 1.140, .056, .048, -14, 'iron'), (.084, 1.128, .054, .044, 10, 'iron'), (.010, 1.075, .066, .040, 4, 'edge'), (.004, 1.392, .046, .030, -6, 'iron'), (-.026, 1.305, .044, .046, 22, 'iron'), (.048, 1.262, .034, .050, -16, 'iron'), (-.040, 1.165, .040, .052, 9, 'edge'), (-.060, 1.040, .050, .036, 18, 'iron'), (.080, 1.030, .050, .038, -12, 'edge')): shard(x, y, w, h, a, 1, mt)
    for x, y, w, h, a in ((-.080, 1.33, .080, .066, 8), (.086, 1.32, .078, .070, -12), (.0, 1.21, .090, .062, 3), (-.09, 1.10, .064, .058, -9), (.088, 1.09, .068, .056, 14)): shard(x, y, w, h, a, -1)
    # gown, its lining, the sleeves
    ro = b.piece('toga', .0046, 13000, (-.46, -.01, -.46), (.46, 1.12, .46)); b.skirt(ro, 'robe', wy + .02, .030, (.135, .300), folds=(12, .020), ragged=.022, flare=.06, thick=.0062, slit=(0, .42)); ro.weigh = b.follow(.38, shin=.58); ro.least = 300
    un = b.piece('tunica', .0050, 5200, (-.36, .02, -.36), (.36, 1.16, .36)); b.skirt(un, 'under', wy + .01, .085, (.120, .215), folds=(9, .012), ragged=.016, flare=.04, thick=.0056); un.weigh = b.follow(.42, shin=.58); un.least = 300
    sl = b.piece('mangas', .0044, 7000, (-.62, .50, -.34), (.62, 1.62, .44)); b.sleeves(sl, 'robe', -.28, 1.40, .008, .024, .118); sl.cut(half((0, -1, 0), J['ArmL'] + v(0, .022, 0))); sl.least = 300  # the round of the shoulder stays under the leaves
    for q in 'LR':  # wide cuffs, open like the mouth of a sack
        E, H = J['Forearm' + q], J['Hand' + q]; d = unit(H - E); c = E * .62 + H * .38; e = E * .10 + H * .90 - v(0, .020, 0); sl.add(both(less(limb(c, e + d * .03 * k, .052 * k, .100 * k), limb(c, e + d * .03 * k, .043 * k, .0905 * k)), half(d, e + d * .02 * k)), 'robe', 'Forearm' + q, .006).add(ring(e + d * .016 * k, d, .0945 * k, .0044 * k), 'brass', 'Forearm' + q, .002)
    bo = b.piece('botas', .0044, 3000, (-.32, -.01, -.3), (.32, .56, .36)); b.boots(bo, 'leather', 1.52, 'leather', .008, .018)
    # three rows of leaves on the shoulders, sewn like tiles
    pg = b.piece('hojas', .0030, 14000, (-.44, 1.02, -.34), (.44, 1.60, .34), .003); pg.bones = []; pg.least = 40; pg.weigh = shoulder
    def yoke(x, y, z):
        """The cloth they are sewn to: without it a lifted shoulder leaves them in the air."""
        x, y, z = x / F(k), F(ny) - y / F(k), (z / F(k) + F(.010)) / F(.72); a = np.arctan2(x, z); R = np.sqrt(x * x + z * z); r = np.interp(y, (0, .016, .044, .078, .250), (.124, .138, .180, .217, .298)).astype(F) + F(.016) * np.abs(np.sin(a)) ** 3
        return np.maximum(np.maximum(np.abs(R - r) - F(.0042), np.maximum(F(.004) - y, y - F(.212) - F(.012) * np.sin(9 * a) - F(.008) * np.sin(23 * a))), (F(.70) - np.abs(a)) * R) * F(.62 * k)
    pg.add(Prim(v(-.36, ny - .240, -.28), v(.36, ny, .26), yoke), 'robe', 'Chest', .001)
    for row, (r_, y0, L, n_) in enumerate(((.225, ny - .078, .190, 19), (.188, ny - .044, .170, 16), (.146, ny - .016, .150, 13))):
        for i in range(n_):
            a = np.radians(38 + (284. * (i + .5 * (row % 2)) / n_)); d = V(np.sin(a), 0, np.cos(a) * .72); o = V(0, y0 + rng.uniform(-.006, .006) + .012 * abs(np.sin(a)), -.010) * k + d * (r_ + .016 * abs(np.sin(a)) ** 3) * k; dn = unit(V(0, -1, 0) + unit(d) * rng.uniform(.34, .60)); t_ = unit(np.cross(dn, unit(d))); w = rng.uniform(.040, .056) * k; l = L * rng.uniform(.66, 1.12) * k
            z = [(-w, 0), (w, 0), (w * rng.uniform(.86, 1.05), l * .55), (w * rng.uniform(.5, .95), l * rng.uniform(.82, 1.)), (w * rng.uniform(-.2, .3), l * rng.uniform(.86, 1.04)), (-w * rng.uniform(.5, .95), l * rng.uniform(.74, 1.)), (-w * rng.uniform(.88, 1.05), l * .5)]
            side = 'ArmL' if o[0] > .155 * k else 'ArmR' if o[0] < -.155 * k else 'Chest'; pg.add(plate(z, o, t_, dn, .0052 * k, .5, rng.uniform(-.5, .5)), 'page', side if row < 1 else 'Chest')
    pg.add(path([V(np.sin(a) * .158, ny - .010 + .010 * abs(np.sin(a)), np.cos(a) * .118 - .010) * k for a in np.radians(np.linspace(36, 324, 26))], .0075 * k, 4), 'leather', 'Chest', .001)
    # two clasps and the chain of the archive: neck, breast, waist, and round the arm that holds the staff
    ge = Piece('cadenas', .0034, v(-.52, .40, -.36), v(.52, 1.62, .46), 15000, blend=.008); ge.bones = []; ge.least = 80
    clasp = [out(x, 1.405) + v(0, 0, .030) for x in (-.118, .118)]; [ge.add(disc(p - v(0, 0, .012), p + v(0, 0, .008), .026 * k), 'brass', 'Chest', .001).add(ball(p + v(0, 0, .010), v(.012, .012, .008)), 'ember', 'Chest') for p in clasp]
    chain(ge, [clasp[0] + v(0, -.02, .006), out(-.060, 1.300) + v(0, 0, .040), out(.012, 1.262) + v(0, 0, .046), out(.070, 1.300) + v(0, 0, .040), clasp[1] + v(0, -.02, .006)], .0250 * k, .0062 * k, 'chain', 'Chest')
    chain(ge, [clasp[1] + v(.004, -.03, .006), out(.110, 1.200) + v(.01, 0, .036), out(.020, 1.120) + v(0, 0, .040), out(-.086, 1.040) + v(0, 0, .038), v(-.165, wy - .01, .060)], .0290 * k, .0072 * k, 'chain', 'Chest')
    a, e, h = J['ArmR'], J['ForearmR'], J['HandR']; g, m_ = e * .62 + h * .38, e * .10 + h * .90 - v(0, .020, 0); d = unit(m_ - g); t_ = unit(np.cross(d, (0, 0, 1))); f = np.cross(d, t_)  # wound on the cuff itself, which opens towards the hand
    wind = [g + (m_ - g) * t + (t_ * np.sin(t * 22) + f * np.cos(t * 22)) * (.0625 + .048 * t) * k for t in np.linspace(.06, .74, 26)]; chain(ge, wind, .0240 * k, .0064 * k, 'chain', 'ForearmR')
    # the belt: a seal for every register he has given up for lost
    b.belt(ge, 'leather', b.WY - .004 * k, .030, .030, .013, 'brass', (2, 0, -2), 'Pelvis')
    girth = b.waist(wy - .012, 1., 0)
    for i, a in enumerate(np.radians((-165, -132, -104, -78, -54, -33, 32, 52, 76, 100, 135, 168))):
        d = V(np.sin(a), 0, np.cos(a)); p = V(0, b.WY - .012 * k, 0) + d * (np.interp(a, *girth) + .052) * k; r = (.0245 + .004 * (i % 3)) * k; ge.add(disc(p - d * .004 * k, p + d * .007 * k, r), 'wax', 'Pelvis', .002); t_ = unit(np.cross((0, 1, 0), d)); [ge.add(ball(p + (t_ * np.sin(q_) + V(0, np.cos(q_), 0)) * r * .98, r * rng.uniform(.18, .34)), 'wax', 'Pelvis', .004) for q_ in np.linspace(0, 6.28, 8)[:-1]]
        ge.add(ring(p + d * .008 * k, d, r * .62, .0022 * k), 'wax', 'Pelvis', .001).add(plate([(-.008 * k, -.010 * k), (.008 * k, -.010 * k), (.002 * k, .010 * k), (-.004 * k, .011 * k)], p + d * .009 * k, t_, V(0, 1, 0), .004 * k), 'wax', 'Pelvis', .001)
        for j, (w_, L) in enumerate(((.0125, .13 + .03 * ((i * 3) % 4)), (.0105, .10 + .03 * ((i * 5) % 3)))): o = p - V(0, r * .7, 0) + t_ * (.010 * (1 - 2 * j)) * k + d * (.002 - .004 * j) * k; ge.add(plate([(-w_ * k, 0), (w_ * k, 0), (w_ * k, L * k), (0, (L - .014) * k), (-w_ * k, L * k)], o, t_, unit(V(0, -1, 0) + d * (.20 + .06 * j)), .0050 * k, .3, .15), 'ribbon' if (i + j) % 2 else 'page', 'Pelvis')
    # a register on a short chain at his left hip: the one he has not finished
    c = V(.205, wy - .270, .085) * k; R = euler(10, 62, 8); ax = lambda x, y, z: c + R @ v(x, y, z); chain(ge, [v(.150, wy - .03, .075), v(.185, wy - .10, .085), ax(0, .088, 0)], .0230 * k, .0060 * k, 'chain', 'Pelvis')
    ge.add(box(ax(0, 0, 0), v(.052, .072, .019), R, .003 * k), 'page', 'Pelvis'); [ge.add(box(ax(.003, 0, z), v(.058, .078, .0052), R, .003 * k), 'leather', 'Pelvis', .001) for z in (-.022, .022)]; ge.add(box(ax(-.056, 0, 0), v(.0065, .078, .026), R, .004 * k), 'leather', 'Pelvis', .002)
    for x in (.050, -.044):
        for y in (.066, -.066): ge.add(box(ax(x, y, 0), v(.013, .013, .0300), R, .002 * k), 'brass', 'Pelvis', .001)
    ge.add(box(ax(.020, 0, 0), v(.044, .009, .0300), R, .002 * k), 'brass', 'Pelvis', .001)
    # the staff: an iron snuffer turned over, with coals in it, and a chain that ends in a closed lock
    w = J['WeaponR']; q = lambda x, y, z=0.: w + v(x, y, z); st = Piece('baculo', .0032, q(-.20, -.78, -.20), q(.24, .98, .20), 11000, 'WeaponR', blend=.003); haft(st, w, -.72 * k, .62 * k, .0150 * k, 'wood', [y * k for y in (-.40, -.13, .13, .40)], 'brass', .004)
    st.add(limb(q(0, -.70), q(0, -.77), .0190 * k, .0060 * k), 'edge', None, .002).add(limb(q(0, .54), q(0, .68), .0195 * k, .0240 * k), 'iron', None, .002); cup = [(0, .024 * k), (.020 * k, .058 * k), (.060 * k, .082 * k), (.110 * k, .092 * k), (.118 * k, .097 * k)]; c = q(0, .665); st.add(lathe(c, cup), 'iron').cut(lathe(c, [(.022 * k, .044 * k), (.062 * k, .070 * k), (.125 * k, .084 * k)]))
    for i in range(7): t = i * 2 * np.pi / 7; e_ = V(np.sin(t), 0, np.cos(t)); st.cut(limb(c + v(0, .072, 0) + e_ * .04 * k, c + v(0, .072, 0) + e_ * .12 * k, .0125 * k), .001); st.add(path([c + v(0, .108, 0) + e_ * .092 * k, c + v(0, .165, 0) + e_ * .106 * k, c + v(0, .225, 0) + e_ * .074 * k], [.0088 * k, .0070 * k, .0020 * k], 5), 'iron', None, .001)
    st.add(ring(c + v(0, .115, 0), (0, 1, 0), .096 * k, .0066 * k, 1.4), 'brass', None, .001); [st.add(rock(c + v(*p), v(.030, .025, .028), euler(*rng.uniform(-60, 60, 3)), i), 'coal') for i, p in enumerate(((-.034, .088, .018), (.032, .090, .022), (.0, .092, -.036), (.0, .120, .004), (-.034, .100, -.020), (.036, .102, -.018)))]
    st.add(path([q(0, .575), q(.050, .590), q(.088, .560), q(.092, .520)], [.0110 * k, .0100 * k, .0085 * k, .0060 * k], 6), 'iron', None, .002); chain(st, [q(.090, .520), q(.094, .400), q(.086, .285)], .0240 * k, .0062 * k, 'chain')
    L_ = q(.086, .215); st.add(box(L_, v(.034, .040, .017), None, .005 * k), 'brass', None, .001).add(path([L_ + v(-.022, .036, 0), L_ + v(-.020, .064, 0), L_ + v(0, .076, 0), L_ + v(.020, .064, 0), L_ + v(.022, .036, 0)], .0062 * k, 5), 'edge', None, .001).cut(union(ball(L_ + v(0, .006, .018), .0070 * k), limb(L_ + v(0, .004, .018), L_ - v(0, .016, -.018), .0032 * k)), .001, 'void')
    return [m, hd, ho, co, un, ro, sl, bo, pg, ge, b.hands('glove', .26, .0029, 4600), st]
