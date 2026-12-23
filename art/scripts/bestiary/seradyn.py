"""Seradyn, La Voz del Vacío (REF-04): bloodless queen under a mourning veil, black tears, crown and lance of violet crystal."""
import human
import matter as M
from anatomy import *

B = human.base('queen', 1.70, dict(gender=0., age=.56, muscle=.45, weight=.34, proportions=.95, height=.6, cupsize=.45), {'head-oval': .7, '*-cheek-bones-incr': .8, '*-cheek-volume-decr': .7, 'chin-width-decr': .5, 'chin-height-incr': .25, 'neck-scale-vert-incr': .5, 'nose-width2-decr': .4, 'nose-hump-incr': .3, 'mouth-angles-down': .5,
     '*-eye-height2-incr': .7, '*-eye-scale-incr': .25, 'eyebrows-angle-up': .3}, {'hand_': (1., 1.08)}, curl=[.12, 1.], open_arms=15, elbow=22)
H0 = B[2]; O = H0['WeaponL'] + (0, .02, .13); J = human.joints(H0, Orrery=O, Hair=H0['Head'] + (0, .04, -.03)); BONES = rig(J, {'Orrery': 'WeaponL', 'Hair': 'Head'}); BONES['Orrery'] = ('WeaponL', tuple(J['WeaponL'] + (0, .0, .13))); J['Orrery'] = np.array(BONES['Orrery'][1])
STYLE = dict(stance='caster', robe=True, step=.92, sway=1.1, jaw=5, lie=.14, pose=dict(look=(-7, 0), l=(.17, -.02, .22), v=(.9, .2, .4), vz=(0, 1, 0)))
EL, ER, MO = H0['eyeL'], H0['eyeR'], lips(B); HC = V(0, EL[1] + .028, J['Head'][2] + .012); NY = J['Neck'][1]; WY = J['Spine'][1] + .06; FACE = (None, .46); TURN = 14
R0 = .0112; EYES = [(tuple(EL + (0, 0, .0025)), R0), (tuple(ER + (0, 0, .0025)), R0)]


def tears(P):
    """Black tears down both cheeks and a bruise around the eyes."""
    x, y = np.abs(P[:, 0]), P[:, 1]; t = 0
    for dx, L, w in ((.0, .062, .0021), (-.009, .034, .0015), (.0085, .045, .0016)): d = EL[1] - .009 - y; wob = .0016 * np.sin(y * 260 + dx * 900 + np.sign(P[:, 0])); t = np.maximum(t, step(w * 1.6, w * .5, np.abs(x - EL[0] - dx - wob - d * .10 * np.sign(dx or 1)) * (1 + np.clip(d, 0, 1) * 6)) * step(-.002, .003, d) * step(L, L * .7, d) * .9)
    e = np.sqrt((x - EL[0]) ** 2 + ((y - EL[1]) * 1.35) ** 2); return np.where(P[:, 2] > HC[2] + .03, np.maximum(t, .72 * step(.024, .0105, e)), 0)
def border(P):
    """Distance from a point of the veil to its nearest edge."""
    x, y, z = P.T; a, R, r, hem, open_ = veil_at(x, y, z); return np.minimum((np.abs(a) - open_) * R, y - hem)
def veil_trim(P): d = border(P); return np.clip(step(.013, .008, d) + step(.10, .055, d) * M.vines(P, .036) + .8 * step(.24, .1, d) * M.vines(P, .055, 4) * (noise(P, .2, 1) > .1), 0, 1)
def gown_trim(P):
    x, y, z = P.T; a = np.arctan2(x, z); front = np.abs(a) * np.sqrt(x * x + z * z); f = step(.055, .04, front) * (z > 0); return np.clip(step(.075, .065, y) * step(.055, .06, y) + step(.17, .09, y) * M.vines(P, .042, 6) + f * M.vines(P, .04, 3) + step(.004, .002, np.abs(front - .057)) * (z > 0), 0, 1) * (y < WY + .5)


