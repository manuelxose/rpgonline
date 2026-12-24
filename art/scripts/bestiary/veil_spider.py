"""Tejedora Ciega (REF-22): a cave spider whose eyes healed over. It weaves by touch, and its last guest still pushes at the silk from inside."""
import matter as M
from anatomy import *

HIP = [(.054, .285, .125), (.064, .28, .06), (.064, .28, -.005), (.05, .285, -.065)]; KNEE = [(.17, .47, .30), (.25, .49, .13), (.25, .49, -.12), (.16, .50, -.30)]; FOOT = [(.20, .07, .47), (.42, .07, .20), (.42, .07, -.19), (.24, .07, -.47)]
J = dict(Root=(None, (0, 0, 0)), Pelvis=('Root', (0, .30, -.04)), Chest=('Pelvis', (0, .30, 0)), Neck=('Chest', (0, .305, .11)), Head=('Neck', (0, .305, .145)), Jaw=('Head', (0, .298, .175)), WeaponR=('Jaw', (-.02, .215, .21)), WeaponL=('Jaw', (.02, .215, .21)), Abd1=('Pelvis', (0, .315, -.09)), Abd2=('Abd1', (0, .36, -.18)))
LEGS = []
for i in range(4):
    for s in 'LR':
        m = 1 if s == 'L' else -1; J.update({f'Hip{i}{s}': ('Pelvis', (HIP[i][0] * m, *HIP[i][1:])), f'Knee{i}{s}': (f'Hip{i}{s}', (KNEE[i][0] * m, *KNEE[i][1:])), f'Foot{i}{s}': (f'Knee{i}{s}', (FOOT[i][0] * m, *FOOT[i][1:]))}); LEGS.append((f'Hip{i}{s}', f'Knee{i}{s}', f'Foot{i}{s}', (i + (s == 'R')) % 2 * .5 + i * .04))
BONES = J; PLAN = 'beast'; TAIL = ['Abd1', 'Abd2']; STYLE = dict(step=.62, lunge=.2, rear=30, sway=.5, jaw=34, lie=.13, roll=174, hop=False, lift=.09); FACE = (.33, .52); TURN = 22; POSTER = ('roar', .6, -32, 6)
MATS = dict(shell=M.chitin((.085, .062, .055), (.50, .38, .27), .42), pale=M.flesh((.60, .50, .44), (.42, .20, .18), (.74, .66, .58), .6), silk=M.cloth((.52, .49, .43), (.82, .79, .71), .004, .55), band=M.cloth((.60, .57, .50), (.88, .85, .78), .003, .4), fang=M.horn((.35, .05, .03), (.07, .035, .03)), void=M.flat((.03, .018, .018), .8), bone=M.bone())


