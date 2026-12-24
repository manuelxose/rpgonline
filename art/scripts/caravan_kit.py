"""The ambushed caravan of `saradyn_escort`: two wagons, a handcart, their cargo and what the fight left on the road.

    pnpm blender art/scripts/caravan_kit.py                       everything: sims, bake, paint, export, renders
    pnpm blender art/scripts/caravan_kit.py bake | export | clay [piece[:yaw[:dist[:pitch]]] ...] | render [...]
    python -B art/scripts/caravan_kit.py sims [name ...] | table | paint     cloth, geometry report, textures: no Blender needed

One GLB, caravan_kit.glb: a root node per piece at the origin (footprint centre on the ground), `<piece>_lod1` for those
over 2k triangles, materials `kit` and `kit_cloth` over one 2048 atlas. goods_a..c and goods_a_looted..c_looted are the
same heaps before and after the raiders. How the parts are made, painted and baked: prop_kit.py.
"""
import math

import numpy as np

import prop_kit as K
from prop_kit import apply, bevel, bez, facing, frame, rot, sc, solved, tr, unit

L, W, ZF = 1.52, .74, .43            # wagon bed: length, width, height of its floor
RAIL = ZF + .40                      # top of the side boards
AX = (-.50, .50)                     # axles
HOOPS = (-.66, -.22, .22, .66)
COVERED = tr(-.02, .36, .385) @ rot('z', 4) @ rot('x', 70)                 # half on its side, wheels in the air
PLANK = tr(-.06, .06, -.085) @ rot('y', 11.5) @ rot('x', -5)               # its nose in the mud
PALE = (.66, .60, .495)


def ends(L, n=2, inset=.05): return [inset + (L - 2 * inset) * i / (n - 1) for i in range(n)] if n > 1 else [L / 2]


def nails(L, W, T, vs):
    """Two nails (one on narrow boards) on both faces at each v."""
    us = (W * .27, W * .73) if W > .07 else (W * .5,)
    return [(b + u, v) for v in vs for u in us for b in (0, W + T)]


def plank(k, L, W, T, M, vs=(), **p): return k.board(L, W, T, M, nails=nails(L, W, T, vs), **p)


# ------------------------------------------------------------------ wheels

FELLOE = 6


def rim_mud(P): return .40 - np.hypot(P[..., 0], P[..., 1])  # mud thrown by the tyre, thinning toward the hub


def hub(k, n=12):
    k.lathe([(0, -.072), (.020, -.072), (.022, -.09), (.036, -.092), (.043, -.066), (.057, -.034), (.062, 0), (.057, .034), (.043, .066), (.036, .092), (.022, .09), (.020, .070), (0, .070)], 'wood', n, .01, tone='dark', level=rim_mud, mud=.03)
    for z in (-.056, .056):
        k.lathe([(.043, z - .013), (.053, z - .012), (.0545, z + .012), (.043, z + .013)], 'iron', n, level=rim_mud, mud=.03)


def spoke(k, i, z0=.012, r1=.312):
    with k.share(f'spoke{i % 4}'):
        k.tube([(.045, 0, 0), (.13, 0, z0 * .4), (r1, 0, z0)], [.0185, .0195, .0145], 'pole', 6, (0, 0), .74, .015, sq=.35, up=(0, 0, 1), tone='oak', knots=.1, level=rim_mud, mud=.05, low=3)


def felloe(k, i, r=.327, seg=4):
    with k.share(f'felloe{i % 3}'):
        a = np.linspace(.012, 2 * math.pi / FELLOE - .012, seg + 1)
        k.bar(np.stack([r * np.cos(a), r * np.sin(a), a * 0 + .012], 1), .044, .048, 'wood', up=np.stack([np.cos(a), np.sin(a), a * 0], 1), tone='brown', knots=.2, level=rim_mud, mud=.09, splash=.2, nails=[(.022 + .048 + .044, .03), (.022, .30)])


def wheel(k, spokes=12, skip_s=(), skip_f=(), tyre=True, fine=1):
    """R .36, hub along Z, twelve spokes let into six felloes under a shrunk iron tyre. fine=2 rounds the rim for the wheel seen alone."""
    with k.share('hub'): hub(k, 6 + 6 * fine)
    for i in range(spokes):
        if i not in skip_s:
            with k.at(rot('z', 360 / spokes * i + 360 / spokes / 2)): spoke(k, i)
    for i in range(FELLOE):
        if i not in skip_f:
            with k.at(rot('z', 60 * i)): felloe(k, i, seg=4 * fine)
    if tyre:
        with k.share('tyre'):
            k.hoop(.3515, .012, .050, .0105, 24 * fine, rust=.62, lip=.010, level=rim_mud, mud=.018, splash=.10, nails=[(.09 + .3733 * j, .043, .006) for j in range(6)])


def loose_wheel(k):
    with k.at(tr(0, 0, .052) @ rot('x', 11) @ rot('y', 5)): wheel(k, fine=2)


def broken_wheel(k):
    with k.at(tr(.02, 0, .05) @ rot('x', -9) @ rot('z', 20)):
        wheel(k, skip_s=(0, 1, 2, 3, 4), skip_f=(0, 1), tyre=False)
        a = np.linspace(2.0, 2 * math.pi - .1, 18); r = .3565 + .10 * np.clip(2.6 - a, 0, 1) ** 1.5 + .08 * np.clip(a - 5.6, 0, 1) ** 1.3
        k.bar(np.stack([r * np.cos(a), r * np.sin(a), .012 + .05 * np.clip(2.6 - a, 0, 1)], 1), .050, .011, 'iron', up=np.stack([np.cos(a), np.sin(a), a * 0], 1), rust=.7, level=rim_mud, mud=.07)
        for i, ln in ((0, .13), (2, .17), (3, .09), (4, .20)):
            with k.at(rot('z', 30 * i + 15)): k.board(ln, .034, .024, tr(.05 + ln / 2, 0, .003), 'wood', broken=(0, .05), tone='oak', level=rim_mud)
    for x, y, a, ln in ((.24, .19, 40, .20), (.13, .31, -15, .16), (.36, .02, 80, .13)): k.board(ln, .034, .024, tr(x, y, .012) @ rot('z', a) @ rot('x', 20), 'wood', broken=(.05, .0), tone='oak', mud=.02)
    a = np.linspace(0, .9, 5); c = np.stack([.327 * np.cos(a), .327 * np.sin(a), a * 0], 1)
    with k.at(tr(.05, .02, .022) @ rot('z', 24) @ rot('x', 6)): k.bar(c, .044, .048, 'wood', up=np.stack([np.cos(a), np.sin(a), a * 0], 1), tone='brown', mud=.03)


# ------------------------------------------------------------------ wagons


def side_boards(k, y, sgn, rows=3, x0=-L / 2, x1=L / 2, h=.118, broken={}, tone='grey', stakes=(-.66, -.22, .22, .66), lean=7, top=True):
    """Side of the bed: boards nailed inside flared stakes, each stake strapped to the sill with iron."""
    n = len(stakes)
    with k.at(tr(0, y, ZF) @ rot('x', -sgn * lean)):
        for r in range(rows):
            z = .008 + h / 2 + r * (h + .009)
            for a, b, br in broken.get(r, [(x0, x1, (0, 0))]):
                vs = [s - a for s in stakes if a + .04 < s < b - .04]; axe = [(h * .5 + (h + .022), (b - a) * .43, .11, .5, .012)] if (r + int(sgn)) % 3 == 0 else ()
                k.board(b - a, h, .022, frame((a, 0, z), (b, 0, z), (0, sgn, 0)), 'wood', broken=br, tone=tone, bend=float(k.rnd.normal(0, .004)), seg=3 if b - a > 1 else 2, nails=nails(b - a, h, .022, vs), axe=axe, weather=.75, jit=1.3)
        for s in stakes:
            k.board(.50, .046, .034, frame((s, sgn * .029, -.09), (s, sgn * .029, .41), (0, sgn, 0)), 'wood', tone='dark', seg=1, nails=[(.046 + .034 + .023, .16 + .126 * i, .009) for i in range(3)])
            k.bar([(s, sgn * .050, -.085), (s, sgn * .050, .02), (s, sgn * .050, .11)], .028, .006, 'iron', up=(0, sgn, 0))
            for z in (-.06, .085): k.stud((s, sgn * .053, z), (0, sgn, 0), .010)
        if top: k.board(x1 - x0, .036, .026, frame((x0, sgn * .012, .395), (x1, sgn * .012, .395)), 'wood', tone='brown', weather=.8, jit=1.6, seg=3)


def undercarriage(k, axles=AX, skip=()):
    """Sills, cross bolsters, axle trees with iron skeins, reach pole, hounds."""
    for y in (-.22, .22): k.board(L - .04, .066, .078, frame((-L / 2 + .02, y, ZF - .062), (L / 2 - .02, y, ZF - .062)), 'wood', tone='dark', seg=4, knots=.4)
    for x in (-L / 2 + .07, 0, L / 2 - .07): k.board(W + .02, .056, .036, frame((x, -W / 2 - .01, ZF - .118), (x, W / 2 + .01, ZF - .118)), 'wood', tone='brown', seg=2)
    for i, x in enumerate(axles):
        if i in skip: continue
        k.board(W + .06, .082, .074, frame((x, -W / 2 - .03, ZF - .125), (x, W / 2 + .03, ZF - .125)), 'wood', tone='dark', seg=2, knots=.2); k.board(.86, .070, .064, frame((x, -.43, .345), (x, .43, .345)), 'wood', tone='dark', seg=2)
        for s in (-1, 1):
            k.tube([(x, s * .42, .36), (x, s * .49, .36), (x, s * .60, .36)], [.027, .025, .021], 'iron', 8, (0, 1), rust=.6, low=1); k.lathe([(.019, 0), (.034, .003), (.034, .017), (.018, .020)], 'iron', 6, M=facing((x, s * .588, .36), (0, s, 0)))
        for y in (-.22, .22):  # U-bolts that hold bolster and axle together
            k.bar([(x - .05, y, ZF - .095), (x - .05, y, .30), (x, y, .295), (x + .05, y, .30), (x + .05, y, ZF - .095)], .020, .008, 'iron', up=[(-1, 0, 0), (-.7, 0, -.7), (0, 0, -1), (.7, 0, -.7), (1, 0, 0)], low=1)
    if not skip: k.tube([(-.50, 0, .335), (0, .004, .33), (.50, 0, .335)], [.030, .027, .030], 'pole', 8, (1, 1), tone='brown', noise=.02)


def place_wheel(k, x, s, tilt=0, cant=0, spin=0, dy=.52, scale=1.):
    with k.at(tr(x, s * dy, .36) @ rot('y', spin) @ rot('x', -90 * s + cant) @ rot('y', tilt) @ sc(scale)): wheel(k)


