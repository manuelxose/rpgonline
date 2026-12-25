"""Sabueso de Escoria (El Pacto del Crisol): what overflowed the mould. They were cast to smell hot glass, and in the morning someone has to prise them off the floor."""
import copy
import matter as M
from quad import *
from kiln import *

q = Quad(.66, .72, .118, neck=[(.62, .40), (.66, .52)], head=(.665, .640), nr=(.105, .088, .074), jaw=(-.045, .02), bite=(-.05, .20), tail=[(.60, -.42), (.60, -.55), (.65, -.67), (.72, -.77)], tr=(.030, .022, .016, .010))
BONES, LEGS, NECK, TAIL, JP = q.BONES, q.LEGS, q.NECK, q.TAIL, q.JP; PLAN = 'beast'; STYLE = dict(step=.66, lunge=.40, rear=14, sway=1.1, jaw=30, neck=4, lie=.15, roll=80, lift=.10); FACE = (None, .52); TURN = 32; POSTER = ('melee', .44, -36, 1); EYE = (.046, .022, .062, .0120)
belly = lambda P: np.clip(1.0 - np.abs(P[:, 2] - .04) / .46, 0, 1) * step(.24, .42, P[:, 1])
def throat(s):
    """The inside of the mouth: soot at the lips, and the fire a long way down."""
    t = step(.115, .030, (s.P - JP['Head'])[:, 2] + .006 * noise(s.P, .012, 5)); c = M.ramp(t, (0, (.030, .018, .015)), (.45, (.34, .055, .012)), (1, (1., .46, .09))); return c, .8, 0, c * (.05 + 1.05 * t)[:, None]
MATS = dict(hide=M.slag((.060, .050, .048), (.23, .205, .19), (1., .36, .05), .060, .50, belly), leg=sooty(M.iron(.34, (.135, .130, .135), 1.2), .30, .15), fine=M.slag((.050, .042, .040), (.20, .18, .17), (1., .36, .05), .045, .55, belly), plate=glaze((.40, .35, .28), (.72, .66, .55), size=.050, seed=4, soot=.9, heat=lambda P: .75 * belly(P)), nose=M.flat((.030, .026, .026), .4), gum=M.Matter(throat), tongue=M.Matter(throat), tooth=glaze((.62, .56, .46), (.88, .82, .70), size=.03, soot=.6), claw=M.iron(.2, (.24, .235, .24)), eye=M.glow((1., .62, .20), 1.2), iron=M.iron(.3, (.16, .155, .16), 1.), copper=M.metal((.42, .215, .115), (.86, .52, .32), (.07, .11, .085), .38), fire=M.glow((1., .46, .10), 1.1), maw=M.Matter(throat), void=M.flat((.012, .010, .010), .95))


