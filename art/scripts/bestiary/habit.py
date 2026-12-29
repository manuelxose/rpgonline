"""The habit of the monks of Saradyn: one cut for all who hide under it, so that nobody can be told apart until the hood comes down.

The hood hangs on a bone of its own, `Capuz`, and lies on the back on another, `Caida`: the game turns and scales the two (render/art/saradyn-folk.ts) and the file brings no clip for it.
"""
import matter as M
from wardrobe import *

EXTRA = {'Capuz': ('Head', lambda j: j['Neck'] + (0, .02, -.05)), 'Caida': ('Chest', lambda j: j['Neck'] + (0, -.01, -.06))}
POSE = dict(p=(0, 0, 0), r=(-.045, .026, .172), l=(.036, .040, .190), er=(-1, -.30, -.10), el=(1, -.30, -.10), w=(.95, .15, .25), v=(-.95, .15, .25), ws=(0, .3, 1), vz=(0, .3, 1), s=(5, 0, 0), look=(9, 0), fr=(-.075, -.015, 0, 0, -10), fl=(.075, .03, 0, 0, 10))
STYLE = dict(stance='caster', robe=True, stoop=3, sway=.55, step=1.0, lie=.13, pose=POSE)
CLIPS = ('idle', 'walk', 'run', 'interact', 'hand_over', 'afraid', 'help_start', 'help', 'help_end', 'unveil')
SHOW = [('idle', .3), ('walk', .1), ('walk', .6), ('run', .3), ('hand_over', .5), ('afraid', .4), ('help', .5), ('unveil', .45)]


def sooty(m, k, high=.46, dust=.4):
    """The same cloth after a night of fire: black from the hem up, ash lying on the shoulders."""
    def paint(s):
        a = m.paint(s); y = s.P[:, 1] / k; n = fbm(s.P, .09, 4, 21); soot = np.clip(step(high, .02, y + .16 * n) * .88 + .35 * step(.25, .7, n), 0, .92); ash = dust * step(.35, .95, s.N[:, 1] + .3 * noise(s.P, .012, 22)) * step(.7, 1.0, y)
        return M.mix(M.mix(a[0], M.C(.045, .040, .038), soot), M.C(.52, .50, .47), np.clip(ash, 0, .7)), a[1], a[2]
    return M.Matter(paint, m.relief, m.micro)


def brows(b, head, mat, pts, big=1.):
    """Drawn by hand where b.head's own would scowl. pts: (out from the middle, up from the eyes), inner end first."""
    k = b.k * big; at = [(x * k, b.EL[1] + y * k) for x, y in pts]; head.pair(path([V(x, y, b.z(x, y) + .0002) for x, y in at], [.0015 * k, .0019 * k, .0007 * k]), mat, 'Head')


def mats(b, robe=((.255, .205, .150), (.52, .44, .33)), hood=((.150, .160, .175), (.36, .38, .40))):
    k = b.k; return dict(robe=sooty(M.cloth(*robe, .009, .8), k, .30), hood=sooty(M.cloth(*hood, .009, .9), k, .2, .22),  # slate over brown: by firelight an ochre cape is taken for bare shoulders
                braid=sooty(M.cloth((.27, .060, .040), (.52, .17, .11), .005, .5), k, .2, .1), rope=M.cloth((.34, .28, .19), (.66, .57, .42), .006, .7), shoe=M.leather((.10, .07, .05), (.28, .20, .14)))


