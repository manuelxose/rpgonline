"""Portador de la urna (ASHES-MON-035, 1×1): they buried him with his master's ashes so that somebody would carry them. He took it as an order."""
import matter as M
from wardrobe import *

b = Body('urnbearer', 1.60, dict(age=.6, muscle=.55, weight=.35, height=.65), {'*-cheek-volume-decr': .8}, dict(hand_=(1.02, 1.08)), curl=[.35, .35], elbow=62, open_arms=16)
J, BONES, k, HC = b.J, b.BONES, b.k, b.HC; PLAN = 'biped'; STYLE = dict(stance='claws', stoop=15, sway=1.6, step=1.08, jaw=8, lie=.14, wide=1.1, pose=dict(r=(-.17, .02, .25), l=(.17, .03, .25), w=(.5, .5, .7), v=(-.5, .5, .7))); FACE = (None, .55); TURN = 20; POSTER = ('roar', .55, -28, 3); UR = V(0, b.WY + .175 * k, .235 * k)
def strips(P):
    """Bands wound round the body: each part has its own slant."""
    q = P[:, 1] + .30 * np.where(P[:, 1] > b.WY, P[:, 0] * np.sign(np.sin(P[:, 1] * 9 + 1)), np.abs(P[:, 0]) * .5) + .012 * noise(P, .09, 3); u = q / .030; return u - np.floor(u), np.floor(u)
def linen(s):
    f, i = strips(s.P); r = np.sin(i * 12.9898) * 43758.5; r = r - np.floor(r); n = noise(s.P, (.004, .02, .004), 2); d = np.clip(step(.1, .75, fbm(s.P, .10, 4, 6)) + .6 * step(.4, .0, s.P[:, 1]), 0, 1); rgb = M.mix(M.C(.185, .155, .125), M.C(.56, .49, .39), np.clip(.25 + .45 * r + .18 * n + .5 * s.edge, 0, 1)); rgb = M.mix(rgb, M.C(.035, .028, .025), .8 * step(.16, .04, np.minimum(f, 1 - f)) + .0 * d); return M.mix(rgb, M.C(.13, .095, .07), .55 * d), .93, 0
clay = M.stone((.42, .185, .10), (.74, .42, .26))
def terra(s):
    """Fired clay with a band of incised waves, black with handling at the corners."""
    a = clay.paint(s); q = s.P - UR; w = np.abs(np.abs(q[:, 1] + .030 * k) - .022 * k); band = step(.0040, .0018, w) + step(.0036, .0018, np.abs(q[:, 1] + .030 * k - .011 * k * np.sin((q[:, 0] + q[:, 2]) * 150))); return M.mix(M.mix(a[0], M.C(.085, .045, .035), .8 * np.clip(band, 0, 1)), M.C(.10, .065, .05), .55 * step(.0, .6, fbm(s.P, .07, 3, 8))), a[1] - .1, 0
MATS = dict(wrap=M.Matter(linen, lambda P: (lambda f: .0052 * step(.0, .22, f) * step(1.0, .82, f) - .003)(strips(P)[0]), lambda P: .0005 * noise(P, (.003, .012, .003), 2)), loose=M.cloth((.27, .225, .18), (.60, .53, .42), .006, 1.), skin=M.skin((.23, .185, .155), (.20, .13, .11), (.09, .07, .06)), clay=M.Matter(terra, lambda P: .6 * clay.relief(P), clay.micro), iron=M.iron(.75, (.22, .21, .21)), ash=M.Matter(lambda s: (lambda g: (M.mix(M.mix(M.C(.17, .16, .155), M.C(.56, .53, .50), np.clip(.4 + .6 * noise(s.P, .012, 3), 0, 1)), M.C(1., .42, .08), .8 * g), .95, 0., g[:, None] * M.C(1., .36, .06)))(step(.25, .6, noise(s.P, .018, 7)))), eye=M.glow((1., .46, .12), .9), void=M.flat((.015, .012, .010), .9), nail=M.horn((.10, .08, .06), (.36, .30, .23)))