def pieces():
    rng = np.random.default_rng(23); body = Piece('cuerpo', .0054, (-.30, -.02, -.92), (.30, .98, .74), 17000, blend=.05)
    q.trunk(body, 'hide', (.125, .165, .235), (.108, .135, .165), (.080, .100, .185), drop=.015, k=.07); q.limbs(body, 'leg', ((.070, .042, .034), (.084, .044, .031)), toe=.92, k=.045)
    for i, l in enumerate('LR'):  # a pin through every joint, so that the legs read as legs
        for n, r in (('Knee0', .046), ('Knee1', .050), ('Foot0', .037), ('Foot1', .035)): p = JP[n + l]; body.add(disc(p - X(r * 1.05, 0, 0), p + X(r * 1.05, 0, 0), r * .72), 'copper', n + l, .003)
    body.cut(half((0, 1, 0), (0, 0, 0)))
    # shells of fired slip across the back, each one over the next, and iron between
    pl = Piece('placas', .0042, (-.30, .28, -.62), (.30, .98, .60), 15000, blend=.004); n = 8
    for i in range(n):
        u = i / (n - 1); z = .335 - .73 * u; low = .565 - .075 * np.sin(np.pi * min(u * 1.25, 1)) + (.02 if i % 2 else 0); bone = 'Chest' if z > .02 else 'Pelvis'; reg = both(box((0, .62, z), (.26, .34, .058), euler(-16 + 10 * u), .004), half((0, -1, 0), (0, low, 0))); pl.shell(body, .012 + .008 * (i % 2), .0125, reg, 'plate' if i not in (2, 5) else 'iron', bone, .003)
        top = pl.fall((0, 1.2, z), (0, -1, 0), 1.); pl.add(gem(top - X(0, .004, 0), unit(X(0, 1, -.75)), .026, .056 - .014 * abs(u - .3), .03, 4, .3, i), 'plate' if i % 2 else 'iron', bone, .005)
        for s in (1, -1): p = pl.fall((.5 * s, low + .022, z), (-s, 0, 0), .5); pl.add(ball(p, .0078), 'copper', bone, .001)
    for s, l in ((1, 'L'), (-1, 'R')):  # shoulder and haunch
        for nme, r, dy, dz, m in (('Hip0', (.044, .112, .092), -.035, .012, 'plate'), ('Hip1', (.046, .118, .108), -.030, .016, 'plate')):
            c = JP[nme + l] + X(.040 * s, dy, dz); R = euler(14 if nme == 'Hip0' else -18, 0, -7 * s); plated(pl, c, r, R, m, nme + l, half((-s, 0, 0), c + X(.006 * s, 0, 0)), .011, .003); [pl.add(ball(c + R @ X(.036 * s, y, zz), .0085), 'copper', nme + l, .001) for y, zz in ((.055, .03), (.055, -.03), (-.06, 0))]
        for i in range(3): z = .13 - .125 * i; p = body.fall((.5 * s, .475, z), (-s, 0, 0), .5); funnel(pl, p, X(s, .25, -.75), .050, .0165, 'copper', 'Chest' if z > .02 else 'Pelvis', 'fire')
    # a collar with the number of its mould
    c = JP['Neck'] + X(0, .010, .035); n_ = unit(X(0, .28, 1)); pl.add(ring(c, n_, .114, .015, 1.7), 'iron', 'Neck').add(ring(c + n_ * .060, unit(X(0, .20, 1)), .101, .0095, 1.5), 'copper', 'Neck').add(plate([(-.026, .022), (.026, .022), (.020, -.026), (0, -.036), (-.020, -.026)], c + X(0, -.135, .030), (1, 0, 0), (0, 1, .1), .009, .3), 'copper', 'Neck', .002)
    # the head: a skull of slag in a cracked mask, two vents where there should be ears
    hd = Piece('cabeza', .0034, JP['Head'] + X(-.15, -.20, -.13), JP['Head'] + X(.15, .24, .29), 12500, blend=.018); q.skull(hd, (.074, .072, .092), (.138, .056, .050, .044, -.022), EYE, 4, 21, .62, 6, nostril=.0085, brow=1.1); Y = q.Y
    mk = both(both(box(Y(0, .040, .055), (.12, .095, .150), None, .003), half((0, -1, -.30), Y(0, .020, .05))), less(box(Y(0, 0, 0), (.3, .3, .4)), union(*[ball(Y(EYE[0] * s, EYE[1], EYE[2] + .01), (.0300, .0235, .04)) for s in (1, -1)]))); bare = copy.copy(hd); bare.d, bare.m = hd.d.copy(), hd.m.copy(); hd.shell(bare, .005, .0105, mk, 'plate', 'Head', .002)
    hd.add(path([Y(0, .070, -.02), Y(0, .068, .055), Y(0, .026, .130), Y(0, .012, .180)], [.007, .0095, .0085, .005], 6), 'iron', 'Head', .004); hd.cut(path([Y(.052, .10, -.03), Y(.030, .070, .040), Y(.036, .045, .075)], [.0036, .0026, .0010], 5), .001, 'void')
    for s in (1, -1): funnel(hd, Y(.050 * s, .055, -.040), X(.42 * s, .72, -.75), .078, .0155, 'iron', 'Head', 'fire', 1.25); rivets(hd, [Y(.058 * s, .046, .015), Y(.040 * s, .034, .112)], .0062, 'copper', 'Head')
    hd.add(ball(Y(0, -.050, .020), (.024, .016, .032)), 'maw', 'Head')
    return [body, pl, hd]
