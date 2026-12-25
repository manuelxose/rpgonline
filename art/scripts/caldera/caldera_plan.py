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


def threshold():
    """A. A quarry turned caldera: a yard and its counterweights west, the overlook, the bridge and the ledge over the lava, the lift south east."""
    p = Plan(42, 30, 'k')
    # the chasm first; every room is then cut over it
    p.fill(18, 9, 37, 17, '%', LAVA)
    p.fill(11, 19, 23, 27, '%', LAVA)
    p.fill(18, 18, 23, 18, '%', LAVA)
    p.gone((11, 19), (12, 19), (11, 27), (12, 27), (23, 27), (37, 9), (36, 9))
    # vestibule of ash, south west, and the way up to the yard
    p.fill(2, 20, 10, 27, '.', 0, 'h')
    p.gone((2, 20), (2, 27), (3, 27), (10, 27), (2, 21))
    p.fill(6, 18, 9, 19, '.', 0, 'h')
    # extraction yard
    p.fill(3, 9, 17, 17, '.', 0, 'x')
    p.gone((3, 9), (4, 9), (3, 10), (3, 17), (3, 16), (17, 9))
    # counterweights, and the flight up to the overlook
    p.fill(10, 8, 13, 8, '.', 0, 'x')
    p.fill(9, 2, 20, 7, '.', 0, 'u')
    p.gone((9, 2), (9, 7))
    p.fill(21, 3, 21, 4, 's', 0, 'u'), p.fill(22, 3, 22, 4, 's', 2, 'u'), p.fill(23, 3, 23, 4, 's', 4, 'u')
    # eastern overlook
    p.fill(24, 2, 32, 8, '.', HIGH, 'u')
    p.gone((24, 8), (32, 8), (24, 2), (27, 8), (30, 8))
    p.at('G', (28, 8), (29, 8))
    # suspended bridge, over the lava and over the end of the duct
    p.span(28, 9, 29, 17, HIGH)
    # hall of ascent, the lift behind its grille
    p.fill(24, 18, 39, 20, '.', HIGH, 'u')
    p.fill(24, 21, 35, 26, '.', HIGH, 'u')
    p.gone((24, 26), (24, 25), (35, 26))
    p.at('G', (38, 21), g='u')
    p.level[21][38] = HIGH
    p.fill(37, 22, 39, 24, '.', HIGH, 'l')
    # outer ledge: it sinks as it goes, and climbs again at the end
    p.fill(33, 3, 39, 4, '.', HIGH, 'h')
    p.gone((39, 3))
    for y, lv in zip(range(5, 17), (6, 6, 5, 5, 5, 4, 4, 4, 4, 4, 4, 4)): p.fill(38, y, 39, y, '.', lv, 'h')
    p.gone((39, 8), (39, 12), (39, 13))
    p.fill(38, 17, 39, 17, 's', 4, 'h')
    # cooling duct: down from the yard, a shelf along the wall, and a spur that ends under the bridge
    p.fill(18, 13, 18, 14, 's', -2, 'q'), p.fill(19, 13, 19, 14, 's', -4, 'q')
    p.fill(20, 9, 22, 16, '.', DUCT, 'q')
    p.fill(20, 8, 20, 8, '.', DUCT, 'q')  # foot of the ladder up to the counterweights
    p.fill(23, 12, 31, 14, '.', DUCT, 'q')
    # furniture and pillars
    p.at('P', (8, 12), (13, 15), (13, 4), (17, 4), (27, 4), (30, 6), (28, 22), (32, 22))
    p.at('b', (6, 10), (7, 10), (14, 11), (15, 11), (5, 15), (9, 14), (10, 14), (16, 16))
    p.at('b', (4, 22), (9, 25), (5, 26), (11, 2), (19, 2), (10, 6), (25, 7), (31, 2), (26, 25), (34, 25), (30, 25), (21, 16), (25, 12))
    p.at('b', (27, 18), (30, 18))  # the far pylons of the bridge
    return p.close()


