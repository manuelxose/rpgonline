"""Guardia Hueco (REF-15): a drawn-by-lot sentry who still stands his watch. Riveted helm, mail coif, wine-red cloak, plank shield; his lead tally is sewn on the shoulder."""
import matter as M
from anatomy import *

J = joints(WeaponL=(.264, .66, .05)); BONES = rig(J); PLAN = 'biped'
STYLE = dict(stance='shield', stoop=0, stiff=.8, sway=.7, wide=1.12, step=.9, pose=dict(l=(.17, .0, .21), r=(-.21, .02, .12), pr=(0, -12, 0), s=(-2, 3, 0))) if CAPTAIN[0] else dict(stance='shield', stoop=9, stiff=.8, sway=1.2)
HX, HZ = 0., .004; SK = J['Head'] + V(0, .1, .006)
MATS = dict(bone=M.bone(), tooth=M.bone((.70, .62, .44), (.24, .15, .08), 0), hide=M.leather((.17, .105, .075), (.31, .21, .14)), iron=M.iron(.74, (.30, .29, .295)), helm=M.iron(.6, (.29, .285, .30)), steel=M.iron(.48, (.36, .355, .36), .7), strap=M.leather(),
            cloak=M.cloth((.215, .042, .05), (.36, .085, .08), stain=.95), rag=M.cloth((.21, .165, .12), (.40, .33, .24), stain=.8), mail=M.mail((0, 0), .0165), plank=M.wood(), lead=M.metal((.33, .34, .37), (.60, .61, .64), (.08, .08, .09), .5), ember=M.glow((.85, .27, .05), .8), void=M.flat((.02, .015, .015), .9), crest=M.hair((.16, .03, .035), (.42, .10, .09), .004))


def cloak(x, y, z):
    """Torn cape from the collar to the calves, open in front."""
    zc = z + F(.012); a = np.arctan2(x, -zc); u = np.clip((F(1.16) - y) / F(.98), 0, 1); r = .118 + .085 * np.minimum(u * 5, 1) + .075 * u + .03 * u * u; amp = .004 + .021 * u
    r = r + amp * np.sin(9 * a + 1.3 * np.sin(3 * a) + 2 * u) + .35 * amp * np.sin(17 * a + 1.7); R = np.sqrt((x * F(.98)) ** 2 + (zc * F(1.12)) ** 2)
    hem = .2 + .07 * np.sin(3.1 * a + .6) + .05 * np.sin(11 * a) * np.sin(4 * a + 1) + .035 * np.sin(23 * a); side = (np.abs(a) - (1.95 - .75 * u + .07 * np.sin(14 * y))) * R
    return np.maximum(np.maximum(np.abs(R - r) - F(.0052), side), np.maximum(hem - y, y - F(1.165))) * F(.8)


