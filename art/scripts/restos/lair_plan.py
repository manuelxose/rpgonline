"""De entre los restos: the plan. A river gorge with the Farrow chapel on its brink; the book's rooms go down round it in steps.
    python art/scripts/restos/lair_plan.py
Checks the layout and writes packages/game-core/src/content/wreckage-plan.ts.

One level is half a cell. High ground lies north and west, the chasm south and east, where one looks from: nothing hides what is behind it."""
import heapq
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent; ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE.parent / 'crisol'))
from plan import LV, NEAR, Plan

LV.update({n: chr(55 + n) for n in range(10, 36)})
W, H = 53, 48
# id: (piece of the book, name, open to the sky)
PIECES = {
    'entrada': ('', 'Entrada', 1), 'puente': ('19A', 'Puente', 1), 'emboscada': ('9A', 'Zona de emboscada', 1), 'cruce': ('16A', 'Cruce', 1), 'ladera': ('28A', 'Ladera de la colina', 1), 'escondite': ('11A', 'Escondite', 1),
    'boca': ('', 'La boca del cubil', 1), 'puerta': ('', 'La puerta cerrada con llave', 0), 'sala': ('1B', 'Gran sala', 0), 'puerta_cueva': ('', 'Puerta de la Cueva', 0), 'cueva': ('2B', 'Cueva', 0),
    'puerta_abismo': ('', 'Puerta del Abismo', 0), 'abismo': ('4B', 'Abismo', 0), 'cornisa': ('', 'La cornisa del río', 1),
}
OUT = {k for k, v in PIECES.items() if v[2]}
# what touches what in the book; the river ledge is the only way that is not in it
BOOK = [('entrada', 'puente'), ('puente', 'emboscada'), ('emboscada', 'cruce'), ('cruce', 'ladera'), ('emboscada', 'escondite'), ('escondite', 'boca'), ('boca', 'puerta'), ('puerta', 'sala'), ('puerta_cueva', 'sala'), ('cueva', 'puerta_cueva'), ('puerta_abismo', 'sala'), ('abismo', 'puerta_abismo')]
LEDGE = [('cornisa', 'emboscada'), ('abismo', 'cornisa')]
SEAL = (39.5, 23.5)
RIVER = 8  # level of its water above the fall


