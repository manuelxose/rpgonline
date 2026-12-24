"""The strongbox the heroes search in the woodland: an iron-bound oak chest of the order whose lid opens.

    pnpm blender art/scripts/chest_kit.py [bake+paint+export+render]      stages as in caravan_kit.py; table and paint need no Blender

chest_kit.glb: `chest_box`, origin at the middle of its footprint, and `chest_lid`, origin on the hinge, which stands at
HINGE of the box. A small atlas of its own: it is looked at from closer than the cargo, and it can go without the wagons.
"""
import math

import numpy as np

import prop_kit as K
from caravan_kit import plank
from prop_kit import bez, frame, rot, solved, tr

K.ATLAS = K.NORMAL = 1024
K.centre = lambda *_: None  # both origins are chosen here
K.grid = lambda *_: dict(chest_box=np.zeros(3), chest_lid=np.array([3., 0, 1.2]))  # for the bake: the lid in the air, or its inside comes out black
X, Y, Z0, H = .60, .40, .035, .295            # width, depth, underside, top of the box
T = .022
HINGE = (0., Y / 2 + .010, H + .006)          # (x, y, z) here; (x, z, -y) in the game
RIM, RISE = .036, .098                        # the lid's straight rim and the arch above it
STRAPS = (-.185, .185)


def corner(k, sx, sy, z, w, reach, x=X, y=Y):
    """A forged angle plate bent round a corner."""
    a, b = sx * x / 2, sy * y / 2; o = .004
    k.bar([(a - sx * reach, b + sy * o, z), (a - sx * .003, b + sy * o, z), (a + sx * o, b - sy * .003, z), (a + sx * o, b - sy * reach, z)], w, .006, 'iron', up=[(0, sy, 0), (sx * .4, sy, 0), (sx, sy * .4, 0), (sx, 0, 0)], rust=.42, low=1)
    for q, n in (((a - sx * (reach - .016), b + sy * (o + .003), z), (0, sy, 0)), ((a + sx * (o + .003), b - sy * (reach - .016), z), (sx, 0, 0))): k.stud(q, n, .0075)


def chest_box(k):
    h = (H - Z0) / 3
    for s in (-1, 1): k.board(Y + .03, .058, Z0 + .004, frame((s * (X / 2 - .075), -Y / 2 - .015, Z0 / 2), (s * (X / 2 - .075), Y / 2 + .015, Z0 / 2)), 'wood', tone='dark', weather=.5, axe=[(.02, .11, .05, .3)])  # skids
    k.board(X - .03, Y - .03, .018, tr(0, 0, Z0 + .012), 'wood', tone='dark', weather=.2, lite=True)
    for i in range(3):
        z = Z0 + h * (i + .5)
        for s in (-1, 1):
            plank(k, X, h - .003, T, frame((-X / 2, s * (Y / 2 - T / 2), z), (X / 2, s * (Y / 2 - T / 2), z), (0, s, 0)), [.045, X - .045], tone='oak', weather=.30, knots=1.1, seg=2)
            plank(k, Y - 2 * T, h - .003, T, frame((s * (X / 2 - T / 2), -Y / 2 + T, z), (s * (X / 2 - T / 2), Y / 2 - T, z), (s, 0, 0)), [], tone='oak', weather=.30, seg=1)
    for x in STRAPS:
        for s in (-1, 1): k.bar([(x, s * (Y / 2 + .003), Z0 - .004), (x, s * (Y / 2 + .003), H - .003)], .042, .006, 'iron', up=(0, s, 0), rust=.38, nails=[(.042 + .006 + .021, v, .0085) for v in (.030, .130, .232)], low=1)
        k.tube([(x - .034, *HINGE[1:]), (x - .012, *HINGE[1:])], .0095, 'iron', 8, rust=.3); k.tube([(x + .012, *HINGE[1:]), (x + .034, *HINGE[1:])], .0095, 'iron', 8, rust=.3)  # the outer knuckles
    for sx in (-1, 1):
        for sy in (-1, 1): corner(k, sx, sy, Z0 + .040, .078, .085); corner(k, sx, sy, H - .024, .040, .060)
        for y in (-.078, .078):  # rope handle through two staples
            k.tube(bez((sx * (X / 2 + .001), y, .222), (sx * (X / 2 + .034), y, .224), (sx * (X / 2 + .034), y, .188), (sx * (X / 2 + .001), y, .190), n=5), .0055, 'iron', 6, (0, 0), rust=.3)
        k.tube(bez((sx * (X / 2 + .020), -.112, .150), (sx * (X / 2 + .020), -.074, .214), (sx * (X / 2 + .022), -.072, .218), (sx * (X / 2 + .024), -.050, .196), n=4)[:-1].tolist() + bez((sx * (X / 2 + .024), -.050, .196), (sx * (X / 2 + .040), -.030, .128), (sx * (X / 2 + .040), .030, .128), (sx * (X / 2 + .024), .050, .196), n=7).tolist() + bez((sx * (X / 2 + .024), .050, .196), (sx * (X / 2 + .022), .072, .218), (sx * (X / 2 + .020), .074, .214), (sx * (X / 2 + .020), .110, .158), n=4)[1:].tolist(), .0115, 'rope', 7, (1, 1))
    f = -Y / 2 - .003  # lock plate, its staple and the keyhole's bronze shield
    k.board(.120, .104, .007, frame((0, f - .001, H - .128), (0, f - .001, H - .008), (0, -1, 0)), 'iron', rust=.22, nails=[(u, v, .007) for u in (.016, .088) for v in (.014, .106)])
    with k.at(tr(0, f - .005, H - .094) @ rot('x', 90)): k.disc(.021, kind='brass', rings=2, sides=14, dish=lambda q: .004 * (1 - q ** 4)); k.disc(.0062, tr(0, .003, .0046), 'iron', 1, 8, rust=0, col=(.02, .02, .02))
    k.tube(bez((0, f - .004, H - .040), (0, f - .034, H - .040), (0, f - .034, H - .064), (0, f - .004, H - .064), n=6), .0048, 'iron', 6, (0, 0), rust=.2)
    q = solved('spilt_cloth').copy(); lo, hi = q.min((0, 1)), q.max((0, 1)); q = (q - (lo + hi) / 2 * [1, 1, 0] - [0, 0, lo[2]]) * [(X - .07) / (hi - lo)[0], (Y - .07) / (hi - lo)[1], 1.] + [0, 0, Z0 + .023]  # a mantle nobody wanted
    k.surf(q, .70, .50, 'wool', 3, out=(0, 0, 1), col=(.36, .17, .12), bands=[(.06, .018, (.62, .55, .42)), (.44, .018, (.62, .55, .42))], hem='lrtb', mud=0, splash=0, dust=.12)


