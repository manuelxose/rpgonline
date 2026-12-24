"""Marea de Ratas (REF-19, 1×2): not a pack but one hunger. It carries the head of the gravedigger who fed it, and the oldest rat rides on top."""
import matter as M
from anatomy import *

def heap(x, z):  # the wave they make of themselves: long behind, steep in front
    s = np.where(z > .14, .235, .52); return .285 * np.exp(-((z - .14) / s) ** 2 - (x / .30) ** 2)
# where each rat runs: x, z, heading, size; height and climb come from the wave
SPOTS = [(.02, .17, 4, 1.42), (-.16, .33, -22, 1.14), (.17, .34, 26, 1.10), (-.02, .49, 8, 1.10), (-.25, .60, -34, 1.02), (.24, .64, 30, .98), (-.30, .16, -58, 1.08), (.31, .15, 50, 1.10), (-.14, .03, 24, 1.16), (.17, -.02, -30, 1.12), (.00, -.17, 10, 1.20), (-.27, -.18, 40, 1.05), (.28, -.24, -44, 1.06), (-.10, -.38, -16, 1.08), (.14, -.46, 20, 1.02), (-.26, -.60, 14, 1.0), (.05, -.70, -8, 1.04), (.29, -.68, -26, .96)]
def lay(x, z, y, s): d = np.array([np.sin(np.radians(y)), np.cos(np.radians(y))]) * .06; up = heap(x + d[0], z + d[1]) - heap(x - d[0], z - d[1]); return (x, float(heap(x, z)) * .94, z, y, float(-np.degrees(np.arctan2(up, .12))) * .8, s)
RATS = [lay(*r) for r in SPOTS]
Q = [euler(p, y) for *_, y, p, _ in RATS]; AT = [V(x, h, z) + q @ V(0, .05 * s, 0) for (x, h, z, _, _, s), q in zip(RATS, Q)]; X = lambda i, *v: AT[i] + Q[i] @ (V(*v) * RATS[i][5])
NAMES = [('Chest', 'Head')] + [(f'Rat{i}', f'Muzzle{i}') for i in range(1, len(RATS))]; rng = np.random.default_rng(8); WAG = rng.uniform(-1, 1, len(RATS))
BONES = dict(Root=(None, (0, 0, 0)), Pelvis=('Root', (0, .05, .3)))
for i, (b, h) in enumerate(NAMES): BONES.update({b: ('Root', tuple(X(i, 0, 0, 0))), h: (b, tuple(X(i, 0, .008, .08))), f'Tail{i}a': (b, tuple(X(i, 0, 0, -.1))), f'Tail{i}b': (f'Tail{i}a', tuple(X(i, .03 * WAG[i], -.012, -.19)))})
BONES.update(WeaponR=('Head', tuple(X(0, 0, 0, .16))), WeaponL=('Head', tuple(X(0, 0, 0, .15))))
PLAN = 'swarm'; BODIES = NAMES; TAILS = [(f'Tail{i}a', f'Tail{i}b') for i in range(len(RATS))]; FACE = (.2, .62); TURN = 30; POSTER = ('idle', .3, -34, 8)
MATS = dict(grey=M.fur((.115, .10, .092), (.36, .32, .28), (.008, .008, .034)), brown=M.fur((.14, .095, .065), (.42, .30, .20), (.008, .008, .034)), pale=M.fur((.30, .26, .22), (.62, .56, .48), (.008, .008, .034)), bare=M.flesh((.56, .37, .33), (.45, .18, .16), (.70, .52, .45), .5), sore=M.flesh((.42, .16, .13), (.35, .07, .06), (.62, .34, .27)), eye=M.Matter(lambda s: (np.tile(M.C(.03, .008, .008), (len(s.P), 1)), .08, 0., np.tile(M.C(.42, .05, .02), (len(s.P), 1)))),
            tooth=M.horn((.50, .32, .12), (.80, .66, .38)), bone=M.bone(), teeth=M.bone((.70, .62, .44), (.24, .15, .08), 0), void=M.flat((.03, .02, .018), .9), rag=M.cloth((.17, .135, .10), (.36, .29, .21), stain=.9))


