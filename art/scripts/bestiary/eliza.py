"""Lady Eliza Farrow (SAR-4, 1×1): Lord Merick's wife, who has not grown a day older since the night she stopped breathing. Court black, blood velvet, and a blade as thin as her patience."""
import matter as M
from wardrobe import *

b = Body('eliza', 1.50, dict(gender=.0, age=.5, muscle=.38, weight=.34, height=.65, cupsize=.5, firmness=.75, proportions=.9), {'head-oval': .6, '*-cheek-bones-incr': .9, '*-cheek-volume-decr': .5, 'neck-scale-vert-incr': .55, 'nose-scale-horiz-decr': .4}, dict(hand_=(.94, 1.16)), dict(), None, curl=[.42, 1.], elbow=26, open_arms=16)
J, BONES, k, HC = b.J, b.BONES, b.k, b.HC; PLAN = 'biped'; FACE = (None, .46); TURN = 22; POSTER = ('entrance', .74, -26, 2)
SWOON = dict(p=(0, -.012, .03), pr=(4, 0, 0), fr=(-.07, -.02, 0, 0, -5), fl=(.06, .02, 0, 0, 5)); LAID = dict(fr=(-.045, -.80, -.03, 72, -3), fl=(.04, -.78, -.03, 72, 3))  # she faints all of a piece, legs straight and together: kneeling, her boots come out through the back of the gown; apart, they split it in two
TOPPLE = dict(p=(0, -.30, .10), pr=(46, 0, 0), s=(12, 6, 0), fr=(-.05, -.57, 0, 40, -4), fl=(.045, -.54, 0, 40, 4))
STYLE = dict(faint=TOPPLE, over=dict(death={1: SWOON, 4: LAID, 6: LAID}), stance='caster', robe=True, stoop=-2, sway=.9, step=1.04, jaw=9, lie=.13, pose=dict(r=(-.205, -.075, .10), w=(-.22, -.62, .76), l=(.135, .035, .215), v=(-.35, .75, .55), vz=(.2, .6, -.7), look=(-3, 0)))
def damask(P):
    """Silk figured with the star of the Farrow, eight points in a lattice."""
    x, y = np.arctan2(P[:, 0], P[:, 2] + .02) * .15 * k, P[:, 1]; s = .058 * k; r = np.round(y / s); u = (x / s + .5 * (r % 2)) % 1 - .5; w = y / s - r; a, d = np.arctan2(u, w), np.hypot(u, w); star = step(.02, -.02, d - .13 - .17 * np.abs(np.cos(4 * a)) ** 5); return star * .7
def velvet(tone, light):
    m = M.cloth(tone, light, .004, .12)
    def paint(s): a = m.paint(s); rim = np.clip(s.edge * .9 + .25 * noise(s.P, .03, 4), 0, 1); low = step(.10, .0, s.P[:, 1] / k + .02 * noise(s.P, .03, 9)); return M.mix(M.mix(a[0], M.C(*light), .45 * rim), M.C(.05, .035, .03), .7 * low), .74, 0
    return M.Matter(paint, m.relief, m.micro)
silver = M.metal((.44, .42, .42), (.92, .90, .88), (.09, .08, .09), .26)
MATS = dict(skin=M.skin((.80, .73, .72), (.66, .46, .50), (.36, .27, .36)), hand=M.skin((.76, .69, .68), (.58, .40, .44), (.33, .25, .33)), eye=M.eye(b.eyes(), (.72, .05, .04), (.80, .74, .72), (0, 0, 1), .48, .34, .25), lip=M.skin((.34, .025, .04), (.26, .02, .03)), hair=M.hair((.012, .010, .014), (.075, .064, .088), crown=b.HC, axis=(0, .85, -.5)), brow=M.flat((.04, .03, .035), .8), silk=M.cloth((.050, .042, .050), (.16, .135, .16), .004, .15, damask), black=velvet((.040, .034, .042), (.15, .125, .155)), velvet=velvet((.215, .018, .032), (.52, .075, .085)), gold=M.metal((.50, .34, .15), (.92, .72, .38), (.11, .06, .03), .32), silver=silver, steel=M.metal((.42, .43, .46), (.95, .96, .98), (.10, .09, .10), .16), ruby=M.crystal((.30, .010, .025), (.95, .20, .20), (.34, .01, .02), .6), nail=M.leather((.10, .012, .022), (.34, .05, .07)), shoe=M.leather((.05, .035, .04), (.17, .12, .13)), lace=M.cloth((.055, .045, .055), (.20, .17, .20), .003, .1))