MATS = dict(skin=M.skin((.80, .74, .74), (.66, .50, .54), (.36, .28, .38), tears), hand=M.skin((.76, .69, .70), (.60, .45, .50), (.30, .22, .31), lambda P: np.clip(step(.09, .0, np.minimum(np.linalg.norm(P - H0['WeaponL'], axis=1), np.linalg.norm(P - H0['WeaponR'], axis=1)) - .0) * .75, 0, 1)), lip=M.skin((.46, .24, .30), (.36, .14, .19), (.16, .05, .08)),
            eye=M.eye(EYES, (.62, .22, .98), (.74, .55, .86), (0, .02, 1), .62, .2, 1.), hair=M.hair((.045, .038, .05), (.17, .15, .19)), gown=M.cloth((.062, .045, .085), (.17, .125, .22), .006, .25, gown_trim), veil=M.cloth((.05, .038, .06), (.15, .115, .175), .005, .15, veil_trim), gold=M.metal((.62, .44, .17), (.95, .78, .42), (.10, .06, .03), .34),
            gem=M.crystal((.17, .03, .30), (.74, .42, .98), (.42, .10, .78), .75), black=M.iron(.05, (.09, .08, .11), .4))


def veil_at(x, y, z):
    """The veil as a sheet around the vertical axis: angle, distance, its radius, its hem and its half-opening at each height."""
    zc = z - F(HC[2] - .012) + .055 * step(HC[1] - .05, HC[1] - .45, y); a = np.arctan2(x, zc); R = np.sqrt(x * x + (zc * .93) ** 2); u = np.clip((HC[1] - y) / HC[1], 0, 1); s = step(.0, .17, u)
    r = .093 + .115 * s + .10 * np.clip(u - .1, 0, 1) + (.0015 + .024 * step(.08, .6, u)) * np.sin(10 * a + 1.5 * np.sin(2 * a)) + .006 * s * np.sin(23 * a + 6 * u); hem = .46 + .10 * np.abs(a / np.pi) * -1 + .03 * np.sin(5 * a) + .02 * np.sin(17 * a); return a, R, r, hem, 1.02 + .52 * step(.08, .2, u) + .42 * step(.2, .5, u) + .05 * np.sin(18 * y)
def veil(x, y, z):
    a, R, r, hem, open_ = veil_at(x, y, z); side = np.maximum(np.maximum(np.abs(R - r) - F(.0042), (open_ - np.abs(a)) * R), np.maximum(hem - y, y - F(HC[1]))) * F(.8)
    q = np.sqrt((x / F(.093)) ** 2 + ((y - F(HC[1])) / F(.112)) ** 2 + ((z - F(HC[2] - .012)) / F(.1)) ** 2); cap = np.maximum(np.abs(q - 1) * F(.098) - F(.0042), np.maximum(F(HC[1]) - y, (F(1.02) - np.abs(a)) * R * step(.105, .06, y - F(HC[1])))) ; return np.minimum(side, cap)


