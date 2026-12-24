"""Monje del cristal frío (ASHES-MON-030, 1×1): he prayed for the thirst to stop, on the salt lake, in winter. Both of them stopped."""
import matter as M
from wardrobe import *

b = Body('icemonk', 1.64, dict(age=.65, muscle=.40, weight=.25, height=.65), {'*-cheek-volume-decr': 1, '*-cheek-bones-incr': .8, 'neck-scale-vert-incr': .3}, dict(hand_=(1., 1.14)), dict(), {'Orrery': ('WeaponL', lambda j: j['WeaponL'] + (0, .15, .02))}, curl=[.95, .5], elbow=32, open_arms=16)
J, BONES, k, HC = b.J, b.BONES, b.k, b.HC; PLAN = 'biped'; STYLE = dict(stance='caster', robe=True, stoop=5, stiff=.5, sway=.8, step=1.04, jaw=10, lie=.13, pose=dict(l=(.13, .06, .27), v=(0, 1, .1), vz=(0, 0, 1), r=(-.17, .02, .20), w=(.3, .8, .5))); FACE = (None, .50); TURN = 20; POSTER = ('cast', .5, -28, 3)
def ice(s):
    """Mineral ice: clouded within, blue in the hollows, white where it splinters."""
    n = fbm(s.P, .07, 4, 3); v = step(.05, .0, np.abs(noise(s.P + .02 * noise(s.P, .05)[:, None], (.07, .05, .07), 9))); d = np.clip(.5 + .4 * n + .6 * s.edge - .5 * s.cav, 0, 1); rgb = M.mix(M.C(.10, .25, .34), M.C(.66, .82, .87), d); return M.mix(rgb, M.C(.93, .97, .98), .6 * v), .13 + .25 * v, 0., (.10 + .16 * s.cav)[:, None] * M.C(.16, .44, .60)
def frost(m, low=.0):
    def paint(s): a = m.paint(s); f = np.clip(step(.15, .95, s.N[:, 1] + .22 * noise(s.P, .0065, 6) + .16 * fbm(s.P, .05, 3, 8)) * .66 + step(.55, .10, s.P[:, 1] / k + .05 * fbm(s.P, .05, 4, 3) + .04 * noise(s.P, .008, 5)) * .85, 0, 1); return M.mix(a[0], M.C(.80, .87, .90), .8 * f), a[1] * (1 - .35 * f) if np.ndim(a[1]) else .9 - .3 * f, 0
    return M.Matter(paint, m.relief, m.micro)
silver = M.metal((.40, .41, .42), (.86, .88, .90), (.08, .09, .10), .35)
MATS = dict(ice=M.Matter(ice, lambda P: .0024 * noise(P, (.05, .03, .05), 4) + .0012 * fbm(P, .02, 3, 7)), shard=M.crystal((.16, .36, .48), (.88, .97, 1.), (.10, .34, .50), .6), robe=frost(M.cloth((.38, .355, .30), (.72, .70, .64), .009, 1.)), scap=frost(M.cloth((.20, .20, .205), (.44, .45, .46), .008, .9)), eye=M.glow((.62, .90, 1.), .9), void=M.flat((.015, .05, .075), .3), silver=silver, tarnish=M.metal((.17, .175, .18), (.56, .57, .58), (.05, .05, .055), .55), chalice=M.crystal((.02, .09, .26), (.30, .60, .95), (.04, .20, .60), .7), draught=M.glow((.34, .72, 1.), .95), rope=frost(M.cloth((.32, .28, .21), (.60, .55, .44), .008, .8)), book=M.leather((.12, .10, .10), (.34, .30, .29)))


def spike(pc, p, d, L, r, bone=None, n=6, seed=0): pc.add(gem(p + unit(d) * L * .30, d, r, L * .70, L * .42, n, .35, seed), 'shard', bone, .002)


