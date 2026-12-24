"""Rostro Prestado (REF-26): it has no face, so it wears the ones it has asked for. It enters a company as the one nobody counts, with a looking-glass to practise in."""
import matter as M
from wardrobe import *

b = Body('nobody', 1.56, dict(gender=.45, age=.5, muscle=.42, weight=.22, proportions=.7, height=.6, cupsize=.2), {'head-oval': .6}, dict(hand_=(.96, 1.22), lowerarm_=(.98, 1.05)), dict(), open_arms=16)
J, BONES, k, HC = b.J, b.BONES, b.k, b.HC; PLAN = 'biped'; STYLE = dict(stance='shield', stoop=5, step=.86, sway=1.4, jaw=0, lie=.12); FACE = (None, .46); TURN = -20; POSTER = ('idle', .4, 24, 3)
wax_ = M.skin((.72, .66, .60), (.60, .44, .41), (.40, .32, .33))
def wax(s):
    """Skin not decided yet: smooth, too even, with the seams of whoever it was before."""
    rgb, r, m = wax_.paint(s); v = np.abs(noise(s.P + .03 * noise(s.P, .06)[:, None], (.10, .14, .10), 9)); return M.mix(rgb, M.C(.46, .26, .25), .35 * step(.045, .01, v)), .34, m
face_ = lambda tone, flush: M.skin(tone, flush, tuple(np.array(tone) * .5))
def rich(P): return np.clip(.62 * M.vines(P, .030 * k, 6) * step(-.25, .35, noise(P, .16, 3)) * step(.0, .02, P[:, 0]) + step(.004, .002, np.abs(P[:, 0] - .006)), 0, 1)
def reflected(s, rgb):
    """The face in the glass is painted on it, flat, and is not the one in front of it."""
    q = (s.P - np.array(J['WeaponL'], np.float32)) / k / 1.3; x, y = q[:, 0] - .003, q[:, 1] - .016; e = lambda cx, cy, rx, ry, w=.25: step(1 + w, 1 - w, np.hypot((x - cx) / rx, (y - cy) / ry)); head_ = e(0, .012, .050, .064, .10) * (1 - .0); jaw_ = e(0, -.030, .034, .040, .12); f = np.maximum(head_, jaw_); lit = np.clip(.62 - 6 * x + .25 * noise(s.P, .03, 5), .25, 1)
    rgb = M.mix(rgb, M.mix(M.C(.13, .15, .17), M.C(.70, .72, .70), lit), .92 * f); rgb = M.mix(rgb, M.C(.02, .02, .03), .92 * np.maximum(np.maximum(e(-.019, .016, .0125, .0095), e(.019, .016, .0125, .0095)), np.maximum(e(0, -.040, .019, .0052, .3), .75 * e(.002, -.012, .006, .004, .5)))); rgb = M.mix(rgb, M.C(.10, .11, .13), .6 * np.maximum(e(.008, .0, .0042, .022, .5), np.maximum(e(-.020, .030, .016, .0036, .5), e(.020, .030, .016, .0036, .5)))); return rgb
