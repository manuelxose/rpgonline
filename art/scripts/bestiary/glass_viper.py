"""Víbora de vitrales (ASHES-MON-017, 1×2): when the temple burned the windows ran like honey. One of them did not stop running."""
import matter as M
from coil import *

SP = [('Tail5', (.06, .022, -1.02), .010), ('Tail4', (-.13, .045, -.84), .034), ('Tail3', (-.17, .062, -.58), .054), ('Tail2', (.08, .078, -.38), .070), ('Tail1', (.21, .088, -.14), .080), ('Pelvis', (.10, .094, .08), .084), ('Chest', (-.05, .130, .22), .084), ('Neck', (-.06, .280, .28), .078), ('Neck2', (0, .450, .24), .072), ('Neck3', (0, .610, .28), .062), ('Head', (0, .700, .38), .050)]
c_ = Coil(SP); P_ = {b: p for b, p, _ in SP}; par = dict(Pelvis='Root', Chest='Pelvis', Neck='Chest', Neck2='Neck', Neck3='Neck2', Head='Neck3', Tail1='Pelvis', **{f'Tail{i}': f'Tail{i - 1}' for i in range(2, 6)})
BONES = {'Root': (None, (0, 0, 0)), **{b: (par[b], P_[b]) for b in ('Pelvis', 'Chest', 'Neck', 'Neck2', 'Neck3', 'Head', 'Tail1', 'Tail2', 'Tail3', 'Tail4', 'Tail5')}, 'Jaw': ('Head', (0, .682, .400)), 'WeaponR': ('Head', (0, .680, .60)), 'WeaponL': ('Head', (0, .680, .60))}
PLAN = 'beast'; LEGS = []; NECK = ['Neck', 'Neck2', 'Neck3']; TAIL = [f'Tail{i}' for i in range(1, 6)]; STYLE = dict(step=1.0, lunge=.34, rear=16, sway=2.6, jaw=36, neck=0, lie=.075, roll=40, hop=False); FACE = (None, .48); TURN = 32; POSTER = ('roar', .55, -34, 5)
def pane(a, b, glow=.25):
    """Old window glass: painted on one side, alive when the light is behind."""
    def paint(s): n = noise(s.P, (.03, .012, .03), 4); k = np.clip(.35 + .35 * n + .55 * s.edge, 0, 1); d = np.clip(step(-.05, .55, fbm(s.P, .06, 4, 9)) + 1.2 * s.cav, 0, 1); c = cells(s.P + .004 * noise(s.P, .02)[:, None], .052, 8)[1]; rgb = M.mix(M.mix(M.mix(M.C(*a), M.C(*b), k), M.C(.045, .040, .038), .72 * d), M.C(.62, .66, .64), .45 * step(.030, .008, c) * (1 - d)); return rgb, .13 + .35 * d, 0., rgb * (glow * (1 - .8 * d))[:, None]
    return M.Matter(paint, lambda P: .0008 * noise(P, .02, 3))
MATS = dict(red=pane((.17, .025, .025), (.42, .12, .085)), amber=pane((.22, .12, .03), (.58, .39, .15)), green=pane((.035, .10, .07), (.16, .31, .22)), blue=pane((.030, .060, .12), (.15, .245, .36)), milk=pane((.24, .235, .21), (.56, .55, .49), .10), lead=M.metal((.17, .17, .18), (.50, .50, .50), (.05, .05, .05), .5), lamp=M.glow((1., .60, .16), 1.), gum=M.flesh((.30, .06, .06), (.18, .02, .03), (.46, .16, .14)), fang=M.crystal((.70, .62, .46), (1., .96, .82), (.24, .15, .05), .5), void=M.flat((.02, .015, .015), .5))


