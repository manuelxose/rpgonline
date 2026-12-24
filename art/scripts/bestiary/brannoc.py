"""Brannoc, el Herrero de Cadenas (REF-10): a mountain of a smith behind an iron muzzle with the forge lit inside it, girded with his own red-hot chains."""
import matter as M
from wardrobe import *

b = Body('smith', 1.80, dict(age=.72, muscle=1., weight=.82, proportions=.35, height=.5), {'torso-scale-horiz-incr': .8, 'torso-scale-depth-incr': .5, 'torso-muscle-dorsi-incr': 1, 'measure-neck-circ-incr': .9, '*-upperarm-shoulder-muscle-incr': 1, '*-lowerarm-fat-incr': .4, 'chin-width-incr': .8, 'nose-width2-incr': .6, 'eyebrows-trans-down': .15, 'head-fat-incr': .3, 'stomach-pregnant-incr': .25},
         dict(hand_=(1.25, 1.12), lowerarm_=(1.22, 1.04), upperarm_=(1.12, 1.03), foot_=(1.1, 1.05)), open_arms=22)
J, BONES, k, HC, B = b.J, b.BONES, b.k, b.HC, b.B; PLAN = 'biped'; STYLE = dict(stance='maul', stoop=8, crouch=.02, wide=1.2, step=1.06, sway=1.3, jaw=6, lie=.2); FACE = (None, .52); TURN = 16; SL = J['ArmL']
skinny = M.flesh((.44, .27, .20), (.38, .11, .08), (.62, .43, .33), .7)
def heat(P): return np.clip(1.15 - np.linalg.norm((P - (SL + (.0, .02, .03))) / (.17, .30, .24), axis=1), 0, 1)
def burnt(s):
    """Skin that the forge got into: veins of fire over the left shoulder."""
    rgb, r, m = skinny.paint(s); v = np.abs(noise(s.P + .03 * noise(s.P, .09)[:, None], (.10, .15, .10), 5)); h = heat(s.P); soot = M.fbm(s.P, .22, 4, 9); rgb = M.mix(rgb, M.C(.07, .045, .04), np.clip(.55 * step(.0, .9, soot) + .5 * h, 0, .8)); k_ = step(.075, .012, v) * h; g = (k_ + .22 * step(.24, .03, v) * h)[:, None] * M.C(1., .30, .05); return M.mix(rgb, M.C(1., .45, .10), .8 * k_), r, m, np.clip(g, 0, 1)
def hot(s):
    """Links that are red where they lie against one another."""
    base = M.iron(.35, (.17, .15, .15)).paint(s); h = np.clip(.62 + .8 * M.fbm(s.P, .16, 3, 3) - .35 * s.edge, 0, 1); g = M.ramp(h, (0, (.0, 0, 0)), (.35, (.30, .03, .0)), (.7, (.92, .22, .03)), (1, (1., .56, .14))); return M.mix(base[0], g, .75 * h), .6, base[2] * (1 - h), g * (h[:, None] * .95)
MATS = dict(skin=M.Matter(burnt, skinny.relief, skinny.micro), eye=M.eye(b.eyes(.0122, .0035), (.95, .42, .06), (.62, .45, .35), (0, -.02, 1), .55, .3, .9), mask=M.iron(.30, (.23, .22, .23)), hot=M.Matter(hot), forge=M.glow((1., .42, .08), 1.), void=M.flat((.05, .015, .01), .8), strap=M.leather((.15, .095, .065), (.36, .23, .14)), apron=M.leather((.21, .125, .08), (.40, .26, .16)), trews=M.cloth((.115, .09, .075), (.25, .20, .16), stain=.95), boot=M.leather((.12, .08, .06), (.30, .20, .13)), iron=M.iron(.45, (.25, .24, .25)), wood=M.wood((.20, .13, .08), (.42, .29, .17)), head=M.iron(.12, (.20, .195, .20), 1.6))