MATS = dict(wax=M.Matter(wax, None, wax_.micro), faceA=face_((.68, .53, .43), (.62, .34, .28)), faceB=face_((.44, .31, .24), (.42, .20, .15)), faceC=face_((.76, .68, .62), (.66, .42, .40)), faceD=face_((.58, .50, .40), (.46, .30, .24)), coat=M.cloth((.11, .055, .095), (.30, .17, .25), .006, .5, rich), plain=M.cloth((.16, .15, .135), (.36, .34, .30), .008, .9), shirt=M.cloth((.48, .45, .39), (.74, .70, .62), stain=.8), trews=M.cloth((.085, .08, .085), (.20, .19, .20), stain=.7), strap=M.leather((.14, .09, .06), (.34, .23, .15)), boot=M.leather((.10, .07, .055), (.28, .20, .14)), gold=M.metal((.60, .44, .20), (.96, .78, .44), (.12, .07, .03), .32), glass=M.Matter(lambda s: (lambda u: (reflected(s, M.mix(M.C(.09, .115, .135), M.C(.74, .80, .83), np.clip(.42 + .40 * np.sin(2.6 * u + .5) + .25 * step(.10, .0, np.abs(u - .55)) + .06 * noise(s.P, .05, 3), 0, 1))), .07, 1., M.C(.06, .085, .10)[None] * np.ones((len(s.P), 1))))((s.P[:, 1] - J['WeaponL'][1]) / (.14 * k) + .55 * (s.P[:, 0] - J['WeaponL'][0]) / (.11 * k))), shade=M.skin((.40, .47, .51), (.28, .31, .36), (.13, .17, .20)), steel=M.iron(.05, (.46, .46, .48), .4), hair=M.hair((.10, .065, .045), (.36, .24, .16), crown=b.HC), thread=M.flat((.16, .04, .04), .6), void=M.flat((.02, .012, .014), .9), mail=M.mail((0, 0), .0155))
SRC = [Body(n, h, m, t) for n, h, m, t in (('model_a', 1.7, dict(age=.6, muscle=.7, weight=.5), {'chin-width-incr': .6, 'nose-hump-incr': .4}), ('model_b', 1.7, dict(gender=.0, age=.5, weight=.35), {'head-oval': .5, '*-cheek-bones-incr': .5}), ('model_c', 1.7, dict(age=.86, weight=.3), {'*-cheek-volume-decr': .8, 'nose-hump-incr': .7, 'mouth-angles-down': .6}))]


def visage(pc, src, at, R, s, mat, bone, dark='void'):
    """The face of another body, taken off: a thin curved mask with its eyes and mouth open."""
    g, q = FACES[id(src)], src.k; c = V(0, src.EL[1] - .022 * q, src.J['Head'][2] + .012 * q); sr = R.astype(F)
    def f(x, y, z): X, Y, Z = x - F(at[0]), y - F(at[1]), z - F(at[2]); sh = np.broadcast(X, Y, Z).shape; P = np.stack([np.broadcast_to(i, sh).ravel() for i in (X, Y, Z)], 1) @ sr / F(s) + c.astype(F); d = g.sample(P).reshape(sh); e = np.hypot(P[:, 0] / (.069 * q), (P[:, 1] - c[1]) / (.098 * q)).reshape(sh); return np.maximum(np.maximum(d - F(.0025), -d - F(.0065)), (e - 1) * F(.06)) * F(s)
    lim = np.abs(R) @ (np.array([.075, .105, .12]) * q * s); pc.add(Prim(V(*at) - lim, V(*at) + lim, f), mat, bone, .001)
    for m in (1, -1): p = V(*at) + R @ ((np.array(src.EL if m > 0 else src.ER) + (0, 0, .004) - c) * s); pc.cut(ball(p, V(.0135, .0055, .03) * q * s, R @ euler(0, 0, -5 * m)), .002 * s, dark)
    p = V(*at) + R @ ((src.MO - c + (0, 0, .0)) * s); pc.cut(ball(p, V(.020, .0042, .025) * q * s, R), .002 * s, dark); return pc