def pieces():
    body = Piece('body', .0034, (-.36, -.01, -.16), (.36, 1.2, .16), 9500, blend=.012); skeleton(body, J, 'bone', 1.2, dry='hide', ribs=9, throat=False); N = V(*J['Neck']); body.pair(path([V(.030, 1.205, -.022), N + V(.024, .0, .012), N + V(.012, -.050, .040)], [.0062, .0070, .0052], 6), 'hide', 'Neck', .003).add(path([N + V(0, .055, .016), N + V(0, .0, .022), N + V(0, -.045, .018)], [.0095, .0085, .0090], 5), 'hide', 'Neck', .003)
    form = Piece('form', .006, (-.24, .6, -.2), (.24, 1.24, .2), 0)  # the living man his armour was made for
    form.add(ball((0, 1.0, -.012), (.142, .16, .1)), 'x').add(ball((0, .82, -.006), (.115, .13, .088)), 'x', k=.06).add(ball((0, 1.12, -.02), (.15, .055, .075)), 'x', k=.05)
    form.finish()
    head = Piece('head', .0023, (-.11, 1.08, -.13), (.11, 1.46, .15), 6000, blend=.006); skull(head, SK - V(0, .002, .002), .93, 'bone', 'tooth', dark='void'); at_ = lambda x, y, z: SK + V(x, y - .002, z - .002) * .93
    for i, dz in enumerate((0, .011, .021)): head.pair(path([at_(.0600, -.034, .050 - dz), at_(.0585, -.062, .042 - dz), at_(.0545, -.094, .032 - dz * .8)], [.0045, .0062 - .0008 * i, .0040], 5, ((1, 0, 0), .6)), 'hide', 'Head', .003)  # dried muscle still holds the jaw
    for s in (1, -1): head.add(ball(SK + V(.0285 * s, -.0095, .050), .0052), 'ember', 'Head')
    helm = Piece('helm', .0024, (-.13, 1.2, -.34 if CAPTAIN[0] else -.15), (.13, 1.56 if CAPTAIN[0] else 1.47, .22 if CAPTAIN[0] else .16), 9000 if CAPTAIN[0] else 3600, 'Head'); c = SK + V(0, .012, -.012); dome = ball(c, (.091, .106, .108)); inner = ball(c, (.083, .098, .1)); low = c[1] + .004
    helm.add(less(both(dome, half((0, -1, .12), c + V(0, .004, 0))), inner), 'helm'); helm.add(both(less(ball(c, (.0965, .111, .1135)), inner), box(c + V(0, .012, 0), (.12, .013, .13), euler(-7))), 'iron', k=.002)
    for a in (0, 90): R = euler(0, a); helm.add(both(less(ball(c, (.096, .1115, .113)), inner), both(box(c + V(0, .07, 0), (.0135, .075, .13), R), half((0, -1, .12), c + V(0, .004, 0)))), 'iron', k=.002)
    helm.add(ball(c + V(0, .108, 0), (.017, .012, .017)), 'iron', k=.004).add(limb(c + V(0, .112, 0), c + V(0, .135, 0), .007, .002), 'iron', k=.004)
    helm.add(plate([(-.011, .03), (.011, .03), (.0135, -.045), (.006, -.062), (-.006, -.062), (-.0135, -.045)], c + V(0, .0, .114), (1, 0, 0), (0, 1, .1), .008, .3), 'iron', k=.003)
    for i in range(16): a = i / 16 * 2 * np.pi + .2; helm.add(ball(c + V(np.sin(a) * .097, .012 + .0145 * np.cos(a), np.cos(a) * .114), .0052), 'iron', k=.001)
    for a in (0, 90, 180, 270):
        for t in (35, 58): q = np.radians(t); d = euler(0, a) @ V(0, np.sin(q), np.cos(q)); helm.pair(ball(c + d * (.094, .11, .111) + euler(0, a) @ V(.0085, 0, 0), .0036), 'iron')
    helm.cut(plate([(-.02, -.02), (.024, -.024), (.004, .034), (-.006, .02)], c + V(.07, .012, .078), (.75, 0, -.66), (0, 1, 0), .09, .01), .001); helm.cut(ball(c + V(-.085, .068, .05), .03), .012)
    coif = Piece('coif', .0032, (-.2, 1.0, -.18), (.2, 1.38, .16), 3400, blend=.03)
    def hood(x, y, z):
        u = np.clip((F(1.318) - y) / F(.24), 0, 1); zc = z + .012 + .02 * u; a = np.arctan2(x, zc); r = .0835 + .012 * np.sin(u * 3) + .07 * u ** 2.6 - .010 * step(1.325, 1.352, y) + (.002 + .007 * u) * np.sin(8 * a + 2); R = np.sqrt((x * (1 - .12 * u ** 2)) ** 2 + (zc * .9) ** 2); hem = 1.075 + .012 * np.sin(5 * a) + .018 * np.sin(2 * a + 1)
        return np.maximum(np.maximum(np.abs(R - r) - F(.0048), (F(.86) - .75 * step(.5, .82, u) - np.abs(a)) * R), np.maximum(hem - y, y - F(1.352))) * F(.8)
    coif.add(Prim((-.19, 1.03, -.17), (.19, 1.355, .15), hood), 'mail'); coif.bones = [(ball(SK, .1), 'Head'), (ball(J['Chest'] + V(0, .1, 0), (.17, .08, .12)), 'Chest')]
    arm = Piece('armour', .003, (-.28, .56, -.19), (.28, 1.22, .2), 6500, blend=.01)
    front = both(box((0, .985, .1), (.14, .145, .13), r=.05), half((0, -1, 0), (0, .85, 0))); arm.shell(form, .012, .009, less(front, ball((-.12, .86, .11), .055)), 'iron', 'Chest', .0035); arm.add(path([(0, 1.1, .099), (0, .99, .118), (0, .87, .1)], [.004, .007, .003]), 'iron', 'Chest', .008)
    for i in range(3): arm.shell(form, .014 + .004 * i, .008, box((.0, .835 - i * .038, .03), (.128, .023, .11), euler(4), .01), 'iron', 'Spine' if i < 2 else 'Pelvis', .002)
    for s in (1, -1):  # straps and buckles, one spaulder of three lames
        arm.shell(form, .012, .008, box((.088 * s, 1.1, 0), (.017, .09, .14), euler(0, 0, -8 * s), .004), 'strap', 'Chest'); arm.add(ring((.088 * s, 1.075, .095), (0, .3, 1), .013, .0035), 'iron', 'Chest')
    A = J['ArmL']
    for i, (rr, y) in enumerate(((.068, .012), (.064, -.022), (.06, -.052))): q = ball(A + V(.004 + .009 * i, y, 0), (rr, rr * .82, rr * 1.05), euler(0, 0, -20)); arm.add(both(less(q, grow(q, -.0075)), half((-.35, -1, 0), A + V(-.02, y - .012, 0))), 'iron', 'ArmL', .002); arm.add(ball(A + V(.03 + .012 * i, y + .02, rr * .92), .0048), 'iron', 'ArmL')
    arm.add(plate([(-.021, .024), (.021, .024), (.021, -.02), (0, -.03), (-.021, -.02)], A + V(-.052, -.03, .098), (1, 0, -.12), (0, 1, .15), .007, .2), 'lead', 'Chest')
    for i in range(4): arm.cut(box(A + V(-.066 + i * .0095, -.027, .102), (.0015, .011, .005), euler(0, 0, 6), .0005))  # his number, in notches
    arm.add(ring((0, .745, -.004), (0, 1, .05), .1, .0095, 1.9), 'strap', 'Pelvis'); arm.bones.append((ball((0, .745, 0), .1), 'Pelvis')); arm.add(both(ring((.012, .745, .1), (0, 0, 1), .017, .004), box((.012, .745, .1), (.03, .03, .02))), 'iron', 'Pelvis')
    K, An = J['ShinL'], J['FootL']; g = path([K + V(0, -.02, -.002), K + V(.002, -.12, .0), An + V(0, .055, 0)], [.036, .037, .029]); arm.add(both(less(g, grow(g, -.006)), half((0, 0, -1), K + V(0, 0, -.006))), 'iron', 'ShinL', .002); arm.add(ball(K + V(0, .012, .026), (.034, .033, .02)), 'iron', 'ShinL', .006)
    for y in (-.07, -.2): arm.add(both(ring(K + V(.002, y, 0), (0, 1, 0), .036, .0045, 1.6), half((0, 0, 1), K + V(0, 0, .004))), 'strap', 'ShinL')
    E = J['ForearmR']; H = J['HandR']; v = path([E * .75 + H * .25, E * .45 + H * .55, E * .15 + H * .85], [.034, .032, .029]); arm.add(less(v, grow(v, -.006)), 'strap', 'ForearmR'); [arm.add(ring(E * (1 - t) + H * t, H - E, .033, .004, 1.3), 'iron', 'ForearmR') for t in (.32, .55, .78)]
    rag = Piece('rag', .0036, (-.26, .3, -.24), (.26, .8, .24), 2400)
    def skirt(x, y, z):
        a = np.arctan2(x, z); u = np.clip((F(.755) - y) / F(.36), 0, 1); r = .1 + .055 * u + (.003 + .015 * u) * np.sin(8 * a + 1.2) + .006 * u * np.sin(15 * a); hem = .43 + .055 * np.sin(3 * a + 2) + .05 * np.sin(8 * a) * np.sin(a * 2) + .025 * np.sin(21 * a); R = np.sqrt(x * x + (z * 1.12) ** 2)
        return np.maximum(np.abs(R - r) - F(.005), np.maximum(hem - y, y - F(.755))) * F(.8)
    rag.add(Prim((-.22, .32, -.22), (.22, .76, .22), skirt), 'rag')
    def swing(P): u = step(.72, .45, P[:, 1]); l = step(-.05, .05, P[:, 0]); return {'Pelvis': 1 - u * .8, 'ThighL': u * .8 * l, 'ThighR': u * .8 * (1 - l)}
    rag.weigh = swing
    cape = Piece('cape', .0038, (-.36, .02, -.36), (.36, 1.24, .22), 5200); cape.add(Prim((-.34, .04, -.34), (.34, 1.17, .2), cloak), 'cloak')
    for i, (y, r, q) in enumerate(((1.135, .135, .023), (1.152, .118, .021), (1.128, .155, .017))):  # the mantle wound about his neck
        n = 14; pts = [(np.sin(a) * r, y + .012 * np.sin(2 * a + i) - .028 * max(0, np.cos(a)) + .006 * np.sin(5 * a + i * 2), np.cos(a) * r * .8 - .014) for a in np.linspace(0, 2 * np.pi, n)]; cape.add(path(pts, [q * (1 + .25 * np.sin(k * 2.3 + i)) for k in range(n)]), 'cloak', k=.008)
    def hang(P):
        y = P[:, 1]; low = step(.86, .55, y); mid = step(1.1, .95, y) * (P[:, 2] < .05); return {'Chest': np.maximum(1 - mid, .02), 'Cape': mid * (1 - low), 'Hem': mid * low}
    cape.weigh = hang
    w = J['WeaponR']; sw = Piece('sword', .0026, w + V(-.13, -.12, -.03), w + V(.13, .75, .03), 2200, 'WeaponR'); at = lambda x, y, z=0: w + V(x, y, z)
    edge = [(-.026, .05), (-.0275, .2), (-.021, .24), (-.0265, .27), (-.025, .43), (-.017, .445), (-.0235, .47), (-.021, .6), (0, .69), (.02, .6), (.0225, .36), (.015, .345), (.024, .33), (.027, .05)]
    sw.add(plate(edge, at(0, 0), (1, 0, 0), (0, 1, 0), .013, 1.), 'steel').cut(limb(at(0, .06, .0085), at(0, .48, .0085), .0065, .004), .001).cut(limb(at(0, .06, -.0085), at(0, .48, -.0085), .0065, .004), .001)
    sw.add(path([at(-.085, .062), at(-.05, .046), at(0, .044), at(.05, .046), at(.085, .062)], [.0105, .0085, .012, .0085, .0105]), 'iron', k=.003).add(limb(at(0, -.055), at(0, .045), .0125, .0135), 'strap').add(ball(at(0, -.072), (.022, .02, .014)), 'iron', k=.003)
    for i in range(6): sw.add(ring(at(0, -.045 + i * .015), (.25, 1, 0), .0125, .0032), 'strap', k=.002)
    q = J['WeaponL']; sh = Piece('shield', .003, q + V(-.22, -.25, -.06), q + V(.22, .25, .07), 3600, 'WeaponL'); disc = lambda r, z, t: both(ball(q + V(0, 0, z - 1.02), 1.06), both(ball(q + V(0, 0, z - 1.02), 1.06 + t * 0), limb(q + V(0, 0, -.2), q + V(0, 0, .2), r)))
    face = both(less(ball(q + V(0, 0, -.56), .6), ball(q + V(0, 0, -.56), .586)), limb(q + V(0, 0, -.3), q + V(0, 0, .3), .2)); sh.add(face, 'plank')
    for x in (-.133, -.067, .002, .068, .135): sh.cut(box(q + V(x, 0, .03), (.0022, .3, .06), euler(0, 0, .6), .0005))
    sh.add(both(ring(q + V(0, 0, .003), (0, 0, 1), .199, .0085, 1.5), less(ball(q, 1), box(q + V(.17, .17, 0), (.075, .075, .1), euler(0, 0, 20)))), 'iron'); sh.cut(plate([(-.03, .1), (.06, .1), (.05, -.02), (.012, -.05), (-.004, -.012)], q + V(.13, .12, 0), (1, 0, 0), (0, 1, 0), .3, .01), .001)
    sh.add(less(ball(q + V(0, 0, .012), (.056, .056, .046)), ball(q + V(0, 0, .0), (.046, .046, .04))), 'iron', k=.004).add(ring(q + V(0, 0, .034), (0, 0, 1), .058, .008, .6), 'iron', k=.003)
    for a in range(0, 360, 60): d = euler(0, 0, a) @ V(.0585, 0, 0); sh.add(ball(q + d + V(0, 0, .042), .0056), 'iron')
    for a in (28, 152, 270): d = euler(0, 0, a) @ V(1, 0, 0); sh.add(both(less(ball(q + V(0, 0, -.56), .606), ball(q + V(0, 0, -.56), .59)), box(q + d * .125, (.075, .012, .1), euler(0, 0, a))), 'iron')
    sh.add(path([q + V(-.06, 0, .012), q + V(-.03, 0, -.03), q + V(.03, 0, -.03), q + V(.06, 0, .012)], .009), 'strap')
    return [body, head, helm, coif, arm, rag, cape, sw, sh, *([sergeant(helm, arm, c)] if CAPTAIN[0] else [])]


