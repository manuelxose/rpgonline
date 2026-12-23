"""Errante del espejo roto (ASHES-MON-023, 1×1): someone looked too long and the glass kept the shape. It is still looking for the pieces."""
import matter as M
from wardrobe import *

b = Body('mirrorman', 1.60, dict(gender=.6, age=.5, muscle=.55, weight=.30, height=.7), {}, dict(hand_=(1., 1.10)), curl=[.3, 1.], elbow=28, open_arms=27)
J, BONES, k, HC = b.J, b.BONES, b.k, b.HC; PLAN = 'biped'; STYLE = dict(stance='claws', stoop=7, stiff=.55, sway=1.0, step=.82, jaw=0, lie=.13, pose=dict(r=(-.22, .02, .16), w=(.2, .2, .95), l=(.21, -.03, .13))); FACE = (None, .52); TURN = 22; POSTER = ('melee', .42, -32, 2)
def mirror_(s):
    """Old silvering, one flat pane beside another: each shows its own piece of a sky that is not in the room; black rot along the cuts."""
    v = s.N @ np.array([.35, .82, .45]); up = s.P[:, 1] / k; t = np.clip(.5 + .42 * np.sin(v * 8.5) + .30 * np.sin(up * 5 + v * 3) * .6 + .10 * noise(s.P, .25, 3), 0, 1); rgb = M.mix(M.C(.15, .185, .22), M.C(.86, .91, .94), t ** 1.3)
    spot = step(.30, .62, fbm(s.P, .030, 4, 7)) * step(-.1, .4, noise(s.P, .22, 5)); rot = np.clip(.60 * spot + .9 * step(.45, .15, s.ao), 0, 1); rgb = M.mix(rgb, M.C(.042, .040, .038), .92 * rot); c = np.clip(s.edge * 1.5 - .25, 0, 1); crack = step(.030, .0, np.abs(noise(s.P, (.06, .10, .06), 13))) * step(.25, .6, noise(s.P, .14, 8))
    return M.mix(rgb, M.C(.90, .95, .98), np.clip(.85 * c + .55 * crack, 0, 1)), np.clip(.13 + .5 * rot, 0, 1), .78 * (1 - rot * .8), (.06 * c)[:, None] * M.C(.35, .65, 1.)
MATS = dict(mirror=M.Matter(mirror_), back=M.metal((.16, .13, .11), (.46, .38, .32), (.05, .04, .035), .6), core=M.Matter(lambda s: (lambda g: (M.mix(M.C(.03, .07, .14), M.C(.56, .74, .84), g), .5, 0., (.20 + .50 * g)[:, None] * M.C(.22, .46, .74)))(np.clip(.5 + .7 * noise(s.P, (.05, .12, .05), 6), 0, 1))), frame=M.metal((.40, .30, .14), (.84, .68, .38), (.08, .06, .03), .42), void=M.flat((.01, .02, .04), .2))


def shard(pc, c, n, up, L, w, mat='mirror', bone=None, t=.0065, seed=0):
    """A long splinter of looking-glass, silver before and brown behind."""
    rng = np.random.default_rng(seed); n, up = unit(n), unit(up); sd = unit(np.cross(up, n)); up = np.cross(n, sd); P = np.array([(-w * rng.uniform(.5, 1.), -L * rng.uniform(.25, .45)), (w * rng.uniform(-.2, .5), -L * .5), (w * rng.uniform(.7, 1.), -L * rng.uniform(.0, .25)), (w * rng.uniform(.2, .7), L * rng.uniform(.15, .3)), (w * rng.uniform(-.2, .1), L * .5), (-w * rng.uniform(.6, .95), L * rng.uniform(.0, .2))]); pc.add(plate(P, c, sd, up, t, .12), mat, bone).add(plate(P * .9, V(*c) - n * t * .7, sd, up, t * .7, .1), 'back', bone); return pc


