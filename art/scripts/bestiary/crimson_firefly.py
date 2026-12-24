"""Luciérnaga carmesí (ASHES-MON-036, 1×1): miners followed it once, thinking it was somebody's lamp. It learnt to blink like one."""
import matter as M
from bug import *

J = dict(Root=(None, (0, 0, 0)), Pelvis=('Root', (0, .72, .0)), Chest=('Pelvis', (0, .75, .06)), Neck=('Chest', (0, .79, .14)), Head=('Neck', (0, .81, .185)), Jaw=('Head', (0, .785, .215)), Tail1=('Pelvis', (0, .68, -.09)), Tail2=('Tail1', (0, .59, -.19)), Tail3=('Tail2', (0, .48, -.25)), WeaponR=('Head', (-.02, .77, .27)), WeaponL=('Head', (.02, .77, .27)))
LASH, WINGS = [], []; WP = [((.055, .82, .085), (.50, 1.02, .10), (.10, .80, -.06)), ((.060, .80, .03), (.55, .84, -.10), (.13, .76, -.13)), ((.055, .77, -.03), (.42, .66, -.26), (.10, .68, -.17))]
LEGP = [((.034, .716, .090), (.150, .66, .20), (.120, .50, .25)), ((.038, .712, .05), (.175, .62, .06), (.150, .45, .06)), ((.034, .706, .005), (.150, .62, -.08), (.130, .46, -.12))]
for m, s in ((1, 'L'), (-1, 'R')):
    for i, (a, b, c) in enumerate(WP): J[f'Wing{i}{s}'] = ('Chest', (a[0] * m, a[1], a[2])); WINGS.append([f'Wing{i}{s}'])
    for i, t in enumerate(LEGP): J.update({f'{n}{i}{s}': (('Chest', f'Hip{i}{s}', f'Knee{i}{s}')[j], (t[j][0] * m, *t[j][1:])) for j, n in enumerate(('Hip', 'Knee', 'Foot'))}); LASH.append([f'{n}{i}{s}' for n in ('Hip', 'Knee', 'Foot')])
    J.update({f'Ant{s}': ('Head', (.018 * m, .84, .215)), f'Ant2{s}': (f'Ant{s}', (.075 * m, .97, .27)), f'Ant3{s}': (f'Ant2{s}', (.13 * m, .99, .38))}); LASH.append([f'Ant{s}', f'Ant2{s}', f'Ant3{s}'])
BONES = J; JP = {k: V(*p) for k, (_, p) in J.items()}; PLAN = 'beast'; NECK = ['Neck']; TAIL = ['Tail1', 'Tail2', 'Tail3']; STYLE = dict(lash=.6, step=.5, lunge=.26, rear=26, sway=.8, jaw=20, lie=.14, roll=160, hover=.045, hop=False, fold=16); FACE = (.78, .52); TURN = 30; POSTER = ('cast', .5, -34, 4); LAMP = V(0, .50, -.245)
shell = M.chitin((.10, .022, .020), (.40, .10, .07), .45)
def lamp(s):
    """Dark red rings, and between them the light it steals."""
    a = shell.paint(s); u = (V(0, .72, 0)[1] - s.P[:, 1]) / .040; f = np.abs(u - np.round(u)); low = step(.64, .52, s.P[:, 1]); g = step(.10, .26, f + .05 * noise(s.P, .02, 3)) * low; v = step(.0, .5, np.abs(noise(s.P, (.02, .03, .02), 5))); hot = M.mix(M.C(1., .16, .05), M.C(1., .48, .20), v); return M.mix(a[0], hot, g), M.mix(np.full((len(g), 1), a[1] if np.ndim(a[1]) == 0 else .4), np.full((len(g), 1), .30), g)[:, 0], 0., (g * (.45 + .55 * v))[:, None] * hot
def film(s): v = np.clip(.5 + .5 * noise(s.P, .05, 6), 0, 1); r = step(.10, .45, np.linalg.norm(s.P - (0, .78, .02), axis=1)); rgb = M.mix(M.C(.30, .070, .050), M.C(.52, .30, .23), v * r); return rgb, .32, 0., (.10 * (1 - r) + .03)[:, None] * M.C(1., .22, .08)
MATS = dict(shell=shell, lamp=M.Matter(lamp, lambda P: .0035 * np.cos((.72 - P[:, 1]) / .040 * 2 * np.pi) * step(.70, .62, P[:, 1])), film=M.Matter(film), vein=M.chitin((.12, .03, .025), (.46, .15, .09), .3), fuzz=M.hair((.14, .035, .03), (.52, .22, .15)), eye=M.Matter(lambda s: (M.mix(M.C(.015, .012, .02), M.C(.16, .10, .14), step(.05, .4, cells(s.P, .007, 3)[0]) * np.clip(.5 + .5 * s.N[:, 1], 0, 1)), .26, .05)), bead=M.glow((1., .34, .12), 1.), jaw=M.horn((.05, .02, .02), (.34, .12, .08)))


