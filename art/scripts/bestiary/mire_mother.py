"""Légamo Viejo (REF-16, 2×2): older than the flood that opened its cave. It drags itself on two hands and holds what it catches with the rest; the drowned grow on its back like reeds."""
import matter as M
from anatomy import *

X = lambda *v: V(*v); half_ = dict(Hip0=('Chest', (.38, .58, .34)), Knee0=('Hip0', (.70, .50, .30)), Foot0=('Knee0', (.68, .13, .58)), Hip1=('Pelvis', (.40, .40, -.36)), Knee1=('Hip1', (.66, .34, -.30)), Foot1=('Knee1', (.68, .09, -.52)))
J = dict(Root=(None, (0, 0, 0)), Pelvis=('Root', (0, .46, -.16)), Chest=('Pelvis', (0, .54, .14)), Neck=('Chest', (0, .58, .36)), Head=('Neck', (0, .60, .44)), Jaw=('Head', (0, .44, .36)), WeaponR=('Head', (0, .46, .80)), WeaponL=('Head', (0, .46, .80)), Tail1=('Pelvis', (0, .30, -.56)), Tail2=('Tail1', (.05, .16, -.80)))
for s, m in (('L', 1), ('R', -1)): J.update({n + s: (p + s if p in half_ else p, (a[0] * m, a[1], a[2])) for n, (p, a) in half_.items()})
ROOT = [(.26, .78, .24), (.32, .70, .02), (.20, .84, -.12)]; END = [(.48, .70, .88), (.86, .50, .40), (.74, .84, -.32)]; MID = [(.50, .94, .52), (.66, .84, .14), (.46, 1.04, -.18)]; CURL = [((-.08, -.05, .10), (-.17, .01, .10), (-.18, .09, .03)), ((.02, -.08, .10), (-.04, -.06, .20), (-.12, .02, .22)), ((.10, -.12, -.05), (.12, -.17, -.15), (.05, -.12, -.21))]; LASH = []  # heavy arms that hang and curl
for i in range(3):
    for s, m in (('L', 1), ('R', -1)):
        c = curve([X(ROOT[i][0] * m, *ROOT[i][1:]), X(MID[i][0] * m, *MID[i][1:]), X(END[i][0] * m, *END[i][1:])], 10); n = [f'Lash{i}{s}{j}' for j in range(4)]; q = [c[int(len(c) * t)] for t in (0, .27, .52, .76)]
        J.update({b: (n[j - 1] if j else 'Chest', tuple(q[j])) for j, b in enumerate(n)}); LASH.append(n)
BONES = J; PLAN = 'beast'; TAIL = ['Tail1', 'Tail2']; NECK = ['Neck']; LEGS = [('Hip0L', 'Knee0L', 'Foot0L', 0), ('Hip0R', 'Knee0R', 'Foot0R', .5), ('Hip1L', 'Knee1L', 'Foot1L', .6), ('Hip1R', 'Knee1R', 'Foot1R', .1)]
STYLE = dict(step=1.7, lunge=.24, rear=17, sway=.8, jaw=24, lie=.34, roll=16, hop=False, lift=.10); FACE = (.60, 1.0); TURN = 26; POSTER = ('roar', .55, -30, 3)
JP = {k: V(*a) for k, (p, a) in J.items()}; top = M.slime((.115, .135, .11), (.40, .43, .33), (.10, .17, .07), 1.5); low = M.flesh((.52, .49, .38), (.36, .22, .20), (.70, .67, .55), 1.6)
def belly(P): return step(.02, -.5, (P[:, 1] - .48) / .30 - .25 * (P[:, 2] - .1) + .12 * noise(P, .15, 4))
def hide(s): a, b = top.paint(s), low.paint(s); u = belly(s.P); f = lambda x: np.broadcast_to(np.asarray(x, F), len(s.P)); return M.mix(a[0], b[0], u), f(a[1]) * (1 - u) + (f(b[1]) - .22) * u, 0
def sucker(s): rgb, r, m = low.paint(s); return M.mix(rgb, M.C(.48, .20, .22), .45), .3, 0
MATS = dict(hide=M.Matter(hide, lambda P: top.relief(P) * (1 - .6 * belly(P)) + low.relief(P) * belly(P), top.micro), lash=M.slime((.13, .13, .115), (.44, .42, .35), (.10, .15, .08), .35), pale=M.Matter(sucker, None, low.micro), gum=M.flesh((.36, .14, .15), (.24, .05, .08), (.52, .28, .27)), tooth=M.bone((.66, .58, .38), (.24, .16, .08), .4), eye=M.eye([((.205, .735, .60), .042), ((-.205, .735, .60), .042)], (.72, .62, .22), (.40, .38, .24), (0, .05, 1), .74, .5, .35), weed=M.hair((.05, .09, .05), (.24, .32, .14), .008), claw=M.horn((.10, .10, .07), (.44, .42, .30)), bone=M.bone((.56, .52, .40), (.18, .16, .09), 1.), void=M.flat((.03, .02, .022), .5), rag=M.cloth((.12, .13, .11), (.28, .29, .24), stain=1.), iron=M.iron(.95, (.24, .24, .23)))


