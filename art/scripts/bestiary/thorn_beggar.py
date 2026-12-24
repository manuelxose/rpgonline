"""Mendigo de las espinas (ASHES-MON-029, 1×1): nobody gave him a blanket, so the moor did. Now it will not let go."""
import matter as M
from wardrobe import *

b = Body('beggar', 1.40, dict(age=.85, muscle=.35, weight=.25, height=.35), {'*-cheek-volume-decr': 1, '*-cheek-bones-incr': 1, 'nose-hump-incr': .7, 'nose-scale-vert-incr': .5, '*-eye-bag-incr': 1, 'chin-prognathism-incr': .5, 'head-age-incr': .8}, dict(hand_=(1.12, 1.18)), curl=[.45, .8], elbow=46, open_arms=17)
J, BONES, k, HC = b.J, b.BONES, b.k, b.HC; PLAN = 'biped'; STYLE = dict(stance='claws', stoop=27, sway=1.5, step=.94, wide=1.0, jaw=16, lie=.13, pose=dict(r=(-.20, .10, .14), l=(.17, -.02, .22), w=(.2, .1, 1), look=(-12, 0))); FACE = (None, .52); TURN = 26; POSTER = ('ranged', .45, -30, 3)
turf = M.cloth((.105, .090, .060), (.27, .245, .165), .012, 1.)
def heath(s):
    """Matted peat and roots, with the bloom of the heather on top."""
    a = turf.paint(s); m = step(.0, .55, fbm(s.P, .06, 4, 5)); f = step(.42, .16, cells(s.P, .019, 4)[0]) * step(-.1, .45, noise(s.P, .10, 8)); rgb = M.mix(a[0], M.C(.13, .19, .07), .55 * m); return M.mix(rgb, M.mix(M.C(.28, .10, .26), M.C(.56, .30, .50), np.clip(.5 + s.N[:, 1], 0, 1)), .85 * f), .95, 0
MATS = dict(heath=M.Matter(heath, lambda P: .006 * fbm(P, .03, 3, 5) + .004 * step(.42, .16, cells(P, .019, 4)[0])), sprig=M.Matter(lambda s: (M.mix(M.C(.10, .13, .05), M.C(.27, .30, .13), np.clip(.5 + .8 * noise(s.P, .03, 2), 0, 1)), .85, 0)), bloom=M.Matter(lambda s: (M.mix(M.C(.30, .09, .28), M.C(.68, .40, .62), np.clip(.5 + .5 * s.N[:, 1] + .3 * noise(s.P, .01, 3), 0, 1)), .8, 0)), thorn=M.horn((.13, .08, .05), (.52, .38, .24)), rag=M.cloth((.20, .17, .13), (.42, .37, .29), .009, 1.), rag2=M.cloth((.13, .12, .14), (.29, .27, .29), .009, 1.), glove=M.leather((.17, .115, .07), (.42, .31, .20)), thread=M.cloth((.40, .34, .24), (.70, .62, .48), .004, .4), skin=M.skin((.50, .40, .32), (.44, .24, .19), (.22, .15, .12)), lip=M.skin((.34, .22, .19), (.3, .15, .13)), eye=M.eye(b.eyes(.0105), (.62, .60, .30), (.70, .64, .48), (0, .1, 1), .5, .3), hair=M.hair((.26, .24, .21), (.62, .59, .52), crown=b.HC), rust=M.iron(1.1, (.24, .22, .21)), rope=M.cloth((.30, .24, .15), (.55, .47, .32), .008, .9), void=M.flat((.015, .012, .01), .9), bowl=M.wood((.16, .11, .07), (.38, .28, .19)))


def briar(pc, pts, r, bone, seed=0, every=.028):
    """A bramble stem and its thorns."""
    rng = np.random.default_rng(seed); pc.add(path(pts, [r * (1 - .5 * i / (len(pts) - 1)) for i in range(len(pts))], 6), 'thorn', bone, .002); c = curve(pts, 10); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]
    for t in np.arange(every, L[-1], every): p = V(*[np.interp(t, L, c[:, a]) for a in range(3)]); i = min(np.searchsorted(L, t), len(c) - 1); d = unit(np.cross(c[i] - c[i - 1], rng.normal(size=3))); pc.add(limb(p, p + d * r * rng.uniform(2.4, 3.8), r * .62, .0009), 'thorn', bone, .002)


