"""La Madre de los Faroles (ASHES-BOSS-003, 1×2): she lit a lamp for each child the plague took. When she ran out of oil she did not run out of children."""
import matter as M
from wardrobe import *

b = Body('lanternmother', 1.95, dict(gender=.0, age=.6, muscle=.32, weight=.22, height=.9), {'neck-scale-vert-incr': .8}, dict(hand_=(.94, 1.22)), dict(), {'Halo': ('Chest', lambda j: j['Chest'] + (0, .22, -.20))}, curl=[.3, .95], elbow=34, open_arms=17)
J, BONES, k, HC = b.J, b.BONES, b.k, b.HC; PLAN = 'biped'; STYLE = dict(stance='caster', robe=True, stoop=4, sway=1.4, step=1.25, jaw=0, lie=.13, pose=dict(l=(.17, .06, .24), v=(.6, .2, .6), vz=(0, 1, 0)), dangle=dict(Halo=('Spine', -.35))); FACE = (None, .60); TURN = 18; POSTER = ('cast', .5, -24, 3); HUB = HC + V(0, .02, -.175) * k
shroud = M.cloth((.055, .052, .062), (.235, .225, .25), .008, .9)
def lit(m, gain=.5):
    def paint(s): a = m.paint(s); d = s.P - HUB; g = np.exp(-((np.linalg.norm(d[:, :2], axis=1) - .40 * k) / (.13 * k)) ** 2) * step(-.22, .02, -np.abs(d[:, 2]) + .10); return a[0], a[1], (a[2] if len(a) > 2 else 0), (gain * .14 * g)[:, None] * M.C(1., .58, .22)
    return M.Matter(paint, m.relief, m.micro)
hem_ = M.cloth((.40, .37, .31), (.70, .66, .57), .006, 1.)
def fogged(s):
    """Breath on the inside of the glass; something pale behind it."""
    q = (s.P - HC) / k; n = fbm(s.P, .06, 4, 4); drip = step(.05, .0, np.abs(noise(s.P, (.018, .30, .018), 7))) * step(.10, -.04, q[:, 1]); fog = np.clip(.62 + .35 * n - .6 * drip, 0, 1); eye_ = step(.030, .010, np.hypot(np.abs(q[:, 0]) - .030, (q[:, 1] - .014) * .8)); mouth = step(.026, .010, np.hypot(q[:, 0] * .8, (q[:, 1] + .060) * .6)); rgb = M.mix(M.C(.13, .12, .11), M.C(.72, .70, .64), fog); return M.mix(rgb, M.C(.045, .035, .035), .72 * np.clip(eye_ + mouth, 0, 1)), .10 + .35 * fog, 0., (.20 * fog * (1 - np.clip(eye_ + mouth, 0, 1)))[:, None] * M.C(1., .66, .34)
MATS = dict(shroud=lit(shroud, 1.), hem=lit(hem_, .8), veil=lit(M.cloth((.10, .095, .11), (.33, .32, .35), .005, .8), 1.), glass=M.Matter(fogged), brass=M.metal((.42, .30, .12), (.90, .70, .36), (.08, .05, .02), .34), dull=M.metal((.24, .18, .09), (.62, .48, .27), (.05, .035, .02), .5), pane=M.Matter(lambda s: (M.mix(M.C(.75, .42, .12), M.C(1., .84, .52), np.clip(.5 + .5 * noise(s.P, .03, 3) + .4 * s.N[:, 2], 0, 1)), .12, 0., np.tile(M.C(1., .58, .20) * .85, (len(s.P), 1)))), flame=M.glow((1., .80, .42), 1.), dead=M.Matter(lambda s: (M.mix(M.C(.03, .03, .035), M.C(.18, .18, .18), np.clip(.4 + .5 * noise(s.P, .02, 5), 0, 1)), .2, 0)), hand=M.skin((.52, .50, .47), (.42, .30, .29), (.25, .23, .24)), rope=M.cloth((.32, .27, .19), (.60, .53, .40), .007, .7), wax=M.flat((.78, .70, .52), .4), void=M.flat((.012, .010, .012), .95), silver=M.metal((.42, .42, .43), (.88, .88, .88), (.09, .09, .1), .3), wood=M.wood((.12, .085, .065), (.32, .245, .18)))