def rat(i):
    b, h = NAMES[i]; s = RATS[i][5]; R = Q[i]; at = lambda *v: X(i, *v); D = lambda *v: V(*v) * s; coat = ('grey', 'brown', 'grey', 'brown', 'pale')[i % 5] if i else 'pale'; pc = Piece(b, .0026, AT[i] - .27 * s, AT[i] + .27 * s, 2300 if i else 4200, blend=.012 * s); r = np.random.default_rng(i)
    pc.add(ball(at(0, .003, -.048), D(.044, .046, .06), R), coat, b).add(ball(at(0, -.004, .015), D(.039, .041, .055), R), coat, b, .03 * s).add(ball(at(0, .002, .058), D(.032, .035, .036), R), coat, b, .02 * s).add(limb(at(0, .008, .07), at(0, .012, .112), .027 * s, .0225 * s), coat, h, .014 * s)
    pc.add(ball(at(0, .013, .117), D(.023, .0225, .03), R), coat, h, .01 * s).add(limb(at(0, .007, .125), at(0, -.001, .164), .0165 * s, .0072 * s), coat, h, .01 * s).add(ball(at(0, .001, .169), D(.0055, .005, .005), R), 'bare', h, .003 * s); pc.cut(limb(at(-.011, -.010, .150), at(.011, -.010, .150), .0022 * s), .002)
    for m in (-1, 1):
        E = R @ euler(-14, 40 * m, -14 * m); c = at(.0215 * m, .037, .104); pc.add(ball(c, D(.0155, .0175, .0042), E), 'bare', h, .003 * s).cut(ball(c + E @ D(0, .001, .0065), D(.0115, .0135, .0055), E), .002); pc.add(ball(at(.0178 * m, .0185, .133), .0072 * s), 'eye', h)
        pc.add(limb(at(.0026 * m, -.007, .160), at(.0024 * m, -.0165, .159), .0024 * s, .0016 * s), 'tooth', h)
        pc.add(ball(at(.031 * m, -.008, -.058), D(.02, .031, .034), R), coat, b, .014 * s).add(path([at(.038 * m, -.026, -.036), at(.04 * m, -.038, -.062), at(.039 * m, -.045, -.036)], [.0105 * s, .0072 * s, .006 * s]), 'bare', b, .006 * s).add(path([at(.025 * m, -.012, .056), at(.031 * m, -.03, .046), at(.028 * m, -.044, .064)], [.0125 * s, .0088 * s, .0052 * s]), coat, b, .008 * s)
        for q in (-1, 0, 1):
            pc.add(limb(at(.039 * m, -.045, -.038), at((.039 + .007 * q) * m, -.0475, -.012 - .004 * abs(q)), .0042 * s, .0024 * s), 'bare', b, .002).add(limb(at(.028 * m, -.044, .062), at((.028 + .006 * q) * m, -.0475, .08 - .003 * abs(q)), .0036 * s, .0021 * s), 'bare', b, .002)
    w = WAG[i]; T = [at(0, -.002, -.098), at(.012 * w, -.006, -.145), at(.03 * w, -.02, -.19), at(.045 * w, -.03, -.225), at(.02 * w, -.036, -.262)]; pc.add(path(T[:3], [.0105 * s, .0085 * s, .007 * s]), 'bare', f'Tail{i}a', .006 * s).add(path(T[2:], [.007 * s, .0055 * s, .0028 * s]), 'bare', f'Tail{i}b', .001)
    if i % 3 == 0: pc.tint(ball(at(.03, .035, -.03 + .02 * w), D(.024, .02, .026)), 'sore')
    if i % 4 == 1: pc.cut(ball(at(.024, .054, .107), D(.008, .012, .012)), .002)
    if i == 0:  # the old one: scarred, a finger bone in its teeth
        for q in range(3): pc.cut(limb(at(.012 + .012 * q, .05, -.05), at(.035 + .012 * q, .026, .0), .0028), .004, 'sore')
        pc.add(path([at(-.03, -.013, .163), at(0, -.0125, .167), at(.03, -.014, .161)], [.0062, .0048, .0066]), 'bone', h).add(limb(at(.032, -.014, .16), at(.05, -.021, .152), .0056, .0045), 'bone', h)
    return pc