def lair():
    p = Plan(W, H, 'e'); p.piece = [[''] * W for _ in range(H)]
    def put(who, x0, y0, x1, y1, lv, ch='.', where=lambda x, y: True):
        p.fill(x0, y0, x1, y1, ch, lv, 'n' if who in OUT else 'e', where)
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                if where(x, y): p.piece[y][x] = who
    def flight(who, x0, y0, x1, y1, lv, dx=0, dy=0):
        """Steps: `lv` where they begin, one level up each cell along (dx, dy)."""
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1): k = (x - x0 if dx > 0 else x1 - x) if dx else (y - y0 if dy > 0 else y1 - y); put(who, x, y, x, y, lv + k, 's')
    # the hillside: two terraces of an old burying ground
    put('ladera', 13, 2, 20, 4, 20, where=lambda x, y: (x, y) not in {(13, 2), (20, 4), (13, 4)}), flight('ladera', 16, 5, 17, 6, 18, dy=-1), put('ladera', 7, 6, 18, 8, 18, where=lambda x, y: p.piece[y][x] == '' and (x, y) not in {(7, 6), (18, 8), (8, 6), (7, 8)}), put('ladera', 9, 9, 13, 9, 18)
    # the crossroads, paved once
    flight('cruce', 10, 10, 12, 11, 16, dy=-1), put('cruce', 8, 12, 14, 18, 16), put('cruce', 3, 13, 20, 16, 16, where=lambda x, y: (x, y) not in {(3, 13), (3, 16), (20, 13), (20, 16), (19, 16)})
    flight('cruce', 9, 19, 12, 20, 14, dy=-1)
    # the glade where the carriage lies
    put('emboscada', 4, 21, 17, 29, 14, where=lambda x, y: (x, y) not in {(4, 21), (5, 21), (4, 22), (4, 29), (4, 28), (17, 21), (5, 29), (16, 21)})
    # the bridge, and the bank they came from
    put('puente', 8, 30, 12, 41, 14), put('entrada', 6, 42, 14, 46, 14, where=lambda x, y: (x, y) not in {(6, 42), (6, 46), (14, 46), (14, 42), (7, 46)})
    # the churchyard before the gate, one step down, and the stair under the west front
    put('escondite', 18, 19, 26, 27, 13, where=lambda x, y: (x, y) not in {(18, 19), (26, 19), (18, 27), (26, 27), (19, 19), (25, 27)}), put('escondite', 18, 22, 18, 25, 13)
    flight('boca', 27, 22, 29, 24, 10, dx=-1), put('boca', 30, 22, 31, 24, 10), put('puerta', 32, 22, 32, 24, 10, 'G')
    # the great hall: nave, sunken seal, tribune to the north, choir to the east; the south aisle is down in the chasm
    put('sala', 33, 17, 44, 30, 10), put('sala', 36, 20, 43, 27, 9, where=lambda x, y: math.hypot(x + .5 - SEAL[0], y + .5 - SEAL[1]) < 3.3)
    put('sala', 33, 14, 48, 16, 13), flight('sala', 33, 17, 34, 19, 10, dy=-1)
    flight('sala', 44, 21, 45, 26, 10, dx=1), put('sala', 46, 18, 50, 28, 12, where=lambda x, y: math.hypot(x + .5 - 46, y + .5 - 23.5) < 5.4), flight('sala', 47, 17, 48, 17, 12, dy=-1)
    for y in range(28, 31):
        for x in range(38 + (y == 28) + (y == 30) * -1, 45):
            p.rows[y][x], p.level[y][x], p.piece[y][x] = ' ', None, ''
    p.gone((44, 17), (44, 18), (44, 19), (44, 20)); [p.piece.__getitem__(y).__setitem__(44, '') for y in (17, 18, 19, 20)]
    p.gone((44, 27)); p.piece[27][44] = ''
    # the cave behind the tribune
    put('puerta_cueva', 40, 13, 41, 13, 13, 'D'); hole_ = {(39, 7), (40, 7), (39, 8), (47, 5), (47, 6)}
    put('cueva', 36, 2, 51, 12, 13, where=lambda x, y: (x > 37 or y < 9) and ((x + .5 - 43.7) / 7.9) ** 2 + ((y + .5 - 7.2) / 5.4) ** 2 + .16 * math.sin((x - 3) * 1.9 + y) + .12 * math.cos(y * 2.3 - (x - 3) * .7) < 1 and (x, y) not in hole_)
    put('cueva', 39, 11, 42, 12, 13), put('cueva', 37, 4, 41, 6, 14, where=lambda x, y: p.piece[y][x] == 'cueva'), put('cueva', 47, 7, 50, 10, 12, where=lambda x, y: p.piece[y][x] == 'cueva')
    # the chasm: down from the hall to a landing, down again to the bottom; over the crevice, on the back of the fallen founder, the ledge
    put('puerta_abismo', 34, 31, 35, 31, 10, 'D'), put('abismo', 34, 32, 35, 32, 10), flight('abismo', 34, 33, 35, 37, 5, dy=-1), put('abismo', 32, 38, 38, 40, 5)
    flight('abismo', 28, 38, 31, 39, 1, dx=1)
    put('abismo', 23, 37, 37, 46, 1, where=lambda x, y: p.piece[y][x] == '' and ((x + .5 - 30.2) / 7.4) ** 2 + ((y + .5 - 41.6) / 4.9) ** 2 < 1 and not (y < 41 and x > 31))
    put('abismo', 20, 33, 29, 43, 0, '~', where=lambda x, y: p.piece[y][x] == '' and ((x + .5 - 25.) / 5.2) ** 2 + ((y + .5 - 37.4) / 5.6) ** 2 < 1 and x > 20 and y > 33 and not (x < 23 and y > 39))
    put('abismo', 39, 38, 43, 39, 5), put('abismo', 44, 33, 49, 45, 5, where=lambda x, y: ((x + .5 - 47.2) / 3.4) ** 2 + ((y + .5 - 39) / 6.4) ** 2 < 1.08), put('abismo', 44, 38, 44, 39, 5)
    # the river ledge: from the glade down the north wall of the gorge, over the fall, to the landing
    put('cornisa', 18, 29, 18, 29, 14, 'G'), put('emboscada', 17, 28, 17, 29, 14)
    for x0, lv in ((19, 11), (24, 8), (29, 5)): flight('cornisa', x0, 29, x0 + 2, 30, lv, dx=-1); put('cornisa', x0 + 3, 29, x0 + 4, 30, lv)
    for x in (19, 20, 21): p.rows[30][x], p.level[30][x], p.piece[30][x] = ' ', None, ''  # one abreast where it leaves the glade
    p.gone((33, 29), (33, 30)), put('sala', 33, 29, 33, 30, 10)
    put('cornisa', 32, 29, 32, 30, 5), put('cornisa', 31, 31, 32, 37, 5)
    # what stands on the floors
    p.at('b', (13, 7), (9, 8), (18, 3), (15, 3), (5, 14), (17, 14), (11, 15), (14, 12), (7, 24), (8, 24), (7, 25), (8, 25), (6, 25), (8, 26), (13, 27), (15, 23), (6, 27), (7, 44), (13, 43))  # tombs, wayside cross, the carriage, trunks
    p.at('b', (20, 21), (23, 20), (21, 25), (24, 23), (24, 26), (19, 26), (26, 21), (26, 25))  # headstones and yews, the braziers by the stair
    p.at('P', (35, 21), (35, 26), (43, 19), (43, 27), (36, 17), (40, 17), (36, 29))
    p.at('b', (33, 26), (33, 27), (49, 23), (49, 24), (33, 14), (48, 14), (47, 19), (47, 27))
    p.at('b', (42, 7), (43, 7), (44, 6), (38, 5), (38, 6), (39, 6), (49, 9), (45, 3), (33, 41), (28, 44), (35, 43), (45, 38), (45, 39), (46, 38), (46, 39), (48, 42), (46, 37), (37, 7), (37, 8), (38, 9), (50, 4), (23, 43), (29, 42), (30, 43), (31, 43))
    return close(p)


