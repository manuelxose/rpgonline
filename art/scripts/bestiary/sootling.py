"""Tiznado (REF-12): the chimney men of Vallegrís, who went on cleaning after the town burned. They steal in packs, with hooks made from their own scrapers, and plan by tapping on stone."""
import matter as M
from wardrobe import *

b = Body('sweep', 1.38, dict(age=.72, muscle=.52, weight=.22, proportions=.3, height=.35), {'*-cheek-bones-incr': .7, '*-cheek-volume-decr': .6, 'nose-hump-incr': .8, 'nose-scale-vert-incr': .5, 'chin-prominent-incr': .6, '*-ear-scale-incr': .4, 'head-trans-forward': .5, 'head-age-incr': .3, 'eyebrows-trans-down': .4}, dict(hand_=(1.15, 1.32), lowerarm_=(1., 1.16), foot_=(1.12, 1.18)), dict(), curl=[1., 1.], elbow=26, open_arms=18)
J, BONES, k, HC = b.J, b.BONES, b.k, b.HC; PLAN = 'biped'; STYLE = dict(stance='claws', stoop=27, crouch=.075, wide=1.15, step=.74, sway=1.5, jaw=16, lie=.12, pose=dict(r=(-.25, .06, .22), l=(.24, .02, .24), w=(.12, .95, .55), v=(-.15, .80, .75))); FACE = (None, .48); TURN = 22; POSTER = ('melee', .2, -28, 4)
raw = M.skin((.47, .35, .28), (.50, .24, .19), (.20, .14, .12))
def sooty(s):
    """Skin seen only where sweat ran through the soot."""
    rgb, r, m = raw.paint(s); d = np.clip(.72 + .5 * M.fbm(s.P, .10, 4, 5) + .5 * s.cav - .65 * s.edge - .5 * step(.35, .62, noise(s.P, (.022, .16, .022), 3)), 0, 1); return M.mix(rgb, M.C(.055, .048, .046), .86 * d), r + .25 * d, m
MATS = dict(skin=M.Matter(sooty, None, raw.micro), lip=M.skin((.26, .16, .14), (.2, .1, .1)), eye=M.eye(b.eyes(.0118, .0035), (.86, .70, .30), (.86, .80, .66), (0, .1, 1), .58, .34, .25), rag=M.cloth((.105, .105, .115), (.35, .35, .365), .010, 1.), coat=M.cloth((.235, .125, .070), (.47, .285, .165), .010, 1.), patch=M.cloth((.30, .255, .17), (.55, .48, .34), .012, .9), wrap=M.cloth((.33, .295, .24), (.64, .585, .49), .010, .9), strap=M.leather((.10, .07, .055), (.29, .20, .14)), boot=M.leather((.075, .055, .045), (.22, .16, .12)), iron=M.iron(.55, (.23, .225, .23)), hook=M.iron(.22, (.38, .38, .39), .9), wood=M.wood((.12, .085, .06), (.30, .22, .15)), bristle=M.straw((.13, .095, .065), (.46, .36, .24)), ember=M.glow((1., .42, .10), .8), brass=M.metal((.42, .30, .13), (.80, .62, .32), (.05, .035, .02), .45), teeth=M.bone((.52, .42, .24), (.15, .09, .05), 0), void=M.flat((.015, .013, .013), .9), sack=M.cloth((.22, .185, .135), (.46, .40, .30), .012, 1.))