def pieces():
    v = b.V; at = lambda x, y, z: HC + v(x, y, z); rng = np.random.default_rng(23); S = b.form; full = box((0, .85 * k, 0), (1.2, 1.2, 1.2))
    # what the glass never got back
    gone = [ball(at(-.075, .055, .02), v(.085, .115, .14)), ball(J['ForearmL'] * .45 + J['HandL'] * .55, v(.062, .085, .07)), ball(v(.075, 1.12, .10), v(.075, .095, .10)), ball(v(-.10, .92, -.05), v(.065, .085, .12)), ball(J['ShinR'] + v(.0, -.10, .02), v(.075, .085, .09)), ball(J['ThighL'] + v(.045, -.16, .03), v(.060, .080, .08)), ball(v(-.02, 1.25, -.14), v(.09, .07, .08))]
    body = b.piece('lunas', .0042, 24000, (-.66, -.01, -.36), (.66, 1.75, .40), .004); mould = b.piece('molde', .0042, 1, (-.66, -.01, -.36), (.66, 1.75, .40)); mould.mesh_in(b.B[0], b.B[1], 'mirror').facet(.088 * k, 3, .10, .005 * k, .016 * k, union(*[ball(J['Weapon' + q], .10 * k) for q in 'LR'])); body.shell(mould, .002 * k, .017 * k, full, 'mirror', None); [body.cut(g) for g in gone + [ball(J['Weapon' + q], .105 * k) for q in 'LR']]; body.least = 140
    core = b.piece('luz', .0056, 9000, (-.66, -.01, -.36), (.66, 1.75, .40), .004); core.shell(S, -.020 * k, .013 * k, full, 'core', None); core.least = 60; [core.cut(grow(g, -.034)) for g in gone[:1]]
    rims = {q: b.piece('astillas' + q, .0036, n, (-.70, .02, -.52), (.70, 1.86, .50), .003) for q, n in (('', 8000), ('L', 3500), ('R', 3500))}; rim = lambda bn: rims[bn[-1] if bn[:-1] in ('Arm', 'Forearm', 'Hand', 'Weapon') else '']  # apart, or a splinter of the arm fuses to one of the hip and stretches
    bone_of = ('Head', 'ForearmL', 'Chest', 'Spine', 'ShinR', 'ThighL', 'Chest'); elbow = lambda q: tuple((J['Forearm' + q] * .75 + J['Hand' + q] * .25) / k)
    for i, g in enumerate(gone):  # broken rims round every hole
        c = (g.lo + g.hi) / 2; r = (g.hi - g.lo) / 2
        for j in range(5): d = unit(rng.normal(size=3)); p = c + d * r * 1.05; s_ = S.sample(p[None].astype(F))[0]; abs(s_) < .03 and shard(rim(bone_of[i]), S.snap(p[None].astype(F), 12)[0] + S.grad(p[None].astype(F))[0][0] * .010, S.grad(p[None].astype(F))[0][0] + rng.normal(size=3) * .35, rng.normal(size=3), rng.uniform(.045, .085) * k, rng.uniform(.012, .024) * k, 'mirror', bone_of[i], seed=i * 7 + j)
    for i, (p, d, L, w_, bn) in enumerate((((.150, 1.33, -.05), (.6, 1, -.35), .30, .034, 'ClavicleL'), ((-.155, 1.33, -.04), (-.8, 1, -.25), .24, .030, 'ClavicleR'), ((.09, 1.28, -.13), (.35, 1, -.9), .34, .038, 'Chest'), ((-.07, 1.24, -.14), (-.3, .9, -1), .30, .036, 'Chest'), ((.0, 1.10, -.14), (.1, .5, -1), .22, .030, 'Chest'), (elbow('L'), (1, .3, -.5), .16, .022, 'ForearmL'), (elbow('R'), (-1, .3, -.6), .18, .024, 'ForearmR'), ((.12, .56, .07), (.25, .6, 1), .14, .022, 'ShinL'), ((-.13, .50, -.07), (-.2, .5, -1), .16, .022, 'ShinR'))):
        d = unit(V(*d)); q = S.fall(v(*p) + d * .3, -d, .6); n = unit(np.cross(d, rng.normal(size=3))); shard(rim(bn), q + d * L * .32 * k, n, d, L * k, w_ * k, 'mirror', bn, .0075, 40 + i)
    for i in range(6): a = -2.3 + .75 * i; d = unit(V(np.sin(a) * .7, 1, -.25 + .4 * np.cos(a))); q = at(np.sin(a) * .07, .07, -.02 + .05 * np.cos(a)); (a > -.3 or a < -1.9) and shard(rims[''], q + d * .045 * k, unit(V(np.sin(a), .1, np.cos(a))), d, rng.uniform(.10, .19) * k, .018 * k, 'mirror', 'Head', .006, 60 + i)
    # the face is a piece of the frame, and an empty oval
    face = Piece('marco', .0026, at(-.13, -.17, .02), at(.14, .17, .18), 4200, 'Head', blend=.004); arc = [at(np.sin(t) * .072 + .006, -.012 + np.cos(t) * .105, .100 - .035 * np.cos(t) ** 2 * .5) for t in np.linspace(-.35, 4.0, 22)]; face.add(path(arc, .0098 * k, 4), 'frame'); [face.add(ball(p, (.0140 - .002 * (i % 2)) * k), 'frame', None, .003) for i, p in enumerate(arc[::2])]; face.add(both(ball(at(.004, -.012, .068), v(.066, .098, .030)), half((-1, .35, 0), at(-.030, .0, 0))), 'mirror', None, .002); face.cut(path([at(.05, .08, .10), at(.018, .02, .11), at(.045, -.03, .105), at(.010, -.10, .10)], [.0012, .0030, .0022, .001], 5), .001, 'core')
    w = J['WeaponR']; q = lambda x, y, z=0.: w + V(x, y, z) * k; bl = Piece('filo', .0028, q(-.10, -.22, -.06), q(.10, .62, .06), 3600, 'WeaponR', blend=.002); bl.add(plate(np.array([(-.012, -.17), (.014, -.12), (.020, .02), (.048, .10), (.040, .30), (.012, .44), (.006, .58), (-.014, .40), (-.030, .24), (-.026, .06), (-.018, -.02)]) * k, w, (1, 0, 0), (0, 1, 0), .013 * k, .35), 'mirror').add(plate(np.array([(.018, .06), (.040, .11), (.034, .28), (.008, .40), (-.012, .30), (-.018, .10)]) * k, w - V(0, 0, .0062 * k), (1, 0, 0), (0, 1, 0), .004, .1), 'back')
    halo = Piece('reflejos', .0034, v(-.46, .55, -.42), v(.46, 1.62, .42), 3600, 'Chest', blend=.002)
    for i in range(13): a = i * 2.4; R = rng.uniform(.27, .36) * k; p = V(np.sin(a) * R, rng.uniform(.62, 1.50) * k, np.cos(a) * R * .8); shard(halo, p, unit(p * (1, 0, 1)) + rng.normal(size=3) * .3, V(0, 1, 0) + rng.normal(size=3) * .4, rng.uniform(.045, .10) * k, rng.uniform(.010, .020) * k, 'mirror', None, .0055, 80 + i)
    halo.least = 40
    for r in rims.values(): r.least = 60
    return [body, core, *rims.values(), face, b.hands('mirror', .10), bl, halo]
