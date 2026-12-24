"""Zancuda de Puesta (REF-17): stilt-legged and patient. It carries its whole brood under it, warm and lit from within, and hatches it over whoever falls."""
import matter as M
from anatomy import *

HIP = [(.062, .88, .06), (.06, .86, -.10)]; KNEE = [(.25, 1.15, .22), (.26, 1.20, -.25)]; FOOT = [(.36, .10, .37), (.36, .10, -.40)]
J = dict(Root=(None, (0, 0, 0)), Pelvis=('Root', (0, .87, -.08)), Chest=('Pelvis', (0, .90, .03)), Neck=('Chest', (0, 1.0, .12)), Head=('Neck', (0, 1.075, .17)), Jaw=('Head', (0, 1.055, .225)), Abd1=('Pelvis', (0, .85, -.13)), Abd2=('Abd1', (0, .74, -.17)))
LEGS = []; LASH = []
for s, m in (('L', 1), ('R', -1)):
    for i in range(2): J.update({f'Hip{i}{s}': ('Pelvis', (HIP[i][0] * m, *HIP[i][1:])), f'Knee{i}{s}': (f'Hip{i}{s}', (KNEE[i][0] * m, *KNEE[i][1:])), f'Foot{i}{s}': (f'Knee{i}{s}', (FOOT[i][0] * m, *FOOT[i][1:]))}); LEGS.append((f'Hip{i}{s}', f'Knee{i}{s}', f'Foot{i}{s}', (i + (s == 'R')) % 2 * .5))
    J.update({'Arm' + s: ('Chest', (.07 * m, .97, .11)), 'Forearm' + s: ('Arm' + s, (.13 * m, .80, .25)), 'Claw' + s: ('Forearm' + s, (.12 * m, 1.03, .36)), 'Weapon' + s: ('Claw' + s, (.10 * m, .83, .44))}); LASH.append(['Arm' + s, 'Forearm' + s, 'Claw' + s])
BONES = J; PLAN = 'beast'; TAIL = ['Abd1', 'Abd2']; STYLE = dict(step=1.05, lunge=.26, rear=14, sway=.7, jaw=22, lie=.15, roll=82, hop=False, lift=.2); FACE = (None, .5); TURN = 28; POSTER = ('roar', .6, -34, 2)
eggs = [V(np.cos(i * 2.39996) * np.sqrt(1 - y * y) * .138, .60 + y * .185, -.175 + np.sin(i * 2.39996) * np.sqrt(1 - y * y) * .15) for i in range(46) for y in [1 - 2 * (i + .5) / 46]]
def yolk(s):
    a = np.clip(.5 + .8 * M.fbm(s.P, .06, 3, 4), 0, 1); k = step(.0, .7, s.edge + .35) * s.ao; grub = step(.25, .7, noise(s.P, (.022, .03, .022), 8)); rgb = M.mix(M.mix(M.C(.50, .24, .09), M.C(.80, .58, .32), a * .6 + .3 * s.edge), M.C(.20, .07, .03), .75 * grub); k = k * (1 - .8 * grub); return M.mix(rgb, M.C(.17, .05, .02), np.clip(.9 * s.cav + .5 * (1 - s.ao), 0, .92)), .42, 0., np.clip(M.C(.95, .36, .06) * (.10 + .42 * a * k)[:, None], 0, 1)
MATS = dict(shell=M.chitin((.10, .085, .07), (.56, .47, .34), .5), plate=M.chitin((.07, .05, .045), (.40, .27, .17), .3, .44), egg=M.Matter(yolk, None, lambda P: .0005 * noise(P, .012, 2)), web=M.flesh((.50, .36, .27), (.40, .16, .10), (.68, .55, .40), .4), claw=M.horn((.11, .07, .05), (.46, .30, .17)), eye=M.glow((.95, .55, .12), .8), void=M.flat((.03, .018, .015), .6))