def pieces():
    v = b.V; at = lambda x, y, z: HC + v(x, y, z); rng = np.random.default_rng(35); full = box((0, .85 * k, 0), (1.2, 1.2, 1.2))
    body = b.piece('body', .0048, 15000, (-.60, .0, -.36), (.60, 1.50, .52)); body.mesh_in(b.B[0], b.B[1], 'skin'); cuts = union(ball(HC - v(0, .02, 0), v(.14, .19, .2)), *[ball(J['Weapon' + q] + v(0, 0, .02), .125 * k) for q in 'LR']); body.cut(cuts)
    region = less(full, union(ball(J['HandL'], .072 * k), ball(J['HandR'], .072 * k), *[box(J['Foot' + q] * (1, 0, 1) + v(0, .02, .06), v(.09, .062, .16)) for q in 'LR'])); body.shell(b.form, .003 * k, .017 * k, region, 'wrap', None)
    head = Piece('head', .0026, at(-.13, -.21, -.16), at(.13, .15, .17), 8500, blend=.02 * k); head.mesh_in(b.B[0], b.B[1], 'wrap'); head.cut(less(box(HC, (1, 1, 1)), box(at(0, -.02, 0), v(.115, .165, .150)))); head.bones = [(ball(HC, .1), 'Head'), (ball(J['Jaw'] + v(0, -.045, .06), v(.03, .02, .03)), 'Jaw'), (limb(J['Neck'], J['Head'] - v(0, .02, 0), .045 * k), 'Neck')]
    for i in range(11):  # bands crossed over the face, with a gap where one eye still looks
        y = .115 - .025 * i; t = 16 * (-1) ** i + rng.uniform(-6, 6); n_ = euler(rng.uniform(-6, 10), 0, t) @ V(0, 1, 0); c = at(0, y, .0); w = .0165 * k; head.shell(b.form, (.004 + .003 * (i % 2)) * k, .008 * k, both(half(n_, c + n_ * w), both(half(-n_, c - n_ * w), box(at(0, -.02, 0), v(.115, .16, .15)))), 'loose', 'Head' if y > -.06 else 'Jaw')
    e = b.EL; head.cut(ball(V(*e) + v(0, 0, .018), v(.024, .0125, .040), euler(0, 0, -10)), .003, 'void').add(ball(V(*e) + v(0, 0, -.004), .0098 * k), 'eye', 'Head'); head.cut(ball(b.MO + v(0, -.004, .012), v(.026, .0075, .028)), .003, 'void')
    head.add(path([at(-.066, .04, -.055), at(-.076, -.04, -.062), at(-.066, -.11, -.075), at(-.074, -.19, -.090)], [.012 * k, .012 * k, .010 * k, .004 * k], 6, ((0, 0, 1), .32)), 'loose', 'Head', .004)
    rags = b.piece('rags', .0042, 7000, (-.62, .02, -.40), (.62, 1.45, .50)); b.skirt(rags, 'loose', hem=.36, r=(.112, .175), folds=(9, .016), ragged=.085, thick=.005, flare=.03); S = b.form
    for i in range(20):
        q = 'LR'[i % 2]; m = 1 if q == 'L' else -1; p0, p1 = (J['Arm' + q], J['Forearm' + q]) if i < 6 else (J['Forearm' + q], J['Hand' + q]) if i < 12 else (J['Shin' + q], J['Foot' + q]); t = rng.uniform(.15, .85); c = p0 * (1 - t) + p1 * t; a = rng.uniform(0, 6.28); d = V(np.sin(a), 0, np.cos(a)); p = S.fall(c + d * .16 * k, -d, .3) + d * .012 * k; L = rng.uniform(.06, .19) * k; rags.add(path([p, p + d * .010 - V(0, L * .5, 0), p + d * .004 - V(0, L, 0)], [.010 * k, .0085 * k, .0022 * k], 5, (d, .35)), 'loose', ('Arm' if i < 6 else 'Forearm' if i < 12 else 'Shin') + q, .004)
    urn = Piece('urna', .0036, UR + v(-.20, -.19, -.19), UR + v(.20, .24, .19), 9500, 'Chest'); sq = lambda y, r, h=.02: box(UR + v(0, y, 0), v(r, h, r * .82), None, .020 * k)
    outer = union(*[sq(-.135 + .030 * i, r, .024) for i, r in enumerate((.082, .104, .120, .127, .125, .113, .094))], k=.018 * k); urn.add(outer, 'clay').cut(box(UR + v(0, .10, 0), v(.066, .12, .052), None, .02 * k), .004); urn.add(less(sq(.085, .094, .013), sq(.085, .070, .03)), 'clay', None, .006); urn.add(ball(UR + v(0, .055, 0), v(.072, .030, .058)), 'ash')
    urn.cut(path([UR + v(.127, .06, .07), UR + v(.09, .01, .108), UR + v(.105, -.05, .09), UR + v(.06, -.10, .10)], [.0035, .0030, .0026, .0010], 6), .003, 'void'); urn.cut(ball(UR + v(-.088, .100, .072), v(.030, .026, .026)), .003); [urn.add(gem(UR + v(x, .078, z), rng.normal(size=3), .013 * k, .014 * k, .010 * k, 5, .4, i), 'ash') for i, (x, z) in enumerate(((.03, .01), (-.035, .02), (.0, -.025), (-.01, .035)))]
    for s in (1, -1): urn.add(ring(UR + v(.128 * s, .012, 0), (0, .25, 1), .026 * k, .0085 * k), 'clay', None, .006)
    for y in (-.055, .035): urn.add(less(box(UR + v(0, y, 0), v(.1335, .0085, .1115), None, .018 * k), box(UR + v(0, y, 0), v(.122, .02, .100), None, .016 * k)), 'iron', None, .002)
    ny = b.NY; ch = Piece('cadenas', .0032, v(-.34, .70, -.28), v(.34, 1.46, .42), 9000, blend=.006); S = b.form
    for s in (1, -1):
        up_ = [UR + v(.128 * s, .040, 0), V(.128 * s * k, UR[1] + .10 * k, .150 * k), V(.110 * s * k, ny - .02 * k, .075 * k), V(.085 * s * k, ny + .020 * k, -.03 * k), V(.020 * s * k, ny - .16 * k, -.128 * k), V(-.100 * s * k, b.WY + .06 * k, -.118 * k), V(-.150 * s * k, b.WY + .06 * k, .02 * k), UR + v(-.128 * s, -.055, -.02)]; pts = [up_[0], up_[1]] + [S.fall(p + unit(p * (1, 0, 1) - V(0, 0, -.02)) * .10, -unit(p * (1, 0, 1) - V(0, 0, -.02)), .3) + unit(p * (1, 0, 1)) * .026 * k for p in up_[2:7]] + [up_[7]]; chain(ch, curve(pts, 5)[::2], .036 * k, .0072 * k, 'iron', 'Chest')
    feet = Piece('pies', .0034, V(-.30, -.01, -.16), V(.30, .13 * k, .34), 4200, blend=.02); feet.mesh_in(b.B[0], b.B[1], 'skin'); feet.cut(box((0, .5, 0), (1, .5 - .072 * k, 1))); feet.bones = [c for c in b.bones(1.) if c[1].startswith(('Foot', 'Toes', 'Shin'))]
    return [body, head, rags, urn, ch, feet, b.hands('skin', .06)]
