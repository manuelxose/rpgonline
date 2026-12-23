"""Tábano de la putrefacción (ASHES-MON-018, 1×1): it does not eat the dead. It keeps them warm."""
import matter as M
from bug import *

J = dict(Root=(None, (0, 0, 0)), Pelvis=('Root', (0, .66, -.02)), Chest=('Pelvis', (0, .68, .05)), Neck=('Chest', (0, .69, .15)), Head=('Neck', (0, .68, .20)), Jaw=('Head', (0, .63, .25)), Tail1=('Pelvis', (0, .64, -.13)), Tail2=('Tail1', (0, .56, -.27)), WeaponR=('Jaw', (-.005, .47, .31)), WeaponL=('Jaw', (.005, .47, .31))); LASH, WINGS = [], []
LEGP = [((.075, .60, .11), (.215, .60, .21), (.20, .38, .27)), ((.085, .59, .03), (.265, .57, .02), (.255, .32, .0)), ((.075, .59, -.05), (.225, .60, -.17), (.215, .36, -.27))]
for m, s in ((1, 'L'), (-1, 'R')):
    J.update({f'Wing{s}': ('Chest', (.075 * m, .755, .03)), f'Wing2{s}': (f'Wing{s}', (.26 * m, .78, -.06))}); WINGS.append([f'Wing{s}', f'Wing2{s}'])
    for i, t in enumerate(LEGP): J.update({f'{n}{i}{s}': (('Chest', f'Hip{i}{s}', f'Knee{i}{s}')[j], (t[j][0] * m, *t[j][1:])) for j, n in enumerate(('Hip', 'Knee', 'Foot'))}); LASH.append([f'{n}{i}{s}' for n in ('Hip', 'Knee', 'Foot')])
BONES = J; JP = {k: V(*p) for k, (_, p) in J.items()}; PLAN = 'beast'; NECK = ['Neck']; TAIL = ['Tail1', 'Tail2']; STYLE = dict(step=.5, lunge=.30, rear=30, sway=.7, jaw=26, lie=.16, roll=168, hover=.035, hop=False, fold=20); FACE = (.64, .50); TURN = 30; POSTER = ('melee', .45, -36, 4)
crust = M.chitin((.05, .05, .045), (.26, .25, .20), .5)
def jewel(s):
    """The green of old flesh: it turns copper and blue with the light."""
    t = .5 + .5 * np.sin(5.2 * s.N[:, 1] + 3.4 * s.N[:, 2] + 2.2 * fbm(s.P, .08, 3, 2)); rgb = M.mix(M.C(.020, .060, .034), M.C(.070, .185, .100), t); rgb = M.mix(rgb, M.C(.19, .135, .050), step(.62, 1., t) * .55); rgb = M.mix(rgb, M.C(.028, .070, .105), step(.38, .0, t) * .6); b = step(.1, .5, s.cav)
    m = step(.12, .55, fbm(s.P, .055, 4, 11) + .25 * s.N[:, 1]); rgb = M.mix(rgb, M.C(.30, .29, .22) * (.75 + .3 * noise(s.P, .010, 5))[:, None], .72 * m)  # mould and the dust of the tomb
    return M.mix(rgb, M.C(.02, .022, .018), .85 * b), .38 + .42 * m + .10 * noise(s.P, .02, 4), .45 * (1 - m)
def bloat(s):
    """Skin stretched over what grows inside."""
    y = (JP['Tail1'][2] - s.P[:, 2]) / .055; f = np.abs(y - np.round(y)); j = jewel(s)[0]; g = M.mix(M.C(.30, .265, .185), M.C(.52, .46, .33), np.clip(.5 + .5 * fbm(s.P, .03, 3, 7), 0, 1)); v = step(.10, .0, np.abs(noise(s.P, (.03, .03, .03), 9))); g = M.mix(g, M.C(.24, .10, .10), .6 * v); k = step(.10, .22, f + .08 * noise(s.P, .03, 3)) * step(-.9, .15, s.N[:, 1] + .25); return M.mix(g, j, k), .46, .30 * k, (.035 * (1 - k))[:, None] * M.C(.75, .75, .30)
def facets(s): f, c = cells(s.P, .0085, 3)[:2]; return M.mix(M.C(.022, .008, .008), M.C(.185, .036, .026), np.clip(step(.10, .45, f) * (.55 + .45 * s.N[:, 1]), 0, 1)), .30, .05
MATS = dict(jewel=M.Matter(jewel), bloat=M.Matter(bloat, lambda P: .004 * np.cos((JP['Tail1'][2] - P[:, 2]) / .055 * 2 * np.pi) + .0015 * fbm(P, .02, 3, 4)), crust=crust, facet=M.Matter(facets, lambda P: .0016 * step(.0, .4, cells(P, .0085, 3)[0])), vein=M.chitin((.09, .07, .05), (.42, .34, .22), .3), web=M.Matter(lambda s: (M.mix(M.C(.085, .075, .055), M.C(.27, .25, .19), np.clip(.5 + .5 * noise(s.P, .05, 6), 0, 1)) * (.8 + .2 * M.C(.8, 1., .9)), .46, .0)), hair=M.hair((.05, .05, .045), (.26, .25, .20)), mouth=M.flesh((.32, .13, .12), (.24, .06, .06), (.50, .28, .24), .5), rot=M.slime((.30, .28, .10), (.62, .58, .26), (.24, .32, .08)), void=M.flat((.02, .015, .012), .6))