def close(p):
    """Walls behind the rooms; the gorge, the chasm and the fallen aisle stay open, and nothing stands on the side one looks from."""
    floor = {(x, y) for y in range(H) for x in range(W) if p.piece[y][x]}
    gorge = lambda x, y: y > 30 and x < 21 and y < 42 or 20 <= x < 51 and y > 30 or 14 < x < 32 and 28 < y < 33 or 37 < x < 46 and 27 < y < 33
    p.hole = {(x, y) for y in range(H) for x in range(W) if gorge(x, y)} - floor
    p.hole -= {(33, 31), (36, 31), (18, 30)}  # the jambs of the chasm door and of the wicket
    for y in range(H):
        for x in range(W):
            if (x, y) in floor: assert 0 < x < W - 1 and 0 < y < H - 1, (x, y); continue
            near = [(x + dx, y + dy) for dx, dy in NEAR if (x + dx, y + dy) in floor]
            if near and (x, y) not in p.hole: p.rows[y][x], p.level[y][x] = '#', max(p.level[b][a] for a, b in near)
            else: p.rows[y][x], p.level[y][x] = ' ', 0
    p.river = {(x, y) for x, y in p.hole if x < 21 and 33 <= y < 38}
    return p


def floods(p):
    """Where the water also runs though the plan has something else there: under the bridge, and in among the rocks of its banks. Cell and level."""
    C = cells(p); pool = {c for c in C if p.rows[c[1]][c[0]] == '~'}; up = {(x, y) for x in range(21) for y in range(32, 39)} - p.river
    return sorted((x, y, RIVER) for x, y in up) + sorted((*c, 0) for c in {(x + a, y + b) for x, y in pool for a, b in NEAR} & p.hole - p.river - up)


def drawn(p):
    """The plan as the game has it: the river is deep water, not a hole."""
    rows, level = [list(r) for r in p.rows], [list(r) for r in p.level]
    for x, y in p.river: rows[y][x], level[y][x] = 'w', RIVER
    return rows, level


def cells(p): return {(x, y): p.piece[y][x] for y in range(H) for x in range(W) if p.piece[y][x]}


def far(p, start, shut=()):
    """Steps to every cell from one, doors open."""
    C = cells(p); D, q = {start: 0}, [(0, start)]
    while q:
        d, (x, y) = heapq.heappop(q)
        if d > D[x, y]: continue
        for dx, dy in NEAR:
            n = (x + dx, y + dy)
            if n not in C or p.rows[n[1]][n[0]] in 'bP' or C[n] in shut or abs(p.level[n[1]][n[0]] - p.level[y][x]) > 1: continue
            if dx and dy and ((x + dx, y) not in C or (x, y + dy) not in C): continue
            k = d + (2 if p.rows[n[1]][n[0]] == '~' else 1)
            if k < D.get(n, 1e9): D[n] = k; heapq.heappush(q, (k, n))
    return D


