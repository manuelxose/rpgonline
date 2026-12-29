"""What makes Caladen a village and not two houses in a wood: crofts, an inn, a barn, a smithy and a church, the well, the cross and the
stalls of its square, fences, gardens and a landing stage. Each is a mould, cut once with its middle at the origin and its floor at FLOOR;
`SET` says where the game sets it down, how turned and on what (homes.py runs it, works.ts lays them out)."""
from forge import *

STRAW = np.array((1.26, 1.05, .74))
FIELD = np.array((1.16, 1.06, .92))  # the stone of the fields round here, warmer than the bridge's
TIMBER, BOARD = np.array((.98, .78, .60)), np.array((1.16, .92, .70))
DRESSED, SHINGLE, SLATE = np.array((1.14, 1.05, .92)), (.98, .66, .47), (.86, .88, .92)
LEAF, EARTH = np.array((.42, .80, .30)), np.array((.34, .235, .165))
at3 = lambda x, y, z: np.array((x, FLOOR + y, z))


def corners(x0, x1, zn, zs): return Wall((x0, zs), (x1, zs)), Wall((x1, zs), (x1, zn)), Wall((x1, zn), (x0, zn)), Wall((x0, zn), (x0, zs))  # south, east, north, west


def leaf(h, W, u0, u1, high, col=(1.0, .82, .66)):
    """A door leaf of upright boards, its ledges and straps, in the plane of the wall."""
    r = h.rnd; n = 4; w = (u1 - u0) / n
    for i in range(n): h.block('oak', W.at(u0 + (i + .5) * w, high / 2 + .03, 0), (w - .012, high + r.uniform(-.03, .02), .06), W.B, np.array(col) * r.uniform(.82, 1.12), .01, .004, r.random(2), mask=.35)
    for v in (.32, high - .28):
        h.block('oak', W.at((u0 + u1) / 2, v, -.05), (u1 - u0 - .06, .13, .045), W.B, np.array(col) * .85, .01, .004, r.random(2), mask=.3); h.block('iron', W.at((u0 + u1) / 2, v, .04), (u1 - u0 - .10, .05, .018), W.B, (.8, .8, .8), .004)
    h.ring('iron', W.at(u1 - .12, high * .52, .06), .06, .012, .8, W.n)


# ---------------------------------------------------------------- walls that still stand
def pane(h, W, u, v, w=.62, high=.66, lit=1., out=.0, shut=True):
    """A lit window of four panes in its frame, a shutter thrown back on either side."""
    r = h.rnd; h.block('glow', W.at(u, v, out + .02), (w, high, .02), W.B, np.array((1., .70, .36)) * lit, .002)
    for k in (-1, 1): h.beam(W.at(u + k * w / 2, v - high / 2 - .08, out + .05), W.at(u + k * w / 2, v + high / 2 + .08, out + .05), .09, .14, TIMBER * .8); h.beam(W.at(u - w / 2 - .08, v + k * high / 2, out + .05), W.at(u + w / 2 + .08, v + k * high / 2, out + .05), .15 if k < 0 else .11, .09, TIMBER * .8)
    h.block('oak', W.at(u, v, out + .045), (.035, high, .03), W.B, TIMBER * .6, .004); h.block('oak', W.at(u, v + .05, out + .045), (w, .035, .03), W.B, TIMBER * .6, .004)
    for k in (-1, 1) if shut else ():
        c = W.at(u + k * (w * .5 + .06), v, out + .08); t = r.uniform(.05, .35); q = W.d * k * math.cos(t) + W.n * math.sin(t)
        for i in range(2): h.block('oak', c + q * (.09 + i * .155), (.145, high + .06, .035), (q, UP, np.cross(q, UP)), np.array((.62, .74, .70)) * r.uniform(.8, 1.1), .008, .004)


def doorway(h, W, a, b, high=1.78, out=.0):
    for u in (a, b): h.beam(W.at(u, 0, out + .03), W.at(u, high + .1, out + .03), .15, .26, TIMBER * .85)
    h.beam(W.at(a - .14, high + .10, out + .04), W.at(b + .14, high + .10, out + .04), .28, .17, TIMBER * .85); leaf(h, Wall(W.at(0, 0, out - .02)[[0, 2]], W.at(W.L, 0, out - .02)[[0, 2]]), a + .06, b - .06, high - .02, BOARD)
    h.block('ashlar', W.at((a + b) / 2, -.06, out + .34), (b - a + .3, .16, .52), W.B, DRESSED * .85, .035, .02)


def framed(h, W, plate, bays, foot=.42, out=0., tone=1.):
    """Lime between timbers, sound: ' ' bare, 'w' a window, 'd' the door, '/' and 'x' braced."""
    r = h.rnd; h.tint = np.array((1.10, 1.0, .86)) * tone * r.uniform(.94, 1.05); doors = [(a, b) for a, b, k in bays if k == 'd']
    for a, b, k in bays:
        if k == 'd': doorway(h, W, a, b, out=out); lo = 1.95
        else: lo = foot
        if plate - lo > .15: h.sheet(W.at, W.n, a, b, lo, plate, 'plaster', out, .1, soot=lambda u, v: float(np.clip(.42 - (v - foot) * 1.1, 0, .4) + nz(u, v, 3.) * .25), wave=.04)
        if k == 'w': pane(h, W, (a + b) / 2, foot + (plate - foot) * .52, min(.62, b - a - .5), min(.68, plate - foot - .5), r.choice((1., .9, .75, .12)), out)
        if k in '/x': h.beam(W.at(a + .1, foot + .1, out + .03), W.at(b - .1, plate - .1, out + .03), .14, .13, TIMBER)
        if k == 'x': h.beam(W.at(b - .1, foot + .1, out + .04), W.at(a + .1, plate - .1, out + .04), .14, .13, TIMBER)
    h.tint = (1., 1., 1.)
    for u in sorted({round(e, 2) for a, b, _ in bays for e in (a, b)}): h.beam(W.at(u, foot - .05, out + .02), W.at(u, plate + .04, out + .02), .19, .20, TIMBER)
    for v, w in ((foot, .16), (plate, .19)):
        for a, b in ([(0, W.L)] if v == plate or not doors else [(0, doors[0][0]), (doors[0][1], W.L)]): h.beam(W.at(a - .08, v, out + .03), W.at(b + .08, v, out + .03), .22, w, TIMBER)


def peak(h, W, plate, top, slot='plaster', out=0.):
    """The gable over the plate: lime and a king post, or boards."""
    L = W.L; edge = lambda u: plate + (top - plate) * (1 - abs(u - L / 2) / (L / 2)) - .05
    if slot == 'plaster': h.tint = np.array((1.06, .97, .83)); h.sheet(W.at, W.n, 0, L, plate, top, 'plaster', out, .1, lambda u, v: v < edge(u) + .08, wave=.04); h.tint = (1., 1., 1.); h.beam(W.at(L / 2, plate, out + .03), W.at(L / 2, top - .1, out + .03), .17, .16, TIMBER); [h.beam(W.at(L * (.5 - .30 * k), plate, out + .03), W.at(L * (.5 - .06 * k), plate + (top - plate) * .62, out + .03), .13, .13, TIMBER) for k in (-1, 1)]
    else:
        n = round(L / .24)
        for i in range(n): u = (i + .5) * L / n; v = edge(u); v > plate + .1 and h.beam(W.at(u, plate - .04, out + .02), W.at(u + h.rnd.normal(0, .01), v, out + .02), L / n - .014, .045, BOARD * h.rnd.uniform(.72, 1.1), mask=.08)


def planked(h, W, lo, hi, gaps=(), out=0.):
    """A wall of upright boards, weathered, one here and there gone."""
    r = h.rnd; n = round(W.L / .25); w = W.L / n
    for i in range(n):
        u = (i + .5) * w
        if any(a < u < b for a, b in gaps) or r.random() < .025: continue
        h.beam(W.at(u, lo + r.uniform(-.03, .03), out), W.at(u + r.normal(0, .012), hi + r.uniform(-.04, .03), out + r.uniform(-.01, .02)), w - .016, .05, BOARD * r.uniform(.62, 1.08), mask=float(np.clip(.06 + nz(u, 1., W.a[0]) * .5, 0, .3)))


