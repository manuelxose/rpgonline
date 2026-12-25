"""The two plans of the crucible pact as aligned layers (rows, levels, ground, decks), drawn room by room and written to
packages/game-core/src/content/crucible-plans.ts. Run: python art/scripts/crisol/plan.py

A cell nobody fills is rock, and gets a wall where it touches a room; `air` keeps it open instead: a terrace over the mist."""
import io
import math
import os

LV = {**{i: str(i) for i in range(10)}, **{-i: 'abcdefghi'[i - 1] for i in range(1, 10)}}
NEAR = [(dx, dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1) if dx or dy]


class Plan:
    def __init__(self, w, h, ground):
        self.w, self.h = w, h
        self.rows = [[' '] * w for _ in range(h)]
        self.level = [[None] * w for _ in range(h)]
        self.ground = [[ground] * w for _ in range(h)]
        self.deck = [['.'] * w for _ in range(h)]
        self.open = set()

    def fill(self, x0, y0, x1, y1, ch, lv, g=None, where=lambda x, y: True):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                if not where(x, y): continue
                self.rows[y][x], self.level[y][x] = ch, lv
                if g: self.ground[y][x] = g

    def at(self, ch, *cells, g=None):
        for x, y in cells:
            self.rows[y][x] = ch
            if g: self.ground[y][x] = g

    def paint(self, x0, y0, x1, y1, g):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1): self.ground[y][x] = g

    def gone(self, *cells):
        for x, y in cells: self.rows[y][x], self.level[y][x] = ' ', None

    def air(self, x0, y0, x1, y1):
        self.open |= {(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)}

    def span(self, x0, y0, x1, y1, lv):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1): self.deck[y][x] = LV[lv]

    def close(self):
        """Walls round every room, as high as the highest floor beside them."""
        w, h = self.w, self.h
        floor = {(x, y) for y in range(h) for x in range(w) if self.level[y][x] is not None}
        for y in range(h):
            for x in range(w):
                if (x, y) in floor:
                    assert 0 < x < w - 1 and 0 < y < h - 1, (x, y)
                    continue
                beside = [self.level[y + dy][x + dx] for dx, dy in NEAR if (x + dx, y + dy) in floor]
                if beside and (x, y) not in self.open: self.rows[y][x] = '#'
                self.level[y][x] = max(beside) if beside else 0
        return self

    def lines(self, name):
        layers = [('rows', [''.join(r) for r in self.rows]), ('elevation', [''.join(LV[v] for v in r) for r in self.level]), ('ground', [''.join(r) for r in self.ground])]
        if any(c != '.' for r in self.deck for c in r): layers.append(('deck', [''.join(r) for r in self.deck]))
        return f'export const {name} = {{\n' + ''.join(f'  {k}: [\n' + ''.join(f"    '{r}',\n" for r in rows) + '  ],\n' for k, rows in layers) + '};\n'

    def show(self):
        print('   ' + ''.join(str(x // 10) for x in range(self.w)) + '\n   ' + ''.join(str(x % 10) for x in range(self.w)))
        for y in range(self.h):
            row = ''.join('=' if d != '.' else c for c, d in zip(self.rows[y], self.deck[y]))
            print(f'{y:2} {row}|{"".join(LV[v] for v in self.level[y])}')


def observatory():
    """A. On top of a crag: the court with its furnace, and round it a terrace, a gallery, a cellar, a workshop and a landing stage."""
    p = Plan(39, 33, 'n')
    # A02 the court: an octagon, the furnace sunk in the middle of it
    cx, cy = 16, 15
    p.fill(8, 7, 24, 23, '.', 0, where=lambda x, y: abs(x - cx) + abs(y - cy) <= 12)
    p.fill(10, 7, 24, 11, '.', 0)
    p.fill(14, 13, 18, 17, 'b', -3, where=lambda x, y: abs(x - cx) + abs(y - cy) <= 3)
    p.at('T', (16, 15))
    # A03 the condensing gallery, over the north side; two flights go down to the court
    p.fill(6, 2, 24, 6, '.', 4, 'e')
    p.fill(12, 1, 18, 1, '.', 4, 'e')
    p.fill(12, 7, 13, 7, 's', 2), p.fill(12, 8, 13, 8, 's', 0)
    # A01 the terrace the party lands on, over the south west, and its own flight
    p.fill(2, 20, 9, 28, '.', 4)
    p.gone((2, 20), (3, 20), (2, 21), (2, 28), (9, 28))
    p.fill(10, 22, 10, 23, 's', 2), p.fill(11, 22, 11, 23, 's', 0)
    # the footbridge from the terrace to the gallery, over the west side of the court
    p.fill(8, 9, 9, 19, '.', 0)
    p.span(8, 7, 9, 19, 4)
    # A04 the lower filters: a ramp from the court, a dry channel, a service stair up to the workshop
    p.fill(15, 24, 17, 24, '/', -1), p.fill(15, 25, 17, 25, '/', -2)
    p.fill(13, 26, 31, 30, '.', -2, 't')
    p.fill(19, 24, 31, 25, '.', -2, 't')
    p.fill(15, 28, 28, 28, '.', -3, 'q')
    p.fill(29, 23, 30, 23, 's', -2)
    # A05 the workshop, east, and the passage to it
    p.fill(27, 14, 35, 22, '.', 0, 'l')
    p.gone((35, 22), (35, 21), (27, 22))
    p.fill(24, 14, 26, 16, '.', 0)
    # A06 the landing stage, north east: the hoist comes down into it, the viaduct leaves from it
    p.fill(26, 3, 33, 10, '.', 0, 'l')
    p.fill(25, 4, 25, 5, '.', 4, 'e')
    p.fill(30, 11, 31, 13, '.', 0, 'l')
    # A07 the way out, behind its grille
    p.fill(34, 6, 34, 6, 'G', 0), p.fill(35, 4, 37, 8, '.', 0)
    p.gone((37, 4), (37, 8))
    # what stands on it: the furniture's own cells
    p.at('b', (6, 2), (24, 2), (20, 2), (3, 28), (27, 30), (13, 30), (35, 14), (29, 14), (26, 3), (33, 10), (31, 3))
    p.at('b', (15, 3), (11, 9), (14, 9), (14, 23), (18, 23), (9, 21), (9, 27), (3, 21), (3, 27), (23, 20), (24, 12))
    p.at('b', (16, 30), (24, 30), (31, 30), (13, 27), (35, 20), (34, 22), (31, 21), (27, 10), (33, 3))
    p.at('b', (21, 24), (22, 24), (23, 24), (25, 24), (26, 24), (27, 24), (27, 21), (28, 14), (18, 1), (27, 3), (24, 30), (29, 10), (35, 17), (32, 14), (34, 14))
    p.at('P', (8, 4), (21, 5), (22, 11), (22, 19), (31, 17), (20, 29))
    # open to the mist: the west and the south, and the viaduct
    p.air(0, 0, 5, 32), p.air(6, 7, 7, 18), p.air(5, 19, 9, 19), p.air(1, 28, 11, 32), p.air(10, 24, 11, 32), p.air(28, 0, 38, 2), p.air(34, 0, 38, 4), p.air(34, 8, 38, 11), p.air(35, 0, 38, 12)
    return p.close()


def chamber():
    """B. Inside the crag: the crucible over its well, a ring about it, and causeways to five places round the wall of the cavern."""
    p = Plan(39, 35, 'u')
    cx, cy = 18, 17
    far = lambda x, y: math.hypot(x - cx, y - cy)
    # B07 the well, and the water the cavern drains into it
    p.fill(6, 7, 31, 28, 'w', -6, where=lambda x, y: far(x, y) < 11.6)
    # B02 the ring
    p.fill(10, 9, 26, 25, '.', 0, where=lambda x, y: 3.4 < far(x, y) < 7.3)
    # B01 the lock, south
    p.fill(17, 25, 19, 29, '.', 0)
    p.fill(14, 29, 22, 33, '.', 0)
    p.gone((14, 33), (22, 33))
    # B06 the keeper's dais, north, and its great stair
    p.fill(12, 2, 25, 7, '.', 3, 'e')
    p.gone((12, 2), (25, 2))
    p.fill(17, 8, 20, 8, 's', 1), p.fill(17, 9, 20, 9, 's', 0)
    # B03 the thermal works, north west, on the dais's level; its stair comes up from the western landing
    p.fill(2, 4, 8, 10, '.', 3)
    p.gone((2, 4), (8, 10))
    p.fill(9, 5, 11, 6, '.', 3), p.fill(9, 7, 11, 9, 'w', -6)
    p.fill(4, 11, 5, 11, 's', 1), p.fill(4, 12, 5, 12, 's', 0)
    p.fill(3, 13, 6, 17, '.', 0)
    p.fill(7, 15, 11, 16, '.', 0)
    # B08 the way out, south west, behind its grille
    p.fill(4, 18, 4, 18, 'G', 0)
    p.fill(2, 19, 7, 27, '.', 0)
    p.gone((2, 27), (7, 19), (7, 20), (7, 27))
    # B05 the purge, east
    p.fill(25, 16, 28, 18, '.', 0)
    p.fill(29, 12, 36, 20, '.', 0)
    p.gone((36, 12), (36, 20), (29, 20))
    # B04 the cooling works, south east and lower: a ramp from the ring, and the purge's own short way
    p.fill(23, 22, 26, 23, '.', 0)
    p.fill(27, 22, 27, 23, '/', -1), p.fill(28, 22, 28, 23, '/', -2)
    p.fill(29, 23, 36, 31, '.', -2, 'q')
    p.fill(28, 22, 29, 24, '.', -2, 'q'), p.fill(28, 22, 28, 23, '/', -2)
    p.fill(33, 22, 33, 22, 's', -2), p.fill(33, 21, 33, 21, 'G', 0)
    p.fill(31, 27, 35, 30, '~', -3, 'q')
    p.gone((36, 23), (36, 31), (29, 31))
    p.at('P', (15, 5), (22, 5), (31, 14), (34, 18), (12, 13), (24, 13), (12, 21), (24, 21))
    p.at('b', (3, 5), (7, 4), (33, 12), (35, 13), (15, 32), (21, 32), (30, 30), (3, 26))
    p.at('b', (13, 7), (24, 7), (2, 9), (8, 5), (6, 10), (3, 17), (7, 26), (29, 13), (36, 18), (30, 20), (36, 24), (30, 31), (36, 30), (14, 30), (22, 30))
    p.at('b', (3, 4), (4, 4), (5, 4), (30, 12), (31, 12), (32, 12), (30, 23), (31, 23), (32, 23), (15, 2), (22, 2), (12, 3), (25, 3), (6, 13), (2, 26), (7, 24))
    return p.close()


if __name__ == '__main__':
    a, b = observatory(), chamber()
    a.show(), b.show()
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../packages/game-core/src/content/crucible-plans.ts')
    io.open(out, 'w', encoding='utf-8', newline='\n').write('// Drawn by art/scripts/crisol/plan.py: change it there.\n' + a.lines('OBSERVATORY') + b.lines('CHAMBER'))