def pieces():
    rng = np.random.default_rng(5); legs = Piece('legs', .0028, (-.5, -.01, -.56), (.5, .56, .56), 15000, blend=.012)
    for i in range(4):
        h, k, f = V(*HIP[i]), V(*KNEE[i]), V(*FOOT[i]); out = unit((f - h) * (1, 0, 1)); tip = f + out * .03; tip[1] = .004; A, B, D = f'Hip{i}L', f'Knee{i}L', f'Foot{i}L'; up = V(0, 1, 0)
        legs.pair(ball(h, (.03, .026, .028)), 'shell', A).pair(path([h, h * .55 + k * .45 + up * .022, k], [.019, .028, .016]), 'shell', A, .006).pair(ball(k + up * .003, (.021, .02, .021)), 'shell', B, .004)
        legs.pair(path([k, k * .6 + f * .4 + out * .028, f], [.0165, .0185, .0098]), 'shell', B, .005).pair(ball(f, .0125), 'shell', D, .003).pair(path([f, f * .45 + tip * .55 + out * .005, tip], [.0105, .0082, .0036]), 'shell', D, .003)
        for q in (-1, 1): sd = np.cross(out, up) * q; legs.pair(path([tip + up * .008, tip + out * .012 + sd * .008 + up * .006, tip + out * .018 + sd * .011 - up * .001], [.0034, .0028, .001]), 'fang', D)
        for t in (.3, .62): c = h * (1 - t) + k * t + up * .022 * (1 - abs(2 * t - 1)); legs.pair(ring(c, k - h, .0235 - .004 * t, .003, 1.2), 'pale', A, .003)
        for n in range(26):  # bristles, longer under the shin
            t = rng.random(); a, b, w = (h, k, A) if n % 3 == 0 else (k, f, B); c = a * (1 - t) + b * t + (up * .02 * (1 - abs(2 * t - 1)) if w == A else out * .024 * (1 - abs(2 * t - 1))); d = unit(np.cross(b - a, rng.normal(size=3)) + (b - a) * 1.2); legs.pair(limb(c, c + d * rng.uniform(.028, .048), .0026, .0009), 'shell', w)
    body = Piece('body', .0024, (-.13, .17, -.13), (.13, .39, .29), 9000, blend=.012)
    body.add(ball((0, .305, .03), (.084, .045, .105)), 'shell', 'Chest').add(ball((0, .272, .02), (.058, .03, .085)), 'shell', 'Chest', .015).add(ball((0, .317, .13), (.056, .043, .055)), 'shell', 'Head', .02); body.cut(ball((0, .356, .0), (.007, .02, .03)), .012)
    for a in (35, 75, 115, 150): d = euler(0, a) @ V(0, 0, 1); body.cuts(limb(V(0, .354, .01) + d * .025, V(0, .325, .01) + d * .085, .003, .006), .009)
    for i, (x, y, z, r) in enumerate(((.0135, .338, .176, .0095), (.034, .333, .166, .0085), (.017, .318, .184, .0075), (.045, .318, .148, .007))):  # sockets, healed shut
        body.pair(ball((x, y, z - .004), r * 1.5), 'pale', 'Head', .006).cuts(ball((x * 1.03, y, z + r * .75), r), .004); body.pair(limb((x - r * .8, y + .001, z + .003), (x + r * .8, y - .001, z + .002), .0014), 'void', 'Head')
    body.pair(path([(.02, .305, .168), (.027, .29, .206), (.026, .25, .222)], [.0215, .022, .0135]), 'shell', 'Jaw', .006).pair(path([(.026, .25, .222), (.024, .222, .224), (.013, .198, .20)], [.0098, .0068, .0012]), 'fang', 'Jaw', .002)
    for i in range(4): body.pair(limb((.018, .268 - i * .008, .213), (.008, .264 - i * .008, .222), .003, .001), 'fang', 'Jaw')
    body.pair(path([(.047, .287, .155), (.088, .312, .20), (.082, .245, .255), (.072, .215, .262)], [.0115, .0115, .0095, .0075]), 'shell', 'Head', .004).add(limb((0, .308, -.06), (0, .325, -.13), .021, .024), 'shell', 'Abd1', .01)
    for n in range(70): p = V(rng.uniform(-.07, .07), .345, rng.uniform(-.05, .15)); d = unit(V(p[0] * 6, 1, rng.uniform(-.8, .3))); body.add(limb(p - d * .012, p + d * rng.uniform(.012, .026), .0019, .0008), 'shell', 'Chest')
    ab = Piece('sac', .0031, (-.2, .15, -.52), (.2, .62, -.05), 11000, blend=.02); c = V(0, .40, -.255); E = ball(c, (.138, .13, .178), euler(14)); ab.add(E, 'silk', 'Abd2').add(ball((0, .335, -.12), (.05, .045, .05)), 'silk', 'Abd1', .04)
    Q = euler(-52, 14); X = lambda x, y, z: V(.018, .508, -.185) + Q @ V(x, y, z)  # a face, and two hands
    ab.add(ball(X(0, 0, -.018), (.055, .072, .04), Q), 'silk', None, .022).add(path([X(-.036, .026, .008), X(0, .03, .021), X(.036, .026, .008)], .0085), 'silk', None, .012).add(path([X(0, .024, .015), X(0, .0, .03), X(0, -.01, .03)], [.006, .0085, .0105]), 'silk', None, .01)
    for m in (-1, 1): ab.add(ball(X(.03 * m, -.008, .008), (.014, .012, .012), Q), 'silk', None, .014).cut(ball(X(.021 * m, .012, .026), (.014, .0115, .014), Q), .009)
    ab.cut(ball(X(0, -.041, .018), (.0155, .024, .022), Q), .01)
    for m, (hx, hy) in ((-1, (-.105, -.03)), (1, (.1, .012))):
        ab.add(ball(X(hx, hy, -.032), (.022, .024, .016), Q), 'silk', None, .016)
        for i in range(5): a = np.radians(-50 + 25 * i) + .2 * m; e = X(hx + np.sin(a) * .05, hy + np.cos(a) * .05, -.036 - .014 * abs(np.sin(a))); ab.add(path([X(hx, hy, -.026), (X(hx, hy, -.012) + e) / 2, e], [.009, .0078, .0062]), 'silk', None, .007)
    for i in range(15):  # winding sheets
        n = unit(rng.normal(size=3) * (1, .8, 1.3)); o = c + rng.uniform(-.7, .7) * n * .1 - V(0, .02, .04); w = rng.uniform(.007, .014); ab.add(both(less(grow(E, .0065), grow(E, -.002)), both(half(n, o + n * w), half(-n, o - n * w))), 'band', None, .003)
    for i in range(3): p = V((-.03, .035, 0)[i], .335 - .01 * i, -.418 - .006 * i); ab.add(limb(p, p + V(p[0] * .3, -.03, -.04), .016, .006), 'shell', 'Abd2', .008)
    for i, (x, z, L, r) in enumerate(((-.075, -.33, .055, .021), (.06, -.37, .075, .026), (.095, -.22, .045, .017))):  # what it keeps for later
        a = V(x, .31, z); b = a - V(0, L, 0); ab.add(limb(a, b, .0032), 'band', 'Abd2').add(ball(b - V(0, r * 1.1, 0), (r, r * 1.7, r)), 'silk', 'Abd2', .008)
        for q in range(4): ab.add(ring(b - V(0, r * (.1 + .6 * q), 0), (.3 * (-1) ** q, 1, .2), r * (.75, 1.0, .95, .6)[q], .003, 1.6), 'band', 'Abd2', .002)
    for n in range(9): a = rng.uniform(0, 2 * np.pi); p = c + V(np.cos(a) * .12, -.06, np.sin(a) * .15); L = rng.uniform(.04, .1); ab.add(path([p, p - V(-.01, L * .5, .01), p - V(0, L, 0)], [.004, .0032, .0022]), 'band', 'Abd2', .004)
    return [legs, body, ab]
