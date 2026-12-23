"""Eco de la bóveda (ASHES-MON-010, 1×1): the bell split the day it had to warn them. The warning is still going round the vault."""
import matter as M
from anatomy import *
from ulvane_metal import patina as verdigris

J = joints(Neck=(0, 1.16, .0), Head=(0, 1.24, .03), Jaw=(0, 1.22, .05), WeaponL=(.264, .70, .05), Hem=(0, .55, -.16)); BONES = rig(J); PLAN = 'biped'; STYLE = dict(stance='caster', robe=True, stoop=2, sway=1.7, step=1.1, jaw=0, lie=.16, pose=dict(l=(.20, .10, .22), v=(.3, .4, .85), r=(-.20, .08, .22), w=(-.1, .5, .85), p=(0, .05, 0))); FACE = (1.02, .62); TURN = 20; POSTER = ('cast', .5, -26, 2); TOP, LIP, CB = 1.36, .86, V(0, 1.08, 0)
prof = lambda t: np.interp(t, [0, .05, .12, .24, .5, .74, .88, .96, 1.], [.055, .115, .138, .150, .164, .186, .216, .238, .242])
def letters(P): y = P[:, 1]; a = np.arctan2(P[:, 0], P[:, 2]); t = 0; return np.maximum.reduce([step(.0055, .0030, np.abs(y - h)) for h in (1.285, 1.270, 1.165, 1.150, .945, .932)] + [step(.13, .07, np.abs(np.abs((a * 5.1 + .5) % 1 - .5) - .16)) * (np.abs(y - 1.218) < .034), step(.13, .07, np.abs((y - 1.218) / .05 + .3 * np.sin(np.floor(a * 5.1) * 7))) * (np.abs((a * 5.1 + .5) % 1 - .5) < .2)])
def dust(s):
    """Grey motes that hold together as long as the sound lasts."""
    n = fbm(s.P, .05, 4, 3); return M.mix(M.C(.17, .165, .17), M.C(.62, .60, .58), np.clip(.45 + .5 * n + .4 * s.edge, 0, 1)), .98, 0., (.10 + .10 * n)[:, None] * M.C(.30, .50, .80)
def pane(s): e = np.clip(s.edge, 0, 1); n = np.clip(.5 + .5 * noise(s.P, (.03, .12, .03), 4), 0, 1); low = step(.75, .20, s.P[:, 1]); return M.mix(M.mix(M.C(.030, .062, .095), M.C(.22, .36, .46), n), M.C(.78, .89, .94), .8 * e), .12, 0., (.05 + .20 * e + .06 * n)[:, None] * M.C(.22, .50, .78) * (1 - .4 * low)[:, None]
MATS = dict(bell=verdigris((.34, .26, .13), (.78, .63, .35), lambda P: .0034 * letters(P)), glass=M.Matter(pane), dust=M.Matter(dust, lambda P: .004 * fbm(P, .03, 3, 2)), face=M.Matter(lambda s: (lambda q: (M.mix(M.C(.26, .30, .36), M.C(.78, .84, .90), np.clip(.55 + .45 * q, 0, 1)), .8, 0., (.42 + .25 * q)[:, None] * M.C(.34, .62, 1.)))(noise(s.P, (.03, .08, .03), 5))), void=M.flat((.010, .014, .025), .9), iron=M.iron(.7, (.21, .205, .21)), glow=M.glow((.40, .72, 1.), 1.), mote=M.glow((.50, .70, .95), .7))