def pieces():
    rng = np.random.default_rng(16); body = Piece('body', .0084, (-.96, -.02, -1.02), (.96, 1.06, .96), 24000, blend=.10)
    body.add(ball((0, .47, -.10), (.44, .37, .52), euler(-7)), 'hide', 'Pelvis').add(ball((0, .55, .16), (.41, .33, .36)), 'hide', 'Chest', .14).add(ball((0, .30, .06), (.45, .25, .50)), 'hide', 'Pelvis', .14).add(ball((0, .20, -.42), (.36, .19, .28)), 'hide', 'Pelvis', .12).add(limb(JP['Tail1'] - X(0, .02, -.08), JP['Tail2'], .20, .10), 'hide', 'Tail1', .10).add(limb(JP['Tail2'], JP['Tail2'] + X(.07, -.08, -.17), .10, .03), 'hide', 'Tail2', .05)
    body.add(ball((0, .57, .50), (.36, .195, .29), euler(5)), 'hide', 'Head', .10).pair(ball((.205, .715, .565), (.090, .080, .085)), 'hide', 'Head', .05).pair(ball((.30, .52, .42), (.12, .16, .17)), 'hide', 'Head', .08); body.add(ball((0, .345, .50), (.345, .155, .30), euler(-4)), 'hide', 'Jaw', .03).add(ball((0, .26, .36), (.33, .17, .26)), 'hide', 'Jaw', .08)
    body.cut(path([(-.335, .428, .52), (-.29, .452, .66), (0, .470, .80), (.29, .452, .66), (.335, .428, .52)], [.014, .026, .030, .026, .014], 8, ((0, 1, 0), 1.0)), .012, 'gum').cut(ball((0, .455, .56), (.29, .036, .22)), .012, 'gum')
    body.add(path([(-.31, .510, .62), (-.17, .520, .765), (0, .525, .810), (.17, .520, .765), (.31, .510, .62)], [.030, .037, .040, .037, .030], 8), 'hide', 'Head', .03).add(path([(-.31, .388, .62), (-.17, .392, .770), (0, .395, .815), (.17, .392, .770), (.31, .388, .62)], [.030, .038, .042, .038, .030], 8), 'hide', 'Jaw', .03)
    for i in range(-6, 7): a = i * .205; p = X(np.sin(a) * .30, .492, .50 + np.cos(a) * .262); L = .05 + .022 * (i % 3 == 0); body.add(path([p + X(0, .02, 0), p - X(0, L * .5, -.004), p - X(-.004, L, .006)], [.0135, .0105, .0012]), 'tooth', 'Head', .004); q = X(np.sin(a + .1) * .285, .418, .50 + np.cos(a + .1) * .262); body.add(path([q - X(0, .02, 0), q + X(0, L * .45, .004), q + X(0, L * .9, -.004)], [.0125, .010, .0012]), 'tooth', 'Jaw', .004)
    body.cuts(ball((.205, .738, .638), (.046, .031, .040)), .010).pair(ball((.205, .735, .600), .042), 'eye', 'Head').pair(path([(.150, .748, .628), (.205, .776, .640), (.262, .744, .622)], [.012, .016, .010]), 'hide', 'Head', .008).cuts(ball((.055, .640, .755), (.017, .011, .02)), .006, 'void')
    for i in range(1, 5): body.cuts(path([(.36 - .015 * i, .56, .28 - .075 * i), (.44 - .012 * i, .46, .26 - .075 * i), (.42, .34, .26 - .070 * i)], [.004, .013, .004]), .012, 'gum')  # gills
    for x, y, z, r in ((.0, .22, .30, .030), (.0, .17, .12, .026), (0, .16, -.08, .022)): body.cut(path([(-.42, y + .10, z), (-.24, y, z + .09), (0, y - .04, z + .12), (.24, y, z + .09), (.42, y + .10, z)], r * .55), .03)
    for i, (r0, r1, w) in enumerate(((.150, .098, 1.), (.105, .070, .72))):
        h, k_, f = (JP[n + str(i) + 'L'] for n in ('Hip', 'Knee', 'Foot')); A, B, D = f'Hip{i}L', f'Knee{i}L', f'Foot{i}L'; body.pair(limb(h * (.75, 1, 1), h * .35 + k_ * .65, r0 * 1.15, r0 * .86), 'hide', A, .09).pair(limb(h, k_, r0, r1 * 1.12), 'hide', A, .04).pair(ball(k_, r1 * 1.18), 'hide', B, .03).pair(path([k_, k_ * .5 + f * .5 + X(.025, .0, -.01), f], [r1 * 1.12, r1 * 1.05, r1 * .72]), 'hide', B, .03)
        pad = X(f[0], .040, f[2] + .04); body.pair(limb(f, pad, r1 * .72, r1 * .80), 'hide', D, .03); D_ = [X(np.sin(a), 0, np.cos(a)) for a in (-1.05, -.52, .0, .52, 1.05)]; tips = [pad + d * (.235 - .03 * abs(q - 2)) * w - X(0, .026, 0) for q, d in enumerate(D_)]
        for d, t in zip(D_, tips): body.pair(path([pad, pad * .45 + t * .55 + X(0, .020, 0), t], [.040 * w, .030 * w, .017 * w]), 'hide', D, .014).pair(path([t, t + d * .030 + X(0, .008, 0), t + d * .062 - X(0, .012, 0)], [.014 * w, .011 * w, .0012]), 'claw', D, .003)
        for a, b in zip(tips, tips[1:]): body.pair(tri(pad + X(0, .004, 0), a * .88 + pad * .12, b * .88 + pad * .12, .0085), 'hide', D, .010)
    for i in range(34): a = rng.uniform(-1.2, 1.2); z = rng.uniform(-.55, .40); p = X(np.sin(a) * .5, .55 + np.cos(a) * .4, z); q = body.snap(np.array([p], F), 60)[0]; r = rng.uniform(.018, .045); body.add(ball(q, (r, r * .8, r)), 'hide', 'Chest' if z > 0 else 'Pelvis', r * .9)
    body.cut(half((0, 1, 0), (0, .0, 0)))
    arms = Piece('lashes', .0060, (-1.14, .26, -.72), (1.14, 1.34, 1.24), 19000, blend=.05)
    for i in range(3):
        for s, m in (('L', 1), ('R', -1)):
            e = X(END[i][0] * m, *END[i][1:]); c = curve([X(ROOT[i][0] * m, *ROOT[i][1:]) * (.8, .92, 1), X(MID[i][0] * m, *MID[i][1:]), e, *[e + X(o[0] * m, *o[1:]) for o in CURL[i]]], 8); n = len(c); rad = np.interp(np.linspace(0, 1, n), [0, .15, .6, 1], [.104, .084, .054, .012]) * (1.12 if i == 0 else .95); bn = lambda j: f'Lash{i}{s}{min(int(j / (n * .62) * 4 * .98), 3)}'; t = np.gradient(c, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True)
            for j in range(n - 1): arms.add(limb(c[j], c[j + 1], rad[j], rad[j + 1]), 'lash', bn(j), .012 if j else 0)
            for j in range(4, n - 1):
                d = unit(X(-m * .6, -.8, .35) - t[j] * (X(-m * .6, -.8, .35) @ t[j])); sd = np.cross(t[j], d)
                for w in (-1, 1): p = c[j] + unit(d + sd * w * .45) * rad[j] * .94; arms.add(ball(p, rad[j] * .40), 'pale', bn(j), .003); arms.cut(ball(p + unit(d + sd * w * .45) * rad[j] * .36, rad[j] * .22), .002)
            if i == 0: q = c[-5]; arms.add(path([q, q + X(0, .03, .04), q + X(-.02 * m, .02, .085)], [.020, .014, .0015]), 'claw', bn(n - 1), .006)
    crown = Piece('burden', .0052, (-.60, .20, -.86), (.60, 1.36, .44), 11000, blend=.05); ref = body; crown.bones = [(ball((0, .7, -.3), (.5, .5, .4)), 'Pelvis'), (ball((0, .75, .2), (.5, .5, .25)), 'Chest')]; on = lambda x, y, z: (lambda p, d: ref.fall(p - d * .45, d, 1.2))(X(x, y, z), unit(X(0, .42, z * .85) - X(x, y, z)))
    for i in range(46):  # weed
        z = rng.uniform(-.60, .30); a = rng.uniform(-1.35, 1.35); p = on(np.sin(a) * .55, .5 + np.cos(a) * .5, z)
        if abs(ref.sample(p[None])[0]) > .01: continue
        n = ref.grad(np.array([p], F))[0][0]; L = rng.uniform(.12, .32); o = unit(n * (1, .2, 1) + rng.normal(size=3) * .2) * .05; crown.add(path([p - n * .01, p + n * .022 + o * .3 - X(0, .01, 0), p + n * .020 + o - X(0, L * .5, 0), p + o * 1.1 - X(0, L, 0)], [.010, .012, .0095, .0012], 5, (rng.normal(size=3), .45)), 'weed', None, .004)
    for x, z, h, r in ((-.12, -.18, .30, .012), (-.05, -.26, .38, .011), (.03, -.14, .27, .013), (.12, -.30, .33, .011), (.17, -.12, .22, .010), (-.20, -.34, .24, .010)): p = on(x, .95, z); crown.add(path([p - X(0, .03, 0), p + X(.02, h * .5, -.01), p + X(.05 * np.sign(x), h, -.05)], [r, r * .75, r * .3]), 'weed', None, .006); q = p + X(.042 * np.sign(x), h * .84, -.04); crown.add(limb(q, q + X(.004, .07, -.01), .018), 'rag', None, .003)  # reeds
    for x, z, y_, s_, g in ((.20, .02, 28, .62, .5), (-.24, -.06, -40, .56, .2), (.05, -.46, 170, .58, .8)):  # those it kept
        p = on(x, .95, z) + X(0, .030 * s_, 0); crown.add(ball(p - X(0, .055 * s_, 0), (.105 * s_, .050 * s_, .115 * s_)), 'weed', None, .02); tmp = Piece('sk', .0045, (-.12, -.16, -.13), (.12, .13, .13), 0); skull(tmp, X(0, 0, 0), s_ * 1.0, 'bone', 'tooth', None, None, 'void', g); R = euler(-22, y_, 10 * np.sign(x)); crown.graft(tmp, R, p, 1., ball(p, .135 * s_ + .02), 'bone')
    for s in (1, -1): p = on(.33 * s, .7, -.12); crown.add(path([p - X(0, .03, 0), p + X(.05 * s, .14, .02), p + X(.03 * s, .25, .05)], [.013, .010, .010]), 'bone', None, .006); w = p + X(.03 * s, .25, .05); [crown.add(path([w, w + X((-.02 + .013 * j), .035, .012), w + X((-.032 + .021 * j), .06 - .01 * abs(j - 1.5), .035)], [.0072, .0062, .0030]), 'bone', None, .003) for j in range(4)]
    crown.add(path([on(-.30, .75, .10), on(-.10, .95, .06) + X(0, .01, 0), on(.12, .95, -.04) + X(0, .01, 0), on(.34, .7, -.22)], .016, 8), 'iron', None, .004); chain(crown, [on(.30, .75, -.18), on(.36, .55, -.12) + X(.02, 0, 0), on(.42, .40, -.06) + X(.03, 0, 0)], .056, .013, 'iron')
    return [body, arms, crown]
