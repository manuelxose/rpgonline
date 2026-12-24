"""Cenizón de fragua (ASHES-MON-001, 1×1): what the bellows cough up at the end of a shift. It hops back towards the fire, and if there is none, it makes one."""
import matter as M
from bug import *

A3 = [np.radians(a) for a in (0, 122, -122)]; J = dict(Root=(None, (0, 0, 0)), Pelvis=('Root', (0, .40, 0)), Chest=('Pelvis', (0, .44, 0)), Neck=('Chest', (0, .50, .02)), Head=('Neck', (0, .52, .05)), Jaw=('Head', (0, .46, .10)), WeaponR=('Head', (0, .44, .30)), WeaponL=('Head', (0, .44, .30)), Hu1=('Chest', (0, .66, -.04)), Hu2=('Hu1', (.02, .80, -.09)), Hu3=('Hu2', (-.02, .95, -.12)), Hu4=('Hu3', (.03, 1.09, -.19)))
LEGS = []
for i, a in enumerate(A3):
    d = X(np.sin(a), 0, np.cos(a)); up = 'Pelvis'
    for part, r, y in (('Hip', .10, .36), ('Knee', .27, .48), ('Foot', .33, .09)): n = f'{part}{i}'; p = d * r; J[n] = (up, (float(p[0]), y, float(p[2]))); up = n
    LEGS.append((f'Hip{i}', f'Knee{i}', f'Foot{i}', i / 3))
BONES = J; JP = {k: V(*p) for k, (_, p) in J.items()}; PLAN = 'beast'; TAIL = []; LASH = [['Hu1', 'Hu2', 'Hu3', 'Hu4']]; STYLE = dict(step=.62, lunge=.16, rear=16, sway=1.5, jaw=22, lie=.17, roll=40, hop=False, lift=.10); FACE = (.50, .52); TURN = 18; POSTER = ('cast', .5, -26, 4); CORE = X(0, .47, .03)
warm = lambda P: np.clip(1.45 - np.linalg.norm(P - CORE, axis=1) / .24, 0, 1)
ash = M.slag((.05, .046, .046), (.42, .39, .37), (1., .42, .07), .06, 1.1, warm)
def soot(s): h = step(.80, .56, s.P[:, 1] + .05 * noise(s.P, .06, 2)); return M.mix(M.mix(M.C(.055, .050, .052), M.C(.30, .275, .26), np.clip(.35 + .5 * noise(s.P, (.03, .05, .03), 4) + .5 * s.edge, 0, 1)), M.C(.9, .28, .05), .55 * h * step(.1, .6, s.cav + .3)), .95, 0., (h * step(.2, .7, s.cav + .35))[:, None] * M.C(.85, .22, .03)
MATS = dict(slag=ash, coal=M.Matter(lambda s: (lambda g: (M.mix(M.mix(M.C(.026, .024, .026), M.C(.17, .16, .165), np.clip(s.edge + .2 * noise(s.P, .02, 2), 0, 1)), M.C(1., .4, .06), .8 * g), .42, 0., g[:, None] * M.C(1., .34, .05)))(step(.030, .012, np.min([np.abs(np.linalg.norm(s.P - JP[f'Knee{i}'], axis=1) - .036) for i in range(3)], 0))), lambda P: .003 * noise(P, .022, 4)), core=M.Matter(lambda s: (lambda a: (M.ramp(a, (0, (.35, .05, .0)), (.45, (1., .32, .04)), (1, (1., .80, .32))), .6, 0., M.ramp(a, (0, (.35, .04, .0)), (.4, (1., .26, .03)), (1, (1., .70, .24)))))(np.clip(.55 + .7 * fbm(s.P, .05, 4, 2) + .2 * s.edge, 0, 1))), smoke=M.Matter(soot, lambda P: .004 * fbm(P, .03, 3, 2)), iron=M.iron(.7, (.20, .19, .19)))