def brake(k, x=-.30):
    """Beam and two shoes in front of the rear wheels, iron rod and hand lever."""
    k.board(1.02, .052, .040, frame((x + .27, -.51, .37), (x + .27, .51, .37)) @ tr(), 'wood', tone='brown', seg=2)
    for s in (-1, 1): k.board(.15, .055, .042, frame((x + .235, s * .52, .30), (x + .235, s * .52, .45), (-1, 0, 0)), 'wood', tone='dark')
    k.tube([(x + .28, .30, .38), (x + .29, .47, .42), (x + .33, .48, .62), (x + .40, .485, .90)], [.010, .011, .010, .012], 'iron', 6, (1, 1), rust=.5)


def bed(k, gaps=True, tone='oak', miss=(), n=5):
    w = (W - .02) / n
    for i in range(n):
        y = -W / 2 + .01 + w * (i + .5); br = (0., 0.); x1 = L / 2
        if i in miss: br, x1 = (0., .11), .18
        k.board(x1 + L / 2, w - .008, .026, frame((-L / 2, y, ZF - .010 + float(k.rnd.normal(0, .0018))), (x1, y, ZF - .010)), 'wood', broken=br, tone=tone, nails=nails(x1 + L / 2, w - .008, .026, [.07, L / 2, L - .07] if i not in miss else [.07, L / 2]), weather=.6, seg=3)


def end_gate(k, x, s, n=3, tilt=0, tone='grey'):
    with k.at(tr(x, 0, ZF) @ rot('y', s * tilt)):
        for r in range(n): plank(k, W - .03, .118, .022, frame((0, -W / 2 + .015, .067 + r * .127), (0, W / 2 - .015, .067 + r * .127), (s, 0, 0)), [.06, W - .09], tone=tone, weather=.7)
        for y in (-.26, .26):
            k.board(.40, .046, .026, frame((s * .024, y, -.01), (s * .024, y, .39), (s, 0, 0)), 'wood', tone='dark')
            k.bar([(s * .040, y, -.03), (s * .040, y, .10), (s * .040, y, .30)], .024, .005, 'iron', up=(s, 0, 0), low=1)


def hoop_path(x, h=.42, a0=0., a1=math.pi, n=10, lean=0., out=0.):
    """Half an ellipse from one rail to the other; angle 0 is the +Y rail."""
    a = np.linspace(a0, a1, n); return np.stack([x + lean * np.sin(a), (W / 2 + .035 + out) * np.cos(a), RAIL - .05 + (h + out) * np.sin(a) ** .82], 1)


def bow(k, path, **p):
    c = path.copy(); up = np.gradient(c, axis=0); up = np.stack([up[:, 0] * 0, -up[:, 2], up[:, 1]], 1); up *= np.sign((up * (c - [0, 0, RAIL - .1])).sum(1).mean()); k.bar(c, .040, .017, 'wood', up=up, tone='pale', weather=.45, knots=.2, **p)


def hoops(k):
    bow(k, hoop_path(HOOPS[0])); bow(k, hoop_path(HOOPS[2], .40, lean=.05))
    up = hoop_path(HOOPS[1], .42, 0, 1.12, 8); bow(k, up); lo = hoop_path(HOOPS[1], .40, 1.62, math.pi, 8); lo[:, 2] -= np.linspace(.13, 0, 8); lo[:, 0] += np.linspace(.09, 0, 8); bow(k, lo)
    for p, q in ((up[-1], up[-2]), (lo[0], lo[1])):
        d = unit(p - q); k.board(.15, .038, .016, frame(p - d * .03, p + d * .12, (0, 1, 0)), 'wood', broken=(0, .09), tone='pale')
    bow(k, hoop_path(HOOPS[3], .30, lean=.20))
    for y, z in ((.30, .30), (-.30, .28)): k.tube([(-.66, y, RAIL - .05 + z), (-.22, y, RAIL - .05 + z + .005), (.22, y, RAIL - .06 + z), (.52 if y > 0 else .30, y, RAIL - .07 + z)], .011, 'pole', 6, (1, 1), tone='brown', noise=.05)


CANVAS = (1.62, 1.92)  # along the wagon, round the hoops


def canvas_start():
    """The cover laid over whole hoops, in the wagon's frame: v = 0 at the lower (-Y) rail."""
    nu, nv = 97, 115; a = np.linspace(-.42, math.pi + .20, 400); e = np.stack([-(W / 2 + .065) * np.cos(np.clip(a, 0, math.pi)), RAIL - .05 + .455 * np.sin(np.clip(a, 0, math.pi)) ** .82], 1)
    e[a < 0, 1] += a[a < 0] * .42; e[a > math.pi, 1] -= (a[a > math.pi] - math.pi) * .42; d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(e, axis=0), axis=1))]); s = np.linspace(0, d[-1], nv); y, z = np.interp(s, d, e[:, 0]), np.interp(s, d, e[:, 1]); x = np.linspace(-CANVAS[0] / 2, CANVAS[0] / 2, nu)
    return np.stack([np.broadcast_to(x, (nv, nu)), np.broadcast_to(y[:, None], (nv, nu)), np.broadcast_to(z[:, None], (nv, nu))], -1), d[-1]


SLITS = {57: (0, 66), 30: (0, 21)}


def sim_canvas():
    k = K.Solids()
    with k.at(COVERED): hoops(k); side_boards(k, -W / 2, -1); side_boards(k, W / 2, 1); end_gate(k, -L / 2 + .012, -1); end_gate(k, L / 2 - .012, 1, 2)
    P, h = canvas_start(); nv, nu = P.shape[:2]; pins = np.zeros((nv, nu), bool); pins[-2:, ::12] = True; pins[1:4, 2:5] = pins[1:4, 38:41] = True  # lashed along the upper rail, and at two points of the lower one
    f = np.ones((nv - 1, nu - 1), bool)
    for c, (a, b) in SLITS.items(): f[a:b, c] = False
    K.sim('wagon_canvas', apply(COVERED, P.reshape(-1, 3)).reshape(P.shape), pins, k, 1.5, None, f, bend=.05, slack=.035)


def wagon_covered(k):
    with k.at(COVERED):
        undercarriage(k); bed(k); hoops(k)
        side_boards(k, W / 2, 1); side_boards(k, -W / 2, -1, broken={2: [(-L / 2, -.05, (0, .12)), (.30, L / 2, (.10, 0))], 1: [(-L / 2, .34, (0, .09))]})
        end_gate(k, -L / 2 + .012, -1); end_gate(k, L / 2 - .012, 1, 2)
        place_wheel(k, AX[0], 1, spin=12); place_wheel(k, AX[1], 1, spin=40, cant=5); place_wheel(k, AX[0], -1, spin=70, cant=-6)
        brake(k)
        k.tube([(L / 2 - .24, 0, .335), (L / 2, .01, .345), (L / 2 + .16, .015, .36)], [.034, .031, .029], 'pole', 8, (1, 0), tone='brown'); k.board(.20, .054, .046, frame((L / 2 + .13, .015, .358), (L / 2 + .33, .02, .365)), 'wood', broken=(0, .12), tone='brown')
        k.board(.34, .17, .024, frame((-.17, W / 2 + .13, ZF + .13), (.17, W / 2 + .13, ZF + .13), (0, 1, 0)), 'wood', tone='brown', lite=True, nails=nails(.34, .17, .024, [.03, .31]))  # tool box on the side
        for x in (-.16, .16): k.board(.17, .10, .022, frame((x, W / 2 + .075, ZF + .045), (x, W / 2 + .075, ZF + .215), (1, 0, 0)), 'wood', tone='brown', lite=True)
        k.board(.38, .145, .020, frame((-.19, W / 2 + .085, ZF + .225), (.19, W / 2 + .085, ZF + .225)), 'wood', tone='grey', seg=1); k.board(.34, .10, .02, frame((-.17, W / 2 + .075, ZF + .05), (.17, W / 2 + .075, ZF + .05)), 'wood', tone='brown', lite=True)
        for p, q in (((-.40, W / 2 + .05, ZF + .28), (.6, .75, .3)), ((.44, .30, .33), (.1, .3, -.9)), ((.05, W / 2 + .03, ZF + .33), (-.35, .9, .25))): arrow(k, p, q)
    P = solved('wagon_canvas', apply(COVERED, canvas_start()[0].reshape(-1, 3)).reshape(115, 97, 3)); w, h = CANVAS[0], canvas_start()[1]
    k.surf(P, w, h, 'canvas', 3, SLITS, col=PALE, seams_u=(.405, .81, 1.215), hem='lrt', fray='b', bite=.09, tears=[((c + .5) / 96 * w, 0, (b + 1) / 114 * h) for c, (_, b) in SLITS.items()], holes=[(.60, .52, .055, 1.7), (1.33, .88, .035, 1.3), (.22, 1.22, .028, 1.), (1.12, .30, .05, 2.4)],
           emblem=(.61, 1.02, .30, (.35, .155, .115), 0), patches=[(1.40, 1.30, .22, .17, .12, (.60, .51, .39)), (.20, .74, .15, .20, -.2, (.66, .60, .50))], stain=.75, blood=[(1.10, .74, .11)], mud=.045, splash=.42, dust=.55, moss=.12)
    for x, y in ((-.72, W / 2 + .06), (-.40, W / 2 + .06), (0., W / 2 + .06), (.40, W / 2 + .06), (.72, W / 2 + .06)):  # lashings of the hem to the rail
        p = apply(COVERED, [(x - .015, y - .055, RAIL + .02), (x, y - .005, RAIL - .03), (x + .012, y + .004, RAIL - .09), (x - .004, y - .03, RAIL - .12)]); k.tube(bez(*p, n=3), .0065, 'rope', 5, (0, 0), low=3)