def sergeant(helm, arm, c):
    """Élite: the sentry who called the lots. Crested helm with cheek plates, a second spaulder, the tallies of his dead watch at the belt and the post's banner on his back."""
    helm.add(path([c + V(0, .070, .096), c + V(0, .118, .045), c + V(0, .128, -.02), c + V(0, .108, -.080), c + V(0, .055, -.118)], .0085, 7), 'iron', None, .003)
    rng = np.random.default_rng(15)
    for i in range(96):  # horsehair: a full brush that falls behind the neck
        u = i / 95; t = np.radians(34 + u * 172); d = V(0, np.sin(t), np.cos(t)); o = c + d * (.0, .112, .114); m = rng.uniform(-1, 1); L = (.070 + .045 * np.sin(np.pi * min(u * 1.1, 1))) * rng.uniform(.8, 1.15); helm.add(path([o + V(.004 * m, 0, 0), o + d * L * .55 + V(.011 * m, 0, -.006), o + d * L * .95 + V(.020 * m, -.010, -.026 - .02 * u), o + d * L * 1.02 + V(.024 * m, -.040 - .03 * u, -.045 - .02 * u)], [.0050, .0052, .0040, .0008], 4), 'crest', None, .0015)
    for s in (1, -1): helm.add(plate([(-.030, .010), (.032, .010), (.026, -.052), (.004, -.082), (-.018, -.060)], c + V(.082 * s, -.004, .040), (-.38 * s, 0, 1), (0, 1, 0), .008, .25), 'iron', None, .003).add(ball(c + V(.088 * s, -.002, .038), .0056), 'iron')
    A = J['ArmR']
    for i, (rr, y) in enumerate(((.072, .014), (.067, -.022), (.062, -.055))): q = ball(A + V(-.004 - .009 * i, y, 0), (rr, rr * .82, rr * 1.05), euler(0, 0, 20)); arm.add(both(less(q, grow(q, -.0075)), half((.35, -1, 0), A + V(.02, y - .012, 0))), 'iron', 'ArmR', .002)
    for a in (-.05, .03): arm.add(path([A + V(-.03, .045, a), A + V(-.052, .085, a * 1.2), A + V(-.056, .128, a * 1.3)], [.012, .008, .001]), 'iron', 'ArmR', .004)
    for y in (.94, 1.09): arm.add(ring((0, y, -.008), (.0, 1, .10 if y > 1 else -.05), .150, .0085, 1.9), 'strap', 'Chest')
    ex = Piece('post', .0034, (-.24, .34, -.33), (.26, 1.92, .20), 5200, 'Chest', blend=.008); o = V(.055, 0, -.150)
    for i in range(7): a = -.95 + i * .30; p = V(np.sin(a) * .118, .728, np.cos(a) * .118); q = p - V(0, .052 + .018 * (i % 3), 0); ex.add(limb(p, q, .0032), 'strap', 'Pelvis').add(plate([(-.016, .0), (.016, .0), (.016, -.034), (0, -.044), (-.016, -.034)], q, (np.cos(a), 0, -np.sin(a)), (0, 1, 0), .0065, .2), 'lead', 'Pelvis')
    ex.add(limb(o + V(0, .72, .02), o + V(0, 1.86, -.02), .0125, .0105), 'plank').add(limb(o + V(-.139, 1.76, .079), o + V(.139, 1.76, -.115), .0095), 'plank').add(box(o + V(0, 1.02, .010), (.036, .13, .017), None, .008), 'strap', None, .003).add(box(o + V(0, .74, .018), (.026, .040, .020), None, .008), 'strap', None, .003).add(path([o + V(0, 1.85, -.02), o + V(0, 1.885, -.02), o + V(0, 1.918, -.02)], [.013, .011, .001]), 'iron')
    for s in (1, -1): ex.add(path([V(o[0], 1.185, -.172), V(.128 * s, 1.222, -.080), V(.136 * s, 1.200, .030), V(.088 * s, 1.080, .122)], .0115, 7, ((0, .8, .6), .42)), 'strap', 'Chest', .003).add(box(V(.090 * s, 1.092, .124), (.015, .012, .005), euler(-20), .003), 'iron', 'Chest')  # the harness that carries the pole
    ex.add(ring(V(o[0], 1.200, -.154), (0, 1, 0), .0185, .0075, 1.9), 'iron', 'Chest', .003).add(ring(V(o[0], 1.165, -.153), (0, 1, 0), .0185, .0060, 1.6), 'iron', 'Chest', .003)
    def flag(x, y, z):
        x, z = x - F(o[0]), z - F(o[2] - .034); x, z = x * F(.819) - z * F(.574), x * F(.574) + z * F(.819); u = np.clip((F(1.76) - y) / F(.42), 0, 1); w = z - F(.030) * u * np.sin(F(19) * x + 3 * u) + F(.02) * u; hem = 1.40 + .07 * np.sin(17 * x + 1) + .035 * np.sin(41 * x); hole = F(.034) - np.sqrt((x - F(.06)) ** 2 + ((y - F(1.56)) * F(.7)) ** 2)
        return np.maximum(np.maximum(np.maximum(np.abs(w) - F(.0052), np.abs(x) - F(.155)), np.maximum(hem - y, y - F(1.765))), hole) * F(.75)
    ex.add(Prim((-.13, 1.30, -.32), (.24, 1.78, -.02), flag), 'cloak'); ex.bones = [(limb((0, .70, -.1), (0, .70, .1), .1), 'Pelvis'), (limb(o + V(0, .9, 0), o + V(0, 1.8, 0), .1), 'Chest')]
    return ex
