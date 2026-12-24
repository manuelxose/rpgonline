"""Ulvane, el Campanero Alado (REF-09): he rang for the dead of Vallegrís until there was nobody left to bury him. He sewed his wings from the shrouds he was owed; the bell's green rust is his venom."""
import matter as M
from ulvane_metal import verdigris
from wardrobe import *

w_ = lambda x, y, z: (lambda j: V(x, j['Neck'][1] + y, j['Neck'][2] + z)); W0 = {'WingL': ('Chest', w_(.055, -.07, -.075)), 'WingL2': ('WingL', w_(.27, .16, -.13)), 'WingL3': ('WingL2', w_(.52, .10, -.10)), 'WingL4': ('WingL3', w_(.80, .02, -.11))}
W1 = {**W0, **{n.replace('L', 'R', 1): (p.replace('L', 'R', 1) if p != 'Chest' else p, (lambda f: lambda j: f(j) * (-1, 1, 1))(f)) for n, (p, f) in W0.items()}}
b = Body('ringer', 1.58, dict(age=.78, muscle=.48, weight=.14, proportions=.5, height=.75), {'*-cheek-bones-incr': .8, '*-cheek-volume-decr': 1, 'mouth-angles-down': .8, 'nose-hump-incr': .7, 'chin-prominent-incr': .3, 'neck-scale-vert-incr': .5, 'head-age-incr': .3}, dict(hand_=(1.05, 1.25), lowerarm_=(.95, 1.10)), dict(), W1, curl=[.35, 1.], open_arms=17)
J, BONES, k, HC = b.J, b.BONES, b.k, b.HC; PLAN = 'biped'; STYLE = dict(stance='caster', stoop=15, step=1.0, sway=1.3, jaw=20, lie=.12, fold=60, pose=dict(l=(.20, -.05, .17), v=(.25, -.45, .85), vz=(0, 1, .4))); WINGS = [['Wing' + s + i for i in ('', '2', '3', '4')] for s in 'LR']; FACE = (None, .54); TURN = 22; POSTER = ('roar', .55, -26, 4)
def grave(s): rgb, r, m = shroud.paint(s); v = step(.09, .02, np.abs(noise(s.P, (.09, .20, .09), 6))); return M.mix(rgb, M.C(.24, .14, .08), .55 * v), r, m
shroud = M.cloth((.34, .31, .235), (.72, .67, .53), .006, 1.); corpse_ = M.skin((.60, .53, .385), (.47, .36, .27), (.21, .20, .15))
def ribs(P):
    x, y = np.abs(P[:, 0]) / k, (b.NY - P[:, 1]) / k; return .0046 * k * np.cos(2 * np.pi * (y + .22 * x - .10) / .0275) * step(.085, .12, y) * step(.29, .24, y) * step(.012, .035, x) * step(.155, .12, x)
def corpse(s):
    """Buried and dug out: waxy yellow, the blood settled low, green in the veins, earth in the pores."""
    rgb, r, m = corpse_.paint(s); W_ = s.P + .022 * noise(s.P, .06)[:, None]; low = step(.15, -.65, s.N[:, 1]) * .55 + step(.55, .15, s.P[:, 1]) * .5; rgb = M.mix(rgb, M.C(.30, .165, .20), np.clip(low * (.55 + .5 * fbm(s.P, .06, 3, 3)), 0, .7))
    vein = step(.055, .0, np.abs(noise(W_, (.045, .085, .045), 6))) * step(-.35, .3, noise(s.P, .13, 8)); rgb = M.mix(rgb, M.C(.13, .20, .10), .62 * vein); rgb = M.mix(rgb, M.C(.17, .125, .075), .55 * step(.25, .8, fbm(s.P, .035, 4, 9)) + .35 * step(.2, .7, noise(s.P, .007, 5))); return M.mix(rgb, M.C(.80, .73, .55), .35 * s.edge), .60 + .16 * noise(s.P, .03, 4), 0
