"""The two plans of Arrizon's archive as aligned layers, drawn with the crucible's plan kit and written to
packages/game-core/src/content/caldera-plans.ts. Run: python art/scripts/caldera/caldera_plan.py

One level is half a unit: the brief's +3 m is 6, its lava bed (-3 m) is -7 so nobody walks into it from the duct at -5."""
import io
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../crisol'))
from plan import Plan  # noqa: E402

LAVA, DUCT, HIGH = -7, -5, 6


def outline(*pts, n=14):
    """Whether a cell's middle lies inside the smooth closed line through those points: no room of a cavern has a straight side."""
    P = []
    for i in range(len(pts)):
        a, b, c, d = (pts[(i + k) % len(pts)] for k in (-1, 0, 1, 2))
        for j in range(n):
            t = j / n; P.append(tuple(.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3) for k in (0, 1)))
    def inside(x, y):
        x, y, hit = x + .5, y + .5, False
        for (ax, ay), (bx, by) in zip(P, P[1:] + P[:1]):
            if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay) + ax: hit = not hit
        return hit
    return inside


def threshold():
    """A. A quarry that broke through into a caldera. Nothing in it is square: the vestibule is a bubble in the rock, the yard a worn bowl,
    the overlook a headland, the ledge what a slide left of a wall; between them the lava, with a second crater of its own to the south."""
    p = Plan(42, 30, 'k'); every = (1, 1, 40, 28)
    p.fill(*every, '%', LAVA, where=outline((12.2, 20), (14, 18.4), (17.4, 17.8), (18.2, 14), (18, 9.4), (21, 8.6), (26, 9), (31.4, 8.7), (36.6, 7.6), (37.6, 10), (37.2, 13), (38, 17.6), (33, 18.4), (25.4, 18.2), (24.6, 22), (24.2, 26), (21, 27.9), (17, 28.4), (13.6, 27.2), (12, 24)))
    # vestibule of ash, and the throat of rock up to the yard
    p.fill(*every, '.', 0, 'h', where=outline((2.4, 22.4), (4, 20.6), (6, 19.6), (6.4, 17.6), (9.6, 17.6), (10.2, 19.6), (12, 21.4), (12.2, 24), (10.8, 26.6), (8, 28), (5, 27.8), (2.6, 25.8)))
    # extraction yard
    p.fill(*every, '.', 0, 'x', where=outline((2.8, 11.4), (5.2, 9.4), (8.8, 8.8), (10.2, 7.6), (14, 7.6), (16.2, 9), (18, 11), (18, 15), (16.6, 17.4), (13, 18.2), (9.6, 18), (6, 18), (3.6, 16.6), (2.4, 14)))
    # counterweights, and the flight up to the overlook
    p.fill(*every, '.', 0, 'u', where=lambda x, y, f=outline((9.2, 5), (10.4, 2.8), (13.4, 1.7), (17.6, 1.9), (21, 2.8), (21, 5.2), (19.8, 7.6), (17, 8), (13.8, 8), (10.2, 8), (9.2, 6.8)): f(x, y) and y < 8)
    p.fill(20, 6, 20, 7, '.', 0, 'u')  # the head of the ladder
    p.fill(21, 3, 21, 4, 's', 0, 'u'), p.fill(22, 3, 22, 4, 's', 2, 'u'), p.fill(23, 3, 23, 4, 's', 4, 'u')
    # eastern overlook, a headland; the bridge's gate between its pylons
    p.fill(*every, '.', HIGH, 'u', where=outline((24, 3), (26, 1.7), (30, 1.8), (33, 3), (33.6, 5), (32.6, 7.6), (31.8, 9), (28, 9.2), (25.6, 8), (24, 5.6)))
    p.gone((27, 8), (30, 8))
    p.at('G', (28, 8), (29, 8))
    p.span(28, 9, 29, 17, HIGH)
    # hall of ascent, the lift behind its grille
    p.fill(*every, '.', HIGH, 'u', where=lambda x, y, f=outline((24, 19.6), (25.4, 18), (32, 17.9), (37, 17.8), (40, 18.4), (40, 20.8), (36.8, 21.2), (36.2, 24), (34.4, 26.6), (30, 27.4), (26.4, 26.6), (24, 24)): f(x, y) and not (x > 35 and y > 20))
    p.gone((37, 21), (39, 21))
    p.at('G', (38, 21), g='u')
    p.level[21][38] = HIGH
    p.fill(37, 22, 39, 24, '.', HIGH, 'l')
    # outer ledge: it wanders and sinks as it goes, and climbs again at the end
    p.fill(33, 3, 38, 3, '.', HIGH, 'h'), p.fill(33, 4, 39, 4, '.', HIGH, 'h')
    for y, x0, x1, lv in ((5, 37, 39, 6), (6, 38, 39, 6), (7, 38, 39, 5), (8, 38, 38, 5), (9, 38, 39, 5), (10, 38, 39, 4), (11, 37, 39, 4), (12, 37, 38, 4), (13, 37, 38, 4), (14, 38, 38, 4), (15, 38, 39, 4), (16, 38, 39, 4)): p.fill(x0, y, x1, y, '.', lv, 'h')
    p.fill(38, 17, 39, 17, 's', 4, 'h')
    # cooling duct: down from the yard, a shelf of set lava along the wall, and a spur that ends under the bridge
    p.fill(18, 13, 18, 14, 's', -2, 'q'), p.fill(19, 13, 19, 14, 's', -4, 'q')
    p.fill(*every, '.', DUCT, 'q', where=lambda x, y, f=outline((20, 9.4), (21.4, 8.6), (23, 10), (23.4, 11.8), (27, 12), (31, 11.8), (32.2, 13.4), (31.2, 15), (27, 14.9), (23.6, 15), (22.8, 17), (20.6, 17.2), (20, 15)): f(x, y) and x > 19 and y > 8)
    p.fill(20, 8, 20, 8, '.', DUCT, 'q')  # foot of the ladder up to the counterweights
    # stumps of rock, and what stands about
    p.at('P', (8, 12), (13, 15), (12, 5), (18, 5), (27, 4), (31, 6), (28, 22), (33, 23))
    p.at('b', (6, 10), (7, 10), (14, 10), (15, 10), (4, 16), (9, 15), (10, 15), (16, 16))
    p.at('b', (4, 21), (10, 25), (5, 26), (11, 3), (19, 3), (10, 6), (25, 6), (31, 2), (26, 25), (33, 25), (30, 26), (21, 16), (26, 12))
    p.at('b', (27, 18), (30, 18))  # the far pylons of the bridge
    return p.close()