def pieces():
    v = b.V; at = lambda x, y, z: HC + v(x, y, z); rng = np.random.default_rng(30); S = b.form
    head = b.head('ice', eye=None, tris=8200); head.cuts(ball(at(.060, -.055, .058), v(.018, .032, .022)), .012 * k); [head.cut(ball(V(*c) + v(0, 0, .008), v(.0165, .0085, .018)), .004, 'void').add(ball(V(*c) + v(0, 0, -.002), q * .72), 'eye', 'Head') for c, q in b.eyes()]
    for i in range(13): x = -.040 + .080 * i / 12; q = V(*b.MO) + v(x, -.036 - .010 * (1 - abs(x) / .04), -.004 - .5 * abs(x)); spike(head, q, V(x * 2, -1, .10), rng.uniform(.045, .10) * (1.2 - 12 * abs(x)) * k, .0082 * k, 'Jaw', 5, i)  # a beard of icicles
    crown = Piece('corona', .0032, at(-.24, .02, -.24), at(.24, .44, .16), 4200, 'Head', blend=.004)
    for i in range(11): a = -1.35 + 2.7 * i / 10; d = V(np.sin(a), 1.35 + .5 * np.cos(a * 2.3), -.42 - .2 * np.cos(a)); p = head.fall(at(np.sin(a) * .06, .30, -.03), (0, -1, 0)); spike(crown, p - v(0, .012, 0), d, (.075 + .065 * (i % 2) + .03 * (i == 5)) * k, (.0125 + .004 * (i % 2)) * k, None, 5, i)  # and a crown of it
    robe = b.piece('habito', .0046, 9200, (-.46, 0, -.46), (.46, 1.62, .46)); b.cover(robe, b.torso(high=.0), 'robe', .006, .028); b.skirt(robe, 'robe', hem=.035, r=(.110, .235), folds=(11, .024), ragged=.028, thick=.0072); robe.weigh = b.follow(.32)
    cowl = b.piece('capucha', .0044, 5600, (-.38, .9, -.38), (.38, 1.62, .34)); n0 = b.NY + .012 * k
    def fall_(x, y, z): t = np.clip((F(n0) - y) / F(.21 * k), 0, 1); a = np.arctan2(x, z + F(.01)); R = F(k) * (.088 + .150 * t ** 1.15 + .009 * np.sin(6 * a + 3 * t) * t); q = np.sqrt((x * .92) ** 2 + ((z + F(.012)) * 1.05) ** 2); low = F(n0 - .19 * k) + F(k) * (.012 * np.sin(5 * a) + .008 * np.sin(13 * a + 1) - .05 * step(.6, .0, np.abs(a))); return np.maximum(np.maximum(np.abs(q - R) - F(.0080), low - y), y - F(n0)) * F(.7)
    cowl.add(Prim((-.30 * k, n0 - .32 * k, -.30 * k), (.30 * k, n0 + .005, .30 * k), fall_), 'robe'); [cowl.add(ring((0, n0 + (.006 - .017 * i) * k, -.016 - .012 * (i == 0)), (0, 1, .30 - .16 * i), (.088 + .012 * i) * k, .020 * k), 'robe', None, .012) for i in range(3)]; cowl.add(ball(v(0, b.NY / k + .00, -.125), v(.075, .060, .050)), 'robe', None, .03 * k); cowl.weigh = lambda P: (lambda o, l: dict(Chest=1 - o, ArmL=o * l, ArmR=o * ~l))(step(.15 * k, .24 * k, np.abs(P[:, 0])) * .45, P[:, 0] > 0)
    scap = b.piece('escapulario', .0042, 4200, (-.15, .05, -.42), (.15, 1.45, .44)); wy = b.WY
    def panel(s_):
        def f(x, y, z): u = np.clip((F(wy) - y) / F(wy - .1), 0, 1); zz = s_ * F(k) * (.122 + .115 * u ** 1.1 + .006 * np.sin(y * 22)); return np.maximum(np.maximum(np.abs(z - zz) - F(.0062), np.abs(x) - F(.082 * k) - .02 * u + .004 * np.sin(y * 31)), np.maximum(F(.13 * k) + .014 * np.sin(x * 70) - y, y - F(b.NY - .09 * k))) * F(.8)
        return f
    for s_ in (1, -1): scap.add(Prim((-.12, .06, -.40 if s_ < 0 else .05), (.12, b.NY - .08 * k, -.05 if s_ < 0 else .42), panel(s_)), 'scap')
    scap.weigh = b.follow(.36)
    slv = b.piece('mangas', .0046, 5200, (-.60, .4, -.36), (.60, 1.6, .48)); b.sleeves(slv, 'robe', 0, 1.45, .007, .024, .092)
    for q in 'LR':
        e, w = J['Forearm' + q], J['Hand' + q]; out = path([e + v(0, .02, 0), e * .5 + w * .5 + v(0, -.010, -.018), w * .85 + e * .15 + v(0, -.045, -.04), w * .9 + e * .1 + v(0, -.15, -.065)], [.055 * k, .062 * k, .078 * k, .088 * k], 6, ((1, 0, 0), .55)); slv.add(both(less(out, grow(out, -.0110)), half((0, -.35, 1), w * .9 + e * .1)), 'robe', 'Forearm' + q, .004); [spike(slv, w * .9 + e * .1 + v(x, -.18, -.06 + .02 * (i % 2)), V(0, -1, 0), rng.uniform(.04, .075) * k, .0072 * k, 'Forearm' + q, 5, i) for i, x in enumerate((-.045, -.02, .008, .034))]
    for i in range(24): a = i / 24 * 2 * np.pi + .1 * rng.random(); r = .235 * k; p = V(np.sin(a) * r, .075 * k, np.cos(a) * r * .95); spike(robe, p, V(np.sin(a) * .35, -.2 + .9 * (i % 2), np.cos(a) * .35), rng.uniform(.04, .08) * k, .011 * k, None, 5, i)
    grow_ = Piece('cristales', .0034, v(-.36, .80, -.36), v(.36, 1.66, .10), 5200, blend=.004)
    for i in range(20): a = rng.uniform(-1.9, 1.9); y = rng.uniform(1.02, 1.36); o = unit(V(np.sin(a), .35, -np.cos(a))); c = v(0, y, -.02); p = cowl.fall(c + o * .4, -o, .5) if y > 1.22 else robe.fall(c + o * .4, -o, .5); L = rng.uniform(.05, .15) * k; big = i % 4 == 0; spike(grow_, p - o * .012, o + V(0, .75, 0) + rng.normal(size=3) * .25, L * (1.5 if big else 1), (.020 if big else .011) * k, 'Chest', 6, i)
    ch = Piece('cadenas', .0024, v(-.30, .60, -.26), v(.30, 1.50, .36), 9000, blend=.004); fr = lambda x, y: scap.fall(v(x, y, .6), (0, 0, -1), .7) + v(0, 0, .012)
    for pts, bn in (([(-.075, 1.27), (-.055, 1.14), (0, 1.07), (.055, 1.14), (.075, 1.27)], 'Chest'), ([(-.080, 1.22), (-.070, 1.05), (.0, .94), (.070, 1.05), (.080, 1.22)], 'Chest'), ([(-.075, .95), (-.03, .86), (.035, .84), (.075, .95)], 'Pelvis')): chain(ch, curve([fr(*p) for p in pts], 6)[::2], .0165 * k, .0030 * k, 'tarnish', bn)
    c = fr(0, 1.045); ch.add(ring(c + v(0, -.028, .004), (0, 0, 1), .025 * k, .0040 * k), 'silver', 'Chest'); [ch.add(limb(c + v(0, -.028, .004), c + v(np.sin(a) * .024, -.028 + np.cos(a) * .024, .004), .0026 * k), 'silver', 'Chest') for a in np.arange(6) * np.pi / 3]; [b.rope(b.WY + y * k, r, .0085, 'rope', ch, 'Spine', .02) for y, r in ((.006, .150), (-.014, .154))]
    w = J['WeaponL']; o = V(*BONES['Orrery'][1]); cup = Piece('caliz', .0024, w + v(-.08, -.12, -.08), w + v(.08, .16, .08), 4600, 'WeaponL'); q = lambda y: w + v(0, y, 0)
    cup.add(limb(q(-.098), q(-.088), .044 * k, .034 * k), 'silver', None, .003).add(limb(q(-.088), q(.030), .0095 * k), 'chalice').add(ball(q(-.055), .0165 * k), 'silver', None, .004); bw = both(less(ball(q(.095), v(.056, .072, .056)), ball(q(.105), v(.048, .066, .048))), half((0, 1, 0), q(.118))); cup.add(bw, 'chalice', None, .004).add(ring(q(.118), (0, 1, 0), .0515 * k, .0042 * k), 'silver').add(both(ball(q(.100), v(.046, .060, .046)), half((0, 1, 0), q(.104))), 'draught'); [cup.add(limb(q(.034) + v(np.sin(a) * .014, 0, np.cos(a) * .014), q(.085) + v(np.sin(a) * .056, 0, np.cos(a) * .056), .0030 * k), 'silver') for a in np.arange(6) * np.pi / 3]
    orb = Piece('escarcha', .0022, o - .09, o + .10, 2000, 'Orrery'); [orb.add(gem(o + V(np.sin(i * 2.4) * .034, -.025 + .018 * i, np.cos(i * 2.4) * .034), rng.normal(size=3), .0085, .020, .015, 6, .3, i), 'shard') for i in range(6)]
    return [head, crown, robe, cowl, scap, slv, grow_, ch, b.hands('ice', .14), cup, orb]
