"""The field camp of the order of Saradyn in `saradyn_escort`: tents, beds, the healers' table, fire, firewood, a shrine.

    pnpm blender art/scripts/camp_kit.py                       everything: sims, bake, paint, export, renders
    pnpm blender art/scripts/camp_kit.py bake | export | clay [piece[:yaw[:dist[:pitch]]] ...] | render [...]
    python -B art/scripts/camp_kit.py sims [name ...] | table | paint     cloth, geometry report, textures: no Blender needed

Same contract as caravan_kit.py: camp_kit.glb, a root node per piece at the origin, `<piece>_lod1` over 2k triangles,
materials `kit` and `kit_cloth`, one 2048 atlas. How the parts are made, painted and baked: prop_kit.py.
"""
import math

import numpy as np

import prop_kit as K
from caravan_kit import at, buckle, gather, lump, mound, nails, plank, sheet_start
from prop_kit import bevel, bez, facing, frame, rot, sc, solved, tr, unit

CANVAS, OLD, LINEN = (.60, .535, .42), (.52, .44, .325), (.71, .66, .56)
WAX = dict(mud=0, splash=0, dust=.1, moss=0)
CLEAN = dict(mud=0, splash=.0, dust=.14, moss=0)


def knot(k, p, d, r=.022, turns=3.2, **o):
    """Lashing round a pole at p whose axis is d."""
    with k.at(facing(p, d)):
        a = np.linspace(0, turns * 2 * math.pi, int(turns * 6) + 1); k.tube(np.stack([r * np.cos(a), r * np.sin(a), .011 * a / math.pi / 2 - .011 * turns / 2], 1), .0065, 'rope', 5, (1, 1), low=2, **o)


def cord(k, p, q, sag=.02, r=.0052, **o): p, q = np.asarray(p, float), np.asarray(q, float); k.tube(np.stack([p + (q - p) * t - [0, 0, sag * 4 * t * (1 - t)] for t in np.linspace(0, 1, 5)]), r, 'rope', 5, (0, 0), low=4, **o)


def peg(k, x, y, a, lean=24):
    """A hazel tent peg with a notch, driven at a slant away from the pull."""
    with k.at(tr(x, y, 0) @ rot('z', a) @ rot('y', lean)), k.share('peg'):
        k.tube([(0, 0, -.05), (0, 0, .02), (0, 0, .075), (0, 0, .115)], [.010, .012, .0125, .011], 'pole', 6, (0, 1), tone='pale', low=3, mud=.02); k.tube([(0, 0, .085), (.030, 0, .10)], [.007, .005], 'pole', 5, (0, 1), tone='pale', low=1)


# ------------------------------------------------------------------ tents

TH, TW, TL = 1.20, .80, 1.74         # ridge height, half width at the ground, length along Y
PEGS = (-.84, -.42, 0., .42, .84)


def ridge(y): return TH - .035 * (1 - (y / (TL / 2)) ** 2)


def tent_sheet():
    nu, nv = 61, 101; y = np.linspace(-TL / 2 - .05, TL / 2 + .05, nu); t = np.linspace(-1, 1, nv)[:, None]; x = np.sign(t) * np.abs(t) * TW; z = ridge(np.clip(y, -TL / 2, TL / 2))[None] * (1 - np.abs(t)) + .035 * np.abs(t)
    return np.stack([np.broadcast_to(x, (nv, nu)), np.broadcast_to(-y[None], (nv, nu)), z], -1)  # v from the -X hem over the ridge to the +X hem, u toward -Y


def sim_tent():
    P = tent_sheet(); nv, nu = P.shape[:2]; pins = np.zeros((nv, nu), bool); pins[50, ::2] = True; yy = P[0, :, 1]
    for y in PEGS: i = int(np.abs(yy - y).argmin()); pins[0, i] = pins[-1, i] = True
    K.sim('tent_a', P, pins, None, 1.4, bend=.05, slack=.030)


def flap(s, n=33, m=49):
    """A door flap drawn aside and tied to the frame half way up; it falls in pleats to the ground."""
    u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, m)); wd = np.interp(v, [0, .2, .46, .52, .62, 1], [.05, .16, .10, .075, .14, .27]); edge = np.stack([TW * v * .97, v * 0, TH * (1 - v) * .97], -1); pl = np.sin(u * math.pi * 5 + 1.2 * v + s); am = np.interp(v, [0, .3, .5, .7, 1], [.006, .022, .014, .026, .036])
    x = edge[..., 0] - wd * u + .010 * pl * v; z = np.maximum(edge[..., 2] + .018 * u * np.sin(3 * v), .006); y = -TL / 2 - .045 - am * (pl + 1.05) - .03 * u * v; return K.turned(np.stack([s * x, y, z], -1), (0, -1, 0))


def tent_a(k):
    """Ridge tent on two pairs of crossed ash poles: laced seams, patched sun side, one pole wall behind."""
    for y in (-TL / 2 + .005, TL / 2 - .005):
        for s in (-1, 1):
            q = np.array([s * (TW + .015), y - s * .018, -.03]), np.array([-s * .085, y - s * .018, TH + .115]); k.tube([q[0], (q[0] + q[1]) / 2 + [0, 0, .008], q[1]], [.024, .022, .018], 'pole', 8, (0, 1), tone='brown', noise=.025, knots=.8, checks=.35)
        knot(k, (0, y, TH + .012), (0, 1, 0), .040, 3)
    k.tube([(0, -TL / 2 - .10, TH - .024), (.004, 0, TH - .062), (0, TL / 2 + .10, TH - .024)], [.022, .023, .021], 'pole', 8, (1, 1), tone='brown', noise=.02)
    P = solved('tent_a', tent_sheet()); w = TL + .10; h = 2 * math.hypot(TW, TH)
    k.surf(P, w, h, 'canvas', 3, out=(0, 0, 1), col=CANVAS, seams_u=(w * .345, w * .67), seams_v=(h / 2,), hem='lrbt', stain=.8, patches=[(.42, .62, .30, .24, .10, (.56, .47, .35)), (1.36, 1.05, .20, .26, -.14, (.62, .57, .47)), (.88, 2.26, .26, .22, .2, (.50, .44, .36)), (1.45, 2.42, .16, .15, -.3, (.66, .58, .44))], emblem=(.90, h - .80, .27, (.40, .17, .125), math.pi), mud=.06, splash=.30, dust=.30, moss=.30)
    n, m = 25, 37; u, v = np.meshgrid(np.linspace(-1, 1, n), np.linspace(0, 1, m)); half = (TW - .012) * (1 - v); x = np.clip(u * TW, -half, half); z = .008 + v * (TH - .03); k.surf(np.stack([-x, TL / 2 - .03 + .014 * np.sin(u * 9 + v * 4) * (1 - v) + .035 * np.sin(math.pi * v) * (1 - u ** 2), z], -1), 2 * TW, TH, 'canvas', 4, out=(0, 1, 0), col=(.64, .56, .42), seams_u=(TW,), stain=.8, hem='b', mud=.05, splash=.24)
    for s in (-1, 1):
        k.surf(flap(s), .56, 1.42, 'canvas', 4, out=(0, -1, 0), col=(.57, .50, .39), hem='lrb', stain=.6, mud=.05, splash=.26); c = np.array([s * (TW * .49 - .05), -TL / 2 - .062, TH * .49]); a = np.linspace(0, 2 * math.pi, 11); k.tube(np.stack([c[0] + .055 * np.cos(a), c[1] + .036 * np.sin(a), c[2] + s * .012 * np.cos(a)], 1), .0065, 'rope', 5, closed=True)
        for y in PEGS: peg(k, s * (TW + .075), y, 0 if s > 0 else 180); cord(k, (s * (TW - .004), y, .040), (s * (TW + .086), y, .072), .0)
        for e in (-1, 1): cord(k, (0, e * (TL / 2 + .055), TH - .01), (s * .52, e * .975, .085), .03); peg(k, s * .52, e * .955, 70 * e if s > 0 else 180 - 70 * e)


LEAN = (1.76, 1.36)