def pieces():
    v = b.V; at = lambda x, y, z: HC + v(x, y, z); rng = np.random.default_rng(12); head = b.head('skin', lip='lip', tris=6800, r=.0118, out=.0035); my, fz = b.MO[1], b.z(0, b.MO[1])
    hood = b.piece('hood', .0036, 6500, (-.46, .76, -.46), (.46, 1.98, .42)); b.hood(hood, 'rag', (.068, .088), peak=.075, mantle=.19, hem=.26, folds=(8, .013), ragged=.045, thick=.0058); hood.weigh = b.mantle(); tip = [at(0, .118, -.055), at(.012, .140, -.115), at(.030, .118, -.175), at(.040, .062, -.205)]; hood.add(path(tip, [.058 * k, .044 * k, .030 * k, .010 * k]), 'rag', None, .035 * k)  # the peak has lost its stuffing and flops back
    for a, y, h, w_ in ((-.55, .075, .030, .034), (.95, -.20, .036, .040), (-1.35, -.15, .030, .036)):  # patches, sewn with what there was
        d = V(np.sin(a), 0, np.cos(a)); q = hood.fall(HC + v(0, y, 0) + d * .42, -d, .42); hood.tint(box(q, v(w_, h, .06), euler(0, np.degrees(a), 9)), 'patch'); sd = V(np.cos(a), 0, -np.sin(a))
        cloth = hood.d.copy()
        for m, e in ((m, e) for m in np.linspace(-1, 1, 5) for e in (1, -1)):  # every stitch looks for the cloth under it
            s0, s1 = (hood.fall(q + sd * m * w_ * k + V(0, e * h * k * u, 0) + d * .08, -d, .16, cloth) for u in (.82, 1.18))
            if max(np.linalg.norm(s0 - q), np.linalg.norm(s1 - q)) < .075 and np.linalg.norm(s0 - s1) < .03: hood.add(limb(s0, s1, .0026), 'strap', None, .001)
    gog = Piece('goggles', .0024, at(-.13, -.02, -.14), at(.13, .15, .17), 2600, 'Head'); y0 = .056  # pushed up on the brow
    for s in (1, -1): c = np.array([.034 * s * k, HC[1] + y0 * k, b.z(.034 * s * k, HC[1] + y0 * k) + .026 * k]); d = unit(V(.22 * s, .30, 1)); gog.add(less(limb(c - d * .012 * k, c + d * .014 * k, .0265 * k, .0245 * k), limb(c + d * .004 * k, c + d * .05, .0195 * k)), 'brass', None, .002).add(limb(c + d * .002 * k, c + d * .006 * k, .0205 * k), 'void').add(ring(c + d * .013 * k, d, .0225 * k, .0036 * k), 'brass')
    gog.add(limb((-.012 * k, HC[1] + y0 * k, b.z(0, HC[1] + y0 * k) + .028 * k), (.012 * k, HC[1] + y0 * k, b.z(0, HC[1] + y0 * k) + .028 * k), .007 * k), 'brass'); [gog.add(path([(.058 * s * k, HC[1] + y0 * k, HC[2] + .086 * k), at(.096 * s, y0 - .004, .015), at(.086 * s, y0 - .012, -.07)], .010 * k, 6, ((1, 0, 0), .45)), 'strap') for s in (1, -1)]
    body = b.skin('torso', union(b.torso(low=-.08, high=.08), *[b.arm(q, 0, 1.75, .1) for q in 'LR'], *[ball(J['Clavicle' + q] * .4 + J['Arm' + q] * .6, .12 * k) for q in 'LR']), 'skin', .0048, 6000)
    vest = b.piece('vest', .0046, 5500, (-.34, .5, -.32), (.34, 1.4, .34)); b.cover(vest, less(b.torso(low=-.04, high=-.03), limb((0, b.NY - .02, .2), (0, b.WY + .22 * k, .2), .035 * k, .002)), 'coat', .004, .020); b.skirt(vest, 'coat', b.WY / k, .40, (.128, .215), 1.05, (9, .018), 1.1, .06, (0, .35), .0056, .06, seed=4); vest.weigh = b.follow(.40)
    for i in range(3): y = b.WY + (.06 + .055 * i) * k; vest.add(path([(-.03 * k, y, b.z(-.03 * k, y) + .017), (0, y - .006, b.z(0, y) + .012), (.03 * k, y, b.z(.03 * k, y) + .017)], .0052 * k), 'strap', 'Chest', .001)
    for q in 'LR':
        E, H = J['Forearm' + q], J['Hand' + q]
        for i, t in enumerate((.15, .3, .46, .62, .78, .92)): b.cover(body, both(b.arm(q, 1., 2., .08), box(E * (1 - t) + H * t, v(.12, .022, .12), euler(12 * (-1) ** i, 0, (24 if q == 'L' else -24) + 12 * (-1) ** i))), 'wrap', .002, .011, 0, 'Forearm' + q)
    legs = b.piece('trews', .005, 3400, (-.32, 0, -.3), (.32, .95, .3)); b.cover(legs, union(*[b.leg(q, -.1, 1.55, .115) for q in 'LR'], box((0, J['Pelvis'][1], 0), v(.2, .08, .22), r=.04)), 'sack', .004, .022); boots = b.piece('boots', .0046, 3000, (-.34, -.01, -.3), (.34, .5, .38)); b.boots(boots, 'boot', 1.25, 'wrap', .007, .02)
    for q in 'LR': [boots.shell(b.form, .009 * k, .011 * k, both(b.leg(q, 1.1, 2.1, .1), box(J['Shin' + q] * (1 - t) + J['Foot' + q] * t, v(.2, .015, .2), euler(14 * (-1) ** i))), 'wrap', 'Shin' + q) for i, t in enumerate((.38, .52, .66, .8))]
    gear = Piece('gear', .0032, (-.42, .4, -.36), (.42, 1.4, .36), 4600, blend=.012); gear.bones = []; b.belt(gear, 'strap', b.WY - .01, .020, .020, .012, 'iron')
    for a, L in ((.7, .10), (.95, .075), (-.8, .12)): o = V(np.sin(a), 0, np.cos(a)); p = V(0, b.WY - .015, 0) + o * .15 * k; gear.add(limb(p, p - V(0, L * k, 0) + o * .012, .0042 * k), 'iron', 'Pelvis').add(ring(p - V(0, L * k + .012, 0) + o * .012, (1, 0, .3), .012 * k, .004 * k), 'iron', 'Pelvis')
    c = V(-.17 * k, b.WY - .075 * k, .0); gear.add(ball(c, v(.045, .062, .052)), 'sack', 'Pelvis', .004).add(limb(c + v(.006, .05, 0), c + v(.016, .085, 0), .018 * k, .024 * k), 'sack', 'Pelvis', .006).add(ring(c + v(.009, .062, 0), (.1, 1, 0), .019 * k, .0045 * k), 'strap', 'Pelvis')
    can = V(.165 * k, b.WY - .10 * k, .03); gear.add(both(less(ball(can, v(.034, .042, .034)), ball(can, v(.029, .037, .029))), box(can, v(.1, .036, .1))), 'iron', 'Pelvis').add(ball(can, v(.024, .027, .024)), 'ember', 'Pelvis').add(ring(can + v(0, .052, 0), (0, 0, 1), .022 * k, .0034 * k), 'iron', 'Pelvis'); [gear.cut(ball(can + euler(0, a) @ v(0, y, .034), .0072 * k), .001) for a in range(0, 360, 40) for y in (-.012, .010)]  # a pot of coals
    pack = Piece('brushes', .0032, (-.42, .62, -.54), (.50, 1.90, .02), 9500, 'Chest'); o = V(0, b.NY - .15 * k, -.165 * k)
    for i, (tilt, L, r) in enumerate(((24, .50, .082), (-15, .42, .070), (6, .56, .076))):
        d = euler(-6, 0, tilt) @ V(0, 1, 0); p = o - d * .24 * k + V(.02 * (i - 1), 0, -.016 * i); e = p + d * (L + .18) * k; pack.add(limb(p, e, .0082 * k), 'wood'); e1, e2 = unit(np.cross(d, (0, 0, 1))), unit(np.cross(d, (1, 0, .2)))
        e1 = unit(np.cross(d, (.2, 0, 1))); e2 = np.cross(d, e1); s0 = e - d * .10 * k  # a sweep's besom: burnt twigs bound to a pole, worn down on one side
        for j in range(46):
            q = np.sqrt((j + .5) / 46); a = j * 2.4; o_ = e1 * np.cos(a) + e2 * np.sin(a); H_ = (.27 - .05 * q * (1 + np.cos(a - i * 2))) * rng.uniform(.88, 1.08); f_ = r * q; bend = (e1 * rng.normal() + e2 * rng.normal()) * .006
            pack.add(path([s0 + o_ * .024 * q * k, s0 + (d * .055 + o_ * .021 * q) * k, s0 + (d * H_ * .6 + o_ * f_ * .52) * k + bend, s0 + (d * H_ + o_ * f_) * k], [.0046 * k, .0046 * k, .0036 * k, .0019 * k], 4), 'bristle', None, .0006)
        for h in (.020, .044, .066): pack.add(ring(s0 + d * h * k, d, .0245 * k, .0050 * k, 1.3), 'strap' if h == .044 else 'iron', None, .001)
    pack.add(path([o + v(-.09, .05, .05), o + v(0, .055, -.035), o + v(.09, .05, .05)], .009 * k, 6, ((0, 0, 1), .5)), 'strap').add(path([o + v(-.09, -.07, .05), o + v(0, -.065, -.03), o + v(.09, -.07, .05)], .009 * k, 6, ((0, 0, 1), .5)), 'strap')
    knives = []
    for q in 'LR':  # a scraper bent into a hook
        w = J['Weapon' + q]; p = lambda x, y, z=0.: w + V(x, y, z) * k; kn = Piece('hook' + q, .0026, p(-.06, -.13, -.13), p(.06, .33, .13), 2000, 'Weapon' + q); kn.add(limb(p(0, -.075), p(0, .06), .0128 * k, .0118 * k), 'wood'); [kn.add(ring(p(0, y), (.2, 1, 0), .0128 * k, .0044 * k), 'wrap', None, .001) for y in (-.05, -.034, -.018, .0, .018, .036)]
        kn.add(limb(p(0, .055), p(0, .085), .0125 * k, .009 * k), 'iron', None, .002).add(plate([(-.009, .08), (-.012, .17), (-.004, .245), (.026, .292), (.068, .292), (.096, .252), (.099, .214), (.078, .246), (.050, .258), (.026, .240), (.014, .18), (.011, .08)], w, (0, 0, 1), (0, 1, 0), .0135 * k, .8), 'hook').add(ring(p(0, -.088), (1, 0, 0), .0125 * k, .0036 * k), 'iron'); knives.append(kn)
    return [head, hood, gog, body, vest, legs, boots, gear, pack, b.hands('skin', .2, tris=4400), *knives]