def lantern(pc, c, r, bone=None, on=True, sides=6, R=None, ringed=True):
    """A brass lantern whose glass is centred on c."""
    c = V(*c); R = np.eye(3) if R is None else R; X = lambda x, y, z: c + R @ (V(x, y, z) * r); up = R @ V(0, 1, 0); m = 'pane' if on else 'dead'
    pc.add(limb(X(0, -.72, 0), X(0, .62, 0), r * .66, r * .58), m, bone).add(limb(X(0, -1.02, 0), X(0, -.86, 0), r * .74, r * .66), 'brass', bone, r * .04).add(ball(X(0, -1.18, 0), r * .22), 'brass', bone, r * .08).add(gem(X(0, .92, 0), up, r * .92, r * .72, r * .10, sides, .1), 'brass', bone, r * .04).add(ball(X(0, 1.52, 0), r * .20), 'brass', bone, r * .06)
    for i in range(sides): a = i / sides * 2 * np.pi + .52; pc.add(limb(X(np.sin(a) * .72, -.90, np.cos(a) * .72), X(np.sin(a) * .66, .86, np.cos(a) * .66), r * .085), 'brass', bone)
    pc.add(ring(X(0, -.05, 0), up, r * .70, r * .055), 'dull', bone); ringed and pc.add(ring(X(0, 1.82, 0), R @ V(0, 0, 1), r * .24, r * .075), 'brass', bone); return pc


