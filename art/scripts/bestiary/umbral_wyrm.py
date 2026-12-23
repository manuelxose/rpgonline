"""Sierpe de Penumbra (REF-20, 2×3): it grew in a mine with no light, so it never learned colour. Slate hide, veiled eyes, and a fire it keeps behind the ribs because it is the only thing it can see."""
import matter as M
from anatomy import *

X = lambda *v: V(*v)
half_ = dict(Hip0=('Chest', (.24, .82, .46)), Knee0=('Hip0', (.44, .50, .34)), Foot0=('Knee0', (.42, .14, .52)), Hip1=('Pelvis', (.22, .80, -.30)), Knee1=('Hip1', (.40, .52, -.10)), Foot1=('Knee1', (.38, .15, -.40)), Wing=('Chest', (.19, 1.09, .54)), Wing_2=('Wing', (.62, 1.63, .36)), Wing_3=('Wing_2', (1.18, 1.56, .40)), Wing_4=('Wing_3', (1.66, 1.32, .24)))
nm = lambda n, s: n[:-2] + s + n[-1] if n[-2:-1] == '_' else n + s if n in half_ else n
J = dict(Root=(None, (0, 0, 0)), Pelvis=('Root', (0, .84, -.18)), Chest=('Pelvis', (0, .88, .22)), Neck=('Chest', (0, 1.00, .56)), Neck2=('Neck', (0, 1.16, .76)), Neck3=('Neck2', (0, 1.33, .88)), Neck4=('Neck3', (0, 1.44, 1.00)), Head=('Neck4', (0, 1.48, 1.12)), Jaw=('Head', (0, 1.435, 1.17)), WeaponR=('Head', (0, 1.42, 1.44)), WeaponL=('Head', (0, 1.42, 1.44)), Tail1=('Pelvis', (0, .80, -.46)), Tail2=('Tail1', (0, .66, -.74)), Tail3=('Tail2', (.03, .48, -.98)), Tail4=('Tail3', (.09, .32, -1.20)), Tail5=('Tail4', (.18, .22, -1.40)))
for s, m in (('L', 1), ('R', -1)): J.update({nm(n, s): (nm(p, s), (a[0] * m, a[1], a[2])) for n, (p, a) in half_.items()})
BONES = J; PLAN = 'beast'; NECK = ['Neck', 'Neck2', 'Neck3', 'Neck4']; TAIL = [f'Tail{i}' for i in range(1, 6)]; WINGS = [['Wing' + s + i for i in ('', '2', '3', '4')] for s in 'LR']; LEGS = [('Hip0L', 'Knee0L', 'Foot0L', 0), ('Hip0R', 'Knee0R', 'Foot0R', .5), ('Hip1L', 'Knee1L', 'Foot1L', .55), ('Hip1R', 'Knee1R', 'Foot1R', .05)]
STYLE = dict(step=1.25, lunge=.42, rear=26, sway=1., jaw=30, neck=6, lie=.30, roll=70, hop=False, fold=64, lift=.16); FACE = (1.46, .85); TURN = 30; POSTER = ('roar', .55, -36, 1)
JP = {k: V(*a) for k, (p, a) in J.items()}; SP = [JP[n] for n in ('Tail5', 'Tail4', 'Tail3', 'Tail2', 'Tail1', 'Pelvis', 'Chest', 'Neck', 'Neck2', 'Neck3', 'Neck4', 'Head')]
def under(P):
    """0 on the back, 1 on throat and belly, following the spine."""
    line = curve(SP, 6); out = np.empty(len(P), F)
    for c in range(0, len(P), 60000): q = P[c:c + 60000]; i = ((q[:, None, 1:] - line[None, :, 1:].astype(F)) ** 2).sum(2).argmin(1); d = q - line[i]; t = np.gradient(line, axis=0)[i]; t /= np.linalg.norm(t, axis=1, keepdims=True); up = np.stack([0 * t[:, 0], t[:, 2], -t[:, 1]], 1); up *= np.sign(up[:, 1:2] + 1e-6); out[c:c + 60000] = step(.35, -.55, (d * up).sum(1) / (np.linalg.norm(d, axis=1) + .02))
    return out