def pieces():
    rng = np.random.default_rng(36); B = Piece('cuerpo', .0032, (-.13, .34, -.36), (.13, .92, .20), 12000, blend=.022); B.add(ball((0, .765, .055), (.066, .068, .088), euler(-16)), 'shell', 'Chest').add(ball((0, .725, -.03), (.052, .052, .062)), 'shell', 'Pelvis', .02)
    B.add(both(less(ball((0, .80, .085), (.088, .062, .098), euler(-20)), ball((0, .785, .09), (.080, .054, .094), euler(-20))), half((0, -1, .15), (0, .785, 0))), 'shell', 'Chest', .003)
    line = [(0, .715, -.05), (0, .67, -.115), (0, .59, -.19), (0, .50, -.245), (0, .415, -.255), (0, .37, -.235)]; [B.add(path(line[i:i + 3], r, 6), 'lamp', b, .012) for i, r, b in ((0, [.034, .056, .070], 'Tail1'), (2, [.070, .066, .044], 'Tail2'), (3, [.066, .044, .008], 'Tail3'))]
    legs = Piece('patas', .0028, (-.22, .36, -.20), (.22, .74, .32), 9500, blend=.008)
    for i in range(3): leg(legs, JP, i, (.0135, .0100, .0068), 'shell', 'shell', 'jaw', .045, .015, 26, 5, .003, .016)
    [legs.add(ball(JP[f'Hip{i}{s}'], .019), 'shell', 'Chest', .004) for i in range(3) for s in 'LR']  # sockets that stay with the thorax
    H = JP['Head']; h = Piece('cabeza', .0022, H + V(-.20, -.10, -.09), H + V(.20, .24, .26), 9500, blend=.010); h.add(ball(H, (.044, .042, .040)), 'shell', 'Head').add(limb(JP['Neck'], H, .026, .030), 'shell', 'Neck', .01).pair(ball(H + V(.034, .006, .014), (.027, .034, .030), euler(0, 24, -12)), 'eye', 'Head', .002).add(ball(H + V(0, -.022, .024), (.026, .022, .024)), 'shell', 'Head', .008)
    h.pair(path([H + V(.018, -.030, .030), H + V(.030, -.044, .062), H + V(.006, -.052, .088)], [.0085, .0074, .0012]), 'jaw', 'Jaw', .003)
    for m, s in ((1, 'L'), (-1, 'R')):
        a, b, c = JP[f'Ant{s}'], JP[f'Ant2{s}'], JP[f'Ant3{s}']; h.add(path([a - V(0, .01, .01), a * .45 + b * .55 + V(.004 * m, .006, -.01), b], [.0062, .0050, .0044]), 'shell', f'Ant{s}', .003).add(path([b, b * .5 + c * .5 + V(0, .022, 0), c], [.0044, .0040, .0050]), 'shell', f'Ant2{s}').add(ball(c + V(0, -.004, .008), (.0085, .0130, .0085), euler(24, 0, 18 * m)), 'bead', f'Ant3{s}', .002)
        for t in np.linspace(.15, .95, 9): p = a * (1 - t) + b * t; h.add(limb(p, p + V(.022 * m, .004, -.014), .0026, .0009), 'fuzz', f'Ant{s}')
    ruff = Piece('gorguera', .0028, (-.14, .62, .0), (.14, .92, .22), 5000, blend=.004); ruff.least = 60
    for i in range(70): a = i * 2.4; t = (i + .5) / 70; d = unit(V(np.sin(a), np.cos(a), -.25 + .3 * t)); p = V(0, .795, .135 - .05 * t) + d * .034; ruff.add(path([p, p + d * .024 + V(0, 0, -.004), p + d * .046 + V(0, -.004, -.020)], [.0052, .0044, .0010], 4), 'fuzz', 'Chest', .002)
    out = [B, legs, h, ruff]
    for m, s in ((1, 'L'), (-1, 'R')):
        for i, (a, b, c) in enumerate(WP): a, b, c = (V(q[0] * m, *q[1:]) for q in (a, b, c)); w = Piece(f'ala{i}{s}', .0026, np.minimum(np.minimum(a, b), c) - .06, np.maximum(np.maximum(a, b), c) + .06, 2600, f'Wing{i}{s}', blend=.004); lace(w, None, a, b, a + unit(c - a) * (.13, .15, .11)[i], 'vein', 'film', .0044, 5, 4, 10 * i + m + 1, sag=.014); w.add(ball(a, .014), 'shell', None, .004); out.append(w)
    return out
