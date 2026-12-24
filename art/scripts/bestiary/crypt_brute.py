"""Bruto de Cripta (REF-18): two masons walled up together who got out as one. Second head sunk in the shoulder, his arm still clutching the ribs; the lintel that buried them is the weapon."""
import human
import matter as M
from anatomy import *

SHAPE = {'chin-prognathism-incr': 1, 'chin-width-incr': 1, 'chin-height-incr': .7, 'nose-scale-vert-decr': .6, 'nose-width2-incr': 1, 'nose-width3-incr': 1, 'nose-volume-incr': .4, 'nose-point-up': .4, 'forehead-trans-backward': 1, 'eyebrows-trans-forward': .35, 'eyebrows-trans-down': .7, 'head-fat-incr': .6,
         'mouth-scale-horiz-incr': 1, 'neck-scale-vert-decr': 1, 'measure-neck-circ-incr': 1, 'neck-back-scale-depth-incr': 1, 'torso-scale-horiz-incr': 1, 'torso-scale-depth-incr': 1, 'torso-muscle-dorsi-incr': 1, 'stomach-pregnant-incr': .35, 'upperlegs-height-decr': 1, 'lowerlegs-height-decr': 1, '*-lowerarm-fat-incr': .6,
         '*-upperarm-shoulder-muscle-incr': 1, '*-cheek-bones-incr': 1, '*-lowerleg-muscle-incr': .5, 'head-trans-forward': 1, 'head-trans-down': 1}
B = human.base('brute', 2.0, dict(age=.75, muscle=1., weight=1., proportions=0., height=.5), SHAPE, {'hand_': (1.5, 1.35), 'lowerarm_': (1.45, 1.15), 'upperarm_': (1.25, 1.12), 'foot_': (1.3, 1.15), 'calf_': (1.1, 1.)}, open_arms=20)
OLD = human.base('mason', 1.7, dict(age=.95, muscle=.45, weight=.3, proportions=.4, height=.5), {'head-age-incr': 1, 'head-fat-decr': 1, 'mouth-angles-down': 1}, curl=.55, elbow=70, open_arms=42)
J = human.joints(B[2]); BONES = rig(J); PLAN = 'biped'; EL, ER = B[2]['eyeL'], B[2]['eyeR']; MO = V(0, 1.750, .234); FACE = (None, .5)
STYLE = dict(stance='maul', stoop=26, crouch=.09, wide=1.4, step=1.2, sway=1.1, jaw=17, lie=.27, pose=dict(pr=(0, -30, 0))) if CAPTAIN[0] else dict(stance='maul', stoop=17, crouch=.05, wide=1.3, step=1.12, sway=1.5, jaw=17, lie=.27)
R0 = .0165; EYES = [(tuple(EL + (0, 0, -.001)), R0), (tuple(ER + (0, 0, -.001)), R0)]
MATS = dict(hide=M.flesh(), pale=M.flesh((.44, .335, .29), (.29, .125, .115), (.60, .49, .42)), eye=M.eye(EYES, (.80, .55, .06), (.60, .48, .28), (0, -.05, 1), .55, .3, .5), gum=M.flat((.20, .055, .05), .35), tusk=M.horn((.36, .27, .16), (.80, .70, .50)), thread=M.leather((.10, .075, .055), (.22, .17, .12)),
            iron=M.iron(.6, (.27, .265, .28)), apron=M.leather((.20, .125, .08), (.36, .24, .15)), rope=M.cloth((.30, .23, .15), (.52, .42, .28), .012, .8), stone=M.stone(), wood=M.wood((.20, .14, .09), (.38, .28, .18)), wax=M.bone((.74, .68, .50), (.40, .32, .18), 0), flame=M.glow((1., .52, .14), 1.))


