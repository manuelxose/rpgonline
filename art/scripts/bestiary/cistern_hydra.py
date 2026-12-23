"""Hidra de las cisternas (ASHES-MON-040, 2×3): three heads, no eyes. They grew apart so that at least one would always be under water."""
import matter as M
from coil import *

SP = [('Tail5', (.20, .10, -1.46), .020), ('Tail4', (.10, .17, -1.22), .070), ('Tail3', (.0, .25, -.96), .118), ('Tail2', (-.03, .32, -.70), .165), ('Tail1', (0, .38, -.46), .210), ('Pelvis', (0, .42, -.20), .245), ('Chest', (0, .47, .16), .270), ('Neck', (0, .62, .42), .205), ('Neck2', (0, .84, .56), .135), ('Neck3', (0, 1.02, .70), .108), ('Head', (0, 1.10, .86), .092)]
c_ = Coil(SP); SIDE = [(.15, .56, .34), (.36, .66, .56), (.52, .80, .74), (.56, .86, .92)]; s_ = Coil([('HeadL', (.0, .50, .16), .20), *[(b, p, r) for b, p, r in zip(('Side1L', 'Side2L', 'Side3L', 'Side4L'), SIDE, (.150, .112, .094, .082))]])
half_ = dict(Hip0=('Chest', (.24, .44, .22)), Knee0=('Hip0', (.52, .46, .14)), Foot0=('Knee0', (.60, .11, .28)), Hip1=('Pelvis', (.22, .40, -.30)), Knee1=('Hip1', (.50, .44, -.24)), Foot1=('Knee1', (.58, .11, -.46)), **{f'Side{i + 1}': (f'Side{i}' if i else 'Chest', p) for i, p in enumerate(SIDE)})
P_ = {b: p for b, p, _ in SP}; par = dict(Pelvis='Root', Chest='Pelvis', Neck='Chest', Neck2='Neck', Neck3='Neck2', Head='Neck3', Tail1='Pelvis', **{f'Tail{i}': f'Tail{i - 1}' for i in range(2, 6)})
BONES = {'Root': (None, (0, 0, 0)), **{b: (par[b], P_[b]) for b in ('Pelvis', 'Chest', 'Neck', 'Neck2', 'Neck3', 'Head', 'Tail1', 'Tail2', 'Tail3', 'Tail4', 'Tail5')}, 'Jaw': ('Head', (0, 1.065, .87)), 'WeaponR': ('Head', (0, 1.05, 1.16)), 'WeaponL': ('Head', (0, 1.05, 1.16))}
for s, m in (('L', 1), ('R', -1)): BONES.update({n + s: (p + s if p in half_ else p, (a[0] * m, a[1] + (.06 if m < 0 and n[:4] == 'Side' and n[4] > '1' else 0), a[2] - (.05 if m < 0 and n[:4] == 'Side' and n[4] > '1' else 0))) for n, (p, a) in half_.items()})
JP = {k: V(*a) for k, (_, a) in BONES.items()}; PLAN = 'beast'; NECK = ['Neck', 'Neck2', 'Neck3']; TAIL = [f'Tail{i}' for i in range(1, 6)]; LASH = [[f'Side{i}{s}' for i in range(1, 5)] for s in 'LR']; LEGS = [('Hip0L', 'Knee0L', 'Foot0L', 0), ('Hip0R', 'Knee0R', 'Foot0R', .5), ('Hip1L', 'Knee1L', 'Foot1L', .55), ('Hip1R', 'Knee1R', 'Foot1R', .05)]
STYLE = dict(lash=.3, step=1.7, lunge=.40, rear=14, sway=1.2, jaw=26, neck=0, lie=.25, roll=24, hop=False, lift=.12); FACE = (.92, 1.35); TURN = 24; POSTER = ('roar', .55, -30, 4)
wet = M.slime((.075, .095, .105), (.34, .39, .38), (.05, .075, .07), .55); low = M.flesh((.52, .48, .42), (.34, .20, .18), (.72, .69, .60), .7)
def hide(s): u, b = c_.near(s.P); b = b * step(.95, .75, s.P[:, 1] + .0 * u); a, l = wet.paint(s), low.paint(s); sp = step(.30, .22, cells(s.P, .085, 3)[0]) * (1 - b); r = lambda x: np.broadcast_to(np.asarray(x, F), len(s.P)); return M.mix(M.mix(a[0], M.C(.50, .42, .24), .55 * sp), l[0], b), np.clip(r(a[1]), .30, .46) * (1 - b) + r(l[1]) * b * .7, 0
clay = M.stone((.36, .17, .105), (.70, .42, .28)); gl = lambda P: step(-.05, .35, noise(P, (.09, .05, .09), 6))
def pot(s): a = clay.paint(s); g = gl(s.P) * (1 - step(.3, .8, s.edge)); return M.mix(a[0], M.C(.12, .27, .29), .85 * g), a[1] * (1 - g) + .15 * g, 0  # sherds of glazed jars
MATS = dict(hide=M.Matter(hide, wet.relief, wet.micro), pale=low, gum=M.flesh((.46, .18, .18), (.32, .07, .08), (.62, .34, .32)), tongue=M.flesh((.54, .24, .24), (.38, .10, .11), (.70, .42, .40), .4), tooth=M.bone((.80, .76, .62), (.34, .26, .18), 0), gill=M.flesh((.30, .085, .080), (.20, .03, .035), (.52, .22, .18), .6), pot=M.Matter(pot, lambda P: .4 * clay.relief(P), clay.micro), claw=M.horn((.05, .05, .05), (.36, .33, .28)))