def lean_sheet():
    nu, nv = 65, 51; x = np.linspace(-LEAN[0] / 2, LEAN[0] / 2, nu); s = np.linspace(0, LEAN[1], nv); run = np.array([(-.46, .84), (-.36, .955), (.44, .030)]); d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(run, axis=0), axis=1))]); s = s / s[-1] * d[-1]
    y, z = np.interp(s, d, run[:, 0]), np.interp(s, d, run[:, 1]); return np.stack([np.broadcast_to(x, (nv, nu)), np.broadcast_to(y[:, None], (nv, nu)), np.broadcast_to(z[:, None], (nv, nu))], -1)


def sim_lean():
    P = lean_sheet(); nv, nu = P.shape[:2]; pins = np.zeros((nv, nu), bool); top = int(np.abs(P[:, 0, 2] - .955).argmin()); pins[top, ::4] = True; pins[-1, [1, 16, 32, 48, 63]] = True; pins[0, [0, 64]] = True
    K.sim('tent_lean', P, pins, None, 1.4, bend=.05, slack=.032)


def tent_lean(k):
    """A sheet thrown over a rail between two forked posts, pegged at the back."""
    for s in (-1, 1):
        x = s * .83; k.tube([(x, -.36, -.05), (x + .006, -.362, .45), (x, -.36, .915)], [.027, .025, .022], 'pole', 8, (0, 1), tone='brown', noise=.04, knots=.9); k.tube([(x, -.36, .80), (x + s * .02, -.405, .90), (x + s * .025, -.42, .985)], [.017, .015, .012], 'pole', 6, (0, 1), tone='brown', noise=.05); k.tube([(x, -.355, .84), (x - s * .004, -.325, .92), (x, -.312, .98)], [.016, .014, .012], 'pole', 6, (0, 1), tone='brown', noise=.05)
        k.tube([(x - s * .015, -.35, .60), (x - s * .02, .15, .30), (x - s * .02, .43, .02)], [.018, .018, .016], 'pole', 6, (1, 0), tone='brown', noise=.04); knot(k, (x, -.36, .885), (0, 0, 1), .030, 2.6); cord(k, (x + s * .035, -.45, .845), (s * .955, -.485, .07), .02); peg(k, s * .955, -.475, -90)
    k.tube([(-.95, -.362, .930), (0, -.358, .918), (.95, -.362, .930)], [.022, .024, .020], 'pole', 8, (1, 1), tone='brown', noise=.03, knots=.8)
    k.surf(solved('tent_lean', lean_sheet()), *LEAN, 'canvas', 3, out=(0, 0, 1), col=OLD, seams_u=(.60, 1.18), hem='lrtb', stain=.9, patches=[(.34, .62, .24, .22, .15, (.70, .62, .48)), (1.44, .92, .22, .18, -.1, (.44, .38, .31))], holes=[(.95, .40, .022, 1.6)], mud=.05, splash=.26, moss=.35)
    for x in (-.83, -.44, 0, .44, .83): peg(k, x, .49, 90); cord(k, (x, .435, .034), (x, .497, .070), 0)


# ------------------------------------------------------------------ beds


def pillow(k, w=.34, d=.22, h=.095, **p):
    nu, nv = 49, 33; u, v = np.meshgrid(np.linspace(-1, 1, nu), np.linspace(-1, 1, nv)); f = (np.clip(1 - np.abs(u) ** 3.4, 0, 1) * np.clip(1 - np.abs(v) ** 3.0, 0, 1)) ** .5; e = np.maximum(np.abs(u), np.abs(v)); wr = (1 - np.abs(2 * K.nz(np.arctan2(v, u) * 2.2, e * .8, 5) - 1)) ** 3 * np.exp(-((e - .80) / .20) ** 2)
    x, y = u * w / 2 * (1 - .07 * v ** 2), v * d / 2 * (1 - .10 * u ** 2); dent = .30 * np.exp(-((u + .1) ** 2 + v ** 2) / .16); k.surf(np.stack([x, y, h * f * (1 - dent) - .010 * wr + .004], -1), w, d, 'linen', 4, out=(0, 0, 1), hem='', **p); k.surf(np.stack([x[:, ::-1], y, np.full_like(x, .003) + .012 * (1 - f[:, ::-1])], -1), w, d, 'linen', 8, out=(0, 0, -1), hem='', q=.6, **p)


CZ = .235  # height of the cot's bed


def sim_cot():
    P = sheet_start(.80, .86, 61, 65, CZ + .11, .010, 6); P[..., 1] -= .26; k = K.Solids(); k.board(.52, 1.28, .040, tr(0, 0, CZ - .010)); k.tube([(0, -.50, CZ + .02), (-.02, -.1, CZ + .045), (-.03, .10, CZ + .03)], .062); k.tube([(.10, -.45, CZ + .01), (.09, -.05, CZ + .03)], .050)
    K.sim('cot_blanket', P, np.zeros(P.shape[:2], bool), k, .9, bend=.08, slack=.01)


def cot(k):
    """A stretcher of two ash poles and laced canvas on folding legs; the wool blanket thrown back."""
    for s in (-1, 1): k.tube([(s * .245, -.80, CZ), (s * .243, 0, CZ - .006), (s * .245, .80, CZ)], [.017, .019, .017], 'pole', 8, (1, 1), tone='pale', knots=.4, weather=.4)
    for y in (-.50, .50):
        for s in (-1, 1): k.board(.62, .036, .028, frame((s * .27, y + s * .015, -.005), (-s * .245, y + s * .015, CZ + .035), (0, 1, 0)), 'wood', tone='brown', knots=.3)
        k.board(.44, .034, .024, frame((-.21, y, .075), (.21, y, .075)), 'wood', tone='brown', lite=True); k.stud((0, y + .032, .118), (0, 1, 0), .011); k.stud((0, y - .032, .118), (0, -1, 0), .011)
    u, v = np.meshgrid(np.linspace(-1, 1, 33), np.linspace(-1, 1, 65)); sag = .034 * (1 - u ** 2) * (1 - .3 * v ** 4); wr = K.nz(u * 1.2, v * 6, 3) - .5; k.surf(np.stack([.250 * u, .67 * v, CZ + .016 - sag + .006 * wr * (1 - u ** 2)], -1), .52, 1.34, 'canvas', 4, out=(0, 0, 1), col=(.56, .495, .385), stain=.8, blood=[(.30, .74, .10), (.20, .50, .06)], hem='lr', **CLEAN)
    for i in range(9):
        for s in (-1, 1): k.tube([(s * .225, -.60 + .15 * i, CZ + .012), (s * .268, -.585 + .15 * i, CZ + .004), (s * .225, -.57 + .15 * i, CZ - .022)], .0045, 'rope', 4, (0, 0), low=1)
    k.surf(solved('cot_blanket'), .80, .86, 'wool', 4, out=(0, 0, 1), col=(.335, .285, .245), bands=[(.07, .022, (.58, .50, .38)), (.105, .009, (.50, .19, .14)), (.79, .022, (.58, .50, .38)), (.755, .009, (.50, .19, .14))], hem='lrtb', stain=.4, **CLEAN)
    with k.at(tr(0, .50, CZ + .004) @ rot('z', 5)): pillow(k, .36, .23, col=LINEN, stain=.6, blood=[(.16, .12, .05)], **CLEAN)