def pieces():
    rng = np.random.default_rng(3); legs = Piece('legs', .0034, (-.45, -.01, -.5), (.45, 1.26, .47), 11000, blend=.014); up = V(0, 1, 0)
    for i in range(2):
        h, k, f = V(*HIP[i]), V(*KNEE[i]), V(*FOOT[i]); out = unit((f - h) * (1, 0, 1)); tip = f + out * .03; tip[1] = .004; A, B, D = f'Hip{i}L', f'Knee{i}L', f'Foot{i}L'
        legs.pair(ball(h, (.042, .046, .044)), 'shell', A).pair(path([h, h * .55 + k * .45 + out * .02, k], [.026, .035, .019]), 'shell', A, .01).pair(ball(k + up * .006, (.026, .03, .026)), 'plate', B, .006).pair(limb(k + up * .02, k + up * .065 + out * .02, .012, .0025), 'claw', B, .006)
        legs.pair(path([k, k * .72 + f * .28 + out * .03, k * .3 + f * .7 + out * .012, f], [.021, .0235, .0165, .0125]), 'shell', B, .006).pair(ball(f, .0165), 'plate', D, .004).pair(path([f, f * .5 + tip * .5 + out * .008, tip], [.0135, .011, .0045]), 'claw', D, .004)
        for q in (-1, 0, 1): sd = np.cross(out, up) * q; legs.pair(path([tip + up * .018, tip + out * .03 + sd * .026 + up * .02, tip + out * .046 + sd * .036], [.0065, .0058, .0016]), 'claw', D, .003)
        for n in range(15): t = .06 + n * .06; c = k * (1 - t) + f * t + out * .028 * np.sin(np.pi * min(t * 1.6, 1)); legs.pair(limb(c, c + out * .016 - up * (.02 + .012 * (n % 2)) + np.cross(out, up) * .012 * (-1) ** n, .0052, .0012), 'claw', B, .003)
    body = Piece('body', .0029, (-.2, .72, -.24), (.2, 1.24, .5), 15000, blend=.016)
    body.add(ball((0, .89, -.03), (.088, .07, .125), euler(-10)), 'shell', 'Pelvis').add(ball((0, .945, .075), (.078, .078, .082)), 'shell', 'Chest', .04)
    for i in range(6): t = i / 5; c = V(0, .945 + .055 * np.sin(t * 2.6), -.135 + .235 * t); q = ball(c - V(0, .035, 0), (.092 - .018 * abs(t - .4), .072, .042), euler(-34 + 40 * t)); body.add(both(less(q, grow(q, -.011)), half((0, -1, -.15), c - V(0, .03, 0))), 'plate', 'Pelvis' if t < .5 else 'Chest', .003).add(limb(c + V(0, .028, -.004), c + V(0, .062, -.045), .013, .002), 'claw', 'Pelvis' if t < .5 else 'Chest', .008)
    body.add(path([(0, .97, .10), (0, 1.02, .135), (0, 1.07, .165)], [.046, .034, .032]), 'shell', 'Neck', .02); [body.add(ring((0, 1.0 + .024 * i, .122 + .017 * i), (0, 1, .7), .034, .0065, 1.4), 'plate', 'Neck', .004) for i in range(3)]
    H = lambda x, y, z: V(0, 1.085, .185) + euler(12) @ V(x, y, z)  # a long mask swept back in a crest
    body.add(ball(H(0, .01, .005), (.043, .046, .062), euler(12)), 'plate', 'Head', .012).add(ball(H(0, -.012, .06), (.028, .026, .045), euler(24)), 'plate', 'Head', .02).add(path([H(0, .03, -.01), H(0, .068, -.055), H(0, .092, -.115)], [.034, .026, .006], flat=((1, 0, 0), .55)), 'plate', 'Head', .016)
    body.pair(path([H(.022, .026, .0), H(.05, .056, -.04), H(.066, .068, -.09)], [.018, .012, .002]), 'claw', 'Head', .01)
    for x, y, z, r in ((.036, .01, .036, .0115), (.031, -.006, .058, .0085), (.04, .02, .012, .0085), (.017, .016, .07, .006)): body.pair(ball(H(x, y, z), r * 1.35), 'void', 'Head', .003).pair(ball(H(x * 1.08, y, z + .003), r), 'eye', 'Head')
    for a, b, c, r in (((.018, -.026, .07), (.044, -.05, .115), (.012, -.066, .15), .0125), ((.012, -.036, .055), (.028, -.07, .08), (.006, -.092, .1), .0095)): body.pair(path([H(*a), H(*b), H(*c)], [r, r * .85, .0015]), 'claw', 'Jaw', .004)
    for i in range(5): body.pair(limb(H(.008 + .005 * i, -.034, .085 - .008 * i), H(.007 + .005 * i, -.056, .09 - .008 * i), .0036, .001), 'claw', 'Jaw')
    arm, el, wr, tp = V(.07, .97, .11), V(.13, .80, .25), V(.12, 1.03, .36), V(.10, .80, .445)  # raptorial arms, folded
    body.pair(ball(arm, .034), 'shell', 'ArmL', .012).pair(path([arm, (arm + el) / 2 + V(.02, .01, 0), el], [.026, .031, .018]), 'shell', 'ArmL', .008).pair(ball(el, .0225), 'plate', 'ForearmL', .005).pair(path([el, el * .5 + wr * .5 + V(.006, 0, .022), wr], [.02, .029, .017]), 'plate', 'ForearmL', .006).pair(ball(wr, .019), 'plate', 'ClawL', .005)
    body.pair(path([wr, wr * .55 + tp * .45 + V(0, .03, .035), tp + V(0, .05, .012), tp], [.0165, .0165, .01, .0014], flat=((1, 0, 0), .6)), 'claw', 'ClawL', .004)
    for i in range(7): t = .14 + .11 * i; c = el * (1 - t) + wr * t + V(.003, 0, .02 + .012 * np.sin(np.pi * t)); body.pair(limb(c, c + V(0, .008, .036 + .01 * (i % 2)), .0056, .001), 'claw', 'ForearmL', .003)
    sac = Piece('brood', .0033, (-.24, .34, -.42), (.24, .9, .06), 13000, blend=.03); sac.add(ball((0, .60, -.175), (.128, .175, .138)), 'egg', 'Abd2').add(limb((0, .87, -.11), (0, .76, -.16), .05, .062), 'web', 'Abd1', .05)
    for i, e in enumerate(eggs): sac.add(ball(e, .034 + .007 * rng.random()), 'egg', 'Abd2', .006)
    for i in range(13):  # the cords that hold it
        a = i / 13 * 2 * np.pi; P = [(.05 * np.cos(a), .815, -.135 + .05 * np.sin(a))] + [(np.cos(a + .35 * np.sin(q * 2 + i)) * r, y, -.175 + np.sin(a + .35 * np.sin(q * 2 + i)) * r * 1.08) for q, (r, y) in enumerate(((.128, .72), (.168, .61), (.14, .50), (.035, .405)))]; sac.add(path(P, [.013, .0085, .0062, .006, .008]), 'web', 'Abd2', .012)
    for i in range(4): a = i * 1.7; p = V(.03 * np.cos(a), .41, -.175 + .03 * np.sin(a)); sac.add(path([p, p - V(.01, .035, 0), p - V(-.004, .06 + .012 * (i % 2), .006)], [.009, .006, .002]), 'web', 'Abd2', .008)
    young = Piece('young', .0022, (-.22, .5, -.36), (.22, 1.06, .12), 5000, blend=.008)  # the first hatched
    for c, n, b in (((.0, .985, -.10), (0, 1, -.2), 'Pelvis'), ((.095, .70, -.06), (.7, .5, .6), 'Abd2'), ((-.135, .66, -.12), (-1, .3, .2), 'Abd2'), ((.12, .56, -.26), (.8, 0, -.6), 'Abd2'), ((-.05, .75, -.29), (-.2, .5, -1), 'Abd2')):
        n = unit(n); c = V(*c) + n * .012; t = unit(np.cross(n, (.3, .2, 1))); s = np.cross(n, t); young.add(ball(c, .0155), 'plate', b).add(ball(c + t * .02 + n * .002, .0095), 'shell', b, .004)
        for q in range(8): a = (-1) ** q * (.5 + .55 * (q // 2)); d = t * np.cos(a) + s * np.sin(a); young.add(path([c + d * .01, c + d * .034 + n * .016, c + d * .05 - n * .012], [.0036, .003, .0012]), 'shell', b, .002)
    return [legs, body, sac, young]
