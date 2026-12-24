"""Mariscador carroñero (ASHES-MON-004, 1×2): it learned to open the drowned the way it opened mussels. Its wings went the way of anything it did not need."""
import matter as M
from quad import *

LEGS = [(f'Hip0{s}', f'Knee0{s}', f'Foot0{s}', p) for s, p in (('L', 0.), ('R', .5))]
J = dict(Root=(None, (0, 0, 0)), Pelvis=('Root', (0, .90, -.20)), Chest=('Pelvis', (0, .95, .08)), Neck1=('Chest', (0, 1.03, .27)), Neck2=('Neck1', (0, 1.19, .42)), Neck3=('Neck2', (0, 1.36, .41)), Head=('Neck3', (0, 1.47, .50)), Jaw=('Head', (0, 1.445, .535)), WeaponR=('Head', (0, 1.36, .86)), WeaponL=('Head', (0, 1.36, .86)), Tail1=('Pelvis', (0, .88, -.44)), Tail2=('Tail1', (0, .80, -.58)))
for s, m in (('L', 1), ('R', -1)): J.update({f'Hip0{s}': ('Pelvis', (.120 * m, .82, -.02)), f'Knee0{s}': (f'Hip0{s}', (.150 * m, .50, -.20)), f'Foot0{s}': (f'Knee0{s}', (.150 * m, .085, -.04)), 'Wing' + s: ('Chest', (.150 * m, .99, .06)), 'Wing2' + s: ('Wing' + s, (.255 * m, .90, -.06)), 'Wing3' + s: ('Wing2' + s, (.300 * m, .80, .04))})
BONES = J; JP = {k: V(*a) for k, (_, a) in J.items()}; NECK = ['Neck1', 'Neck2', 'Neck3']; TAIL = ['Tail1', 'Tail2']; WINGS = [['WingL', 'Wing2L', 'Wing3L'], ['WingR', 'Wing2R', 'Wing3R']]; PLAN = 'beast'; STYLE = dict(step=.92, lunge=.34, rear=20, sway=1.2, jaw=30, neck=0, lie=.17, roll=80, hop=False, fold=8, lift=.24); FACE = (None, .62); TURN = 34; POSTER = ('roar', .55, -36, 3)
O = JP['Head']; Q = euler(17); Y = lambda x, y, z: O + Q @ X(x, y, z); JQ = Q @ euler(13); A = JP['Jaw']; Z = lambda x, y, z: A + JQ @ X(x, y, z); EYE = (.043, .020, .026, .0150)
wet = M.flesh((.255, .250, .250), (.36, .20, .20), (.46, .455, .45), .24)
def drowned_(s):
    """Plucked, wet and grey; bruised where the skin folds."""
    a = wet.paint(s); n = fbm(s.P, .12, 4, 4); pores = step(.30, .18, cells(s.P, .017, 3)[0]); rgb = M.mix(a[0], M.C(.14, .15, .165), .55 * step(.0, .6, n)); rgb = M.mix(rgb, M.C(.10, .085, .09), .6 * pores); top = step(.2, .9, s.N[:, 1]); rgb = M.mix(rgb, M.C(.10, .105, .115), .5 * top); return M.mix(rgb, M.C(.44, .20, .19), .55 * step(1.05, 1.42, s.P[:, 1]) * step(.0, .5, noise(s.P, .06, 8))), np.clip(.50 + .16 * n - .10 * s.edge, .34, .8), 0
def folds(P): return .0030 * np.sin((P[:, 1] * .9 + P[:, 2] * .6 + .018 * noise(P, .06, 2)) * 190) * step(1.0, 1.1, P[:, 1]) + .0022 * step(.32, .14, cells(P, .017, 3)[0]) + .004 * noise(P, (.03, .09, .03), 6)
def shell(s):
    """Mussel shell: growth rings, blue-black outside, mother of pearl where it broke."""
    v = (s.P - O) @ Q; r = np.linalg.norm(v * (1.6, 1.3, 1.), axis=1) + .006 * noise(s.P, .03, 3); g = .5 + .5 * np.sin(r * 330); rgb = M.mix(M.C(.045, .055, .085), M.C(.30, .33, .40), np.clip(.26 * g + .5 * fbm(s.P, .05, 3, 5) + .24, 0, 1)); rgb = M.mix(rgb, M.C(.50, .44, .33), .55 * step(.25, .7, noise(s.P, .045, 9))); br = np.clip(step(.45, 1.1, s.edge), 0, 1); return M.mix(rgb, M.C(.50, .50, .52), .55 * br), .40 + .16 * (1 - br), 0