def pieces():
    rng = np.random.default_rng(1); body = Piece('body', .0044, (-.27, .22, -.27), (.27, .80, .30), 14000, blend=.02); body.add(ball(CORE - X(0, .01, .02), (.140, .130, .125)), 'core', 'Chest')
    def lump(p, d, r, bone='Chest', k=.006): body.add(gem(p, unit(d), r, r * .7, r * .7, 5 + int(rng.integers(3)), .5, rng.uniform(0, 1)), 'slag', bone, k)
    for i in range(46):  # a shell of clinker with gaps between
        y = 1 - 2 * (i + .5) / 46; a = i * 2.39996; d = X(np.sqrt(1 - y * y) * np.sin(a), y, np.sqrt(1 - y * y) * np.cos(a)); p = CORE + d * (.158, .148, .146)
        if d[2] > .55 and -.62 < d[1] < .42 and abs(d[0]) < .72: continue
        lump(p, d + rng.normal(size=3) * .18, rng.uniform(.040, .060) * (1.15 if d[1] > .4 else 1))
    # a face by accident: two pits and a mouth where the crust split
    F_ = lambda x, y, z=.128: CORE + X(x, y, z)
    for m in (1, -1): lump(F_(.075 * m, .088, .115), (.3 * m, .8, 1), .050, 'Head', .010); lump(F_(.115 * m, .010, .095), (m, 0, .8), .045, 'Head', .010); body.add(ball(F_(.050 * m, .038, .090), (.028, .020, .024)), 'core', 'Head')
    lump(F_(0, .030, .125), (0, .2, 1), .032, 'Head', .010); lump(F_(0, .105, .105), (0, 1, .7), .045, 'Head', .010)
    for i in range(5): x = (i - 2) * .036; lump(F_(x, -.018 - .004 * abs(i - 2), .122 - .012 * abs(i - 2)), (x * 3, .2, 1), .024, 'Head', .004); lump(F_(x * .95, -.094 + .008 * abs(i - 2), .105 - .012 * abs(i - 2)), (x * 3, -.5, 1), .031, 'Jaw', .008)
    for i in range(4): x = (i - 1.5) * .034; body.add(path([F_(x, -.034, .122), F_(x, -.058 - .008 * (i % 2), .128)], [.0085, .0012]), 'slag', 'Head', .003)
    body.add(path([F_(.10, .06, -.05), F_(.17, .14, -.10), F_(.20, .19, -.09)], [.012, .011, .010]), 'iron', 'Chest', .004).add(ball(F_(.205, .198, -.088), (.021, .011, .021)), 'iron', 'Chest')  # a nail it swallowed
    legs = Piece('patas', .0042, (-.42, -.01, -.42), (.42, .60, .46), 9500, blend=.006)
    for i in range(3):
        h, n, f = (JP[f'{k}{i}'] for k in ('Hip', 'Knee', 'Foot')); d = unit((f - h) * (1, 0, 1))
        for a, b, r0, r1, bn, m in ((h, n, .040, .034, f'Hip{i}', 3), (n, f, .035, .023, f'Knee{i}', 4)):
            for j in range(m): t0, t1 = j / m, (j + 1) / m; p, q_ = a * (1 - t0) + b * t0, a * (1 - t1) + b * t1; r = r0 * (1 - t0) + r1 * t0; u = unit(q_ - p); o = rng.normal(size=3) * .004; legs.add(gem((p + q_) / 2 + o, u + rng.normal(size=3) * .10, r * 1.12, np.linalg.norm(q_ - p) * .72, np.linalg.norm(q_ - p) * .72, 6, .7, rng.uniform(0, 1)), 'coal', bn, .003)
        legs.add(ball(n, .034), 'coal', f'Knee{i}', .003); e = f + d * .05; e[1] = .004
        for s in (-1, 0, 1): t = rot((0, 1, 0), 38 * s) @ d; legs.add(path([f, f * (1, .5, 1) + t * .03, f * (1, 0, 1) + t * .088 + X(0, .005, 0)], [.024, .019, .003], 4), 'coal', f'Foot{i}', .004)
    plume = Piece('humo', .0046, (-.20, .56, -.36), (.22, 1.26, .10), 8000, blend=.03); P = [CORE + X(0, .12, -.04)] + [JP[f'Hu{i}'] for i in (1, 2, 3, 4)] + [X(.0, 1.20, -.27)]; c = curve(P, 8); bn = lambda u: f'Hu{min(4, 1 + int(u * 4))}'
    for k in range(4):  # ash that has not decided to fall
        ph = k * np.pi / 2; pts, rr = [], []
        for j in range(0, len(c), 3): u = j / (len(c) - 1); w = .018 + .042 * np.sin(np.pi * min(u * 1.1, 1)); a = ph + u * 7.5; pts.append(c[j] + X(np.cos(a) * w, 0, np.sin(a) * w)); rr.append((.034 * (1 - u) ** .8 + .0035) * (1 + .25 * np.sin(j * 1.7 + k)))
        for j in range(len(pts) - 1): plume.add(limb(pts[j], pts[j + 1], rr[j], rr[j + 1]), 'smoke', bn(j / (len(pts) - 1)), .012)
    for i in range(9): u = rng.uniform(.25, .95); p = c[int(u * (len(c) - 1))] + rng.normal(size=3) * .02; r = .030 * (1 - u) + .008; plume.add(ball(p, r), 'smoke', bn(u), .014)
    return [body, legs, plume]