def pieces():
    v = b.V; at = lambda x, y, z: HC + v(x, y, z); rng = np.random.default_rng(64); NY, WY = b.NY, b.WY; S = b.form
    head = b.head('skin', lip='lip', brow='brow', tris=8200); head.tint(ball(b.MO + v(0, -.001, -.002), v(.0205, .0052, .016)), 'lip')
    hair = Piece('hair', .0025, at(-.17, -.62, -.24), at(.17, .20, .14), 12000, blend=.014); hair.add(both(less(ball(at(0, .012, -.016), v(.084, .108, .106)), ball(at(0, -.034, .090), v(.064, .104, .062))), half((0, -1, .5), at(0, -.040, 0))), 'hair', 'Head', .006)
    for i in range(96):  # drawn off the brow, high and tight
        t = -1.70 + 3.40 * i / 95 + rng.normal() * .01; d = unit(V(np.sin(t) * .84, .66 * np.cos(t) + .06, .60 + .24 * np.cos(t))); p = head.fall(HC + d * .30, -d, .30); bk = unit(V(np.sin(t) * .20, .42 + .30 * np.cos(t), -.90)); s_ = rng.uniform(.9, 1.15) * k
        hair.add(path([p - d * .0015, p + bk * .014 * s_ + d * .002 * k, p + bk * .036 * s_ + d * .006 * k, p + bk * .070 * s_ + d * .010 * k], [.0010 * k, .0022 * k, .0034 * k, .0046 * k], 5), 'hair', 'Head', .0014)
    hair.add(ball(at(0, .092, -.082), v(.058, .044, .052)), 'hair', 'Head', .014); [hair.add(ring(at(0, .092, -.082), euler(-30, i * 36, 14) @ V(1, .3, 0), .047 * k, .0082 * k), 'hair', 'Head', .004) for i in range(5)]
    for i in range(46):  # and then let fall to the waist
        a = -1.25 + 2.5 * i / 45; w = rng.normal(size=6); r = .5 + .5 * (i % 3) / 2; x = np.sin(a); L = rng.uniform(.40, .50) - .10 * abs(x); hair.add(path([at(.040 * x, .085, -.105), at(.078 * x, .010, -.112 - .020 * r), at(.090 * x + .004 * w[0], -.110, -.104 - .020 * r), at(.110 * x + .008 * w[1], -.110 - L * .35, -.142 - .012 * r + .035 * abs(x)), at(.100 * x + .012 * w[2], -.110 - L * .72, -.150 - .010 * r + .040 * abs(x)), at(.074 * x + .014 * w[3], -.110 - L, -.140 + .030 * abs(x))], [.0060 * k, .0088 * k, .0094 * k, .0086 * k, .0064 * k, .0012], 5), 'hair', None, .0032)
    def loose(P): u = step(NY - .02 * k, NY + .10 * k, P[:, 1]); q = step(NY - .10 * k, WY + .05 * k, P[:, 1]) * .5 * (1 - u); return dict(Head=u, Chest=1 - u - q, Cape=q)
    hair.weigh = loose; hair.least = 200
    tiara = Piece('tiara', .0022, at(-.13, .02, -.12), at(.13, .24, .16), 3000, 'Head', blend=.004); T = np.linspace(-1.35, 1.35, 23); q = [hair.fall(at(np.sin(t) * .3, .082, -.014 + np.cos(t) * .3), (-np.sin(t), 0, -np.cos(t)), .4) + V(np.sin(t), .3, np.cos(t)) * .0020 * k for t in T]; tiara.add(path(q, .0032 * k, 3, ((0, 1, 0), 1.6)), 'silver')
    for i in range(2, 21, 2): L = (.050 - .026 * abs(i - 11) / 9 + .010 * (i % 4 == 0)) * k; d = unit(V(np.sin(T[i]) * .35, 1, np.cos(T[i]) * .15)); tiara.add(limb(q[i], q[i] + d * L, .0030 * k, .0007), 'silver', None, .002); i % 4 == 0 and tiara.add(ball(q[i] + d * L * .28, .0048 * k), 'silver', None, .001)
    tiara.add(gem(q[11] + v(0, .012, .004), (0, 1, .1), .0085 * k, .022 * k, .012 * k), 'ruby').add(ring(q[11] + v(0, .010, .002), (0, 0, 1), .0125 * k, .0022 * k), 'silver')
    gown = b.piece('corpino', .0042, 7600, (-.34, .60, -.34), (.34, 1.60, .36)); b.cover(gown, b.torso(low=-.045, high=-.030), 'silk', .002, .018)
    neck = Prim((-.2, NY - .22 * k, .0), (.2, NY + .1, .4), lambda x, y, z: np.abs(x) - F(.105 * k) * np.clip((y - F(NY - .165 * k)) / F(.135 * k), 0, 1.4) ** .8); gown.cut(neck, .003 * k); gown.weigh = b.follow(.32); gown.weigh.bare = b.flank(.04); gown.least = 800
    bust = b.skin('escote', both(b.torso(low=.10, high=.02), box((0, NY - .10 * k, .10 * k), v(.13, .15, .13))), 'skin', .0040, 2200); bust.bones = [(ball((0, NY - .1 * k, 0), .3), 'Chest')]
    skirt = b.piece('falda', .0048, 9000, (-.50, 0, -.56), (.50, 1.16, .50)); b.skirt(skirt, 'velvet', hem=.004, r=(.100, .285), folds=(11, .024), ragged=.0, thick=.0078, power=1.05, flare=.12, slit=(0, .36)); skirt.weigh = b.follow(.34, shin=.3)
    under = b.piece('enagua', .0050, 4200, (-.40, 0, -.10), (.40, 1.10, .46)); b.skirt(under, 'black', hem=.010, r=(.092, .245), folds=(15, .014), ragged=.0, thick=.0070, power=1.05, flare=.10); under.cut(half((0, 0, 1), (0, 0, .02))); under.weigh = b.follow(.34, shin=.3)
    trim = b.piece('ribete', .0034, 5200, (-.42, 0, -.20), (.42, 1.46, .52), blend=.02); wy, ny = WY / k, NY / k
    for s in (1, -1):  # gold down both edges of the opening
        pts = []
        for y in np.linspace(wy - .035, .020, 15):
            for e in np.linspace(.04, 1.2, 60):  # first angle at which the velvet is met
                o = V(np.sin(e) * s, 0, np.cos(e)); p = o * .9 + V(0, y, 0); d = skirt.sample((V(0, y, 0) * k + o * np.arange(.05, .40, .004)[:, None] * k).astype(F))
                if (d < 0).any(): r_ = np.arange(.05, .40, .004)[np.flatnonzero(d < 0)[-1]]; pts.append(V(0, y, 0) * k + V(np.sin(e + .03) * s, 0, np.cos(e + .03)) * (r_ + .004) * k); break
        trim.add(path(pts, .0062 * k, 4, ((0, 0, 1), .8)), 'gold'); [trim.add(ball(p * .5 + q_ * .5 + v(0, 0, .004), .0088 * k), 'gold', None, .002) for p, q_ in zip(pts[1::2], pts[2::2])]
    trim.weigh = b.follow(.34, shin=.3)
    slv = b.piece('mangas', .0042, 5200, (-.56, .45, -.32), (.56, 1.56, .46)); b.sleeves(slv, 'silk', 0, 1.86, .002, .013, .085); slv.cut(b.flank(.45, .12, True)); slv.least = 500
    for q, s in (('L', 1), ('R', -1)):
        A, E, W = J['Arm' + q], J['Forearm' + q], J['Hand' + q]; u = unit(E - A)
        for i in range(9): a = i / 9 * 2 * np.pi; e1 = unit(np.cross(u, (0, 0, 1))); e2 = np.cross(u, e1); o = e1 * np.cos(a) + e2 * np.sin(a); slv.add(path([A + v(.004 * s, .030, 0) + o * .040 * k, A + u * .045 * k + o * .068 * k, A + u * .105 * k + o * .064 * k, A + u * .150 * k + o * .042 * k], [.0100 * k, .0190 * k, .0180 * k, .0100 * k], 5), 'velvet', 'Arm' + q, .004)  # slashed puffs
        for i in range(12): a = i / 12 * 2 * np.pi; o = e1 * np.cos(a) + e2 * np.sin(a); slv.add(ball(A - u * .006 * k + v(-.010 * s, .010, 0) + o * .060 * k, v(.0215, .0215, .0215)), 'velvet', 'Chest', .006)  # rolled wing: it closes the armhole and stays put when the arm goes up
        slv.add(ring(A + u * .155 * k, u, .046 * k, .0062 * k, 1.8), 'gold', 'Arm' + q); d = unit(W - E); c = E * .16 + W * .84; slv.add(less(path([c - d * .02, c + d * .035 * k, c + d * .080 * k], [.036 * k, .042 * k, .054 * k], 6), path([c - d * .05, c + d * .035 * k, c + d * .12 * k], [.028 * k, .036 * k, .056 * k], 6)), 'velvet', 'Forearm' + q, .003).add(ring(c - d * .012 * k, d, .034 * k, .0052 * k, 1.8), 'gold', 'Forearm' + q)
    col = b.piece('gola', .0036, 6400, (-.32, 1.22, -.34), (.32, 1.86, .22)); y0 = NY - .045 * k  # a collar that stands up behind her head like a hand of cards
    def fan(x, y, z): t = np.clip((y - F(y0)) / F(.235 * k), 0, 1); zz = z + F(.020 * k); a = np.arctan2(x, zz); r_ = F(k) * (.098 + .115 * t ** 1.25); q_ = np.sqrt((x * .92) ** 2 + (zz * 1.04) ** 2); g_ = np.abs(a); hi = F(.235 * k) * np.clip((g_ - F(1.02)) / F(1.0), 0, 1) ** .55 * (1 - .13 * (1 - np.abs(np.cos(a * 5.5 + np.pi / 2 * 0))) ** 1.0); return np.maximum(np.maximum(np.abs(q_ - r_ - F(.0032 * k) * np.cos(a * 22)) - F(.0046 * k), np.maximum(F(y0 - .02 * k) - y, y - F(y0) - hi)), (F(1.0) - g_) * F(.1)) * F(.74)
    col.add(Prim((-.29 * k, y0 - .03, -.29 * k), (.29 * k, y0 + .25 * k, .18 * k), fan), 'velvet', 'Chest')
    def edge(a): g_ = abs(a); hi = .235 * np.clip((g_ - 1.02) / 1.0, 0, 1) ** .55 * (1 - .13 * (1 - abs(np.cos(a * 5.5)))); t = hi / .235; r_ = .098 + .115 * t ** 1.25; return V(np.sin(a) * r_ / .92 * k, y0 + (hi - .003) * k, (np.cos(a) * r_ / 1.04 - .020) * k)
    A_ = np.linspace(1.06, 2 * np.pi - 1.06, 64); col.add(path([edge((a + np.pi) % (2 * np.pi) - np.pi) for a in A_], .0048 * k, 2), 'gold', 'Chest', .001); col.weigh = None; col.bones = [(ball((0, y0, 0), .3), 'Chest')]
    gem_ = Piece('joyas', .0024, v(-.24, .62, -.24), v(.24, 1.60, .34), 6000, blend=.01); gem_.bones = []; ny0 = J['Neck'][1]
    R_ = [S.fall(V(np.sin(t) * .3, ny0 + (.030 - .030 * np.cos(t)) * k, J['Neck'][2] + np.cos(t) * .3), (-np.sin(t), 0, -np.cos(t)), .5) + V(np.sin(t), 0, np.cos(t)) * .003 for t in np.linspace(-np.pi, np.pi, 30)]; gem_.add(path(R_, .0060 * k, 3, ((0, 1, 0), 2.0)), 'lace', 'Neck'); c = R_[15] + v(0, -.004, .004); gem_.add(gem(c, (0, 1, .1), .0100 * k, .018 * k, .020 * k), 'ruby', 'Neck').add(ring(c, (0, 0, 1), .0140 * k, .0024 * k), 'gold', 'Neck')
    on = lambda x, y, d=.012: S.fall(V(x, y, .5) * k, (0, 0, -1), .8) + v(0, 0, d); c = on(0, ny - .168, .020)
    [gem_.add(limb(c, c + v(np.sin(a), np.cos(a), 0) * (.034 if i % 2 == 0 else .021), .0052 * k, .0010), 'silver', 'Chest', .001) for i, a in enumerate(np.arange(8) * np.pi / 4)]; gem_.add(ball(c + v(0, 0, .003), v(.0095, .0095, .006)), 'ruby', 'Chest')  # the star of the house
    for s in (1, -1): gem_.add(path([on(.104 * s, ny - .036, .013), on(.075 * s, ny - .085, .015), on(.040 * s, ny - .135, .016), on(.012 * s, ny - .160, .018)], .0050 * k, 5), 'gold', 'Chest')
    hug = b.waist((WY - .010 * k) / k, 1., 0.); belt = [V(np.sin(t) * (.024 + np.interp(t, *hug)), wy - .010 - .058 * max(np.cos(t), 0) ** 3, np.cos(t) * (.024 + .012 * max(np.cos(t), 0) + np.interp(t, *hug))) * k for t in np.linspace(-np.pi, np.pi, 41)]
    gem_.add(path(belt, .0066 * k, 2, ((0, 1, 0), 1.8)), 'gold', 'Pelvis'); [gem_.add(ball(p + unit(p * (1, 0, 1)) * .004, .0082 * k), 'gold', 'Pelvis', .001) for p in belt[::2]]; c = belt[20]; gem_.add(gem(c + v(0, -.006, .006), (0, 1, .1), .0125 * k, .020 * k, .028 * k), 'ruby', 'Pelvis'); pend = [c + v(0, -.02, .006), c + v(0, -.12, .018), c + v(0, -.22, .034)]; chain(gem_, curve(pend, 7), .0135 * k, .0026 * k, 'gold', 'Pelvis'); gem_.add(gem(pend[-1] + v(0, -.022, .002), (0, -1, 0), .0095 * k, .030 * k, .012 * k), 'ruby', 'Pelvis')
    w = J['WeaponR']; q = lambda x, y, z=0.: w + V(x, y, z) * k; sw = Piece('estoque', .0026, q(-.10, -.16, -.10), q(.10, .84, .10), 4200, 'WeaponR', blend=.004)
    sw.add(limb(q(0, .055), q(0, .81), .0086 * k, .0014, ((0, 0, 1), .42)), 'steel'); sw.add(limb(q(0, -.062), q(0, .040), .0098 * k, .0088 * k), 'black'); [sw.add(ring(q(0, y), (.2, 1, 0), .0098 * k, .0018 * k), 'silver') for y in np.arange(-.055, .04, .012)]; sw.add(gem(q(0, -.082), (0, 1, 0), .0125 * k, .018 * k, .020 * k), 'ruby').add(ring(q(0, -.066), (0, 1, 0), .0105 * k, .0036 * k), 'silver')
    sw.add(path([q(-.072, .058), q(-.03, .046), q(.03, .046), q(.072, .034)], [.0034 * k, .0050 * k, .0050 * k, .0034 * k], 5), 'silver'); [sw.add(ball(q(x, y), .0072 * k), 'silver', None, .002) for x, y in ((-.074, .058), (.074, .034))]; sw.add(path([q(.030, .046), q(.056, .010, .010), q(.050, -.040, .010), q(.008, -.070)], .0034 * k, 6), 'silver'); [sw.add(ring(q(0, .058, .0), (.0, z, 1 - abs(z) * .5), .030 * k, .0028 * k), 'silver') for z in (.9, -.9)]
    feet = b.piece('zapatos', .0046, 1000, (-.25, -.01, -.2), (.25, .16, .3)); b.boots(feet, 'shoe', 1.88, 'shoe', .003, .012)
    return [head, hair, tiara, bust, gown, skirt, under, trim, slv, col, gem_, feet, b.hands('hand', .10), sw]