def pieces():
    rng = np.random.default_rng(18); T = Piece('torax', .0040, (-.17, .44, -.44), (.17, .87, .20), 12000, blend=.03); T.add(ball((0, .68, .045), (.108, .108, .125)), 'jewel', 'Chest').add(ball((0, .675, -.055), (.090, .088, .080)), 'jewel', 'Pelvis', .03).add(ball((0, .755, -.055), (.050, .030, .045)), 'jewel', 'Pelvis', .02)
    for x in (-.035, .035): T.cut(path([(x, .795, .10), (x * 1.1, .80, .03), (x, .775, -.05)], .0035), .006)
    T.add(path([(0, .655, -.09), (0, .640, -.13)], .052), 'jewel', 'Tail1', .02).add(ball((0, .600, -.245), (.122, .118, .165), euler(-26)), 'bloat', 'Tail1', .03).add(ball((0, .530, -.345), (.080, .078, .095), euler(-34)), 'bloat', 'Tail2', .05).add(path([(0, .49, -.39), (0, .455, -.42)], [.032, .010]), 'crust', 'Tail2', .02)
    for i in range(9): a = rng.uniform(-1.3, 1.3); p = T.fall((np.sin(a) * .3, .42 + .1 * rng.random(), -.25 - .10 * rng.random()), unit(V(-np.sin(a), .9, 0)), .5); T.add(ball(p, rng.uniform(.008, .018)), 'rot', 'Tail1' if p[2] > -.31 else 'Tail2', .008); i % 3 == 0 and T.add(path([p, p - V(0, .03, 0), p - V(0, .055 + .02 * rng.random(), 0)], [.007, .0045, .0065]), 'rot', 'Tail1' if p[2] > -.31 else 'Tail2', .004)
    fuzz = Piece('cerdas', .0030, (-.24, .40, -.50), (.24, .90, .32), 17000, blend=.004); fuzz.least = 60
    for i in range(460):  # bristles as thick as thorns
        head = i % 4 == 0; tail = i % 4 == 1; c = JP['Head'] + V(0, .0, -.01) if head else V(0, .59, -.25) if tail else V(0, .69, .02); d = unit(rng.normal(size=3) * (1, .8, 1) + V(0, .45, 0)); ref = c + d * .3; p = c + d * (.085 if head else .125 if tail else .108); L = rng.uniform(.020, .050) * (1.25 if i % 9 == 0 else .8); e = unit(d + V(0, .1, -.7)); fuzz.add(limb(p - d * .022, p + e * L, .0029, .0009), 'hair', 'Head' if head else 'Tail1' if tail else 'Chest')
    legs = Piece('patas', .0030, (-.32, .22, -.34), (.32, .70, .36), 14000, blend=.01)
    for i in range(3): leg(legs, JP, i, (.022, .016, .010), 'crust', 'crust', 'crust', .060, .02, 44, 3, .004, .024)
    [legs.add(limb(JP[f'Hip{i}{s}'], JP[f'Hip{i}{s}'] * .45 + V(0, .67, .02) * .55, .027, .036), 'jewel', 'Chest', .008) for i in range(3) for s in 'LR']  # coxae that stay with the thorax and reach well into it
    H = JP['Head']; head = Piece('cabeza', .0024, H + V(-.13, -.24, -.08), H + V(.13, .12, .20), 10500, blend=.012); head.add(ball(H + V(0, -.005, .0), (.062, .066, .052)), 'crust', 'Head').add(limb(JP['Neck'], H, .030, .034), 'crust', 'Neck', .01)
    head.pair(ball(H + V(.056, .012, .012), (.050, .064, .052), euler(0, 26, -10)), 'facet', 'Head', .003); head.add(path([H + V(0, .05, .036), H + V(0, .0, .058), H + V(0, -.040, .050)], [.014, .020, .024]), 'crust', 'Head', .010).pair(path([H + V(.009, .016, .058), H + V(.016, .030, .084), H + V(.026, .026, .108)], [.0068, .0052, .0014]), 'crust', 'Head', .003)
    j = JP['Jaw']; head.add(path([H + V(0, -.045, .030), j, j + V(0, -.06, .015)], [.026, .024, .018]), 'mouth', 'Jaw', .010).add(path([j + V(0, -.05, .012), j + V(0, -.10, .035), JP['WeaponR'] * (0, 1, 1) + V(0, .02, .0)], [.016, .0125, .0145]), 'crust', 'Jaw', .008).add(ball(JP['WeaponR'] * (0, 1, 1) + V(0, .010, .004), (.027, .015, .031), euler(24)), 'mouth', 'Jaw', .006)
    for t in np.linspace(-1.1, 1.1, 7): p = JP['WeaponR'] * (0, 1, 1) + V(0, .006, .004); d = V(np.sin(t), -.35, np.cos(t)); head.add(limb(p + d * .016, p + d * .040, .0046, .0008), 'crust', 'Jaw', .002)
    head.pair(path([j + V(.018, .0, .0), j + V(.026, -.04, .022), j + V(.018, -.085, .036)], [.0068, .0058, .0012]), 'crust', 'Jaw', .003)
    out = [T, fuzz, legs, head]
    for m, s in ((1, 'L'), (-1, 'R')):
        a = JP[f'Wing{s}']; w = Piece('ala' + s, .0026, np.minimum(a, a + V(.46 * m, -.02, -.36)) - (.03, .06, .02), np.maximum(a, a + V(.46 * m, .10, 0)) + (.03, .08, .08), 5200, blend=.004); lace(w, f'Wing{s}', a, a + V(.42 * m, .055, -.12), a + V(.075 * m, -.01, -.21), 'vein', 'web', .0078, 9, 11, 4 + m, sag=.016); w.weigh = lambda P, a=a, s=s: (lambda t: {f'Wing{s}': 1 - t, f'Wing2{s}': t})(step(.12, .27, np.abs(P[:, 0] - a[0]))); w.add(ball(a, (.026, .020, .026)), 'crust', f'Wing{s}', .004); out.append(w)
    return out