def stack(h, x, z, w, d, lo, top, tone=1.):
    """A chimney of field stone from the ground up, its shoulders drawn in, a flat stone over its mouth."""
    r = h.rnd; h.tint = FIELD * tone; sho = lo + (top - lo) * .42
    for y0, y1, inn in ((lo, sho, 0.), (sho, top, .16)):
        for W in corners(x - w / 2 + inn, x + w / 2 - inn, z - d / 2 + inn * .5, z + d / 2 - inn * .5): h.sheet(W.at, W.n, 0, W.L, y0, y1, 'rubble', 0., .2, soot=lambda u, v: float(np.clip((v - top + .7) * .9, 0, .7)))
    h.tint = (1., 1., 1.); h.block('ashlar', at3(x, sho + .03, z), (w + .04, .12, d + .04), None, FIELD * .95, .05, .02); h.block('ashlar', at3(x, top + .04, z), (w - .16, .12, d + .06), None, DRESSED * .8, .04, .02, mask=.3)
    for k in (-1, 1): h.block('ashlar', at3(x + k * (w / 2 - .28), top + .2, z), (.14, .22, d - .14), None, DRESSED * .7, .03, .02, mask=.5)
    h.block('ashlar', at3(x, top + .35, z), (w - .10, .09, d + .02), None, DRESSED * .75, .03, .02, mask=.4)


def coat(h, x0, x1, zn, zs, top, plate, parts=None, rafters=(), fringe=()):
    """A thatched roof, whole unless told otherwise, a roll of straw pegged along its ridge."""
    whole = parts is None; h.sound, h.loose = whole, .3; h.roof(x0, x1, (zn, zs), (zn + zs) / 2, top, plate, rafters, parts or [(x0 - .5, x1 + .5, 0)], fringe); h.sound = False
    a, b = (x0 - .55, x1 + .55) if whole else (min(p[0] for p in parts), max(p[1] for p in parts) - .5); n = max(3, int((b - a) / .16)); z = (zn + zs) / 2; X, T = np.meshgrid(np.linspace(a, b, n), np.linspace(-1.05, 1.05, 7)); s = (top - plate) / ((zs - zn) / 2)
    y = FLOOR + top + .36 - .10 * np.sin((X - x0) / (x1 - x0) * math.pi) - np.sqrt(T * T * .16 + .006) * s + .02 * np.sin(X * 9); h.tint = STRAW; h.grid('straw', np.stack([X, y, z + T * .40], -1)[:, ::-1], STRAW * .86, mask=.05); h.tint = (1., 1., 1.)
    for x in np.arange(a + .15, b - .2, .34):
        for k in (-1, 1): q = lambda u, t: np.array((x + u, FLOOR + top + .385 - .10 * math.sin((x - x0) / (x1 - x0) * math.pi) - math.sqrt(t * t * .16 + .006) * s, z + t * .42)); h.rod(q(0, .15 * k), q(.17, .92 * k), .012, TIMBER * .7, 'oak', 4); h.rod(q(.34, .15 * k), q(.17, .92 * k), .012, TIMBER * .7, 'oak', 4)


def shed_roof(h, x0, x1, zn, zs, plate, top, tint, over=.4, gone=None):
    """Two slopes of shingles or slate over their rafters' ends."""
    z = (zn + zs) / 2; e = over * (top - plate) / ((zs - zn) / 2); A, B = [(x0 - .35, FLOOR + plate - e, s) for s in (zs + over, zn - over)]; h.tint = tint; R0, R1 = at3(x0 - .35, top, z), at3(x1 + .35, top, z)
    h.slates(A, (x1 + .35, A[1], A[2]), R1, R0, gone); h.slates((x1 + .35, B[1], B[2]), B, R0, R1, gone); h.tint = (1., 1., 1.)
    for x in (x0 - .33, x1 + .33):
        for s in (zs + over, zn - over): h.beam((x, FLOOR + plate - e - .05, s), (x, FLOOR + top - .04, z), .06, .20, TIMBER * .8)
    for x in np.arange(x0 - .2, x1 + .3, .23): h.block('slate', at3(x, top + .06, z), (.215, .05, .30), None, np.array(tint) * h.rnd.uniform(.7, 1.05), .01, .01)
    for x in np.arange(x0 + .2, x1, .6): [h.beam((x, FLOOR + plate - e * .9 - .1, s), (x, FLOOR + plate + .1, s - math.copysign(over + .3, s - z)), .09, .11, TIMBER * .7) for s in (zs + over - .04, zn - over + .04)]


# ---------------------------------------------------------------- houses
def croft(h, burning=False):
    """A family's house: 5.6 by 4, its door to the south, the chimney at its west end."""
    x0, x1, zn, zs, pl, top = -2.8, 2.8, -2., 2., 1.95, 3.85; S, E, N, O = corners(x0, x1, zn, zs)
    h.block('ashlar', at3(0, -.9, 0), (5.5, 1.8, 3.9), col=(.30, .27, .24), bevel=.08)
    for W, bays in ((S, [(.1, 1.55, 'w'), (1.55, 2.5, 'd'), (2.5, 4.05, 'w'), (4.05, 5.5, '/')]), (E, [(.1, 1.3, '/'), (1.3, 2.7, 'w'), (2.7, 3.9, ' ')]), (N, [(.1, 1.9, 'x'), (1.9, 3.7, 'w'), (3.7, 5.5, ' ')]), (O, [(.1, 1.3, ' '), (1.3, 2.7, ' '), (2.7, 3.9, 'x')])): h.plinth(W, [(a, b) for a, b, k in bays if k == 'd']); framed(h, W, pl, bays)
    peak(h, E, pl, top); peak(h, O, pl, top, 'boards'); stack(h, x0 - .30, .1, 1.15, .8, -.6, top + .75)
    if not burning: coat(h, x0, x1, zn, zs, top, pl); h.smoke += [[x0 - .3, FLOOR + top + 1.5, .1, .45]]; return
    coat(h, x0, x1, zn, zs, top, pl, [(x0 - .5, .7, 1)], [(q, .7 + .3 * (i % 2), 1 if i % 3 else .5) for i, q in enumerate(np.linspace(.2, x1, 6))], [(.5, 2.3, .6)]); h.boards(0, zn + .1, x1 - .1, zs - .1, burnt=((1.6, .2, 1.6),))
    h.fires += [[x, FLOOR + top - .1, 0, s] for x, s in ((.7, 1.3), (1.6, 1.15), (2.5, .85))] + [[1.0, FLOOR + 2.7, 1.2, .9], [2.7, FLOOR + 2.0, -1., .8]]; h.glow += [[1.5, FLOOR + 3.4, .2, 17.]]; h.smoke += [[1.4, FLOOR + top + .6, 0, 1.3]]


def hut(h):
    """A low cottar's hut and the oven its neighbours share."""
    x0, x1, zn, zs, pl, top = -2.0, 2.0, -1.5, 1.5, 1.5, 2.8; S, E, N, O = corners(x0, x1, zn, zs); h.block('ashlar', at3(0, -.9, 0), (3.9, 1.8, 2.9), col=(.30, .27, .24), bevel=.08)
    for W, bays in ((S, [(.1, 1.4, 'w'), (1.4, 2.3, 'd'), (2.3, 3.9, ' ')]), (E, [(.1, 1.5, ' '), (1.5, 2.9, 'w')]), (N, [(.1, 2., '/'), (2., 3.9, ' ')]), (O, [(.1, 1.5, ' '), (1.5, 2.9, '/')])):
        h.plinth(W, [(a, b) for a, b, k in bays if k == 'd'], .36); framed(h, W, pl if W is not S else pl + .02, [(a, b, k) for a, b, k in bays if k != 'd'], .36, tone=.95)
    leaf(h, Wall((x0, zs + .03), (x1, zs + .03)), 1.48, 2.24, 1.36, BOARD); peak(h, E, pl, top, 'boards'); peak(h, O, pl, top); coat(h, x0, x1, zn, zs, top, pl)
    U, V = np.meshgrid(np.linspace(0, 2 * math.pi, 18), np.linspace(0, math.pi / 2, 8)); h.tint = (1.02, .82, .64); h.grid('adobe', np.stack([2.95 + .66 * np.cos(V) * np.cos(U), FLOOR + .55 + .62 * np.sin(V), .55 + .66 * np.cos(V) * np.sin(U)], -1), np.array((1.02, .82, .64)), closed=False, flip=True, mask=.12)
    h.tint = FIELD
    for W in corners(2.25, 3.65, -.15, 1.25): h.sheet(W.at, W.n, 0, W.L, -.6, .56, 'rubble', .02, .2)
    h.tint = (1., 1., 1.); h.block('ashlar', at3(2.95, .55, .55), (1.5, .09, 1.5), None, DRESSED * .8, .04, .02); h.block('ashlar', at3(2.95, .78, 1.22), (.62, .5, .16), None, DRESSED * .75, .05, .02, mask=.6); h.block('glow', at3(2.95, .74, 1.305), (.34, .3, .02), None, (1., .5, .2), .002); h.glow += [[2.95, FLOOR + .8, 1.9, 2.4]]


