"""La Boca del Hueco (REF-11): a well that learned to be hungry. Obsidian grew round it as teeth, ash gathered into arms to feed it, and there is no body behind."""
import matter as M
from anatomy import *

X = lambda *v: V(*v); C = X(0, .66, .06); N_ = unit(X(0, .42, 1)); E1 = X(1, 0, 0); E2 = np.cross(N_, E1); on = lambda a, r, d=0.: C + (E1 * np.sin(a) + E2 * np.cos(a)) * r + N_ * d
ARMS = [((.44, .62, -.02), (.80, .98, .02), (.94, .84, .42), (.72, .58, .74)), ((.36, .90, -.16), (.62, 1.34, -.10), (.76, 1.42, .26), (.58, 1.20, .52)), ((.40, .34, .10), (.78, .44, .26), (.86, .20, .58), (.66, .06, .84))]
J = dict(Root=(None, (0, 0, 0)), Pelvis=('Root', (0, .34, -.10)), Chest=('Pelvis', (0, .50, -.08)), Neck=('Chest', (0, .60, -.16)), Head=('Neck', (0, .66, -.18)), Jaw=('Chest', (0, .46, -.14)), WeaponR=('Chest', tuple(C + N_ * .1)), WeaponL=('Chest', tuple(C + N_ * .1)), Orrery=('Chest', tuple(C - N_ * .2))); LASH = []
for i, a in enumerate(ARMS):
    for s, m in (('L', 1), ('R', -1)): n = [f'Arm{i}{s}', f'Fore{i}{s}', f'Hand{i}{s}']; J.update({b: (n[j - 1] if j else 'Chest', (a[j][0] * m, *a[j][1:])) for j, b in enumerate(n)}); LASH.append(n)
BONES = J; PLAN = 'beast'; LEGS = []; NECK = ['Neck']; TAIL = []; STYLE = dict(step=1.9, lunge=.20, rear=10, sway=1.2, jaw=20, lie=.20, roll=0, hop=False); FACE = (.68, 1.2); TURN = 18; POSTER = ('roar', .5, -24, 5); VOID = M.C(.46, .24, .95)
rock = M.stone((.085, .078, .095), (.33, .30, .35)); ash = M.stone((.30, .285, .29), (.62, .60, .59))
def lit(base, reach, power):
    """Whatever faces the well takes its light."""
    def paint(s):
        rgb, r, m = base.paint(s)[:3]; d = np.linalg.norm(s.P - C.astype(F), axis=1); v = np.abs(noise(s.P + .03 * noise(s.P, .08)[:, None], (.09, .12, .09), 4)); k = step(.05, .008, v) * step(reach, reach * .35, d); w = step(.62, .25, d) * np.clip((s.N * unit(C - s.P)).sum(1), 0, 1); return M.mix(rgb, VOID, .75 * k), r, m, np.clip((k * power + .20 * w)[:, None] * VOID, 0, 1)
    return M.Matter(paint, base.relief, base.micro)
def glassy(s): a = noise(s.P, .035, 4); b = np.clip(.12 + .25 * a + .95 * s.edge, 0, 1); d = step(.60, .20, np.linalg.norm(s.P - C.astype(F), axis=1)); return M.mix(M.C(.020, .016, .028), M.C(.42, .36, .52), b), .10, 0., (.05 + .40 * d * b)[:, None] * VOID
def well(s): d = (s.P - C.astype(F)) @ N_.astype(F); a = np.arctan2((s.P - C.astype(F)) @ E1.astype(F), (s.P - C.astype(F)) @ E2.astype(F)); k = step(.05, -.42, d); sp = np.sin(a * 5 + d * 26 + 2 * noise(s.P, .12, 3)); g = k * np.clip(.45 + .5 * sp, 0, 1); return M.mix(np.tile(M.C(.018, .010, .028), (len(s.P), 1)), VOID, .6 * g), .8, 0., (g * .95)[:, None] * M.mix(np.tile(VOID, (len(s.P), 1)), M.C(.85, .72, 1.), step(-.30, -.46, d))
MATS = dict(rock=lit(rock, 1.05, .75), ash=lit(ash, 1.5, .45), glass=M.Matter(glassy, None, lambda P: .0008 * noise(P, (.02, .05, .02), 2)), well=M.Matter(well), bone=M.bone((.56, .52, .48), (.16, .13, .14), 1.), gold=M.metal((.42, .32, .16), (.82, .66, .38), (.07, .045, .03), .45), iron=M.iron(.7, (.20, .195, .21)), dust=M.stone((.24, .225, .23), (.50, .48, .47)))