def bedroll(k):
    """Two blankets rolled in a waxed sheet and strapped."""
    with k.at(tr(0, 0, .002) @ rot('z', 14)):
        n = 58; a = np.linspace(0, 3.55 * 2 * math.pi, n); r = .022 + .0215 * a / 2 / math.pi; r = r * (1 + .03 * np.sin(a * 2.3)); y, z = r * np.cos(a) * 1.10, r * np.sin(a) * .93; end = a > 3.35 * 2 * math.pi; y[end] += .012 * (a[end] - a[end][0]); z = z - z.min() + .010
        up = np.stack([a * 0, np.cos(a), np.sin(a)], 1); k.bar(np.stack([a * 0, y, z], 1), .56 + .012 * np.sin(a * 1.7), .0165, 'wool', up=up, b=.005, noise=.0, col=(.37, .31, .255), bands=[(v, .05, (.30, .23, .17)) for v in (.5, 1.1)], stain=.4, low=2, mud=.02, splash=.12)
        zc = z[0] - r[0] * math.sin(a[0]) * .93; t = np.linspace(0, 2 * math.pi, 17); R = np.max([np.interp(t + q * 2 * math.pi, a, r, right=0) for q in range(4)], 0) + .013; R[-1] = R[0] = max(R[0], R[-1])
        for x in (-.16, .15):
            k.bar(np.stack([t * 0 + x, R * 1.10 * np.cos(t), np.maximum(zc + R * .93 * np.sin(t), .004)], 1), .030, .006, 'leather', up=np.stack([t * 0, np.cos(t), np.sin(t)], 1), closed=True, col=(.27, .17, .115), b=.0015, strap=1, lace=[(.030 + .006 + .005, None), (.060 + .001, None)]); buckle(k, (x, -.066, .190), (0, -.55, .83), 90)
            k.bar(bez((x + .004, -.09, .175), (x + .012, -.125, .135), (x + .02, -.135, .075), n=3), .024, .005, 'leather', up=(0, -1, .4), col=(.27, .17, .115), b=.001, strap=1, low=3)


def sim_heap():
    gather('blanket_heap', 1.05, 1.10, 65, 69, .60, .88, 23, [lump(-.06, .02, .18, .10), lump(.14, -.04, .12, .06)], every=11, fold=True)


def blanket_heap(k): k.surf(solved('blanket_heap'), 1.05, 1.10, 'wool', 2, out=(0, 0, 1), col=(.315, .130, .105), bands=[(.08, .03, (.66, .57, .42)), (.13, .010, (.66, .57, .42)), (1.02, .03, (.66, .57, .42)), (.97, .010, (.66, .57, .42))], hem='lrtb', stain=.5, mud=.004, splash=.035, dust=.2, moss=0)


# ------------------------------------------------------------------ fire and wood


def log(k, i, ln, r, M, tag, burnt=None, **p):
    with k.at(M), k.share(f'{tag}{i}'):
        g = np.random.default_rng(i * 7 + len(tag)); b = .02 * ln; k.tube([(-ln / 2, 0, 0), (-ln * .2, g.normal(0, b * .6), g.normal(0, b * .5)), (ln * .2, g.normal(0, b * .6), g.normal(0, b * .5)), (ln / 2, 0, 0)], r * g.uniform(.9, 1.1, 4), 'bark', 9, (1, 1), g.uniform(.82, 1.05), .055, burnt=burnt, low=3, col=[(.31, .255, .205), (.38, .345, .30), (.27, .225, .18)][i % 3], **p)


def campfire(k):
    """Ring of field stones, sooted on the fire's side, over ash and half-burnt logs."""
    n = 12
    for i in range(n):
        a = 2 * math.pi * i / n + k.rnd.normal(0, .06); s = k.rnd.uniform(.85, 1.2); r = .385 + k.rnd.normal(0, .012)
        with k.at(tr(r * math.cos(a), r * math.sin(a), .040 * s) @ rot('z', math.degrees(a) + float(k.rnd.normal(0, 14))) @ rot('y', float(k.rnd.normal(0, 9)))): k.rock((.145 * s, .185 * s, .125 * s), soot=1., mud=.035, splash=.08, dust=.2, moss=.2)
    q = mound(.72, .72, .055, 31, 25, .3, power=.7); q[..., 2] -= .004; k.surf(q, .72, .72, 'ash', 4, out=(0, 0, 1), mud=0, splash=0, dust=0, moss=0)
    for i, (a, d, e, ln, r) in enumerate(((10, .02, 14, .52, .040), (75, .0, 17, .48, .034), (140, .03, 13, .50, .037), (205, .02, 19, .42, .032), (262, .01, 15, .46, .038), (318, .02, 20, .38, .030))): log(k, i, ln, r, rot('z', a) @ tr(ln * .30 + d, 0, .072 + .008 * i) @ rot('y', 180 - e), 'fire', burnt=(ln * .38, ln + .1), mud=0, splash=0, dust=.12, moss=0)


def firewood_stack(k):
    """Cut lengths stacked between four stakes."""
    r, i = .050, 0
    for row in range(5):
        n = 8 - row - (row % 2 == 0) * 0
        for j in range(n - (row > 3)):
            x = (j - (n - 1) / 2) * .103 + (.05 if row % 2 else 0) * 0; log(k, i % 7, .40, r, tr(x, float(k.rnd.normal(0, .014)), .048 + row * .087) @ rot('z', 90 + float(k.rnd.normal(0, 2)) + 180 * (i % 2)) @ rot('x', float(k.rnd.uniform(0, 360))), 'stack', mud=0, splash=0, dust=.1, moss=.35); i += 1
    for s in (-1, 1):
        for y in (-.12, .12): k.tube([(s * .425, y, -.04), (s * .435, y, .25), (s * .43, y, .54)], [.019, .018, .015], 'pole', 6, (0, 1), tone='brown', noise=.05)
    for x, y, a, i in ((-.22, -.32, 20, 2), (.18, -.35, -14, 5)): log(k, i, .40, r, tr(x, y, .046) @ rot('z', a), 'stack')
    with k.at(tr(.44, -.32, 0) @ rot('z', -20)):  # the hatchet
        k.tube([(-.02, 0, .30), (.05, .0, .17), (.12, 0, .035)], [.013, .0115, .014], 'pole', 6, (1, 1), .8, tone='pale', weather=.2) ; k.blade([(-.05, .022, .012), (.0, .020, .012), (.05, .030, .007), (.085, .045, .0012)], 'steel', tr(.112, 0, .055) @ rot('y', 62) @ rot('x', 90), rust=.35)


def log_seat(k):
    """A felled trunk with its top hewn flat, on two chocks."""
    ln, R = 1.08, .150; th = np.linspace(-math.pi / 2 - math.pi, math.pi / 2, 61); x = np.linspace(0, 1, 61)[:, None]; a = np.linspace(0, 2 * math.pi, 73)[None] - math.pi / 2; rr = R * (1 + .05 * (K.nz(a * .9, x * 2, 4) - .5) * np.sin(a / 2 + math.pi / 4) ** 2 + .07 * x); y, z = rr * np.cos(a), rr * np.sin(a); flat = R * .52 + .010 * (K.nz(x * 9, y * 9, 2) - .5) + .006 * (K.nz(x * 7, y * 14, 6) - .5); hew = z > flat; z = np.minimum(z, flat); P = np.stack([(x - .5) * ln * np.ones_like(y), y, z + R * .94], -1); P[:, -1] = P[:, 0]
    k.surf(P, 2 * math.pi * R, ln, 'bark', 5, hewn=(.30, .70), mud=.05, moss=.45)
    for s, j in ((-1, 0), (1, -1)):
        q = P[j, ::6]; c = np.array([q[0, 0], 0, R * .90]); i = k.isl('endgrain', 2 * R * 1.1, 2 * R * 1.1, r=R * 1.1, mud=.05); k.patch(np.stack([q, np.broadcast_to(c, q.shape)]), np.stack([np.stack([s * q[:, 1] + R * 1.1, q[:, 2] - c[2] + R * 1.1], 1), np.full((len(q), 2), R * 1.1)]), i, out=(s, 0, 0), flat=True)
    for x in (-.30, .32): k.board(.34, .09, .075, frame((x, -.17, .030), (x, .17, .030)), 'wood', tone='dark')


# ------------------------------------------------------------------ pots, vessels


def iron_pot(k, r=.150):
    with k.share('pot'):
        k.lathe(np.vstack([[(0, 0), (.05, .002)], [(r * math.sin(a), r * .86 * (1 - math.cos(a))) for a in np.linspace(.5, 1.95, 7)], [(r * .86, r * 1.28), (r * .95, r * 1.40), (r * .97, r * 1.44), (r * .88, r * 1.43)], [(r * .82, r * 1.25), (r * .88, r * .95), (r * .86, r * .93)]]), 'iron', 18, .004, rust=.35, soot=1, **CLEAN); k.disc(r * .87, tr(0, 0, r * .95), 'water', 1, 14, col=(.27, .19, .10), **CLEAN)
        for s in (-1, 1): a = np.linspace(0, math.pi, 7); k.tube(np.stack([s * (r * .90 + .024 * np.sin(a)), .026 * np.cos(a), a * 0 + r * 1.32], 1), .0055, 'iron', 5, (0, 0), low=2)
        for i in range(3):
            b = 2.1 * i + .4; k.tube([(.085 * math.cos(b), .085 * math.sin(b), .035), (.105 * math.cos(b), .105 * math.sin(b), -.035)], [.013, .010], 'iron', 6, (0, 1), low=1)