def pieces():
    p = B[0]; neck = J['Neck'][1]; hx = .19; body = flesh('body', B, J, .0062, 13000, 'hide', V(-.62, -.02, -.44), V(.62, 2.32, .42), blend=.045); body.cut(ball(J['Head'] + (0, .1, .06), (.12, .13, .13)), .01).cuts(ball((.277, 1.253, -.028), .032), .008)  # the crease under the arm, or the slit leaves a needle there
    donor = Piece('donor', .007, OLD[0].min(0) - .02, OLD[0].max(0) + .02, 0); donor.mesh_in(OLD[0], OLD[1], 'x'); om = OLD[2]
    # the other man: his head breaks out of the left shoulder, his arm comes over the shoulder and holds on to the chest
    R = euler(-10, 26, -24); s = 1.3; c2 = V(.315, 1.815, .055); at = c2 - R @ (om['Head'] + (0, .02, .02)) * s; reg = ball(c2 + (.03, .09, .05), .21); body.add(limb((.22, 1.62, -.01), c2 + (-.02, -.045, -.02), .13, .085), 'hide', 'Chest', .06); body.graft(donor, R, at, s, reg, 'pale', None, .035); body.bones.append((ball(c2 + (.03, .08, .06), .15), 'Chest'))
    a, e, h, w_ = (np.array(om[n]) for n in ('ArmL', 'ForearmL', 'HandL', 'WeaponL')); s2 = 1.6; TA, dU, dF = V(-.17, 1.52, -.15), unit(V(-.12, .50, .80)), unit(V(.20, -.95, .30)); TE = TA + dU * np.linalg.norm(e - a) * s2; TH = TE + dF * np.linalg.norm(h - e) * s2
    def bring(d0, d1, side, toward):  # turns d0 into d1, then rolls until `side` looks the way it should
        d0, d1 = unit(d0), unit(d1); R_ = rot(np.cross(d0, d1), np.degrees(np.arccos(np.clip(d0 @ d1, -1, 1)))); p, q = R_ @ side, V(*toward); p, q = unit(p - d1 * (p @ d1)), unit(q - d1 * (q @ d1)); return rot(d1, np.degrees(np.arctan2(np.cross(p, q) @ d1, p @ q))) @ R_
    for m0, m1, M0, dd, lim, side, to in ((a, e, TA, dU, union(limb(a, e, .072, .066), ball(e, .068)), (1, 0, 0), (-1, 0, 0)), (e, h, TE, dF, union(limb(e, h, .066, .05), ball(w_, .105)), (-1, 0, 0), (.2, 0, -1))):
        R2 = bring(m1 - m0, dd, V(*side), to); at2 = M0 - R2 @ m0 * s2; cut = Piece('arm', .006, lim.lo, lim.hi, 0); cut.graft(donor, np.eye(3), (0, 0, 0), 1., lim, 'x'); far = R2 @ (h if m0 is e else e) * s2 + at2; body.graft(cut, R2, at2, s2, union(ball(M0, .27), ball(far, .27)), 'pale', None, .040); hold = R2 @ w_ * s2 + at2
    body.add(ball(TA + V(.02, -.02, .03), (.11, .10, .09)), 'hide', 'Chest', .07); body.add(ball(TE, .070), 'pale', None, .050); body.add(path([TE - dU * .09 - dF * .035, TE + dU * .035 - dF * .045, TE + dU * .045 + dF * .05], [.030, .036, .024]), 'pale', None, .045); body.bones.append((union(limb(TA, TE, .10), limb(TE, hold, .09)), 'Chest')); body.hold = [TE, TH, hold]
    sew = lambda pc, *q, **k: stitch(pc, body, q, 'thread', **k)
    sew(body, (.06, 1.62, .22), (.17, 1.60, .25), (.29, 1.58, .22), (.38, 1.62, .12), bone='Chest', every=.036, wide=.026, r=.005); sew(body, (-.02, 1.58, .25), (-.06, 1.42, .3), (-.03, 1.22, .3), (.05, 1.02, .27), bone='Chest', every=.04, wide=.028, r=.005)
    sew(body, (.1, 1.72, -.2), (.02, 1.5, -.3), (-.08, 1.25, -.28), (-.05, 1.05, -.2), bone='Chest', every=.042, wide=.03, r=.0052); sew(body, (-.33, 1.5, .1), (-.44, 1.42, .1), (-.47, 1.3, .02), bone='ArmR', every=.034, wide=.024, r=.0048); sew(body, (.14, .72, .13), (.2, .62, .15), (.27, .55, .1), bone='ThighL', every=.034, wide=.022, r=.0045)
    lo, hi = V(-.17, neck - .02, -.09), V(.17, 2.04, .34); head = flesh('head', B, J, .0033, 9500, 'hide', lo, hi, .02); head.bones = [(ball(J['Head'] + (0, .1, .03), (.12, .12, .13)), 'Head'), (union(limb(MO + (-.05, -.065, -.04), MO + (.05, -.065, -.04), .035), limb(MO + (.075, -.02, -.12), MO + (.05, -.065, -.04), .02), limb(MO + (-.075, -.02, -.12), MO + (-.05, -.065, -.04), .02)), 'Jaw'), (ball(J['Neck'] + (0, -.02, 0), .1), 'Neck')]
    z = lambda x, y: front(B, x, y); my = MO[1] - .012; lip = z(0, my)
    head.pair(path([(.006, EL[1] + .03, z(.01, EL[1] + .03) - .008), (.04, EL[1] + .026, z(.04, EL[1] + .024) - .006), (.075, EL[1] + .012, z(.07, EL[1] + .01) - .012)], [.010, .012, .009]), 'hide', 'Head', .014)  # brow
    for c, r in EYES: head.add(ball(c, r), 'eye', 'Head')
    # the maw, open enough to show the crooked teeth
    gape = both(ball((0, my, lip - .012), (.058, .021, .05)), box((0, my, lip), (.2, .1, .2))); head.cut(gape, .008, 'gum'); head.add(path([(-.05, my - .004, lip - .036), (0, my - .012, lip - .022), (.05, my - .004, lip - .036)], [.012, .016, .012]), 'gum', 'Jaw', .006)
    rng = np.random.default_rng(18)
    for i in range(-5, 6):
        x = i * .0095 + rng.uniform(-.002, .002); d = (abs(i) / 5.5) ** 2 * .03; b = V(x, my + .017, lip - .009 - d)
        if i not in (2, -4): head.add(limb(b, b + (rng.uniform(-.004, .004), -.017 - rng.uniform(0, .008), .002), .0058, .003), 'tusk', 'Head')
        b = V(x + .004, my - .018, lip - .012 - d)
        if abs(i) < 5 and i != -1: head.add(limb(b, b + (rng.uniform(-.004, .004), .017 + rng.uniform(0, .008), .002), .006, .003), 'tusk', 'Jaw')
    for k, L in ((1, 1.), (-1, .78)):
        b = V(.043 * k, my - .02, lip - .022); head.add(ball(b + (.002 * k, -.004, .004), (.02, .015, .016)), 'hide', 'Jaw', .012); head.add(fang(b, b + V(.026 * k, .045, .038) * L, b + V(.022 * k, .115, .03) * L, .0145, .002), 'tusk', 'Jaw')
    stitch(head, head, [(-.03, 2.0, .1), (.005, 1.955, .19), (.03, 1.90, .235)], 'thread', .003, .021, .014, 'Head', .004); stitch(head, head, [(.095, 1.86, .15), (.085, 1.80, .19), (.075, 1.755, .2)], 'thread', .003, .02, .013, 'Head', .004)
    # irons: collar, its chain, wrist shackle, belly band
    gear = Piece('gear', .0052, (-.62, .55, -.36), (.62, 1.86, .42), 7000, blend=.02); c = J['Neck'] + V(0, -.045, .035); col = both(ring(c, (0, 1, .34), .178, .021, 1.7), ball(c, .3)); gear.add(col, 'iron', 'Chest')
    for d in range(0, 360, 45): e = c + V(np.sin(np.radians(d)), -.322 * np.cos(np.radians(d)), .947 * np.cos(np.radians(d))) * .197; gear.add(ball(e, .0135), 'iron', 'Chest')
    e = c + V(0, -.075, .19); gear.add(ring(e, (1, 0, 0), .03, .0085), 'iron', 'Chest'); chain(gear, [e + (0, -.03, .012), (.06, 1.42, .345), (.2, 1.40, .315), (.33, 1.52, .235)], .033, .0078, 'iron', 'Chest'); chain(gear, [e + (0, -.03, .012), (-.02, 1.36, .36), (-.025, 1.24, .37)], .033, .0078, 'iron', 'Chest')
    E, H = J['ForearmL'], J['HandL']; w = E * .22 + H * .78; gear.shell(body, .006, .013, both(limb(E * .36 + H * .64, E * .12 + H * .88, .14), both(half(H - E, E * .1 + H * .9), half(E - H, E * .34 + H * .66))), 'iron', 'ForearmL', .005); chain(gear, [w + (.075, -.01, .03), w + (.105, -.09, .05), w + (.1, -.2, .04), w + (.115, -.27, .03)], .031, .0075, 'iron', 'ForearmL')
    band = both(box((0, 1.035, 0), (.5, .034, .5), euler(4, 0, -5)), box((0, 1.0, 0), (.312, .3, .5))); flank = Piece('flank', .008, (-.5, .8, -.45), (.5, 1.75, .45), 0); flank.mesh_in(B[0], B[1], 'x'); band = less(band, union(*[limb(J['Forearm' + q], J['Hand' + q], .115) for q in 'LR'])); gear.shell(flank, .009, .013, band, 'apron', 'Spine', .004); gear.shell(flank, .014, .012, both(box((0, 1.31, 0), (.05, .9, .5), euler(0, 0, 40)), box((0, 1.35, 0), (.33, .34, .5))), 'apron', 'Chest', .004)
    b = flank.snap(np.array([[.06, 1.035, .24]], F), 9)[0] + (0, 0, .016); gear.add(both(ring(b, (0, .1, 1), .036, .0085), box(b, (.03, .04, .03))), 'iron', 'Spine').add(limb(b + (-.034, 0, .004), b + (.03, 0, .008), .006), 'iron', 'Spine')
    # mason's apron and rag
    cloth = Piece('apron', .0056, (-.4, .28, -.36), (.4, 1.06, .42), 4200)
    hug = [np.linspace(-np.pi, np.pi, 65), []]; q_ = np.linspace(.04, .5, 120)
    for a in hug[0]: o = V(np.sin(a), 0, np.cos(a)); i = np.flatnonzero(flank.sample((V(0, .985, .02) + o * q_[:, None]).astype(F)) > 0); hug[1].append(q_[i[0]] * np.hypot(o[0] * .93, o[2] * 1.02))
    laid = lambda t, y, d: (lambda o: V(0, y, .02) + o * (np.interp((t + np.pi) % (2 * np.pi) - np.pi, *hug) / np.hypot(o[0] * .93, o[2] * 1.02) + d))(V(np.sin(t), 0, np.cos(t)))
    def skirt(x, y, z):
        a = np.arctan2(x, z - F(.02)); u = np.clip((F(1.02) - y) / F(.62), 0, 1); f = np.exp(-(a / F(.62)) ** 2); b = step(2.2, 2.8, np.abs(a)); r = (np.interp(a, *hug).astype(F) + F(.013)) * step(.30, .0, u) + (F(.262) + .055 * u) * (1 - step(.30, .0, u)) + .05 * u * f + (.003 + .017 * u) * np.sin(7 * a + 1.3) * (1 - .6 * f); hem = .74 - .36 * f - .24 * b + .03 * np.sin(13 * a) + .035 * np.sin(5 * a + 2) + .018 * np.sin(29 * a)
        R = np.sqrt((x * F(.93)) ** 2 + ((z - F(.02)) * F(1.02)) ** 2); return np.maximum(np.abs(R - r) - F(.0078), np.maximum(hem - y, y - F(1.0))) * F(.8)
    cloth.add(Prim((-.38, .3, -.34), (.38, 1.02, .4), skirt), 'apron'); cloth.tint(box((0, .7, -.3), (.6, .5, .33)), 'rope')
    for q, yy in ((.0, 1.0), (.02, .975)): cloth.add(path([laid(t, yy + .010 * np.sin(3 * t + q * 90), .024) for t in np.linspace(0, 2 * np.pi, 28)], .0125), 'rope')
    def swing(P): u = step(.98, .55, P[:, 1]); l = step(-.12, .12, P[:, 0]); return {'Pelvis': 1 - u * .42, 'ThighL': u * .42 * l, 'ThighR': u * .42 * (1 - l)}
    cloth.weigh = swing
    # the lintel on its beam
    w = J['WeaponR']; at = lambda x, y, z=0: w + V(x, y, z); m = Piece('lintel', .0052, at(-.24, -.42, -.17), at(.26, .98, .17), 4300, 'WeaponR'); m.add(path([at(.004, -.38), at(-.004, .1), at(.0, .86)], [.031, .027, .034], flat=((0, 0, 1), .9)), 'wood')
    blk = less(less(box(at(.015, .72), (.205, .118, .118), euler(0, 0, 3), .012), ball(at(.225, .845, .1), .075)), ball(at(-.2, .60, -.11), .06)); m.add(blk, 'stone', k=.004)
    for x in (-.085, .10): m.add(less(box(at(x + .014, .72), (.019, .131, .131), euler(0, 0, 3), .006), box(at(x + .014, .72), (.03, .118, .118), euler(0, 0, 3), .004)), 'iron', k=.002); [m.add(ball(at(x + .014, .72 + yy, zz), .012), 'iron') for yy in (-.07, .07) for zz in (-.132, .132)]
    for i, x in enumerate((-.055, -.02, .015, .05)): m.cut(box(at(x, .72 + .01 * (i % 2), .121), (.005, .03, .012), euler(0, 0, 14 * (-1) ** i), .002)); m.cut(box(at(x + .012, .735, .121), (.013, .0045, .012), r=.002))  # what is left of the inscription
    for y in (-.3, -.24, -.18, .1, .15): m.add(ring(at(0, y), (.12, 1, 0), .031, .0075), 'rope')
    return [body, head, gear, cloth, m, *(mason(body, head, m, at) if CAPTAIN[0] else [])]