def pieces():
    v = b.V; at = lambda x, y, z: HC + v(x, y, z); rng = np.random.default_rng(103)
    fc = Piece('cristal', .0026, at(-.15, -.20, -.06), at(.15, .19, .18), 5200, 'Head', blend=.006); lens = both(ball(at(0, -.008, .012), v(.088, .122, .098)), half((0, 0, -1), at(0, 0, .040))); fc.add(lens, 'glass').add(path([at(np.sin(t) * .090, -.008 + np.cos(t) * .125, .042) for t in np.linspace(0, 2 * np.pi, 30)], .0088 * k, 3), 'brass', None, .002)
    for i in range(12): t = i * np.pi / 6; fc.add(ball(at(np.sin(t) * .090, -.008 + np.cos(t) * .125, .050), .0058 * k), 'dull', None, .001)
    for x in (-.045, .045): fc.add(path([at(x, .10, .066), at(x * 1.25, .03, .096), at(x * 1.25, -.05, .096), at(x * .9, -.115, .062)], .0036 * k, 6), 'brass', None, .001)
    veil = b.piece('velo', .0042, 9500, (-.42, .68, -.42), (.42, 1.96, .40)); b.hood(veil, 'veil', (.094, .134), peak=.02, mantle=.150, hem=.30, folds=(12, .012), ragged=.040, thick=.0050); veil.weigh = b.mantle()
    for i in range(9): t = -2.0 + 4.0 * i / 8; p = at(np.sin(t) * .100, -.018 + np.cos(t) * .140, .092 - .03 * np.cos(t) ** 2 - .012 * abs(np.sin(t))); veil.add(ball(p, .0085 * k), 'silver', None, .001)
    robe = b.piece('sudario', .0052, 13500, (-.52, 0, -.52), (.52, 1.62, .52)); b.cover(robe, b.torso(high=-.0), 'shroud', .004, .024); b.skirt(robe, 'shroud', hem=.015, r=(.098, .300), folds=(15, .026), ragged=.028, power=1.55, thick=.0056); robe.weigh = b.follow(.26); under = b.piece('bajo', .0054, 3400, (-.42, 0, -.42), (.42, .9, .42)); b.skirt(under, 'hem', .42, .012, (.17, .245), folds=(13, .018), ragged=.030, flare=0); under.weigh = b.follow(.36)
    front_ = b.piece('estola', .0044, 4200, (-.14, .03, -.2), (.14, 1.40, .46)); wy = b.WY
    def panel(x, y, z): u = np.clip((F(wy) - y) / F(wy - .05), 0, 1); zz = F(k) * (.112 + .045 * step(.0, .3, u) + .155 * u ** 1.5 + .006 * np.sin(y * 17)); return np.maximum(np.maximum(np.abs(z - zz) - F(.0056), np.abs(x) - F(.060 * k) - F(.03) * u + F(.004) * np.sin(y * 33)), np.maximum(F(.055 * k) + F(.020) * np.sin(x * 80) - y, y - F(b.NY - .13 * k))) * F(.75)
    front_.add(Prim((-.12, .03, .05), (.12, b.NY - .12 * k, .48), panel), 'hem'); front_.weigh = b.follow(.30)
    slv = b.piece('mangas', .0048, 7500, (-.60, .30, -.40), (.60, 1.6, .50)); b.sleeves(slv, 'shroud', 0, 1.45, .006, .022, .085)
    for q in 'LR': e, w = J['Forearm' + q], J['Hand' + q]; out = path([e + v(0, .02, 0), e * .5 + w * .5 + v(0, -.012, -.018), w * .9 + e * .1 + v(0, -.07, -.05), w * .9 + e * .1 + v(0, -.28, -.09)], [.050 * k, .062 * k, .092 * k, .112 * k], 7, ((1, 0, 0), .46)); slv.add(both(less(out, grow(out, -.0092)), half(unit(V(0, -.35, 1)), w * .86 + e * .14)), 'shroud', 'Forearm' + q, .004); rim_ = both(less(grow(out, .003), grow(out, -.012)), both(half(unit(V(0, -.35, 1)), w * .86 + e * .14 + v(0, 0, .004)), half(-unit(V(0, -.35, 1)), w * .86 + e * .14 - v(0, 0, .012)))); slv.add(rim_, 'hem', 'Forearm' + q)
    # the ring of lamps, on an iron yoke strapped to the back
    halo = Piece('corona', .0044, HUB - v(.56, .56, .14), HUB + v(.56, .62, .14), 30000, 'Halo', blend=.004); R0 = .400 * k; halo.add(ring(HUB, (0, 0, 1), R0, .0115 * k, 1.5), 'brass').add(ring(HUB, (0, 0, 1), R0 * .74, .0075 * k), 'dull').add(ring(HUB, (0, 0, 1), .070 * k, .0120 * k), 'brass')
    for i in range(12):
        a = i * np.pi / 6; d = V(np.sin(a), np.cos(a), 0); halo.add(limb(HUB + d * .07 * k, HUB + d * R0, .0062 * k), 'dull', None, .002).add(ball(HUB + d * R0 * .74, .0125 * k), 'brass', None, .002)
        if i % 2 == 0: halo.add(path([HUB + d * R0, HUB + d * (R0 + .055 * k) + V(-d[1], d[0], 0) * .02 * k, HUB + d * (R0 + .085 * k)], [.010 * k, .008 * k, .002 * k], 5), 'brass', None, .003)
    for i in range(9):
        a = -np.pi + (i + .5) * 2 * np.pi / 9; d = V(np.sin(a), np.cos(a), 0); p = HUB + d * R0; r = (.050 + .010 * (i % 2)) * k; on = i not in (1, 6); c = p - V(0, r * 2.35, -.024 * k); halo.add(limb(p, c + V(0, r * 1.85, 0), .0050 * k), 'dull'); lantern(halo, c, r, None, on)
    halo.add(path([HUB, HUB - v(0, .16, -.02), V(0, b.NY - .20 * k, -.13 * k)], [.018 * k, .016 * k, .022 * k], 5), 'wood', None, .004)
    gear = Piece('gear', .0030, v(-.30, .55, -.30), v(.30, 1.42, .34), 8000, blend=.006); gear.bones = []; [b.rope(b.WY + y * k, r, .0078, 'rope', gear, 'Spine', .03) for y, r in ((.010, .120), (-.006, .124))]
    for i, (a, L) in enumerate(((.55, .15), (-.35, .20), (-.85, .13), (1.15, .19))): o = V(np.sin(a), 0, np.cos(a)); p0 = V(0, b.WY, 0) + o * .125 * k; p1 = V(0, b.WY - L * k, 0) + o * (.165 + .06 * L) * k; gear.add(limb(p0, p1 + V(0, .046 * k, 0), .0030 * k), 'rope', 'Pelvis'); lantern(gear, p1, .023 * k, 'Pelvis', i % 2 == 0)
    line = [V(np.sin(t) * .098 * k, b.NY - (.060 + .17 * np.cos(t / 2) ** 2) * k, (.082 + .040 * np.cos(t / 2) ** 2) * k) for t in np.linspace(-1.7, 1.7, 15)]; gear.add(path(line, .0026 * k, 3), 'silver', 'Chest'); [gear.add(ball(p, .0066 * k), 'silver' if i % 2 else 'wax', 'Chest') for i, p in enumerate(line)]; c = line[7] - V(0, .030 * k, -.004); gear.add(ring(c, (0, 0, 1), .020 * k, .0032 * k), 'silver', 'Chest').add(ball(c, v(.015, .017, .006)), 'glass', 'Chest')  # milk teeth and a locket
    w = J['WeaponR']; q = lambda x, y, z=0.: w + V(x, y, z) * k; st = Piece('cayado', .0036, q(-.22, -.66, -.10), q(.12, .78, .16), 9500, 'WeaponR', blend=.004); st.add(path([q(0, -.58), q(.004, .0), q(-.002, .42), q(-.012, .60), q(-.070, .695), q(-.135, .650), q(-.138, .590)], [.0125 * k, .0118 * k, .0115 * k, .0105 * k, .0095 * k, .0080 * k, .0070 * k], 8), 'brass'); [st.add(ring(q(0, y), (0, 1, 0), .0125 * k, .0052 * k, 1.7), 'dull', None, .001) for y in (-.46, -.07, .07, .30, .48)]; st.add(path([q(0, .40), q(.055, .47), q(.040, .55)], [.0075 * k, .0065 * k, .0020 * k], 6), 'brass', None, .003); st.add(limb(q(-.138, .59), q(-.138, .545), .0042 * k), 'dull'); lantern(st, q(-.138, .435), .056 * k); st.add(gem(q(0, -.60), (0, 1, 0), .014 * k, .03, .05, 5, .3), 'dull')
    return [fc, veil, robe, under, front_, slv, halo, gear, b.hands('hand', .14), st]