def tripod_pot(k):
    """Three poles lashed at the top; the pot hangs from a chain."""
    top = np.array([0, 0, 1.03])
    for i in range(3): a = math.radians(90 + 120 * i); f = np.array([.43 * math.cos(a), .43 * math.sin(a), -.03]); d = unit(top - f); k.tube([f, (f + top) / 2 + [.008 * math.cos(a), 0, .006], top + d * .14 + [.02 * math.sin(a), -.02 * math.cos(a), 0]], [.022, .020, .016], 'pole', 8, (0, 1), tone='brown', noise=.03, knots=.9)
    knot(k, (0, 0, 1.03), (0, 0, 1), .043, 4)
    z0, z1 = .485, .985; n = 13
    for i in range(n):
        z = z1 - (z1 - z0) * (i + .5) / n
        with k.at(tr(0, 0, z) @ rot('z', 90 * (i % 2)) @ rot('y', 90)), k.share('link2'): k.tube([(-.020, .0095, 0), (.020, .0095, 0), (.026, 0, 0), (.020, -.0095, 0), (-.020, -.0095, 0), (-.026, 0, 0), (-.020, .0095, 0)], .0042, 'iron', 4, closed=True, low=2, rust=.5)
    a = np.linspace(0, math.pi, 13); k.tube(np.stack([.139 * np.cos(a), a * 0, .345 + .138 * np.sin(a)], 1), .006, 'iron', 6, (1, 1), low=2)
    with k.at(tr(0, 0, .148)): iron_pot(k)


def bowl(k, r=.075, h=.045, kind='ceramic', col=(.47, .315, .215), fill=None, tag='bowl', glaze=(.12, .30, (.55, .47, .34))):
    with k.share(tag):
        k.lathe(bevel([(0, .004), (r * .5, .004), (r * .52, 0), (r * .60, 0), (r * .86, h * .45), (r, h), (r * .93, h * 1.02), (r * .78, h * .5), (0, h * .18)], .003), kind, 12, .008, col=col, glaze=glaze, **CLEAN)
        if fill: k.disc(r * .82, tr(0, 0, h * .60), fill[0], 1, 12, col=fill[1], **CLEAN)


def bottle(k, i, stopper=True):
    """Four apothecary bottles: squat, tall, flask, phial."""
    with k.share(f'bottle{i}'):
        s = [[(0, 0), (.032, 0), (.036, .008), (.036, .055), (.028, .072), (.013, .082), (.012, .105), (.017, .108), (.017, .116), (.010, .117)], [(0, 0), (.021, 0), (.025, .006), (.025, .105), (.018, .125), (.010, .135), (.0095, .165), (.014, .168), (.014, .175), (.008, .176)],
             [(0, 0), (.022, 0), (.040, .020), (.043, .042), (.032, .066), (.013, .084), (.010, .120), (.015, .124), (.015, .131), (.008, .132)], [(0, 0), (.015, 0), (.017, .004), (.017, .062), (.009, .074), (.009, .088), (.0125, .090), (.0125, .096), (.007, .097)]][i]
        k.lathe(s, 'glass', 10, .006, col=[(.115, .20, .135), (.26, .155, .07), (.13, .185, .20), (.31, .115, .085)][i], q=1.3, **CLEAN)
        if stopper: z = s[-1][1]; k.lathe([(s[-1][0] + .001, z - .006), (s[-1][0] + .003, z + .010), (0, z + .012)], 'pole', 7, r=.01, tone='pale', low=1, **CLEAN)


def candle(k, x, y, z, h, r=.016, seed=0):
    """A stub: guttered rim, drips down the side, a puddle at the foot, burnt wick."""
    with k.at(tr(x, y, z) @ rot('z', 77 * seed) @ sc(r / .016, r / .016, h / .07)), k.share(f'candle{seed % 3}'):
        def drip(P): a = np.arctan2(P[..., 1], P[..., 0]); q = 1 + .30 * np.clip(np.sin(a * 3 + seed) * np.sin(a * 5 + 2 * seed), 0, 1) * np.clip(P[..., 2] / .05, 0, 1); P = P.copy(); P[..., 0] *= q; P[..., 1] *= q; P[..., 2] += .010 * np.sin(a + seed) * (P[..., 2] > .05); return P
        k.lathe([(.034, .0), (.027, .004), (.018, .008), (.0165, .03), (.016, .062), (.0145, .070), (.009, .066), (0, .060)], 'wax', 9, .03, warp=drip, q=1.3, low=1, **WAX); k.tube([(0, 0, .058), (.001, 0, .073), (.004, 0, .084)], .0018, 'iron', 4, (0, 1), low=1, rust=0, **WAX)


def basin(k):
    """Coopered washing basin: rose-tinged water, a rag over the rim."""
    with k.at(rot('z', 20)):
        r, h = .215, .135; k.lathe([(0, .012), (r * .82, .012), (r * .84, 0), (r * .90, 0), (r * .955, h * .5), (r, h), (r * .93, h + .001), (r * .89, h * .62), (r * .885, h * .58)], 'staves', 24, .004, n=15, tone='oak', weather=.35, mud=.018, splash=.06); k.disc(r * .895, tr(0, 0, h * .62), 'water', 1, 20, col=(.30, .19, .165), **CLEAN)
        for z, q in ((.032, .915), (.100, .985)): k.hoop(r * q, z, .022, .005, 24, .004, rust=.5, mud=.015)
        for s in (-1, 1):
            with k.at(rot('z', 0 if s > 0 else 180)): k.board(.115, .052, .018, frame((r * .965, -.0575, h + .012), (r * .965, .0575, h + .012), (1, 0, 0)), 'wood', tone='oak', weather=.3)
        u, v = np.meshgrid(np.linspace(-1, 1, 33), np.linspace(0, 1, 49)); g = .062 + .018 * np.abs(v - .5); fold = np.sin(u * 8 + 3 * v); path = bez((0, -r * .62, h * .60), (0, -r * .84, h * .82), (0, -r * .965, h + .014), (0, -r * 1.06, h * .80), (0, -r * 1.03, h * .35), (0, -r * 1.12, .012), n=10)[:49]; j = (v * (len(path) - 1)).astype(int); P = path[j]; P[..., 0] = .05 + u * g; P[..., 1] += -.007 * fold * (v > .35) + .004 * fold; P[..., 2] += .005 * fold * np.sin(math.pi * v); k.surf(P, .16, .36, 'linen', 3, col=LINEN, stain=.6, blood=[(.08, .27, .05), (.05, .12, .04)], fray='tb', bite=.02, **CLEAN)


# ------------------------------------------------------------------ the healers' things

TZ = .485


def sim_table_cloth():
    P = sheet_start(.62, .78, 57, 71, TZ + .03, .005, 12); P[..., 0] -= .13; P[..., 1] -= .05; k = K.Solids(); k.board(1.04, .54, .036, tr(0, 0, TZ - .018)); K.sim('table_cloth', P, np.zeros(P.shape[:2], bool), k, .9, bend=.05, slack=.01, gap=.004)


def sim_used():
    gather('used_bandage', .34, .40, 41, 49, .50, .56, 31, gap=.004)


def used(k, **p):
    with k.share('used_bandage'): k.surf(solved('used_bandage'), .34, .40, 'linen', 4, out=(0, 0, 1), col=(.68, .62, .52), stain=.7, blood=[(.17, .20, .085), (.08, .32, .05), (.27, .09, .05)], fray='lrtb', bite=.03, **CLEAN)


