"""Ivenna, la Sacerdotisa del Cáliz (La liturgia carmesí): she buried her brother twice, and the second time he weighed nothing. She sings with her eyes shut in gold and pays in advance."""
import matter as M
from wardrobe import *

b = Body('ivenna', 1.66, dict(gender=.02, age=.56, muscle=.3, weight=.22, proportions=.72, height=.72, cupsize=.4), {'head-oval': .5, '*-cheek-bones-incr': .6, '*-cheek-volume-decr': .6, 'neck-scale-vert-incr': .6}, dict(hand_=(.92, 1.14)), dict(), {'Orrery': ('WeaponL', lambda j: j['WeaponL'] + (0, .27, 0))}, curl=[1., 1.], elbow=26, open_arms=17)
J, BONES, k, HC = b.J, b.BONES, b.k, b.HC; PLAN = 'biped'; STYLE = dict(stance='caster', robe=True, stoop=-1, step=1.04, sway=.8, jaw=9, lie=.13, pose=dict(l=(.105, .10, .25), v=(0, 1, .02), vz=(0, 0, 1), r=(-.23, .0, .10), w=(-.10, .97, .10))); FACE = (None, .54); TURN = 20; POSTER = ('cast', .5, -26, 3)


def band(y, y0, w): return step(w, w * .55, np.abs(y - y0))
def hem_(P):
    """Gold thread: a border at the foot, and vines that climb from it."""
    y = P[:, 1] / k; return np.clip(band(y, .052, .008) + band(y, .155, .005) + step(.150, .140, y) * step(.056, .062, y) * M.vines(P, .034, 6) + .8 * step(.36, .16, y) * M.vines(P, .052, 4) * (noise(P, .16, 1) > .05), 0, 1)
def stole(P):
    """Crosses of drops, one under another, and a fringe line."""
    y = P[:, 1] / k; q = np.abs((y % .095) - .0475); x = np.abs(np.abs(P[:, 0]) - (.060 * k + .075 * k * step(.98, .30, y))); return np.clip(step(.0050, .0030, np.abs(x - .021)) + step(.0045, .0025, np.abs(np.hypot(x, q) - .016)) + step(.0032, .0016, x) * step(.034, .030, q) * (q > .018), 0, 1)
def engraved(tone, light, dark, size=.030, seed=3, rough=.30, deep=.82):
    """Noble metal cut with the burin: the winding lines are deep and hold the dirt."""
    m = M.metal(tone, light, dark, rough); cut = lambda P: M.vines(P, size, seed)
    def paint(s): a = m.paint(s); g = cut(s.P) * deep; return M.mix(a[0], M.C(*dark) * .7, g), a[1] + .25 * g, 1.
    return M.Matter(paint, None, lambda P: m.micro(P) - .0029 * deep * cut(P))
def dipped(m, tone, at, r):
    """The glove that goes into the cup comes out of another colour."""
    def paint(s): a = m.paint(s); t = step(r, r * .45, np.linalg.norm(s.P - at, axis=1) + .02 * noise(s.P, .03, 3)); return M.mix(a[0], M.C(*tone), .85 * t), a[1] - .34 * t, 0.
    return M.Matter(paint, m.relief, m.micro)