def hung(P): return .0052 * noise(P, (.034, .30, .05), 3) + .0022 * noise(P, (.012, .16, .02), 5)
def sail(s): rgb, r, m = grave(s); f = noise(s.P, (.034, .30, .05), 3); d = np.clip(.5 * step(-.1, -.7, f) + .45 * step(.2, .8, fbm(s.P, .15, 4, 7)), 0, .8); return M.mix(M.mix(rgb, M.C(.13, .105, .07), d), M.C(.17, .25, .12), .30 * step(.3, .9, noise(s.P, .10, 11))), .9, 0
MATS = dict(skin=M.Matter(corpse, ribs, lambda P: .0011 * noise(P, .0055, 3) + .0008 * noise(P, (.020, .004, .020), 5) - .0004 * step(.25, 0, cells(P, .0065, 4)[1])), lip=M.skin((.28, .24, .20), (.2, .14, .13)), eye=M.eye(b.eyes(), (.70, .74, .60), (.70, .70, .58)), teeth=M.bone((.60, .52, .34), (.20, .13, .07), 0), linen=M.Matter(grave, lambda P: .0016 * noise(P, (.06, .0055, .06), 3), shroud.micro), wing=M.Matter(sail, hung, shroud.micro), thorn=M.bone((.36, .30, .21), (.10, .07, .045), 1.4), rag=M.cloth((.115, .115, .10), (.28, .28, .24), stain=1.), bell=verdigris((.40, .31, .15), (.80, .66, .36)), iron=M.iron(.7, (.25, .25, .25)), wood=M.wood((.17, .14, .10), (.38, .32, .24)), rope=M.cloth((.32, .26, .16), (.58, .50, .34), .01, .9), void=M.flat((.02, .022, .018), .9), venom=M.glow((.26, .60, .27), .42), soak=M.Matter(lambda s: (M.mix(shroud.paint(s)[0], M.C(.16, .40, .15), .78), .5, 0., np.tile(M.C(.02, .08, .025), (len(s.P), 1))), None, shroud.micro), claw=M.horn((.10, .09, .07), (.40, .36, .26)), thread=M.leather((.10, .07, .05), (.22, .16, .12)))