def folded(k, w=.13, d=.10, n=4, seed=0):
    """A pile of folded bandages, each fold a rounded edge."""
    with k.share(f'folded{seed}'):
        z = 0.
        for i in range(n):
            t = .013 + .003 * ((i * 7 + seed) % 3); a = float(k.rnd.normal(0, 3))
            with k.at(tr(float(k.rnd.normal(0, .003)), float(k.rnd.normal(0, .003)), z + t / 2) @ rot('z', a)):
                s = np.linspace(-1, 1, 4); k.bar(np.stack([s * w / 2, s * 0, .002 * np.cos(s * 4 + i)], 1), d, t, 'linen', b=t * .42, noise=.015, col=np.array(LINEN) * (1 - .05 * (i % 2)), stain=.25, low=6, **CLEAN)
            z += t


def roll(k, x, y, z, a=0):
    with k.at(tr(x, y, z) @ rot('z', a)), k.share('roll'):
        t = np.linspace(0, 2.1 * 2 * math.pi, 18); r = .006 + .0075 * t / 2 / math.pi; k.bar(np.stack([t * 0, r * np.cos(t), r * np.sin(t) + .026], 1), .055, .0065, 'linen', up=np.stack([t * 0, np.cos(t), np.sin(t)], 1), b=.0015, low=2, col=LINEN, stain=.2, **CLEAN)


def herbs(k, x, y, z, a, s=1.):
    with k.at(tr(x, y, z) @ rot('z', a) @ sc(s)), k.share('herbs'):
        for i in range(5):
            u, v = np.meshgrid([-1, 0, 1], np.linspace(0, 1, 4)); w = np.interp(v, [0, .3, .75, 1], [.010, .014, .040, .022]); b = math.radians(-24 + 12 * i); q = v * .19; k.surf(np.stack([u * w * math.cos(b) + q * math.sin(b), q * math.cos(b), .010 + .006 * i + .012 * (1 - u ** 2) * v + .010 * np.sin(i * 2) * v], -1), .08, .19, 'leaf', 1, out=(0, 0, 1), low=1, col=[(.33, .38, .20), (.40, .38, .20), (.29, .34, .22)][i % 3], **CLEAN)
        k.tube([(-.018, .035, .012), (0, .035, .034), (.018, .035, .014)], .004, 'rope', 4, (0, 0), low=1)


def healing_table(k):
    """Trestle table: linen, mortar, bowls, bottles, clean bandages at one end and used ones at the other."""
    n = 4; w = .54 / n
    for i in range(n): plank(k, 1.04, w - .005, .030, frame((-.52, -.27 + w * (i + .5), TZ - .015), (.52, -.27 + w * (i + .5), TZ - .015)), [.13, .91], tone='oak', weather=.35, knots=.9, seg=3, moss=0)
    for x in (-.39, .39):
        k.board(.50, .062, .040, frame((x, -.25, TZ - .050), (x, .25, TZ - .050)), 'wood', tone='brown')
        for s in (-1, 1): k.board(.50, .054, .040, frame((x, s * .255, -.005), (x, s * .13, TZ - .06), (1, 0, 0)), 'wood', tone='brown', seg=1)
        k.board(.42, .050, .026, frame((x + .0, -.21, .13), (x + .0, .21, .13), (1, 0, 0)), 'wood', tone='brown', lite=True)
    k.board(.86, .046, .036, frame((-.43, 0, .13), (.43, 0, .13), (0, 1, 0)), 'wood', tone='brown', seg=2)
    k.surf(solved('table_cloth'), .62, .78, 'linen', 4, out=(0, 0, 1), col=LINEN, hem='lrtb', stain=.55, blood=[(.22, .30, .07), (.40, .52, .035)], **CLEAN); T = TZ + .010
    with k.at(tr(-.02, .10, T)):
        k.lathe(bevel([(0, 0), (.048, 0), (.054, .010), (.040, .022), (.046, .034), (.064, .080), (.068, .100), (.058, .102), (.048, .070), (.026, .040), (0, .036)], .004), 'stone', 16, .006, col=(.52, .50, .46), q=1.3, **CLEAN); k.tube([(.012, 0, .045), (.035, -.012, .095), (.066, -.028, .160)], [.017, .010, .0135], 'stone', 8, (1, 1), low=1, col=(.50, .48, .44), **CLEAN)
    with k.at(tr(-.24, .13, T)): bowl(k, .080, .050, fill=('leaf', (.35, .42, .21)))
    with k.at(tr(-.33, -.08, T) @ rot('z', 40)): bowl(k, .068, .044, col=(.40, .30, .24), fill=('water', (.30, .10, .08)), tag='bowl2', glaze=(.10, .26, (.30, .36, .31)))
    with k.at(tr(.455, .08, TZ)): bowl(k, .052, .036, 'wood', tag='bowl3')
    for i, x, y in ((0, .24, .17), (1, .315, .20), (2, .40, .18), (3, .275, .10), (3, .36, .105)):
        with k.at(tr(x, y, TZ)): bottle(k, i)
    with k.at(tr(.18, -.05, TZ + .017) @ rot('z', 25) @ rot('y', 90) @ tr(0, 0, -.05)): bottle(k, 3, False)
    with k.at(tr(.34, -.12, TZ) @ rot('z', 8)): folded(k)
    with k.at(tr(.455, -.15, TZ) @ rot('z', 80)): folded(k, .11, .085, 3, 1)
    roll(k, .22, -.17, TZ, 30); roll(k, .235, -.115, TZ, 65)
    with k.at(tr(-.21, -.14, T + .002) @ rot('z', 35) @ sc(.72)): used(k)
    herbs(k, .03, -.20, T, -65, .95)
    with k.at(tr(-.06, -.09, T + .006) @ rot('z', 12)): k.blade([(0, .009, .0022), (.05, .0105, .0022), (.09, .008, .0016), (.115, .001, .0006)], 'steel', rust=.12, **CLEAN); k.tube([(-.07, 0, 0), (-.035, 0, 0), (.004, 0, 0)], [.0085, .0095, .0075], 'pole', 6, (1, 0), .7, tone='dark', low=1, **CLEAN)
    candle(k, .10, .19, TZ + .006, .085, .017, 1); k.lathe([(0, 0), (.040, 0), (.048, .009), (.040, .007), (0, .006)], 'brass', 12, M=tr(.10, .19, TZ), **CLEAN)


def crutch(k):
    """Ash crutch with a padded crosspiece, laid down."""
    with k.at(tr(0, 0, .022) @ rot('z', 12)):
        k.tube([(-.56, 0, 0), (-.20, .004, .003), (.06, 0, 0)], [.0155, .017, .018], 'pole', 8, (1, 0), tone='pale', weather=.3, noise=.015)
        for s in (-1, 1): k.tube(bez((.02, 0, 0), (.14, s * .032, .002), (.30, s * .055, .003), (.49, s * .072, .004), n=3), [.0135] * 7 + [.0125] * 3, 'pole', 7, (0, 1), tone='pale', weather=.3, low=3)
        k.tube([(.235, -.060, .003), (.235, .060, .003)], .0115, 'pole', 7, (1, 1), tone='brown', low=1); k.bar(bez((.505, -.115, .004), (.488, -.06, .006), (.486, .06, .006), (.505, .115, .004), n=4), .040, .044, 'leather', up=(0, 0, 1), b=.014, col=(.33, .22, .145), noise=.03, lace=[(.04 + .022, None)]); knot(k, (.045, 0, .001), (1, 0, 0), .0215, 4)
        k.lathe([(.0165, -.03), (.0185, -.028), (.019, .02), (.016, .024)], 'iron', 8, M=tr(-.545, 0, 0) @ rot('y', 90), low=1); k.surf(np.stack([*(lambda u, v: (.455 + .03 * u + .012 * np.sin(v * 7), .02 + .05 * v, .030 - .034 * v ** 2 + .004 * np.sin(u * 5)))(*np.meshgrid(np.linspace(-1, 1, 13), np.linspace(0, 1, 25)))], -1), .06, .16, 'linen', 4, col=LINEN, stain=.6, fray='t', bite=.02, **CLEAN)