def inn(h):
    """The inn on the square: stone below, two rooms wide; the upper floor juts out over the street under a roof of shingles."""
    x0, x1, zn, zs, mid, pl, top = -3.8, 3.8, -2.4, 2.4, 2.15, 3.95, 5.9; o = .34; W4 = corners(x0, x1, zn, zs); V4 = corners(x0 - .1, x1 + .1, zn - .1, zs + o)
    h.block('ashlar', at3(0, -.9, 0), (7.5, 1.8, 4.7), col=(.30, .27, .24), bevel=.08); door, wins = (3.15, 4.25), {0: (1.0, 2.2, 5.3, 6.6), 1: (1.4, 3.4), 2: (1.6, 5.8), 3: (2.4,)}
    for i, W in enumerate(W4):
        h.tint = FIELD; holes = [(u - .33, u + .33, .85, 1.6) for u in wins[i]] + ([(door[0], door[1], -.7, 1.85)] if i == 0 else []); h.sheet(W.at, W.n, 0, W.L, -.62, mid, 'rubble', .06, .3, lambda u, v, H=holes: not any(a < u < b and c < v < d for a, b, c, d in H), soot=lambda u, v: float(np.clip(.4 - v * .5, 0, .4))); h.tint = (1., 1., 1.)
        for u in wins[i]: pane(h, W, u, 1.22, .62, .7, h.rnd.choice((1., 1., .8)), .0, i != 1); h.block('ashlar', W.at(u, 1.70, .06), (.95, .17, .2), W.B, DRESSED, .03, .02)
        for v in np.arange(-.3, mid - .2, .36): [h.block('ashlar', W.at(u + s * (.13 + .07 * (int(v * 9) % 2)), v + .17, -.05), (.34 + .14 * (int(v * 9) % 2), .34, .34), W.B, DRESSED * h.rnd.uniform(.82, 1.08), .04, .02) for u, s in ((-.04, 1), (W.L + .04, -1))]
    doorway(h, W4[0], *door, 1.72, .03)
    for x in np.arange(x0 + .15, x1, .5): h.beam((x, FLOOR + mid + .08, zs - .6), (x, FLOOR + mid + .08, zs + o + .08), .15, .18, TIMBER * .9)
    for x in (x0 + .1, -1.0, 1.0, x1 - .1): h.beam((x, FLOOR + mid - .55, zs + .08), (x, FLOOR + mid - .02, zs + o), .12, .13, TIMBER)
    L = V4[0].L; framed(h, V4[0], pl, [(.1, 1.3, 'x'), (1.3, 2.6, 'w'), (2.6, 3.9, '/'), (3.9, 5.2, 'w'), (5.2, 6.5, 'x'), (6.5, L - .1, 'w')], mid + .24); D = V4[1].L
    for W in V4[1::2]: framed(h, W, pl, [(.1, D * .33, '/'), (D * .33, D * .67, 'w'), (D * .67, D - .1, 'x')], mid + .24); peak(h, W, pl, top)
    framed(h, V4[2], pl, [(.1, 2., ' '), (2., 3.9, 'w'), (3.9, 5.8, 'x'), (5.8, L - .1, 'w')], mid + .24); shed_roof(h, x0 - .1, x1 + .1, zn - .1, zs + o, pl, top, SHINGLE); stack(h, x0 + .9, -.5, .95, .8, pl, top + .8); stack(h, x1 - .5, -.9, .9, .75, pl, top + .65)
    p = at3(1.6, 3.1, zs + o); h.rod(p, p + (0, 0, 1.05), .022, .8); h.rod(p - (0, .45, 0), p + (0, 0, .8), .014, .8)  # its sign: a white swan on blue
    h.block('oak', p + (0, -.42, .62), (.05, .58, .72), None, BOARD * .7, .02); h.block('cloth', p + (0, -.42, .62), (.058, .50, .64), None, (.05, .11, .26), .004); [h.rock('adobe', p + np.array(q), s, k, (9, 6), .05, (1.7, 1.6, 1.4)) for k, (q, s) in enumerate((((0, -.48, .60), (.075, .17, .32)), ((0, -.36, .75), (.07, .22, .06)), ((0, -.26, .79), (.07, .07, .13))))]
    h.smoke += [[x0 + .9, FLOOR + top + 1.5, -.5, .5]]; h.glow += [[1.0, FLOOR + 1.6, zs + 1., 3.]]
    for x in (-2.6, 2.6): h.block('oak', at3(x, .42, zs + .75), (1.5, .07, .34), None, BOARD, .012, .005); [h.block('oak', at3(x + k * .6, .2, zs + .75), (.08, .44, .3), None, TIMBER, .012) for k in (-1, 1)]


def barn(h):
    """The tithe barn: boards on a stone foot, its doors open on the hay."""
    x0, x1, zn, zs, pl, top = -3.6, 3.6, -2.4, 2.4, 2.3, 4.7; S, E, N, O = corners(x0, x1, zn, zs); gap = (2.5, 4.7); h.block('ashlar', at3(0, -.9, 0), (7.1, 1.8, 4.7), col=(.30, .27, .24), bevel=.08)
    for W in (S, E, N, O):
        g = [gap] if W is S else []; h.plinth(W, g, .4); planked(h, W, .36, pl, g, .02)
        for u in np.linspace(0, W.L, 5 if W.L > 6 else 4): any(a + .1 < u < b - .1 for a, b in g) or h.beam(W.at(u, 0, .05), W.at(u, pl + .05, .05), .2, .2, TIMBER)
        h.beam(W.at(-.1, pl, .04), W.at(W.L + .1, pl, .04), .22, .2, TIMBER); [h.beam(W.at(a, 1.3, .06), W.at(b, 1.3, .06), .1, .14, TIMBER) for a, b in ([(0, gap[0]), (gap[1], W.L)] if g else [(0, W.L)])]
    peak(h, E, pl, top, 'boards', .02); peak(h, O, pl, top, 'boards', .02); h.block('oak', at3(0, 1.1, -.6), (7., 2.2, .05), None, BOARD * .25, .01)
    for k, a in ((-1, 2.0), (1, 1.75)):  # the great doors, thrown back
        c = S.at(gap[0] if k < 0 else gap[1], 0, .12); q = np.array((k * -math.cos(a), 0, math.sin(a)))
        for i in range(4): h.beam(c + q * (.14 + i * .27) + UP * .08, c + q * (.14 + i * .27) + UP * 2.12, .255, .05, BOARD * h.rnd.uniform(.7, 1.05))
        for v in (.4, 1.8): h.beam(c + q * .05 + UP * v + W.n * .03, c + q * 1.08 + UP * v + W.n * .03, .12, .05, TIMBER)
    hay(h, (0., 0., .9), 1.15, 1.25, 260); coat(h, x0, x1, zn, zs, top, pl)
    for z in (-.35, .35): h.beam(at3(x1 + .1, 2.7, z), at3(x1 + .1, 3.7, z), .1, .12, TIMBER)
    h.block('oak', at3(x1 + .07, 3.2, 0), (.04, .95, .6), None, (.1, .08, .06), .01); h.beam(at3(x1 - .3, 4.05, 0), at3(x1 + 1.0, 4.05, 0), .13, .15, TIMBER); h.rod(at3(x1 + .85, 2.2, 0), at3(x1 + .85, 4.0, 0), .018, (1., .85, .6), 'oak', 5)