def memory():
    """B. The archive: atrium and catalogues south, the round reading room under its gallery, the stores east, the keeper north, the vents west and lower."""
    p = Plan(36, 34, 'n')
    cx, cy = 16.5, 14
    far = lambda x, y: math.hypot(x - cx, y - cy)
    # custody atrium
    p.fill(12, 27, 21, 32, '.', 0)
    p.gone((12, 32), (21, 32))
    # hall of catalogues
    p.fill(9, 21, 24, 25, '.', 0)
    p.fill(15, 26, 18, 26, '.', 0)
    # reading rotunda, with the gallery round its north and west
    p.fill(9, 6, 24, 21, '.', 0, 'e', where=lambda x, y: far(x, y) < 7.4)
    for y in range(6, 19):
        for x in range(9, 25):
            if 5.2 < far(x, y) < 7.4 and (y < 12 or x < 12): p.span(x, y, x, y, HIGH)
    # its stair, against the east side
    p.fill(22, 14, 23, 14, 's', 0, 'e'), p.fill(22, 13, 23, 13, 's', 2, 'e'), p.fill(22, 12, 23, 12, 's', 4, 'e')
    # stores of registers, east
    p.fill(26, 11, 34, 20, '.', 0, 'l')
    p.gone((34, 20), (34, 11))
    p.fill(24, 16, 25, 17, '.', 0, 'l')
    # chamber of copies over the north east, and its stair down to the stores
    p.fill(27, 2, 34, 7, '.', HIGH, 'n')
    p.gone((34, 2))
    # the passage from the stores to the keeper goes under the footbridge that joins gallery and copies
    p.fill(25, 9, 25, 11, '.', 0, 'l'), p.fill(24, 3, 25, 8, '.', 0, 'l'), p.fill(14, 3, 23, 4, '.', 0, 'u')
    p.fill(21, 7, 23, 7, '.', HIGH, 'n'), p.fill(21, 8, 21, 8, '.', HIGH, 'n'), p.fill(26, 7, 26, 7, '.', HIGH, 'n')
    p.span(24, 7, 25, 7, HIGH)
    p.fill(31, 8, 32, 8, 's', 4, 'l'), p.fill(31, 9, 32, 9, 's', 2, 'l'), p.fill(31, 10, 32, 10, 's', 0, 'l')
    # the keeper's chamber, north west; the gallery comes down to it, and a passage from the stores goes round to it
    p.fill(2, 2, 13, 5, '.', 0, 'u')
    p.fill(2, 6, 7, 10, '.', 0, 'u')
    p.gone((2, 2), (2, 10))
    p.at('G', (14, 3), (14, 4))
    p.fill(12, 8, 12, 8, 's', 4, 'u'), p.fill(11, 8, 11, 8, 's', 2, 'u'), p.fill(10, 8, 10, 8, 's', 0, 'u')
    p.fill(8, 8, 9, 8, '.', 0, 'u')
    p.at('G', (9, 8))
    # vents and service way, west and lower
    p.fill(2, 13, 7, 19, '.', -4, 'q')
    p.fill(4, 20, 5, 22, '.', -4, 'q')
    p.fill(2, 23, 7, 30, '.', -4, 'q')
    p.gone((2, 30), (7, 30), (2, 13))
    p.fill(8, 16, 8, 17, 's', -4, 'q'), p.fill(9, 16, 9, 17, 's', -2, 'q')
    p.at('P', (13, 23), (20, 23), (29, 14), (29, 17), (6, 7))
    # furniture. The first line is the round shelves: three lengths of an arc 4.9 cells from the middle, a way through between them
    p.at('b', (12, 13), (12, 14), (11, 14), (12, 15), (12, 16), (13, 10), (13, 11), (14, 10), (15, 9), (18, 9), (19, 10), (20, 10), (20, 11))
    p.at('b', (18, 15), (15, 15), (18, 12), (12, 22), (15, 23), (21, 24), (18, 22), (12, 24), (20, 31), (13, 31), (20, 28), (20, 18), (14, 20), (18, 24), (15, 25))
    p.at('b', (34, 13), (34, 16), (34, 18), (27, 15), (32, 16), (32, 19), (27, 20), (28, 13), (29, 3), (32, 6), (29, 7), (34, 5), (27, 16), (30, 18), (31, 18), (33, 20))
    p.at('b', (8, 3), (3, 7), (6, 9), (11, 3), (12, 5), (19, 4), (7, 19), (5, 14), (6, 24), (6, 29))
    return p.close()


if __name__ == '__main__':
    a, b = threshold(), memory()
    a.show(), b.show()
    out = os.path.join(HERE, '../../../packages/game-core/src/content/caldera-plans.ts')
    io.open(out, 'w', encoding='utf-8', newline='\n').write('// Drawn by art/scripts/caldera/caldera_plan.py: change it there.\n' + a.lines('THRESHOLD') + b.lines('MEMORY'))
