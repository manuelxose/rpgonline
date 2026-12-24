"""Tirador de osario (ASHES-MON-011, 1×1): the wind has polished it for so long that only the archer is left, and nothing of the man."""
import matter as M
from anatomy import *
from wardrobe import feather

J = joints(Neck=(0, 1.15, .01), Head=(0, 1.20, .035), Jaw=(0, 1.21, .047), WeaponL=(.264, .628, .022)); BONES = rig(J); PLAN = 'biped'; STYLE = dict(stance='bow', stoop=7, stiff=.7, sway=1.1, step=.92, jaw=16); FACE = (None, .44); TURN = 18; SK = V(0, 1.31, .035)
old = M.bone((.80, .76, .66), (.33, .27, .20), 1.4)
def worn(s): a = old.paint(s); p = step(.30, .12, cells(s.P, .020, 6)[0]) * step(.0, .5, fbm(s.P, .06, 3, 2)); return M.mix(a[0], M.C(.24, .20, .155), .75 * p), a[1] + .1, 0  # pitted like driftwood
def wrap(s): n = noise(s.P, (.03, .008, .03), 3); d = step(.1, .6, fbm(s.P, .05, 3, 5)); return M.mix(M.mix(M.C(.30, .29, .26), M.C(.66, .64, .58), np.clip(.4 + .4 * n + .5 * s.edge, 0, 1)), M.C(.78, .80, .78), .55 * d), .92 - .35 * d, 0
MATS = dict(bone=M.Matter(worn, lambda P: old.relief(P) - .0022 * step(.30, .12, cells(P, .020, 6)[0]) * step(.0, .5, fbm(P, .06, 3, 2)), old.micro), tooth=M.bone((.72, .64, .48), (.32, .24, .15), 0), wrap=M.Matter(wrap, lambda P: .0014 * noise(P, (.04, .009, .04), 3)), salt=M.crystal((.55, .56, .55), (.95, .95, .92), (.03, .035, .035), .5), yew=M.wood((.50, .44, .34), (.84, .78, .64)), dark=M.wood((.13, .10, .075), (.32, .26, .19)), void=M.flat((.012, .011, .010), .95), ember=M.glow((.42, .66, .50), .7), string=M.cloth((.40, .37, .30), (.70, .66, .55), .004, .4), fletch=M.cloth((.16, .15, .14), (.40, .37, .33), .004, .5), iron=M.iron(.8, (.24, .23, .22)), dry=M.leather((.20, .15, .105), (.42, .33, .24)))


def wraps(pc, a, b, r0, r1, bone, turns=5, thick=.0060, seed=0, tail=0.):
    """Strips wound round a limb, one end loose."""
    a, b = V(*a), V(*b); rng = np.random.default_rng(seed); d = unit(b - a); u = unit(np.cross(d, (.3, .2, 1))); v = np.cross(d, u); ph = rng.uniform(0, 6.28); n = turns * 9; pts = [a + (b - a) * t + (u * np.cos(ph + t * turns * 6.28) + v * np.sin(ph + t * turns * 6.28)) * (r0 * (1 - t) + r1 * t) * rng.uniform(.96, 1.06) for t in np.linspace(0, 1, n)]
    pc.add(path(pts, thick, 2, (d, 1.9)), 'wrap', bone, .002)
    if tail: e = pts[-1]; pc.add(path([e, e + V(.012, -tail * .5, -.012), e + V(-.006, -tail, -.02)], [thick, thick * .8, thick * .3], 4, (d, 1.8)), 'wrap', bone, .002)


