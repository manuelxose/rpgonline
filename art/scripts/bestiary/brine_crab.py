"""Crustáceo de la salmuera (ASHES-MON-003, 2×2): the canal dried and it did not leave. The salt built it a better house than the sea ever had."""
import matter as M
from bug import *

HIPS = [((.30, .40, .17), (.66, .58, .44), (.84, .10, .58)), ((.35, .40, .03), (.78, .60, .10), (.98, .10, .15)), ((.34, .40, -.11), (.76, .60, -.24), (.96, .10, -.34)), ((.28, .40, -.24), (.60, .58, -.52), (.74, .10, -.76))]
base = dict(Root=(None, (0, 0, 0)), Pelvis=('Root', (0, .46, -.06)), Chest=('Pelvis', (0, .46, .02)), Neck=('Chest', (0, .46, .30)), Head=('Neck', (0, .47, .36)), Jaw=('Head', (0, .43, .40)), WeaponR=('Head', (0, .40, .62)), WeaponL=('Head', (0, .40, .62)))
for a, s in ((1, 'L'), (-1, 'R')): base.update({f'Claw1{s}': ('Chest', (.27 * a, .44, .28)), f'Claw2{s}': (f'Claw1{s}', (.56 * a, .50, .44)), f'Claw3{s}': (f'Claw2{s}', (.52 * a, .42, .70)), f'Claw4{s}': (f'Claw3{s}', (.45 * a, .40, .82))})
BONES, LEGS, JP = stand(base, HIPS); PLAN = 'beast'; TAIL = []; LASH = [[f'Claw{i}{s}' for i in (1, 2, 3, 4)] for s in 'LR']; STYLE = dict(step=1.3, lunge=.36, rear=12, sway=.8, jaw=20, lie=.24, roll=172, hop=False, lift=.12); FACE = (.52, .98); TURN = 20; POSTER = ('roar', .55, -30, 8)
shell = M.chitin((.42, .33, .29), (.80, .73, .65), .8, .55); crust = lambda P: step(.06, .5, fbm(P, .12, 4, 4)) * step(.36, .62, P[:, 1])
def pale(s): a = shell.paint(s); k = crust(s.P) * step(-.2, .5, s.N[:, 1]); w = step(.45, .1, s.P[:, 1]) * .35; return M.mix(M.mix(a[0], M.C(.40, .17, .12), w), M.C(.86, .85, .82) * (1 - .15 * noise(s.P, .008, 2))[:, None], .85 * k), a[1] + .25 * k, 0
MATS = dict(shell=M.Matter(pale, lambda P: (shell.relief(P) if shell.relief else 0) + .004 * crust(P) * (noise(P, .012, 5) + .6), shell.micro), joint=M.flesh((.52, .34, .28), (.40, .16, .13), (.70, .54, .46), .5), salt=M.crystal((.60, .60, .60), (.97, .97, .95), (.05, .055, .06), .5), claw=M.horn((.16, .09, .07), (.66, .50, .38)), tooth=M.bone((.86, .82, .74), (.46, .36, .28), 0), eye=M.flat((.010, .012, .016), .08), weed=M.fur((.07, .12, .07), (.26, .36, .18), (.005, .03, .005)), void=M.flat((.05, .03, .028), .6))