def pieces():
    v = b.V; body = b.skin('torso', union(b.torso(low=-.1, high=.12), *[b.arm(q, 0, 1.75, .13) for q in 'LR'], *[ball(J['Clavicle' + q] * .4 + J['Arm' + q] * .6, .16 * k) for q in 'LR']), 'skin', .0055, 12000, .04)
    head = b.head('skin', tris=7000, r=.0122, out=.0035); at = lambda x, y, z: HC + v(x, y, z); my = b.MO[1]; head.pair(path([(.008, b.EL[1] + .024 * k, b.z(.008, b.EL[1] + .024 * k) - .004), (.03 * k, b.EL[1] + .021 * k, b.z(.03 * k, b.EL[1] + .021 * k) - .004), (.052 * k, b.EL[1] + .012 * k, b.z(.052 * k, b.EL[1] + .012 * k) - .006)], [.007 * k, .008 * k, .005 * k]), 'skin', 'Head', .01 * k)
    stitch(head, head, [at(.02, .11, .05), at(.034, .085, .085), at(.03, .05, .11)], 'void', .002, .018, .01, 'Head', .003); stitch(head, head, [at(-.04, .105, .03), at(-.052, .07, .065), at(-.05, .035, .09)], 'void', .002, .018, .01, 'Head', .003)
    mask = Piece('muzzle', .0025, HC + v(-.13, -.19, -.14), HC + v(.13, .04, .2), 6800, 'Head'); fz = b.z(0, my); core = union(ball((0, my + .008 * k, fz - .052 * k), v(.069, .064, .078)), ball((0, my - .038 * k, fz - .06 * k), v(.056, .045, .072)), k=.02 * k); shell = both(less(grow(core, .009 * k), grow(core, .001)), both(half((0, .95, -.30), (0, my + .036 * k, fz - .02)), half((0, 0, -1), (0, my, fz - .098 * k))))
    mask.add(shell, 'mask').add(both(core, both(half((0, 0, -1), (0, my, fz - .075 * k)), half((0, 1, .1), (0, my + .026 * k, fz - .02)))), 'forge')
    for i in range(-6, 7): a = i * .165; mask.cut(box((np.sin(a) * .070 * k, my - .008 * k, fz - .052 * k + np.cos(a) * .080 * k), v(.0036, .034 - .00045 * i * i, .022), euler(0, np.degrees(a)), r=.002), .001)
    for y, w in ((.030, .0055), (-.050, .006)): mask.add(both(less(grow(core, .0135 * k), grow(core, .004)), both(box((0, my + y * k, fz - .02), v(.2, w, .1), euler(4 if y > 0 else 0)), half((0, 0, -1), (0, my, fz - .095 * k)))), 'mask', None, .002)
    for i in range(-5, 6): mask.add(ball(mask.snap(np.array([[i * .0125 * k, my + .032 * k, fz + .012 - abs(i) * .008]], F), 12)[0], .0036 * k), 'iron', None, .001)
    for s in (1, -1):
        mask.add(ball(mask.snap(np.array([[.064 * s * k, my, fz - .065 * k]], F), 12)[0], .0092 * k), 'iron', None, .002)
        for dy in (.035, -.028): mask.add(path([(.063 * s * k, my + dy * .3 * k, fz - .07 * k), (.082 * s * k, my + dy * k, HC[2] - .01), (.076 * s * k, my + dy * 1.5 * k, HC[2] - .07 * k), (0, my + dy * 1.6 * k, HC[2] - .112 * k)], .0085 * k, 6, ((1, 0, 0), .5)), 'strap', None, .002)
    gear = Piece('chains', .0040, (-.56, .6, -.4), (.56, 1.66, .46), 12500, blend=.02); S = b.form; P = lambda *q: [S.snap(np.array([[x, y, z]], F), 40)[0] for x, y, z in q]; out = lambda q, d: [p + S.grad(np.array([p], F))[0][0] * d for p in q]; NY = b.NY
    main = out(P((-.10, NY - .02, -.22), (-.20, NY + .02, -.05), (-.17, NY - .06, .15), (-.08, NY - .2, .26), (.04, NY - .33, .27), (.17, NY - .45, .2), (.24, NY - .55, .05)), .028); chain(gear, main, .040, .0105, 'hot', 'Chest'); two = out(P((.09, NY - .02, -.22), (.19, NY + .02, -.05), (.21, NY - .07, .13), (.16, NY - .2, .22), (.03, NY - .33, .27)), .030); chain(gear, two, .040, .0105, 'hot', 'Chest')
    for q, s in (('L', 1), ('R', -1)):
        b.cover(gear, both(box((.085 * s * k, b.WY + .2 * k, 0), v(.021, .34, .5), euler(0, 0, 9 * s)), box((0, b.WY + .16 * k, 0), v(.3, .22, .4))), 'strap', .008, .012, .002, 'Chest'); p = P((.07 * s, b.WY + .22 * k, .3))[0] + (0, 0, .012); gear.add(both(ring(p, (0, .1, 1), .026 * k, .006 * k), box(p, v(.024, .03, .03))), 'iron', 'Chest')
        E, H = J['Forearm' + q], J['Hand' + q]; b.cover(gear, b.arm(q, 1.38, 1.86, .1), 'strap', .006, .014, .003, 'Forearm' + q)
        for t in (.44, .62, .8): gear.add(ring(E * (1 - t) + H * t, H - E, (.058 - .012 * t) * k, .0065 * k, 1.5), 'iron', 'Forearm' + q)
    a, e, h = J['ArmL'], J['ForearmL'], J['HandL']; n = 26; wind = []
    for i in range(n): t = i / (n - 1); c = a * (1 - t) + e * t if t < .0 else a * (.62 - .62 * t) + e * (.38 + .62 * t); q = euler(0, 0, 15) @ V(np.sin(t * 17), 0, np.cos(t * 17)); wind.append(c + q * (.092 - .012 * t) * k)
    chain(gear, wind, .034, .009, 'hot', 'ArmL'); b.belt(gear, 'strap', b.WY - .03 * k, .034, .012, .016, 'iron'); c = V(0, b.WY - .03 * k, b.z(0, b.WY - .03 * k) + .03 * k); gear.add(ball(c, v(.042, .042, .012)), 'iron', 'Spine', .003).cut(ball(c + v(0, 0, .012), v(.024, .024, .008))).add(plate([(-.018, -.016), (.018, -.016), (.012, .004), (.02, .008), (.02, .018), (-.024, .018), (-.012, .004)], c + v(0, 0, .008), (1, 0, 0), (0, 1, 0), .012, .3), 'iron', 'Spine')
    legs = b.piece('trews', .0056, 5200, (-.42, 0, -.3), (.42, 1.1, .32), wide=1.1); hips = union(*[b.leg(q, -.12, 1.45, .13) for q in 'LR'], box((0, J['Pelvis'][1], 0), v(.24, .085, .25), r=.04)); b.cover(legs, hips, 'trews', .006, .024)
    boots = b.piece('boots', .0046, 3600, (-.42, -.01, -.3), (.42, .56, .36)); b.boots(boots, 'boot', 1.3, 'strap', .010, .022)
    apron = b.piece('apron', .0052, 3400, (-.42, .2, -.42), (.42, 1.2, .44)); b.skirt(apron, 'apron', b.WY / k - .02, .30, (.178, .345), 1.0, (7, .014), 1.0, .014, (np.pi, 1.75), .007, .10); apron.weigh = b.follow(.43)
    for x, y, r in ((.05, .62, .02), (-.09, .5, .028), (.1, .42, .016)): apron.cut(ball((x * k, y * k, .27 * k), v(r, r * 1.3, .2)), .004)
    bib = b.piece('bib', .0046, 2200, (-.25, .85, .0), (.25, 1.5, .42)); b.cover(bib, both(box((0, b.WY + .1 * k, .2), v(.115, .13, .3), r=.03), half((0, 0, -1), (0, 0, .03))), 'apron', .010, .014, .003, 'Chest')
    w = J['WeaponR']; q = lambda x, y, z=0.: w + V(x, y, z) * k; hm = Piece('hammer', .0042, q(-.2, -.36, -.13), q(.2, .84, .13), 4600, 'WeaponR'); haft(hm, w, -.33 * k, .70 * k, .0195 * k, 'wood', (-.3, -.26, -.22, .06, .1), 'strap', .004)
    hd = box(q(0, .66), v(.145, .072, .072), None, .014); hm.add(less(hd, union(box(q(0, .752), v(.06, .03, .2), euler(0, 0, 0)), box(q(0, .568), v(.06, .03, .2)))), 'head', None, .004)
    for s in (1, -1): hm.add(box(q(.15 * s, .66), v(.024, .086, .086), None, .012), 'head', None, .008).add(box(q(.055 * s, .66), v(.009, .079, .079), None, .004), 'iron', None, .002)
    hm.add(limb(q(0, .72), q(0, .775), .024 * k, .013 * k), 'iron', None, .006); chain(hm, [q(.03, .6, .06), q(.045, .5, .05), q(.02, .42, .035), q(-.02, .38, .03)], .026, .0068, 'hot'); chain(hm, [q(np.cos(t) * .031, .34 - .02 * t, np.sin(t) * .031) for t in np.linspace(0, 9, 14)], .024, .0062, 'hot')
    return [body, head, mask, gear, b.hands('skin', .28, .0034, 4600), legs, boots, apron, bib, hm]