def chest_lid(k):
    with k.at(tr(0, -HINGE[1], 0)):  # y as in the box from here on, z from its rim
        x, y, n = X + .012, Y + .012, 6
        for s in (-1, 1):
            plank(k, x, RIM, T, frame((-x / 2, s * (y / 2 - T / 2), RIM / 2), (x / 2, s * (y / 2 - T / 2), RIM / 2), (0, s, 0)), [.05, x - .05], tone='oak', weather=.35, seg=2)
            k.board(y - 2 * T, RIM, T, frame((s * (x / 2 - T / 2), -y / 2 + T, RIM / 2), (s * (x / 2 - T / 2), y / 2 - T, RIM / 2), (s, 0, 0)), 'wood', tone='oak', weather=.35, seg=1)
        arch = lambda a, o=0.: np.stack([(y / 2 - .010 + o) * np.cos(a), RIM - .006 + (RISE - .010 + o) * np.sin(a)], -1); a = np.linspace(0, math.pi, n + 1); e = arch(a)
        for p, q in zip(e, e[1:]):  # coopered staves
            c, t = (p + q) / 2, (q - p) / np.linalg.norm(q - p); k.board(x, np.linalg.norm(q - p) - .001, .019, frame((-x / 2, *c), (x / 2, *c), (0, t[1], -t[0])), 'wood', tone='oak', weather=.42, knots=.9, seg=2)
        a = np.linspace(0, math.pi, 13); g = arch(a, -.006)
        for s in (-1, 1):
            for d, o in ((.006, s), (.022, -s)):  # each gable, outside and inside
                top = np.stack([a * 0 + s * (x / 2 - d), g[:, 0], g[:, 1]], 1); k.patch(np.stack([top, top * [1, 1, 0] + [0, 0, RIM - .008]]), np.stack([np.stack([g[:, 1] - RIM + .008, g[:, 0] + y / 2], 1), np.stack([a * 0, g[:, 0] + y / 2], 1)]), k.isl('wood', RISE, y, tone='oak', weather=.3), out=(o, 0, 0), flat=True)
        a = np.linspace(0, math.pi, 13)
        for b, w in [(b, .042) for b in STRAPS] + [(s * (x / 2 - .017), .030) for s in (-1, 1)]:
            p = arch(a, .013); p = np.vstack([[(y / 2 + .003, .002)], [(y / 2 + .003, RIM - .008)], p[1:-1], [(-y / 2 - .003, RIM - .008)], [(-y / 2 - .003, .002)]]); u = np.vstack([[(1, 0)], [(1, .25)], np.stack([np.cos(a), np.sin(a) * 1.6], -1)[1:-1], [(-1, .25)], [(-1, 0)]])
            k.bar(np.column_stack([p[:, 0] * 0 + b, p]), w, .006, 'iron', up=np.column_stack([u[:, 0] * 0, u]), rust=.34, low=2)
            for t in (.62, 1.57, 2.52): v = arch(np.array(t), .017); k.stud((b, *v), (0, math.cos(t), 1.6 * math.sin(t)), .0095)
        for b in STRAPS: k.tube([(b - .011, HINGE[1], 0), (b + .011, HINGE[1], 0)], .0095, 'iron', 8, rust=.3); k.bar([(b, HINGE[1] - .002, .006), (b, y / 2 + .004, .020)], .020, .006, 'iron', up=(0, 1, 0), rust=.3, low=1)  # the middle knuckle and its strap
        k.disc(.088, tr(0, 0, RIM + RISE - .010), 'carved', 3, 24, lambda q: .009 * (1 - q ** 6), plate=True, emblem=(.088, .088, .077, None, 0), q=1.35)
        k.bar([(0, -y / 2 - .003, RIM + .012), (0, -y / 2 - .007, .010), (0, -y / 2 - .009, -.030), (0, -y / 2 - .009, -.082)], [.046, .046, .040, .034], .007, 'iron', up=(0, -1, 0), rust=.25, nails=[(.046 + .007 + .023, .022, .008)], low=1)  # hasp


PIECES = dict(chest_box=chest_box, chest_lid=chest_lid)
K.PIECE.update(chest_box=dict(mud=.035, splash=.16, dust=.30, moss=.14), chest_lid=dict(mud=0, splash=0, damp=0, dust=.16, moss=.12))
SHOTS = dict(chest_box=((0, 0, .15), 1.5, -28, 34), chest_lid=((0, -.2, .06), 1.5, -28, 34))


def make(k):
    for n, f in PIECES.items():
        with k.new(n): f(k)


if __name__ == '__main__': K.main('chest_kit', make, {}, dict(moss=.12), SHOTS)