def pieces():
    v = b.V; at = lambda x, y, z: HC + v(x, y, z); rng = np.random.default_rng(29); S = b.form
    head = b.head('skin', lip='lip', brow='hair', tris=7600); head.cuts(ball(at(.060, -.050, .058), v(.020, .034, .024)), .014 * k)
    hair = Piece('greñas', .0030, at(-.17, -.28, -.2), at(.17, .21, .16), 5600, blend=.012)
    for i in range(46): a = .75 + (2 * np.pi - 1.5) * i / 45; o = V(np.sin(a), 0, np.cos(a)); L = rng.uniform(.12, .24) * k; q = head.fall(at(0, rng.uniform(.030, .066), -.012) + o * .3, -o, .5); w = rng.uniform(-.016, .016, 3); hair.add(path([q - o * .004 + V(0, .006, 0), q + o * .007 - V(0, .014, 0), q + o * .020 - V(0, L * .5, 0) + w, q + o * .016 - V(0, L, 0) + w * 1.5], [.0040, .0085 * k, .0065 * k, .0012], 5), 'hair', 'Head', .004)
    for i in range(20): x = rng.uniform(-1, 1); q = V(*b.MO) + v(x * .046, -.028 - .012 * (1 - abs(x)), -.010 - .036 * abs(x)); L = rng.uniform(.07, .15) * (1.25 - abs(x)); hair.add(path([q, q + v(x * .010, -L * .5, .016), q + v(x * .006, -L, .008)], [.0070 * k, .0058 * k, .0011 * k], 4), 'hair', 'Jaw', .003)
    tunic = b.piece('harapos', .0046, 7500, (-.44, .10, -.40), (.44, 1.55, .42)); b.cover(tunic, b.torso(high=.0), 'rag', .005, .028); b.skirt(tunic, 'rag', hem=.34, r=(.112, .20), folds=(9, .020), ragged=.080, thick=.0065); b.skirt(tunic, 'rag2', hem=.22, r=(.106, .185), folds=(8, .018), ragged=.060, thick=.0060, seed=2.); tunic.weigh = b.follow(.4)
    slv = b.piece('mangas', .0046, 4200, (-.60, .4, -.36), (.60, 1.6, .46)); b.sleeves(slv, 'rag2', 0, 1.55, .006, .026, .092)
    # the heather: a mantle of turf over the back and shoulders, cropped like a sod
    cape = b.piece('brezal', .0056, 12500, (-.50, .16, -.62), (.50, 1.66, .34), blend=.03); b.cape(cape, 'heath', hem=.36, r=(.150, .270), open_=(2.25, 1.25), folds=(6, .022), ragged=.055, thick=.017, z0=-.012); cape.add(both(less(ball(v(0, 1.30, -.03), v(.205, .150, .175)), ball(v(0, 1.27, -.005), v(.178, .150, .152))), half((0, .25, 1), v(0, 1.36, .055))), 'heath', None, .03 * k).add(ball(v(-.04, 1.33, -.150), v(.110, .085, .080)), 'heath', None, .04 * k); bare = cape.d.copy(); hang = b.hang(); cape.weigh = hang
    for i in range(120):  # tufts: dark sprigs crowned with flower
        a = rng.uniform(-2.1, 2.1); y = rng.uniform(.42, 1.36) if i % 3 else rng.uniform(1.15, 1.42); o = V(np.sin(a), .15 if y < 1.15 else .7, -np.cos(a)); o = unit(o); p = cape.fall(v(0, y, -.03) + o * .5, -o, .6, bare)
        if abs(cape.sample(p[None].astype(F))[0]) > .012: continue  # it fell where the cloak is open
        e = unit(o + rng.normal(size=3) * .35 + V(0, .35, 0)); L = rng.uniform(.022, .050) * k; cape.add(path([p - o * .006, p + e * L * .6, p + e * L], [.0052, .0045, .0040], 3), 'sprig', None, .003); i % 2 == 0 and cape.add(ball(p + e * L, rng.uniform(.0065, .0105) * k), 'bloom', None, .002)
    roots = Piece('zarzas', .0030, v(-.62, .10, -.55), v(.62, 1.66, .46), 12000, blend=.004); roots.weigh = None
    for i, (pts, r, bn) in enumerate((
        ([(.16, 1.24, -.12), (.20, 1.22, .04), (.10, 1.12, .155), (-.06, 1.00, .16), (-.16, .92, .06), (-.15, .88, -.09)], .0095, 'Chest'), ([(-.17, 1.28, -.10), (-.19, 1.24, .05), (-.07, 1.14, .16), (.08, 1.02, .165), (.17, .95, .05)], .0085, 'Chest'),
        ([(.06, 1.36, -.15), (.14, 1.52, -.14), (.24, 1.58, -.05), (.30, 1.50, .02)], .0095, 'Chest'), ([(-.10, 1.36, -.16), (-.20, 1.50, -.20), (-.32, 1.47, -.16), (-.38, 1.36, -.08)], .0095, 'Chest'), ([(-.02, 1.36, -.20), (-.03, 1.54, -.27), (.06, 1.62, -.30), (.12, 1.55, -.34)], .0085, 'Chest'))): briar(roots, [v(*p) for p in pts], r * k, bn, i)
    for q, m in (('L', 1), ('R', -1)): A, E, H = J['Arm' + q], J['Forearm' + q], J['Hand' + q]; d = unit(H - E); u = unit(np.cross(d, V(0, 0, 1))); w_ = np.cross(d, u); briar(roots, [E + (H - E) * t + (u * np.cos(t * 11) + w_ * np.sin(t * 11)) * (.052 - .010 * t) * k for t in np.linspace(.0, .92, 12)], .0062 * k, 'Forearm' + q, 7 + m)
    legs = b.piece('piernas', .0048, 5200, (-.3, -.01, -.28), (.3, .9, .34)); b.cover(legs, union(*[b.leg(q, .1, 1.95, .11) for q in 'LR']), 'rag', .003, .020); b.boots(legs, 'rag2', 1.55, 'glove', .006, .022)
    for q in 'LR':
        for i in range(6): t = 1.12 + .14 * i; b.cover(legs, both(b.leg(q, t, t + .06, .10), half((.0, 1, 0), (0, 9, 0))), 'rope', .018, .009, .003, 'Shin' + q)
    hands = b.hands('glove', .22)
    for q, m in (('L', 1), ('R', -1)):  # the seams of the gloves
        H, W = J['Hand' + q], J['Weapon' + q]; p0, p1 = H * 1.1 - W * .1, H * .35 + W * .65; o = unit(V(m, .3, .5)); c = [hands.fall(p0 * (1 - t) + p1 * t + o * .12, -o, .25) for t in np.linspace(0, 1, 7)]; hands.add(path(c, .0024 * k, 3), 'thread', 'Hand' + q); [hands.add(limb(p + v(.007, .004, 0), p - v(.007, .004, 0), .0019 * k), 'thread', 'Hand' + q) for p in c]
    gear = Piece('gear', .0030, v(-.30, .45, -.30), v(.32, 1.2, .34), 5200, blend=.01); gear.bones = []; [b.rope(b.WY + y * k, r, .0090, 'rope', gear, 'Spine', .025) for y, r in ((.010, .142), (-.012, .146))]
    c = v(.165, .80, .075); gear.add(less(ball(c, v(.050, .036, .050)), ball(c + v(0, .014, 0), v(.042, .034, .042))), 'bowl', 'Pelvis').add(path([c + v(-.03, .02, -.02), V(.13 * k, b.WY, .04)], .005 * k), 'rope', 'Pelvis')
    c = v(-.160, .80, .055); gear.add(less(limb(c + v(0, .05, 0), c - v(0, .075, 0), .042 * k, .030 * k), limb(c + v(0, .09, 0), c - v(0, .03, 0), .033 * k, .024 * k)), 'glove', 'Pelvis').add(ring(c + v(0, .046, 0), (0, 1, 0), .043 * k, .006 * k), 'thread', 'Pelvis')
    def dart(pc, p, d, L, bone=None): d = unit(d); pc.add(limb(p, p + d * L * .72, .0055 * k, .0050 * k), 'thorn', bone).add(gem(p + d * L * .80, d, .0105 * k, L * .24, L * .10, 4, .3), 'rust', bone, .002).add(ring(p + d * L * .70, d, .0070 * k, .0026 * k), 'rope', bone); s = unit(np.cross(d, (0, .2, 1))); [pc.add(path([p + d * L * .02, p + d * L * .10 + s * m * .016 * k, p + d * L * .22 + s * m * .003 * k], [.002, .0058 * k, .0015], 3, (np.cross(d, s), .3)), 'heath', bone) for m in (1, -1)]
    for i in range(5): dart(gear, c + v(rng.uniform(-.02, .02), .155 + .02 * rng.random(), rng.uniform(-.02, .02)), V(rng.uniform(-.1, .1), -1, rng.uniform(-.1, .1)), .17 * k, 'Pelvis')
    w = J['WeaponR']; d1 = Piece('dardo', .0026, w + v(-.05, -.16, -.05), w + v(.05, .26, .05), 1500, 'WeaponR'); dart(d1, w - v(0, .09, 0), V(0, 1, 0), .30 * k)
    return [head, hair, tunic, slv, cape, roots, legs, hands, gear, d1]