def pieces():
    rng = np.random.default_rng(11); body = Piece('body', .0090, (-.98, -.02, -.80), (.98, 1.34, .92), 18000, blend=.10); body.bones = [(ball(C + E2 * .38 - N_ * .15, .38), 'Head'), (ball(C - E2 * .40 - N_ * .1, .36), 'Jaw'), (ball((0, .30, -.2), .45), 'Chest'), (ball((0, .02, 0), (.95, .12, .8)), 'Pelvis')]
    body.add(ball(C - N_ * .24 - X(0, .06, 0), (.56, .54, .46)), 'rock').add(ball((0, .20, -.10), (.66, .34, .52)), 'rock', None, .14)
    for i in range(30):  # the lip: boulders shouldering one another
        a = i / 30 * 2 * np.pi; r = .50 + .025 * (-1) ** i; p = on(a, r, -.03 + .03 * rng.random()); s = rng.uniform(.095, .14); body.add(gem(p, N_ + rng.normal(size=3) * .5, s, s * .9, s * .9, 5 + i % 3, .5, i), 'rock', None, .030)
    for i in range(52): a = rng.uniform(0, 2 * np.pi); q = X(np.sin(a) * rng.uniform(.45, .84), rng.uniform(-.02, .10), np.cos(a) * rng.uniform(.38, .68) - .04); s = rng.uniform(.05, .125); body.add(gem(q, rng.normal(size=3) + (0, 1, 0), s, s * .9, s, 5 + i % 3, .5, i), 'rock' if i % 4 else 'dust', 'Pelvis', .012)
    for i in range(15):  # slabs thrown up behind it
        a = np.pi * (.55 + .9 * i / 14); p = X(np.sin(a) * .52, .30 + .12 * (i % 2), np.cos(a) * .44 - .10); d = unit(X(np.sin(a) * .55, 1, np.cos(a) * .55)); L = rng.uniform(.34, .62); body.add(gem(p, d, rng.uniform(.070, .11), L, .20, 5, .16, i), 'rock' if i % 3 else 'glass', 'Chest', .010)
    body.cut(path([C + N_ * .30, C + N_ * .02, C - N_ * .22, C - N_ * .50], [.46, .415, .285, .10], 6), .03, 'well'); body.cut(half((0, 1, 0), (0, .0, 0)))
    teeth = Piece('teeth', .0062, (-.72, .06, -.42), (.72, 1.30, .68), 9500, blend=.03); side = lambda a: 'Head' if np.cos(a) > 0 else 'Jaw'
    for n, r, d, L, w, lean, tw in ((21, .455, .045, .27, .046, .72, 0), (17, .375, -.09, .19, .036, .95, .15), (13, .285, -.20, .14, .028, 1.2, .3)):
        for i in range(n): a = (i + .5) / n * 2 * np.pi + tw + rng.uniform(-.04, .04); l = L * rng.uniform(.72, 1.25) * (1.15 if abs(np.cos(a)) > .75 else .9); b = on(a, r, d); inn = on(a, 0, 0) - on(a, 1, 0); t = unit(N_ + inn * lean); p1 = b + t * l * .5 + N_ * .02; p2 = b + t * l + inn * l * .28; teeth.add(path([b - t * .06 - inn * .05, b, p1, p2], [w * 1.1, w, w * .62, .0015], 5, (np.cross(t, inn), .78)), 'glass', side(a)).add(ball(b - t * .035 - inn * .030, w * 1.45), 'rock', side(a), .012)
    for i in range(18): a = rng.uniform(0, 2 * np.pi); b = on(a, .54, .02); teeth.add(gem(b, N_ * .8 - (on(a, 0) - on(a, 1)) + rng.normal(size=3) * .3, rng.uniform(.016, .034), rng.uniform(.07, .16), .05, 5, .2, i), 'glass', side(a))
    arms = Piece('arms', .0062, (-1.10, -.02, -.30), (1.10, 1.56, 1.06), 15000, blend=.03)
    for i, A in enumerate(ARMS):
        for s, m in (('L', 1), ('R', -1)):
            a, b, c, e = (X(p[0] * m, *p[1:]) for p in A); n = [f'Arm{i}{s}', f'Fore{i}{s}', f'Hand{i}{s}']; z = (1.1, .92, 1.)[i]; r0 = .076 * z
            arms.add(path([a * (.72, .92, .8), a * .5 + b * .5 + X(0, .02, -.02), b], [r0 * 1.25, r0 * .86, r0 * .72], 6), 'ash', n[0], .01).add(ball(b, r0 * .86), 'ash', n[1], .02).add(path([b, b * .55 + c * .45 + X(0, .02, 0), c], [r0 * .74, r0 * .82, r0 * .46], 6), 'ash', n[1], .012)
            for q in range(5): t = .15 + .17 * q; p = a * (1 - t) + b * t + rng.normal(size=3) * .02; arms.add(gem(p, rng.normal(size=3), r0 * .62, r0 * .7, r0 * .6, 5, .5, q), 'ash' if q % 2 else 'rock', n[0], .010)
            for q in range(3): p = b * (1 - .25 * q - .1) + c * (.25 * q + .1); arms.add(gem(p, rng.normal(size=3), r0 * .66, r0 * .8, r0 * .7, 5, .5, q), 'ash', n[1], .012)
            d = unit(e - c); up = unit(np.cross(d, X(1, 0, 0)) * (1 if i != 2 else 1)); sd = np.cross(d, up); palm = c + d * .075 * z; arms.add(ball(c, r0 * .52), 'ash', n[2], .015).add(ball(palm, (.062 * z, .040 * z, .062 * z)), 'ash', n[2], .02)
            for j in range(5):  # a hand as long as a forearm
                w = (j - 1.5) * .034 * z; g = palm + sd * w + d * .035 * z if j < 4 else palm + sd * -.062 * z - d * .01; dd = unit(d + sd * w * 5) if j < 4 else unit(d * .7 - sd * .9); L = (.115, .130, .125, .105, .085)[j] * z; p1 = g + dd * L + up * .020; p2 = p1 + unit(dd - up * .45) * L * .72; p3 = p2 + unit(dd * .6 - up * 1.0) * L * .58
                arms.add(limb(g, p1, .022 * z, .0175 * z), 'ash', n[2], .008).add(ball(p1, .0205 * z), 'ash', n[2], .004).add(limb(p1, p2, .0165 * z, .0135 * z), 'ash', n[2], .003).add(ball(p2, .0160 * z), 'ash', n[2], .003).add(path([p2, (p2 + p3) / 2, p3], [.0135 * z, .0095 * z, .0012]), 'glass', n[2], .002)
    arms.cut(half((0, 1, 0), (0, .002, 0)))
    loot = Piece('fed', .0056, (-.80, -.02, -.30), (.80, .42, .96), 5200, blend=.03); loot.bones = [(ball((0, .1, .3), .9), 'Pelvis')]  # what it has been fed
    for p, y_, s_, g in (((.28, .085, .60), 24, .92, .5), ((-.38, .08, .50), -46, .86, .8), ((-.12, .07, .74), 8, .80, .2)): skull_in(loot, p, euler(-14, y_, 12), s_, g)
    for i in range(9): a = rng.uniform(-1.2, 1.2); p = X(np.sin(a) * .62, .035, np.cos(a) * .66); d = unit(X(rng.normal(), .1, rng.normal())); loot.add(limb(p - d * .09, p + d * .09, .012), 'bone', None).add(ball(p - d * .09, .020), 'bone', None, .01).add(ball(p + d * .09, .019), 'bone', None, .01)
    c = X(.50, .10, .54); T = euler(24, 0, 28); loot.add(ring(c, T @ X(0, 1, 0), .105, .012, 2.2), 'gold', None); [loot.add(path([c + T @ euler(0, a) @ X(.105, .0, 0), c + T @ euler(0, a) @ X(.112, .062, 0)], [.014, .003], 4), 'gold', None, .004) for a in range(0, 360, 45)]
    loot.add(plate([(-.022, 0), (-.018, .40), (0, .48), (.018, .40), (.022, 0)], (-.55, .035, .40), unit(X(.5, .0, -1)), unit(X(1, .18, .55)), .012, 1.), 'iron', None).add(limb((-.60, .045, .30), (-.50, .035, .50), .012), 'iron', None); loot.cut(half((0, 1, 0), (0, .001, 0)))
    arms.cut(path([C + N_ * .45, C + N_ * .02, C - N_ * .22, C - N_ * .60], [.50, .455, .33, .16], 6))  # no shoulder shows inside the well
    return [body, teeth, arms, loot]


def skull_in(pc, at, R, s, gape):
    from ossuary import graft_
    tmp = Piece('sk', .0042, (-.12, -.17, -.13), (.12, .12, .13), 0); skull(tmp, X(0, 0, 0), 1., 'bone', 'bone', None, None, 'rock', gape); graft_(pc, tmp, R, at, s, ball(X(*at) - X(0, .02, 0), .16 * s), 'Pelvis')