def ringed(P): v = (P - O) @ Q; return .0009 * np.sin((np.linalg.norm(v * (1.6, 1.3, 1.), axis=1) + .006 * noise(P, .03, 3)) * 330) + .0016 * fbm(P, .02, 3, 6)
quill_ = M.fur((.07, .072, .078), (.27, .27, .28), (.006, .035, .006))
MATS = dict(skin=M.Matter(drowned_, folds, wet.micro), quill=quill_, leg=M.scales((.040, .040, .045), (.22, .21, .21), .021, None, .003), shell=M.Matter(shell, ringed), nacre=M.Matter(lambda s: (M.mix(M.mix(M.C(.62, .56, .60), M.C(.62, .74, .72), np.clip(.5 + .6 * noise(s.P, .04, 3), 0, 1)), M.C(.20, .13, .13), .75 * np.clip(s.cav + .5 * (1 - s.ao), 0, 1)), .18, 0)), claw=M.horn((.035, .035, .04), (.26, .25, .24)), barnacle=M.bone((.58, .55, .48), (.22, .18, .15), .3), tongue=M.flesh((.44, .20, .20), (.3, .08, .08), (.6, .36, .34), .4), eye=M.eye([(tuple(Y(EYE[0] * 1.03 * m, EYE[1], EYE[2] + .002)), EYE[3]) for m in (1, -1)], (.86, .74, .42), (.40, .36, .24), (0, -.1, 1), .86, .30, .55), void=M.flat((.02, .015, .016), .6), weed=M.Matter(lambda s: (M.mix(M.C(.05, .065, .03), M.C(.24, .25, .10), np.clip(.5 + .6 * noise(s.P, (.01, .06, .01), 3), 0, 1)), .25, 0)), rope=M.cloth((.24, .20, .14), (.48, .42, .31), .007, 1.))