FACES = {}
def pieces():
    v = b.V; at = lambda x, y, z: HC + v(x, y, z); rng = np.random.default_rng(26)
    for s_ in SRC: g = Piece('g', .0032, HEAD_LO(s_), HEAD_HI(s_), 0); g.mesh_in(s_.B[0], s_.B[1], 'x'); FACES[id(s_)] = g
    head = Piece('head', .0026, at(-.11, -.24, -.14), at(.11, .14, .13), 5600, 'Head', blend=.03); head.bones = [(ball(HC, .13 * k), 'Head'), (limb(J['Neck'], J['Head'], .05 * k), 'Neck')]  # smooth where the features should be
    head.add(ball(at(0, .012, -.012), v(.076, .092, .096)), 'wax').add(ball(at(0, -.046, .024), v(.056, .070, .062)), 'wax', None, .05 * k).add(limb(J['Neck'] - v(0, .03, 0), J['Head'] + v(0, .02, 0), .052 * k, .047 * k), 'wax', None, .03 * k); head.pair(ball(at(.031, -.006, .079), v(.018, .012, .012)), 'wax', None, .012 * k).cuts(ball(at(.031, -.004, .098), v(.020, .013, .014)), .012 * k).cut(limb(at(-.018, -.066, .088), at(.018, -.066, .088), .0032 * k), .010 * k)
    head.pair(ball(at(.077, -.012, -.010), v(.006, .024, .015)), 'wax', None, .008 * k)
    mask = Piece('mask', .0021, at(-.15, -.16, -.02), at(.13, .14, .20), 4600, 'Head'); visage(mask, SRC[0], at(-.016, -.018, .040), euler(3, -13, 6), .98 * k, 'faceA', None)  # today's face, not quite straight
    for m, y in ((1, .03), (-1, .045)): p = at(.074 * m - .016, y, .035); mask.add(path([p, at(.086 * m, .03, -.03), at(.05 * m, .035, -.10), at(0, .037, -.112)], .0034 * k), 'thread', None, .001)
    hair = Piece('hair', .0030, at(-.16, -.32, -.2), at(.16, .15, .10), 3800, blend=.02); hair.bones = [(ball(HC, .14 * k), 'Head'), (ball(at(0, -.30, -.05), .10 * k), 'Chest')]; hair.add(both(less(ball(at(0, .018, -.014), v(.086, .102, .106)), ball(at(0, -.035, .10), v(.070, .105, .078))), half((0, -1, .3), at(0, -.01, 0))), 'hair', None, .004)
    for i in range(24): a = .95 + (2 * np.pi - 1.9) * i / 23; o = V(np.sin(a), 0, np.cos(a)); L = rng.uniform(.14, .26); w = rng.uniform(-.012, .012, 3); q = at(0, .035, -.014) + o * v(.080, 0, .098); hair.add(path([q + V(0, .045, 0) - o * .016, q + o * .004, q + o * .014 - V(0, L * .55, 0) + w, q + o * .010 - V(0, L, 0) - w], [.0075 * k, .0105 * k, .0085 * k, .0012], 5), 'hair', None, .005)
    # half a lord's coat, half a pilgrim's: nobody's clothes
    coat = b.piece('coat', .0044, 9000, (-.40, .1, -.40), (.40, 1.5, .40)); R0 = half((-1, 0, .0), (.004, 0, 0)); b.cover(coat, b.torso(low=-.04, high=.02), 'plain', .004, .022); b.skirt(coat, 'plain', hem=.30, r=(.106, .215), folds=(9, .018), slit=(0, .3), thick=.0056, ragged=.02, flare=.07); coat.tint(Prim((.003, .0, -.6), (.6, 2., .6), lambda x, y, z: np.where(x > .004, F(-.02), F(.02)) + 0 * (y + z)), 'coat'); coat.weigh = b.follow(.4)
    b.cover(coat, both(box((0, b.WY + .22 * k, .12), v(.032, .13, .2), None, .02), b.torso(low=0, high=.02)), 'shirt', .012, .016, 0, 'Chest')
    slv = b.piece('sleeves', .0044, 4000, (-.5, .5, -.32), (.5, 1.5, .40)); b.sleeves(slv, 'plain', 0, 1.78, .005, .021, .088); slv.tint(Prim((.0, .0, -.6), (.6, 2., .6), lambda x, y, z: np.where(x > .0, F(-.02), F(.02)) + 0 * (y + z)), 'coat'); q = 'L'; E, H = J['Forearm' + q], J['Hand' + q]
    for t in (.62, .80): slv.add(ring(E * (1 - t) + H * t, H - E, .044 * k, .0045 * k, 2.), 'gold', 'Forearm' + q, .002)
    A = J['ArmR']; e = ball(A + v(-.006, .012, 0), v(.085, .072, .090), euler(0, 0, 20)); slv.add(both(less(e, grow(e, -.010 * k)), half((.35, -1, 0), A + v(.02, -.012, 0))), 'mail', 'ArmR', .002)
    legs = b.piece('trews', .005, 3000, (-.3, 0, -.28), (.3, 1.0, .28)); b.cover(legs, union(*[b.leg(q, -.1, 1.5, .11) for q in 'LR'], box((0, J['Pelvis'][1], 0), v(.2, .08, .22), r=.04)), 'trews', .003, .018); boots = b.piece('boots', .0044, 3000, (-.32, -.01, -.3), (.32, .5, .34)); b.boots(boots, 'boot', 1.15, 'strap', .006, .018)
    gear = Piece('wardrobe', .0024, (-.36, .42, -.34), (.36, 1.42, .36), 11000, blend=.01); gear.bones = []; b.belt(gear, 'strap', b.WY - .005, .020, .022, .011, 'gold')
    for (a, y, src, mat, s, tz) in ((.62, -.115, 1, 'faceC', .60, 8), (-.62, -.125, 2, 'faceD', .60, -10), (1.75, -.12, 0, 'faceB', .56, 6), (-1.75, -.11, 1, 'faceB', .54, -8), (2.75, -.13, 2, 'faceC', .56, 10)):  # the ones it keeps
        o = V(np.sin(a), 0, np.cos(a)); c = V(0, b.WY + y * k, 0) + o * .178 * k; R_ = euler(-9, np.degrees(a), tz); visage(gear, SRC[src], c, R_, s * k, mat, 'Pelvis'); top = c + R_ @ V(0, .060, .006) * k * s / .6; gear.add(path([top, (top + V(0, b.WY, 0) + o * .15 * k) / 2 + o * .004, V(0, b.WY - .0, 0) + o * .148 * k], .0032 * k), 'thread', 'Pelvis')
    w = J['WeaponL']; n = V(0, .05, 1); mir = Piece('mirror', .0026, w + v(-.17, -.20, -.05), w + v(.17, .20, .13), 4600, 'WeaponL'); c = w + v(0, .02, .05); mir.add(both(ball(c, v(.112, .142, .016)), box(c, v(.2, .2, .02))), 'glass')
    T = np.linspace(0, 2 * np.pi, 34); mir.add(path([c + v(np.sin(t) * .114, np.cos(t) * .144, 0) for t in T], .0105 * k, 2), 'gold', None, .003); [mir.add(ball(c + v(np.sin(t) * .122, np.cos(t) * .153, .003), .0088 * k), 'gold', None, .005) for t in np.linspace(0, 2 * np.pi, 20)[:-1]]; mir.add(path([c + v(-.05, .150, 0), c + v(-.018, .172, .004), c + v(0, .190, .004), c + v(.018, .172, .004), c + v(.05, .150, 0)], [.004, .0105 * k, .0135 * k, .0105 * k, .004]), 'gold', None, .005).add(limb(w + v(-.035, .0, .012), w + v(.035, .0, .012), .010 * k), 'strap').add(box(c - v(0, 0, .012), v(.100, .130, .006), None, .004), 'strap')
    mir.cut(path([c + v(-.06, .13, .02), c + v(-.01, .05, .02), c + v(.03, .02, .02), c + v(.07, -.09, .02)], .0016 * k), .001, 'void'); mir.cut(path([c + v(-.01, .05, .02), c + v(-.05, -.02, .02), c + v(-.085, -.06, .02)], .0014 * k), .001, 'void')
    w = J['WeaponR']; q = lambda x, y, z=0.: w + V(x, y, z) * k; sw = Piece('smallsword', .0026, q(-.10, -.17, -.06), q(.10, .86, .06), 2600, 'WeaponR'); sw.add(plate([(-.0125, .08), (-.0105, .4), (-.0065, .75), (0, .84), (.0065, .75), (.0105, .4), (.0125, .08)], w, (1, 0, 0), (0, 1, 0), .011 * k, 1.), 'steel').add(limb(q(0, -.095), q(0, .07), .0112 * k, .0122 * k), 'strap').add(ball(q(0, -.115), .0185 * k), 'gold', None, .003)
    sw.add(both(less(ball(q(0, .05), v(.052, .036, .052)), ball(q(0, .044), v(.048, .034, .048))), half((0, -1, 0), q(0, .054))), 'gold').add(path([q(.045, .068), q(.060, .02), q(.045, -.05), q(.012, -.105)], .0045 * k), 'gold', None, .003).add(path([q(-.05, .066), q(-.068, .074), q(-.078, .062)], .0062 * k), 'gold', None, .003); [sw.add(ring(q(0, -.08 + i * .018), (.2, 1, 0), .0118 * k, .0026 * k), 'gold', None, .001) for i in range(7)]
    return [head, mask, hair, coat, slv, legs, boots, gear, b.hands('wax', .14), mir, sw]


HEAD_LO = lambda s: V(-.10, s.EL[1] - .15, s.J['Head'][2] - .06); HEAD_HI = lambda s: V(.10, s.EL[1] + .13, s.J['Head'][2] + .17)