def hay(h, at, rad, high, n):
    """A heap of it."""
    r = h.rnd; k = np.linspace(0, 1, 8); U, K = np.meshgrid(np.linspace(0, 2 * math.pi, 20, endpoint=False), k); R = rad * np.sqrt(np.clip(1 - K ** 2.2, 0, 1)) * (1 + .10 * np.sin(U * 3 + at[0]) + .06 * np.sin(U * 7 + K * 5)); P = np.stack([at[0] + R * np.cos(U), FLOOR + at[1] + high * K, at[2] + R * np.sin(U)], -1); h.grid('straw', P, STRAW * .92, closed=True, flip=True, mask=.03)
    a, v = r.uniform(0, 6.283, n), r.uniform(0, .97, n); q = rad * np.sqrt(np.clip(1 - v ** 2.2, 0, 1)); D = np.column_stack([np.cos(a), np.zeros(n), np.sin(a)]); h.straws(np.array((at[0], FLOOR + at[1], at[2])) + D * q[:, None] + UP * (high * v)[:, None], D * .55 - UP * .5 + r.normal(0, .35, (n, 3)), .34, .02, w=.022)
    a, q = r.uniform(0, 6.283, n // 2), rad * r.uniform(.95, 1.45, n // 2); h.straws(np.column_stack([at[0] + q * np.cos(a), np.full(n // 2, FLOOR + at[1] + .03), at[2] + q * np.sin(a)]), np.column_stack([r.normal(0, 1, n // 2), np.full(n // 2, .05), r.normal(0, 1, n // 2)]), .3, .05, w=.022, sag=.05)


def rick(h):
    """A stack of hay round its pole."""
    hay(h, (0, -.1, 0), 1.15, 2.1, 520); h.rod(at3(0, 1.6, 0), at3(.03, 2.65, .02), .045, TIMBER, 'oak'); [h.rod(at3(1.3, -.1, .4), at3(.78, 1.5, .2), .022, BOARD, 'oak')]


def smithy(h):
    """Open to the street: a stone hearth with its coals alight under a hood, the anvil on its block, the grindstone."""
    x0, x1, zn, zs, pl, top = -2.5, 2.5, -1.7, 1.7, 2.1, 3.3; S, E, N, O = corners(x0, x1, zn, zs); h.block('ashlar', at3(0, -.93, 0), (5.1, 1.8, 3.5), col=np.array(FIELD) * .55, bevel=.08)
    for W in (E, N, O): h.plinth(W, (), .5); planked(h, W, .46, pl, (), .02); h.beam(W.at(-.1, pl, .02), W.at(W.L + .1, pl, .02), .2, .18, TIMBER)
    for x in (x0, -.85, .85, x1): h.beam(at3(x, -.1, zs), at3(x, pl, zs), .21, .21, TIMBER); x in (x0, x1) or [h.beam(at3(x, pl - .6, zs), at3(x + k * .5, pl - .06, zs), .11, .12, TIMBER) for k in (-1, 1)]
    h.beam(at3(x0 - .2, pl, zs), at3(x1 + .2, pl, zs), .22, .2, TIMBER); peak(h, E, pl, top, 'boards'); peak(h, O, pl, top, 'boards'); shed_roof(h, x0, x1, zn, zs, pl, top, SHINGLE)
    h.tint = FIELD * .8
    for W in corners(-1.9, -.4, -1.35, -.35): h.sheet(W.at, W.n, 0, W.L, -.1, .82, 'rubble', .02, .2, soot=.35)
    h.tint = (1., 1., 1.); h.block('ashlar', at3(-1.15, .84, -.85), (1.6, .1, 1.1), None, DRESSED * .5, .03, .02, mask=.6); [h.rock('ashlar', at3(-1.15 + h.rnd.uniform(-.4, .4), .92, -.8 + h.rnd.uniform(-.25, .25)), (.16, .12, .15), i, (7, 5), .3, (.25, .2, .18)) for i in range(16)]; h.block('glow', at3(-1.15, .93, -.8), (.62, .06, .42), None, (1.3, .42, .10), .02)
    stack(h, -1.15, -1.2, 1.1, .7, 1.75, top + 1.0, .8); h.fires += [[-1.15, FLOOR + .95, -.8, .42]]; h.glow += [[-1.0, FLOOR + 1.25, -.1, 7.5]]; h.smoke += [[-1.15, FLOOR + top + 1.6, -1.2, .7]]
    h.turned('oak', at3(.55, -.05, .35), [(.001, 0), (.27, 0), (.25, .52), (.001, .52)], TIMBER * .8, 12); h.block('iron', at3(.55, .60, .35), (.5, .13, .2), None, 1.1, .03); h.block('iron', at3(.55, .50, .35), (.24, .14, .15), None, .9, .02); h.turned('iron', at3(.79, .62, .35), [(.075, 0), (.05, .16), (.001, .3)], 1.1, 8, (1, 0, 0))
    h.turned('grey', at3(2.0, .62, .55), [(.001, -.06), (.36, -.06), (.36, .06), (.001, .06)], (.95, .9, .82), 20, (1, 0, 0)); [h.beam(at3(2.0 + k * .16, 0, .35), at3(2.0 + k * .16, .68, .55), .07, .08, TIMBER) for k in (-1, 1)]
    for i, x in enumerate(np.arange(.2, 2.2, .3)): h.rod(at3(x, 1.65, -1.58), at3(x, 1.05 + .1 * (i % 3), -1.56), .018, .9); h.block('iron', at3(x, 1.02 + .1 * (i % 3), -1.56), (.13, .07, .05), None, 1., .008)
    for x, w in ((1.45, .9),): h.block('oak', at3(x, .3, -1.0), (w, .4, .5), None, BOARD * .7, .02, .01); h.block('ashlar', at3(x, .46, -1.0), (w - .14, .1, .36), None, (.10, .12, .14), .01)


def church(h):
    """The village church: a nave of field stone under slate, its square tower over the road with the belfry alight."""
    r = h.rnd; h.block('ashlar', at3(-3.6, -.9, 0), (7.5, 1.9, 4.7), col=(.30, .27, .24), bevel=.08); eave, ridge, line = 2.9, 5.3, 7.7; S, E, N, O = corners(-7.4, .1, -2.35, 2.35); lights = (1.2, 3.3, 5.4)
    arch = lambda u, v, c, w, lo, sp: abs(u - c) < w and lo < v < sp + math.sqrt(max(0, w * w - (u - c) ** 2))
    def hewn(W, lo, hi, holes=(), quoin=True, soot=0.):
        h.tint = FIELD; h.sheet(W.at, W.n, 0, W.L, lo, hi, 'rubble', 0., .35, lambda u, v: not any(arch(u, v, *q) for q in holes), soot=soot); h.tint = (1., 1., 1.)
        for k, v in enumerate(np.arange(lo, hi - .2, .40)) if quoin else ():
            for u, s in ((0, 1), (W.L, -1)): l = .52 if k % 2 else .32; h.block('ashlar', W.at(u + s * (l / 2 - .05), v + .2, -.10), (l, .385, .34), W.B, DRESSED * r.uniform(.82, 1.1), .04, .02, mask=.0 if v < 5 else .3)
        for c, w, a, sp in holes:  # a ring of dressed stone round each opening
            n = 7
            for i in range(n): t = math.pi * (i + .5) / n; o = W.d * math.cos(t) + UP * math.sin(t); h.block('ashlar', W.at(c, sp, .0) + o * (w + .10), (math.pi * (w + .1) / n - .01, .22, .34), (np.cross(o, W.n), o, W.n), DRESSED * r.uniform(.9, 1.1), .02, .01)
            for s in (-1, 1): [h.block('ashlar', W.at(c + s * (w + .1), v, .0), (.22 + .1 * (j % 2), .3, .34), W.B, DRESSED * r.uniform(.88, 1.08), .025, .01) for j, v in enumerate(np.arange(a + .15, sp, .31))]
    for W in (S, N):
        hewn(W, -.7, eave, [(u, .24, 1.15, 2.05) for u in lights])
        for u in lights: h.block('glow', W.at(u, 1.68, -.16), (.5, 1.2, .02), W.B, (1., .58, .24), .002); h.beam(W.at(u, 1.1, -.1), W.at(u, 2.3, -.1), .05, .06, slot='grey', col=DRESSED); h.block('ashlar', W.at(u, 1.06, .06), (.72, .12, .34), W.B, DRESSED, .03, .01)
        for u in (.15, 2.25, 4.35, 6.4): [h.block('ashlar', W.at(u, (y0 + y1) / 2, .14 + d / 2), (.46, y1 - y0, d), W.B, DRESSED * r.uniform(.72, .9), .05, .03) for y0, y1, d in ((-.7, 1.1, .55), (1.1, 2.3, .32))]; h.faces('grey', [(W.at(u - .23, 1.1, .69), W.at(u + .23, 1.1, .69), W.at(u + .23, 1.45, .4), W.at(u - .23, 1.45, .4)), (W.at(u - .23, 2.3, .46), W.at(u + .23, 2.3, .46), W.at(u + .23, 2.6, .0), W.at(u - .23, 2.6, .0))], DRESSED)
    h.tint = FIELD; edge = lambda u: eave + (ridge - eave) * (1 - abs(u - O.L / 2) / (O.L / 2)); h.sheet(O.at, O.n, 0, O.L, -.7, ridge, 'rubble', 0., .35, lambda u, v: v < edge(u) + .05 and not math.hypot(u - O.L / 2, v - 3.3) < .42); h.tint = (1., 1., 1.); h.block('glow', O.at(O.L / 2, 3.3, -.2), (.9, .9, .02), O.B, (.9, .5, .25), .002)
    shed_roof(h, -7.4, -.2, -2.35, 2.35, eave, ridge, SLATE, .3, lambda q: math.hypot(q[0] + 1.6, (q[1] - FLOOR - 4.4) * 1.2) + nz(q[0] * 1.6, q[2] * 1.6, 2.) * 1.1 < 1.05 and q[2] > 0)
    for x in np.linspace(-2.6, -.6, 5): h.beam(at3(x, eave - .1, 2.5), at3(x, ridge - .1, 0), .1, .13, CHAR, mask=.9)
    # the tower
    T = corners(0, 3.3, -1.65, 1.65)
    for i, W in enumerate(T):
        hewn(W, -.7, line, [(1.65, .55, 6.0, 6.75)] + ([(1.65, .52, -.7, 1.35)] if i == 1 else [(1.65, .17, 3.9, 4.6)] if i != 3 else []), soot=lambda u, v: float(np.clip((v - 6.3) * .55 + nz(u, v, i) * .4, 0, .85)) if v > 5.4 else 0.)
        if i in (0, 2): h.block('glow', W.at(1.65, 4.3, -.2), (.34, .9, .02), W.B, (1., .6, .28), .002)
        for v, o in ((-.1, .16), (3.35, .09), (5.6, .11), (line, .14)):
            for u in np.arange(-o + .3, 3.3 + o, .6): h.block('ashlar', W.at(u, v, o - .16), (.585, .17, .42), W.B, DRESSED * r.uniform(.85, 1.1), .045, .015, mask=.4 if v > 5 else 0.)
    D = T[1]; leaf(h, Wall(D.at(0, 0, -.22)[[0, 2]], D.at(D.L, 0, -.22)[[0, 2]]), 1.13, 1.66, 1.8, BOARD); h.block('ashlar', D.at(1.9, .9, -.5), (.6, 1.9, .05), D.B, (.05, .04, .035), .01)
    for k, w in enumerate((1.6, 2.1)): h.block('ashlar', D.at(1.65, -.10 - k * .17, .35 + k * .3), (w, .17, .6 + k * .1), D.B, DRESSED * .85, .04, .02)
    h.block('oak', at3(1.65, 5.75, 0), (3., .14, 3.), None, CHAR, .02, mask=.6); h.beam(at3(1.65, 7.25, -1.5), at3(1.65, 7.25, 1.5), .22, .24, CHAR, mask=.7); h.turned('iron', at3(1.65, 6.2, 0), [(.50, 0), (.43, .10), (.33, .5), (.24, .78), (.001, .9)], np.array((1.5, 1.1, .6)), 18)
    q = [at3(a, line + .06, b) for a, b in ((-.28, 1.93), (3.58, 1.93), (3.58, -1.93), (-.28, -1.93))]; tip = at3(1.72, line + 3.3, .06); h.tint = SLATE
    for i in range(4): h.slates(q[i], q[(i + 1) % 4], tip, tip, lambda p, i=i: (p[1] - FLOOR - line) / 3.3 + nz(p[0] * 1.3, p[2] * 1.3 + i, p[1]) * 1.2 > (.62, .34, .80, .85)[i])
    h.tint = (1., 1., 1.)
    for i in range(4):
        a, b = q[i], q[(i + 1) % 4]; h.beam(a, tip, .15, .17, CHAR, mask=.9)
        for t in (.25, .5, .75): e = (a + (b - a) * t) * .06 + (a + (b - a) * t) * .94; h.beam(e, e + (tip - e) * r.uniform(.6, .96), .10, .12, CHAR, mask=.95)
        for t in (.35, .65): h.beam(a + (tip - a) * t, b + (tip - b) * t, .08, .10, CHAR, mask=.95)
    h.rod(tip - UP * .2, tip + UP * 1.15, .03, .8); h.beam(tip + UP * .8 - np.array((.26, .02, 0)), tip + UP * .8 + np.array((.26, -.02, 0)), .05, .05, .8, 'iron')
    h.fires += [[*at3(x, line + y, z), s] for x, y, z, s in ((1.7, 1.9, .3, 1.7), (2.5, 1.2, .5, 1.35), (.8, 1.0, .9, 1.25), (2.6, .5, -.8, 1.2), (1.0, .4, -.9, 1.1), (1.65, -1.6, 1.3, .9))] + [[*at3(-1.6, 4.5, .9), 1.1], [*at3(-2.3, 3.9, 1.3), .8]]
    h.glow += [[*at3(1.7, line + 1.6, .5), 38.], [*at3(-1.7, 4.6, 1.2), 12.]]; h.smoke += [[*at3(1.7, line + 3.2, 0), 2.0], [*at3(-1.8, 5.4, .4), 1.1]]


def graves(h):
    """Six of the village's dead, their stones leaning."""
    r = h.rnd
    for i, (x, z) in enumerate(((-1.5, -.7), (-.4, -.75), (.8, -.6), (-1.3, .9), (0., 1.0), (1.3, .85))):
        a = r.normal(0, .12); B = np.array(((math.cos(a), math.sin(a), 0), (-math.sin(a), math.cos(a), .10), (0, -.10, 1.))); c = DRESSED * r.uniform(.62, .85)
        if i % 3 == 1: h.block('ashlar', at3(x, .36, z), (.13, .92, .12), B, c, .025, .015); h.block('ashlar', at3(x, .56, z), (.52, .13, .12), B, c, .025, .015)
        else: h.block('ashlar', at3(x, .26, z), (.46, .72, .12), B, c, .03, .02); h.block('ashlar', at3(x, .64, z), (.30, .14, .12), B, c, .05, .02)
        U, V = np.meshgrid(np.linspace(-1, 1, 8), np.linspace(-1, 1, 6)); h.grid('adobe', np.stack([x + U * .32, FLOOR - .05 + .17 * np.sqrt(np.clip(1 - np.maximum(U ** 4, V ** 4), 0, 1)), z + .72 + V * .52], -1)[:, ::-1], EARTH * r.uniform(.9, 1.3))


# ---------------------------------------------------------------- the square and the lanes
def well(h):
    r = h.rnd; h.tint = FIELD * 1.05; h.drum(0, 0, .56, FLOOR - .5, FLOOR + .78); h.tint = (1., 1., 1.); h.turned('ashlar', at3(0, .3, 0), [(.40, .45), (.40, 0), (.001, 0)], (.10, .12, .15), 16)
    for i in range(11): a = i * 2 * math.pi / 11; k = np.array((math.cos(a), 0, math.sin(a))); h.block('ashlar', at3(0, .80, 0) + k * .50, (.29, .13, .30), (np.cross(UP, k), UP, k), DRESSED * r.uniform(.85, 1.1), .035, .02)
    for s in (-1, 1): h.beam(at3(s * .60, 0, 0), at3(s * .60, 2.0, 0), .13, .13, TIMBER); h.beam(at3(s * .62, 2.0, -.62), at3(s * .62, 2.0, .62), .1, .1, TIMBER); h.beam(at3(s * .60, 1.5, .05), at3(s * .6, 1.96, .45), .07, .08, TIMBER)
    h.turned('oak', at3(-.66, 1.28, 0), [(.001, 0), (.085, 0), (.085, 1.32), (.001, 1.32)], BOARD, 10, (1, 0, 0)); h.tube('straw', [at3(.05 + .035 * math.sin(i * 1.4), 1.28 + .10 * math.cos(i * .9), .10 * math.sin(i * .9)) for i in range(40)] + [at3(.08, 1.18, .1), at3(.08, .98, .1)], .017, (1.3, 1.1, .8), 5); h.rod(at3(.66, 1.28, 0), at3(.71, 1.28, 0), .02, .9); h.rod(at3(.71, 1.28, 0), at3(.71, 1.02, .08), .02, .9)
    pail(h, .08, .80, .1); pail(h, -.5, .0, .66, .3); shed_roof(h, -.55, .55, -.42, .42, 2.05, 2.62, SHINGLE, .28)


def pail(h, x, y, z, lean=0.):
    k = unit(np.array((lean, 1., lean * .5))); h.turned('oak', at3(x, y, z), [(.001, .02), (.12, .02), (.15, 0), (.17, .3), (.145, .3), (.125, .05)], BOARD * .9, 12, k); [h.ring('iron', at3(x, y, z) + k * v, .155 + v * .05, .009, .8, k, 14, 4) for v in (.06, .22)]; h.ring('iron', at3(x, y, z) + k * .3, .15, .008, .8, (1, 0, 0), 14, 4)


def cross(h):
    """The wayside cross that gives the crossing its name, three worn steps under it."""
    r = h.rnd
    for i, (w, y) in enumerate(((1.62, .02), (1.18, .20), (.78, .38))): [h.block('ashlar', at3((a - .5) * w / 2 * 1.0, y, (b - .5) * w / 2), (w / 2 - .012, .20, w / 2 - .012), None, DRESSED * r.uniform(.72, .95), .05, .03) for a in (0, 1) for b in (0, 1)]
    h.block('ashlar', at3(0, .62, 0), (.44, .32, .44), None, DRESSED * .9, .05, .02); h.turned('ashlar', at3(0, .76, 0), [(.17, 0), (.15, .08), (.115, .16), (.10, 1.55), (.14, 1.62), (.14, 1.70), (.001, 1.70)], DRESSED * .95, 8)
    h.block('ashlar', at3(0, 2.82, 0), (.17, .84, .14), None, DRESSED, .03, .015); h.block('ashlar', at3(0, 2.92, 0), (.74, .17, .14), None, DRESSED, .03, .015); h.ring('grey', at3(0, 2.92, 0), .25, .045, DRESSED * .95, (0, 0, 1), 20, 6)


def stall(h, stripes=((.42, .055, .04), (.60, .52, .40))):
    """A stall under its awning, half its wares on the ground."""
    r = h.rnd
    for x in (-1.15, 1.15): h.beam(at3(x, -.1, .45), at3(x, 2.05, .45), .08, .08, TIMBER); h.beam(at3(x, -.1, -.45), at3(x, 1.72, -.45), .08, .08, TIMBER)
    for z in (-.33, -.11, .11, .33): h.block('oak', at3(0, .84, z), (2.4, .05, .205), None, BOARD * r.uniform(.8, 1.1), .01, .005)
    h.block('oak', at3(0, .5, .40), (2.3, .6, .04), None, BOARD * .7, .01, .005); U, V = np.meshgrid(np.linspace(-1.4, 1.4, 29), np.linspace(0, 1, 12)); y = 2.12 - .50 * V - .09 * np.sin(np.pi * np.clip((U + 1.15) / 2.3, 0, 1)) * np.sin(np.pi * V) - .16 * (V > .93) * (1 + .5 * np.sin(U * 9)); P = np.stack([U, FLOOR + y, .72 - 1.45 * V], -1); c = np.array(stripes)[(np.floor((U + 1.4) / .2).astype(int) % 2)]; h.grid('cloth', P, c, flip=True)
    for x, z, col, n, s in ((-.85, 0, (1.0, .20, .10), 14, .10), (-.28, .05, (.55, .85, .30), 6, .19), (.32, 0, (1.25, .80, .42), 6, .17), (.88, .05, (.95, .62, .22), 12, .11)):
        h.block('oak', at3(x, .91, z), (.5, .08, .56), None, BOARD * .75, .01, .005); [h.rock('adobe', at3(x + r.uniform(-.18, .18), .97 + s * .3 + r.uniform(0, .07), z + r.uniform(-.2, .2)), np.array((1, .85, 1)) * s * r.uniform(.8, 1.1), i, (8, 5), .08, np.array(col) * r.uniform(.8, 1.15)) for i in range(n)]
    for i in range(9): h.rock('adobe', at3(r.uniform(-1.2, 1.2), .05, r.uniform(.6, 1.0)), (.10, .09, .10), i + 30, (7, 5), .08, np.array(((1.0, .20, .10), (.95, .62, .22))[i % 2]) * r.uniform(.8, 1.1))


def wattle(h):
    """Two paces of hurdle fence: split hazel woven round stakes."""
    r = h.rnd; X = np.linspace(-1., 1., 6)
    for x in X: h.rod(at3(x, -.3, 0), at3(x + r.normal(0, .02), r.uniform(.88, 1.06), r.normal(0, .02)), .030, TIMBER * r.uniform(.8, 1.1), 'oak', 6)
    for k, v in enumerate(np.arange(.08, .86, .095)): u = np.linspace(-1.06, 1.06, 12); h.tube('oak', np.column_stack([u, FLOOR + v + .018 * np.sin(u * 5 + k * 2) + r.normal(0, .008, 12), .038 * np.cos((u + 1) * math.pi / .4 + k * math.pi)]), .026, BOARD * r.uniform(.62, 1.05), 4)


def drystone(h):
    """Two paces of dry stone wall, its head of stones on edge."""
    r = h.rnd; h.tint = FIELD * .95; W = Wall((-1.02, 0), (1.02, 0)); h.faced(W, 0, W.L, -.35, .70, 'rubble', .42); h.tint = (1., 1., 1.); u = 0.
    while u < W.L - .05: l = min(r.uniform(.14, .26), W.L - u); h.block('ashlar', W.at(u + l / 2, .76 + r.uniform(-.02, .03), 0), (l - .014, r.uniform(.20, .28), .42), W.B, FIELD * r.uniform(.72, 1.08), .05, .035); u += l


def yard_gate(h):
    for x in (-.95, .95): h.beam(at3(x, -.3, 0), at3(x, 1.25, 0), .14, .14, TIMBER)
    for v in (.25, .5, .75, .98): h.beam(at3(-.86, v, .05), at3(.86, v, .05), .035, .09, BOARD * .9)
    h.beam(at3(-.86, .2, .08), at3(.86, 1.0, .08), .035, .09, BOARD * .8); [h.beam(at3(x, .15, .08), at3(x, 1.08, .08), .04, .10, BOARD * .85) for x in (-.82, 0, .82)]


def bed(h, kind=0):
    """A raised bed: earth drawn up in two ridges, cabbages or leeks along them."""
    r = h.rnd; U, V = np.meshgrid(np.linspace(-1.25, 1.25, 22), np.linspace(-.62, .62, 15)); y = -.03 + .11 * np.cos(V / .62 * math.pi * 2) * (1 - (np.abs(V) / .62) ** 6) + .03 * np.sin(U * 7 + V * 5) * np.cos(U * 3.1); y -= .12 * ((np.abs(U) > 1.2) | (np.abs(V) > .6)); h.grid('adobe', np.stack([U, FLOOR + y, V], -1)[:, ::-1], EARTH * (1 + .25 * np.sin(U * 11 + V * 17))[..., None])
    for z in (-.31, 0., .31):
        for x in np.arange(-1.1, 1.15, .20 if kind else .34):
            if r.random() < .12: continue
            p = at3(x + r.normal(0, .02), .05, z + r.normal(0, .02)); g = LEAF * r.uniform(.75, 1.2)
            if kind: a = r.uniform(0, 6.3, 7); h.straws(np.tile(p, (7, 1)), np.column_stack([np.cos(a) * .35, np.ones(7), np.sin(a) * .35]), .26, 0., w=.028, sag=.5, tone=g / STRAW * 1.1)
            else:
                for ring, (n, l, up) in enumerate(((6, .17, .35), (5, .12, .9))):
                    for i in range(n): a = i * 2 * math.pi / n + ring * .5 + r.normal(0, .1); d = np.array((math.cos(a), 0, math.sin(a))); t = np.cross(UP, d); m, e = p + (d + UP * up) * l * .6, p + (d + UP * up * .8) * l; h.faces('straw', [(p - t * .02, m - t * .075, m + t * .075, p + t * .02), (m - t * .075, e - t * .03, e + t * .03, m + t * .075)], g * (1 + .3 * ring))


def laundry(h):
    """What was hung out to dry this morning."""
    r = h.rnd; y = lambda x: 1.62 - .16 * (1 - (x / 1.5) ** 2)
    for s in (-1, 1): h.beam(at3(s * 1.5, -.3, 0), at3(s * 1.53, 1.75, 0), .08, .08, TIMBER)
    h.tube('straw', [at3(x, y(x), 0) for x in np.linspace(-1.5, 1.5, 12)], .012, (1.2, 1.1, .9), 4); x = -1.25
    for w, l, c in ((.62, .92, (.74, .68, .56)), (.38, .55, (.10, .16, .30)), (.5, .75, (.66, .58, .44)), (.42, .85, (.42, .12, .07))): U, V = np.meshgrid(np.linspace(0, 1, 9), np.linspace(0, 1, 9)); h.grid('cloth', np.stack([x + U * w, FLOOR + y(x + U * w) - V * l, .05 * np.sin(U * 9 + V * 2) * V + .10 * V * V], -1), np.array(c), flip=True); x += w + r.uniform(.04, .12)


def skeps(h):
    """Three straw hives on their bench."""
    h.block('oak', at3(0, .36, 0), (1.9, .06, .5), None, BOARD * .8, .01, .005); [h.block('oak', at3(x, .1, 0), (.08, .55, .4), None, TIMBER, .01) for x in (-.75, .75)]
    for x in (-.6, 0., .6): h.tint = STRAW; h.turned('straw', at3(x, .39, 0), [(.235 * math.sqrt(max(0, 1 - (i / 9) ** 2.4)) + (.012 if i % 2 else 0), i * .046) for i in range(10)], STRAW * h.rnd.uniform(.8, 1.05), 14); h.tint = (1., 1., 1.); h.block('oak', at3(x, .43, .232), (.09, .05, .03), None, (.05, .04, .03), .004)


def coop(h):
    """The hens' house, on legs, its ladder down."""
    r = h.rnd; [h.beam(at3(x, -.2, z), at3(x, .5, z), .08, .08, TIMBER) for x in (-.6, .6) for z in (-.4, .4)]; h.block('oak', at3(0, .5, 0), (1.4, .06, 1.), None, BOARD * .8, .01)
    for W in corners(-.65, .65, -.45, .45): planked(h, W, .5, 1.12, [(.45, .8)] if W.n[2] > .5 else ())
    h.block('oak', at3(0, .8, .3), (1.2, .6, .04), None, (.05, .04, .035), .01); shed_roof(h, -.65, .65, -.45, .45, 1.1, 1.5, SHINGLE, .2); h.beam(at3(-.02, .5, .5), at3(-.02, .02, 1.15), .28, .04, BOARD); [h.beam(at3(-.16, .5 - k * .1, .5 + k * .135), at3(.12, .5 - k * .1, .5 + k * .135), .03, .07, TIMBER) for k in range(1, 5)]


def paving(h):
    """The square: flagstones from the well to the cross, laid long ago; where few tread, grass has taken them back."""
    r = h.rnd; h.tint = FIELD * .82; mid = lambda x: .25 * math.sin(x * .5) + .3
    def on(u, v):
        x, z = u, -v; d = min(math.hypot((x + 7) / 3.7, z / 2.15), math.hypot((x - 7) / 3.2, z / 2.1), max(abs(z - mid(x)) / 1.15, abs(x) / 7.5)) + nz(x * .9, z * .9, 5.) * .62 + nz(x * 3.2, z * 3.2, 2.) * .30
        return d < .92 and nz(x * .75, z * .75, 9.) < .24 and all(math.hypot(x - a, z - b) > .8 for a, b in ((-1.9, -2.0), (0., 2.0)))
    h.sheet(lambda u, v, w: np.stack([np.asarray(u, float), FLOOR + .035 + np.asarray(w), -np.asarray(v, float)], -1), UP, -11., 10.6, -2.4, 2.4, 'flags', 0., .14, on, step=.15, wave=.0); h.tint = (1., 1., 1.); n = 0
    while n < 70:  # those that have worked loose lie round its edge
        u, v = r.uniform(-11, 10.6), r.uniform(-2.4, 2.4)
        if on(u, v) or not any(on(u + a, v + b) for a, b in ((.45, 0), (-.45, 0), (0, .45), (0, -.45))): continue
        n += 1; s, t = r.uniform(.18, .34), r.uniform(0, 3.14); h.block('flag', (u, FLOOR - .01 + r.uniform(-.012, .012), -v), (s, .09, s * r.uniform(.75, 1.05)), np.array(((math.cos(t), 0, math.sin(t)), (0, 1, 0), (-math.sin(t), 0, math.cos(t)))), FIELD * r.uniform(.6, .9), .035, .025)


# ---------------------------------------------------------------- the lake
def jetty(h):
    """The landing stage: planks on piles, a boat's rope round one of them. Heights over the water."""
    r = h.rnd; z = -.6
    while z < 6.6: w = r.uniform(.17, .23); r.random() < .05 or h.block('oak', at3(r.normal(0, .025), .47, z), (1.25 + r.uniform(-.05, .07), .06, w - .02), None, BOARD * r.uniform(.6, 1.0), .012, .006, mask=.05); z += w
    for x in (-.45, .45): h.beam(at3(x, .37, -.7), at3(x, .37, 6.6), .12, .13, TIMBER * .8)
    for z in (.4, 2.4, 4.4, 6.4): [h.rod(at3(x, -2.4, z), at3(x + r.normal(0, .03), .75 + r.uniform(-.08, .3), z), .085, TIMBER * r.uniform(.55, .8), 'oak', 8) for x in (-.62, .62)]
    h.tube('straw', [at3(.62 + .11 * math.cos(i * .8), .55 + .012 * i, 4.4 + .11 * math.sin(i * .8)) for i in range(26)], .02, (1.2, 1., .7), 5)


def boat(h):
    """A clinker-built skiff, its oars shipped. Heights over the water."""
    n, m = 22, 13; t = np.linspace(-1, 1, n); u = np.linspace(-1, 1, m); T, A = np.meshgrid(t, u, indexing='ij'); b = .56 * np.clip(1 - np.abs(T) ** 2.6, .0, 1) ** .75 + .012; keel = -.16 + .10 * T ** 4; rim = .30 + .20 * T ** 2 * (1 + .2 * T); s = np.sign(A) * np.abs(A) ** .8; lap = .014 * ((np.abs(A) * 5) % 1)
    P = np.stack([(b + lap) * s, FLOOR + keel + (rim - keel) * np.abs(A) ** 2.1, T * 1.55], -1); c = np.where((np.abs(A) > .86)[..., None], np.array((.40, .52, .55)), BOARD * .85) * (1 + .12 * np.sin(np.abs(A) * 31))[..., None]; h.grid('oak', P, c); q = P.copy(); q[..., 0] *= .93; q[..., 1] += .03; h.grid('oak', q, c * .7, flip=True)
    for k in (0, m - 1): h.tube('oak', P[:, k] + (0, .015, 0), .028, TIMBER, 5)
    for z in (-.75, .05, .8): w = np.interp(z / 1.55, t, b[:, 0]); h.block('oak', at3(0, .16, z), (w * 1.9, .045, .22), None, BOARD, .012, .005)
    for x, d in ((-.16, .1), (.14, -.12)): h.rod(at3(x, .24, -1.2), at3(x + d, .25, 1.0), .022, BOARD, 'oak', 6); h.block('oak', at3(x + d * 1.1, .25, 1.2), (.13, .025, .5), None, BOARD, .01)


def barricade(h):
    """What the knight of the crossing dragged out to close the way to the boats: a table on its side, a cart wheel, casks, sacks and sharpened poles. His place is behind it, over the boards' left half."""
    r = h.rnd; k = np.array; lean = k(((1, 0, 0), (0, .99, -.12), (0, .12, .99)), float)
    for i, y in enumerate((.10, .315, .53, .745)): h.block('oak', at3(-.10 + r.normal(0, .015), y, .06 - .12 * y), (1.72 + r.normal(0, .03), .205, .055), lean, BOARD * r.uniform(.72, 1.1), .012, .008)  # the inn's table
    for x in (-.80, .60): h.beam(at3(x, .02, -.03), at3(x, .80, -.11), .07, .06, TIMBER); h.beam(at3(x, .70, -.10), at3(x - .05, .66, -.66), .075, .075, TIMBER); h.beam(at3(x, .12, -.04), at3(x + .04, .06, -.64), .075, .075, TIMBER)
    c, n = at3(.98, .47, .30), unit(k((.22, .30, 1.))); u = unit(np.cross(UP, n)); w = np.cross(n, u)  # a wheel leant against it
    h.ring('oak', c, .44, .046, BOARD * .85, n, 26, 6); h.ring('iron', c, .488, .014, .8, n, 26, 5); h.turned('oak', c - n * .10, [(.001, 0), (.075, 0), (.095, .10), (.075, .20), (.001, .20)], TIMBER, 10, n)
    for i in range(8): a = i * math.pi / 4 + .2; d = u * math.cos(a) + w * math.sin(a); h.rod(c + d * .07, c + d * .42, .021, BOARD * r.uniform(.8, 1.05), 'oak', 6)
    for o, q in ((at3(-1.24, 0, -.02), UP), (at3(-1.62, .275, .37), unit(k((.92, 0, .38))))):  # casks: one stands, one has rolled
        h.turned('oak', o, [(.001, .015), (.20, .015), (.215, 0), (.262, .20), (.275, .34), (.262, .48), (.215, .68), (.20, .665), (.001, .665)], BOARD * r.uniform(.8, 1.), 14, q); [h.ring('iron', o + q * v, s, .011, .75, q, 18, 4) for v, s in ((.06, .236), (.20, .268), (.48, .268), (.62, .236))]
    for i, (x, y, z) in enumerate(((-.52, .11, .42), (.02, .11, .46), (-.26, .30, .38), (.46, .10, .60))): h.rock('cloth', at3(x, y, z), k((.27, .135, .17)), i + 40, (12, 8), .07, k((.62, .52, .36)) * r.uniform(.8, 1.05))  # meal sacks
    for x, a, l in ((-.92, -.22, 1.30), (-.36, .10, 1.42), (.22, -.10, 1.34), (.74, .26, 1.24)): b, e = at3(x - a * .5, .04, -.12), at3(x + a, .74 * l / 1.3, .62 * l / 1.3); d = unit(e - b); h.rod(b, e, .034, TIMBER * r.uniform(.8, 1.1), 'oak', 7); h.turned('oak', e, [(.034, 0), (.002, .17)], BOARD * 1.15, 7, d)  # poles, their points to the road
    for i in range(7): h.rock('ashlar', at3(.12 + .13 * (i % 3) + r.uniform(-.03, .03), .055 + .075 * (i > 4), -.30 - .12 * (i // 3) + r.uniform(-.03, .03)), k((.075, .06, .07)) * r.uniform(.8, 1.2), i + 60, (8, 6), .10, FIELD * r.uniform(.8, 1.1))  # and stones to throw


MOULDS = dict(croft=(101, croft), blaze=(103, lambda h: croft(h, True)), hut=(107, hut), inn=(109, inn), barn=(113, barn), smithy=(127, smithy), church=(131, church), graves=(137, graves), rick=(139, rick), well=(149, well), cross=(151, cross), stall=(157, stall),
              wattle=(163, wattle), drystone=(167, drystone), yardgate=(173, yard_gate), cabbages=(179, bed), leeks=(181, lambda h: bed(h, 1)), laundry=(191, laundry), skeps=(193, skeps), coop=(197, coop), paving=(199, paving), jetty=(211, jetty), boat=(223, boat), barricade=(227, barricade))


def along(*pts, step=2.):
    """A fence along points: its lengths' middles and turns."""
    out = []
    for (a, b), (c, d) in zip(pts, pts[1:]): L = math.hypot(c - a, d - b); n = max(1, round(L / step)); out += [(a + (c - a) * (i + .5) / n, b + (d - b) * (i + .5) / n, math.atan2(d - b, c - a)) for i in range(n)]
    return out


Q = math.pi / 2
# where each is set down: x, z, turn (from its front to the south, clockwise from above). `lay`: draped over the land; `y`: at that height
SET = dict(
    church=dict(at=[(-2.75, 8.4, 0)]), inn=dict(at=[(-2.55, 23.1, -Q)]), smithy=dict(at=[(42.4, 18.7, .28)]), hut=dict(at=[(11.3, 14.6, .06), (47.6, 30.6, Q), (.8, 37.8, math.pi + .3)]),
    croft=dict(at=[(.35, 16.8, -Q + .06), (12.4, -3.4, -.08), (33.2, -1.7, .05), (49.6, 21.8, Q - .1), (-10.6, 17.6, -Q + .3), (-10.4, 1.6, .35), (47.4, 7.4, Q + .08)]), blaze=dict(at=[(1.9, -3., .12), (47.4, 14.6, Q), (-11.2, 24.6, -Q - .2)]),
    barn=dict(at=[(43.6, -3.2, -.12), (-10.2, 31.6, -.6)]), rick=dict(at=[(-6.2, 32.6, 0), (-5.4, 18.8, 1.), (51., 26.6, 2.), (39.4, -4.6, .5), (15.2, 16.4, .7)]),
    ruin=dict(at=[(52.4, 14.2, Q + .3), (-11.6, 9.6, 1.1)]), graves=dict(at=[(1.35, 12.0, .1), (-4.2, 12.5, -.12), (-7.4, 12.7, .08)]), well=dict(at=[(17.5, 21.5, .1)]), cross=dict(at=[(31.5, 21.5, .1)]), stall=dict(at=[(16.35, 18.55, .04), (29.6, 18.5, -.10)]),
    jetty=dict(at=[(8.7, 25.6, -.55)], y=-.3), boat=dict(at=[(12.9, 28.2, -.75), (10.2, 31.1, .5), (20.6, 29.4, 1.9)], y=-.3), laundry=dict(at=[(13.9, 12.9, .1), (-5.2, 16.2, 1.3), (44.6, 25.6, 1.1)]), barricade=dict(at=[(7.2, 25.2, 1.15)]), skeps=dict(at=[(22.6, 16.15, 0), (25.4, 16.2, .06)]), coop=dict(at=[(30.0, 16.9, -.2), (9.5, 12.7, .4)]),
    yardgate=dict(at=[(8.35, 15.0, Q), (3.62, 12.5, Q)], lay=1), paving=dict(at=[(24.5, 21.3, 0)], lay=1),
    drystone=dict(at=along((3.62, 13.6), (-9.6, 13.7), (-9.8, 4.6)) + along((43.4, 13.2), (41.6, 14.2), (42.3, 16.2)), lay=1),
    wattle=dict(at=along((8.35, 12.4), (8.35, 14.0)) + along((8.35, 16.0), (8.4, 17.75), (14.9, 17.75)) + along((21.2, 17.75), (27.8, 17.75)) + along((21.1, 15.9), (21.2, 17.75)) + along((30.75, 13.3), (30.7, 17.6)) + along((3.75, 14.2), (3.72, 15.9)) + along((3.75, 17.7), (3.74, 18.9)) + along((39.3, 22.0), (39.6, 25.8)) + along((43.9, 22.8), (45.2, 26.6)) + along((36.6, 17.55), (38.6, 17.7)) + along((-4.4, 14.4), (-4.6, 19.0)), lay=1),
    cabbages=dict(at=[(10.2, 16.9, .04), (13.1, 16.95, 0), (22.6, 17.15, .03), (32.4, 14.3, .02), (37.9, 14.1, 0), (-7.6, 15.6, .3)], lay=1), leeks=dict(at=[(42.6, 24.9, Q + .3), (25.6, 17.2, -.02), (32.4, 15.8, -.03), (37.9, 15.5, .03), (-7.2, 17.3, .3)], lay=1))
# ground made level for them, on the board and past it: first and last cell, level
LOTS = [[-12, 4, 2, 11, 6], [-2, 14, 3, 19, 2.5], [-6, 20, 1, 27, 1], [8, 13, 14, 17, 3], [39, 16, 45, 20, 2], [45, 28, 50, 33, 4], [-2, 36, 3, 40, 2], [9, -6, 16, 0, 5], [-2, -6, 6, -1, 5.5], [30, -4, 37, 1, 6], [39, -6, 48, -1, 5.5],
        [46, 18, 52, 25, 2], [45, 4, 50, 10, 6], [45, 11, 54, 17, 5], [-14, 14, -7, 20, 3], [-14, -1, -7, 3, 6], [-14, 21, -7, 28, 1.5], [-14, 29, -4, 35, 2]]