def pieces():
    rng = np.random.default_rng(17); body = Piece('body', .0046, (-.32, -.01, -1.10), (.36, .72, .44), 24000, blend=.03); c_.skin(body, 'lead', 110, .008, None, 0, .985); u = .05; row = 0; tone = ('red', 'amber', 'green', 'blue')
    while u < .965:  # panes set in lead, row by row
        p, t, up, r = c_.at(u), c_.way(u), c_.up(u), c_.r(u); sd = np.cross(t, up); w = r * .70 + .004; n = 7
        for j in range(n):
            a = (j - (n - 1) / 2 + (.5 if row % 2 else 0)) * (2 * np.pi / (n + 1.6)); belly = abs(a) > 1.95; d = up * np.cos(a) + sd * np.sin(a); m = 'milk' if belly else ('red' if rng.random() < .10 else 'amber' if rng.random() < .16 else 'green' if np.sin(u * 23 + a * .8) > .15 else 'blue'); q = p + d * (r * .93)
            R = np.stack([np.cross(d, t), d, t], 1) @ euler(-9, rng.uniform(-7, 7), 0); body.add(box(q, (w * .46, max(.0062, r * .13), w * .50), R, .0030), m, c_.bone(u), .0)
        u += (w * .98) / c_.L; row += 1
    for i in range(6): a = c_.at(.012 + .0085 * i); body.add(ring(a, c_.way(.02), .016 + .0035 * i, .0075), 'lead' if i % 2 else 'amber', 'Tail5')
    body.cut(half((0, 1, 0), (0, 0, 0)))
    # a hood opened like the rose of a window, behind the head
    hood = Piece('roseton', .0040, (-.26, .30, .10), (.26, .82, .42), 9000, blend=.02); c = X(0, .560, .235); N = unit(X(0, .22, 1)); U = X(1, 0, 0); W = np.cross(N, U); at = lambda a, r, z=0.: c + U * np.sin(a) * r + W * np.cos(a) * r * 1.10 + N * (z - .55 * r * r)
    bn = lambda y: 'Neck3' if y > .53 else 'Neck2'
    for ring_, (r0, r1, k) in enumerate(((.060, .118, 10), (.124, .200, 14))):
        for i in range(k):
            a0, a1 = (i + .08) * 2 * np.pi / k, (i + .92) * 2 * np.pi / k; am = (a0 + a1) / 2; s_ = np.cos(am)
            if s_ < -.80: continue
            e = r1 * (1 + (.14 if ring_ else 0) * (i % 2)) * (1 - .12 * (s_ < -.3)); q = [at(a0, r0), at(a1, r0), at(a1, e), at(am, e * 1.09), at(a0, e)]; m = (('amber', 'red', 'amber', 'green') if ring_ == 0 else ('blue', 'green', 'blue', 'blue'))[i % 4]
            for x, y, z in ((0, 1, 2), (0, 2, 3), (0, 3, 4)): hood.add(tri(q[x], q[y], q[z], .0068), m, bn(q[3][1]))
            hood.add(limb(at(a0 - .04 * np.pi / k, r0 * .9), at(a0 - .04 * np.pi / k, e * 1.02), .0066, .0050), 'lead', bn(at(a0, e)[1])).add(path([q[4], q[3], q[2]], .0055, 3), 'lead', bn(q[3][1]))
    for m in (1, -1): hood.add(path([at(1.9 * m, .02), at(1.9 * m, .12), at(1.75 * m, .20)], [.018, .012, .006]), 'lead', 'Neck2', .01)
    O = V(*P_['Head']); Q = euler(14); Y = lambda x, y, z: O + Q @ X(x, y, z); A = V(*BONES['Jaw'][1]); JQ = Q @ euler(20); Z = lambda x, y, z: A + JQ @ X(x, y, z); head = Piece('head', .0029, O + X(-.12, -.17, -.12), O + X(.12, .12, .30), 11000, blend=.015)
    head.add(ball(Y(0, .004, .02), (.068, .040, .080), Q), 'lead', 'Head').add(path([Y(0, .004, .07), Y(0, -.002, .14), Y(0, -.010, .185)], [.036, .029, .020], 8, (Q @ X(1, 0, 0), 1.5)), 'lead', 'Head', .02).add(limb(c_.at(.93), O, .050, .046), 'lead', 'Neck3', .015)
    for x, y, z, w, l, m, tilt in ((0, .040, .015, .028, .034, 'red', 0), (.034, .034, .030, .022, .034, 'amber', 26), (0, .036, .078, .022, .026, 'green', 0), (.028, .027, .095, .017, .026, 'blue', 26), (0, .025, .135, .020, .026, 'amber', 0), (.024, .016, .150, .013, .022, 'red', 34), (.056, .014, .000, .014, .034, 'green', 58), (.046, .022, -.045, .024, .026, 'blue', 38), (0, .034, -.045, .022, .026, 'amber', 0)):
        for s in ((1, -1) if x else (1,)): head.add(box(Y(x * s, y, z), (w, .0068, l), Q @ euler(8, 0, -tilt * s), .0025), m, 'Head')
    for s in (1, -1): head.cut(ball(Y(.052 * s, .014, .072), (.014, .013, .018), Q), .003, 'void').add(ball(Y(.046 * s, .014, .072), .0145), 'lamp', 'Head').add(ring(Y(.053 * s, .014, .074), Q @ X(s, .2, .35), .0165, .0040), 'lead', 'Head').add(path([Y(.036 * s, .030, .052), Y(.058 * s, .030, .072), Y(.050 * s, .024, .100)], [.0055, .007, .004]), 'lead', 'Head', .004)
    head.cut(union(box(Y(0, -.022, .11), (.040, .0085, .085), Q, .007), box(Y(0, -.022, .02), (.052, .008, .04), Q, .007)), .003, 'gum').pair(path([Z(.052, .002, -.01), Z(.046, -.008, .07), Z(.016, -.008, .152)], [.014, .0125, .0095]), 'lead', 'Jaw', .008).add(path([Z(0, -.010, .0), Z(0, -.012, .08), Z(0, -.008, .150)], [.020, .017, .011], 6, (Q @ X(1, 0, 0), 1.9)), 'milk', 'Jaw', .010)
    head.pair(path([Y(.020, -.014, .160), Y(.021, -.042, .172), Y(.018, -.076, .150)], [.0078, .0058, .0010], 6), 'fang', 'Head', .002).pair(path([Z(.013, -.002, .140), Z(.013, .022, .142)], [.0055, .0010]), 'fang', 'Jaw', .002); head.add(path([Z(0, .0, .05), Z(0, .010, .15), Z(0, .004, .205)], [.0068, .0050, .0042]), 'gum', 'Jaw').pair(path([Z(0, .004, .200), Z(.012, .010, .235), Z(.026, .008, .262)], [.0042, .0032, .0014], 4), 'gum', 'Jaw')
    return [body, hood, head]