def wagon_plank(k):
    with k.at(PLANK):
        undercarriage(k, skip=(1,)); bed(k, tone='brown', miss=(3,))
        side_boards(k, W / 2, 1, 2, broken={1: [(-L / 2, .30, (0, .13))]}, tone='oak', top=False); side_boards(k, -W / 2, -1, 2, tone='oak', top=False)
        end_gate(k, -L / 2 - .02, -1, 2, tone='oak'); end_gate(k, L / 2 - .012, 1, 2, tone='oak')
        for s in (-1, 1): place_wheel(k, AX[0], s, spin=22 * s, cant=2)
        k.tube([(-.50, 0, .335), (0, .004, .33), (.40, .02, .34)], [.030, .027, .030], 'pole', 8, (1, 1), tone='brown', noise=.02)
        k.board(W + .06, .082, .074, frame((AX[1], -W / 2 - .03, ZF - .125), (AX[1], W / 2 + .03, ZF - .125)), 'wood', tone='dark', seg=2)
        k.board(.40, .070, .064, frame((AX[1], -.44, .31), (AX[1] + .02, -.04, .24)), 'wood', broken=(0, .13), tone='dark'); k.board(.36, .070, .064, frame((AX[1] - .03, .06, .22), (AX[1] - .02, .40, .305)), 'wood', broken=(.12, 0), tone='dark')
        brake(k)
    with k.at(tr(.47, -.60, .235) @ rot('z', 8) @ rot('x', 58) @ rot('z', 50)): wheel(k)   # splayed under the bed
    with k.at(tr(.33, .73, .058) @ rot('x', 7) @ rot('y', -9)): wheel(k)                   # thrown off
    k.tube([(.50, .02, .10), (.78, .04, .055), (.99, .07, .03)], [.034, .032, .028], 'pole', 8, (1, 1), tone='brown', noise=.03, mud=.06)
    for y0, y1 in ((-.10, .02), (.16, .06)): k.board(.36, .05, .034, frame((.44, y0, .15), (.78, y1, .062)), 'wood', tone='dark')
    b = lambda x, y, z=ZF: apply(PLANK, [(x, y, z)])[0]
    with k.at(tr(*b(-.44, .13, ZF + .005)) @ rot('y', 11.5) @ rot('x', -5) @ rot('z', 8)): crate(k)
    with k.at(tr(*b(-.50, -.20, ZF + .0)) @ rot('y', 9) @ rot('z', 60)): sack(k)
    with k.at(tr(*b(.20, -.13, ZF + .015)) @ rot('y', 11.5) @ rot('z', 82)): bale(k)
    k.board(1.05, .14, .024, frame(b(-.30, .33, ZF + .37), b(.62, .52, .10)), 'wood', broken=(0, .10), tone='grey', axe=[(.14 + .024 + .07, .4, .12, .4)])
    for p, q in ((b(-.30, W / 2 + .06, ZF + .16), (.3, .85, .35)), (b(.12, -W / 2 - .03, ZF + .13), (-.25, -.85, .45)), (b(.36, .10, ZF + .01), (.3, .2, .95))): arrow(k, p, q)


def handcart(k):
    """Overturned: its floor to the sky, one wheel up, the shafts dug in."""
    M = tr(-.18, .02, .245) @ rot('x', 180 - 17) @ rot('y', -7)
    with k.at(M):
        for i in range(4): plank(k, .86, .122, .022, frame((-.43, -.195 + i * .13, 0), (.43, -.195 + i * .13, 0)), [.05, .43, .81], tone='grey', lite=i % 2 == 0, bend=.003)
        for y in (-.20, .20): k.board(1.62, .046, .044, frame((-.44, y, -.036), (1.18, y * .92, -.010)), 'wood', tone='brown', seg=3, bend=.02, knots=.3)
        for x in (-.36, 0., .36): k.board(.52, .044, .030, frame((x, -.26, -.034), (x, .26, -.034)), 'wood', tone='dark', lite=True)
        for s in (-1, 1): plank(k, .86, .15, .020, frame((-.43, s * .262, .075), (.43, s * .262, .075), (0, s, 0)), [.05, .81], tone='grey', broken=(0, .10) if s > 0 else (0, 0))
        plank(k, .52, .15, .020, frame((-.43, -.26, .075), (-.43, .26, .075), (-1, 0, 0)), [.04, .48], tone='grey', lite=True)
        k.board(.40, .038, .034, frame((1.12, -.20, -.012), (1.12, .20, -.012)), 'wood', tone='brown', lite=True); k.board(.60, .052, .050, frame((0, -.30, -.075), (0, .30, -.075)), 'wood', tone='dark')
        for s in (-1, 1):
            k.tube([(0, s * .29, -.075), (0, s * .42, -.075)], .017, 'iron', 6, (0, 1), low=1)
            with k.at(tr(0, s * .355, -.075) @ rot('y', 25 * s) @ rot('x', -90 * s + (7 if s > 0 else 0)) @ sc(.60)): light_wheel(k)


def light_wheel(k):
    """Eight spokes and no separate bands: the handcart's, a third of the triangles."""
    with k.share('lhub'): k.lathe([(0, -.08), (.045, -.08), (.066, 0), (.045, .08), (0, .08)], 'wood', 8, tone='dark', mud=0)
    for i in range(8):
        with k.at(rot('z', 45 * i)), k.share(f'lspoke{i % 2}'): k.tube([(.05, 0, 0), (.32, 0, 0)], [.021, .017], 'pole', 4, (0, 0), tone='oak', phase=math.pi / 4, sq=.3, low=1)
    with k.share('lrim'):
        a = np.linspace(0, 2 * math.pi, 17); k.bar(np.stack([.33 * np.cos(a), .33 * np.sin(a), a * 0], 1), .052, .050, 'wood', up=np.stack([np.cos(a), np.sin(a), a * 0], 1), closed=True, tone='brown', mud=.05)
    with k.share('ltyre'): k.lathe([(.352, -.027), (.362, -.027), (.362, .027), (.352, .027)], 'iron', 16, rust=.6)


# ------------------------------------------------------------------ cargo


def barrel_profile(r=.165, h=.50, bulge=.028): z = np.linspace(0, h, 7); return np.stack([r + bulge * np.sin(np.pi * z / h), z], 1)


def barrel(k):
    """Sixteen staves, chimes, sunken heads and four driven hoops."""
    with k.share('barrel'):
        p = barrel_profile(); k.lathe(np.vstack([[(.135, .014), (.150, 0)], p + [0, .0], [(.150, .50), (.147, .474)]]), 'staves', 20, .004, n=16, tone='oak', weather=.5)
        for z, a in ((.474, 0), (.018, 180)):
            with k.at(tr(0, 0, z) @ rot('x', a)): k.disc(.150, kind='staves', rings=1, sides=16, n=6, tone='oak', weather=.5)
        for z in (.045, .135, .365, .455): k.hoop(.165 + .028 * math.sin(math.pi * z / .50) + .001, z, .034, .006, 20, .0045 if z < .1 else .002 if z < .25 else -.002 if z < .4 else -.0045, rust=.6, nails=[(.05, .024, .006), (.08, .024, .006)])
        k.tube([(.12, .10, .474), (.12, .10, .492)], [.017, .014], 'pole', 6, (0, 1), tone='pale', low=1)


def apple(k, x, y, z, r=.030):
    with k.at(tr(x, y, z) @ rot('z', float(k.rnd.uniform(0, 360))) @ rot('x', float(k.rnd.uniform(-70, 70))) @ sc(r / .03)), k.share('apple'):
        k.lathe([(0, -.022), (.013, -.027), (.027, -.012), (.0305, .006), (.023, .022), (.010, .024), (0, .018)], 'fruit', 7, .03, mud=.0, splash=0, dust=.15, moss=0)


def barrel_broken(k):
    with k.share('burst'): _burst(k)


def _burst(k):
    """On its side and burst: half the staves sprung open, apples in the mud."""
    M = tr(-.12, 0, .165) @ rot('z', 12) @ rot('y', 90) @ tr(0, 0, -.24)
    with k.at(M):
        for i in range(14):
            a = 2 * math.pi * i / 14; up = math.cos(a)  # -X of the barrel is the sky once it lies down
            if i in (6, 7): continue
            loose = {5: .5, 8: .7}.get(i, 0.); z = np.linspace(0, .50, 6); r = .165 + .028 * np.sin(np.pi * z / .5) + loose * .11 * (z / .5) ** 2; k.bar(np.stack([r * np.cos(a), r * np.sin(a), z], 1), 2 * math.pi * .176 / 14 - .004, .018, 'wood', up=(math.cos(a), math.sin(a), 0), tone='oak', low=5)
        k.disc(.150, tr(0, 0, .022) @ rot('x', 0), 'staves', 1, 14, n=6, tone='oak'); k.disc(.150, tr(0, 0, .018) @ rot('x', 180), 'staves', 1, 14, n=6, tone='oak', q=.7)
        for z, tw in ((.05, 0), (.14, 4)):
            with k.at(tr(0, 0, z) @ rot('x', tw)): k.hoop(.165 + .028 * math.sin(math.pi * z / .5) + .010, 0, .034, .006, 18, .003, rust=.65)
    for x, y, z, tx, ty in ((.17, .22, .02, 8, 4), (.30, -.20, .055, 62, 9)):
        a = np.linspace(0, 2 * math.pi, 15); r = .178 * (1 + .10 * np.cos(2 * a + x * 9))
        with k.at(tr(x, y, z + (.09 if tx > 40 else 0)) @ rot('x', tx) @ rot('y', ty)): k.bar(np.stack([r * np.cos(a), r * np.sin(a) * .93, a * 0], 1), .032, .006, 'iron', up=np.stack([np.cos(a), np.sin(a), a * 0], 1), closed=True, rust=.7)
    for x, y, a, t in ((.10, -.30, 24, 5), (-.10, .32, -12, -8), (.40, .06, 70, 3), (.33, .33, 118, 6)):
        z = np.linspace(-.25, .25, 5)
        with k.at(tr(x, y, .022) @ rot('z', a) @ rot('x', t)): k.bar(np.stack([z, z * 0, .028 * np.cos(np.pi * z / .5)], 1), .076, .018, 'wood', up=(0, 0, 1), tone='oak', low=4)
    for x, y, z in ((.20, .03, .03), (.27, -.05, .026), (.22, -.11, .028), (.29, .10, .024), (.38, -.03, .026), (.24, .0, .072), (.45, .14, .022), (.05, -.20, .025)): apple(k, x, y, z)


SX, SY, SZ = .46, .34, .33