def pieces():
    rng = np.random.default_rng(4); body = Piece('cuerpo', .0056, (-.46, .30, -.84), (.46, 1.46, .56), 19000, blend=.05); P = JP
    body.add(ball((0, .93, .05), (.150, .165, .215), euler(-14)), 'skin', 'Chest').add(ball((0, .90, -.18), (.128, .145, .200), euler(-4)), 'skin', 'Pelvis', .09).add(path([(0, .84, .16), (0, .79, .02), (0, .80, -.14)], [.085, .100, .080], 6), 'skin', 'Chest', .06).add(path([(0, .90, -.32), P['Tail1'], P['Tail2']], [.085, .050, .020], 6), 'skin', 'Tail1', .05)
    neck = [(0, .97, .16), P['Neck1'], P['Neck2'] + X(0, 0, .012), P['Neck3'], O]; [body.add(path(neck[i:i + 2], [(.112, .078, .054, .047)[i], (.078, .054, .047, .046)[i]], 5), 'skin', ('Chest', 'Neck1', 'Neck2', 'Neck3')[i], .035) for i in range(4)]
    body.add(path([(0, 1.30, .455), (0, 1.17, .490), (0, 1.045, .425), (0, .97, .32)], [.018, .046, .052, .030], 8, ((1, 0, 0), .62)), 'skin', 'Neck2', .035)  # crop, still full
    for i in range(9): u = i / 8; body.add(ball(mixv((0, 1.03, .115), (0, .985, -.36), u) + X(0, .020 - .030 * u, 0), (.0125, .020, .017)), 'skin', 'Chest' if u < .45 else 'Pelvis', .018)
    for i in range(6): z = .15 - .055 * i; body.pair(path([(.055, 1.045 - .010 * i, z), (.140, .97, z - .012), (.128, .86, z + .012), (.060, .80, z + .035)], [.008, .0125, .012, .006], 7), 'skin', 'Chest', .012)
    body.pair(ball((.105, .84, -.08), (.075, .115, .105), euler(-20)), 'skin', 'Hip0L', .05)
    for m, s in ((1, 'L'), (-1, 'R')):  # what is left of the wings
        a, b, c = (P[w + s] for w in ('Wing', 'Wing2', 'Wing3')); body.add(path([a - X(.05 * m, 0, 0), a, mixv(a, b, .6)], [.056, .048, .030], 5), 'skin', 'Wing' + s, .035).add(path([mixv(a, b, .6), b], [.030, .026], 4), 'skin', 'Wing' + s, .01).add(path([b, mixv(b, c, .5), c], [.026, .021, .014], 5), 'skin', 'Wing2' + s, .012).add(path([c, c + X(.010 * m, -.045, .035), c + X(.0, -.075, .080)], [.014, .011, .0018], 5), 'claw', 'Wing3' + s, .006)
        for i in range(11): u = (i + .3) / 11; p = mixv(a, b, u * 1.6) if u < .6 else mixv(b, c, (u - .6) * 2.4); d = unit(X(.35 * m, -.75, -.75) + rng.normal(size=3) * .22); L = rng.uniform(.17, .34) * (1 - .3 * (i % 3 == 1)); body.add(path([p, p + d * L * .35 + X(.008 * m, .01, 0), p + d * L * .75, p + d * L], [.011, .021, .018, .0022], 5, ((m, .2, .2), .20)), 'quill', 'Wing' + s if u < .4 else 'Wing2' + s, .003)
    bare = body.d.copy(); miss = lambda p: abs(body.sample(np.asarray(p, F)[None])[0]) > .010
    def quill(p, d, L, w, up, bone): body.add(path([p - d * .012, p + d * L * .30 + up * .006, p + d * L * .72 + up * .004, p + d * L], [w * .55, w, w * .86, w * .10], 6, (up, .20)), 'quill', bone, .002)
    for r in range(15):  # what plumage it has left lies wet along the back, row over row
        z = .24 - .047 * r
        for c in range(9):
            a = (c - 4 + .5 * (r % 2)) * .29 + rng.normal() * .05; o = X(np.sin(a), np.cos(a), 0)
            if rng.uniform() < .16 + .05 * abs(a): continue  # plucked
            now, body.d = body.d, bare; p = body.fall(X(0, .93, z) + o * .45, -o, .5); lost = miss(p); body.d = now
            if lost: continue
            d = unit(X(o[0] * .45, -.26 - .10 * abs(a), -1) + rng.normal(size=3) * .13); quill(p, d, rng.uniform(.10, .17), rng.uniform(.013, .020), o, 'Chest' if z > -.05 else 'Pelvis')
    for i in range(44):  # a ruff at the foot of the neck
        a = rng.uniform(-2.9, 2.9); o = X(np.sin(a), 0, np.cos(a) * .8); now, body.d = body.d, bare; p = body.fall(X(0, rng.uniform(.98, 1.09), .22) + o * .3, -o, .4); lost = miss(p); body.d = now
        if not lost: quill(p, unit(o * .55 + X(0, -1, -.15) + rng.normal(size=3) * .16), rng.uniform(.09, .16), rng.uniform(.010, .016), unit(o), 'Chest')
    for i in range(6): a = (i - 2.5) * .24; d = unit(X(np.sin(a), -.55, -1)); b = P['Tail2']; L = .27 - .03 * abs(i - 2.5); body.add(path([b, b + d * L * .4, b + d * L * .8, b + d * L], [.012, .023, .019, .003], 5, ((0, 1, -.3), .20)), 'quill', 'Tail2', .004)
    legs = Piece('patas', .0044, (-.36, -.01, -.36), (.36, .92, .24), 9500, blend=.012); h, n, f = P['Hip0L'], P['Knee0L'], P['Foot0L']
    legs.pair(path([h + X(-.01, .02, -.01), mixv(h, n, .45) + X(.004, 0, .022), n], [.058, .036, .0215], 7), 'skin', 'Hip0L').pair(ball(n, (.030, .034, .032)), 'leg', 'Knee0L', .010).pair(path([mixv(h, n, .72), n, mixv(n, f, .5), f], [.023, .0215, .0155, .0195], 7), 'leg', 'Knee0L', .006).pair(ball(f, .0245), 'leg', 'Foot0L', .008); g = X(f[0], .022, f[2] + .02); legs.pair(limb(f, g, .0205, .019), 'leg', 'Foot0L', .006)
    for t, L in ((-.62, .150), (-.05, .185), (.55, .150), (3.0, .110)): d = X(np.sin(t), 0, np.cos(t)); legs.pair(path([g, g + d * L * .5 + X(0, .012, 0), g + d * L - X(0, .006, 0)], [.0165, .0145, .0105], 6), 'leg', 'Foot0L', .006).pair(path([g + d * L * .96 - X(0, .004, 0), g + d * (L + .028) + X(0, .004, 0), g + d * (L + .052) - X(0, .016, 0)], [.0098, .0078, .0012], 5), 'claw', 'Foot0L', .003)
    legs.cut(half((0, 1, 0), (0, 0, 0)))
    head = Piece('cabeza', .0032, O + X(-.13, -.30, -.13), O + X(.13, .15, .48), 13000, blend=.018); head.add(ball(Y(0, .004, -.006), (.056, .054, .070), Q), 'skin', 'Head').add(limb(mixv(P['Neck3'], O, .55), O, .047, .046), 'skin', 'Neck3', .02).add(path([Y(0, .004, .035), Y(0, -.002, .080)], [.047, .036]), 'skin', 'Head', .02)
    # beak: broken shells that grew one over another
    up = path([Y(0, .008, .060), Y(0, .022, .150), Y(0, .012, .270), Y(0, -.028, .385)], [.040, .037, .026, .0035], 9, (Q @ X(1, 0, 0), .78)); head.add(both(up, half(Q @ X(0, -1, 0), Y(0, -.008, 0))), 'shell', 'Head', .006); [head.add(path([Y(-.034 + .004 * i, .000, z), Y(-.018, .040 - .006 * i, z - .012), Y(0, .050 - .008 * i, z - .018), Y(.018, .040 - .006 * i, z - .012), Y(.034 - .004 * i, .000, z)], [.003, .0066, .0076, .0066, .003], 6), 'shell', 'Head', .004) for i, z in enumerate((.095, .150, .205))]
    lo_ = path([Z(0, -.004, .012), Z(0, -.022, .110), Z(0, -.022, .220), Z(0, .004, .325)], [.034, .030, .021, .003], 9, (JQ @ X(1, 0, 0), .84)); head.add(both(lo_, half(JQ @ X(0, 1, 0), Z(0, -.006, 0))), 'shell', 'Jaw', .006); head.add(path([Z(0, .000, .02), Z(0, -.004, .12), Z(0, -.002, .20)], [.018, .014, .004], 6, (JQ @ X(0, 1, 0), .4)), 'nacre', 'Jaw', .003).add(path([Z(0, .010, .03), Z(0, .016, .10), Z(0, .012, .15)], [.010, .009, .0015], 6), 'tongue', 'Jaw')
    for i in range(13):  # its edge is not teeth: it is where the shell broke
        t = i / 12; z = .085 + .265 * t; w = .031 * (1 - t ** 2.2) + .003; e = rng.uniform(.010, .026) * (1.1 - .6 * t); y = .004 - .030 * max(t - .5, 0) * 2 * t; head.pair(tri(Y(w, y, z - .013), Y(w, y, z + .013), Y(w * .92, y - e, z + rng.uniform(-.007, .009)), .0060), 'nacre', 'Head', .002)
        i < 11 and head.pair(tri(Z(w * .86, -.010, z - .060 - .013), Z(w * .86, -.010, z - .060 + .013), Z(w * .80, .004 + e * .55, z - .060 + rng.uniform(-.006, .008)), .0056), 'nacre', 'Jaw', .002)
    head.cut(ball(Y(.036, .034, .235), (.016, .022, .030), Q), .003, 'nacre').cuts(ball(Y(.026, .024, .110), (.008, .0045, .015), Q), .002, 'void')
    for x, y, z, r in ((.022, .042, .125, .011), (.010, .046, .165, .008), (-.024, .036, .180, .010), (-.030, .020, .120, .008), (.028, .020, .185, .007)): p = Y(x, y, z); n_ = unit(Q @ X(x * 1.4, .8 * y + .01, 0)); head.add(limb(p - n_ * r * .4, p + n_ * r * .8, r, r * .62), 'barnacle', 'Head', .002).cut(limb(p + n_ * r * .5, p + n_ * r * 2, r * .34), .001, 'void')
    ex, ey, ez, er = EYE; head.cuts(ball(Y(ex * 1.08, ey, ez + .004), (.017, .0140, .020), Q), .004, 'void').pair(ball(Y(ex, ey, ez), er), 'eye', 'Head').pair(path([Y(.026, .036, .050), Y(.046, .037, .030), Y(.050, .022, .002)], [.006, .0082, .005]), 'skin', 'Head', .005)
    for i in range(8): b = Y(rng.normal() * .018, .046 - .006 * i, -.035 - .008 * i); d = unit(Q @ X(rng.normal() * .5, .5, -1)); L = rng.uniform(.10, .19); head.add(path([b, b + d * L * .5 - X(0, .01, 0), b + d * L - X(0, .05, 0)], [.0060, .0074, .0012], 5), 'quill', 'Head', .003)
    # weed and mooring line it dragged up
    trash = Piece('algas', .0038, (-.26, .50, -.40), (.26, 1.42, .52), 4200, blend=.004); loop = [body.fall(X(np.sin(t) * .3, 1.085 + .05 * np.sin(t * 2), .30 + np.cos(t) * .3), -X(np.sin(t), 0, np.cos(t)), .4) + X(np.sin(t), 0, np.cos(t)) * .006 for t in np.linspace(0, 2 * np.pi, 20)]; trash.add(path(loop, .0095, 3), 'rope', 'Neck1'); p = loop[2]; trash.add(path([p, p + X(.03, -.09, .02), p + X(.02, -.20, .03)], [.009, .009, .007], 6), 'rope', 'Neck1')
    for i in range(12): z = rng.uniform(-.30, .16); m = rng.choice((-1, 1)); p = body.fall(X(.5 * m, rng.uniform(.88, 1.02), z), (-m, 0, 0), .6); L = rng.uniform(.14, .30) * (not miss(p)); w = rng.uniform(.008, .013); L and trash.add(path([p, p + X(.018 * m, -L * .5, .01), p + X(.008 * m, -L, -.01)], [w, w * 1.1, w * .3], 6, ((m, 0, 0), .32)), 'weed', 'Chest' if z > -.05 else 'Pelvis')
    return [body, legs, head, trash]