def pieces():
    rng = np.random.default_rng(3); legs = Piece('legs', .0070, (-1.08, -.01, -.90), (1.08, .78, .74), 15000, blend=.015)
    for i in range(4): leg(legs, JP, i, (.058, .046, .030), 'shell', 'joint', 'claw', .10, .03, 7, 3, .006, .035)
    body = Piece('body', .0068, (-.62, .20, -.52), (.62, 1.06, .56), 17000, blend=.02)
    body.add(ball((0, .50, -.02), (.46, .175, .36), euler(-4)), 'shell', 'Chest').add(ball((0, .40, -.02), (.38, .12, .30)), 'joint', 'Chest', .02).add(both(less(ball((0, .50, -.02), (.50, .19, .395), euler(-4)), ball((0, .50, -.02), (.455, .165, .355), euler(-4))), half((0, -1, 0), (0, .485, 0))), 'shell', 'Chest', .012)
    for a in np.linspace(-1.25, 1.25, 13):  # rim of teeth
        if abs(a) > .22: p = X(np.sin(a) * .485, .505, -.02 + np.cos(a) * .385); d = X(np.sin(a), .15, np.cos(a)); body.add(path([p - d * .02, p + d * .045 + X(0, .01, .0), p + d * .075 + X(0, .018, .02)], [.030, .018, .002], 5, ((0, 1, 0), .7)), 'shell', 'Chest', .008)
    for m in (1, -1): body.add(ball((.17 * m, .60, .02), (.15, .075, .17)), 'shell', 'Chest', .05); body.cut(path([(.05 * m, .72, .20), (.065 * m, .75, .0), (.12 * m, .74, -.14)], [.004, .010, .005]), .02)
    body.cut(path([(-.30, .62, .17), (-.12, .69, .09), (.12, .69, .09), (.30, .62, .17)], [.004, .010, .010, .004]), .02)
    for i in range(6): body.add(ball((0, .375 - .012 * i, .20 - .085 * i), (.155 - .012 * i, .040, .050)), 'joint', 'Chest', .006)
    # its house of salt: squared crystals grown out of a crust
    bare = body.d.copy()
    for i in range(54):
        a = rng.uniform(0, 2 * np.pi); r = rng.random() ** .7; c = X(np.sin(a) * .36 * r, .95, -.08 + np.cos(a) * .27 * r); p = body.fall(c, (0, -1, 0), .8, bare); big = (1.25 - r) * rng.uniform(.7, 1.25); d = unit(X(np.sin(a) * r * .9, 1, np.cos(a) * r * .8 - .1) + rng.normal(size=3) * .16); h = .10 * big + .02; w = .030 * big + .012; u = unit(np.cross(d, (0, .3, 1))); R = np.stack([u, d, np.cross(u, d)], 1) @ rot((0, 1, 0), rng.uniform(0, 90)); body.add(box(p + d * h * .30, (w, h, w * rng.uniform(.7, 1.1)), R, .003), 'salt', 'Chest', .003)
    # mouthparts and eyes on their stalks
    for m in (1, -1):
        body.add(path([(.075 * m, .52, .30), (.10 * m, .585, .37), (.105 * m, .635, .385)], [.026, .018, .020]), 'joint', 'Head', .008).add(ball((.106 * m, .650, .388), .029), 'eye', 'Head').cut(ball((.09 * m, .53, .36), (.045, .03, .03)), .01)
        for j, (x, L) in enumerate(((.045, .23), (.030, .13))): p = X(x * m, .51, .345); body.add(path([p, p + X(.03 * m, .05, L * .5), p + X((.10 + .05 * j) * m, .02 + .06 * j, L)], [.0095, .0065, .0040]), 'shell', 'Head', .004)
        body.add(path([(.085 * m, .44, .30), (.095 * m, .425, .385), (.045 * m, .345, .405), (.040 * m, .305, .385)], [.036, .034, .028, .010]), 'shell', 'Jaw', .008).add(path([(.03 * m, .44, .32), (.032 * m, .41, .392), (.014 * m, .33, .385)], [.026, .026, .010]), 'tooth', 'Jaw', .004)
        for j in range(5): p = X((.030 + .012 * j) * m, .335 + .012 * j, .395); body.add(limb(p, p + X(.004 * m, -.05, .012), .0040, .0012), 'weed', 'Jaw')
    for i in range(34):
        a = rng.uniform(-np.pi, np.pi); p = X(np.sin(a) * .47, .475, -.02 + np.cos(a) * .36); L = rng.uniform(.10, .24) * (.55 if abs(a) < .6 else 1); body.add(path([p, p + X(np.sin(a) * .03, -L * .5, np.cos(a) * .03), p + X(np.sin(a) * .02 + rng.uniform(-.02, .02), -L, np.cos(a) * .02)], [.0095, .0085, .0030], 4), 'weed', 'Chest', .003)
    arms = Piece('arms', .0066, (-.98, .12, .16), (.98, .86, 1.34), 17000, blend=.02)
    for m, s, w, L in ((1, 'L', .150, .52), (-1, 'R', .076, .56)):  # a crusher and a pair of shears
        a, b, c, d = (JP[f'Claw{i}{s}'] for i in (1, 2, 3, 4)); g = .75 if m > 0 else .62; arms.add(ball(a, .070 * g * 1.3), 'joint', f'Claw1{s}').add(path([a, (a + b) / 2 + X(0, .05, 0), b], [.075 * g, .098 * g, .080 * g]), 'shell', f'Claw1{s}', .006).add(ball(b, .082 * g), 'joint', f'Claw2{s}', .004).add(path([b, (b + c) / 2 + X(.05 * m, .03, 0), c], [.078 * g, .110 * g, .082 * g]), 'shell', f'Claw2{s}', .006).add(ball(c, .080 * g), 'joint', f'Claw3{s}', .004)
        for j in range(4): p = arms.fall(b * (1 - j / 4) + c * j / 4 + X(.25 * m, .02, .02), (-m, 0, 0)); arms.add(path([p - X(.01 * m, 0, 0), p + X(.045 * m, .025, .02)], [.020 * g, .002]), 'shell', f'Claw2{s}', .008)
        pincer(arms, c, X(-.26 * m, -.05, 1), X(-m, .10, 0), L, w, 'shell', 'tooth', f'Claw3{s}', f'Claw4{s}', .62 if m > 0 else .85, .02, 6 if m > 0 else 10)
        for j in range(12 if m > 0 else 6): p = arms.fall(c + X(rng.uniform(-.1, .02) * m, .35, rng.uniform(.04, .26)), (0, -1, 0)); n = arms.grad(p[None].astype(F))[0][0]; arms.add(box(p + n * .008, (.014, .026, .014), euler(rng.uniform(-20, 20), rng.uniform(0, 90), rng.uniform(-20, 20)), .003), 'salt', f'Claw3{s}', .003) if j % 2 else arms.add(ball(p, (.020, .014, .020)), 'shell', f'Claw3{s}', .010)
    return [legs, body, arms]