def crate(k, lid=True):
    with k.share('crate'):
        t = .016; hs = SZ / 3
        for x in (-1, 1):
            for y in (-1, 1): k.board(SZ, .040, .034, frame((x * (SX / 2 - .036), y * (SY / 2 - .036), .004), (x * (SX / 2 - .036), y * (SY / 2 - .036), SZ), (x, 0, 0)), 'wood', lite=True, tone='dark')
        for s in (-1, 1):
            for i in range(3):
                z = hs * (i + .5) + .002; plank(k, SX, hs - .007, t, frame((-SX / 2, s * (SY / 2 - .008), z), (SX / 2, s * (SY / 2 - .008), z), (0, s, 0)), [.03, SX - .03], lite=True, tone='pale', weather=.45); plank(k, SY - .034, hs - .007, t, frame((s * (SX / 2 - .008), -SY / 2 + .017, z), (s * (SX / 2 - .008), SY / 2 - .017, z), (s, 0, 0)), [.03, SY - .064], lite=True, tone='pale', weather=.45)
            for x in (-SX / 2 + .032, SX / 2 - .032): k.board(SZ - .004, .048, .014, frame((x, s * (SY / 2 + .007), .002), (x, s * (SY / 2 + .007), SZ - .002), (0, s, 0)), 'wood', lite=True, tone='brown', nails=[(.048 + .014 + .024, .05 + .115 * q) for q in range(3)])
            k.board(.52, .044, .013, frame((-SX / 2 + .06, s * (SY / 2 + .0065), .03), (SX / 2 - .06, s * (SY / 2 + .0065), SZ - .03), (0, s, 0)), 'wood', lite=True, tone='brown', nails=[(.044 + .013 + .022, .03), (.044 + .013 + .022, .49)])
        for i in range(2): k.board(SX - .03, SY / 2 - .02, .012, frame((-SX / 2 + .015, (i - .5) * SY / 2, .010), (SX / 2 - .015, (i - .5) * SY / 2, .010)), 'wood', lite=True, tone='dark', q=.7)
        n = 4; w = SY / n
        if lid:  # last, so that an open crate takes the same islands
            for i in range(n): plank(k, SX + .012, w - .006, t, frame((-SX / 2 - .006, -SY / 2 + w * (i + .5), SZ + .009), (SX / 2 + .006, -SY / 2 + w * (i + .5), SZ + .009)), [.03, SX - .02], tone='pale', weather=.6)
            for x in (-.13, .13): k.board(SY - .02, .046, .014, frame((x, -SY / 2 + .01, SZ + .024), (x, SY / 2 - .01, SZ + .024)), 'wood', lite=True, tone='brown', nails=[(.046 + .014 + .023, .04), (.046 + .014 + .023, .28)])


def mound(w, d, h, seed, n=22, rough=.18, edge=.0, power=1.3):
    """A heap of loose stuff on a dense grid, sinking under the ground at its edge."""
    r = np.random.default_rng(seed); u, v = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, n)); q = np.sqrt(u ** 2 + v ** 2); m = np.clip(1 - q, 0, 1) ** power * h
    f = K.nz((u + seed) * 1.7, (v + seed) * 1.7, seed) - .5; g = K.nz(u * 4 + seed, v * 4, seed + 1) - .5; return np.stack([u * w / 2, v * d / 2, m * (1 + rough * f * 2) + g * .018 * (q < .95) - .012 * np.clip(q - .72, 0, 1) / .28 + edge], -1)


def straw_heap(k, w, d, h, seed, tufts=5, M=None):
    with k.at(np.eye(4) if M is None else M):
        k.surf(mound(w, d, h, seed), w, d, 'straw', 3, low=2, out=(0, 0, 1), mud=0, splash=0, moss=0, dust=.5)
        for i in range(tufts):
            a, r = k.rnd.uniform(0, 6.28), k.rnd.uniform(.15, .40) * min(w, d)
            with k.at(tr(r * math.cos(a), r * math.sin(a), h * .55 * (1 - 2 * r / min(w, d)) + .02) @ rot('z', math.degrees(a)) @ rot('x', float(k.rnd.uniform(30, 65)))), k.share(f'tuft{i % 2}'):
                u, v = np.meshgrid(np.linspace(-.11, .11, 3), np.linspace(-.06, .06, 2)); k.surf(np.stack([u, v, .02 * np.abs(u) / .11], -1), .22, .12, 'straw', 1, low=1, n=900, spread=.45, mud=0, splash=0, moss=0)


def crate_broken(k):
    """Stove in with an axe: the lid off, two sides down, straw and two jars."""
    t, hs = .016, SZ / 3
    with k.at(tr(-.06, .04, .0) @ rot('z', 14)):
        for x, y, h in ((-1, -1, SZ), (-1, 1, SZ), (1, 1, SZ), (1, -1, .17)): k.board(h, .040, .034, frame((x * (SX / 2 - .036), y * (SY / 2 - .036), .004), (x * (SX / 2 - .036), y * (SY / 2 - .036), h), (x, 0, 0)), 'wood', tone='dark', broken=(0, .05) if h < .3 else (0, 0), seg=1)
        for i in range(3):
            z = hs * (i + .5); plank(k, SX, hs - .007, t, frame((-SX / 2, SY / 2 - .008, z), (SX / 2, SY / 2 - .008, z), (0, 1, 0)), [.03, SX - .03], lite=True, tone='pale'); plank(k, SY - .034, hs - .007, t, frame((-SX / 2 + .008, -SY / 2 + .017, z), (-SX / 2 + .008, SY / 2 - .017, z), (-1, 0, 0)), [.03, SY - .06], lite=True, tone='pale')
        plank(k, SX, hs - .007, t, frame((-SX / 2, -SY / 2 + .008, hs / 2), (SX / 2, -SY / 2 + .008, hs / 2), (0, -1, 0)), [.03, SX - .03], tone='pale'); plank(k, .20, hs - .007, t, frame((-SX / 2, -SY / 2 + .008, hs * 1.5), (-SX / 2 + .20, -SY / 2 + .008, hs * 1.5), (0, -1, 0)), [.03], broken=(0, .09), tone='pale'); plank(k, .19, hs - .007, t, frame((SX / 2 - .008, SY / 2 - .19, hs / 2), (SX / 2 - .008, SY / 2 - .01, hs / 2), (1, 0, 0)), [.16], broken=(.08, 0), tone='pale')
        k.board(.52, .044, .013, frame((-SX / 2 + .06, SY / 2 + .0065, .03), (SX / 2 - .06, SY / 2 + .0065, SZ - .03), (0, 1, 0)), 'wood', lite=True, tone='brown')
        straw_heap(k, SX - .02, SY - .02, .13, 3, 3, tr(0, 0, .05))
    straw_heap(k, .56, .46, .075, 5, 5, tr(.20, -.20, 0))
    for x, y, z, a, e, ln, br in ((.28, -.12, .05, -28, 5, .40, (0, .08)), (.06, -.33, .020, 12, 0, .46, (0, 0)), (.38, .16, .018, 78, -3, .36, (.07, 0)), (-.33, -.22, .016, 52, 3, .30, (0, .10))): plank(k, ln, .098, t, tr(x, y, z) @ rot('z', a) @ rot('y', e) @ rot('x', e * 2), [.04, ln - .1], broken=br, tone='pale')
    for x, y, z, a, b in ((.13, -.14, .085, 80, 20), (.02, .03, .13, 25, -40)):
        with k.at(tr(x, y, z) @ rot('z', b) @ rot('x', a)): jar(k)


def jar(k):
    with k.share('jar'): k.lathe(bevel([(0, -.06), (.036, -.06), (.052, -.02), (.050, .02), (.026, .055), (.026, .072), (.034, .080), (.022, .080), (.018, .05), (0, .045)], .005), 'ceramic', 12, .01, glaze=(.06, .15, (.34, .37, .25)), mud=0, splash=0)


# ------------------------------------------------------------------ sacks, bales, cloth


def full_sack(k, w=.205, d=.155, h=.47, seed=1, neck=.80, **p):
    """A filled sack that has slumped on its seat: gathers run from the tied neck, sag folds over the belly, two ears at the hem."""
    nu, nv = 91, 97; v = np.linspace(0, 1, nv)[:, None]; th = np.linspace(0, 2 * math.pi, nu)[None]; c, s = np.cos(th), np.sin(th)
    r = np.interp(v, [0, .015, .05, .16, .32, .48, .62, .72, neck, neck + .05, .93, 1], [0, .84, 1.04, 1.17, 1.13, .98, .77, .52, .20, .19, .30, .40]); z = np.interp(v, [0, .015, .05, .16, .32, .48, .62, .72, neck, neck + .05, .93, 1], [0, .0, .02, .12, .33, .55, .73, .82, .885, .915, .96, 1.0]) * h
    up = np.clip((v - .22) / (neck - .22), 0, 1) * (v < neck + .03); n = lambda f, g, q: K.nz(th * f / (2 * math.pi) * 1., v * g, seed * 3.3 + q); wrap = lambda f, g, q: n(f, g, q) * (1 - th / (2 * math.pi)) + n(f, g, q + 50) * th / (2 * math.pi)
    lump = wrap(3, 2.2, 1) - .5; fold = 1 - np.abs(2 * wrap(9, 1.7, 2) - 1); sag = 1 - np.abs(2 * K.nz(th * .8 + v * 1.2, v * 7, seed + 9) - 1); sag = sag * np.sin(th / 2) ** .3
    g = 1 + .17 * lump - .34 * up ** 1.1 * (1 - fold) ** .8 - .085 * sag ** 4 * np.clip(1.2 - v * 1.6, 0, 1) * (v > .04) + .22 * np.clip((v - .90) / .1, 0, 1) * np.sin(th * 7 + 2 * lump); sq = lambda q, e: np.sign(q) * np.abs(q) ** e
    x, y = w * r * g * sq(c, .82), d * r * g * sq(s, .82); ear = np.exp(-((v - .05) / .05) ** 2) * np.abs(c) ** 22; x = x * (1 + .20 * ear); z = z + .02 * ear * (np.sign(c) > 0) + .05 * (v - .3) * c * (v > .3); lean = np.clip(v - .4, 0, 1) ** 1.5; x = x + .13 * lean; y = y - .05 * lean
    P = np.stack(np.broadcast_arrays(x, y, np.maximum(z, 0) + .012 * lump * (v < .6)), -1).copy(); P[..., 2] = np.maximum(P[..., 2], .001); P[:, -1] = P[:, 0]; k.surf(P, 2 * math.pi * .175, .66, 'canvas', 6, **p); return P


def sack(k):
    with k.share('sack'):
        P = full_sack(k, col=(.60, .495, .345), stain=.6, seams_v=(.03,), seams_u=(.012,), patches=[(.78, .22, .11, .10, .2, (.50, .42, .32))], mud=.03, splash=.22)
        ring = P[int(.825 * 96)]; c = ring.mean(0); r = float(np.linalg.norm(ring - c, axis=1).mean()); n = np.cross(ring[5] - c, ring[25] - c); n = n if n[2] > 0 else -n
        with k.at(facing(c, n)):
            a = np.linspace(0, 4.3 * math.pi, 23); q = r * 1.10; k.tube(np.stack([q * np.cos(a), q * np.sin(a), .016 * a / math.pi / 4.3 - .008], 1), .0085, 'rope', 6, (0, 0)); k.tube(bez((q, 0, 0), (q + .025, .01, .004), (q + .045, .02, -.03), (q + .055, .02, -.10), n=3), .007, 'rope', 5, (0, 1), low=3)