glove = M.leather((.10, .065, .068), (.26, .17, .16))
MATS = dict(skin=M.skin((.72, .66, .63), (.56, .40, .39), (.33, .25, .29)), lip=M.skin((.34, .05, .07), (.26, .03, .05), (.12, .02, .03)), gold=engraved((.50, .37, .18), (.90, .74, .44), (.09, .055, .03)), mask=engraved((.56, .42, .21), (.93, .78, .48), (.10, .06, .032), .017, 9, .27, .34), rim=M.metal((.62, .46, .21), (.95, .80, .48), (.10, .06, .03), .32), tear=M.crystal((.24, .012, .022), (.70, .07, .08), (.30, .012, .020), .55),
            coal=M.cloth((.070, .062, .068), (.205, .185, .190), .006, .45, hem_), garnet=M.cloth((.185, .022, .034), (.42, .075, .085), .006, .45, lambda P: hem_(P) * (P[:, 1] < .2 * k)), veil=M.cloth((.13, .016, .026), (.33, .055, .066), .005, .2), stole=M.cloth((.215, .026, .040), (.46, .085, .092), .005, .25, stole), under=M.cloth((.055, .048, .053), (.16, .14, .145), .005, .3),
            void=M.flat((.03, .012, .012), .9), glove=dipped(glove, (.30, .015, .022), J['WeaponR'], .13 * k), blood=M.crystal((.22, .006, .012), (.78, .05, .05), (.62, .022, .030), .9), steel=M.iron(.05, (.40, .39, .40), .3), thread=M.crystal((.32, .01, .02), (.80, .08, .08), (.55, .02, .03), .8))