def pieces():
    v = b.V; at = lambda x, y, z: HC + v(x, y, z); rng = np.random.default_rng(9); head = b.head('skin', lip='lip', tris=6400); my, fz = b.MO[1], b.z(0, b.MO[1]); head.cut(ball((0, my - .006 * k, fz - .006), v(.021, .0085, .022)), .003, 'void'); [head.add(limb((x * k, my + .002, fz - .009 * k), (x * k, my - .005 * k, fz - .008 * k), .0032 * k, .0022 * k), 'teeth', 'Head') for x in (-.013, -.0065, .0, .0065, .013)]
    body = b.skin('torso', union(b.torso(low=-.05, high=.1), *[b.arm(q, 0, 1.7, .1) for q in 'LR'], *[ball(J['Clavicle' + q] * .4 + J['Arm' + q] * .6, .12 * k) for q in 'LR']), 'skin', .0046, 8000)
    hood = Piece('wraps', .0028, at(-.16, -.24, -.18), at(.16, .17, .16), 5200, blend=.02); hood.bones = [(ball(HC, .15 * k), 'Head'), (ball(at(0, -.24, -.02), .11 * k), 'Neck')]; F0 = b.form
    for i, (y, tz, w) in enumerate(((-.024, 4, .025), (-.004, -8, .017), (.022, 10, .019), (.046, -6, .019), (.070, 12, .019), (.092, -5, .018))):  # bandage over the eyes, round and round
        R_ = euler(-6 + 4 * i, 0, tz); hood.shell(F0, (.005 + .0022 * (i % 2)) * k, .0125 * k, frayed(both(box(at(0, y, 0), v(.3, w, .3), R_), box(at(0, .05, 0), v(.13, .17, .2)))), 'linen', 'Head', .0012 * k)
    for s, x, L in ((1, .05, .22), (-1, -.03, .30), (1, .0, .17)): p = at(x, .02, -.092); hood.add(path([p, p + v(.012 * s, -.07, -.025), p + v(.022 * s, -L * .7, -.03), p + v(.016 * s, -L, -.02)], [.0125 * k, .0145 * k, .0135 * k, .004], 6, ((0, 0, 1), .22)), 'linen', None, .003)
    for m in (1, -1):  # what weeps through the blindfold
        ex, ey, _ = np.array(b.EL if m > 0 else b.ER); hood.tint(ball((ex, ey - .006 * k, HC[2] + .09 * k), v(.017, .015, .05)), 'soak'); X_ = lambda x, y, d=.0015: V(ex + x * m * k, ey - y * k, b.z(ex + x * m * k, ey - y * k) + d * k)
        for x, L in ((-.003, .072), (.007, .044)): hood.add(path([X_(x + .002 * np.sin(4 * t), .022 + L * t, .003 * (1 - t) ** 4 - .0006) for t in np.linspace(0, 1, 9)], [r * k for r in (.0024, .0023, .0022, .0021, .0021, .0022, .0025, .0029, .0014)], 6), 'venom', 'Head', .001)
    kilt = b.piece('kilt', .0046, 6500, (-.40, .04, -.40), (.40, 1.1, .40)); b.skirt(kilt, 'rag', b.WY / k + .01, .16, (.115, .225), 1.05, (10, .022), 1.1, .06, None, .0056, .06, seed=3); kilt.weigh = b.follow(.36); legs = b.piece('trews', .005, 2600, (-.3, 0, -.28), (.3, 1.0, .28)); b.cover(legs, union(*[b.leg(q, -.1, 1.35, .11) for q in 'LR'], box((0, J['Pelvis'][1], 0), v(.2, .08, .22), r=.04)), 'rag', .003, .018)
    shin = b.skin('shins', union(*[b.leg(q, 1.2, 2.5, .085) for q in 'LR'], *[limb(J['Foot' + q], J['Toes' + q] + v(0, 0, .07), .06 * k) for q in 'LR'], *[limb(J['Foot' + q], J['Foot' + q] - v(0, .05, .02), .055 * k) for q in 'LR']), 'skin', .0042, 4000)
    for q in 'LR':
        for t in (.25, .45, .62, .8): a, c = J['Shin' + q], J['Foot' + q]; shin.shell(F0, .002 * k, .010 * k, both(b.leg(q, 1.1, 2.2, .09), box(a * (1 - t) + c * t, v(.2, .024, .2), euler(16 if t > .4 else -14, 0, 9))), 'linen', 'Shin' + q)
        J_ = [J['Forearm' + q], J['Hand' + q]]
        for t in (.2, .42, .64, .86): body.shell(F0, .002 * k, .010 * k, both(b.arm(q, 1., 2., .08), box(J_[0] * (1 - t) + J_[1] * t, v(.12, .020, .12), euler(12, 0, (30 if q == 'L' else -30) + 10 * (-1) ** int(t * 9)))), 'linen', 'Forearm' + q)
    wings = Piece('wings', .0038, (-1.06, .42, -.42), (1.06, 1.72, .06), 13000, blend=.04)
    N = J['Neck']; X = lambda x, y, z: V(x, N[1] + y, N[2] + z)
    for m, s in ((1, 'L'), (-1, 'R')):
        tips = [X(.99 * m, .02, -.12), X(.95 * m, -.30, -.16), X(.76 * m, -.56, -.19), X(.52 * m, -.70, -.20)]
        wing(wings, J, s, tips, X(.085 * m, -.50, -.13), 'wing', 'thorn', .0046, .0105, 'claw', .30, .075, .20, seed=5 if m > 0 else 8)
        for i in range(7):  # the seams between one shroud and the next
            a, c = X((.20 + .1 * i) * m, .10 - .02 * i, -.125), X((.24 + .085 * i) * m, -.12 - .045 * i, -.15); wings.tint(limb(a, c, .0045), 'thread')
        for i, (x, y, z, L, n) in enumerate(((.93, -.05, -.13, .22, 4), (.84, -.30, -.16, .28, 4), (.68, -.48, -.18, .24, 4), (.52, -.60, -.19, .30, 3), (.34, -.52, -.17, .26, 2), (.20, -.50, -.15, .20, 2))):  # shroud ends that were never hemmed
            p = X(x * m, y, z); g = V(rng.uniform(-.02, .02), -1, rng.uniform(-.12, .02)); wings.add(path([p + V(0, .05, 0), p + g * L * .4 + V(.012 * m, 0, .012), p + g * L * .75 - V(.010 * m, 0, .010), p + g * L], [.030, .027, .020, .003], 5, ((.3, 0, 1), .13)), 'wing', f'Wing{s}{n}', .004)
    gear = Piece('gear', .0032, (-.4, .4, -.3), (.4, 1.5, .4), 5600, blend=.012); gear.bones = []; S = b.form; y = b.WY; [b.rope(y + (.012 - .017 * i) * k, .122 + .003 * i, .0092, 'rope', gear, 'Spine', .012) for i in range(3)]
    for a, L, r in ((.55, .11, .030), (-.6, .15, .024), (-1.5, .09, .027), (1.6, .13, .021), (.05, .16, .019)):  # one small bell for each burial
        o = V(np.sin(a), 0, np.cos(a)); p = V(0, y - .02 * k, 0) + o * .138 * k; q = p - V(0, L * k, 0) + o * .028 * k; gear.add(limb(p, q, .0042 * k), 'rope', 'Pelvis'); bellp(gear, q, r * k, 'bell', 'iron', 'Pelvis')
    P = lambda *q: [(lambda p: p + S.grad(np.array([p], F))[0][0] * .012)(S.snap(np.array([[x * k, yy * k, z * k]], F), 40)[0]) for x, yy, z in q]; ny = b.NY / k
    gear.add(path(P((.07, ny + .0, -.10), (.10, ny + .02, -.01), (.06, ny - .10, .12), (-.04, ny - .22, .13), (-.12, ny - .33, .03), (-.08, ny - .3, -.12)), .0098 * k, 7), 'rope', 'Chest', .002); gear.add(path(P((-.07, ny + .0, -.10), (-.10, ny + .02, -.01), (-.06, ny - .10, .12), (.04, ny - .22, .13), (.12, ny - .33, .03), (.08, ny - .3, -.12)), .0098 * k, 7), 'rope', 'Chest', .002)
    w = J['WeaponR']; q = lambda x, yy, z=0.: w + V(x, yy, z) * k; st = Piece('bellstaff', .0040, q(-.2, -.66, -.16), q(.2, 1.04, .2), 6200, 'WeaponR'); haft(st, w, -.62 * k, .80 * k, .0148 * k, 'wood', (-.1, -.06, .06, .10, .5), 'rope', .006)
    st.add(path([q(0, .74), q(.0, .86), q(.03, .945), q(.10, .955), q(.13, .89)], [.0155 * k, .0145 * k, .0135 * k, .0115 * k, .0095 * k], 6), 'iron', None, .004).add(path([q(0, .84), q(-.03, .92), q(-.045, 1.02)], [.012 * k, .0085 * k, .001]), 'iron', None, .004); chain(st, [q(.13, .885), q(.131, .84), q(.13, .80)], .026 * k, .0066 * k, 'iron'); bellp(st, q(.13, .80), .088 * k, 'bell', 'iron', None); st.add(limb(q(0, -.62), q(0, -.66), .016 * k, .005), 'iron', None, .003)
    for i, (x, z) in enumerate(((.19, .02), (.075, .03), (.13, .085))): st.add(path([q(x, .625, z), q(x + .002, .60, z), q(x, .57 - .012 * i, z)], [.0055 * k, .0046 * k, .0012]), 'venom', None, .002)
    return [head, body, hood, kilt, legs, shin, wings, gear, b.hands('skin', .14), st]