def sack_open(k):
    """On its side, half empty: the seam end flat, the belly still full, the mouth slack over the grain that ran out."""
    with k.share('sack_open'), k.at(tr(0, .02, 0)):
        nu, nv = 97, 91; v = np.linspace(0, 1, nv)[:, None]; th = np.linspace(0, 2 * math.pi, nu)[None]; c, s = np.cos(th), -np.sin(th); f = lambda *q: np.interp(v, [0, .05, .16, .34, .52, .68, .82, .92, 1], q); a, b = f(.150, .172, .196, .202, .190, .170, .148, .140, .165), f(.003, .034, .078, .106, .100, .070, .046, .050, .066)
        w = lambda g, q, e: K.nz(th * g / 6.2832, v * q, e) * (1 - th / 6.2832) + K.nz(th * g / 6.2832 + 7, v * q, e) * th / 6.2832; lump, fold, sag = w(3, 2.6, 4) - .5, 1 - np.abs(2 * w(10, 1.6, 9) - 1), 1 - np.abs(2 * w(2.4, 8, 15) - 1); slack = np.clip((v - .45) / .4, 0, 1); pinch = np.exp(-((v - .03) / .10) ** 2)
        g = 1 + .20 * lump - .34 * slack * (1 - fold) ** .8 - .10 * sag ** 3 * (1 - slack) - .16 * pinch * (1 - w(13, 1, 30)); g[:, -1] = g[:, 0]; top = np.maximum(s, 0) ** .8 - np.maximum(-s, 0) ** .45
        P = np.stack([a * np.sign(c) * np.abs(c) ** .8 * (1 + .5 * (g - 1)) + .05 * v ** 2, (v - .55) * .66 + .035 * slack * np.sin(th * 3 + 1) * v ** 3 - .015 * c * (v < .2), np.maximum(b * (1 + top * np.where(s > 0, g, 1)), .002) + .014 * np.maximum(s, 0) * slack * np.sin(th * 5)], -1); P[:, -1] = P[:, 0]
        k.surf(P, 2 * math.pi * .15, .70, 'canvas', 6, col=(.62, .515, .36), stain=.7, hem='t', seams_v=(.03,), mud=.03, splash=.16, blood=[(.70, .26, .05)], patches=[(.66, .36, .10, .12, -.15, (.52, .44, .33))])
        with k.at(tr(.045, .30, 0)): k.surf(mound(.46, .46, .088, 12, 31, .22, power=.95), .46, .46, 'grain', 3, out=(0, 0, 1), mud=.004, splash=.02, moss=0)


def bale(k):
    """Cloth goods in sacking, corded twice across and once along; the cord bites into the bulge."""
    with k.share('bale'):
        A, B, C = .27, .17, .145; nu, nv = 73, 73; t = np.linspace(-1, 1, nv); th = np.linspace(0, 2 * math.pi, nu); ex = np.sign(t) * np.abs(t) ** .8; s = np.clip(1 - np.abs(ex) ** 7, 0, 1) ** (1 / 3.2); c, d = np.cos(th), np.sin(th); sq = lambda q: np.sign(q) * np.abs(q) ** .55
        y, z = B * s[:, None] * sq(c)[None], C * s[:, None] * sq(d)[None]; x = np.broadcast_to(A * ex[:, None], y.shape).copy()
        bite = sum(np.exp(-((x - q) / .020) ** 2) for q in (-.12, .12)); along = np.exp(-(y / .020) ** 2); swell = K.nz(x * 5, th[None] * .8, 3) - .5; wr = np.abs(2 * K.nz(x * 5 + 4, th[None] * 3.2, 8) - 1); near = np.exp(-(np.minimum(np.abs(x - .12), np.abs(x + .12)) / .05) ** 2); g = 1 - .085 * bite - .05 * along + .07 * swell - .030 * (1 - wr) ** 3 * (.4 + near) ; g = np.where(s[:, None] < 1e-3, 1, g); g[:, -1] = g[:, 0]
        P = np.stack([x * (1 + .03 * swell), y * g, C * .97 + z * g], -1); P[..., 2] = np.maximum(P[..., 2], .004); P[:, -1] = P[:, 0]; k.surf(P, 2 * (A + B) * .72 + .30, 2 * A + .26, 'canvas', 6, col=(.58, .49, .36), stain=.8, seams_v=(.13, .67), mud=.03, second=None)
        for q in (-.12, .12):
            a = np.linspace(0, 2 * math.pi, 17); y, z = (B - .010) * sq(np.cos(a)) , (C - .010) * sq(np.sin(a)); k.tube(np.stack([a * 0 + q, y, C * .97 + z], 1), .0095, 'rope', 5, closed=True)
        a = np.linspace(-.12, math.pi + .12, 15); k.tube(np.stack([(A + .004) * sq(np.cos(a)), a * 0, C * .97 + (C - .003) * sq(np.sin(a))], 1), .0095, 'rope', 5, (0, 0)); k.tube(bez((-.12, 0, .285), (-.09, .02, .30), (-.06, .05, .292), (-.05, .10, .28), n=3), .008, 'rope', 5, (0, 1), low=3)


def chest_saradyn(k):
    """Iron-bound chest of the order, a bronze plate with the emblem on its front."""
    with k.share('chest'):
        X, Y, H = .50, .33, .23
        with k.at(tr(0, 0, .018)):
            for i in range(2):
                z = H / 2 * (i + .5)
                for s in (-1, 1): plank(k, X, H / 2 - .003, .020, frame((-X / 2, s * (Y / 2 - .01), z), (X / 2, s * (Y / 2 - .01), z), (0, s, 0)), [], tone='red', weather=.15, lite=True); plank(k, Y - .04, H / 2 - .003, .020, frame((s * (X / 2 - .01), -Y / 2 + .02, z), (s * (X / 2 - .01), Y / 2 - .02, z), (s, 0, 0)), [], tone='red', weather=.15, lite=True)
            R = Y / 2 + .004; n = 7
            for i in range(n):  # coopered lid
                a = math.pi * (i + .5) / n; c = np.array([0, R * math.cos(a), H + .008 + .78 * R * math.sin(a)]); w = math.pi * R / n * .93 * (1 if 1 < i < n - 2 else .92); k.board(X + .012, w, .020, frame(c - [X / 2 + .006, 0, 0], c + [X / 2 + .006, 0, 0], (0, math.cos(a), .9 * math.sin(a))), 'wood', tone='red', weather=.2, seg=1)
            for s in (-1, 1):
                a = np.linspace(0, math.pi, 9); q = np.stack([a * 0 + s * (X / 2 - .006), (R - .012) * np.cos(a), H + .006 + (.78 * R - .010) * np.sin(a)], 1); k.patch(np.stack([q, q * [1, 0, 0] + [0, 0, H + .004]]), np.stack([np.stack([q[:, 2] - H, q[:, 1] + R], 1), np.stack([q[:, 2] * 0, q[:, 1] * 0 + R], 1)]), k.isl('wood', .80 * R, 2 * R, tone='red', weather=.2), out=(s, 0, 0), flat=True)
            for x in (-.20, 0., .20):
                a = np.linspace(-.02, math.pi + .02, 11); p = np.stack([a * 0 + x, (R + .013) * np.cos(a), H + .008 + (.78 * R + .013) * np.sin(a)], 1); k.bar(p, .034, .006, 'iron', up=np.stack([a * 0, np.cos(a), np.sin(a)], 1), rust=.35, low=2)
                for s in (-1, 1): k.bar([(x, s * (Y / 2 + .003), .0), (x, s * (Y / 2 + .003), H - .004)], .034, .006, 'iron', up=(0, s, 0), rust=.4, nails=[(.034 + .006 + .017, .03, .008), (.034 + .006 + .017, .19, .008)], low=1)
                for b in (.5, 1.57, 2.64): k.stud((x, (R + .017) * math.cos(b), H + .008 + (.78 * R + .017) * math.sin(b)), (0, math.cos(b), math.sin(b)), .009)
            for sx in (-1, 1):
                for sy in (-1, 1):
                    for z in (.016, H - .016): k.bar([(sx * (X / 2 - .07), sy * (Y / 2 + .004), z), (sx * (X / 2 - .003), sy * (Y / 2 + .004), z), (sx * (X / 2 + .004), sy * (Y / 2 - .003), z), (sx * (X / 2 + .004), sy * (Y / 2 - .07), z)], .030, .006, 'iron', up=[(0, sy, 0), (sx * .4, sy, 0), (sx, sy * .4, 0), (sx, 0, 0)], rust=.4, low=1)
            for s in (-1, 1):  # drop handles
                k.tube(bez((s * (X / 2 + .010), -.05, .155), (s * (X / 2 + .024), -.045, .105), (s * (X / 2 + .024), .045, .105), (s * (X / 2 + .010), .05, .155), n=3), .007, 'iron', 6, (1, 1), rust=.3); [k.board(.034, .026, .008, frame((s * (X / 2 + .004), y - .017, .158), (s * (X / 2 + .004), y + .017, .158), (s, 0, 0)), 'iron', lite=True) for y in (-.05, .05)]
            with k.at(tr(.10, -Y / 2 - .006, .118) @ rot('x', 90)): k.disc(.078, kind='carved', rings=2, sides=20, dish=lambda q: .006 * (1 - q ** 6), plate=True, emblem=(.078, .078, .068, None, 0), q=2.0, mud=0, splash=.05, dust=.12)
            with k.at(tr(-.10, -Y / 2 - .006, .165) @ rot('x', 90)): k.bar([(0, -.045, 0), (0, .045, 0)], .076, .012, 'iron', up=(0, 0, 1), rust=.2, low=1)
            k.bar([(-.10, -Y / 2 - .017, H + .055), (-.10, -Y / 2 - .019, H - .01), (-.10, -Y / 2 - .017, H - .075)], .030, .007, 'iron', up=(0, -1, 0), rust=.25, low=1)
        for sx in (-1, 1):
            for sy in (-1, 1): k.board(.05, .05, .020, tr(sx * (X / 2 - .03), sy * (Y / 2 - .03), .010), 'wood', tone='dark', lite=True)


def rope_coil(k):
    with k.share('rope_coil'):
        a = np.linspace(0, 2 * math.pi * 5.2, 66); r = .125 + .022 * np.sin(a * .37 + 1) + .010 * np.sin(a * 2.3); lay = a / (2 * math.pi); z = .016 + np.interp(lay, [0, 1.9, 2.4, 3.9, 4.3, 5.2], [0, .003, .024, .027, .050, .055]) + .004 * np.sin(a * 3.1); r = r + np.interp(lay, [0, 2, 2.4, 4, 4.4, 5.2], [.018, -.012, .010, -.010, .008, .0])
        k.tube(np.stack([r * np.cos(a), r * np.sin(a) * .92, z], 1), .0145, 'rope', 6, (1, 0), low=2); k.tube(bez((.115, .02, .072), (.05, .07, .078), (-.06, .06, .080), (-.16, .02, .066), (-.21, -.06, .016), (-.15, -.17, .013), (-.02, -.21, .013), (.10, -.24, .013), n=4), .0145, 'rope', 6, (0, 1), low=2)