def furnace(P): return np.clip(1.25 - np.abs(P[:, 2] - .62) / .55, 0, 1) * step(.25, .7, under(P)) * step(.16, .06, np.abs(P[:, 0]) - .06)
hide = M.scales((.070, .072, .088), (.37, .36, .42), .031, None, .0036); belly = M.scales((.20, .17, .16), (.60, .52, .46), .085, None, .008)
def coat(s):
    u = under(s.P); a, b = hide.paint(s), belly.paint(s); rgb = M.mix(a[0], b[0], u); w = noise(s.P, (.05, .30, .09), 5); rgb = M.mix(rgb, M.C(.025, .022, .035), .55 * step(.05, .5, w) * (1 - u)); f = furnace(s.P); g = f * np.clip(-.12 + 2.4 * s.cav, 0, 1)
    r = lambda x: np.broadcast_to(np.asarray(x, F), len(s.P)); return M.mix(rgb, M.C(.95, .34, .06), .6 * g), r(a[1]) * (1 - u) + r(b[1]) * u + .06, 0., np.clip((g * .8)[:, None] * M.C(1., .30, .04), 0, 1)
MATS = dict(hide=M.Matter(coat, lambda P: hide.relief(P) * (1 - under(P)) + belly.relief(P) * under(P), hide.micro), fine=M.scales((.066, .066, .082), (.40, .38, .43), .020, None, .003), web=M.flesh((.115, .085, .105), (.26, .08, .085), (.34, .27, .29), .5), horn=M.horn((.07, .06, .07), (.52, .46, .38)), claw=M.horn((.05, .045, .05), (.44, .38, .30)), gum=M.flesh((.30, .10, .10), (.22, .04, .05), (.46, .22, .20)), tongue=M.flesh((.42, .15, .15), (.30, .06, .07), (.60, .30, .28), .4), tooth=M.bone((.80, .72, .54), (.30, .20, .10), 0), eye=M.Matter(lambda s: (M.mix(M.C(.30, .33, .36), M.C(.52, .55, .56), np.clip(.5 + noise(s.P, .01, 3), 0, 1)), .16, 0., np.tile(M.C(.03, .045, .06), (len(s.P), 1)))), fire=M.glow((1., .42, .08), 1.), void=M.flat((.03, .015, .015), .8))