def frayed(p):
    """Torn cloth: the edge of a region wavers and drops threads."""
    return Prim(p.lo - .004, p.hi + .004, lambda x, y, z: p(x, y, z) + F(.0032) * (np.sin(x * F(61) + z * F(47)) * np.sin(z * F(83) - x * F(29) + y * F(40)) + F(.5) * np.sin(x * F(190) + z * F(150))))


def bellp(pc, top, r, mat, tongue, bone):
    """A bell of mouth radius r hung from top."""
    prof = lambda t: r * np.interp(t, [0, .06, .18, .45, .75, .92, 1.], [.30, .50, .60, .66, .78, .96, 1.04]); h = r * 1.85; c = V(*top)
    def f(x, y, z): t = np.clip((F(c[1]) - y) / F(h), 0, 1); q = np.sqrt((x - F(c[0])) ** 2 + (z - F(c[2])) ** 2); R = prof(t).astype(F); return np.maximum(np.maximum(q - R, np.where(t > .1, F(.86) * R - F(.0012) - q, F(-1))), np.maximum(y - F(c[1]), F(c[1] - h) - y)) * F(.8)
    pc.add(Prim(c - (r * 1.1, h, r * 1.1), c + (r * 1.1, 0, r * 1.1), f), mat, bone).add(limb(c - (0, .0, 0), c - (0, r * .16, 0), r * .36), mat, bone, .001).add(ring(c + (0, r * .16, 0), (0, 0, 1), r * .17, r * .06), mat, bone, .002); [pc.add(ring(c - (0, h * t, 0), (0, 1, 0), prof(t), r * .045), mat, bone, .001) for t in (.2, .72, .97)]; return pc.add(limb(c - (0, r * .2, 0), c - (0, h * .98, 0), r * .06), tongue, bone).add(ball(c - (0, h * 1.02, 0), r * .19), tongue, bone, .002)