def stool(k):
    r, h = .155, .29; k.lathe(bevel([(0, h - .034), (r * .96, h - .034), (r, h - .020), (r * .98, h), (r * .6, h - .006), (0, h - .009)], .006), 'wood', 18, .010, tone='oak', weather=.35); k.disc(r * .97, tr(0, 0, h + .0004), 'endgrain', 2, 18, lambda q: -.009 * (1 - q ** 2), pale=1, dust=.15)
    for i in range(3):
        a = math.radians(30 + 120 * i); c, s = math.cos(a), math.sin(a); k.tube([(.085 * c, .085 * s, h - .02), (.115 * c, .115 * s, h * .5), (.155 * c, .155 * s, -.004)], [.0165, .020, .015], 'pole', 7, (0, 0), tone='brown', noise=.02); b = a + 2.094; k.tube([(.127 * c, .127 * s, .105 + .02 * i), (.127 * math.cos(b), .127 * math.sin(b), .125 + .02 * i)], .0095, 'pole', 6, (0, 0), tone='brown', low=1)


def medicine_chest(k):
    """Open travelling chest, divided inside, bottles in their cells, the emblem painted in the lid."""
    X, Y, H, t = .44, .28, .17, .014; o = dict(tone='red', weather=.12, lite=True, mud=.02, splash=.10, dust=.18, moss=0)
    with k.at(rot('z', -10)):
        for s in (-1, 1): k.board(X, H, t, frame((-X / 2, s * (Y / 2 - t / 2), H / 2 + .012), (X / 2, s * (Y / 2 - t / 2), H / 2 + .012), (0, s, 0)), **{**o, 'nails': nails(X, H, t, [.012, X - .012])}); k.board(Y - 2 * t, H, t, frame((s * (X / 2 - t / 2), -Y / 2 + t, H / 2 + .012), (s * (X / 2 - t / 2), Y / 2 - t, H / 2 + .012), (s, 0, 0)), **o)
        k.board(X - .02, Y - .02, .012, tr(0, 0, .035), **{**o, 'tone': 'dark'}); k.board(X - .03, .009, .10, tr(0, .0, .10), **{**o, 'tone': 'oak'})
        for x in (-.105, .0, .105): k.board(Y - .03, .009, .10, tr(x, 0, .10) @ rot('z', 90), **{**o, 'tone': 'oak'})
        for i, (x, y) in enumerate(((-.158, .065), (-.052, .068), (.052, .062), (-.158, -.068), (.052, -.066), (.158, .064))):
            with k.at(tr(x, y, .042) @ rot('x', 4 * (i % 3 - 1))): bottle(k, (0, 1, 2, 2, 0, 1)[i])
        with k.at(tr(-.052, -.066, .044) @ sc(.62, .85, 1.2)): folded(k)
        roll(k, .158, -.045, .042, 90); roll(k, .158, -.095, .042, 84)
        with k.at(tr(0, Y / 2 + .004, H + .012) @ rot('x', -104) @ tr(0, -Y / 2, 0)):
            k.board(X, Y, .013, tr(0, 0, .034), 'painted', tone='red', weather=.1, seg=1, paint=((.30, .37, .33), (.30, .37, .33)), wear=.06, emblem=(Y / 2, X / 2, .100, (.78, .68, .45), math.pi / 2), q=1.3, mud=0, splash=0, dust=.12, moss=0)
            for s in (-1, 1): k.board(X, .040, t, frame((-X / 2, s * (Y / 2 - t / 2), .012), (X / 2, s * (Y / 2 - t / 2), .012), (0, s, 0)), **o); k.board(Y - 2 * t, .040, t, frame((s * (X / 2 - t / 2), -Y / 2 + t, .012), (s * (X / 2 - t / 2), Y / 2 - t, .012), (s, 0, 0)), **o)
        for x in (-.13, .13):
            k.bar([(x, Y / 2 + .004, H - .055), (x, Y / 2 + .006, H + .010), (x, Y / 2 + .030, H + .055)], .026, .005, 'brass', up=(0, 1, 0), low=1, **CLEAN); k.bar([(x, -Y / 2 - .003, .012), (x, -Y / 2 - .003, H + .008)], .024, .005, 'brass', up=(0, -1, 0), low=1, dust=.2, mud=.01)
        for sx in (-1, 1):
            for sy in (-1, 1):
                for z in (.028, H - .004): k.bar([(sx * (X / 2 - .045), sy * (Y / 2 + .003), z), (sx * (X / 2 - .001), sy * (Y / 2 + .003), z), (sx * (X / 2 + .003), sy * (Y / 2 - .001), z), (sx * (X / 2 + .003), sy * (Y / 2 - .045), z)], .028, .005, 'brass', up=[(0, sy, 0), (sx * .4, sy, 0), (sx, sy * .4, 0), (sx, 0, 0)], low=1, mud=.012)
            k.tube(bez((sx * (X / 2 + .004), -.045, .125), (sx * (X / 2 + .016), -.04, .095), (sx * (X / 2 + .016), .04, .095), (sx * (X / 2 + .004), .045, .125), n=3), .0058, 'brass', 6, (1, 1), **CLEAN)


def canteens(k):
    """A coopered costrel standing and a leather bottle on its side, with their slings."""
    with k.at(tr(-.09, .04, .098) @ rot('z', 24)):
        with k.at(rot('x', 90)):
            k.lathe([(.074, -.045), (.074, -.052), (.092, -.052), (.097, -.030), (.098, 0), (.097, .030), (.092, .052), (.074, .052), (.074, .045)], 'staves', 18, .003, n=12, tone='oak', weather=.3, mud=0, splash=.06)
            for s in (0, 180):
                with k.at(rot('x', s)): k.disc(.078, tr(0, 0, .047), 'staves', 1, 16, n=4, tone='oak', weather=.3, mud=0, splash=.06)
            for z in (-.040, .040): k.hoop(.0955, z, .015, .0045, 18, rust=.4, mud=0)
        k.lathe([(.016, .088), (.0155, .118), (.010, .120), (.010, .138), (0, .140)], 'pole', 8, r=.016, tone='brown', mud=0); k.bar(bez((-.103, 0, .01), (-.112, .002, .07), (-.07, .02, .125), (.03, .06, .10), (.13, .07, -.02), (.19, .02, -.090), (.15, -.06, -.092), (.103, -.01, -.02), (.102, 0, .02), n=4), .022, .005, 'leather', up=(.1, 1, .25), b=.001, strap=1, low=3, col=(.30, .19, .125))
    with k.at(tr(.155, -.09, .056) @ rot('z', -35) @ rot('x', 82)):
        def squash(P): P = P.copy(); P[..., 1] *= .62 + .10 * np.sin(P[..., 2] * 20); return P
        k.lathe([(0, -.105), (.05, -.102), (.078, -.08), (.086, -.03), (.074, .035), (.045, .085), (.025, .105), (.022, .135), (.027, .140), (.018, .141)], 'leather', 16, .012, warp=squash, col=(.36, .225, .145), lace=[(.05, None), (.32, None)], mud=0, splash=.05); k.lathe([(.017, .138), (.019, .158), (0, .162)], 'pole', 7, r=.019, tone='pale', mud=0, low=1)
        k.tube(bez((-.070, 0, .03), (-.10, .02, .10), (-.03, .05, .19), (.09, .0, .17), (.14, -.045, .05), (.084, -.01, .0), n=4), .006, 'rope', 5, (0, 0), low=3, col=(.42, .30, .20))


