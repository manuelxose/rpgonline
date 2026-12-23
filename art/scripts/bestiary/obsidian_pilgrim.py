"""Peregrino de obsidiana (ASHES-MON-027, 1×1): he walked to the mountain to give it his face. It gave him another."""
import matter as M
from wardrobe import *
from ulvane_metal import patina as verdigris

b = Body('pilgrim', 1.60, dict(age=.55, muscle=.45, weight=.32, height=.6), {'neck-scale-vert-incr': .3}, dict(hand_=(1., 1.06)), dict(), {'Orrery': ('WeaponL', lambda j: j['WeaponL'] + (0, .03, .14))}, curl=[.2, 1.], elbow=28, open_arms=15)
J, BONES, k, HC = b.J, b.BONES, b.k, b.HC; PLAN = 'biped'; STYLE = dict(stance='caster', robe=True, stoop=9, sway=1.1, step=.96, jaw=0, lie=.13, pose=dict(l=(.16, .02, .24), v=(.8, .3, .4), vz=(0, 1, 0))); FACE = (None, .50); TURN = 18; POSTER = ('cast', .5, -28, 3)
hide = M.fur((.055, .046, .042), (.21, .17, .145), (.008, .035, .008))
def pelt(s): a = hide.paint(s); d = step(.30, .0, s.P[:, 1] / k); return M.mix(a[0], M.C(.24, .20, .16), .5 * d), .8, 0
def volcanic(s):
    """Glass from the mountain: black, with the honey of its edges when the light goes through."""
    f = np.clip(s.edge, 0, 1); v = step(.045, .0, np.abs(noise(s.P, (.05, .03, .05), 9))); rgb = M.mix(M.mix(M.C(.035, .036, .046), M.C(.150, .150, .185), step(-.3, .7, noise(s.P, (.02, .05, .02), 4))), M.C(.42, .25, .12), .65 * f); return M.mix(rgb, M.C(.62, .60, .60), .25 * v * f), .24, 0., (.06 * f)[:, None] * M.C(1., .45, .15)
MATS = dict(hide=M.Matter(pelt, lambda P: 1.6 * hide.relief(P) + .006 * noise(P, (.03, .09, .03), 5), hide.micro), robe=M.cloth((.20, .155, .115), (.44, .36, .27), .010, 1.), under=M.cloth((.27, .10, .055), (.50, .22, .13), .008, .9), glass=M.Matter(volcanic), copper=verdigris((.44, .20, .10), (.86, .50, .30)), bead=M.crystal((.18, .05, .015), (1., .55, .18), (.70, .20, .03), .8), bead2=M.crystal((.02, .12, .13), (.45, .86, .82), (.05, .30, .30), .7), strap=M.leather((.12, .075, .05), (.34, .23, .15)), rope=M.cloth((.32, .25, .15), (.60, .50, .34), .008, .8), skin=M.skin((.40, .27, .20), (.34, .17, .13), (.16, .09, .08)), void=M.flat((.012, .010, .012), .9), bone=M.bone((.66, .58, .44), (.22, .15, .09), .8), ember=M.glow((1., .44, .12), .9), wood=M.wood((.15, .10, .07), (.36, .26, .18)))


