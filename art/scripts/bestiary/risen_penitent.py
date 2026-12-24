"""Renacido (La liturgia carmesí): called back before his turn. He still wears the shroud, answers the prayers half a beat late, and the marks that woke him have not closed."""
import matter as M
from wardrobe import *

b = Body('penitent', 1.54, dict(age=.66, muscle=.34, weight=.06, height=.5), {'*-cheek-volume-decr': 1, '*-cheek-bones-incr': .7, 'neck-scale-vert-incr': .3}, dict(hand_=(.98, 1.18), lowerarm_=(.92, 1.05)), dict(), curl=[.35, .45], elbow=22, open_arms=27)
J, BONES, k, HC = b.J, b.BONES, b.k, b.HC; PLAN = 'biped'; STYLE = dict(stance='claws', stoop=9, crouch=.02, sway=1.8, wide=.92, step=1.16, stiff=.9, jaw=10, lie=.12, pose=dict(look=(-15, 9))); FACE = (None, .50); TURN = 22; POSTER = ('entrance', .55, -26, 3)


def marks(P):
    """Lines traced on him with the blood of another: rings on the arms, three strokes down the breast, runs from the eyes."""
    x, y, z = P.T; t = np.zeros(len(P), np.float32)
    for q in 'LR':
        E, H, A = J['Forearm' + q], J['Hand' + q], J['Arm' + q]
        for a, c in ((A, E), (E, H)): d = c - a; u = (P - a) @ d / (d @ d); near = step(.075 * k, .06 * k, np.linalg.norm(P - a - np.clip(u, 0, 1)[:, None] * d, axis=1)) * (u > 0) * (u < 1); t = np.maximum(t, near * np.max([step(w * (1 + .7 * noise(P, .035, 21)), .3 * w, np.abs(u - h - .030 * noise(P, .05, 4) - .010 * noise(P, .014, 5))) for h, w in ((.22, .012), (.37, .026), (.62, .010), (.76, .022))], 0))
    cx, cy = x / k, y / k - 1.13; cup = np.min([np.abs(cx - h - .10 * (cy + .02)) + .2 * ((cy > hi) | (cy < lo)) for h, hi, lo in ((-.040, .06, -.10), (.0, .08, -.15), (.040, .05, -.08))], 0); t = np.maximum(t, step(.0070, .0035, cup + .003 * noise(P, .02, 8)) * (z > 0) * (np.abs(cy) < .2))
    for e in (b.EL, b.ER): t = np.maximum(t, step(.0062, .0025, np.abs(x - e[0] - .004 * np.sin(y * 60))) * step(e[1] + .004, e[1] - .004, y) * step(e[1] - .080 * k, e[1] - .045 * k, y) * (z > e[2] - .05)); t = np.maximum(t, .85 * step(.021, .009, np.hypot(x - e[0], (y - e[1]) * 1.2)) * (z > e[2] - .03))
    return np.clip(t, 0, 1)
def buried(m, high=.55, tone=(.105, .078, .055)):
    """Soil still on whatever faced up in the grave, and more of it lower down."""
    def paint(s): a = m.paint(s); n = .5 + .5 * fbm(s.P * np.array([1, .28, 1], np.float32), .045, 4, 9); t = np.clip(step(.62, .95, n + .45 * np.clip(s.N[:, 1], 0, 1) * step(.8, 1.3, s.P[:, 1] / k) + .55 * step(high, .02, s.P[:, 1] / k) - .12), 0, 1); return M.mix(a[0], M.C(*tone), .66 * t), a[1] + .2 * t, 0
    return M.Matter(paint, m.relief, m.micro)
linen = M.cloth((.52, .48, .40), (.86, .82, .73), .006, .55); weft = M.cloth((.40, .35, .27), (.72, .66, .54), .005, .8)
def bled(s): a = grave.paint(s); y = s.P[:, 1] / k; t = step(.55, .95, .8 * noise(s.P, (.030, .10, .030), 5) + .75 * step(.32, .06, np.hypot(s.P[:, 0] / k, y - 1.11)) * (s.P[:, 2] > 0)); return M.mix(a[0], M.C(.20, .022, .024), .72 * t), a[1] - .2 * t, 0
grave = buried(linen)
MATS = dict(skin=buried(M.skin((.50, .47, .42), (.38, .30, .29), (.20, .17, .18), marks, (.26, .012, .018)), .25), lip=M.skin((.22, .16, .16), (.18, .10, .10)), eye=M.eye(b.eyes(.0112, .003), (.56, .08, .07), (.60, .55, .48), (0, .1, 1), .40, .3, .9), shroud=M.Matter(bled, grave.relief, grave.micro), band=buried(weft), cord=M.cloth((.24, .19, .13), (.50, .41, .29), .005, .9), void=M.flat((.035, .012, .012), .85), wax=M.metal((.30, .025, .03), (.52, .08, .08), (.10, .01, .01), .4), tooth=M.bone((.60, .52, .36), (.22, .14, .08), 0), lead=M.metal((.20, .205, .22), (.48, .49, .52), (.06, .06, .065), .55))