def satchel(k):
    """Healer's leather bag: gusseted body, stitched flap, buckled strap trailing on the ground."""
    with k.at(rot('z', 16)):
        nu, nv = 65, 41; W, D, H = .30, .13, .235; a = np.linspace(0, 2 * math.pi, nu)[None]; v = np.linspace(0, 1, nv)[:, None]; c, s = np.cos(a), np.sin(a); sq = lambda q, e: np.sign(q) * np.abs(q) ** e; r = np.interp(v, [0, .04, .12, .45, .8, 1], [.0, .90, 1.0, 1.05, .95, .84]); wr = K.nz(a * .9, v * 3, 6) - .5; wr[:, -1] = wr[:, 0]
        P = np.stack([W / 2 * r * sq(c, .42) * (1 + .03 * wr), D / 2 * r * sq(s, .55) * (1 + .16 * wr) * np.interp(v, [0, .3, 1], [1, 1.12, .62]), np.maximum(v - .04, 0) / .96 * H * (1 - .05 * np.abs(c) ** 3)], -1); P[:, -1] = P[:, 0]; st = dict(col=(.345, .22, .14), mud=.015, splash=.10, dust=.25, moss=0); k.surf(P, 2 * (W + D), H + .06, 'leather', 5, lace=[(None, .075), (None, .27)], **st)
        u, t = np.meshgrid(np.linspace(-1, 1, 25), np.linspace(0, 1, 41)); p = bez((0, .052, H - .012), (0, .035, H + .016), (0, -.012, H + .022), (0, -.062, H - .002), (0, -.082, H * .72), (0, -.090, H * .42), n=8)[:41]; j = (t * (len(p) - 1)).astype(int); Q = p[j]; wd = W / 2 * (1.04 - .16 * np.clip(t - .75, 0, 1) * 4 * u ** 4); Q[..., 0] = u * wd; Q[..., 2] += -.010 * u ** 2 + .004 * np.sin(u * 6 + t * 5); Q[..., 1] += .008 * u ** 2 * (t > .4)
        k.surf(Q, W, .33, 'leather', 5, lace=[(.012, None), (W - .012, None), (None, .318)], out=(0, -.4, 1), double=1, **st)
        for x in (-.075, .075): k.bar(bez((x, -.078, H * .86), (x, -.093, H * .55), (x, -.094, H * .30), n=3), .024, .005, 'leather', up=(0, -1, .1), b=.001, strap=1, low=3, col=(.26, .16, .11)); buckle(k, (x, -.100, H * .40), (0, -1, .05), 90)
        k.bar(bez((-W / 2 - .002, .0, H * .55), (-W / 2 - .012, .0, H * .95), (-W / 2 - .03, .05, H * 1.0), (-W / 2 - .09, .10, H * .5), (-W / 2 - .10, .12, .02), (-.12, .19, .006), (.10, .16, .007), (.24, .10, .008), (W / 2 + .06, .02, .06), (W / 2 + .010, .0, H * .55), n=4), .030, .005, 'leather', up=(.1, .35, 1), b=.001, strap=1, low=3, col=(.29, .18, .12), lace=[(.040, None), (.060, None)]); herbs(k, .10, .02, H + .008, 160, .55)


def reliquary(k):
    """Travelling shrine of the order: a gabled oak cabinet on two steps, doors open on the gilded emblem, candle stubs, wheat."""
    o = dict(tone='oak', weather=.18, mud=.02, splash=.09, dust=.22, moss=.12, q=1.35); r = dict(o, tone='red')
    for x, y, h, z in ((.50, .36, .045, 0), (.42, .30, .038, .045)):
        for i in range(2): k.board(x - .004 * i, y / 2 - .003, h, tr(0, (i - .5) * y / 2, z + h / 2), 'wood', **o)
    Z, X, Y, H, t = .083, .27, .155, .30, .016; by = .035
    for s in (-1, 1): k.board(H, Y, t, frame((s * (X / 2 - t / 2), by, Z), (s * (X / 2 - t / 2), by, Z + H), (s, 0, 0)), 'wood', **r); k.tube([(s * (X / 2 + .012), by - Y / 2 - .004, Z), (s * (X / 2 + .012), by - Y / 2 - .004, Z + H)], [.0125, .0125], 'pole', 8, (0, 0), low=1, **o); [k.lathe([(.011, z - .010), (.019, z - .006), (.019, z + .006), (.011, z + .010)], 'brass', 8, M=tr(s * (X / 2 + .012), by - Y / 2 - .004, 0), low=1, **CLEAN) for z in (Z + .012, Z + H * .5, Z + H - .012)]
    k.board(X - .02, Y, t, tr(0, by, Z + .012), 'wood', **r); k.board(X + .03, Y + .03, .018, tr(0, by, Z + H + .004), 'wood', **o)
    with k.at(tr(0, by + Y / 2 - .012, Z + H / 2 + .006) @ rot('x', 90) @ rot('z', 0)): k.board(H - .02, X - 2 * t + .004, .012, rot('z', 90), 'carved', tone='red', weather=.08, seg=1, emblem=((X - 2 * t + .004) / 2 + (X - 2 * t + .004) + .012, (H - .02) / 2, .100, None, 0), q=2.0, **CLEAN)
    for s in (-1, 1):  # doors
        with k.at(tr(s * (X / 2 - .002), by - Y / 2 - .004, Z + H / 2) @ rot('z', s * -112 if s > 0 else 112)): w = X / 2 - .006; k.board(H - .012, w, .012, frame((-s * w / 2, 0, -H / 2 + .006), (-s * w / 2, 0, H / 2 - .006), (0, -1, 0)), 'painted', tone='red', weather=.1, paint=((.27, .34, .31), (.27, .34, .31)), wear=.08, q=1.4, **CLEAN); [k.board(w - .012, .018, .006, frame((-s * w + .008, -.008 * q, z), (-s * .008, -.008 * q, z), (0, -q, 0)), 'brass', lite=True, **CLEAN) for z in (-H * .33, H * .33) for q in (-1, 1)]
    ap = Z + H + .165; e = Z + H + .008; hw = X / 2 + .045
    for y in (by - Y / 2 + .002, by + Y / 2 - .014):  # gable ends
        q = np.array([(-X / 2, y, e), (0, y, e), (X / 2, y, e)]); T = np.array([(0, y, ap - .02)] * 3); i = k.isl('wood', X, ap - e, **{**r}); [k.patch(np.stack([q, T]) + [0, dy, 0], np.stack([q[:, [0, 2]] + [X / 2, -e], T[:, [0, 2]] + [X / 2, -e]]), i, out=(0, s2, 0), flat=True) for dy, s2 in ((0, -1), (.012, 1))]
    L = math.hypot(hw, ap - e + .02)
    for s in (-1, 1):  # shingles in four courses on a sarking board
        d = np.array([-s * hw, 0, ap - e + .02]) / L; up = np.array([s * (ap - e + .02), 0, hw]) / L; p = np.array([s * (hw - .004), by, e - .014]); k.board(L - .004, Y + .030, .007, frame(p, p + d * (L - .004), up), 'wood', lite=True, **o)
        for c in range(4):
            for j in range(4):
                y = by - Y / 2 - .022 + (j + .5) * (Y + .044) / 4; p = np.array([s * (hw + .004), y, e - .014]) + d * (c * L / 4 - .008) + up * (.006 + .001 * (j % 2))
                with k.at(frame(p, p + d * (L / 4 + .024), up)), k.share(f'shingle{(c * 3 + j + (s > 0)) % 5}'): k.board(L / 4 + .024, (Y + .044) / 4 - .002, .0085, rot('y', 5), 'wood', tone='grey', weather=.8, lite=True, moss=.35, mud=0, splash=0)
    k.board(Y + .056, .030, .024, frame((0, by - Y / 2 - .028, ap + .012), (0, by + Y / 2 + .028, ap + .012)), 'wood', **o)
    with k.at(tr(0, by - Y / 2 - .026, ap + .006) @ rot('x', 90)): k.disc(.043, kind='carved', rings=1, sides=16, dish=lambda q: .005 * (1 - q ** 4), plate=True, emblem=(.043, .043, .038, None, 0), q=2.2, **CLEAN)
    for i, (x, y, z, h, q) in enumerate(((-.045, -.005, Z + .02, .060, .0135), (.040, .000, Z + .02, .085, .0145), (.0, -.022, Z + .02, .038, .0135), (-.165, -.105, .083, .075, .017), (-.120, -.120, .083, .045, .016), (.165, -.100, .083, .055, .018), (.200, -.150, .045, .035, .017), (-.215, -.155, .045, .060, .016), (.105, -.125, .083, .030, .016))): candle(k, x, y, z, h, q, i)
    for x, a in ((.02, 84), (-.02, 96)):  # wheat laid before it
        with k.at(tr(x, -.135, .087) @ rot('z', a) @ rot('y', 0)): herbs_wheat(k)