def memory():
    """B. The archive, cut round out of the basalt: the reading room under its gallery is a ring, and every other room is a lobe on it.
    Atrium and catalogues south, the stores a crescent to the east, the copies over them, the keeper in his apse, the vents west and lower."""
    p = Plan(36, 34, 'n'); every = (1, 1, 34, 32)
    cx, cy = 16.5, 14
    far = lambda x, y: math.hypot(x - cx, y - cy)
    # custody atrium, an oval
    p.fill(*every, '.', 0, where=lambda x, y: ((x - 16.5) / 5.6) ** 2 + ((y - 29.4) / 3.3) ** 2 < 1)
    # hall of catalogues: a band that follows the round of the reading room
    p.fill(*every, '.', 0, where=outline((9, 21.6), (10.6, 20.8), (14, 22), (20, 22), (23.4, 20.8), (25, 21.8), (24.8, 24.6), (22.6, 26), (17, 26.6), (11.4, 26), (9.2, 24.6)))
    p.fill(15, 25, 18, 27, '.', 0)
    # reading rotunda, with the gallery round its north and west
    p.fill(9, 6, 24, 21, '.', 0, 'e', where=lambda x, y: far(x, y) < 7.4)
    for y in range(6, 19):
        for x in range(9, 25):
            if 5.2 < far(x, y) < 7.4 and (y < 12 or x < 12): p.span(x, y, x, y, HIGH)
    # its stair, against the east side
    p.fill(22, 14, 23, 14, 's', 0, 'e'), p.fill(22, 13, 23, 13, 's', 2, 'e'), p.fill(22, 12, 23, 12, 's', 4, 'e')
    # stores of registers, a crescent to the east
    p.fill(*every, '.', 0, 'l', where=lambda x, y, f=outline((26, 13), (28, 11.4), (31, 11), (33.6, 11.8), (35, 14), (35, 18), (33.8, 20.4), (31, 21), (27.6, 21), (26, 19)): f(x, y) and y > 10)
    p.fill(24, 16, 25, 17, '.', 0, 'l')
    # chamber of copies over the north east, and its stair down to the stores
    p.fill(*every, '.', HIGH, 'n', where=lambda x, y, f=outline((27, 4), (28.6, 2), (32, 1.8), (34.6, 3.2), (35, 6), (33.6, 8.4), (28, 8.2)): f(x, y) and y < 8)
    # the passage from the stores to the keeper goes under the footbridge that joins gallery and copies
    p.fill(25, 9, 25, 12, '.', 0, 'l'), p.fill(24, 4, 25, 8, '.', 0, 'l'), p.fill(23, 3, 24, 3, '.', 0, 'u'), p.fill(14, 3, 23, 4, '.', 0, 'u'), p.fill(16, 2, 20, 2, '.', 0, 'u')
    p.fill(26, 12, 26, 13, '.', 0, 'l')
    p.fill(21, 7, 23, 7, '.', HIGH, 'n'), p.fill(21, 8, 21, 8, '.', HIGH, 'n'), p.fill(26, 7, 27, 7, '.', HIGH, 'n')
    p.span(24, 7, 25, 7, HIGH)
    p.fill(31, 8, 32, 8, 's', 4, 'l'), p.fill(31, 9, 32, 9, 's', 2, 'l'), p.fill(31, 10, 32, 10, 's', 0, 'l')
    # the keeper's apse, north west; the gallery comes down to it, and a passage from the stores goes round to it
    p.fill(*every, '.', 0, 'u', where=outline((2, 5), (3.4, 2.6), (6.4, 1.8), (10, 2.2), (13.4, 2.6), (14, 4.6), (12.4, 6), (9, 6.4), (8.4, 8.6), (7, 10.8), (4.4, 10.8), (2.4, 9)))
    p.at('G', (14, 3), (14, 4))
    p.fill(12, 8, 12, 8, 's', 4, 'u'), p.fill(11, 8, 11, 8, 's', 2, 'u'), p.fill(10, 8, 10, 8, 's', 0, 'u')
    p.fill(8, 8, 9, 8, '.', 0, 'u')
    p.at('G', (9, 8))
    # vents and service way, west and lower: worn by water, not built
    p.fill(*every, '.', -4, 'q', where=lambda x, y, f=outline((2, 16), (3.2, 13.6), (6, 12.8), (8, 14.4), (8, 18), (7.8, 19.6), (6.4, 21), (6.6, 22.8), (8, 25), (7.6, 28.6), (5.4, 30.8), (3, 30), (2, 27), (2.4, 24), (3.8, 22), (3.4, 20.4), (2.2, 18.6)): f(x, y) and x < 8)
    p.fill(8, 16, 8, 17, 's', -4, 'q'), p.fill(9, 16, 9, 17, 's', -2, 'q')
    p.at('P', (13, 23), (20, 23), (29, 14), (29, 17), (6, 7))
    # furniture. The first line is the round shelves: three lengths of an arc 4.9 cells from the middle, a way through between them
    p.at('b', (12, 13), (12, 14), (11, 14), (12, 15), (12, 16), (13, 10), (13, 11), (14, 10), (15, 9), (18, 9), (19, 10), (20, 10), (20, 11))
    p.at('b', (18, 15), (15, 15), (18, 12), (12, 22), (15, 23), (21, 24), (18, 22), (12, 24), (20, 30), (13, 30), (20, 28), (20, 18), (14, 20), (18, 24), (15, 25))
    p.at('b', (34, 14), (34, 16), (34, 17), (27, 15), (32, 16), (32, 19), (27, 19), (28, 13), (29, 3), (32, 6), (29, 7), (33, 5), (27, 16), (30, 18), (31, 18), (32, 20))
    p.at('b', (8, 3), (3, 7), (6, 9), (11, 3), (12, 5), (19, 4), (7, 19), (5, 14), (6, 24), (6, 28))
    return p.close()


if __name__ == '__main__':
    a, b = threshold(), memory()
    a.show(), b.show()
    out = os.path.join(HERE, '../../../packages/game-core/src/content/caldera-plans.ts')
    io.open(out, 'w', encoding='utf-8', newline='\n').write('// Drawn by art/scripts/caldera/caldera_plan.py: change it there.\n' + a.lines('THRESHOLD') + b.lines('MEMORY'))
