"""Mastín de la caldera (ASHES-MON-014, 1×2): bred to sleep against the boiler. The slag that dripped on its back never came off; it grew under it."""
import matter as M
from quad import *

q = Quad(.80, .84, .150, neck=[(.83, .50), (.88, .64)], head=(.90, .77), nr=(.150, .130, .112), jaw=(-.055, .02), bite=(-.06, .22), tail=[(.73, -.48), (.66, -.62), (.56, -.76), (.48, -.86)], tr=(.036, .027, .019, .010))
BONES, LEGS, NECK, TAIL, JP = q.BONES, q.LEGS, q.NECK, q.TAIL, q.JP; PLAN = 'beast'; STYLE = dict(step=.84, lunge=.34, rear=22, sway=1., jaw=30, neck=6, lie=.20, roll=80, lift=.11); FACE = (None, .62); TURN = 30; POSTER = ('roar', .55, -34, 2); EYE = (.058, .030, .072, .0145)
ember = lambda P: np.clip(1.1 - np.abs(P[:, 2] - .10) / .75, 0, 1) * step(.62, .92, P[:, 1])
coat = M.fur((.070, .060, .058), (.30, .265, .245), (.006, .008, .045)); ash = M.fur((.27, .255, .245), (.56, .53, .50), (.006, .03, .006))
def hide(s):
    """Soot-black above; the legs, dipped in ash, grow pale towards the paws."""
    a, b = coat.paint(s), ash.paint(s); t = step(.50, .22, s.P[:, 1] + .05 * noise(s.P, .09, 3)); h = np.clip(ember(s.P) * step(.35, .0, np.abs(noise(s.P + .02 * noise(s.P, .07)[:, None], (.07, .10, .12), 6))) - .55, 0, 1) * 1.6 * step(.2, .6, s.cav + .25); return M.mix(M.mix(a[0], b[0], t), M.C(.9, .28, .05), .5 * h), a[1], 0., (h * .55)[:, None] * M.C(1., .30, .05)
MATS = dict(hide=shag(M.Matter(hide, coat.relief, coat.micro), .020, .07, .0035, 30), fine=M.fur((.060, .052, .050), (.27, .235, .215), (.004, .004, .022)), plate=M.slag((.075, .066, .066), (.34, .31, .30), (1., .36, .06), .085, 1.1, lambda P: .10 + .75 * step(.15, -.25, noise(P, .16, 4))), nose=M.flat((.030, .026, .028), .32), void=M.flat((.02, .012, .012), .7), gum=M.flesh((.26, .085, .075), (.20, .04, .04), (.42, .20, .17)), tongue=M.flesh((.40, .15, .13), (.28, .06, .06), (.58, .30, .26), .4), tooth=M.bone((.78, .70, .54), (.28, .18, .10), 0), claw=M.horn((.05, .045, .045), (.36, .32, .28)), eye=M.eye(q.eyes(EYE[:3], EYE[3], 8), (.95, .45, .08), (.30, .20, .14), (0, -.05, 1), .62, .3, .55), iron=M.iron(.6, (.20, .19, .19)), fire=M.glow((1., .42, .08), 1.))


def pieces():
    rng = np.random.default_rng(14); body = Piece('body', .0062, (-.36, -.02, -.84), (.36, 1.16, .74), 20000, blend=.06)
    q.trunk(body, 'hide', (.178, .215, .290), (.150, .175, .205), (.142, .160, .24), k=.08, hump=.10); q.limbs(body, 'hide', ((.098, .058, .047), (.116, .062, .044)), toe=1.12, k=.055)
    body.pair(ball((.075, .62, .50), (.085, .110, .085)), 'hide', 'Chest', .05).add(path([(0, .80, .60), (0, .66, .56), (0, .54, .42)], [.055, .050, .030]), 'hide', 'Chest', .05)  # brisket and dewlap
    bare = body.d.copy(); line = curve([(.99, .52), (1.02, .34), (.965, .10), (.94, -.16), (.93, -.36), (.83, -.50)], 8); bone = lambda z: 'Neck' if z > .50 else 'Chest' if z > .02 else 'Pelvis' if z > -.48 else 'Tail1'
    for row, (x, n, w) in enumerate(((0, 9, .078), (.095, 8, .070), (-.095, 8, .070), (.165, 6, .052), (-.165, 6, .052))):  # slag scales lie over the back like tiles
        for i in range(n):
            u = (i + .5 * (row > 0) + .3) / (n + .2) * (1 if row < 3 else .8) + (.06 if row > 2 else 0); p = X(x * (1 - .3 * u), *[np.interp(u, np.linspace(0, 1, len(line)), line[:, a]) for a in (0, 1)]); p = body.fall(p + X(0, .2, 0), (0, -1, 0), .8, bare); now, body.d = body.d, bare; g = body.grad(p[None].astype(F))[0][0]; body.d = now
            s = w * rng.uniform(.85, 1.15); up = unit(g * .82 + X(0, .1, .55)); body.add(gem(p + g * s * .10, up, s, s * .42, s * .5, 5 + i % 3, .35, rng.uniform(0, 3)), 'plate', bone(p[2]), .008)
            if row == 0 and i < 8: body.add(gem(p + g * s * .30, unit(g + X(0, 0, -.8)), s * .40, s * (1.15 - .07 * i), s * .3, 5, .3, i), 'plate', bone(p[2]), .006)
    q.locks(body, 'hide', [(-.09, .72, .66), (-.05, .60, .60), (0, .52, .50), (.05, .60, .60), (.09, .72, .66)], (0, -.6, 1), .045, .020, 30, 'Neck', lay=(0, -1, .1), snap=body, rows=2, wide=.02)
    c = JP['Neck'] + X(0, .01, .06); n_ = unit(X(0, .35, 1)); body.add(ring(c, n_, .152, .014, 1.6), 'iron', 'Neck')
    for i in range(10): a = i / 10 * 2 * np.pi; d = X(np.cos(a), np.sin(a) * n_[2], -np.sin(a) * n_[1]); body.add(limb(c + d * .155, c + d * .205, .013, .001), 'iron', 'Neck', .003)
    body.cut(half((0, 1, 0), (0, 0, 0)))
    head = Piece('head', .0036, JP['Head'] + X(-.17, -.24, -.12), JP['Head'] + X(.17, .24, .32), 11000, blend=.022); q.skull(head, (.098, .092, .108), (.150, .068, .066, .056, -.030), EYE, 8, 12, 1.25, 7, nostril=.010, brow=1.15)
    Y, Z = q.Y, q.Z; head.pair(path([Y(.046, -.020, .150), Y(.060, -.060, .130), Y(.058, -.090, .095), Y(.066, -.060, .04)], [.018, .022, .018, .015]), 'fine', 'Head', .014)  # flews
    for i in range(3): head.pair(path([Y(.010, .050 - .012 * i, .098 + .020 * i), Y(.034, .054 - .012 * i, .088 + .018 * i)], [.0075, .005]), 'fine', 'Head', .008)
    q.ear(head, (.066, .066, -.035), (.75, .35, -.55), .085, .046, 'fine'); head.cut(ball(Y(-.125, .118, -.090), .026), .006)
    head.add(ball(Y(0, -.062, .015), (.030, .018, .032)), 'fire', 'Head')
    for i in range(7): a = (i - 3) * .3; p = head.snap((Y(np.sin(a) * .07, .10, -.02 - .02 * (i % 2)))[None].astype(F), 30)[0]; head.add(gem(p, unit(X(np.sin(a), 1, -.6)), .026, .030, .02, 5, .35, i), 'plate', 'Head', .006)
    return [body, head]