def pieces():
    v = b.V; at = lambda x, y, z: HC + v(x, y, z); rng = np.random.default_rng(31); body = b.skin('torso', union(b.torso(low=-.1), *[b.arm(q, 0, 1.75, .1) for q in 'LR'], *[ball(J['Clavicle' + q] * .4 + J['Arm' + q] * .6, .12 * k) for q in 'LR']), 'skin', .0042, 9500)
    head = b.head('skin', lip='lip', tris=7200, r=.0112, out=.003); my, fz = b.MO[1], b.z(0, b.MO[1]); head.cut(ball((0, my - .009 * k, fz - .008), v(.0190, .0120, .024)), .004, 'void')
    for i, x in enumerate((-.011, -.0065, -.002, .003, .008, .012)): i != 3 and head.add(limb((x * k, my + .0016, fz - .011 * k), (x * k, my - .0044 * k, fz - .010 * k), .0026 * k, .0020 * k), 'tooth', 'Head')
    # the shroud: over the head and the shoulders, and torn from the hip down
    cowl = b.piece('sudario', .0040, 8200, (-.40, .88, -.36), (.40, 1.98, .40)); b.hood(cowl, 'shroud', (.080, .116), drop=.002, peak=.030, mantle=.135, folds=(6, .010), hem=.17, thick=.0050, ragged=.030, sag=0.); cowl.weigh = b.mantle()
    tun = b.piece('mortaja', .0044, 7600, (-.40, .05, -.40), (.40, 1.42, .40)); b.cover(tun, less(b.torso(low=-.06, high=-.10), union(ball(v(0, 1.13, .16), v(.088, .095, .10)), ball(v(-.13, .98, .06), v(.06, .05, .10)), ball(v(.10, .95, -.13), v(.05, .07, .08)))), 'shroud', .005, .018); b.skirt(tun, 'shroud', b.WY / k + .02, .44, (.112, .205), folds=(9, .018), ragged=.062, flare=.085, thick=.0056, slit=(.52, .66), seed=1.4); tun.weigh = b.follow(.48, drop=.20, back=.24)
    rag = b.piece('jirones', .0040, 3600, (-.36, .20, -.36), (.36, 1.10, .36)); b.skirt(rag, 'band', b.WY / k + .012, .66, (.126, .186), folds=(7, .016), ragged=.080, flare=.055, thick=.0052, slit=(-1.1, .5), seed=4.); rag.weigh = b.follow(.48, drop=.20, back=.24)
    # the bands that kept his arms crossed: some hold, some hang
    band = b.piece('vendas', .0036, 9800, (-.54, .06, -.32), (.54, 1.45, .42), .02)
    for y, tx, tz, m in ((1.245, 6, 16, 'band'), (1.215, -5, -19, 'band'), (1.025, 4, -10, 'band'), (.985, -4, 7, 'shroud'), (.955, 3, -4, 'band')): b.cover(band, both(box(v(0, y, 0), v(.30, .0165, .30), euler(tx, 0, tz), .002), b.torso(low=-.02, high=-.03)), m, .015, .007, .0012, 'Chest' if y > 1.1 else 'Spine')
    def wrap(a, c, ts, r, bone, wide=.0135):
        for i, t in enumerate(ts): p = a * (1 - t) + c * t; d = unit(c - a); n = unit(d + rng.normal(size=3) * .22); b.cover(band, both(disc_(p, n, wide * k), limb(a, c, r * k)), 'band' if i % 3 else 'shroud', .004 + .002 * (i % 2), .0066, .0010, bone)
    for q, s in (('L', 1), ('R', -1)):
        A, E, H, K, An = (J[n + q] for n in ('Arm', 'Forearm', 'Hand', 'Shin', 'Foot')); wrap(E, H, (.42, .54, .66, .90, .99) if s > 0 else (.12, .24, .88, .98), .062, 'Forearm' + q); wrap(A, E, (.42, .55, .66) if s < 0 else (.60, .72), .072, 'Arm' + q); wrap(K, An, (.30, .42, .53, .64, .86, .96) if s > 0 else (.52, .63, .74, .86, .95), .080, 'Shin' + q, .017)
        p = H * .9 + E * .1 + v(.026 * s, 0, 0); band.add(path([p, p + v(.018 * s, -.050, -.012), p + v(.010 * s, -.12, .006), p + v(.024 * s, -.19 - .05 * (s > 0), -.010)], [.0110 * k, .0125 * k, .0110 * k, .0030 * k], 6, ((1, 0, .2), .26)), 'band', 'Forearm' + q, .003)
    legs = b.skin('piernas', union(*[b.leg(q, .1, 1.95, .1) for q in 'LR']), 'skin', .0046, 4200); foot = b.skin('pies', union(*[union(limb(J['Foot' + q], J['Toes' + q] + v(0, 0, .07), .06 * k), limb(J['Foot' + q] + v(0, .05, 0), J['Foot' + q] - v(0, .05, .02), .055 * k)) for q in 'LR']), 'skin', .0036, 2800)
    # cords, the lead tag of the ossuary and the seal of wax she opened on him
    gear = Piece('cuerdas', .0028, v(-.26, .60, -.26), v(.26, 1.45, .32), 5200, blend=.01); gear.bones = []; [b.rope(b.WY + y * k, r, .0070, 'cord', gear, 'Spine', .02) for y, r in ((-.004, .030), (-.022, .033))]
    kn = V(.050 * k, b.WY - .030 * k, 0); kn[2] = tun.fall((kn[0], kn[1], .6), (0, 0, -1), .7)[2] + .014 * k; gear.add(ball(kn, .0155 * k), 'cord', 'Pelvis', .004); [gear.add(path([kn, kn + v(x, -.07, .012), kn + v(x * 1.4, -.16 - .04 * i, .010)], [.0066 * k, .0060 * k, .0070 * k]), 'cord', 'Pelvis', .002) for i, x in enumerate((.016, -.014))]
    nk = [V(np.sin(t) * .080 * k, b.NY - (.010 + .105 * max(0, np.cos(t)) ** 1.6) * k, 0) for t in np.linspace(-np.pi, np.pi, 26)]; nk = [p + V(0, 0, (cowl.fall((p[0], p[1], .6), (0, 0, -1), .7)[2] + .006) if np.cos(t) > .2 else np.cos(t) * .085 * k - .01) for p, t in zip(nk, np.linspace(-np.pi, np.pi, 26))]; gear.add(path(nk, .0040 * k, 3), 'cord', 'Chest'); tg = nk[13]
    gear.add(plate([(-.020 * k, .0), (.020 * k, .0), (.021 * k, -.048 * k), (0, -.060 * k), (-.021 * k, -.048 * k)], tg + v(0, -.004, .006), (1, 0, 0), (0, 1, .1), .0060 * k, .25), 'lead', 'Chest'); [gear.cut(box(tg + v(-.010 + .0068 * i, -.024, .010), v(.0013, .011, .004), None, .0004)) for i in range(4)]
    sl = V(-.066 * k, b.NY - .165 * k, 0); sl[2] = max(body.fall((sl[0], sl[1], .6), (0, 0, -1), .7)[2], cowl.fall((sl[0], sl[1], .6), (0, 0, -1), .7)[2]) + .004; gear.add(ball(sl, v(.021, .021, .0075)), 'wax', 'Chest', .002).add(ring(sl + v(0, 0, .005), (0, 0, 1), .0125 * k, .0024 * k), 'wax', 'Chest', .001); [gear.add(path([sl, sl + v(.006 * i, -.020, .002), sl + v(.008 * i, -.046 - .012 * i, .0)], [.0060 * k, .0050 * k, .0058 * k]), 'wax', 'Chest', .003) for i in (-1, 1)]
    return [body, head, cowl, tun, rag, band, legs, foot, gear, b.hands('skin', .3, .003, 4200)]


def disc_(p, n, half_w): n = unit(n); return both(both(ball(p, .3), half(n, p + n * half_w)), half(-n, p - n * half_w))
