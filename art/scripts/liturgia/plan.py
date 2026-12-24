"""The plan of the crimson liturgy as three aligned layers (rows, levels, ground), drawn room by room and printed as the literals
that packages/game-core/src/content/crimson-liturgy.ts holds. Run: python art/scripts/liturgia/plan.py"""
W, H = 38, 28
LV = {**{i: str(i) for i in range(10)}, **{-i: 'abcdefghi'[i - 1] for i in range(1, 10)}}
rows = [[' '] * W for _ in range(H)]
level = [[None] * W for _ in range(H)]
ground = [['l'] * W for _ in range(H)]


def fill(x0, y0, x1, y1, ch, lv, g=None):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            rows[y][x] = ch
            level[y][x] = lv
            if g:
                ground[y][x] = g


def at(ch, *cells, g=None):
    for x, y in cells:
        rows[y][x] = ch
        if g:
            ground[y][x] = g


def gone(*cells):
    for x, y in cells:
        rows[y][x] = ' '
        level[y][x] = None


# --- the vestibule: the landing the party comes in by, and the broken arch over its steps
fill(15, 22, 21, 26, '.', 1, 'l')
fill(17, 21, 19, 21, 's', 1, 'l')
at('F', (15, 23), (21, 23))
at('b', (15, 26), (21, 25))

# --- the atrium: a nave on two heights, and the stair between them
fill(12, 16, 24, 20, '.', 3, 'l')
fill(16, 15, 20, 15, 's', 3, 'l')
fill(12, 15, 15, 15, '.', 3, 'l'), fill(21, 15, 24, 15, '.', 3, 'l')
fill(16, 14, 20, 14, 's', 5, 'l')
fill(12, 14, 15, 14, '.', 3, 'l'), fill(21, 14, 24, 14, '.', 3, 'l')
fill(12, 11, 24, 13, '.', 7, 'l')
at('P', (14, 17), (22, 17))
at('b', (12, 20), (24, 20), (12, 14), (24, 14), (13, 11), (23, 11))
for x in range(16, 21):
    for y in range(16, 21):
        ground[y][x] = 'e'
# the sealed door, and the ways to the three seals
fill(18, 10, 18, 10, 'G', 7, 'e')
fill(10, 17, 11, 18, '.', 3, 'x')
fill(25, 17, 26, 18, '.', 3, 'x')
fill(10, 11, 11, 12, '.', 7, 'l')

# --- the crimson sanctuary: the raised altar, its great stair, and an aisle on each side of it
fill(11, 1, 25, 9, '.', 7, 'e')
gone((11, 1), (12, 1), (24, 1), (25, 1), (11, 2), (25, 2))
fill(15, 2, 21, 4, '.', 9, 'e')
fill(16, 5, 20, 5, 's', 7, 'e')
fill(14, 3, 14, 3, 's', 7, 'e'), fill(22, 3, 22, 3, 's', 7, 'e')
at('b', (17, 2), (18, 2), (19, 2), (15, 2), (21, 2), (11, 9), (25, 9))
at('P', (14, 7), (22, 7))
at('F', (13, 1), (23, 1))

# --- the drowned oratory: a dry walk all round a sunken pool, and a stair down to the pedestal in the middle
fill(1, 1, 9, 12, '.', 7, 'l')
fill(2, 3, 8, 9, '~', 4, 'q')
fill(4, 5, 6, 8, '.', 5, 'q')
fill(4, 9, 6, 9, 's', 5, 'l')
at('w', (2, 3), (3, 3), (2, 4), (7, 3), (8, 3), (8, 4), (2, 9), (8, 9))
gone((1, 1), (9, 1))
at('b', (1, 12), (9, 2))

# --- the burial cave: a ledge of hewn rock, then the hall of the tombs round the low monolith
fill(2, 15, 9, 18, '.', 3, 'h')
fill(3, 19, 5, 19, 's', 1, 'h')
fill(1, 20, 9, 26, '.', 1, 'h')
fill(2, 19, 2, 19, '.', 1, 'h'), fill(6, 19, 9, 19, '.', 1, 'h')
gone((2, 15), (9, 15), (1, 20), (9, 26), (1, 26), (2, 26), (8, 15), (2, 19))
at('S', (2, 22), (8, 21), (2, 25), (8, 25))
at('b', (3, 15), (9, 19), (9, 22), (4, 26))
at('o', (7, 26))
fill(4, 22, 6, 24, '.', 1, 'l')

# --- the abyssal cave: down and round by three flights to the hollow the water has made
fill(27, 15, 31, 19, '.', 3, 'h')
fill(28, 20, 30, 20, 's', 1, 'h')
fill(27, 21, 36, 24, '.', 1, 'h')
fill(33, 20, 35, 20, 's', -1, 'h')
fill(32, 16, 36, 19, '.', -1, 'k')
fill(33, 15, 35, 15, 's', -3, 'h')
fill(27, 8, 36, 14, '.', -3, 'k')
fill(27, 8, 30, 10, '~', -4, 'k')
at('w', (27, 8), (28, 8), (27, 9))
gone((27, 24), (36, 24), (36, 21), (35, 24), (36, 8), (36, 9), (35, 8), (36, 16), (32, 19), (27, 15), (27, 14), (28, 24), (36, 19), (36, 20), (32, 20))
at('b', (27, 21), (36, 18), (27, 12), (31, 24), (36, 13))
at('o', (34, 9), (34, 22), (29, 14), (30, 16))


NEAR = [(dx, dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1) if dx or dy]
inside = lambda x, y: 0 <= x < W and 0 <= y < H
floor = [[level[y][x] is not None for x in range(W)] for y in range(H)]
for y in range(H):
    for x in range(W):
        if floor[y][x]:
            assert 0 < x < W - 1 and 0 < y < H - 1, (x, y)
            continue
        beside = [level[y + dy][x + dx] for dx, dy in NEAR if inside(x + dx, y + dy) and floor[y + dy][x + dx]]
        if beside:
            rows[y][x] = '#'
        level[y][x] = max(beside) if beside else 0

if __name__ == '__main__':
    print('   ' + ''.join(str(x // 10) for x in range(W)) + '\n   ' + ''.join(str(x % 10) for x in range(W)))
    for y in range(H):
        print(f'{y:2} {"".join(rows[y])}|{"".join(LV[v] for v in level[y])}|{"".join(ground[y])}')
    # the literals of the content file
    import io, os
    path = os.path.join(os.path.dirname(__file__), '../../../packages/game-core/src/content/crimson-liturgy.ts')
    text = io.open(path, encoding='utf-8', newline='').read()
    for name, lines in (('ROWS', [''.join(r) for r in rows]), ('LEVELS', [''.join(LV[v] for v in r) for r in level]), ('GROUND', [''.join(r) for r in ground])):
        head = text.index(f'const {name} = [') + len(f'const {name} = [')
        text = text[:head] + '\n' + ''.join(f"  '{line}',\n" for line in lines) + text[text.index('];', head):]
    io.open(path, 'w', encoding='utf-8', newline='').write(text)