START, DECOY, THRONE = (10, 45), (9, 24), (48, 23)


def check(p):
    C = cells(p); touch = {tuple(sorted((C[x, y], C[x + dx, y + dy]))) for x, y in C for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)) if C.get((x + dx, y + dy), C[x, y]) != C[x, y] and abs(p.level[y][x] - p.level[y + dy][x + dx]) < 2}
    want = {tuple(sorted(b)) for b in BOOK + LEDGE}; assert touch == want, ('de más', touch - want, 'faltan', want - touch)
    up = far(p, START); lost = [(c, C[c]) for c in C if p.rows[c[1]][c[0]] not in 'bP' and c not in up]; assert not lost, ('aisladas', lost)
    for x, y in C:
        if p.rows[y][x] == 's': assert any(C.get((x + a, y + b)) and p.level[y + b][x + a] == p.level[y][x] + 1 for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))), ('escalón', x, y)
    free = sum(p.rows[y][x] not in 'bP' for x, y in C); print(f'{len(C)} casillas, {free} pisables, alturas {min(p.level[y][x] for x, y in C)}-{max(p.level[y][x] for x, y in C)}')
    for who, (n, name, _) in PIECES.items(): lv = sorted({p.level[y][x] for (x, y), v in C.items() if v == who}); print(f'  {n:4}{name:30}{sum(v == who for v in C.values()):4} casillas  alturas {lv[0]}-{lv[-1]}')
    gate = far(p, DECOY); print('entrada → carruaje', up[DECOY], '· carruaje → trono por la puerta', far(p, DECOY, ('cornisa',))[THRONE], '· por la cornisa', far(p, DECOY, ('puerta',))[THRONE], '· carruaje → puerta', gate[31, 23])
    inside = far(p, (33, 23)); print('puerta → trono: por la nave', inside[THRONE], '· puerta de la cueva → trono', far(p, (40, 14))[THRONE], '· puerta del abismo → trono', far(p, (34, 30))[THRONE])


# the rooms one rectangle cannot hold without taking a neighbour's cells: where each part of them ends
PARTS = {'cruce': [lambda x, y: y < 19, lambda x, y: y > 18], 'cornisa': [lambda x, y: y < 31, lambda x, y: y > 30], 'abismo': [lambda x, y: y > 37, lambda x, y: y < 38 and x < 31, lambda x, y: y < 38 and x > 33]}


def rects(p):
    """The engine's areas: as few as can be, so that a room is lit and told as one; the first part bears its name."""
    C = cells(p); out = []
    for who in PIECES:
        for n, part in enumerate(PARTS.get(who, [lambda x, y: True])):
            mine = [c for c, v in C.items() if v == who and part(*c)]; out.append((who if not n else f'{who}_{n + 1}', PIECES[who][1], *map(min, zip(*mine)), *map(max, zip(*mine))))
    for (x, y), who in C.items(): over = [r[0] for r in out if r[2] <= x <= r[4] and r[3] <= y <= r[5]]; assert len(over) == 1 and over[0].split('_')[0] == who.split('_')[0], ('zona', x, y, who, over)
    return out


def write(p):
    keep = p.rows, p.level; p.rows, p.level = drawn(p)
    s = '// Drawn by art/scripts/restos/lair_plan.py: change it there.\nimport type { MapDef } from \'../map\';\n\n' + p.lines('WRECKAGE_PLAN') + 'export const WRECKAGE_AREAS: MapDef[\'areas\'] = [\n' + ''.join(f"  {{ id: '{i}', name: '{n}', rect: {{ x0: {a}, y0: {b}, x1: {c}, y1: {d} }} }},\n" for i, n, a, b, c, d in rects(p)) + '];\n'
    (ROOT / 'packages/game-core/src/content/wreckage-plan.ts').write_text(s, encoding='utf8', newline='\n'); p.rows, p.level = keep


if __name__ == '__main__':
    p = lair(); p.show(); check(p); write(p)