def sheet_start(w, h, nu, nv, z, amp, seed, turn=0.):
    r = np.random.default_rng(seed); u, v = np.meshgrid(np.linspace(-w / 2, w / 2, nu), np.linspace(-h / 2, h / 2, nv)); q = z + sum(amp * r.uniform(.4, 1) * np.sin(u * r.uniform(-14, 14) + v * r.uniform(-14, 14) + r.uniform(0, 6)) for _ in range(6)); a, b = math.cos(turn), math.sin(turn); return np.stack([u * a - v * b, u * b + v * a, q], -1)


def gather(name, w, h, nu, nv, kx, ky, seed, mounds=(), gap=.007, every=9, fold=False):
    """Cloth dropped in a heap: hands draw its border and a few inner points together, and the slack buckles into folds that stay."""
    P = sheet_start(w, h, nu, nv, .028, .005, seed); r = np.random.default_rng(seed); pins = np.zeros((nv, nu), bool); pins[[0, -1], ::every] = True; pins[::every, [0, -1]] = True; pins[r.integers(8, nv - 8, 5), r.integers(8, nu - 8, 5)] = True; P[..., 1], P[..., 2] = (h / 4 - np.abs(P[..., 1]), P[..., 2] + .040 * (P[..., 1] > 0)) if fold else (P[..., 1], P[..., 2]); X = P[pins]; T = X * [kx, ky, 0] + r.normal(0, .022, X.shape) * [1, 1, 0]; T[:, 2] = np.abs(r.normal(0, .012, len(X))) + max([0.] + [float(q[..., 2].max()) * .3 for q in mounds])
    K.sim(name, P, pins, None, 1.1, (w, h), bend=.22, self_col=True, mounds=mounds, gap=gap, grip=.8, drive=lambda t, a: (a + (T - X) * (t * t * (3 - 2 * t))).astype(np.float32))


def lump(x, y, r, h, n=9): m = mound(2 * r, 2 * r, h, int(100 * abs(x) + 7), n, .1, power=.6); m[..., 0] += x; m[..., 1] += y; return m


def sim_rag(): gather('canvas_rag', .95, .85, 65, 58, .66, .80, 5, [lump(-.12, .06, .22, .10), lump(.20, -.10, .13, .05)])


def canvas_rag(k):
    k.surf(solved('canvas_rag'), .95, .85, 'canvas', 2, out=(0, 0, 1), col=PALE, seams_u=(.42,), hem='l', fray='rtb', bite=.10, holes=[(.62, .5, .04, 1.6)], stain=.8, blood=[(.66, .28, .10)], mud=.008, splash=.07, dust=.4)


def buckle(k, p, n, a=0):
    with k.at(facing(p, n) @ rot('z', a)), k.share('buckle'):
        k.tube([(-.017, -.013, 0), (.017, -.013, 0), (.017, .013, 0), (-.017, .013, 0), (-.017, -.013, 0)], .0032, 'brass', 5, closed=True, low=1); k.tube([(-.017, 0, .001), (.016, 0, .004)], .0024, 'brass', 4, (0, 0), low=1)