def pieces():
    mound = Piece('mound', .0046, (-.50, -.01, -.90), (.50, .36, .84), 15000, 'Pelvis', blend=.012); r = np.random.default_rng(3)  # the rats below, seen between the others: whole bodies, only simpler
    for i in range(54):
        x, z = r.uniform(-.34, .34), r.uniform(-.70, .62); a = r.uniform(0, 360) if i % 3 else r.uniform(-40, 40); c = V(x, max(.040, float(heap(x, z)) * .80), z); R = euler(r.uniform(-14, 14), a, r.uniform(-16, 16)); o = lambda *v: c + R @ V(*v); mat = ('grey', 'brown', 'grey')[i % 3]
        mound.add(ball(o(0, .004, -.040), (.040, .041, .054), R), mat, 'Pelvis', .004).add(ball(o(0, 0, .022), (.034, .035, .050), R), mat, 'Pelvis', .022).add(limb(o(0, .006, .060), o(0, .008, .100), .025, .021), mat, 'Pelvis', .012).add(limb(o(0, .006, .108), o(0, -.002, .150), .0165, .0070), mat, 'Pelvis', .008)
        for m in (-1, 1): mound.add(ball(o(.021 * m, .034, .096), (.0145, .0165, .0060), R @ euler(-14, 40 * m, -14 * m)), 'bare', 'Pelvis', .002).add(ball(o(.030 * m, -.012, -.050), (.018, .028, .032), R), mat, 'Pelvis', .008).add(path([o(.026 * m, -.012, .050), o(.032 * m, -.036, .052), o(.030 * m, -.042, .072)], [.0115, .0080, .0055]), 'bare', 'Pelvis', .006)
        w = r.uniform(-1, 1); mound.add(path([o(0, 0, -.088), o(.016 * w, .002, -.135), o(.045 * w, -.010, -.185), o(.03 * w, -.02, -.235)], [.0105, .0085, .0070, .0040]), 'bare', 'Pelvis', .004)
    mound.cut(half((0, 1, 0), (0, .002, 0)))
    loot = Piece('loot', .0027, (-.26, -.01, .02), (.30, .42, .72), 4200, 'Pelvis', blend=.01); tmp = Piece('sk', .0030, (-.13, -.18, -.14), (.13, .13, .14), 0); skull(tmp, V(0, 0, 0), 1.08, 'bone', 'teeth', None, None, 'void', .5); loot.graft(tmp, euler(-16, -12, 9), V(.09, .235, .47), 1., ball((.09, .22, .47), .17), 'bone')
    for a, b, r in (((-.2, .02, .16), (.14, .05, .2), .013), ((.2, .03, .5), (-.02, .025, .2), .012), ((-.19, .02, .42), (-.05, .06, .22), .011)): loot.add(limb(a, b, r), 'bone', 'Pelvis').add(ball(a, r * 1.8), 'bone', 'Pelvis', .012).add(ball(b, r * 1.7), 'bone', 'Pelvis', .012)
    for i in range(5): z = .1 + i * .035; loot.add(path([(-.03, .02, z), (-.12, .07 + .01 * i, z + .01), (-.1, .14, z + .02), (-.02, .15 - .006 * i, z + .02)], [.007, .0065, .006, .004]), 'bone', 'Pelvis')
    def rag(x, y, z): a = np.arctan2(x, z - F(.3)); R = np.sqrt((x * .85) ** 2 + (z - F(.3)) ** 2); return np.maximum(np.abs(y - F(.018) - .008 * np.sin(9 * a) - .012 * np.sin(R * 40)) - F(.004), R - .2 - .035 * np.sin(5 * a) - .02 * np.sin(17 * a)) * F(.75)
    loot.add(Prim((-.25, 0, .03), (.25, .05, .57), rag), 'rag', 'Pelvis'); return [loot, mound] + [rat(i) for i in range(len(RATS))]