def pieces():
    h = 1.7; form = Piece('form', .007, (-.3, .7, -.2), (.3, NY + .06, .25), 0); form.mesh_in(B[0], B[1], 'x')
    head = flesh('head', B, J, .0021, 7500, 'skin', V(-.105, NY - .10, -.12), V(.105, H0['crown'][1] + .03, .17), .02); head.bones = [(ball(HC, (.075, .1, .1)), 'Head'), (ball(J['Jaw'] + (0, -.045, .06), (.03, .02, .03)), 'Jaw'), (limb(J['Neck'], J['Head'] - (0, .02, 0), .045), 'Neck'), (ball(J['Neck'] - (0, .09, 0), (.12, .05, .08)), 'Chest')]
    head.tint(ball(MO + (0, -.001, -.002), (.0175, .0052, .014)), 'lip')
    for c, r in EYES: head.add(ball(c, r), 'eye', 'Head')
    z = lambda x, y: front(B, x, y, .006); by = EL[1] + .0175; head.pair(path([(.012, by - .002, z(.012, by)), (.027, by + .0045, z(.027, by + .004)), (.047, by + .0005, z(.047, by) - .001)], [.0017, .0023, .0009]), 'hair', 'Head')
    hands = Piece('hands', .0027, (-.36, J['WeaponL'][1] - .13, -.12), (.36, J['ForearmL'][1] - .02, .22), 4200); hands.mesh_in(B[0], B[1], 'hand'); arms = union(*[limb(J['Forearm' + s] + (0, .05, 0), J['Hand' + s], .062, .05) for s in 'LR'], *[ball(J['Weapon' + s] + (0, -.02, .01), .105) for s in 'LR']); hands.cut(less(box((0, .9, 0), (2, 2, 2)), arms)); hands.least = 2500 / COARSE[0] ** 2; hands.bones = [b for b in human.bones(J, h) if b[1].startswith(('Arm', 'Forearm', 'Hand', 'Weapon'))]
    for s in 'LR':  # crystal nails
        for a in range(1): hands.add(ring(J['Hand' + s] + (0, .012, 0), J['Forearm' + s] - J['Hand' + s], .029, .0042, 1.8), 'gold', 'Forearm' + s)
    hair = Piece('hair', .0032, (-.18, NY - .42, -.12), (.18, HC[1] + .12, .18), 3600)
    hair.add(both(less(ball(HC + (0, .004, -.012), (.0885, .103, .1)), ball(HC + (0, -.02, .09), (.062, .1, .06))), half((0, -1, .35), HC + (0, -.03, 0))), 'hair', 'Head', .006); rng = np.random.default_rng(4)
    for i in range(15):
        t = i / 14; x0, z0 = .066 + .02 * t, .062 - .07 * t; w = rng.uniform(-.012, .012); L = rng.uniform(.26, .40); hair.pair(path([(x0 * .55, HC[1] + .078, z0 * .9), (x0, HC[1] + .02, z0 + .006), (x0 + .012, HC[1] - .09, z0 + .004 + w), (.088 + .03 * t + w, NY - .02, .055 - .05 * t + HC[2] * .4), (.082 + .04 * t - w, NY - L * .55, .098 - .06 * t), (.078 + .04 * t + w, NY - L, .108 - .06 * t)], [.0085, .0115, .0125, .012, .009, .002], 5), 'hair', k=.004)
    hair.weigh = lambda P: (lambda u: {'Head': 1 - u, 'Chest': u * .75, 'Hair': u * .25})(step(NY + .04, NY - .1, P[:, 1]))
    cloth = Piece('gown', .0044, (-.5, .0, -.56), (.5, NY + .03, .5), 8500, blend=.03)
    torso = both(ball((0, WY + .16, .01), (.185, .30, .17)), box((0, WY + .13, 0), (.3, .285, .3))); cloth.shell(form, .003, .022, less(torso, limb((0, NY - .02, .13), (0, NY - .16, .16), .052, .016)), 'gown', None, .001); cloth.add(ball((0, WY + .17, .012), (.137, .20, .131)), 'gown', None, .05)
    def skirt(x, y, z):
        a = np.arctan2(x, z + F(.01)); u = np.clip((F(WY + .02) - y) / F(WY), 0, 1); bk = .5 - .5 * np.cos(a); r = .098 + .10 * step(0, .22, u) + .13 * u ** 1.4 + .13 * bk * step(.45, 1, u) + (.001 + .024 * step(.05, .8, u)) * np.sin(13 * a + 1.6 * np.sin(2 * a + 1)) + .012 * u * np.sin(29 * a + 3 * u); R = np.sqrt(x * x + ((z + F(.01)) * F(1.06)) ** 2)
        return np.maximum(np.abs(R - r) - F(.0056), np.maximum(F(.012) + .006 * np.sin(9 * a) - y, y - F(WY + .02))) * F(.78)
    cloth.add(Prim((-.48, .005, -.54), (.48, WY + .03, .46), skirt), 'gown', None, .012)
    for y0, rr in ((WY + .012, .0085), (WY - .012, .0055)): cloth.add(path([(np.sin(t) * .113, y0 - .035 * max(0, np.cos(t)) ** 2, np.cos(t) * .101 + .0) for t in np.linspace(0, 2 * np.pi, 22)], rr), 'gold', None, .002)
    A, E, Hn = J['ArmL'], J['ForearmL'], J['HandL']; sleeve = Piece('sleeves', .0042, (-.5, Hn[1] - .24, -.34), (.5, A[1] + .1, .2), 3600, blend=.028)
    for s in (1, -1):
        m = V(s, 1, 1); a, e, w = A * m, E * m, Hn * m; b = 'L' if s > 0 else 'R'; region = union(limb(a + (0, .005, 0), e, .072, .06), limb(e, e * .12 + w * .88, .06, .05)); sleeve.shell(form, .007, .007, region, 'gown', None, .001); d = unit(w - e)
        out = path([e + (0, .02, 0), e * .5 + w * .5 + (0, 0, -.022), w + (0, .0, -.07), w + (0, -.12, -.12)], [.05, .06, .098, .135], 6, flat=((1, 0, 0), .52)); sleeve.add(both(less(out, grow(out, -.0105)), half((0, -1, .8), w + (0, -.0, .03))), 'gown', None, .004)
        sleeve.add(less(ball(a + (-.004 * s, .012, .0), (.066, .062, .068)), ball(a + (-.004 * s, .006, .0), (.058, .056, .06))), 'gown', None, .012); sleeve.bones += [(limb(a, e, .05), 'Arm' + b), (limb(e, w + (0, -.1, -.08), .05, .09), 'Forearm' + b), (ball(a * (.45, 1.02, 1), .035), 'Chest')]
    def follow(P):
        x, y = P[:, 0], P[:, 1]; d = step(WY, WY - .5, y); c = step(WY, WY + .16, y); sp = step(WY - .06, WY + .04, y); l = step(-.12, .12, x)
        return dict(Chest=c, Spine=(1 - c) * (1 - d) * sp, Pelvis=(1 - c) * (1 - d) * (1 - sp) + d * .40, Skirt=d * .24, ThighL=d * .36 * l, ThighR=d * .36 * (1 - l))
    cloth.weigh = follow
    vl = Piece('veil', .0042, (-.42, .3, -.46), (.42, HC[1] + .13, .2), 6200); vl.add(Prim((-.4, .32, -.44), (.4, HC[1] + .125, .19), veil), 'veil')
    def drape(P): y = P[:, 1]; hd = step(NY + .0, NY + .09, y); lw = step(NY - .16, NY - .5, y); lo = step(.95, .62, y); return {'Head': hd, 'Chest': (1 - hd) * (1 - lw), 'Cape': (1 - hd) * lw * (1 - lo), 'Hem': (1 - hd) * lw * lo}
    vl.weigh = drape
    # crown, earrings and the brooch that closes the veil
    jw = Piece('jewels', .0021, (-.17, NY - .23, -.15), (.17, HC[1] + .29, .24), 7200, blend=.006); cy = HC[1] + .046; tilt = euler(-10); cp = lambda t, r=1., y=0.: V(0, cy, HC[2] - .01) + tilt @ V(np.sin(t) * .1015 * r, y, np.cos(t) * .109 * r); full = np.linspace(0, 2 * np.pi, 40)
    for y0, rr in ((0, .0052), (.017, .0034)): jw.add(path([cp(t, 1, y0) for t in full], rr, 2), 'gold', 'Head')
    for i in range(-6, 7):
        t = i * .335; g = .5 + .5 * np.cos(t); L = (.052 + .082 * g ** 2.2) * (1 if i % 2 == 0 else .62); base = cp(t, 1.02, .018); ax = unit(tilt @ V(np.sin(t) * .30, 1, np.cos(t) * .30)); r = (.0125 if i % 2 == 0 else .0085) * (.8 + .35 * g); jw.add(gem(base + ax * L * .34, ax, r, L * .78, L * .36, 6, .2, i * .3), 'gem', 'Head'); jw.add(ball(base, (r * 1.15,) * 3), 'gold', 'Head', .003)
        for sd in (-1, 1): q = cp(t + sd * .06, 1.03, .012); jw.add(path([q, cp(t + sd * .13, 1.05, .022 + L * .16), base + ax * L * .42 + (cp(t + sd * .05) - cp(t)) * 1.1], [.0034, .0029, .0012], 4), 'gold', 'Head')
        if i < 6: jw.add(path([cp(t + .04, 1.02, .002), cp(t + .1675, 1.03, -.014), cp(t + .295, 1.02, .002)], .0022, 4), 'gold', 'Head'); jw.add(ball(cp(t + .1675, 1.04, -.0135), .0036), 'gem', 'Head')
    for s in (1, -1): p = V(.079 * s, EL[1] - .045, HC[2] - .012); jw.add(ring(p + (0, .012, 0), (1, 0, 0), .0075, .0016), 'gold', 'Head').add(gem(p + (0, -.026, 0), (0, 1, 0), .0078, .02, .03, 6, .1), 'gem', 'Head').add(ball(p + (0, -.002, 0), .0038), 'gold', 'Head')
    by = NY - .115; bz = front(B, 0, by, .02) + .016; c = V(0, by, bz); jw.add(gem(c, (0, 1, .12), .0165, .034, .046, 6, .15), 'gem', 'Chest')
    for s in (1, -1):
        for q, r in (([c + (.012 * s, .03, -.002), c + (.05 * s, .052, -.012), c + (.088 * s, .078, -.035), c + (.115 * s, .118, -.062)], [.0045, .005, .0042, .002]), ([c + (.014 * s, .004, 0), c + (.045 * s, .012, -.008), c + (.07 * s, .036, -.022), c + (.062 * s, .055, -.018)], [.004, .0042, .003, .0014]), ([c + (.012 * s, -.018, 0), c + (.034 * s, -.03, -.004), c + (.052 * s, -.014, -.012), c + (.044 * s, .0, -.008)], [.004, .0036, .0026, .0013]), ([c + (.006 * s, -.034, 0), c + (.02 * s, -.062, -.002), c + (.012 * s, -.088, -.002), c + (.0, -.098, -.004)], [.0036, .003, .0024, .0014])): jw.add(path(q, r, 5), 'gold', 'Chest', .002)
        jw.add(gem(c + (.074 * s, .064, -.02), (s * .5, 1, 0), .0075, .015, .018), 'gem', 'Chest')
    # the lance of the void
    w = J['WeaponR']; at = lambda x, y, z=0.: w + V(x, y, z); st = Piece('lance', .003, at(-.1, -.74, -.1), at(.1, .84, .1), 3600, 'WeaponR')
    for k in range(3): st.add(path([at(np.cos(y * 17 + k * 2.09) * .0075, y, np.sin(y * 17 + k * 2.09) * .0075) for y in np.linspace(-.70, .47, 26)], .0082, 3), 'black', k=.002)
    st.add(gem(at(0, .62), (0, 1, 0), .034, .20, .13, 6, .18), 'gem'); st.add(gem(at(0, -.70), (0, 1, 0), .012, .03, .036), 'gem')
    for k in range(4): q = k * np.pi / 2; d = V(np.cos(q), 0, np.sin(q)); st.add(path([at(0, .455) + d * .01, at(0, .50) + d * .044, at(0, .585) + d * .056, at(0, .66) + d * .038, at(0, .70) + d * .052], [.0065, .0068, .0055, .0042, .0012], 5), 'gold', k=.002); st.add(gem(at(0, .60) + d * .078, (d[0] * .2, 1, d[2] * .2), .0085, .04, .025), 'gem')
    for y in (.45, .06, -.06, -.34): st.add(ring(at(0, y), (0, 1, 0), .0155, .0045, 1.5), 'gold')
    o = J['Orrery']; orb = Piece('orrery', .0026, o - .085, o + .085, 1300, 'Orrery'); orb.add(gem(o, (0, .25, 1), .017, .045, .036, 6, .15), 'gem')
    for k in range(6): q = k * np.pi / 3; orb.add(gem(o + V(np.cos(q) * .052, np.sin(q) * .052, .012 * (-1) ** k), (np.cos(q) * .5, np.sin(q) * .5, 1), .0065, .02, .014), 'gem')
    return [head, hands, hair, cloth, sleeve, vl, jw, st, orb]