def harness(k):
    """An ox yoke with its bows, hames, traces and a chain, left where the beasts were cut loose."""
    with k.at(tr(0, .0, .045) @ rot('z', 9) @ rot('x', 80)):
        x = np.linspace(-.46, .46, 15); z = .055 * np.cos(x / .46 * math.pi * 1.5) ** 2 * np.sign(1) - .02; T = .062 + .020 * np.cos(x / .46 * math.pi * 1.5) ** 2; k.bar(np.stack([x, x * 0, z], 1), .072 + .012 * np.cos(x * 9), T, 'wood', up=(0, 0, 1), tone='oak', weather=.35, noise=.02, knots=.6, b=.016)
        for s in (-1, 1):
            c = s * .245; a = np.linspace(math.pi, 2 * math.pi, 9); p = np.vstack([[(c - .085, 0, .09)], np.stack([c + .085 * np.cos(a), a * 0, -.16 + .10 * np.sin(a)], 1), [(c + .085, 0, .09)]]); k.tube(p @ np.array([[1, 0, 0], [0, 1, 0], [0, .25, 1]]).T, .0125, 'pole', 6, (1, 1), tone='pale', low=2)
        k.lathe([(.030, -.006), (.038, 0), (.030, .006), (.024, 0), (.030, -.006)], 'iron', 12, M=tr(0, -.045, -.045) @ rot('x', 78)); k.bar([(0, -.042, .052), (0, -.046, .0), (0, -.044, -.04)], .032, .008, 'iron', up=(0, -1, 0), low=1)
    st = dict(photo='acg-leather030', col=(.30, .195, .13), strap=1, mud=.012)
    for w, p in ((.034, [(-.30, .02, .03), (-.34, -.12, .012), (-.20, -.24, .010), (-.02, -.20, .022), (.10, -.28, .010), (.30, -.24, .010)]), (.034, [(.26, .04, .03), (.38, -.06, .012), (.33, -.19, .026), (.14, -.16, .012), (-.06, -.29, .010), (-.28, -.33, .012), (-.42, -.26, .010)]), (.026, [(.02, .10, .05), (.08, -.04, .03), (.02, -.12, .012), (-.12, -.10, .010), (-.22, -.02, .012)])):
        q = bez(*p, n=4); q[:, 2] += .004 * np.sin(np.arange(len(q)) * 1.1) ** 2; k.bar(q, w, .0065, 'leather', up=np.stack([.35 * np.sin(np.arange(len(q)) * .6), .3 * np.cos(np.arange(len(q)) * .5), np.ones(len(q))], 1), low=3, b=.0018, lace=[(w + .0065 + .005, None), (2 * w + .0015, None)], **st); buckle(k, q[len(q) // 3] + [0, 0, .008], (0, 0, 1), 40)
    a = np.linspace(0, 1, 9)[:, None]; c = bez((.02, .02, .02), (.12, -.06, .012), (.26, -.10, .012), (.40, -.18, .012), n=4)
    for i in range(len(c)):
        d = c[min(i + 1, len(c) - 1)] - c[max(i - 1, 0)]
        with k.at(frame(c[i], c[i] + d) @ tr(-np.linalg.norm(d) / 2) @ rot('x', 90 * (i % 2) + 20)), k.share('link'): k.tube([(-.017, .009, 0), (.017, .009, 0), (.022, 0, 0), (.017, -.009, 0), (-.017, -.009, 0), (-.022, 0, 0), (-.017, .009, 0)], .0042, 'iron', 4, closed=True, low=2, rust=.6)


# ------------------------------------------------------------------ weapons


def arrow(k, p, d, depth=.03, ln=.56):
    """Stuck at p, its shaft along d; the head is buried."""
    p, d = np.asarray(p, float), unit(d)
    with k.at(frame(p - d * depth, p + d * ln, (0, 0, 1) if abs(d[2]) < .95 else (0, 1, 0)) @ tr(-(ln + depth) / 2)), k.share('arrow'):
        q = ln + depth; k.tube([(.0, 0, 0), (q * .5, 0, .0012), (q, 0, 0)], .0066, 'pole', 5, (0, 1), tone='pale', weather=.2, knots=0, low=1, mud=0, splash=0, dust=0, q=1.3); k.tube([(-.004, 0, 0), (.05, 0, 0)], [.0045, .0095], 'iron', 5, (0, 0), low=1, mud=0, splash=0, dust=0)
        for i in range(3):
            with k.at(rot('x', 120 * i + 30)): x, z = np.meshgrid([.40, .425, .50, .545], [.004, .030]); x = x + (z > .01) * .012; z = np.where((z > .01) & ((x < .42) | (x > .55)), .016, z); k.surf(np.stack([x[::-1].T, x[::-1].T * 0, z[::-1].T], -1), .032, .145, 'feather', 1, low=1, mud=0, splash=0, dust=0, moss=0, q=1.2, col=(.60, .56, .50) if i else (.52, .20, .13))
        k.tube([(.395, 0, 0), (.41, 0, 0)], .0082, 'rope', 5, (0, 0), low=1, col=(.45, .16, .11), mud=0, splash=0, dust=0)


def arrows_volley(k):
    for x, y, a, b in ((-.05, .03, 20, 18), (.17, .13, 28, 26), (-.21, .15, 12, 14), (.10, -.17, 35, 22), (-.17, -.19, 5, 31), (.27, -.05, 24, 12)): arrow(k, (x, y, 0), (math.sin(math.radians(b)) * math.cos(math.radians(a)), math.sin(math.radians(b)) * math.sin(math.radians(a)), math.cos(math.radians(b))), .05 + .02 * abs(x))
    with k.at(tr(-.02, .30, .012) @ rot('z', 200)): arrow(k, (.25, 0, 0), (-1, .05, .02), .0)


RED, OCHRE = (.39, .125, .09), (.74, .625, .42)


def shield_round(k):
    """The escort's shield: limed boards, a red cross band, the emblem, iron boss and a rawhide rim."""
    R = .29
    with k.at(tr(0, 0, .055) @ rot('x', 9) @ rot('y', -5)):
        dome = lambda q: .030 * (1 - q ** 2); p = dict(n=6, tone='oak', weather=.3, paint=(OCHRE, RED), half=lambda u, v: np.floor((u - R) / .29 + 10) + np.floor((v - R) / .29 + 10), emblem=None, wear=.10)
        k.disc(R, None, 'painted', 4, 26, dome, seams=6, **p); k.disc(R, rot('x', 180) @ tr(0, 0, .012), 'staves', 3, 26, lambda q: -.030 * (1 - q ** 2), n=6, tone='oak', weather=.2, q=.7)
        a = np.linspace(0, 2 * math.pi, 27); k.bar(np.stack([R * np.cos(a), R * np.sin(a), a * 0 - .005], 1), .030, .020, 'leather', up=np.stack([np.cos(a), np.sin(a), a * 0], 1), closed=True, col=(.34, .25, .17), b=.006, lace=[(.030 + .020 + .008, None)])
        k.lathe([(.098, .024), (.100, .029), (.072, .033), (.066, .040), (.056, .068), (.034, .088), (0, .095)], 'steel', 16, .006, rust=.35)
        for i in range(8): b = i * math.pi / 4; k.stud((.086 * math.cos(b), .086 * math.sin(b), .030), (0, 0, 1), .010)
        for i in range(12): b = i * math.pi / 6 + .2; k.stud(((R - .025) * math.cos(b), (R - .025) * math.sin(b), .008), (0, 0, 1), .008)


def shield_broken(k):
    """The same shield split by an axe: three boards whole, two snapped, the rim hanging."""
    R = .29; w = R * 2 / 6; half = lambda x, y: np.floor(x / .29 + 10) + np.floor(y / .29 + 10)
    with k.at(tr(-.03, .01, .045) @ rot('x', -8) @ rot('y', 6)):
        for i in range(6):
            x = -R + w * (i + .5); c = math.sqrt(max(.02, R * R - (abs(x) - w * .1) ** 2)); a, b, br = [(-c, c, (0, 0)), (-c, c, (0, 0)), (-c, c, (0, 0)), (-c, .03, (0, .10)), (.10, c, (.09, 0)), (-c * .9, -.02, (0, .08))][i]; m = (a + b) / 2; X0 = x; trim = lambda y, X=x, m=m: (-np.sqrt(np.clip(R * R - (X - y) ** 2, .0004, 1)) - m, np.sqrt(np.clip(R * R - (X - y) ** 2, .0004, 1)) - m); x += .018 * max(0, i - 2)
            k.board(b - a, w - .004, .013, frame((x, a, .03 * (1 - (x / R) ** 2)), (x, b, .03 * (1 - (x / R) ** 2))), 'painted', broken=br, tone='oak', weather=.3, paint=(OCHRE, RED), half=lambda u, v, X=X0, A=a: half(X + (1.5 * w - u), A + v), wear=.16, seg=3, trim=trim)
        for a0, a1, lift in ((1.75, 4.75, 0), (4.95, 5.7, .06)): a = np.linspace(a0, a1, 14 if a1 - a0 > 1 else 6); k.bar(np.stack([(R + .004) * np.cos(a), (R + .004) * np.sin(a), lift * (a - a0) - .002], 1), .028, .018, 'leather', up=np.stack([np.cos(a), np.sin(a), a * 0], 1), col=(.34, .25, .17), b=.005)
        with k.at(tr(.03, -.015, -.004) @ rot('y', 7)): k.lathe([(.098, .024), (.100, .029), (.072, .033), (.066, .040), (.056, .068), (.034, .085), (0, .088)], 'steel', 14, .02, rust=.45)
    with k.at(tr(.27, .17, .014) @ rot('z', 38) @ rot('x', 12)): k.board(.24, w - .004, .013, None, 'painted', broken=(.09, .02), tone='oak', paint=(RED, RED), wear=.2)
    with k.at(tr(.23, -.24, .010) @ rot('z', -25)): k.board(.15, .05, .012, None, 'painted', broken=(.05, .05), tone='oak', paint=(OCHRE, OCHRE), wear=.2)


def spear_broken(k):
    with k.at(tr(.0, .04, .020) @ rot('z', 6)):
        k.tube([(-.62, 0, 0), (-.30, .004, .003), (-.03, 0, .0)], [.0135, .0145, .0145], 'pole', 8, (1, 0), tone='pale', weather=.35, knots=.2); k.board(.16, .026, .022, frame((-.05, 0, 0), (.11, .004, .004)), 'wood', broken=(0, .11), tone='pale')
    with k.at(tr(.14, -.10, .021) @ rot('z', -17) @ rot('y', 1)):
        k.board(.15, .026, .022, frame((-.12, 0, 0), (.03, 0, 0)), 'wood', broken=(.10, 0), tone='pale'); k.tube([(.02, 0, 0), (.17, .002, .001), (.33, 0, 0)], .0142, 'pole', 8, (0, 0), tone='pale', weather=.35); k.tube([(.30, 0, 0), (.35, 0, 0), (.42, 0, 0)], [.0185, .0175, .010], 'steel', 8, (0, 0), rust=.4)
        k.blade([(.395, .010, .008), (.43, .024, .0075), (.47, .034, .007), (.53, .027, .006), (.60, .013, .004), (.645, .0015, .001)], 'steel', rust=.3, blood=1, mud=.0, splash=.1); k.tube(np.array([(.27 + .006 * i, .0158 * math.cos(i * 1.6), .0158 * math.sin(i * 1.6)) for i in range(9)]), .0035, 'leather', 4, (0, 0), low=1, strap=1)


def sword_dropped(k):
    with k.at(tr(-.02, 0, .017) @ rot('z', -8) @ rot('x', 7)):
        k.blade([(-.36, .0015, .001), (-.335, .010, .003), (-.28, .0165, .0042), (-.10, .0205, .0052), (.10, .0235, .0060), (.20, .0245, .0064)][::1], 'steel', rust=.22, mud=0, splash=.08, dust=.2)
        k.bar(bez((.205, -.098, -.012), (.207, -.05, 0), (.207, .05, 0), (.205, .098, .010), n=3), .024, .018, 'steel', up=(0, 0, 1), rust=.3, b=.005); k.tube([(.215, 0, 0), (.27, 0, 0), (.34, 0, 0)], [.0145, .0165, .0130], 'leather', 8, (0, 0), .8, strap=1, col=(.25, .155, .11), lace=())
        k.tube(np.array([(.222 + .0082 * i, .0165 * math.cos(i * 1.9), .0135 * math.sin(i * 1.9)) for i in range(15)]), .0022, 'brass', 3, (0, 0), low=2); k.lathe([(0, -.012), (.018, -.012), (.0265, -.004), (.0265, .004), (.018, .012), (0, .012)], 'steel', 12, M=tr(.368, 0, 0) @ rot('x', 4), rust=.25)


def lantern_iron(k):
    """Riveted sheet and horn panes; bail handle fallen to one side."""
    with k.at(rot('z', 18)):
        s = .066; k.lathe(bevel([(0, 0), (.088, 0), (.092, .010), (.084, .026), (.070, .030), (0, .030)], .003), 'iron', 8, rust=.45); H = .205
        for i in range(4):
            a = math.radians(45 + 90 * i); k.tube([(s * 1.22 * math.cos(a), s * 1.22 * math.sin(a), .024), (s * 1.22 * math.cos(a), s * 1.22 * math.sin(a), H)], .0062, 'iron', 6, (0, 0), low=1, rust=.4)
            with k.at(rot('z', 90 * i) @ tr(0, -s * .86, .115) @ rot('x', 90)):
                u, v = np.meshgrid([-s * .80, 0, s * .80], [-.088, .088]); k.surf(np.stack([u, v, .003 * (np.abs(u) < .01)], -1), s * 1.6, .176, 'horn', 1, low=1, out=(0, 0, 1), mud=0, splash=.1); [k.bar([(-s * .86, z, .004), (s * .86, z, .004)], .010, .005, 'iron', up=(0, 0, 1), low=1) for z in (-.030, .030)]
        k.lathe(bevel([(.055, H - .004), (.098, H - .002), (.100, H + .006), (.062, H + .050), (.030, H + .074), (.030, H + .090), (.036, H + .094), (.022, H + .108), (0, H + .112)], .003), 'iron', 8, rust=.55)
        a = np.linspace(0, math.pi, 11); k.tube(np.stack([.099 * np.cos(a), -.105 * np.sin(a) * .85, H + .004 + .105 * np.sin(a) * .62], 1), .0045, 'iron', 6, (1, 1), rust=.3); k.lathe([(0, .030), (.018, .030), (.019, .092), (.015, .098), (0, .094)], 'wax', 8, mud=0, splash=0, low=1)
        for i in range(8): b = math.radians(22 + 45 * i); k.stud((.088 * math.cos(b), .088 * math.sin(b), H + .016), (math.cos(b), math.sin(b), .9), .006)


def planks_scatter(k):
    for x, y, z, a, e, ln, w, br, t in ((-.12, .16, .014, 14, 0, .72, .13, (0, .13), 'grey'), (.14, -.05, .030, -34, 2.2, .66, .12, (.10, 0), 'oak'), (-.24, -.16, .016, 63, 0, .44, .14, (.08, .07), 'grey'), (.26, .26, .012, -8, 0, .36, .11, (0, .12), 'brown'), (.05, -.32, .013, 8, 0, .50, .10, (.07, .06), 'oak'), (-.36, .30, .011, -50, 0, .24, .09, (.06, .06), 'brown'), (.36, -.24, .010, 95, 0, .18, .05, (.05, .05), 'pale')):
        plank(k, ln, w, .023, tr(x, y, z) @ rot('z', a) @ rot('y', e) @ rot('x', float(k.rnd.normal(0, 4))), [.05, ln - .16], broken=br, tone=t, weather=.8, jit=1.4, axe=[(w + .023 + w / 2, ln * .5, .10, .6)] if ln > .6 else ())


BANNER = tr(-.12, .16, 0) @ rot('y', 9) @ rot('x', 12)


def banner_start():
    nu, nv = 61, 91; u, v = np.meshgrid(np.linspace(-.27, .27, nu), np.linspace(0, .82, nv)); return np.stack([u, -.020 + .012 * np.sin(u * 30) * (1 - v / .82), .50 + v], -1)


def sim_banner():
    P = banner_start(); nv, nu = P.shape[:2]; pins = np.zeros((nv, nu), bool); pins[-2:, :38] = True; pins[-1, 38:44:3] = True; k = K.Solids()  # one corner has come off the crossbar
    with k.at(BANNER): banner_wood(k)
    K.sim('banner', apply(BANNER, P.reshape(-1, 3)).reshape(P.shape), pins, k, 1.8, bend=.05, slack=.03)


def banner_wood(k):
    k.tube([(0, .012, -.06), (.004, .012, .5), (0, .012, 1.0), (.003, .012, 1.40)], [.021, .020, .018, .016], 'pole', 8, (1, 1), tone='brown', noise=.02, knots=.3); k.tube([(-.32, -.012, 1.325), (0, -.013, 1.33), (.30, -.012, 1.322)], .0125, 'pole', 6, (1, 1), tone='brown', noise=.03)


def banner_torn(k):
    with k.at(BANNER):
        banner_wood(k); a = np.linspace(0, 6 * math.pi, 25); k.tube(np.stack([.028 * np.cos(a) * 1.1, .002 + .026 * np.sin(a), 1.31 + .030 * a / 6 / math.pi + .012 * np.sin(a * .5)], 1), .0055, 'rope', 5, (0, 0)); k.blade([(1.39, .016, .010), (1.42, .030, .008), (1.47, .020, .006), (1.52, .0015, .001)], 'brass', rot('y', -90)); k.lathe([(.014, 1.36), (.022, 1.365), (.022, 1.395), (.012, 1.40)], 'brass', 8)
    k.surf(solved('banner', apply(BANNER, banner_start().reshape(-1, 3)).reshape(91, 61, 3)), .54, .82, 'canvas', 3, out=(0, -1, 0), col=(.46, .125, .095), flame=(.86, .60, .17), emblem=(.27, .47, .205, (.80, .70, .47), 0), hem='lrt', fray='b', bite=.13, holes=[(.42, .20, .035, 2.2), (.12, .26, .022, 1.4)], stain=.45, blood=[(.12, .12, .07)], mud=0, splash=.45, dust=.4, moss=0)


# ------------------------------------------------------------------ what the raiders take


def at(k, x, y, z=0., a=0., *more): return k.at(tr(x, y, z) @ rot('z', a), *more)


def goods_a(k):
    with at(k, -.20, .17, 0, 6): crate(k)
    with at(k, .27, .20, 0, -80): crate(k)
    with at(k, -.12, .16, SZ + .032, 22, sc(.90)): crate(k)
    with at(k, -.16, -.20, 0, 12): bale(k)
    with at(k, .24, -.24, 0, 35): sack(k)
    with at(k, .27, .20, SZ + .03, 40): rope_coil(k)


def goods_a_looted(k):
    with at(k, -.20, .17, 0, 6): crate(k, False); straw_heap(k, SX - .05, SY - .05, .06, 21, 2, tr(0, 0, .05))
    with at(k, .30, .20, SY / 2, -58, rot('x', 90)): crate(k, False)
    straw_heap(k, .52, .44, .06, 22, 4, tr(.22, -.10, 0))
    with at(k, -.18, -.23, 0, 24): empty_sack(k)
    for i, (x, y, a) in enumerate(((.02, -.36, 14), (.36, -.30, -40), (-.40, -.06, 80), (.05, -.06, -12))):
        with at(k, x, y, .015 + .012 * (i == 3), a): lid_plank(k, i)


def lid_plank(k, i):
    with k.share(f'lidplank{i}'): plank(k, SX + .012, .079, .016, None, [.03, SX - .02], broken=(0, .09) if i % 2 else (0, 0), tone='pale', weather=.6)


def goods_b(k):
    with at(k, -.23, .20, 0, 30): barrel(k)
    with at(k, .17, .25, 0, 100): barrel(k)
    with at(k, -.02, -.10, 0, 200, sc(.80)): barrel(k)
    with at(k, .27, -.18, 0, 15): sack(k)
    with at(k, -.29, -.22, 0, -30): sack(k)
    with at(k, .02, -.36, .145, 10, rot('x', 90), tr(0, 0, -.13), sc(.55)): barrel(k)


def goods_b_looted(k):
    with at(k, .15, .17, 0, 62, sc(.80)): barrel_broken(k)
    with at(k, -.31, .22, 0, 40, rot('x', 3)): barrel_open(k)
    with at(k, .16, -.29, 0, -80, sc(.70)): sack_open(k)
    with at(k, -.29, -.22, 0, 110): empty_sack(k)


def barrel_open(k):
    """The head stove in: the wall, its hoops, dregs at the bottom."""
    with k.share('barrel_open'):
        p = barrel_profile(); k.lathe(np.vstack([[(.150, 0)], p, [(.150, .50)], (p - [.017, 0])[::-1][:-1], [(0, .06)]]), 'staves', 18, .004, n=16, tone='oak', weather=.5)
        for z in (.045, .135, .365, .455): k.hoop(.165 + .028 * math.sin(math.pi * z / .50) + .001, z, .034, .006, 18, .004 if z < .25 else -.004, rust=.6)
    with k.at(tr(.23, -.12, .02) @ rot('y', 9)), k.share('barrel_head'):
        for i, (c, br) in enumerate(((.12, (0, 0)), (.14, (0, .06)), (.11, (.05, 0)))): k.board(2 * c, .046, .014, tr(0, (i - 1) * .056, 0) @ rot('z', 8 * i), 'wood', broken=br, tone='oak')


def sim_empty_sack(): gather('empty_sack', .40, .56, 41, 57, .74, .70, 9, [lump(.05, -.05, .11, .04)])


def empty_sack(k):
    with k.share('empty_sack'): k.surf(solved('empty_sack'), .40, .56, 'canvas', 4, out=(0, 0, 1), col=(.60, .495, .345), hem='lrb', fray='t', bite=.03, stain=.7, seams_u=(.2,), mud=.003, splash=.04, dust=.4)


def goods_c(k):
    with at(k, -.18, .18, 0, 4): chest_saradyn(k)
    with at(k, .27, .16, 0, 84): bale(k)
    with at(k, .26, .17, .275, 70): bale(k)
    with at(k, -.20, -.22, 0, -8): bale(k)
    with at(k, .16, -.24, 0, 60): sack(k)
    with at(k, -.16, .18, .375, 30, sc(.9)): rope_coil(k)
    with at(k, .40, -.26, 0, 20): lantern(k)


def lantern(k):
    with k.share('lantern'): lantern_iron(k)


def goods_c_looted(k):
    """The chest forced and empty, the bales cut open."""
    with at(k, -.18, .18, 0, 4): chest_open(k)
    with at(k, .26, .20, 0, 50): cut_bale(k)
    with at(k, -.10, -.26, 0, 160): spilt_cloth(k)
    with at(k, .34, -.24, .09, 70, rot('x', 84), tr(0, 0, -.10)): lantern(k)


def chest_open(k):
    X, Y, H = .50, .33, .23; i0 = dict(tone='red', weather=.15, lite=True)
    with k.at(tr(0, 0, .018)):
        for i in range(2):
            z = H / 2 * (i + .5)
            for s in (-1, 1): k.board(X, H / 2 - .003, .020, frame((-X / 2, s * (Y / 2 - .01), z), (X / 2, s * (Y / 2 - .01), z), (0, s, 0)), 'wood', **i0); k.board(Y - .04, H / 2 - .003, .020, frame((s * (X / 2 - .01), -Y / 2 + .02, z), (s * (X / 2 - .01), Y / 2 - .02, z), (s, 0, 0)), 'wood', **i0)
        k.board(X - .03, Y - .03, .014, tr(0, 0, .010), 'wood', tone='dark', lite=True)
        for x in (-.20, 0., .20):
            for s in (-1, 1): k.bar([(x, s * (Y / 2 + .003), .0), (x, s * (Y / 2 + .003), H - .004)], .034, .006, 'iron', up=(0, s, 0), rust=.4, low=1)
        with k.at(tr(.10, -Y / 2 - .006, .118) @ rot('x', 90)), k.share('emblem_plate'): k.disc(.078, kind='carved', rings=2, sides=20, dish=lambda q: .006 * (1 - q ** 6), plate=True, emblem=(.078, .078, .068, None, 0), q=2.0, mud=0, splash=.05, dust=.12)
        with k.at(tr(0, Y / 2, H) @ rot('x', -112) @ tr(0, -Y / 2, 0)):
            R = Y / 2 + .004; n = 7
            for i in range(n): a = math.pi * (i + .5) / n; c = np.array([0, R * math.cos(a), .78 * R * math.sin(a)]); k.board(X + .012, math.pi * R / n * .93, .018, frame(c - [X / 2 + .006, 0, 0], c + [X / 2 + .006, 0, 0], (0, math.cos(a), .9 * math.sin(a))), 'wood', **i0)
            for x in (-.20, .20): a = np.linspace(-.02, math.pi + .02, 9); k.bar(np.stack([a * 0 + x, (R + .012) * np.cos(a), (.78 * R + .012) * np.sin(a)], 1), .034, .006, 'iron', up=np.stack([a * 0, np.cos(a), np.sin(a)], 1), rust=.35)


def sim_spilt(): gather('spilt_cloth', .70, .50, 61, 45, .60, .78, 14, [lump(-.10, .0, .13, .05)])


def spilt_cloth(k): k.surf(solved('spilt_cloth'), .70, .50, 'wool', 4, out=(0, 0, 1), col=(.24, .27, .33), bands=[(.06, .018, (.62, .55, .42)), (.10, .008, (.62, .55, .42)), (.44, .018, (.62, .55, .42))], hem='lrtb', stain=.5, mud=.003, splash=.04, dust=.25)


def cut_bale(k):
    """The sacking slit along the top and folded back over what the raiders did not want."""
    with k.at(sc(1, 1, .62)): bale(k)
    k.surf(np.stack([*np.meshgrid(np.linspace(-.17, .17, 25), np.linspace(-.10, .12, 17)), .188 + .012 * K.nz(*np.meshgrid(np.linspace(0, 2.2, 25), np.linspace(0, 1.6, 17)), 4)], -1), .34, .22, 'wool', 4, out=(0, 0, 1), col=(.50, .42, .31), hem='', fray='lrtb', bite=.03, stain=.4, mud=0, splash=0)


# ------------------------------------------------------------------ the kit


PIECES = dict(wheel=loose_wheel, wheel_broken=broken_wheel, barrel=barrel, crate=crate, sack=sack, bale=bale, chest_saradyn=chest_saradyn, rope_coil=rope_coil, lantern_iron=lantern, arrow=lambda k: arrow(k, (0, 0, 0), (0, 0, 1), .05), arrows_volley=arrows_volley,
              wagon_covered=wagon_covered, wagon_plank=wagon_plank, handcart=handcart, barrel_broken=barrel_broken, crate_broken=crate_broken, sack_open=sack_open, canvas_rag=canvas_rag, harness=harness, shield_round=shield_round, shield_broken=shield_broken,
              spear_broken=spear_broken, sword_dropped=sword_dropped, planks_scatter=planks_scatter, banner_torn=banner_torn, goods_a=goods_a, goods_b=goods_b, goods_c=goods_c, goods_a_looted=goods_a_looted, goods_b_looted=goods_b_looted, goods_c_looted=goods_c_looted)
SIMS = dict(wagon_canvas=sim_canvas, canvas_rag=sim_rag, banner=sim_banner, empty_sack=sim_empty_sack, spilt_cloth=sim_spilt)
WEATHER = dict(mud=.04, splash=.26, dust=.34, moss=.20)
K.PIECE.update(wagon_covered=dict(mud=.09, splash=.40, dust=.42, moss=.24), wagon_plank=dict(mud=.10, splash=.36, dust=.42, moss=.24), handcart=dict(mud=.06), arrow=dict(mud=0, splash=0, dust=0, moss=0), chest_saradyn=dict(mud=.02, splash=.14, dust=.22, moss=.05), sword_dropped=dict(mud=.002, splash=.03), spear_broken=dict(mud=.003, splash=.05), rope_coil=dict(mud=.003, splash=.04, moss=0), shield_round=dict(mud=.002, splash=.05, moss=0), shield_broken=dict(mud=.002, splash=.05), harness=dict(mud=.003, splash=.05, moss=0), planks_scatter=dict(mud=.004, splash=.05), lantern_iron=dict(mud=.012, splash=.12, moss=.05), barrel_broken=dict(mud=.025, splash=.12), wheel_broken=dict(mud=.02))
SHOTS = dict(wagon_covered=((-.05, -.10, .60), 6.2, -32, 24), wagon_plank=((-.05, .08, .32), 5.4, -38, 26), wheel=((0, 0, .06), 2.1, -30, 38), chest_saradyn=((0, 0, .18), 1.7, -26, 24), crate_broken=((0, 0, .14), 2.1, -30, 34))


def make(k):
    for n, f in PIECES.items():
        with k.new(n): f(k)


if __name__ == '__main__': K.main('caravan_kit', make, SIMS, WEATHER, SHOTS)
