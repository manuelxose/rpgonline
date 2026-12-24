"""Cultista Ceniciento (REF-25): crimson cowl worked in gold, a crow's skull for a face, and a censer that never goes out."""
import matter as M
from wardrobe import *

b = Body('acolyte', 1.46, dict(age=.6, muscle=.45, weight=.35, height=.5), {}, dict(hand_=(1., 1.06)), dict(), {'Orrery': ('WeaponL', lambda j: j['WeaponL'] + (0, .02, .07))}, curl=[.2, 1.], elbow=24, open_arms=15)
J, BONES, k, HC = b.J, b.BONES, b.k, b.HC; PLAN = 'biped'; STYLE = dict(stance='caster', robe=True, stoop=7, sway=1.2, jaw=0, lie=.13, pose=dict(l=(.16, -.02, .23), v=(.9, .2, .4), vz=(0, 1, 0))); FACE = (None, .46); TURN = 16


def sigil(P, x, y, r):
    q = np.hypot(P[:, 0] - x, P[:, 1] - y); u, v = np.abs(P[:, 0] - x), np.abs(P[:, 1] - y); w = r * .11; return np.clip(step(w, w * .5, np.abs(q - r)) + step(w * .8, w * .4, np.abs(q - r * .55)) + step(w * .8, w * .4, np.minimum(u, v)) * step(r * 1.45, r * 1.35, np.maximum(u, v)), 0, 1)
def gold(P):
    x, y, z = P.T; f = z > .02; a = np.arctan2(x, z + .012 - HC[2]); t = sigil(P, 0, HC[1] + .104 * k, .021 * k) * f * (y > HC[1] + .06 * k) + step(.012, .008, np.abs(np.abs(x) - .066 * k) - .003) * 0
    stole = np.abs(np.abs(x) - .05 * k) < .031 * k; low = y < b.NY - .02 * k; s = 0
    for yy in (.98, .70, .42, .17): s = np.maximum(s, sigil(np.column_stack([np.abs(x), y]), .05 * k, yy * k, .017 * k))
    edge = step(.0032 * k, .0018 * k, np.abs(np.abs(np.abs(x) - .05 * k) - .028 * k)); hem = step(.006, .004, np.abs(y - .075 * k)) + step(.12 * k, .06 * k, y) * M.vines(P, .036 * k, 2); return np.clip(t + (low & f) * (stole * s + edge * (y > .09 * k)) + hem * (y < .13 * k), 0, 1)


MATS = dict(robe=M.cloth((.27, .028, .035), (.50, .075, .07), .006, .45, gold), under=M.cloth((.10, .03, .035), (.20, .07, .07), stain=.6), bone=M.bone((.70, .61, .46), (.24, .15, .09), .7), void=M.flat((.025, .008, .008), .9), ember=M.glow((1., .36, .07), .9), hand=M.skin((.55, .46, .42), (.45, .22, .19), (.24, .14, .14)), iron=M.iron(.35, (.17, .16, .165)), brass=M.metal((.52, .36, .14), (.86, .68, .36), (.09, .05, .02), .4), wood=M.wood((.16, .10, .07), (.33, .22, .14)), coal=M.slag(size=.02, power=1.2), rope=M.cloth((.36, .24, .10), (.62, .46, .24), .01, .5), page=M.Matter(lambda s: (M.mix(M.C(.66, .56, .40), M.C(.16, .07, .05), .75 * step(.0022, .0014, np.abs((s.P[:, 0] % .0085) - .00425)) * (noise(s.P, (.004, .009, .02), 3) > -.35) * (s.edge < .3)), .85, 0.)), cover=M.leather((.11, .035, .03), (.30, .11, .085)), blood=M.flat((.33, .02, .02), .35))