def habit(b, hem=.018, r=(.108, .236), big=1., open_=0.):
    """big: how much larger the head is than a grown body's, for the hood. open_: half-width of the gap down the front, in radians."""
    v = b.V; k = b.k; J = b.J; NY, WY = b.NY, b.WY; g = k * big; H = lambda x, y, z: b.HC + V(x, y, z) * g
    robe = b.piece('habito', .0050, 5200, (-.46, 0, -.46), (.46, 1.62, .46)); b.cover(robe, b.torso(high=.0), 'robe', .006, .024); [robe.cut(b.arm(q, .8, 1.999, .085)) for q in 'LR']; b.skirt(robe, 'robe', hem=hem, r=r, folds=(10, .017), ragged=.007, thick=.0090, power=1.05, flare=.045, slit=(0, open_) if open_ else None); robe.weigh = b.follow(.34, back=.28, shin=.62); robe.weigh.bare = b.flank(.04); robe.least = 800
    hood = b.piece('capucha', .0042, 5200, (-.24 * big, 1.20, -.36 * big), (.24 * big, 1.70 + .27 * big, .34 * big))
    out = union(ball(H(0, .010, -.012), v(.112, .140, .132) * big), path([H(0, .008, .02), H(0, .004, .10), H(0, -.004, .215)], [.108 * g, .108 * g, .106 * g], 5, ((1, 0, 0), .84)), path([H(0, .060, -.070), H(0, .052, -.125), H(0, .015, -.172), H(0, -.030, -.190)], [.080 * g, .058 * g, .036 * g, .015 * g], 6), path([H(0, -.050, -.015), H(0, -.120, -.020), H(0, -.200, -.022)], [.106 * g, .106 * g, .124 * g], 5), k=.045 * g)
    wave = Prim(out.lo - .02, out.hi + .02, lambda x, y, z: out(x, y, z) + F(.0030 * g) * np.sin(z / F(g) * 62 + 9 * y / F(g) + 1.5 * np.sin(y / F(g) * 26)) * step(-.04, .06, np.abs(x) / F(g)) + F(.0022 * g) * np.sin(y / F(g) * 74 - z / F(g) * 38))  # folds where the cloth is gathered
    mouth = both(path([H(0, -.012, .02), H(0, -.022, .12), H(0, -.040, .30)], [.078 * g, .080 * g, .092 * g], 4, ((1, 0, 0), .80)), half((0, 0, -1), H(0, 0, .02))); hood.add(both(less(wave, union(grow(out, -.0185 * g), mouth, k=.012 * g)), half(unit(V(0, -.14, 1)), H(0, -.03, .128))), 'hood'); hood.cut(half((0, 1, 0), (0, NY - .085 * k, 0)))
    hood.add(path([(lambda y: H(np.sin(t) * (.079 - .012 * max(np.cos(t), 0) ** 2), y, .125 + .14 * (y + .03)))(-.006 + np.cos(t) * .096 + .008 * max(np.cos(t), 0) ** 4) for t in np.linspace(-np.pi, np.pi, 34)], .0098 * g, 3), 'hood', None, .007 * g)  # rolled edge of the opening
    hood.weigh = lambda P: (lambda u: dict(Capuz=u, Chest=1 - u))(step(NY - .030 * k, NY + .045 * k, P[:, 1])); hood.least = 500; hood.moves = True
    cope = b.piece('esclavina', .0048, 4600, (-.46, .90, -.36), (.46, 1.66, .38)); z0 = J['Neck'][2]  # one cloth over both shoulders: it never follows the arms' own outline
    over = union(*[limb(J['Arm' + q] + v(0, .004, 0), J['Arm' + q] * .5 + J['Forearm' + q] * .5, .082 * k, .094 * k) for q in 'LR'], ball((0, NY - .135 * k, z0 + .022 * k), v(.190, .190, .158)), limb((0, NY + .05 * k, z0 - .012 * k), (0, NY - .06 * k, z0), .088 * k, .150 * k), k=.085 * k)
    def fall(x, y, z): a = np.arctan2(x, z - F(z0)); u = np.clip((F(NY) - y) / F(.19 * k), 0, 1); low = F(NY - .195 * k) + F(k) * .005 * np.sin(9 * a) - F(.10) * np.clip(np.abs(x) - F(.18 * k), 0, 1); return np.maximum(np.maximum(np.abs(over(x, y, z) - F(.012 * k) * u + F(.0085 * k) * u * np.sin(11 * a + 1.4 * np.sin(2 * a))) - F(.0078 * k), low - y), y - F(NY + (.02 - .07 * (big - 1)) * k)) * F(.85)
    cope.add(Prim(over.lo - .03, over.hi + .03, fall), 'hood'); open_ and cope.cut(Prim((-.2, 0, .02), (.2, 2, .5), lambda x, y, z: np.abs(x) - F(.012 * k) - F(.55) * np.clip(F(NY - .01 * k) - y, 0, 1)), .003 * k); cope.tint(Prim(over.lo - .05, over.hi + .05, lambda x, y, z: y - F(NY - .172 * k) + F(.10) * np.clip(np.abs(x) - F(.18 * k), 0, 1)), 'braid'); cope.weigh = lambda P: (lambda o, l: dict(Chest=1 - o, ArmL=o * l, ArmR=o * ~l))(step(.10 * k, .25 * k, np.abs(P[:, 0])) * .8, P[:, 0] > 0); cope.least = 800
    back = b.piece('caida', .0044, 2400, (-.24, 1.10, -.36), (.24, 1.62, .20)); n0 = NY + .004 * k
    for i in range(3): back.add(ring((0, n0 + (.010 - .017 * i) * k, (-.020 - .010 * i) * k), (0, 1, .42 - .10 * i), (.082 + .015 * i) * k, (.017 + .002 * i) * k), 'hood', None, .010 * k)
    back.add(path([v(0, NY / k + .010, -.105), v(0, NY / k - .045, -.150), v(0, NY / k - .105, -.150), v(0, NY / k - .150, -.128)], [.048 * k, .062 * k, .050 * k, .022 * k], 8, ((1, 0, 0), 1.55)), 'hood', None, .022 * k); back.cut(ball(v(0, NY / k + .030, -.128), v(.056, .034, .030)), .016 * k)
    for s in (1, -1): back.cut(path([v(.050 * s, NY / k - .005, -.176), v(.030 * s, NY / k - .070, -.198), v(.006 * s, NY / k - .125, -.190)], [.004 * k, .008 * k, .004 * k], 6), .010 * k)
    back.rigid = 'Caida'; back.moves = True
    slv = b.piece('mangas', .0048, 4200, (-.60, .4, -.36), (.60, 1.6, .48)); b.sleeves(slv, 'robe', 0, 1.50, .006, .022, .092); slv.cut(b.flank(.45, .12, True)); slv.least = 500
    for q in 'LR':  # wide enough for both hands to hide in
        e, w = J['Forearm' + q], J['Hand' + q]; d = w - e; dn = V(0, -k, 0); bell = path([e - d * .05, e + d * .45 + dn * .012, e + d * .88 + dn * .038, e + d * 1.04 + dn * .050], [.052 * k, .062 * k, .078 * k, .086 * k], 8)
        slv.add(less(bell, path([e + d * .10, e + d * .45 + dn * .014, e + d * .88 + dn * .042, e + d * 1.40 + dn * .076], [.036 * k, .047 * k, .064 * k, .082 * k], 8)), 'robe', 'Forearm' + q, .006 * k)
    gear = Piece('cordon', .0030, v(-.24, .28, -.24), v(.24, 1.20, .34), 3000, blend=.01); gear.bones = []; [b.rope(WY + y * k, .034, .0098, 'rope', gear, 'Spine', .016) for y in (.010, -.012)]
    f = lambda x, y, d=.012: robe.fall(v(x, y, .6), (0, 0, -1), .8) + v(0, 0, d); y0 = WY / k
    for x, L in ((.030, .34), (.052, .25)):
        pts = [f(x, y0 - .010, .020), *[f(x + .006 * np.sin(i * 1.7), y0 - .02 - L * i / 6) for i in range(1, 7)]]; gear.add(path(pts, .0078 * k, 5), 'rope', 'Pelvis', .002)
        [gear.add(ball(pts[i] * .5 + pts[i + 1] * .5, .0150 * k), 'rope', 'Pelvis', .004) for i in ((2, 3, 4) if L > .3 else (3,))]; gear.add(limb(pts[-1], pts[-1] - v(0, .036, 0), .0085 * k, .0135 * k), 'rope', 'Pelvis', .003)
    gear.weigh = lambda P: (lambda t: dict(Spine=1 - t, Pelvis=t * .45, ThighL=t * .55))(step(WY - .03 * k, WY - .16 * k, P[:, 1]))
    feet = b.piece('zapatos', .0050, 1500, (-.25, -.01, -.22), (.25, .30, .3)); b.boots(feet, 'shoe', 1.62, 'shoe', .001, .010)  # to mid-calf: a stride shows it, and any higher the knee drives it through the cloth
    return [robe, hood, cope, back, slv, gear, feet, b.hands('hand', .14, tris=2600)]