def pieces():
    rng = np.random.default_rng(11); bones = Piece('bones', .0031, (-.40, -.01, -.24), (.40, 1.22, .26), 16000, blend=.018); skeleton(bones, J, 'bone', 1.12, hands=False, dry='dry')
    fist(bones, J, 'L', 'bone', .0082, .003, .013); fist(bones, J, 'R', 'bone', .0082, .003, .010)
    head = Piece('skull', .0024, SK - (.12, .16, .12), SK + (.12, .13, .14), 6000); skull(head, SK, 1.06, 'bone', 'tooth', dark='void'); [head.add(ball(SK + V(.031 * s, -.009, .051), .0048), 'ember', 'Head') for s in (1, -1)]
    for i, (y, t) in enumerate(((.052, 10), (.036, -6), (.020, 14))): head.add(both(less(grow(ball(SK + V(0, .018, -.012), (.078, .079, .098)), .0075), grow(ball(SK + V(0, .018, -.012), (.078, .079, .098)), -.004)), both(half((0, -1, .02 * t), SK + V(0, y - .009, 0)), half((0, 1, -.02 * t), SK + V(0, y + .009, 0)))), 'wrap', 'Head', .002)
    head.add(path([SK + V(-.07, .03, -.05), SK + V(-.10, -.04, -.085), SK + V(-.085, -.13, -.10)], [.0075, .0060, .0020], 5, ((0, 0, 1), .4)), 'wrap', 'Head', .003); [head.add(gem(head.fall(SK + V(x, .15, z), (0, -1, 0)), (x * 6, 1, z * 3), .009, .012, .008, 5, .3, i), 'salt', 'Head', .002) for i, (x, z) in enumerate(((.045, -.02), (.055, .0), (.036, -.045), (.06, -.028)))]
    band = Piece('vendas', .0030, (-.40, .02, -.26), (.40, 1.22, .24), 9000, blend=.01); at = lambda a, b, t: J[a] * (1 - t) + J[b] * t
    wraps(band, at('ForearmL', 'HandL', .12), at('ForearmL', 'HandL', .92), .026, .021, 'ForearmL', 7, seed=1, tail=.09); wraps(band, at('ArmR', 'ForearmR', .30), at('ArmR', 'ForearmR', .85), .024, .022, 'ArmR', 5, seed=2, tail=.12); wraps(band, at('ShinL', 'FootL', .15), at('ShinL', 'FootL', .90), .030, .022, 'ShinL', 6, seed=3, tail=.07); wraps(band, at('ThighR', 'ShinR', .55), at('ThighR', 'ShinR', .98), .034, .032, 'ThighR', 4, seed=4); wraps(band, at('ShinR', 'FootR', .55), at('ShinR', 'FootR', .95), .027, .022, 'ShinR', 4, seed=5, tail=.05); wraps(band, at('Pelvis', 'Spine', -.1), at('Spine', 'Chest', .35), .072, .064, 'Spine', 5, .0072, 6, .16)
    band.add(path([(.13, 1.14, -.04), (.10, 1.09, .085), (.0, .97, .112), (-.10, .84, .06), (-.09, .82, -.06), (.02, .97, -.105), (.13, 1.14, -.04)], .0078, 8, ((0, 1, .3), 1.9)), 'wrap', 'Chest', .003)
    for i in range(16): t = rng.random(); k_, a, b, r = (('ForearmL', 'ForearmL', 'HandL', .027), ('ArmR', 'ArmR', 'ForearmR', .026), ('ShinL', 'ShinL', 'FootL', .029), ('Spine', 'Spine', 'Chest', .068))[i % 4]; q = at(a, b, .2 + .6 * t); d = unit(rng.normal(size=3) * (1, .2, 1)); band.add(gem(q + d * r, d, .008, .014, .008, 5, .3, i), 'salt', k_, .002)
    w = J['WeaponL']; bow = Piece('arco', .0032, w + V(-.05, -.60, -.25), w + V(.07, .62, .11), 5200, 'WeaponL'); P = lambda y, z, x=0.: w + V(x, y, z)  # a stave with the knots left on
    bow.add(path([P(-.55, -.155), P(-.47, -.185, .006), P(-.30, -.085, -.004), P(-.10, .010), P(.0, .012), P(.10, .010), P(.30, -.080, .005), P(.48, -.185, -.003), P(.57, -.150)], [.0075, .0098, .0130, .0150, .0155, .0150, .0135, .0098, .0072], 7), 'yew')
    for y, z, r in ((.26, -.055, .0185), (-.20, -.030, .0175), (.40, -.135, .0135)): bow.add(ball(P(y, z), (r * .8, r * 1.4, r)), 'yew', None, .010).add(limb(P(y, z), P(y + .02, z + .035, .012), .0065, .0045), 'yew', None, .006)
    wraps(bow, P(-.055, .010), P(.055, .010), .0165, .0165, None, 6, .0044, 8); wraps(bow, P(.44, -.165), P(.50, -.183), .012, .011, None, 4, .0036, 9); wraps(bow, P(-.49, -.182), P(-.44, -.165), .011, .012, None, 4, .0036, 10); bow.add(limb(P(-.535, -.163), P(.0, -.196), .0022), 'string').add(limb(P(.0, -.196), P(.555, -.158), .0022), 'string')
    q = J['WeaponR']; arrow = Piece('flecha', .0026, q + V(-.03, -.07, -.03), q + V(.03, .62, .03), 1100, 'WeaponR'); arrow.add(limb(q + V(0, -.04, 0), q + V(0, .52, 0), .0052), 'dark').add(gem(q + V(0, .54, 0), (0, 1, 0), .012, .05, .02, 4, .3), 'iron', None, .002); [arrow.add(plate([(0, 0), (.012, -.012), (.018, -.075), (0, -.095)], q + V(0, .055, 0), (np.cos(a), 0, np.sin(a)), (0, 1, 0), .0028, .4), 'fletch') for a in (0, 2.09, 4.19)]
    qv = Piece('carcaj', .0034, (-.24, .66, -.30), (.20, 1.46, -.04), 5200, 'Chest'); a, b = V(.055, .76, -.135), V(-.095, 1.14, -.145); d = unit(b - a); qv.add(less(limb(a, b, .040, .047), limb(a + d * .05, b + d * .1, .033, .040)), 'dark').add(ring(a + d * .03, d, .043, .0075), 'wrap').add(ring(b - d * .03, d, .049, .0085, 1.5), 'wrap').add(ring(b - d * .16, d, .046, .0065, 1.5), 'wrap')
    for i in range(6): s = rng.uniform(-.022, .022, 3); e = b + d * rng.uniform(.08, .15) + s; qv.add(limb(a + d * .10 + s * .6, e, .0046), 'dark'); u = unit(np.cross(d, (0, 0, 1))); [qv.add(plate([(0, 0), (.011, -.010), (.016, -.060), (0, -.075)], e, unit(u * np.cos(t) + np.cross(d, u) * np.sin(t)), d, .0028, .4), 'fletch') for t in (.4 * i, .4 * i + 2.09, .4 * i + 4.19)]
    return [bones, head, band, bow, arrow, qv]