def herbs_wheat(k):
    with k.share('wheat'):
        for i in range(4): b = -.12 + .08 * i; k.tube([(-.12, b * .06, .004 + .003 * i), (0, 0, .006 + .003 * i), (.10, b * .35, .008 + .002 * i)], .0024, 'rope', 3, (0, 0), low=1, col=(.70, .56, .31), lay=9, **CLEAN); k.lathe([(0, .0), (.0085, .010), (.0095, .030), (.006, .052), (0, .066)], 'grain', 6, .05, M=tr(.095, b * .33, .008 + .002 * i) @ rot('z', math.degrees(b * 2)) @ rot('y', 90), col=(.72, .55, .28), low=1, q=1.2, **CLEAN)


def prayer_stakes(k):
    """Five whittled stakes tied with ribbons, a candle tin on two of them, for the ones who did not reach the camp."""
    red, raw, blue = (.45, .145, .11), (.76, .69, .55), (.25, .30, .36)
    for i, (x, y, h, lean, a, c) in enumerate(((-.27, .06, .66, 4, 20, red), (-.12, -.09, .52, 7, 200, raw), (.04, .08, .78, 3, 100, red), (.19, -.06, .58, 6, 330, blue), (.31, .10, .47, 9, 40, raw))):
        with k.at(tr(x, y, 0) @ rot('z', a) @ rot('y', lean)):
            w = .036 + .004 * (i % 3); k.board(h, w, w * .62, frame((0, 0, -.05), (0, 0, h - .05)), 'wood', tone=('oak', 'grey', 'brown')[i % 3], weather=.6, bend=.006, moss=.35)
            k.blade([(0, w * .62, w * .40), (.018, w * .80, w * .46), (.050, w * .62, w * .36), (.085, .002, .002)], 'wood', tr(0, 0, h - .052) @ rot('y', -90) @ rot('x', 90), tone=('oak', 'grey', 'brown')[i % 3], weather=.6)
            with k.at(tr(0, 0, h - .13) @ sc(w / .036, w / .036, 1)), k.share(f'ribbon{i % 3}'):
                k.bar(np.stack([(.0205 * np.cos(t := np.linspace(0, 2 * math.pi, 9))) * 1.1, .0165 * np.sin(t), t * 0], 1), .030, .004, 'linen', up=np.stack([np.cos(t), np.sin(t), t * 0], 1), closed=True, b=.001, col=c, stain=.5, low=2, **CLEAN)
                for s, ln in ((-1, .21), (1, .15)): u, v = np.meshgrid(np.linspace(-1, 1, 9), np.linspace(0, 1, 25)); k.surf(np.stack([.024 + .016 * np.sin(v * 5 + s) * v + .006 * np.cos(u * 3 + v * 9), s * .012 + u * .013 * (1 - .3 * np.sin(v * 7)) + s * .02 * v, -v * ln], -1), .030, ln, 'linen', 4, col=c, stain=.6, fray='t', bite=.02, **CLEAN)
    cord(k, (-.265, .06, .40), (-.12, -.085, .36), .05); cord(k, (-.12, -.085, .36), (.045, .08, .44), .06); cord(k, (.045, .08, .44), (.19, -.055, .37), .05); cord(k, (.19, -.055, .37), (.305, .10, .33), .04)
    for x, y, s in ((-.02, -.17, 1), (.10, -.19, 2), (.03, -.24, 0)): candle(k, x, y, .0, (.05, .075, .04)[s], .017, s)
    with k.at(tr(-.16, -.21, .008) @ rot('z', 30)): herbs_wheat(k)


def strips():
    """Six bandages over the rail: each a pleated ribbon hanging on both sides, twisted a little by the wind."""
    out = []
    for i, (x, w, a, b) in enumerate(((-.39, .085, .46, .38), (-.27, .070, .30, .52), (-.13, .095, .54, .40), (.03, .075, .42, .50), (.17, .090, .56, .30), (.32, .080, .36, .47))):
        u, v = np.meshgrid(np.linspace(-1, 1, 17), np.linspace(0, 1, 81)); s = v * (a + b + .05) - a; r = .022; hang = np.where(s < 0, s, s - .05); y = np.where(s < 0, -r - .012 * np.sin(-s * 9 + i) * np.minimum(1, -s * 4), np.where(s > .05, r + .012 * np.sin(s * 8 + i) * np.minimum(1, s * 4), -r * np.cos(np.clip(s / .05, 0, 1) * math.pi))); z = np.where((s >= 0) & (s <= .05), .78 + r * np.sin(np.clip(s / .05, 0, 1) * math.pi), .78 - np.abs(hang))
        tw = .5 * np.sin(np.abs(hang) * 5 + i * 1.7) * np.minimum(1, np.abs(hang) * 3); pl = .010 * np.sin(u * 5.5 + i + np.abs(hang) * 3) * np.minimum(1, .3 + np.abs(hang) * 2); narrow = 1 - .22 * np.minimum(1, np.abs(hang) * 3) * (.5 + .5 * np.sin(np.abs(hang) * 7 + i)); X = x + u * w / 2 * narrow * np.cos(tw); out.append((np.stack([X, y + pl + u * w / 2 * np.sin(tw), z], -1), w, a + b + .05))
    return out


def drying_rack(k):
    """Two trestles and a rail; washed bandages, not all of them clean."""
    for s in (-1, 1):
        for q in (-1, 1): k.tube([(s * .47 + s * .02 * q, q * .19, -.02), (s * .46, q * .06, .55), (s * .455, -q * .035, .86)], [.018, .017, .014], 'pole', 7, (0, 1), tone='brown', noise=.04, knots=.7)
        knot(k, (s * .457, 0, .765), (1, 0, 0), .030, 3); k.tube([(s * .47, -.135, .22), (s * .47, .135, .22)], .011, 'pole', 6, (1, 1), tone='brown', low=1)
    k.tube([(-.56, 0, .782), (0, .002, .772), (.56, 0, .782)], [.016, .0165, .015], 'pole', 7, (1, 1), tone='pale', noise=.03); k.tube([(-.50, 0, .235), (.50, 0, .235)], .012, 'pole', 6, (1, 1), tone='brown', low=1)
    for i, (P, w, h) in enumerate(strips()): k.surf(P, w, h, 'linen', 4, col=np.array(LINEN) * (1 - .05 * (i % 3)), stain=.7, fray='bt', bite=.03, blood=[(w * .5, h * .3, .05), (w * .3, h * .75, .04)] if i % 2 else [(w * .6, h * .6, .035)], **CLEAN)


# ------------------------------------------------------------------ the kit

PIECES = dict(tent_a=tent_a, tent_lean=tent_lean, cot=cot, bedroll=bedroll, blanket_heap=blanket_heap, campfire=campfire, tripod_pot=tripod_pot, healing_table=healing_table, basin=basin, crutch=crutch, stool=stool, log_seat=log_seat, medicine_chest=medicine_chest,
              canteens=canteens, satchel=satchel, reliquary=reliquary, prayer_stakes=prayer_stakes, firewood_stack=firewood_stack, drying_rack=drying_rack)
SIMS = dict(tent_a=sim_tent, tent_lean=sim_lean, cot_blanket=sim_cot, blanket_heap=sim_heap, table_cloth=sim_table_cloth, used_bandage=sim_used)
WEATHER = dict(mud=.028, splash=.18, dust=.28, moss=.12)
K.PIECE.update(cot=dict(mud=.02, moss=0), healing_table=dict(mud=.03, splash=.14, moss=0), stool=dict(mud=.02, splash=.12, moss=0), crutch=dict(mud=.004, splash=.05, moss=0), canteens=dict(moss=0), firewood_stack=dict(moss=.35), log_seat=dict(mud=.05, moss=.4))
SHOTS = dict(tent_a=((0, -.05, .50), 6.6, -30, 20), healing_table=((0, 0, .36), 2.9, -26, 26), reliquary=((0, 0, .26), 1.9, -24, 18), campfire=((0, 0, .08), 2.4, -30, 36), cot=((0, 0, .18), 3.4, -48, 28))


def make(k):
    for n, f in PIECES.items():
        with k.new(n): f(k)


if __name__ == '__main__': K.main('camp_kit', make, SIMS, WEATHER, SHOTS)