def pieces():
    v = b.V; at = lambda x, y, z: HC + v(x, y, z); rng = np.random.default_rng(27)
    # the mask is knapped: each plane is the scar of a blow
    m = Piece('mascara', .0021, at(-.13, -.21, -.07), at(.13, .24, .20), 6800, 'Head')
    body_ = both(union(ball(at(0, .0, .030), v(.090, .140, .074)), path([at(0, .085, .075), at(0, .150, .070), at(0, .215, .045)], [.052 * k, .036 * k, .003 * k], 6), path([at(0, .050, .094), at(0, -.012, .124), at(0, -.040, .130)], [.010 * k, .015 * k, .021 * k], 6), limb(at(-.060, .052, .080), at(.060, .052, .080), .019 * k), ball(at(-.050, -.030, .076), .025 * k), ball(at(.050, -.030, .076), .025 * k), path([at(0, -.110, .078), at(0, -.172, .066)], [.034 * k, .006 * k], 5), k=.010 * k), half((0, 0, -1), at(0, 0, .010)))
    m.add(body_, 'glass')
    for _ in range(20):  # flakes struck off
        a = rng.uniform(-1.25, 1.25); y = rng.uniform(-.17, .17); d = unit(V(np.sin(a), rng.uniform(-.35, .35), np.cos(a))); p = m.fall(at(0, y, .02) + d * .3, -d, .35); r = rng.uniform(.05, .11) * k; m.cut(ball(p + d * (r - rng.uniform(.0015, .0040) * k), r), .0)
    m.facet(.030 * k, 5, .10, .0016)
    for s in (1, -1): m.cut(limb(at(.024 * s, .012, .112), at(.050 * s, .020, .100), .0125 * k, .0095 * k), .003, 'void').add(limb(at(.028 * s, .013, .094), at(.044 * s, .018, .088), .0085 * k), 'ember', None)
    m.cut(path([at(-.030, -.078, .100), at(0, -.070, .116), at(.030, -.078, .100)], [.0015, .0050, .0015], 5), .002, 'void')
    m.cut(path([at(-.05, .16, .06), at(-.028, .09, .11), at(-.055, .035, .10), at(-.045, -.03, .11)], [.0012, .0024, .0020, .0010], 5), .0, 'void'); m.add(path([at(-.085, .05, .02), at(-.10, .05, -.04)], .008 * k), 'strap').add(path([at(.085, .05, .02), at(.10, .05, -.04)], .008 * k), 'strap')
    hood = b.piece('capuz', .0040, 6500, (-.40, .90, -.42), (.40, 2.0, .42)); b.hood(hood, 'hide', (.092, .138), peak=.075, mantle=.17, hem=.17, folds=(7, .012), ragged=.034, thick=.0085); hood.weigh = b.mantle()
    for i in range(26): t = -2.55 + 5.1 * i / 25; p = at(np.sin(t) * .096, -.022 + np.cos(t) * .146, .100 - .03 * np.cos(t) ** 2 - .012 * abs(np.sin(t))); o = V(np.sin(t), np.cos(t), .5); hood.add(path([p, p + unit(o) * .018 * k, p + unit(o + V(0, -.5, .2)) * rng.uniform(.030, .050) * k], [.0095 * k, .0080 * k, .0016 * k], 4), 'hide', None, .005)
    cape = b.piece('capa', .0052, 9000, (-.55, .02, -.60), (.55, 1.55, .40)); b.cape(cape, 'hide', hem=.10, r=(.135, .285), open_=(2.35, 1.65), folds=(7, .024), ragged=.055, thick=.0095, z0=-.008); cape.weigh = b.hang(); [cape.cut(ball(V(np.sin(a), 0, -np.cos(a)) * r * k + V(0, y * k, 0), v(q, q * 1.3, q)), .003) for a, r, y, q in ((.5, .26, .32, .030), (-.8, .27, .22, .036), (1.2, .25, .50, .022))]
    robe = b.piece('robe', .0046, 7000, (-.40, 0, -.40), (.40, 1.5, .40)); b.cover(robe, b.torso(high=-.02), 'robe', .005, .026); b.skirt(robe, 'robe', hem=.16, r=(.108, .215), folds=(11, .020), ragged=.030); robe.weigh = b.follow(.35); under = b.piece('enaguas', .005, 2400, (-.36, 0, -.36), (.36, 1.0, .36)); b.skirt(under, 'under', .5, .035, (.15, .20), folds=(10, .014), ragged=.020, flare=0); under.weigh = b.follow(.42)
    slv = b.piece('mangas', .0044, 3800, (-.55, .45, -.34), (.55, 1.6, .46)); b.sleeves(slv, 'robe', 0, 1.75, .006, .024, .09); [b.cover(slv, b.arm(q, 1.25 + .16 * i, 1.32 + .16 * i, .08), 'rope', .020, .010, .003, 'Forearm' + q) for q in 'LR' for i in range(4)]; feet = b.piece('sandalias', .0040, 2600, (-.30, -.01, -.25), (.30, .30, .34)); b.boots(feet, 'strap', 1.72, 'strap', .004, .016)
    gear = Piece('gear', .0030, v(-.30, .40, -.30), v(.30, 1.42, .34), 7500, blend=.01); gear.bones = []; [b.rope(b.WY + y * k, r, .0085, 'rope', gear, 'Spine', .025) for y, r in ((.012, .134), (-.008, .138), (-.028, .141))]; line = [V(np.sin(t) * .115 * k, b.NY - (.055 + .15 * np.cos(t / 2) ** 2) * k, (.085 + .055 * np.cos(t / 2) ** 2) * k) for t in np.linspace(-1.9, 1.9, 17)]
    for i, p in enumerate(line): big = i % 4 == 0; gear.add(gem(p, rng.normal(size=3), .0150 * k, .017 * k, .015 * k, 5, .4, i), 'glass', 'Chest') if big else gear.add(ball(p, .0088 * k), 'copper' if i % 2 else 'bone', 'Chest')
    gear.add(path(line, .0030 * k, 3), 'rope', 'Chest'); c = V(.140 * k, b.WY - .15 * k, .095 * k); gear.add(ball(c, v(.046, .060, .036)), 'strap', 'Pelvis').add(limb(c + v(0, .05, 0), c + v(0, .085, -.004), .020 * k, .026 * k), 'strap', 'Pelvis', .012).add(path([c + v(0, .07, 0), V(.120 * k, b.WY, .08 * k)], .006 * k), 'rope', 'Pelvis')
    for i, x in enumerate((-.085, -.055, -.025)): p = V(x * k, b.WY - .03 * k, .142 * k); e = p - v(0, .11 + .03 * i, -.018); gear.add(limb(p, e, .0032 * k), 'rope', 'Pelvis').add(gem(e - v(0, .014, 0), (0, 1, 0), .0115 * k, .016 * k, .034 * k, 5, .3, i), 'glass', 'Pelvis')
    w = J['WeaponR']; q = lambda x, y, z=0.: w + V(x, y, z); st = Piece('baculo', .0030, q(-.17, -.74, -.12), q(.17, .80, .12), 11500, 'WeaponR'); haft(st, w, -.66, .46, .0135, 'copper', (-.07, .07, -.40, .30), 'rope', .012)
    st.add(path([q(0, .44), q(.03, .52), q(.105, .60), q(.110, .70), q(.03, .755), q(-.055, .715), q(-.070, .635), q(-.025, .605)], [.0145, .0145, .0130, .0115, .0105, .0090, .0075, .0050], 8), 'copper').add(path([q(0, .47), q(-.045, .52), q(-.085, .50)], [.0115, .0085, .0030]), 'copper', None, .005)
    st.add(gem(q(.022, .672), (0, 1, 0), .030, .050, .046, 6, .35), 'glass').add(ring(q(.022, .672), (0, 1, .1), .031, .0042), 'copper').add(limb(q(.022, .72), q(.030, .75), .0036), 'copper')
    for i, (x, y, L, mt) in enumerate(((.110, .66, .10, 'bead'), (.085, .585, .13, 'bead2'), (-.085, .50, .11, 'bead'), (-.070, .635, .06, 'bead2'), (.045, .53, .15, 'bead'))):
        st.add(limb(q(x, y, .008), q(x, y - L, .012), .0020), 'rope'); [st.add(ball(q(x, y - L * f, .008 + .004 * f), (.0105 - .0016 * j,) * 3), mt if j != 1 else 'copper') for j, f in enumerate((1., .72, .5))]
    o = V(*BONES['Orrery'][1]); orb = Piece('esquirlas', .0026, o - .12, o + .12, 2200, 'Orrery'); [orb.add(gem(o + p_, rng.normal(size=3), r, r * 2.2, r * 1.6, 5, .3, i), 'glass') for i, (p_, r) in enumerate(((V(0, 0, 0), .020), (V(.045, .02, .01), .011), (V(-.04, .035, -.01), .012), (V(.01, -.045, .02), .010), (V(-.03, -.03, -.03), .009), (V(.035, .055, -.02), .008)))]
    return [m, hood, cape, robe, under, slv, feet, gear, b.hands('skin', .08), st, orb]