def pieces():
    rng = np.random.default_rng(10); X = lambda *v: V(*v); bell = Piece('campana', .0038, (-.27, .84, -.27), (.27, 1.50, .27), 13000, blend=.008); bell.bones = [(ball(CB, .3), 'Chest')]
    def cup(x, y, z): t = np.clip((F(TOP) - y) / F(TOP - LIP), 0, 1); q = np.sqrt(x * x + z * z); R = prof(t).astype(F); w = .012 + .014 * step(.82, 1., t); return np.maximum(np.maximum(q - R, np.where(t > .06, R - w.astype(F) - q, F(-1))), np.maximum(y - F(TOP), F(LIP) - y)) * F(.8)
    bell.add(Prim((-.25, LIP, -.25), (.25, TOP, .25), cup), 'bell'); bell.cut(path([(.03, 1.34, .16), (-.015, 1.26, .20), (.030, 1.17, .20), (-.012, 1.07, .22), (.020, .97, .24), (-.02, .84, .27)], [.008, .022, .034, .052, .070, .092], 7), .003)  # split from lip to shoulder
    bell.cut(ball((-.20, .87, .09), (.055, .075, .07)), .004); bell.cut(path([(-.02, 1.12, -.20), (.035, 1.0, -.20), (.005, .84, -.24)], [.001, .005, .011], 6), .002)
    for a in range(0, 360, 60): R = euler(0, a); bell.add(path([X(0, 1.36, 0) + R @ X(0, 0, .020), X(0, 1.42, 0) + R @ X(0, 0, .050), X(0, 1.385, 0) + R @ X(0, 0, .078), X(0, 1.345, 0) + R @ X(0, 0, .085)], [.0125, .0115, .0105, .012]), 'bell', None, .004)
    bell.add(ring((0, 1.435, 0), (1, 0, 0), .034, .0095), 'iron'); bell.add(limb((0, 1.33, 0), (0, 1.12, -.02), .0075), 'iron').add(ball((0, 1.09, -.02), (.030, .038, .030)), 'iron')
    # a face pressed against the inside of the crack, never the same
    f = X(.0, 1.09, .085); face = Piece('rostro', .0030, f - (.15, .22, .14), f + (.15, .20, .13), 5200, 'Head', blend=.018); face.add(ball(f, (.066, .100, .070)), 'face').add(ball(f + X(.026, .022, -.004), (.056, .086, .066)), 'face', None, .02).add(ball(f + X(-.024, -.020, .0), (.052, .080, .062)), 'face', None, .02)
    for dx, dy in ((0, 0), (.028, .020), (-.026, -.020)): face.cuts(ball(f + X(.026, .018, .066), (.0165, .013, .028)), .008, 'void') if dx == 0 else [face.cut(ball(f + X(dx + .022 * s, dy + .018, .066), (.012, .009, .022)), .010, 'void') for s in (1, -1)]
    face.cut(ball(f + X(0, -.050, .062), (.016, .026, .026)), .010, 'void').cut(ball(f + X(.026, -.030, .062), (.012, .018, .02)), .010, 'void').add(path([f + X(0, .035, .066), f + X(.002, -.010, .084), f + X(0, -.024, .074)], [.006, .010, .009]), 'face', None, .012)
    # a body of dust under the bell, and its rags of blue glass
    body = Piece('polvo', .0056, (-.34, .02, -.32), (.34, 1.18, .30), 9500, blend=.03); body.add(path([(0, 1.12, -.01), (0, .94, -.01), (0, .74, -.02), (0, .54, -.03), (.02, .32, -.05), (-.01, .14, -.09)], [.120, .128, .096, .088, .060, .012], 7), 'dust'); body.weigh = lambda P: (lambda c, s_: dict(Chest=c, Spine=(1 - c) * s_, Pelvis=(1 - c) * (1 - s_) * .4, Skirt=(1 - c) * (1 - s_) * .6))(step(.80, .95, P[:, 1]), step(.60, .78, P[:, 1]))
    rags = Piece('jirones', .0044, (-.46, .02, -.44), (.46, 1.0, .44), 20000, blend=.003); rags.least = 100
    for i in range(46):
        ring_ = i % 3; a = i * 2.39996; r0 = (.105, .140, .175)[ring_]; y0 = (.80, .86, .90)[ring_] + rng.uniform(-.03, .03); L = (.62, .48, .30)[ring_] * rng.uniform(.75, 1.15); L = min(L, y0 - .07); d = X(np.sin(a), 0, np.cos(a)); out = unit(X(0, -1, 0) + d * rng.uniform(.08, .30)); t = unit(np.cross(out, d) + rng.normal(size=3) * .25); w = rng.uniform(.022, .042); o = d * r0 + X(0, y0, 0)
        rags.add(plate([(-w * .7, 0), (-w, L * .35), (-w * .55, L * .62), (-w * .75, L * .74), (rng.uniform(-.3, .3) * w, L), (w * .6, L * .80), (w * .85, L * .45), (w * .75, .01)], o, t, out, .0078, .22, .10 * L), 'glass', None)
    rags.weigh = lambda P: (lambda u, l: dict(Chest=1 - u, Skirt=u * .5, ThighL=u * .5 * l, ThighR=u * .5 * (1 - l)))(step(.90, .62, P[:, 1]), step(-.10, .10, P[:, 0]))
    arms = Piece('brazos', .0036, (-.42, .58, -.16), (.42, 1.20, .24), 12000, blend=.010); arms.least = 80
    for s, q in ((1, 'L'), (-1, 'R')):
        A, E, H, W = J['Arm' + q], J['Forearm' + q], J['Hand' + q], J['Weapon' + q]; arms.add(path([A * (.55, 1, 1), A, A * .5 + E * .5, E], [.040, .034, .028, .022], 6), 'dust', 'Arm' + q).add(path([E, E * .5 + H * .5, H], [.022, .026, .015], 6), 'dust', 'Forearm' + q, .01)
        for i in range(9): u, bn, p, e = (rng.random(), 'Arm' + q, A, E) if i % 2 else (rng.random(), 'Forearm' + q, E, H); c = p * (1 - u) + e * u; d = unit(rng.normal(size=3) * (1, .3, 1)); L = rng.uniform(.08, .16); arms.add(plate([(-.016, 0), (-.013, L * .6), (.002, L), (.014, L * .55), (.013, 0)], c + d * .020, unit(np.cross(d, X(0, 1, 0))), unit(e - p + d * .35), .0068, .25), 'glass', bn)
        for i in range(5): d = unit((W - H) + X(s * (.05 - .025 * i), .0, .055 - .020 * i)); L = (.075, .125, .135, .125, .10)[i]; o = H + X(0, -.012, (.018 - .010 * i)); arms.add(path([o, o + d * L * .5 + X(.006 * s, 0, 0), o + d * L], [.0095, .0088, .0070], 5), 'dust', 'Hand' + q, .006).add(gem(o + d * (L + .022), d, .0088, .050, .020, 4, .3, i), 'glass', 'Hand' + q, .002)
    halo = Piece('halo', .0044, (-.48, .74, -.48), (.48, 1.62, .48), 7500, 'Neck', blend=.004); halo.least = 12; tilt = euler(14, 0, 9)
    for i in range(210): a = rng.uniform(0, 2 * np.pi); r = .355 + rng.normal() * .022; p = CB + X(0, .10, 0) + tilt @ X(np.sin(a) * r, rng.normal() * .014, np.cos(a) * r); m = rng.random(); halo.add(ball(p, rng.uniform(.0062, .0125)), 'dust' if m < .72 else 'mote')
    for i in range(9): a = i * .7 + .2; p = CB + X(0, .10, 0) + tilt @ X(np.sin(a) * .36, 0, np.cos(a) * .36); halo.add(gem(p, rng.normal(size=3), .014, .040, .030, 5, .3, i), 'glass')
    return [bell, face, body, rags, arms, halo]