def mason(body, head, m, at):
    """Captain: the pair that broke out first. They carry their own gravestone on the back with the candles still lit, an iron cap nailed on and the lintel spiked."""
    ex = Piece('grave', .0060, (-.52, .95, -.74), (.52, 2.36, .46), 9500, 'Chest', blend=.01); R = euler(11, 0, -7); o = V(-.02, 1.52, body.fall(V(-.02, 1.52, -1.1), (0, 0, 1), 1.2)[2] - .058); q = lambda x, y, z=0.: o + R @ V(x, y, z)
    slab = union(box(q(0, -.05), (.255, .36, .052), R, .014), both(limb(q(0, .27, -.052), q(0, .27, .052), .255), box(q(0, .40), (.27, .20, .052), R, .010))); ex.add(less(less(slab, ball(q(.27, .42), .13)), ball(q(-.26, -.40), .10)), 'stone'); rim = less(box(q(0, .06, -.052), (.205, .36, .010), R, .01), box(q(0, .06, -.052), (.180, .335, .03), R, .01)); ex.cut(rim, .003)
    for i, (x, y) in enumerate(((-.10, .22), (.02, .24), (.12, .20), (-.06, .08), (.08, .06), (-.10, -.07), (.03, -.09))): ex.cut(box(q(x, y, -.054), (.006, .040, .013), R @ euler(0, 0, 12 * (-1) ** i), .002)).cut(box(q(x + .016, y + .02, -.054), (.018, .006, .013), R, .002))
    for x, h, r in ((-.165, .15, .026), (-.10, .10, .030), (-.03, .19, .024), (.055, .12, .029), (.10, .07, .026)):  # candles on the head of the stone
        b = q(x, float(.27 + np.sqrt(.255 ** 2 - x * x)) - .012, .004); ex.add(limb(b, b + V(0, h, 0), r, r * .82), 'wax', None, .008).add(limb(b + V(r * .7, h * .75, .0), b + V(r * 1.1, h * .15, .01), r * .30, r * .42), 'wax', None, .008).add(path([b + V(0, h, 0), b + V(0, h + .026, 0), b + V(.004, h + .066, 0)], [.0095, .0150, .0015]), 'flame')
    for a_ in (37, -37): ex.shell(body, .010, .015, both(box((0, 1.40, 0), (.034, .9, .7), euler(0, 0, a_)), box((0, 1.40, .04), (.34, .37, .48))), 'apron', 'Chest', .004)  # the straps it hangs from, crossed over the breast
    ex.shell(body, .010, .015, both(box((0, 1.20, 0), (.34, .030, .7), euler(3, 0, -4)), box((0, 1.20, 0), (.34, .3, .5))), 'apron', 'Spine', .004)
    for x, y in ((.0, 1.40), (.17, 1.63), (-.17, 1.63), (.14, 1.20), (-.14, 1.20)): b_ = ex.fall(V(x, y, .9), (0, 0, -1), 1.); ex.add(both(ring(b_, (0, 0, 1), .040, .0095), box(b_, (.06, .06, .05))), 'iron', None, .002).add(ball(b_, (.016, .016, .011)), 'iron')
    cap = both(ball(J['Head'] + V(0, .12, .02), (.2, .2, .22)), half((0, -1, .30), V(0, EL[1] + .062, .12))); head.shell(head, .003, .0105, cap, 'iron', 'Head', .004)
    for i in range(9): a = i / 9 * 2 * np.pi + .2; p = head.fall(V(np.sin(a) * .26, EL[1] + .078 - .036 * np.cos(a), .08 + np.cos(a) * .30), (-np.sin(a), 0, -np.cos(a)), .4); head.add(ball(p, .0105), 'iron', 'Head')
    for x, y, z in ((-.15, .845, .05), (-.02, .85, -.04), (.13, .83, .02), (-.215, .74, .03), (-.21, .66, -.04)): d = unit(V(x if abs(x) > .2 else 0, 0 if abs(x) > .2 else 1, 0)); m.add(path([at(x, y, z) - d * .03, at(x, y, z) + d * .02, at(x, y, z) + d * .085], [.020, .017, .0015]), 'iron')
    roll = Piece('roll', .0052, (-.36, 1.02, -.56), (.36, 1.42, -.05), 1500, 'Spine', blend=.02); z = float(body.fall(V(0, 1.21, -1.1), (0, 0, 1), 1.2)[2])  # the slab rests its foot on their rolled shroud
    roll.add(path([V(-.25, 1.20, z - .02), V(-.12, 1.21, z - .062), V(.10, 1.21, z - .064), V(.25, 1.19, z - .02)], [.060, .074, .072, .058], 8), 'rope'); [roll.add(ring(V(x, 1.21, z - .062), (1, .1 * x, 0), .077, .010), 'apron', None, .004) for x in (-.13, .02, .14)]
    return [ex, roll]