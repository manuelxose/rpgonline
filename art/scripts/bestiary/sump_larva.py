"""Larva del sumidero (ASHES-MON-008, 1×2): nobody has seen what it turns into. The drains it leaves are clean."""
import matter as M
from coil import *

SP = [('Tail4', (-.13, .055, -.98), .022), ('Tail3', (.03, .095, -.76), .085), ('Tail2', (.11, .135, -.52), .130), ('Tail1', (.06, .160, -.28), .158), ('Pelvis', (0, .175, -.06), .172), ('Chest', (0, .215, .16), .172), ('Neck', (0, .315, .33), .160), ('Neck2', (0, .440, .44), .140), ('Head', (0, .530, .55), .115)]
c_ = Coil(SP); P_ = {b: p for b, p, _ in SP}; par = dict(Pelvis='Root', Chest='Pelvis', Neck='Chest', Neck2='Neck', Head='Neck2', Tail1='Pelvis', Tail2='Tail1', Tail3='Tail2', Tail4='Tail3')
BONES = {'Root': (None, (0, 0, 0)), **{b: (par[b], P_[b]) for b in ('Pelvis', 'Chest', 'Neck', 'Neck2', 'Head', 'Tail1', 'Tail2', 'Tail3', 'Tail4')}, 'Jaw': ('Head', (0, .485, .585)), 'WeaponR': ('Head', (0, .47, .76)), 'WeaponL': ('Head', (0, .47, .76))}
PLAN = 'beast'; LEGS = []; NECK = ['Neck', 'Neck2']; TAIL = ['Tail1', 'Tail2', 'Tail3', 'Tail4']; STYLE = dict(step=1.2, lunge=.30, rear=22, sway=2.0, jaw=26, lie=.155, roll=64, hop=False); FACE = (None, .55); TURN = 30; POSTER = ('roar', .55, -34, 6)
def body_(s):
    """Meat you can see into: the light runs down the gut and pools between the rings."""
    u, b = c_.near(s.P); ring_ = np.sin(u * 26 * np.pi) ** 2; n = fbm(s.P, .07, 4, 3); rgb = M.mix(M.C(.42, .46, .42), M.C(.74, .76, .68), np.clip(.45 + .35 * n + .5 * s.edge, 0, 1)); vein = step(.10, .02, np.abs(noise(s.P + .02 * noise(s.P, .04, 9)[:, None], .075, 6)))
    rgb = M.mix(rgb, M.C(.30, .20, .22), .45 * vein); gut = np.exp(-((np.abs(b - .5)) / .30) ** 2) * (.35 + .65 * step(-.2, .6, noise(s.P, (.09, .06, .09), 4))); mud = np.clip(step(.35, .85, ring_) * .0 + (1 - ring_) ** 4 * .9 + step(.55, 1, b) * .7, 0, 1) * step(-.5, .2, fbm(s.P, .10, 3, 8))
    lit = gut * (1 - mud); rgb = M.mix(M.mix(rgb, M.C(.25, .78, .72), .40 * lit), M.C(.17, .135, .095) * (1 + .4 * noise(s.P, .012, 2))[:, None], .92 * mud); return rgb, np.clip(.16 + .6 * mud, 0, 1), 0., (lit * .42 + .10 * (1 - mud))[:, None] * M.C(.08, .62, .56)
MATS = dict(skin=M.Matter(body_, lambda P: .0025 * fbm(P, .035, 3, 5)), pale=M.flesh((.60, .56, .48), (.40, .26, .24), (.78, .75, .66), .7), gum=M.flesh((.36, .16, .17), (.24, .06, .08), (.54, .32, .31)), tooth=M.horn((.14, .09, .05), (.72, .56, .34)), glow=M.glow((.16, .95, .85), .8), bristle=M.horn((.06, .05, .04), (.30, .24, .17)), mud=M.Matter(lambda s: (M.mix(M.C(.11, .085, .06), M.C(.28, .23, .17), np.clip(.4 + .5 * noise(s.P, .03, 2) + .4 * s.edge, 0, 1)), .55, 0), lambda P: .004 * fbm(P, .03, 3, 2)))