def pieces():
    v = b.V; at = lambda x, y, z: HC + v(x, y, z); rng = np.random.default_rng(24)
    head = b.head('skin', eye=None, lip='lip', tris=6200); nk = lambda y: V(0, b.NY + y * k, J['Neck'][2] + .004 * k); head.cut(less(box(nk(-.06), v(.2, .125, .2)), limb(nk(-.13), nk(.10), .0565 * k, .0490 * k)), .003)  # thinner inside the hoops than they are
    # the mask: a sleeping face beaten in silver-gilt, from the brow to the wings of the nose
    ey = b.EL[1]; mk = Piece('mascara', .0019, at(-.115, -.10, -.05), at(.115, .145, .17), 7600, 'Head', blend=.01)
    low = lambda x, y, z: ey - F(.030 * k) - F(.034 * k) * step(.010 * k, .030 * k, np.abs(x)) * step(.086 * k, .055 * k, np.abs(x)) - y  # an arch over the mouth, points down the cheeks
    face = both(box(at(0, .035, .07), v(.092, .125, .10), None, .002), Prim(at(-.12, -.14, -.1), at(.12, .2, .2), low)); mk.shell(head, .0052 * k, .0050 * k, face, 'mask', None, .0011 * k)
    for s, (c, r) in zip((1, -1), b.eyes()):
        c = V(*c); z = b.z(c[0], c[1]); mk.add(ball((c[0], c[1] + .001 * k, z - .004 * k), v(.0205, .0125, .0145)), 'mask', None, .004 * k)
        lid = [(c[0] + x * k * s, c[1] + y * k) for x, y in ((-.0195, -.0008), (-.010, -.0058), (.0, -.0076), (.010, -.0062), (.0205, .0005))]; mk.cut(path([(x, y, mk.fall((x, y, .4), (0, 0, -1))[2]) for x, y in lid], .0011 * k, 5), .0006, 'void')
        brow = [(c[0] + x * k * s, c[1] + y * k) for x, y in ((-.022, .0165), (-.004, .0225), (.016, .0205), (.033, .0120))]; mk.add(path([(x, y, mk.fall((x, y, .4), (0, 0, -1))[2] + .0006) for x, y in brow], [.0016 * k, .0026 * k, .0022 * k, .0010 * k], 5), 'rim', None, .002)
        for x0, L, r_ in ((.002, .062, .0019), (.010, .034, .0014)):  # what she has wept has set hard
            pts = [(c[0] + (x0 + .004 * t * np.sin(5 * t)) * k * s, c[1] - (.007 + L * t) * k) for t in (0, .35, .7, 1)]; F_ = lambda x, y: max(mk.fall((x, y, .4), (0, 0, -1))[2] if y > ey - .060 * k else 0, head.fall((x, y, .4), (0, 0, -1))[2]); q = [(x, y, F_(x, y) + .0008) for x, y in pts]; mk.add(path(q, [r_ * k * .7, r_ * k, r_ * k, r_ * 1.2 * k], 5), 'tear').add(ball(q[-1], v(r_ * 1.9, r_ * 2.8, r_ * 1.7)), 'tear', None, .0015)
    c = V(0, ey + .075 * k, 0); c[2] = mk.fall((0, c[1], .4), (0, 0, -1))[2]; mk.add(gem(c + v(0, 0, .002), (0, 1, .12), .0088 * k, .018 * k, .024 * k, 6, .2), 'tear'); mk.add(ring(c, (0, .15, 1), .0135 * k, .0022 * k, 1.4), 'rim', None, .002)
    # coif and veil
    vl = Piece('velo', .0038, at(-.36, -.98, -.44), at(.36, .16, .16), 7800); C = at(0, .012, -.010)
    def drape(x, y, z):
        x, y, z = (x - F(C[0])) / F(k), (y - F(C[1])) / F(k), (z - F(C[2])) / F(k); q = np.sqrt((x / F(.0935)) ** 2 + (y / F(.1155)) ** 2 + (z / F(.112)) ** 2); hole = np.sqrt((x / F(.078)) ** 2 + ((y + F(.022)) / F(.108)) ** 2) - 1; front_ = np.where(z > .0, -hole * F(.075), F(-.05)); cap = np.maximum(np.maximum(np.abs(q - 1) * F(.1) - F(.0044), front_), F(-.02) - y)
        u = np.clip((F(.01) - y) / F(.80), 0, 1); a = np.arctan2(x, -(z - F(.03) * u)); r = .100 + .070 * step(.03, .24, u) + .090 * u + (.001 + .018 * step(.04, .5, u)) * np.sin(9 * a + 1.4 * np.sin(2 * a)) + .005 * u * np.sin(21 * a + 4 * u); R = np.sqrt((x * F(.98)) ** 2 + (z * F(1.02)) ** 2)
        low = -.79 + .05 * np.cos(2 * a) + .018 * np.sin(7 * a) + .010 * np.sin(19 * a); side = (np.abs(a) - (1.72 - .62 * step(.0, .30, u) - .10 * u + .04 * np.sin(16 * y))) * R; fall = np.maximum(np.maximum(np.abs(R - r) - F(.0044), side), np.maximum(low - y, y - F(.02))); return np.minimum(cap, fall) * F(.76 * k)
    vl.add(Prim(at(-.34, -.94, -.42), at(.34, .15, .14), drape), 'veil')
    def hang(P): y = (P[:, 1] - b.NY) / k; hd = step(.0, .09, y); lw = step(-.14, -.48, y); lo = step(-.45, -.75, y); return {'Head': hd, 'Chest': (1 - hd) * (1 - lw), 'Cape': (1 - hd) * lw * (1 - lo), 'Hem': (1 - hd) * lw * lo}
    vl.weigh = hang
    # diadem: the rays of a monstrance, with her where the host would be
    di = Piece('diadema', .0023, at(-.31, -.10, -.18), at(.31, .36, .15), 9500, 'Head', blend=.006); T = euler(-9); B0 = at(0, .058, -.010); bd = lambda t, r=1., y=0.: B0 + T @ V(np.sin(t) * .0945 * r, y, np.cos(t) * .1155 * r) * k
    for y0, rr in ((0, .0054), (.021, .0036)): di.add(path([bd(t, 1, y0) for t in np.linspace(0, 2 * np.pi, 40)], rr * k, 2), 'rim')
    for i in range(24): t = i * 2 * np.pi / 24; di.add(ball(bd(t, 1.02, .0105), .0058 * k), 'tear' if i % 4 == 0 else 'rim', None, .001)
    O = at(0, .040, -.088); X = lambda a, r, z=0.: O + T @ V(np.sin(a) * r, np.cos(a) * r, z) * k
    for r, rr in ((.128, .0050), (.144, .0034)): di.add(path([X(a, r) for a in np.linspace(-2.02, 2.02, 34)], rr * k, 3), 'rim')
    for i in range(-9, 10):
        a = i * .222; L = (.108 if i % 2 == 0 else .066) * (1 - .035 * abs(i)); w = .0072 if i % 2 == 0 else .0056
        if i % 2 == 0: di.add(gem(X(a, .138), X(a, 1) - X(a, 0), w * 1.05 * k, L * k, .016 * k, 4, .12, np.pi / 4), 'gold'); di.add(ball(X(a, .136, .006), .0070 * k), 'tear', None, .001)
        else: di.add(path([X(a + .030 * np.sin(6.5 * t) * (1 - .5 * t), .140 + L * t) for t in np.linspace(0, 1, 7)], [w * k, w * k, w * .95 * k, w * .85 * k, w * .7 * k, w * .5 * k, .0008], 4), 'gold', None, .002)
    for s in (1, -1): di.add(path([X(1.95 * s, .136), at(.108 * s, .010, -.055), bd(1.45 * s, 1.0, .004)], .0048 * k, 5), 'rim', None, .003).add(path([bd(1.30 * s, 1.04, -.004), at(.106 * s, -.020, .024), at(.104 * s, -.070, .026)], .0018 * k, 5), 'rim').add(gem(at(.104 * s, -.088, .026), (0, 1, 0), .0072 * k, .016 * k, .024 * k, 6), 'tear')
    # three robes, one over another: garnet to the floor, charcoal open in front, and a short garnet peplum
    robe = b.piece('tunica', .0046, 8200, (-.48, 0, -.48), (.48, 1.55, .48)); b.cover(robe, b.torso(high=.0), 'garnet', .003, .022); b.skirt(robe, 'garnet', hem=.012, r=(.100, .285), folds=(15, .021), ragged=.006, power=1.15, flare=.105, thick=.0070); robe.weigh = b.follow(.32)
    over = b.piece('manto', .0046, 9600, (-.50, 0, -.50), (.50, 1.55, .50)); b.cover(over, less(b.torso(low=-.02, high=-.030), union(*[b.arm(q, .7, 1.9, .085) for q in 'LR'])), 'coal', .012, .020); over.cut(limb(v(0, b.NY / k - .02, .15), v(0, b.WY / k + .05, .17), .030 * k, .010 * k), .004); b.skirt(over, 'coal', hem=.050, r=(.116, .312), folds=(10, .022), ragged=.010, power=1.15, flare=.112, thick=.0060, slit=(0, .40)); b.skirt(over, 'garnet', b.WY / k + .024, .70, (.130, .232), folds=(12, .013), ragged=.016, flare=.075, thick=.0056, slit=(0, .62), seed=1.)
    def lies(x, y, near=((0, 0),)):
        """How far out the robes come at a place, or about it; where one of them is open it does not count."""
        z = np.arange(.45 * k, .02, -.001)
        return max(z[i[0]] for g in (over, robe) for e, h in near if len(i := np.flatnonzero(g.sample(np.stack([z * 0 + (x + e) * k, z * 0 + (y + h) * k, z], 1).astype(F)) <= 0)))
    for s in (1, -1):  # the stole, from the collar to below the knee
        q = [];
        for y in (1.300, 1.20, 1.10, 1.02, .90, .75, .60, .45, .33): x = (.056 + .075 * step(.98, .30, y)) * s; q.append(V(x * k, y * k, lies(x, y) + .007 * k if y > .98 else lies(x, y, [(e, h) for e in (-.034, -.017, 0, .017, .034) for h in (-.05, 0, .05)]) + .009 * k))  # over whatever fold stands out most
        over.add(path(q, [.029 * k] * 3 + [.027 * k] * 2 + [.031 * k] * 2 + [.034 * k, .035 * k], 6, ((0, .12, 1), .16)), 'stole'); e = q[-1]
        for i in range(7): x = (-.030 + .010 * i) * k; over.add(path([e + (x, -.002, 0), e + (x * 1.05, -.030 * k, .004), e + (x * 1.1, -.058 * k, .006)], [.0036 * k, .0034 * k, .0042 * k], 4), 'rim')
    over.weigh = b.follow(.33); over.weigh.bare = less(over.weigh.bare, box((0, b.WY - .30 * k, 0), (1, .33 * k, 1)))
    slv = b.piece('mangas', .0042, 6400, (-.55, .45, -.34), (.55, 1.52, .34)); b.sleeves(slv, 'garnet', 0, 1.86, .003, .014, .07)
    for q, s in (('L', 1), ('R', -1)):
        A, E, H = J['Arm' + q], J['Forearm' + q], J['Hand' + q]; slv.add(less(ball(A + v(.010 * s, .010, 0), v(.069, .060, .070)), ball(A + v(.004 * s, -.004, 0), v(.056, .052, .057))), 'coal', 'Arm' + q, .012); b.cover(slv, b.arm(q, .1, 1.05, .078), 'coal', .012, .018, 0, 'Arm' + q); d = H - E
        out = path([E + v(0, .015, 0), E * .55 + H * .45 + v(0, -.010, -.020), H * .86 + E * .14 + v(0, -.012, -.075), H * .80 + E * .20 + v(0, .0, -.205)], [.054 * k, .062 * k, .080 * k, .092 * k], 7, ((1, 0, 0), .46)); lip_ = half((0, -1, .0), H * .90 + E * .10); slv.add(both(both(less(out, grow(out, -.0100)), lip_), half((0, 0, -1), H * .80 + E * .20 + v(0, 0, -.196))), 'coal', 'Forearm' + q, .004)  # open at its end, as a bell
    # collar: a gorget of three hoops, and a yoke of engraved plate hung with drops
    co = b.piece('collar', .0034, 9000, (-.24, 1.10, -.22), (.24, 1.56, .24), .02); co.bones = [(ball(v(0, b.NY / k + .055, 0), v(.09, .02, .09)), 'Neck'), (box(v(0, b.NY / k - .09, 0), v(.22, .09, .2)), 'Chest')]; ny = b.NY
    for i, (y, r) in enumerate(((.058, .0600), (.036, .0640), (.012, .0720))): c = (J['Neck'] * (1 - i / 3) + J['Neck'] * (i / 3)) * (0, 0, 1) + V(0, ny + y * k, .004 * k - .004 * i); u = unit(V(0, 1, .26)); co.add(both(less(limb(c - u * .014 * k, c + u * .014 * k, r * k), limb(c - u * .05, c + u * .05, (r - .0065) * k)), box(c, v(.1, .0125, .1), euler(15), .002)), 'gold', None, .001).add(ring(c + u * .0125 * k, u, r * k, .0032 * k), 'rim', None, .001)
    yk = lambda x, y, z: np.sqrt((x / F(.190 * k)) ** 2 + ((y - F(ny + .020 * k)) / F(.170 * k)) ** 2) - 1; co.shell(b.form, .030 * k, .0065 * k, both(Prim(v(-.2, 1.1, -.2), v(.2, 1.6, .2), lambda x, y, z: yk(x, y, z) * F(.12) + 0 * z), both(box((0, ny - .06 * k, 0), v(.165, .088, .2), None, .002), half((0, 1, 0), (0, ny + .010 * k, 0)))), 'gold', None, .0026 * k)
    line = []
    for x in np.linspace(-.150, .150, 11): y = ny / k + .020 - .170 * np.sqrt(max(0, 1 - (x / .190) ** 2)); p = co.fall(v(x, y + .012, .6), (0, 0, -1), .7); line.append(p)
    for i, p in enumerate(line): L = (.028 + .020 * np.cos((i - 5) / 5 * 1.5)) * k; co.add(ball(p + v(0, -.004, .004), .0066 * k), 'rim', None, .002).add(limb(p + v(0, -.006, .004), p + V(0, -.016 * k, .008), .0016 * k), 'rim').add(gem(p + V(0, -.018 * k - L * .35, .008), (0, 1, 0), .0078 * k, L * .35, L * .75, 6, .1, i), 'tear')
    c = co.fall(v(0, ny / k - .075, .6), (0, 0, -1), .7); co.add(ring(c + v(0, 0, .004), (0, .15, 1), .024 * k, .0042 * k, 1.3), 'rim', None, .002).add(ball(c + v(0, 0, .003), v(.021, .021, .010)), 'tear')
    # girdle, with the measures she pays by hung from it
    gd = Piece('cinto', .0030, (-.26, .50 * k, -.26), (.26, 1.10 * k, .30), 5400, blend=.01); gd.bones = []; [b.rope(b.WY + y * k, r, rr, m, gd, 'Spine', .03) for y, r, rr, m in ((.012, .046, .0066, 'rim'), (-.006, .049, .0088, 'gold'), (-.024, .050, .0066, 'rim'))]
    f = V(0, b.WY - .034 * k, 0); f[2] = max(over.fall((x, f[1], .6), (0, 0, -1), .6)[2] for x in (-.05 * k, .05 * k)) + .020 * k; gd.add(gem(f, (0, 1, .1), .019 * k, .022 * k, .034 * k, 6, .2), 'tear', 'Spine').add(ring(f, (0, .1, 1), .026 * k, .0040 * k, 1.4), 'rim', 'Spine', .002)
    for x, L in ((-.125, .21), (-.095, .27), (.118, .24)):
        p0 = V(x * k, b.WY - .030 * k, 0); p0[2] = over.fall((p0[0], p0[1] - .02, .6), (0, 0, -1), .6)[2] + .012; p1 = V(x * 1.25 * k, p0[1] - L * k, 0); p1[2] = over.fall((p1[0], p1[1], .6), (0, 0, -1), .6)[2] + .016; n = 12
        out_ = lambda p: V(p[0], p[1], max(p[2], lies(p[0] / k, p[1] / k) + .008 * k))  # each link lies on the cloth
        for i in range(n): t = (i + .5) / n; gd.add(ring(out_(p0 * (1 - t) + p1 * t), V(1, 0, 0) if i % 2 else V(0, 0, 1), .0062 * k, .0017 * k), 'rim', 'Pelvis')
        gd.add(ball(p1 - v(0, .014, 0), v(.0135, .0150, .0135)), 'gold', 'Pelvis').add(limb(p1 - v(0, .002, 0), p1 + v(0, .006, 0), .0062 * k), 'rim', 'Pelvis', .002).add(limb(p1 - v(0, .026, 0), p1 - v(0, .040, 0), .0040 * k, .0010 * k), 'rim', 'Pelvis', .002)
    # the cup
    w = J['WeaponL']; q = lambda x, y, z=0.: w + V(x, y, z) * k; cup = Piece('caliz', .0021, q(-.10, -.13, -.10), q(.10, .23, .10), 7200, 'WeaponL', blend=.004); bowl = lambda r, h, y0: ball(q(0, y0), v(r, h, r))
    cup.add(both(less(bowl(.071, .098, .160), bowl(.064, .091, .162)), half((0, 1, 0), q(0, .163))), 'gold').add(ring(q(0, .163), (0, 1, 0), .0680 * k, .0042 * k, 1.2), 'rim', None, .001).add(limb(q(0, -.080), q(0, .070), .0098 * k, .0105 * k), 'rim', None, .006).add(ball(q(0, .058), v(.0215, .0135, .0215)), 'rim', None, .003).add(ball(q(0, -.052), v(.0185, .0120, .0185)), 'rim', None, .003)
    cup.add(both(ball(q(0, -.124), v(.062, .046, .062)), half((0, -1, 0), q(0, -.120))), 'gold', None, .006).add(ring(q(0, -.117), (0, 1, 0), .0600 * k, .0040 * k, 1.2), 'rim', None, .001); cup.add(both(bowl(.0655, .092, .162), half((0, 1, 0), q(0, .146))), 'blood')
    for i in range(8): a = i * np.pi / 4; e = V(np.sin(a), 0, np.cos(a)); g = lambda t: q(0, .160 - .098 * np.cos(t)) + e * .0722 * np.sin(t) * k; cup.add(path([g(t) for t in (.35, .7, 1.05, 1.35)], [.0036 * k, .0052 * k, .0046 * k, .0012 * k], 5), 'rim', None, .002); i % 2 and cup.add(ball(g(1.12) + e * .001, .0068 * k), 'tear', None, .001)
    for a, L in ((.5, .075), (2.1, .045), (3.9, .092), (5.2, .030)): e = V(np.sin(a), 0, np.cos(a)); g = lambda t: q(0, .163 - L * t) + e * .0740 * np.sqrt(max(.05, 1 - (L * t / .098) ** 2)) * k; cup.add(path([q(0, .152) + e * .060 * k, q(0, .168) + e * .068 * k, *[g(t) for t in (.15, .5, .8, 1)]], [.0030 * k, .0042 * k, .0036 * k, .0030 * k, .0032 * k, .0046 * k], 5), 'blood', None, .002)
    # what rises from it
    o = V(*BONES['Orrery'][1]); sm = Piece('hilos', .0026, o + v(-.09, -.115, -.09), o + v(.09, .16, .09), 3000, 'Orrery', blend=.006)
    for h, R_, y1 in ((0, .030, .140), (2.1, .040, .100), (4.2, .036, .125), (1.0, .020, .080)): sm.add(path([o + V(np.sin(h + 4.6 * t) * R_ * np.sin(np.pi * min(t * 1.15, 1)), -.105 + (y1 + .105) * t, np.cos(h + 4.6 * t) * R_ * np.sin(np.pi * min(t * 1.15, 1))) * k for t in np.linspace(0, 1, 10)], [x * k for x in (.0062, .0050, .0044, .0042, .0044, .0040, .0034, .0028, .0020, .0008)], 4), 'thread', None, .004)
    [sm.add(ball(o + V(*(rng.normal(size=3) * (.028, .045, .028))) * k, rng.uniform(.0032, .0062) * k), 'blood') for _ in range(8)]
    # the needle: she sews with what is in the cup
    w = J['WeaponR']; q = lambda x, y, z=0.: w + V(x, y, z) * k; nd = Piece('aguja', .0026, q(-.07, -.42, -.07), q(.07, .52, .07), 4200, 'WeaponR'); nd.add(path([q(0, -.40), q(0, -.30), q(0, -.06), q(0, .20), q(0, .36)], [.0008, .0072 * k, .0112 * k, .0110 * k, .0125 * k], 6), 'steel'); eye_ = q(0, .420)
    nd.add(path([eye_ + V(np.sin(t) * .021, -np.cos(t) * .062, 0) * k for t in np.linspace(0, 2 * np.pi, 17)], .0086 * k, 4), 'rim', None, .004).add(gem(q(0, .492), (0, 1, 0), .010 * k, .024 * k, .012 * k, 4), 'rim', None, .003); [nd.add(ring(q(0, y), (0, 1, 0), .0125 * k, .0044 * k, 1.4), 'rim', None, .001) for y in (.345, .070, -.070)]
    nd.add(path([q(.0, .455, .004), q(.018, .425, .010), q(.002, .380, .016), *[q(np.sin(t * 7) * .0155, .345 - .27 * t, np.cos(t * 7) * .0155) for t in np.linspace(0, 1, 14)]], .0036 * k, 4), 'thread', None, .001).add(path([q(0, .440, -.004), q(-.030, .400, -.010), q(-.040, .330, -.004), q(-.034, .250, .008), q(-.040, .180, .004)], [.0034 * k, .0034 * k, .0032 * k, .0030 * k, .0044 * k], 5), 'thread')
    return [head, mk, vl, di, robe, over, slv, co, gd, b.hands('glove', .28, .0027, 4400), cup, sm, nd]