def pieces():
    v = b.V; mask = Piece('mask', .0021, HC + v(-.1, -.2, -.12), HC + v(.1, .12, .2), 4600, 'Head'); at = lambda x, y, z: HC + v(x, y, z)
    mask.add(ball(at(0, .0, .035), v(.063, .082, .056)), 'bone').add(ball(at(0, .02, .066), v(.05, .045, .03)), 'bone', None, .02 * k).add(path([at(0, .0, .085), at(0, -.042, .125), at(0, -.10, .147), at(0, -.158, .142)], [.036 * k, .029 * k, .0165 * k, .002], 8, ((1, 0, 0), .78)), 'bone', None, .02 * k)
    mask.pair(path([at(.008, .022, .099), at(.034, .034, .088), at(.057, .024, .062)], [.008 * k, .0105 * k, .006 * k]), 'bone', None, .01 * k)
    for s in (1, -1): mask.cut(ball(at(.031 * s, .006, .092), v(.0225, .0125, .036), euler(0, 22 * s, 20 * s)), .003, 'void'); mask.add(ball(at(.03 * s, .005, .072), .0072 * k), 'ember')
    for i in range(3): mask.cuts(path([at(.026 + .012 * i, -.034 + .005 * i, .112 - .018 * i), at(.021 + .009 * i, -.075 + .012 * i, .126 - .018 * i), at(.012 + .007 * i, -.108 + .02 * i, .132 - .016 * i)], [.0014, .0032 * k, .001], 4), .0015, 'void')
    mask.cut(limb(at(0, .075, .08), at(0, .02, .105), .0018 * k), .002); mask.tint(path([at(0, .082, .078), at(.003, .02, .10), at(-.002, -.04, .14), at(0, -.09, .16)], .0042 * k), 'blood'); mask.add(ball(at(0, .0, -.015), v(.07, .095, .075)), 'void')
    robe = b.piece('robe', .0042, 8500, (-.42, 0, -.42), (.42, 1.5, .42)); b.cover(robe, b.torso(high=-.045), 'robe', .004, .024); robe.add(ball(V(0, b.WY + .17 * k, .012), v(.135, .20, .118)), 'robe', None, .05 * k); b.skirt(robe, 'robe', r=(.105, .255), folds=(12, .024), ragged=.014, hem=.035)
    robe.add(limb(V(0, b.WY - .02 * k, 0), V(0, b.WY + .05 * k, 0), .1 * k, .11 * k), 'robe', None, .03); robe.weigh = b.follow()
    slv = b.piece('sleeves', .0042, 3600, (-.5, .45, -.3), (.5, 1.5, .4)); b.sleeves(slv, 'robe', 0, 1.7, .006, .02, .085)
    for q in 'LR': e, w = J['Forearm' + q], J['Hand' + q]; out = path([e + v(0, .02, 0), e * .5 + w * .5 + v(0, 0, -.018), w + v(0, 0, -.055), w + v(0, -.10, -.10)], [.05 * k, .058 * k, .088 * k, .118 * k], 6, ((1, 0, 0), .55)); slv.add(both(less(out, grow(out, -.0095)), half((0, -1, .8), w + v(0, 0, .02))), 'robe', 'Forearm' + q, .004)
    stole = b.piece('stole', .0036, 2600, (-.12, .1, -.2), (.12, 1.4, .4))
    def band(x, y, z): u = np.clip((F(b.NY) - y) / F(b.NY - .12), 0, 1); zz = .115 * k + .02 * np.sin(u * 3) + .155 * k * step(.32, 1, u) + .006 * np.sin(y * 26 + np.sign(x)); return np.maximum(np.maximum(np.abs(z - zz) - F(.0045), np.abs(np.abs(x) - .05 * k) - F(.030 * k) - .004 * u), np.maximum(F(.13 * k) + .01 * np.sin(x * 160) - y, y - F(b.NY - .06 * k))) * F(.8)
    stole.add(Prim((-.1, .1, .05), (.1, b.NY - .05 * k, .36), band), 'robe'); stole.weigh = b.follow()
    hood = b.piece('hood', .0036, 6500, (-.38, .93, -.46), (.38, 2.02, .40)); b.hood(hood, 'robe', (.064, .1), peak=.07, mantle=.155, hem=.15, sag=.02); hood.add(path([at(0, .098, -.030), at(0, .165, -.072), at(0, .212, -.125), at(0, .222, -.172)], [.074 * k, .048 * k, .026 * k, .004 * k]), 'robe', None, .04 * k); hood.weigh = b.mantle()
    rim = path([at(np.sin(t) * .068, -.022 + np.cos(t) * .104, .105 - .03 * np.cos(t) ** 2 - .012 * abs(np.sin(t))) for t in np.linspace(-2.45, 2.45, 26)], .0055 * k); hood.add(rim, 'rope', None, .004)
    gear = Piece('gear', .0026, V(-.26, .45, -.22), V(.26, 1.35, .3), 4200, blend=.01); gear.bones = []
    for y, r in ((b.WY + .005, .127), (b.WY - .014, .131)): b.rope(y, r, .0068, 'rope', gear, 'Spine', .02)
    for i, x in enumerate((-.05, -.03, .035, .055)): p = V(x, b.WY - .03 * k, .118 * k); q = p - V(0, .06 + .03 * (i % 2), -.012); gear.add(limb(p, q, .0024), 'rope', 'Pelvis').add(ball(q - V(0, .01, 0), V(.0095, .015, .008)), 'bone' if i % 2 else 'brass', 'Pelvis', .002)
    for s in (1, -1): gear.add(path([at(.05 * s, -.165, .085), at(.03 * s, -.195, .115), at(0, -.21, .128)], .0042 * k), 'brass', 'Chest').add(ball(at(.05 * s, -.165, .086), .0105 * k), 'brass', 'Chest')
    gear.add(ring(at(0, -.235, .13), (0, .1, 1), .019 * k, .0042 * k), 'brass', 'Chest').add(ball(at(0, -.235, .13), .008 * k), 'ember', 'Chest')
    w = J['WeaponR']; st = Piece('censer', .003, w + V(-.13, -.66, -.13), w + V(.13, .62, .13), 4600, 'WeaponR'); haft(st, w, -.62, .48, .0105, 'wood', (.06, -.06, -.3, .42), 'brass', .006); st.add(path([w + V(0, .44, 0), w + V(-.0, .54, .015), w + V(0, .575, .06), w + V(0, .54, .095)], [.012, .0105, .009, .006]), 'iron', None, .004)
    c = w + V(0, .40, .092); st.add(less(ball(c, (.042, .046, .042)), ball(c, (.034, .038, .034))), 'iron').add(ball(c - V(0, .008, 0), (.031, .031, .031)), 'coal').add(limb(c + V(0, .04, 0), c + V(0, .068, 0), .013, .002), 'iron', None, .004).add(limb(c - V(0, .044, 0), c - V(0, .066, 0), .008, .002), 'brass', None, .004).add(ring(c, (0, 1, 0), .0435, .0042), 'brass')
    for i in range(6): a = i / 6 * 2 * np.pi; st.cut(ball(c + V(np.sin(a) * .04, .018, np.cos(a) * .04), (.0085, .0135, .0085)), .001); st.cut(ball(c + V(np.sin(a + .5) * .04, -.019, np.cos(a + .5) * .04), (.0085, .0115, .0085)), .001)
    for i in range(3): a = i / 3 * 2 * np.pi; st.add(limb(c + V(np.sin(a) * .036, .025, np.cos(a) * .036), w + V(0, .53, .095), .0022), 'brass')
    o = np.array(BONES['Orrery'][1]); orb = Piece('embers', .0024, o - .13, o + (.13, .13, .20), 2600, 'Orrery'); rng = np.random.default_rng(2)
    for m in (1, -1):  # the book of the hours, open above his hand
        R = euler(-13 * m); c = o + R @ V(0, .049 * m, 0) + V(0, 0, .004); orb.add(box(c + R @ V(0, 0, .004), (.062, .046, .0085), R, .003), 'page', None, .001).add(box(c + R @ V(0, .002 * m, -.0075), (.068, .052, .0034), R, .002), 'cover', None, .001)
    orb.add(limb(o + V(-.068, 0, -.005), o + V(.068, 0, -.005), .0062), 'cover', None, .002).add(path([o + V(-.05, .004, .012), o + V(-.085, .006, .010), o + V(-.115, .010, -.020)], .0042, 5, ((0, 0, 1), .4)), 'under')
    for i in range(6): p = o + (0, 0, .075 + .014 * i) + rng.normal(size=3) * .019; orb.add(less(ball(p, .011 + .008 * rng.random()), half(rng.normal(size=3), p + .004)), 'coal')
    return [mask, robe, slv, stole, hood, gear, b.hands('hand'), st, orb]