def pieces():
    rng = np.random.default_rng(8); body = Piece('body', .0056, (-.36, -.01, -1.08), (.36, .72, .62), 19000, blend=.05); c_.skin(body, 'skin', 118, .010, None, 0, .97, .26, 9)
    for i in range(13):  # collars of dried mud and bristles between the rings
        u = .13 + .068 * i; p, t, r = c_.at(u), c_.way(u), c_.r(u); body.add(ring(p, t, r * .86, .020 * (r / .16), 1.5), 'mud', c_.bone(u), .012)
        for j in range(7):
            a = rng.uniform(-1.9, 1.9); up = c_.up(u); sd = np.cross(t, up); d = up * np.cos(a) + sd * np.sin(a); q = p + d * r * .92; body.add(path([q, q + d * .03 - t * .016, q + d * .046 - t * .045], [.0068, .0048, .0010], 3), 'bristle', c_.bone(u), .003)
        if i < 9:
            for m in (1, -1): sd = np.cross(t, c_.up(u)) * m; q = p + sd * r * .74 - X(0, r * .66, 0); body.add(path([q, q + sd * .035 - X(0, .012, 0), q + sd * .042 - X(0, .036, 0)], [.028 * r / .16, .023 * r / .16, .012 * r / .16]), 'pale', c_.bone(u), .012)
        if 2 < i < 12:
            for m in (1, -1): sd = np.cross(t, c_.up(u)) * m; q = p + sd * r * .88 + c_.up(u) * r * .34; body.add(ball(q, .0165 * r / .16 + .002), 'glow', c_.bone(u)).add(ring(q, sd, .019 * r / .16 + .002, .0055), 'pale', c_.bone(u), .004)
    body.cut(half((0, 1, 0), (0, 0, 0)))
    head = Piece('head', .0036, (-.20, .30, .42), (.20, .72, .86), 10500, blend=.02); O = V(*P_['Head']); Q = euler(16); Y = lambda x, y, z: O + Q @ X(x, y, z); A = V(*BONES['Jaw'][1]); JQ = Q @ euler(14); Z = lambda x, y, z: A + JQ @ X(x, y, z)
    head.add(ball(Y(0, 0, .0), (.122, .100, .105), Q), 'skin', 'Head').add(path([Y(0, .012, .05), Y(0, -.004, .15), Y(0, -.022, .215)], [.066, .040, .016], 8, (Q @ X(1, 0, 0), 1.7)), 'skin', 'Head', .03)  # a wedge
    head.pair(path([Y(.092, .030, .02), Y(.070, .036, .10), Y(.022, .010, .19)], [.018, .018, .009]), 'pale', 'Head', .012)
    head.cut(ball(Y(0, -.050, .115), (.070, .030, .085), Q), .008, 'gum').add(path([Z(.070, .0, .0), Z(.050, -.012, .08), Z(0, -.012, .135), Z(-.050, -.012, .08), Z(-.070, .0, .0)], [.028, .026, .022, .026, .028], 8), 'skin', 'Jaw', .012).add(ball(Z(0, -.022, .05), (.052, .022, .065), JQ), 'gum', 'Jaw', .01)
    for r, y in ((.055, -.046), (.038, -.060)):
        for i in range(9): a = -1.35 + i * .3375; p = Y(np.sin(a) * r * 1.05, y, .085 + np.cos(a) * r * 1.5); head.add(path([p + Q @ X(0, .012, 0), p + Q @ X(-np.sin(a) * .008, -.012, 0), p + Q @ X(-np.sin(a) * .018, -.022, -.012)], [.0070, .0056, .0010], 4), 'tooth', 'Head', .002)
    for i in range(7): a = -1.2 + i * .4; p = Z(np.sin(a) * .058, .004, .045 + np.cos(a) * .085); head.add(path([p, p + JQ @ X(-np.sin(a) * .010, .020, -.006)], [.0068, .0010]), 'tooth', 'Jaw', .002)
    for m in (1, -1):
        for x, y, z, L in ((.040, .030, .16, .085), (.075, .020, .10, .115), (.095, -.010, .05, .075)): p = Y(x * m, y, z); d = unit(Q @ X(.8 * m, .45, .8)); head.add(path([p, p + d * L * .6 + X(0, .012, 0), p + d * L], [.0088, .0060, .0052]), 'pale', 'Head', .008).add(ball(p + d * L, .0088), 'glow', 'Head')
        for i in range(3): head.add(ball(Y((.030 + .022 * i) * m, .074 - .008 * i, .050 - .02 * i), .0088 - .001 * i), 'glow', 'Head')
    return [body, head]