def pieces():
    rng = np.random.default_rng(20); body = Piece('body', .0072, (-.62, -.02, -1.56), (.62, 1.36, .92), 22000, blend=.07)
    body.add(ball((0, .85, .24), (.290, .300, .37), euler(-6)), 'hide', 'Chest').add(ball((0, .82, -.20), (.250, .245, .33), euler(4)), 'hide', 'Pelvis', .10).add(ball((0, .80, .02), (.240, .245, .30)), 'hide', 'Pelvis', .10).add(ball((0, .81, .48), (.17, .20, .19)), 'hide', 'Chest', .08)
    for a, b, ra, rb, n in ((JP['Pelvis'] - X(0, .02, .14), JP['Tail1'], .205, .165, 'Pelvis'), (JP['Tail1'], JP['Tail2'], .168, .126, 'Tail1'), (JP['Tail2'], JP['Tail3'], .127, .090, 'Tail2'), (JP['Tail3'], JP['Tail4'], .091, .060, 'Tail3'), (JP['Tail4'], JP['Tail5'], .056, .036, 'Tail4'), (JP['Tail5'], JP['Tail5'] + X(.10, -.03, -.13), .036, .008, 'Tail5')): body.add(limb(a, b, ra, rb), 'hide', n, .035)
    for s in (1, -1): t = JP['Tail5'] + X(.06, -.01, -.08); body.add(path([t, t + X(.05 * s - .01, .035, -.05), t + X(.115 * s - .0, .03, -.15)], [.020, .017, .002]), 'horn', 'Tail5', .010)
    body.add(limb(JP['Neck'] - X(0, .10, .12), JP['Neck'] + X(0, .02, .02), .205, .138), 'hide', 'Neck', .06).add(limb(JP['Neck'], JP['Neck2'], .140, .106), 'hide', 'Neck', .05).add(limb(JP['Neck2'], JP['Neck2'] * .4 + JP['Neck3'] * .6, .098, .092), 'hide', 'Neck2', .04)
    for i in range(5): body.pair(path([(.06, 1.075 - .012 * i, .36 - .13 * i), (.235, .94 - .012 * i, .40 - .13 * i), (.250, .72, .38 - .12 * i)], [.022, .026, .012]), 'hide', 'Chest' if i < 3 else 'Pelvis', .045)  # ribs
    # legs
    for i, (r0, r1) in enumerate(((.122, .074), (.150, .078))):
        h, k_, f = JP[f'Hip{i}L'], JP[f'Knee{i}L'], JP[f'Foot{i}L']; H, Kn, Fo = f'Hip{i}L', f'Knee{i}L', f'Foot{i}L'; root = h * (.55, 1.0, 1) + X(0, .02, 0)
        body.pair(limb(root, h * .4 + k_ * .6, r0 * 1.25, r0 * .85), 'hide', H, .07).pair(limb(h, k_, r0, r1 * 1.05), 'hide', H, .03).pair(ball(k_, r1 * 1.12), 'hide', Kn, .025).pair(path([k_, k_ * .6 + f * .4 + X(0, 0, -.018), f], [r1 * 1.08, r1 * .98, .042]), 'hide', Kn, .02); body.pair(path([k_ + X(.01, .01, -.03 if i else .02), k_ + X(.03, .06, -.10 if i == 0 else .09)], [.024, .002]), 'horn', Kn, .012)
        pad = X(f[0], .035, f[2] + .05); body.pair(limb(f, pad, .044, .050), 'hide', Fo, .02)
        for q in (-1.15, -.35, .35, 1.15): d = X(np.sin(q * .62), 0, np.cos(q * .62)); body.pair(path([pad, pad + d * .075 + X(0, .022, 0), pad + d * .135 - X(0, .008, 0)], [.034, .031, .024]), 'fine', Fo, .014).pair(path([pad + d * .125 + X(0, .004, 0), pad + d * .175 + X(0, .012, 0), pad + d * .215 - X(0, .030, 0)], [.019, .015, .0015]), 'claw', Fo, .004)
        body.pair(path([pad - X(0, 0, .02), pad - X(-.02, -.012, .075), pad - X(-.03, .022, .105)], [.022, .015, .0015]), 'claw', Fo, .008)
    line = curve(SP, 8); acc = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]); at = lambda u: np.array([np.interp(u, acc, line[:, a]) for a in range(3)]); L = acc[-1]; crest = lambda z: 'Tail4' if z < -1.2 else 'Tail3' if z < -.98 else 'Tail2' if z < -.74 else 'Tail1' if z < -.46 else 'Pelvis' if z < .05 else 'Chest' if z < .5 else 'Neck' if z < .76 else 'Neck2'
    bare = body.d.copy()
    for i in range(44):  # a mane of broken plates along the back
        u = .06 + i * (L - .30) / 43; p = at(u); t = at(u + .01) - at(u - .01); t = unit(t); up = unit(X(0, t[2], -t[1]) * np.sign(t[2])); r = float(np.interp(p[2], [-1.4, -1.2, -.98, -.74, -.46, -.2, .24, .5, .76, 1.], [.03, .055, .085, .12, .165, .24, .295, .24, .12, .09])); h = .035 + .075 * np.exp(-((p[2] - .55) / .55) ** 2) + .012 * (i % 2)
        if p[2] < .80: now, body.d = body.d, bare; p = body.snap((p + up * r)[None].astype(F), 40)[0]; body.d = now; body.add(path([p - up * .016, p + up * h * .60 - t * h * .30, p + up * (h + .012) - t * h * .95], [.026, .017, .002], 6, ((1, 0, 0), .5)), 'horn', crest(p[2]), .014)
    body.cut(half((0, 1, 0), (0, .0, 0)))
    # head and the upper neck, finer
    head = Piece('head', .0044, (-.26, 1.14, .74), (.26, 1.80, 1.54), 15000, blend=.03); Q = euler(9); H0 = JP['Head']; Y = lambda x, y, z: H0 + Q @ X(x, y, z)
    head.add(limb(JP['Neck2'] * .4 + JP['Neck3'] * .6, JP['Neck3'], .093, .090), 'hide', 'Neck3', .03).add(limb(JP['Neck3'], JP['Neck4'], .090, .084), 'hide', 'Neck3', .03).add(limb(JP['Neck4'], Y(0, 0, .02), .084, .082), 'hide', 'Neck4', .03)
    head.add(ball(Y(0, .012, .02), (.098, .080, .115), Q), 'fine', 'Head', .03).add(path([Y(0, .022, .06), Y(0, .020, .20), Y(0, .002, .34)], [.076, .054, .043], 8, ((0, 1, 0), 1.25)), 'fine', 'Head', .03).pair(path([Y(.055, .052, .02), Y(.066, .056, .10), Y(.034, .040, .20)], [.024, .023, .010]), 'fine', 'Head', .018).pair(ball(Y(.082, -.012, .02), (.034, .046, .062), Q), 'fine', 'Head', .025)
    head.pair(ball(Y(.026, .032, .350), (.020, .017, .024), Q), 'fine', 'Head', .012).cuts(ball(Y(.034, .037, .372), (.0095, .007, .014), Q), .004, 'void'); head.cuts(ball(Y(.072, .026, .098), (.022, .018, .026), Q), .008).pair(ball(Y(.060, .025, .096), .0205), 'eye', 'Head').pair(path([Y(.066, .046, .068), Y(.080, .042, .100), Y(.066, .030, .130)], [.008, .010, .005]), 'fine', 'Head', .006)
    head.cut(union(box(Y(0, -.052, .24), (.040, .020, .17), Q, .016), box(Y(0, -.050, .10), (.050, .016, .06), Q, .012)), .006, 'gum'); JQ = Q @ euler(9); Z = lambda x, y, z: JP['Jaw'] + JQ @ X(x, y, z)  # built with the mouth a little open
    head.pair(path([Z(.070, .010, -.045), Z(.062, -.028, .05), Z(.040, -.034, .17), Z(.014, -.030, .285)], [.030, .029, .023, .019]), 'fine', 'Jaw', .012).add(path([Z(0, -.045, .02), Z(0, -.043, .14), Z(0, -.036, .28)], [.038, .032, .022], 6, ((0, 1, 0), 1.5)), 'fine', 'Jaw', .02).add(path([Z(0, -.018, .02), Z(0, -.010, .12), Z(0, -.016, .22)], [.026, .023, .010], 6, ((0, 1, 0), 1.6)), 'tongue', 'Jaw', .003)
    head.add(ball(Y(0, -.05, .015), (.030, .022, .030)), 'fire', 'Head')
    for i in range(9):
        z = .075 + .031 * i; w = .046 - .020 * (z / .34) ** 2 - .004; big = (1.5, 1.9, 1.2, .85, 1., .8, .9, 1.5, 1.15)[8 - i]; head.pair(path([Y(w, -.030, z), Y(w * 1.04, -.050 - .008 * big, z + .004), Y(w * .98, -.052 - .019 * big, z - .002)], [.0088, .0066 * big ** .3, .0009]), 'tooth', 'Head', .002)
        z = .055 + .028 * i; w = .054 - .036 * (z / .285) ** 1.6; big = (1.3, 1.7, 1.1, .8, .9, .7, .8, .9, .7)[8 - i]; head.pair(path([Z(w, -.018, z), Z(w * 1.02, .004 + .006 * big, z + .003), Z(w * .96, .006 + .017 * big, z - .003)], [.0082, .006 * big ** .3, .0009]), 'tooth', 'Jaw', .002)
    for x, y, z, a, b, c, r in ((.056, .066, -.02, (.105, .150, -.13), (.120, .185, -.29), (.075, .245, -.40), .026), (.084, .030, -.045, (.165, .062, -.12), (.215, .070, -.23), (.205, .110, -.32), .019), (.088, -.018, -.035, (.150, -.030, -.10), (.185, -.045, -.18), (.180, -.030, -.25), .014), (.072, -.046, .02, (.110, -.090, -.04), (.130, -.115, -.10), (.125, -.115, -.15), .0105)): head.pair(path([Y(x, y, z), Y(*a), Y(*b), Y(*c)], [r, r * .82, r * .55, .0016], 7), 'horn', 'Head', .012)
    for i in range(6): head.add(path([Y(0, .070 - .010 * i, -.06 + .055 * i), Y(0, .112 - .013 * i, -.10 + .055 * i)], [.017, .0018], 4, ((1, 0, 0), .5)), 'horn', 'Head', .010)
    for i in range(5): u = L - .24 + .055 * i; p = at(min(u, L - .02)); up = X(0, .70, -.72); head.add(path([p + up * .070, p + up * .13 + X(0, .0, -.03)], [.020, .002], 4, ((1, 0, 0), .5)), 'horn', 'Neck3' if i < 3 else 'Neck4', .012)
    wings = Piece('wings', .0068, (-2.08, .38, -1.06), (2.08, 1.84, .72), 17000, blend=.07)
    for m, s in ((1, 'L'), (-1, 'R')): wing(wings, JP, s, [X(2.02 * m, 1.24, .16), X(1.90 * m, .92, -.36), X(1.48 * m, .66, -.76), X(.98 * m, .58, -.94)], X(.17 * m, 1.0, .10), 'web', 'fine', .0062, .036, 'claw', .20, .07, .05, seed=20 + m)
    return [body, head, wings]