def pieces():
    rng = np.random.default_rng(40); m5 = ('hide', 'pale', 'gum', 'tongue', 'tooth', 'gill'); body = Piece('body', .0088, (-.80, -.02, -1.60), (.80, 1.02, .78), 24000, blend=.07); c_.skin(body, 'hide', 60, .03, None, 0, .86)
    body.add(ball((0, .38, .06), (.255, .20, .36)), 'hide', 'Chest', .08).add(ball((0, .36, -.26), (.225, .18, .30)), 'hide', 'Pelvis', .08)
    for m, s in ((1, 'L'), (-1, 'R')):
        q = [JP[f'Side{i}{s}'] for i in (1, 2, 3, 4)]; body.add(limb(X(.05 * m, .50, .18), q[0], .19, .148), 'hide', 'Chest', .07).add(limb(q[0], q[1], .146, .108), 'hide', f'Side1{s}', .03).add(limb(q[1], q[1] * .3 + q[2] * .7, .108, .094), 'hide', f'Side2{s}', .03)
    for i in range(2):
        h, n, f = (JP[f'{k}{i}L'] for k in ('Hip', 'Knee', 'Foot')); hb, nb, fb = f'Hip{i}L', f'Knee{i}L', f'Foot{i}L'; body.pair(path([h * (.5, 1, 1), h * .5 + n * .5 + X(0, .04, 0), n], [.135, .105, .076]), 'hide', hb, .06).pair(ball(n, .082), 'hide', nb, .02).pair(path([n, n * .5 + f * .5 + X(.02, 0, 0), f], [.078, .070, .052]), 'hide', nb, .02); g = X(f[0], .032, f[2] + .03); body.pair(limb(f, g, .052, .060), 'hide', fb, .02); tips = []
        for t in (-1.0, -.35, .3, .95): d = unit(X(np.sin(t) + .35, 0, np.cos(t))); e = g + d * .215 - X(0, .012, 0); body.pair(path([g, g + d * .12 + X(0, .020, 0), e], [.036, .026, .018]), 'hide', fb, .014).pair(path([e - d * .01, e + d * .032 + X(0, .006, 0), e + d * .062 - X(0, .012, 0)], [.0145, .0110, .0016]), 'claw', fb, .003); tips.append(e)
        for a, b in zip(tips, tips[1:]): body.pair(tri(g, a * .85 + g * .15, b * .85 + g * .15, .012), 'pale', fb, .006)
    bare = body.d.copy(); n = 34
    for i in range(n):  # potsherds along the back, tallest over the shoulders
        u = .10 + .66 * i / (n - 1); p = body.fall(c_.at(u) + c_.up(u) * .42, -c_.up(u), .7, bare); t = c_.way(u); h = .050 + .115 * np.exp(-((u - .62) / .20) ** 2) * (1 if i % 2 else .7); w = .036 + .030 * np.exp(-((u - .6) / .25) ** 2); sd = X(.028 * (-1) ** i * (.4 + w * 8), 0, 0); U = unit(c_.up(u) + X(.35 * (-1) ** i, 0, 0) - t * .45); body.add(plate([(-w, -.03), (-w * 1.05, h * .5), (-w * .3, h), (w * .55, h * .82), (w, -.03)], p + sd * .6, t, U, .011, .35, .02), 'pot', c_.bone(u), .008)
    for i in range(9): u = .30 + .045 * i; t = c_.way(u); body.add(ring(c_.at(u) - X(0, .02, 0), t, c_.r(u) * .97, .012, 2.), 'hide', c_.bone(u), .03)  # folds
    body.cut(half((0, 1, 0), (0, 0, 0)))
    heads = Piece('heads', .0056, (-.98, .56, .50), (.98, 1.44, 1.24), 27000, blend=.02); heads.add(limb(JP['Neck2'] * .7 + JP['Neck3'] * .3, JP['Neck3'], .124, .108), 'hide', 'Neck2', .02).add(limb(JP['Neck3'], JP['Head'], .108, .096), 'hide', 'Neck3', .02); salamander(heads, JP['Head'], euler(12), 1.22, m5, 'Head', 'Jaw', 18, 3, 1, 'pot')
    for m, s, yaw, pit, g in ((1, 'L', 24, 6, 30), (-1, 'R', -20, -8, 10)):
        q = [JP[f'Side{i}{s}'] for i in (1, 2, 3, 4)]; heads.add(limb(q[1] * .5 + q[2] * .5, q[2], .096, .092), 'hide', f'Side2{s}', .02).add(limb(q[2], q[3], .092, .084), 'hide', f'Side3{s}', .02); salamander(heads, q[3], euler(pit, yaw), 1.04, m5, f'Side4{s}', None, g, 3, 2 + m, 'pot')
    return [body, heads]
